import {randomUUID,timingSafeEqual} from 'node:crypto';
import {mkdir,unlink,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {rows,settings} from './db.js';
import {queueTalentReceipt,wakeMailWorker} from './mail.js';
import {rateLimited,token} from './security.js';

const storage=new URL('../storage/uploads/',import.meta.url);
const secretSetting='filmdesk_guest_link_secret';
const secretPattern=/^[a-f0-9]{64}$/;
export const guestSubmissionMaxMb=25;
export const guestSubmissionPath=/^\/script-submission(?:\/|$)/i;

function field(value,max){
 return typeof value==='string'&&value.trim().length<=max?value.trim():'';
}

function isOpen(config){
 return Boolean(config.script_terms&&config.script_terms_version);
}

function hasAccess(config,secret){
 const stored=config[secretSetting];
 return secretPattern.test(secret)&&typeof stored==='string'&&secretPattern.test(stored)
  &&timingSafeEqual(Buffer.from(stored,'hex'),Buffer.from(secret,'hex'));
}

function documentExtension(file,imageKind){
 if(!file?.size)return null;
 const extension=path.extname(file.originalname).toLowerCase();
 const signature=file.buffer.subarray(0,5);
 if(extension==='.pdf'&&signature.toString()==='%PDF-')return extension;
 if(extension==='.docx'&&signature.subarray(0,4).equals(Buffer.from([0x50,0x4b,0x03,0x04])))return extension;
 if(extension==='.txt'&&!file.buffer.includes(0))return extension;
 const image=imageKind(file)?.[0];
 if((extension==='.png'&&image==='png')||(['.jpg','.jpeg'].includes(extension)&&image==='jpg'))return extension;
 return null;
}

export function registerFilmDeskGuestRoutes(router,db,{administrator,imageKind}){
 router.get('/admin/filmdesk/private-link',administrator,async(req,res)=>{
  let config=await settings(db);
  if(!config[secretSetting]){
   await rows(db,'INSERT INTO cms_settings(name,value) VALUES(?,?) ON DUPLICATE KEY UPDATE name=name',
    [secretSetting,JSON.stringify(token())]);
   config=await settings(db);
  }
  const origin=new URL(process.env.SITE_URL||`${req.protocol}://${req.get('host')}`).origin;
  const shareUrl=`${origin}/script-submission/${config[secretSetting]}/`;
  return res.render('filmdesk-private-link',{shareUrl,enabled:isOpen(config)});
 });

 const publicPath='/script-submission/:secret';
 const closed=(res,awaitingTerms=false)=>res.status(awaitingTerms?503:404).render('filmdesk-guest',{closed:true,awaitingTerms});

 router.get(publicPath,async(req,res)=>{
  if(!secretPattern.test(req.params.secret))return closed(res);
  const config=await settings(db);
  if(!hasAccess(config,req.params.secret))return closed(res);
  if(!isOpen(config))return closed(res,true);
  req.session.csrf ||= token();
  return res.render('filmdesk-guest',{closed:false,error:null,config,values:{},formToken:req.session.csrf});
 });
 router.post(publicPath,async(req,res)=>{
  if(!secretPattern.test(req.params.secret))return closed(res);
  const config=await settings(db);
  if(!hasAccess(config,req.params.secret))return closed(res);
  if(!isOpen(config))return closed(res,true);
  const body=req.body??{};
  const name=field(body.name,100),email=field(body.email,254).toLowerCase();
  const title=field(body.title,200),location=field(body.location,150);
  const brief=field(body.brief,3000);
  const invalid=(error,status=422)=>res.status(status).render('filmdesk-guest',{
   closed:false,error,config,values:{name,email,title,location,brief},formToken:req.session.csrf
  });
  if(await rateLimited(db,`filmdesk-guest:${req.ip}`,10,600))return invalid('Too many attempts. Try again in ten minutes.',429);
  if(!name||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!title||!location)return invalid('Enter your name, email address, city or state, and project title.');
  if(body.brief!==undefined&&(typeof body.brief!=='string'||body.brief.trim().length>3000))return invalid('Keep the project summary to 3,000 characters.');
  if(body.accept_terms!=='on'||body.terms_version!==config.script_terms_version)return invalid('Review and accept the current submission terms.');
  const file=req.files?.attachment?.[0],extension=documentExtension(file,imageKind);
  if(!extension)return invalid(`Choose a PDF, DOCX, TXT, JPG or PNG file up to ${guestSubmissionMaxMb} MB.`);

  const conn=await db.getConnection();
  const filename=`${randomUUID()}${extension}`;
  let reference,wroteFile=false;
  try{
   await conn.beginTransaction();
   const current=await settings(conn);
   const authorized=hasAccess(current,req.params.secret);
   if(!authorized||!isOpen(current)){
    await conn.rollback();
    return closed(res,authorized);
   }
   if(current.script_terms_version!==config.script_terms_version||current.script_terms!==config.script_terms){
    await conn.rollback();
    return res.status(409).render('filmdesk-guest',{closed:false,error:'The terms changed. Review them and attach your file again.',config:current,values:{name,email,title,location,brief},formToken:req.session.csrf});
   }
   await mkdir(storage,{recursive:true});
   wroteFile=true;
   await writeFile(new URL(filename,storage),file.buffer,{mode:0o600});
   const snapshot={title,guest:{name,email,location},plan:brief?{summary:brief}:{}};
   const result=await rows(conn,`INSERT INTO filmdesk_submissions
     (title,snapshot,script_filename,script_name,terms_version,terms_text) VALUES(?,?,?,?,?,?)`,
    [title,JSON.stringify(snapshot),filename,path.basename(file.originalname).slice(0,255),current.script_terms_version,current.script_terms]);
   reference=`FD-${result.insertId}`;
   await queueTalentReceipt(conn,{name,email},{reference,subject:'We received your creative submission',
    message:'Kemsor Studios has received the material you sent. Keep this reference for any follow-up.'});
   await conn.commit();
   wakeMailWorker(db);
  }catch(error){
   await conn.rollback();
   if(wroteFile)await unlink(new URL(filename,storage)).catch(()=>{});
   throw error;
  }finally{conn.release();}
  return res.status(201).render('filmdesk-guest',{closed:false,reference});
 });
}
