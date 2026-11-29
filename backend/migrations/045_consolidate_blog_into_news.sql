START TRANSACTION;

INSERT IGNORE INTO cms_news_categories(name,created_by)
SELECT name,created_by FROM cms_blog_categories;

UPDATE cms_entry_revisions r
JOIN cms_entries e ON e.id=r.content_id AND e.type='blog'
SET r.snapshot=JSON_SET(
 JSON_REMOVE(r.snapshot,'$.metadata.category_ids'),
 '$.type','news','$.metadata.legacy_blog_slug',e.slug
)
WHERE JSON_UNQUOTE(JSON_EXTRACT(r.snapshot,'$.type'))='blog';

UPDATE cms_entries b
LEFT JOIN cms_entries n ON n.type='news' AND n.slug=b.slug
SET b.metadata=JSON_SET(JSON_REMOVE(b.metadata,'$.category_ids'),'$.legacy_blog_slug',b.slug),
 b.slug=IF(n.id IS NULL,b.slug,CONCAT('former-blog-',b.id,'-',UUID())),
 b.type='news',
 b.revision=b.revision+1
WHERE b.type='blog';

UPDATE cms_entries
SET metadata=JSON_SET(metadata,'$.page','press-media'),revision=revision+1
WHERE type='page' AND JSON_UNQUOTE(JSON_EXTRACT(metadata,'$.page'))='blog';

COMMIT;
