ALTER TABLE talent_accounts
 ADD COLUMN email_verified_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
 ADD COLUMN email_verification_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL UNIQUE,
 ADD COLUMN email_verification_expires_at DATETIME NULL;
