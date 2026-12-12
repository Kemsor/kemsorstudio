ALTER TABLE member_notifications
 ADD COLUMN shortlisted_by_id INT UNSIGNED NULL,
 ADD UNIQUE KEY member_notifications_shortlist (account_id, shortlisted_by_id),
 ADD FOREIGN KEY (shortlisted_by_id) REFERENCES talent_accounts(id) ON DELETE SET NULL;
