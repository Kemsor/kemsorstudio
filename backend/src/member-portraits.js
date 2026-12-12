import {readFile,stat} from 'node:fs/promises';
import sharp from 'sharp';
import {rows} from './db.js';
import {optimizeImage} from './image-optimizer.js';

const legacyStorage=new URL('../storage/uploads/',import.meta.url);
const legacyFilename=/^[a-f0-9-]{36}\.(?:png|jpe?g|webp)$/i;

export async function encodeMemberPortrait(file){
 const {buffer:image}=await optimizeImage(file,1400);
 const avatar=await sharp(image).resize({width:320,height:320,fit:'inside',withoutEnlargement:true})
  .webp({quality:77,effort:3}).toBuffer();
 return {image,avatar};
}

export async function memberPortraitAvailable(db,mediaId){
 if(!mediaId)return false;
 const [record]=await rows(db,`SELECT m.filename,p.media_id AS portrait_media_id
  FROM cms_media m LEFT JOIN member_portraits p ON p.media_id=m.id WHERE m.id=?`,[mediaId]);
 if(record?.portrait_media_id)return true;
 if(!record||!legacyFilename.test(record.filename))return false;
 return (await stat(new URL(record.filename,legacyStorage)).catch(()=>null))?.isFile()||false;
}

export async function importLegacyMemberPortraits(db,storage=legacyStorage){
 const portraits=await rows(db,`SELECT a.id AS account_id,m.id AS media_id,m.filename
  FROM talent_accounts a JOIN cms_media m ON m.id=a.image_id
  LEFT JOIN member_portraits p ON p.account_id=a.id
  WHERE p.account_id IS NULL AND m.mime LIKE 'image/%'`);
 let imported=0,unavailable=0;
 for(const portrait of portraits){
  if(!legacyFilename.test(portrait.filename)){unavailable++;continue;}
  let encoded;
  try{
   encoded=await encodeMemberPortrait({buffer:await readFile(new URL(portrait.filename,storage))});
  }catch(error){
   if(error.code!=='ENOENT'&&error.status!==422)throw error;
   unavailable++;continue;
  }
  const result=await rows(db,`INSERT IGNORE INTO member_portraits(account_id,media_id,image,avatar)
   SELECT id,image_id,?,? FROM talent_accounts WHERE id=? AND image_id=?`,
  [encoded.image,encoded.avatar,portrait.account_id,portrait.media_id]);
  imported+=result.affectedRows;
 }
 return {imported,unavailable};
}
