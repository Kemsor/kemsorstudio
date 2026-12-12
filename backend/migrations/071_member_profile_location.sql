ALTER TABLE talent_accounts
 ADD COLUMN location_country CHAR(2) NULL,
 ADD COLUMN location_address VARCHAR(300) NOT NULL DEFAULT '';
