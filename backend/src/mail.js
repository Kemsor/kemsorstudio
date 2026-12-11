import {castingMailHtml} from './casting-mail.js';
import nodemailer from 'nodemailer';
import {categories} from './enquiry-options.js';
import {confirmationHtml,studioMessageHtml} from './email-templates.js';
import { randomUUID } from 'node:crypto';
import { rows,json } from './db.js';
import { gatewayTransport } from './godaddy-email.js';

const mailProvider=env=>env.EMAIL_TRANSPORT || (env.NODE_ENV==='production'?'godaddy':'smtp');
const workers=new WeakMap();

// Call after the outbox transaction commits so the worker can see the new row.
export function wakeMailWorker(db, campaign=false) {
  workers.get(db)?.[campaign?'campaign':'individual']();
}

export function receipt(kind, id, name, details={}) {
  const reference=`${kind==='application'?'APP':'KEM'}-${String(id).padStart(6,'0')}`;
  const internship=kind==='application'&&details.applicationType==='internship';
  const subject=kind==='application'?(internship?'We received your internship application':'We received your application'):'We received your enquiry';
  const message=kind==='application'
    ? 'Thank you for your interest in working with Kemsor. We have received your application. Our team will review it and contact you if your profile matches the opportunity.'
    : 'Thank you for contacting Kemsor. We have received your enquiry. Our team will review your message and get back to you.';
  const category=kind==='enquiry'&&Object.hasOwn(categories,details.category)?categories[details.category]:null;
  const enquiryDetails=category?[
    `Enquiry type: ${category}`,
    details.subject&&`Enquiry subject: ${details.subject}`,
    details.contactPhone&&`Contact number: ${details.contactPhone}`,
    details.whatsapp&&`WhatsApp number: ${details.whatsapp}`,
    '\n'
  ].filter(Boolean).join('\n'):'';
  const opportunity=kind==='application'&&details.opportunity?`Opportunity: ${details.opportunity}\n\n`:'';
  return {reference,subject:`${subject}${category?` — ${category}`:''} | ${reference}`,body:`Hello ${name},\n\n${message}\n\n${opportunity}${enquiryDetails}Your reference: ${reference}\n\nKemsor Studios`};
}

// Save the form and its receipt together. SMTP is deliberately outside this transaction.
export async function saveWithReceipt(db, kind, name, email, save, details={}) {
  const connection=await db.getConnection();
  try {
    await connection.beginTransaction();
    const result=await save(connection);
    const mail=receipt(kind,result.insertId,name,details);
    await rows(connection,'INSERT INTO cms_email_outbox(receipt_key,recipient,subject,body,available_at,created_at) VALUES(?,?,?,?,UTC_TIMESTAMP(),UTC_TIMESTAMP())',[mail.reference,email,mail.subject,mail.body]);
    await connection.commit();
    wakeMailWorker(db);
    return mail.reference;
  } catch(error) {await connection.rollback();throw error;}
  finally {connection.release();}
}

export async function queueTalentReceipt(connection, account, {reference, subject, message}) {
  const name=account.name.replace(/\s+/g,' ');
  const body=`Hello ${name},\n\n${message}\n\nYour reference: ${reference}\n\nKemsor Studios`;
  await rows(connection,'INSERT INTO cms_email_outbox(receipt_key,recipient,subject,body,talent_account_id,available_at,created_at) VALUES(?,?,?,?,?,UTC_TIMESTAMP(),UTC_TIMESTAMP())',
    [reference,account.email,`${subject} | ${reference}`,body,account.id ?? null]);
}

export function smtpConfig(env=process.env) {
  if(env.SMTP_ENABLED!=='true')return null;
  const port=Number(env.SMTP_PORT || 465);
  if(!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASSWORD || ![465,587].includes(port))throw new Error('Set SMTP_HOST, SMTP_USER, SMTP_PASSWORD and SMTP_PORT (465 or 587).');
  return {host:env.SMTP_HOST,port,secure:port===465,requireTLS:port===587,
    auth:{user:env.SMTP_USER,pass:env.SMTP_PASSWORD},
    connectionTimeout:10000,greetingTimeout:10000,socketTimeout:20000,
    disableFileAccess:true,disableUrlAccess:true};
}

// Support's cPanel relay settings, deliberately limited to loopback.
// Hosted support must confirm availability; this does not select it automatically.
export function relayConfig() {
  return {host:'localhost',port:25,secure:false,ignoreTLS:true,
    connectionTimeout:10000,greetingTimeout:10000,socketTimeout:20000,
    disableFileAccess:true,disableUrlAccess:true};
}

function createMailTransport(configuration,env) {
  if(configuration.provider==='godaddy')return gatewayTransport();
  return nodemailer.createTransport(configuration.provider==='relay'?relayConfig():smtpConfig(env));
}

// Provider errors may contain credentials or message data. Keep only known codes.
export function mailError(error) {
  const descriptions={EAUTH:'Mailbox authentication failed. Check the SMTP username and password in this environment.',
    ETIMEDOUT:'The SMTP connection timed out. Check outbound SMTP access and the configured port.',
    ECONNECTION:'The app could not connect to the SMTP server.',ECONNREFUSED:'The SMTP server refused the connection.',
    ECONNRESET:'The SMTP connection was interrupted.',ESOCKET:'The SMTP socket or TLS connection failed.',
    ETLS:'The SMTP TLS handshake failed.',EDNS:'The SMTP hostname could not be resolved.',
    ENOTFOUND:'The SMTP hostname could not be resolved.',EENVELOPE:'The mail server rejected the sender or recipient.',
    EMESSAGE:'The mail server rejected the message.',EPROTOCOL:'The SMTP server returned an unexpected response.',
    GATEWAY_CONNECTION:'The GoDaddy email gateway could not be reached inside this app container.',
    GATEWAY_TIMEOUT:'The GoDaddy email gateway did not respond before the deadline.',
    GATEWAY_REJECTED:'The GoDaddy email gateway rejected the message. Check the app email service and sending limits.',
    GATEWAY_RESPONSE:'The GoDaddy email gateway did not return a message identifier.'};
  const code=Object.hasOwn(descriptions,error?.code)?error.code:'SMTP_ERROR';
  const original=Object.hasOwn(descriptions,error?.originalCode)?error.originalCode:null;
  const response=Number(error?.responseCode);
  return `${code}${original&&original!==code?`/${original}`:''}${Number.isInteger(response)&&response>=400&&response<=599?` (${response})`:''}: ${descriptions[original || code] || 'Email delivery failed. Check the mail service configuration.'}`;
}

export function mailConfiguration(env=process.env) {
  try {
    const provider=mailProvider(env);
    if(env.EMAIL_ENABLED==='false')return {enabled:false,provider,host:'',port:'',message:'Confirmation email delivery is disabled by EMAIL_ENABLED.'};
    if(provider==='godaddy')return {enabled:true,provider,host:'GoDaddy built-in email gateway',port:2525,username:'info@kemsorstudio.com',
      message:'Confirmation emails use the GoDaddy app gateway. External SMTP settings are not used.'};
    if(provider==='relay')return {enabled:true,provider,host:'localhost',port:25,username:'info@kemsorstudio.com',
      message:'Testing the relay settings supplied by GoDaddy support: localhost:25, SMTP authentication off, SSL/TLS off. The sender is info@kemsorstudio.com.'};
    if(provider!=='smtp')return {enabled:false,provider,host:'',port:'',message:'Choose EMAIL_TRANSPORT=godaddy, smtp, or relay.'};
    const config=smtpConfig(env);
    return {enabled:!!config,provider,host:config?.host || '',port:config?.port || '',username:config?.auth.user || '',
      message:config?'SMTP delivery is enabled. Check the connection below.':'SMTP delivery is disabled in this environment. Set SMTP_ENABLED=true in its GoDaddy secrets.'};
  }catch{return {enabled:false,host:'',port:'',message:'SMTP configuration is incomplete. Check SMTP_HOST, SMTP_USER, SMTP_PASSWORD and SMTP_PORT in this environment.'};}
}

export async function verifyMailConnection(env=process.env, suppliedTransport) {
  let transport;
  try {
    const state=mailConfiguration(env);
    if(!state.enabled)return {ok:false,message:state.message};
    transport=suppliedTransport || createMailTransport(state,env);
    await transport.verify();
    if(state.provider==='godaddy')return {ok:true,message:'The GoDaddy email gateway is reachable. No email was sent. A form confirmation is still needed to verify acceptance and inbox delivery.'};
    if(state.provider==='relay')return {ok:true,message:'The localhost:25 SMTP relay is reachable and accepts a connection without authentication or TLS. No email was sent. A form confirmation must still verify that info@kemsorstudio.com is accepted as sender and reaches the inbox.'};
    return {ok:true,message:'SMTP connection and authentication succeeded. No email was sent. This does not confirm inbox delivery.'};
  }catch(error){return {ok:false,message:mailError(error)};}
  finally{if(!suppliedTransport)transport?.close();}
}

export async function deliverReceipt(db, transport, from, lane) {
  const campaignFilter={individual:' AND campaign_id IS NULL',campaign:' AND campaign_id IS NOT NULL'}[lane] || '';
  await rows(db,"UPDATE cms_email_outbox SET status='failed',claim_token=NULL,last_error='Delivery was interrupted during its final attempt.' WHERE status='sending' AND attempts>=5 AND available_at<=UTC_TIMESTAMP()"+campaignFilter);
  const claim=randomUUID();
  // Atomic claim also allows another process to recover an interrupted delivery.
  const result=await rows(db,`UPDATE cms_email_outbox SET status='sending',claim_token=?,attempts=attempts+1,available_at=DATE_ADD(UTC_TIMESTAMP(),INTERVAL 5 MINUTE)
    WHERE attempts<5 AND available_at<=UTC_TIMESTAMP() AND status IN ('pending','sending')${campaignFilter} ORDER BY id LIMIT 1`,[claim]);
  if(!result.affectedRows)return false;
  const mail=(await rows(db,'SELECT * FROM cms_email_outbox WHERE claim_token=?',[claim]))[0];
  try {
    const passwordReset=mail.receipt_key?.match(/^TALENT-RESET-([1-9]\d*)-([a-f0-9]{16})$/);
    if(passwordReset){
      const [account]=await rows(db,`SELECT id FROM talent_accounts WHERE id=? AND LEFT(password_reset_hash,16)=?
       AND password_reset_expires_at>UTC_TIMESTAMP() AND status<>'suspended'`,[passwordReset[1],passwordReset[2]]);
      if(!account){
        await rows(db,"UPDATE cms_email_outbox SET status='cancelled',claim_token=NULL,last_error='Password reset link is no longer active.' WHERE id=? AND claim_token=?",[mail.id,claim]);
        return true;
      }
    }
    const reviewVerification=mail.receipt_key?.match(/^PRV-VERIFY-([1-9]\d*)$/);
    if(reviewVerification){
      const [review]=await rows(db,"SELECT id FROM studio_press_reviews WHERE id=? AND status='unverified' AND confirmation_expires_at>UTC_TIMESTAMP()",[reviewVerification[1]]);
      if(!review){
        await rows(db,"UPDATE cms_email_outbox SET status='cancelled',claim_token=NULL,last_error='Review confirmation is no longer active.' WHERE id=? AND claim_token=?",[mail.id,claim]);
        return true;
      }
    }
    if(mail.subscription_id){const [subscription]=await rows(db,'SELECT status,topics FROM cms_news_subscriptions WHERE id=?',[mail.subscription_id]);const [campaign]=await rows(db,'SELECT c.status,c.topics,e.status AS news_status,(e.published_at<=UTC_TIMESTAMP()) AS live FROM cms_news_campaigns c JOIN cms_entries e ON e.id=c.news_id WHERE c.id=?',[mail.campaign_id]);if(subscription?.status!=='active'||campaign?.status!=='queued'||campaign.news_status!=='published'||!campaign.live||!json(subscription.topics).some(topic=>json(campaign.topics).includes(topic))){await rows(db,"UPDATE cms_email_outbox SET status='cancelled',claim_token=NULL,last_error='Subscriber or campaign no longer eligible' WHERE id=? AND claim_token=?",[mail.id,claim]);return true;}}
    if(mail.casting_application_id){
      const application=(await rows(db,'SELECT a.status,t.status AS account_status FROM casting_applications a LEFT JOIN talent_accounts t ON t.id=a.account_id WHERE a.id=?',[mail.casting_application_id]))[0];
      const event=mail.casting_event_id?(await rows(db,'SELECT status FROM casting_application_events WHERE id=? AND application_id=?',[mail.casting_event_id,mail.casting_application_id]))[0]:null;
      const superseded=event?(await rows(db,'SELECT id FROM casting_application_events WHERE application_id=? AND id>? AND status<>? LIMIT 1',[mail.casting_application_id,mail.casting_event_id,event.status])).length:false;
      if(!application||application.account_status==='suspended'||(mail.casting_event_id&&(!event||application.status!==event.status||superseded))){await rows(db,"UPDATE cms_email_outbox SET status='cancelled',claim_token=NULL,last_error='Casting application decision is no longer current or account unavailable.' WHERE id=? AND claim_token=?",[mail.id,claim]);return true;}
    }
    const handoffStarted=performance.now();
    const result=await transport.sendMail({from,to:mail.recipient,subject:mail.subject,text:mail.body,html:castingMailHtml(mail)||confirmationHtml({reference:mail.receipt_key,body:mail.body})||studioMessageHtml(mail)});
    const providerMs=Math.round(performance.now()-handoffStarted);
    if(result?.rejected?.length && !result.accepted?.length)throw Object.assign(new Error('Recipient rejected'),{code:'EENVELOPE'});
    const messageId=typeof result?.messageId==='string'?result.messageId.slice(0,255):null;
    await rows(db,"UPDATE cms_email_outbox SET status='sent',sent_at=UTC_TIMESTAMP(),claim_token=NULL,last_error=NULL,provider_message_id=? WHERE id=? AND claim_token=?",[messageId,mail.id,claim]);
    const createdMs=Date.parse(mail.created_at?.replace(' ','T')+'Z');
    const elapsedMs=Number.isFinite(createdMs)?Date.now()-createdMs:undefined;
    console.info('Email service accepted confirmation:',JSON.stringify({reference:mail.receipt_key,messageId,providerMs,elapsedMs}));
  } catch(error) {
    const reason=mailError(error);
    await rows(db,"UPDATE cms_email_outbox SET status=IF(attempts>=5,'failed','pending'),available_at=DATE_ADD(UTC_TIMESTAMP(),INTERVAL 5 MINUTE),claim_token=NULL,last_error=? WHERE id=? AND claim_token=?",[reason,mail.id,claim]);
    console.warn(`Email receipt ${mail.id} deferred; attempt ${mail.attempts}. ${reason}`);
  }
  return true;
}

export function startMailWorker(db, env=process.env, transportOverride) {
  const configuration=mailConfiguration(env);
  if(!configuration.enabled){console.log(`Email receipts are queued. ${configuration.message}`);return async()=>{};}
  const transport=transportOverride || createMailTransport(configuration,env);
  const verification=verifyMailConnection(env,transport).then(result=>console.log(`Email startup check: ${result.message}`));
  const from=configuration.provider==='relay'?'Kemsor Studios <info@kemsorstudio.com>':configuration.provider==='smtp'?`Kemsor Studios <${env.SMTP_USER}>`:undefined;
  let stopped=false;
  const createLane=(name)=>{
    let running=null, requested=false;
    const wake=()=>{
      if(stopped)return;
      requested=true;
      if(running)return;
      running=(async()=>{
        requested=false;
        for(let i=0;i<10&&!stopped;i++){
          if(!await deliverReceipt(db,transport,from,name))return;
        }
        if(name==='individual')requested=true;
      })().catch(()=>console.error('Email queue unavailable; delivery will retry.')).finally(()=>{
        running=null;
        if(requested)wake();
      });
    };
    return {wake,done:()=>running};
  };
  const individual=createLane('individual'),campaign=createLane('campaign');
  workers.set(db,{individual:individual.wake,campaign:campaign.wake});
  // Poll for scheduled retries, interrupted deliveries, and work queued by another process.
  const poll=()=>{individual.wake();campaign.wake();};
  const timer=setInterval(poll,5000);timer.unref();poll();
  return async()=>{
    stopped=true;
    workers.delete(db);
    clearInterval(timer);
    await Promise.all([individual.done(),campaign.done(),verification]);
    transport.close();
  };
}
