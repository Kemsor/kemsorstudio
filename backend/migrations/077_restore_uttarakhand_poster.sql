UPDATE cms_media
SET filename = 'uttarakhand-landscape-poster.webp',
    size = 587012
WHERE id = 16 AND mime = 'image/webp'
  AND EXISTS (
    SELECT 1 FROM cms_entries
    WHERE id = 1430 AND type = 'production' AND slug = 'the-uttarakhand-story'
      AND image_id = 16
  );
