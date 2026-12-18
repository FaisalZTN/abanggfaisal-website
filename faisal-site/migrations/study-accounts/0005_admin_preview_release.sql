CREATE TABLE IF NOT EXISTS study_admin_preview_release (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL,
  revision INTEGER NOT NULL,
  feature TEXT NOT NULL CHECK (feature IN ('recipes','cbt')),
  actor TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'queued' CHECK (state IN ('queued','building','deployed','failed')),
  created_at TEXT NOT NULL,
  UNIQUE (item_id, revision)
);
