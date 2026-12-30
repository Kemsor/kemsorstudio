CREATE TABLE IF NOT EXISTS news_coverage (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 title VARCHAR(240) NOT NULL,
 url VARCHAR(2048) NOT NULL,
 url_hash BINARY(32) NOT NULL UNIQUE,
 publisher VARCHAR(255) NOT NULL,
 summary VARCHAR(500) NOT NULL,
 banner MEDIUMBLOB,
 published_at DATETIME NULL,
 revision INT UNSIGNED NOT NULL DEFAULT 1,
 INDEX (published_at,id)
);

UPDATE cms_entries
SET status='archived', published_at=NULL, revision=revision+1, updated_at=UTC_TIMESTAMP()
WHERE type='media_partner' AND status='published' AND (
 (slug REGEXP '^sample-media-partner-[1-6]$' AND summary='Sample media partner. Replace before publishing the real partner list.' AND image_id IS NULL)
 OR (id=1540 AND slug='test' AND title='test' AND summary='test' AND image_id=27)
);
