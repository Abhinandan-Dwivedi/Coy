import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { INCOMING_LIKE_PROFILE_IDS, SEED_PROFILES, SELF_PROFILE } from "./seed";
import { CURRENT_USER_ID } from "./types";

declare global {
  // eslint-disable-next-line no-var
  var __coyDb: Database.Database | undefined;
}

const SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    age INTEGER NOT NULL,
    photo_url TEXT NOT NULL,
    bio TEXT NOT NULL,
    location TEXT NOT NULL,
    interests TEXT NOT NULL,
    is_self INTEGER NOT NULL DEFAULT 0,
    seed_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );

  CREATE TABLE IF NOT EXISTS swipes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    swiper_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    target_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    action TEXT NOT NULL CHECK(action IN ('like', 'pass')),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE(swiper_id, target_id)
  );

  CREATE INDEX IF NOT EXISTS idx_swipes_swiper ON swipes(swiper_id, target_id);
  CREATE INDEX IF NOT EXISTS idx_swipes_target_action ON swipes(target_id, action, swiper_id);

  CREATE TABLE IF NOT EXISTS matches (
    id TEXT PRIMARY KEY,
    user_a_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    user_b_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    matched_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE(user_a_id, user_b_id)
  );

  CREATE INDEX IF NOT EXISTS idx_matches_matched_at ON matches(matched_at DESC);
`;

/**
 * Initializes schema and seeds mock profiles + incoming likes on first boot.
 */
export function initializeDatabase(db: Database.Database): void {
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(SCHEMA_SQL);

  const row = db
    .prepare("SELECT COUNT(*) AS count FROM profiles")
    .get() as { count: number };

  if (row.count > 0) {
    return;
  }

  const insertProfile = db.prepare(`
    INSERT INTO profiles (id, name, age, photo_url, bio, location, interests, is_self, seed_order)
    VALUES (@id, @name, @age, @photoUrl, @bio, @location, @interests, @isSelf, @seedOrder)
  `);

  const insertIncomingLike = db.prepare(`
    INSERT INTO swipes (swiper_id, target_id, action)
    VALUES (?, ?, 'like')
  `);

  const seedTransaction = db.transaction(() => {
    insertProfile.run({
      id: SELF_PROFILE.id,
      name: SELF_PROFILE.name,
      age: SELF_PROFILE.age,
      photoUrl: SELF_PROFILE.photoUrl,
      bio: SELF_PROFILE.bio,
      location: SELF_PROFILE.location,
      interests: JSON.stringify(SELF_PROFILE.interests),
      isSelf: 1,
      seedOrder: 0,
    });

    SEED_PROFILES.forEach((profile, index) => {
      insertProfile.run({
        id: profile.id,
        name: profile.name,
        age: profile.age,
        photoUrl: profile.photoUrl,
        bio: profile.bio,
        location: profile.location,
        interests: JSON.stringify(profile.interests),
        isSelf: 0,
        seedOrder: index + 1,
      });
    });

    for (const swiperId of INCOMING_LIKE_PROFILE_IDS) {
      insertIncomingLike.run(swiperId, CURRENT_USER_ID);
    }
  });

  seedTransaction();
}

/**
 * Returns the shared SQLite database instance, initializing and seeding on first access.
 */
export function getDb(): Database.Database {
  if (globalThis.__coyDb) {
    return globalThis.__coyDb;
  }

  const dbPath =
    process.env.COY_DB_PATH || path.join(process.cwd(), "data", "coy.db");
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new Database(dbPath);
  initializeDatabase(db);
  globalThis.__coyDb = db;
  return db;
}

/**
 * Creates an isolated in-memory SQLite database seeded identically to production.
 */
export function createTestDatabase(): Database.Database {
  const db = new Database(":memory:");
  initializeDatabase(db);
  return db;
}
