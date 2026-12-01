import {castingRoleKey} from './casting-role.js';
import {Router} from 'express';
import {rows,json,audit} from './db.js';
import {canEdit} from './security.js';
const ensure=(ok,message,status=422)=>{if(!ok)throw Object.assign(new Error(message),{status});};
const text=(value,max,label)=>{ensure(typeof value==='string'&&value.trim()&&value.trim().length<=max,`${label} is required (up to ${max} characters).`);return value.trim();};
export const castingToday=(now=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
export const castingState=(call,today=castingToday())=>{
 if(call.call_state==='closed'||call.deadline<today)return 'closed';
 return call.opens_on&&call.opens_on>today?'scheduled':'open';
};
export const publicCastingCallSql=`FROM casting_calls c LEFT JOIN cms_entries p ON p.id=c.production_id
 WHERE c.status='published' AND c.published_at<=UTC_TIMESTAMP()
 AND (c.production_id IS NULL OR (p.type='production' AND p.status='published' AND p.published_at<=UTC_TIMESTAMP()))`;
const publicCastingFields=`c.id,c.title,c.summary,c.requirements,c.location,c.opens_on,c.deadline,c.roles,c.call_state,
 DATE_FORMAT(c.published_at,'%Y-%m-%dT%H:%i:%sZ') AS published_at,p.title AS production_title,p.slug AS production_slug,
 EXISTS(SELECT 1 FROM casting_application_settings WHERE id=1 AND enabled=1 AND terms_version<>'' AND terms<>'') AS applications_enabled`;
const publicCall=({applications_enabled,...call},today)=>{
 const state=castingState(call,today);
 return {...call,roles:json(call.roles).map(role=>({...role,id:castingRoleKey(role.name)})),state,can_apply:state==='open'&&Boolean(applications_enabled)};
};
function castingDate(value,label){
 const day=text(value,10,label),date=new Date(`${day}T00:00:00Z`);
 ensure(/^[1-9]\d{3}-\d{2}-\d{2}$/.test(day)&&!Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===day,`Choose a valid ${label.toLowerCase()}.`);
 return day;
}
function characterBriefs(body){
 const fields={name:160,playing_age:80,character_gender:80,language:160,eligibility:500};
 const columns=Object.fromEntries(Object.keys(fields).map(key=>[key,[body[`role_${key}`]].flat()]));
 const count=columns.name.length;
 ensure(count>=1&&count<=50,'Add between 1 and 50 roles per call.');
 ensure(Object.values(columns).every(column=>column.length===count),'Submit one set of fields per character brief.');
 return columns.name.map((name,index)=>{
  const role={name:text(name,fields.name,'Role name')};
  for(const [key,max] of Object.entries(fields)){
   if(key==='name')continue;
   const value=columns[key][index];
   ensure(typeof value==='string'&&value.trim().length<=max,`Keep ${key.replaceAll('_',' ')} within ${max} characters.`);
   if(value.trim()||key==='eligibility')role[key]=value.trim();
  }
  return role;
 });
}
export function castingFields(body){
 const productionId=body.production_id==null||body.production_id===''?null:Number(body.production_id);
 ensure(productionId===null||(Number.isSafeInteger(productionId)&&productionId>0),'Choose a valid production.');
 ensure(['draft','published','archived'].includes(body.status),'Choose a publishing status.');ensure(['open','closed'].includes(body.call_state),'Choose an open or closed call.');
 const deadline=castingDate(body.deadline,'Closing date');
 const opensOn=body.opens_on==null?null:castingDate(body.opens_on,'Opening date');
 ensure(!opensOn||opensOn<=deadline,'The opening date must be on or before the closing date.');
 let roles;
 if(Object.hasOwn(body,'role_name'))roles=characterBriefs(body);
 else {
  const lines=text(body.roles,35000,'Roles and eligibility').split(/\r?\n/).map(line=>line.trim()).filter(Boolean);ensure(lines.length<=50,'Use up to 50 roles per call.');
  roles=lines.map((line,index)=>{const parts=line.split('|');ensure(parts.length===2,`Role ${index+1}: use Role | Eligibility.`);return {name:text(parts[0],160,'Role name'),eligibility:text(parts[1],500,'Role eligibility')};});
 }
 ensure(new Set(roles.map(role=>castingRoleKey(role.name))).size===roles.length,'Use distinct role names within each call.');
 return {production_id:productionId,title:text(body.title,200,'Title'),summary:text(body.summary,2000,'Summary'),requirements:text(body.requirements,10000,'Requirements and audition details'),location:text(body.location,200,'Location'),opens_on:opensOn,deadline,roles,call_state:body.call_state,status:body.status};
}
export function castingCallsRouter(db){
 const router=Router();
 router.get('/api/casting-calls',async(req,res)=>{
  const page=Math.max(1,Math.min(10000,Number.parseInt(req.query.page,10)||1)),limit=20,today=castingToday();
  const records=await rows(db,`SELECT ${publicCastingFields} ${publicCastingCallSql} ORDER BY c.id DESC LIMIT ? OFFSET ?`,[limit+1,(page-1)*limit]);
  res.set('Cache-Control','no-store').json({page,hasMore:records.length>limit,calls:records.slice(0,limit).map(call=>publicCall(call,today))});
 });
 router.get('/api/casting-calls/:id',async(req,res)=>{
  ensure(/^[1-9]\d{0,9}$/.test(req.params.id),'Casting call not found.',404);
  const [call]=await rows(db,`SELECT ${publicCastingFields} ${publicCastingCallSql} AND c.id=?`,[req.params.id]);
  ensure(call,'Casting call not found.',404);
  res.set('Cache-Control','no-store').json(publicCall(call));
 });
 router.use('/admin/casting',(req,res,next)=>canEdit(req.user)?next():next(Object.assign(new Error('Publishing access required.'),{status:403})));
 const productions=()=>rows(db,"SELECT id,title,status FROM cms_entries WHERE type='production' ORDER BY title,id");
 router.get('/admin/casting',async(req,res)=>{
  const status=['draft','published','archived'].includes(req.query.status)?req.query.status:'';
  const page=Math.max(1,Math.min(10000,Number.parseInt(req.query.page,10)||1));
  const calls=await rows(db,"SELECT c.*,p.title AS production_title FROM casting_calls c LEFT JOIN cms_entries p ON p.id=c.production_id WHERE (?='' OR c.status=?) ORDER BY c.id DESC LIMIT 31 OFFSET ?",[status,status,(page-1)*30]);
  res.render('casting-calls',{calls:calls.slice(0,30),hasMore:calls.length>30,page,status,castingState});
 });
 router.get('/admin/casting/new',async(req,res)=>res.render('casting-edit',{call:{status:'draft',call_state:'open',opens_on:castingToday(),roles:[]},productions:await productions()}));
 router.get('/admin/casting/:id',async(req,res)=>{
  const call=(await rows(db,'SELECT * FROM casting_calls WHERE id=?',[req.params.id]))[0];ensure(call,'Casting call not found.',404);call.roles=json(call.roles);res.render('casting-edit',{call,productions:await productions()});
 });
 router.post('/admin/casting/save',async(req,res)=>{
  const id=req.body.id?Number(req.body.id):null;
  let existing;
  if(id!==null){
   ensure(Number.isSafeInteger(id)&&id>0,'Choose a valid casting call.');
   [existing]=await rows(db,'SELECT opens_on FROM casting_calls WHERE id=?',[id]);
   ensure(existing,'Casting call not found.',404);
  }
  const call=castingFields({...req.body,opens_on:req.body.opens_on??existing?.opens_on});
  if(call.production_id!==null){
   const production=(await rows(db,"SELECT id,status,published_at FROM cms_entries WHERE type='production' AND id=?",[call.production_id]))[0];ensure(production,'Choose an existing production.');
   if(call.status==='published')ensure(production.status==='published'&&production.published_at&&new Date(production.published_at.replace(' ','T')+'Z')<=new Date(),'Publish the linked production before publishing this casting call.');
  }
  const values=[call.production_id,call.title,call.summary,call.requirements,call.location,call.opens_on,call.deadline,JSON.stringify(call.roles),call.call_state,call.status];
  let savedId=id;
  if(id)await rows(db,"UPDATE casting_calls SET production_id=?,title=?,summary=?,requirements=?,location=?,opens_on=COALESCE(?,opens_on),deadline=?,roles=?,call_state=?,status=?,published_at=IF(?='published',COALESCE(published_at,UTC_TIMESTAMP()),published_at),updated_by=? WHERE id=?",[...values,call.status,req.user.id,id]);
  else savedId=(await rows(db,"INSERT INTO casting_calls(production_id,title,summary,requirements,location,opens_on,deadline,roles,call_state,status,published_at,created_by,updated_by) VALUES(?,?,?,?,?,?,?,?,?,?,IF(?='published',UTC_TIMESTAMP(),NULL),?,?)",[...values,call.status,req.user.id,req.user.id])).insertId;
  await audit(db,req.user,id?'update':'create','casting_call',savedId);res.redirect(303,`/admin/casting/${savedId}?saved=1`);
 });
 router.post('/admin/casting/:id/delete',async(req,res)=>{
  ensure(req.user.role==='admin','Administrator access required.',403);
  ensure(/^[1-9]\d{0,9}$/.test(req.params.id),'Casting call not found.',404);
  ensure(req.body.confirm==='delete','Confirm permanent deletion.');
  const connection=await db.getConnection();
  try{
   await connection.beginTransaction();
   const result=await rows(connection,'DELETE FROM casting_calls WHERE id=?',[req.params.id]);
   ensure(result.affectedRows,'Casting call not found.',404);
   await audit(connection,req.user,'delete','casting_call',req.params.id);
   await connection.commit();
  }catch(error){
   await connection.rollback();
   ensure(error.code!=='ER_ROW_IS_REFERENCED_2','This casting call has applications. Archive the call to hide it while keeping those applications.',409);
   throw error;
  }finally{connection.release();}
  res.redirect(303,'/admin/casting?saved=1');
 });
 return router;
}
