ALTER TABLE cms_gallery_items
 ADD COLUMN collection ENUM('gallery','showreel') NOT NULL DEFAULT 'gallery',
 ADD INDEX gallery_collection_date(collection,status,item_date,id),
 ADD INDEX gallery_collection_recent(collection,status,id);
