ALTER TABLE quiz_login ADD COLUMN study_access INTEGER NOT NULL DEFAULT 0;

CREATE TABLE study_membership (
  user_id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'eligible'
    CHECK (status IN ('eligible', 'pending', 'approved', 'rejected', 'blocked')),
  requested_at TEXT,
  last_login_at TEXT NOT NULL,
  last_login_result TEXT NOT NULL CHECK (last_login_result IN ('verified', 'blocked')),
  decided_by TEXT,
  decided_at TEXT
);

CREATE TABLE study_membership_decision (
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL,
  previous_status TEXT NOT NULL,
  status TEXT NOT NULL,
  actor TEXT NOT NULL,
  decided_at TEXT NOT NULL
);

CREATE TRIGGER study_membership_record_decision
AFTER UPDATE OF status ON study_membership
WHEN NEW.status != OLD.status AND NEW.status != 'pending'
BEGIN
  INSERT INTO study_membership_decision (user_id, previous_status, status, actor, decided_at)
  VALUES (NEW.user_id, OLD.status, NEW.status, NEW.decided_by, NEW.decided_at);
  DELETE FROM quiz_login WHERE user_id = NEW.user_id AND study_access = 1 AND NEW.status = 'blocked';
END;
