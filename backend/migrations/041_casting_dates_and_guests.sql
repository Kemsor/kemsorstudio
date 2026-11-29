ALTER TABLE casting_calls ADD COLUMN opens_on DATE NULL AFTER location;
UPDATE casting_calls
SET opens_on=LEAST(deadline, DATE(DATE_ADD(COALESCE(published_at, created_at), INTERVAL 330 MINUTE)))
WHERE opens_on IS NULL;

ALTER TABLE casting_applications
 MODIFY account_id INT UNSIGNED NULL,
 ADD COLUMN guest_email VARCHAR(254) NULL,
 ADD UNIQUE KEY casting_guest_role (call_id, guest_email, role_key);
