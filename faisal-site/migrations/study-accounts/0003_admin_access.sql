ALTER TABLE quiz_login ADD COLUMN admin_email_hash TEXT;
CREATE TABLE study_admin_access (
  email_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  permissions TEXT NOT NULL
);

CREATE TABLE study_admin_items (
  id TEXT PRIMARY KEY,
  feature TEXT NOT NULL CHECK(feature IN ('recipes','cbt')),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  published TEXT
);
