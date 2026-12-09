CREATE TABLE IF NOT EXISTS remote_sessions (
 id TEXT PRIMARY KEY,
 pair_hash TEXT NOT NULL UNIQUE,
 tv_hash TEXT NOT NULL UNIQUE,
 remote_hash TEXT UNIQUE,
 pair_until INTEGER NOT NULL,
 expires INTEGER NOT NULL,
 created INTEGER NOT NULL,
 state TEXT NOT NULL DEFAULT '{}',
 state_at INTEGER NOT NULL DEFAULT 0,
 command TEXT,
 command_id TEXT,
 command_at INTEGER
);
CREATE INDEX IF NOT EXISTS remote_expiry ON remote_sessions(expires);
