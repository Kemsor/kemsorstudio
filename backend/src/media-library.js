import {lstat} from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import {rows,json} from './db.js';
import {hasContentModule,hasModule} from './admin-modules.js';
import {mediaPath} from './media-files.js';

export const bundledNewsPhotos = new Set(['kemsor-dehradun-opening-ceremony.jpg','kemsor-dehradun-opening-guests.jpg','uttarakhand-story-banner.webp','uttarakhand-story-logo.webp','uttarakhand-landscape-poster.webp']);
const suffix={'video/mp4':'/video.mp4','application/pdf':'/document.pdf','text/vtt':'/captions.vtt'};

// Never offer member portraits, including replaced portraits, as studio assets.
const libraryScope=`NOT EXISTS(SELECT 1 FROM talent_accounts t WHERE t.image_id=m.id)
 AND NOT EXISTS(SELECT 1 FROM member_portraits p WHERE p.media_id=m.id)
 AND NOT (m.created_by IS NULL AND m.alt LIKE '% portfolio portrait' AND m.filename REGEXP '^[a-fA-F0-9-]{36}[.](png|jpg|jpeg|webp)$')`;

export async function libraryFiles(db,ids){
 const where=ids?' AND m.id IN ('+ids.map(()=>'?').join(',')+')':'';
 return rows(db,`SELECT m.* FROM cms_media m WHERE ${libraryScope}${where} ORDER BY m.id DESC ${ids?'FOR UPDATE':''}`,ids||[]);
}

function collectIds(value,ids){
 if(typeof value==='string'){
  for(const match of value.matchAll(/\/media\/(\d+)\b/g))ids.add(Number(match[1]));
 }else if(value&&typeof value==='object'){
  for(const [key,child] of Object.entries(value)){
   if(['image_id','media_id','video_id'].includes(key)&&/^\d+$/.test(child))ids.add(Number(child));
   else collectIds(child,ids);
  }
 }
}

// Used both for the library and the final check inside the deletion transaction.
export async function attachUsage(db,files,user){
 const index=new Map(files.map(file=>[file.id,file]));
 for(const file of files){
  file.url='/media/'+file.id+(suffix[file.mime]||'');
  file.references=[];
 }
 function record(ids,label,status,module,group='content',href){
  const visible=hasModule(user,module)||hasContentModule(user,module);
  for(const id of ids){
   const file=index.get(id);
   if(file)file.references.push({label:visible?label:'Restricted content',status,group,href:visible?href:null});
  }
 }
 function fields(...values){
  const ids=new Set();
  for(const value of values)collectIds(value,ids);
  return ids;
 }
 for(const e of await rows(db,`SELECT id,type,title,status,image_id,metadata,body,published_at>UTC_TIMESTAMP() AS scheduled FROM cms_entries
  WHERE image_id IS NOT NULL OR body LIKE '%/media/%' OR metadata LIKE '%media%' OR metadata LIKE '%image_id%'`)){
  record(fields({image_id:e.image_id},json(e.metadata),e.body),e.type.replaceAll('_',' ')+' · '+e.title,e.scheduled&&e.status==='published'?'scheduled':e.status,e.type,'content','/admin/content/'+e.id);
 }
 for(const g of await rows(db,'SELECT id,title,image_id,video_id,status,destination,collection FROM cms_gallery_items'))
  record(fields(g),(g.collection==='showreel'?'Showreel':'Gallery')+' · '+g.title,g.status,'gallery','content',g.collection==='showreel'?'/admin/showreels':'/admin/gallery');
 for(const a of await rows(db,'SELECT id,title,image_id,status FROM studio_awards WHERE image_id IS NOT NULL'))
  record(fields(a),'Award · '+a.title,a.status,'awards','content','/admin/awards/'+a.id);
 for(const p of await rows(db,'SELECT id,name,image_id,status FROM production_people WHERE image_id IS NOT NULL'))
  record(fields(p),'Profile · '+p.name,p.status,'production','person','/admin/people/'+p.id);
 for(const row of await rows(db,'SELECT name,value FROM cms_settings WHERE value LIKE \'%/media/%\''))
  record(fields(json(row.value)),'Setting · '+row.name,'published','settings');
 for(const s of await rows(db,'SELECT module_key,draft,published FROM cms_site_modules')){
  const href='/admin/site-content/edit?key='+encodeURIComponent(s.module_key);
  for(const status of ['draft','published'])record(fields(json(s[status])),s.module_key,status,'site_content','website',href);
 }
 for(const s of await rows(db,'SELECT kind,slug,draft,published FROM cms_managed_content')){
  for(const status of ['draft','published'])record(fields(json(s[status])),s.kind+':'+s.slug,status,s.kind==='legal'?'legal':'site_content','website');
 }
 const history=[
  `SELECT r.snapshot,r.revision,e.type AS module_name,e.title AS label FROM cms_entry_revisions r JOIN cms_entries e ON e.id=r.content_id`,
  `SELECT r.snapshot,r.revision,'site_content' AS module_name,r.module_key AS label FROM cms_site_module_revisions r`,
  `SELECT r.snapshot,r.revision,'site_content' AS module_name,CONCAT(d.kind,':',d.slug) AS label FROM cms_managed_revisions r JOIN cms_managed_content d ON d.id=r.content_id`
 ];
 for(const query of history){
  for(const item of await rows(db,query+" WHERE r.snapshot LIKE '%media%' OR r.snapshot LIKE '%image_id%'")){
   record(fields(json(item.snapshot)),item.label+' · revision '+item.revision,'history',item.module_name,'history');
  }
 }
 for(const file of files){
  const refs=file.references;
  file.uses=refs.length;
  file.archived=refs.some(r=>r.status==='archived');
  file.published_use=refs.some(r=>r.status==='published');
  file.active=refs.some(r=>['published','scheduled','draft'].includes(r.status));
  file.historyOnly=refs.length>0&&refs.every(r=>r.status==='history');
 }
}

const checked=new Map();
export async function inspectFile(db,file,root){
 const bundled=bundledNewsPhotos.has(file.filename);
 const location=path.join(root,bundled?'public/news-assets':'storage/uploads',path.basename(file.filename));
 let target=location;
 let info=await lstat(location).catch(error=>{if(error.code!=='ENOENT')throw error;});
 if(!info?.isFile()||!info.size||(!bundled&&info.size!==file.size)){
  if(bundled)return 'Missing file';
  if(!file.mime.startsWith('image/')){
   const [parts]=await rows(db,'SELECT SUM(OCTET_LENGTH(payload)) AS bytes,COUNT(*) AS parts,MAX(part) AS last_part FROM cms_media_chunks WHERE media_id=?',[file.id]);
   if(!parts.parts)return 'Missing file';
   return Number(parts.bytes)===file.size&&parts.last_part===parts.parts-1?null:'Incomplete file';
  }
  try{target=await mediaPath(db,file.id,file);}
  catch(error){
   if(error.status===404)return 'Missing file';
   if(error.message==='Incomplete stored media')return 'Incomplete file';
   throw error;
  }
  if(target!==location)return 'Missing original · fallback in use';
  info=await lstat(target);
 }
 if(!file.mime.startsWith('image/'))return null;
 const key=target+':'+info.size+':'+info.mtimeMs;
 if(checked.has(key))return checked.get(key);
 const problem=await sharp(target,{limitInputPixels:100000000,failOn:'error'}).resize(16,16).toBuffer()
  .then(()=>null,()=> 'Unreadable image');
 if(checked.size>=1000)checked.delete(checked.keys().next().value);
 checked.set(key,problem);
 return problem;
}

export async function mediaLibrary(db,user,root){
 const files=await libraryFiles(db);
 await attachUsage(db,files,user);
 // Bound simultaneous decodes and database restores on shared hosting.
 for(let i=0;i<files.length;i+=3){
  await Promise.all(files.slice(i,i+3).map(async file=>{file.problem=await inspectFile(db,file,root);}));
 }
 return files;
}
