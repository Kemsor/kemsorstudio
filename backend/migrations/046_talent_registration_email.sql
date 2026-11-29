ALTER TABLE cms_email_outbox
 ADD COLUMN talent_account_id INT UNSIGNED NULL,
 ADD CONSTRAINT fk_outbox_talent_account FOREIGN KEY(talent_account_id) REFERENCES talent_accounts(id) ON DELETE CASCADE;
