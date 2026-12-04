INSERT INTO cms_site_modules (module_key,draft,published,revision,updated_by,updated_at)
SELECT REPLACE(previous.module_key,'find-talent','talent-hunt'),previous.draft,previous.published,previous.revision,previous.updated_by,previous.updated_at
FROM cms_site_modules AS previous
WHERE previous.module_key IN ('seo:find-talent','hero:find-talent','faq:find-talent','images:%2Ffind-talent%2F')
ON DUPLICATE KEY UPDATE module_key=cms_site_modules.module_key;

UPDATE cms_site_module_revisions
SET module_key=REPLACE(module_key,'find-talent','talent-hunt')
WHERE module_key IN ('seo:find-talent','hero:find-talent','faq:find-talent','images:%2Ffind-talent%2F');

DELETE FROM cms_site_modules
WHERE module_key IN ('seo:find-talent','hero:find-talent','faq:find-talent','images:%2Ffind-talent%2F');
