import {lstat,readFile} from 'node:fs/promises';
import {rows} from './db.js';

const uploads=new URL('../storage/uploads/',import.meta.url);
// Keep hex-encoded backup statements below the 1 MiB packet limit.
const chunkSize=384*1024;

export async function storeEnquiryAttachment(connection,id,bytes){
 if(!bytes.length)throw new Error('Empty enquiry attachment');
 for(let offset=0;offset<bytes.length;offset+=chunkSize){
  await rows(connection,'INSERT INTO cms_enquiry_attachment_chunks(enquiry_id,part,total_bytes,payload) VALUES(?,?,?,?)',
   [id,offset/chunkSize,bytes.length,bytes.subarray(offset,offset+chunkSize)]);
 }
}

export const completeAttachmentSql=`SELECT enquiry_id FROM cms_enquiry_attachment_chunks
 GROUP BY enquiry_id HAVING MIN(part)=0 AND MAX(part)+1=COUNT(*)
 AND MIN(total_bytes)=MAX(total_bytes) AND SUM(OCTET_LENGTH(payload))=MAX(total_bytes)`;

export async function enquiryAttachment(db,enquiry,download=false){
 const name=enquiry.attachment_filename;
 if(!name||!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(name))return null;
 const file=new URL(name,uploads);
 try{
  const stat=await lstat(file);
  if(stat.isFile()&&stat.size)return download?await readFile(file):true;
 }catch(error){
  if(error.code!=='ENOENT')throw error;
 }
 const [stored]=await rows(db,'SELECT enquiry_id FROM ('+completeAttachmentSql+') AS complete WHERE enquiry_id=?',[enquiry.id]);
 if(!stored)return null;
 if(!download)return true;
 const parts=await rows(db,'SELECT payload,total_bytes FROM cms_enquiry_attachment_chunks WHERE enquiry_id=? ORDER BY part',[enquiry.id]);
 const bytes=Buffer.concat(parts.map(part=>part.payload));
 return bytes.length===parts[0]?.total_bytes?bytes:null;
}
