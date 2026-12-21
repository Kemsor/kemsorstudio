import {registerFilmDeskRoutes} from './filmdesk.js';
import departments from '../../shared/professional-roles.json' with {type:'json'};
import {memberSocialPlatforms} from '../../shared/member-social-platforms.js';
import {memberProfileErrors} from '../../shared/member-profile-validation.js';
import {memberContactNumber,memberNumberForCountry} from '../../shared/enquiry-phone-validation.js';
import {directorFormats} from '../../shared/director-profile.js';
import {indiaStates,otherCity,profileCountries,profileCountryName} from '../../shared/member-location.js';
import { Router } from 'express';
import {tableView} from './admin-tables.js';
import { rows, json, audit, settings } from './db.js';
import {queueTalentReceipt,wakeMailWorker} from './mail.js';
import {notifyMember} from './member-notifications.js';
import {registerMemberPasswordRoutes} from './member-password-reset.js';
import {defaultSiteUrl} from '../../rain-temp/src/seo.js';
import { digest, hashPassword, verifyPassword, rateLimited, token } from './security.js';
import {encodeMemberPortrait,memberPortraitAvailable} from './member-portraits.js';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
const rememberMemberMs=30*24*60*60*1000;
const fail=(ok,message,status=422)=>{if(!ok)throw Object.assign(new Error(message),{status});};
const value=(v,max=500)=>{fail(v===undefined || typeof v==='string','Invalid field.');const t=(v||'').trim();fail(t.length<=max,`Use at most ${max} characters.`);return t;};
const fields='id,name,role,status,department,specialty,city,profession,languages,skills,organisation,bio,credits,availability,showreel,social_links,image_id,visible,contact_checked,contact_phone,base_state,director_formats,director_website,location_country,location_address';
const publicFields='id,name,city,profession,languages,skills,bio,credits,availability,showreel,image_id,location_country';
const shortlistedField='EXISTS(SELECT 1 FROM talent_shortlists WHERE account_id=? AND artist_id=talent_accounts.id) AS shortlisted';
const socialLinks=encoded=>json(encoded)||{};
const profileValues=account=>({...account,social_links:socialLinks(account.social_links),director_formats:json(account.director_formats)||[]});
const phoneError='Enter a valid contact number. Include the country code for numbers outside India.';
function profileFieldsError(fields){
 if(Object.keys(fields).length)throw Object.assign(new Error('Check the highlighted fields.'),{status:422,fields});
}
function validateSocialLinks(input,errors){
 if(input===undefined)return null;
 fail(input&&typeof input==='object'&&!Array.isArray(input),'Enter social links by platform.');
 const links={};
 for(const {id,label,hostnames} of memberSocialPlatforms){
  const link=value(input[id],500);
  if(!link)continue;
  const parsed=URL.parse(link);
  if(parsed?.protocol!=='https:'||parsed.username||parsed.password||parsed.port||
   !hostnames.includes(parsed.hostname.replace(/^www\./,''))||parsed.pathname==='/'){
   errors[id]=`Enter a valid ${label} profile link.`;
   continue;
  }
  links[id]=parsed.href;
 }
 return JSON.stringify(links);
}
const save=req=>new Promise((resolve,reject)=>req.session.save(e=>e?reject(e):resolve()));
const renew=req=>new Promise((resolve,reject)=>req.session.regenerate(e=>e?reject(e):resolve()));
async function queueVerification(conn,account,next){
 const code=token(),hash=digest(code);
 const fallback=process.env.NODE_ENV==='production'?defaultSiteUrl:'http://127.0.0.1:3007';
 const configured=new URL(process.env.WEBSITE_URL||fallback);
 const origin=configured.hostname==='app.kemsorstudio.com'?defaultSiteUrl:configured.origin;
 const url=new URL(account.role==='artist'?'/join/artist/':'/join/director/',origin);
 if(typeof next==='string'&&/^\/(?:for-actors|talent-hunt)\/(?:\?id=[1-9]\d{0,9})?$/.test(next))url.searchParams.set('next',next.replace('/talent-hunt/','/for-actors/'));
 url.hash=`verify=${code}`;
 const updated=await rows(conn,`UPDATE talent_accounts SET email_verification_hash=?,email_verification_expires_at=DATE_ADD(UTC_TIMESTAMP(),INTERVAL 1 DAY)
  WHERE id=? AND email_verified_at IS NULL AND status<>'suspended'
  AND (email_verification_expires_at IS NULL OR email_verification_expires_at<=DATE_ADD(UTC_TIMESTAMP(),INTERVAL 1439 MINUTE))`,[hash,account.id]);
 if(!updated.affectedRows)return;
 const message=`Hello ${account.name.replace(/\s+/g,' ')},\n\nConfirm your email within 24 hours to sign in to the Kemsor Talent Network.\n\n${url.href}\n\nKemsor Studios`;
 await rows(conn,'INSERT INTO cms_email_outbox(receipt_key,recipient,subject,body,talent_account_id,available_at,created_at) VALUES(?,?,?,?,?,UTC_TIMESTAMP(),UTC_TIMESTAMP())',[
  `TALENT-VERIFY-${account.id}-${hash.slice(0,16)}`,account.email,'Verify your Kemsor Talent Network email',message,account.id,
 ]);
}
export function talentRouter(db,{imageKind}){
 const router=Router();
 router.use(async(req,res,next)=>{try{req.member=req.session.memberId?(await rows(db,`SELECT ${fields},email FROM talent_accounts WHERE id=? AND session_version=? AND status!='suspended' AND email_verified_at IS NOT NULL`,[req.session.memberId,req.session.memberSessionVersion??0]))[0]:null;next();}catch(e){next(e);}});
 const member=(req,res,next)=>req.member?next():next(Object.assign(new Error('Sign in to continue.'),{status:401}));
 registerMemberPasswordRoutes(router,db,member);
 const hirer=(req,res,next)=>req.member?.role==='hirer'&&req.member.status==='approved'&&req.member.contact_checked?next():next(Object.assign(new Error('An approved hirer account with checked contact details is required.'),{status:403}));
 router.get('/api/talent/session',(req,res)=>res.json({user:req.member?profileValues(req.member):null,analysisAvailable:false}));
 router.get('/api/talent/notifications',member,async(req,res)=>{
  const accountId=req.member.id;
  const items=await rows(db,'SELECT id,title,message,href,created_at,read_at FROM member_notifications WHERE account_id=? ORDER BY id DESC LIMIT 50',[accountId]);
  const [{unread}]=await rows(db,'SELECT COUNT(*) AS unread FROM member_notifications WHERE account_id=? AND read_at IS NULL',[accountId]);
  res.set('Cache-Control','no-store').json({items,unread:Number(unread)});
 });
 router.post('/api/talent/notifications/read',member,async(req,res)=>{
  const id=req.body?.id;
  fail(id==='all'||Number.isSafeInteger(id)&&id>0&&id<=4294967295,'Choose a notification.');
  const single=id==='all'?'':' AND id=?';
  const params=id==='all'?[req.member.id]:[req.member.id,id];
  await rows(db,'UPDATE member_notifications SET read_at=UTC_TIMESTAMP() WHERE account_id=? AND read_at IS NULL'+single,params);
  res.set('Cache-Control','no-store').json({ok:true});
 });
 router.post('/api/talent/register',async(req,res)=>{
  fail(!(await rateLimited(db,`talent-register:${req.ip}`,5,3600)),'Too many registrations. Try later.',429);
  const b=req.body,name=value(b.name,100),email=value(b.email,254).toLowerCase(),password=value(b.password,200);
  fail(name&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Enter your name and a valid email.');fail(['artist','hirer'].includes(b.role),'Choose Artist or Film Professional.');fail(password.length>=12,'Use a password of at least 12 characters.');fail(b.consent===true,'Accept profile processing to register.');fail(b.adult===true,'Registration is currently available to people aged 18 or over.');
  const department=value(b.department,100),specialty=value(b.specialty,150);
  const selected=departments.find(item=>item.name===department);
  if(b.role==='hirer')fail(selected?.roles.some(item=>item.name===specialty),'Choose your department and a related professional role.');
  else fail(!department&&!specialty,'Use professional registration to select a film department.');
  const splitPhone=b.contact_phone_country!==undefined;
  const contactPhone=splitPhone?memberNumberForCountry(b.contact_phone_country,b.contact_phone):memberContactNumber(b.contact_phone);
  profileFieldsError(contactPhone?{}:{contact_phone:splitPhone?'Enter a valid mobile number for the selected country code.':phoneError});
  const passwordHash=await hashPassword(password);
  const connection=await db.getConnection();
  let id;
  try{
   await connection.beginTransaction();
   id=(await rows(connection,'INSERT INTO talent_accounts(name,email,password_hash,role,department,specialty,profession,contact_phone,email_verified_at) VALUES(?,?,?,?,?,?,?,?,NULL)',[name,email,passwordHash,b.role,department,specialty,specialty,contactPhone])).insertId;
   await queueVerification(connection,{id,name,email,role:b.role},b.next);
   await audit(connection,null,'register','talent',id);
   await connection.commit();
   wakeMailWorker(db);
  }catch(error){await connection.rollback();throw error;}finally{connection.release();}
  if(req.session.memberId){delete req.session.memberId;delete req.session.memberSessionVersion;await save(req);}
  res.status(201).json({ok:true});
 });
 router.post('/api/talent/verify-email',async(req,res)=>{
  fail(!(await rateLimited(db,`talent-verify:${req.ip}`,25,900)),'Too many attempts. Try again in 15 minutes.',429);
  const code=value(req.body.token,64);
  fail(/^[a-f0-9]{64}$/.test(code),'This verification link is invalid or expired.');
  const result=await rows(db,`UPDATE talent_accounts SET email_verified_at=CURRENT_TIMESTAMP,email_verification_hash=NULL,email_verification_expires_at=NULL
   WHERE email_verification_hash=? AND email_verification_expires_at>UTC_TIMESTAMP() AND email_verified_at IS NULL AND status<>'suspended'`,[digest(code)]);
  fail(result.affectedRows===1,'This verification link is invalid or expired. Try signing in to request a fresh link.');
  res.json({ok:true});
 });
 router.post('/api/talent/login',async(req,res)=>{
  const email=value(req.body.email,254).toLowerCase();fail(!(await rateLimited(db,`talent-login:${req.ip}`,25,900))&&!(await rateLimited(db,`talent-email:${email}`,10,900)),'Too many attempts. Try again in 15 minutes.',429);
  const role=req.body.role;
  fail(role===undefined||['artist','hirer'].includes(role),'Choose Artist or Director sign-in.');
  const user=(await rows(db,'SELECT id,name,email,password_hash,status,role,email_verified_at,session_version FROM talent_accounts WHERE email=?',[email]))[0];const valid=await verifyPassword(value(req.body.password,200),user?.password_hash||await hashPassword('invalid-account-dummy'));
  const message=role?'Sign-in failed. Check your email, password and account type.':'Email or password is incorrect.';
  fail(user&&valid&&user.status!=='suspended'&&(role===undefined||user.role===role),message,401);
  if(!user.email_verified_at){
   const conn=await db.getConnection();
   try{await conn.beginTransaction();await queueVerification(conn,user,req.body.next);await conn.commit();wakeMailWorker(db);}
   catch(error){await conn.rollback();throw error;}finally{conn.release();}
   fail(false,'Verify your email before signing in. Check your inbox for the latest verification link.',403);
  }
  await audit(db,null,'member_login','talent',user.id);await renew(req);req.session.memberId=user.id;req.session.memberSessionVersion=user.session_version;req.session.csrf=token();
  req.session.cookie.maxAge=req.body.rememberMe===true?rememberMemberMs:null;
  await save(req);res.json({ok:true});
 });
 router.post('/api/talent/logout',member,async(req,res)=>{await audit(db,null,'member_logout','talent',req.member.id);delete req.session.memberId;delete req.session.memberSessionVersion;req.session.cookie.maxAge=null;req.session.csrf=token();await save(req);res.json({ok:true});});
 router.post('/api/talent/profile',member,async(req,res)=>{
  const b=req.body,showreel=value(b.showreel??req.member.showreel,500);
  const errors={};
  if(showreel){
   const url=URL.parse(showreel);
   if(url?.protocol!=='https:'||url.username||url.password)errors.showreel='Enter an HTTPS portfolio link.';
  }
  const links=validateSocialLinks(b.social_links,errors);
  const department=b.department===undefined?req.member.department:value(b.department,100),specialty=b.specialty===undefined?req.member.specialty:value(b.specialty,150);
  if(req.member.role==='hirer'&&!departments.find(item=>item.name===department)?.roles.some(item=>item.name===specialty)){
   errors[department?'specialty':'department']='Choose your department and role.';
  }
  const profile={
   name:value(b.name,100),city:value(b.city??req.member.city,100),profession:req.member.role==='hirer'?(specialty||value(b.profession,100)):value(b.profession,100),
   languages:value(b.languages,300),skills:value(b.skills,500),organisation:value(b.organisation,150),bio:value(b.bio,3000),credits:value(b.credits,3000),
  };
  const professional=req.member.role==='hirer';
  const country=value(b.location_country??req.member.location_country??'',2);
  let baseState=value(b.base_state??req.member.base_state,100);
  let locationAddress='';
  if(country==='IN'){
   if(!Object.hasOwn(indiaStates,baseState))errors.base_state='Choose your state or union territory.';
   if(profile.city===otherCity){
    profile.city=value(b.other_city,100);
    if(!/\p{L}/u.test(profile.city))errors.other_city='Enter your city or town.';
   }else if(!Object.hasOwn(indiaStates,baseState)||!indiaStates[baseState].includes(profile.city)){
    const unchanged=Boolean(profile.city)&&profile.city===req.member.city&&baseState===req.member.base_state;
    if(!unchanged)errors.city='Choose your city or town.';
   }
  }else if(profileCountries.includes(country)){
   locationAddress=value(b.location_address??req.member.location_address,300);
   if(!locationAddress)errors.location_address='Enter your address.';
   profile.city='';
   baseState='';
  }else if(b.location_country!==undefined||country){
   errors.location_country='Choose your country.';
  }else if(professional){
   if(!profile.city)errors.city='Enter your base city.';
   if(!/\p{L}/u.test(baseState))errors.base_state='Enter your base state or region.';
  }
  for(const [field,message] of Object.entries(memberProfileErrors(profile)))errors[field]??=message;
  const contactPhone=b.contact_phone_country===undefined
   ?memberContactNumber(b.contact_phone===undefined?req.member.contact_phone:b.contact_phone)
   :memberNumberForCountry(b.contact_phone_country,b.contact_phone);
  if(!contactPhone)errors.contact_phone=b.contact_phone_country===undefined?phoneError:'Enter a valid number for this code.';
  const website=professional?value(b.director_website??req.member.director_website,500):'';
  let formats=null;
  if(professional){
   if(website){
    const url=URL.parse(website);
    if(url?.protocol!=='https:'||url.username||url.password)errors.director_website='Enter a complete HTTPS website URL.';
   }
   if(b.director_formats!==undefined){
    if(!Array.isArray(b.director_formats)||b.director_formats.length>directorFormats.length||
       b.director_formats.some(format=>!directorFormats.includes(format)))errors.director_formats='Choose formats from the list.';
    else formats=JSON.stringify([...new Set(b.director_formats)]);
   }
  }
  profileFieldsError(errors);
  const data=[...Object.values(profile),value(b.availability,300),showreel,b.visible===true?1:0];
  await rows(db,`UPDATE talent_accounts SET name=?,city=?,profession=?,languages=?,skills=?,organisation=?,bio=?,credits=?,availability=?,showreel=?,
   visible=?,social_links=COALESCE(?,social_links),department=?,specialty=?,contact_phone=?,base_state=?,director_website=?,
   director_formats=COALESCE(?,director_formats),location_country=?,location_address=? WHERE id=? AND status<>'suspended'`,
   [...data,links,professional?department:'',professional?specialty:'',contactPhone,baseState,website,formats,country||null,locationAddress,req.member.id]);
  await audit(db,null,'profile_update','talent',req.member.id);
  res.json({ok:true,message:req.member.status==='approved'?'Profile saved.':'Profile saved and submitted for review.'});
 });
 router.post('/api/talent/photo',member,async(req,res)=>{
  const file=req.files?.image?.[0];
  fail(file,'Choose a portrait photo.');
  fail(file.size<=5*1024*1024,'Choose a portrait photo up to 5 MB.');
  fail(imageKind(file),'Use a valid PNG, JPEG or WebP photo.');
  const {image,avatar}=await encodeMemberPortrait(file);
  const connection=await db.getConnection();
  try{
   await connection.beginTransaction();
   const [account]=await rows(connection,"SELECT id,name FROM talent_accounts WHERE id=? AND status<>'suspended' FOR UPDATE",[req.member.id]);
   fail(account,'Member account is unavailable.',404);
   const {insertId}=await rows(connection,"INSERT INTO cms_media(filename,original_name,mime,size,alt,created_by) VALUES(?,?,'image/webp',?,?,NULL)",
    [`${randomUUID()}.webp`,path.basename(file.originalname).slice(0,255),image.length,`${account.name} portfolio portrait`]);
   await rows(connection,`INSERT INTO member_portraits(account_id,media_id,image,avatar) VALUES(?,?,?,?)
    ON DUPLICATE KEY UPDATE media_id=VALUES(media_id),image=VALUES(image),avatar=VALUES(avatar)`,[account.id,insertId,image,avatar]);
   await rows(connection,'UPDATE talent_accounts SET image_id=? WHERE id=?',[insertId,account.id]);
   await connection.commit();
  }catch(error){await connection.rollback();throw error;}finally{connection.release();}
  res.json({ok:true});
 });
 router.get('/api/talent',member,async(req,res)=>{
  const q=value(req.query.q,100),city=value(req.query.city,100),profession=value(req.query.profession,100),language=value(req.query.language,100);const page=Math.max(1,Math.min(100,Number(req.query.page)||1));
  const filterOptions=await rows(db,"SELECT city,profession,languages FROM talent_accounts WHERE role='artist' AND status='approved' AND contact_checked=1 AND visible=1");
  const people=await rows(db,`SELECT ${publicFields},${shortlistedField} FROM talent_accounts WHERE role='artist' AND status='approved' AND contact_checked=1 AND visible=1 AND (name LIKE ? OR skills LIKE ?) AND city LIKE ? AND profession LIKE ? AND languages LIKE ? ORDER BY updated_at DESC LIMIT 24 OFFSET ${(page-1)*24}`,[req.member.id,`%${q}%`,`%${q}%`,`%${city}%`,`%${profession}%`,`%${language}%`]);res.json({people,page,filters:{city:[...new Set(filterOptions.map(p=>p.city).filter(Boolean))].sort(),profession:[...new Set(filterOptions.map(p=>p.profession).filter(Boolean))].sort(),language:[...new Set(filterOptions.flatMap(p=>p.languages.split(',').map(v=>v.trim())).filter(Boolean))].sort()}});
 });
 router.get('/api/talent/person/:id',member,async(req,res)=>{
  fail(/^[1-9]\d{0,9}$/.test(req.params.id),'Profile not found.',404);
  const [person]=await rows(db,`SELECT ${publicFields},social_links,${shortlistedField} FROM talent_accounts WHERE id=? AND role='artist' AND status='approved' AND contact_checked=1 AND visible=1`,[req.member.id,req.params.id]);
  fail(person,'Profile not found.',404);
  res.json({person:{...person,social_links:socialLinks(person.social_links)}});
 });
 router.get('/api/talent/workspace',member,async(req,res)=>{
  const saved=req.member.role==='hirer'?await rows(db,`SELECT a.${publicFields.replaceAll(',',',a.')} FROM talent_shortlists s JOIN talent_accounts a ON a.id=s.artist_id WHERE s.account_id=? AND a.status='approved' AND a.visible=1 AND a.contact_checked=1`,[req.member.id]):[];
  const enquiries=await rows(db,'SELECT e.id,e.project,e.message,e.status,e.created_at,a.name AS other_name FROM talent_enquiries e JOIN talent_accounts a ON a.id=IF(e.sender_id=?,e.artist_id,e.sender_id) WHERE e.sender_id=? OR e.artist_id=? ORDER BY e.id DESC',[req.member.id,req.member.id,req.member.id]);
  const workspace={saved,enquiries};
  if(req.member.role==='artist'){
   const [{total}]=await rows(db,`SELECT COUNT(*) AS total FROM talent_shortlists s JOIN talent_accounts recruiter ON recruiter.id=s.account_id
    WHERE s.artist_id=? AND recruiter.role='hirer' AND recruiter.status<>'suspended' AND recruiter.email_verified_at IS NOT NULL`,[req.member.id]);
   workspace.shortlistedByCount=Number(total);
  }
  res.set('Cache-Control','no-store').json(workspace);
 });
 router.post('/api/talent/shortlists/:id',member,async(req,res)=>{
  fail(req.member.role==='hirer','A director or producer account is required to shortlist artists.',403);
  const artistId=req.params.id;
  fail(/^[1-9]\d{0,9}$/.test(artistId),'Profile not available.',404);
  const accountId=req.member.id;
  if(req.body.remove===true){
   await rows(db,'DELETE FROM talent_shortlists WHERE account_id=? AND artist_id=?',[accountId,artistId]);
   return res.json({ok:true,shortlisted:false});
  }
  fail(!(await rateLimited(db,`talent-shortlist:${accountId}`,60,3600)),'Too many shortlist saves. Try again later.',429);
  const connection=await db.getConnection();
  try{
   await connection.beginTransaction();
   const [director]=await rows(connection,"SELECT id FROM talent_accounts WHERE id=? AND role='hirer' AND status<>'suspended' AND email_verified_at IS NOT NULL FOR UPDATE",[accountId]);
   fail(director,'Director account is unavailable.',403);
   const [artist]=await rows(connection,"SELECT id FROM talent_accounts WHERE id=? AND role='artist' AND status='approved' AND contact_checked=1 AND visible=1 FOR UPDATE",[artistId]);
   fail(artist,'Profile not available.',404);
   const result=await rows(connection,'INSERT IGNORE INTO talent_shortlists(account_id,artist_id) VALUES(?,?)',[accountId,artist.id]);
   if(result.affectedRows)await notifyMember(connection,artist.id,'A recruiter shortlisted your profile',
    'A director or producer saved your profile in the For Actors directory.','/profile/#profile',{shortlistedById:accountId});
   await connection.commit();
  }catch(error){await connection.rollback();throw error;}finally{connection.release();}
  res.json({ok:true,shortlisted:true});
 });
 router.post('/api/talent/enquiries',member,hirer,async(req,res)=>{
  fail(!(await rateLimited(db,`talent-enquiry:${req.member.id}`,10,3600)),'Too many enquiries. Try later.',429);
  const project=value(req.body.project,200),message=value(req.body.message,4000);
  fail(project&&message,'Add a project title and message.');
  const connection=await db.getConnection();
  try{
   await connection.beginTransaction();
   const [sender]=await rows(connection,"SELECT id,name,email FROM talent_accounts WHERE id=? AND role='hirer' AND status='approved' AND contact_checked=1 FOR UPDATE",[req.member.id]);
   fail(sender,'An approved hirer account with checked contact details is required.',403);
   const [artist]=await rows(connection,"SELECT id FROM talent_accounts WHERE id=? AND role='artist' AND status='approved' AND contact_checked=1 AND visible=1",[req.body.artistId]);
   fail(artist,'Profile not available.',404);
   const {insertId}=await rows(connection,'INSERT INTO talent_enquiries(sender_id,artist_id,project,message) VALUES(?,?,?,?)',[sender.id,artist.id,project,message]);
   await notifyMember(connection,artist.id,'New enquiry from a director',project,`/profile/?enquiry=${insertId}#messages`,{enquiryId:insertId});
   await queueTalentReceipt(connection,sender,{reference:`TE-${insertId}`,subject:'Your talent enquiry was submitted',message:'Your talent enquiry is available in your workspace. Sign in to check for a response.'});
   await connection.commit();
   wakeMailWorker(db);
  }catch(error){await connection.rollback();throw error;}
  finally{connection.release();}
  res.status(201).json({ok:true});
 });
 router.get('/api/talent/enquiries/:id/director',member,async(req,res)=>{
  fail(req.member.role==='artist'&&/^[1-9]\d{0,9}$/.test(req.params.id),'Director profile not available.',404);
  const [director]=await rows(db,`SELECT a.name,a.department,a.specialty,a.organisation,a.city,a.location_country,
    a.bio,a.credits,a.languages,a.director_formats,a.director_website,a.showreel
   FROM talent_enquiries e JOIN talent_accounts a ON a.id=e.sender_id
   WHERE e.id=? AND e.artist_id=? AND a.role='hirer' AND a.status='approved'`,[req.params.id,req.member.id]);
  fail(director,'Director profile not available.',404);
  res.set('Cache-Control','private, no-store').json({director:{...director,director_formats:json(director.director_formats)||[]}});
 });
 router.post('/api/talent/enquiries/:id',member,async(req,res)=>{
  const {status}=req.body;
  fail(['interested','declined'].includes(status),'Choose a valid response.');
  const connection=await db.getConnection();
  try{
   await connection.beginTransaction();
   const [enquiry]=await rows(connection,'SELECT id,sender_id,status,project FROM talent_enquiries WHERE id=? AND artist_id=? FOR UPDATE',[req.params.id,req.member.id]);
   fail(enquiry,'Enquiry not found.',404);
   if(enquiry.status!==status){
    await rows(connection,'UPDATE talent_enquiries SET status=? WHERE id=?',[status,enquiry.id]);
    await notifyMember(connection,enquiry.sender_id,status==='interested'?'Artist is interested':'Artist declined your enquiry',enquiry.project,`/profile/?enquiry=${enquiry.id}#messages`,{enquiryId:enquiry.id});
   }
   await connection.commit();
  }catch(error){await connection.rollback();throw error;}finally{connection.release();}
  res.json({ok:true});
 });
 const administrator=(req,res,next)=>req.user?.role==='admin'?next():next(Object.assign(new Error('Administrator access required.'),{status:403}));
 router.get('/admin/talent',administrator,async(req,res)=>{
  const search=value(req.query.q,100),state=['pending','approved','suspended'].includes(req.query.status)?req.query.status:'',role=['artist','hirer'].includes(req.query.role)?req.query.role:'';
  const where="WHERE (?='' OR status=?) AND (?='' OR role=?) AND (name LIKE ? OR email LIKE ? OR city LIKE ?)",params=[state,state,role,role,...Array(3).fill(`%${search}%`)];
  const total=Number((await rows(db,`SELECT COUNT(*) AS total FROM talent_accounts ${where}`,params))[0].total);
  const table=tableView(req,total,{name:'name',email:'email',role:'role',city:'city',status:'status',registered:'id'},'registered',{q:search,status:state,role});
  const accounts=await rows(db,`SELECT ${fields},email,created_at FROM talent_accounts ${where} ORDER BY ${table.order} LIMIT ${table.limit} OFFSET ${table.offset}`,params);
  res.render('talent',{accounts,search,state,role,page:table.page,total,table});
 });
 router.get('/admin/talent/enquiries',administrator,async(req,res)=>{
  const enquiries=await rows(db,'SELECT e.*,s.name AS sender,a.name AS artist FROM talent_enquiries e JOIN talent_accounts s ON s.id=e.sender_id JOIN talent_accounts a ON a.id=e.artist_id ORDER BY e.id DESC LIMIT 200');
  res.render('member-workspace',{section:'enquiries',enquiries,projects:[]});
 });
 registerFilmDeskRoutes(router,db,{member,administrator,imageKind});
 router.get('/admin/talent/:id',administrator,async(req,res)=>{
  const account=(await rows(db,`SELECT ${fields},email,created_at,email_verified_at FROM talent_accounts WHERE id=?`,[req.params.id]))[0];fail(account,'Member not found.',404);
  const links=socialLinks(account.social_links);
  res.render('talent-detail',{account:profileValues(account),locationCountryName:profileCountryName(account.location_country),portraitAvailable:await memberPortraitAvailable(db,account.image_id),memberSocialLinks:memberSocialPlatforms.filter(({id})=>links[id]).map(({id,label})=>({label,href:links[id]}))});
 });
 router.post('/admin/talent/:id',administrator,async(req,res)=>{
  const requestChanges=req.body.action==='request_changes';
  const status=requestChanges?'pending':req.body.status;
  const note=requestChanges?value(req.body.review_message,2000):'';
  fail(!requestChanges||note,'Tell the member what needs to change.');
  fail(['pending','approved','suspended'].includes(status),'Choose a valid status.');
  fail(status!=='approved'||req.body.contact_checked==='on','Check contact details before approval.');
  const connection=await db.getConnection();
  try{
   await connection.beginTransaction();
   const [account]=await rows(connection,'SELECT id,status,email_verified_at,contact_phone FROM talent_accounts WHERE id=? FOR UPDATE',[req.params.id]);
   fail(account,'Registration not found.',404);
   fail(status!=='approved'||account.email_verified_at,'The member must confirm their email before approval.');
   fail(status!=='approved'||account.status==='approved'||account.contact_phone,'The member must add their contact number before approval.');
   fail(!requestChanges||account.status!=='suspended','Restore this member before requesting changes.',409);
   await rows(connection,'UPDATE talent_accounts SET status=?,contact_checked=? WHERE id=?',[status,!requestChanges&&req.body.contact_checked==='on'?1:0,account.id]);
   if(requestChanges)await notifyMember(connection,account.id,'Profile changes requested',note,'/profile/#profile');
   else if(status==='approved'&&account.status!=='approved')await notifyMember(connection,account.id,'Profile approved','The studio has reviewed and approved your profile.','/profile/#profile');
   if(status==='suspended')await rows(connection,"DELETE FROM cms_sessions WHERE JSON_EXTRACT(data,'$.memberId')=?",[account.id]);
   await audit(connection,req.user,requestChanges?'request_changes':'review','talent',account.id,{changes:[{field:'Status',before:account.status,after:status}]});
   await connection.commit();
  }catch(error){await connection.rollback();throw error;}finally{connection.release();}
  res.redirect(`/admin/talent/${req.params.id}?saved=1`);
 });
 return router;
}
