import {wakeMailWorker} from './mail.js';
import {queueCastingMail} from './casting-mail.js';
import {notifyMember} from './member-notifications.js';
import {Router} from 'express';
import {rows,json,audit} from './db.js';
import {canEdit,rateLimited} from './security.js';
import {castingState,castingToday,publicCastingCallSql} from './casting-calls.js';
import {castingRoleKey} from './casting-role.js';
import applicationOptions from '../../shared/casting-application-options.json' with {type:'json'};
const ensure=(ok,message,status=422,field)=>{if(!ok)throw Object.assign(new Error(message),{status,...(field?{fields:{[field]:message}}:{})});};
const text=(value,max,label,field)=>{ensure(typeof value==='string'&&value.trim().length<=max,`${label} must be text, up to ${max} characters.`,422,field);return value.trim();};
export const applicationStates=['submitted','reviewing','shortlisted','rejected'];
export function auditionLinks(value){
 const lines=text(value??'',8000,'Audition links','audition_links').split(/\r\n|\n|\r/);
 const links=new Set();
 for(const [index,line] of lines.entries()){
  const link=line.trim().replace(/^https\\:\/\//i,'https://').replace(/\\+$/,'');
  if(!link)continue;
  const bareHost=/^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]*(?::[0-9]+)?(?:[/?#]|$)/i.test(link);
  const address=bareHost?`https://${link}`:link;
  let url;
  try{url=new URL(address);}catch{}
  ensure(link.length<=1500&&/^https:\/\//i.test(address)&&!/[\s\\]/.test(address)&&url?.protocol==='https:'&&!url.username&&!url.password,
   `Check audition or portfolio link on line ${index+1}. Paste a share link like https://example.com/showreel, or leave the field blank.`,422,'audition_links');
  links.add(url.href);
 }
 ensure(links.size<=5,'Use up to five audition links.',422,'audition_links');
 return [...links];
}
const auditionFields=[
 ['name','Full name',160],['date_of_birth','Date of birth',10],['gender','Gender',80],['nationality','Nationality',100],
 ['address','Current address',1000],['location','City',200],['state','State',200],
 ['phone','Mobile number',40],['whatsapp','WhatsApp number',40],['email','Email address',254],
 ['height_cm','Height (cm)',10],['weight_kg','Weight (kg)',10],['eye_colour','Eye colour',80],['hair_colour','Hair colour',80],
 ['languages_known','Languages known',applicationOptions.languageMaxLength],['native_language','Native language',applicationOptions.languageMaxLength],['experience','Experience',4000],
 ['signature','Typed signature',160],
];
const auditionLabels={...Object.fromEntries(auditionFields.map(([key,label])=>[key,label])),age:'Age at application'};
const validPhone=value=>/^[+\d(). -]+$/.test(value)&&/^\d{7,15}$/.test(value.replace(/\D/g,''));
function guestContact(body,today){
 const contact=Object.fromEntries(auditionFields.map(([key,label,max])=>{
  const value=text(body[key]??'',max,label,key);
  ensure(key==='whatsapp'||value,`${label} is required.`,422,key);
  return [key,value];
 }));
 contact.email=contact.email.toLowerCase();
 ensure(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email),'Enter a valid email address.',422,'email');
 ensure(validPhone(contact.phone),'Enter a valid mobile number.',422,'phone');
 ensure(!contact.whatsapp||validPhone(contact.whatsapp),'Enter a valid WhatsApp number.',422,'whatsapp');
 const dob=contact.date_of_birth;
 const birth=new Date(`${dob}T00:00:00Z`);
 ensure(/^\d{4}-\d{2}-\d{2}$/.test(dob)&&!dob.startsWith('0000')&&!Number.isNaN(birth.getTime())&&birth.toISOString().slice(0,10)===dob&&dob<=today,
  'Enter a valid date of birth on or before today.',422,'date_of_birth');
 contact.age=Number(today.slice(0,4))-birth.getUTCFullYear()-(today.slice(5)<dob.slice(5)?1:0);
 for(const [key,label] of [['height_cm','height in centimetres'],['weight_kg','weight in kilograms']]){
  ensure(/^\d+(?:\.\d{1,2})?$/.test(contact[key])&&Number(contact[key])>0,`Enter a positive ${label} with up to two decimal places.`,422,key);
 }
 return contact;
}
const applicantEmail='COALESCE(t.email,a.guest_email)';
const applicantName="COALESCE(t.name,JSON_UNQUOTE(JSON_EXTRACT(a.profile_snapshot,'$.name')))";
const adminApplications='/admin/casting-applications';
const castingAlertTitles={submitted:'Casting application received',reviewing:'Casting application under review',shortlisted:'Casting application shortlisted',rejected:'Casting application declined'};
const notifyCastingApplicant=(connection,application,status)=>notifyMember(connection,application.account_id,
 castingAlertTitles[status],[application.call_title,application.role_name].filter(Boolean).join(' · '),
 `/profile/?application=${application.id}#applications`,{castingApplicationId:application.id});
const recordableCalls="status IN ('published','archived') AND published_at IS NOT NULL";
const applicationTerms='SELECT enabled,terms_version,terms FROM casting_application_settings WHERE id=1';

function selectedRole(call,key){
 const roleKey=text(key??'',64,'Role','role_key');
 ensure(/^[a-f0-9]{64}$/.test(roleKey),'Choose a valid role.',422,'role_key');
 const role=json(call.roles).find(role=>castingRoleKey(role.name)===roleKey);
 ensure(role,'This role is no longer available. Choose a current role.',409,'role_key');
 return role;
}

async function saveApplication(connection,{call,role,accountId=null,guestEmail=null,snapshot,message,links,terms,staffId=null}){
 const result=await rows(connection,'INSERT INTO casting_applications(call_id,account_id,guest_email,role_key,call_title,role_name,role_eligibility,profile_snapshot,message,audition_links,terms_version,terms_snapshot,consent_at,reviewer_note) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,UTC_TIMESTAMP(),?)',
  [call?.id??null,accountId,guestEmail,role?castingRoleKey(role.name):'',call?.title??'',role?.name??'',role?.eligibility||'',JSON.stringify(snapshot),message,JSON.stringify(links),terms.terms_version,terms.terms,'']);
 const id=result.insertId;
 await rows(connection,"INSERT INTO casting_application_events(application_id,status,note,user_id) VALUES(?,'submitted',?,?)",[id,staffId?'Recorded by staff.':'',staffId]);
 await notifyCastingApplicant(connection,{id,account_id:accountId,call_title:call?.title,role_name:role?.name},'submitted');
 return id;
}
export function castingApplicationsRouter(db){
 const router=Router();
 router.param('id',(req,res,next,id)=>{ensure(/^[1-9]\d{0,9}$/.test(id),'Record not found.',404);next();});
 const staff=(req,res,next)=>canEdit(req.user)?next():next(Object.assign(new Error('Casting review access required.'),{status:403}));
 const administrator=(req,res,next)=>req.user?.role==='admin'?next():next(Object.assign(new Error('Administrator access required.'),{status:403}));
 const artist=async(req,res,next)=>{const account=req.session.memberId?(await rows(db,"SELECT * FROM talent_accounts WHERE id=? AND session_version=? AND role='artist' AND status!='suspended'",[req.session.memberId,req.session.memberSessionVersion??0]))[0]:null;ensure(account,'Sign in with a talent account to continue.',401);req.castingApplicant=account;next();};
 router.get('/api/casting-application-settings',async(req,res)=>{
  const [setting]=await rows(db,applicationTerms);const enabled=Boolean(setting?.enabled&&setting.terms_version&&setting.terms);
  res.set('Cache-Control','no-store').json(enabled?{enabled,terms:setting.terms,version:setting.terms_version}:{enabled:false});
 });
 router.get('/api/casting-applications',artist,async(req,res)=>{
  const page=Math.max(1,Math.min(10000,Number.parseInt(req.query.page,10)||1));
  if(typeof req.query.id==='string'&&/^[1-9]\d{0,9}$/.test(req.query.id)){
   const applications=await rows(db,'SELECT id,call_id,call_title,role_name,status,created_at,updated_at FROM casting_applications WHERE account_id=? AND id=?',[req.castingApplicant.id,req.query.id]);
   return res.set('Cache-Control','no-store').json({applications,page:1,hasMore:false});
  }
  const applications=await rows(db,'SELECT id,call_id,call_title,role_name,status,created_at,updated_at FROM casting_applications WHERE account_id=? ORDER BY id DESC LIMIT 31 OFFSET ?',[req.castingApplicant.id,(page-1)*30]);
  res.set('Cache-Control','no-store').json({applications:applications.slice(0,30),page,hasMore:applications.length>30});
 });
 router.post('/api/casting-calls/:id/applications',async(req,res,next)=>{
  if(req.body.guest===true)return next();
  return artist(req,res,next);
 },async(req,res)=>{
  const guest=req.body.guest===true;
  const rateKey=guest?`guest:${req.ip}`:req.castingApplicant.id;
  ensure(!(await rateLimited(db,`casting-application:${rateKey}`,20,3600)),'Too many applications. Please try later.',429);
  const contact=guest?guestContact(req.body,castingToday()):null;
  const message=text(req.body.message??'',4000,'Message');
  ensure(guest||message,'Add a message for the casting team.');
  const links=auditionLinks(req.body.audition_links);
  const connection=await db.getConnection();let id;
  try{
   await connection.beginTransaction();
   const config=(await rows(connection,'SELECT * FROM casting_application_settings WHERE id=1 FOR UPDATE'))[0];ensure(config?.enabled&&config.terms&&config.terms_version,'Applications are not currently open.',403);
   ensure(req.body.consent===true&&req.body.terms_version===config.terms_version,'Read and accept the current casting application terms.');
   const [call]=await rows(connection,`SELECT c.* ${publicCastingCallSql} AND c.id=? FOR UPDATE`,[req.params.id]);
   ensure(call,'Casting call not found.',404);
   const state=castingState(call);
   ensure(state==='open',state==='scheduled'?'This casting call has not opened yet.':'This casting call is closed.',409);
   const role=selectedRole(call,req.body.role_key);
   const account=guest?contact:(await rows(connection,"SELECT * FROM talent_accounts WHERE id=? AND role='artist' AND status!='suspended' FOR UPDATE",[req.castingApplicant.id]))[0];ensure(account,'Talent account unavailable.',403);
   const snapshot=guest?contact:Object.fromEntries(['name','city','profession','languages','skills','bio','credits','availability','showreel'].map(key=>[key,account[key]||'']));
   id=await saveApplication(connection,{call,role,accountId:guest?null:account.id,guestEmail:contact?.email,snapshot,message,links,terms:config});
   await queueCastingMail(connection,{id,call_title:call.title,role_name:role.name},{...account,guest_email:contact?.email},'submitted');await audit(connection,null,'submit','casting_application',id);await connection.commit();wakeMailWorker(db);
  }catch(error){await connection.rollback();if(error.code==='ER_DUP_ENTRY')throw Object.assign(new Error('You have already applied for this role.'),{status:409});throw error;}finally{connection.release();}
  res.status(201).json({id,status:'submitted',message:guest?'Your application has been received. The casting team can contact you at the details you provided.':'Your application has been received. Track its status in My applications.'});
 });
 router.get('/admin/casting-application-settings',administrator,async(req,res)=>res.render('casting-application-settings',{config:(await rows(db,'SELECT * FROM casting_application_settings WHERE id=1'))[0]}));
 router.post('/admin/casting-application-settings',administrator,async(req,res)=>{
  const enabled=req.body.enabled==='on',terms=text(req.body.terms,20000,'Terms'),version=text(req.body.terms_version,100,'Terms version');ensure(!enabled||(terms&&version&&req.body.approved==='on'),'Add the client-approved terms, a version and confirm approval before enabling applications.');
  const previous=(await rows(db,'SELECT * FROM casting_application_settings WHERE id=1'))[0];ensure(!previous.terms||previous.terms===terms||previous.terms_version!==version,'Use a new version when changing the terms.');
  await rows(db,'UPDATE casting_application_settings SET enabled=?,terms=?,terms_version=?,updated_by=? WHERE id=1',[enabled,terms,version,req.user.id]);await audit(db,req.user,'configure','casting_applications',1);res.redirect(303,'/admin/casting-application-settings?saved=1');
 });
 router.get('/admin/casting-applications',staff,async(req,res)=>{
  const status=applicationStates.includes(req.query.status)?req.query.status:'',callId=/^[1-9]\d*$/.test(req.query.call||'')?req.query.call:'',page=Math.max(1,Math.min(10000,Number.parseInt(req.query.page,10)||1));
  const applications=await rows(db,`SELECT a.id,a.call_id,a.call_title,a.role_name,a.status,a.created_at,${applicantName} AS name,${applicantEmail} AS email FROM casting_applications a LEFT JOIN talent_accounts t ON t.id=a.account_id WHERE (?='' OR a.status=?) AND (?='' OR a.call_id=?) ORDER BY a.id DESC LIMIT 31 OFFSET ?`,[status,status,callId,callId,(page-1)*30]);
  res.render('casting-applications',{applications:applications.slice(0,30),hasMore:applications.length>30,page,status,callId,states:applicationStates});
 });
 const renderNew=async(res,callId,values={},error=null)=>{
  const calls=await rows(db,`SELECT id,title,status,roles,deadline,opens_on,call_state FROM casting_calls WHERE ${recordableCalls} ORDER BY id DESC`);
  const selected=calls.find(call=>String(call.id)===callId);
  const roles=selected?json(selected.roles).map(role=>({name:role.name,key:castingRoleKey(role.name)})):[];
  const [terms]=await rows(db,applicationTerms);
  const fields=Object.fromEntries(auditionFields.map(([key,label,max])=>[key,{label,max}]));
  if(error)res.status(error.status);
  res.set('Cache-Control','no-store').render('casting-application-new',{calls,selected,roles,terms,fields,values,error:error?.message,castingState,applicationOptions});
 };
 router.get(`${adminApplications}/new`,administrator,(req,res)=>renderNew(res,req.query.call));
 router.post(`${adminApplications}/new`,administrator,async(req,res)=>{
  const {call_id:callId=''}=req.body;
  const wantsJson=req.accepts(['html','json'])==='json';
  try{
   ensure(typeof callId==='string'&&(callId===''||/^[1-9]\d{0,9}$/.test(callId)),'Choose a valid casting call.');
   const contact=guestContact(req.body,castingToday());
   const links=auditionLinks(req.body.audition_links);
   ensure(req.body.consent==='on','Confirm that the applicant accepted the casting application terms.',422,'consent');
   const connection=await db.getConnection();
   let id;
   try{
    await connection.beginTransaction();
    const [terms]=await rows(connection,`${applicationTerms} FOR UPDATE`);
    ensure(terms?.terms_version&&terms.terms&&req.body.terms_version===terms.terms_version,'Review the current casting application terms before saving.',409);
    let call=null,role=null;
    if(callId){
     [call]=await rows(connection,`SELECT id,title,roles FROM casting_calls WHERE id=? AND ${recordableCalls} FOR UPDATE`,[callId]);
     ensure(call,'This casting call is no longer available for recording applications.',409);
     role=selectedRole(call,req.body.role_key);
    }
    id=await saveApplication(connection,{call,role,guestEmail:contact.email,snapshot:{...contact,staff_recorded:true},message:'',links,terms,staffId:req.user.id});
    await audit(connection,req.user,'record','casting_application',id);
    await connection.commit();
   }catch(error){await connection.rollback();throw error;}
   finally{connection.release();}
   const redirect=`${adminApplications}/${id}?saved=1`;
   if(wantsJson)return res.status(201).json({redirect});
   res.redirect(303,redirect);
  }catch(error){
   if(error.code==='ER_DUP_ENTRY'){
    const message='An application with this email already exists for that role.';
    if(wantsJson)return res.status(409).json({error:message,fields:{email:message}});
    return renderNew(res,callId,req.body,{status:409,message});
   }
   if([409,422].includes(error.status)){
    if(wantsJson)return res.status(error.status).json({error:error.message,fields:error.fields||{}});
    return renderNew(res,callId,req.body,error);
   }
   throw error;
  }
 });
 router.get('/admin/casting-applications/:id',staff,async(req,res)=>{
  const application=(await rows(db,`SELECT a.*,${applicantName} AS name,${applicantEmail} AS email FROM casting_applications a LEFT JOIN talent_accounts t ON t.id=a.account_id WHERE a.id=?`,[req.params.id]))[0];ensure(application,'Application not found.',404);application.profile_snapshot=json(application.profile_snapshot);application.audition_links=json(application.audition_links);
  res.set('Cache-Control','no-store').render('casting-application',{application,fieldLabels:application.account_id?{}:auditionLabels,states:applicationStates,emails:await rows(db,'SELECT id,receipt_key,recipient,subject,status,attempts,last_error,sent_at,created_at FROM cms_email_outbox WHERE casting_application_id=? ORDER BY id DESC',[application.id]),events:await rows(db,'SELECT e.status,e.note,e.created_at,u.name FROM casting_application_events e LEFT JOIN cms_users u ON u.id=e.user_id WHERE application_id=? ORDER BY e.id DESC',[application.id])});
 });
 router.post('/admin/casting-applications/:id',staff,async(req,res)=>{
  ensure(applicationStates.includes(req.body.status),'Choose a valid application status.');const note=text(req.body.note||'',4000,'Reviewer note');const connection=await db.getConnection();
  try{await connection.beginTransaction();const application=(await rows(connection,`SELECT a.*,${applicantEmail} AS email,${applicantName} AS name FROM casting_applications a LEFT JOIN talent_accounts t ON t.id=a.account_id WHERE a.id=? FOR UPDATE`,[req.params.id]))[0];ensure(application,'Application not found.',404);ensure(application.status===req.body.expected_status,'Another reviewer updated this application. Reload before saving.',409);
   await rows(connection,'UPDATE casting_applications SET status=?,reviewer_note=?,updated_by=? WHERE id=?',[req.body.status,note,req.user.id,req.params.id]);const event=await rows(connection,'INSERT INTO casting_application_events(application_id,status,note,user_id) VALUES(?,?,?,?)',[req.params.id,req.body.status,note,req.user.id]);
   if(application.status!==req.body.status){
    await notifyCastingApplicant(connection,application,req.body.status);
    if(application.call_id!==null&&['shortlisted','rejected'].includes(req.body.status))await queueCastingMail(connection,application,application,req.body.status,event.insertId);
   }
   await audit(connection,req.user,'review','casting_application',req.params.id,{changes:[{field:'Status',before:application.status,after:req.body.status}]});await connection.commit();wakeMailWorker(db);
  }catch(error){await connection.rollback();throw error;}finally{connection.release();}res.redirect(303,`/admin/casting-applications/${req.params.id}?saved=1`);
 });
 router.post('/admin/casting-applications/:id/delete',administrator,async(req,res)=>{
  ensure(/^[1-9]\d{0,9}$/.test(req.params.id),'Application not found.',404);
  ensure(req.body.confirm==='delete','Confirm permanent deletion.');
  const connection=await db.getConnection();
  try{
   await connection.beginTransaction();
   const [application]=await rows(connection,'SELECT id FROM casting_applications WHERE id=? FOR UPDATE',[req.params.id]);
   ensure(application,'Application not found.',404);
   const emails=await rows(connection,'SELECT status FROM cms_email_outbox WHERE casting_application_id=? FOR UPDATE',[application.id]);
   ensure(!emails.some(email=>email.status==='sending'),'An email for this application is being sent. Try deleting the application again after delivery finishes.',409);
   await rows(connection,'DELETE FROM casting_applications WHERE id=?',[application.id]);
   await audit(connection,req.user,'delete','casting_application',application.id);
   await connection.commit();
  }catch(error){await connection.rollback();throw error;}finally{connection.release();}
  res.redirect(303,`${adminApplications}?saved=1`);
 });
 router.post('/admin/casting-applications/:id/emails/:mailId/retry',staff,async(req,res)=>{
  const result=await rows(db,"UPDATE cms_email_outbox SET status='pending',attempts=0,available_at=UTC_TIMESTAMP(),claim_token=NULL,last_error=NULL WHERE id=? AND casting_application_id=? AND status='failed'",[req.params.mailId,req.params.id]);ensure(result.affectedRows,'Only failed emails belonging to this application can be retried.',409);await audit(db,req.user,'retry','casting_email',req.params.mailId);wakeMailWorker(db);res.redirect(303,`/admin/casting-applications/${req.params.id}?saved=1`);
 });
 return router;
}
