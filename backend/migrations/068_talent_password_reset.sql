ALTER TABLE talent_accounts
  ADD COLUMN password_reset_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
  ADD COLUMN password_reset_expires_at DATETIME NULL,
  ADD COLUMN session_version INT UNSIGNED NOT NULL DEFAULT 0,
  ADD UNIQUE KEY talent_password_reset_hash (password_reset_hash);
