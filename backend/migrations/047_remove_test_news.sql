START TRANSACTION;

UPDATE cms_entries
SET status = 'archived', revision = revision + 1, updated_at = UTC_TIMESTAMP()
WHERE type = 'news'
  AND status <> 'archived'
  AND BINARY summary = 'hi'
  AND BINARY body = 'hi'
  AND (
    (id = 656 AND BINARY slug = 'test15' AND BINARY title = 'test15')
    OR (id = 468 AND BINARY slug = 'test-10' AND BINARY title = 'test 10')
  );

DELETE FROM cms_entries
WHERE type = 'news'
  AND status = 'archived'
  AND BINARY summary = 'hi'
  AND BINARY body = 'hi'
  AND (
    (id = 656 AND BINARY slug = 'test15' AND BINARY title = 'test15')
    OR (id = 468 AND BINARY slug = 'test-10' AND BINARY title = 'test 10')
  )
  AND NOT EXISTS (
    SELECT 1 FROM cms_news_campaigns WHERE news_id = cms_entries.id
  );

COMMIT;
