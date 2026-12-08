import {Router} from 'express';
import {rows,audit} from './db.js';
import {showreelCategory,showreelGalleryHref} from '../../shared/gallery-categories.js';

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
 const kind=body.kind;
 ensure(kind==='photo'||kind==='video','Choose photo or video.');
 const title=field(body.title??'',200,'Title');
 const description=field(body.description??'',600,'Short description');
 const itemDate=field(body.item_date??previous?.item_date??'',10,'Date');
 const destination=field(body.destination??'',1500,'Destination URL');
 ensure(showreel||title,'Enter a title.');
 ensure(!showreel||kind==='video','KEMSOR Showreel only accepts videos.');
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
 if(showreel&&!videoId)ensure(/\.mp4$/i.test(new URL(destination,'https://gallery.invalid').pathname),'Choose an MP4 upload or enter a direct MP4 URL for the showreel.');
 return {kind,title,description,itemDate,imageId,videoId,destination};
}

const validSlug=value=>typeof value==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)&&value.length<=110;
const categories=db=>rows(db,'SELECT id,name,slug FROM cms_gallery_categories ORDER BY name');
const adminPath='/admin/gallery';

export function galleryRouter(db){
 const router=Router();
 const publicGallery=async(req,res,legacy=false)=>{
  const year=req.query.year??'';
  const kind=legacy?'video':req.query.kind??'';
  const category=legacy?showreelCategory:req.query.category??'';
  ensure(typeof year==='string'&&(!year||/^[1-9]\d{3}$/.test(year)),'Choose a valid year.');
  ensure(['','photo','video'].includes(kind),'Choose a valid media type.');
  ensure(category===''||validSlug(category),'Choose a valid category.');
  const page=Math.max(1,Math.min(10000,Number.parseInt(req.query.page,10)||1));
  const showreel=category===showreelCategory;
  const limit=showreel&&req.query.latest==='1'?5:legacy?12:24;
  const scope=["g.status='published'",category&&'c.slug=?'].filter(Boolean).join(' AND ');
  const filters=[year&&'AND g.item_date BETWEEN ? AND ?',kind&&'AND g.kind=?'].filter(Boolean).join(' ');
  const scopeParams=category?[category]:[];
  const params=[...scopeParams,...(year?[`${year}-01-01`,`${year}-12-31`]:[]),...(kind?[kind]:[])];
  const order=showreel?'g.id DESC':'g.item_date DESC,g.id DESC';
  const [items,years,options]=await Promise.all([
   rows(db,`SELECT g.id,g.kind,g.title,g.description,g.item_date,g.image_id,g.video_id,g.destination,g.poster_url,g.captions_url,g.captions_language,c.slug AS category,m.alt,
     UNIX_TIMESTAMP(g.created_at) AS posted_at
     FROM cms_gallery_items g LEFT JOIN cms_media m ON m.id=g.image_id LEFT JOIN cms_gallery_categories c ON c.id=g.category_id
     WHERE ${scope} ${filters} ORDER BY ${order} LIMIT ? OFFSET ?`,[...params,limit+1,(page-1)*limit]),
   rows(db,`SELECT DISTINCT YEAR(g.item_date) AS year FROM cms_gallery_items g LEFT JOIN cms_gallery_categories c ON c.id=g.category_id
     WHERE ${scope} ORDER BY year DESC`,scopeParams),
   rows(db,`SELECT c.name,c.slug FROM cms_gallery_categories c WHERE c.slug=? OR EXISTS
     (SELECT 1 FROM cms_gallery_items g WHERE g.category_id=c.id AND g.status='published') ORDER BY c.name`,[showreelCategory]),
  ]);
  const published=items.slice(0,limit).map(item=>({...item,posted_at:item.posted_at==null?null:new Date(item.posted_at*1000).toISOString()}));
  res.set('Cache-Control','no-store').json({items:published,years:years.map(record=>record.year),categories:options,page,hasMore:items.length>limit,...(legacy?{configured:true}:{})});
 };
 router.get('/api/gallery',(req,res)=>publicGallery(req,res));
 router.get('/api/showreels',(req,res)=>publicGallery(req,res,true));

 router.use([adminPath,'/admin/showreels'],(req,res,next)=>{
  res.set('Cache-Control','no-store');
  if(req.user?.role==='admin')return next();
  next(Object.assign(new Error('Administrator access required.'),{status:403}));
 });
 router.get(['/admin/showreels','/admin/showreels/new','/admin/showreels/:id'],(req,res)=>{
  const id=req.params.id;
  if(id)ensure(validId(id),'Gallery entry not found.',404);
  const suffix=id?`/${id}`:req.path.endsWith('/new')?'/new':'';
  res.redirect(302,`${adminPath}${suffix}?category=${showreelCategory}`);
 });

 router.get(adminPath,async(req,res)=>{
  const status=statuses.includes(req.query.status)?req.query.status:'';
  const category=validSlug(req.query.category)?req.query.category:'';
  const page=Math.max(1,Math.min(10000,Number.parseInt(req.query.page,10)||1));
  const [items,options]=await Promise.all([
   rows(db,`SELECT g.id,g.kind,g.title,g.item_date,g.status,g.revision,c.name AS category
    FROM cms_gallery_items g LEFT JOIN cms_gallery_categories c ON c.id=g.category_id
    WHERE (?='' OR g.status=?) AND (?='' OR c.slug=?) ORDER BY g.item_date DESC,g.id DESC LIMIT 31 OFFSET ?`,[status,status,category,category,(page-1)*30]),
   categories(db),
  ]);
  res.render('gallery-admin',{adminPath,publicPath:category===showreelCategory?showreelGalleryHref:category?`/gallery/?category=${category}`:'/gallery/',
    category,categories:options,items:items.slice(0,30),status,page,hasMore:items.length>30});
 });

 router.post(adminPath+'/categories',async(req,res)=>{
  const name=field(req.body.name??'',100,'Category name').replace(/\s+/g,' ');
  const slug=name.normalize('NFKD').replace(/\p{Mark}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  ensure(validSlug(slug),'Enter a category name with letters or numbers.');
  try{
   const result=await rows(db,'INSERT INTO cms_gallery_categories(name,slug) VALUES(?,?)',[name,slug]);
   await audit(db,req.user,'create','gallery_category',result.insertId);
  }catch(error){
   if(error.code!=='ER_DUP_ENTRY')throw error;
   throw Object.assign(new Error('A gallery category with this name already exists.'),{status:409});
  }
  res.redirect(303,`${adminPath}?category=${slug}&saved=1`);
 });

 const edit=async(req,res,record,error='',attached=record)=>{
  const media=await rows(db,`SELECT m.id,m.mime,m.original_name,m.alt FROM cms_media m
   WHERE (m.mime LIKE 'image/%' OR m.mime='video/mp4') AND m.private_epk=0
   AND NOT EXISTS(SELECT 1 FROM talent_accounts t WHERE t.image_id=m.id)
   AND (m.id IN (?,?) OR (${availableToGallery})) ORDER BY m.id DESC`,[attached?.image_id??null,attached?.video_id??null]);
  res.render('gallery-edit',{adminPath,record,media,error,categories:await categories(db),showreelCategory});
 };
 const getItem=async id=>{
  ensure(validId(id),'Gallery entry not found.',404);
  const [item]=await rows(db,'SELECT * FROM cms_gallery_items WHERE id=?',[id]);
  ensure(item,'Gallery entry not found.',404);
  return item;
 };
 router.get(adminPath+'/new',async(req,res)=>{
  const [category]=await rows(db,'SELECT id,slug FROM cms_gallery_categories WHERE slug=?',[validSlug(req.query.category)?req.query.category:'']);
  return edit(req,res,{kind:category?.slug===showreelCategory?'video':'photo',category_id:category?.id,status:'published',item_date:currentDate()});
 });
 router.get(adminPath+'/:id',async(req,res)=>edit(req,res,await getItem(req.params.id)));

 router.post(adminPath+'/save',async(req,res)=>{
  const id=req.body.id||null;
  const previous=id?await getItem(id):null;
  const connection=await db.getConnection();
  try{
   ensure(!previous||String(previous.revision)===req.body.revision,'This item changed. Reopen it before saving.',409);
   const categoryId=req.body.category_id||null;
   ensure(categoryId===null||typeof categoryId==='string'&&validId(categoryId),'Choose a gallery category.');
   await connection.beginTransaction();
   const [category]=categoryId?await rows(connection,'SELECT slug FROM cms_gallery_categories WHERE id=?',[categoryId]):[];
   ensure(!categoryId||category,'Choose a gallery category.');
   const {kind,title,description,itemDate,imageId,videoId,destination}=galleryFields(req.body,category?.slug===showreelCategory,previous);
   for(const [mediaId,kind,originalId] of [[imageId,'image/%',previous?.image_id],[videoId,'video/mp4',previous?.video_id]]){
    if(!mediaId)continue;
    const [available]=await rows(connection,`SELECT m.id FROM cms_media m WHERE m.id=? AND m.mime LIKE ? AND m.private_epk=0
      AND NOT EXISTS(SELECT 1 FROM talent_accounts t WHERE t.image_id=m.id)
      AND (m.id=? OR (${availableToGallery})) FOR UPDATE`,[mediaId,kind,originalId??null]);
    ensure(available,'Choose available gallery media of the correct type. Media used by News is reserved for News.');
   }
   const values=[kind,title,description,itemDate,imageId,videoId,destination,categoryId];
   let itemId=id;
   if(previous){
    const result=await rows(connection,`UPDATE cms_gallery_items SET kind=?,title=?,description=?,item_date=?,image_id=?,video_id=?,destination=?,category_id=?,revision=revision+1
     WHERE id=? AND revision=?`,[...values,id,previous.revision]);
    ensure(result.affectedRows,'This item changed. Reopen it before saving.',409);
   }else{
    itemId=(await rows(connection,'INSERT INTO cms_gallery_items(kind,title,description,item_date,image_id,video_id,destination,category_id) VALUES(?,?,?,?,?,?,?,?)',values)).insertId;
   }
   await audit(connection,req.user,previous?'update':'create','gallery',itemId);
   await connection.commit();
   res.redirect(303,`${adminPath}/${itemId}?saved=1`);
  }catch(error){
   await connection.rollback();
   if(error.status===422){
    if(req.get('Accept')?.includes('application/json'))return res.status(422).json({error:error.message});
    const fields=['kind','title','description','item_date','image_id','video_id','destination','category_id'];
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
   await audit(connection,req.user,action,'gallery',item.id);
   await connection.commit();
  }catch(error){await connection.rollback();throw error;}finally{connection.release();}
  res.redirect(303,action==='delete'?adminPath+'?saved=1':`${adminPath}/${item.id}?saved=1`);
 });
 return router;
}
