-- Run in the existing family-media-remote D1, after family_profiles.
CREATE TABLE IF NOT EXISTS family_devices (
 family_hash TEXT NOT NULL,
 device_hash TEXT NOT NULL,
 name TEXT NOT NULL,
 kind TEXT NOT NULL,
 allowed INTEGER NOT NULL DEFAULT 0,
 state TEXT NOT NULL DEFAULT '{}',
 seen INTEGER NOT NULL,
 command TEXT,
 command_id TEXT,
 command_at INTEGER,
 PRIMARY KEY (family_hash, device_hash)
);
CREATE INDEX IF NOT EXISTS family_devices_seen ON family_devices(family_hash,seen);
