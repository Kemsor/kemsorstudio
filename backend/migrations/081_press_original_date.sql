ALTER TABLE news_coverage ADD COLUMN original_date DATE NULL;

UPDATE news_coverage
SET original_date='2026-11-25', revision=revision+1
WHERE original_date IS NULL AND url='https://www.himantar.com/uttarakhandi-films-to-rival-bollywood-actor-dev-raturi-launches-kemsor-studios/';
