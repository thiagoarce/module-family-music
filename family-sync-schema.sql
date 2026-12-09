-- Optional family library synchronization. Existing remote_sessions is unchanged.
CREATE TABLE IF NOT EXISTS family_profiles (
 key_hash TEXT PRIMARY KEY,
 revision INTEGER NOT NULL DEFAULT 1,
 state TEXT NOT NULL,
 updated INTEGER NOT NULL
);
