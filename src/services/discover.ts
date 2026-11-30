import type Database from "better-sqlite3";
import {
  CURRENT_USER_ID,
  FeedResponseSchema,
  MatchesResponseSchema,
  MatchDTOSchema,
  PublicProfileSchema,
  SwipeRequestSchema,
  SwipeResponseSchema,
  type FeedResponse,
  type MatchDTO,
  type MatchesResponse,
  type PublicProfileDTO,
  type SwipeResponse,
} from "@/lib/types";

interface ProfileRow {
  id: string;
  name: string;
  age: number;
  photo_url: string;
  bio: string;
  location: string;
  interests: string;
}

interface MatchRow extends ProfileRow {
  match_id: string;
  matched_at: string;
}

export class DiscoverError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly code: string
  ) {
    super(message);
    this.name = "DiscoverError";
  }
}

function toPublicProfile(row: ProfileRow): PublicProfileDTO {
  return PublicProfileSchema.parse({
    id: row.id,
    name: row.name,
    age: row.age,
    photoUrl: row.photo_url,
    bio: row.bio,
    location: row.location,
    interests: JSON.parse(row.interests),
  });
}

function toMatchDTO(row: MatchRow): MatchDTO {
  return MatchDTOSchema.parse({
    id: row.match_id,
    matchedAt: row.matched_at,
    profile: toPublicProfile(row),
  });
}

function canonicalPair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

/**
 * Returns unswiped profiles as strictly public DTOs.
 * Privacy guarantee: never joins or projects incoming swipe/like status.
 */
export function getFeed(
  db: Database.Database,
  viewerId: string = CURRENT_USER_ID
): FeedResponse {
  const selfRow = db
    .prepare(
      `SELECT id, name, age, photo_url, bio, location, interests
       FROM profiles
       WHERE id = ?`
    )
    .get(viewerId) as ProfileRow | undefined;

  if (!selfRow) {
    throw new DiscoverError("Current user profile not found", 404, "USER_NOT_FOUND");
  }

  const profileRows = db
    .prepare(
      `SELECT p.id, p.name, p.age, p.photo_url, p.bio, p.location, p.interests
       FROM profiles p
       WHERE p.is_self = 0
         AND p.id != ?
         AND NOT EXISTS (
           SELECT 1
           FROM swipes s
           WHERE s.swiper_id = ?
             AND s.target_id = p.id
         )
       ORDER BY p.seed_order ASC, p.id ASC`
    )
    .all(viewerId, viewerId) as ProfileRow[];

  return FeedResponseSchema.parse({
    profiles: profileRows.map(toPublicProfile),
    self: toPublicProfile(selfRow),
  });
}

/**
 * Records a swipe inside an IMMEDIATE database transaction.
 * Enforces idempotency via UNIQUE(swiper_id, target_id) and creates a match
 * only when both users have liked each other.
 */
export function recordSwipe(
  db: Database.Database,
  rawInput: unknown,
  swiperId: string = CURRENT_USER_ID
): SwipeResponse {
  const parsed = SwipeRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new DiscoverError(
      parsed.error.issues[0]?.message ?? "Invalid swipe payload",
      400,
      "INVALID_PAYLOAD"
    );
  }

  const { targetProfileId, action } = parsed.data;

  if (targetProfileId === swiperId) {
    throw new DiscoverError("Cannot swipe on your own profile", 400, "SELF_SWIPE");
  }

  const executeSwipe = db.transaction((): SwipeResponse => {
    const targetRow = db
      .prepare(
        `SELECT id, name, age, photo_url, bio, location, interests
         FROM profiles
         WHERE id = ? AND is_self = 0`
      )
      .get(targetProfileId) as ProfileRow | undefined;

    if (!targetRow) {
      throw new DiscoverError("Target profile not found", 404, "PROFILE_NOT_FOUND");
    }

    const insertSwipeResult = db
      .prepare(
        `INSERT INTO swipes (swiper_id, target_id, action)
         VALUES (?, ?, ?)
         ON CONFLICT(swiper_id, target_id) DO NOTHING`
      )
      .run(swiperId, targetProfileId, action);

    const [userA, userB] = canonicalPair(swiperId, targetProfileId);

    // Handle duplicate swipe idempotently without creating duplicate matches
    if (insertSwipeResult.changes === 0) {
      const existingSwipe = db
        .prepare(
          `SELECT action FROM swipes WHERE swiper_id = ? AND target_id = ?`
        )
        .get(swiperId, targetProfileId) as { action: "like" | "pass" } | undefined;

      if (existingSwipe && existingSwipe.action !== action) {
        throw new DiscoverError(
          "You have already swiped on this profile",
          409,
          "ALREADY_SWIPED"
        );
      }

      if (action === "like") {
        const existingMatch = db
          .prepare(
            `SELECT m.id AS match_id, m.matched_at,
                    p.id, p.name, p.age, p.photo_url, p.bio, p.location, p.interests
             FROM matches m
             JOIN profiles p ON p.id = ?
             WHERE m.user_a_id = ? AND m.user_b_id = ?`
          )
          .get(targetProfileId, userA, userB) as MatchRow | undefined;

        if (existingMatch) {
          return SwipeResponseSchema.parse({
            matched: true,
            match: toMatchDTO(existingMatch),
            duplicate: true,
          });
        }
      }

      return SwipeResponseSchema.parse({
        matched: false,
        duplicate: true,
      });
    }

    if (action === "pass") {
      return SwipeResponseSchema.parse({ matched: false });
    }

    const reciprocalLike = db
      .prepare(
        `SELECT 1
         FROM swipes
         WHERE swiper_id = ? AND target_id = ? AND action = 'like'
         LIMIT 1`
      )
      .get(targetProfileId, swiperId);

    if (!reciprocalLike) {
      return SwipeResponseSchema.parse({ matched: false });
    }

    const matchId = `match_${userA}_${userB}`;
    db.prepare(
      `INSERT INTO matches (id, user_a_id, user_b_id)
       VALUES (?, ?, ?)
       ON CONFLICT(user_a_id, user_b_id) DO NOTHING`
    ).run(matchId, userA, userB);

    const matchRow = db
      .prepare(
        `SELECT m.id AS match_id, m.matched_at,
                p.id, p.name, p.age, p.photo_url, p.bio, p.location, p.interests
         FROM matches m
         JOIN profiles p ON p.id = ?
         WHERE m.user_a_id = ? AND m.user_b_id = ?`
      )
      .get(targetProfileId, userA, userB) as MatchRow | undefined;

    if (!matchRow) {
      throw new DiscoverError("Failed to persist match", 500, "MATCH_PERSIST_FAILED");
    }

    return SwipeResponseSchema.parse({
      matched: true,
      match: toMatchDTO(matchRow),
    });
  });

  return executeSwipe.immediate();
}

/**
 * Returns all mutual matches for the current user, ordered most recent first.
 */
export function getMatches(
  db: Database.Database,
  viewerId: string = CURRENT_USER_ID
): MatchesResponse {
  const rows = db
    .prepare(
      `SELECT m.id AS match_id, m.matched_at,
              p.id, p.name, p.age, p.photo_url, p.bio, p.location, p.interests
       FROM matches m
       JOIN profiles p
         ON p.id = CASE
           WHEN m.user_a_id = ? THEN m.user_b_id
           ELSE m.user_a_id
         END
       WHERE m.user_a_id = ? OR m.user_b_id = ?
       ORDER BY m.matched_at DESC, m.rowid DESC`
    )
    .all(viewerId, viewerId, viewerId) as MatchRow[];

  return MatchesResponseSchema.parse({
    matches: rows.map(toMatchDTO),
  });
}

/**
 * Clears the current user's swipes and matches while preserving seeded profiles
 * and incoming likes from other profiles.
 */
export function resetDemoState(
  db: Database.Database,
  viewerId: string = CURRENT_USER_ID
): void {
  const resetTx = db.transaction(() => {
    db.prepare(`DELETE FROM matches WHERE user_a_id = ? OR user_b_id = ?`).run(
      viewerId,
      viewerId
    );
    db.prepare(`DELETE FROM swipes WHERE swiper_id = ?`).run(viewerId);
  });

  resetTx.immediate();
}

