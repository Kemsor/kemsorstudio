// One-time run against the existing upload volume BEFORE replacing it.
import {readFile} from 'node:fs/promises';
import {createPool,rows} from '../src/db.js';
import {importMedia} from '../src/media-files.js';

const db=createPool();
try{
 await db.query(await readFile(new URL('../migrations/073_media_files.sql',import.meta.url),'utf8'));
 const report=await importMedia(db);
 const [summary]=await rows(db,`SELECT COUNT(*) AS protectedFiles,COALESCE(SUM(bytes),0) AS protectedBytes FROM
  (SELECT media_id,SUM(OCTET_LENGTH(payload)) AS bytes FROM cms_media_chunks GROUP BY media_id) stored
  JOIN cms_media m ON m.id=stored.media_id WHERE stored.bytes=m.size`);
 console.log({...report,...summary});
 const missing=await rows(db,`SELECT m.id FROM cms_media m
  LEFT JOIN talent_accounts t ON t.image_id=m.id
  LEFT JOIN (SELECT media_id,SUM(OCTET_LENGTH(payload)) AS bytes FROM cms_media_chunks GROUP BY media_id) stored
  ON m.id=stored.media_id WHERE t.id IS NULL AND m.filename NOT IN
   ('kemsor-dehradun-opening-ceremony.jpg','kemsor-dehradun-opening-guests.jpg')
  AND (stored.bytes IS NULL OR stored.bytes<>m.size)`);
 if(missing.length){
  console.error('Unprotected media IDs:',missing.map(row=>row.id).join(', '));
  process.exitCode=1;
 }
}finally{await db.end();}
