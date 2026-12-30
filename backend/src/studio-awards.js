import {publishingAction} from './dashboard-presentation.js';
import {Router} from 'express';
import {rows,audit} from './db.js';
import {canEdit} from './security.js';
import {hasModule} from './admin-modules.js';
import {productionDate,productionText,productionUrl} from './production-extensions.js';

const kinds={award:'Award',recognition:'Recognition',selection:'Festival selection'};
const statuses=['draft','published','archived'];
const listPath='/admin/awards';
const ensure=(ok,message,status=422)=>{
 if(!ok)throw Object.assign(new Error(message),{status});
};
const recipient='COALESCE(p.title,a.production_title) AS production_title';
const productionJoin="LEFT JOIN cms_entries p ON p.id=a.production_id AND p.type='production'";
const publishedProduction="status='published' AND published_at<=UTC_TIMESTAMP()";
const studioImage="m.mime LIKE 'image/%' AND NOT EXISTS(SELECT 1 FROM talent_accounts t WHERE t.image_id=m.id)";

function awardFields(body){
 const {kind,status}=body;
 ensure(typeof kind==='string'&&Object.hasOwn(kinds,kind),'Choose an award type.');
 ensure(statuses.includes(status),'Choose a publishing status.');
 const year=String(body.event_year||'');
 ensure(/^[1-9][0-9]{3}$/.test(year),'Enter a four-digit event year.');
 const date=body.event_date?productionDate(body.event_date,'event date'):null;
 ensure(!date||date.startsWith(year+'-'),'The event date must be in the event year.');
 return [
  productionText(body.title,200,'Title',true),kind,
  productionText(body.event_name,200,'Event name',true),year,date,
  productionText(body.event_location,200,'Event location'),
  productionUrl(body.event_url,'Event URL'),productionText(body.description,4000,'Description'),status,
 ];
}

export function studioAwardsRouter(db){
 const router=Router();
 const productions=(user,selected=null)=>rows(db,`SELECT id,title,status FROM cms_entries WHERE type='production'
   AND (? OR id=? OR (${publishedProduction})) ORDER BY title,id`,[hasModule(user,'production'),selected]);
 const images=()=>rows(db,`SELECT m.id,m.original_name,m.alt FROM cms_media m WHERE ${studioImage} ORDER BY m.id DESC`);
 router.get('/api/awards',async(_req,res)=>{
  const awards=await rows(db,`SELECT a.id,a.title,a.kind,a.event_name,a.event_year,
    DATE_FORMAT(a.event_date,'%Y-%m-%d') AS event_date,a.event_location,a.event_url,a.description,
    CASE WHEN p.status='published' AND p.published_at<=UTC_TIMESTAMP() THEN p.title
      ELSE a.production_title END AS production_title,
    CASE WHEN p.status='published' AND p.published_at<=UTC_TIMESTAMP() THEN p.slug END AS production_slug,
    CONCAT('/media/',m.id) AS image_url,m.alt AS image_alt
    FROM studio_awards a ${productionJoin}
    LEFT JOIN cms_media m ON m.id=a.image_id AND ${studioImage} WHERE a.status='published'
    ORDER BY a.event_year DESC,a.event_date DESC,a.id DESC`);
  res.json({awards});
 });

 router.use(listPath,(req,_res,next)=>{
  if(canEdit(req.user))return next();
  next(Object.assign(new Error('Publishing access required.'),{status:403}));
 });
 router.get(listPath,async(_req,res)=>{
  const awards=await rows(db,`SELECT a.id,a.title,a.kind,a.event_name,a.event_year,a.status,a.revision,${recipient}
    FROM studio_awards a ${productionJoin} ORDER BY a.event_year DESC,a.event_date DESC,a.id DESC`);
  res.render('studio-awards',{awards,kinds});
 });
 router.get(listPath+'/new',async(req,res)=>{
  const [availableProductions,media]=await Promise.all([productions(req.user),images()]);
  res.render('studio-award-edit',{award:{kind:'award',status:'draft'},productions:availableProductions,media,kinds,statuses});
 });
 router.get(listPath+'/:id',async(req,res)=>{
  const [award]=await rows(db,"SELECT *,DATE_FORMAT(event_date,'%Y-%m-%d') AS event_date FROM studio_awards WHERE id=?",[req.params.id]);
  ensure(award,'Award not found.',404);
  const [availableProductions,media]=await Promise.all([productions(req.user,award.production_id),images()]);
  res.render('studio-award-edit',{award,productions:availableProductions,media,kinds,statuses});
 });
 router.post(listPath+'/:id/delete',async(req,res)=>{
  ensure(req.user.role==='admin','Administrator access required.',403);
  ensure(/^[1-9][0-9]{0,9}$/.test(req.params.id),'Award not found.',404);
  ensure(req.body.confirm==='delete','Confirm permanent deletion.');
  const connection=await db.getConnection();
  try{
   await connection.beginTransaction();
   const [award]=await rows(connection,'SELECT id,title,revision FROM studio_awards WHERE id=? FOR UPDATE',[req.params.id]);
   ensure(award,'Award not found.',404);
   ensure(Number(req.body.revision)===award.revision,'This award changed. Refresh the awards list before deleting.',409);
   await rows(connection,'DELETE FROM studio_awards WHERE id=?',[award.id]);
   await audit(connection,req.user,'delete','studio_award',award.id,{title:award.title});
   await connection.commit();
  }catch(error){await connection.rollback();throw error;}finally{connection.release();}
  res.redirect(303,listPath);
 });
 router.post(listPath+'/save',async(req,res)=>{
  const body=req.body,fields=awardFields(body);
  const id=body.id||null;
  const productionId=body.production_id==='previous'?null:body.production_id||null;
  ensure(!id||/^[1-9][0-9]{0,9}$/.test(id),'Award not found.',404);
  ensure(!productionId||/^[1-9][0-9]{0,9}$/.test(productionId),'Choose a valid production.');
  ensure(body.image_id===undefined||body.image_id===''||
    typeof body.image_id==='string'&&/^[1-9][0-9]{0,9}$/.test(body.image_id),'Choose a valid award image.');
  const connection=await db.getConnection();
  let saved=id;
  try{
   await connection.beginTransaction();
   let previous,production;
   if(productionId){
    [production]=await rows(connection,"SELECT id,title,status,published_at<=UTC_TIMESTAMP() AS released FROM cms_entries WHERE id=? AND type='production' FOR UPDATE",[productionId]);
    ensure(production,'Choose an existing production.');
   }
   if(id){
    [previous]=await rows(connection,'SELECT * FROM studio_awards WHERE id=? FOR UPDATE',[id]);
    ensure(previous,'Award not found.',404);
    ensure(Number(body.revision)===Number(previous.revision),'This award changed. Reopen it before saving.',409);
   }
   if(production)ensure(hasModule(req.user,'production')||previous?.production_id===production.id||
     (production.status==='published'&&production.released),'Choose a published production.');
   const preserve=body.production_id==='previous';
   ensure(!preserve||(previous?.production_id===null&&previous.production_title),'Choose a recipient.');
   const productionTitle=preserve?previous.production_title:production?.title||null;
   const imageId=body.image_id===undefined?previous?.image_id||null:body.image_id||null;
   if(imageId)ensure((await rows(connection,`SELECT m.id FROM cms_media m WHERE m.id=? AND ${studioImage} FOR UPDATE`,[imageId])).length,
     'Choose an existing studio image.');
   const values=[...fields,production?.id||null,productionTitle,imageId];
   if(id){
    await rows(connection,`UPDATE studio_awards SET title=?,kind=?,event_name=?,event_year=?,event_date=?,event_location=?,
      event_url=?,description=?,status=?,production_id=?,production_title=?,image_id=?,revision=revision+1 WHERE id=?`,[...values,id]);
   }else{
    const result=await rows(connection,`INSERT INTO studio_awards
      (title,kind,event_name,event_year,event_date,event_location,event_url,description,status,production_id,production_title,image_id)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,values);
    saved=result.insertId;
   }
   await audit(connection,req.user,publishingAction(previous?.status,body.status),'studio_award',saved,{
    title:fields[0],changes:[{field:'Publishing status',before:previous?.status||null,after:body.status}],
   });
   await connection.commit();
  }catch(error){await connection.rollback();throw error;}finally{connection.release();}
  res.redirect(303,`${listPath}/${saved}?saved=1`);
 });
 return router;
}
