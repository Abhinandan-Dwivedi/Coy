import Database from "better-sqlite3";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createTestDatabase, initializeDatabase } from "@/lib/db";
import { INCOMING_LIKE_PROFILE_IDS, SEED_PROFILES } from "@/lib/seed";
import { CURRENT_USER_ID } from "@/lib/types";
import {
  DiscoverError,
  getFeed,
  getMatches,
  recordSwipe,
  resetDemoState,
} from "@/services/discover";

const PUBLIC_PROFILE_KEYS = [
  "id",
  "name",
  "age",
  "photoUrl",
  "bio",
  "location",
  "interests",
].sort();

describe("Coy Discover service & privacy guarantees", () => {
  const openDbs: Database.Database[] = [];
  const tempDirs: string[] = [];

  afterEach(() => {
    while (openDbs.length > 0) {
      openDbs.pop()?.close();
    }
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir && fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  function setupDb(): Database.Database {
    const db = createTestDatabase();
    openDbs.push(db);
    return db;
  }

  it("seeds 35 discoverable profiles and 9 incoming likes idempotently", () => {
    const db = setupDb();

    // Re-running initialization must not duplicate rows
    initializeDatabase(db);

    const feed = getFeed(db);
    expect(feed.profiles).toHaveLength(35);
    expect(SEED_PROFILES).toHaveLength(35);
    expect(INCOMING_LIKE_PROFILE_IDS.length).toBeGreaterThanOrEqual(8);
    expect(INCOMING_LIKE_PROFILE_IDS.length).toBeLessThanOrEqual(10);

    const incomingLikes = db
      .prepare(
        `SELECT COUNT(*) AS count FROM swipes WHERE target_id = ? AND action = 'like'`
      )
      .get(CURRENT_USER_ID) as { count: number };
    expect(incomingLikes.count).toBe(INCOMING_LIKE_PROFILE_IDS.length);
  });

  it("/feed excludes already-swiped profiles and never leaks incoming-like status", () => {
    const db = setupDb();
    const initialFeed = getFeed(db);

    // Every profile in /feed must contain strictly public DTO keys
    for (const profile of initialFeed.profiles) {
      expect(Object.keys(profile).sort()).toEqual(PUBLIC_PROFILE_KEYS);
      expect(profile.id).not.toBe(CURRENT_USER_ID);
      const serialized = JSON.stringify(profile);
      expect(serialized).not.toMatch(/hasLiked|incomingLike|likedMe|is_self/i);
    }

    const likedByTargetId = INCOMING_LIKE_PROFILE_IDS[0];
    const nonLikerId = SEED_PROFILES.find(
      (p) => !INCOMING_LIKE_PROFILE_IDS.includes(p.id)
    )!.id;

    // Swipe pass on incoming liker, like on non-liker
    recordSwipe(db, { targetProfileId: likedByTargetId, action: "pass" });
    recordSwipe(db, { targetProfileId: nonLikerId, action: "like" });

    const updatedFeed = getFeed(db);
    expect(updatedFeed.profiles).toHaveLength(33);
    const returnedIds = new Set(updatedFeed.profiles.map((p) => p.id));
    expect(returnedIds.has(likedByTargetId)).toBe(false);
    expect(returnedIds.has(nonLikerId)).toBe(false);
  });

  it("passing on someone who liked you does NOT create a match or leak like status", () => {
    const db = setupDb();
    const incomingLikerId = INCOMING_LIKE_PROFILE_IDS[0];

    const result = recordSwipe(db, {
      targetProfileId: incomingLikerId,
      action: "pass",
    });

    expect(result).toEqual({ matched: false });
    expect(getMatches(db).matches).toHaveLength(0);
  });

  it("liking someone who has NOT liked you does NOT create a match", () => {
    const db = setupDb();
    const nonLikerId = SEED_PROFILES.find(
      (p) => !INCOMING_LIKE_PROFILE_IDS.includes(p.id)
    )!.id;

    const result = recordSwipe(db, {
      targetProfileId: nonLikerId,
      action: "like",
    });

    expect(result).toEqual({ matched: false });
    expect(getMatches(db).matches).toHaveLength(0);
  });

  it("liking someone who already liked you creates a mutual match and orders matches most recent first", () => {
    const db = setupDb();
    const firstLiker = INCOMING_LIKE_PROFILE_IDS[0];
    const secondLiker = INCOMING_LIKE_PROFILE_IDS[1];

    const res1 = recordSwipe(db, {
      targetProfileId: firstLiker,
      action: "like",
    });
    expect(res1.matched).toBe(true);
    expect(res1.match?.profile.id).toBe(firstLiker);
    expect(Object.keys(res1.match!.profile).sort()).toEqual(PUBLIC_PROFILE_KEYS);

    const res2 = recordSwipe(db, {
      targetProfileId: secondLiker,
      action: "like",
    });
    expect(res2.matched).toBe(true);
    expect(res2.match?.profile.id).toBe(secondLiker);

    const { matches } = getMatches(db);
    expect(matches).toHaveLength(2);
    expect(matches[0].profile.id).toBe(secondLiker);
    expect(matches[1].profile.id).toBe(firstLiker);
  });

  it("handles duplicate swipes idempotently without creating duplicate matches", () => {
    const db = setupDb();
    const incomingLikerId = INCOMING_LIKE_PROFILE_IDS[2];

    const first = recordSwipe(db, {
      targetProfileId: incomingLikerId,
      action: "like",
    });
    expect(first.matched).toBe(true);

    // Same-action retry returns existing match idempotently without duplicating DB row
    const retry = recordSwipe(db, {
      targetProfileId: incomingLikerId,
      action: "like",
    });
    expect(retry.matched).toBe(true);
    expect(retry.duplicate).toBe(true);
    expect(retry.match?.id).toBe(first.match?.id);
    expect(getMatches(db).matches).toHaveLength(1);

    // Conflicting action on already-passed incoming liker is rejected and cannot create a match
    const passedLikerId = INCOMING_LIKE_PROFILE_IDS[3];
    recordSwipe(db, { targetProfileId: passedLikerId, action: "pass" });

    expect(() =>
      recordSwipe(db, { targetProfileId: passedLikerId, action: "like" })
    ).toThrowError(DiscoverError);

    try {
      recordSwipe(db, { targetProfileId: passedLikerId, action: "like" });
    } catch (err) {
      expect(err).toBeInstanceOf(DiscoverError);
      expect((err as DiscoverError).statusCode).toBe(409);
    }

    expect(getMatches(db).matches).toHaveLength(1);
  });

  it("rejects invalid payloads, self-swipes, and unknown targets", () => {
    const db = setupDb();

    expect(() =>
      recordSwipe(db, { targetProfileId: CURRENT_USER_ID, action: "like" })
    ).toThrowError(DiscoverError);

    expect(() =>
      recordSwipe(db, { targetProfileId: "non_existent", action: "like" })
    ).toThrowError(DiscoverError);

    expect(() =>
      recordSwipe(db, { targetProfileId: "prof_01", action: "superlike" })
    ).toThrowError(DiscoverError);
  });

  it("persists swipes and matches across database restarts and resets cleanly", () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "coy-test-"));
    tempDirs.push(tempDir);
    const dbPath = path.join(tempDir, "coy.db");

    const db1 = new Database(dbPath);
    initializeDatabase(db1);

    const likerId = INCOMING_LIKE_PROFILE_IDS[0];
    const nonLikerId = SEED_PROFILES.find(
      (p) => !INCOMING_LIKE_PROFILE_IDS.includes(p.id)
    )!.id;

    recordSwipe(db1, { targetProfileId: likerId, action: "like" });
    recordSwipe(db1, { targetProfileId: nonLikerId, action: "pass" });
    db1.close();

    // Simulate server restart by opening a fresh connection
    const db2 = new Database(dbPath);
    openDbs.push(db2);
    initializeDatabase(db2);

    expect(getFeed(db2).profiles).toHaveLength(33);
    expect(getMatches(db2).matches).toHaveLength(1);
    expect(getMatches(db2).matches[0].profile.id).toBe(likerId);

    // Reset clears user swipes/matches while keeping seeded incoming likes
    resetDemoState(db2);
    expect(getFeed(db2).profiles).toHaveLength(35);
    expect(getMatches(db2).matches).toHaveLength(0);

    // Mutual matching still works after reset
    const postResetMatch = recordSwipe(db2, {
      targetProfileId: likerId,
      action: "like",
    });
    expect(postResetMatch.matched).toBe(true);
  });
});

describe("API Route Handlers integration", () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    globalThis.__coyDb?.close();
    globalThis.__coyDb = undefined;
    delete process.env.COY_DB_PATH;
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir && fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  it("GET /api/feed, POST /api/swipe, GET /api/matches, and POST /api/reset work end-to-end", async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "coy-api-"));
    tempDirs.push(tempDir);
    process.env.COY_DB_PATH = path.join(tempDir, "coy-api.db");

    const feedRoute = await import("@/app/api/feed/route");
    const swipeRoute = await import("@/app/api/swipe/route");
    const matchesRoute = await import("@/app/api/matches/route");
    const resetRoute = await import("@/app/api/reset/route");

    const feedRes = await feedRoute.GET();
    expect(feedRes.status).toBe(200);
    const feedJson = await feedRes.json();
    expect(feedJson.profiles).toHaveLength(35);

    const matchTarget = INCOMING_LIKE_PROFILE_IDS[0];
    const swipeRes = await swipeRoute.POST(
      new Request("http://localhost/api/swipe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetProfileId: matchTarget, action: "like" }),
      })
    );
    expect(swipeRes.status).toBe(200);
    const swipeJson = await swipeRes.json();
    expect(swipeJson.matched).toBe(true);
    expect(swipeJson.match.profile.id).toBe(matchTarget);

    const matchesRes = await matchesRoute.GET();
    expect(matchesRes.status).toBe(200);
    const matchesJson = await matchesRes.json();
    expect(matchesJson.matches).toHaveLength(1);

    const resetRes = await resetRoute.POST();
    expect(resetRes.status).toBe(200);
    const resetJson = await resetRes.json();
    expect(resetJson.feed.profiles).toHaveLength(35);
    expect(resetJson.matches.matches).toHaveLength(0);
  });
});

