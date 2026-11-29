START TRANSACTION;

DELETE FROM cms_entries
WHERE type = 'news'
  AND (id, SHA2(CONCAT_WS(CHAR(0), slug, title, summary, body), 256)) IN (
    (1, '8fbaf3843f847a8f59498731efc4693c07cdf0c61547462c11ec3396fcf51d66'),
    (2, 'a5bceed96ae6ca519de1acc24bd5b3f6db219a550363179b225a5b63455a35ca'),
    (3, 'b708942f06ca2cf07a37e8f5176ffc57a8ab343c31dad278690c75e58c58f08e')
  )
  AND NOT EXISTS (
    SELECT 1 FROM cms_news_campaigns WHERE news_id = cms_entries.id
  );

UPDATE cms_entries
SET status = 'archived', revision = revision + 1, updated_at = UTC_TIMESTAMP()
WHERE type = 'news'
  AND (id, SHA2(CONCAT_WS(CHAR(0), slug, title, summary, body), 256)) IN (
    (1, '8fbaf3843f847a8f59498731efc4693c07cdf0c61547462c11ec3396fcf51d66'),
    (2, 'a5bceed96ae6ca519de1acc24bd5b3f6db219a550363179b225a5b63455a35ca'),
    (3, 'b708942f06ca2cf07a37e8f5176ffc57a8ab343c31dad278690c75e58c58f08e')
  )
  AND status <> 'archived';

COMMIT;
