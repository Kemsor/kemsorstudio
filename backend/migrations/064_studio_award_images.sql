ALTER TABLE studio_awards
  ADD COLUMN image_id INT UNSIGNED NULL,
  ADD INDEX studio_awards_image (image_id),
  ADD CONSTRAINT studio_awards_image_fk
    FOREIGN KEY (image_id) REFERENCES cms_media(id) ON DELETE RESTRICT;
