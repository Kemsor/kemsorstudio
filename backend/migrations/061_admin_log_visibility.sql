ALTER TABLE cms_audit
 ADD COLUMN log_cleared_at DATETIME NULL,
 ADD INDEX audit_log_visibility (log_cleared_at,id);

ALTER TABLE cms_email_outbox
 ADD COLUMN log_cleared_at DATETIME NULL,
 ADD INDEX email_log_visibility (log_cleared_at,id);
