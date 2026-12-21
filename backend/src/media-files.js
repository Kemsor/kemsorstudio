import {lstat,mkdir,readFile,rename,unlink,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {rows,json} from './db.js';

const storage=fileURLToPath(new URL('../storage/uploads/',import.meta.url));
// --hex-blob doubles the SQL payload. Leave room for the INSERT on 1 MiB servers.
const chunkSize=384*1024;
const poster=fileURLToPath(new URL('../../rain-temp/public/assets/supplied/uttarakhand-story-poster.jpeg',import.meta.url));

async function transaction(db,work){
 const connection=await db.getConnection();
 try{
  await connection.beginTransaction();
  const result=await work(connection);
  await connection.commit();
  return result;
 }catch(error){await connection.rollback();throw error;}
 finally{connection.release();}
}

// Always run inside the same transaction as the metadata insert.
export async function storeMedia(connection,id,bytes){
 if(!bytes.length)throw new Error('Empty media upload');
 for(let offset=0;offset<bytes.length;offset+=chunkSize){
  await rows(connection,'INSERT INTO cms_media_chunks(media_id,part,payload) VALUES(?,?,?)',
   [id,offset/chunkSize,bytes.subarray(offset,offset+chunkSize)]);
 }
}

export function insertMedia(db,values,bytes){
 return transaction(db,async connection=>{
  const result=await rows(connection,'INSERT INTO cms_media(filename,original_name,mime,size,alt,created_by,private_epk) VALUES(?,?,?,?,?,?,?)',values);
  await storeMedia(connection,result.insertId,bytes);
  return result;
 });
}

export async function importMedia(db,directory=storage){
 const report={imported:0,unavailable:0};
 const files=await rows(db,`SELECT m.id,m.filename,m.size FROM cms_media m
  LEFT JOIN cms_media_chunks c ON c.media_id=m.id AND c.part=0
  LEFT JOIN talent_accounts t ON t.image_id=m.id
  WHERE c.media_id IS NULL AND t.id IS NULL AND m.created_by IS NOT NULL`);
 for(const file of files){
  if(!/^[a-f0-9-]{36}\.(webp|jpg|jpeg|png|mp4|pdf|vtt)$/i.test(file.filename))continue;
  const location=path.join(directory,file.filename);
  const info=await lstat(location).catch(error=>{if(error.code!=='ENOENT')throw error;});
  if(!info?.isFile()||!info.size||info.size!==file.size){report.unavailable++;continue;}
  const bytes=await readFile(location);
  if(bytes.length!==file.size){report.unavailable++;continue;}
  await transaction(db,async connection=>{
   const [current]=await rows(connection,'SELECT id FROM cms_media WHERE id=? AND filename=? FOR UPDATE',[file.id,file.filename]);
   if(!current||(await rows(connection,'SELECT part FROM cms_media_chunks WHERE media_id=? LIMIT 1',[file.id])).length)return;
   await storeMedia(connection,file.id,bytes);
   report.imported++;
  });
 }
 return report;
}

// Called only after the route has checked the requester's access.
export async function mediaPath(db,id,file,directory=storage){
 const location=path.join(directory,path.basename(file.filename));
 const info=await lstat(location).catch(error=>{if(error.code!=='ENOENT')throw error;});
 if(info?.isFile()&&info.size===file.size)return location;
 const parts=await rows(db,'SELECT part,payload FROM cms_media_chunks WHERE media_id=? ORDER BY part',[id]);
 if(!parts.length){
  if(file.mime.startsWith('image/')){
   const entries=await rows(db,`SELECT image_id,metadata FROM cms_entries WHERE type='production'
    AND slug IN ('uttarakhand-story','the-uttarakhand-story') AND status='published'`);
   for(const entry of entries){
    const items=json(entry.metadata)?.production_media;
    const artwork=Array.isArray(items)&&items.find(item=>item?.type==='poster'&&item.url);
    if((artwork?.url||'/media/'+entry.image_id)==='/media/'+id)return poster;
   }
  }
  throw Object.assign(new Error('Media file unavailable.'),{status:404});
 }
 if(parts.some((part,index)=>part.part!==index)||parts.reduce((n,row)=>n+row.payload.length,0)!==file.size)
  throw new Error('Incomplete stored media');
 await mkdir(directory,{recursive:true});
 const temporary=location+'.'+randomUUID()+'.tmp';
 try{
  await writeFile(temporary,Buffer.concat(parts.map(row=>row.payload)),{mode:0o600,flag:'wx'});
  await rename(temporary,location);
 }finally{await unlink(temporary).catch(()=>{});}
 return location;
}
