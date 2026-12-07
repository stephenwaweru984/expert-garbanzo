CREATE TABLE IF NOT EXISTS desktop_credentials (
  email TEXT PRIMARY KEY,
  salt TEXT NOT NULL,
  digest TEXT NOT NULL,
  created_at TEXT NOT NULL
);
