CREATE TABLE IF NOT EXISTS member_notifications (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 account_id INT UNSIGNED NOT NULL,
 enquiry_id INT UNSIGNED NULL,
 casting_application_id INT UNSIGNED NULL,
 filmdesk_submission_id INT UNSIGNED NULL,
 title VARCHAR(160) NOT NULL,
 message TEXT NOT NULL,
 href VARCHAR(255) NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 read_at DATETIME NULL,
 FOREIGN KEY(account_id) REFERENCES talent_accounts(id) ON DELETE CASCADE,
 FOREIGN KEY(enquiry_id) REFERENCES talent_enquiries(id) ON DELETE CASCADE,
 FOREIGN KEY(casting_application_id) REFERENCES casting_applications(id) ON DELETE CASCADE,
 FOREIGN KEY(filmdesk_submission_id) REFERENCES filmdesk_submissions(id) ON DELETE CASCADE,
 INDEX(account_id,id),
 INDEX(account_id,read_at)
);
