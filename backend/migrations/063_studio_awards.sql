CREATE TABLE studio_awards (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  kind ENUM('award','recognition','selection') NOT NULL,
  event_name VARCHAR(200) NOT NULL,
  event_year SMALLINT UNSIGNED NOT NULL,
  event_date DATE NULL,
  event_location VARCHAR(200) NOT NULL DEFAULT '',
  event_url VARCHAR(1500) NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  production_id INT UNSIGNED NULL,
  production_title VARCHAR(200) NULL,
  status ENUM('draft','published','archived') NOT NULL DEFAULT 'draft',
  revision INT UNSIGNED NOT NULL DEFAULT 1,
  FOREIGN KEY (production_id) REFERENCES cms_entries(id) ON DELETE SET NULL,
  INDEX studio_awards_listing (status,event_year,event_date,id)
);
