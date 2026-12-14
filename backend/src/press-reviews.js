import {pageRoot} from './seo-html.js';
import {publishingAction} from './dashboard-presentation.js';
import {Router} from 'express';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {audit,rows} from './db.js';
import {hasModule} from './admin-modules.js';
import {digest,rateLimited,token} from './security.js';
import {productionDate,productionText,productionUrl} from './production-extensions.js';
import {mailConfiguration,queueTalentReceipt,wakeMailWorker} from './mail.js';
import {defaultSiteUrl,siteOrigin} from '../../rain-temp/src/seo.js';
import {websiteDirectory} from './website.js';

const endpoint='/api/press-reviews';
const adminPath='/admin/press-reviews';
const action='press_review';
const testSiteKey='1x00000000000000000000AA';
const testSecretKey='1x0000000000000000000000000000000AA';
const loopbackHosts=new Set(['localhost','127.0.0.1','::1','[::1]','::ffff:127.0.0.1']);
const statuses={
 pending:'Pending review',draft:'Draft',changes_requested:'Changes requested',
 published:'Published',declined:'Declined',archived:'Archived',
};
const publicProduction="p.type='production' AND p.status='published' AND p.published_at<=UTC_TIMESTAMP()";
const confirmMessage='If this review is eligible and hasn’t already been submitted, we’ll email you a verification link. KEMSOR checks verified reviews before publication.';
const confirmUnavailable='This verification link has expired or has already been used.';
const ensure=(valid,message,status=422)=>{
 if(!valid)throw Object.assign(new Error(message),{status});
};
const validId=value=>typeof value==='string'&&/^[1-9][0-9]{0,9}$/.test(value);
const validToken=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const dateColumn="DATE_FORMAT(r.review_date,'%Y-%m-%d') AS review_date";

function reviewFields(body,{submission=false}={}){
 ensure(validId(body.production_id),'Choose a production.');
 const url=new URL(productionUrl(productionText(body.source_url,1500,'Review link',true),'Review link'));
 ensure(url.href.length<=1500,'The review link must be at most 1,500 characters.');
 const canonical=new URL(url);
 canonical.hash='';
 canonical.pathname=canonical.pathname.replace(/\/+$/,'')||'/';
 for(const key of [...canonical.searchParams.keys()]){
  if(/^utm_/i.test(key)||['fbclid','gclid'].includes(key.toLowerCase()))canonical.searchParams.delete(key);
 }
 canonical.searchParams.sort();
 return [
  Number(body.production_id),productionText(body.title,200,'Review title',true),
  productionText(body.critic,120,'Critic name',submission),productionText(body.publication,150,'Publication',true),
  url.href,digest(canonical.href),body.review_date?productionDate(body.review_date,'review date'):null,
  productionText(body.excerpt,600,'Excerpt'),productionText(body.rating,40,'Rating'),
 ];
}

export function publishedPressReviews(db,{productionId=null,limit=50,page=1,lookAhead=false}={}){
 return rows(db,`SELECT r.id,r.title,r.critic,r.publication,r.source_url,${dateColumn},r.excerpt,r.rating,
   p.id AS production_id,p.title AS production_title,p.slug AS production_slug
   FROM studio_press_reviews r JOIN cms_entries p ON p.id=r.production_id
   WHERE r.status='published' AND ${publicProduction}${productionId?' AND p.id=?':''}
   ORDER BY COALESCE(r.review_date,DATE(r.published_at)) DESC,r.id DESC LIMIT ? OFFSET ?`,
  [...(productionId?[productionId]:[]),limit+Number(lookAhead),(page-1)*limit]);
}

export async function verifyReviewChallenge(response,{secret,hostname,ip,testMode=false}){
 const result=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
  method:'POST',body:new URLSearchParams({secret,response,remoteip:ip}),
  signal:AbortSignal.timeout(5000),
 });
 if(!result.ok)throw new Error('Challenge service unavailable');
 const verified=await result.json();
 return verified.success===true&&(testMode?verified.hostname==='example.com':verified.action===action&&verified.hostname===hostname);
}

export async function clearExpiredPressReviews(db){
 const removed=await rows(db,"DELETE FROM studio_press_reviews WHERE status='unverified' AND confirmation_expires_at<=UTC_TIMESTAMP()");
 return removed.affectedRows;
}

export function pressReviewsRouter(db,{env=process.env,verifyChallenge=verifyReviewChallenge,mailEnv=env,frontendDirectory=websiteDirectory}={}){
 const router=Router();
 const origin=siteOrigin(env.WEBSITE_URL||env.SITE_URL||defaultSiteUrl);
 const hostname=new URL(origin).hostname;
 const testMode=req=>env.NODE_ENV==='development'&&env.PRESS_REVIEW_TURNSTILE_TEST_MODE==='true'&&
  loopbackHosts.has(hostname)&&loopbackHosts.has(req.hostname)&&loopbackHosts.has(req.ip)&&loopbackHosts.has(req.socket.remoteAddress);
 const realKeys=Boolean(env.PRESS_REVIEW_TURNSTILE_SITE_KEY&&env.PRESS_REVIEW_TURNSTILE_SECRET_KEY&&
  !/^[123]x0{10}/.test(env.PRESS_REVIEW_TURNSTILE_SITE_KEY)&&!/^[123]x0{10}/.test(env.PRESS_REVIEW_TURNSTILE_SECRET_KEY));
 const open=req=>Boolean((realKeys||testMode(req))&&mailConfiguration(mailEnv).enabled);
 const productions=()=>rows(db,`SELECT p.id,p.title FROM cms_entries p WHERE ${publicProduction} ORDER BY p.title,p.id`);
 const saveSession=session=>new Promise((resolve,reject)=>session.save(error=>error?reject(error):resolve()));
 const privateHeaders={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'};
 const guest=async(res,model)=>{
  res.set(privateHeaders);
  const shell=await readFile(path.join(frontendDirectory,'press-reviews/index.html'),'utf8').catch(error=>{
   if(error.code==='ENOENT')return '';
   throw error;
  });
  if(!shell)return res.render('press-review-public',{...model,standalone:true});
  const content=await new Promise((resolve,reject)=>res.render('press-review-public',{...model,standalone:false},
   (error,html)=>error?reject(error):resolve(html)));
  const pageTitle=model.screen==='submit'?'Submit a review':model.screen==='confirm'?'Confirm your review':model.title;
  const head='<meta name="robots" content="noindex, nofollow"><link rel="stylesheet" href="/press-review-form.css">';
  const html=shell.replace(/<title>[^<]*<\/title>/,()=>`<title>${pageTitle} | KEMSOR Studios</title>`)
   .replace(/<meta\s+name="robots"[^>]*>|<link\s+rel="canonical"[^>]*>/g,'')
   .replace('</head>',()=>`${head}</head>`)
   .replace('data-page="press-reviews"','data-page="press-review-form"')
   .replace(pageRoot,()=>`<div id="root"></div>${content}`);
  return res.type('html').send(html);
 };
 const form=(req,res,model)=>{
  res.set('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
  return guest(res,{screen:'submit',enabled:open(req),values:{},productions:[],error:'',...model,
   siteKey:testMode(req)?testSiteKey:env.PRESS_REVIEW_TURNSTILE_SITE_KEY,localTest:testMode(req)});
 };
 const verifyScreen=(res,model)=>guest(res,{screen:'confirm',...model});
 const message=(res,title,copy)=>guest(res,{screen:'message',title,copy});
 const budget=async(key,limit,window)=>ensure(!await rateLimited(db,`press-review:${key}`,limit,window),'Too many requests. Please try again later.',429);

 router.get(endpoint,async(req,res)=>{
  const raw=req.query.production;
  ensure(raw===undefined||validId(raw),'Choose a production.');
  const page=req.query.page===undefined?1:Number(req.query.page);
  ensure(Number.isInteger(page)&&page>=1&&page<=10000,'Choose a valid page.');
  if(req.query.summary==='1')return res.json({available:(await publishedPressReviews(db,{limit:1})).length>0,submissionsOpen:open(req)});
  const pageSize=24;
  const reviews=await publishedPressReviews(db,{productionId:raw?Number(raw):null,limit:pageSize,page,lookAhead:true});
  const filters=await rows(db,`SELECT DISTINCT p.id,p.title FROM studio_press_reviews r
    JOIN cms_entries p ON p.id=r.production_id WHERE r.status='published' AND ${publicProduction} ORDER BY p.title,p.id`);
  res.json({reviews:reviews.slice(0,pageSize),productions:filters,submissionsOpen:open(req),hasMore:reviews.length>pageSize});
 });

 router.get(endpoint+'/submit',async(req,res)=>{
  req.session.csrf ||= token();
  await saveSession(req.session);
  const options=open(req)?await productions():[];
  return form(req,res,{productions:options,values:{production_id:req.query.production}});
 });

 router.post(endpoint+'/submit',async(req,res)=>{
  const body=req.body||{};
  res.set(privateHeaders);
  ensure(open(req),'Press submissions are currently unavailable.',503);
  await budget(`ip:${req.ip}`,8,600);
  ensure(!body.website,'Unable to accept this submission.');
  ensure(body.consent==='on','Accept the privacy notice before submitting.');
  const fields=reviewFields(body,{submission:true});
  const email=productionText(body.email,254,'Work email',true).toLowerCase();
  ensure(/^[^\s@<>;,]+@[^\s@<>;,]+\.[^\s@<>;,]+$/.test(email),'Enter a valid work email.');
  const challenge=productionText(body['cf-turnstile-response'],2048,'Security check',true);
  await budget('challenge',240,60);
  let passed;
  const localTest=testMode(req);
  try{passed=await verifyChallenge(challenge,{secret:localTest?testSecretKey:env.PRESS_REVIEW_TURNSTILE_SECRET_KEY,hostname,ip:req.ip,testMode:localTest});}
  catch{ensure(false,'The security check is temporarily unavailable. Please try again.',503);}
  ensure(passed,'Complete a fresh security check and try again.',403);
  if(!localTest)await budget(`token:${digest(challenge)}`,1,300);
  await budget(`email:${digest(email)}`,3,86400);
  await budget('intake',80,3600);

  const code=token(),connection=await db.getConnection();
  try{
   await connection.beginTransaction();
   const [production]=await rows(connection,`SELECT p.id FROM cms_entries p WHERE p.id=? AND ${publicProduction} FOR UPDATE`,[fields[0]]);
   ensure(production,'Choose a published production.');
   await rows(connection,`DELETE FROM studio_press_reviews WHERE production_id=? AND source_hash=? AND
    status='unverified' AND confirmation_expires_at<=UTC_TIMESTAMP()`,[fields[0],fields[5]]);
   const [existing]=await rows(connection,'SELECT id FROM studio_press_reviews WHERE production_id=? AND source_hash=?',[fields[0],fields[5]]);
   if(!existing){
    const result=await rows(connection,`INSERT INTO studio_press_reviews
     (production_id,title,critic,publication,source_url,source_hash,review_date,excerpt,rating,email,consent_version,status,confirmation_hash,confirmation_expires_at)
     VALUES(?,?,?,?,?,?,?,?,?,?,'press-reviews-v1','unverified',?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 1 DAY))`,[...fields,email,digest(code)]);
    const link=new URL(endpoint+'/confirm',origin);
    link.searchParams.set('token',code);
    await queueTalentReceipt(connection,{name:fields[2],email},{reference:`PRV-VERIFY-${result.insertId}`,
     subject:'Verify your KEMSOR press review submission',message:`Confirm your submission within 24 hours:\n\n${link.href}\n\nIf you did not submit a review, you can ignore this email.`});
   }
   await connection.commit();
   wakeMailWorker(db);
  }catch(error){await connection.rollback();throw error;}finally{connection.release();}
  return message(res.status(202),'Check your email',confirmMessage);
 });
 router.use(endpoint+'/submit',async(error,req,res,next)=>{
  if(![403,422,429,503].includes(error.status))return next(error);
  const options=open(req)?await productions():[];
  return form(req,res.status(error.status),{productions:options,values:req.body,error:error.message});
 });

 router.get(endpoint+'/confirm',async(req,res)=>{
  const code=req.query.token;
  const [record]=validToken(code)?await rows(db,`SELECT id FROM studio_press_reviews WHERE status='unverified'
   AND confirmation_hash=? AND confirmation_expires_at>UTC_TIMESTAMP()`,[digest(code)]):[];
  if(!record)return message(res.status(404),'Link unavailable',confirmUnavailable);
  req.session.csrf ||= token();
  await saveSession(req.session);
  return verifyScreen(res,{code});
 });

 router.post(endpoint+'/confirm',async(req,res)=>{
  res.set(privateHeaders);
  await budget(`confirm:${req.ip}`,20,900);
  if(!validToken(req.body?.token))return message(res.status(404),'Link unavailable',confirmUnavailable);
  const result=await rows(db,`UPDATE studio_press_reviews SET status='pending',verified_at=UTC_TIMESTAMP(),
   confirmation_hash=NULL,confirmation_expires_at=NULL WHERE status='unverified'
   AND confirmation_hash=? AND confirmation_expires_at>UTC_TIMESTAMP()`,[digest(req.body.token)]);
  if(!result.affectedRows)return message(res.status(404),'Link unavailable',confirmUnavailable);
  return message(res,'Review submitted','Your email is verified. The studio will review your submission before publication.');
 });

 router.use(adminPath,(req,_res,next)=>{
  ensure(hasModule(req.user,'press_reviews'),'Press review publishing access required.',403);
  next();
 });
 router.get(adminPath,async(req,res)=>{
  const state=Object.hasOwn(statuses,req.query.status)?req.query.status:'';
  const page=Math.max(1,Math.min(10000,parseInt(req.query.page,10)||1));
  const reviews=await rows(db,`SELECT r.id,r.title,r.publication,r.status,p.title AS production_title
    FROM studio_press_reviews r JOIN cms_entries p ON p.id=r.production_id
    WHERE r.status<>'unverified' AND (?='' OR r.status=?)
    ORDER BY (r.status='pending') DESC,r.id DESC LIMIT 51 OFFSET ?`,[state,state,(page-1)*50]);
  res.render('press-review-admin-list',{reviews:reviews.slice(0,50),statuses,state,page,hasMore:reviews.length>50});
 });
 router.get(adminPath+'/new',async(_req,res)=>{
  res.render('press-review-admin-edit',{review:{status:'draft'},productions:await productions(),statuses});
 });
 router.get(adminPath+'/:id',async(req,res)=>{
  ensure(validId(req.params.id),'Review not found.',404);
  const [review]=await rows(db,`SELECT r.*,${dateColumn},p.title AS production_title FROM studio_press_reviews r
    JOIN cms_entries p ON p.id=r.production_id WHERE r.id=? AND r.status<>'unverified'`,[req.params.id]);
  ensure(review,'Review not found.',404);
  res.render('press-review-admin-edit',{review,productions:await productions(),statuses});
 });
 router.post(adminPath+'/save',async(req,res)=>{
  const body=req.body||{},fields=reviewFields(body);
  let id=body.id||null;
  ensure(!id||validId(id),'Review not found.',404);
  const status=body.status;
  ensure(Object.hasOwn(statuses,status),'Choose a valid status.');
  const correction=status==='changes_requested'?productionText(body.correction,1200,'Correction request',true):'';
  const connection=await db.getConnection();
  try{
   await connection.beginTransaction();
   const [production]=await rows(connection,`SELECT p.id,(${publicProduction}) AS is_public
    FROM cms_entries p WHERE p.type='production' AND p.id=? FOR UPDATE`,[fields[0]]);
   ensure(production,'Choose an existing production.');
   let existing;
   if(id){
    [existing]=await rows(connection,"SELECT * FROM studio_press_reviews WHERE id=? AND status<>'unverified' FOR UPDATE",[id]);
    ensure(existing,'Review not found.',404);
    ensure(String(existing.revision)===body.revision,'This review changed. Reopen it before saving.',409);
   }
   ensure(production.is_public||(existing?.production_id===production.id&&status!=='published'),'Choose a published production.');
   ensure(!correction||(existing?.verified_at&&existing.email&&mailConfiguration(mailEnv).enabled),'A verified press email and email delivery are required to request a correction.');
   if(existing){
    await rows(connection,`UPDATE studio_press_reviews SET production_id=?,title=?,critic=?,publication=?,source_url=?,source_hash=?,
     review_date=?,excerpt=?,rating=?,status=?,revision=revision+1,
     published_at=IF(?='published',COALESCE(published_at,UTC_TIMESTAMP()),NULL) WHERE id=?`,[...fields,status,status,id]);
   }else{
    const result=await rows(connection,`INSERT INTO studio_press_reviews
     (production_id,title,critic,publication,source_url,source_hash,review_date,excerpt,rating,status,published_at)
     VALUES(?,?,?,?,?,?,?,?,?,?,IF(?='published',UTC_TIMESTAMP(),NULL))`,[...fields,status,status]);
    id=result.insertId;
   }
   if(correction){
    await queueTalentReceipt(connection,{name:existing.critic||'there',email:existing.email},{
     reference:`PRV-CORRECTION-${id}-${existing.revision+1}`,subject:'KEMSOR requested a correction to your review',
     message:`${correction}\n\nPlease send any corrections to info@kemsorstudio.com and include your reference.`,
    });
   }
   await audit(connection,req.user,publishingAction(existing?.status,status),'press_review',id,{
    title:fields[1],changes:[{field:'Publishing status',before:existing?.status||null,after:status}],
   });
   await connection.commit();
   wakeMailWorker(db);
  }catch(error){
   await connection.rollback();
   if(error.code==='ER_DUP_ENTRY')ensure(false,'A review with this source link already exists for this production.',409);
   throw error;
  }finally{connection.release();}
  res.redirect(303,`${adminPath}/${id}?saved=1`);
 });
 return router;
}
