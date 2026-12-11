import {test} from 'node:test';
import assert from 'node:assert/strict';
import {confirmationHtml,studioMessageHtml} from '../src/email-templates.js';
import {receipt,deliverReceipt,startMailWorker,wakeMailWorker} from '../src/mail.js';
import {sendEmail} from '../src/godaddy-email.js';
import {categories} from '../src/enquiry-options.js';

test('Every enquiry category appears exactly in both receipt formats and the subject',()=>{
 for(const [category,label] of Object.entries(categories)){
  const mail=receipt('enquiry',25,'Sam',{category,subject:'Project <development> & planning'});
  const html=confirmationHtml({reference:mail.reference,body:mail.body});
  assert(mail.subject.includes(label));assert(mail.body.includes(`Enquiry type: ${label}`));
  assert(mail.body.includes('Enquiry subject: Project <development> & planning'));
  assert(html.includes(label.replaceAll('&','&amp;')));
  assert(html.includes('Project &lt;development&gt; &amp; planning'));
  assert(html.includes('KEM-000025'));assert(!html.includes('<development>'));
 }
 assert(!receipt('application',1,'Sam',{category:'business',subject:'Ignore'}).body.includes('Enquiry type:'));
 assert(!receipt('enquiry',1,'Sam',{category:'<invalid>'}).body.includes('<invalid>'));
});

test('Enquiry and application templates preserve references and distinct next steps',()=>{
 for(const kind of ['enquiry','application']){
  const mail=receipt(kind,14,'Sam');
  const html=confirmationHtml({reference:mail.reference,body:mail.body});
  assert(html.includes(mail.reference));assert(html.includes('Hello Sam,'));
  assert(html.includes(kind==='application'?'APPLICATION RECEIVED':'ENQUIRY RECEIVED'));
  assert(html.includes(kind==='application'?'if your profile matches':'reply to this email'));
  assert(html.includes('https://kemsorstudio.com/'));assert(html.includes('mailto:info@kemsorstudio.com'));
 }
});
test('Recipient content is escaped and unsupported messages stay plain text',()=>{
 const mail=receipt('enquiry',1,'<img src=x onerror="alert(1)"> & Sam');
 const html=confirmationHtml({reference:mail.reference,body:mail.body});
 assert(!html.includes('<img src=x'));assert.equal((html.match(/<img /g)||[]).length,1);assert(html.includes('&lt;img'));assert(html.includes('&amp; Sam'));
 assert.equal(confirmationHtml({reference:'CAM-1',body:'Campaign content'}),undefined);
 assert.equal(confirmationHtml({reference:'KEM-1<script>',body:'Content'}),undefined);
});

test('Queued receipt reaches the gateway with both designed HTML and plain text',async()=>{
 const receiptCopy=receipt('enquiry',5,'Sam');
 let sent=false,markedSent=false;
 const db={execute:async(sql)=>{
  if(sql.startsWith('SELECT *'))return [[{id:5,receipt_key:receiptCopy.reference,recipient:'sam@example.test',subject:receiptCopy.subject,body:receiptCopy.body}],[]];
  if(sql.includes("SET status='sent'"))markedSent=true;
  return [{affectedRows:1},[]];
 }};
 const transport={sendMail:message=>sendEmail(message,async(url,options)=>{
  const payload=JSON.parse(options.body);
  assert.equal(payload.text,receiptCopy.body);
  assert(payload.html.includes('Thanks for starting a conversation.'));
  assert(payload.html.includes('kemsor-logo-email.png'));
  assert(payload.html.includes('KEM-000005'));
  sent=true;return {ok:true,json:async()=>({success:true,messageId:'html-test'})};
 })};
 assert.equal(await deliverReceipt(db,transport),true);
 assert(sent);assert(markedSent);
});

test('A newly queued individual email can send immediately during a campaign delivery',{timeout:2000},async()=>{
 const campaignStarted=Promise.withResolvers();
 const finishCampaign=Promise.withResolvers();
 const individualSent=Promise.withResolvers();
 const pollIdle=Promise.withResolvers();
 const queued=[{id:1,campaign_id:1,receipt_key:'CAM-1-1',recipient:'campaign@example.test',subject:'News',body:'Studio news'}];
 const claimed=new Map();
 const db={execute:async(sql,values)=>{
  if(sql.startsWith('SELECT *'))return [[claimed.get(values[0])]];
  if(sql.includes("SET status='sending'")){
   const campaign=sql.includes('campaign_id IS NOT NULL');
   assert.ok(campaign||sql.includes('campaign_id IS NULL'));
   const index=queued.findIndex(mail=>Boolean(mail.campaign_id)===campaign);
   if(index===-1){
    if(!campaign)pollIdle.resolve();
    return [{affectedRows:0}];
   }
   claimed.set(values[0],queued.splice(index,1)[0]);
   return [{affectedRows:1}];
  }
  return [{affectedRows:1}];
 }};
 const transport={
  verify:async()=>true,
  close(){},
  async sendMail(message){
   if(message.to==='campaign@example.test'){
    campaignStarted.resolve();
    await finishCampaign.promise;
   }else{
    individualSent.resolve(message.to);
   }
   return {messageId:'test'};
  }
 };
 const stop=startMailWorker(db,{EMAIL_TRANSPORT:'godaddy'},transport);
 try{
  await Promise.all([campaignStarted.promise,pollIdle.promise]);
  queued.push({id:2,receipt_key:'KEM-000002',recipient:'enquiry@example.test',subject:'Enquiry',body:'Thanks'});
  wakeMailWorker(db);
  assert.equal(await individualSent.promise,'enquiry@example.test');
 }finally{
  finishCampaign.resolve();
  await stop();
 }
});

test('Studio replies, news confirmations and campaigns use the shared design and preserve their links',()=>{
 const confirm=`https://kemsorstudio.com/api/newsletter/confirm?token=${'a'.repeat(64)}`;
 const unsubscribe=`https://kemsorstudio.com/api/newsletter/unsubscribe?token=${'b'.repeat(64)}`;
 const variants=[
  {receipt_key:'KEM-000002-REPLY-sample',subject:'Project follow-up',body:'Hello <Sam>,\n\nThank you for the brief.'},
  {receipt_key:'NEWS-sample',subject:'Confirm your KEMSOR news alerts',body:`You requested news.\n\nConfirm your email within 48 hours:\n${confirm}`},
  {receipt_key:'NEWS-sample',subject:'Your KEMSOR news preferences are confirmed',body:`Preferences confirmed.\n\nYou can unsubscribe at any time:\n${unsubscribe}`},
  {receipt_key:'CAM-1-2',subject:'Studio update',body:`See what is new.\n\nRead the studio story:\nhttps://kemsorstudio.com/news/studio-update/\n\nUnsubscribe:\n${unsubscribe}`},
 ];
 for(const variant of variants){
  const html=studioMessageHtml(variant);
  assert.match(html,/#090909/);
  assert.match(html,/#D9A441/);
  assert.match(html,/#F4EFE5/);
  assert.match(html,/KEMSOR STUDIOS/);
 }
 assert.match(studioMessageHtml(variants[0]),/Hello &lt;Sam&gt;/);
 assert.ok(studioMessageHtml(variants[1]).includes(`href="${confirm}"`));
 assert.ok(studioMessageHtml(variants[2]).includes(`href="${unsubscribe}"`));
 assert.ok(studioMessageHtml(variants[3]).includes('href="https://kemsorstudio.com/news/studio-update/"'));
 const legacyCampaign={...variants[3],body:variants[3].body.replace('/news/studio-update/','/news/#studio-update')};
 assert.ok(studioMessageHtml(legacyCampaign).includes('href="https://kemsorstudio.com/news/#studio-update"'));
 assert.ok(studioMessageHtml(variants[3]).includes(`href="${unsubscribe}"`));
});
