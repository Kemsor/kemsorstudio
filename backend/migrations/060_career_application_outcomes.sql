ALTER TABLE career_applications
 MODIFY status ENUM('new','reviewing','shortlisted','rejected','accepted','on_hold') NOT NULL DEFAULT 'new';
