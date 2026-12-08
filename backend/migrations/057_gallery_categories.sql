CREATE TABLE IF NOT EXISTS cms_gallery_categories (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(100) NOT NULL,
 slug VARCHAR(110) NOT NULL UNIQUE
);
ALTER TABLE cms_gallery_items
 ADD COLUMN category_id INT UNSIGNED NULL,
 ADD COLUMN poster_url VARCHAR(1500) NOT NULL DEFAULT '',
 ADD COLUMN captions_url VARCHAR(1500) NOT NULL DEFAULT '',
 ADD COLUMN captions_language VARCHAR(35) NOT NULL DEFAULT 'en',
 ADD INDEX gallery_category_date(category_id,status,item_date,id),
 ADD FOREIGN KEY(category_id) REFERENCES cms_gallery_categories(id) ON DELETE RESTRICT;

INSERT IGNORE INTO cms_gallery_categories(name,slug) VALUES('KEMSOR Showreel','kemsor-showreel');

INSERT INTO cms_gallery_items(kind,title,description,item_date,destination,poster_url,captions_url,captions_language,category_id,collection)
SELECT 'video',
 LEFT(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.published,CONCAT('$."',v.slot,'.label"'))),v.title),200),
 LEFT(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.published,CONCAT('$."',v.slot,'.description"'))),''),600),
 UTC_DATE(),
 COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.published,CONCAT('$."',v.slot,'.src"'))),v.src),
 COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.published,CONCAT('$."',v.slot,'.poster"'))),v.poster),
 COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.published,CONCAT('$."',v.slot,'.captions"'))),''),
 COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.published,CONCAT('$."',v.slot,'.language"'))),'en'),
 c.id,'showreel'
FROM (
 SELECT 'showreel-1' slot,1 position,'City stories' title,'/assets/motion-films/city-conversation-preview.mp4' src,'/assets/motion-films/city-conversation.webp' poster
 UNION ALL SELECT 'showreel-2',2,'Period worlds','/assets/motion-films/period-intrigue-preview.mp4','/assets/motion-films/period-intrigue.webp'
 UNION ALL SELECT 'showreel-3',3,'Stories in motion','/assets/motion-films/field-encounter-preview.mp4','/assets/motion-films/field-encounter.webp'
 UNION ALL SELECT 'showreel-4',4,'The big screen','/assets/motion-films/theatre-facade.mp4','/assets/motion-films/theatre-facade-960.webp'
) v
CROSS JOIN cms_gallery_categories c
LEFT JOIN cms_site_modules s ON s.module_key='videos'
WHERE c.slug='kemsor-showreel'
 AND NOT EXISTS (SELECT 1 FROM cms_gallery_items WHERE collection='showreel')
 AND NOT EXISTS (SELECT 1 FROM cms_settings WHERE name='showreel_library_enabled')
 AND COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.published,CONCAT('$."',v.slot,'.enabled"'))),'true') <> 'false'
 AND COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.published,CONCAT('$."',v.slot,'.src"'))),v.src) <> ''
ORDER BY COALESCE(CAST(JSON_UNQUOTE(JSON_EXTRACT(s.published,CONCAT('$."',v.slot,'.position"'))) AS UNSIGNED),v.position) DESC, v.position DESC;

UPDATE cms_gallery_items g
JOIN cms_gallery_categories c ON c.slug='kemsor-showreel'
SET g.category_id=c.id,g.updated_at=g.updated_at
WHERE g.collection='showreel' AND g.category_id IS NULL;
