UPDATE cms_entries
SET status='archived', published_at=NULL, updated_at=UTC_TIMESTAMP(), revision=revision+1
WHERE type='press_coverage' AND status<>'archived';
