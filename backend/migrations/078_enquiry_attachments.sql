CREATE TABLE IF NOT EXISTS cms_enquiry_attachment_chunks (
 enquiry_id INT UNSIGNED NOT NULL,
 part INT UNSIGNED NOT NULL,
 total_bytes INT UNSIGNED NOT NULL,
 payload MEDIUMBLOB NOT NULL,
 PRIMARY KEY (enquiry_id,part),
 FOREIGN KEY (enquiry_id) REFERENCES cms_enquiries(id) ON DELETE CASCADE
);
