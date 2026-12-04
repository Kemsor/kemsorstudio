import {Router} from 'express';
import {rows,audit} from './db.js';

const validId=value=>/^[1-9]\d{0,9}$/.test(value);
const validDate=value=>/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)&&new Date(value+'T00:00Z').toJSON()?.slice(0,10)===value;
const statuses=['published','archived'];
const currentDate=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date());
const newsMediaReferences=(image,metadata)=>`(${image}=m.id
 OR JSON_SEARCH(${metadata},'one',CONCAT('/media/',m.id)) IS NOT NULL
 OR JSON_SEARCH(${metadata},'one',CONCAT('/media/',m.id,'/video.mp4')) IS NOT NULL)`;
const availableToGallery=`NOT EXISTS(SELECT 1 FROM cms_entries e WHERE e.type='news' AND ${newsMediaReferences('e.image_id','e.metadata')})
 AND NOT EXISTS(SELECT 1 FROM cms_entry_revisions r JOIN cms_entries e ON e.id=r.content_id
 WHERE e.type='news' AND ${newsMediaReferences("JSON_EXTRACT(r.snapshot,'$.image_id')","JSON_EXTRACT(r.snapshot,'$.metadata')")})`;
const ensure=(condition,message,status=422)=>{
 if(!condition)throw Object.assign(new Error(message),{status});
};
const field=(value,max,label)=>{
 ensure(typeof value==='string'&&value.length<=max,`${label} must be up to ${max} characters.`);
 return value.trim();
};

function galleryFields(body,showreel,previous){
 const kind=showreel?'video':body.kind;
 ensure(kind==='photo'||kind==='video','Choose photo or video.');
 const title=field(body.title??'',200,'Title');
 const description=field(body.description??'',600,'Short description');
 const itemDate=showreel?(previous?.item_date||currentDate()):field(body.item_date??'',10,'Date');
 const destination=showreel?'':field(body.destination??'',1500,'Destination URL');
 ensure(showreel||title,'Enter a title.');
 ensure(validDate(itemDate),'Enter a valid full date.');
 if(destination){
  let url;
  try{url=new URL(destination,'https://gallery.invalid');}catch{}
  ensure(url&&!url.username&&!url.password&&!/[\\\s\x00-\x1f\x7f]/.test(destination)&&(destination.startsWith('https://')||/^\/(?!\/)/.test(destination)),
   'Use a complete HTTPS URL or a local path beginning with one slash.');
 }
 const imageId=body.image_id||null;
 const videoId=kind==='video'?(body.video_id||null):null;
 ensure([imageId,videoId].every(id=>id===null||typeof id==='string'&&validId(id)),'Choose media from the library.');
 ensure(kind==='photo'?imageId:videoId||destination,kind==='photo'?'Choose a photo.':'Choose an MP4 or enter a video URL.');
 return {kind,title,description,itemDate,imageId,videoId,destination};
}

export function galleryRouter(db){
 const router=Router();
 router.get('/api/gallery',async(req,res)=>{
  const year=req.query.year??'';
  const kind=req.query.kind??'';
  ensure(typeof year==='string'&&(!year||/^[1-9]\d{3}$/.test(year)),'Choose a valid year.');
  ensure(['','photo','video'].includes(kind),'Choose a valid media type.');
  const page=Math.max(1,Math.min(10000,Number.parseInt(req.query.page,10)||1));
  const limit=24;
  const filters=[year&&'AND g.item_date BETWEEN ? AND ?',kind&&'AND g.kind=?'].filter(Boolean).join(' ');
  const params=[...(year?[`${year}-01-01`,`${year}-12-31`]:[]),...(kind?[kind]:[])];
  const [items,years]=await Promise.all([
   rows(db,`SELECT g.id,g.kind,g.title,g.description,g.item_date,g.image_id,g.video_id,g.destination,m.alt
     FROM cms_gallery_items g LEFT JOIN cms_media m ON m.id=g.image_id WHERE g.collection='gallery' AND g.status='published' ${filters}
     ORDER BY g.item_date DESC,g.id DESC LIMIT ? OFFSET ?`,[...params,limit+1,(page-1)*limit]),
   rows(db,"SELECT DISTINCT YEAR(item_date) AS year FROM cms_gallery_items WHERE collection='gallery' AND status='published' ORDER BY year DESC"),
  ]);
  res.set('Cache-Control','no-store').json({items:items.slice(0,limit),years:years.map(record=>record.year),page,hasMore:items.length>limit});
 });

 router.get('/api/showreels',async(req,res)=>{
  const page=Math.max(1,Math.min(10000,Number.parseInt(req.query.page,10)||1));
  const limit=req.query.latest==='1'?5:12;
  const [items,library]=await Promise.all([
   rows(db,`SELECT id,title,description,item_date,image_id,video_id,UNIX_TIMESTAMP(created_at) AS posted_at FROM cms_gallery_items
    WHERE collection='showreel' AND status='published' ORDER BY id DESC LIMIT ? OFFSET ?`,[limit+1,(page-1)*limit]),
   rows(db,"SELECT 1 FROM cms_settings WHERE name='showreel_library_enabled'"),
  ]);
  const showreels=items.slice(0,limit).map(item=>({
   ...item,posted_at:item.posted_at==null?null:new Date(item.posted_at*1000).toISOString(),
  }));
  res.set('Cache-Control','no-store').json({items:showreels,configured:items.length>0||library.length>0,hasMore:items.length>limit});
 });

 registerMediaCollection(router,db,'gallery');
 registerMediaCollection(router,db,'showreel');
 return router;
}

function registerMediaCollection(router,db,collection){
 const showreel=collection==='showreel';
 const adminPath=showreel?'/admin/showreels':'/admin/gallery';
 const publicPath=showreel?'/showreel/':'/gallery/';
 const collectionTitle=showreel?'Kemsor Showreels':'Gallery';
 const itemLabel=showreel?'showreel':'gallery item';
 const view={showreel,adminPath,publicPath,collectionTitle,itemLabel};
 const order=showreel?'id DESC':'item_date DESC,id DESC';

 router.use(adminPath,(req,res,next)=>{
  res.set('Cache-Control','no-store');
  if(req.user?.role==='admin')return next();
  next(Object.assign(new Error('Administrator access required.'),{status:403}));
 });

 router.get(adminPath,async(req,res)=>{
  const status=statuses.includes(req.query.status)?req.query.status:'';
  const page=Math.max(1,Math.min(10000,Number.parseInt(req.query.page,10)||1));
  const items=await rows(db,`SELECT id,kind,title,item_date,status,revision FROM cms_gallery_items WHERE collection=? AND (?='' OR status=?)
    ORDER BY ${order} LIMIT 31 OFFSET ?`,[collection,status,status,(page-1)*30]);
  res.render('gallery-admin',{...view,items:items.slice(0,30),status,page,hasMore:items.length>30});
 });

 const edit=async(req,res,record,error='',attached=record)=>{
  const media=await rows(db,`SELECT m.id,m.mime,m.original_name,m.alt FROM cms_media m
   WHERE (m.mime LIKE 'image/%' OR m.mime='video/mp4') AND m.private_epk=0
   AND NOT EXISTS(SELECT 1 FROM talent_accounts t WHERE t.image_id=m.id)
   AND (m.id IN (?,?) OR (${availableToGallery})) ORDER BY m.id DESC`,[attached?.image_id??null,attached?.video_id??null]);
  res.render('gallery-edit',{...view,record,media,error});
 };
 const getItem=async id=>{
  ensure(validId(id),`${collectionTitle} entry not found.`,404);
  const [item]=await rows(db,'SELECT * FROM cms_gallery_items WHERE id=? AND collection=?',[id,collection]);
  ensure(item,`${collectionTitle} entry not found.`,404);
  return item;
 };
 router.get(adminPath+'/new',(req,res)=>edit(req,res,{kind:showreel?'video':'photo',status:'published',item_date:currentDate()}));
 router.get(adminPath+'/:id',async(req,res)=>edit(req,res,await getItem(req.params.id)));

 router.post(adminPath+'/save',async(req,res)=>{
  const id=req.body.id||null;
  const previous=id?await getItem(id):null;
  const connection=await db.getConnection();
  try{
   ensure(!previous||String(previous.revision)===req.body.revision,'This item changed. Reopen it before saving.',409);
   const data=galleryFields(req.body,showreel,previous);
   const {kind,title,description,itemDate,imageId,videoId,destination}=data;
   await connection.beginTransaction();
   for(const [mediaId,kind,originalId] of [[imageId,'image/%',previous?.image_id],[videoId,'video/mp4',previous?.video_id]]){
    if(!mediaId)continue;
    const [available]=await rows(connection,`SELECT m.id FROM cms_media m WHERE m.id=? AND m.mime LIKE ? AND m.private_epk=0
      AND NOT EXISTS(SELECT 1 FROM talent_accounts t WHERE t.image_id=m.id)
      AND (m.id=? OR (${availableToGallery})) FOR UPDATE`,[mediaId,kind,originalId??null]);
    ensure(available,'Choose available gallery media of the correct type. Media used by News is reserved for News.');
   }
   const values=[kind,title,description,itemDate,imageId,videoId,destination];
   let itemId=id;
   if(previous){
    const result=await rows(connection,`UPDATE cms_gallery_items SET kind=?,title=?,description=?,item_date=?,image_id=?,video_id=?,destination=?,revision=revision+1
     WHERE id=? AND revision=?`,[...values,id,previous.revision]);
    ensure(result.affectedRows,'This item changed. Reopen it before saving.',409);
   }else{
    itemId=(await rows(connection,'INSERT INTO cms_gallery_items(kind,title,description,item_date,image_id,video_id,destination,collection) VALUES(?,?,?,?,?,?,?,?)',[...values,collection])).insertId;
   }
   if(showreel&&!previous){
    await rows(connection,"INSERT IGNORE INTO cms_settings(name,value) VALUES('showreel_library_enabled','true')");
   }
   await audit(connection,req.user,previous?'update':'create',collection,itemId);
   await connection.commit();
   res.redirect(303,`${adminPath}/${itemId}?saved=1`);
  }catch(error){
   await connection.rollback();
   if(error.status===422){
    if(req.get('Accept')?.includes('application/json'))return res.status(422).json({error:error.message});
    const fields=['kind','title','description','item_date','image_id','video_id','destination'];
    const submitted=Object.fromEntries(fields.map(key=>[key,typeof req.body[key]==='string'?req.body[key]:'']));
    return edit(req,res.status(422),{...previous,...submitted,id},error.message,previous);
   }
   throw error;
  }finally{connection.release();}
 });

 router.post(adminPath+'/:id/:action',async(req,res)=>{
  const item=await getItem(req.params.id);
  const action=req.params.action;
  ensure(['archive','restore','delete'].includes(action),'Unknown media collection action.',404);
  ensure(String(item.revision)===req.body.revision,'This item changed. Reopen it before saving.',409);
  if(action==='delete')ensure(req.body.confirm==='delete','Confirm permanent deletion.');
  const connection=await db.getConnection();
  try{
   await connection.beginTransaction();
   const result=action==='delete'
    ?await rows(connection,'DELETE FROM cms_gallery_items WHERE id=? AND revision=?',[item.id,item.revision])
    :await rows(connection,'UPDATE cms_gallery_items SET status=?,revision=revision+1 WHERE id=? AND revision=?',[action==='archive'?'archived':'published',item.id,item.revision]);
   ensure(result.affectedRows,'This item changed. Reopen it before saving.',409);
   await audit(connection,req.user,action,collection,item.id);
   await connection.commit();
  }catch(error){await connection.rollback();throw error;}finally{connection.release();}
  res.redirect(303,action==='delete'?adminPath+'?saved=1':`${adminPath}/${item.id}?saved=1`);
 });
}
