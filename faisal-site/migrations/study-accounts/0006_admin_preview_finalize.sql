CREATE TRIGGER IF NOT EXISTS admin_preview_finalize
AFTER UPDATE OF state ON study_admin_preview_release
WHEN OLD.state='building' AND NEW.state='deployed'
BEGIN
  UPDATE study_admin_items SET published=json_object('title',NEW.title,'content',NEW.content),
    revision=revision+1 WHERE id=NEW.item_id AND feature=NEW.feature;
  INSERT INTO study_admin_activity(time,actor,feature,action,title)
    VALUES(strftime('%Y-%m-%dT%H:%M:%fZ','now'),NEW.actor,NEW.feature,'publish',NEW.title);
END;
