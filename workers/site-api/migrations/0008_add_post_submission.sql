-- One row per submitted form. The key outlives publication so a late retry
-- resolves to the existing post; the digest detects edits made before a retry.
-- Existing posts keep NULL (SQLite allows repeated NULLs in a UNIQUE index).
ALTER TABLE posts ADD COLUMN submission_key TEXT;
ALTER TABLE posts ADD COLUMN submission_digest TEXT;
CREATE UNIQUE INDEX idx_posts_submission_key ON posts(submission_key);
