import {completeAttachmentSql} from './enquiry-attachments.js';
import {lstat} from 'node:fs/promises';
import path from 'node:path';
import {rows} from './db.js';

// These columns store server-generated names, not the uploaded documents themselves.
// Keep paths, client names and submission contents out of the operations log.
const references=[
 ['resumes','career_applications','resume_filename','career-resumes'],
 ['enquiryAttachments','cms_enquiries','attachment_filename','uploads'],
 ['projectScripts','production_projects','script_filename','uploads'],
 ['submittedScripts','filmdesk_submissions','script_filename','uploads'],
];

export async function checkPrivateFiles(db,root,tables){
 const counts={};
 for(const [category,table,column,folder] of references){
  if(!tables.includes(table))continue;
  const stored=table==='cms_enquiries'&&tables.includes('cms_enquiry_attachment_chunks')
   ?'id IN ('+completeAttachmentSql+')':'FALSE';
  const files=await rows(db,`SELECT DISTINCT ${column} AS filename, ${stored} AS stored FROM ${table} WHERE ${column} IS NOT NULL`);
  const directory=path.join(root,'backend/storage',folder);
  if(files.some(file=>!file.stored)){
   const dir=await lstat(directory).catch(()=>null);
   if(!dir?.isDirectory())throw new Error('Unavailable private storage for '+category);
  }
  for(const {filename,stored} of files){
   if(stored)continue;
   if(typeof filename!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(filename))throw new Error('Invalid private file reference for '+category);
   const file=await lstat(path.join(directory,filename)).catch(()=>null);
   if(!file?.isFile()||!file.size)throw new Error('Missing or empty private file for '+category);
  }
  counts[category]=files.length;
 }
 if(tables.includes('casting_applications')){
  const [row]=await rows(db,'SELECT COUNT(*) AS total FROM casting_applications');
  counts.castingApplications=Number(row.total);
 }
 return counts;
}

// Hourly housekeeping can push weekly backups out of the general activity log.
export async function backupStatus(db,env=process.env){
 const history=await rows(db,`SELECT job,status,finished_at,summary FROM cms_operations_runs
  WHERE id IN (SELECT MAX(id) FROM cms_operations_runs
   WHERE job IN ('backup-database','backup-application','recovery-drill')
   GROUP BY job,status) ORDER BY id DESC`);
 const jobs=['backup-database','backup-application','recovery-drill'].map(job=>{
  const latest=history.find(row=>row.job===job);
  const success=history.find(row=>row.job===job&&row.status==='success');
  const summary=typeof success?.summary==='string'?JSON.parse(success.summary):success?.summary;
  return {job,latest:latest?.status??'no record',lastSuccess:success?.finished_at??null,
   ...(job==='recovery-drill'?{kind:summary?.kind??null}:{offsite:summary?.offsite??null}),
   coverage:summary?.coverage??null};
 });
 return {workerEnabled:env.OPERATIONS_ENABLED!=='false'&&env.BACKUP_ENABLED==='true',
  offsiteConfigured:Boolean(env.BACKUP_REMOTE_HOST&&env.BACKUP_REMOTE_DIR),jobs};
}
