START TRANSACTION;

UPDATE cms_entries
SET slug = 'the-uttarakhand-story', revision = revision + 1,
    updated_at = UTC_TIMESTAMP(), updated_by = NULL
WHERE id = 1430 AND type = 'production' AND slug = 'uttarakhand-story';

SET @story_changed = ROW_COUNT();

INSERT INTO cms_entry_revisions(content_id, revision, action, snapshot, created_by)
SELECT id, revision, 'slug-change',
       JSON_OBJECT('type', type, 'title', title, 'slug', slug,
                   'summary', summary, 'body', body, 'image_id', image_id,
                   'metadata', JSON_EXTRACT(metadata, '$'), 'status', status,
                   'published_at', DATE_FORMAT(published_at, '%Y-%m-%d %H:%i:%s')), NULL
FROM cms_entries
WHERE @story_changed = 1 AND id = 1430 AND type = 'production' AND slug = 'the-uttarakhand-story';

COMMIT;
