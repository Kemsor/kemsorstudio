SET @old_bio = 'He moved to China in 2005, and in the mid-2010s began acting in Chinese cinema and television. He has since appeared in more than 20 Chinese films and series, including The Ark and My Roommate Is a Detective, and his story has even found a place in a school textbook in Xi''an.';
SET @new_bio = 'He moved to China in 2005 and began acting in Chinese cinema and television in 2015. He has since appeared in more than 45 films and television dramas, including The Ark and My Roommate Is a Detective, and his story has even found a place in a school textbook in Xi''an.';

UPDATE cms_site_modules
SET draft = IF(BINARY JSON_UNQUOTE(JSON_EXTRACT(draft, '$."paragraphs.1"')) = @old_bio,
               JSON_REPLACE(draft, '$."paragraphs.1"', @new_bio), draft),
    published = IF(BINARY JSON_UNQUOTE(JSON_EXTRACT(published, '$."paragraphs.1"')) = @old_bio,
                   JSON_REPLACE(published, '$."paragraphs.1"', @new_bio), published),
    revision = revision + 1
WHERE module_key = 'leadership'
  AND (BINARY JSON_UNQUOTE(JSON_EXTRACT(draft, '$."paragraphs.1"')) = @old_bio
    OR BINARY JSON_UNQUOTE(JSON_EXTRACT(published, '$."paragraphs.1"')) = @old_bio);
