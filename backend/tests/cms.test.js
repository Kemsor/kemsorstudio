import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import mysql from 'mysql2/promise';
import request from 'supertest';
import sharp from 'sharp';
import { readFile, unlink, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../src/app.js';
import {dashboard as buildDashboard} from '../src/dashboard.js';
import { recoverAdmin } from '../src/admin-recovery.js';
import { hashPassword, csrfValid } from '../src/security.js';
import { rows, createPool, settings, json } from '../src/db.js';
import {deliverReceipt} from '../src/mail.js';
import {categories as enquiryCategories} from '../src/enquiry-options.js';
import {recordTimeline} from '../src/follow-up.js';
let db, root, app, admin, editor, manager, csrfAdmin, csrfEditor, csrfManager;
const database=`kemsor_cms_test_${process.pid}`;
const options={host:process.env.DB_HOST || '127.0.0.1',socketPath:process.env.DB_SOCKET || undefined,user:process.env.DB_MIGRATION_USER || process.env.DB_USER || 'root',password:process.env.DB_MIGRATION_PASSWORD || '',timezone:'Z',dateStrings:true};
async function checkFormEmail(reference,recipient){
 const connection=await db.getConnection();
 try{
  await connection.beginTransaction();
  const [queued]=await rows(connection,'SELECT * FROM cms_email_outbox WHERE receipt_key=?',[reference]);
  assert.equal(queued?.status,'pending',`Expected a queued email for ${reference}`);
  assert.equal(queued.recipient,recipient);
  await rows(connection,"UPDATE cms_email_outbox SET available_at=DATE_ADD(UTC_TIMESTAMP(),INTERVAL 1 DAY) WHERE id<>? AND status IN ('pending','sending')",[queued.id]);
  const messages=[];
  assert.equal(await deliverReceipt(connection,{sendMail:async message=>{
   messages.push(message);
   return {accepted:[message.to],messageId:'form-receipt-test'};
  }},'studio@example.test','individual'),true);
  assert.equal(messages.length,1);
  assert.equal(messages[0].to,recipient);
  assert.equal(messages[0].subject,queued.subject);
  assert.equal(messages[0].text,queued.body);
  const [sent]=await rows(connection,'SELECT status,provider_message_id FROM cms_email_outbox WHERE id=?',[queued.id]);
  assert.deepEqual(sent,{status:'sent',provider_message_id:'form-receipt-test'});
  return messages[0];
 }finally{await connection.rollback();connection.release();}
}
async function verifyRegisteredMember(agent,email,password='A-long-member-password'){
 const [mail]=await rows(db,'SELECT body,receipt_key FROM cms_email_outbox WHERE recipient=? AND receipt_key LIKE "TALENT-VERIFY-%" ORDER BY id DESC LIMIT 1',[email]);
 const token=mail.body.match(/#verify=([a-f0-9]{64})/)[1];
 let csrf=(await agent.get('/api/csrf')).body.token;
 await agent.post('/api/talent/verify-email').set('X-CSRF-Token',csrf).send({token}).expect(200);
 csrf=(await agent.get('/api/csrf')).body.token;
 await agent.post('/api/talent/login').set('X-CSRF-Token',csrf).send({email,password}).expect(200);
}
// Sequential workflow tests load the latest save version; conflict tests below submit explicit stale/missing versions.
async function withContentVersion(payload){
 if(!payload?.id||Object.hasOwn(payload,'revision'))return payload;
 const record=(await rows(db,'SELECT revision FROM cms_entries WHERE id=?',[payload.id]))[0];
 return {...payload,revision:record?.revision};
}
async function login(role){
 const agent=request.agent(app), token=(await agent.get('/api/csrf')).body.token;
 await agent.post('/admin/login').type('form').send({_csrf:token,email:`${role}@test.local`,password:'A-secure-test-password'}).expect(302);
 return [agent,(await agent.get('/api/csrf')).body.token];
}
before(async()=>{
 root=await mysql.createConnection(options);
 assert.match(database,/^kemsor_cms_test_\d+$/);
 await root.query(`CREATE DATABASE \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
 db=mysql.createPool({...options,database,connectionLimit:4});
 const sql=await readFile(new URL('../migrations/001_phase_one.sql',import.meta.url),'utf8');
 for(const statement of sql.split(';').map(s=>s.trim()).filter(Boolean))await db.query(statement);
 const notificationSql=await readFile(new URL('../migrations/002_notifications.sql',import.meta.url),'utf8');
 for(const statement of notificationSql.split(';').map(s=>s.trim()).filter(Boolean))await db.query(statement);
 const talentSql=await readFile(new URL('../migrations/003_talent_network.sql',import.meta.url),'utf8');
 for(const statement of talentSql.split(';').map(s=>s.trim()).filter(Boolean))await db.query(statement);
 const partnerSql=await readFile(new URL('../migrations/004_media_partners.sql',import.meta.url),'utf8');
 for(const statement of partnerSql.split(';').map(s=>s.trim()).filter(Boolean))await db.query(statement);
 const applicationsSql=await readFile(new URL('../migrations/005_career_applications.sql',import.meta.url),'utf8');
 for(const statement of applicationsSql.split(';').map(s=>s.trim()).filter(Boolean))await db.query(statement);
 const recruitmentSql=await readFile(new URL('../migrations/006_recruitment_tools.sql',import.meta.url),'utf8');
 for(const statement of recruitmentSql.split(';').map(s=>s.trim()).filter(Boolean))await db.query(statement);
 const historySql=await readFile(new URL('../migrations/007_notification_history.sql',import.meta.url),'utf8');
 for(const statement of historySql.split(';').map(s=>s.trim()).filter(Boolean))await db.query(statement);
 const diagnosticsSql=await readFile(new URL('../migrations/010_email_delivery_diagnostics.sql',import.meta.url),'utf8');
 const mailSql=await readFile(new URL('../migrations/009_email_outbox.sql',import.meta.url),'utf8');
 for(const statement of mailSql.split(';').map(s=>s.trim()).filter(Boolean))await db.query(statement);
 for(const statement of diagnosticsSql.split(';').map(s=>s.trim()).filter(Boolean))await db.query(statement);
 const trackingSql=await readFile(new URL('../migrations/011_email_message_tracking.sql',import.meta.url),'utf8');
 for(const statement of trackingSql.split(';').map(s=>s.trim()).filter(Boolean))await db.query(statement);
 for(const role of ['admin','editor','enquiry_manager'])await rows(db,'INSERT INTO cms_users(name,email,password_hash,role) VALUES(?,?,?,?)',[role,`${role}@test.local`,await hashPassword('A-secure-test-password'),role]);
 for(const name of ['013_phase_one_workflows.sql','014_admin_mfa.sql','015_submission_terms.sql','016_professional_registration.sql','017_operations.sql','018_managed_content.sql','020_careers_intake.sql','021_news_alerts.sql','022_site_modules_campaigns.sql','024_kpi_reporting.sql','027_casting_calls.sql','028_casting_applications.sql','029_production_people.sql','030_casting_mail_epk_access.sql','031_follow_up_workflow.sql','032_content_revision_safety.sql','033_audit_change_details.sql','034_blog_categories.sql','035_news_categories.sql','036_account_deletion.sql','037_filmdesk.sql','038_careers_freelance.sql','040_optional_casting_production.sql','041_casting_dates_and_guests.sql','042_default_casting_consent.sql','043_press_coverage.sql','044_retire_press_coverage.sql','045_consolidate_blog_into_news.sql','046_talent_registration_email.sql','050_standalone_casting_applications.sql','051_studio_gallery.sql','052_enquiry_contact_numbers.sql','053_studio_showreels.sql','054_staff_module_access.sql','056_talent_email_verification.sql','057_gallery_categories.sql','058_partnership_enquiry_form.sql','059_artist_studio_enquiries.sql','060_career_application_outcomes.sql','061_admin_log_visibility.sql','062_filmdesk_guest_submissions.sql','063_studio_awards.sql','064_studio_award_images.sql','065_member_notifications.sql','066_member_social_links.sql','067_press_reviews.sql','068_talent_password_reset.sql','069_member_portraits.sql','070_member_contact_and_director_profile.sql','071_member_profile_location.sql','072_shortlist_notifications.sql','073_media_files.sql','078_enquiry_attachments.sql','080_news_coverage.sql','081_press_original_date.sql','082_notification_badges.sql']){
  const sql=await readFile(new URL(`../migrations/${name}`,import.meta.url),'utf8');
  for(const statement of sql.split(';').map(s=>s.trim()).filter(Boolean))await db.query(statement);
 }
 app=createApp(db,{articlePreview:async url=>({title:'Imported headline',originalDate:'2026-11-25',publisher:url.hostname,summary:'Fetched summary',banner:Buffer.from('test banner')}),cookieName:'kemsor.test',dummyHash:await hashPassword('dummy-test-password'),smtpEnvironment:{SMTP_ENABLED:'true',SMTP_HOST:'smtp.example.test',SMTP_USER:'test@example.test',SMTP_PASSWORD:'synthetic-secret'},mailTransport:{verify:async()=>true}});
 [admin,csrfAdmin]=await login('admin');[editor,csrfEditor]=await login('editor');[manager,csrfManager]=await login('enquiry_manager');
});
after(async()=>{if(db){const resumes=await rows(db,'SELECT resume_filename FROM career_applications');for(const file of resumes)await unlink(new URL(`../storage/career-resumes/${file.resume_filename}`,import.meta.url)).catch(()=>{});const files=await rows(db,'SELECT filename FROM cms_media');for(const file of files)await unlink(new URL(`../storage/uploads/${file.filename}`,import.meta.url)).catch(()=>{});}await db?.end();if(root){assert.match(database,/^kemsor_cms_test_\d+$/);await root.query(`DROP DATABASE IF EXISTS \`${database}\``);await root.end();}});
test('News shows an empty draft message even when other sections have drafts',async()=>{
 await admin.get('/admin/content?type=news&status=draft').expect(200).expect(/No saved drafts to review\./);
 await admin.get('/admin/content?type=all&status=draft').expect(200).expect(/Development Executive/);
});
test('Website pages exposes the homepage section editor and offers only accessible page suggestions',async()=>{
 const home=(await admin.get('/admin/pages/home').expect(200)).text;
 assert.doesNotMatch(home,/\/admin\/pages\/home\/sections/);
 assert.match(home,/\/admin\/manage\/hero/);
 assert.match(home,/key=seo%3Ahome/);
 assert.doesNotMatch(home,/section=showreel/);
 assert.match(home,/href="\/admin\/site-content\/edit\?key=home-work-in-frame"/);
 assert.match(home,/The work\. In frame\./);
 const directory=(await admin.get('/admin/pages').expect(200)).text;
 assert.match(directory,/aria-autocomplete="list"/);
 assert.match(directory,/href="\/admin\/pages\/home" data-page-search-terms="[^"]*The work\. In frame\."/);
 const restricted=(await editor.get('/admin/pages').expect(200)).text;
 assert.doesNotMatch(restricted,/data-page-search-terms=|id="admin-page-search"/);
 await editor.get('/admin/site-content/edit?key=home-work-in-frame').expect(403);
 await admin.get('/admin/site-content/edit?key=home-work-in-frame').expect(200)
  .expect(/class="work-in-frame-list"/);
 await editor.get('/admin/content?type=home&q=Hero').expect(302)
  .expect('Location','/admin/pages/home/sections?q=Hero');
 assert.match((await editor.get('/admin/pages/home/sections').expect(200)).text,/Additional homepage content/);
 await admin.get('/admin/site-content').expect(302).expect('Location','/admin/pages');
 const videos=(await admin.get('/admin/site-content/edit?key=videos').expect(200)).text;
 assert.doesNotMatch(videos,/name="value:showreel[.-]/);
 const showreel=(await admin.get('/admin/site-content/edit?key=videos&section=showreel').expect(200)).text;
 assert.match(showreel,/name="value:showreel[.-]/);
 const saveVideos=(section,revision,action,fields={})=>admin.post('/admin/site-content/save')
  .type('form').send({_csrf:csrfAdmin,module_key:'videos',section,revision,action,...fields});
 await saveVideos('showreel',0,'publish',{'value:showreel.title':'Homepage reel'}).expect(302);
 const publishedVideos=async()=>json((await rows(db,'SELECT published FROM cms_site_modules WHERE module_key="videos"'))[0].published);
 const before=await publishedVideos();
 assert.equal(before['showreel.title'],'Homepage reel');
 await saveVideos(undefined,1,'reset').expect(302);
 assert.deepEqual(await publishedVideos(),before);
});

test('Homepage visibility is admin only and applies only published switches',async()=>{
 const key='home-visibility',url='/admin/site-content/edit?key='+key;
 const values=async()=>(await request(app).get('/api/site').expect(200)).body.siteModules[key];
 const save=(revision,action,fields={})=>admin.post('/admin/site-content/save').type('form')
  .send({_csrf:csrfAdmin,module_key:key,revision,action,...fields});
 await admin.get('/admin/pages/home').expect(200).expect(/key=home-visibility/);
 await editor.get(url).expect(403);
 await editor.post('/admin/site-content/save').type('form').send({_csrf:csrfEditor,module_key:key,revision:0,action:'publish'}).expect(403);
 const form=(await admin.get(url).expect(200)).text;
 const switches=[...form.matchAll(/name="value:(\w+)" checked/g)].map(match=>match[1]);
 assert.deepEqual(switches,['formats','about','stats','showreel','services','work','process','partners','acting','journey','additional']);
 const all=Object.fromEntries(switches.map(name=>['value:'+name,'on']));
 const partial={...all,'value:hero':'off'};
 delete partial['value:work'];
 delete partial['value:about'];
 await save(0,'draft',partial).expect(302);
 assert.equal(await values(),undefined);
 await save(1,'publish',partial).expect(302);
 assert.deepEqual(await values(),{work:false,about:false});
 await save(1,'publish',all).expect(409);
 await save(2,'publish',all).expect(302);
 assert.deepEqual(await values(),{});
 await save(3,'publish').expect(302);
 assert.equal(Object.keys(await values()).length,switches.length);
 await save(4,'reset').expect(302);
 assert.deepEqual(await values(),{});
});

test('Homepage slides have a detail view and confirmed draft deletion with revision recovery',async()=>{
 const key='home-work-in-frame',list=`/admin/site-content/edit?key=${key}`,slide=list+'&section=slide-location';
 const save=(revision,action,fields={})=>admin.post('/admin/site-content/save').type('form')
  .send({_csrf:csrfAdmin,module_key:key,revision,action,...fields});
 const publicValues=async()=>(await request(app).get('/api/site').expect(200)).body.siteModules[key];
 try{
  await admin.get(slide+'&view=1').expect(200).expect(/On the road/).expect(/Display order/).expect(/Image description/);
  await admin.get(slide).expect(200).expect(/name="value:slides\.location\.title"/);
  await editor.get(slide+'&view=1').expect(403);
  await save(0,'draft',{section:'slide-location','value:slides.location.title':'Revised location',
   'value:slides.location.note':'Behind the scenes','value:slides.location.enabled':'on'}).expect(302);
  await admin.get(slide+'&view=1').expect(200).expect(/Revised location/).expect(/Behind the scenes/);
  assert.equal(await publicValues(),undefined);
  await save(1,'publish_draft').expect(302);
  assert.equal((await publicValues())['slides.location.title'],'Revised location');
  await save(1,'delete_slide',{section:'slide-location',confirm:'delete'}).expect(409);
  await save(2,'delete_slide',{section:'slide-location'}).expect(422);
  await editor.post('/admin/site-content/save').type('form').send({_csrf:csrfEditor,module_key:key,
   revision:2,action:'delete_slide',section:'slide-location',confirm:'delete'}).expect(403);
  await save(2,'delete_slide',{section:'slide-location',confirm:'delete'}).expect(302).expect('Location',list+'&saved=1');
  const remaining=(await admin.get(list).expect(200)).text;
  assert.doesNotMatch(remaining,/aria-label="View Revised location"/);
  assert.match(remaining,/aria-label="Remove Revised location from homepage"/);
  await admin.get(slide+'&view=1').expect(404);
  assert.equal((await publicValues())['slides.location.title'],'Revised location');
  await save(3,'publish',{section:'settings','value:enabled':'on'}).expect(302);
  assert.equal((await publicValues())['slides.location.title'],'Revised location');
  await save(4,'draft',{section:'settings','value:title':'Unpublished heading','value:enabled':'on'}).expect(302);
  await save(5,'remove_slide',{section:'slide-location',confirm:'delete'}).expect(302);
  assert.equal((await publicValues())['slides.location.enabled'],false);
  assert.equal((await publicValues())['slides.location.title'],undefined);
  assert.equal((await publicValues()).title,undefined);
  await save(6,'restore',{restore_revision:2}).expect(302);
  await admin.get(slide+'&view=1').expect(200).expect(/Revised location/);
  assert.equal((await publicValues())['slides.location.enabled'],false);
  await save(7,'publish_draft').expect(302);
  assert.equal((await publicValues())['slides.location.title'],'Revised location');
  await save(8,'remove_slide',{section:'slide-featured',confirm:'delete'}).expect(302);
  assert.equal((await publicValues())['slides.featured.deleted'],true);
 }finally{
  await rows(db,'DELETE FROM cms_site_modules WHERE module_key=?',[key]);
 }
});

test('Editors can publish page, news and production metadata into initial public HTML',async()=>{
 const key='seo:leadership',edit='/admin/site-content/edit?key=seo%3Aleadership';
 const directory=await mkdtemp(path.join(tmpdir(),'kemsor-seo-html-'));
 const original='<html><head><title>Static default</title><link rel="canonical" href="https://kemsorstudio.com/leadership/"><meta name="description" content="Original description"></head><body><div id="root"></div></body></html>';
 let newsId,productionId;
 try{
  await writeFile(path.join(directory,'index.html'),original);
  for(const folder of ['leadership','news','productions']){
   await mkdir(path.join(directory,folder));
   await writeFile(path.join(directory,folder,'index.html'),original);
  }
  const publicSite=request(createApp(db,{frontendDirectory:directory}));
  const pageAdmin=await admin.get('/admin/pages/leadership').expect(200);
  assert.ok(pageAdmin.text.includes(edit));
  assert.match(pageAdmin.text,/key=hero%3Aleadership/);
  const editorHtml=await editor.get(edit).expect(200);
  assert.match(editorHtml.text,/Meta title/);
  assert.match(editorHtml.text,/Meta description/);
  await manager.get(edit).expect(403);
  const savePage=(action,revision,fields)=>editor.post('/admin/site-content/save').type('form')
   .send({_csrf:csrfEditor,module_key:key,action,revision,...fields});
  await savePage('draft',0,{'value:title':'Draft page title'}).expect(302);
  assert.match((await publicSite.get('/leadership/').expect(200)).text,/<title>Static default<\/title>/);
  await savePage('publish',1,{'value:title':'A'.repeat(201)}).expect(422);
  await savePage('publish',1,{'value:title':'Contact & production','value:description':'Talk to the team.'}).expect(302);
  const page=await publicSite.get('/leadership/').expect(200);
  assert.match(page.text,/<title>Contact &amp; production<\/title>/);
  assert.match(page.text,/<meta name="description" content="Talk to the team\.">/);
  assert.match(page.text,/<meta property="og:title" content="Contact &amp; production">/);
  assert.match(page.text,/<link rel="canonical" href="https:\/\/kemsorstudio\.com\/leadership\/">/);
  await savePage('reset',2,{}).expect(302);
  assert.match((await publicSite.get('/leadership/').expect(200)).text,/<title>Static default<\/title>/);

  const newsForm=await editor.get('/admin/content/new?type=news').expect(200);
  assert.match(newsForm.text,/name="seo_title"/);
  assert.match(newsForm.text,/name="seo_description"/);
  const news={_csrf:csrfEditor,type:'news',title:'SEO article fixture',summary:'Article summary',status:'published'};
  await editor.post('/admin/news/save').type('form').send({...news,seo_title:'News & updates',seo_description:'News link preview'}).expect(302);
  const [story]=await rows(db,'SELECT id,slug,revision FROM cms_entries WHERE title=?',[news.title]);
  newsId=story.id;
  const articlePath=`/news/${story.slug}/`;
  const article=await publicSite.get(articlePath).expect(200);
  assert.match(article.text,/<title>News &amp; updates<\/title>/);
  assert.match(article.text,/<meta name="twitter:description" content="News link preview">/);
  assert.match(article.text,/<h1>SEO article fixture<\/h1>/);
  await editor.post('/admin/news/save').type('form').send({...news,id:newsId,revision:story.revision}).expect(302);
  assert.match((await publicSite.get(articlePath).expect(200)).text,/<title>News &amp; updates<\/title>/);
  await editor.post('/admin/news/save').type('form').send({...news,id:newsId,revision:story.revision+1,seo_title:'',seo_description:''}).expect(302);
  assert.match((await publicSite.get(articlePath).expect(200)).text,/<title>SEO article fixture \| Kemsor Studios<\/title>/);

  const productionForm=await admin.get('/admin/content/new?type=production').expect(200);
  for(const field of ['body','video_url','gallery','cast_credits_rows','rights_holder','awards','seo_title','seo_description']){
   assert.ok(productionForm.text.includes(`name="${field}"`));
  }
  const production={_csrf:csrfAdmin,type:'production',production_section:'basics',title:'SEO production fixture',summary:'Production logline',status:'published',production_stage:'upcoming'};
  const saveProduction=fields=>admin.post('/admin/content/save').type('form').send({...production,...fields});
  await saveProduction({
   seo_title:'Production & preview',seo_description:'Custom production description',
   body:'The production synopsis',genres:'Drama',rights_holder:'Studio',
   cast_credits_rows:JSON.stringify([{name:'Example Actor',role:'Lead'}]),
   awards:JSON.stringify([{event:'Example Festival',outcome:'nominee',year:'2026'}]),
   production_media:JSON.stringify([{type:'trailer',title:'Approved trailer',url:'https://example.test/trailer.mp4'}]),
  }).expect(302);
  const [record]=await rows(db,'SELECT id,slug,revision,body,metadata FROM cms_entries WHERE title=?',[production.title]);
  productionId=record.id;
  const metadata=json(record.metadata);
  assert.equal(record.body,'The production synopsis');
  assert.deepEqual(metadata.genres,['Drama']);
  assert.equal(metadata.cast_credits[0].name,'Example Actor');
  assert.equal(metadata.rights_holder,'Studio');
  assert.equal(metadata.awards[0].event,'Example Festival');
  assert.equal(metadata.production_media[0].title,'Approved trailer');
  const productionUrl=`/productions/${record.slug}/`;
  const published=await publicSite.get(productionUrl).expect(200);
  assert.match(published.text,/<title>Production &amp; preview<\/title>/);
  assert.match(published.text,/<meta name="description" content="Custom production description">/);
  assert.match(published.text,/<meta property="og:title" content="Production &amp; preview">/);
  assert.match(published.text,/<h1>SEO production fixture<\/h1>/);
  assert.match((await admin.get('/admin/content/'+productionId).expect(200)).text,/value="Production &amp; preview"/);
  await admin.post('/admin/content/save').type('form').send({_csrf:csrfAdmin,type:'production',production_section:'rights',id:productionId,revision:record.revision,rights_holder:'Studio'}).expect(302);
  assert.match((await publicSite.get(productionUrl).expect(200)).text,/<title>Production &amp; preview<\/title>/);
  await saveProduction({id:productionId,revision:record.revision+1,seo_title:'',seo_description:''}).expect(302);
  const fallback=await publicSite.get(productionUrl).expect(200);
  assert.match(fallback.text,/<title>SEO production fixture \| Kemsor Studios<\/title>/);
  assert.match(fallback.text,/<meta name="description" content="Production logline">/);
 }finally{
  if(newsId)await rows(db,'DELETE FROM cms_entries WHERE id=?',[newsId]);
  if(productionId)await rows(db,'DELETE FROM cms_entries WHERE id=?',[productionId]);
  await rows(db,'DELETE FROM cms_site_module_revisions WHERE module_key=?',[key]);
  await rows(db,'DELETE FROM cms_site_modules WHERE module_key=?',[key]);
  await rm(directory,{recursive:true,force:true});
 }
});

test('Website pages uses one navigation option on the directory and hero and FAQ editors',async()=>{
 await admin.get('/admin/site-content').expect(302).expect('Location','/admin/pages');
 for(const url of ['/admin/pages','/admin/pages/shoot-in-uttarakhand','/admin/site-content/edit?key=hero%3Ashoot-in-uttarakhand','/admin/site-content/edit?key=faq%3Ashoot-in-uttarakhand','/admin/manage/hero']){
  const {text}=await admin.get(url).expect(200);
  assert.equal([...text.matchAll(/<a href="\/admin\/pages" aria-current="page"/g)].length,1);
  assert.doesNotMatch(text,/Existing page content|Manage pages|All website areas/);
 }
 const page=await admin.get('/admin/pages/shoot-in-uttarakhand').expect(200);
 const section=page.text.match(/<main[\s\S]*?<\/main>/)[0];
 assert.match(section,/key=hero%3Ashoot-in-uttarakhand/);
 assert.match(section,/key=faq%3Ashoot-in-uttarakhand/);
 assert.match(section,/key=seo%3Ashoot-in-uttarakhand/);
 assert.doesNotMatch(section,/key=(?:copy|images)|Additional sections/);
 for(const key of ['press-media','gallery','for-actors','production-services','co-productions']){
  const page=await admin.get('/admin/pages/'+key).expect(200);
  assert.match(page.text,new RegExp('key=seo%3A'+(key==='for-actors'?'talent-hunt':key)));
 }
 await admin.get('/admin/pages/news').expect(404);
 await editor.get('/admin/pages/shoot-in-uttarakhand').expect(404);
});

test('News campaigns highlights on its list and campaign routes',async()=>{
 for(const [url,status] of [['/admin/news-campaigns',200],['/admin/news-campaigns/999999',404]]){
  const {text}=await admin.get(url).expect(status);
  assert.match(text,/<a href="\/admin\/news-campaigns" aria-current="page"/);
 }
});

test('Casting screens highlight their own menu link',async()=>{
 for(const url of ['/admin/casting','/admin/casting-applications','/admin/casting-application-settings']){
  const {text}=await admin.get(url).expect(200);
  const active=[...text.matchAll(/<a href="(\/admin\/casting(?:-applications|-application-settings)?)" aria-current="page"/g)].map(match=>match[1]);
  assert.deepEqual(active,[url]);
 }
});

test('Member list links open and identify the active role filter',async()=>{
 const destinations=['/admin/talent','/admin/talent?role=artist','/admin/talent?role=hirer'];
 for(const url of [...destinations,'/admin/talent?role=artist&status=pending','/admin/talent?role=unknown']){
  const {text}=await admin.get(url).expect(200);
  const active=[...text.matchAll(/<a href="(\/admin\/talent(?:\?role=\w+)?)" aria-current="page"/g)].map(match=>match[1]);
  const expected=url.includes('role=artist')?destinations[1]:url.includes('role=hirer')?destinations[2]:destinations[0];
  assert.deepEqual(active,[expected]);
 }
});

test('CSRF comparison rejects missing or mismatched values',()=>{assert.equal(csrfValid('abc','abd'),false);assert.equal(csrfValid('abc',undefined),false);assert.equal(csrfValid('abc','abc'),true);});
test('Footer copy migration replaces old defaults and preserves custom content',async()=>{
 const sql=await readFile(new URL('../migrations/012_footer_enquiry_copy.sql',import.meta.url),'utf8');
 const updated='For production enquiries and collaborations,\nget in touch with the studio.';
 for(const value of [
  'From the first idea to the finished frame.\nBring us your story. We’ll find the next step.',
  'From the first idea to the finished frame.\nBring us your story — we’ll find the next step.',
  'Studio-approved custom footer copy',
 ]){
  await rows(db,'INSERT INTO cms_settings(name,value) VALUES(?,?) ON DUPLICATE KEY UPDATE value=VALUES(value)',['footer_description',JSON.stringify(value)]);
  for(const statement of sql.split(';').map(s=>s.trim()).filter(Boolean))await db.query(statement);
  const config=await settings(db);
  assert.equal(config.footer_description,value.startsWith('From the first idea')?updated:value);
 }
 await rows(db,'DELETE FROM cms_settings WHERE name=?',['footer_description']);
});
test('Unauthenticated admin requests are redirected and mutations require CSRF',async()=>{
 await request(app).get('/admin/enquiries').expect(302).expect('Location','/admin/login');
 await admin.post('/admin/content/save').type('form').send(await withContentVersion({type:'news',title:'Bad mutation'})).expect(403);
});
test('All admin screens render, and role restrictions are enforced',async()=>{
 for(const url of ['/admin','/admin/content?type=news','/admin/content/new?type=team','/admin/media','/admin/enquiries','/admin/settings','/admin/users','/admin/profile','/admin/password','/admin/audit','/admin/notifications','/admin/talent','/admin/talent/enquiries','/admin/talent/projects'])await admin.get(url).expect(200);
 await editor.get('/admin/settings').expect(403);await editor.get('/admin/enquiries').expect(403);await manager.get('/admin/content').expect(403);
});
test('My profile shows only the signed-in account for every CMS role',async()=>{
 await request(app).get('/admin/profile').expect(302).expect('Location','/admin/login');
 for(const [agent,email,label] of [[admin,'admin@test.local','Administrator'],[editor,'editor@test.local','Editor'],[manager,'enquiry_manager@test.local','Enquiry manager']]){
  const page=await agent.get('/admin/profile?userId=999').expect(200);
  assert.match(page.text,new RegExp(email));assert.ok(page.text.includes(label));
  assert.match(page.text,/Member since/);assert.match(page.text,/name="confirm"/);
  for(const other of ['admin@test.local','editor@test.local','enquiry_manager@test.local'].filter(value=>value!==email))assert.ok(!page.text.includes(other));
  assert.ok(!page.text.includes('scrypt:'));assert.ok(!page.text.includes('A-secure-test-password'));
 }
});

test('Profile password change validates input, rotates the session, and signs out other sessions',async()=>{
 await rows(db,'INSERT INTO cms_users(name,email,password_hash,role) VALUES(?,?,?,?)',['Profile user','profile-user@test.local',await hashPassword('A-secure-test-password'),'editor']);
 const [account,csrf]=await login('profile-user');
 const [otherSession]=await login('profile-user');
 const newPassword='A-new-test-password-2026';
 const payload={_csrf:csrf,current:'A-secure-test-password',password:newPassword,confirm:newPassword};
 await account.post('/admin/password').type('form').send({...payload,_csrf:'invalid'}).expect(403);
 await account.post('/admin/password').type('form').send({...payload,current:'Wrong-password'}).expect(422);
 await account.post('/admin/password').type('form').send({...payload,confirm:'Different-password'}).expect(422);
 await account.post('/admin/password').type('form').send({...payload,password:'short',confirm:'short'}).expect(422);
 await account.post('/admin/password').type('form').send(payload).expect(302).expect('Location','/admin/profile?saved=1#password');
 await account.get('/admin/profile').expect(200);
 await otherSession.get('/admin/profile').expect(302).expect('Location','/admin/login');
 const fresh=(await account.get('/api/csrf')).body.token;assert.notEqual(fresh,csrf);
 const guest=request.agent(app),token=(await guest.get('/api/csrf')).body.token;
 await guest.post('/admin/login').type('form').send({_csrf:token,email:'profile-user@test.local',password:'A-secure-test-password'}).expect(401);
 await guest.post('/admin/login').type('form').send({_csrf:token,email:'profile-user@test.local',password:newPassword}).expect(302);
 const events=await rows(db,"SELECT id FROM cms_audit WHERE action='change_password' AND user_id=(SELECT id FROM cms_users WHERE email=?)",['profile-user@test.local']);assert.equal(events.length,1);
});

test('Drafts remain private, publishing reaches the API, and archiving removes them',async()=>{
 const item={_csrf:csrfEditor,type:'news',title:'<script>alert(1)</script>',slug:'test-draft',summary:'A draft',body:'Private draft',status:'draft'};
 await editor.post('/admin/content/save').type('form').send(await withContentVersion(item)).expect(302);
 const entry=(await rows(db,'SELECT * FROM cms_entries WHERE slug=?',['test-draft']))[0];
 assert.equal((await request(app).get('/api/site')).body.entries.length,0);
 await editor.get(`/admin/content/${entry.id}`).expect(200).then(res=>assert.ok(res.text.includes('&lt;script&gt;')));
 await editor.post('/admin/content/save').type('form').send(await withContentVersion({...item,id:entry.id,status:'published'})).expect(302);
 const response=await request(app).get('/api/site').expect(200);assert.equal(response.body.entries[0].body,'Private draft');assert.equal(response.body.entries[0].created_by,undefined);
 await editor.post(`/admin/content/${entry.id}/archive`).type('form').send({_csrf:csrfEditor,revision:(await rows(db,'SELECT revision FROM cms_entries WHERE id=?',[entry.id]))[0].revision}).expect(302);
 assert.equal((await request(app).get('/api/site')).body.entries.length,0);
});
test('Invalid content slugs and duplicate slugs are rejected',async()=>{
 const item={_csrf:csrfEditor,type:'news',title:'Example',slug:'../unsafe',status:'draft'};
 await editor.post('/admin/content/save').type('form').send(await withContentVersion(item)).expect(422);
 await editor.post('/admin/content/save').type('form').send(await withContentVersion({...item,slug:'unique-slug'})).expect(302);
 await editor.post('/admin/content/save').type('form').send(await withContentVersion({...item,slug:'unique-slug'})).expect(422);
});
test('Settings require an approved notice to enable enquiries and validate social URLs',async()=>{
 await admin.post('/admin/settings').type('form').send({_csrf:csrfAdmin,enquiries_enabled:'on'}).expect(422);
 await admin.post('/admin/settings').type('form').send({_csrf:csrfAdmin,facebook:'https://evil.example/profile'}).expect(422);
 await admin.post('/admin/settings').type('form').send({_csrf:csrfAdmin,enquiries_enabled:'on',privacy_notice:'Synthetic test notice',consent_version:'test-v1',instagram:'https://www.instagram.com/test/'}).expect(302);
});
test('Enquiries require consent, record notice version, and support follow-up',async()=>{
 const guest=request.agent(app),token=(await guest.get('/api/csrf')).body.token;
 const enquiry={category:'business',name:'Synthetic Test',email:'synthetic@example.test',subject:'Test enquiry',message:'Test only',consent:false};
 await guest.post('/api/enquiries').set('X-CSRF-Token',token).send(enquiry).expect(422);
 const result=await guest.post('/api/enquiries').set('X-CSRF-Token',token).send({...enquiry,consent:true}).expect(201);assert.match(result.body.reference,/^KEM-\d{6}$/);
 const receipt=(await rows(db,'SELECT * FROM cms_email_outbox WHERE receipt_key=?',[result.body.reference]))[0];assert.equal(receipt.recipient,enquiry.email);assert.equal(receipt.status,'pending');assert.ok(receipt.body.includes('get back to you'));
 assert.ok(receipt.body.includes('Enquiry type: Business'));assert.ok(receipt.body.includes(`Enquiry subject: ${enquiry.subject}`));assert.ok(receipt.subject.includes('Business'));
 const row=(await rows(db,'SELECT * FROM cms_enquiries'))[0];assert.equal(row.consent_version,'test-v1');assert.equal(row.status,'new');
 await manager.get(`/admin/enquiries/${row.id}`).expect(200);
 await manager.post(`/admin/enquiries/${row.id}`).type('form').send({_csrf:csrfManager,status:'contacted',note:'Followed up in test'}).expect(302);
 assert.equal((await rows(db,'SELECT status FROM cms_enquiries WHERE id=?',[row.id]))[0].status,'contacted');assert.equal((await rows(db,'SELECT COUNT(*) AS total FROM cms_enquiry_notes'))[0].total,1);
 const site=(await request(app).get('/api/site')).body;assert.equal(site.enquiries,undefined);
 await manager.post(`/admin/enquiries/${row.id}/delete`).type('form').send({_csrf:csrfManager}).expect(403);
 await admin.post(`/admin/enquiries/${row.id}/delete`).type('form').send({_csrf:csrfAdmin}).expect(302);
 assert.equal((await rows(db,'SELECT COUNT(*) AS total FROM cms_enquiry_notes'))[0].total,0);
});
test('Uploads reject active formats and forged image files',async()=>{
 await editor.post('/admin/media').field('_csrf',csrfEditor).field('alt','Bad image').attach('image',Buffer.from('<svg><script>bad</script></svg>'),{filename:'bad.svg',contentType:'image/svg+xml'}).expect(422);
 await editor.post('/admin/media').field('_csrf',csrfEditor).field('alt','Fake image').attach('image',Buffer.from('<html>not an image</html>'),{filename:'fake.png',contentType:'image/png'}).expect(422);
 assert.equal((await rows(db,'SELECT COUNT(*) AS total FROM cms_media'))[0].total,0);
});
test('All public enquiry categories reach the mail transport',async()=>{
 const guest=request.agent(app),csrf=(await guest.get('/api/csrf')).body.token;
 try{for(const [category,label] of Object.entries(enquiryCategories)){
  await rows(db,'DELETE FROM cms_rate_limits');
  const email=`enquiry-${category}@example.test`;
  const result=await guest.post('/api/enquiries').set('X-CSRF-Token',csrf).send({category,name:'Email test',email,subject:'Confirmation test',message:'Private enquiry test message',consent:true,...(category==='copyright'?{evidence_url:'https://example.test/evidence'}:{})}).expect(201);
  const delivered=await checkFormEmail(result.body.reference,email);
  assert.ok(delivered.subject.includes(label));
 }}finally{
  await rows(db,"DELETE FROM cms_email_outbox WHERE recipient LIKE 'enquiry-%@example.test'");
  await rows(db,"DELETE FROM cms_enquiries WHERE email LIKE 'enquiry-%@example.test'");
 }
});

test('Contact enquiries save independent international numbers and include them in the receipt',async()=>{
 const guest=request.agent(app),csrf=(await guest.get('/api/csrf')).body.token;
 const email='contact-number-test@example.test';
 const enquiry={category:'general',name:'Contact test',email,subject:'Phone details',message:'Test only',consent:true,source:'/contact/',
  contact_phone_code:'+91',contact_phone:'98765 43210',whatsapp_code:'+44',whatsapp:'20 7946 0958'};
 const submit=fields=>guest.post('/api/enquiries').set('X-CSRF-Token',csrf).send({...enquiry,...fields});
 try{
  await rows(db,'DELETE FROM cms_rate_limits');
  await submit({whatsapp_code:''}).expect(422);
  await submit({contact_phone:'+919876543210'}).expect(422);
  await submit({contact_phone_code:'+999'}).expect(422);
  await submit({contact_phone:'98765432101',contact_phone_country:'IN'}).expect(422).expect(/valid contact number/);
  await submit({contact_phone:'9999999999',contact_phone_country:'IN'}).expect(422).expect(/valid contact number/);
  await rows(db,'DELETE FROM cms_rate_limits');
  await submit({contact_phone_country:'GB'}).expect(422);
  const result=await submit({contact_phone_country:'IN',whatsapp_country:'GB',whatsapp:'020 7946 0958'}).expect(201);
  const [record]=await rows(db,'SELECT id,contact_phone,whatsapp FROM cms_enquiries WHERE email=?',[email]);
  assert.equal(record.contact_phone,'+919876543210');
  assert.equal(record.whatsapp,'+442079460958');
  const inbox=await manager.get('/admin/enquiries?q=contact-number-test').expect(200);
  assert.match(inbox.text,/<th scope="col">Contact number<\/th><th scope="col">WhatsApp number<\/th>/);
  assert.match(inbox.text,/href="tel:\+919876543210"/);
  assert.match(inbox.text,/href="https:\/\/wa.me\/442079460958"/);
  const viewLink=inbox.text.match(/class="enquiry-view" href="([^"]+)"/)?.[1];
  assert.ok(viewLink);
  const detail=await manager.get(viewLink.replaceAll('&amp;','&')).expect(200);
  assert.match(detail.text,/Contact test/);
  assert.match(detail.text,/href="tel:\+919876543210"/);
  assert.match(detail.text,/href="https:\/\/wa.me\/442079460958"/);
  const delivered=await checkFormEmail(result.body.reference,email);
  assert.match(delivered.text,/Contact number: \+919876543210/);
  assert.match(delivered.text,/WhatsApp number: \+442079460958/);
  await rows(db,'DELETE FROM cms_rate_limits');
  const omitted=await submit({whatsapp:undefined,whatsapp_code:undefined}).expect(201);
  await submit({whatsapp:'',whatsapp_code:'+44'}).expect(201);
  const [optional]=await rows(db,'SELECT COUNT(*) AS total FROM cms_enquiries WHERE email=? AND contact_phone=? AND whatsapp IS NULL',[email,'+919876543210']);
  assert.equal(Number(optional.total),2);
  assert.doesNotMatch((await checkFormEmail(omitted.body.reference,email)).text,/WhatsApp number:/);
 }finally{
  await rows(db,'DELETE FROM cms_email_outbox WHERE recipient=?',[email]);
  await rows(db,'DELETE FROM cms_enquiries WHERE email=?',[email]);
  await rows(db,'DELETE FROM cms_rate_limits');
 }
});

test('Valid images are public while enquiry attachments require staff access',async()=>{
 const image=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWN4O83kPwgzwBgAYgIK2V6WzBUAAAAASUVORK5CYII=','base64');
 await editor.post('/admin/media').field('_csrf',csrfEditor).field('alt','Synthetic test image').attach('image',image,{filename:'test.png',contentType:'image/png'}).expect(302);
 const media=(await rows(db,'SELECT * FROM cms_media'))[0];await request(app).get(`/media/${media.id}`).expect(200).expect('Content-Type',/image\/webp/);
 await admin.post('/admin/settings').type('form').send({_csrf:csrfAdmin,enquiries_enabled:'on',attachments_enabled:'on',privacy_notice:'Synthetic test notice',consent_version:'test-v1'}).expect(302);
 const attachment=Buffer.concat([Buffer.from('%PDF-1.4\n'),Buffer.alloc(430000,65),Buffer.from('\n%%EOF')]);
 const guest=request.agent(app),token=(await guest.get('/api/csrf')).body.token;
 await guest.post('/api/enquiries').set('X-CSRF-Token',token).field('category','general').field('name','Attachment Test').field('email','file@example.test').field('subject','Private file').field('message','Synthetic attachment').field('consent','true').attach('attachment',attachment,{filename:'private.pdf',contentType:'application/pdf'}).expect(201);
 const enquiry=(await rows(db,'SELECT * FROM cms_enquiries'))[0];
 await request(app).get(`/admin/enquiries/${enquiry.id}/attachment`).expect(302);
 await editor.get(`/admin/enquiries/${enquiry.id}/attachment`).expect(403);
 await manager.get(`/admin/enquiries/${enquiry.id}/attachment`).expect(200).expect('Content-Disposition',/attachment/);
 const detail=`/admin/enquiries/${enquiry.id}`;
 await unlink(new URL('../storage/uploads/'+enquiry.attachment_filename,import.meta.url));
 await manager.get(detail).expect(200).expect(/Download attachment/);
 const recovered=await manager.get(detail+'/attachment').expect(200).expect('Cache-Control','private, no-store');
 assert.deepEqual(recovered.body,attachment);
 const {checkPrivateFiles}=await import('../src/backup-coverage.js');
 const coverage=()=>checkPrivateFiles(db,'/unused',['cms_enquiries','cms_enquiry_attachment_chunks']);
 assert.equal((await coverage()).enquiryAttachments,1);
 await rows(db,'DELETE FROM cms_enquiry_attachment_chunks WHERE enquiry_id=? AND part=1',[enquiry.id]);
 await assert.rejects(coverage(),/Unavailable private storage/);
 const unavailable=await manager.get(detail).expect(200).expect(/Attachment unavailable/);
 assert.ok(!unavailable.text.includes(detail+'/attachment'));
 const missing=await manager.get(detail+'/attachment').expect(404).expect(/attachment is unavailable/);
 assert.doesNotMatch(missing.text,/ENOENT|storage\/uploads/);
 await admin.post(`/admin/enquiries/${enquiry.id}/delete`).type('form').send({_csrf:csrfAdmin}).expect(302);
 assert.equal((await rows(db,'SELECT part FROM cms_enquiry_attachment_chunks WHERE enquiry_id=?',[enquiry.id])).length,0);
});
test('Login throttles repeated invalid passwords',async()=>{
 const guest=request.agent(app),token=(await guest.get('/api/csrf')).body.token;
 for(let index=0;index<5;index++)await guest.post('/admin/login').type('form').send({_csrf:token,email:'absent@test.local',password:'wrong'}).expect(401);
 await guest.post('/admin/login').type('form').send({_csrf:token,email:'absent@test.local',password:'wrong'}).expect(429);
});
test('Dashboard cards and notification routes respect each role',async()=>{
 const adminDashboard=await admin.get('/admin').expect(200);assert.match(adminDashboard.text,/<h1>Studio dashboard<\/h1>/);assert.match(adminDashboard.text,/Recent content/);assert.match(adminDashboard.text,/Add a news post/);
 const editorDashboard=await editor.get('/admin').expect(200);assert.doesNotMatch(editorDashboard.text,/Latest conversations/);
 const managerDashboard=await manager.get('/admin').expect(200);assert.doesNotMatch(managerDashboard.text,/Recent content/);
 await admin.get('/admin/notifications').expect(200);await editor.get('/admin/notifications').expect(200);await manager.get('/admin/notifications').expect(200);
 const all=await admin.get('/admin/content?type=all&status=draft').expect(200);assert.match(all.text,/unique-slug/);
});
test('Notification reads persist per user and cannot mark inaccessible notifications',async()=>{
 const result=await rows(db,'INSERT INTO cms_enquiries(category,name,email,subject,message,consent_at,consent_version) VALUES(?,?,?,?,?,UTC_TIMESTAMP(),?)',['general','Notification Test','notification@example.test','Private notification subject','Synthetic only','test-v1']);
 const key=`enquiry:${result.insertId}`;
 const editorItems=(await editor.get('/admin/notifications.json').expect(200)).body.items;
 assert.ok(!editorItems.some(n=>n.key===key));
 await editor.post('/admin/notifications/read').type('form').send({_csrf:csrfEditor,key}).expect(404);
 let items=(await manager.get('/admin/notifications.json').expect(200)).body.items;assert.equal(items.find(n=>n.key===key).read,false);
 await manager.post('/admin/notifications/read').set('Accept','application/json').type('form').send({_csrf:csrfManager,key}).expect(200).then(response=>assert.equal(response.body.ok,true));
 items=(await manager.get('/admin/notifications.json')).body.items;assert.equal(items.find(n=>n.key===key).read,true);
 const adminItems=(await admin.get('/admin/notifications.json')).body.items;assert.equal(adminItems.find(n=>n.key===key).read,false);
 await admin.post('/admin/notifications/read').type('form').send({key:'all'}).expect(403);
 await admin.post('/admin/notifications/read').type('form').send({_csrf:csrfAdmin,key:'all'}).expect(302);
 assert.equal((await admin.get('/admin/notifications.json')).body.unread,0);
 const readPage=await manager.get('/admin/notifications?view=read&kind=enquiry').expect(200);assert.match(readPage.text,/notification-inbox-row is-read/);
 const unreadPage=await manager.get('/admin/notifications?view=unread&kind=enquiry').expect(200);assert.ok(!unreadPage.text.includes('notification-inbox-row is-read'));
 await manager.get('/admin/notifications?view=unread&kind=application').expect(200);
 await admin.post(`/admin/enquiries/${result.insertId}/delete`).type('form').send({_csrf:csrfAdmin}).expect(302);
});
test('Self-disable is rejected and disabled users lose access immediately',async()=>{
 const current=(await rows(db,'SELECT id FROM cms_users WHERE role="admin"'))[0];
 await admin.post(`/admin/users/${current.id}/toggle`).type('form').send({_csrf:csrfAdmin}).expect(422);
 const created=await rows(db,'INSERT INTO cms_users(name,email,password_hash,role) VALUES(?,?,?,?)',['Disable test editor','disable-editor@test.local',await hashPassword('A-secure-test-password'),'editor']);
 const [disabledEditor]=await login('disable-editor');
 const e={id:created.insertId};
 await admin.post(`/admin/users/${e.id}/toggle`).type('form').send({_csrf:csrfAdmin}).expect(302);
 await disabledEditor.get('/admin/content').expect(302);
 await editor.get('/admin/content').expect(200);
});

test('Talent registration, review, directory privacy, enquiries and private projects work end to end',async()=>{
 async function post(agent,url,data){const csrf=(await agent.get('/api/csrf')).body.token;return agent.post(url).set('X-CSRF-Token',csrf).send(data);}
 const artist=request.agent(app),hirer=request.agent(app),other=request.agent(app);
 await post(artist,'/api/talent/register',{name:'Test Artist',email:'artist@example.test',password:'A-long-member-password',role:'admin',adult:true,consent:true}).then(r=>assert.equal(r.status,422));
 const originalWebsiteUrl=process.env.WEBSITE_URL;
 try{
  process.env.WEBSITE_URL='https://app.kemsorstudio.com';
  for(const [a,role,email]of [[artist,'artist','artist@example.test'],[hirer,'hirer','hirer@example.test'],[other,'hirer','other@example.test']]){
   const phone=a===artist?{contact_phone_country:'IN',contact_phone:'9876543210'}:
    a===hirer?{contact_phone_country:'GB',contact_phone:'020 7946 0958'}:{contact_phone:'+919876543210'};
   await post(a,'/api/talent/register',{name:`Test ${role}`,email,password:'A-long-member-password',role,...phone,...(role==='hirer'?{department:'Creative & Executive Leadership (Above-the-Line)',specialty:'Director'}:{}),adult:true,consent:true}).then(r=>assert.equal(r.status,201));
   const [mail]=await rows(db,'SELECT body FROM cms_email_outbox WHERE recipient=? AND receipt_key LIKE "TALENT-VERIFY-%"',[email]);
   const url=new URL(mail.body.split('\n').find(line=>line.includes('#verify=')));
   assert.equal(url.origin,'https://kemsorstudio.com');
   assert.equal(url.pathname,role==='artist'?'/join/artist/':'/join/director/');
  }
 }finally{
  if(originalWebsiteUrl===undefined)delete process.env.WEBSITE_URL;
  else process.env.WEBSITE_URL=originalWebsiteUrl;
 }
 for(const [agent,email] of [[artist,'artist@example.test'],[hirer,'hirer@example.test'],[other,'other@example.test']])await verifyRegisteredMember(agent,email);
 const a=(await artist.get('/api/talent/session')).body.user,h=(await hirer.get('/api/talent/session')).body.user;
 assert.equal(a.contact_phone,'+919876543210');assert.equal(h.contact_phone,'+442079460958');
 assert.equal(h.department,'Creative & Executive Leadership (Above-the-Line)');assert.equal(h.specialty,'Director');assert.equal(h.profession,'Director');
 await post(request.agent(app),'/api/talent/register',{name:'Invalid professional',email:'invalid-role@example.test',password:'A-long-member-password',role:'hirer',department:'Camera Department',specialty:'Producer',adult:true,consent:true}).then(r=>assert.equal(r.status,422));
 await post(hirer,'/api/talent/profile',{name:h.name,department:'Camera Department',specialty:'Producer'}).then(r=>assert.equal(r.status,422));
 await post(artist,'/api/talent/profile',{name:'Test Artist',profession:'Actor',city:'Mumbai',languages:'Hindi',skills:'Dance',bio:'Synthetic test profile',visible:true}).then(r=>assert.equal(r.status,200));
 const artistLinks={instagram:'https://www.instagram.com/exampleartist/',youtube:'https://www.youtube.com/@exampleartist'};
 const directorLinks={linkedin:'https://www.linkedin.com/in/exampledirector/'};
 const directorProfile={name:h.name,location_country:'IN',city:'Dehradun',base_state:'Uttarakhand',director_formats:['Series','Documentaries'],
  director_website:'https://director.example.test/',showreel:'https://films.example.test/reel',contact_phone:'+44 20 7946 0958'};
 const artistProfile={name:'Test Artist',profession:'Actor',city:'Mumbai',languages:'Hindi',skills:'Dance',bio:'Synthetic test profile',visible:true};
 const invalidProfile=await post(artist,'/api/talent/profile',{...artistProfile,name:'123456',city:'999',bio:'A'});
 assert.equal(invalidProfile.status,422);
 assert.deepEqual(Object.keys(invalidProfile.body.fields).sort(),['bio','city','name']);
 assert.equal((await artist.get('/api/talent/session').expect(200)).body.user.name,artistProfile.name);
 assert.equal((await post(artist,'/api/talent/profile',{...artistProfile,name:'A'})).status,422);
 assert.equal((await post(artist,'/api/talent/profile',{...artistProfile,profession:'3D Animator',credits:'1917'})).status,200);
 await post(artist,'/api/talent/profile',{...artistProfile,social_links:{instagram:'https://instagram.com.example.test/profile'}}).then(r=>assert.equal(r.status,422));
 await post(artist,'/api/talent/profile',{...artistProfile,social_links:artistLinks}).then(r=>assert.equal(r.status,200));
 await post(artist,'/api/talent/profile',artistProfile).then(r=>assert.equal(r.status,200));
 assert.deepEqual((await artist.get('/api/talent/session')).body.user.social_links,artistLinks);
 await post(hirer,'/api/talent/profile',{...directorProfile,contact_phone:''}).then(r=>assert.equal(r.status,422));
 await post(hirer,'/api/talent/profile',{...directorProfile,director_formats:['invalid']}).then(r=>assert.equal(r.status,422));
 await post(hirer,'/api/talent/profile',{...directorProfile,director_website:'javascript:alert(1)'}).then(r=>assert.equal(r.status,422));
 await post(hirer,'/api/talent/profile',{...directorProfile,social_links:directorLinks}).then(r=>assert.equal(r.status,200));
 const storedDirector=(await hirer.get('/api/talent/session')).body.user;
 assert.equal(storedDirector.contact_phone,'+442079460958');
 const badCity=await post(hirer,'/api/talent/profile',{...directorProfile,city:'Mumbai'});
 assert.equal(badCity.status,422);assert.ok(badCity.body.fields.city);
 await post(hirer,'/api/talent/profile',{...directorProfile,location_country:'GB',location_address:'Example private address',
  contact_phone_country:'GB',contact_phone:'020 7946 0958'}).then(r=>assert.equal(r.status,200));
 const overseas=(await hirer.get('/api/talent/session')).body.user;
 assert.equal(overseas.location_address,'Example private address');assert.equal(overseas.contact_phone,'+442079460958');
 assert.equal(overseas.city,'');assert.equal(overseas.base_state,'');
 await post(hirer,'/api/talent/profile',{...directorProfile,location_country:'IN',city:'__other__',other_city:'Local town'}).then(r=>assert.equal(r.status,200));
 const listed=(await hirer.get('/api/talent/session')).body.user;
 assert.equal(listed.city,'Local town');assert.equal(listed.location_address,'');
 await post(hirer,'/api/talent/profile',{...directorProfile,social_links:directorLinks}).then(r=>assert.equal(r.status,200));
 for(const key of ['city','base_state','director_formats','director_website','showreel'])assert.deepEqual(storedDirector[key],directorProfile[key]);
 await admin.get(`/admin/talent/${h.id}`).expect(200).expect(/tel:\+442079460958/).expect(/Visit director/);
 assert.deepEqual((await hirer.get('/api/talent/session')).body.user.social_links,directorLinks);
 await post(hirer,'/api/talent/profile',{name:h.name,social_links:{}}).then(r=>assert.equal(r.status,200));
 assert.deepEqual((await hirer.get('/api/talent/session')).body.user.social_links,{});
 await request(app).get('/api/talent').expect(401);
 assert.equal((await hirer.get('/api/talent').expect(200)).body.people.length,0);
 await hirer.get(`/api/talent/person/${a.id}`).expect(404);
 await post(hirer,`/api/talent/shortlists/${a.id}`,{}).then(r=>assert.equal(r.status,404));
 const image=await sharp({create:{width:640,height:800,channels:3,background:'#9b784a'}}).png().toBuffer();
 const photoCsrf=(await artist.get('/api/csrf')).body.token;
 await artist.post('/api/talent/photo').set('X-CSRF-Token',photoCsrf).attach('image',image,{filename:'portrait.png',contentType:'image/png'}).expect(200);
 const photoId=(await artist.get('/api/talent/session')).body.user.image_id;
 await request(app).get(`/media/${photoId}`).expect(404);
 await request(app).get(`/media/${photoId}?view=gallery`).expect(404).expect('Cache-Control','private, no-store');
 await artist.get(`/media/${photoId}`).expect(200);
 const avatarUrl=`/media/${photoId}?view=avatar`;
 const avatar=await artist.get(avatarUrl).expect(200).expect('Content-Type','image/webp').expect('Cache-Control','private, no-store');
 assert.equal((await sharp(avatar.body).metadata()).height,320);
 await request(app).get(avatarUrl).expect(404).expect('Cache-Control','private, no-store');
 await hirer.get(avatarUrl).expect(404).expect('Cache-Control','private, no-store');
 const review=await admin.get('/admin/talent').expect(200);
 const filtered=await admin.get('/admin/talent?q=artist%40example.test&role=artist&status=pending').expect(200);assert.match(filtered.text,/Test Artist/);assert.doesNotMatch(filtered.text,/hirer@example.test/);
 const alerts=(await admin.get('/admin/notifications.json')).body.items;assert.ok(alerts.some(n=>n.key.startsWith(`talent:${a.id}:`)));
 assert.ok(!(await manager.get('/admin/notifications.json')).body.items.some(n=>n.key.startsWith('talent:')));
 assert.match(review.text,/Test Artist/);
 await admin.post(`/admin/talent/${a.id}`).type('form').send({_csrf:csrfAdmin,status:'approved',contact_checked:'on'}).expect(302);
 const memberAlerts='/api/talent/notifications';
 await request(app).get(memberAlerts).expect(401);
 const approved=(await artist.get(memberAlerts).expect(200).expect('Cache-Control','no-store')).body.items[0];
 assert.equal(approved.title,'Profile approved');
 await post(hirer,`${memberAlerts}/read`,{id:approved.id}).then(r=>assert.equal(r.status,200));
 assert.equal((await artist.get(memberAlerts)).body.items[0].read_at,null);
 await post(artist,`${memberAlerts}/read`,{id:approved.id}).then(r=>assert.equal(r.status,200));
 assert.equal((await artist.get(memberAlerts)).body.unread,0);
 await admin.post(`/admin/talent/${a.id}`).type('form').send({_csrf:csrfAdmin,action:'request_changes',review_message:'Please update your portfolio.'}).expect(302);
 await artist.get(memberAlerts).expect(200).then(r=>assert.equal(r.body.items[0].message,'Please update your portfolio.'));
 await admin.post(`/admin/talent/${a.id}`).type('form').send({_csrf:csrfAdmin,status:'approved',contact_checked:'on'}).expect(302);
 await request(app).get(`/media/${photoId}`).expect(404).expect('Cache-Control','private, no-store');
 await request(app).get(`/api/talent/person/${a.id}`).expect(401).expect('Cache-Control','no-store');
 await hirer.get(`/media/${photoId}`).expect(200).expect('Cache-Control','private, no-store');
 const [storedPortrait]=await rows(db,'SELECT m.filename,LENGTH(p.image) AS bytes FROM member_portraits p JOIN cms_media m ON m.id=p.media_id WHERE p.account_id=?',[a.id]);
 assert.ok(storedPortrait.bytes>0);
 await assert.rejects(readFile(new URL(`../storage/uploads/${storedPortrait.filename}`,import.meta.url)),{code:'ENOENT'});
 const updated=await post(artist,'/api/talent/profile',{...artistProfile,credits:'An updated credit'});
 assert.equal(updated.body.message,'Profile saved.');
 await artist.post('/api/talent/photo').set('X-CSRF-Token',photoCsrf).attach('image',image,{filename:'replacement.png',contentType:'image/png'}).expect(200);
 const changed= (await artist.get('/api/talent/session')).body.user;
 assert.equal(changed.status,'approved');
 await hirer.get(`/media/${changed.image_id}`).expect(200).expect('Cache-Control','private, no-store');
 await hirer.get(`/media/${photoId}`).expect(404);
 await admin.get(`/admin/talent/${a.id}`).expect(200).expect(/Profile portrait/);
 await hirer.get(`/api/talent/person/${a.id}`).expect(200).expect('Cache-Control','no-store');
 await hirer.get(`/api/talent/person/${a.id}`).expect(200).then(r=>assert.deepEqual(r.body.person.social_links,artistLinks));
 await hirer.get(`/api/talent/person/${a.id}invalid`).expect(404);
 const directoryResult=(await hirer.get('/api/talent?city=Mumbai').expect(200)).body;assert.ok(directoryResult.filters.city.includes('Mumbai'));assert.ok(directoryResult.filters.profession.includes('Actor'));assert.ok(directoryResult.filters.language.includes('Hindi'));const directory=directoryResult.people;assert.equal(directory.length,1);assert.equal(directory[0].email,undefined);assert.equal(directory[0].password_hash,undefined);assert.equal(directory[0].contact_phone,undefined);assert.equal(directory[0].location_address,undefined);
 const shortlist=`/api/talent/shortlists/${a.id}`;
 const artistWorkspace=async()=> (await artist.get('/api/talent/workspace').expect(200).expect('Cache-Control','no-store')).body;
 assert.equal((await artistWorkspace()).shortlistedByCount,0);
 await post(artist,shortlist,{}).then(r=>assert.equal(r.status,403));
 assert.equal((await hirer.get('/api/talent/session')).body.user.status,'pending');
 await post(hirer,shortlist,{}).then(r=>assert.equal(r.body.shortlisted,true));
 await post(hirer,shortlist,{}).then(r=>assert.equal(r.body.shortlisted,true));
 assert.equal((await artistWorkspace()).shortlistedByCount,1);
 assert.equal((await hirer.get('/api/talent/workspace')).body.shortlistedByCount,undefined);
 assert.equal((await hirer.get(`/api/talent/person/${a.id}`)).body.person.shortlisted,1);
 assert.equal((await hirer.get('/api/talent')).body.people[0].shortlisted,1);
 assert.equal((await artist.get(`/api/talent/person/${a.id}`)).body.person.shortlisted,0);
 await post(hirer,shortlist,{remove:true}).then(r=>assert.equal(r.body.shortlisted,false));
 assert.equal((await hirer.get('/api/talent/workspace')).body.saved.length,0);
 assert.equal((await artistWorkspace()).shortlistedByCount,0);
 await post(hirer,shortlist,{}).then(r=>assert.equal(r.body.shortlisted,true));
 assert.equal((await hirer.get('/api/talent/workspace')).body.saved[0].id,a.id);
 const shortlistAlerts=(await artist.get(memberAlerts).expect(200)).body.items.filter(item=>item.title==='A recruiter shortlisted your profile');
 assert.equal(shortlistAlerts.length,1);
 assert.equal(shortlistAlerts[0].href,'/profile/#profile');
 assert.equal(shortlistAlerts[0].read_at,null);
 assert.equal(shortlistAlerts[0].shortlisted_by_id,undefined);
 await post(hirer,'/api/talent/enquiries',{artistId:a.id,project:'Test production',message:'Synthetic enquiry'}).then(r=>assert.equal(r.status,403));
 await admin.post(`/admin/talent/${h.id}`).type('form').send({_csrf:csrfAdmin,status:'approved',contact_checked:'on'}).expect(302);
 const editDirector=await post(hirer,'/api/talent/profile',{...directorProfile,credits:'Updated director credit',social_links:directorLinks});
 assert.equal(editDirector.status,200);
 assert.equal(editDirector.body.message,'Profile saved.');
 const approvedDirector=(await hirer.get('/api/talent/session')).body.user;
 assert.equal(approvedDirector.status,'approved');
 assert.equal(approvedDirector.contact_checked,1);
 await post(hirer,'/api/talent/enquiries',{artistId:a.id,project:'Test production',message:'Synthetic enquiry'}).then(r=>assert.equal(r.status,201));
 const enquiry=(await artist.get('/api/talent/workspace')).body.enquiries[0];assert.equal(enquiry.project,'Test production');
 const directorPath=`/api/talent/enquiries/${enquiry.id}/director`;
 await request(app).get(directorPath).expect(401);
 await other.get(directorPath).expect(404);
 await hirer.get(directorPath).expect(404);
 await artist.get(directorPath).expect(200).expect('Cache-Control','private, no-store').then(({body:{director}})=>{
  assert.equal(director.specialty,'Director');
  assert.equal(director.credits,'Updated director credit');
  assert.equal(director.director_website,'https://director.example.test/');
  for(const field of ['email','contact_phone','location_address'])assert.equal(director[field],undefined);
 });
 const conversation=`/profile/?enquiry=${enquiry.id}#messages`;
 await artist.get(memberAlerts).expect(200).then(r=>assert.ok(r.body.items.some(item=>item.title==='New enquiry from a director'&&item.href===conversation)));
 const {randomUUID}=await import('node:crypto');
 const studioReply={_csrf:csrfAdmin,subject:'Studio follow-up',message:'We can help coordinate a call.',reply_token:randomUUID()};
 for(let retry=0;retry<2;retry++)await admin.post(`/admin/replies/talent/${enquiry.id}`).type('form').send(studioReply).expect(303);
 await hirer.get(memberAlerts).expect(200).then(r=>{
  const replies=r.body.items.filter(item=>item.title==='Studio replied to your enquiry');
  assert.equal(replies.length,1);
  assert.equal(replies[0].href,conversation);
  assert.match(replies[0].message,/coordinate a call/);
 });
 await artist.get(memberAlerts).expect(200).then(r=>assert.ok(!r.body.items.some(item=>item.title==='Studio replied to your enquiry')));
 const enquiryKey=`talent_enquiry:${enquiry.id}`;
 const enquiryAlert=(await admin.get('/admin/notifications.json').expect(200)).body.items.find(item=>item.key===enquiryKey);
 assert.equal(enquiryAlert.href,`/admin/talent/enquiries#talent-enquiry-${enquiry.id}`);
 await admin.get('/admin/talent/enquiries').expect(200).then(r=>assert.ok(r.text.includes(`id="talent-enquiry-${enquiry.id}"`)));
 await editor.get('/admin/notifications.json').expect(200).then(r=>assert.ok(!r.body.items.some(item=>item.key===enquiryKey)));
 const enquiryEmail=await checkFormEmail(`TE-${enquiry.id}`,h.email);
 assert.doesNotMatch(enquiryEmail.text,/Test production|Synthetic enquiry/);
 await post(other,`/api/talent/enquiries/${enquiry.id}`,{status:'interested'}).then(r=>assert.equal(r.status,404));
 await post(artist,`/api/talent/enquiries/${enquiry.id}`,{status:'interested'}).then(r=>assert.equal(r.status,200));
 for(const path of ['/api/talent/workspace',`/api/talent/person/${a.id}`,memberAlerts]){
  await hirer.get(path).expect(200).then(({body})=>{
   const payload=JSON.stringify(body);
   assert.ok(!payload.includes(a.email));
   assert.ok(!payload.includes(a.contact_phone));
   assert.doesNotMatch(payload,/"(?:contact_phone|location_address|email)":/);
  });
 }
 await post(artist,`/api/talent/enquiries/${enquiry.id}`,{status:'interested'}).then(r=>assert.equal(r.status,200));
 await hirer.get(memberAlerts).expect(200).then(r=>assert.equal(r.body.items.filter(item=>item.title==='Artist is interested').length,1));
 await post(hirer,`${memberAlerts}/read`,{id:'all'}).then(r=>assert.equal(r.status,200));
 assert.equal((await hirer.get(memberAlerts)).body.unread,0);
 await admin.get('/admin/notifications?view=history&kind=talent_enquiry').expect(200).then(r=>{
  assert.match(r.text,/New talent enquiry/);
  assert.match(r.text,/Completed/);
 });
 await artist.get('/api/production/projects').expect(200);
 await post(artist,'/api/production/projects',{title:'Artist workspace'}).then(r=>assert.equal(r.status,201));
 const created=await post(hirer,'/api/production/projects',{title:'Private Test Film',budget:50000,currency:'INR',timeline:'10 days'});assert.equal(created.status,201);const id=created.body.id;
 await post(hirer,`/api/production/projects/${id}/script`,{}).then(r=>assert.equal(r.status,503));
 await other.get(`/api/production/projects/${id}`).expect(404);
 await artist.get(`/api/production/projects/${id}`).expect(404);
 await artist.get(`/api/production/projects/${id}/script`).expect(404);
 await post(artist,`/api/production/projects/${id}/plan`,{notes:'blocked'}).then(r=>assert.equal(r.status,404));
 await post(artist,`/api/production/projects/${id}/script`,{}).then(r=>assert.equal(r.status,503));
 await post(other,`/api/production/projects/${id}/plan`,{notes:'wrong owner'}).then(r=>assert.equal(r.status,404));
 await post(hirer,`/api/production/projects/${id}/plan`,{breakdown:'Scene 1: Room',notes:'Reviewed manually'}).then(r=>assert.equal(r.status,200));
 const project=(await hirer.get(`/api/production/projects/${id}`)).body;assert.equal(project.project.plan.breakdown,'Scene 1: Room');assert.equal(project.analysisAvailable,false);
 await post(artist,'/api/talent/logout',{}).then(r=>assert.equal(r.status,200));
 await artist.get('/api/production/projects').expect(401);
 await post(artist,'/api/talent/login',{email:'artist@example.test',password:'A-long-member-password'}).then(r=>assert.equal(r.status,200));
 assert.equal((await artist.get('/api/talent/session')).body.user.id,a.id);
 await admin.get('/admin/talent/enquiries').expect(200).then(r=>assert.match(r.text,/Test production/));
 await admin.get('/admin/talent/projects').expect(200).then(r=>{assert.doesNotMatch(r.text,/Private Test Film/);assert.doesNotMatch(r.text,/INT. ROOM - DAY/);});
 for(const path of ['/admin/talent','/admin/talent/enquiries','/admin/talent/projects'])await manager.get(path).expect(403);
 await admin.post('/admin/talent/999999').type('form').send({_csrf:csrfAdmin,status:'pending'}).expect(404);
 await admin.post(`/admin/talent/${a.id}`).type('form').send({_csrf:csrfAdmin,status:'suspended'}).expect(302);
 assert.equal((await artist.get('/api/talent/session')).body.user,null);
 await post(artist,'/api/talent/login',{email:'artist@example.test',password:'A-long-member-password'}).then(r=>assert.equal(r.status,401));
 const events=await rows(db,"SELECT action FROM cms_audit WHERE target_type='talent' AND target_id=?",[String(a.id)]);assert.ok(events.some(e=>e.action==='register'));assert.ok(events.some(e=>e.action==='member_login'));
 
});


test('Every publishing module saves and publishes through the shared editor',async()=>{
 for(const type of ['news','career','team','home','page','media_partner']){
  if(type==='home') {
   await admin.get('/admin/content?type=home').expect(302).expect('Location','/admin/pages/home/sections');
   await admin.get('/admin/pages/home/sections').expect(200);
  } else await admin.get(`/admin/content?type=${type}`).expect(200);
  await admin.get(`/admin/content/new?type=${type}`).expect(200);
  await admin.post('/admin/content/save').type('form').send(await withContentVersion({_csrf:csrfAdmin,type,board_member:type==='team'?'on':undefined,title:`Module ${type}`,slug:`module-${type.replaceAll("_","-")}`,summary:'Module verification',body:'Test content',status:'published',page:type==='legal'?'legal':'about'})).expect(302);
  const entry=(await request(app).get('/api/site')).body.entries.find(e=>e.slug===`module-${type.replaceAll("_","-")}`);assert.ok(entry);assert.equal(entry.type,type);
 }
});

test('Registration pagination reaches records beyond the old 200 limit',async()=>{
 const hash=await hashPassword('Pagination-test-password');
 for(let i=0;i<205;i++)await rows(db,'INSERT INTO talent_accounts(name,email,password_hash,role) VALUES(?,?,?,?)',[`Pagination ${i}`,`page${i}@example.test`,hash,i%2?'hirer':'artist']);
 const first=await admin.get('/admin/talent?q=Pagination').expect(200);assert.match(first.text,/205 matching registrations/);assert.doesNotMatch(first.text,/page0@example.test/);
 const last=await admin.get('/admin/talent?q=Pagination&page=9').expect(200);assert.match(last.text,/page0@example.test/);
 const past=await admin.get('/admin/talent?q=Pagination&page=999').expect(200);assert.match(past.text,/Page 9 of 9/);
});

test('Slugs generate from titles, handle duplicates, and remain stable on edits',async()=>{
 for(const type of ['career','news','team','home','page','media_partner']){
  const data={_csrf:csrfAdmin,type,board_member:type==='team'?'on':undefined,title:'Café & Studio: New Story!',status:'draft',page:'about'};
  await admin.post('/admin/content/save').type('form').send(await withContentVersion(data)).expect(302);
  await admin.post('/admin/content/save').type('form').send(await withContentVersion(data)).expect(302);
  const items=await rows(db,'SELECT id,slug FROM cms_entries WHERE type=? AND title=? ORDER BY id',[type,data.title]);
  assert.deepEqual(items.map(item=>item.slug),['cafe-studio-new-story','cafe-studio-new-story-2']);
  await admin.post('/admin/content/save').type('form').send(await withContentVersion({...data,id:items[0].id,title:'Changed title'})).expect(302);
  assert.equal((await rows(db,'SELECT slug FROM cms_entries WHERE id=?',[items[0].id]))[0].slug,items[0].slug);
 }
 await admin.post('/admin/content/save').type('form').send(await withContentVersion({_csrf:csrfAdmin,type:'news',title:'🎬',status:'draft'})).expect(302);
 assert.equal((await rows(db,'SELECT slug FROM cms_entries WHERE title=?',['🎬']))[0].slug,'content');
});

test('Dedicated news editor uploads banners and cannot publish other content types',async()=>{
 const form=await admin.get('/admin/content/new?type=news').expect(200);
 assert.match(form.text,/Upload banner/);assert.ok(form.text.includes('action="/admin/news/save"'));
 assert.match(form.text,/data-blog-category-picker/);assert.ok(!form.text.includes('input name="category"'));
 for(const name of ['role','location','page','author'])assert.ok(!form.text.includes(`name="${name}"`));
 await admin.post('/admin/news/save').type('form').send(await withContentVersion({_csrf:csrfAdmin,type:'career',title:'Wrong form',status:'draft'})).expect(422);
 const image=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWN4O83kPwgzwBgAYgIK2V6WzBUAAAAASUVORK5CYII=','base64');
 await admin.post('/admin/news/save').field('_csrf',csrfAdmin).field('type','news').field('title','Banner upload post').field('body','Blog body').field('status','published').field('banner_alt','Test banner description').attach('image',image,{filename:'blog-banner.png',contentType:'image/png'}).expect(302);
 const post=(await request(app).get('/api/site')).body.entries.find(entry=>entry.slug==='banner-upload-post');
 assert.ok(post.image_url);assert.equal(post.image_alt,'Test banner description');assert.equal(post.type,'news');
 await request(app).get(post.image_url).expect(200);
 const staged=await admin.post('/admin/media/upload').field('_csrf',csrfAdmin).field('kind','image')
  .attach('image',image,{filename:'optional-banner.png',contentType:'image/png'}).expect(201);
 assert.equal(staged.body.alt,'');
 await admin.post('/admin/news/save').type('form').send({
  _csrf:csrfAdmin,type:'news',title:'News banner without description',status:'published',image_id:staged.body.id,
 }).expect(302);
 await admin.post('/admin/news/save').field('_csrf',csrfAdmin).field('type','news').field('title','Optional blog banner')
  .field('status','published').attach('image',image,{filename:'optional-blog-banner.png',contentType:'image/png'}).expect(302);
 const entries=(await request(app).get('/api/site')).body.entries;
 assert.equal(entries.find(entry=>entry.slug==='news-banner-without-description').image_url,staged.body.url);
 assert.equal(entries.find(entry=>entry.slug==='optional-blog-banner').image_alt,'');
 await admin.post('/admin/media').field('_csrf',csrfAdmin)
  .attach('image',image,{filename:'library-image.png',contentType:'image/png'}).expect(302);
 const libraryImage=(await rows(db,'SELECT id,alt FROM cms_media WHERE original_name=?',['library-image.png']))[0];
 assert.equal(libraryImage.alt,'');
 await admin.post(`/admin/media/${libraryImage.id}/description`).type('form')
  .send({_csrf:csrfAdmin,alt:'Test description'}).expect(302);
 await admin.post(`/admin/media/${libraryImage.id}/description`).type('form')
  .send({_csrf:csrfAdmin,alt:''}).expect(302);
 await admin.post('/admin/content/save').type('form').send({
  _csrf:csrfAdmin,type:'media_partner',title:'Media partner without logo description',status:'published',image_id:libraryImage.id,website_url:'https://example.com/partner',
 }).expect(302);
 const partner=(await request(app).get('/api/site')).body.entries.find(entry=>entry.slug==='media-partner-without-logo-description');
 assert.equal(partner.image_alt,'');
 assert.equal(partner.metadata.website_url,'https://example.com/partner');
 await admin.post('/admin/content/save').type('form').send({
  _csrf:csrfAdmin,type:'media_partner',title:'Invalid partner URL',status:'draft',website_url:'javascript:alert(1)',
 }).expect(422);
 await admin.post('/admin/news/save').field('_csrf',csrfAdmin).field('type','news').field('title','Invalid banner post').field('status','draft').field('banner_alt','Bad banner').attach('image',Buffer.from('<html>fake</html>'),{filename:'fake.png',contentType:'image/png'}).expect(422);
});

test('Career editor is dedicated and page management respects publishing permissions',async()=>{
 const form=await admin.get('/admin/content/new?type=career').expect(200);
 assert.ok(form.text.includes('action="/admin/career/save"'));assert.ok(form.text.includes('Role details'));
 for(const name of ['page','author','image_id'])assert.ok(!form.text.includes(`name="${name}"`));
 await admin.post('/admin/career/save').type('form').send(await withContentVersion({_csrf:csrfAdmin,type:'news',title:'Wrong content',status:'draft'})).expect(422);
 await admin.post('/admin/career/save').type('form').send(await withContentVersion({_csrf:csrfAdmin,type:'career',title:'Dedicated role',summary:'Role summary',body:'Responsibilities',role:'Freelance',location:'Remote',category:'Production',status:'draft',publish_action:'published'})).expect(302);
 const role=(await request(app).get('/api/site')).body.entries.find(entry=>entry.slug==='dedicated-role');assert.equal(role.type,'career');assert.equal(role.metadata.location,'Remote');assert.equal(role.metadata.page,undefined);
 const hub=await admin.get('/admin/pages').expect(200);assert.match(hub.text,/Website pages/);assert.match(hub.text,/Users & members/);assert.match(hub.text,/<p class="nav-label">Careers & casting<\/p>[\s\S]*?Career opportunities[\s\S]*?Career applications[\s\S]*?Casting calls[\s\S]*?Casting applications[\s\S]*?Casting application settings[\s\S]*?<p class="nav-label">Enquiries<\/p>/);
 const careerPage=await admin.get('/admin/pages/careers').expect(200);
 assert.doesNotMatch(careerPage.text.match(/<main[\s\S]*?<\/main>/)?.[0]||'',/\/admin\/content\?type=career/);
 await manager.get('/admin/pages').expect(403);
 const pageForm=await admin.get('/admin/content/new?type=page&page=services').expect(200);assert.doesNotMatch(pageForm.text,/<option value="services"/);
 await admin.get('/admin/content?type=page&page=services').expect(200);
 assert.ok(hub.text.includes('href="/admin/pages/how-we-work"'));
 const workForm=await admin.get('/admin/content/new?type=page&page=how-we-work').expect(200);assert.match(workForm.text,/<option value="how-we-work" selected>/);
 await admin.post('/admin/content/save').type('form').send(await withContentVersion({_csrf:csrfAdmin,type:'page',title:'How We Work test section',body:'Additional client-approved content',page:'how-we-work',status:'draft'})).expect(302);
 const workList=await admin.get('/admin/content?type=page&page=how-we-work').expect(200);assert.match(workList.text,/How We Work test section/);
 const serviceList=await admin.get('/admin/content?type=page&page=services').expect(200);assert.ok(!(serviceList.text.match(/<tbody[\s\S]*?<\/tbody>/)?.[0]||'').includes('How We Work test section'));
 assert.ok(hub.text.includes('href="/admin/pages/shoot-in-uttarakhand"'));
 const uttarakhandForm=await admin.get('/admin/content/new?type=page&page=shoot-in-uttarakhand').expect(200);assert.match(uttarakhandForm.text,/<option value="shoot-in-uttarakhand" selected>/);
 await admin.post('/admin/content/save').type('form').send(await withContentVersion({_csrf:csrfAdmin,type:'page',title:'Shoot in Uttarakhand test section',body:'Additional client-approved Uttarakhand content',page:'shoot-in-uttarakhand',status:'draft'})).expect(302);
 const uttarakhandList=await admin.get('/admin/content?type=page&page=shoot-in-uttarakhand').expect(200);assert.match(uttarakhandList.text,/Shoot in Uttarakhand test section/);assert.ok(!(uttarakhandList.text.match(/<tbody[\s\S]*?<\/tbody>/)?.[0]||'').includes('How We Work test section'));
 for(const page of ['feature-films','short-films','series-ott','documentaries']){
  assert.ok(!hub.text.includes(`href="/admin/pages/${page}"`));
  assert.ok(!pageForm.text.includes(`<option value="${page}"`));
 }
 await admin.post('/admin/content/save').type('form').send(await withContentVersion({_csrf:csrfAdmin,type:'page',title:'Legacy format entry',body:'Legacy',page:'feature-films',publish_action:'published'})).expect(302);
 const hidden=await admin.get('/admin/content?type=page&page=feature-films').expect(200);
 assert.doesNotMatch(hidden.text,/Legacy format entry/);

});

test('Career applications submit privately and are reviewed by enquiry staff',async()=>{
 const career=await rows(db,'INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status,published_at) VALUES("career","Application role","application-role","Summary","Details",?,"published",UTC_TIMESTAMP())',[JSON.stringify({})]);
 const guest=request.agent(app),csrf=(await guest.get('/api/csrf')).body.token;
 const send=()=>guest.post(`/api/careers/${career.insertId}/applications`).set('X-CSRF-Token',csrf).field('name','Test applicant').field('email','applicant@example.test').field('phone','1234567890').field('city','Mumbai').field('experience','Two years').field('message','Test application').field('consent','true');
 const response=await send().attach('attachment',Buffer.from('%PDF-1.4 Test resume'),{filename:'resume.pdf',contentType:'application/pdf'}).expect(201);assert.match(response.body.reference,/APP-/);
 await checkFormEmail(response.body.reference,'applicant@example.test');
 const application=(await rows(db,'SELECT * FROM career_applications WHERE email=?',['applicant@example.test']))[0];
 await guest.get(`/admin/applications/${application.id}/resume`).expect(302);
 await admin.get(`/admin/applications/${application.id}`).expect(200).then(r=>assert.match(r.text,/Test applicant/));
 await manager.get(`/admin/applications/${application.id}/resume`).expect(200).expect('Content-Disposition',/attachment/);
 await manager.post(`/admin/applications/${application.id}`).type('form').send({_csrf:csrfManager,status:'shortlisted'}).expect(302);
 assert.equal((await rows(db,'SELECT status FROM career_applications WHERE id=?',[application.id]))[0].status,'shortlisted');
 const publicSite=await request(app).get('/api/site');assert.ok(!publicSite.text.includes('applicant@example.test'));assert.ok(!publicSite.text.includes(application.resume_filename));
 await send().attach('attachment',Buffer.from('<script>bad</script>'),{filename:'fake.pdf',contentType:'application/pdf'}).expect(422);
 await rows(db,'UPDATE cms_entries SET status="archived" WHERE id=?',[career.insertId]);await send().expect(404);
});
test('Member lists filter roles and detail pages never expose password hashes',async()=>{
 const accounts=await rows(db,'SELECT id,role,name FROM talent_accounts ORDER BY id LIMIT 2');
 for(const role of ['artist','hirer'])await admin.get(`/admin/talent?role=${role}`).expect(200).then(r=>assert.match(r.text,/View/));
 for(const account of accounts)await admin.get(`/admin/talent/${account.id}`).expect(200).then(r=>{assert.ok(r.text.includes(account.name));assert.ok(!r.text.includes('scrypt:'));});
 await manager.get(`/admin/talent/${accounts[0].id}`).expect(403);
});

test('Enhanced admin forms return field errors without saving invalid content',async()=>{
 const form=await admin.get('/admin/content/new?type=news').expect(200);assert.match(form.text,/admin-ui.css/);
 const badTitle=await admin.post('/admin/news/save').set('Accept','application/json').type('form').send(await withContentVersion({_csrf:csrfAdmin,type:'news',title:'',summary:'Keep this summary',body:'Keep my draft body',status:'draft'})).expect(422);
 assert.ok(badTitle.body.fields.title);
 const image=await admin.post('/admin/news/save').set('Accept','application/json').field('_csrf',csrfAdmin).field('type','news').field('title','Failed upload should not save').field('body','Preserved body').field('status','draft').field('banner_alt','Banner').attach('image',Buffer.from('<html>fake</html>'),{filename:'bad.png',contentType:'image/png'}).expect(422);
 assert.ok(image.body.fields.image);assert.equal((await rows(db,'SELECT id FROM cms_entries WHERE title=?',['Failed upload should not save'])).length,0);
 await admin.post('/admin/news/save').set('Accept','application/json').type('form').send(await withContentVersion({_csrf:csrfAdmin,type:'news',title:'Enhanced save',body:'Saved draft',status:'draft'})).expect(302).expect('Location','/admin/content?type=news&saved=1');
});

test('Publishing previews remain private and draft actions do not publish',async()=>{
 await admin.post('/admin/news/save').type('form').send(await withContentVersion({_csrf:csrfAdmin,type:'news',title:'Private preview',body:'<script>not executable</script>',status:'published',publish_action:'draft'})).expect(302);
 const entry=(await rows(db,'SELECT id,status FROM cms_entries WHERE title=?',['Private preview']))[0];assert.equal(entry.status,'draft');
 await request(app).get(`/admin/content/${entry.id}/preview`).expect(302);
 await manager.get(`/admin/content/${entry.id}/preview`).expect(403);
 const preview=await admin.get(`/admin/content/${entry.id}/preview`).expect(200);assert.match(preview.text,/&lt;script&gt;not executable&lt;\/script&gt;/);assert.match(preview.text,/Private publishing preview/);
 assert.ok(!(await request(app).get('/api/site')).body.entries.some(item=>item.id===entry.id));
 const editor=await admin.get(`/admin/content/${entry.id}`).expect(200);assert.match(editor.text,/Preview changes/);assert.match(editor.text,/Save selected status/);
 await admin.post('/admin/news/save').type('form').send(await withContentVersion({_csrf:csrfAdmin,type:'news',id:entry.id,title:'Private preview',status:'draft',publish_action:'published'})).expect(302);
 assert.equal((await rows(db,'SELECT status FROM cms_entries WHERE id=?',[entry.id]))[0].status,'published');
});

test('Dedicated news editor handles banners, previews, and publishing without unrelated fields',async()=>{
 const form=await admin.get('/admin/content/new?type=news').expect(200);assert.ok(form.text.includes('action="/admin/news/save"'));assert.match(form.text,/Upload banner/);assert.match(form.text,/Preview changes/);
 assert.match(form.text,/data-blog-category-picker/);assert.ok(!form.text.includes('select name="category"'));
 for(const name of ['role','location','page','author'])assert.ok(!form.text.includes(`name="${name}"`));
 await admin.post('/admin/news/save').type('form').send(await withContentVersion({_csrf:csrfAdmin,type:'career',title:'Wrong form',status:'draft'})).expect(422);
 const image=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWN4O83kPwgzwBgAYgIK2V6WzBUAAAAASUVORK5CYII=','base64');
 await admin.post('/admin/news/save').field('_csrf',csrfAdmin).field('type','news').field('title','Studio news banner').field('body','News text').field('status','published').field('publish_action','draft').field('banner_alt','News banner description').attach('image',image,{filename:'news-banner.png',contentType:'image/png'}).expect(302);
 const draft=(await rows(db,'SELECT id,slug,image_id,status FROM cms_entries WHERE title=?',['Studio news banner']))[0];assert.equal(draft.status,'draft');assert.ok(draft.image_id);
 assert.ok(!(await request(app).get('/api/site')).body.entries.some(e=>e.id===draft.id));
 const edit=await admin.get(`/admin/content/${draft.id}`).expect(200);assert.match(edit.text,/Edit news post/);assert.match(edit.text,/Current news banner/);
 await admin.post('/admin/news/save').type('form').send(await withContentVersion({_csrf:csrfAdmin,type:'news',id:draft.id,title:'Updated news title',body:'Published news text',image_id:draft.image_id,status:'draft',publish_action:'published'})).expect(302);
 const published=(await request(app).get('/api/site')).body.entries.find(e=>e.id===draft.id);assert.equal(published.slug,draft.slug);assert.equal(published.image_alt,'News banner description');assert.ok(published.image_url);
 await admin.get(`/admin/content/${draft.id}/preview`).expect(200);
 await rows(db,"UPDATE cms_entries SET published_at='2025-12-31 20:00:00' WHERE id=?",[draft.id]);
 await admin.post('/admin/news/save').type('form').send(await withContentVersion({_csrf:csrfAdmin,type:'news',id:draft.id,title:'Updated news title',body:'Edited news text',image_id:draft.image_id,status:'published',publish_action:'published'})).expect(302);
 const [edited]=await rows(db,'SELECT published_at FROM cms_entries WHERE id=?',[draft.id]);
 assert.equal(edited.published_at,'2025-12-31 20:00:00');
 for(const url of [`/admin/content/${draft.id}`,'/admin/content?type=news&q=Updated+news+title']){
  await admin.get(url).expect(200).expect(/Published 1 Jan 2026 · 1:30:00 am IST/i);
 }
 await admin.post('/admin/news/save').set('Accept','application/json').field('_csrf',csrfAdmin).field('type','news').field('title','Invalid news upload').field('status','draft').field('banner_alt','Bad file').attach('image',Buffer.from('fake'),{filename:'fake.png',contentType:'image/png'}).expect(422).then(r=>assert.ok(r.body.fields.image));
});

test('Admin tables sort and paginate filtered records while bulk actions stay permission-checked and atomic',async()=>{
 const ids=[];for(let i=0;i<30;i++){const r=await rows(db,'INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status) VALUES("news",?,?,"","",?,"draft")',[`Table item ${String(i).padStart(2,'0')}`,`table-item-${i}`,JSON.stringify({})]);ids.push(r.insertId);}
 const first=await admin.get('/admin/content?type=news&q=Table%20item&sort=title&dir=asc').expect(200);assert.match(first.text,/Showing 1–25 of 30/);assert.match(first.text,/Table item 00/);assert.ok(!first.text.split('<tbody>')[1].split('</tbody>')[0].includes('Table item 29'));
 const second=await admin.get('/admin/content?type=news&q=Table%20item&sort=title&dir=asc&p=2').expect(200);assert.match(second.text,/Table item 29/);assert.match(second.text,/Showing 26–30 of 30/);
 const descending=await admin.get('/admin/content?type=news&q=Table%20item&sort=title&dir=desc&per_page=50').expect(200);assert.match(descending.text,/Showing 1–30 of 30/);const sortedBody=descending.text.split('<tbody>')[1].split('</tbody>')[0];assert.ok(sortedBody.indexOf('Table item 29')<sortedBody.indexOf('Table item 00'));
 await admin.get('/admin/content?sort=title%3BDROP%20TABLE%20cms_entries&dir=unsafe&per_page=999').expect(200);
 await manager.post('/admin/tables/content/bulk').type('form').send({_csrf:csrfManager,ids:[ids[0]],status:'archived'}).expect(403);
 await admin.post('/admin/tables/content/bulk').type('form').send({ids:[ids[0]],status:'archived'}).expect(403);
 await admin.post('/admin/tables/content/bulk').type('form').send({_csrf:csrfAdmin,ids:[ids[0],999999999],status:'archived'}).expect(422);
 assert.equal((await rows(db,'SELECT status FROM cms_entries WHERE id=?',[ids[0]]))[0].status,'draft');
 await admin.post('/admin/tables/content/bulk').type('form').send({_csrf:csrfAdmin,ids:ids.slice(0,2),status:'archived',return_to:'/admin/content?type=news&q=Table%20item'}).expect(302);
 assert.equal((await rows(db,'SELECT COUNT(*) AS total FROM cms_entries WHERE id IN (?,?) AND status="archived"',ids.slice(0,2)))[0].total,2);
 await admin.post('/admin/tables/content/bulk').type('form').send({_csrf:csrfAdmin,ids:[ids[2]],status:'published'}).expect(422);
 await admin.post('/admin/tables/content/bulk').type('form').send({_csrf:csrfAdmin,ids:[ids[2]],status:'draft',return_to:'https://example.com/'}).expect(422);
 const application=(await rows(db,'SELECT id FROM career_applications LIMIT 1'))[0];await manager.post('/admin/tables/applications/bulk').type('form').send({_csrf:csrfManager,ids:[application.id],status:'reviewing'}).expect(302);
 const enquiryInsert=await rows(db,'INSERT INTO cms_enquiries(category,name,email,subject,message,consent_at,consent_version) VALUES("general","Bulk enquiry","bulk@example.test","Bulk test","Test message",UTC_TIMESTAMP(),"test")');const enquiry={id:enquiryInsert.insertId};await manager.post('/admin/tables/enquiries/bulk').type('form').send({_csrf:csrfManager,ids:[enquiry.id],status:'closed'}).expect(302);
 const member=(await rows(db,'SELECT id FROM talent_accounts LIMIT 1'))[0];await admin.post('/admin/tables/members/bulk').type('form').send({_csrf:csrfAdmin,ids:[member.id],status:'approved'}).expect(422);
 await admin.post('/admin/tables/members/bulk').type('form').send({_csrf:csrfAdmin,ids:[member.id],status:'pending'}).expect(302);
 for(const url of ['/admin/enquiries?sort=name&dir=asc','/admin/applications?sort=opportunity&dir=asc','/admin/talent?sort=name&dir=asc'])await admin.get(url).expect(200);
});

test('Recruitment notes, history and PDF previews stay private and record status changes',async()=>{
 const application=(await rows(db,'SELECT * FROM career_applications LIMIT 1'))[0];
 await manager.post(`/admin/applications/${application.id}`).type('form').send({_csrf:csrfManager,status:'shortlisted',note:'<script>Private interview feedback</script>'}).expect(302);
 assert.equal((await rows(db,'SELECT note FROM career_application_notes WHERE application_id=?',[application.id]))[0].note,'<script>Private interview feedback</script>');
 let history=await rows(db,'SELECT * FROM career_application_history WHERE application_id=? ORDER BY id DESC',[application.id]);assert.equal(history[0].to_status,'shortlisted');
 const count=history.length;await manager.post(`/admin/applications/${application.id}`).type('form').send({_csrf:csrfManager,status:'shortlisted',note:'Second note'}).expect(302);
 assert.equal((await rows(db,'SELECT id FROM career_application_history WHERE application_id=?',[application.id])).length,count);
 const page=await admin.get(`/admin/applications/${application.id}`).expect(200);assert.match(page.text,/&lt;script&gt;Private interview feedback&lt;\/script&gt;/);assert.match(page.text,/Applicant history/);
 await request(app).get(`/admin/applications/${application.id}/resume/preview`).expect(302);
 await manager.get(`/admin/applications/${application.id}/resume/preview`).expect(200).expect('Content-Type',/application\/pdf/).expect('Content-Disposition',/inline/).expect('X-Frame-Options','SAMEORIGIN').expect('Cache-Control','private, no-store');
 const site=await request(app).get('/api/site');assert.ok(!site.text.includes('Private interview feedback'));
 await manager.post('/admin/tables/applications/bulk').type('form').send({_csrf:csrfManager,ids:[application.id],status:'reviewing'}).expect(302);
 history=await rows(db,'SELECT * FROM career_application_history WHERE application_id=? ORDER BY id DESC',[application.id]);assert.equal(history[0].from_status,'shortlisted');assert.equal(history[0].to_status,'reviewing');
});

test('Contact, map and footer settings are editable, validated and publicly available',async()=>{
 const data={_csrf:csrfAdmin,contact_email:'studio@example.test',contact_phone:'+91 12345 67890',contact_address:'Studio building\nMumbai',contact_note:'',map_location:'Mumbai studio address',map_caption:'Visit our studio',footer_kicker:'WORK WITH US',footer_title:'Make your',footer_accent:'next film.',footer_description:'A studio conversation.\nA shared starting point.',footer_cta_label:'Get in touch',footer_copyright:'Kemsor Studios',footer_social_label:'Connect',privacy_notice:'Enquiry privacy notice',consent_version:'test-v1',enquiries_enabled:'on'};
 await admin.post('/admin/settings').type('form').send(data).expect(302);
 const site=(await request(app).get('/api/site')).body;assert.equal(site.settings.contact_email,data.contact_email);assert.equal(site.settings.contact_address,data.contact_address);assert.equal(site.settings.map_location,data.map_location);assert.equal(site.settings.footer_title,data.footer_title);assert.equal(site.settings.contact_note,'');
 const form=await admin.get('/admin/settings').expect(200);assert.match(form.text,/Footer content/);assert.match(form.text,/Location map/);
 await manager.post('/admin/settings').type('form').send({...data,_csrf:csrfManager}).expect(403);
 await admin.post('/admin/settings').set('Accept','application/json').type('form').send({...data,contact_email:'invalid'}).expect(422).then(r=>assert.ok(r.body.fields.contact_email));
 await admin.post('/admin/settings').type('form').send({...data,contact_phone:'<script>'}).expect(422);
 assert.equal((await request(app).get('/api/site')).body.settings.contact_phone,data.contact_phone);
 await admin.post('/admin/settings').type('form').send({...data,map_location:''}).expect(302);assert.equal((await request(app).get('/api/site')).body.settings.map_location,'');
});

 test('Notification history persists and category preferences are private to each account',async()=>{
 const result=await rows(db,'INSERT INTO cms_enquiries(category,name,email,subject,message,consent_at,consent_version) VALUES("general","History test","history@example.test","History enquiry","Test only",UTC_TIMESTAMP(),"test")');
 const key=`enquiry:${result.insertId}`;
 let feed=(await manager.get('/admin/notifications.json').expect(200)).body;
 assert.equal(feed.items.find(item=>item.key===key).active,true);
 await manager.post('/admin/notifications/preferences').type('form').send({_csrf:csrfManager,pref_application:'on',pref_talent:'on'}).expect(302);
 feed=(await manager.get('/admin/notifications.json')).body;
 assert.ok(!feed.items.some(item=>item.key===key));
 assert.ok((await admin.get('/admin/notifications.json')).body.items.some(item=>item.key===key));
 await rows(db,'UPDATE cms_enquiries SET status="closed" WHERE id=?',[result.insertId]);
 const history=await manager.get('/admin/notifications?view=history&kind=enquiry').expect(200);
 assert.match(history.text,/History enquiry/);assert.match(history.text,/Completed/);
 await manager.post('/admin/notifications/preferences').type('form').send({_csrf:csrfManager,pref_enquiry:'on',pref_application:'on'}).expect(302);
 const item=(await manager.get('/admin/notifications.json')).body.items.find(item=>item.key===key);
 assert.equal(item.active,false);assert.equal(item.read,true);
 const prefs=await rows(db,'SELECT category FROM cms_notification_preferences WHERE user_id=(SELECT id FROM cms_users WHERE email=?)',['manager@example.test']);
 assert.ok(!prefs.some(item=>item.category==='talent'));
 });

test('Image library searches, filters, previews and protects referenced images',async()=>{
 const image=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWN4O83kPwgzwBgAYgIK2V6WzBUAAAAASUVORK5CYII=','base64');
 await admin.post('/admin/media').field('_csrf',csrfAdmin).field('alt','Library unique description').attach('image',image,{filename:'library-unique.png',contentType:'image/png'}).expect(302);
 const media=(await rows(db,'SELECT * FROM cms_media WHERE original_name="library-unique.png"'))[0];
 const page=await admin.get('/admin/media?q=Library%20unique&format=image%2Fwebp&usage=unused').expect(200);assert.match(page.text,/library-unique.png/);assert.match(page.text,/data-image-preview/);
 const absent=await admin.get('/admin/media?q=Library%20unique&format=image%2Fjpeg').expect(200);assert.ok(!absent.text.includes('library-unique.png'));
 await manager.post(`/admin/media/${media.id}/delete`).type('form').send({_csrf:csrfManager}).expect(403);
 await admin.post(`/admin/media/${media.id}/delete`).type('form').send({}).expect(403);
 const entry=await rows(db,'INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status,image_id) VALUES("news","Library reference","library-reference","","",?,"draft",?)',['{}',media.id]);
 await admin.post(`/admin/media/${media.id}/delete`).type('form').send({_csrf:csrfAdmin}).expect(409);
 const used=await admin.get('/admin/media?q=Library%20unique&usage=used').expect(200);assert.match(used.text,/In use/);assert.ok(!used.text.includes(`/admin/media/${media.id}/delete`));
 const editorPage=await admin.get(`/admin/content/${entry.insertId}`).expect(200);assert.match(editorPage.text,/data-library-banner/);assert.match(editorPage.text,/data-selected-preview/);
 await rows(db,'DELETE FROM cms_entries WHERE id=?',[entry.insertId]);
 await admin.post(`/admin/media/${media.id}/delete`).type('form').send({_csrf:csrfAdmin}).expect(302);
 assert.equal((await rows(db,'SELECT id FROM cms_media WHERE id=?',[media.id])).length,0);
 await request(app).get(`/media/${media.id}`).expect(404);
});

test('Receipt delivery retries SMTP failures without losing the saved submission',async()=>{
 const {saveWithReceipt,deliverReceipt}=await import('../src/mail.js');
 await rows(db,'DELETE FROM cms_email_outbox');
 const ref=await saveWithReceipt(db,'enquiry','Queue Test','queue@example.test',async()=>({insertId:999999}));
 await assert.rejects(()=>saveWithReceipt(db,'enquiry','Queue Test','queue@example.test',async()=>({insertId:999999})));
 assert.equal((await rows(db,'SELECT COUNT(*) AS total FROM cms_email_outbox'))[0].total,1);
 await deliverReceipt(db,{sendMail:async()=>{throw Object.assign(new Error('Synthetic SMTP outage contains a secret'),{code:'EAUTH',responseCode:535});}},'sender@example.test');
 let mail=(await rows(db,'SELECT * FROM cms_email_outbox WHERE receipt_key=?',[ref]))[0];
 assert.equal(mail.status,'pending');assert.equal(mail.attempts,1);assert.match(mail.last_error,/EAUTH \(535\)/);assert(!mail.last_error.includes('secret'));
 await rows(db,'UPDATE cms_email_outbox SET available_at=UTC_TIMESTAMP() WHERE id=?',[mail.id]);
 const sent=[];
 await deliverReceipt(db,{sendMail:async message=>{sent.push(message);return {messageId:'test-gateway-receipt-123'};}},'sender@example.test');
 mail=(await rows(db,'SELECT * FROM cms_email_outbox WHERE id=?',[mail.id]))[0];
 assert.equal(mail.status,'sent');assert.equal(mail.last_error,null);assert.equal(mail.provider_message_id,'test-gateway-receipt-123');assert.equal(sent.length,1);assert.equal(sent[0].to,'queue@example.test');
 assert.equal(await deliverReceipt(db,{sendMail:async()=>assert.fail('Already sent')},'sender@example.test'),false);
});

test('Email diagnostics and retries are admin-only, CSRF protected and keep secrets private',async()=>{
 await rows(db,'INSERT INTO cms_users(name,email,password_hash,role) VALUES(?,?,?,?)',['Email test editor','email-editor@test.local',await hashPassword('A-secure-test-password'),'editor']);
 const [limited,limitedCsrf]=await login('email-editor');
 await request(app).get('/admin/email').expect(302);
 await limited.get('/admin/email').expect(403);await manager.get('/admin/email').expect(403);
 await admin.post('/admin/email/verify').expect(403);
 const verification=await admin.post('/admin/email/verify').set('Accept','application/json').send({_csrf:csrfAdmin}).expect(200);
 assert.equal(verification.body.redirect,'/admin/email');
 const page=await admin.get('/admin/email').expect(200);
 assert.match(page.text,/connection and authentication succeeded/);assert.match(page.text,/test-gateway-receipt-123/);assert.match(page.text,/queue@example.test/);assert(!page.text.includes('synthetic-secret'));
 await limited.post('/admin/email/verify-relay').send({_csrf:limitedCsrf}).expect(403);
 await admin.post('/admin/email/verify-relay').expect(403);
 const countBefore=(await rows(db,'SELECT COUNT(*) AS total FROM cms_email_outbox'))[0].total;
 await admin.post('/admin/email/verify-relay').set('Accept','application/json').send({_csrf:csrfAdmin}).expect(200);
 const relayPage=await admin.get('/admin/email').expect(200);
 assert.match(relayPage.text,/Support relay test/);assert.match(relayPage.text,/localhost:25 SMTP relay is reachable/);
 assert.match(relayPage.text,/SMTP delivery is enabled/);
 assert.equal((await rows(db,'SELECT COUNT(*) AS total FROM cms_email_outbox'))[0].total,countBefore);
 const mail=(await rows(db,'SELECT id FROM cms_email_outbox ORDER BY id DESC LIMIT 1'))[0];
 await admin.post(`/admin/email/${mail.id}/retry`).send({_csrf:csrfAdmin}).expect(422);
 await rows(db,"UPDATE cms_email_outbox SET status='failed',attempts=5 WHERE id=?",[mail.id]);
 await limited.post(`/admin/email/${mail.id}/retry`).send({_csrf:limitedCsrf}).expect(403);
 await admin.post(`/admin/email/${mail.id}/retry`).send({_csrf:csrfAdmin}).expect(303);
 assert.equal((await rows(db,'SELECT status FROM cms_email_outbox WHERE id=?',[mail.id]))[0].status,'pending');
 const publicFeed=await request(app).get('/api/site');assert(!JSON.stringify(publicFeed.body).includes('synthetic-secret'));assert.equal(publicFeed.body.deliveries,undefined);
});

test('Hosted admin recovery is single-use, revokes sessions and rejects non-admin targets',async()=>{
 await rows(db,'INSERT INTO cms_users(name,email,password_hash,role) VALUES(?,?,?,?)',['Recovery test admin','admin-recovery@test.local',await hashPassword('A-secure-test-password'),'admin']);
 const [admin]=await login('admin-recovery');
 assert.equal(await recoverAdmin(db,{}),false);
 await assert.rejects(recoverAdmin(db,{ADMIN_RESET_EMAIL:'admin-recovery@test.local'}),/requires/);
 const env={ADMIN_RESET_EMAIL:'manager@test.local',ADMIN_RESET_PASSWORD:'Recovery-test-password-2026',ADMIN_RESET_ID:'test_recovery_request_0001'};
 await assert.rejects(recoverAdmin(db,env),/administrator/);
 await assert.rejects(recoverAdmin(db,{...env,ADMIN_RESET_EMAIL:'admin-recovery@test.local',ADMIN_RESET_PASSWORD:'short'}),/16–128/);
 await admin.get('/admin').expect(200);
 assert.equal(await recoverAdmin(db,{...env,ADMIN_RESET_EMAIL:'admin-recovery@test.local'}),true);
 await admin.get('/admin').expect(302);
 const recovered=request.agent(app),token=(await recovered.get('/api/csrf')).body.token;
 await recovered.post('/admin/login').type('form').send({_csrf:token,email:'admin-recovery@test.local',password:env.ADMIN_RESET_PASSWORD}).expect(302);
 const original=(await rows(db,'SELECT password_hash FROM cms_users WHERE email="admin-recovery@test.local"'))[0].password_hash;
 assert.equal(await recoverAdmin(db,{...env,ADMIN_RESET_EMAIL:'admin-recovery@test.local',ADMIN_RESET_PASSWORD:'Different-test-password-2026'}),false);
 assert.equal((await rows(db,'SELECT password_hash FROM cms_users WHERE email="admin-recovery@test.local"'))[0].password_hash,original);
 const log=await rows(db,'SELECT * FROM cms_audit WHERE action="recover_password"');assert.equal(log.length,1);
});

test('Deployment recovery migration targets only the existing active bootstrap administrator',async()=>{
 const original=await hashPassword('Original-migration-password');
 const result=await rows(db,'INSERT INTO cms_users(name,email,password_hash,role) VALUES("Recovery admin","admin@kemsor.local",?,"admin")',[original]);
 const other=(await rows(db,'SELECT password_hash FROM cms_users WHERE email="admin@test.local"'))[0].password_hash;
 await rows(db,'INSERT INTO cms_sessions(id,data,expires_at) VALUES(?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 1 HOUR))',['a'.repeat(64),JSON.stringify({userId:result.insertId})]);
 const sql=await readFile(new URL('../migrations/008_admin_recovery.sql',import.meta.url),'utf8');
 for(const statement of sql.split(';').map(s=>s.trim()).filter(Boolean))await db.query(statement);
 const updated=(await rows(db,'SELECT password_hash FROM cms_users WHERE id=?',[result.insertId]))[0].password_hash;
 assert.notEqual(updated,original);assert.match(updated,/^scrypt:/);
 assert.equal((await rows(db,'SELECT password_hash FROM cms_users WHERE email="admin@test.local"'))[0].password_hash,other);
 assert.equal((await rows(db,'SELECT id FROM cms_sessions WHERE id=?',['a'.repeat(64)])).length,0);
});

test('MySQL JSON string settings are decoded once, including empty strings and booleans',async()=>{
 const pool=createPool({host:'127.0.0.1'});
 assert.equal(pool.pool.config.connectionConfig.jsonStrings,true);await pool.end();
 const fake={execute:async()=>[[{name:'facebook',value:'""'},{name:'contact_note',value:'"Sample details"'},{name:'enquiries_enabled',value:'false'}]]};
 const config=await settings(fake);assert.equal(config.facebook,'');assert.equal(config.contact_note,'Sample details');assert.equal(config.enquiries_enabled,false);
});

test('Staff sign in with a password and old MFA links return to login',async()=>{
 await rows(db,'INSERT INTO cms_users(name,email,password_hash,role) VALUES(?,?,?,?)',['Password login','password-login@test.local',await hashPassword('A-secure-test-password'),'editor']);
 const guest=request.agent(app);
 await guest.get('/admin/mfa').expect(302).expect('Location','/admin/login');
 const csrf=(await guest.get('/api/csrf')).body.token;
 await guest.post('/admin/login').type('form').send({_csrf:csrf,email:'password-login@test.local',password:'wrong'}).expect(401);
 await guest.get('/admin').expect(302).expect('Location','/admin/login');
 await guest.post('/admin/login').type('form').send({_csrf:csrf,email:'password-login@test.local',password:'A-secure-test-password'}).expect(302).expect('Location','/admin');
 await guest.get('/admin').expect(200);
 await guest.get('/admin/mfa').expect(302).expect('Location','/admin');
});

test('Production drafts stay private and approved production stages and press resources publish',async()=>{
 await rows(db,'INSERT INTO cms_users(name,email,password_hash,role) VALUES(?,?,?,?)',['Publishing editor','publishing-editor@test.local',await hashPassword('A-secure-test-password'),'editor']);
 const [editor,csrfEditor]=await login('publishing-editor');
 for(const type of ['production','press_asset'])await editor.get(`/admin/content/new?type=${type}`).expect(200);
 const project={_csrf:csrfEditor,type:'production',title:'Synthetic project',summary:'Test announcement',body:'Test only',status:'draft',production_stage:'in_development',format:'Feature film',language:'English'};
 await editor.post('/admin/content/save').type('form').send(await withContentVersion({...project,production_stage:'invalid'})).expect(422);
 await editor.post('/admin/content/save').type('form').send(await withContentVersion(project)).expect(302);
 const row=(await rows(db,'SELECT id FROM cms_entries WHERE type="production" AND title="Synthetic project"'))[0];
 assert.ok(!(await request(app).get('/api/site')).body.entries.some(entry=>entry.id===row.id));
 await editor.post('/admin/content/save').type('form').send(await withContentVersion({...project,id:row.id,status:'published'})).expect(302);
 const published=(await request(app).get('/api/site')).body.entries.find(entry=>entry.id===row.id);assert.equal(published.metadata.production_stage,'in_development');
 const asset={_csrf:csrfEditor,type:'press_asset',title:'Synthetic press profile',status:'published',asset_url:'javascript:alert(1)',usage:'Editorial use only'};
 await editor.post('/admin/content/save').type('form').send(await withContentVersion(asset)).expect(422);
 await editor.post('/admin/content/save').type('form').send(await withContentVersion({...asset,asset_url:'https://example.test/profile.pdf'})).expect(302);
 assert.ok((await request(app).get('/api/site')).body.entries.some(entry=>entry.type==='press_asset'&&entry.metadata.usage==='Editorial use only'));
});

test('Extended follow-up tracks statuses, assignments, priority and exports only to staff',async()=>{
 const created=await rows(db,'INSERT INTO cms_enquiries(category,name,email,subject,message,consent_at,consent_version) VALUES(?,?,?,?,?,UTC_TIMESTAMP(),?)',['financing','=Synthetic','followup@example.test','Workflow test','Test only','test-v1']);
 const id=created.insertId,user=(await rows(db,'SELECT id FROM cms_users WHERE email=?',['enquiry_manager@test.local']))[0];
 await manager.post(`/admin/enquiries/${id}`).type('form').send({_csrf:csrfManager,status:'assigned'}).expect(422);
 for(const status of ['assigned','information_required','meeting_scheduled','qualified','converted','closed'])await manager.post(`/admin/enquiries/${id}`).type('form').send({_csrf:csrfManager,status,assigned_to:user.id,priority:'high',tags:'Test pipeline',source:'partner-page',follow_up_at:'2026-11-02T10:30',note:'Synthetic follow-up'}).expect(302);
 const enquiry=(await rows(db,'SELECT * FROM cms_enquiries WHERE id=?',[id]))[0];assert.equal(enquiry.priority,'high');assert.equal(enquiry.follow_up_at,'2026-11-02 10:30:00');
 assert.equal((await rows(db,'SELECT COUNT(*) AS total FROM cms_enquiry_history WHERE enquiry_id=?',[id]))[0].total,6);
 await editor.get('/admin/enquiries/export.csv').expect(403);await request(app).get('/admin/enquiries/export.csv').expect(302);
 const csv=await manager.get('/admin/enquiries/export.csv?section=partnerships&category=financing&q=Test%20pipeline').expect(200);assert.match(csv.text,/'=Synthetic/);assert.match(csv.text,/partner-page/);
});

test('Admin accepts large original images and serves smaller, optimized WebP images',async()=>{
 await rows(db,'INSERT INTO cms_users(name,email,password_hash,role) VALUES(?,?,?,?)',['Upload admin','upload-admin@test.local',await hashPassword('A-secure-test-password'),'admin']);
 const [admin,csrfAdmin]=await login('upload-admin');
 const {default:sharp}=await import('sharp');const {randomBytes}=await import('node:crypto');
 const original=await sharp(randomBytes(2700*900*3),{raw:{width:2700,height:900,channels:3}}).png().toBuffer();assert.ok(original.length>5*1024*1024);
 await admin.post('/admin/media').field('_csrf',csrfAdmin).field('alt','Large source photo').attach('image',original,{filename:'large-photo.png',contentType:'image/png'}).expect(302);
 const saved=(await rows(db,'SELECT * FROM cms_media WHERE original_name="large-photo.png"'))[0];assert.equal(saved.mime,'image/webp');assert.ok(saved.size<original.length);
 const response=await request(app).get(`/media/${saved.id}`).expect(200),metadata=await sharp(response.body).metadata();assert.equal(metadata.width,2400);assert.equal(metadata.height,800);
});

test('CMS reports filter aggregate totals and keep personal data out of HTML and CSV',async()=>{
 await rows(db,'INSERT INTO cms_enquiries(category,name,email,subject,message,status,consent_at,consent_version,created_at) VALUES(?,?,?,?,?,?,UTC_TIMESTAMP(),?,?)',['brand','=Report','report@example.test','Report fixture','Synthetic only','qualified','test','2026-10-02 23:59:59']);
 await rows(db,'INSERT INTO cms_enquiries(category,name,email,subject,message,status,consent_at,consent_version,created_at) VALUES(?,?,?,?,?,?,UTC_TIMESTAMP(),?,?)',['brand','Outside range','outside@example.test','Report fixture','Synthetic only','qualified','test','2026-10-03 00:00:00']);
 const query='type=enquiries&from=2026-10-02&to=2026-10-02&category=brand&status=qualified&period=day&q=report%40example.test';
 const page=await manager.get(`/admin/reports?${query}`).expect(200);
 assert.match(page.text,/<strong>1<\/strong>/);
 assert.match(page.text,/Activity by day/);
 assert.match(page.text,/Download CSV/);
 const csv=await manager.get(`/admin/reports/download.csv?${query}`).expect(200).expect('Content-Type',/text\/csv/);
 assert.match(csv.text,/"2026-10-02","1"/);
 for(const response of [page,csv])assert.doesNotMatch(response.text,/report@example[.]test|outside@example[.]test|Report fixture|Synthetic only|=Report/);
 await request(app).get('/admin/reports').expect(302);await manager.get('/admin/reports?type=activity').expect(403);await manager.get('/admin/reports?type=content').expect(403);
 await rows(db,'INSERT INTO cms_users(name,email,password_hash,role) VALUES(?,?,?,?)',['Report editor','report-editor@test.local',await hashPassword('A-secure-test-password'),'editor']);const [reportEditor]=await login('report-editor');
 await reportEditor.get('/admin/reports?type=content').expect(200);await reportEditor.get('/admin/reports/download.csv?type=enquiries').expect(403);
 await manager.get('/admin/reports?from=2026-02-31').expect(422);await manager.get('/admin/reports?type=unknown').expect(403);
 const [reportAdmin]=await login('upload-admin');await reportAdmin.get('/admin/reports?type=activity').expect(200);
});

test('Operations dashboard and retention holds are administrator-only and CSRF-protected',async()=>{
 await rows(db,'INSERT INTO cms_users(name,email,password_hash,role) VALUES(?,?,?,?)',['Operations admin','operations-admin@test.local',await hashPassword('A-secure-test-password'),'admin']);
 const [admin,csrfAdmin]=await login('operations-admin'),[manager,csrfManager]=await login('enquiry_manager');
 await manager.get('/admin/operations').expect(403);
 await admin.get('/admin/operations').expect(200).then(response=>{
  assert.match(response.text,/Automatic deletion/);
  assert.match(response.text,/Backup and restore history/);
  assert.match(response.text,/Application and private files/);
 });
 const id=(await rows(db,'INSERT INTO cms_enquiries(category,name,email,subject,message,consent_at,consent_version) VALUES("general","Retention hold test","hold@example.test","Test","Synthetic",UTC_TIMESTAMP(),"test")')).insertId;
 await admin.post(`/admin/operations/enquiry/${id}/hold`).type('form').send({retention_hold:'true'}).expect(403);
 await manager.post(`/admin/operations/enquiry/${id}/hold`).type('form').send({_csrf:csrfManager,retention_hold:'true'}).expect(403);
 await admin.post(`/admin/operations/enquiry/${id}/hold`).type('form').send({_csrf:csrfAdmin,retention_hold:'true'}).expect(302);
 await admin.post(`/admin/enquiries/${id}/delete`).type('form').send({_csrf:csrfAdmin}).expect(409);
 await admin.post(`/admin/operations/enquiry/${id}/hold`).type('form').send({_csrf:csrfAdmin,retention_hold:'false'}).expect(302);
 await admin.post(`/admin/enquiries/${id}/delete`).type('form').send({_csrf:csrfAdmin}).expect(302);
});

test('Retention previews are non-destructive; apply excludes held and active records and erases related data',async()=>{
 const {retentionPolicy,runRetention,processFileDeletions}=await import('../src/retention.js');
 const {mkdtemp,mkdir,writeFile,stat,rm}=await import('node:fs/promises');
 const {tmpdir}=await import('node:os');const path=await import('node:path');
 const root=await mkdtemp(path.join(tmpdir(),'kemsor-retention-'));
 try {
  await mkdir(path.join(root,'uploads'));await mkdir(path.join(root,'career-resumes'));
  const insert=async(status,hold=0)=>{
   const id=(await rows(db,'INSERT INTO cms_enquiries(category,name,email,subject,message,status,retention_hold,consent_at,consent_version,attachment_filename) VALUES("general","Synthetic retention","retention@example.test","Synthetic","Test",?,?,UTC_TIMESTAMP(),"test","retention-only-test.pdf")',[status,hold])).insertId;
   await rows(db,'UPDATE cms_enquiries SET updated_at=DATE_SUB(UTC_TIMESTAMP(),INTERVAL 400 DAY) WHERE id=?',[id]);return id;
  };
  const closed=await insert('closed'),held=await insert('closed',1),active=await insert('in_review');
  await rows(db,'INSERT INTO cms_enquiry_notes(enquiry_id,note) VALUES(?,"Synthetic private note")',[closed]);
  const receipt=`KEM-${String(closed).padStart(6,'0')}`;
  await rows(db,'INSERT INTO cms_email_outbox(receipt_key,recipient,subject,body,status) VALUES(?,"retention@example.test","Synthetic","Synthetic","sent")',[receipt]);
  await writeFile(path.join(root,'uploads/retention-only-test.pdf'),'synthetic');
  const policy=retentionPolicy({RETENTION_ENABLED:'true',RETENTION_POLICY_VERSION:'synthetic-approved-policy',RETENTION_ENQUIRY_DAYS:'365',RETENTION_APPLICATION_DAYS:'365'});
  const preview=await runRetention(db,policy);
  assert.ok(preview.candidates.enquiry>=1);assert.equal((await rows(db,'SELECT id FROM cms_enquiries WHERE id=?',[closed])).length,1);
  await assert.rejects(runRetention(db,{...policy,enabled:false},{apply:true}));
  const result=await runRetention(db,policy,{apply:true});assert.ok(result.deleted.enquiry>=1);
  assert.equal((await rows(db,'SELECT id FROM cms_enquiries WHERE id=?',[closed])).length,0);
  assert.equal((await rows(db,'SELECT id FROM cms_enquiry_notes WHERE enquiry_id=?',[closed])).length,0);
  assert.equal((await rows(db,'SELECT id FROM cms_email_outbox WHERE receipt_key=?',[receipt])).length,0);
  assert.equal((await rows(db,'SELECT id FROM cms_enquiries WHERE id IN (?,?)',[held,active])).length,2);
  assert.equal((await rows(db,'SELECT id FROM cms_data_deletions WHERE resource="enquiry" AND source_id=?',[closed])).length,1);
  await processFileDeletions(db,root);await assert.rejects(stat(path.join(root,'uploads/retention-only-test.pdf')));
  const application=(await rows(db,'INSERT INTO career_applications(career_title,name,email,phone,message,resume_filename,resume_name,status,consent_version,consent_at) VALUES("Synthetic","Synthetic","resume@example.test","123","Test","retention-only-test.pdf","test.pdf","rejected","test",UTC_TIMESTAMP())')).insertId;
  await rows(db,'UPDATE career_applications SET updated_at=DATE_SUB(UTC_TIMESTAMP(),INTERVAL 400 DAY) WHERE id=?',[application]);
  await rows(db,'INSERT INTO career_application_notes(application_id,note) VALUES(?,"Synthetic note")',[application]);
  await writeFile(path.join(root,'career-resumes/retention-only-test.pdf'),'synthetic');
  const applications=await runRetention(db,policy,{apply:true});assert.equal(applications.deleted.application,1);
  await processFileDeletions(db,root);await assert.rejects(stat(path.join(root,'career-resumes/retention-only-test.pdf')));
  assert.equal((await rows(db,'SELECT id FROM career_application_notes WHERE application_id=?',[application])).length,0);
 } finally {await rm(root,{recursive:true,force:true});}
});

test('Housekeeping removes expired state, preserves live sessions and retries queued files',async()=>{
 const [admin]=await login('upload-admin');
 const {housekeeping,operation}=await import('../src/operations.js');
 await rows(db,'INSERT INTO cms_sessions(id,data,expires_at) VALUES(?,"{}",DATE_SUB(UTC_TIMESTAMP(),INTERVAL 1 DAY))',['e'.repeat(64)]);
 await rows(db,'INSERT INTO cms_rate_limits(id,attempts,expires_at) VALUES(?,1,DATE_SUB(UTC_TIMESTAMP(),INTERVAL 1 DAY))',['f'.repeat(64)]);
 const result=await operation(db,'housekeeping-test',()=>housekeeping(db));
 assert.ok(result.expiredSessions>=1);assert.ok(result.expiredRateLimits>=1);
 await admin.get('/admin').expect(200);
 assert.equal((await rows(db,'SELECT status FROM cms_operations_runs WHERE job="housekeeping-test" ORDER BY id DESC LIMIT 1'))[0].status,'success');
 const connection=await db.getConnection();
 try {
  await rows(connection,'SELECT GET_LOCK("kemsor-operations",0)');
  const skipped=await operation(db,'housekeeping-test',async()=>{throw new Error('Must not run concurrently');});
  assert.equal(skipped.skipped,'another-operation-is-running');
 } finally {await rows(connection,'SELECT RELEASE_LOCK("kemsor-operations")');connection.release();}
});

test('A real encrypted database backup passes a disposable MySQL recovery drill',async context=>{
 const {existsSync}=await import('node:fs');
 const dump=process.env.MYSQLDUMP_BIN||'/Applications/XAMPP/xamppfiles/bin/mysqldump';
 const mysql=process.env.MYSQL_BIN||'/Applications/XAMPP/xamppfiles/bin/mysql';
 if(!existsSync(dump)||!existsSync(mysql)){context.skip('Configure MYSQLDUMP_BIN and MYSQL_BIN to run the database recovery drill');return;}
 const {createBackup}=await import('../src/backup.js');
 const {mkdtemp,rm}=await import('node:fs/promises');
 const {tmpdir}=await import('node:os');const path=await import('node:path');
 const {randomBytes}=await import('node:crypto');
 const {promisify}=await import('node:util');const {execFile}=await import('node:child_process');
 const directory=await mkdtemp(path.join(tmpdir(),'kemsor-real-backup-'));
 const env={...process.env,DB_NAME:database,DB_USER:options.user,DB_PASSWORD:options.password,DB_BACKUP_USER:options.user,DB_BACKUP_PASSWORD:options.password,MYSQLDUMP_BIN:dump,MYSQL_BIN:mysql,BACKUP_DIR:directory,BACKUP_REMOTE_HOST:'',BACKUP_REMOTE_DIR:'',BACKUP_ENCRYPTION_KEY:randomBytes(32).toString('base64')};
 try {
  const restoredId=(await rows(db,'INSERT INTO cms_enquiries(category,name,email,subject,message,consent_at,consent_version) VALUES("general","Recovery erasure","recover@example.test","Synthetic","Synthetic",UTC_TIMESTAMP(),"test")')).insertId;
  const backup=await createBackup(db,{env});assert.ok(backup.bytes>100);
  const {deletePersonalRecord}=await import('../src/retention.js');
  await deletePersonalRecord(db,'enquiry',restoredId);

  const {stdout}=await promisify(execFile)(process.execPath,[new URL('../src/operations-cli.js',import.meta.url).pathname,'drill',path.join(directory,backup.archive)],{env,timeout:60000});
  const result=JSON.parse(stdout);assert.equal(result.verified,true);assert.equal(result.disposableDatabaseRemoved,true);assert.equal(result.deletionsReapplied,1);assert.ok(result.tableCount>10);
  assert.ok((await rows(db,'SELECT COUNT(*) AS total FROM cms_users'))[0].total>0);
 }finally{await rm(directory,{recursive:true,force:true});}
});

test('Legal management preserves original policy, isolates drafts, publishes pages and restores revisions safely',async()=>{
 const {seedManagedContent}=await import('../src/managed-content.js');
 const [admin,csrf]=await login('upload-admin'),[editor,editorCsrf]=await login('publishing-editor');
 await seedManagedContent(db);
 const original=(await rows(db,'SELECT * FROM cms_managed_content WHERE kind="legal" AND slug="privacy-policy"'))[0];
 const policy=JSON.parse(original.published);
 const supplied=JSON.parse(await readFile(new URL('../../rain-temp/src/pages/privacy-policy-content.json',import.meta.url),'utf8'));
 assert.deepEqual(policy.sections,supplied.sections);assert.deepEqual(policy.closing,supplied.closing);
 await editor.get('/admin/manage/legal').expect(403);
 await admin.get('/admin/manage/legal').expect(200);
 await admin.get(`/admin/manage/legal/${original.id}`).expect(200);
 await admin.get(`/admin/manage/legal/${original.id}/preview`).expect(200);
 const fields={...policy,closing:policy.closing.join('\n\n'),footer:'on',id:original.id,slug:original.slug,revision:original.revision,title:'Synthetic draft policy',_csrf:csrf,action:'draft'};
 await editor.post('/admin/manage/legal/save').type('form').send({...fields,_csrf:editorCsrf}).expect(403);
 await admin.post('/admin/manage/legal/save').type('form').send({...fields,_csrf:''}).expect(403);
 await admin.post('/admin/manage/legal/save').type('form').send(fields).expect(302);
 let saved=(await rows(db,'SELECT * FROM cms_managed_content WHERE id=?',[original.id]))[0];
 assert.equal(JSON.parse(saved.draft).title,'Synthetic draft policy');assert.equal(JSON.parse(saved.published).title,'Privacy Policy');
 await seedManagedContent(db);assert.equal(JSON.parse((await rows(db,'SELECT draft FROM cms_managed_content WHERE id=?',[original.id]))[0].draft).title,'Synthetic draft policy');
 await admin.post('/admin/manage/legal/save').type('form').send({...fields,action:'publish',revision:original.revision}).expect(409);
 await admin.post('/admin/manage/legal/save').type('form').send({...fields,action:'publish',revision:saved.revision}).expect(302);
 saved=(await rows(db,'SELECT * FROM cms_managed_content WHERE id=?',[original.id]))[0];
 const revision=(await rows(db,'SELECT id FROM cms_managed_revisions WHERE content_id=? AND revision=1',[original.id]))[0];
 await admin.post(`/admin/manage/legal/${original.id}/restore`).type('form').send({_csrf:csrf,revision:saved.revision,snapshot_id:revision.id}).expect(302);
 saved=(await rows(db,'SELECT * FROM cms_managed_content WHERE id=?',[original.id]))[0];
 assert.equal(JSON.parse(saved.draft).title,'Privacy Policy');assert.equal(JSON.parse(saved.published).title,'Synthetic draft policy');
 const document={_csrf:csrf,slug:'synthetic-terms',title:'Synthetic terms',description:'Synthetic policy for testing',content:'1. Scope\n\n1.1 Synthetic only.',closing:'',version:'test-v1',effectiveDate:'2026-11-01',position:'2',action:'draft',footer:'on'};
 await admin.post('/admin/manage/legal/save').type('form').send(document).expect(302);
 await request(app).get('/legal/synthetic-terms/').expect(404);
 assert.ok(!(await request(app).get('/api/site')).body.legalDocuments.some(item=>item.slug==='synthetic-terms'));
 const record=(await rows(db,'SELECT * FROM cms_managed_content WHERE kind="legal" AND slug="synthetic-terms"'))[0];
 await admin.post('/admin/manage/legal/save').type('form').send({...document,id:record.id,revision:record.revision,action:'publish'}).expect(302);
 await request(app).get('/legal/synthetic-terms/').expect(200).then(response=>{assert.match(response.text,/<title>Synthetic terms \| Kemsor Studios<\/title>/);assert.match(response.text,/https:\/\/kemsorstudio\.com\/legal\/synthetic-terms\//);});
 assert.ok((await request(app).get('/api/site')).body.legalDocuments.some(item=>item.slug==='synthetic-terms'&&item.footer));
 await request(app).get('/sitemap.xml').expect(200).then(response=>assert.match(response.text,/legal\/synthetic-terms\//));
 await admin.post('/admin/manage/legal/save').type('form').send({...document,id:record.id,revision:record.revision+1,action:'unpublish'}).expect(302);
 await request(app).get('/legal/synthetic-terms/').expect(404);
 await request(app).get('/sitemap.xml').expect(200).then(response=>assert.ok(!response.text.includes('legal/synthetic-terms/')));
});

test('Hero management preserves the supplied videos and exposes only published slides and order',async()=>{
 // Reset only this isolated fixture's login counters after the preceding authentication tests.
 await rows(db,'DELETE FROM cms_rate_limits');
 const {seedManagedContent}=await import('../src/managed-content.js');
 const [admin,csrf]=await login('upload-admin');
 await seedManagedContent(db);
 const originals=JSON.parse(await readFile(new URL('../../shared/hero-slides.json',import.meta.url),'utf8'));
 let feed=(await request(app).get('/api/site')).body;
 assert.equal(feed.heroSlides.length,originals.length);assert.deepEqual(feed.heroSlides.map(slide=>slide.src),originals.map(slide=>slide.src));
 const record=(await rows(db,'SELECT * FROM cms_managed_content WHERE kind="hero" ORDER BY id LIMIT 1'))[0];
 const fields={...JSON.parse(record.draft),_csrf:csrf,id:record.id,slug:record.slug,revision:record.revision,label:'Synthetic hero draft',position:'9',duration:'7',action:'draft'};
 await admin.get('/admin/manage/hero').expect(200);
 await admin.get(`/admin/manage/hero/${record.id}`).expect(200);
 await admin.post('/admin/manage/hero/save').type('form').send({...fields,src:'javascript:alert(1)'}).expect(422);
 await admin.post('/admin/manage/hero/save').type('form').send(fields).expect(302);
 feed=(await request(app).get('/api/site')).body;assert.equal(feed.heroSlides[0].label,originals[0].label);
 await admin.post('/admin/manage/hero/save').type('form').send({...fields,revision:record.revision+1,action:'publish'}).expect(302);
 feed=(await request(app).get('/api/site')).body;assert.equal(feed.heroSlides.at(-1).label,'Synthetic hero draft');assert.equal(feed.heroSlides.at(-1).duration,7);
 assert.ok(feed.heroSlides.at(-1).posterSrcSet.includes('1600w'));
 await admin.post('/admin/manage/hero/save').type('form').send({...fields,revision:record.revision+2,action:'unpublish'}).expect(302);
 feed=(await request(app).get('/api/site')).body;assert.equal(feed.heroSlides.length,originals.length-1);assert.ok(!feed.heroSlides.some(slide=>slide.id===record.id));
 await request(app).get(`/admin/manage/hero/${record.id}/preview`).expect(302);
 await admin.get(`/admin/manage/hero/${record.id}/preview`).expect(200);
});

test('Report centre separates aggregate summaries and protects member and production reports',async()=>{
 await rows(db,'DELETE FROM cms_rate_limits');
 const [admin]=await login('upload-admin'),[manager]=await login('enquiry_manager'),[editor]=await login('publishing-editor');
 const hub=await admin.get('/admin/reports').expect(200);assert.match(hub.text,/Choose a report/);
 for(const type of ['enquiries','applications','content','activity','registrations','talent','projects']){
  assert.ok(hub.text.includes(`/admin/reports/${type}`));
  const page=await admin.get(`/admin/reports/${type}`).expect(200);assert.match(page.text,/Download CSV/);
  assert.ok(page.text.includes(`/admin/reports/${type}/download.csv`));
  assert.match(page.text,/Activity chart by week/);
  const csv=await admin.get(`/admin/reports/${type}/download.csv`).expect(200).expect('Content-Type',/text\/csv/);
  assert.ok(!csv.text.split('\n')[0].includes('password_hash'));
  if(type==='projects')for(const privateField of ['script_text','script_filename','plan'])assert.ok(!csv.text.split('\n')[0].includes(`"${privateField}"`));
 }
 const managerHub=await manager.get('/admin/reports').expect(200);
 assert.ok(!managerHub.text.includes('/admin/reports/registrations'));assert.ok(!managerHub.text.includes('/admin/reports/projects'));
 for(const type of ['registrations','talent','projects','activity','content'])await manager.get(`/admin/reports/${type}`).expect(403);
 await editor.get('/admin/reports/content').expect(200);
 for(const type of ['enquiries','applications','registrations','projects'])await editor.get(`/admin/reports/${type}/download.csv`).expect(403);
 await admin.get('/admin/reports/unknown').expect(403);
 await admin.get('/admin/reports/enquiries?from=2026-02-31').expect(422);
 const report=await admin.get('/admin/reports/registrations?from=2026-01-01&to=2026-12-31&period=month').expect(200);
 assert.match(report.text,/Activity by month/);
 assert.match(report.text,/Profile visibility/);
 assert.doesNotMatch(report.text,/Report pages|Rows per page/);
});

test('Careers reports aggregate first postings, repeat applications and current outcomes across calendar intervals',async()=>{
 const [admin,csrf]=await login('upload-admin');
 const ids=[],entries=[];
 try{
  for(const [slug,status,publishedAt] of [['reports-job-one','published','2021-01-05 10:30:00'],['reports-job-two','archived',null],['reports-job-draft','draft',null],['sample-report-job','published','2021-01-04 08:00:00']]){
   entries.push((await rows(db,`INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status,published_at)
    VALUES('career','Private fixture job title',?,'','','{}',?,?)`,[slug,status,publishedAt])).insertId);
  }
  await rows(db,`INSERT INTO cms_entry_revisions(content_id,revision,action,snapshot) VALUES(?,1,'publish',?)`,[entries[1],JSON.stringify({status:'published',published_at:'2020-12-31 15:00:00'})]);
  for(const [email,date,status] of [
   ['repeat@private.test','2020-12-31','new'],['REPEAT@private.test','2021-01-02','rejected'],['other@private.test','2021-01-02','on_hold'],['outside@private.test','2021-01-06','new'],
  ]){
   ids.push((await rows(db,`INSERT INTO career_applications(career_title,name,email,phone,message,resume_filename,resume_name,consent_version,created_at,status)
    VALUES('Private fixture job title','Private fixture applicant',?,'55512345','','fixture.pdf','Private résumé.pdf','test',?,?)`,[email,date,status])).insertId);
  }
  await admin.post('/admin/applications/'+ids[0]).type('form').send({_csrf:csrf,status:'accepted'}).expect(302);
  assert.equal((await rows(db,'SELECT status FROM career_applications WHERE id=?',[ids[0]]))[0].status,'accepted');
  const range='from=2020-12-31&to=2021-01-05';
  const page=await admin.get('/admin/reports/applications?'+range).expect(200);
  assert.match(page.text,/Repeat applicants/);
  assert.match(page.text,/<caption>Applications<\/caption>/);
  assert.match(page.text,/<canvas[^>]+aria-describedby="report-chart-instructions report-chart-value"/);
  assert.match(page.text,/On hold/);
  assert.doesNotMatch(page.text,/Private fixture|@private[.]test|55512345/);
  for(const [period,firstBucket] of [['day','2020-12-31'],['week','2020-12-28'],['month','2020-12-01'],['year','2020-01-01']]){
   const csv=await admin.get('/admin/reports/applications/download.csv?'+range+'&period='+period).expect(200);
   assert.match(csv.text,/"Total","2","3","2","1","2","1","1","1"/);
   assert.ok(csv.text.includes('"' + firstBucket + '",'));
   if(period==='week')assert.match(csv.text,/"2020-12-28","1","3","2","1","2","1","1","1"/);
   assert.doesNotMatch(csv.text,/Private fixture|@private[.]test|55512345|fixture[.]pdf/);
  }
 }finally{
  for(const id of ids)await rows(db,'DELETE FROM career_applications WHERE id=?',[id]);
  for(const id of entries)await rows(db,'DELETE FROM cms_entries WHERE id=?',[id]);
 }
});

test('Publishing editor saves structured formatting, derives plain text and keeps unsafe markup inert',async()=>{
 await rows(db,'DELETE FROM cms_rate_limits');
 const [editor,csrf]=await login('publishing-editor');
 const rich={version:1,type:'doc',children:[{type:'h2',children:[{type:'text',text:'Formatted heading'}]},{type:'p',children:[{type:'strong',children:[{type:'text',text:'Bold text'}]},{type:'text',text:' and '},{type:'a',href:'https://example.test/read',children:[{type:'text',text:'Read more'}]}]},{type:'ol',children:[{type:'li',children:[{type:'text',text:'First item'}]},{type:'li',children:[{type:'text',text:'Second item'}]}]}]};
 const fields={_csrf:csrf,type:'news',title:'Synthetic formatted article',summary:'Rich text test',body:'This fallback should be replaced',status:'draft',rich_text:JSON.stringify(rich)};
 await editor.post('/admin/news/save').type('form').send(await withContentVersion(fields)).expect(302);
 const saved=(await rows(db,'SELECT * FROM cms_entries WHERE title="Synthetic formatted article"'))[0];
 assert.ok(saved.body.includes('Formatted heading'));assert.ok(!saved.body.includes('fallback should be replaced'));
 assert.deepEqual(JSON.parse(saved.metadata).rich_text,rich);
 const edit=await editor.get(`/admin/content/${saved.id}`).expect(200);assert.match(edit.text,/data-rich-editor/);
 const preview=await editor.get(`/admin/content/${saved.id}/preview`).expect(200);assert.match(preview.text,/<strong>Bold text<\/strong>/);assert.match(preview.text,/<ol><li>First item/);
 assert.ok(!(await request(app).get('/api/site')).body.entries.some(entry=>entry.id===saved.id));
 await editor.post('/admin/news/save').type('form').send(await withContentVersion({...fields,id:saved.id,status:'published'})).expect(302);
 const published=(await request(app).get('/api/site')).body.entries.find(entry=>entry.id===saved.id);assert.deepEqual(published.metadata.rich_text,rich);
 const unsafe={version:1,type:'doc',children:[{type:'p',children:[{type:'a',href:'javascript:alert(1)',children:[{type:'text',text:'Bad'}]}]}]};
 await editor.post('/admin/news/save').type('form').send(await withContentVersion({...fields,id:saved.id,rich_text:JSON.stringify(unsafe)})).expect(422);
 assert.deepEqual(JSON.parse((await rows(db,'SELECT metadata FROM cms_entries WHERE id=?',[saved.id]))[0].metadata).rich_text,rich);
});

test('Managed legal content supports formatting without losing numbered sections or revision controls',async()=>{
 await rows(db,'DELETE FROM cms_rate_limits');const [admin,csrf]=await login('upload-admin');
 const rich={version:1,type:'doc',children:[{type:'h2',children:[{type:'text',text:'1. Scope'}]},{type:'p',children:[{type:'text',text:'1.1 '},{type:'strong',children:[{type:'text',text:'Approved emphasis'}]}]}]};
 const fields={_csrf:csrf,slug:'synthetic-formatted-policy',title:'Synthetic formatted policy',content:'Ignored fallback',version:'test-v1',position:'3',action:'draft',rich_text:JSON.stringify(rich)};
 await admin.post('/admin/manage/legal/save').type('form').send(fields).expect(302);
 const record=(await rows(db,'SELECT * FROM cms_managed_content WHERE slug="synthetic-formatted-policy"'))[0],draft=JSON.parse(record.draft);
 assert.equal(draft.sections[0].title,'Scope');assert.equal(draft.sections[0].paragraphs[0],'1.1 Approved emphasis');assert.deepEqual(draft.richText,rich);assert.equal(record.published,null);
 await admin.get(`/admin/manage/legal/${record.id}/preview`).expect(200).then(response=>assert.match(response.text,/<strong>Approved emphasis<\/strong>/));
 await admin.post('/admin/manage/legal/save').type('form').send({...fields,id:record.id,revision:record.revision,action:'publish'}).expect(302);
 const published=(await request(app).get('/api/site')).body.legalDocuments.find(document=>document.slug===fields.slug);assert.deepEqual(published.richText,rich);
});

test('Studio, internship and freelance applications accept private CVs without an open vacancy and validate team and consent',async()=>{
 await rows(db,'DELETE FROM cms_rate_limits');
 const guest=request.agent(app),csrf=(await guest.get('/api/csrf')).body.token;
 const send=(kind,{team='Production',consent='true',cv=Buffer.from('%PDF-1.4\nSynthetic application CV')}={})=>guest.post(`/api/careers/${kind}/applications`).set('X-CSRF-Token',csrf).field('name','Synthetic general applicant').field('email',`${kind}@example.test`).field('phone','1234567890').field('city','Dehradun').field('experience','2').field('role_title',kind==='internship'?'Development intern':kind==='freelance'?'Gaffer':'Production assistant').field('team',team).field('consent',consent).attach('attachment',cv,{filename:'synthetic-cv.pdf',contentType:'application/pdf'});
 const general=await send('general').expect(201);assert.match(general.body.reference,/^APP-/);
 await checkFormEmail(general.body.reference,'general@example.test');
 const record=(await rows(db,'SELECT * FROM career_applications WHERE email="general@example.test"'))[0];
 assert.equal(record.career_id,null);assert.equal(record.application_type,'general');assert.equal(record.team,'Production');assert.equal(record.consent_version,'career-application-v2');assert.match(record.career_title,/Production assistant/);
 const internshipResponse=await send('internship',{team:'Development and Writing'}).expect(201);
 await checkFormEmail(internshipResponse.body.reference,'internship@example.test');
 const internship=(await rows(db,'SELECT * FROM career_applications WHERE email="internship@example.test"'))[0];assert.equal(internship.application_type,'internship');assert.match(internship.career_title,/Development intern/);
 const freelanceResponse=await send('freelance',{team:'Camera, Art and Craft'}).expect(201);
 await checkFormEmail(freelanceResponse.body.reference,'freelance@example.test');
 const freelance=(await rows(db,'SELECT * FROM career_applications WHERE email="freelance@example.test"'))[0];
 assert.equal(freelance.application_type,'freelance');assert.equal(freelance.career_id,null);assert.equal(freelance.career_title,'Freelance crew — Gaffer');
 await send('general',{team:'Unknown team'}).expect(422);
 await send('general',{consent:'false'}).expect(422);
 await rows(db,'DELETE FROM cms_rate_limits');
 await send('general',{cv:Buffer.from('not a PDF')}).expect(422);
 const feed=await request(app).get('/api/site').expect(200);assert.ok(!JSON.stringify(feed.body).includes('general@example.test'));
 const [admin]=await login('upload-admin');
 await admin.get(`/admin/applications/${record.id}`).expect(200).then(response=>{assert.match(response.text,/Production assistant/);assert.match(response.text,/Application type/);});
 const all=await admin.get('/admin/applications?q=Synthetic+general+applicant').expect(200);
 assert.match(all.text,/<h1>Career applications<\/h1>/);
 for(const [section,application,heading,otherEmail] of [
  ['internship',internship,'Internship applications',freelance.email],
  ['freelance',freelance,'Freelance crew applications',internship.email],
 ]){
  const url='/admin/applications?section='+section;
  const list=await manager.get(url+'&status=new&sort=received').expect(200);
  assert.ok(list.text.includes('<h1>'+heading+'</h1>'));
  assert.ok(list.text.includes(`name="section" value="${section}"`));
  const table=list.text.match(/<tbody>[\s\S]*?<\/tbody>/)[0];
  assert.ok(table.includes(application.email));
  assert.ok(!table.includes(otherEmail));
  assert.ok(!table.includes(record.email));
  assert.ok(table.includes(encodeURIComponent(url+'&status=new')));
  const detail=await manager.get('/admin/applications/'+application.id).expect(200);
  assert.ok(detail.text.includes(`href="${url}">Back to applications`));
  await editor.get(url).expect(403);
 }
 const roles=await rows(db,'SELECT title,status FROM cms_entries WHERE type="career" AND slug IN ("development-executive","production-coordinator")');assert.equal(roles.length,2);assert.ok(roles.every(role=>role.status==='draft'));
});

test('Internship postings have a publishing inbox and route applications with an internship receipt',async()=>{
 const payload={_csrf:csrfEditor,type:'career',section:'internship',title:'Production research internship',summary:'Assist with development research.',body:'Research and organize production material.',category:'Development and Writing'};
 const saved=await editor.post('/admin/career/save').type('form').send({...payload,status:'draft'}).expect(302);
 assert.equal(saved.headers.location,'/admin/content?type=career&section=internship&saved=1');
 let entry=(await rows(db,"SELECT * FROM cms_entries WHERE slug='production-research-internship'"))[0];
 const guest=request.agent(app),csrf=(await guest.get('/api/csrf')).body.token;
 const application=()=>guest.post('/api/careers/'+entry.id+'/applications').set('X-CSRF-Token',csrf).field('name','Listed internship candidate').field('email','listed-internship@example.test').field('phone','1234567890').field('experience','Film studies').field('consent','true').attach('attachment',Buffer.from('%PDF-1.4 internship CV'),{filename:'internship.pdf',contentType:'application/pdf'});
 try{
  await guest.get('/api/site').expect(200).then(r=>assert.ok(!r.body.entries.some(item=>item.id===entry.id)));
  await application().expect(404);
  await manager.get('/admin/content?type=career&section=internship').expect(403);
  await editor.get('/admin/content/new?type=career&section=internship').expect(200).expect(/Create internship opportunity/);
  const internships=await editor.get('/admin/content?type=career&section=internship').expect(200);
  assert.match(internships.text,/<h1>Internship opportunities<\/h1>/);
  assert.match(internships.text.match(/<tbody>[\s\S]*?<\/tbody>/)[0],/Production research internship/);
  const jobs=await editor.get('/admin/content?type=career').expect(200);
  assert.doesNotMatch(jobs.text.match(/<tbody>[\s\S]*?<\/tbody>/)[0],/Production research internship/);
  await editor.post('/admin/career/save').type('form').send({...payload,id:entry.id,revision:entry.revision,status:'published',role:'Full-time'}).expect(302);
  const feed=await guest.get('/api/site').expect(200);
  assert.equal(feed.body.entries.find(item=>item.id===entry.id)?.metadata.role,'Internship');
  const submission=await application().expect(201);
  const delivered=await checkFormEmail(submission.body.reference,'listed-internship@example.test');
  assert.match(delivered.subject,/We received your internship application/);
  assert.match(delivered.text,/Opportunity: Production research internship/);
  const [record]=await rows(db,"SELECT career_id,career_title,application_type FROM career_applications WHERE email='listed-internship@example.test'");
  assert.equal(record.career_id,entry.id);
  assert.equal(record.career_title,entry.title);
  assert.equal(record.application_type,'internship');
  const inbox=await manager.get('/admin/applications?section=internship').expect(200);
  assert.match(inbox.text.match(/<tbody>[\s\S]*?<\/tbody>/)[0],/listed-internship@example.test/);
  entry=(await rows(db,'SELECT * FROM cms_entries WHERE id=?',[entry.id]))[0];
  await editor.post('/admin/career/save').type('form').send({...payload,id:entry.id,revision:entry.revision,status:'archived'}).expect(302);
  await application().expect(404);
 }finally{
  await rows(db,"DELETE FROM career_applications WHERE email='listed-internship@example.test'");
  await rows(db,'DELETE FROM cms_entries WHERE id=?',[entry.id]);
 }
});

test('News categories, lead stories and release PDFs are editable without publishing placeholders',async()=>{
 await rows(db,'DELETE FROM cms_rate_limits');const [editor,csrf]=await login('publishing-editor');
 const productionCategory=await editor.post('/admin/news-categories').type('form').send({_csrf:csrf,name:'Productions'}).expect(201);
 const pressCategory=await editor.post('/admin/news-categories').type('form').send({_csrf:csrf,name:'Press Releases'}).expect(201);
 const pressCategoryId=pressCategory.body.category.id;
 const fields={_csrf:csrf,type:'news',title:'Synthetic featured news',summary:'Synthetic only',body:'Synthetic studio update',status:'published',category_ids:String(productionCategory.body.category.id),categories_present:'1',featured:'on'};
 await editor.post('/admin/news/save').type('form').send(await withContentVersion(fields)).expect(302);
 const news=(await rows(db,'SELECT * FROM cms_entries WHERE title="Synthetic featured news"'))[0];
 const published=(await request(app).get('/api/site')).body.entries.find(entry=>entry.id===news.id);assert.equal(published.metadata.category,'Productions');assert.equal(published.metadata.featured,true);assert.ok(published.updated_at);
 await editor.post('/admin/news/save').type('form').send(await withContentVersion({...fields,id:news.id,category_ids:String(pressCategoryId),featured:''})).expect(422);
 await editor.post('/admin/news/save').type('form').send(await withContentVersion({...fields,id:news.id,category_ids:String(pressCategoryId),status:'draft',featured:''})).expect(302);
 await editor.post('/admin/news/save').type('form').send(await withContentVersion({...fields,id:news.id,category_ids:String(pressCategoryId),pdf_url:'javascript:alert(1)'})).expect(422);
 await editor.post('/admin/news/save').type('form').send(await withContentVersion({...fields,id:news.id,category_ids:String(pressCategoryId),pdf_url:'https://example.test/release.pdf',featured:''})).expect(302);
 const release=(await request(app).get('/api/site')).body.entries.find(entry=>entry.id===news.id);assert.equal(release.metadata.pdf_url,'https://example.test/release.pdf');
});

test('News alerts require email confirmation, retain verified preferences, and unsubscribe only on POST',async()=>{
 await rows(db,'DELETE FROM cms_rate_limits');
 const guest=request.agent(app),csrf=(await guest.get('/api/csrf')).body.token;
 const subscribe=topics=>guest.post('/api/newsletter/subscribe').set('X-CSRF-Token',csrf).send({email:'alerts@example.test',topics,consent:true});
 await subscribe(['Productions']).expect(202);
 let record=(await rows(db,'SELECT * FROM cms_news_subscriptions WHERE email="alerts@example.test"'))[0];assert.equal(record.status,'pending');assert.deepEqual(JSON.parse(record.topics),[]);
 const [receipt]=await rows(db,'SELECT receipt_key FROM cms_email_outbox WHERE recipient="alerts@example.test" ORDER BY id DESC LIMIT 1');
 const confirmation=(await checkFormEmail(receipt.receipt_key,'alerts@example.test')).text.match(/token=([a-f0-9]{64})/)[1];
 assert.notEqual(record.confirmation_hash,confirmation);
 await guest.get(`/api/newsletter/confirm?token=${confirmation}`).expect(200);
 assert.equal((await rows(db,'SELECT status FROM cms_news_subscriptions WHERE id=?',[record.id]))[0].status,'pending');
 await guest.post('/api/newsletter/confirm').type('form').send({token:confirmation}).expect(403);
 await guest.post('/api/newsletter/confirm').type('form').send({_csrf:csrf,token:confirmation}).expect(200);
 record=(await rows(db,'SELECT * FROM cms_news_subscriptions WHERE id=?',[record.id]))[0];assert.equal(record.status,'active');assert.deepEqual(JSON.parse(record.topics),['Productions']);assert.ok(record.consent_at);
 await guest.post('/api/newsletter/confirm').type('form').send({_csrf:csrf,token:confirmation}).expect(404);
 const unsubscribe=(await rows(db,'SELECT body FROM cms_email_outbox WHERE recipient="alerts@example.test" ORDER BY id DESC LIMIT 1'))[0].body.match(/token=([a-f0-9]{64})/)[1];
 await subscribe(['Press Releases']).expect(202);
 assert.deepEqual(JSON.parse((await rows(db,'SELECT topics FROM cms_news_subscriptions WHERE id=?',[record.id]))[0].topics),['Productions']);
 await guest.get(`/api/newsletter/unsubscribe?token=${unsubscribe}`).expect(200);
 assert.equal((await rows(db,'SELECT status FROM cms_news_subscriptions WHERE id=?',[record.id]))[0].status,'active');
 await guest.post('/api/newsletter/unsubscribe').type('form').send({_csrf:csrf,token:unsubscribe}).expect(200);
 assert.equal((await rows(db,'SELECT status FROM cms_news_subscriptions WHERE id=?',[record.id]))[0].status,'unsubscribed');
 await guest.post('/api/newsletter/unsubscribe').type('form').send({_csrf:csrf,token:unsubscribe}).expect(200);
 const feed=await request(app).get('/api/site').expect(200);assert.ok(!JSON.stringify(feed.body).includes('alerts@example.test'));
 const [admin]=await login('upload-admin'),[manager]=await login('enquiry_manager');
 await manager.get('/admin/newsletter').expect(403);await admin.get('/admin/newsletter').expect(200);
 await admin.get('/admin/newsletter/download.csv').expect(200).then(response=>assert.ok(!response.text.includes('alerts@example.test')));
 await request(app).get('/api/newsletter/styles.css').expect(200);
});

test('Separate media uploads persist before content save and support MP4 range playback',async()=>{
 await rows(db,'DELETE FROM cms_rate_limits');
 const [admin,csrf]=await login('upload-admin'),[manager,managerCsrf]=await login('enquiry_manager'),[editor,editorCsrf]=await login('publishing-editor');
 const image=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWN4O83kPwgzwBgAYgIK2V6WzBUAAAAASUVORK5CYII=','base64');
 await admin.post('/admin/media/upload').set('Accept','application/json').attach('image',image,{filename:'stage.png',contentType:'image/png'}).expect(403);
 await manager.post('/admin/media/upload').set('Accept','application/json').field('_csrf',managerCsrf).attach('image',image,{filename:'stage.png',contentType:'image/png'}).expect(403);
 const before=Number((await rows(db,'SELECT COUNT(*) AS n FROM cms_entries'))[0].n);
 const uploaded=await editor.post('/admin/media/upload').set('Accept','application/json').field('_csrf',editorCsrf).field('alt','Staged banner').attach('image',image,{filename:'stage.png',contentType:'image/png'}).expect(201);
 assert.equal(uploaded.body.mime,'image/webp');assert.equal(Number((await rows(db,'SELECT COUNT(*) AS n FROM cms_entries'))[0].n),before);
 await request(app).get(uploaded.body.url).expect(200).expect('Content-Type',/image\/webp/);
 await editor.post('/admin/news/save').type('form').send(await withContentVersion({_csrf:editorCsrf,type:'news',title:'Staged media post',status:'draft',image_id:uploaded.body.id})).expect(302);
 assert.equal((await rows(db,'SELECT image_id FROM cms_entries WHERE title=?',['Staged media post']))[0].image_id,uploaded.body.id);
 await admin.post('/admin/media/upload').set('Accept','application/json').field('_csrf',csrf).field('kind','video').field('alt','Invalid video').attach('image',Buffer.from('not a video'),{filename:'bad.mp4',contentType:'video/mp4'}).expect(422);
 const video=await readFile(new URL('../../rain-temp/public/assets/motion-films/period-intrigue-preview.mp4',import.meta.url));
 await editor.post('/admin/media/upload').set('Accept','application/json').field('_csrf',editorCsrf).field('kind','video').field('alt','Editor video').attach('image',video,{filename:'clip.mp4',contentType:'video/mp4'}).expect(201);
 const clip=await admin.post('/admin/media/upload').set('Accept','application/json').field('_csrf',csrf).field('kind','video').field('alt','Hero clip').attach('image',video,{filename:'clip.mp4',contentType:'video/mp4'}).expect(201);
 assert.match(clip.body.url,/\/video\.mp4$/);
 await request(app).get(clip.body.url).set('Range','bytes=0-99').expect(206).expect('Content-Type',/video\/mp4/);
 const heroKey='hero:how-we-work';
 const heroValues={_csrf:csrf,module_key:heroKey,'value:image':uploaded.body.url,'value:imageAlt':'Uploaded hero poster','value:video':clip.body.url};
 await admin.get('/admin/site-content/edit?key=hero%3Ahow-we-work').expect(200).then(response=>assert.match(response.text,/name="value:video"/));
 await admin.post('/admin/site-content/save').type('form').send({...heroValues,revision:0,action:'draft'}).expect(302);
 assert.equal((await request(app).get('/api/site')).body.siteModules[heroKey],undefined);
 await admin.post('/admin/site-content/save').type('form').send({...heroValues,revision:1,action:'publish'}).expect(302);
 assert.deepEqual((await request(app).get('/api/site')).body.siteModules[heroKey],{image:uploaded.body.url,imageAlt:'Uploaded hero poster',video:clip.body.url});
 await admin.post('/admin/site-content/save').type('form').send({...heroValues,'value:video':'',revision:2,action:'publish'}).expect(302);
 assert.equal((await request(app).get('/api/site')).body.siteModules[heroKey].video,undefined);

 const slide={_csrf:csrf,slug:'uploaded-hero-fixture',label:'Uploaded hero',poster:uploaded.body.url,src:'',duration:5,position:1};
 await admin.post('/admin/manage/hero/save').type('form').send({...slide,action:'publish'}).expect(302);
 const published=(await request(app).get('/api/site')).body.heroSlides.find(item=>item.slug===slide.slug);
 assert.equal(published.poster,uploaded.body.url);
 assert.equal(published.src,'');
 const heroForm=await admin.get('/admin/manage/hero/'+published.id).expect(200);
 for(const name of ['poster','src','title','description'])assert.ok(heroForm.text.includes(`name="${name}"`));
 assert.doesNotMatch(heroForm.text,/name="(?:slug|position|duration|startAt|eyebrow|buttonLabel|buttonHref)"/);
 await admin.post('/admin/manage/hero/save').type('form').send({_csrf:csrf,id:published.id,revision:1,poster:slide.poster,src:clip.body.url,description:'New hero caption',action:'publish'}).expect(302);
 const updated=(await request(app).get('/api/site')).body.heroSlides.find(item=>item.id===published.id);
 assert.equal(updated.src,clip.body.url);
 assert.equal(updated.description,'New hero caption');
 assert.equal(updated.slug,slide.slug);
 assert.equal(updated.position,slide.position);
 await admin.post('/admin/news/save').type('form').send(await withContentVersion({_csrf:csrf,type:'news',title:'Video is not a banner',status:'draft',image_id:clip.body.id})).expect(422);
 const form=await admin.get('/admin/content/new?type=news').expect(200);assert.ok(!form.text.includes(`value="${clip.body.id}"`));assert.match(form.text,/media-upload\.js/);
});

test('Gallery publishes dated photos and videos, keeps archives private, and protects media references',async()=>{
 const guest=request(app);
 const path='/admin/gallery';
 const category=(await rows(db,"INSERT INTO cms_gallery_categories(name,slug) VALUES('Studio media','studio-media')")).insertId;
 const feedPath='/api/gallery?category=studio-media';
 await guest.get(path).expect(302);
 await editor.get(path).expect(403);
 await admin.get(path+'/new').expect(200).then(response=>assert.match(response.text,/Add gallery item/));
 const {default:sharp}=await import('sharp');
 const source=await readFile(new URL('../../rain-temp/public/assets/hero-films/martial-arts.jpg',import.meta.url));
 const image=await sharp(source).png().toBuffer();
 const video=await readFile(new URL('../../rain-temp/public/assets/motion-films/period-intrigue-preview.mp4',import.meta.url));
 const upload=(kind,file,name,type)=>admin.post('/admin/media/upload').set('Accept','application/json').field('_csrf',csrfAdmin).field('kind',kind).field('alt','Gallery fixture').attach('image',file,{filename:name,contentType:type}).expect(201);
 const photoMedia=(await upload('image',image,'gallery-photo.png','image/png')).body.id;
 const uploadedVideo=await admin.post('/admin/media/upload').set('Accept','application/json')
  .field('_csrf',csrfAdmin).field('kind','video').field('collection_video','true')
  .attach('image',video,{filename:'gallery-video.mp4',contentType:'video/mp4'}).expect(201);
 assert.equal(uploadedVideo.body.alt,'');
 const videoMedia=uploadedVideo.body.id;
 const photo={kind:'photo',title:'Studio photo',item_date:'2025-12-31',image_id:photoMedia,destination:'/news/',description:'Studio opening'};
 const save=values=>admin.post(path+'/save').type('form').send({_csrf:csrfAdmin,category_id:category,...values});
 const ids=[];
 const create=async values=>{
  const saved=await save(values).expect(303);
  const id=Number(saved.headers.location.match(/gallery\/(\d+)/)[1]);
  ids.push(id);
  return id;
 };
 const newsMedia=[];
 let newsId;
 try{
  for(const name of ['news-only-banner.webp','news-only-article.webp','news-only-revision.webp']){
   newsMedia.push((await rows(db,"INSERT INTO cms_media(filename,original_name,mime,size,alt) VALUES(?,?,'image/webp',1,'Gallery exclusion test')",[name,name])).insertId);
  }
  newsId=(await rows(db,"INSERT INTO cms_entries(type,title,slug,summary,body,image_id,metadata,status) VALUES('news','Gallery exclusion test','gallery-exclusion-test','','',?,?,'draft')",[newsMedia[0],JSON.stringify({article_photo_url:`/media/${newsMedia[1]}`})])).insertId;
  await rows(db,"INSERT INTO cms_entry_revisions(content_id,revision,action,snapshot) VALUES(?,1,'initial-state',?)",[newsId,JSON.stringify({image_id:newsMedia[2],metadata:{}})]);
  const picker=await admin.get(path+'/new').expect(200);
  assert.doesNotMatch(picker.text,/news-only-/);
  assert.match(picker.text,/gallery-photo\.png/);
  for(const imageId of newsMedia){
   const blocked=await save({...photo,image_id:imageId}).expect(422);
   assert.doesNotMatch(blocked.text,/news-only-/);
  }
  await save({...photo,item_date:'2025-02-29'}).expect(422);
  await save({...photo,destination:'javascript:alert(1)'}).expect(422);
  await save({...photo,destination:'//example.test/path'}).expect(422);
  await save({...photo,image_id:videoMedia}).expect(422);
  await save({kind:'video',title:'Missing video',item_date:'2026-02-01'}).expect(422);
  await admin.post(path+'/save').type('form').send(photo).expect(403);
  const still=await create(photo);
  const clip=await create({kind:'video',title:'Studio video',item_date:'2026-03-02',video_id:videoMedia});
  const linked=await create({kind:'video',title:'External video',item_date:'2026-03-03',destination:'https://example.test/watch'});
  const feed=(await guest.get(feedPath).expect(200).expect('Cache-Control','no-store')).body;
  assert.deepEqual(feed.years,[2026,2025]);
  assert.deepEqual(feed.items.map(item=>item.id),[linked,clip,still]);
  assert.equal(feed.items[2].destination,'/news/');
  assert.equal(feed.items[1].video_id,videoMedia);
  assert.equal(feed.items[1].description,'');
  assert.equal(feed.items[0].destination,'https://example.test/watch');
  assert.deepEqual((await guest.get(feedPath+'&year=2025').expect(200)).body.items.map(item=>item.id),[still]);
  assert.deepEqual((await guest.get(feedPath+'&kind=video').expect(200)).body.items.map(item=>item.id),[linked,clip]);
  assert.deepEqual((await guest.get(feedPath+'&year=2025&kind=photo').expect(200)).body.items.map(item=>item.id),[still]);
  assert.deepEqual((await guest.get(feedPath+'&year=2025&kind=video').expect(200)).body.items,[]);
  await guest.get(feedPath+'&kind=other').expect(422);
  await guest.get(feedPath+'&year=invalid').expect(422);
  const original=await guest.get('/media/'+photoMedia).expect(200);
  const preview=await guest.get('/media/'+photoMedia+'?view=gallery').expect(200).expect('Content-Type','image/webp');
  const originalImage=await sharp(original.body).metadata();
  const previewImage=await sharp(preview.body).metadata();
  assert.equal(originalImage.width,1280);
  assert.equal(previewImage.width,720);
  assert.ok(preview.body.length<original.body.length);
  await admin.get(path+'/'+still).expect(200).then(response=>assert.match(response.text,/Archive item/));
  const action=(name,revision,confirm)=>admin.post(path+'/'+still+'/'+name).type('form').send({_csrf:csrfAdmin,revision,confirm});
  await action('archive',1).expect(303);
  assert.deepEqual((await guest.get(feedPath).expect(200)).body.years,[2026]);
  await admin.get(path+'?status=archived').expect(200).then(response=>assert.match(response.text,/Studio photo/));
  await admin.post('/admin/media/'+photoMedia+'/delete').type('form').send({_csrf:csrfAdmin}).expect(409);
  await action('restore',1).expect(409);
  await action('restore',2).expect(303);
  await save({...photo,id:still,revision:3,title:'Updated photo'}).expect(303);
  assert.equal((await guest.get(feedPath+'&year=2025').expect(200)).body.items[0].title,'Updated photo');
  const galleryList=await admin.get(path).expect(200);
  assert.ok(galleryList.text.includes(`action="${path}/${still}/delete"`));
  await action('delete',4).expect(422);
  await action('delete',4,'delete').expect(303);
  assert.deepEqual((await guest.get(feedPath+'&year=2025').expect(200)).body.items,[]);
  await guest.get('/media/'+photoMedia).expect(200);
 }finally{
  for(const id of ids)await rows(db,'DELETE FROM cms_gallery_items WHERE id=?',[id]);
  await rows(db,'DELETE FROM cms_gallery_categories WHERE id=?',[category]);
  if(newsId)await rows(db,'DELETE FROM cms_entries WHERE id=?',[newsId]);
  for(const id of newsMedia)await rows(db,'DELETE FROM cms_media WHERE id=?',[id]);
 }
});

test('Gallery categories manage showreels and feed the five newest videos to the homepage',async()=>{
 const guest=request(app),path='/admin/gallery';
 const ids=[];
 const [category]=await rows(db,"SELECT id FROM cms_gallery_categories WHERE slug='kemsor-showreel'");
 const feed='/api/gallery?category=kemsor-showreel';
 const save=values=>admin.post(path+'/save').type('form').send({_csrf:csrfAdmin,category_id:category.id,kind:'video',item_date:'2026-03-03',...values});
 const video=await readFile(new URL('../../rain-temp/public/assets/motion-films/period-intrigue-preview.mp4',import.meta.url));
 const upload=await admin.post('/admin/media/upload').set('Accept','application/json')
  .field('_csrf',csrfAdmin).field('kind','video').field('alt','Test showreel')
  .attach('image',video,{filename:'showreel.mp4',contentType:'video/mp4'}).expect(201);
 const media=upload.body;
 try{
  await guest.get(path).expect(302);
  await editor.get(path).expect(403);
  await admin.get('/admin/showreels').expect(302).expect('Location',path+'?category=kemsor-showreel');
  const form=await admin.get(path+'/new?category=kemsor-showreel').expect(200);
  assert.match(form.text,/Publish item/);
  assert.match(form.text,/KEMSOR Showreel/);
  assert.match(form.text,/data-content-video/);
  const createCategory=agent=>agent.post(path+'/categories').type('form');
  await createCategory(admin).send({_csrf:csrfAdmin,name:'Behind the Scenes'}).expect(303).expect('Location',path+'?category=behind-the-scenes&saved=1');
  await createCategory(editor).send({_csrf:csrfEditor,name:'Blocked category'}).expect(403);
  await createCategory(admin).send({_csrf:csrfAdmin,name:'kemsor showreel'}).expect(409);
  const [other]=await rows(db,"SELECT id FROM cms_gallery_categories WHERE slug='behind-the-scenes'");
  const seeded=(await guest.get(feed).expect(200)).body.items;
  assert.deepEqual(seeded.map(item=>item.title),['City stories','Period worlds','Stories in motion','The big screen']);
  assert.match(seeded[0].destination,/\.mp4$/);
  await save({title:'Missing MP4',destination:'https://example.test/video'}).expect(422);
  await save({kind:'photo',title:'Wrong kind'}).expect(422);
  for(let i=0;i<7;i++){
   const metadata=i===5?{}:{title:'Studio showreel '+i,description:'Behind the scenes'};
   const response=await save({video_id:media.id,...metadata,...(i===6?{category_id:other.id}:{})}).expect(303);
   ids.push(Number(response.headers.location.match(/gallery\/(\d+)/)[1]));
  }
  const group=ids.slice(0,6).reverse();
  const home=await guest.get(feed+'&kind=video&latest=1').expect(200).expect('Cache-Control','no-store');
  assert.deepEqual(home.body.items.map(item=>item.id),group.slice(0,5));
  assert.equal(home.body.items[0].video_id,media.id);
  assert.equal(home.body.items[0].title,'');
  assert.match(home.body.items[0].posted_at,/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  const full=await guest.get(feed).expect(200);
  assert.deepEqual(full.body.items.map(item=>item.id),[...group,...seeded.map(item=>item.id)]);
  assert.ok(full.body.categories.some(option=>option.slug==='behind-the-scenes'));
  const all=(await guest.get('/api/gallery').expect(200)).body.items;
  assert.ok(ids.every(id=>all.some(item=>item.id===id)));
  await admin.get(path+'/'+group[0]).expect(200);
  await admin.post(path+'/'+group[0]+'/archive').type('form').send({_csrf:csrfAdmin,revision:1}).expect(303);
  const afterArchive=await guest.get(feed+'&latest=1').expect(200);
  assert.deepEqual(afterArchive.body.items.map(item=>item.id),group.slice(1));
  await admin.post(path+'/'+group[0]+'/restore').type('form').send({_csrf:csrfAdmin,revision:2}).expect(303);
  await admin.post(path+'/'+group[0]+'/delete').type('form').send({_csrf:csrfAdmin,revision:3,confirm:'delete'}).expect(303);
  assert.deepEqual((await guest.get(feed).expect(200)).body.items.map(item=>item.id),[...group.slice(1),...seeded.map(item=>item.id)]);
 }finally{
  for(const id of ids)await rows(db,'DELETE FROM cms_gallery_items WHERE id=?',[id]);
  await rows(db,"DELETE FROM cms_gallery_categories WHERE slug='behind-the-scenes'");
  await admin.post('/admin/media/'+media.id+'/delete').type('form').send({_csrf:csrfAdmin}).expect(302);
 }
});

test('Format pages and productions publish optional videos with a poster and caption',async()=>{
 await rows(db,'DELETE FROM cms_rate_limits');
 const [editor,csrf]=await login('publishing-editor');
 const video=(await rows(db,'SELECT id FROM cms_media WHERE mime="video/mp4" ORDER BY id DESC LIMIT 1'))[0];
 const image=(await rows(db,'SELECT id FROM cms_media WHERE mime="image/webp" ORDER BY id DESC LIMIT 1'))[0];
 const video_url=`/media/${video.id}/video.mp4`;
 for(const page of ['feature-films','series-ott','documentaries','productions']){
  const form=await editor.get(`/admin/content/new?type=page&page=${page}`).expect(200);assert.match(form.text,/data-content-video/);
  const fields={_csrf:csrf,type:'page',page,title:`Video section ${page}`,status:'draft',video_url,image_id:image.id,video_caption:'Official trailer'};
  await editor.post('/admin/content/save').type('form').send(await withContentVersion({...fields,image_id:''})).expect(422);
  await editor.post('/admin/content/save').type('form').send(await withContentVersion({...fields,video_caption:''})).expect(422);
  await editor.post('/admin/content/save').type('form').send(await withContentVersion({...fields,video_url:'javascript:alert(1)'})).expect(422);
  await editor.post('/admin/content/save').type('form').send(await withContentVersion(fields)).expect(302);
  const record=(await rows(db,'SELECT id FROM cms_entries WHERE title=?',[fields.title]))[0];
  assert.ok(!(await request(app).get('/api/site')).body.entries.some(e=>e.id===record.id));
  const preview=await editor.get(`/admin/content/${record.id}/preview`).expect(200);assert.ok(preview.text.includes(video_url));
  await editor.post('/admin/content/save').type('form').send(await withContentVersion({...fields,id:record.id,status:'published'})).expect(302);
  const entry=(await request(app).get('/api/site')).body.entries.find(e=>e.id===record.id);assert.equal(entry.metadata.video_url,video_url);assert.equal(entry.metadata.video_caption,'Official trailer');assert.ok(entry.image_url);
 }
 const production={_csrf:csrf,type:'production',title:'Video production fixture',status:'published',production_stage:'released',format:'Feature Films',video_url,image_id:image.id,video_caption:'Official teaser'};
 await editor.post('/admin/content/save').type('form').send(await withContentVersion(production)).expect(302);
 await editor.post(`/admin/media/${video.id}/delete`).type('form').send({_csrf:csrf}).expect(409);
 await editor.post('/admin/content/save').type('form').send(await withContentVersion({...production,type:'page',page:'about'})).expect(422);
 await editor.post('/admin/content/save').type('form').send(await withContentVersion({...production,video_url:'/media/999999/video.mp4'})).expect(422);
 await editor.post('/admin/content/save').type('form').send(await withContentVersion({...production,title:'Image-only production fixture',video_url:'',video_caption:''})).expect(302);
});

test('CMS page controls cover the shared frontend page registry and preserve homepage and news placements',async()=>{
 await rows(db,'DELETE FROM cms_rate_limits');
 const [editor,csrf]=await login('publishing-editor');
 const {sitemapPages}=await import('../../rain-temp/src/sitePages.js');
 const pages=JSON.parse(await readFile(new URL('../../shared/content-pages.json',import.meta.url),'utf8')).filter(page=>sitemapPages.some(item=>item.key===page.key));
 const {pageInfo}=await import('../../rain-temp/src/pageInfo.js');
 const controls=await admin.get('/admin/pages').expect(200);
 for(const page of pages){
  assert.ok(pageInfo[page.key],`Frontend page missing for ${page.key}`);
  const edit=await editor.get(`/admin/content/new?type=page&page=${page.key}`).expect(200);
  assert.ok(edit.text.includes(`value="${page.key}" selected`),`Missing page option ${page.key}`);
  await editor.post('/admin/content/save').type('form').send(await withContentVersion({_csrf:csrf,type:'page',page:page.key,title:`Registry audit ${page.key}`,body:'Synthetic page content',status:'published'})).expect(302);
  const list=await editor.get(`/admin/content?type=page&page=${page.key}`).expect(200);assert.ok(list.text.includes(`Registry audit ${page.key}`));
 }
 const publicEntries=(await request(app).get('/api/site')).body.entries;
 for(const page of pages)assert.ok(publicEntries.some(entry=>entry.type==='page'&&entry.metadata.page===page.key&&entry.title===`Registry audit ${page.key}`));
 assert.doesNotMatch(controls.text,/href="\/admin\/pages\/budgeting-scheduling"/);
 await editor.post('/admin/content/save').type('form').send(await withContentVersion({_csrf:csrf,type:'page',page:'not-a-page',title:'Invalid target',status:'published'})).expect(422);
 for(const home_slot of ['hero','section']){
  await editor.post('/admin/content/save').type('form').send(await withContentVersion({_csrf:csrf,type:'home',title:`Homepage audit ${home_slot}`,home_slot,status:'published'})).expect(302);
  assert.ok((await request(app).get('/api/site')).body.entries.some(entry=>entry.title===`Homepage audit ${home_slot}`&&entry.metadata.home_slot===home_slot));
 }
 const savedCategory=await editor.post('/admin/news-categories').type('form').send({_csrf:csrf,name:'Post-production'}).expect(201);
 await editor.post('/admin/news/save').type('form').send(await withContentVersion({_csrf:csrf,type:'news',title:'Category audit blog',category_ids:String(savedCategory.body.category.id),categories_present:'1',status:'published'})).expect(302);
 assert.equal((await request(app).get('/api/site')).body.entries.find(entry=>entry.title==='Category audit blog').metadata.category,'Post-production');
});

test('Public contact settings resolve to consistent links and fall back to approved defaults',async()=>{
 const {getStudioContacts,studioEmail,studioPhone}=await import('../../rain-temp/src/studioContact.js');
 const custom=getStudioContacts({contact_email:'studio@example.test',contact_phone:'+91 (123) 456-7890'});assert.equal(custom.email,'studio@example.test');assert.equal(custom.phone,'+91 (123) 456-7890');assert.equal(custom.phoneHref,'tel:+911234567890');
 assert.equal(getStudioContacts({contact_email:'bad',contact_phone:'sample'}).email,studioEmail);
 assert.equal(getStudioContacts().phone,studioPhone);
 await rows(db,'DELETE FROM cms_rate_limits');const [freshAdmin]=await login('upload-admin');
 const header=await freshAdmin.get('/admin/pages').expect(200);assert.ok(!header.text.includes('href="/admin/content?type=legal"'));
 await freshAdmin.get('/admin/pages/legal').expect(404);
});

test('Image placements save independently',async()=>{
 const key='images:%2Fpartner-with-us%2F';
 const url='/admin/site-content/edit?key='+encodeURIComponent(key);
 const [{key:first},{key:alt},{key:second}]=(await import('../src/site-modules.js')).siteModuleCatalogue.get(key).fields;
 const page=await editor.get(url).expect(200);
 assert.equal([...page.text.matchAll(/<form class="image-placement"/g)].length,5);
 const save=(field,revision,action,values={})=>editor.post('/admin/site-content/save')
  .set('Accept','application/json').type('form').send({
   _csrf:csrfEditor,module_key:key,placement:field.replace(/\.src$/,''),revision,action,...values,
  });
 await save(first,0,'publish',{
  ['value:'+first]:'https://example.test/first.webp',
  ['value:'+alt]:'First image description',
  ['value:'+second]:'https://example.test/ignored.webp',
 }).expect(200);
 await save(second,1,'publish',{['value:'+second]:'https://example.test/second.webp'}).expect(200);
 const reset=await save(first,2,'reset').expect(200);
 assert.equal(reset.body.revision,3);
 assert.equal(typeof reset.body.values[first],'string');
 const [record]=await rows(db,'SELECT draft,published FROM cms_site_modules WHERE module_key=?',[key]);
 assert.deepEqual(json(record.published),{[second]:'https://example.test/second.webp'});
 assert.deepEqual(json(record.draft),json(record.published));
});

test('Page section editors publish, reset and restore only their own fields',async()=>{
 const key='copy:BudgetingSchedulingPage';
 const url='/admin/site-content/edit?key=copy%3ABudgetingSchedulingPage';
 const hero='f4af5d1d710b1d01',budget='7f6045b8af131207';
 const index=await admin.get('/admin/pages').expect(200);
 const pageLinks=[...index.text.matchAll(/href="\/admin\/pages\/([a-z-]+)"/g)].map(match=>match[1]);
 assert.deepEqual(pageLinks.slice(0,17),[
  'home','about','leadership','how-we-work','partner-with-us','careers','gallery','awards',
  'production-services','co-productions','post-production','distribution-release','festival-awards',
  'artist-digital-media-studio','shoot-in-uttarakhand','productions','for-actors',
 ]);
 assert.equal(pageLinks[17],'press-media');
 assert.equal(new Set(pageLinks).size,pageLinks.length);
 for(const key of ['develop','story-script','packaging-talent','budgeting-scheduling'])assert.ok(!pageLinks.includes(key));
 const actors=await admin.get('/admin/pages/for-actors').expect(200);
 assert.match(actors.text,/<h1>For Actors<\/h1>/);
 assert.ok(actors.text.includes('href="/for-actors/"'));
 assert.match(actors.text,/key=hero%3Atalent-hunt/);
 assert.equal(pageLinks.length,18);
 assert.doesNotMatch(index.text,/Other website pages/);
 await admin.get('/admin/pages/budgeting-scheduling').expect(404);
 await editor.get('/admin/pages/unknown').expect(404);
 const {pageEditorGroups}=await import('../src/site-modules.js');
 const groups=await pageEditorGroups({execute:async()=>[[{module_key:'navigation',published:{'header.4.position':1,'header.0.position':5}}]]},'admin');
 assert.equal(groups[0].pages[0].href,'/admin/pages/productions');
 const directory=await editor.get(url).expect(200);
 assert.match(directory.text,/section=hero/);
 assert.match(directory.text,/section=budget/);
 assert.doesNotMatch(directory.text,/site-module-editor/);
 const faqLayout=await admin.get(url+'&section=faqs').expect(200);
 assert.match(faqLayout.text,/<h1>FAQs<\/h1>/);
 assert.match(faqLayout.text,/<h2>FAQ layout<\/h2>/);
 assert.match(faqLayout.text,/name="value:sections.questions.enabled"/);
 assert.match(faqLayout.text,/name="section_visibility" value="1"/);
 assert.doesNotMatch(faqLayout.text,/name="value:sections.questions.position"/);
 assert.match(faqLayout.text,/name="value:a7d6f37c4446acb1"/);
 assert.doesNotMatch(faqLayout.text,/name="value:d5d5b2524908a4ef"/);
 assert.match(faqLayout.text,/id="faq-questions"/);
 assert.match(faqLayout.text,/name="faq_question"/);
 const editorFaq=await editor.get(url+'&section=faqs').expect(200);
 assert.doesNotMatch(editorFaq.text,/name="faq_question"/);
 const faqEditor='/admin/site-content/edit?key=faq%3Abudgeting-scheduling';
 const faqOnly=await admin.get(faqEditor).expect(200);
 assert.match(faqOnly.text,/name="faq_question"/);
 assert.doesNotMatch(faqOnly.text,/name="value:sections.questions.enabled"|FAQ layout/);
 await editor.get(faqEditor).expect(403);
 await admin.post('/admin/site-content/save').type('form').send({
  _csrf:csrfAdmin,module_key:'faq:budgeting-scheduling',revision:0,action:'draft',
  faq_question:'Example FAQ question?',faq_answer:'Example FAQ answer.',
 }).expect(302).expect('Location',faqEditor+'&saved=1');
 assert.match((await admin.get(url+'&section=faqs').expect(200)).text,/Example FAQ question/);
 const form=await editor.get(url+'&section=budget').expect(200);
 assert.ok(form.text.includes(`name="value:${budget}"`));
 assert.match(form.text,/href="\/admin\/pages\/budgeting-scheduling"/);
 assert.ok(!form.text.includes(`name="value:${hero}"`));
 await editor.get(url+'&section=invalid').expect(404);

 const save=(section,revision,action,fields={})=>editor.post('/admin/site-content/save')
  .type('form').send({_csrf:csrfEditor,module_key:key,section,revision,action,...fields});
 const state=async()=>{
  const [record]=await rows(db,'SELECT draft,published FROM cms_site_modules WHERE module_key=?',[key]);
  return {draft:json(record.draft),published:json(record.published)};
 };
 await save('hero',0,'publish',{['value:'+hero]:'Live hero'}).expect(302);
 await save('hero',1,'draft',{['value:'+hero]:'Private hero draft'}).expect(302);
 await save('budget',2,'publish',{
  ['value:'+budget]:'Live budget',
  ['value:'+hero]:'Outside this section',
 }).expect(302).expect('Location',url+'&section=budget&saved=1');
 const [staff]=await rows(db,"SELECT id,role FROM cms_users WHERE email='editor@test.local'");
 const activity=(await buildDashboard(db,staff)).activity[0];
 assert.equal(activity.recordTitle,'Budgeting & Scheduling');
 assert.equal(activity.actionLabel,'Published');
 assert.equal(activity.context,'Budget');
 assert.match(activity.href,/section=budget$/);
 assert.match(activity.time.label,/IST$/);
 assert.deepEqual(await state(),{
  draft:{[hero]:'Private hero draft',[budget]:'Live budget'},
  published:{[hero]:'Live hero',[budget]:'Live budget'},
 });
 await save('budget',2,'reset').expect(409);
 await save('budget',3,'reset').expect(302);
 assert.deepEqual(await state(),{
  draft:{[hero]:'Private hero draft'},published:{[hero]:'Live hero'},
 });
 await save('budget',4,'restore',{restore_revision:3}).expect(302);
 assert.deepEqual(await state(),{
  draft:{[hero]:'Private hero draft',[budget]:'Live budget'},published:{[hero]:'Live hero'},
 });
 await save('faqs',5,'publish',{section_visibility:'1','value:sections.questions.position':'1'}).expect(302);
 assert.deepEqual((await state()).published,{[hero]:'Live hero','sections.questions.enabled':false});
});

test('Public menu keeps For Actors and exposes only available What We Do destinations',async()=>{
 const {applyNavigation}=await import('../../rain-temp/src/siteContent.js');
 const {headerMenu}=await import('../../rain-temp/src/menu-catalogue.js');
 const menu=applyNavigation(headerMenu,'header',{});
 assert.deepEqual(menu.map(item=>item.label),['Home Page','About Kemsor','What We Do','Shoot in Uttarakhand','Productions','For Actors','News']);
 assert.equal(menu[1].overview,'/about/');
 assert.deepEqual(menu[1].groups[0].links.map(item=>item.href),['/leadership/','/how-we-work/','/partner-with-us/','/careers/','/gallery/','/awards/']);
 const services=menu[2].groups[0].links;
 assert.deepEqual(services.map(item=>item.href),['/production-services/','/co-productions/','/post-production/','/release/distribution-release-support/','/release/festival-awards-strategy/','/artist-digital-media-studio/']);
 assert.equal(menu[5].href,'/for-actors/');
});

test('Header and footer navigation open and save independently',async()=>{
 const key='navigation',url='/admin/site-content/edit?key=navigation';
 const directory=await admin.get(url).expect(200);
 assert.match(directory.text,/section=header/);
 assert.match(directory.text,/section=footer/);
 assert.doesNotMatch(directory.text,/site-module-editor/);
 const {siteModuleCatalogue}=await import('../src/site-modules.js');
 const save=(section,revision,action,label)=>{
  const fields=siteModuleCatalogue.get(key).fields.filter(field=>field.key.startsWith(section+'.'));
  const body={_csrf:csrfAdmin,module_key:key,section,revision,action};
  for(const field of fields){
   if(field.type!=='boolean')body['value:'+field.key]=field.default;
   else if(field.default)body['value:'+field.key]='on';
  }
  if(label)body['value:'+fields.find(field=>field.key.endsWith('.label')).key]=label;
  return admin.post('/admin/site-content/save').type('form').send(body);
 };
 for(const [section,other] of [['header','footer'],['footer','header']]){
  const form=await admin.get(url+'&section='+section).expect(200);
  assert.ok(form.text.includes('name="value:'+section+'.'));
  assert.ok(!form.text.includes('name="value:'+other+'.'));
 }
 await editor.get(url+'&section=header').expect(403);
 try{
  await save('header',0,'publish','Test header navigation').expect(302)
   .expect('Location',url+'&section=header&saved=1');
  await save('footer',1,'publish','Test footer navigation').expect(302);
  const published=async()=>json((await rows(db,'SELECT published FROM cms_site_modules WHERE module_key=?',[key]))[0].published);
  const both=await published();
  assert.ok(Object.values(both).includes('Test header navigation'));
  assert.ok(Object.values(both).includes('Test footer navigation'));
  const header=(await admin.get(url+'&section=header').expect(200)).text;
  const footer=(await admin.get(url+'&section=footer').expect(200)).text;
  assert.match(header,/Header CTA/);
  assert.match(header,/name="value:header.cta.href"/);
  assert.match(header,/type="checkbox" name="value:header.0.enabled"/);
  assert.doesNotMatch(header,/name="value:header.0.label"/);
  assert.match(footer,/name="value:footer.social.facebook.enabled"/);
  assert.doesNotMatch(footer,/name="value:header.cta.label"/);

  const headerFields=siteModuleCatalogue.get(key).fields.filter(field=>field.key.startsWith('header.'));
  const optional=headerFields.find(field=>field.type==='boolean'&&!field.default);
  assert.equal(optional,undefined);
  const form={_csrf:csrfAdmin,module_key:key,section:'header',revision:2,action:'publish',menu_editor:'1'};
  for(const field of headerFields){
   if(field.type==='number')form['value:'+field.key]=field.default;
   if(field.type==='boolean'&&field.default)form['value:'+field.key]='on';
  }
  delete form['value:header.5.enabled'];
  form['value:header.0.position']='50';
  form['value:header.cta.label']='Contact the studio';
  form['value:header.cta.href']='/contact/';
  await admin.post('/admin/site-content/save').type('form').send(form).expect(302);
  const updated=await published();
  assert.ok(Object.values(updated).includes('Test header navigation'));
  assert.equal(updated['header.5.enabled'],false);
  assert.equal(updated['header.0.position'],50);
  assert.equal(updated['header.cta.label'],'Contact the studio');
  assert.match(header,/Add a page link/);
  const custom={...form,revision:3,menu_custom_links:'1',
   menu_link_label:'New page',menu_link_href:'/new-page/',
   menu_link_placement:'header.1.groups.0.links',menu_link_position:'after:0'};
  await admin.post('/admin/site-content/save').type('form').send({...custom,menu_link_href:'//external.example'}).expect(422);
  await admin.post('/admin/site-content/save').type('form').send({...custom,menu_link_position:'after:999'}).expect(422);
  await admin.post('/admin/site-content/save').type('form').send(custom).expect(302);
  const customPublished=await published();
  assert.deepEqual(customPublished['header.customLinks'],[{label:'New page',href:'/new-page/',placement:'header.1.groups.0.links',position:'after:0'}]);
  const {applyNavigation}=await import('../../rain-temp/src/siteContent.js');
  const {headerMenu,footerMenu}=await import('../../rain-temp/src/menu-catalogue.js');
  const arranged=applyNavigation(headerMenu,'header',customPublished);
  const studio=arranged.find(item=>item.id==='studio');
  assert.deepEqual(studio.groups[0].links.slice(0,2).map(link=>link.href),['/leadership/','/new-page/']);
  assert.doesNotMatch(header,/name="menu_link_position" type="number"/);
  assert.match(header,/name="menu_link_placement"/);
  await save('header',4,'reset').expect(302);
  assert.deepEqual(await published(),Object.fromEntries(Object.entries(both).filter(([field])=>field.startsWith('footer.'))));

  assert.match(footer,/name="menu_link_placement"/);
  assert.match(footer,/name="menu_link_position"/);
  assert.match(footer,/value="footer.1.links"/);
  const footerForm={_csrf:csrfAdmin,module_key:key,section:'footer',revision:5,action:'publish',menu_editor:'1',menu_custom_links:'1',
   menu_link_label:'New footer page',menu_link_href:'/new-footer-page/',menu_link_placement:'footer.1.links',menu_link_position:'after:0'};
  for(const field of siteModuleCatalogue.get(key).fields.filter(field=>field.key.startsWith('footer.'))){
   if(field.type==='number')footerForm['value:'+field.key]=field.default;
   if(field.type==='boolean'&&field.default)footerForm['value:'+field.key]='on';
  }
  await admin.post('/admin/site-content/save').type('form').send(footerForm).expect(302);
  const footerPublished=await published();
  const footerStudio=applyNavigation(footerMenu,'footer',footerPublished).find(group=>group.id==='studio');
  assert.deepEqual(footerStudio.links.slice(0,2).map(link=>link.href),['/','/new-footer-page/']);
  assert.match((await admin.get(url+'&section=footer').expect(200)).text,/value="\/new-footer-page\/"/);
 }finally{
  await rows(db,'DELETE FROM cms_site_module_revisions WHERE module_key=?',[key]);
  await rows(db,'DELETE FROM cms_site_modules WHERE module_key=?',[key]);
 }
});

test('Existing website content supports private drafts, optimistic publishing, defaults and restoration',async()=>{
 await rows(db,'DELETE FROM cms_rate_limits');const [admin,csrf]=await login('upload-admin'),[editor,editorCsrf]=await login('publishing-editor'),[manager]=await login('enquiry_manager');
 const {siteModuleCatalogue}=await import('../src/site-modules.js');const key='copy:ProductionsPage',module=siteModuleCatalogue.get(key),field=module.fields.find(f=>f.default.includes('Stories taking shape'))||module.fields[0];
 const body={_csrf:editorCsrf,module_key:key,revision:0,action:'draft'};for(const item of module.fields)body[`value:${item.key}`]=item.default;
 body[`value:${field.key}`]='An edited studio heading';
 await manager.get('/admin/site-content').expect(403);await editor.get('/admin/site-content').expect(302).expect('Location','/admin/pages');await editor.get('/admin/site-content/edit?key=navigation').expect(403);
 await editor.post('/admin/site-content/save').type('form').send(body).expect(302);
 assert.ok(!(await request(app).get('/api/site')).body.siteModules[key]);
 const multipart=editor.post('/admin/site-content/save');for(const [name,value]of Object.entries({...body,revision:1,action:'publish'}))multipart.field(name,String(value));await multipart.expect(302);
 let feed=(await request(app).get('/api/site')).body;assert.equal(feed.siteModules[key][field.key],'An edited studio heading');
 await editor.post('/admin/site-content/save').type('form').send({...body,revision:1,action:'publish'}).expect(409);
 const runtime=await import('../../rain-temp/src/siteContent.js');runtime.setSiteModules(feed.siteModules);assert.equal(runtime.cmsText('ProductionsPage',field.key,field.default),'An edited studio heading');const values=runtime.cmsData(()=>[runtime.cmsText('ProductionsPage',field.key,field.default)]);assert.deepEqual([...values],['An edited studio heading']);
 await editor.post('/admin/site-content/save').type('form').send({...body,revision:2,action:'reset'}).expect(302);feed=(await request(app).get('/api/site')).body;runtime.setSiteModules(feed.siteModules);assert.equal(values[0],field.default);
 await editor.post('/admin/site-content/save').type('form').send({...body,revision:3,action:'restore',restore_revision:2}).expect(302);const restored=(await rows(db,'SELECT draft,published FROM cms_site_modules WHERE module_key=?',[key]))[0];assert.equal(JSON.parse(restored.draft)[field.key],'An edited studio heading');assert.equal(restored.published,null);
 const navBody={_csrf:csrf,module_key:'navigation',revision:0,action:'draft'};for(const f of siteModuleCatalogue.get('navigation').fields)if(f.type==='boolean')navBody[`value:${f.key}`]='on';else navBody[`value:${f.key}`]=f.default;
 navBody['value:header.0.href']='javascript:alert(1)';await admin.post('/admin/site-content/save').type('form').send(navBody).expect(422);
});

test('CMS uploads PDF resources and subtitle tracks with validated media routes',async()=>{
 await rows(db,'DELETE FROM cms_rate_limits');const [editor,csrf]=await login('publishing-editor');
 const pdf=await editor.post('/admin/media/upload').set('Accept','application/json').field('_csrf',csrf).field('kind','document').field('alt','Press fact sheet').attach('image',Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF'),{filename:'facts.pdf',contentType:'application/pdf'}).expect(201);
 await request(app).get(pdf.body.url).expect(200).expect('Content-Type',/application\/pdf/);await request(app).get(`/media/${pdf.body.id}/video.mp4`).expect(404);
 const subtitle=await editor.post('/admin/media/upload').set('Accept','application/json').field('_csrf',csrf).field('kind','captions').field('alt','English subtitles').attach('image',Buffer.from('WEBVTT\n\n00:00.000 --> 00:02.000\nWelcome to the studio.\n'),{filename:'english.vtt',contentType:'text/vtt'}).expect(201);
 await request(app).get(subtitle.body.url).expect(200).expect('Content-Type',/text\/vtt/);
 await editor.post('/admin/media/upload').set('Accept','application/json').field('_csrf',csrf).field('kind','captions').field('alt','Bad captions').attach('image',Buffer.from('<script>bad</script>'),{filename:'bad.vtt',contentType:'text/vtt'}).expect(422);
 await editor.post('/admin/content/save').type('form').send(await withContentVersion({_csrf:csrf,type:'press_asset',title:'Uploaded fact sheet',asset_url:pdf.body.url,usage:'Editorial use',status:'published'})).expect(302);
 const pressCategory=(await editor.post('/admin/news-categories').type('form').send({_csrf:csrf,name:'Press Releases'})).body.category;
 await editor.post('/admin/news/save').type('form').send(await withContentVersion({_csrf:csrf,type:'news',title:'Uploaded PDF press release',category_ids:String(pressCategory.id),categories_present:'1',pdf_url:pdf.body.url,status:'published'})).expect(302);
});

test('Press kits publish approved downloads and preserve private production files',async()=>{
 await rows(db,'DELETE FROM cms_rate_limits');
 const [editor,csrf]=await login('publishing-editor');
 const form=await editor.get('/admin/content/new?type=press_asset').expect(200);
 assert.match(form.text,/Press kit downloads/);
 assert.match(form.text,/data-add-press-download="video"/);
 const production=(await rows(db,"SELECT id FROM cms_entries WHERE type='production' AND title='Synthetic project'"))[0];
 const existing=(await rows(db,"SELECT id FROM cms_media WHERE original_name='facts.pdf'"))[0];
 const upload=await editor.post('/admin/media/upload').set('Accept','application/json').field('_csrf',csrf)
  .field('kind','document').field('epk_private','true').field('alt','Private EPK')
  .attach('image',Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF'),{filename:'private-kit.pdf',contentType:'application/pdf'}).expect(201);
 const downloads=[
  {kind:'document',label:'Fact sheet',url:`/media/${existing.id}/document.pdf`},
  {kind:'link',label:'ZIP bundle',url:'https://example.test/press.zip'},
 ];
 const draft={_csrf:csrf,type:'press_asset',title:'Synthetic electronic press kit',status:'draft',
  summary:'For editorial coverage',usage:'Credit KEMSOR Studios',press_production_id:String(production.id),
  press_contact_email:'press@example.test',press_credits:'Director and crew',press_release_details:'Festival premiere',
  press_downloads:JSON.stringify(downloads)};
 const save=async(fields,status)=>editor.post('/admin/content/save').type('form').send(await withContentVersion(fields)).expect(status);
 await save({...draft,press_downloads:JSON.stringify([{kind:'document',label:'Private',url:upload.body.url}])},422);
 await save({...draft,press_downloads:JSON.stringify([{...downloads[0],kind:'image'}])},422);
 await save({...draft,status:'published',press_downloads:'[]'},422);
 await save(draft,302);
 const {id}=(await rows(db,"SELECT id FROM cms_entries WHERE title=?",[draft.title]))[0];
 assert.ok(!(await request(app).get('/api/site')).body.entries.some(entry=>entry.id===id));
 assert.match((await editor.get(`/admin/content/${id}`).expect(200)).text,/press@example\.test/);
 await save({...draft,id,status:'published'},302);
 const published=(await request(app).get('/api/site')).body.entries.find(entry=>entry.id===id);
 assert.deepEqual(published.metadata.press_downloads,downloads);
 assert.equal(published.metadata.press_production_id,Number(production.id));
 assert.equal(published.metadata.press_credits,draft.press_credits);
 assert.equal(published.metadata.press_release_details,draft.press_release_details);
 await request(app).get(downloads[0].url).expect(200).expect('Content-Disposition',/attachment/);
 await request(app).get(upload.body.url).expect(404);
 await save({...draft,id,status:'draft'},302);
 assert.ok(!(await request(app).get('/api/site')).body.entries.some(entry=>entry.id===id));
 await save({...draft,id,status:'published'},302);

 const list='/admin/content?type=press_asset';
 const path=`/admin/content/${id}/delete`;
 const action=`action="${path}"`;
 assert.ok((await admin.get(list).expect(200)).text.includes(action));
 assert.ok(!(await editor.get(list).expect(200)).text.includes(action));
 const {revision}=(await rows(db,'SELECT revision FROM cms_entries WHERE id=?',[id]))[0];
 await editor.post(path).type('form').send({_csrf:csrf,revision,confirm:'delete'}).expect(403);
 await admin.post(path).type('form').send({_csrf:csrfAdmin,revision}).expect(422);
 await admin.post(path).type('form').send({_csrf:csrfAdmin,revision:revision-1,confirm:'delete'}).expect(409);
 await admin.post(path).type('form').send({_csrf:csrfAdmin,revision,confirm:'delete'})
  .expect(303).expect('Location','/admin/content?type=press_asset&saved=1');
 assert.ok(!(await request(app).get('/api/site')).body.entries.some(entry=>entry.id===id));
 await request(app).get(downloads[0].url).expect(200);
});

test('News campaigns queue only confirmed topical subscribers and recheck consent before delivery',async()=>{
 await rows(db,'DELETE FROM cms_rate_limits');const [admin,csrf]=await login('upload-admin'),[editor]=await login('publishing-editor');
 const {createHmac}=await import('node:crypto');const {digest}=await import('../src/security.js');const {deliverReceipt}=await import('../src/mail.js');
 await rows(db,"UPDATE cms_email_outbox SET available_at=DATE_ADD(UTC_TIMESTAMP(),INTERVAL 1 DAY) WHERE status IN ('pending','sending')");
 const result=await rows(db,"INSERT INTO cms_news_subscriptions(email,status,topics,consent_version,consent_at) VALUES('campaign-fixture@example.test','active',?, 'test',UTC_TIMESTAMP())",[JSON.stringify(['Productions'])]);const subId=result.insertId;const token=createHmac('sha256',process.env.SESSION_SECRET).update(`news-unsubscribe:${subId}:campaign-fixture@example.test`).digest('hex');await rows(db,'UPDATE cms_news_subscriptions SET unsubscribe_hash=? WHERE id=?',[digest(token),subId]);
 const story=(await rows(db,"SELECT id FROM cms_entries WHERE type='news' AND status='published' AND published_at<=UTC_TIMESTAMP() LIMIT 1"))[0];
 await editor.get('/admin/news-campaigns').expect(403);
 await admin.post('/admin/news-campaigns').type('form').send({_csrf:csrf,news_id:story.id,subject:'Synthetic campaign',message:'Studio announcement for the isolated test only.',topics:'Productions'}).expect(302);
 const campaign=(await rows(db,"SELECT id FROM cms_news_campaigns WHERE subject='Synthetic campaign'"))[0];
 assert.equal((await rows(db,'SELECT COUNT(*) AS n FROM cms_email_outbox WHERE campaign_id=?',[campaign.id]))[0].n,0);
 await admin.get(`/admin/news-campaigns/${campaign.id}`).expect(200);await admin.post(`/admin/news-campaigns/${campaign.id}/queue`).type('form').send({_csrf:csrf}).expect(422);
 await admin.post(`/admin/news-campaigns/${campaign.id}/queue`).type('form').send({_csrf:csrf,confirm:'queue'}).expect(302);await admin.post(`/admin/news-campaigns/${campaign.id}/queue`).type('form').send({_csrf:csrf,confirm:'queue'}).expect(409);
 const emails=await rows(db,'SELECT * FROM cms_email_outbox WHERE campaign_id=?',[campaign.id]);assert.equal(emails.length,1);assert.match(emails[0].body,/unsubscribe\?token=/);
 await rows(db,"UPDATE cms_news_subscriptions SET status='unsubscribed' WHERE id=?",[subId]);let sent=0;await deliverReceipt(db,{sendMail:async()=>{sent++;return {accepted:['synthetic'],messageId:'test'}}},'studio@example.test','campaign');assert.equal(sent,0);assert.equal((await rows(db,'SELECT status FROM cms_email_outbox WHERE id=?',[emails[0].id]))[0].status,'cancelled');
});

test('Published-content pagination reaches every record without admitting later insertions',async()=>{
 for(let i=0;i<335;i++)await rows(db,"INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status,published_at) VALUES('page',?,?,'','',?,'published',UTC_TIMESTAMP())",[`Pagination content ${i}`,`pagination-content-${i}`,JSON.stringify({page:'about'})]);
 const expected=Number((await rows(db,"SELECT COUNT(*) AS n FROM cms_entries WHERE type<>'legal' AND status='published' AND published_at<=UTC_TIMESTAMP()"))[0].n);
 const first=(await request(app).get('/api/site').expect(200)).body;assert.equal(first.entries.length,300);assert.ok(first.nextCursor);
 await rows(db,"INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status,published_at) VALUES('page','Inserted later','inserted-later','','','{}','published',UTC_TIMESTAMP())");
 const records=[...first.entries];let cursor=first.nextCursor;while(cursor){const page=(await request(app).get('/api/site').query({cursor}).expect(200)).body;records.push(...page.entries);cursor=page.nextCursor;}
 assert.equal(records.length,expected);assert.equal(new Set(records.map(e=>e.id)).size,expected);assert.ok(!records.some(e=>e.slug==='inserted-later'));
 await request(app).get('/api/site?cursor=invalid').expect(422);
});

test('Legacy legal entry controls delegate to the managed editor and reject disconnected writes',async()=>{
 await rows(db,'DELETE FROM cms_rate_limits');const [admin,csrf]=await login('upload-admin'),[editor]=await login('publishing-editor');
 const inserted=await rows(db,"INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status,published_at) VALUES('legal','Preserved legacy legal record','preserved-legacy-legal-record','','','{}','published',UTC_TIMESTAMP())");
 await admin.get('/admin/content?type=legal').expect(302).expect('Location','/admin/manage/legal');await admin.get('/admin/content/new?type=legal').expect(302);
 await admin.get(`/admin/content/${inserted.insertId}`).expect(302);await editor.get(`/admin/content/${inserted.insertId}`).expect(403);
 await admin.post('/admin/content/save').type('form').send(await withContentVersion({_csrf:csrf,type:'legal',title:'Wrong publishing path',status:'published',page:'legal'})).expect(422);
 await admin.post(`/admin/content/${inserted.insertId}/archive`).type('form').send({_csrf:csrf}).expect(422);
 await admin.post('/admin/tables/content/bulk').type('form').send({_csrf:csrf,ids:[inserted.insertId],status:'archived'}).expect(422);
 const published=(await request(app).get('/api/site')).body;assert.ok(!published.entries.some(entry=>entry.id===inserted.insertId));
});

test('Media library lists video, PDF and subtitle assets with format filters and protected usage',async()=>{
 await rows(db,'DELETE FROM cms_rate_limits');const [admin]=await login('upload-admin');
 const all=await admin.get('/admin/media').expect(200);assert.match(all.text,/Media library/);assert.match(all.text,/clip\.mp4/);assert.match(all.text,/facts\.pdf/);assert.match(all.text,/english\.vtt/);
 const pdf=await admin.get('/admin/media?format=application%2Fpdf').expect(200);assert.match(pdf.text,/facts\.pdf/);assert.ok(!pdf.text.includes('clip.mp4'));
 const used=await admin.get('/admin/media?format=application%2Fpdf&usage=used').expect(200);assert.match(used.text,/facts\.pdf/);
});

test('Leadership portrait and supplied founder content have dedicated draft and publishing controls',async()=>{
 await rows(db,'DELETE FROM cms_rate_limits');const [editor,csrf]=await login('publishing-editor');const {siteModuleCatalogue}=await import('../src/site-modules.js');const module=siteModuleCatalogue.get('leadership');assert.ok(module);
 const defaults=JSON.parse(await readFile(new URL('../../shared/leadership-content.json',import.meta.url),'utf8'));assert.equal(defaults.name,'Dev Raturi');assert.equal(defaults.screenWork.length,3);assert.ok(defaults.paragraphs.some(text=>text.includes('December 2026')));
 const form=await editor.get('/admin/site-content/edit?key=leadership').expect(200);assert.match(form.text,/Portrait image/);assert.match(form.text,/data-image-url/);
 const body={_csrf:csrf,module_key:'leadership',revision:0,action:'draft'};for(const field of module.fields)body[`value:${field.key}`]=field.default;
 body['value:quote']='Synthetic private quote';await editor.post('/admin/site-content/save').type('form').send(body).expect(302);assert.ok(!(await request(app).get('/api/site')).body.siteModules.leadership);
 await editor.post('/admin/site-content/save').type('form').send({...body,revision:1,action:'publish'}).expect(302);assert.equal((await request(app).get('/api/site')).body.siteModules.leadership.quote,'Synthetic private quote');
});

test('KPI workspace enforces roles, provenance, stale writes and business-outcome evidence',async()=>{
 for(const [key,role] of [['kpi-admin','admin'],['kpi-editor','editor'],['kpi-manager','enquiry_manager']])await rows(db,'INSERT INTO cms_users(name,email,password_hash,role) VALUES(?,?,?,?)',[key,`${key}@test.local`,await hashPassword('A-secure-test-password'),role]);
 const [admin,csrfAdmin]=await login('kpi-admin'),[editor]=await login('kpi-editor'),[manager,csrfManager]=await login('kpi-manager');
 const {buildScorecard,periodFor}=await import('../src/kpi.js');
 for(const url of ['/admin/kpi','/admin/kpi/settings','/admin/kpi/export.csv'])await request(app).get(url).expect(302);
 await editor.get('/admin/kpi').expect(403);await editor.get('/admin/kpi/export.csv').expect(403);
 await manager.get('/admin/kpi/settings').expect(403);
 await admin.post('/admin/kpi/settings').type('form').send({version:'1'}).expect(403);
 const setting={_csrf:csrfAdmin,version:'1',categories:['business','production'],amberPercent:'80','weekly:leads':'3','weekly:converted':'1','weekly:conversion_rate':'30','weekly:sessions':'100','weekly:operation_failures':'0'};
 await manager.post('/admin/kpi/settings').type('form').send({...setting,_csrf:csrfManager}).expect(403);
 await admin.post('/admin/kpi/settings').type('form').send(setting).expect(302);
 await admin.post('/admin/kpi/settings').type('form').send(setting).expect(409);
 const ids=[];
 const add=async(category,status,at)=>{const r=await rows(db,'INSERT INTO cms_enquiries(category,name,email,subject,message,status,consent_at,consent_version,created_at,source) VALUES(?,?,?,?,?,?,UTC_TIMESTAMP(),?,?,?)',[category,'KPI synthetic person','kpi-person@test.local','KPI fixture','Synthetic test enquiry',status,'test',at,'=source-formula']);ids.push(r.insertId);return r.insertId;};
 const first=await add('business','closed','2025-01-06 00:00:00');
 const second=await add('production','converted','2025-01-12 23:59:59');
 await add('business','spam','2025-01-08 10:00:00');await add('careers','converted','2025-01-08 10:00:00');
 await add('business','new','2025-01-13 00:00:00');
 for(const [id,to,when]of [[first,'qualified','2025-01-07 10:00:00'],[first,'closed','2025-01-08 10:00:00'],[second,'converted','2025-01-12 23:59:59'],[first,'converted','2025-01-13 00:00:00']])await rows(db,'INSERT INTO cms_enquiry_history(enquiry_id,to_status,created_at) VALUES(?,?,?)',[id,to,when]);
 const previous=await add('business','converted','2024-12-30 10:00:00');
 await rows(db,"INSERT INTO cms_enquiry_history(enquiry_id,to_status,created_at) VALUES(?,'converted','2024-12-31 10:00:00')",[previous]);
 const period=periodFor('weekly','2025-01-08');let card=await buildScorecard(db,period);
 const metric=key=>card.metrics.find(m=>m.key===key);
 assert.equal(metric('leads').actual,2);assert.equal(metric('qualified').actual,2);assert.equal(metric('converted').actual,1);assert.equal(metric('conversion_rate').actual,50);assert.equal(metric('converted').previous,1);assert.equal(metric('sessions').actual,null);assert.equal(metric('search_ctr').actual,null);
 const input={_csrf:csrfAdmin,cadence:'weekly',date:'2025-01-08',version:'0',sessions:'100',engaged_sessions:'60',organic_sessions:'20',tracked_enquiries:'5',ga4_reference:'=GA4 export 2025-01-06',ga4_filters:'Property 123, UTC, successful enquiry event, all traffic',ga4_extracted_on:'2025-01-14',search_clicks:'5',search_impressions:'100',gsc_reference:'GSC exact week export',gsc_filters:'KEMSOR domain, web search, all devices, source timezone',gsc_extracted_on:'2025-01-14',executive:'Two business enquiries; one converted milestone.',observations:'Outcomes reviewed independently from traffic.',root_causes:'Cohort evidence reviewed.',seo_review:'Five search clicks from the referenced export.',technical_review:'No uptime or security certification inferred.'};
 await manager.post('/admin/kpi/inputs').type('form').send({...input,_csrf:csrfManager}).expect(403);
 await admin.post('/admin/kpi/inputs').type('form').send({...input,ga4_reference:''}).expect(422);
 await admin.post('/admin/kpi/inputs').type('form').send(input).expect(302);
 await admin.post('/admin/kpi/inputs').type('form').send(input).expect(409);
 card=await buildScorecard(db,period);assert.equal(metric('engagement_rate').actual,60);assert.equal(metric('search_ctr').actual,5);
 await manager.get('/admin/kpi?cadence=weekly&date=2025-01-08').expect(200).expect(/Target vs actual/);
 for(const cadence of ['monthly','quarterly'])await admin.get(`/admin/kpi?cadence=${cadence}&date=2025-01-08`).expect(200);
 await admin.get('/admin/kpi?date=2025-02-30').expect(422);
 const owner=(await rows(db,"SELECT id FROM cms_users WHERE email='kpi-manager@test.local'"))[0].id;
 await manager.post('/admin/kpi/actions').type('form').send({_csrf:csrfManager,cadence:'weekly',date:period.start,title:'Improve qualified lead conversion',metric_key:'converted',owner_id:String(owner),due_date:'2025-01-20',expected_outcome:'Convert one additional qualified lead.'}).expect(302);
 const action=(await rows(db,'SELECT * FROM cms_kpi_actions ORDER BY id DESC LIMIT 1'))[0];
 await manager.post(`/admin/kpi/actions/${action.id}`).type('form').send({_csrf:csrfManager,version:'1',status:'done',evidence:''}).expect(422);
 await manager.post(`/admin/kpi/actions/${action.id}`).type('form').send({_csrf:csrfManager,version:'1',status:'in_progress',evidence:'Review started.'}).expect(302);
 await manager.post(`/admin/kpi/actions/${action.id}`).type('form').send({_csrf:csrfManager,version:'1',status:'done',evidence:'Recorded conversion reviewed.'}).expect(409);
 const create={_csrf:csrfManager,cadence:'weekly',date:period.start,configuration_version:'2',input_version:'1'};
 await manager.post('/admin/kpi/snapshots').type('form').send({...create,input_version:'0'}).expect(409);
 const response=await manager.post('/admin/kpi/snapshots').type('form').send(create).expect(302);
 const reportUrl=response.headers.location.split('?')[0],id=reportUrl.split('/').at(-1);
 await admin.get(reportUrl).expect(200).expect(/frozen/);
 const summary=await admin.get(reportUrl+'?view=summary').expect(200);assert.match(summary.text,/kpi-summary-view/);assert.match(summary.text,/KPI comparison chart/);
 await manager.post(reportUrl+'/approve').type('form').send({_csrf:csrfManager,confirm:'approve'}).expect(403);
 await admin.post(reportUrl+'/approve').type('form').send({_csrf:csrfAdmin,confirm:'approve'}).expect(302);
 await admin.post(reportUrl+'/approve').type('form').send({_csrf:csrfAdmin,confirm:'approve'}).expect(409);
 const csv=await manager.get('/admin/kpi/export.csv?report='+id).expect(200).expect('Content-Type',/text\/csv/);
 assert.match(csv.text,/Approved/);assert.match(csv.text,/"in progress","1"/);
 const dashboard=await admin.get("/admin/kpi?cadence=weekly&date=2025-01-08").expect(200);
 await admin.get("/admin/kpi?cadence=weekly&date=2025-01-08&view=work").expect(200).expect(/Improve qualified lead conversion/);
 for(const text of [dashboard.text,summary.text,csv.text])assert.doesNotMatch(text,/=GA4 export|kpi-person@test.local|Review started|Improve qualified lead conversion/);
 const original=(await rows(db,'SELECT snapshot FROM cms_kpi_reports WHERE id=?',[id]))[0].snapshot;
 await admin.post('/admin/kpi/inputs').type('form').send({...input,version:'1',sessions:'200'}).expect(302);
 for(const enquiry of ids)await rows(db,'DELETE FROM cms_enquiries WHERE id=?',[enquiry]);
 const after=(await rows(db,'SELECT snapshot FROM cms_kpi_reports WHERE id=?',[id]))[0].snapshot;
 assert.deepEqual(after,original);const frozen=typeof after==='string'?JSON.parse(after):after;assert.equal(frozen.metrics.find(m=>m.key==='sessions').actual,100);assert.equal(frozen.metrics.find(m=>m.key==='leads').actual,2);
 const live=await buildScorecard(db,period);assert.equal(live.metrics.find(m=>m.key==='leads').actual,0);assert.equal(live.metrics.find(m=>m.key==='conversion_rate').actual,null);
});
test('KPI approval rejects incomplete commentary and provisional period snapshots',async()=>{
 const [admin,csrfAdmin]=await login('kpi-admin');
 const period={_csrf:csrfAdmin,cadence:'weekly',date:'2025-02-03',configuration_version:'2',input_version:'0'};
 const create=await admin.post('/admin/kpi/snapshots').type('form').send(period).expect(302);
 await admin.post(create.headers.location.split('?')[0]+'/approve').type('form').send({_csrf:csrfAdmin,confirm:'approve'}).expect(422);
 const current=await admin.post('/admin/kpi/snapshots').type('form').send({...period,date:new Date().toISOString().slice(0,10)}).expect(302);
 await admin.post(current.headers.location.split('?')[0]+'/approve').type('form').send({_csrf:csrfAdmin,confirm:'approve'}).expect(422);
});

test('Scheduled KPI drafts are opt-in, deduplicated and never auto-approved',async()=>{
 const {generateDueReports}=await import('../src/kpi-worker.js');
 assert.deepEqual(await generateDueReports(db,'2025-03-10'),[]);
 const setting=(await rows(db,'SELECT configuration FROM cms_kpi_settings WHERE id=1'))[0];
 const config=typeof setting.configuration==='string'?JSON.parse(setting.configuration):setting.configuration;
 await rows(db,'UPDATE cms_kpi_settings SET configuration=? WHERE id=1',[JSON.stringify({...config,automaticDrafts:true})]);
 const generated=await generateDueReports(db,'2025-03-10');assert.equal(generated.length,3);
 assert.deepEqual(await generateDueReports(db,'2025-03-10'),[]);
 const reports=await rows(db,'SELECT * FROM cms_kpi_reports WHERE automatic_key IS NOT NULL');
 assert.deepEqual(new Set(reports.map(r=>r.cadence)),new Set(['weekly','monthly','quarterly']));
 for(const report of reports){assert.equal(report.approved_at,null);const snapshot=typeof report.snapshot==='string'?JSON.parse(report.snapshot):report.snapshot;assert.equal(snapshot.origin,'scheduled');assert.equal(snapshot.period.inProgress,false);}
 await rows(db,'UPDATE cms_kpi_settings SET configuration=? WHERE id=1',[JSON.stringify({...config,automaticDrafts:false})]);
 assert.deepEqual(await generateDueReports(db,'2025-04-01'),[]);
});

test('Editorial copy migration preserves legal wording, custom copy, CMS keys and revision history',async()=>{
 const {executeMigration}=await import('../src/run-migration.js');
 const updates=JSON.parse(await readFile(new URL('../../shared/editorial-copy-updates.json',import.meta.url),'utf8'));
 const before='Bring us your story — at any stage.',after=updates[before];
 const original={headline:before,custom:'Studio-approved custom copy',url:'/productions/'};
 await rows(db,'INSERT INTO cms_site_modules(module_key,draft,published,revision) VALUES(?,?,?,1)',['copy-review-fixture',JSON.stringify(original),JSON.stringify(original)]);
 const hero=(await rows(db,"INSERT INTO cms_managed_content(kind,slug,draft,published) VALUES('hero','copy-review-hero',?,?)",[JSON.stringify({title:before}),JSON.stringify({title:before})])).insertId;
 const legal=(await rows(db,"INSERT INTO cms_managed_content(kind,slug,draft,published) VALUES('legal','copy-review-legal',?,?)",[JSON.stringify({title:'Terms',content:before}),JSON.stringify({title:'Terms',content:before})])).insertId;
 const article=(await rows(db,"INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status) VALUES('news',?,'copy-review-story',?,?,?,'published')",[before,before,`First paragraph.\n\n${before}`,JSON.stringify({rich_text:{type:'doc',content:[{type:'paragraph',content:[{type:'text',text:before}]}]}})])).insertId;
 await rows(db,'INSERT INTO cms_settings(name,value) VALUES(?,?) ON DUPLICATE KEY UPDATE value=VALUES(value)',['footer_description',JSON.stringify('From the first idea to the finished frame.\r\nBring us your story — we’ll find the next step.')]);
 await executeMigration(db,await readFile(new URL('../migrations/025_editorial_copy_review.sql',import.meta.url),'utf8'));
 const decode=v=>typeof v==='string'?JSON.parse(v):v;
 const module=(await rows(db,"SELECT * FROM cms_site_modules WHERE module_key='copy-review-fixture'"))[0];assert.equal(module.revision,2);assert.deepEqual(decode(module.published),{...original,headline:after});
 const history=await rows(db,"SELECT * FROM cms_site_module_revisions WHERE module_key='copy-review-fixture' ORDER BY revision");assert.equal(history.length,2);assert.equal(decode(history[0].snapshot).published.headline,before);assert.equal(decode(history[1].snapshot).published.headline,after);
 const h=(await rows(db,'SELECT * FROM cms_managed_content WHERE id=?',[hero]))[0];assert.equal(h.revision,2);assert.equal(decode(h.published).title,after);
 assert.equal(decode((await rows(db,'SELECT published FROM cms_managed_content WHERE id=?',[legal]))[0].published).content,before);
 const entry=(await rows(db,'SELECT * FROM cms_entries WHERE id=?',[article]))[0];assert.equal(entry.title,after);assert.match(entry.body,/Bring us your story at any stage\./);assert.equal(decode(entry.metadata).rich_text.content[0].content[0].text,after);
 assert.equal((await settings(db)).footer_description,'For production enquiries and collaborations,\nget in touch with the studio.');
 // A deployment retry does not rewrite matching custom values or add duplicate revisions.
 await executeMigration(db,await readFile(new URL('../migrations/025_editorial_copy_review.sql',import.meta.url),'utf8'));
 assert.equal((await rows(db,"SELECT revision FROM cms_site_modules WHERE module_key='copy-review-fixture'"))[0].revision,2);
});

test('Client contact correction separates landline, calls and WhatsApp, and remains CMS editable',async()=>{
 const {executeMigration}=await import('../src/run-migration.js');
 await executeMigration(db,await readFile(new URL('../migrations/026_client_contact_details.sql',import.meta.url),'utf8'));
 const values=(await request(app).get('/api/site').expect(200)).body.settings;
 assert.equal(values.contact_phone,'8679997765');assert.equal(values.contact_landline,'0135-4097742');assert.equal(values.contact_whatsapp,'8679997761');assert.equal(values.contact_website,'https://www.kemsorstudios.com');assert.match(values.contact_address,/Indraprasth Colony/);assert.match(values.contact_address,/248001/);assert.equal(values.map_location,values.contact_address);
 const [account,csrf]=await login('kpi-admin');
 const form=await account.get('/admin/settings').expect(200);assert.match(form.text,/Mobile \(calls only\)/);assert.match(form.text,/WhatsApp only/);
 for(const update of [{contact_landline:'javascript:alert(1)'},{contact_whatsapp:'https://example.test'},{contact_website:'javascript:alert(1)'},{contact_website:'https://user:secret@example.test/'}])await account.post('/admin/settings').type('form').send({_csrf:csrf,...update}).expect(422);
 const response=await account.post('/admin/settings').field('_csrf',csrf).field('contact_phone','8679997765').field('contact_landline','0135-4097742').field('contact_whatsapp','8679997761').field('contact_website','https://www.kemsorstudios.com').field('contact_address',values.contact_address).field('contact_note','').field('map_location',values.contact_address).field('map_caption','Nathanpur, Dehradun').field('footer_kicker','Studio').field('footer_title','Talk to').field('footer_accent','KEMSOR').field('footer_description','Contact our team.').field('footer_cta_label','Contact').field('footer_copyright','KEMSOR').field('footer_social_label','Follow us').field('facebook','').field('instagram','').field('youtube','').field('linkedin','').field('script_terms','').field('script_terms_version','').field('privacy_notice','').field('consent_version','').field('contact_email','info@kemsorstudio.com').field('extra1','').field('extra2','').field('extra3','').expect(302);
 assert.equal(response.headers.location,'/admin/settings?saved=1');
 const saved=(await request(app).get('/api/site')).body.settings;assert.equal(saved.contact_landline,'0135-4097742');assert.equal(saved.contact_whatsapp,'8679997761');
 const {getStudioContacts,internationalPhone}=await import('../../rain-temp/src/studioContact.js');
 const contacts=getStudioContacts(saved);assert.equal(contacts.phoneHref,'tel:+918679997765');assert.equal(contacts.landlineHref,'tel:+911354097742');assert.equal(contacts.whatsappHref,'https://wa.me/918679997761');assert.equal(contacts.websiteLabel,'www.kemsorstudios.com');assert.equal(internationalPhone('+44 20 7946 0018'),'+442079460018');
 assert.equal(getStudioContacts({contact_whatsapp:'',contact_landline:'',contact_website:''}).whatsappHref,'');
});


test('Contact and Partnership inboxes and exports show separate enquiry records',async()=>{
 const fixtures=[['Contact brand fixture','brand','/contact/?category=brand'],['Contact press fixture','press','/contact/'],['Partner contact fixture','production','/contact/?partner=filmmakers'],['Other source fixture','brand','/partner-with-us/'],['Legacy source fixture','general','website'],['Marked creative fixture','creative','/contact/?category=creative&via=partnership'],['General creative fixture','creative','/contact/?category=creative'],['Direct partner fixture','general','/partner-with-us/']];
 const ids=[];
 try{
  for(const [subject,category,source] of fixtures)ids.push((await rows(db,'INSERT INTO cms_enquiries(category,name,email,subject,message,consent_at,consent_version,source) VALUES(?,?,?,?,?,UTC_TIMESTAMP(),?,?)',[category,'Inbox fixture','inbox@test.local',subject,'Synthetic only','test',source])).insertId);
  const inbox=await manager.get('/admin/enquiries?q=fixture').expect(200);
  const inboxRows=inbox.text.slice(inbox.text.indexOf('<tbody>'),inbox.text.indexOf('</tbody>'));
  for(const subject of ['Contact press fixture','General creative fixture'])assert.ok(inboxRows.includes(subject));
  for(const subject of ['Contact brand fixture','Partner contact fixture','Other source fixture','Legacy source fixture','Marked creative fixture','Direct partner fixture'])assert.ok(!inboxRows.includes(subject));
  const categories=JSON.parse(await readFile(new URL('../../shared/enquiry-categories.json',import.meta.url),'utf8'));
  const {partnershipOnlyCategories}=await import('../../shared/partnership-enquiry.js');
  for(const key of Object.keys(categories))assert.equal(inbox.text.includes(`value="${key}"`),!partnershipOnlyCategories.includes(key));
  const filtered=await manager.get('/admin/enquiries?category=brand&q=fixture').expect(200);
  filtered.text=filtered.text.slice(filtered.text.indexOf('<tbody>'),filtered.text.indexOf('</tbody>'));
  assert.ok(!filtered.text.includes('Contact brand fixture'));assert.ok(!filtered.text.includes('Contact press fixture'));assert.ok(!filtered.text.includes('Other source fixture'));
  const other=await manager.get('/admin/enquiries?section=other&q=fixture').expect(200);
  other.text=other.text.slice(other.text.indexOf('<tbody>'),other.text.indexOf('</tbody>'));
  assert.ok(!other.text.includes('Other source fixture'));assert.ok(other.text.includes('Legacy source fixture'));assert.ok(!other.text.includes('Contact brand fixture'));
  const csv=await manager.get('/admin/enquiries/export.csv?category=brand&q=fixture').expect(200);
  assert.ok(!csv.text.includes('Contact brand fixture'));assert.ok(!csv.text.includes('Other source fixture'));
  const otherCsv=await manager.get('/admin/enquiries/export.csv?section=other&category=brand&q=fixture').expect(200);
  assert.ok(!otherCsv.text.includes('Other source fixture'));assert.ok(!otherCsv.text.includes('Contact brand fixture'));
  const partnershipUrl='/admin/enquiries?section=partnerships&q=fixture';
  await editor.get(partnershipUrl).expect(403);
  const partnerships=await manager.get(partnershipUrl).expect(200);
  assert.match(partnerships.text,/<h1>Partnership enquiries<\/h1>/);
  assert.match(partnerships.text,/href="\/admin\/enquiries\?section=partnerships" aria-current="page"/);
  const partnershipRows=partnerships.text.slice(partnerships.text.indexOf('<tbody>'),partnerships.text.indexOf('</tbody>'));
  const partnershipCsv=await manager.get('/admin/enquiries/export.csv?section=partnerships&q=fixture').expect(200);
  for(const subject of ['Contact brand fixture','Partner contact fixture','Other source fixture','Marked creative fixture','Direct partner fixture']){
   assert.ok(partnershipRows.includes(subject));assert.ok(partnershipCsv.text.includes(subject));
  }
  for(const subject of ['Contact press fixture','Legacy source fixture','General creative fixture']){
   assert.ok(!partnershipRows.includes(subject));assert.ok(!partnershipCsv.text.includes(subject));
  }
  const detail=await manager.get(`/admin/enquiries/${ids[0]}?return_to=${encodeURIComponent(partnershipUrl)}`).expect(200);
  assert.ok(detail.text.includes('href="/admin/enquiries?section=partnerships&amp;q=fixture"'));
 }finally{for(const id of ids)await rows(db,'DELETE FROM cms_enquiries WHERE id=?',[id]);}
});

test('The partnership form records its intake separately and emails a receipt',async()=>{
 await rows(db,'DELETE FROM cms_rate_limits');
 const [configured]=await rows(db,"SELECT value FROM cms_settings WHERE name='enquiries_enabled'");
 await rows(db,"INSERT INTO cms_settings(name,value) VALUES('enquiries_enabled','true') ON DUPLICATE KEY UPDATE value=VALUES(value)");
 const guest=request.agent(app),csrf=(await guest.get('/api/csrf')).body.token;
 const input={name:'Partnership test',email:'partnership-form@example.test',category:'production',
  source:'/contact/',subject:'Dedicated partnership test',message:'Test partnership submission',consent:true};
 const submit=fields=>guest.post('/api/partnership-enquiries').set('X-CSRF-Token',csrf).send({...input,...fields});
 let id;
 try{
  await submit({category:'press'}).expect(422);
  await submit({consent:false}).expect(422);
  const response=await submit({}).expect(201);
  const [entry]=await rows(db,'SELECT id,source,partnership_form FROM cms_enquiries WHERE email=?',[input.email]);
  id=entry.id;
  assert.equal(entry.source,'/partner-with-us/');
  assert.equal(entry.partnership_form,1);
  await checkFormEmail(response.body.reference,input.email);

  await rows(db,"UPDATE cms_enquiries SET source='/contact/' WHERE id=?",[id]);
  const contact=await manager.get('/admin/enquiries?q=Dedicated+partnership+test').expect(200);
  assert.doesNotMatch(contact.text.match(/<tbody>[\s\S]*?<\/tbody>/)?.[0]||'',/Dedicated partnership test/);
  const partnership=await manager.get('/admin/enquiries?section=partnerships&q=Dedicated+partnership+test').expect(200);
  assert.match(partnership.text.match(/<tbody>[\s\S]*?<\/tbody>/)?.[0]||'',/Dedicated partnership test/);
  const detail=await manager.get('/admin/enquiries/'+id).expect(200);
  assert.match(detail.text,/Back to partnership enquiries/);
  assert.match(detail.text,/Partnership form/);
 }finally{
  if(id)await rows(db,'DELETE FROM cms_enquiries WHERE id=?',[id]);
  await rows(db,"DELETE FROM cms_email_outbox WHERE recipient=?",[input.email]);
  if(configured)await rows(db,"UPDATE cms_settings SET value=? WHERE name='enquiries_enabled'",[configured.value]);
  else await rows(db,"DELETE FROM cms_settings WHERE name='enquiries_enabled'");
  await rows(db,'DELETE FROM cms_rate_limits');
 }
});

test('Artist Studio enquiries have a dedicated inbox and preserve former popup submissions',async()=>{
 await rows(db,'DELETE FROM cms_rate_limits');
 const [configured]=await rows(db,"SELECT value FROM cms_settings WHERE name='enquiries_enabled'");
 await rows(db,"INSERT INTO cms_settings(name,value) VALUES('enquiries_enabled','true') ON DUPLICATE KEY UPDATE value=VALUES(value)");
 const guest=request.agent(app),csrf=(await guest.get('/api/csrf')).body.token;
 const input={name:'Artist Studio inbox fixture',email:'artist-studio-form@example.test',
  contact_phone:'9876543210',contact_phone_code:'+91',shoot_goal:'Launching a podcast',
  source:'/contact/',category:'partnerships',subject:'Client supplied title',message:'One episode with three guests.',consent:true};
 const submit=fields=>guest.post('/api/artist-studio-enquiries').set('X-CSRF-Token',csrf).send({...input,...fields});
 const ids=[];
 try{
  await submit({shoot_goal:'Unknown goal'}).expect(422);
  await submit({contact_phone:''}).expect(422);
  const response=await submit({}).expect(201);
  const [entry]=await rows(db,'SELECT * FROM cms_enquiries WHERE email=?',[input.email]);
  ids.push(entry.id);
  assert.equal(entry.artist_studio_form,1);
  assert.equal(entry.category,'creative');
  assert.equal(entry.subject,'Artist & Digital Media Studio');
  assert.equal(entry.source,'/artist-digital-media-studio/enquiry/');
  assert.equal(entry.contact_phone,'+919876543210');
  assert.equal(entry.shoot_goal,input.shoot_goal);
  await checkFormEmail(response.body.reference,input.email);

  const historic=await rows(db,`INSERT INTO cms_enquiries(category,name,email,subject,message,source,consent_at,consent_version)
    VALUES('creative','Artist Studio historic fixture','artist-studio-history@example.test',
    'Artist & Digital Media Studio','Shoot goal: Getting cast','/artist-digital-media-studio/',UTC_TIMESTAMP(),'test')`);
  ids.push(historic.insertId);
  const inbox='/admin/enquiries?section=artist-studio&q=fixture';
  await editor.get(inbox).expect(403);
  const listing=await manager.get(inbox).expect(200);
  assert.match(listing.text,/<h1>Artist Studio enquiries<\/h1>/);
  const table=listing.text.match(/<tbody>[\s\S]*?<\/tbody>/)?.[0]||'';
  assert.match(table,/Launching a podcast/);
  assert.match(table,/Artist Studio historic fixture/);
  const csv=await manager.get('/admin/enquiries/export.csv?section=artist-studio&q=fixture').expect(200);
  assert.match(csv.text,/contact_phone,shoot_goal/);
  assert.match(csv.text,/Launching a podcast/);
  for(const section of ['contact','other','partnerships']){
   const list=await manager.get('/admin/enquiries?section='+section+'&q=fixture').expect(200);
   assert.doesNotMatch(list.text.match(/<tbody>[\s\S]*?<\/tbody>/)?.[0]||'',/Artist Studio (?:inbox|historic) fixture/);
  }
  const detail=await manager.get('/admin/enquiries/'+entry.id).expect(200);
  assert.match(detail.text,/Back to Artist Studio enquiries/);
  assert.match(detail.text,/One episode with three guests/);
 }finally{
  for(const id of ids)await rows(db,'DELETE FROM cms_enquiries WHERE id=?',[id]);
  await rows(db,'DELETE FROM cms_email_outbox WHERE recipient=?',[input.email]);
  if(configured)await rows(db,"UPDATE cms_settings SET value=? WHERE name='enquiries_enabled'",[configured.value]);
  else await rows(db,"DELETE FROM cms_settings WHERE name='enquiries_enabled'");
  await rows(db,'DELETE FROM cms_rate_limits');
 }
});

test('Staff email replies use stored recipients, deduplicate submissions, and keep delivery history',async()=>{
 const {randomUUID}=await import('node:crypto');
 const {deliverReceipt}=await import('../src/mail.js');
 const {deletePersonalRecord}=await import('../src/retention.js');
 const enquiryId=(await rows(db,'INSERT INTO cms_enquiries(category,name,email,subject,message,consent_at,consent_version) VALUES("general","Reply sender","reply@test.local","Reply fixture","Private original",UTC_TIMESTAMP(),"test")')).insertId;
 const applicationId=(await rows(db,'INSERT INTO career_applications(career_title,name,email,phone,message,resume_filename,resume_name,consent_version) VALUES("Reply role","Applicant","app-reply@test.local","123","Application message","","","test")')).insertId;
 const senderId=(await rows(db,'INSERT INTO talent_accounts(name,email,password_hash,role) VALUES("Hirer","hirer-reply@test.local","unused","hirer")')).insertId;
 const artistId=(await rows(db,'INSERT INTO talent_accounts(name,email,password_hash,role) VALUES("Artist","artist-reply@test.local","unused","artist")')).insertId;
 const talentId=(await rows(db,'INSERT INTO talent_enquiries(sender_id,artist_id,project,message) VALUES(?,?,"Reply project","Talent message")',[senderId,artistId])).insertId;
 const prefixes=[`KEM-${String(enquiryId).padStart(6,'0')}`,`APP-${String(applicationId).padStart(6,'0')}`,`TAL-${String(talentId).padStart(6,'0')}`];
 try{
  const url=`/admin/replies/enquiry/${enquiryId}`;
  await request(app).get(url).expect(302);await editor.get(url).expect(403);
  const form=await manager.get(url).expect(200);assert.match(form.text,/reply@test.local/);assert.match(form.text,/No replies yet/);
  const replyToken=form.text.match(/name="reply_token" value="([^"]+)"/)[1];
  const payload={_csrf:csrfManager,reply_token:replyToken,subject:'Re: Reply fixture',message:'Hello, we can discuss your project.',recipient:'attacker@test.local'};
  await manager.post(url).type('form').send({...payload,_csrf:'bad'}).expect(403);
  await manager.post(url).type('form').send({...payload,message:' '}).expect(422);
  await manager.post(url).type('form').send({...payload,subject:'Bad\r\nBcc: attacker@test.local'}).expect(422);
  await manager.post(url).type('form').send(payload).expect(303);
  await manager.post(url).type('form').send(payload).expect(303);
  const queued=await rows(db,'SELECT * FROM cms_email_outbox WHERE receipt_key LIKE ?',[`${prefixes[0]}-REPLY-%`]);assert.equal(queued.length,1);assert.equal(queued[0].recipient,'reply@test.local');assert.equal(queued[0].status,'pending');
  await manager.post(url).type('form').send({...payload,message:'Changed duplicate'}).expect(409);
  // Only exercise synthetic mail through a supplied transport; no external email is sent.
  await rows(db,"UPDATE cms_email_outbox SET available_at=DATE_ADD(UTC_TIMESTAMP(),INTERVAL 1 DAY) WHERE id<>?",[queued[0].id]);
  let sent;await deliverReceipt(db,{sendMail:async mail=>{sent=mail;return {messageId:'synthetic-reply-id',accepted:[mail.to]};}},'studio@test.local');
  assert.equal(sent.to,'reply@test.local');assert.equal(sent.text,payload.message);
  const history=await manager.get(url).expect(200);assert.match(history.text,/Hello, we can discuss/);assert.match(history.text,/>Sent</);
  await manager.get(`/admin/replies/application/${applicationId}`).expect(200);
  await manager.post(`/admin/replies/application/${applicationId}`).type('form').send({...payload,reply_token:randomUUID()}).expect(303);
  await manager.get(`/admin/replies/talent/${talentId}`).expect(403);
  await admin.get(`/admin/replies/talent/${talentId}`).expect(200);
  await admin.post(`/admin/replies/talent/${talentId}`).type('form').send({...payload,_csrf:csrfAdmin,reply_token:randomUUID()}).expect(303);
  const talentMail=(await rows(db,'SELECT recipient FROM cms_email_outbox WHERE receipt_key LIKE ?',[`${prefixes[2]}-REPLY-%`]))[0];assert.equal(talentMail.recipient,'hirer-reply@test.local');
  await manager.get('/admin/replies/enquiry/999999999').expect(404);
  await deletePersonalRecord(db,'enquiry',enquiryId,{user:{id:1}});
  assert.equal((await rows(db,'SELECT id FROM cms_email_outbox WHERE receipt_key LIKE ?',[`${prefixes[0]}-REPLY-%`])).length,0);
 }finally{
  for(const prefix of prefixes)await rows(db,'DELETE FROM cms_email_outbox WHERE receipt_key LIKE ?',[`${prefix}-REPLY-%`]);
  await rows(db,'DELETE FROM cms_enquiries WHERE id=?',[enquiryId]);await rows(db,'DELETE FROM career_applications WHERE id=?',[applicationId]);
  await rows(db,'DELETE FROM talent_accounts WHERE id IN (?,?)',[senderId,artistId]);
 }
});

test('Production record fields persist through editing and keep working titles private',async()=>{
 const form=await editor.get('/admin/content/new?type=production').expect(200);
 for(const name of ['title','summary','production_stage','format','image_id','status'])assert.ok(form.text.includes(`name="${name}"`));
 for(const name of ['body','working_title','genres','runtime_minutes','language','release_date','cast_credits_rows','crew_credits_rows'])assert.ok(form.text.includes(`name="${name}"`));
 const values={_csrf:csrfEditor,type:'production',title:'Production record fixture',summary:'A concise logline',body:'An approved production synopsis.',production_stage:'in_development',format:'Feature film',language:'Hindi, English',genres:'Drama, Thriller',runtime_minutes:'155',working_title:'CONFIDENTIAL WORKING TITLE',cast_credits:'Actor <One> | Lead\nActor Two',crew_credits:'Crew One | Director',year:'2028',release_date:'2028-02-29',status:'draft'};
 await editor.post('/admin/content/save').type('form').send({...values,runtime_minutes:'1.5'}).expect(422);
 await editor.post('/admin/content/save').type('form').send(await withContentVersion({...values,release_date:'2026-02-29'})).expect(422);
 await manager.post('/admin/content/save').type('form').send(await withContentVersion({...values,_csrf:csrfManager})).expect(403);
 await editor.post('/admin/content/save').type('form').send(await withContentVersion(values)).expect(302);
 const record=(await rows(db,'SELECT * FROM cms_entries WHERE type="production" AND title=?',[values.title]))[0];assert.ok(record);
 try{
  const metadata=JSON.parse(record.metadata);assert.equal(metadata.working_title,values.working_title);assert.deepEqual(metadata.genres,['Drama','Thriller']);assert.deepEqual(metadata.languages,['Hindi','English']);assert.equal(metadata.release_date,'2028-02-29');
  assert.ok(!(await request(app).get('/api/site')).body.entries.some(entry=>entry.id===record.id));
  const preview=await editor.get(`/admin/content/${record.id}/preview`).expect(200);assert.ok(preview.text.includes('CONFIDENTIAL WORKING TITLE'));assert.ok(preview.text.includes('2028-02-29'));
  const layout=await editor.get(`/admin/content/${record.id}/preview?layout=website`).expect(200).expect('X-Robots-Tag','noindex, nofollow');
  assert.match(layout.text,/class="pf-hero"/);
  assert.match(layout.text,/<dt>Runtime<\/dt><dd>2h 35m<\/dd>/);
  assert.doesNotMatch(layout.text,/CONFIDENTIAL WORKING TITLE/);
  await request(app).get(`/admin/content/${record.id}/preview?layout=website`).expect(302);
  await editor.post('/admin/content/save').type('form').send(await withContentVersion({...values,id:record.id,status:'published'})).expect(302);
  const published=(await request(app).get('/api/site')).body.entries.find(entry=>entry.id===record.id);assert.ok(published);assert.equal(published.metadata.working_title,undefined);assert.deepEqual(published.metadata.genres,['Drama','Thriller']);assert.equal(published.summary,values.summary);assert.equal(published.body,values.body);
  assert.deepEqual(published.metadata.cast_credits,[{name:'Actor <One>',role:'Lead'},{name:'Actor Two',role:''}]);
  const detail=await request(app).get(`/productions/${record.slug}/`).expect(200);
  assert.match(detail.text,/<dt>Starring<\/dt><dd>Actor &lt;One&gt;, Actor Two<\/dd>/);
  assert.match(detail.text,/<dt>Director<\/dt><dd>Crew One<\/dd>/);
  const {working_title,genres,runtime_minutes,release_date,cast_credits,crew_credits,...legacy}=values;
  await editor.post('/admin/content/save').type('form').send(await withContentVersion({...legacy,id:record.id,production_stage:'in_production',status:'draft'})).expect(302);
  const updated=(await rows(db,'SELECT * FROM cms_entries WHERE id=?',[record.id]))[0];assert.equal(updated.slug,record.slug);assert.equal(JSON.parse(updated.metadata).working_title,values.working_title);assert.equal(JSON.parse(updated.metadata).release_date,'2028-02-29');
  const edit=await editor.get(`/admin/content/${record.id}?section=details`).expect(200);assert.ok(edit.text.includes('Drama, Thriller'));assert.ok(edit.text.includes('CONFIDENTIAL WORKING TITLE'));
  for(const [section,field] of [['basics','title'],['gallery','gallery'],['credits','cast_credits_rows'],['media','production_media'],['rights','rights_holder'],['events','awards'],['press','epk_mode']]){
   const page=await editor.get(`/admin/content/${record.id}?section=${section}`).expect(200);
   assert.ok(page.text.includes(`name="${field}"`),section);
  }
  await editor.post('/admin/content/save').type('form').send(await withContentVersion({_csrf:csrfEditor,id:record.id,type:'production',production_section:'rights',rights_holder:'Studio'})).expect(302).expect('Location',`/admin/content/${record.id}?saved=1&section=rights`);
  const sectionSave=(await rows(db,'SELECT * FROM cms_entries WHERE id=?',[record.id]))[0];
  assert.equal(sectionSave.status,'draft');assert.equal(sectionSave.body,values.body);assert.equal(sectionSave.summary,values.summary);
  assert.equal(json(sectionSave.metadata).rights_holder,'Studio');assert.equal(json(sectionSave.metadata).language,values.language);
 }finally{await rows(db,'DELETE FROM cms_entries WHERE id=?',[record.id]);}
});

test('Individual production pages expose published records only, render escaped content and update the sitemap',async()=>{
 const metadata={production_stage:'in_production',format:'Feature film',genres:['Drama'],languages:['Hindi'],language:'Hindi',working_title:'PRIVATE UNANNOUNCED NAME',release_date:'2028-02-29'};
 const id=(await rows(db,'INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status) VALUES("production",?,?,?,?,?,"draft")',['Public <film>','detail-page-fixture','A story </script><script>alert(1)</script>','Approved synopsis',JSON.stringify(metadata)])).insertId;
 try{
  const url='/productions/detail-page-fixture/';
  await request(app).get(url).expect(404);
  await rows(db,'UPDATE cms_entries SET status="published",published_at=DATE_ADD(UTC_TIMESTAMP(),INTERVAL 1 DAY) WHERE id=?',[id]);await request(app).get(url).expect(404);
  await rows(db,'UPDATE cms_entries SET published_at=UTC_TIMESTAMP() WHERE id=?',[id]);
  await request(app).get(url.slice(0,-1)).expect(301).expect('Location',url);
  const response=await request(app).get(url).expect(200).expect('Cache-Control','no-store');
  assert.match(response.text,/<body data-page="production-detail">/);assert.match(response.text,/<h1>Public &lt;film&gt;<\/h1>/);assert.match(response.text,/Approved synopsis/);assert.ok(!response.text.includes('PRIVATE UNANNOUNCED NAME'));assert.ok(!response.text.includes('</script><script>alert(1)</script>'));
  const bootstrap=JSON.parse(response.text.match(/id="production-record" type="application\/json">([\s\S]*?)<\/script>/)[1]);assert.equal(bootstrap.title,'Public <film>');assert.equal(bootstrap.metadata.working_title,undefined);
  assert.match(response.text,/<link rel="canonical" href="https?:[^" ]+\/productions\/detail-page-fixture\/">/);
  const schema=JSON.parse(response.text.match(/id="site-structured-data">([\s\S]*?)<\/script>/)[1]);assert.ok(schema['@graph'].some(item=>item['@type']==='Movie'&&item.name==='Public <film>'));
  await request(app).get('/sitemap.xml').expect(200).then(r=>assert.ok(r.text.includes(url)));
  await rows(db,'UPDATE cms_entries SET status="archived" WHERE id=?',[id]);await request(app).get(url).expect(404);await request(app).get('/sitemap.xml').expect(200).then(r=>assert.ok(!r.text.includes(url)));
  await request(app).get('/productions/unknown-production/').expect(404);
 }finally{await rows(db,'DELETE FROM cms_entries WHERE id=?',[id]);}
});

test('Production galleries persist studio images, render safely and protect images in use',async()=>{
 const image=(await rows(db,'INSERT INTO cms_media(filename,original_name,mime,size,alt) VALUES("gallery-fixture.webp","Gallery fixture","image/webp",1,"Library alt")')).insertId;
 const document=(await rows(db,'INSERT INTO cms_media(filename,original_name,mime,size,alt) VALUES("gallery-fixture.pdf","Document fixture","application/pdf",1,"")')).insertId;
 const gallery=[{media_id:image,kind:'behind_the_scenes',alt:'Crew <on set>',caption:'Day one <script>alert(1)</script>'}];
 const values={_csrf:csrfEditor,type:'production',title:'Gallery production fixture',production_stage:'in_production',status:'draft',gallery:JSON.stringify(gallery)};
 let id;
 try{
  await editor.post('/admin/content/save').type('form').send(await withContentVersion({...values,gallery:JSON.stringify([{...gallery[0],media_id:document}])})).expect(422);
  await editor.post('/admin/content/save').type('form').send(await withContentVersion({...values,gallery:JSON.stringify([{...gallery[0],media_id:999999999}])})).expect(422);
  await manager.post('/admin/content/save').type('form').send(await withContentVersion({...values,_csrf:csrfManager})).expect(403);
  await editor.post('/admin/content/save').type('form').send(await withContentVersion(values)).expect(302);
  const entry=(await rows(db,'SELECT * FROM cms_entries WHERE title=?',[values.title]))[0];id=entry.id;
  assert.deepEqual(JSON.parse(entry.metadata).gallery,gallery);
  const preview=await editor.get(`/admin/content/${id}/preview`).expect(200);assert.match(preview.text,/Crew &lt;on set&gt;/);
  await request(app).get(`/productions/${entry.slug}/`).expect(404);
  await editor.post(`/admin/media/${image}/delete`).type('form').send({_csrf:csrfEditor}).expect(409);
  await editor.post('/admin/content/save').type('form').send(await withContentVersion({...values,id,status:'published'})).expect(302);
  const page=await request(app).get(`/productions/${entry.slug}/`).expect(200);assert.match(page.text,/class="production-gallery"/);assert.ok(page.text.includes(`src="/media/${image}"`));assert.match(page.text,/Crew &lt;on set&gt;/);assert.ok(!page.text.includes('<script>alert(1)</script>'));
  const {gallery:omitted,...legacy}=values;await editor.post('/admin/content/save').type('form').send(await withContentVersion({...legacy,id})).expect(302);
  assert.deepEqual(JSON.parse((await rows(db,'SELECT metadata FROM cms_entries WHERE id=?',[id]))[0].metadata).gallery,gallery);
  const withoutAlt=[{...gallery[0],alt:''}];
  await editor.post('/admin/content/save').type('form').send(await withContentVersion({...values,id,gallery:JSON.stringify(withoutAlt)})).expect(302);
  assert.deepEqual(JSON.parse((await rows(db,'SELECT metadata FROM cms_entries WHERE id=?',[id]))[0].metadata).gallery,withoutAlt);
  await editor.post('/admin/content/save').type('form').send(await withContentVersion({...values,id,gallery:'[]'})).expect(302);
  await editor.post(`/admin/media/${image}/delete`).type('form').send({_csrf:csrfEditor}).expect(409);
 }finally{
  if(id)await rows(db,'DELETE FROM cms_entries WHERE id=?',[id]);await rows(db,'DELETE FROM cms_media WHERE id IN (?,?)',[image,document]);
 }
});

test('Production press kits upload, replace and remove with published-only download access',async()=>{
 const pdf=Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF');
 const upload=async name=>(await editor.post('/admin/media/upload').set('Accept','application/json').field('_csrf',csrfEditor).field('kind','document').field('alt','Approved production press kit').attach('image',pdf,{filename:name,contentType:'application/pdf'}).expect(201)).body;
 await editor.post('/admin/media/upload').set('Accept','application/json').field('_csrf',csrfEditor).field('kind','document').field('alt','Invalid EPK').attach('image',Buffer.from('invalid'),{filename:'invalid.pdf',contentType:'application/pdf'}).expect(422);
 const first=await upload('first-kit.pdf'),replacement=await upload('replacement-kit.pdf');
 const values={_csrf:csrfEditor,type:'production',title:'EPK production fixture',production_stage:'in_production',status:'draft',epk_url:first.url};
 let id;
 try{
  await editor.post('/admin/content/save').type('form').send(await withContentVersion({...values,epk_url:'/media/99999999/document.pdf'})).expect(422);
  await manager.post('/admin/content/save').type('form').send(await withContentVersion({...values,_csrf:csrfManager})).expect(403);
  await editor.post('/admin/content/save').type('form').send(await withContentVersion(values)).expect(302);
  const record=(await rows(db,'SELECT * FROM cms_entries WHERE title=?',[values.title]))[0];id=record.id;const url=`/productions/${record.slug}/press-kit.pdf`;
  await request(app).get(url).expect(404);
  await editor.get(`/admin/content/${id}?section=press`).expect(200).then(r=>assert.match(r.text,/data-document-upload/));
  await editor.get(`/admin/content/${id}/preview`).expect(200).then(r=>assert.match(r.text,/Preview press kit PDF/));
  await editor.post(`/admin/media/${first.id}/delete`).type('form').send({_csrf:csrfEditor}).expect(409);
  await editor.post('/admin/content/save').type('form').send(await withContentVersion({...values,id,status:'published'})).expect(302);
  await request(app).get(`/productions/${record.slug}/`).expect(200).then(r=>assert.ok(r.text.includes(`href="${url}" download`)));
  await request(app).get(url).expect(200).expect('Content-Type',/application\/pdf/).expect('Content-Disposition',`attachment; filename="${record.slug}-press-kit.pdf"`).expect('Cache-Control','no-store').then(r=>assert.deepEqual(r.body,pdf));
  const {epk_url,...legacy}=values;await editor.post('/admin/content/save').type('form').send(await withContentVersion({...legacy,id,status:'published'})).expect(302);assert.equal(JSON.parse((await rows(db,'SELECT metadata FROM cms_entries WHERE id=?',[id]))[0].metadata).epk_url,first.url);
  await rows(db,'UPDATE cms_entries SET published_at=DATE_ADD(UTC_TIMESTAMP(),INTERVAL 1 DAY) WHERE id=?',[id]);await request(app).get(url).expect(404);
  await editor.post('/admin/content/save').type('form').send(await withContentVersion({...values,id,status:'published',epk_url:replacement.url})).expect(302);
  assert.equal(JSON.parse((await rows(db,'SELECT metadata FROM cms_entries WHERE id=?',[id]))[0].metadata).epk_url,replacement.url);
  await editor.post(`/admin/media/${first.id}/delete`).type('form').send({_csrf:csrfEditor}).expect(409);
  await rows(db,'UPDATE cms_entries SET published_at=UTC_TIMESTAMP(),status="published" WHERE id=?',[id]);await request(app).get(url).expect(200);
  await rows(db,'UPDATE cms_entries SET status="archived" WHERE id=?',[id]);await request(app).get(url).expect(404);
  await editor.post('/admin/content/save').type('form').send(await withContentVersion({...values,id,status:'published',epk_url:''})).expect(302);
  await request(app).get(url).expect(404);await request(app).get(`/productions/${record.slug}/`).expect(200).then(r=>assert.ok(!r.text.includes('Download press kit')));
 }finally{if(id)await rows(db,'DELETE FROM cms_entries WHERE id=?',[id]);}
});

test('News row deletion requires admin confirmation and preserves linked campaigns',async()=>{
 const {insertId:id}=await rows(db,"INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status) VALUES('news','News deletion fixture','news-deletion-fixture','','','{}','draft')");
 let campaign;
 const path=`/admin/content/${id}/delete`;
 const remove=(agent,csrf,fields)=>agent.post(path).set('Accept','application/json').type('form').send({_csrf:csrf,revision:1,...fields});
 try{
  const list='/admin/content?type=news&q=News+deletion+fixture';
  const action=`action="${path}"`;
  assert.ok((await admin.get(list).expect(200)).text.includes(action));
  assert.ok(!(await editor.get(list).expect(200)).text.includes(action));
  await remove(editor,csrfEditor,{confirm:'delete'}).expect(403);
  await remove(admin,csrfAdmin,{}).expect(422);
  await remove(admin,csrfAdmin,{revision:2,confirm:'delete'}).expect(409);
  campaign=(await rows(db,"INSERT INTO cms_news_campaigns(news_id,subject,message,topics) VALUES(?,'Fixture','Fixture','[]')",[id])).insertId;
  const blocked=await remove(admin,csrfAdmin,{confirm:'delete'}).expect(409);
  assert.match(blocked.body.error,/linked to a campaign/);
  await rows(db,'DELETE FROM cms_news_campaigns WHERE id=?',[campaign]);
  await remove(admin,csrfAdmin,{confirm:'delete'}).expect(303);
  assert.equal((await rows(db,'SELECT id FROM cms_entries WHERE id=?',[id])).length,0);
 }finally{
  if(campaign)await rows(db,'DELETE FROM cms_news_campaigns WHERE id=?',[campaign]);
  await rows(db,'DELETE FROM cms_entries WHERE id=?',[id]);
 }
});

test('Career row deletion removes the opportunity and preserves submitted applications',async()=>{
 const opportunities=[];
 let application;
 try{
  for(const [slug,role] of [['crew-deletion-fixture','full-time'],['internship-deletion-fixture','internship']]){
   const {insertId:id}=await rows(db,`INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status,published_at)
    VALUES('career',?,?,'','',?,'published',UTC_TIMESTAMP())`,[slug,slug,JSON.stringify({role})]);
   opportunities.push({id,slug,section:role==='internship'?'&section=internship':''});
  }
  const [career,internship]=opportunities;
  application=(await rows(db,`INSERT INTO career_applications(career_id,career_title,name,email,phone,message,resume_filename,resume_name,consent_version)
   VALUES(?,?,'Candidate','career-deletion@example.test','1234567890','','career-deletion-fixture.pdf','resume.pdf','test')`,
  [career.id,career.slug])).insertId;
  const remove=(agent,csrf,id,fields)=>agent.post(`/admin/content/${id}/delete`).set('Accept','application/json')
   .type('form').send({_csrf:csrf,revision:1,...fields});
  for(const {id,slug,section} of opportunities){
   const list=`/admin/content?type=career${section}&q=${slug}`;
   const action=`action="/admin/content/${id}/delete"`;
   assert.ok((await admin.get(list).expect(200)).text.includes(action));
   assert.ok(!(await editor.get(list).expect(200)).text.includes(action));
  }
  await remove(editor,csrfEditor,career.id,{confirm:'delete'}).expect(403);
  await remove(admin,csrfAdmin,career.id,{}).expect(422);
  await remove(admin,csrfAdmin,career.id,{revision:2,confirm:'delete'}).expect(409);
  await remove(admin,csrfAdmin,career.id,{confirm:'delete'}).expect(303).expect('Location','/admin/content?type=career&saved=1');
  const [saved]=await rows(db,'SELECT career_id,career_title,resume_filename FROM career_applications WHERE id=?',[application]);
  assert.deepEqual(saved,{career_id:null,career_title:career.slug,resume_filename:'career-deletion-fixture.pdf'});
  await remove(admin,csrfAdmin,internship.id,{confirm:'delete'}).expect(303).expect('Location','/admin/content?type=career&section=internship&saved=1');
  const publicSite=await request(app).get('/api/site').expect(200);
  assert.ok(!publicSite.body.entries.some(entry=>opportunities.some(item=>item.id===entry.id)));
 }finally{
  if(application)await rows(db,'DELETE FROM career_applications WHERE id=?',[application]);
  for(const {id} of opportunities)await rows(db,'DELETE FROM cms_entries WHERE id=?',[id]);
 }
});

test('Awards can recognise the studio or a production and publish only approved entries',async()=>{
 let production;
 const ids=[];
 const form={_csrf:csrfAdmin,title:'Jury recognition',kind:'recognition',event_name:'Test festival',
  event_year:'2026',event_date:'2026-03-15',event_location:'Dehradun',event_url:'https://example.test/results',
  description:'Festival jury recognition',status:'draft',production_id:''};
 const save=(fields,agent=admin)=>agent.post('/admin/awards/save').type('form').send({...form,...fields});
 const create=async fields=>{
  const response=await save(fields).expect(303);
  const id=Number(response.headers.location.match(/\/admin\/awards\/(\d+)/)[1]);
  ids.push(id);
  return id;
 };
 const publicAwards=async()=> (await request(app).get('/api/awards').expect(200)).body.awards;
 try{
  await admin.get('/admin/awards').expect(200).expect(/Add an award or recognition/);
  await manager.get('/admin/awards').expect(403);
  await save({_csrf:csrfManager},manager).expect(403);
  await save({event_date:'2025-03-15'}).expect(422);
  await save({event_url:'javascript:alert(1)'}).expect(422);
  await save({production_id:'99999999'}).expect(422);
  await save({image_id:'99999999'}).expect(422);
  await admin.get('/admin/awards/new').expect(200).expect(/Award image/);
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWN4O83kPwgzwBgAYgIK2V6WzBUAAAAASUVORK5CYII=','base64');
  const upload=await admin.post('/admin/media/upload').set('Accept','application/json').field('_csrf',csrfAdmin)
   .field('kind','image').field('alt','The award trophy').attach('image',png,'award-fixture.png').expect(201);
  const studio=await create({image_id:upload.body.id});
  assert.ok(!(await publicAwards()).some(award=>award.id===studio));
  await save({id:studio,revision:1,status:'published'}).expect(303);
  const publishedStudio=(await publicAwards()).find(award=>award.id===studio);
  assert.equal(publishedStudio.production_title,null);
  assert.equal(publishedStudio.image_url,upload.body.url);
  assert.equal(publishedStudio.image_alt,'The award trophy');
  await request(app).get(publishedStudio.image_url).expect(200).expect('Content-Type',/image\/webp/);
  const mediaDelete=`/admin/media/${upload.body.id}/delete`;
  await admin.post(mediaDelete).type('form').send({_csrf:csrfAdmin}).expect(409);
  await admin.get('/admin/media?usage=used&q=award-fixture').expect(200).expect(/award-fixture/);
  await save({id:studio,revision:2,status:'published',image_id:''}).expect(303);
  assert.equal((await publicAwards()).find(award=>award.id===studio).image_url,null);
  await admin.post(mediaDelete).type('form').send({_csrf:csrfAdmin}).expect(302);

  production=(await rows(db,`INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status,published_at)
   VALUES('production','Linked film','award-linked-film','','','{}','published',UTC_TIMESTAMP())`)).insertId;
  const film=await create({title:'Official selection',kind:'selection',production_id:production,status:'published'});
  await admin.get(`/admin/awards/${film}`).expect(200).expect(/Linked film/);
  const publicFilm=(await publicAwards()).find(award=>award.id===film);
  assert.equal(publicFilm.production_slug,'award-linked-film');
  assert.equal(publicFilm.production_title,'Linked film');
  assert.equal(publicFilm.event_date,'2026-03-15');
  assert.equal(publicFilm.event_url,'https://example.test/results');
  const deletePath=`/admin/awards/${film}/delete`;
  const deletion={_csrf:csrfAdmin,revision:1,confirm:'delete'};
  const list=await admin.get('/admin/awards').expect(200);
  assert.ok(list.text.includes(`action="${deletePath}"`));
  assert.ok(!(await editor.get('/admin/awards').expect(200)).text.includes(deletePath));
  await editor.post(deletePath).type('form').send({...deletion,_csrf:csrfEditor}).expect(403);
  await admin.post(deletePath).type('form').send({...deletion,_csrf:''}).expect(403);
  await admin.post(deletePath).type('form').send({...deletion,confirm:''}).expect(422);
  await admin.post(deletePath).type('form').send({...deletion,revision:2}).expect(409);
  const duplicate=await create({title:'Another selection',production_id:production,status:'published'});
  const duplicatePath=`/admin/awards/${duplicate}/delete`;
  await admin.post(duplicatePath).type('form').send(deletion).expect(303).expect('Location','/admin/awards');
  assert.ok(!(await publicAwards()).some(award=>award.id===duplicate));
  assert.equal((await publicAwards()).find(award=>award.id===film).production_slug,'award-linked-film');
  assert.equal((await rows(db,"SELECT id FROM cms_audit WHERE target_type='studio_award' AND target_id=? AND action='delete'",[duplicate])).length,1);
  await admin.post(duplicatePath).type('form').send(deletion).expect(404);
  await rows(db,"UPDATE cms_entries SET status='archived',title='Internal title update' WHERE id=?",[production]);
  const archivedFilm=(await publicAwards()).find(award=>award.id===film);
  assert.equal(archivedFilm.production_slug,null);
  assert.equal(archivedFilm.production_title,'Linked film');
  await rows(db,'DELETE FROM cms_entries WHERE id=?',[production]);
  assert.equal((await publicAwards()).find(award=>award.id===film).production_title,'Linked film');
  await save({id:film,revision:1,production_id:'previous',status:'archived'}).expect(303);
  await save({id:film,revision:1,status:'published'}).expect(409);
  assert.ok(!(await publicAwards()).some(award=>award.id===film));
 }finally{
  for(const id of ids)await rows(db,'DELETE FROM studio_awards WHERE id=?',[id]);
  if(production)await rows(db,'DELETE FROM cms_entries WHERE id=?',[production]);
 }
});

test('Production row deletion requires admin confirmation and preserves linked casting calls',async()=>{
 const {insertId:id}=await rows(db,"INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status) VALUES('production','Production deletion fixture','production-deletion-fixture','','','{}','draft')");
 const list='/admin/content?type=production&q=Production+deletion+fixture';
 const deletePath=`/admin/content/${id}/delete`;
 const remove=(agent,csrf,fields)=>agent.post(deletePath).set('Accept','application/json').type('form').send({_csrf:csrf,revision:1,...fields});
 let call;
 try{
  const action=`action="${deletePath}"`;
  assert.ok((await admin.get(list).expect(200)).text.includes(action));
  assert.ok(!(await editor.get(list).expect(200)).text.includes(action));
  await remove(editor,csrfEditor,{confirm:'delete'}).expect(403);
  await remove(admin,csrfAdmin,{}).expect(422);
  await remove(admin,csrfAdmin,{revision:2,confirm:'delete'}).expect(409);
  call=(await rows(db,"INSERT INTO casting_calls(production_id,title,summary,requirements,location,deadline,roles) VALUES(?,'Linked casting call','','','Dehradun','2099-12-31','[]')",[id])).insertId;
  const blocked=await remove(admin,csrfAdmin,{confirm:'delete'}).expect(409);
  assert.match(blocked.body.error,/linked to a casting call/);
  assert.equal((await rows(db,'SELECT production_id FROM casting_calls WHERE id=?',[call]))[0].production_id,id);
  await rows(db,'DELETE FROM casting_calls WHERE id=?',[call]);
  await remove(admin,csrfAdmin,{confirm:'delete'}).expect(303).expect('Location','/admin/content?type=production&saved=1');
  assert.equal((await rows(db,'SELECT id FROM cms_entries WHERE id=?',[id])).length,0);
 }finally{
  if(call)await rows(db,'DELETE FROM casting_calls WHERE id=?',[call]);
  await rows(db,'DELETE FROM cms_entries WHERE id=?',[id]);
 }
});

test('Casting calls link to productions, enforce staff access and keep drafts private',async()=>{
 const production=(await rows(db,'INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status) VALUES("production","Casting test production","casting-test-production","","","{}","draft")')).insertId;
 const values={_csrf:csrfEditor,production_id:production,title:'Casting fixture',summary:'Approved call',requirements:'Relevant experience.',location:'Dehradun',deadline:'2099-12-31',role_name:['Advocate','Student'],role_playing_age:['45–55','25'],role_character_gender:['Male',''],role_language:['Hindi','Haryanvi'],role_eligibility:['Screen experience',''],call_state:'open',status:'draft'};let id;
 try{
  await request(app).get('/admin/casting').expect(302);await manager.get('/admin/casting').expect(403);await editor.get('/admin/casting/new').expect(200);
  await editor.post('/admin/casting/save').type('form').send({...values,_csrf:'bad'}).expect(403);await manager.post('/admin/casting/save').type('form').send({...values,_csrf:csrfManager}).expect(403);
  await editor.post('/admin/casting/save').type('form').send({...values,status:'published'}).expect(422);await editor.post('/admin/casting/save').type('form').send({...values,deadline:'2026-02-29'}).expect(422);
  await editor.post('/admin/casting/save').type('form').send(values).expect(303);id=(await rows(db,'SELECT id FROM casting_calls WHERE title=?',[values.title]))[0].id;
  let calls=(await request(app).get('/api/casting-calls').expect(200)).body.calls;assert.ok(!calls.some(call=>call.id===id));await editor.get(`/admin/casting/${id}`).expect(200).then(r=>assert.match(r.text,/value="45–55"/));await editor.get('/admin/casting?status=draft').expect(200).then(r=>assert.match(r.text,/Casting fixture/));
  await rows(db,'UPDATE cms_entries SET status="published",published_at=UTC_TIMESTAMP() WHERE id=?',[production]);
  await editor.post('/admin/casting/save').type('form').send({...values,id,status:'published'}).expect(303);
  calls=(await request(app).get('/api/casting-calls')).body.calls;let call=calls.find(call=>call.id===id);assert.equal(call.state,'open');assert.equal(call.roles.length,2);assert.equal(call.production_slug,'casting-test-production');
  assert.deepEqual(call.roles.map(({id,...role})=>role),[
   {name:'Advocate',playing_age:'45–55',character_gender:'Male',language:'Hindi',eligibility:'Screen experience'},
   {name:'Student',playing_age:'25',language:'Haryanvi',eligibility:''},
  ]);
  await editor.post('/admin/casting/save').type('form').send({...values,id,status:'published',call_state:'closed'}).expect(303);assert.equal((await request(app).get('/api/casting-calls')).body.calls.find(call=>call.id===id).state,'closed');
  await editor.post('/admin/casting/save').type('form').send({...values,id,status:'published',deadline:'2020-01-01'}).expect(303);assert.equal((await request(app).get('/api/casting-calls')).body.calls.find(call=>call.id===id).state,'closed');
  await rows(db,'UPDATE cms_entries SET status="archived" WHERE id=?',[production]);assert.ok(!(await request(app).get('/api/casting-calls')).body.calls.some(call=>call.id===id));
  await editor.post('/admin/casting/save').type('form').send({...values,id,production_id:'',status:'published'}).expect(303);
  const standalone=(await request(app).get('/api/casting-calls')).body.calls.find(call=>call.id===id);
  assert.equal(standalone.production_slug,null);
  assert.equal(standalone.state,'open');
  await editor.get('/admin/casting').expect(200).then(r=>assert.match(r.text,/Standalone call/));
  await editor.post('/admin/casting/save').type('form').send({...values,id,status:'archived'}).expect(303);
  await editor.get('/admin/casting/99999999').expect(404);
 }finally{if(id)await rows(db,'DELETE FROM casting_calls WHERE id=?',[id]);await rows(db,'DELETE FROM cms_entries WHERE id=?',[production]);}
});

test('Talent casting applications enforce consent, role identity, duplicates, privacy and review tracking',async()=>{
 const {castingRoleKey}=await import('../src/casting-role.js');
 const roles=[{name:'Lead',eligibility:'Hindi speaking'},{name:'Supporting',eligibility:'Experienced'}];
 const call=(await rows(db,'INSERT INTO casting_calls(production_id,title,summary,requirements,location,deadline,roles,status,published_at) VALUES(?,"Application fixture call","Summary","Details","Dehradun","2099-12-31",?,"published",UTC_TIMESTAMP())',[null,JSON.stringify(roles)])).insertId;
 const accounts=[];let applicationId;
 const original=(await rows(db,'SELECT * FROM casting_application_settings WHERE id=1'))[0];
 try{
  for(const [name,role] of [['Casting artist','artist'],['Other artist','artist'],['Casting hirer','hirer']])accounts.push((await rows(db,'INSERT INTO talent_accounts(name,email,password_hash,role,bio) VALUES(?,?,?,?,"Original biography")',[name,name.replaceAll(' ','').toLowerCase()+'@test.local',await hashPassword('A-secure-test-password'),role])).insertId);
  const agents=[];for(const id of accounts){const email=(await rows(db,'SELECT email FROM talent_accounts WHERE id=?',[id]))[0].email;const agent=request.agent(app);let csrf=(await agent.get('/api/csrf')).body.token;await agent.post('/api/talent/login').set('X-CSRF-Token',csrf).send({email,password:'A-secure-test-password'}).expect(200);csrf=(await agent.get('/api/csrf')).body.token;agents.push({agent,csrf});}
  const {agent:artist,csrf}=agents[0],payload={role_key:castingRoleKey('Lead'),message:'Please consider my application.',audition_links:'https://example.test/audition',consent:true,terms_version:'casting-test-v1'},url=`/api/casting-calls/${call}/applications`;
  await rows(db,'UPDATE casting_application_settings SET enabled=FALSE WHERE id=1');
  await artist.post(url).set('X-CSRF-Token',csrf).send(payload).expect(403);
  await editor.post('/admin/casting-application-settings').type('form').send({_csrf:csrfEditor}).expect(403);
  await admin.post('/admin/casting-application-settings').type('form').send({_csrf:csrfAdmin,enabled:'on',terms:'Synthetic test terms',terms_version:'casting-test-v1'}).expect(422);
  await admin.post('/admin/casting-application-settings').type('form').send({_csrf:csrfAdmin,enabled:'on',approved:'on',terms:'Synthetic test terms',terms_version:'casting-test-v1'}).expect(303);
  await request(app).post(url).send(payload).expect(403);await request(app).get('/api/casting-applications').expect(401);
  await agents[2].agent.post(url).set('X-CSRF-Token',agents[2].csrf).send(payload).expect(401);
  await artist.post(url).set('X-CSRF-Token','bad').send(payload).expect(403);await artist.post(url).set('X-CSRF-Token',csrf).send({...payload,consent:false}).expect(422);await artist.post(url).set('X-CSRF-Token',csrf).send({...payload,terms_version:'outdated'}).expect(422);
  await artist.post(url).set('X-CSRF-Token',csrf).send({...payload,audition_links:'javascript:alert(1)'}).expect(422);
  const submitted=await artist.post(url).set('X-CSRF-Token',csrf).send(payload).expect(201);applicationId=submitted.body.id;
  await artist.post(url).set('X-CSRF-Token',csrf).send(payload).expect(409);
  await rows(db,'UPDATE casting_calls SET roles=? WHERE id=?',[JSON.stringify([...roles].reverse()),call]);await artist.post(url).set('X-CSRF-Token',csrf).send(payload).expect(409);
  await rows(db,'UPDATE talent_accounts SET bio="Updated biography" WHERE id=?',[accounts[0]]);
  await manager.get('/admin/casting-applications').expect(403);await editor.get('/admin/casting-applications').expect(200);await editor.get(`/admin/casting-applications/${applicationId}`).expect(200).then(r=>assert.match(r.text,/Original biography/));
  await editor.post(`/admin/casting-applications/${applicationId}`).type('form').send({_csrf:csrfEditor,expected_status:'submitted',status:'shortlisted',note:'PRIVATE REVIEWER NOTE'}).expect(303);
  await editor.post(`/admin/casting-applications/${applicationId}`).type('form').send({_csrf:csrfEditor,expected_status:'submitted',status:'rejected',note:''}).expect(409);
  const mine=await artist.get('/api/casting-applications').expect(200);assert.equal(mine.body.applications[0].status,'shortlisted');assert.ok(!JSON.stringify(mine.body).includes('PRIVATE REVIEWER NOTE'));
  await artist.get('/api/talent/notifications').expect(200).then(r=>{
   assert.deepEqual(r.body.items.map(item=>item.title),['Casting application shortlisted','Casting application received']);
   assert.equal(r.body.items[0].href,`/profile/?application=${applicationId}#applications`);
   assert.doesNotMatch(JSON.stringify(r.body),/PRIVATE REVIEWER NOTE/);
  });
  await agents[1].agent.get(`/api/casting-applications?id=${applicationId}`).expect(200).then(r=>assert.deepEqual(r.body.applications,[]));
  assert.equal((await agents[1].agent.get('/api/casting-applications')).body.applications.length,0);
  let notices=await rows(db,'SELECT * FROM cms_email_outbox WHERE casting_application_id=? ORDER BY id',[applicationId]);assert.equal(notices.length,2);assert.match(notices[0].receipt_key,/RECEIVED$/);assert.ok(notices.every(mail=>!mail.body.includes('PRIVATE REVIEWER NOTE')));
  await editor.post(`/admin/casting-applications/${applicationId}`).type('form').send({_csrf:csrfEditor,expected_status:'shortlisted',status:'shortlisted',note:'Private amended note'}).expect(303);assert.equal((await rows(db,'SELECT id FROM cms_email_outbox WHERE casting_application_id=?',[applicationId])).length,2);
  await editor.post(`/admin/casting-applications/${applicationId}`).type('form').send({_csrf:csrfEditor,expected_status:'shortlisted',status:'rejected',note:'PRIVATE REJECTION REASON'}).expect(303);
  await rows(db,'UPDATE cms_email_outbox SET available_at=DATE_ADD(UTC_TIMESTAMP(),INTERVAL 1 DAY) WHERE casting_application_id IS NULL OR casting_application_id<>?',[applicationId]);
  const {deliverReceipt}=await import('../src/mail.js');const delivered=[];const transport={sendMail:async mail=>{delivered.push(mail);return {messageId:'synthetic-casting-id',accepted:[mail.to]};}};
  await deliverReceipt(db,transport,'studio@example.test');await deliverReceipt(db,transport,'studio@example.test');
  notices=await rows(db,'SELECT * FROM cms_email_outbox WHERE casting_application_id=? ORDER BY id',[applicationId]);assert.equal(notices[0].status,'sent');assert.equal(notices[1].status,'cancelled');assert.equal(delivered.length,1);assert.match(delivered[0].html,/KEMSOR STUDIOS/);
  await deliverReceipt(db,{sendMail:async()=>{throw Object.assign(new Error('Synthetic failure'),{code:'ETIMEDOUT'});}},'studio@example.test');
  const rejection=(await rows(db,'SELECT * FROM cms_email_outbox WHERE casting_application_id=? ORDER BY id DESC LIMIT 1',[applicationId]))[0];await rows(db,'UPDATE cms_email_outbox SET status="failed",attempts=5 WHERE id=?',[rejection.id]);
  await editor.post(`/admin/casting-applications/${applicationId}/emails/${rejection.id}/retry`).type('form').send({_csrf:csrfEditor}).expect(303);await deliverReceipt(db,transport,'studio@example.test');assert.equal(delivered.length,2);assert.ok(delivered.every(mail=>!mail.text.includes('PRIVATE')));assert.match(delivered[1].subject,/Update on your casting application/);
  await editor.post(`/admin/casting-applications/${applicationId}`).type('form').send({_csrf:csrfEditor,expected_status:'rejected',status:'submitted',note:'Reopened'}).expect(303);assert.equal((await rows(db,'SELECT id FROM cms_email_outbox WHERE casting_application_id=?',[applicationId])).length,3);

  const second={...payload,role_key:castingRoleKey('Supporting')};await rows(db,'UPDATE casting_calls SET call_state="closed" WHERE id=?',[call]);await artist.post(url).set('X-CSRF-Token',csrf).send(second).expect(409);
  await rows(db,'UPDATE casting_calls SET call_state="open",deadline="2020-01-01" WHERE id=?',[call]);await artist.post(url).set('X-CSRF-Token',csrf).send(second).expect(409);
  await rows(db,'UPDATE casting_calls SET deadline="2099-12-31",status="draft" WHERE id=?',[call]);await artist.post(url).set('X-CSRF-Token',csrf).send(second).expect(404);
  await admin.get('/admin/casting-application-settings').expect(200);
  const applicationDelete=`/admin/casting-applications/${applicationId}/delete`;
  const callDelete=`/admin/casting/${call}/delete`;
  for(const [list,path] of [['/admin/casting-applications',applicationDelete],['/admin/casting',callDelete]]){
   const action=`action="${path}"`;
   assert.ok((await admin.get(list).expect(200)).text.includes(action));
   assert.ok(!(await editor.get(list).expect(200)).text.includes(action));
   await editor.post(path).type('form').send({_csrf:csrfEditor,confirm:'delete'}).expect(403);
   await admin.post(path).type('form').send({confirm:'delete'}).expect(403);
   await admin.post(path).type('form').send({_csrf:csrfAdmin}).expect(422);
  }
  const remove=path=>admin.post(path).set('Accept','application/json').type('form').send({_csrf:csrfAdmin,confirm:'delete'});
  const blocked=await remove(callDelete).expect(409);
  assert.match(blocked.body.error,/has applications/);
  await rows(db,"UPDATE cms_email_outbox SET status='sending' WHERE id=?",[rejection.id]);
  await remove(applicationDelete).expect(409);
  await rows(db,"UPDATE cms_email_outbox SET status='sent' WHERE id=?",[rejection.id]);
  await remove(applicationDelete).expect(303);
  await admin.get(`/admin/casting-applications/${applicationId}`).expect(404);
  assert.equal((await rows(db,'SELECT id FROM cms_email_outbox WHERE casting_application_id=?',[applicationId])).length,0);
  assert.equal((await rows(db,'SELECT id FROM talent_accounts WHERE id=?',[accounts[0]])).length,1);
  await remove(callDelete).expect(303);
  await admin.get(`/admin/casting/${call}`).expect(404);
 }finally{
  await rows(db,'UPDATE casting_application_settings SET enabled=?,terms=?,terms_version=?,updated_by=? WHERE id=1',[original.enabled,original.terms,original.terms_version,original.updated_by]);
  await rows(db,'DELETE FROM casting_applications WHERE call_id=?',[call]);await rows(db,'DELETE FROM casting_calls WHERE id=?',[call]);for(const id of accounts)await rows(db,'DELETE FROM talent_accounts WHERE id=?',[id]);
 }
});

test('Guests can apply during the casting date range and staff can review their contact details',async()=>{
 const {castingRoleKey}=await import('../src/casting-role.js');
 const values={_csrf:csrfEditor,title:'Guest casting fixture',summary:'Summary',requirements:'Audition instructions',location:'Dehradun',opens_on:'2099-01-01',deadline:'2099-12-31',roles:'Lead | Open to all',call_state:'open',status:'published'};
 const original=(await rows(db,'SELECT * FROM casting_application_settings WHERE id=1'))[0];
 let call;
 try{
  const draft=await editor.get('/admin/casting/new').expect(200);
  assert.match(draft.text,/name="opens_on" type="date"/);
  await editor.post('/admin/casting/save').type('form').send({...values,deadline:'2020-01-01'}).expect(422);
  const save=await editor.post('/admin/casting/save').type('form').send(values).expect(303);
  call=Number(save.headers.location.match(/casting\/(\d+)/)[1]);
  const detail=`/api/casting-calls/${call}`;
  const scheduled=(await request(app).get(detail).expect(200)).body;
  assert.equal(scheduled.state,'scheduled');assert.equal(scheduled.can_apply,false);
  assert.match(scheduled.published_at,/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
  await admin.post('/admin/casting-application-settings').type('form').send({_csrf:csrfAdmin,enabled:'on',approved:'on',terms:'Synthetic guest casting terms',terms_version:'guest-test-v1'}).expect(303);
  const visitor=request.agent(app), csrf=(await visitor.get('/api/csrf').expect(200)).body.token;
  const payload={guest:true,role_key:castingRoleKey('Lead'),name:'Guest Applicant',date_of_birth:'1990-01-01',gender:'Woman',nationality:'Indian',phone:'+91 99999 99999',whatsapp:'+91 88888 88888',email:'CASTING-GUEST@test.local',experience:'Community theatre',location:'Dehradun',state:'Uttarakhand',address:'Test address',height_cm:'168.5',weight_kg:'60',eye_colour:'Brown',hair_colour:'Black',languages_known:'Hindi, English',native_language:'Garhwali',signature:'Guest Applicant',consent:true,terms_version:'guest-test-v1'};
  const apply=fields=>visitor.post(`${detail}/applications`).set('X-CSRF-Token',csrf).send({...payload,...fields});
  await apply().expect(409);
  await editor.post('/admin/casting/save').type('form').send({...values,id:call,opens_on:'2020-01-01'}).expect(303);
  const open=(await request(app).get(detail).expect(200)).body;
  assert.equal(open.state,'open');assert.equal(open.can_apply,true);assert.equal(open.published_at,scheduled.published_at);
  const listed=(await request(app).get('/api/casting-calls').expect(200)).body.calls.find(record=>record.id===call);
  assert.equal(listed.can_apply,true);assert.equal(listed.published_at,scheduled.published_at);
  await apply({phone:'invalid'}).expect(422);
  await apply({whatsapp:'invalid'}).expect(422);
  await apply({date_of_birth:'2000-02-30'}).expect(422);
  await apply({date_of_birth:'2099-01-01'}).expect(422);
  await apply({height_cm:'0'}).expect(422);
  await apply({signature:''}).expect(422);
  const submitted=await apply().expect(201);
  await apply({email:payload.email.toLowerCase()}).expect(409);
  const applicationId=submitted.body.id;
  const castingKey=`casting:${applicationId}`;
  await editor.get('/admin/notifications.json').expect(200).then(r=>{
   const alert=r.body.items.find(item=>item.key===castingKey);
   assert.equal(alert.title,'New casting application');
   assert.equal(alert.href,`/admin/casting-applications/${applicationId}`);
   assert.equal(alert.read,false);
  });
  await manager.get('/admin/notifications.json').expect(200).then(r=>assert.ok(!r.body.items.some(item=>item.key===castingKey)));
  await editor.post('/admin/notifications/read').type('form').send({_csrf:csrfEditor,key:castingKey}).expect(302);
  await editor.get('/admin/notifications.json').expect(200).then(r=>assert.equal(r.body.items.find(item=>item.key===castingKey).read,true));
  const [application]=await rows(db,'SELECT profile_snapshot FROM casting_applications WHERE id=?',[applicationId]);
  const snapshot=json(application.profile_snapshot);
  for(const key of ['date_of_birth','gender','nationality','location','state','whatsapp','height_cm','weight_kg','eye_colour','hair_colour','languages_known','native_language','signature'])assert.equal(snapshot[key],payload[key]);
  const {castingToday}=await import('../src/casting-calls.js');
  assert.equal(snapshot.age,Number(castingToday().slice(0,4))-1990);
  const guestEmail=await checkFormEmail(`CAST-${String(applicationId).padStart(6,'0')}-RECEIVED`,'casting-guest@test.local');
  assert.doesNotMatch(guestEmail.text,/Test address|1990-01-01|88888|Garhwali|\/profile\//);
  const review=await editor.get(`/admin/casting-applications/${applicationId}`).expect(200).expect('Cache-Control','no-store');
  assert.match(review.text,/Community theatre/);
  assert.match(review.text,/Test address/);
  assert.match(review.text,/Date of birth<\/dt>\s*<dd>1990-01-01/);
  assert.match(review.text,/Typed signature<\/dt>\s*<dd>Guest Applicant/);
  await request(app).get(`/admin/casting-applications/${applicationId}`).expect(302);
  assert.doesNotMatch((await request(app).get(detail).expect(200)).text,/1990-01-01|88888|Garhwali/);
  const list=await editor.get(`/admin/casting-applications?call=${call}`).expect(200);
  assert.match(list.text,/casting-guest@test.local/);
  await editor.post(`/admin/casting-applications/${applicationId}`).type('form').send({_csrf:csrfEditor,expected_status:'submitted',status:'shortlisted'}).expect(303);
  const notices=await rows(db,'SELECT recipient,body FROM cms_email_outbox WHERE casting_application_id=?',[applicationId]);
  assert.equal(notices.length,2);
  assert.ok(notices.every(mail=>mail.recipient==='casting-guest@test.local'&&!mail.body.includes('/profile/')));
  const optional=await apply({email:'casting-no-whatsapp@example.test',whatsapp:undefined}).expect(201);
  const [noWhatsApp]=await rows(db,'SELECT profile_snapshot FROM casting_applications WHERE id=?',[optional.body.id]);
  assert.equal(json(noWhatsApp.profile_snapshot).whatsapp,'');
  await editor.post('/admin/casting/save').type('form').send({...values,id:call,opens_on:'2020-01-01',deadline:'2020-01-01'}).expect(303);
  const closed=(await request(app).get(detail).expect(200)).body;
  assert.equal(closed.state,'closed');assert.equal(closed.can_apply,false);
  await apply().expect(409);
  const newApplication='/admin/casting-applications/new';
  await admin.get(`/admin/casting-applications?call=${call}`).expect(200).then(r=>assert.ok(r.text.includes(`${newApplication}?call=${call}`)));
  await editor.get('/admin/casting-applications').expect(200).then(r=>assert.doesNotMatch(r.text,/Add a casting application/));
  await editor.get(newApplication).expect(403);
  await admin.get(newApplication).expect(200).then(r=>assert.match(r.text,/Choose a casting call/));
  await admin.get(`${newApplication}?call=${call}`).expect(200).then(r=>{
   assert.match(r.text,/Guest casting fixture/);
   assert.match(r.text,/name="date_of_birth" type="date"/);
   assert.match(r.text,/name="signature"/);
   assert.doesNotMatch(r.text,/name="whatsapp"[^>]*\brequired\b/);
  });
  const manual={...payload,_csrf:csrfAdmin,call_id:String(call),name:'Walk-in Applicant',signature:'Walk-in Applicant',email:'walk-in@example.test',consent:'on',audition_links:'https://example.test/audition'};
  const record=fields=>admin.post(newApplication).type('form').send({...manual,...fields});
  const recordFromBrowser=fields=>admin.post(newApplication).set('Accept','application/json').field(Object.fromEntries(Object.entries({...manual,...fields}).map(([key,value])=>[key,String(value)])));
  await record({_csrf:'bad'}).expect(403);
  await editor.post(newApplication).type('form').send({...manual,_csrf:csrfEditor}).expect(403);
  await record({date_of_birth:'2099-01-01'}).expect(422).then(r=>assert.match(r.text,/Walk-in Applicant/));
  await record({role_key:castingRoleKey('Unknown role')}).expect(409);
  await record({consent:''}).expect(422);
  await record({terms_version:'old'}).expect(409);
  await record({email:payload.email}).expect(409);
  await recordFromBrowser({whatsapp:'invalid'}).expect(422).expect('Content-Type',/json/).then(r=>assert.equal(r.body.fields.whatsapp,'Enter a valid WhatsApp number.'));
  await recordFromBrowser({date_of_birth:'2099-01-01'}).expect(422).then(r=>assert.match(r.body.fields.date_of_birth,/valid date of birth/));
  await recordFromBrowser({email:payload.email}).expect(409).then(r=>assert.match(r.body.fields.email,/already exists/));
  const saved=await recordFromBrowser().expect(201).expect('Content-Type',/json/);
  const recordedId=Number(saved.body.redirect.match(/\/(\d+)\?saved=1$/)[1]);
  const [recorded]=await rows(db,'SELECT guest_email,profile_snapshot,audition_links,status FROM casting_applications WHERE id=?',[recordedId]);
  assert.equal(recorded.guest_email,manual.email);
  assert.equal(recorded.status,'submitted');
  assert.equal(json(recorded.profile_snapshot).staff_recorded,true);
  assert.equal(json(recorded.profile_snapshot).date_of_birth,manual.date_of_birth);
  assert.deepEqual(json(recorded.audition_links),[manual.audition_links]);
  assert.equal((await rows(db,'SELECT id FROM cms_email_outbox WHERE casting_application_id=?',[recordedId])).length,0);
  assert.ok((await rows(db,'SELECT user_id FROM casting_application_events WHERE application_id=?',[recordedId]))[0].user_id);
  await admin.get(saved.body.redirect).expect(200).then(r=>assert.match(r.text,/Recorded by staff/));
  await record().expect(409);
  await admin.get(newApplication).expect(200).then(r=>{
   assert.match(r.text,/Standalone application/);
   assert.match(r.text,/name="call_id" value=""/);
   assert.doesNotMatch(r.text,/name="role_key"/);
  });
  await record({call_id:'9999999999'}).expect(409);
  const standalone=await recordFromBrowser({call_id:'',role_key:'',email:'paper@example.test',whatsapp:''}).expect(201);
  const standaloneId=Number(standalone.body.redirect.match(/\/(\d+)\?saved=1$/)[1]);
  try{
   const [paper]=await rows(db,'SELECT call_id,role_name,guest_email,profile_snapshot FROM casting_applications WHERE id=?',[standaloneId]);
   assert.equal(paper.call_id,null);
   assert.equal(paper.role_name,'');
   assert.equal(paper.guest_email,'paper@example.test');
   assert.equal(json(paper.profile_snapshot).whatsapp,'');
   await admin.get(standalone.body.redirect).expect(200).then(r=>assert.match(r.text,/Standalone application/));
   await admin.get('/admin/casting-applications').expect(200).then(r=>assert.match(r.text,/Standalone application/));
   await admin.get(`/admin/casting-applications?call=${call}`).expect(200).then(r=>assert.doesNotMatch(r.text,/paper@example.test/));
   await editor.post(`/admin/casting-applications/${standaloneId}`).type('form').send({_csrf:csrfEditor,expected_status:'submitted',status:'shortlisted'}).expect(303);
   assert.equal((await rows(db,'SELECT status FROM casting_applications WHERE id=?',[standaloneId]))[0].status,'shortlisted');
   assert.equal((await rows(db,'SELECT id FROM cms_email_outbox WHERE casting_application_id=?',[standaloneId])).length,0);
  }finally{await rows(db,'DELETE FROM casting_applications WHERE id=?',[standaloneId]);}
 }finally{
  await rows(db,'UPDATE casting_application_settings SET enabled=?,terms=?,terms_version=?,updated_by=? WHERE id=1',[original.enabled,original.terms,original.terms_version,original.updated_by]);
  if(call){
   await rows(db,'DELETE FROM casting_applications WHERE call_id=?',[call]);
   await rows(db,'DELETE FROM casting_calls WHERE id=?',[call]);
  }
 }
});

test('Four production extensions publish safe rights, linked biographies, typed media and event history',async()=>{
 const image=(await rows(db,'INSERT INTO cms_media(filename,original_name,mime,size,alt) VALUES("extension-poster.webp","Official poster","image/webp",1,"Official artwork")')).insertId;
 const video=(await rows(db,'INSERT INTO cms_media(filename,original_name,mime,size,alt) VALUES("extension-trailer.mp4","Official trailer","video/mp4",1,"Trailer")')).insertId;
 let personId,productionId;const personValues={_csrf:csrfEditor,name:'Extension biography fixture',profession:'Filmmaker',biography:'PRIVATE BIO UNTIL PUBLISHED',image_id:image,website:'https://example.test/filmmaker',status:'draft'};
 try{
  await manager.get('/admin/people').expect(403);await editor.get('/admin/people/new').expect(200);await manager.post('/admin/people/save').type('form').send({...personValues,_csrf:csrfManager}).expect(403);
  await editor.post('/admin/people/save').type('form').send(personValues).expect(303);let person=(await rows(db,'SELECT * FROM production_people WHERE name=?',[personValues.name]))[0];personId=person.id;await request(app).get(`/people/${person.slug}/`).expect(404);
  const values={_csrf:csrfEditor,type:'production',title:'Four extensions fixture',production_stage:'released',status:'published',rights_holder:'Studio rights holder',rights_summary:'Approved rights statement',rights_status:'partially_available',rights_territories:'India',rights_notes:'SECRET CONTRACT TERMS',cast_credits_rows:JSON.stringify([{name:'Credited filmmaker',role:'Lead',person_id:personId}]),contributor_credits_rows:JSON.stringify([{name:'Credited researcher',role:'Research',person_id:personId}]),platform_links:JSON.stringify([{kind:'watch',label:'Official platform',url:'https://example.test/watch',territories:'India'}]),production_media:JSON.stringify([{type:'poster',title:'Official poster',url:`/media/${image}`},{type:'trailer',title:'Official trailer',url:`/media/${video}/video.mp4`},{type:'teaser',title:'Teaser',url:'https://example.test/teaser.mp4'},{type:'song',title:'Theme song',url:'https://example.test/theme.mp3'},{type:'behind_the_scenes',title:'Making the film',url:`/media/${video}/video.mp4`}]),awards:JSON.stringify([{event:'Example Film Festival',category:'Feature film',outcome:'official_selection',year:'2026',source_url:'https://example.test/selection'}]),screenings:JSON.stringify([{event:'World premiere',type:'premiere',date:'2026-11-01',venue:'Example Theatre',city:'Dehradun',country:'India',source_url:'https://example.test/premiere'}])};
  await editor.post('/admin/content/save').type('form').send(await withContentVersion({...values,production_media:JSON.stringify([{type:'poster',title:'Wrong format',url:`/media/${video}`,alt:'Poster'}])})).expect(422);
  const platformLinks=JSON.parse(values.platform_links);
  for(const url of ['http://example.test/watch','https://user:pass@example.test/watch']){
   const invalidLinks=[...platformLinks,{kind:'watch',label:'Second platform',url}];
   const response=await editor.post('/admin/content/save').set('Accept','application/json').type('form').send(await withContentVersion({...values,platform_links:JSON.stringify(invalidLinks)})).expect(422);
   assert.match(response.body.fields['platform_links.1.url'],/HTTPS platform link/);
  }
  platformLinks[0].url='example.test/watch';
  values.platform_links=JSON.stringify(platformLinks);
  await editor.post('/admin/content/save').type('form').send(await withContentVersion(values)).expect(302);const entry=(await rows(db,'SELECT * FROM cms_entries WHERE title=?',[values.title]))[0];productionId=entry.id;
  let page=await request(app).get(`/productions/${entry.slug}/`).expect(200);assert.match(page.text,/Studio rights holder/);assert.match(page.text,/Official platform/);assert.match(page.text,/Example Film Festival/);assert.match(page.text,/World premiere/);assert.match(page.text,/Theme song/);assert.ok(!page.text.includes('SECRET CONTRACT TERMS'));assert.ok(!page.text.includes('PRIVATE BIO UNTIL PUBLISHED'));assert.ok(!page.text.includes(`href="/people/${person.slug}/"`));
  const feed=(await request(app).get('/api/site')).body.entries.find(item=>item.id===productionId);assert.equal(feed.metadata.rights_notes,undefined);
  assert.equal(JSON.parse(entry.metadata).platform_links[0].url,'https://example.test/watch');
  await editor.get(`/admin/content/${productionId}/preview`).expect(200).then(r=>assert.match(r.text,/SECRET CONTRACT TERMS/));
  await editor.get(`/admin/content/${productionId}?section=credits`).expect(200).then(r=>{assert.match(r.text,/data-production-collection/);assert.match(r.text,/contributor_credits_rows/);});
  await editor.post('/admin/people/save').type('form').send({...personValues,id:personId,status:'published'}).expect(303);
  page=await request(app).get(`/productions/${entry.slug}/`).expect(200);assert.ok(page.text.includes(`href="/people/${person.slug}/"`));
  await request(app).get(`/people/${person.slug}`).expect(301).expect('Location',`/people/${person.slug}/`);await request(app).get(`/people/${person.slug}/`).expect(200).then(r=>{assert.match(r.text,/PRIVATE BIO UNTIL PUBLISHED/);assert.ok(r.text.includes(`/productions/${entry.slug}/`));assert.match(r.text,/data-page="person-detail"/);});
  await request(app).get('/sitemap.xml').expect(200).then(r=>assert.ok(r.text.includes(`/people/${person.slug}/`)));
  await editor.post(`/admin/media/${image}/delete`).type('form').send({_csrf:csrfEditor}).expect(409);await editor.post(`/admin/media/${video}/delete`).type('form').send({_csrf:csrfEditor}).expect(409);
  await editor.post('/admin/people/save').type('form').send({...personValues,id:personId,name:'Updated public name',status:'archived'}).expect(303);assert.equal((await rows(db,'SELECT slug FROM production_people WHERE id=?',[personId]))[0].slug,person.slug);await request(app).get(`/people/${person.slug}/`).expect(404);await request(app).get(`/productions/${entry.slug}/`).expect(200).then(r=>assert.ok(!r.text.includes(`href="/people/${person.slug}/"`)));
  const legacy={_csrf:csrfEditor,id:productionId,type:'production',title:values.title,production_stage:'released',status:'published'};await editor.post('/admin/content/save').type('form').send(await withContentVersion(legacy)).expect(302);const saved=JSON.parse((await rows(db,'SELECT metadata FROM cms_entries WHERE id=?',[productionId]))[0].metadata);assert.equal(saved.cast_credits[0].person_id,personId);assert.equal(saved.awards.length,1);assert.equal(saved.production_media.length,5);assert.equal(saved.production_media[0].alt,'');assert.equal(saved.rights_notes,values.rights_notes);
 }finally{if(productionId)await rows(db,'DELETE FROM cms_entries WHERE id=?',[productionId]);if(personId)await rows(db,'DELETE FROM production_people WHERE id=?',[personId]);await rows(db,'DELETE FROM cms_media WHERE id IN (?,?)',[image,video]);}
});

test('Structured EPKs enforce private grants, PDF protection, expiry, revocation and atomic download limits',async()=>{
 const pdf=Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF');
 const uploaded=(await editor.post('/admin/media/upload').set('Accept','application/json').field('_csrf',csrfEditor).field('kind','document').field('epk_private','true').field('alt','Controlled EPK').attach('image',pdf,{filename:'controlled-kit.pdf',contentType:'application/pdf'}).expect(201)).body;
 await request(app).get(uploaded.url).expect(404);await editor.get(uploaded.url).expect(200);
 const people=[];let id;
 try{
  for(const [name,status]of [['Public EPK biography','published'],['HIDDEN DRAFT BIOGRAPHY','draft']])people.push((await rows(db,'INSERT INTO production_people(slug,name,biography,status,published_at) VALUES(?,?,?,?,UTC_TIMESTAMP())',[name.toLowerCase().replaceAll(' ','-'),name,name+' text',status])).insertId);
  const values={_csrf:csrfEditor,type:'production',title:'Controlled structured EPK fixture',production_stage:'released',status:'published',body:'Public synopsis',rights_notes:'PRIVATE CONTRACT',epk_url:uploaded.url,epk_mode:'link_only',epk_structured:'yes',epk_intro:'PRIVATE KIT INTRODUCTION',epk_people:JSON.stringify(people.map(person_id=>({person_id}))),epk_statements:JSON.stringify([{title:'Director statement',author:'Director',body:'A statement about the film.'}])};
  await editor.post('/admin/content/save').type('form').send(await withContentVersion(values)).expect(302);const entry=(await rows(db,'SELECT * FROM cms_entries WHERE title=?',[values.title]))[0];id=entry.id;
  for(const suffix of ['press-kit/','press-kit.pdf','press-kit.html'])await request(app).get(`/productions/${entry.slug}/${suffix}`).expect(404);
  await request(app).get(`/media/${uploaded.id}`).expect(404);
  const feed=(await request(app).get('/api/site')).body.entries.find(item=>item.id===id);assert.equal(feed.metadata.epk_url,undefined);assert.equal(feed.metadata.epk_intro,undefined);assert.equal(feed.metadata.epk_statements,undefined);
  await editor.get(`/admin/production-epks/${id}/preview`).expect(200).then(r=>{assert.match(r.text,/Director statement/);assert.match(r.text,/Public EPK biography/);assert.ok(!r.text.includes('HIDDEN DRAFT BIOGRAPHY'));assert.ok(!r.text.includes('PRIVATE CONTRACT'));});
  await manager.get(`/admin/production-epks/${id}`).expect(403);await editor.get(`/admin/production-epks/${id}`).expect(200);
  const grant=async(max=2)=>{const response=await editor.post(`/admin/production-epks/${id}/grants`).type('form').send({_csrf:csrfEditor,label:'Test press team',days:7,max_downloads:max}).expect(200);const token=response.text.match(/\/press-access\/([A-Za-z0-9_-]{43})\//)[1];return {token,url:`/press-access/${token}/`};};
  const first=await grant(1);await request(app).get(first.url).expect(200).expect('Referrer-Policy','no-referrer');await request(app).head(first.url+'press-kit.pdf').expect(200);
  const results=await Promise.all([request(app).get(first.url+'press-kit.pdf'),request(app).get(first.url+'press-kit.pdf')]);assert.deepEqual(results.map(r=>r.status).sort(),[200,404]);
  const saved=(await rows(db,'SELECT * FROM production_epk_grants WHERE production_id=? ORDER BY id LIMIT 1',[id]))[0];assert.equal(saved.downloads,1);assert.notEqual(saved.token_hash,first.token);await request(app).get(first.url).expect(404);
  const second=await grant();await request(app).get(second.url+'press-kit.html').expect(200).expect('Content-Disposition',/attachment/).then(r=>{assert.match(r.text,/Director statement/);assert.ok(!r.text.includes(second.token));});
  const secondId=(await rows(db,'SELECT id FROM production_epk_grants WHERE production_id=? ORDER BY id DESC LIMIT 1',[id]))[0].id;await editor.post(`/admin/production-epks/${id}/grants/${secondId}/revoke`).type('form').send({_csrf:csrfEditor}).expect(303);await request(app).get(second.url).expect(404);
  const expired=await grant();await rows(db,'UPDATE production_epk_grants SET expires_at=DATE_SUB(UTC_TIMESTAMP(),INTERVAL 1 DAY) WHERE production_id=?',[id]);await request(app).get(expired.url).expect(404);
  const active=await grant();await rows(db,'UPDATE cms_entries SET status="archived" WHERE id=?',[id]);await request(app).get(active.url).expect(404);
  await editor.post('/admin/content/save').type('form').send(await withContentVersion({...values,id,epk_mode:'public'})).expect(302);await request(app).get(`/productions/${entry.slug}/press-kit/`).expect(200);await request(app).get(`/productions/${entry.slug}/press-kit.html`).expect(200).expect('Content-Disposition',/attachment/);await request(app).get(`/productions/${entry.slug}/press-kit.pdf`).expect(200);await request(app).get(uploaded.url).expect(404);
  await editor.post('/admin/content/save').type('form').send(await withContentVersion({...values,id,epk_mode:'disabled'})).expect(302);await request(app).get(`/productions/${entry.slug}/press-kit/`).expect(404);await request(app).get(active.url).expect(404);
 }finally{if(id)await rows(db,'DELETE FROM cms_entries WHERE id=?',[id]);for(const person of people)await rows(db,'DELETE FROM production_people WHERE id=?',[person]);}
});


test('Dashboard review queues match their destination lists, exports and role permissions',async()=>{
 const staff=(await rows(db,'SELECT id,name,role FROM cms_users WHERE email=?',['admin@test.local']))[0];
 const enquiryIds=[];let contentId,memberId,applicationId;
 try{
  for(const [name,status,source] of [['Dashboard contact new','new','/contact/'],['Dashboard partner new','new','/partner/'],['Dashboard assigned','assigned','/partner/'],['Dashboard accepted','accepted','/contact/'],['Dashboard closed','closed','/contact/']]){
   const result=await rows(db,'INSERT INTO cms_enquiries(category,name,email,subject,message,status,source,consent_at,consent_version) VALUES("general",?,"dashboard@example.test","Dashboard scope check","Synthetic test",?,?,UTC_TIMESTAMP(),"test")',[name,status,source]);enquiryIds.push(result.insertId);
  }
  contentId=(await rows(db,'INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status) VALUES("news","Dashboard linked <story>","dashboard-scope-story","","","{}","draft")')).insertId;
  memberId=(await rows(db,'INSERT INTO talent_accounts(email,password_hash,name,role,status) VALUES("dashboard-member@example.test","test-only","Dashboard pending member","artist","pending")')).insertId;
  applicationId=(await rows(db,'INSERT INTO career_applications(career_title,name,email,phone,message,resume_filename,resume_name,consent_version) VALUES("Dashboard role","Dashboard applicant","dashboard-applicant@example.test","1234567890","Synthetic test","dashboard-fixture.pdf","fixture.pdf","test")')).insertId;
  await rows(db,'INSERT INTO cms_audit(user_id,action,target_type,target_id) VALUES(?,"save","content",?)',[staff.id,String(contentId)]);
  const data=await buildDashboard(db,staff);
  const newCount=Number((await rows(db,'SELECT COUNT(*) AS total FROM cms_enquiries WHERE status="new"'))[0].total);
  assert.equal(data.attentionTasks.find(item=>item.label==='New enquiries').value,newCount);
  assert.equal(data.attentionTasks.find(item=>item.label==='New enquiries').href,'/admin/enquiries?section=all&status=new');
  assert.equal(data.activity[0].recordTitle,'Dashboard linked <story>');assert.equal(data.activity[0].href,`/admin/content/${contentId}`);
  const list=await manager.get('/admin/enquiries?section=all&status=new&q=Dashboard').expect(200);assert.match(list.text,/Dashboard contact new/);assert.match(list.text,/Dashboard partner new/);assert.ok(!list.text.includes('Dashboard closed'));
  const follow=await manager.get('/admin/enquiries?section=all&status=follow_up&q=Dashboard').expect(200);assert.match(follow.text,/Dashboard assigned/);assert.match(follow.text,/Dashboard accepted/);assert.ok(!follow.text.includes('Dashboard contact new'));assert.ok(!follow.text.includes('Dashboard closed'));
  const csv=await manager.get('/admin/enquiries/export.csv?section=all&status=follow_up&q=Dashboard').expect(200);assert.match(csv.text,/Dashboard assigned/);assert.match(csv.text,/Dashboard accepted/);assert.ok(!csv.text.includes('Dashboard closed'));
  const html=await admin.get('/admin').expect(200);assert.match(html.text,/Dashboard linked &lt;story&gt;/);assert.match(html.text,/dashboard-attention-grid/);
  await admin.post('/admin/notifications/read').type('form').send({_csrf:csrfAdmin,key:'all'}).expect(302);
  assert.equal((await buildDashboard(db,staff)).attentionTotal,data.attentionTotal);
  const editorUser=(await rows(db,'SELECT id,role FROM cms_users WHERE email="editor@test.local"'))[0];const editorData=await buildDashboard(db,editorUser);assert.deepEqual(editorData.attentionTasks.map(task=>task.label),['Saved drafts']);
  const managerUser=(await rows(db,'SELECT id,role FROM cms_users WHERE email="enquiry_manager@test.local"'))[0];const managerData=await buildDashboard(db,managerUser);assert.deepEqual(managerData.attentionTasks.map(task=>task.label),['New enquiries','New career applications']);
  const beforeCleanup=await buildDashboard(db,staff);
  const orphan=(await rows(db,'INSERT INTO cms_audit(user_id,action,target_type,target_id) VALUES(?,"review","members",?)',[staff.id,String(memberId)])).insertId;
  const cleared=(await rows(db,'INSERT INTO cms_audit(user_id,action,target_type,target_id,log_cleared_at) VALUES(?,"update","settings","site",UTC_TIMESTAMP())',[staff.id])).insertId;
  await rows(db,'DELETE FROM talent_accounts WHERE id=?',[memberId]);memberId=null;
  await rows(db,'DELETE FROM cms_entries WHERE id=?',[contentId]);
  const cleaned=await buildDashboard(db,staff);
  assert.ok(!cleaned.activity.some(event=>event.id===orphan||event.id===cleared||event.target_type==='content'&&Number(event.target_id)===contentId));
  assert.ok(!cleaned.recentContent.some(entry=>entry.id===contentId));
  assert.equal(cleaned.attentionTasks.find(item=>item.label==='Saved drafts').value,data.attentionTasks.find(item=>item.label==='Saved drafts').value-1);
  assert.equal(cleaned.weeklyTotal,beforeCleanup.weeklyTotal-1);
  assert.equal((await rows(db,'SELECT id FROM cms_audit WHERE id IN (?,?)',[orphan,cleared])).length,2);
  contentId=null;
 }finally{
  for(const id of enquiryIds)await rows(db,'DELETE FROM cms_enquiries WHERE id=?',[id]);
  if(contentId)await rows(db,'DELETE FROM cms_entries WHERE id=?',[contentId]);if(memberId)await rows(db,'DELETE FROM talent_accounts WHERE id=?',[memberId]);if(applicationId)await rows(db,'DELETE FROM career_applications WHERE id=?',[applicationId]);
 }
});

test('Media type filters, gallery and portrait usage, and descriptions stay accurate and protected',async()=>{
 const ids=[];let entryId,personId;
 try{
  for(const [name,mime] of [['media-check.webp','image/webp'],['media-check.mp4','video/mp4'],['media-check.pdf','application/pdf'],['media-check.vtt','text/vtt']])ids.push((await rows(db,'INSERT INTO cms_media(filename,original_name,mime,size,alt) VALUES(?,?,?,?,?)',[name,name,mime,1024,'Media scope fixture'])).insertId);
  entryId=(await rows(db,'INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status) VALUES("production","Media gallery test","media-gallery-check","","",?,"draft")',[JSON.stringify({gallery:[{media_id:ids[0],kind:'still',alt:'Gallery scene',caption:''}]})])).insertId;
  personId=(await rows(db,'INSERT INTO production_people(slug,name,biography,image_id) VALUES("media-check-person","Media check person","Test biography",?)',[ids[0]])).insertId;
  const used=await editor.get('/admin/media?kind=image&usage=used&q=media-check').expect(200);assert.match(used.text,/media-check.webp/);assert.match(used.text,/1 content record/);assert.match(used.text,/1 person profile/);assert.ok(!used.text.includes('data-confirm="Permanently delete this unused file?"'));
  const unused=await editor.get('/admin/media?kind=image&usage=unused&q=media-check').expect(200);assert.ok(!unused.text.includes('data-media-id="'+ids[0]+'"'));
  for(const [index,kind] of [[1,'video'],[2,'document'],[3,'captions']]){const page=await editor.get(`/admin/media?kind=${kind}&q=media-check`).expect(200);assert.ok(page.text.includes('data-media-id="'+ids[index]+'"'));assert.ok(!page.text.includes('data-media-id="'+ids[0]+'"'));}
  await manager.post(`/admin/media/${ids[0]}/description`).type('form').send({_csrf:csrfManager,alt:'Not allowed'}).expect(403);
  await editor.post(`/admin/media/${ids[0]}/description`).type('form').send({alt:'Missing CSRF'}).expect(403);
  await editor.post(`/admin/media/${ids[0]}/description`).type('form').send({_csrf:csrfEditor,alt:''}).expect(302);
  assert.equal((await rows(db,'SELECT alt FROM cms_media WHERE id=?',[ids[0]]))[0].alt,'');
  await editor.post(`/admin/media/${ids[0]}/description`).type('form').send({_csrf:csrfEditor,alt:'Sunlight over the production set'}).expect(302);
  assert.equal((await rows(db,'SELECT alt FROM cms_media WHERE id=?',[ids[0]]))[0].alt,'Sunlight over the production set');
  const selector=await editor.get('/admin/content/new?type=news').expect(200);assert.match(selector.text,/data-media-alt="Sunlight over the production set"/);
  const portraitSelector=await editor.get('/admin/people/new').expect(200);assert.match(portraitSelector.text,/data-media-alt="Sunlight over the production set"/);
  const images=await editor.get('/admin/media/images.json').expect(200);assert.equal(images.body.images.find(image=>image.id===ids[0]).alt,'Sunlight over the production set');assert.ok(images.body.images.every(image=>!['password_hash','email'].some(key=>key in image)));await manager.get('/admin/media/images.json').expect(403);
 }finally{
  if(personId)await rows(db,'DELETE FROM production_people WHERE id=?',[personId]);if(entryId)await rows(db,'DELETE FROM cms_entries WHERE id=?',[entryId]);for(const id of ids)await rows(db,'DELETE FROM cms_media WHERE id=?',[id]);
 }
});

test('Archived Media Library finds archived attachments and marks files shared with published content',async()=>{
 const mediaIds=[],entryIds=[];
 let galleryId,managedId;
 try{
  for(const [extension,mime] of [['webp','image/webp'],['mp4','video/mp4'],['pdf','application/pdf'],['vtt','text/vtt']]){
   const filename=`archived-view-fixture.${extension}`;
   mediaIds.push((await rows(db,'INSERT INTO cms_media(filename,original_name,mime,size,alt) VALUES(?,?,?,?,?)',[filename,filename,mime,1024,'Archived view fixture'])).insertId);
  }
  const [photo,video,document,subtitle]=mediaIds;
  entryIds.push((await rows(db,`INSERT INTO cms_entries(type,title,slug,summary,body,image_id,metadata,status)
   VALUES('news','Archived story','archived-media-story','','',?,?,'archived')`,
  [photo,JSON.stringify({pdf_url:`/media/${document}/document.pdf`})])).insertId);
  entryIds.push((await rows(db,`INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status,published_at)
   VALUES('production','Live production','archived-media-live-production','','',?,'published',UTC_TIMESTAMP())`,
  [JSON.stringify({video_captions_url:`/media/${subtitle}/captions.vtt`})])).insertId);
  galleryId=(await rows(db,`INSERT INTO cms_gallery_items(kind,title,item_date,image_id,video_id,status)
   VALUES('video','Archived gallery clip',UTC_DATE(),?,?,'archived')`,[photo,video])).insertId;
  const websiteUse=JSON.stringify({image:`/media/${photo}`});
  managedId=(await rows(db,`INSERT INTO cms_managed_content(kind,slug,draft,published)
   VALUES('hero','archived-media-shared',?,?)`,[websiteUse,websiteUse])).insertId;

  const search='/admin/media?view=archived&q=archived-view-fixture';
  const dashboard=await admin.get('/admin').expect(200);
  const sidebar=dashboard.text.match(/<nav id="cms-navigation"[^>]*>([\s\S]*?)<\/nav>/)?.[1]||'';
  assert.match(sidebar,/<p class="nav-label">Website<\/p>(?:(?!<p class="nav-label">)[\s\S])*?<a href="\/admin\/media"[^>]*>[\s\S]*?Media library<\/a>/);
  const archived=await editor.get(search).expect(200);
  assert.match(archived.text,/<a href="\/admin\/media"\s+aria-current="page"[^>]*>[\s\S]*?Media library<\/a>/);
  const card=(html,id)=>html.match(new RegExp(`<article class="library-card" data-media-id="${id}">[\\s\\S]*?</article>`))?.[0]||'';
  assert.match(card(archived.text,photo),/Also used by published content/);
  assert.match(card(archived.text,video),/Archived reference/);
  assert.match(card(archived.text,document),/Archived reference/);
  assert.equal(card(archived.text,subtitle),'');
  assert.doesNotMatch(archived.text,/Permanently delete this unused file/);
  const documents=await editor.get(`${search}&kind=document`).expect(200);
  assert.match(card(documents.text,document),/archived-view-fixture\.pdf/);
  assert.equal(card(documents.text,photo),'');
  await manager.get(search).expect(403);
  await editor.post(`/admin/media/${video}/delete`).type('form').send({_csrf:csrfEditor}).expect(409);
  await rows(db,"UPDATE cms_gallery_items SET status='published' WHERE id=?",[galleryId]);
  const restored=await editor.get(search).expect(200);
  assert.equal(card(restored.text,video),'');
  assert.match(card(restored.text,photo),/Also used by published content/);
 }finally{
  if(managedId)await rows(db,'DELETE FROM cms_managed_content WHERE id=?',[managedId]);
  if(galleryId)await rows(db,'DELETE FROM cms_gallery_items WHERE id=?',[galleryId]);
  for(const id of entryIds)await rows(db,'DELETE FROM cms_entries WHERE id=?',[id]);
  for(const id of mediaIds)await rows(db,'DELETE FROM cms_media WHERE id=?',[id]);
 }
});

test('Enquiry and application follow-up queues preserve filters, validate owners and keep unified history',async()=>{
 const staff=(await rows(db,'SELECT id FROM cms_users WHERE email="enquiry_manager@test.local"'))[0],publisher=(await rows(db,'SELECT id FROM cms_users WHERE email="editor@test.local"'))[0];
 const enquiryIds=[],applicationIds=[];
 let replyAuditId;
 try{
  for(const [name,status,owner,days] of [['Followup test overdue','new',staff.id,-2],['Followup test upcoming','new',null,2],['Followup test closed','closed',staff.id,-3]])enquiryIds.push((await rows(db,'INSERT INTO cms_enquiries(category,name,email,subject,message,status,assigned_to,source,priority,next_action,follow_up_at,consent_at,consent_version) VALUES("general",?,"followup@example.test","Followup test enquiry","Synthetic test",?,?,"/contact/","high","Call the producer",DATE_ADD(UTC_TIMESTAMP(),INTERVAL ? DAY),UTC_TIMESTAMP(),"test")',[name,status,owner,days])).insertId);
  for(const [name,status,owner,days] of [['Followup test candidate overdue','new',staff.id,-2],['Followup test candidate upcoming','new',null,2],['Followup test candidate rejected','rejected',staff.id,-3]])applicationIds.push((await rows(db,'INSERT INTO career_applications(career_title,name,email,phone,message,resume_filename,resume_name,consent_version,status,assigned_to,priority,next_action,follow_up_at) VALUES("Followup test role",?,"workflow@example.test","1234567890","Test only","workflow-fixture.pdf","fixture.pdf","test",?,?,"high","Review the portfolio",DATE_ADD(UTC_TIMESTAMP(),INTERVAL ? DAY))',[name,status,owner,days])).insertId);
  const list='/admin/enquiries?section=all&q=Followup%20test&owner=me&priority=high&due=overdue&per_page=25&p=1';
  const overdue=await manager.get(list).expect(200);assert.ok(overdue.text.includes('name="ids" value="'+enquiryIds[0]+'"'));assert.ok(!overdue.text.includes('name="ids" value="'+enquiryIds[1]+'"'));assert.ok(!overdue.text.includes('name="ids" value="'+enquiryIds[2]+'"'));assert.match(overdue.text,/Call the producer/);assert.match(overdue.text,/Overdue/);
  const upcoming=await manager.get('/admin/enquiries?section=all&q=Followup%20test&due=upcoming&owner=unassigned').expect(200);assert.ok(upcoming.text.includes('name="ids" value="'+enquiryIds[1]+'"'));
  const csv=await manager.get('/admin/enquiries/export.csv?section=all&q=Followup%20test&owner=me&priority=high&due=overdue').expect(200);assert.match(csv.text,/Followup test overdue/);assert.ok(!csv.text.includes('Followup test closed'));assert.match(csv.text,/next_action/);
  const appList='/admin/applications?q=Followup%20test&owner=me&due=overdue';const apps=await manager.get(appList).expect(200);assert.ok(apps.text.includes('name="ids" value="'+applicationIds[0]+'"'));assert.ok(!apps.text.includes('name="ids" value="'+applicationIds[2]+'"'));assert.match(apps.text,/Review the portfolio/);
  for(const [resource,id,returnTo] of [['enquiry',enquiryIds[0],list],['application',applicationIds[0],appList]]){
   const base=resource==='enquiry'?'/admin/enquiries':'/admin/applications';
   const payload={_csrf:csrfManager,status:resource==='enquiry'?'in_review':'reviewing',assigned_to:staff.id,priority:'urgent',next_action:'Arrange a production call',follow_up_at:'2099-01-02T10:00',note:'Private workflow note',return_to:returnTo};
   await manager.post(`${base}/${id}`).type('form').send({...payload,assigned_to:publisher.id}).expect(422);
   const save=await manager.post(`${base}/${id}`).type('form').send(payload).expect(302);const target=new URL(save.headers.location,'http://local');assert.equal(target.searchParams.get('return_to'),returnTo);assert.equal(target.searchParams.get('saved'),'1');
   const detail=await manager.get(save.headers.location).expect(200);assert.match(detail.text,/Activity timeline/);assert.match(detail.text,/Private workflow note/);assert.match(detail.text,/Arrange a production call/);assert.match(detail.text,/Owner/);assert.match(detail.text,/Follow-up updated|Status updated/);
   const stored=(await rows(db,`SELECT assigned_to,priority,next_action,follow_up_at FROM ${resource==='enquiry'?'cms_enquiries':'career_applications'} WHERE id=?`,[id]))[0];assert.equal(stored.assigned_to,staff.id);assert.equal(stored.priority,'urgent');assert.equal(stored.follow_up_at,'2099-01-02 10:00:00');
   await manager.post(`${base}/${id}`).type('form').send({_csrf:csrfManager,status:payload.status,note:'Note-only update'}).expect(302);assert.equal((await rows(db,`SELECT next_action FROM ${resource==='enquiry'?'cms_enquiries':'career_applications'} WHERE id=?`,[id]))[0].next_action,payload.next_action);
   const reply=await manager.get(`/admin/replies/${resource}/${id}?return_to=${encodeURIComponent(returnTo)}`).expect(200);assert.ok(reply.text.includes('return_to='));
   await editor.get(`${base}/${id}`).expect(403);
  }
  const prefix=`KEM-${String(enquiryIds[0]).padStart(6,'0')}-REPLY-`;
  for(const status of ['sent','failed']){
   const reply=await rows(db,'INSERT INTO cms_email_outbox(receipt_key,recipient,subject,body,status,sent_at) VALUES(?,"followup@example.test",?,"Reply body <script> is escaped",?,IF(?="sent",UTC_TIMESTAMP(),NULL))',[prefix+status,'Workflow '+status+' reply',status,status]);
   if(status==='sent')replyAuditId=(await rows(db,"INSERT INTO cms_audit(user_id,action,target_type,target_id) VALUES(?,'compose_reply','email',?)",[staff.id,String(reply.insertId)])).insertId;
  }
  const connection=await mysql.createConnection({...options,database});
  try{
   const [column]=await rows(connection,"SELECT COLLATION_NAME AS name FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='cms_audit' AND COLUMN_NAME='target_id'");
   const collation=column.name==='utf8mb4_unicode_ci'?'utf8mb4_general_ci':'utf8mb4_unicode_ci';
   await connection.query(`SET NAMES utf8mb4 COLLATE ${collation}`);
   const [record]=await rows(connection,'SELECT * FROM cms_enquiries WHERE id=?',[enquiryIds[0]]);
   const [author]=await rows(connection,'SELECT name FROM cms_users WHERE id=?',[staff.id]);
   const events=await recordTimeline(connection,'enquiry',record,[],[]);
   assert.equal(events.find(event=>event.delivery==='sent').actor,author.name);
   assert.equal(events.find(event=>event.delivery==='failed').actor,'Staff member');
  }finally{await connection.end();}
  const timeline=await manager.get(`/admin/enquiries/${enquiryIds[0]}`).expect(200);assert.match(timeline.text,/Workflow sent reply/);assert.match(timeline.text,/Workflow failed reply/);assert.match(timeline.text,/>Sent</);assert.match(timeline.text,/>Failed</);assert.match(timeline.text,/Reply body &lt;script&gt; is escaped/);
  const unsafe=await manager.get(`/admin/enquiries/${enquiryIds[0]}?return_to=${encodeURIComponent('https://evil.test/')}`).expect(200);assert.ok(!unsafe.text.includes('href="https://evil.test/"'));
 }finally{
  if(replyAuditId)await rows(db,'DELETE FROM cms_audit WHERE id=?',[replyAuditId]);
  for(const id of enquiryIds){await rows(db,'DELETE FROM cms_email_outbox WHERE receipt_key LIKE ?',[`KEM-${String(id).padStart(6,'0')}-REPLY-%`]);await rows(db,'DELETE FROM cms_enquiries WHERE id=?',[id]);}for(const id of applicationIds)await rows(db,'DELETE FROM career_applications WHERE id=?',[id]);
 }
});

test('Content revisions prevent stale saves, preserve history and restore earlier content only as a draft',async()=>{
 let id,imageId,otherId,legalId;const csrf=csrfEditor;
 try{
  imageId=(await rows(db,'INSERT INTO cms_media(filename,original_name,mime,size,alt) VALUES("revision-fixture.webp","Revision fixture","image/webp",1,"A production scene")')).insertId;
  const original={_csrf:csrf,type:'news',title:'Revision safety original',summary:'Original summary',body:'Original <script> text stays escaped',image_id:imageId,status:'draft'};
  await editor.post('/admin/news/save').type('form').send(original).expect(302);id=(await rows(db,'SELECT id FROM cms_entries WHERE slug="revision-safety-original"'))[0].id;
  const edit=await editor.get(`/admin/content/${id}`).expect(200);assert.match(edit.text,/name="revision" value="1"/);assert.match(edit.text,/Last edited/);
  await admin.post('/admin/news/save').type('form').send({...original,_csrf:csrfAdmin,id,revision:1,title:'A newer saved title',body:'Newer content',status:'published'}).expect(302);
  const before=(await rows(db,'SELECT * FROM cms_entries WHERE id=?',[id]))[0];assert.equal(before.revision,2);
  const stale=await editor.post('/admin/news/save').set('Accept','application/json').type('form').send({...original,id,revision:1,title:'Stale title'}).expect(409);assert.equal(stale.body.code,'CONTENT_CONFLICT');assert.equal(stale.body.conflict.revision,2);
  await editor.post('/admin/news/save').type('form').send({...original,id,title:'Missing version'}).expect(409);
  const after=(await rows(db,'SELECT * FROM cms_entries WHERE id=?',[id]))[0];assert.deepEqual(after,before);
  const mediaBefore=(await rows(db,'SELECT COUNT(*) AS n FROM cms_media'))[0].n;
  await editor.post('/admin/news/save').field('_csrf',csrf).field('type','news').field('id',String(id)).field('revision','1').field('title','Stale upload').field('status','draft').field('banner_alt','A scene').attach('image',Buffer.from('not-decoded-because-stale'),{filename:'stale.png',contentType:'image/png'}).expect(409);
  assert.equal((await rows(db,'SELECT COUNT(*) AS n FROM cms_media'))[0].n,mediaBefore);
  const race=await Promise.all([editor.post('/admin/news/save').type('form').send({...original,id,revision:2,title:'Race one'}),admin.post('/admin/news/save').type('form').send({...original,_csrf:csrfAdmin,id,revision:2,title:'Race two'})]);assert.deepEqual(race.map(response=>response.status).sort(),[302,409]);assert.equal((await rows(db,'SELECT revision FROM cms_entries WHERE id=?',[id]))[0].revision,3);
  await editor.post('/admin/news/save').type('form').send({...original,id,revision:3,title:'Latest published title',image_id:'',status:'published'}).expect(302);
  const first=(await rows(db,'SELECT id FROM cms_entry_revisions WHERE content_id=? AND revision=1',[id]))[0];
  const history=await editor.get(`/admin/content/${id}/revisions?version=1`).expect(200);assert.match(history.text,/Revision safety original/);assert.match(history.text,/Latest published title/);assert.match(history.text,/Original &lt;script&gt; text stays escaped/);assert.match(history.text,/hide this currently published item/);
  await editor.post(`/admin/media/${imageId}/delete`).type('form').send({_csrf:csrf}).expect(409);
  await editor.post('/admin/news/save').type('form').send({...original,title:'Another revision record',image_id:''}).expect(302);otherId=(await rows(db,'SELECT id FROM cms_entries WHERE slug="another-revision-record"'))[0].id;const otherSnapshot=(await rows(db,'SELECT id FROM cms_entry_revisions WHERE content_id=?',[otherId]))[0].id;
  const restore={_csrf:csrf,revision:4,snapshot_id:first.id,confirm_restore:'draft'};
  await editor.post(`/admin/content/${id}/revisions/restore`).type('form').send({...restore,snapshot_id:otherSnapshot}).expect(404);
  await editor.post(`/admin/content/${id}/revisions/restore`).type('form').send({...restore,revision:3}).expect(409);
  await editor.post(`/admin/content/${id}/revisions/restore`).type('form').send({...restore,confirm_restore:''}).expect(422);
  await editor.post(`/admin/content/${id}/revisions/restore`).type('form').send({revision:4,snapshot_id:first.id,confirm_restore:'draft'}).expect(403);
  await manager.get(`/admin/content/${id}/revisions`).expect(403);await manager.get(`/admin/content/${id}/version`).expect(403);
  await editor.post(`/admin/content/${id}/revisions/restore`).type('form').send(restore).expect(302);
  const restored=(await rows(db,'SELECT * FROM cms_entries WHERE id=?',[id]))[0];assert.equal(restored.revision,5);assert.equal(restored.title,original.title);assert.equal(restored.status,'draft');assert.equal(restored.published_at,null);assert.equal(restored.slug,'revision-safety-original');assert.equal(restored.image_id,imageId);
  assert.ok(!(await request(app).get('/api/site')).body.entries.some(entry=>entry.id===id));assert.equal((await rows(db,'SELECT COUNT(*) AS n FROM cms_entry_revisions WHERE content_id=?',[id]))[0].n,5);
  await editor.post(`/admin/content/${id}/archive`).type('form').send({_csrf:csrf,revision:4}).expect(409);await editor.post(`/admin/content/${id}/archive`).type('form').send({_csrf:csrf,revision:5}).expect(302);
  await editor.post('/admin/tables/content/bulk').type('form').send({_csrf:csrf,ids:[id],status:'draft'}).expect(302);assert.equal((await rows(db,'SELECT revision FROM cms_entries WHERE id=?',[id]))[0].revision,7);
  await editor.post('/admin/news/save').type('form').send({...original,id,revision:6}).expect(409);
  const version=await editor.get(`/admin/content/${id}/version`).expect(200);assert.equal(version.body.revision,7);assert.ok(!('email' in version.body));
  legalId=(await rows(db,'INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status) VALUES("legal","Private legal revision test","private-legal-revision-test","","","{}","draft")')).insertId;await editor.get(`/admin/content/${legalId}/revisions`).expect(403);await admin.get(`/admin/content/${legalId}/version`).expect(403);
 }finally{for(const entryId of [id,otherId,legalId].filter(Boolean))await rows(db,'DELETE FROM cms_entries WHERE id=?',[entryId]);if(imageId)await rows(db,'DELETE FROM cms_media WHERE id=?',[imageId]);}
});

test('Staff permissions reject direct reads, writes and exports outside each role',async()=>{
 const adminOnly=['/admin/users','/admin/settings','/admin/talent','/admin/talent/enquiries','/admin/talent/projects','/admin/manage/legal','/admin/manage/hero','/admin/operations','/admin/email','/admin/audit','/admin/news-campaigns','/admin/newsletter','/admin/casting-application-settings','/admin/reports/activity','/admin/reports/registrations/download.csv'];
 for(const [agent,csrf] of [[editor,csrfEditor],[manager,csrfManager]]){
  for(const url of adminOnly)await agent.get(url).expect(403);
  for(const url of ['/admin/users','/admin/users/1/access','/admin/users/1/toggle','/admin/settings','/admin/talent/1','/admin/enquiries/1/delete','/admin/kpi/settings','/admin/kpi/reports/1/approve','/admin/news-campaigns','/admin/news-campaigns/1/queue','/admin/tables/members/bulk'])await agent.post(url).type('form').send({_csrf:csrf}).expect(403);
 }
 for(const url of ['/admin/content','/admin/content/new','/admin/content/1','/admin/content/1/version','/admin/content/1/revisions','/admin/media','/admin/site-content','/admin/people','/admin/casting','/admin/casting-applications','/admin/production-epks/1','/admin/reports/content'])await manager.get(url).expect(403);
 for(const url of ['/admin/content/save','/admin/content/1/delete','/admin/content/1/revisions/restore','/admin/media','/admin/media/1/delete','/admin/site-content/save','/admin/casting/save','/admin/tables/content/bulk'])await manager.post(url).type('form').send({_csrf:csrfManager}).expect(403);
 for(const url of ['/admin/enquiries','/admin/enquiries/1','/admin/applications','/admin/applications/1/resume','/admin/replies/enquiry/1','/admin/kpi','/admin/reports/enquiries','/admin/reports/applications'])await editor.get(url).expect(403);
 for(const url of ['/admin/enquiries/1','/admin/applications/1','/admin/replies/enquiry/1','/admin/tables/enquiries/bulk','/admin/tables/applications/bulk'])await editor.post(url).type('form').send({_csrf:csrfEditor}).expect(403);
 for(const [agent,label] of [[admin,'Administrator'],[editor,'Editor'],[manager,'Enquiry manager']]){
  const guide=await agent.get('/admin/permissions').expect(200);assert.ok(guide.text.includes(`Your role: ${label}`));assert.match(guide.text,/Staff permissions by role/);assert.ok(!guide.text.includes('password_hash'));
 }
 const denied=await editor.get('/admin/users').expect(403);assert.match(denied.text,/This action is restricted/);assert.match(denied.text,/View role permissions/);assert.match(denied.text,/CMS navigation/);
 await request(app).get('/admin/permissions').expect(302).expect('Location','/admin/login');
});

test('Staff access changes are administrator-only, reject stale forms and revoke every affected session',async()=>{
 const result=await rows(db,'INSERT INTO cms_users(name,email,password_hash,role) VALUES(?,?,?,?)',['Access test','access-test@test.local',await hashPassword('A-secure-test-password'),'editor']);
 const id=result.insertId;
 const [first,firstCsrf]=await login('access-test'),[second]=await login('access-test');
 const url=`/admin/users/${id}/access`;
 const initial={_csrf:csrfAdmin,previous_role:'editor',previous_active:'1',role:'enquiry_manager',active:'1'};
 await admin.post(url).type('form').send({...initial,_csrf:'bad'}).expect(403);
 await first.post(url).type('form').send({...initial,_csrf:firstCsrf,role:'admin'}).expect(403);
 await admin.post(url).type('form').send({...initial,role:'owner'}).expect(422);
 await admin.post(url).type('form').send({...initial,active:'yes'}).expect(422);
 await admin.post(url).type('form').send({...initial,previous_role:undefined}).expect(409);
 await admin.post(url).type('form').send(initial).expect(302);
 await first.get('/admin/content').expect(302).expect('Location','/admin/login');await second.get('/admin/enquiries').expect(302);
 let [fresh]=await login('access-test');await fresh.get('/admin/content').expect(403);await fresh.get('/admin/enquiries').expect(200);
 await admin.post(url).type('form').send({...initial,role:'admin'}).expect(409);
 assert.equal((await rows(db,'SELECT role FROM cms_users WHERE id=?',[id]))[0].role,'enquiry_manager');
 await admin.post(url).type('form').send({...initial,previous_role:'enquiry_manager',active:'0'}).expect(302);
 await fresh.get('/admin/enquiries').expect(302);
 await admin.post(url).type('form').send({...initial,previous_role:'enquiry_manager',previous_active:'0'}).expect(302);
 await fresh.get('/admin/enquiries').expect(302); // Reenabling access must never revive an old session.
 [fresh]=await login('access-test');await fresh.get('/admin/enquiries').expect(200);
 const own=(await rows(db,"SELECT id FROM cms_users WHERE email='admin@test.local'"))[0];
 await admin.post(`/admin/users/${own.id}/access`).type('form').send({...initial,previous_role:'admin',role:'editor'}).expect(422);
 await admin.post('/admin/users/99999999/access').type('form').send(initial).expect(404);
 const events=await rows(db,"SELECT action FROM cms_audit WHERE target_type='user' AND target_id=? AND action LIKE 'access_%'",[id]);assert.equal(events.length,3);
 await rows(db,"DELETE FROM cms_sessions WHERE JSON_EXTRACT(data,'$.userId')=?",[id]);await rows(db,'DELETE FROM cms_users WHERE id=?',[id]);
});

test('Activity log filters staff, actions, modules and UTC dates with stable pagination and recorded change details',async()=>{
 const actor=(await rows(db,"SELECT id FROM cms_users WHERE email='admin@test.local'"))[0].id;
 const inserted=[];
 try{
  for(let i=0;i<32;i++)inserted.push((await rows(db,'INSERT INTO cms_audit(user_id,action,target_type,target_id,created_at,details) VALUES(?,?,?,?,?,?)',[i%2?null:actor,'audit_fixture','content',String(90000+i),i===31?'2026-05-03 00:00:00':'2026-05-02 23:59:59',i===0?JSON.stringify({changes:[{field:'Title',before:'<script>old</script>',after:'Unique audit title'},{field:'Body'}]}):null])).insertId);
  const base='/admin/audit?action=audit_fixture&module=content&from=2026-05-02&to=2026-05-02';
  const first=await admin.get(base).expect(200);assert.match(first.text,/31 matching events/);assert.match(first.text,/Page 1 of 2/);assert.ok(!first.text.includes('content / 90031'));
  const second=await admin.get(base+'&p=2').expect(200);assert.match(second.text,/Page 2 of 2/);assert.match(second.text,/Unique audit title/);assert.ok(!second.text.includes('<script>old</script>'));assert.ok(second.text.includes('&lt;script&gt;old&lt;/script&gt;'));assert.match(second.text,/text is not copied/);
  const search=await admin.get(base+'&q=Unique%20audit%20title').expect(200);assert.match(search.text,/1 matching event/);
  const byStaff=await admin.get(base+`&actor=${actor}`).expect(200);assert.match(byStaff.text,/16 matching events/);
  const noStaff=await admin.get(base+'&actor=system').expect(200);assert.match(noStaff.text,/15 matching events/);assert.match(noStaff.text,/System \/ member \/ unavailable/);
  const empty=await admin.get(base+'&q=missing-fixture-value').expect(200);assert.match(empty.text,/No matching activity/);
  for(const query of ['from=2026-02-30','from=2026-06-01&to=2026-05-01','actor=invalid'])await admin.get('/admin/audit?'+query).expect(422);
  const contentResult=await admin.post('/admin/content/save').type('form').send({_csrf:csrfAdmin,type:'news',title:'Audit tracked draft',slug:'audit-tracked-draft',summary:'Public summary',body:'Body not copied',status:'draft'}).expect(302);
  const content=(await rows(db,"SELECT * FROM cms_entries WHERE slug='audit-tracked-draft'"))[0];
  const audit=(await rows(db,"SELECT details FROM cms_audit WHERE target_type='content' AND target_id=? ORDER BY id DESC LIMIT 1",[content.id]))[0];
  const encoded=typeof audit.details==='string'?audit.details:JSON.stringify(audit.details);assert.match(encoded,/Audit tracked draft/);assert.ok(!encoded.includes('Body not copied'));assert.match(encoded,/Publishing status/);
  await rows(db,'DELETE FROM cms_entries WHERE id=?',[content.id]);
 }finally{for(const id of inserted)await rows(db,'DELETE FROM cms_audit WHERE id=?',[id]);}
});

test('Blog categories are created separately, reused safely and selected only from the saved catalog',async()=>{
 await request(app).get('/admin/news-categories').expect(302);
 await manager.get('/admin/news-categories').expect(403);await manager.post('/admin/news-categories').type('form').send({_csrf:csrfManager,name:'No access'}).expect(403);
 await editor.post('/admin/news-categories').type('form').send({name:'No CSRF'}).expect(403);
 for(const name of ['', '   ', 'x'.repeat(101)])await editor.post('/admin/news-categories').type('form').send({_csrf:csrfEditor,name}).expect(422);
 const count=Number((await rows(db,'SELECT COUNT(*) AS total FROM cms_entries'))[0].total);
 const created=await editor.post('/admin/news-categories').type('form').send({_csrf:csrfEditor,name:'  Behind   the scenes  '}).expect(201),id=created.body.category.id;
 assert.equal(created.body.category.name,'Behind the scenes');assert.equal(Number((await rows(db,'SELECT COUNT(*) AS total FROM cms_entries'))[0].total),count);
 const duplicate=await admin.post('/admin/news-categories').type('form').send({_csrf:csrfAdmin,name:'BEHIND THE SCENES'}).expect(200);assert.equal(duplicate.body.category.id,id);assert.equal(duplicate.body.existing,true);
 const concurrent=await Promise.all([editor,admin].map((agent,index)=>agent.post('/admin/news-categories').type('form').send({_csrf:index?csrfAdmin:csrfEditor,name:'Studio perspectives'})));assert.deepEqual(concurrent.map(result=>result.status).sort(),[200,201]);
 const other=concurrent[0].body.category.id;assert.equal(other,concurrent[1].body.category.id);
 const special=await editor.post('/admin/news-categories').type('form').send({_csrf:csrfEditor,name:'<script>Category</script>'}).expect(201);
 const page=await editor.get('/admin/content/new?type=news').expect(200);assert.match(page.text,/data-blog-category-picker/);assert.ok(page.text.includes('&lt;script&gt;Category&lt;/script&gt;'));assert.ok(!page.text.includes('input name="category"'));
 const payload={_csrf:csrfEditor,type:'news',title:'Saved category workflow',body:'Category test body',status:'draft',categories_present:'1'};
 await editor.post('/admin/news/save').type('form').send({...payload,category:'Random category'}).expect(422);
 await editor.post('/admin/news/save').type('form').send({...payload,category_ids:'999999999'}).expect(422);
 await editor.post('/admin/news/save').type('form').send({...payload,category_ids:[String(id),String(other),String(id)]}).expect(302);
 let entry=(await rows(db,"SELECT * FROM cms_entries WHERE slug='saved-category-workflow'"))[0],metadata=typeof entry.metadata==='string'?JSON.parse(entry.metadata):entry.metadata;
 assert.deepEqual(metadata.categories,['Behind the scenes','Studio perspectives']);assert.deepEqual(metadata.category_ids,[id,other]);assert.equal(metadata.category,'Behind the scenes');assert.equal(entry.status,'draft');
 const edit=await editor.get(`/admin/content/${entry.id}`).expect(200);assert.ok(edit.text.includes(`value="${id}" data-category-name="Behind the scenes" checked`));
 await editor.post('/admin/news/save').type('form').send({...payload,id:entry.id,revision:entry.revision,status:'published',category_ids:[String(id),String(other)]}).expect(302);
 const published=(await request(app).get('/api/site')).body.entries.find(item=>item.id===entry.id);assert.deepEqual(published.metadata.categories,['Behind the scenes','Studio perspectives']);
 entry=(await rows(db,'SELECT * FROM cms_entries WHERE id=?',[entry.id]))[0];
 await editor.post('/admin/news/save').type('form').send({...payload,id:entry.id,revision:entry.revision}).expect(302);
 entry=(await rows(db,'SELECT * FROM cms_entries WHERE id=?',[entry.id]))[0];metadata=typeof entry.metadata==='string'?JSON.parse(entry.metadata):entry.metadata;assert.deepEqual(metadata.categories,[]);assert.equal(metadata.category,'');
 const catalog=await editor.get('/admin/news-categories').expect(200);assert.ok(catalog.body.categories.some(category=>category.id===id));assert.ok(!catalog.text.includes('created_by'));
 await rows(db,'DELETE FROM cms_entries WHERE id=?',[entry.id]);await rows(db,'DELETE FROM cms_news_categories WHERE id IN (?,?,?)',[id,other,special.body.category.id]);
});

test('News category management protects used categories and deletes unused categories without changing posts',async()=>{
 for(const type of ['news']){
  const base=`/admin/${type}-categories`;
  await manager.get(base+'/manage').expect(403);await manager.post(base+'/123/delete').type('form').send({_csrf:csrfManager}).expect(403);
  await editor.get(base+'/manage').expect(200);
  await editor.post(base+'/manage').type('form').send({_csrf:csrfEditor,name:`Managed ${type} category`}).expect(302);
  const category=(await editor.get(base)).body.categories.find(item=>item.name===`Managed ${type} category`);
  await editor.post(`${base}/${category.id}/delete`).type('form').send({}).expect(403);
  const payload={_csrf:csrfEditor,type,title:`Managed ${type} category post`,status:'draft',categories_present:'1',category_ids:String(category.id)};
  await editor.post(`/admin/${type}/save`).type('form').send(payload).expect(302);
  let entry=(await rows(db,'SELECT * FROM cms_entries WHERE type=? AND title=?',[type,payload.title]))[0];
  await editor.post(`${base}/${category.id}/delete`).type('form').send({_csrf:csrfEditor}).expect(409);
  const page=await editor.get(base+'/manage?q=Managed').expect(200);assert.match(page.text,/In use/);assert.match(page.text,/Remove this category/);
  assert.equal((await rows(db,'SELECT revision FROM cms_entries WHERE id=?',[entry.id]))[0].revision,entry.revision);
  await editor.post(`/admin/${type}/save`).type('form').send({...payload,id:entry.id,revision:entry.revision,category_ids:undefined}).expect(302);
  entry=(await rows(db,'SELECT * FROM cms_entries WHERE id=?',[entry.id]))[0];
  await editor.post(`${base}/${category.id}/delete`).type('form').send({_csrf:csrfEditor}).expect(302);
  assert.ok(!(await editor.get(base)).body.categories.some(item=>item.id===category.id));
  await editor.post(`/admin/${type}/save`).type('form').send({...payload,id:entry.id,revision:entry.revision}).expect(422);
  assert.equal((await rows(db,'SELECT revision FROM cms_entries WHERE id=?',[entry.id]))[0].revision,entry.revision);
  await editor.post(`${base}/${category.id}/delete`).type('form').send({_csrf:csrfEditor}).expect(404);
  await rows(db,'DELETE FROM cms_entries WHERE id=?',[entry.id]);
 }
});

test('News checkbox categories require a PDF when any selection is a press release',async()=>{
 const add=async(type,name)=>(await editor.post(`/admin/${type}-categories`).type('form').send({_csrf:csrfEditor,name})).body.category;
 const general=await add('news','Announcements'),press=await add('news','Press Releases');
 const form=await editor.get('/admin/content/new?type=news').expect(200);assert.match(form.text,/Create news category/);assert.match(form.text,/news-categories\/manage/);assert.ok(!form.text.includes('select name="category"'));
 const payload={_csrf:csrfEditor,type:'news',title:'Multi-category press release',status:'published',categories_present:'1',category_ids:[String(general.id),String(press.id)]};
 await editor.post('/admin/news/save').type('form').send({...payload,category:'Free text'}).expect(422);
 await editor.post('/admin/news/save').type('form').send(payload).expect(422);
 await editor.post('/admin/news/save').type('form').send({...payload,pdf_url:'https://example.test/approved.pdf'}).expect(302);
 const entry=(await rows(db,"SELECT * FROM cms_entries WHERE title='Multi-category press release'"))[0],publicEntry=(await request(app).get('/api/site')).body.entries.find(item=>item.id===entry.id);
 assert.equal(publicEntry.metadata.category,'Announcements');assert.deepEqual(publicEntry.metadata.categories,['Announcements','Press Releases']);
 await editor.post(`/admin/news-categories/${press.id}/delete`).type('form').send({_csrf:csrfEditor}).expect(409);
 await rows(db,'DELETE FROM cms_entries WHERE id=?',[entry.id]);await editor.post(`/admin/news-categories/${general.id}/delete`).type('form').send({_csrf:csrfEditor}).expect(302);
});

test('Concurrent category deletion and post save cannot leave a selected category missing',async()=>{
 const category=(await editor.post('/admin/news-categories').type('form').send({_csrf:csrfEditor,name:'Concurrent taxonomy fixture'})).body.category;
 const payload={_csrf:csrfEditor,type:'news',title:'Concurrent taxonomy post',status:'draft',categories_present:'1'};
 await editor.post('/admin/news/save').type('form').send(payload).expect(302);
 const entry=(await rows(db,"SELECT * FROM cms_entries WHERE title='Concurrent taxonomy post'"))[0];
 const [save,remove]=await Promise.all([
  editor.post('/admin/news/save').type('form').send({...payload,id:entry.id,revision:entry.revision,category_ids:String(category.id)}),
  admin.post(`/admin/news-categories/${category.id}/delete`).type('form').send({_csrf:csrfAdmin}),
 ]);
 assert.ok((save.status===302&&remove.status===409)||(save.status===422&&remove.status===302),`Unexpected outcomes: ${save.status}/${remove.status}`);
 const current=(await rows(db,'SELECT metadata FROM cms_entries WHERE id=?',[entry.id]))[0],metadata=typeof current.metadata==='string'?JSON.parse(current.metadata):current.metadata;
 if(metadata.category_ids.includes(category.id))assert.equal((await rows(db,'SELECT id FROM cms_news_categories WHERE id=?',[category.id])).length,1);
 await rows(db,'DELETE FROM cms_entries WHERE id=?',[entry.id]);await rows(db,'DELETE FROM cms_news_categories WHERE id=?',[category.id]);
});

test('Career opportunities select employment and work arrangement separately and preserve legacy labels safely',async()=>{
 const page=await editor.get('/admin/content/new?type=career').expect(200);assert.match(page.text,/<select name="role">/);assert.match(page.text,/<select name="work_arrangement">/);assert.ok(!page.text.includes('<input name="role"'));
 for(const label of ['Full-time','Part-time','Freelance','Contract','Project-based','Temporary','Apprenticeship','Consultancy','On-site','Hybrid','Remote'])assert.ok(page.text.includes(`>${label}</option>`));
 assert.doesNotMatch(page.text,/<option[^>]*value="Internship"/);
 const payload={_csrf:csrfEditor,type:'career',title:'Structured career type fixture',status:'published',role:'Full-time',work_arrangement:'Hybrid',location:'Mumbai'};
 await editor.post('/admin/career/save').type('form').send({...payload,role:'Hybrid'}).expect(422);
 await editor.post('/admin/career/save').type('form').send({...payload,work_arrangement:'Freelance'}).expect(422);
 await editor.post('/admin/career/save').type('form').send(payload).expect(302);
 let entry=(await rows(db,"SELECT * FROM cms_entries WHERE title='Structured career type fixture'"))[0];
 const published=(await request(app).get('/api/site')).body.entries.find(item=>item.id===entry.id);assert.equal(published.metadata.role,'Full-time');assert.equal(published.metadata.work_arrangement,'Hybrid');assert.equal(published.metadata.location,'Mumbai');
 const edit=await editor.get(`/admin/content/${entry.id}`).expect(200);assert.ok(edit.text.includes('value="Full-time" selected'));assert.ok(edit.text.includes('value="Hybrid" selected'));
 const preview=await editor.get(`/admin/content/${entry.id}/preview`).expect(200);assert.match(preview.text,/Full-time · Hybrid · Mumbai/);
 await editor.post('/admin/career/save').type('form').send({...payload,id:entry.id,revision:entry.revision,role:'Part-time',work_arrangement:'Remote'}).expect(302);
 entry=(await rows(db,'SELECT * FROM cms_entries WHERE id=?',[entry.id]))[0];
 const legacy=JSON.stringify({role:'Older studio engagement',work_arrangement:'On-site'});await rows(db,'UPDATE cms_entries SET metadata=? WHERE id=?',[legacy,entry.id]);
 const oldEdit=await editor.get(`/admin/content/${entry.id}`).expect(200);assert.match(oldEdit.text,/Older studio engagement \(existing value\)/);
 await editor.post('/admin/career/save').type('form').send({...payload,id:entry.id,revision:entry.revision,role:'Older studio engagement'}).expect(302);
 await rows(db,'DELETE FROM cms_entries WHERE id=?',[entry.id]);
});

test('Staff deletion protects the default admin, revokes sessions, transfers assignments and retains content and audit history',async()=>{
 const defaultAdmin=(await rows(db,"SELECT id,is_default_admin FROM cms_users WHERE email='admin@test.local'"))[0];assert.equal(defaultAdmin.is_default_admin,1);
 const makeUser=async(name,role)=>(await rows(db,'INSERT INTO cms_users(name,email,password_hash,role) VALUES(?,?,?,?)',[name,`${name}@test.local`,await hashPassword('A-secure-test-password'),role])).insertId;
 const otherAdminId=await makeUser('delete-other-admin','admin'),[otherAdmin,otherCsrf]=await login('delete-other-admin');
 const protectedPayload={_csrf:otherCsrf,confirm_delete:'delete',previous_role:'admin',previous_active:'1'};
 await otherAdmin.post(`/admin/users/${defaultAdmin.id}/delete`).type('form').send(protectedPayload).expect(403);
 await otherAdmin.post(`/admin/users/${defaultAdmin.id}/access`).type('form').send({...protectedPayload,role:'editor',active:'0'}).expect(422);
 const id=await makeUser('delete-staff-manager','enquiry_manager'),[account]=await login('delete-staff-manager'),[second]=await login('delete-staff-manager');
 const url=`/admin/users/${id}/delete`,payload={_csrf:csrfAdmin,confirm_delete:'delete',previous_role:'enquiry_manager',previous_active:'1'};
 await editor.post(url).type('form').send({...payload,_csrf:csrfEditor}).expect(403);await manager.post(url).type('form').send({...payload,_csrf:csrfManager}).expect(403);
 await admin.post(url).type('form').send({...payload,_csrf:undefined}).expect(403);await admin.post(url).type('form').send({...payload,confirm_delete:undefined}).expect(422);await admin.post(url).type('form').send({...payload,previous_role:'editor'}).expect(409);
 const content=(await rows(db,"INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status,created_by,updated_by) VALUES('news','Retained author content','retained-author-content','','','{}','draft',?,?)",[id,id])).insertId;
 const enquiry=(await rows(db,"INSERT INTO cms_enquiries(category,name,email,subject,message,consent_at,consent_version,assigned_to) VALUES('general','Staff assignment','assignment@example.test','Fixture','Fixture',UTC_TIMESTAMP(),'test',?)",[id])).insertId;
 const assignedApplication=(await rows(db,"INSERT INTO career_applications(career_title,name,email,phone,message,resume_filename,resume_name,consent_version,assigned_to) VALUES('Fixture role','Assigned applicant','assigned@example.test','123','Fixture','assignment-fixture.pdf','resume.pdf','v1',?)",[id])).insertId;
 const action=(await rows(db,"INSERT INTO cms_kpi_actions(cadence,period_start,metric_key,title,owner_id,due_date,expected_outcome,evidence) VALUES('weekly','2026-11-16','enquiries','Retained action',?,'2026-12-01','Review fixture','')",[id])).insertId;
 const event=(await rows(db,"INSERT INTO cms_audit(user_id,action,target_type,target_id) VALUES(?,'update','content',?)",[id,String(content)])).insertId;
 const page=await admin.get('/admin/users').expect(200);assert.ok(!page.text.includes(`action="/admin/users/${defaultAdmin.id}/delete"`));assert.ok(page.text.includes(`action="/admin/users/${id}/delete"`));
 await admin.post(url).type('form').send(payload).expect(302);
 assert.equal((await rows(db,'SELECT id FROM cms_users WHERE id=?',[id])).length,0);await account.get('/admin').expect(302).expect('Location','/admin/login');await second.get('/admin').expect(302);
 assert.equal((await rows(db,'SELECT assigned_to FROM cms_enquiries WHERE id=?',[enquiry]))[0].assigned_to,defaultAdmin.id);assert.equal((await rows(db,'SELECT owner_id FROM cms_kpi_actions WHERE id=?',[action]))[0].owner_id,defaultAdmin.id);
 assert.equal((await rows(db,'SELECT assigned_to FROM career_applications WHERE id=?',[assignedApplication]))[0].assigned_to,defaultAdmin.id);
 const retained=(await rows(db,'SELECT created_by,updated_by FROM cms_entries WHERE id=?',[content]))[0];assert.equal(retained.created_by,null);assert.equal(retained.updated_by,null);assert.equal((await rows(db,'SELECT user_id FROM cms_audit WHERE id=?',[event]))[0].user_id,null);
 await admin.post(url).type('form').send(payload).expect(404);
 // A non-default administrator may delete their own account, with another admin retained.
 await otherAdmin.post(`/admin/users/${otherAdminId}/delete`).set('Accept','application/json').type('form').send(protectedPayload).expect(200).then(result=>assert.equal(result.body.redirect,'/admin/login?deleted=1'));await otherAdmin.get('/admin').expect(302);
 await rows(db,'DELETE FROM career_applications WHERE id=?',[assignedApplication]);await rows(db,'DELETE FROM cms_kpi_actions WHERE id=?',[action]);await rows(db,'DELETE FROM cms_enquiries WHERE id=?',[enquiry]);await rows(db,'DELETE FROM cms_entries WHERE id=?',[content]);
});

test('Member deletion removes linked records, sessions and private files while preserving other accounts and blocking in-flight mail',async()=>{
 const makeMember=async(name,role)=>(await rows(db,"INSERT INTO talent_accounts(email,password_hash,name,role,status,bio,credits) VALUES(?,?,?,?,'pending','','')",[`${name}@example.test`,await hashPassword('A-long-member-password'),name,role])).insertId;
 const artist=await makeMember('delete-artist','artist'),hirer=await makeMember('delete-hirer','hirer');
 const loginMember=async email=>{const agent=request.agent(app),csrf=(await agent.get('/api/csrf')).body.token;await agent.post('/api/talent/login').set('X-CSRF-Token',csrf).send({email,password:'A-long-member-password'}).expect(200);return agent;};
 const artistSession=await loginMember('delete-artist@example.test'),hirerSession=await loginMember('delete-hirer@example.test');
 const staffId=(await rows(db,"SELECT id FROM cms_users WHERE email='admin@test.local'"))[0].id;await rows(db,"UPDATE cms_sessions SET data=JSON_SET(data,'$.memberId',?) WHERE JSON_EXTRACT(data,'$.userId')=?",[artist,staffId]);assert.equal((await admin.get('/api/talent/session')).body.user.id,artist);
 const portraitName=`delete-member-${process.pid}.png`,scriptName=`delete-script-${process.pid}.txt`,folder=new URL('../storage/uploads/',import.meta.url);await mkdir(folder,{recursive:true});await writeFile(new URL(portraitName,folder),'Private portrait fixture');await writeFile(new URL(scriptName,folder),'Private script fixture');
 const portrait=(await rows(db,"INSERT INTO cms_media(filename,original_name,mime,size,alt) VALUES(?,?,'image/png',24,'Private member portrait')",[portraitName,portraitName])).insertId;await rows(db,'UPDATE talent_accounts SET image_id=? WHERE id=?',[portrait,artist]);
 const project=(await rows(db,"INSERT INTO production_projects(account_id,title,plan,script_filename,script_name) VALUES(?,'Private deletion project','{}',?,'script.txt')",[hirer,scriptName])).insertId;
 await rows(db,'INSERT INTO talent_shortlists(account_id,artist_id) VALUES(?,?)',[hirer,artist]);await rows(db,"INSERT INTO talent_enquiries(sender_id,artist_id,project,message) VALUES(?,?,'Fixture','Private message')",[hirer,artist]);
 const production=(await rows(db,"INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status) VALUES('production','Deletion casting parent','deletion-casting-parent','','','{}','draft')")).insertId;
 const call=(await rows(db,"INSERT INTO casting_calls(production_id,title,summary,requirements,location,deadline,roles) VALUES(?,'Deletion call','','','Mumbai','2099-12-31','[]')",[production])).insertId;
 const application=(await rows(db,"INSERT INTO casting_applications(call_id,account_id,role_key,call_title,role_name,role_eligibility,profile_snapshot,message,audition_links,terms_version,terms_snapshot,consent_at,reviewer_note) VALUES(?,?,?,'Deletion call','Role','Eligibility','{}','Message','[]','v1','Terms',UTC_TIMESTAMP(),'')",[call,artist,'a'.repeat(64)])).insertId;
 const mail=(await rows(db,"INSERT INTO cms_email_outbox(receipt_key,recipient,subject,body,status,available_at,casting_application_id) VALUES(?,'delete-artist@example.test','Fixture','Fixture','sending',UTC_TIMESTAMP(),?)",[`CAST-${String(application).padStart(6,'0')}-RECEIVED`,application])).insertId;
 const artistPayload={_csrf:csrfAdmin,confirm_delete:'delete',previous_email:'delete-artist@example.test',previous_status:'pending'};
 await editor.post(`/admin/talent/${artist}/delete`).type('form').send({...artistPayload,_csrf:csrfEditor}).expect(403);await manager.post(`/admin/talent/${artist}/delete`).type('form').send({...artistPayload,_csrf:csrfManager}).expect(403);
 await admin.post(`/admin/talent/${artist}/delete`).type('form').send({...artistPayload,_csrf:undefined}).expect(403);await admin.post(`/admin/talent/${artist}/delete`).type('form').send({...artistPayload,confirm_delete:undefined}).expect(422);await admin.post(`/admin/talent/${artist}/delete`).type('form').send({...artistPayload,previous_status:'approved'}).expect(409);
 await admin.post(`/admin/talent/${artist}/delete`).type('form').send(artistPayload).expect(409);assert.equal((await rows(db,'SELECT id FROM talent_accounts WHERE id=?',[artist])).length,1);await readFile(new URL(portraitName,folder));
 await rows(db,"UPDATE cms_email_outbox SET status='pending' WHERE id=?",[mail]);await admin.post(`/admin/talent/${artist}/delete`).type('form').send(artistPayload).expect(302);
 assert.equal((await artistSession.get('/api/talent/session')).body.user,null);assert.equal((await admin.get('/api/talent/session')).body.user,null);await admin.get('/admin/users').expect(200);assert.equal((await rows(db,'SELECT id FROM casting_applications WHERE id=?',[application])).length,0);assert.equal((await rows(db,'SELECT id FROM cms_email_outbox WHERE id=?',[mail])).length,0);assert.equal((await rows(db,'SELECT id FROM cms_media WHERE id=?',[portrait])).length,0);await assert.rejects(()=>readFile(new URL(portraitName,folder)),error=>error.code==='ENOENT');
 assert.equal((await rows(db,'SELECT * FROM talent_shortlists WHERE artist_id=?',[artist])).length,0);assert.equal((await rows(db,'SELECT id FROM talent_enquiries WHERE artist_id=?',[artist])).length,0);assert.equal((await rows(db,'SELECT id FROM talent_accounts WHERE id=?',[hirer])).length,1);await readFile(new URL(scriptName,folder));
 await admin.post(`/admin/talent/${hirer}/delete`).type('form').send({_csrf:csrfAdmin,confirm_delete:'delete',previous_email:'delete-hirer@example.test',previous_status:'pending'}).expect(302);
 assert.equal((await hirerSession.get('/api/talent/session')).body.user,null);assert.equal((await rows(db,'SELECT id FROM production_projects WHERE id=?',[project])).length,0);await assert.rejects(()=>readFile(new URL(scriptName,folder)),error=>error.code==='ENOENT');
 await rows(db,'DELETE FROM casting_calls WHERE id=?',[call]);await rows(db,'DELETE FROM cms_entries WHERE id=?',[production]);
});

test('Deleting a member keeps portrait media shared with CMS content',async()=>{
 const id=(await rows(db,"INSERT INTO talent_accounts(email,password_hash,name,role,status,bio,credits) VALUES('delete-shared-portrait@example.test',?,'Shared portrait member','artist','pending','','')",[await hashPassword('A-long-member-password')])).insertId;
 const filename=`shared-member-${process.pid}.png`,file=new URL(`../storage/uploads/${filename}`,import.meta.url);await writeFile(file,'Shared media fixture');
 const media=(await rows(db,"INSERT INTO cms_media(filename,original_name,mime,size,alt) VALUES(?,?,'image/png',20,'Shared media')",[filename,filename])).insertId;await rows(db,'UPDATE talent_accounts SET image_id=? WHERE id=?',[media,id]);
 const entry=(await rows(db,"INSERT INTO cms_entries(type,title,slug,summary,body,metadata,image_id) VALUES('news','Shared portrait reference','shared-portrait-reference','','','{}',?)",[media])).insertId;
 await admin.post(`/admin/talent/${id}/delete`).type('form').send({_csrf:csrfAdmin,confirm_delete:'delete',previous_email:'delete-shared-portrait@example.test',previous_status:'pending'}).expect(302);
 assert.equal((await rows(db,'SELECT id FROM talent_accounts WHERE id=?',[id])).length,0);assert.equal((await rows(db,'SELECT id FROM cms_media WHERE id=?',[media])).length,1);await readFile(file);
 await rows(db,'DELETE FROM cms_entries WHERE id=?',[entry]);await rows(db,'DELETE FROM cms_media WHERE id=?',[media]);await unlink(file);
});

test('FilmDesk follows role/goal/material setup, private review, exports and explicit selected submissions',async()=>{
 async function post(agent,url,data){const csrf=(await agent.get('/api/csrf')).body.token;return agent.post(url).set('X-CSRF-Token',csrf).send(data);}
 const owner=request.agent(app),outsider=request.agent(app);
 await post(owner,'/api/talent/register',{name:'FilmDesk Owner',email:'filmdesk-owner@example.test',contact_phone:'+919876543210',password:'A-long-member-password',role:'artist',adult:true,consent:true}).then(r=>assert.equal(r.status,201));
 await post(outsider,'/api/talent/register',{name:'Other Desk',email:'filmdesk-other@example.test',contact_phone:'+919876543210',password:'A-long-member-password',role:'artist',adult:true,consent:true}).then(r=>assert.equal(r.status,201));
 await verifyRegisteredMember(owner,'filmdesk-owner@example.test');
 await verifyRegisteredMember(outsider,'filmdesk-other@example.test');
 const department='Creative & Executive Leadership (Above-the-Line)';
 const onboarding={department,professional_role:'Director',objective:'story',material:'scratch',answers:{story_seed:'A journey through the hills',audience:'Festival viewers',development_need:'A treatment'},constraints:'Small cast',assumptions:'All dates provisional',confirmed:true};
 await post(owner,'/api/production/projects',{title:'Invalid role',onboarding:{...onboarding,professional_role:'Imaginary role'}}).then(r=>assert.equal(r.status,422));
 await post(owner,'/api/production/projects',{title:'Unconfirmed brief',onboarding:{...onboarding,confirmed:false}}).then(r=>assert.equal(r.status,422));
 const created=await post(owner,'/api/production/projects',{title:'FilmDesk private test',onboarding});assert.equal(created.status,201);const id=created.body.id;
 const member=(await owner.get('/api/talent/session')).body.user;
 const config=await owner.get('/api/production/config').expect(200);assert.equal(config.body.assistanceAvailable,false);assert.equal(config.body.imdbAvailable,false);
 await outsider.get(`/api/production/projects/${id}`).expect(404);await outsider.get(`/api/production/projects/${id}/script`).expect(404);
 await post(outsider,`/api/production/projects/${id}/plan`,{revision:1,story:'Wrong owner'}).then(r=>assert.equal(r.status,404));
 await owner.get(`/api/production/projects/${id}/export`).expect(409);
 await post(owner,`/api/production/projects/${id}/review`,{revision:1,approved:true}).then(r=>assert.equal(r.status,422));
 await post(owner,`/api/production/projects/${id}/plan`,{revision:1,story:'A reviewed story',pitch:'=SUM(1,2)',notes:'PRIVATE NOTES NOT SHARED'}).then(r=>{assert.equal(r.status,200);assert.equal(r.body.revision,2);});
 await post(owner,`/api/production/projects/${id}/plan`,{revision:1,story:'Stale tab'}).then(r=>assert.equal(r.status,409));
 const uploadToken=(await owner.get('/api/csrf')).body.token;
 const upload=await owner.post(`/api/production/projects/${id}/script`).field('_csrf',uploadToken).field('private_upload_consent','true').field('revision','2').attach('attachment',Buffer.from('Private text material'),{filename:'private-story.txt',contentType:'text/plain'});assert.equal(upload.status,200);assert.equal(upload.body.revision,3);
 await owner.get(`/api/production/projects/${id}/script`).expect(200).then(r=>assert.equal(r.text,'Private text material'));
 await admin.get('/admin/filmdesk').expect(200).then(r=>assert.doesNotMatch(r.text,/FilmDesk private test/));
 await admin.get('/admin/reports/projects?from=2000-01-01&to=2099-01-01').expect(200).then(r=>assert.doesNotMatch(r.text,/FilmDesk private test/));
 await post(owner,`/api/production/projects/${id}/review`,{revision:3,approved:true}).then(r=>assert.equal(r.status,200));
 await owner.get(`/api/production/projects/${id}/export`).expect(200).then(r=>{assert.match(r.text,/A reviewed story/);assert.ok(r.text.includes("'=SUM(1,2)"));});
 const names=['script_submissions_enabled','script_terms','script_terms_version'];const old=await rows(db,'SELECT name,value FROM cms_settings WHERE name IN (?,?,?)',names);
 try{
  for(const [name,value]of Object.entries({script_submissions_enabled:true,script_terms:'Synthetic approved FilmDesk test terms',script_terms_version:'fd-test-1'}))await rows(db,'INSERT INTO cms_settings(name,value) VALUES(?,?) ON DUPLICATE KEY UPDATE value=VALUES(value)',[name,JSON.stringify(value)]);
  const payload={revision:3,sections:['story'],include_script:true,terms_accepted:true,terms_version:'fd-test-1',share_confirmed:true};
  await post(owner,`/api/production/projects/${id}/submit`,{...payload,share_confirmed:false}).then(r=>assert.equal(r.status,422));
  await post(owner,`/api/production/projects/${id}/submit`,{...payload,terms_version:'old'}).then(r=>assert.equal(r.status,422));
  const submitted=await post(owner,`/api/production/projects/${id}/submit`,payload);assert.equal(submitted.status,201);assert.match(submitted.body.reference,/^FD-/);
  const filmDeskEmail=await checkFormEmail(submitted.body.reference,member.email);
  assert.doesNotMatch(filmDeskEmail.text,/FilmDesk private test|A reviewed story|Private text material/);
  const sid=submitted.body.id,record=(await rows(db,'SELECT * FROM filmdesk_submissions WHERE id=?',[sid]))[0],snapshot=json(record.snapshot);assert.deepEqual(Object.keys(snapshot.plan),['story']);assert.equal(snapshot.plan.story,'A reviewed story');
  await admin.get(`/admin/filmdesk/${sid}`).expect(200).then(r=>{assert.match(r.text,/A reviewed story/);assert.doesNotMatch(r.text,/PRIVATE NOTES NOT SHARED/);});
  await editor.get(`/admin/filmdesk/${sid}`).expect(403);
  await admin.get(`/admin/filmdesk/${sid}/document`).expect(200).then(r=>assert.equal(r.text,'Private text material'));
  await post(owner,`/api/production/projects/${id}/submit`,payload).then(r=>assert.equal(r.status,409));
  await admin.post(`/admin/filmdesk/${sid}`).type('form').send({_csrf:csrfAdmin,status:'reviewing',studio_note:'We received your selected story.'}).expect(302);
  await owner.get('/api/talent/notifications').expect(200).then(r=>{
   assert.deepEqual(r.body.items.map(item=>item.title),['FilmDesk submission under review','FilmDesk submission received']);
   assert.equal(r.body.items[0].href,`/filmdesk/?project=${id}#submission-${sid}`);
  });
  await owner.get(`/api/production/projects/${id}`).expect(200).then(r=>{assert.equal(r.body.submissions[0].status,'reviewing');assert.equal(r.body.submissions[0].studio_note,'We received your selected story.');assert.equal(r.body.project.script_filename,undefined);});
  await post(owner,`/api/production/projects/${id}/plan`,{revision:3,story:'New private edit'}).then(r=>assert.equal(r.status,200));
  await owner.get(`/api/production/projects/${id}/export`).expect(409);
  await admin.get(`/admin/filmdesk/${sid}`).expect(200).then(r=>{assert.match(r.text,/A reviewed story/);assert.doesNotMatch(r.text,/New private edit/);});
  const replacementToken=(await owner.get('/api/csrf')).body.token;
  await owner.post(`/api/production/projects/${id}/script`).field('_csrf',replacementToken).field('private_upload_consent','true').field('revision','4').attach('attachment',Buffer.from('Replacement private document'),{filename:'replacement.txt',contentType:'text/plain'}).expect(200);
  await admin.get(`/admin/filmdesk/${sid}/document`).expect(200).then(r=>assert.equal(r.text,'Private text material'));
  await post(owner,`/api/production/projects/${id}/setup`,{revision:5,title:'Updated private workspace',budget:'25000',currency:'INR',timeline:'Dates to confirm',onboarding:{...onboarding,constraints:'Updated constraints'}}).then(r=>{assert.equal(r.status,200);assert.equal(r.body.revision,6);});
  await owner.get(`/api/production/projects/${id}`).expect(200).then(r=>{assert.equal(r.body.project.title,'Updated private workspace');assert.equal(Number(r.body.project.budget),25000);assert.equal(r.body.project.onboarding.constraints,'Updated constraints');assert.equal(r.body.project.reviewed_revision,null);});
  await post(owner,`/api/production/projects/${id}/setup`,{revision:5,onboarding}).then(r=>assert.equal(r.status,409));
 }finally{
  await rows(db,'DELETE FROM cms_settings WHERE name IN (?,?,?)',names);for(const row of old)await rows(db,'INSERT INTO cms_settings(name,value) VALUES(?,?)',[row.name,row.value]);
  await admin.post(`/admin/talent/${member.id}/delete`).type('form').send({_csrf:csrfAdmin,confirm_delete:'delete',previous_email:member.email,previous_status:member.status}).expect(302);
 }
});

test('FilmDesk keeps one private guest link available for repeated submissions',async()=>{
 const linkPage='/admin/filmdesk/private-link';
 const names=['filmdesk_guest_link_secret','script_terms','script_terms_version'];
 const old=await rows(db,'SELECT name,value FROM cms_settings WHERE name IN (?,?,?)',names);
 const saveConfig=async(entries)=>{
  for(const [name,value] of Object.entries(entries)){
   await rows(db,'INSERT INTO cms_settings(name,value) VALUES(?,?) ON DUPLICATE KEY UPDATE value=VALUES(value)',[name,JSON.stringify(value)]);
  }
 };
 const submissions=[];
 try{
  await editor.get(linkPage).expect(403);
  await request(app).get(linkPage).expect(302);
  await saveConfig({script_terms:'',script_terms_version:''});
  const share=async()=>{
   const response=await admin.get(linkPage).expect(200).expect('Cache-Control','no-store');
   return response.text.match(/\/script-submission\/[a-f0-9]{64}\//)[0];
  };
  const link=await share();
  assert.equal(await share(),link);
  await request(app).get(link).expect(503).then(r=>assert.match(r.text,/Submissions are not open yet/));
  await saveConfig({script_terms:'Approved guest submission test terms',script_terms_version:'guest-test-1'});
  assert.equal(await share(),link);
  await request(app).get('/script-submission/').expect(404);
  await request(app).get(`/script-submission/${'f'.repeat(64)}/`).expect(404);
  await request(app).get('/api/site').expect(200).then(r=>assert.ok(!r.text.includes(link.split('/')[2])));
  const guest=request.agent(app);
  const form=await guest.get(link).expect(200).expect('X-Robots-Tag','noindex, nofollow').expect('Cache-Control','no-store').expect('Referrer-Policy','no-referrer');
  const csrf=form.text.match(/name="_csrf" value="([^"]+)"/)[1];
  assert.match(form.text,/Approved guest submission test terms/);
  assert.match(form.text,/up to 25 MB/);
  const submit=(agent,formToken,email,title,{version='guest-test-1',filename='pitch.txt',file=Buffer.from('Private guest material')}={})=>agent.post(link)
   .field('_csrf',formToken).field('terms_version',version).field('accept_terms','on')
   .field('name','Guest Writer').field('email',email).field('location','Uttarakhand')
   .field('title',title).field('brief','A private treatment')
   .attach('attachment',file,{filename,contentType:'text/plain'});
  const first=options=>submit(guest,csrf,'guest-writer@example.test','Guest creative project',options);
  await request(app).post(link).type('form').send({name:'No token'}).expect(403);
  await first({version:'stale'}).expect(422);
  await first({filename:'not-a-pdf.pdf'}).expect(422);
  const response=await first().expect(201);
  const reference=response.text.match(/FD-\d+/)[0];
  submissions.push((await rows(db,'SELECT id,script_filename FROM filmdesk_submissions WHERE id=?',[Number(reference.slice(3))]))[0]);
  const anotherGuest=request.agent(app);
  const anotherForm=await anotherGuest.get(link).expect(200);
  const anotherCsrf=anotherForm.text.match(/name="_csrf" value="([^"]+)"/)[1];
  const limit=25*1024*1024;
  const largeFile=Buffer.alloc(limit+1,'A');
  const secondUpload=file=>submit(anotherGuest,anotherCsrf,'another-writer@example.test','Another creative project',{file});
  await secondUpload(largeFile).expect(413).then(r=>assert.match(r.text,/Choose a file of 25 MB or less/));
  const second=await secondUpload(largeFile.subarray(0,limit)).expect(201);
  const secondReference=second.text.match(/FD-\d+/)[0];
  assert.notEqual(secondReference,reference);
  submissions.push((await rows(db,'SELECT id,script_filename FROM filmdesk_submissions WHERE id=?',[Number(secondReference.slice(3))]))[0]);
  assert.equal(await share(),link);
  await anotherGuest.get(link).expect(200);
  const [submission]=submissions;
  const submissionKey=`script_submission:${submission.id}`;
  await admin.get('/admin/notifications.json').expect(200).then(r=>{
   const alert=r.body.items.find(item=>item.key===submissionKey);
   assert.equal(alert.title,'New private script submission');
   assert.equal(alert.href,`/admin/filmdesk/${submission.id}`);
   assert.doesNotMatch(JSON.stringify(alert),/guest-writer@example\.test|Private guest material|script-submission\//);
  });
  await editor.get('/admin/notifications.json').expect(200).then(r=>assert.ok(!r.body.items.some(item=>item.key===submissionKey)));
  await admin.get('/admin/notifications?kind=script_submission').expect(200).then(r=>assert.match(r.text,/New private script submission/));
  await admin.get('/admin/filmdesk').expect(200).then(r=>assert.match(r.text,/Guest creative project/));
  await admin.get(`/admin/filmdesk/${submission.id}`).expect(200).then(r=>{
   assert.match(r.text,/guest-writer@example.test/);
   assert.match(r.text,/Uttarakhand/);
   assert.match(r.text,/A private treatment/);
  });
  await editor.get(`/admin/filmdesk/${submission.id}/document`).expect(403);
  await guest.get(`/admin/filmdesk/${submission.id}/document`).expect(302);
  await admin.get(`/admin/filmdesk/${submission.id}/document`).expect(200)
   .then(r=>assert.equal(r.text,'Private guest material'));
  const [receipt]=await rows(db,'SELECT recipient,body FROM cms_email_outbox WHERE receipt_key=?',[reference]);
  assert.equal(receipt.recipient,'guest-writer@example.test');
  assert.doesNotMatch(receipt.body,/Private guest material|A private treatment/);
 }finally{
  for(const submission of submissions){
   await rows(db,'DELETE FROM cms_email_outbox WHERE receipt_key=?',[`FD-${submission.id}`]);
   await rows(db,'DELETE FROM filmdesk_submissions WHERE id=?',[submission.id]);
   await unlink(new URL(`../storage/uploads/${submission.script_filename}`,import.meta.url)).catch(()=>{});
  }
  await rows(db,'DELETE FROM cms_settings WHERE name IN (?,?,?)',names);
  for(const row of old)await rows(db,'INSERT INTO cms_settings(name,value) VALUES(?,?)',[row.name,row.value]);
 }
});

test('An admin can create a press release category and publish a press note through News',async()=>{
 const form=await admin.get('/admin/content/new?type=news').expect(200);
 assert.match(form.text,/Create news post/);
 assert.match(form.text,/Add a news category/);
 assert.doesNotMatch(form.text,/Issue press release/);
 const {body:{category}}=await admin.post('/admin/news-categories').type('form').send({_csrf:csrfAdmin,name:'Press Release'}).expect(201);
 const headline='Official studio press note fixture';
 const pressNote={_csrf:csrfAdmin,type:'news',title:headline,body:'Official announcement for the media.',categories_present:'1',category_ids:String(category.id)};
 await admin.post('/admin/news/save').type('form').send({...pressNote,publish_action:'published'}).expect(422);
 const draft=await admin.post('/admin/news/save').type('form').send({...pressNote,publish_action:'draft'}).expect(302);
 const [note]=await rows(db,'SELECT id,slug FROM cms_entries WHERE title=?',[headline]);
 const coverage=(await rows(db,"INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status,published_at) VALUES('press_coverage','Retired coverage fixture','retired-coverage-fixture','','','{}','published',UTC_TIMESTAMP())")).insertId;
 try{
  assert.equal(draft.headers.location,'/admin/content?type=news&saved=1');
  const unpublished=await request(app).get('/api/site').expect(200);
  assert.ok(!unpublished.body.entries.some(entry=>entry.id===note.id));
  const pdf=await admin.post('/admin/media/upload').set('Accept','application/json')
   .field('_csrf',csrfAdmin).field('kind','document').field('alt','Official press note')
   .attach('image',Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF'),{filename:'press-note.pdf',contentType:'application/pdf'}).expect(201);
  const saved=await admin.post('/admin/news/save').type('form').send(await withContentVersion({
   _csrf:csrfAdmin,type:'news',id:note.id,title:headline,body:pressNote.body,pdf_url:pdf.body.url,publish_action:'published',
  })).expect(302);
  assert.equal(saved.headers.location,'/admin/content?type=news&saved=1');
  const confirmation=await admin.get(`/admin/content/${note.id}`).expect(200);
  assert.match(confirmation.text,/Edit news post/);
  assert.ok(confirmation.text.includes(`/news/${note.slug}/`));
  const site=await request(app).get('/api/site').expect(200);
  const published=site.body.entries.find(entry=>entry.id===note.id);
  assert.deepEqual(published.metadata.categories,['Press Release']);
  assert.equal(published.body,pressNote.body);
  assert.equal(published.metadata.pdf_url,pdf.body.url);
  await request(app).get(pdf.body.url).expect(200).expect('Content-Type',/application\/pdf/);
  assert.ok(!site.body.entries.some(entry=>entry.id===coverage));
  await admin.get(`/admin/content/${coverage}/preview`).expect(404);
  await admin.post('/admin/content/save').type('form').send({_csrf:csrfAdmin,type:'press_coverage',title:'External link',status:'published'}).expect(422);
 }finally{
  await rows(db,'DELETE FROM cms_entries WHERE id IN (?,?)',[note.id,coverage]);
 }
});


test('Legacy blog posts move to News with their visibility, categories and old story links intact',async()=>{
 const {executeMigration}=await import('../src/run-migration.js');
 const category=(await rows(db,"INSERT INTO cms_blog_categories(name) VALUES('Legacy studio essays')")).insertId;
 const existing=(await rows(db,"INSERT INTO cms_entries(type,title,slug,summary,body,metadata) VALUES('news','Existing story','old-blog-slug','','','{}')")).insertId;
 const blog=(await rows(db,`INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status,published_at)
  VALUES('blog','Former blog post','old-blog-slug','Original summary','Original body',?,'published',UTC_TIMESTAMP())`,
 [JSON.stringify({category:'Legacy studio essays',categories:['Legacy studio essays'],category_ids:[category]})])).insertId;
 try{
  const sql=await readFile(new URL('../migrations/045_consolidate_blog_into_news.sql',import.meta.url),'utf8');
  await executeMigration(db,sql);
  const feed=await request(app).get('/api/site').expect(200);
  const migrated=feed.body.entries.find(entry=>entry.id===blog);
  assert.equal(migrated.type,'news');
  assert.equal(migrated.title,'Former blog post');
  assert.equal(migrated.body,'Original body');
  assert.notEqual(migrated.slug,'old-blog-slug');
  assert.equal(migrated.metadata.legacy_blog_slug,'old-blog-slug');
  assert.deepEqual(migrated.metadata.categories,['Legacy studio essays']);
  await admin.get(`/admin/content/${blog}`).expect(200).then(response=>assert.ok(response.text.includes('Legacy studio essays')));
  await admin.get('/admin/content?type=blog').expect(302).expect('Location','/admin/content?type=news');
  await admin.get('/admin/content/new?type=blog').expect(302).expect('Location','/admin/content/new?type=news');
  await admin.post('/admin/content/save').type('form').send({_csrf:csrfAdmin,type:'blog',title:'Retired workflow',status:'draft'}).expect(422);
  await admin.post('/admin/blog/save').type('form').send({_csrf:csrfAdmin,type:'blog',title:'Retired workflow',status:'draft'}).expect(404);
 }finally{
  await rows(db,'DELETE FROM cms_entries WHERE id IN (?,?)',[existing,blog]);
  await rows(db,'DELETE FROM cms_blog_categories WHERE id=?',[category]);
  await rows(db,"DELETE FROM cms_news_categories WHERE name='Legacy studio essays'");
 }
});

test('Admins can publish board member profiles through the Leadership editor',async()=>{
 const form=await admin.get('/admin/content/new?type=team&board=1').expect(200);
 assert.match(form.text,/name="board_member" value="on"/);
 assert.doesNotMatch(form.text,/KEMSOR Team|Show under Board|Team page/);
 await admin.post('/admin/content/save').type('form').send({_csrf:csrfAdmin,type:'team',title:'Legacy member',status:'draft'}).expect(422);
 assert.match(form.text,/Profile portrait/);
 const values={_csrf:csrfAdmin,type:'team',title:'Board member fixture',role:'Board Director',summary:'Public introduction',body:'Public biography',board_member_present:'1',board_member:'on',status:'draft'};
 await admin.post('/admin/content/save').type('form').send(values).expect(302)
  .expect('Location','/admin/content?type=team&section=board&saved=1');
 const [record]=await rows(db,'SELECT id FROM cms_entries WHERE title=?',[values.title]);
 try{
  const feed=async()=>(await request(app).get('/api/site').expect(200)).body.entries.find(entry=>entry.id===record.id);
  assert.equal(await feed(),undefined);
  await admin.post('/admin/content/save').type('form').send(await withContentVersion({...values,id:record.id,status:'published'})).expect(302);
  const published=await feed();
  assert.equal(published.metadata.board_member,true);
  assert.equal(published.metadata.role,'Board Director');
  assert.equal(published.body,values.body);
  const boardList='/admin/content?type=team&section=board&q=Board+member+fixture';
  const teamList='/admin/content?type=team&q=Board+member+fixture';
  assert.match((await admin.get(boardList).expect(200)).text,/<strong>Board member fixture<\/strong>/);
  assert.match((await admin.get(teamList).expect(200)).text,/<strong>Board member fixture<\/strong>/);
  await admin.post('/admin/content/save').type('form').send(await withContentVersion({...values,id:record.id,status:'published',board_member:undefined})).expect(302)
   .expect('Location','/admin/content?type=team&section=board&saved=1');
  assert.equal((await feed()).metadata.board_member,true);
  const deletePath='/admin/content/'+record.id+'/delete';
  assert.match((await admin.get('/admin/content?type=team').expect(200)).text,new RegExp(deletePath));
  assert.match((await admin.get('/admin/content/'+record.id).expect(200)).text,new RegExp(deletePath));
  const [{revision}]=await rows(db,'SELECT revision FROM cms_entries WHERE id=?',[record.id]);
  await admin.post(deletePath).type('form').send({_csrf:csrfAdmin,revision,confirm:'delete'}).expect(303).expect('Location','/admin/content?type=team&section=board&saved=1');
  assert.equal(await feed(),undefined);
 }finally{await rows(db,'DELETE FROM cms_entries WHERE id=?',[record.id]);}
});

test('Admin search suggests real destinations and records only to authorised users',async()=>{
 const [news,team]=await Promise.all(['news','team'].map(type=>rows(db,
  "INSERT INTO cms_entries (type,title,slug,summary,body,metadata,status) VALUES (?,'Header search fixture','header-search-fixture','','','{}','draft')",[type])));
 try{
  await request(app).get('/admin/search.json?q=fixture').expect(302).expect('Location','/admin/login');
  const header=await admin.get('/admin/content?type=team').expect(200);
  assert.match(header.text,/id="admin-global-search" type="search"/);
  const search=async(agent,q)=>(await agent.get('/admin/search.json').query({q}).expect(200)
   .expect('Cache-Control','no-store')).body.suggestions;
  const content=await search(admin,'Header search fixture');
  assert.ok(content.some(item=>item.href==='/admin/content/'+news.insertId));
  assert.ok(!content.some(item=>item.href==='/admin/content/'+team.insertId));
  await admin.get('/admin/content/'+team.insertId).expect(404);
  assert.equal((await rows(db,'SELECT id FROM cms_entries WHERE id=?',[team.insertId])).length,1);
  assert.ok((await search(admin,'work in frame')).some(item=>item.href.includes('key=home-work-in-frame')));
  assert.ok((await search(admin,'board of directors')).some(item=>item.href==='/admin/content?type=team&section=board'));
  assert.deepEqual(await search(admin,'nowhere in the cms 95724'),[]);
  assert.deepEqual(await search(admin,'%_!'),[]);
  assert.deepEqual(await search(manager,'Header search fixture'),[]);
  assert.deepEqual(await search(manager,'Work in Frame'),[]);
 }finally{
  await rows(db,'DELETE FROM cms_entries WHERE id IN (?,?)',[news.insertId,team.insertId]);
 }
});

test('Staff module checkboxes restrict navigation, direct routes and content mutations',async()=>{
 const email='scoped-admin@test.local',password='A-secure-test-password';
 const form=await admin.get('/admin/users').expect(200);
 assert.match(form.text,/name="modules" value="team"/);
 assert.match(form.text,/name="modules" value="gallery"/);
 await admin.post('/admin/users').type('form').send({
  _csrf:csrfAdmin,name:'Scoped admin',email,password,role:'admin',modules:['team'],
 }).expect(302);
 const [account]=await rows(db,'SELECT id FROM cms_users WHERE email=?',[email]);
 const scoped=request.agent(app);
 const signIn=async()=>{
  const {token}= (await scoped.get('/api/csrf')).body;
  await scoped.post('/admin/login').type('form').send({_csrf:token,email,password}).expect(302);
  return (await scoped.get('/api/csrf')).body.token;
 };
 const production=await rows(db,"INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status) VALUES('production','Restricted fixture','restricted-module-fixture','','','{}','draft')");
 try{
  const csrf=await signIn();
  await scoped.get('/admin').expect(302).expect('Location','/admin/content?type=team&section=board');
  const team=await scoped.get('/admin/content?type=team').expect(200);
  const nav=team.text.match(/<nav id="cms-navigation"[\s\S]*?<\/nav>/)[0];
  assert.match(nav,/Board of Directors/);
  assert.doesNotMatch(nav,/Productions|Gallery|Admin users/);
  const suggestions=await scoped.get('/admin/search.json?q=Board+of+Directors').expect(200);
  assert.ok(suggestions.body.suggestions.some(item=>item.href==='/admin/content?type=team&section=board'));
  assert.deepEqual((await scoped.get('/admin/search.json?q=Restricted+fixture').expect(200)).body.suggestions,[]);
  await scoped.get('/admin/content?type=all').expect(403);
  await scoped.get('/admin/gallery').expect(403);
  await scoped.get('/admin/content/'+production.insertId).expect(403);
  await scoped.get('/admin/content/%'+production.insertId.toString().charCodeAt(0).toString(16)+String(production.insertId).slice(1)).expect(403);
  await scoped.post('/admin/content/save').type('form').send({_csrf:csrf,type:'production'}).expect(403);
  await scoped.post('/admin/tables/content/bulk').type('form').send({_csrf:csrf,ids:production.insertId,status:'archived'}).expect(403);
  await admin.post('/admin/users/'+account.id+'/access').type('form').send({
   _csrf:csrfAdmin,role:'admin',active:'1',previous_role:'admin',previous_active:'1',module_selection:'1',modules:['gallery'],
  }).expect(302);
  await scoped.get('/admin/content?type=team').expect(302).expect('Location','/admin/login');
  await signIn();
  await scoped.get('/admin/content?type=team').expect(403);
  await scoped.get('/admin/gallery').expect(200);
 }finally{
  await rows(db,'DELETE FROM cms_entries WHERE id=?',[production.insertId]);
  await rows(db,'DELETE FROM cms_users WHERE id=?',[account.id]);
 }
});

test('FilmDesk returns a visitor plan only after recording contact details',async()=>{
 const guest=request.agent(app);
 const endpoint='/api/production/visitor-plan';
 const details={
  role:'Director',goal:'story',material:'idea',title:'Guest project',brief:'Private visitor brief',followUp:'Private follow-up',
  name:'Visitor Test',email:'filmdesk-visitor@example.test',phone:'+91 98765 43210',
  social:'https://www.instagram.com/example',consent:true,
 };
 await guest.post(endpoint).send(details).expect(403);
 const csrf=(await guest.get('/api/csrf').expect(200)).body.token;
 const submit=body=>guest.post(endpoint).set('X-CSRF-Token',csrf).send(body);
 const findContact=()=>rows(db,'SELECT * FROM cms_enquiries WHERE email=?',[details.email]);
 await submit({...details,consent:false}).expect(422);
 await submit({...details,social:'javascript:alert(1)'}).expect(422);
 await submit({...details,phone:''}).expect(422);
 assert.deepEqual(await findContact(),[]);
 const {body}=await submit(details).expect(201).expect('Cache-Control','no-store');
 assert.equal(body.plan.title,details.title);
 assert.equal(body.plan.brief,details.brief);
 assert.equal(body.plan.followUp,details.followUp);
 assert.match(body.plan.questions[1],/help developing/);
 assert.equal(body.plan.actions[0].label,'Story development');
 assert.doesNotMatch(JSON.stringify(body),/filmdesk-visitor@example|instagram/);
 const [contact]=await findContact();
 assert.equal(contact.contact_phone,'+919876543210');
 assert.equal(contact.source,'/filmdesk/');
 assert.match(contact.message,/instagram\.com\/example/);
 assert.doesNotMatch(contact.message,/Private visitor brief|Private follow-up/);
 const uploadDetails={...details,email:'filmdesk-attachment@example.test'};
 const upload=()=>{
  const submission=guest.post(endpoint).set('X-CSRF-Token',csrf);
  for(const [name,value] of Object.entries(uploadDetails))submission.field(name,String(value));
  return submission;
 };
 await upload().attach('attachment',Buffer.from('invalid'),'treatment.pdf').expect(422);
 const uploaded=await upload().attach('attachment',Buffer.from('%PDF-1.7\nPrivate supporting material'),'treatment.pdf').expect(201);
 assert.equal(uploaded.body.plan.attachment,'treatment.pdf');
 const [withAttachment]=await rows(db,'SELECT attachment_filename,message FROM cms_enquiries WHERE email=?',[uploadDetails.email]);
 assert.equal(withAttachment.attachment_filename,null);
 assert.doesNotMatch(withAttachment.message,/treatment.pdf|Private supporting material/);
});

test('Admins can clear both log views while preserving audit records and actionable email',async()=>{
 const activity=(await rows(db,"INSERT INTO cms_audit(action,target_type,target_id) VALUES('log_clear_fixture','settings','older-log-entry')")).insertId;
 for(const status of ['sent','cancelled','pending','sending','failed']){
  await rows(db,`INSERT INTO cms_email_outbox(receipt_key,recipient,subject,body,status)
   VALUES(?,'log-clear@example.test','Log fixture','Synthetic fixture',?)`,['LOG-CLEAR-'+status,status]);
 }
 const logs=[['/admin/audit/clear','/admin/audit?cleared=1'],['/admin/email/clear','/admin/email?cleared=1']];
 for(const [path] of logs){
  await manager.post(path).type('form').send({_csrf:csrfManager,confirm:'clear'}).expect(403);
  await admin.post(path).type('form').send({confirm:'clear'}).expect(403);
  await admin.post(path).type('form').send({_csrf:csrfAdmin}).expect(422);
 }
 await admin.get('/admin/audit?action=log_clear_fixture').expect(200).expect(/older-log-entry/);
 await admin.get('/admin/email').expect(200).expect(/LOG-CLEAR-sent/);
 for(const [path,location] of logs){
  await admin.post(path).type('form').send({_csrf:csrfAdmin,confirm:'clear'}).expect(303).expect('Location',location);
 }
 const auditView=await admin.get('/admin/audit?action=log_clear_fixture').expect(200);
 assert.doesNotMatch(auditView.text,/older-log-entry/);
 assert.ok((await rows(db,'SELECT log_cleared_at FROM cms_audit WHERE id=?',[activity]))[0].log_cleared_at);
 await admin.get('/admin/audit?cleared=1').expect(200).expect(/Cleared log view/);
 await rows(db,"INSERT INTO cms_audit(action,target_type,target_id) VALUES('log_clear_fixture','settings','newer-log-entry')");
 await admin.get('/admin/audit?action=log_clear_fixture').expect(200).expect(/newer-log-entry/);
 const emailView=await admin.get('/admin/email?cleared=1').expect(200);
 assert.doesNotMatch(emailView.text,/LOG-CLEAR-(sent|cancelled)/);
 for(const status of ['pending','sending','failed'])assert.ok(emailView.text.includes('LOG-CLEAR-'+status));
 const deliveries=await rows(db,"SELECT status,log_cleared_at FROM cms_email_outbox WHERE receipt_key LIKE 'LOG-CLEAR-%'");
 assert.equal(deliveries.length,5);
 for(const delivery of deliveries)assert.equal(Boolean(delivery.log_cleared_at),['sent','cancelled'].includes(delivery.status));
 await admin.post('/admin/email/clear').type('form').send({_csrf:csrfAdmin,confirm:'clear'}).expect(303);
 assert.equal(Number((await rows(db,"SELECT COUNT(*) AS total FROM cms_audit WHERE action='clear_log' AND target_type='email_delivery'"))[0].total),1);
 await rows(db,"UPDATE cms_email_outbox SET status='sent',sent_at=UTC_TIMESTAMP() WHERE receipt_key='LOG-CLEAR-pending'");
 await admin.get('/admin/email').expect(200).expect(/LOG-CLEAR-pending/);
});

test('Press reviews verify, deduplicate and moderate submissions before public display',async()=>{
 const publicPath='/api/press-reviews',adminPath='/admin/press-reviews';
 const production=(await rows(db,`INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status,published_at)
  VALUES('production','Review Test Film','review-test-film','','','{}','published',UTC_TIMESTAMP())`)).insertId;
 const fixtureApp=createApp(db,{
  cookieName:'kemsor.press.test',dummyHash:await hashPassword('fixture-password'),
  smtpEnvironment:{SMTP_ENABLED:'true',SMTP_HOST:'smtp.example.test',SMTP_USER:'test@example.test',SMTP_PASSWORD:'fixture'},
  pressReviews:{env:{WEBSITE_URL:'https://kemsorstudio.example.test',PRESS_REVIEW_TURNSTILE_SITE_KEY:'fixture-key',PRESS_REVIEW_TURNSTILE_SECRET_KEY:'fixture-secret'},
   verifyChallenge:async challenge=>challenge.startsWith('passed-')},
 });
 const guest=request.agent(fixtureApp);
 const csrf=(await guest.get('/api/csrf').expect(200)).body.token;
 const form={
  _csrf:csrf,production_id:String(production),title:'A film worth seeing',critic:'Test Critic',publication:'Test Publication',
  source_url:'https://reviews.example.test/feature?utm_source=test',review_date:'2026-12-01',
  excerpt:'Plain text <marked>',rating:'4.5/5',email:'reviewer@example.test',consent:'on',
 };
 const submit=fields=>guest.post(publicPath+'/submit').type('form').send({...form,...fields});
 const confirm=code=>guest.post(publicPath+'/confirm').type('form').send({_csrf:csrf,token:code});
 const [managerAgent]=await login('enquiry_manager');
 try{
  for(const publisher of [admin,editor]){
   await publisher.get('/admin').expect(200).expect(/href="\/admin\/press-reviews"[^>]*>.*?Press Reviews<\/a>/s);
   await publisher.get(adminPath+'?status=draft').expect(200).expect(/href="\/admin\/press-reviews\?status=draft" aria-current="page">Draft/);
   await publisher.get(adminPath).expect(200).expect(/href="\/admin\/press-reviews"\s+aria-current="page"/);
  }
  await managerAgent.get('/admin').expect(200).expect(response=>assert.doesNotMatch(response.text,/href="\/admin\/press-reviews"/));
  await managerAgent.get(adminPath).expect(403);
  await guest.get(publicPath+'/submit').expect(200).expect(/cf-turnstile/);
  await guest.post(publicPath+'/submit').field('title','Unexpected multipart').expect(415);
  await submit({'cf-turnstile-response':'invalid'}).expect(403);
  assert.equal((await rows(db,'SELECT id FROM studio_press_reviews WHERE production_id=?',[production])).length,0);

  await Promise.all([
   submit({'cf-turnstile-response':'passed-original'}).expect(202),
   submit({'cf-turnstile-response':'passed-duplicate',source_url:'https://reviews.example.test/feature#section',email:'second-reviewer@example.test'}).expect(202),
  ]);
  await submit({'cf-turnstile-response':'passed-original',source_url:'https://reviews.example.test/another'}).expect(429);
  const records=await rows(db,'SELECT id,status FROM studio_press_reviews WHERE production_id=?',[production]);
  assert.equal(records.length,1);
  assert.equal(records[0].status,'unverified');
  const id=records[0].id;
  await editor.get(adminPath+'/'+id).expect(404);
  assert.equal((await guest.get(publicPath).expect(200)).body.reviews.length,0);
  const mails=await rows(db,'SELECT body FROM cms_email_outbox WHERE receipt_key=?',[`PRV-VERIFY-${id}`]);
  assert.equal(mails.length,1);
  const code=mails[0].body.match(/token=([a-f0-9]{64})/)[1];
  await guest.get(publicPath+'/confirm?token='+code).expect(200).expect(/Confirm your review/);
  assert.equal((await rows(db,'SELECT status FROM studio_press_reviews WHERE id=?',[id]))[0].status,'unverified');
  await confirm(code).expect(200);
  await confirm(code).expect(404);
  await editor.get(adminPath+'/'+id).expect(200).expect(/Saved review preview/);
  assert.equal((await guest.get(publicPath).expect(200)).body.reviews.length,0);

  const save=(status,revision,extra={})=>editor.post(adminPath+'/save').type('form')
   .send({...form,_csrf:csrfEditor,id,revision,status,...extra});
  await save('changes_requested',1,{correction:'Please confirm the original rating.'}).expect(303);
  assert.equal((await rows(db,'SELECT id FROM cms_email_outbox WHERE receipt_key=?',[`PRV-CORRECTION-${id}-2`])).length,1);
  await save('published',1).expect(409);
  await save('published',2).expect(303);
  const {reviews}=(await guest.get(publicPath+'?production='+production).expect(200)).body;
  assert.equal(reviews.length,1);
  assert.equal(reviews[0].rating,'4.5/5');
  assert.equal(reviews[0].email,undefined);
  assert.equal(reviews[0].excerpt,'Plain text <marked>');
  await request(fixtureApp).get('/productions/review-test-film/').expect(200)
   .expect(/Critical Reception/).expect(/Plain text &lt;marked&gt;/).expect(response=>{
    assert.doesNotMatch(response.text,/reviewer@example\.test/);
   });

  await save('archived',3).expect(303);
  assert.equal((await guest.get(publicPath).expect(200)).body.reviews.length,0);
  await editor.post(adminPath+'/save').type('form').send({...form,_csrf:csrfEditor,status:'draft',source_url:'https://reviews.example.test/staff-entry'}).expect(303);
  assert.equal((await rows(db,"SELECT id FROM studio_press_reviews WHERE production_id=? AND status='draft'",[production])).length,1);
 }finally{
  await rows(db,'DELETE FROM cms_entries WHERE id=?',[production]);
  await rows(db,"DELETE FROM cms_email_outbox WHERE receipt_key LIKE 'PRV-%' AND recipient IN (?,?)",['reviewer@example.test','second-reviewer@example.test']);
 }
});

test('Press review Turnstile test mode is limited to loopback development',async()=>{
 const summary='/api/press-reviews?summary=1';
 const env={WEBSITE_URL:'http://127.0.0.1:3007',NODE_ENV:'development',PRESS_REVIEW_TURNSTILE_TEST_MODE:'true'};
 const mailEnv={SMTP_ENABLED:'true',SMTP_HOST:'smtp.example.test',SMTP_USER:'test@example.test',SMTP_PASSWORD:'fixture'};
 const options={dummyHash:await hashPassword('fixture-password')};
 const local=request(createApp(db,{...options,pressReviews:{env,mailEnv}}));
 const live=request(createApp(db,{...options,pressReviews:{env:{...env,NODE_ENV:'production'},mailEnv}}));
 assert.equal((await local.get(summary).set('Host','127.0.0.1:3007').expect(200)).body.submissionsOpen,true);
 assert.equal((await local.get(summary).set('Host','kemsor.example.test').expect(200)).body.submissionsOpen,false);
 assert.equal((await live.get(summary).set('Host','127.0.0.1:3007').expect(200)).body.submissionsOpen,false);
});

test('Artists and directors can recover passwords without disclosing account existence or retaining old sessions',async()=>{
 const forgot='/api/talent/password/forgot',reset='/api/talent/password/reset';
 const recovery=request.agent(app);
 const csrf=(await recovery.get('/api/csrf')).body.token;
 const submit=(path,body)=>recovery.post(path).set('X-CSRF-Token',csrf).send(body);
 const generic=(await submit(forgot,{email:'missing-recovery@example.test',role:'artist'}).expect(202)).body;
 const oldPassword='Original-password!234';
 const newPassword='New-Reset!Password456';
 const created=[];
 try{
  for(const [role,route] of [['artist','artist'],['hirer','director']]){
   const email=`reset-${role}@example.test`;
   const {insertId:id}=await rows(db,`INSERT INTO talent_accounts(name,email,password_hash,role,email_verified_at)
    VALUES(?,?,?,?,UTC_TIMESTAMP())`,[`${role} recovery`,email,await hashPassword(oldPassword),role]);
   created.push(id);
   const signedIn=request.agent(app);
   const login=async(agent,password,status)=>{
    const {token}= (await agent.get('/api/csrf')).body;
    return agent.post('/api/talent/login').set('X-CSRF-Token',token).send({email,role,password}).expect(status);
   };
   await login(signedIn,oldPassword,200);
   const wrongRole=role==='artist'?'hirer':'artist';
   assert.deepEqual((await submit(forgot,{email,role:wrongRole}).expect(202)).body,generic);
   assert.deepEqual((await submit(forgot,{email:email.toUpperCase(),role}).expect(202)).body,generic);
   await submit(forgot,{email,role}).expect(202);
   const messages=await rows(db,'SELECT receipt_key,body FROM cms_email_outbox WHERE talent_account_id=? AND receipt_key LIKE ?', [id,'TALENT-RESET-%']);
   assert.equal(messages.length,1);
   const {body,receipt_key}=messages[0];
   assert.match(body,new RegExp('/login/'+route+'/#reset='));
   const code=body.match(/#reset=([a-f0-9]{64})/)[1];
   const mail=await checkFormEmail(receipt_key,email);
   assert.match(mail.html,/Create a new password/);
   if(role==='artist'){
    await rows(db,'UPDATE talent_accounts SET password_reset_expires_at=DATE_SUB(UTC_TIMESTAMP(),INTERVAL 1 SECOND) WHERE id=?',[id]);
    await submit(reset,{token:code,password:newPassword,confirmation:newPassword}).expect(422).expect(/expired/);
    await rows(db,'UPDATE talent_accounts SET password_reset_expires_at=DATE_ADD(UTC_TIMESTAMP(),INTERVAL 10 MINUTE) WHERE id=?',[id]);
   }
   await submit(reset,{token:code,password:'weaksimplepassword',confirmation:'weaksimplepassword'}).expect(422);
   await submit(reset,{token:code,password:newPassword,confirmation:oldPassword}).expect(422);
   const attempts=await Promise.all([submit(reset,{token:code,password:newPassword,confirmation:newPassword}),submit(reset,{token:code,password:newPassword,confirmation:newPassword})]);
   assert.deepEqual(attempts.map(item=>item.status).sort(),[200,422]);
   assert.equal((await signedIn.get('/api/talent/session').expect(200)).body.user,null);
   if(role==='artist')await signedIn.get('/api/casting-applications').expect(401);
   const [notice]=await rows(db,'SELECT receipt_key,subject FROM cms_email_outbox WHERE talent_account_id=? AND receipt_key LIKE ?',[id,'TALENT-PASSWORD-CHANGED-%']);
   assert.match(notice.subject,/password was changed/);
   const confirmation=await checkFormEmail(notice.receipt_key,email);
   assert.match(confirmation.text,/changed successfully/);
   const fresh=request.agent(app);
   await login(fresh,oldPassword,401);
   await login(fresh,newPassword,200);
   assert.equal((await fresh.get('/api/talent/session').expect(200)).body.user.id,id);
  }
 }finally{
  for(const id of created)await rows(db,'DELETE FROM talent_accounts WHERE id=?',[id]);
 }
});

test('Members can change their password while staying signed in on the current browser',async()=>{
 const path='/api/talent/password/change';
 const currentPassword='Original-password!234',password='New-Member!Password456';
 const email='member-change-password@example.test';
 const {insertId:id}=await rows(db,`INSERT INTO talent_accounts(name,email,password_hash,role,email_verified_at)
  VALUES(?,?,?,'hirer',UTC_TIMESTAMP())`,['Director password change',email,await hashPassword(currentPassword)]);
 const submit=async(agent,url,body)=>{
  const {token}= (await agent.get('/api/csrf')).body;
  return agent.post(url).set('X-CSRF-Token',token).send(body);
 };
 const login=(agent,password)=>submit(agent,'/api/talent/login',{email,role:'hirer',password});
 const change=(agent,fields={})=>submit(agent,path,{currentPassword,password,confirmation:password,...fields});
 try{
  const current=request.agent(app),other=request.agent(app),anonymous=request.agent(app);
  assert.equal((await change(anonymous)).status,401);
  assert.equal((await login(current,currentPassword)).status,200);
  assert.equal((await login(other,currentPassword)).status,200);
  assert.equal((await current.post(path).send({currentPassword,password,confirmation:password})).status,403);
  assert.match((await change(current,{currentPassword:'wrong password'})).body.error,/current password is incorrect/);
  assert.match((await change(current,{password:'weak',confirmation:'weak'})).body.error,/15 characters/);
  assert.match((await change(current,{confirmation:currentPassword})).body.error,/do not match/);
  assert.equal((await submit(anonymous,'/api/talent/password/forgot',{email,role:'hirer'})).status,202);
  assert.equal((await change(current)).status,200);
  assert.equal((await current.get('/api/talent/session').expect(200)).body.user.id,id);
  assert.equal((await other.get('/api/talent/session').expect(200)).body.user,null);
  const [account]=await rows(db,'SELECT password_reset_hash,password_reset_expires_at FROM talent_accounts WHERE id=?',[id]);
  assert.deepEqual(account,{password_reset_hash:null,password_reset_expires_at:null});
  const [notice]=await rows(db,'SELECT subject FROM cms_email_outbox WHERE talent_account_id=? AND receipt_key LIKE ?',[id,'TALENT-PASSWORD-CHANGED-%']);
  assert.match(notice.subject,/password was changed/);
  assert.equal((await login(other,currentPassword)).status,401);
  assert.equal((await login(other,password)).status,200);
 }finally{
  await rows(db,'DELETE FROM talent_accounts WHERE id=?',[id]);
 }
});

test('Legacy portraits are imported using the existing media URL and survive removal of the legacy file',async()=>{
 const {importLegacyMemberPortraits}=await import('../src/member-portraits.js');
 const {pathToFileURL}=await import('node:url');
 const {randomUUID}=await import('node:crypto');
 const filename=`${randomUUID()}.png`,email='legacy-member-portrait@example.test';
 const dir=await mkdtemp(path.join(tmpdir(),'kemsor-legacy-portrait-'));
 const file=path.join(dir,filename);
 const image=await sharp({create:{width:440,height:600,channels:3,background:'#3a2b23'}}).png().toBuffer();
 const media=await rows(db,"INSERT INTO cms_media(filename,original_name,mime,size,alt) VALUES(?,'legacy.png','image/png',?,'Legacy member portfolio portrait')",[filename,image.length]);
 const account=await rows(db,"INSERT INTO talent_accounts(name,email,password_hash,role,image_id,email_verified_at) VALUES('Legacy member',?,?,'artist',?,UTC_TIMESTAMP())",[email,await hashPassword('Legacy-password-123!'),media.insertId]);
 try{
  await admin.get(`/admin/talent/${account.insertId}`).expect(200).expect(/saved portrait file is unavailable/);
  await writeFile(file,image);
  const result=await importLegacyMemberPortraits(db,pathToFileURL(dir+path.sep));
  assert.equal(result.imported,1);
  assert.equal((await importLegacyMemberPortraits(db,pathToFileURL(dir+path.sep))).imported,0);
  await unlink(file);
  await admin.get(`/admin/talent/${account.insertId}`).expect(200).expect(/alt="Profile portrait"/);
  const url=`/media/${media.insertId}?view=avatar`;
  const portrait=await admin.get(url).expect(200).expect('Content-Type','image/webp').expect('Cache-Control','private, no-store');
  assert.equal((await sharp(portrait.body).metadata()).height,320);
  await request(app).get(url).expect(404);
 }finally{
  await rows(db,'DELETE FROM talent_accounts WHERE id=?',[account.insertId]);
  assert.equal((await rows(db,'SELECT media_id FROM member_portraits WHERE media_id=?',[media.insertId])).length,0);
  await rows(db,'DELETE FROM cms_media WHERE id=?',[media.insertId]);
  await rm(dir,{recursive:true,force:true});
 }
});

test('Admin media survives replacement of the deployment filesystem and retains access controls',async()=>{
 const {importMedia,insertMedia,mediaPath}=await import('../src/media-files.js');
 const {randomUUID}=await import('node:crypto');
 const bytes=await sharp({create:{width:30,height:40,channels:3,background:'gold'}}).png().toBuffer();
 await editor.post('/admin/media').field('_csrf',csrfEditor).field('alt','Deployment survival').attach('image',bytes,{filename:'persist.png',contentType:'image/png'}).expect(302);
 const [file]=await rows(db,"SELECT * FROM cms_media WHERE alt='Deployment survival'");
 const disk=new URL('../storage/uploads/'+file.filename,import.meta.url);
 const original=await readFile(disk);
 await unlink(disk);
 await request(app).get('/media/'+file.id+'?view=card').expect(200);
 assert.deepEqual(await readFile(disk),original);
 await rows(db,'DELETE FROM cms_media_chunks WHERE media_id=?',[file.id]);
 assert.ok((await importMedia(db)).imported>=1);
 assert.equal((await importMedia(db)).imported,0);
 await unlink(disk);
 assert.deepEqual((await request(app).get('/media/'+file.id).expect(200)).body,original);
 const pdf=Buffer.alloc(1200000,65);
 const values=[randomUUID()+'.pdf','private.pdf','application/pdf',pdf.length,'private',file.created_by,true];
 const {insertId}=await insertMedia(db,values,pdf);
 await request(app).get('/media/'+insertId+'/document.pdf').expect(404);
 const [record]=await rows(db,'SELECT * FROM cms_media WHERE id=?',[insertId]);
 const location=await mediaPath(db,insertId,record);
 assert.deepEqual(await readFile(location),pdf);
 await unlink(location);
 await rows(db,'DELETE FROM cms_media WHERE id=?',[insertId]);
 assert.equal((await rows(db,'SELECT part FROM cms_media_chunks WHERE media_id=?',[insertId])).length,0);
 await assert.rejects(insertMedia(db,values,Buffer.alloc(0)),/Empty media/);
 assert.equal((await rows(db,'SELECT id FROM cms_media WHERE filename=?',[values[0]])).length,0);
});

test('Uttarakhand poster fallback only applies to missing artwork on the published production',async()=>{
 const {randomUUID}=await import('node:crypto');
 const {insertId:id}=await rows(db,"INSERT INTO cms_media(filename,original_name,mime,size,alt) VALUES(?,'lost.webp','image/webp',100,'lost')",[randomUUID()+'.webp']);
 const url='/media/'+id;
 await request(app).get(url).expect(404);
 const entry=await rows(db,`INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status,published_at)
  VALUES('production','Uttarakhand Story','uttarakhand-story','','',?,'published',UTC_TIMESTAMP())`,[JSON.stringify({production_media:[{type:'poster',url}]})]);
 try{
  const response=await request(app).get(url).expect(200).expect('Content-Type',/image\/jpeg/);
  assert.deepEqual(response.body,await readFile(new URL('../../rain-temp/public/assets/supplied/uttarakhand-story-poster.jpeg',import.meta.url)));
 }finally{
  await rows(db,'DELETE FROM cms_entries WHERE id=?',[entry.insertId]);
  await rows(db,'DELETE FROM cms_media WHERE id=?',[id]);
 }
});

test('Admin notifications follow record changes, completion and reopening per user',async()=>{
 const {insertId:id}=await rows(db,'INSERT INTO cms_enquiries(category,name,email,subject,message,consent_at,consent_version) VALUES("general","Alert test","test@example.test","First subject","Test",UTC_TIMESTAMP(),"test")');
 const key='enquiry:'+id;
 const alert=async agent=>(await agent.get('/admin/notifications.json').expect(200)).body.items.find(n=>n.key===key);
 const read=()=>admin.post('/admin/notifications/read').type('form').send({_csrf:csrfAdmin,key}).expect(302);
 try{
  const detail=await admin.get('/admin/enquiries/'+id+'?return_to=/admin/enquiries').expect(200);
  assert.ok(detail.text.includes('data-open-notification="'+key+'"'));
  assert.ok(!(await admin.get('/admin/enquiries')).text.includes('data-open-notification="'+key+'"'));
  await read();
  assert.equal((await alert(admin)).read,true);
  assert.equal((await alert(manager)).read,false);
  await rows(db,'UPDATE cms_enquiries SET subject="Revised subject" WHERE id=?',[id]);
  assert.equal((await alert(admin)).read,false);
  await read();
  await rows(db,'UPDATE cms_enquiries SET status="closed" WHERE id=?',[id]);
  assert.equal((await alert(admin)).active,false);
  assert.doesNotMatch((await admin.get('/admin/notifications')).text,/Revised subject/);
  assert.match((await admin.get('/admin/notifications?view=history')).text,/Revised subject/);
  await rows(db,'UPDATE cms_enquiries SET status="new" WHERE id=?',[id]);
  assert.equal((await alert(admin)).read,false);
 }finally{await rows(db,'DELETE FROM cms_enquiries WHERE id=?',[id]);}
});

test('Admin notification links and direct visits clear the badge without completing work',{skip:!process.env.CHECK_ALERT_BROWSER},async()=>{
 const {chromium}=await import('playwright');
 const browser=await chromium.launch({channel:'chrome'});
 const server=app.listen(0,'127.0.0.1');
 const ids=[];
 try{
  await new Promise(resolve=>server.once('listening',resolve));
  const base='http://127.0.0.1:'+server.address().port;
  const page=await browser.newPage({baseURL:base});
  page.setDefaultTimeout(5000);
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const token=(await (await page.request.get('/api/csrf')).json()).token;
  await page.request.post('/admin/login',{form:{_csrf:token,email:'admin@test.local',password:'A-secure-test-password'}});
  await rows(db,"DELETE r FROM cms_notification_reads r JOIN cms_users u ON u.id=r.user_id WHERE u.email='admin@test.local' AND r.notification_key LIKE 'setup:%'");
  await page.goto('/admin/settings');
  const feed=async()=> (await page.request.get('/admin/notifications.json')).json();
  const before=(await feed()).items.filter(n=>n.key.startsWith('setup:')&&!n.read);
  assert.ok(before.length);
  for(const reminder of before){
   await page.goto(reminder.href);
   await page.waitForFunction(key=>![...document.querySelectorAll('[data-open-notification]')].some(node=>node.dataset.openNotification===key),reminder.key);
   assert.equal((await feed()).items.find(item=>item.key===reminder.key).read,true);
  }
  await admin.post('/admin/notifications/read').type('form').send({_csrf:csrfAdmin,key:'all'}).expect(302);
  for(const title of ['Direct alert','Linked alert','Remaining alert']){
   ids.push((await rows(db,'INSERT INTO cms_enquiries(category,name,email,subject,message,consent_at,consent_version) VALUES("general","User","test@example.test",?,"Body",UTC_TIMESTAMP(),"test")',[title])).insertId);
  }
  await page.goto('/admin');
  const badge=page.locator('.admin-bell [data-notification-count]');
  assert.equal(await badge.textContent(),'3');
  await page.goto('/admin/enquiries/'+ids[0]);
  await badge.filter({hasText:/^2$/}).waitFor();
  await page.click('.admin-bell');
  await page.locator('.stream-day a').filter({hasText:'Linked alert'}).click();
  await page.waitForURL(base+'/admin/enquiries/'+ids[1]);
  await badge.waitFor({state:'hidden'});
  assert.equal(new URL(page.url()).pathname,'/admin/enquiries/'+ids[1]);
  await page.click('.admin-bell');
  await page.click('.notification-mark-all');
  await badge.waitFor({state:'hidden'});
  assert.equal((await rows(db,'SELECT COUNT(*) AS total FROM cms_enquiries WHERE status="new" AND id IN (?,?,?)',ids))[0].total,3);
 }finally{
  await browser.close();server.close();
  for(const id of ids)await rows(db,'DELETE FROM cms_enquiries WHERE id=?',[id]);
 }
});

test('News coverage stores URL previews and publishes only approved articles',async()=>{
 const path='/admin/news-coverage';
 const publicPath='/api/news-coverage';
 const fields={_csrf:csrfAdmin,title:'Studio & cinema',url:'https://news.example.test/article#intro',action:'draft'};
 const save=(body={})=>admin.post(path+'/save').type('form').send({...fields,...body});
 await manager.get(path).expect(403);
 await admin.get(path).expect(200).expect(/Article URL/);
 await save({_csrf:'bad'}).expect(403);
 await save({url:'javascript:alert(1)'}).expect(422);
 await save({summary:'Ignore this'}).expect(303);
 const [item]=await rows(db,'SELECT id,url FROM news_coverage WHERE title=?',[fields.title]);
 try{
  const id=item.id;
  assert.equal(item.url,'https://news.example.test/article');
  const page=await admin.get(path+'?edit='+id).expect(200).expect(/Fetched summary/);
  assert.ok(page.text.includes('action="'+path+'/'+id+'/delete"'));
  assert.doesNotMatch(page.text,/<input name="title"[^>]*required/);
  await save({url:item.url}).expect(409);
  await request(app).get(publicPath+'/'+id+'/banner').expect(404);
  await admin.get(path+'/'+id+'/banner').expect(200);
  const published=async()=> (await request(app).get(publicPath).expect(200)).body.articles.find(row=>row.id===id);
  assert.equal(await published(),undefined);
  await admin.post(path+'/save').type('form').send({_csrf:csrfAdmin,id,revision:1,action:'publish_saved'}).expect(303);
  const article=await published();
  assert.equal(article.summary,'Fetched summary');
  assert.equal(article.title,fields.title);
  assert.equal(article.original_date,'2026-11-25');
  assert.equal(article.publisher,'news.example.test');
  assert.equal(article.has_banner,1);
  await request(app).get(publicPath+'/'+id+'/banner').expect(200).expect('Content-Type',/image\/webp/);
  await save({id,revision:1,action:'unpublish'}).expect(409);
  await save({id,revision:2,action:'unpublish'}).expect(303);
  assert.equal(await published(),undefined);
  const remove=path+'/'+id+'/delete';
  await editor.post(remove).type('form').send({_csrf:csrfEditor,revision:3,confirm:'delete'}).expect(403);
  await admin.post(remove).type('form').send({_csrf:csrfAdmin,revision:3,confirm:'delete'}).expect(303);
  assert.equal((await rows(db,'SELECT id FROM news_coverage WHERE id=?',[id])).length,0);
 }finally{await rows(db,'DELETE FROM news_coverage WHERE id=?',[item.id]);}
});

test('News coverage archives only the known partner placeholders',async()=>{
 const ids=[];
 try{
  for(const [title,slug,summary] of [['Sample','sample-media-partner-1','Sample media partner. Replace before publishing the real partner list.'],['Real','sample-media-partner-2','Changed by editor']]){
   const result=await rows(db,"INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status,published_at) VALUES('media_partner',?,?,?,'','{}','published',UTC_TIMESTAMP())",[title,slug,summary]);
   ids.push(result.insertId);
  }
  const sql=await readFile(new URL('../migrations/080_news_coverage.sql',import.meta.url),'utf8');
  for(const statement of sql.split(';').filter(s=>s.trim()))await db.query(statement);
  const records=await rows(db,'SELECT status FROM cms_entries WHERE id IN (?,?) ORDER BY id',ids);
  assert.deepEqual(records.map(r=>r.status),['archived','published']);
 }finally{for(const id of ids)await rows(db,'DELETE FROM cms_entries WHERE id=?',[id]);}
});

test('Media partner row deletion requires admin confirmation and keeps the logo',async()=>{
 const {insertId:logo}=await rows(db,"INSERT INTO cms_media(filename,original_name,mime,size,alt) VALUES('partner-test.webp','partner-test.webp','image/webp',100,'Partner logo')");
 const {insertId:id}=await rows(db,"INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status,image_id) VALUES('media_partner','Partner fixture','partner-fixture','','','{}','archived',?)",[logo]);
 const list='/admin/content?type=media_partner';
 const path=`/admin/content/${id}/delete`;
 const fields={_csrf:csrfAdmin,revision:1,confirm:'delete'};
 try{
  const page=await admin.get(list+'&status=archived').expect(200);
  assert.ok(page.text.includes(`action="${path}"`));
  assert.match(page.text,/Permanently delete this media partner/);
  assert.ok(!(await editor.get(list).expect(200)).text.includes(path));
  await editor.post(path).type('form').send({...fields,_csrf:csrfEditor}).expect(403);
  await admin.post(path).type('form').send({...fields,confirm:''}).expect(422);
  await admin.post(path).type('form').send({...fields,revision:2}).expect(409);
  await admin.post(path).type('form').send(fields).expect(303).expect('Location',list+'&saved=1');
  assert.equal((await rows(db,'SELECT id FROM cms_entries WHERE id=?',[id])).length,0);
  assert.equal((await rows(db,'SELECT id FROM cms_media WHERE id=?',[logo])).length,1);
  assert.equal((await rows(db,"SELECT id FROM cms_audit WHERE action='delete' AND target_type='content' AND target_id=?",[id])).length,1);
 }finally{
  await rows(db,'DELETE FROM cms_entries WHERE id=?',[id]);
  await rows(db,'DELETE FROM cms_media WHERE id=?',[logo]);
 }
});

test('News coverage accepts URL alone and pages by original date with undated articles last',async()=>{
 const url='https://news.example.test/auto-headline';
 const ids=[];
 try{
  await admin.post('/admin/news-coverage/save').type('form').send({_csrf:csrfAdmin,action:'publish',url}).expect(303);
  const [item]=await rows(db,'SELECT id,title FROM news_coverage WHERE url=?',[url]);
  ids.push(item.id);
  assert.equal(item.title,'Imported headline');
  for(const day of ['2025-03-02','2026-12-01','2024-01-01',null]){
   const link=url+'-'+ids.length;
   const result=await rows(db,"INSERT INTO news_coverage (url,url_hash,title,publisher,summary,published_at,original_date) VALUES (?,UNHEX(SHA2(?,256)),'Story','Paper','',UTC_TIMESTAMP(),?)",[link,link,day]);
   ids.push(result.insertId);
  }
  const page=async offset=>(await request(app).get('/api/news-coverage?limit=2&offset='+offset).expect(200)).body;
  const pages=await Promise.all([page(0),page(2),page(4)]);
  assert.deepEqual(pages.map(p=>p.hasMore),[true,true,false]);
  assert.deepEqual(pages.flatMap(p=>p.articles.map(a=>a.id)),[ids[2],ids[0],ids[1],ids[3],ids[4]]);
  await request(app).get('/api/news-coverage?limit=-1').expect(422);
 }finally{for(const id of ids)await rows(db,'DELETE FROM news_coverage WHERE id=?',[id]);}
});

test('Library cleanup detects missing and corrupt assets, repairs references and deletes unused files atomically',async()=>{
 const {randomUUID}=await import('node:crypto');
 const {insertMedia}=await import('../src/media-files.js');
 const catalog=[];
 const location=name=>new URL('../storage/uploads/'+name,import.meta.url);
 const create=async(label,bytes)=>{
  const name=randomUUID()+'.webp';
  const values=[name,'cleanup-fixture-'+label+'.webp','image/webp',bytes?.length||103,'Original description',null,false];
  const {insertId:id}=bytes?await insertMedia(db,values,bytes)
   :await rows(db,'INSERT INTO cms_media(filename,original_name,mime,size,alt) VALUES(?,?,?,?,?)',values.slice(0,5));
  const record={name,id,token:id+':'+name};
  catalog.push(record);
  return record;
 };
 let entry,site;
 try{
  const broken=await create('missing'),bad=await create('corrupt',Buffer.from('invalid image'));
  const png=await sharp({create:{width:20,height:24,channels:3,background:'red'}}).png().toBuffer();
  const unused=await create('free',await sharp(png).webp().toBuffer()),past=await create('past');
  entry=(await rows(db,"INSERT INTO cms_entries(type,title,slug,summary,body,metadata,status) VALUES('news','Cleanup test','cleanup-test','','','{}','draft')")).insertId;
  await rows(db,"INSERT INTO cms_entry_revisions(content_id,revision,action,snapshot) VALUES(?,1,'before-change',?)",[entry,JSON.stringify({image_id:past.id})]);
  site='hero:cleanup-'+randomUUID();
  await rows(db,'INSERT INTO cms_site_modules(module_key,draft,published) VALUES(?,?,?)',[site,'{}',JSON.stringify({image:'/media/'+broken.id})]);
  const filter=view=>admin.get('/admin/media?q=cleanup-fixture&view='+view).expect(200);
  const page=(await filter('broken')).text;
  assert.match(page,/Missing file/);
  assert.match(page,/Unreadable image/);
  assert.match(page,/Replace broken image/);
  assert.ok(page.includes(site));
  assert.ok(!page.includes('cleanup-fixture-free'));
  assert.ok(!page.includes(broken.token));
  assert.ok(page.includes(bad.token));
  assert.match((await filter('history')).text,/Cleanup test · revision 1/);
  assert.match((await filter('active')).text,/cleanup-fixture-missing/);
  assert.doesNotMatch((await filter('unused')).text,/cleanup-fixture-past/);
  const replace=(agent,csrf,record)=>agent.post('/admin/media/'+record.id+'/replace').field('_csrf',csrf).field('version',record.name).field('confirm','replace').attach('image',png,'repaired.png');
  await replace(editor,csrfEditor,broken).expect(403);
  await replace(admin,csrfAdmin,unused).expect(409);
  await replace(admin,csrfAdmin,broken).expect(303);
  await replace(admin,csrfAdmin,broken).expect(409);
  const [saved]=await rows(db,'SELECT alt,filename FROM cms_media WHERE id=?',[broken.id]);
  catalog.push({name:saved.filename,id:broken.id});
  assert.equal(saved.alt,'Original description');
  const response=await request(app).get('/media/'+broken.id).expect(200);
  assert.equal((await sharp(response.body).metadata()).width,20);
  assert.doesNotMatch((await filter('broken')).text,/repaired.png/);
  const bulk=(selected,confirm='delete')=>admin.post('/admin/media/bulk-delete').type('form').send({_csrf:csrfAdmin,selected,confirm});
  await bulk([bad.token,unused.token],'').expect(422);
  await bulk([bad.token,past.token]).expect(409);
  await bulk([bad.token,broken.id+':'+saved.filename]).expect(409);
  await rows(db,'UPDATE cms_entries SET image_id=? WHERE id=?',[unused.id,entry]);
  await bulk([bad.token,unused.token]).expect(409);
  assert.equal((await rows(db,'SELECT id FROM cms_media WHERE id IN (?,?)',[bad.id,unused.id])).length,2);
  await rows(db,'UPDATE cms_entries SET image_id=NULL WHERE id=?',[entry]);
  await bulk([bad.token,unused.token]).expect(302);
  assert.equal((await rows(db,'SELECT id FROM cms_media WHERE id IN (?,?)',[bad.id,unused.id])).length,0);
  assert.equal((await rows(db,'SELECT media_id FROM cms_media_chunks WHERE media_id IN (?,?)',[bad.id,unused.id])).length,0);
 }finally{
  if(site)await rows(db,'DELETE FROM cms_site_modules WHERE module_key=?',[site]);
  if(entry)await rows(db,'DELETE FROM cms_entries WHERE id=?',[entry]);
  for(const item of catalog){
   await rows(db,'DELETE FROM cms_media WHERE id=?',[item.id]);
   await unlink(location(item.name)).catch(()=>{});
  }
 }
});

test('Bell goes directly to a dated feed and clears new badges independently of unread tasks',async()=>{
 const ids=[];
 const add=async (subject,stamp)=>{
  const result=await rows(db,"INSERT INTO cms_enquiries(category,name,email,subject,message,consent_at,consent_version,updated_at) VALUES('general','Bell','bell@test.local',?,'Body',UTC_TIMESTAMP(),'v1',?)",[subject,stamp]);
  ids.push(result.insertId);
 };
 const feed=async agent=>(await agent.get('/admin/notifications.json').expect(200)).body;
 try{
  await add('Older notification','2025-01-08 18:29:00');
  await add('Newer notification','2025-01-08 18:31:00');
  const home=await admin.get('/admin').expect(200);
  assert.match(home.text,/class="admin-bell" href="\/admin\/notifications"/);
  assert.doesNotMatch(home.text,/notification-popover|notification-dropdown/);
  assert.ok((await feed(admin)).unseen>=2);
  const page=await admin.get('/admin/notifications').expect(200);
  assert.match(page.text,/New user registrations/);
  assert.match(page.text,/Career applications/);
  assert.match(page.text,/9 January 2025[\s\S]*Newer notification[\s\S]*8 January 2025[\s\S]*Older notification/);
  assert.ok(page.text.includes('class="notification-inbox-row is-unread" href="/admin/enquiries/'+ids[0]+'"'));
  const seen=await feed(admin);
  assert.equal(seen.unseen,0);
  assert.ok(seen.items.find(n=>n.key==='enquiry:'+ids[0]).seen);
  assert.ok(!seen.items.find(n=>n.key==='enquiry:'+ids[0]).read);
  assert.ok((await feed(manager)).unseen>=2);
  await add('Fresh notification','2025-01-09 05:00:00');
  assert.equal((await feed(admin)).unseen,1);
  const filtered=await admin.get('/admin/notifications?kind=talent').expect(200);
  assert.doesNotMatch(filtered.text,/Fresh notification/);
  assert.equal((await feed(admin)).unseen,1);
  await admin.get('/admin/notifications?kind=enquiry').expect(200).expect(/Fresh notification/);
  assert.equal((await feed(admin)).unseen,0);
  await rows(db,"UPDATE cms_enquiries SET subject='Updated notification' WHERE id=?",[ids[2]]);
  assert.equal((await feed(admin)).unseen,1);
 }finally{for(const id of ids)await rows(db,'DELETE FROM cms_enquiries WHERE id=?',[id]);}
});
