import {rows,audit} from './db.js';
import {digest,hashPassword,rateLimited,token} from './security.js';
import {queueTalentReceipt,wakeMailWorker} from './mail.js';
import {defaultSiteUrl} from '../../rain-temp/src/seo.js';
import {memberPasswordRequirements,validMemberPassword} from '../../shared/member-password.js';

const acknowledgement='If that email is registered, we’ll send a password reset link. Check your inbox and spam folder.';
const invalidLink='This password reset link is invalid or has expired. Request a new link from the sign-in page.';
const limitMessage='Too many requests. Please try again later.';
const fail=(ok,message,status=422)=>{if(!ok)throw Object.assign(new Error(message),{status});};

function resetLink(role,code){
 const fallback=process.env.NODE_ENV==='production'?defaultSiteUrl:'http://127.0.0.1:3007';
 const configured=new URL(process.env.WEBSITE_URL||fallback);
 const origin=configured.hostname==='app.kemsorstudio.com'?defaultSiteUrl:configured.origin;
 const url=new URL(role==='artist'?'/login/artist/':'/login/director/',origin);
 url.hash=new URLSearchParams({reset:code}).toString();
 return url.href;
}

export function registerMemberPasswordReset(router,db){
 router.post('/api/talent/password/forgot',async(req,res)=>{
  const {email:input,role}=req.body||{};
  const email=typeof input==='string'?input.trim().toLowerCase():'';
  fail(email.length<=254&&/^[^\s@<>;,]+@[^\s@<>;,]+\.[^\s@<>;,]+$/.test(email),'Enter your registered email address.');
  fail(['artist','hirer'].includes(role),'Choose an account type.');
  fail(!await rateLimited(db,`talent-password-request:${req.ip}`,8,3600),limitMessage,429);
  if(await rateLimited(db,`talent-password-email:${digest(email)}`,3,3600))return res.status(202).json({message:acknowledgement});
  const code=token(),hash=digest(code);
  const connection=await db.getConnection();
  try{
   await connection.beginTransaction();
   const [account]=await rows(connection,`SELECT id,name,email,role FROM talent_accounts
    WHERE email=? AND role=? AND status<>'suspended' FOR UPDATE`,[email,role]);
   if(account){
    const result=await rows(connection,`UPDATE talent_accounts SET password_reset_hash=?,
     password_reset_expires_at=DATE_ADD(UTC_TIMESTAMP(),INTERVAL 30 MINUTE)
     WHERE id=? AND (password_reset_expires_at IS NULL OR password_reset_expires_at<=DATE_ADD(UTC_TIMESTAMP(),INTERVAL 29 MINUTE))`,[hash,account.id]);
    if(result.affectedRows)await queueTalentReceipt(connection,account,{
     reference:`TALENT-RESET-${account.id}-${hash.slice(0,16)}`,
     subject:'Reset your Kemsor Talent Network password',
     message:`Use this link within 30 minutes to create a new password:\n\n${resetLink(account.role,code)}\n\nIf you didn’t request a password reset, you can ignore this email.`,
    });
   }
   await connection.commit();
   wakeMailWorker(db);
  }catch(error){await connection.rollback();throw error;}finally{connection.release();}
  res.status(202).json({message:acknowledgement});
 });

 router.post('/api/talent/password/reset',async(req,res)=>{
  fail(!await rateLimited(db,`talent-password-reset:${req.ip}`,12,900),limitMessage,429);
  const {token:code,password,confirmation}=req.body||{};
  fail(typeof code==='string'&&/^[a-f0-9]{64}$/.test(code),invalidLink);
  fail(validMemberPassword(password),memberPasswordRequirements+' Start and end with a character other than a space.');
  fail(confirmation===password,'The passwords do not match.');
  const hash=digest(code);
  const active="password_reset_hash=? AND password_reset_expires_at>UTC_TIMESTAMP() AND status<>'suspended'";
  const [candidate]=await rows(db,`SELECT id FROM talent_accounts WHERE ${active}`,[hash]);
  fail(candidate,invalidLink);
  const passwordHash=await hashPassword(password);
  const connection=await db.getConnection();
  try{
   await connection.beginTransaction();
   const [account]=await rows(connection,`SELECT id,name,email,session_version FROM talent_accounts
    WHERE id=? AND ${active} FOR UPDATE`,[candidate.id,hash]);
   fail(account,invalidLink);
   await rows(connection,`UPDATE talent_accounts SET password_hash=?,password_reset_hash=NULL,password_reset_expires_at=NULL,
    session_version=session_version+1,email_verified_at=COALESCE(email_verified_at,UTC_TIMESTAMP()),
    email_verification_hash=NULL,email_verification_expires_at=NULL WHERE id=?`,[passwordHash,account.id]);
   await rows(connection,`UPDATE cms_sessions SET data=JSON_REMOVE(data,'$.memberId','$.memberSessionVersion')
    WHERE JSON_EXTRACT(data,'$.memberId')=? AND JSON_EXTRACT(data,'$.userId') IS NOT NULL`,[account.id]);
   await rows(connection,"DELETE FROM cms_sessions WHERE JSON_EXTRACT(data,'$.memberId')=?",[account.id]);
   await queueTalentReceipt(connection,account,{
    reference:`TALENT-PASSWORD-CHANGED-${account.id}-${account.session_version+1}`,
    subject:'Your Kemsor Talent Network password was changed',
    message:'Your password was changed successfully. Please sign in again with your new password. If you did not make this change, contact the studio at info@kemsorstudio.com immediately.',
   });
   await audit(connection,null,'password_reset','talent',account.id);
   await connection.commit();
   wakeMailWorker(db);
  }catch(error){await connection.rollback();throw error;}finally{connection.release();}
  if(req.session.memberId===candidate.id){
   delete req.session.memberId;
   delete req.session.memberSessionVersion;
   req.session.csrf=token();
  }
  res.json({ok:true});
 });
}
