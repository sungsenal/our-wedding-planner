CREATE TABLE venues (
  id TEXT PRIMARY KEY NOT NULL,
  sort_order INTEGER NOT NULL,
  payload TEXT NOT NULL CHECK (json_valid(payload))
);
