START TRANSACTION;

INSERT INTO cms_media (filename, original_name, mime, size, alt)
SELECT 'kemsor-dehradun-opening-ceremony.jpg', 'kemsor-dehradun-opening-ceremony.jpg', 'image/jpeg', 155163, 'Guests light the ceremonial lamp at the opening of KEMSOR Studios in Dehradun'
WHERE NOT EXISTS (SELECT 1 FROM cms_media WHERE filename = 'kemsor-dehradun-opening-ceremony.jpg');

INSERT INTO cms_media (filename, original_name, mime, size, alt)
SELECT 'kemsor-dehradun-opening-guests.jpg', 'kemsor-dehradun-opening-guests.jpg', 'image/jpeg', 155914, 'Guests pose in front of the KEMSOR Studios backdrop at the Dehradun opening'
WHERE NOT EXISTS (SELECT 1 FROM cms_media WHERE filename = 'kemsor-dehradun-opening-guests.jpg');

INSERT IGNORE INTO cms_news_categories (name) VALUES ('Studio announcements');

INSERT INTO cms_entries (type, title, slug, summary, body, image_id, metadata, status, published_at)
SELECT 'news', 'KEMSOR Studios Opens in Dehradun', 'kemsor-studios-opens-in-dehradun', 'Dev Raturi has opened a new creative space for film, talent and events in Uttarakhand.',
  'Dehradun, 25 November 2026: Actor and entrepreneur Dev Raturi has launched KEMSOR Studios, a new creative space for film, talent and events in Uttarakhand. Former DGP Anil Raturi inaugurated the studio, and former Chief Secretary Radha Raturi toured its facilities.

Named after Dev''s ancestral village in Tehri Garhwal, the studio offers film production, acting training, editing, post-production and podcasting, so local filmmakers no longer need to depend on Mumbai. Mumbai acting coach Harshal Panwar will train Uttarakhandi actors.

Its first film, The Uttarakhand Story, directed by Anuj Joshi, tells the story of the 1994 Rampur Tiraha incident and the statehood movement.',
  banner.id,
  JSON_OBJECT(
    'categories', JSON_ARRAY(category.name),
    'category_ids', JSON_ARRAY(category.id),
    'article_photo_url', CONCAT('/media/', photo.id),
    'article_photo_alt', photo.alt
  ),
  'published', UTC_TIMESTAMP()
FROM cms_media banner
JOIN cms_media photo ON photo.id = (SELECT MIN(id) FROM cms_media WHERE filename = 'kemsor-dehradun-opening-guests.jpg')
JOIN cms_news_categories category ON category.name = 'Studio announcements'
WHERE banner.id = (SELECT MIN(id) FROM cms_media WHERE filename = 'kemsor-dehradun-opening-ceremony.jpg')
  AND NOT EXISTS (SELECT 1 FROM cms_entries WHERE type = 'news' AND slug = 'kemsor-studios-opens-in-dehradun');

COMMIT;
