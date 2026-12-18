CREATE TABLE IF NOT EXISTS study_admin_activity (
  id INTEGER PRIMARY KEY,
  time TEXT NOT NULL,
  actor TEXT NOT NULL,
  feature TEXT NOT NULL CHECK (feature IN ('recipes', 'cbt')),
  action TEXT NOT NULL CHECK (action IN ('add', 'edit', 'delete', 'publish')),
  title TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS study_admin_activity_feature_time
  ON study_admin_activity(feature, time);
