START TRANSACTION;

SET @story_id = (SELECT id FROM cms_entries
  WHERE type = 'news' AND slug = 'the-uttarakhand-story-revisits-the-events-of-1994-at-rampur-tiraha'
    AND image_id IN (SELECT id FROM cms_media WHERE filename = 'uttarakhand-story-banner.webp') FOR UPDATE);

INSERT INTO cms_media(filename, original_name, mime, size, alt)
SELECT 'uttarakhand-story-logo.webp', 'uttarakhand-story-logo.webp', 'image/webp', 416108,
       'The Uttarakhand Story and Kemsor Studios logos above the words ‘The untold story of 1994’, beside two faces and a line of buses.'
WHERE @story_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM cms_media WHERE filename = 'uttarakhand-story-logo.webp');

UPDATE cms_entries
SET image_id = (SELECT MIN(id) FROM cms_media WHERE filename = 'uttarakhand-story-logo.webp'),
    revision = revision + 1, updated_at = UTC_TIMESTAMP(), updated_by = NULL
WHERE id = @story_id;

INSERT INTO cms_entry_revisions(content_id, revision, action, snapshot, created_by)
SELECT id, revision, 'banner-change',
       JSON_OBJECT('type', type, 'title', title, 'slug', slug,
                   'summary', summary, 'body', body, 'image_id', image_id,
                   'metadata', JSON_EXTRACT(metadata, '$'), 'status', status,
                   'published_at', DATE_FORMAT(published_at, '%Y-%m-%d %H:%i:%s')), NULL
FROM cms_entries WHERE id = @story_id;

COMMIT;
