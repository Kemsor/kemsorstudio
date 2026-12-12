ALTER TABLE talent_accounts
 ADD COLUMN contact_phone VARCHAR(16) NULL,
 ADD COLUMN base_state VARCHAR(100) NOT NULL DEFAULT '',
 ADD COLUMN director_formats JSON NULL,
 ADD COLUMN director_website VARCHAR(500) NOT NULL DEFAULT '';
