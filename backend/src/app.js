import {enquiryAttachment,storeEnquiryAttachment} from './enquiry-attachments.js';
import {insertMedia,storeMedia,mediaPath} from './media-files.js';
import {pressResourceMetadata,pressDownloadKinds,pressDownloadLimit} from './press-resources.js';
import {isPressRelease} from '../../shared/press-releases.js';
import {adminBreadcrumbs} from './admin-breadcrumbs.js';
import {publicEpkRouter,epkAdminRouter} from './production-epk.js';
import {productionExtraHtml} from './production-extra-html.js';
import {publicPeopleRouter,productionPeopleRouter} from './production-people.js';
import {castingApplicationsRouter} from './casting-applications.js';
import {castingCallsRouter} from './casting-calls.js';
import {newsCoverageRouter} from './news-coverage.js';
import {studioAwardsRouter} from './studio-awards.js';
import {pressReviewsRouter} from './press-reviews.js';
import {publicProductionsRouter,renderProductionDetail} from './public-productions.js';
import {publicNewsRouter} from './public-news.js';
import {productionMetadata,publicProductionMetadata} from './production-records.js';
import {enquiryRepliesRouter} from './enquiry-replies.js';
import {newsCampaignsRouter} from './news-campaigns.js';
import {siteModulesRouter,publishedSiteModules,pageEditorGroups} from './site-modules.js';
import {adminSearch} from './admin-search.js';
import {sitemapPages} from '../../rain-temp/src/sitePages.js';
import allContentPages from '../../shared/content-pages.json' with {type:'json'};
const contentPages=allContentPages.filter(page=>sitemapPages.some(item=>item.key===page.key));
const contentPageKeys=allContentPages.map(page=>page.key);
import {newsAlertsRouter} from './news-alerts.js';
import {parseRichText,richTextPlain,richTextHtml} from '../public/rich-text-core.js';
import {publicLegalRouter} from './public-legal.js';
import {managedContentRouter,managedUrl,publicManagedContent} from './managed-content.js';
import {galleryRouter} from './gallery.js';
import {guestSubmissionMaxMb,guestSubmissionPath} from './filmdesk-guest.js';
import {operationsRouter} from './operations-admin.js';
import {deletePersonalRecord} from './retention.js';
import {reportsRouter} from './reports.js';
import {kpiRouter} from './kpi-admin.js';
import {mediaImagePreview,optimizeImage} from './image-optimizer.js';
import {categories,statuses,enquiryListScope} from './enquiry-options.js';
import {partnershipEnquiryCategories,partnershipOnlyCategories} from '../../shared/partnership-enquiry.js';
import {artistStudioEnquiryPath,artistStudioEnquirySubject,artistStudioShootGoals} from '../../shared/artist-studio-enquiry.js';
import {enquiryPhones} from './enquiry-phones.js';
import {studioChatRouter} from './studio-chat.js';
import { saveWithReceipt, mailConfiguration, verifyMailConnection, wakeMailWorker } from './mail.js';
import { website, websiteNotFound } from './website.js';
import express from 'express';
import session from 'express-session';
import multer from 'multer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdir, writeFile, unlink, readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { rows, json, settings, audit } from './db.js';
import { token, hashPassword, verifyPassword, canEdit, canEnquire, csrfValid, MysqlSessionStore, rateLimited } from './security.js';
import { notifications, dashboard, notificationPreferences, notificationCategories } from './dashboard.js';
import {contentTypes as types,dashboardTime,boardCondition,contentListTypes,contentActivityLocation,productionSections,publishingAction} from './dashboard-presentation.js';
import { talentRouter } from './talent.js';
import { careersRouter } from './careers.js';
import {contentRevisionsRouter,requireEntryRevision,captureEntryRevision} from './content-revisions.js';
import {tableView,bulkRouter} from './admin-tables.js';
import {workflowFilters,followUpOrder,followUpState,workflowReturn,workflowRecordUrl,workflowDetails,workflowChanges,workflowAuditDetails,workflowSummary,recordTimeline} from './follow-up.js';
import {clearAdminLog} from './log-visibility.js';
import {auditLogRouter,contentAuditDetails} from './audit-log.js';
import {publishingCategoriesRouter,categoryChoices,categoryMetadata,lockCategorySelection} from './publishing-categories.js';
import {isInternshipOpportunity} from '../../shared/career-opportunities.js';
import {careerOptions,careerFields,careerApplicationSections,internshipRoleCondition} from './career-fields.js';
import {accountDeletionRouter} from './account-deletion.js';
import { adminIcon } from './icons.js';
import {adminModules,adminRequestAllowed,canManageModuleAccount,filterAdminNotifications,hasModule,selectedModules} from './admin-modules.js';
import {staffAccessRouter,staffRoles,permissionGuide} from './staff-access.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bundledNewsPhotos = new Set(['kemsor-dehradun-opening-ceremony.jpg','kemsor-dehradun-opening-guests.jpg','uttarakhand-story-banner.webp','uttarakhand-story-logo.webp','uttarakhand-landscape-poster.webp']);
const mediaPreviewSizes = new Map([['gallery',720],['card',720],['article',1120],['banner',1600]]);
export {types};
export {categories,statuses} from './enquiry-options.js';
const text = (value, max, label, required = false) => {
  const result = typeof value === 'string' ? value.trim() : '';
  if ((required && !result) || result.length > max) throw Object.assign(new Error(`${label} is required and must be at most ${max} characters.`), { status:422 });
  return result;
};
const ensure = (value, message, status=422) => { if (!value) throw Object.assign(new Error(message), { status }); };
const saveSession = req => new Promise((resolve,reject) => req.session.save(error => error ? reject(error) : resolve()));
const regenerate = req => new Promise((resolve,reject) => req.session.regenerate(error => error ? reject(error) : resolve()));
export function imageKind(file) {
  const b=file.buffer;
  if(b.length>8 && b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) && file.mimetype==='image/png')return ['png','image/png'];
  if(b.length>3 && b[0]===255 && b[1]===216 && b[2]===255 && file.mimetype==='image/jpeg')return ['jpg','image/jpeg'];
  if(b.length>12 && b.subarray(0,4).toString()==='RIFF' && b.subarray(8,12).toString()==='WEBP' && file.mimetype==='image/webp')return ['webp','image/webp'];
  return null;
}
async function fileSave(file, extension) {
  await mkdir(path.join(root,'storage/uploads'), { recursive:true });
  const filename=`${randomUUID()}.${extension}`;
  await writeFile(path.join(root,'storage/uploads',filename),file.buffer,{mode:0o600});
  return filename;
}
function contentListSection(type,metadata) {
  if(type==='team'&&metadata.board_member===true)return '&section=board';
  if(type==='career'&&isInternshipOpportunity({metadata}))return '&section=internship';
  return '';
}

export function createApp(db, options={}) {
  const app=express();
  app.locals.guestSubmissionMaxMb=guestSubmissionMaxMb;
  app.locals.adminIcon = adminIcon;
  app.locals.dashboardTime = dashboardTime;
  app.locals.careerApplicationSections = careerApplicationSections;
  app.locals.careerOptions=careerOptions;
  app.locals.workflowRecordUrl=workflowRecordUrl;
  app.locals.pressDownloadKinds=pressDownloadKinds;
  app.locals.pressDownloadLimit=pressDownloadLimit;
  app.locals.productionExtraHtml=productionExtraHtml;
  app.locals.richTextHtml=richTextHtml;
  app.disable('x-powered-by');
  app.use(publicEpkRouter(db));
  app.use(publicPeopleRouter(db,options.frontendDirectory));
  app.use(publicProductionsRouter(db,options.frontendDirectory));
  app.use(publicNewsRouter(db,options.frontendDirectory));
  app.use(publicLegalRouter(db,options.frontendDirectory));
  app.use(website(options.frontendDirectory,db));
  if(process.env.TRUST_PROXY==='true')app.set('trust proxy',1);
  app.set('view engine','ejs'); app.set('views',path.join(root,'views'));
  app.use((req,res,next)=>{
    res.set({'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'same-origin','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Content-Security-Policy':"default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'self'"});
    if(req.path.startsWith('/admin') || req.path.startsWith('/api/'))res.set('Cache-Control','no-store');
    if(guestSubmissionPath.test(req.path))res.set({'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'});
    next();
  });
  app.use(express.static(path.join(root,'public'),{maxAge:'1h'}));
  app.use(['/api/press-reviews/submit','/api/press-reviews/confirm'],(req,res,next)=>{
    if(req.method!=='POST')return next();
    if(!req.is('application/x-www-form-urlencoded'))return res.status(415).json({error:'Submit this form as text fields.'});
    return express.urlencoded({extended:false,limit:'16kb',parameterLimit:16})(req,res,next);
  });
  app.use(express.urlencoded({extended:false,limit:'500kb'}));app.use(express.json({limit:'500kb'}));
  ensure((process.env.SESSION_SECRET || '').length>=32,'Set a random SESSION_SECRET of at least 32 characters.',500);
  app.use(session({name:options.cookieName || 'kemsor.cms',secret:process.env.SESSION_SECRET,store:new MysqlSessionStore(db),resave:false,saveUninitialized:false,rolling:true,cookie:{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',maxAge:60*60*1000}}));
  app.use(async(req,res,next)=>{
    try {
      req.user=req.session.userId ? (await rows(db,'SELECT id,name,email,role,active,module_access FROM cms_users WHERE id=? AND active=1',[req.session.userId]))[0] : null;
      if(req.path.startsWith('/admin') || req.path==='/api/csrf')req.session.csrf ||= token();
      res.locals={...res.locals,user:req.user,csrf:req.session.csrf,types,categories,statuses,contentPages,websiteUrl:process.env.WEBSITE_URL || 'http://127.0.0.1:3007',title:'Kemsor CMS',saved:req.query.saved==='1',adminBreadcrumbs:context=>adminBreadcrumbs(req.path,req.query,context),currentPath:req.path,currentType:req.query.type || '',adminModules,hasModule,notifications:[],unreadCount:0};
      if(req.path.startsWith('/admin') && !['/admin/login','/admin/mfa'].includes(req.path) && !req.user)return res.redirect('/admin/login');
      next();
    }catch(error){next(error);}
  });
  const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:50*1024*1024,files:1,fields:64,fieldSize:70000}}).fields([{name:'image',maxCount:1},{name:'attachment',maxCount:1}]);
  const siteUpload=multer({storage:multer.memoryStorage(),limits:{fileSize:50*1024*1024,files:1,fields:2000,fieldSize:70000}}).fields([{name:'image',maxCount:1},{name:'attachment',maxCount:1}]);
  const kpiUpload=multer({limits:{files:0,fields:100,fieldSize:70000}}).none();
  const visitorUpload=multer({storage:multer.memoryStorage(),limits:{fileSize:5*1024*1024,files:1,fields:16,fieldSize:16000}}).fields([{name:'attachment',maxCount:1}]);
  const guestSubmissionMaxBytes=guestSubmissionMaxMb*1024*1024;
  // Multer reports reaching its byte limit, so reserve one byte to accept the exact advertised size.
  const guestUpload=multer({storage:multer.memoryStorage(),limits:{fileSize:guestSubmissionMaxBytes+1,files:1,fields:16,fieldSize:16000}}).fields([{name:'attachment',maxCount:1}]);
  app.use((req,res,next)=>{
    if(!req.is('multipart/form-data'))return next();
    if(guestSubmissionPath.test(req.path))return guestUpload(req,res,error=>{
      if(error?.code==='LIMIT_FILE_SIZE'||req.files?.attachment?.[0]?.size>guestSubmissionMaxBytes){
        return next(Object.assign(new Error(`Choose a file of ${guestSubmissionMaxMb} MB or less.`),{status:413}));
      }
      return next(error);
    });
    if(req.path==='/api/production/visitor-plan')return visitorUpload(req,res,next);
    const parser=req.path==='/admin/site-content/save'?siteUpload:req.path.startsWith('/admin/kpi/')||req.path==='/admin/settings'?kpiUpload:upload;
    return parser(req,res,next);
  });
  app.use((req,res,next)=>{if(guestSubmissionPath.test(req.path))return next();const files=Object.values(req.files||{}).flat();const large=files.some(file=>file.size>5*1024*1024&&!(file.fieldname==='image'&&req.path.startsWith('/admin/')));return large?next(Object.assign(new Error('Attachments must be at most 5 MB.'),{status:422})):next()});
  app.use(async(req,res,next)=>{
    if(!['POST','PUT','PATCH','DELETE'].includes(req.method))return next();
    if(req.headers.origin){
      const allowed=new Set([process.env.WEBSITE_URL || 'http://127.0.0.1:3007',`${req.protocol}://${req.get('host')}`]);
      if(!allowed.has(req.headers.origin))return next(Object.assign(new Error('Request origin is not allowed.'),{status:403}));
    }
    if(!csrfValid(req.session.csrf,req.get('X-CSRF-Token') || req.body?._csrf)){
      if(req.path==='/admin/login'){
        req.session.csrf=token();
        await saveSession(req);
        return res.redirect(303,'/admin/login?expired=1');
      }
      return next(Object.assign(new Error('Your session expired. Reload the form and try again.'),{status:403}));
    }
    next();
  });
  app.use(async(req,res,next)=>{
    if(!req.user||!/^\/admin(?:\/|$)/i.test(req.path))return next();
    ensure(await adminRequestAllowed(db,req.user,req.path,req.query,req.body,req.method),'You do not have access to this module.',403);
    if(req.method==='GET'&&req.path!=='/admin/search.json'&&hasModule(req.user,'notifications')){
      res.locals.notifications=await filterAdminNotifications(db,req.user,await notifications(db,req.user));
      res.locals.unreadCount=res.locals.notifications.filter(item=>!item.read).length;
    }
    next();
  });
  const admin=(req,res,next)=>req.user?.role==='admin' ? next() : next(Object.assign(new Error('Administrator access required.'),{status:403}));
  const editor=(req,res,next)=>canEdit(req.user) ? next() : next(Object.assign(new Error('Publishing access required.'),{status:403}));
  const manager=(req,res,next)=>canEnquire(req.user) ? next() : next(Object.assign(new Error('Enquiry access required.'),{status:403}));
  app.get('/health',async(req,res)=>{await rows(db,'SELECT 1');res.json({status:'ok',service:'Kemsor Phase 1 CMS'});});
  app.get('/admin/search.json',async(req,res)=>res.json({suggestions:await adminSearch(db,req.user,req.query.q)}));
  app.get('/',(req,res)=>res.status(200).json({status:'ok',service:'Kemsor Phase 1 CMS',admin:'/admin'}));
  app.get('/admin/login',(req,res)=>req.user ? res.redirect('/admin') : res.render('login',{error:req.query.expired==='1'?'Your sign-in session was refreshed. Please submit the form again.':null}));
  app.post('/admin/login',async(req,res)=>{
    const email=text(req.body.email,254,'Email',true).toLowerCase();
    if(await rateLimited(db,`login:${req.ip}:${email}`,5,900) || await rateLimited(db,`login-ip:${req.ip}`,30,900))return res.status(429).render('login',{error:'Too many attempts. Try again in 15 minutes.'});
    const user=(await rows(db,'SELECT * FROM cms_users WHERE email=? AND active=1',[email]))[0];
    const valid=await verifyPassword(typeof req.body.password==='string' ? req.body.password : '', user?.password_hash || options.dummyHash);
    if(!user || !valid)return res.status(401).render('login',{error:'Email or password is incorrect.'});
    await regenerate(req);req.session.userId=user.id;req.session.csrf=token();await saveSession(req);
    await audit(db,user,'login','user',user.id);
    res.redirect('/admin');
  });
  // Old bookmarks return to password sign-in; pending MFA sessions are not authenticated.
  app.get('/admin/mfa',(req,res)=>res.redirect(req.user?'/admin':'/admin/login'));
  app.post('/admin/logout',async(req,res)=>{await new Promise((resolve,reject)=>req.session.destroy(e=>e?reject(e):resolve()));res.clearCookie(options.cookieName || 'kemsor.cms');res.redirect('/admin/login');});
  app.get('/admin',async(req,res)=>{
    if(req.user.module_access!=null){
      if(hasModule(req.user,'overview'))return res.render('module-dashboard');
      return res.redirect(adminModules.find(module=>hasModule(req.user,module.key))?.href||'/admin/profile');
    }
    res.render('dashboard',await dashboard(db,req.user));
  });
  app.get('/admin/notifications.json',(req,res)=>res.json({items:res.locals.notifications,unread:res.locals.unreadCount}));
  app.get('/admin/notifications',async(req,res)=>{
    const view=['all','unread','read','history'].includes(req.query.view)?req.query.view:'all';
    const feedUnread=res.locals.unreadCount;
    if(view==='history')res.locals.notifications=await filterAdminNotifications(db,req.user,await notifications(db,req.user,{includeMuted:true}));
    const kind=typeof req.query.kind==='string'&&Object.hasOwn(notificationCategories(req.user),req.query.kind)?req.query.kind:'all';
    res.render('notifications',{view,kind,preferences:await notificationPreferences(db,req.user),feedUnread});
  });
  app.post('/admin/notifications/preferences',async(req,res)=>{
    const conn=await db.getConnection();try{await conn.beginTransaction();for(const category of Object.keys(notificationCategories(req.user)))await rows(conn,'INSERT INTO cms_notification_preferences(user_id,category,enabled) VALUES(?,?,?) ON DUPLICATE KEY UPDATE enabled=VALUES(enabled)',[req.user.id,category,req.body[`pref_${category}`]==='on'?1:0]);await conn.commit();}catch(error){await conn.rollback();throw error;}finally{conn.release();}
    res.redirect('/admin/notifications?saved=1');
  });
  app.post('/admin/notifications/read',async(req,res)=>{
    const items=await filterAdminNotifications(db,req.user,await notifications(db,req.user,{includeMuted:true}));
    const selected=req.body.key==='all' ? items : items.filter(item=>item.key===req.body.key);
    ensure(selected.length || req.body.key==='all','Notification not found.',404);
    for(const item of selected)await rows(db,'INSERT IGNORE INTO cms_notification_reads(user_id,notification_key) VALUES(?,?)',[req.user.id,item.key]);
    if(req.get('Accept')?.includes('application/json'))return res.json({ok:true,redirect:'/admin/notifications'});
    res.redirect('/admin/notifications');
  });
  app.get('/admin/pages',editor,async(req,res)=>{
    res.render('pages',{groups:await pageEditorGroups(db,req.user.role)});
  });
  app.get('/admin/pages/:page',editor,async(req,res)=>{
    const key=req.params.page==='for-actors'?'talent-hunt':req.params.page;
    const groups=await pageEditorGroups(db,req.user.role);
    const page=groups.flatMap(group=>group.pages).find(item=>item.key===key);
    ensure(page?.sections.length,'Unknown website page.',404);
    res.render('site-module-sections',{...page,pageDirectory:true});
  });
  app.get(['/admin/content','/admin/pages/home/sections'],editor,async(req,res)=>{
    const homepageSections=req.path==='/admin/pages/home/sections';
    if(!homepageSections&&req.query.type==='blog')return res.redirect('/admin/content?type=news');
    if(!homepageSections&&req.query.type==='home'){
      const query=new URLSearchParams(req.originalUrl.split('?')[1]||'');
      query.delete('type');
      return res.redirect('/admin/pages/home/sections'+(query.size?'?'+query:''));
    }
    if(!homepageSections&&req.query.type==='legal'){ensure(req.user.role==='admin','Use the administrator-managed legal editor.',403);return res.redirect('/admin/manage/legal');}
    const type=homepageSections?'home':req.query.type==='all' ? 'all' : Object.hasOwn(types,req.query.type) ? req.query.type : 'news';
    const state=['draft','published','archived'].includes(req.query.status) ? req.query.status : '';
    const search=text(req.query.q,100,'Search');
    const pageFilter=type==='page' && contentPageKeys.includes(req.query.page)?req.query.page:'';
    const internshipSection=type==='career'&&req.query.section==='internship';
    const boardSection=type==='team';
    const scope=type==='all'?contentListTypes:'type=?';
    let where=`WHERE ${scope} AND (?="" OR status=?) AND title LIKE ? AND (?="" OR JSON_UNQUOTE(JSON_EXTRACT(metadata,"$.page"))=?)`;
    if(type==='page'||type==='all')where+=" AND (type<>'page' OR JSON_UNQUOTE(JSON_EXTRACT(metadata,'$.page')) IN ("+contentPages.map(()=>'?').join(',')+"))";
    if(type==='career')where+=` AND ${internshipSection?'':'NOT '}(${internshipRoleCondition})`;
    if(boardSection)where+=` AND ${boardCondition}`;
    const params=[...(type==='all'?[]:[type]),state,state,`%${search}%`,pageFilter,pageFilter];
    if(type==='page'||type==='all')params.push(...contentPages.map(page=>page.key));
    const total=Number((await rows(db,`SELECT COUNT(*) AS total FROM cms_entries ${where}`,params))[0].total);
    const section=boardSection?'board':internshipSection?'internship':'';
    const table=tableView(req,total,{title:'title',status:'status',updated:'updated_at'},'updated',{type,status:state,q:search,page:pageFilter,section});
    const entries=await rows(db,`SELECT id,type,title,slug,status,revision,published_at,updated_at FROM cms_entries ${where} ORDER BY ${table.order} LIMIT ${table.limit} OFFSET ${table.offset}`,params);
    res.render('content',{entries,type,state,search,pageFilter,table,homepageSections,internshipSection,boardSection});
  });
  app.use('/admin/content',editor,async(req,res,next)=>{
    const contentId=req.path.match(/^\/(\d+)(?:\/|$)/)?.[1];
    if(contentId)ensure(!(await rows(db,`SELECT id FROM cms_entries WHERE id=? AND (type='press_coverage' OR (type='team' AND NOT ${boardCondition}))`,[contentId])).length,'Content not found.',404);
    res.locals.productionPeople=[];res.locals.productionAssets=[];
    if(req.method==='GET'&&(req.query.type==='production'||/^\/\d+(?:\/preview)?$/.test(req.path))){
      res.locals.productionPeople=await rows(db,'SELECT id,name,status FROM production_people ORDER BY name,id');
      res.locals.productionAssets=await rows(db,'SELECT id,original_name,mime FROM cms_media WHERE mime="video/mp4" ORDER BY id DESC');
    }next();
  });
  app.use(contentRevisionsRouter(db));
  app.use(publishingCategoriesRouter(db));
  const pressProductions=()=>rows(db,'SELECT id,title,status FROM cms_entries WHERE type="production" ORDER BY title,id');
  app.get('/admin/content/new',editor,(req,res,next)=>{if(req.query.type==='blog')return res.redirect('/admin/content/new?type=news');if(req.query.type==='legal'){ensure(req.user.role==='admin','Use the administrator-managed legal editor.',403);return res.redirect('/admin/manage/legal');}next();},async(req,res)=>res.render(req.query.type==='news'?'news-edit':req.query.type==='career'?'career-edit':'edit',{blogCategories:req.query.type==='news'?await categoryChoices(db,req.query.type):[],pressProductions:req.query.type==='press_asset'?await pressProductions():[],entry:{type:Object.hasOwn(types,req.query.type)?req.query.type:'news',status:req.query.type==='production'&&req.user.role==='admin'?'published':'draft',metadata:{role:req.query.type==='career'&&req.query.section==='internship'?'Internship':undefined,page:req.query.type==='page'&&contentPageKeys.includes(req.query.page)?req.query.page:'',board_member:req.query.type==='team'}},media:await rows(db,'SELECT m.* FROM cms_media m WHERE m.mime LIKE "image/%" AND NOT EXISTS(SELECT 1 FROM talent_accounts t WHERE t.image_id=m.id) ORDER BY m.id DESC')}));
  app.get('/admin/content/:id/preview',editor,async(req,res)=>{
    const entry=(await rows(db,'SELECT * FROM cms_entries WHERE id=?',[req.params.id]))[0];ensure(entry,'Content not found.',404);entry.metadata=json(entry.metadata);
    if(entry.type==='legal'){ensure(req.user.role==='admin','Use the administrator-managed legal editor.',403);const managed=(await rows(db,"SELECT id FROM cms_managed_content WHERE kind='legal' AND slug=?",[entry.slug]))[0];return res.redirect(managed?`/admin/manage/legal/${managed.id}${req.path.endsWith('/preview')?'/preview':''}`:'/admin/manage/legal');}
    if(entry.type==='production'&&req.query.layout==='website'){
      const preview=await renderProductionDetail(db,entry,options.frontendDirectory,{preview:true});
      return res.set('X-Robots-Tag','noindex, nofollow').type('html').send(preview);
    }
    const image=entry.image_id?(await rows(db,'SELECT alt FROM cms_media WHERE id=?',[entry.image_id]))[0]:null;
    res.set('Content-Security-Policy',`default-src 'self'; img-src 'self' data:; media-src 'self' https:; style-src 'self'; script-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'self'`);
    res.render('content-preview',{entry,image});
  });
  app.get('/admin/content/:id',editor,async(req,res)=>{
    const entry=(await rows(db,'SELECT e.*,u.name AS last_editor FROM cms_entries e LEFT JOIN cms_users u ON u.id=e.updated_by WHERE e.id=?',[req.params.id]))[0];ensure(entry,'Content not found.',404);entry.metadata=json(entry.metadata);
    if(entry.type==='legal'){ensure(req.user.role==='admin','Use the administrator-managed legal editor.',403);const managed=(await rows(db,"SELECT id FROM cms_managed_content WHERE kind='legal' AND slug=?",[entry.slug]))[0];return res.redirect(managed?`/admin/manage/legal/${managed.id}${req.path.endsWith('/preview')?'/preview':''}`:'/admin/manage/legal');}
    res.render(entry.type==='news'?'news-edit':entry.type==='career'?'career-edit':'edit',{entry,productionSection:req.query.section,pressProductions:entry.type==='press_asset'?await pressProductions():[],blogCategories:entry.type==='news'?await categoryChoices(db,entry.type,entry.metadata):[],media:await rows(db,'SELECT m.* FROM cms_media m WHERE m.mime LIKE "image/%" AND NOT EXISTS(SELECT 1 FROM talent_accounts t WHERE t.image_id=m.id) ORDER BY m.id DESC')});
  });
  app.post(['/admin/content/save','/admin/career/save','/admin/news/save'],editor,async(req,res)=>{
    const b=req.body,type=b.type;
    if(['draft','published'].includes(b.publish_action))b.status=b.publish_action;
    if(req.path==='/admin/career/save')ensure(type==='career','This form only publishes career opportunities.');
    if(req.path==='/admin/news/save')ensure(type==='news','This form only publishes news posts.');
    ensure(Object.hasOwn(types,type),'Choose a valid content area.');
    ensure(type!=='legal','Use the managed legal editor to publish legal documents.');
    const id=b.id ? Number(b.id) : null;
    let previousEntry=null;
    if(id!==null){
      ensure(Number.isSafeInteger(id)&&id>0,'Choose a valid content record.');
      previousEntry=(await rows(db,'SELECT * FROM cms_entries WHERE id=?',[id]))[0];
      ensure(previousEntry,'Content not found.',404);ensure(previousEntry.type===type,'Content area cannot be changed.');requireEntryRevision(previousEntry,b.revision);
    }
    const productionSection=type==='production'?b.production_section:undefined;
    if(productionSection!==undefined)ensure(Object.hasOwn(productionSections,productionSection)&&(previousEntry||productionSection==='basics'),'Choose a valid production editor section.');
    const previousMetadata=previousEntry?json(previousEntry.metadata):{};
    if(type==='production'&&!previousEntry&&req.user.role==='admin'&&!Object.hasOwn(b,'status'))b.status='published';
    if(type==='production'&&previousEntry){
      const editingSynopsis=productionSection==='details'||(productionSection==='basics'&&Object.hasOwn(b,'body'));
      for(const key of ['title','summary','body','image_id','status'])if(!Object.hasOwn(b,key))b[key]=previousEntry[key];
      for(const key of ['category','role','location','page','seo_title','seo_description','format','year','language','video_url','video_caption','video_captions_url','video_language'])if(!Object.hasOwn(b,key))b[key]=previousMetadata[key];
      if(!Object.hasOwn(b,'production_stage'))b.production_stage=previousMetadata.production_stage||'upcoming';
      if(productionSection&&!editingSynopsis&&previousMetadata.rich_text)b.rich_text=JSON.stringify(previousMetadata.rich_text);
    }
    const title=text(b.title,200,'Title',true);
    const automatic=!b.slug;
    const base=title.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,180).replace(/-$/,'') || 'content';
    let slug=automatic?base:text(b.slug,190,'Slug',true);ensure(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug),'Use lowercase letters, numbers and hyphens in the slug.');
    if(previousEntry)slug=previousEntry.slug;
    let richText=null;
    try{richText=parseRichText(b.rich_text);}catch(error){throw Object.assign(new Error(error.message),{status:422});}
    const summary=text(b.summary,2000,'Summary'),body=text(richText?richTextPlain(richText):b.body,60000,'Body');ensure(['draft','published','archived'].includes(b.status),'Choose a valid publishing status.');
    const metadata={};for(const key of (type==='news'?['seo_title','seo_description']:type==='career'?['category','role','location']:['category','role','location','page','seo_title','seo_description']))metadata[key]=text(b[key],key==='seo_description'?300:200,key);
    if(richText)metadata.rich_text=richText;
    if(type==='team'){
      ensure(previousEntry?previousMetadata.board_member===true:b.board_member==='on','Only Board of Directors profiles can be managed here.');
      metadata.board_member=true;
    }
    if(type==='media_partner'){
      const website=managedUrl(b.website_url??previousMetadata.website_url);
      ensure(!website||website.startsWith('https://'),'Use a complete HTTPS address for the partner website.');
      metadata.website_url=website;
    }
    if(type==='career')Object.assign(metadata,careerFields(b.section==='internship'?{...b,role:'Internship'}:b,previousMetadata));
    if(type==='news'){
      for(const key of ['seo_title','seo_description'])if(!Object.hasOwn(b,key))metadata[key]=previousMetadata[key]||'';
      Object.assign(metadata,await categoryMetadata(db,type,b,previousEntry));
    }
    if(type==='home'){ensure(!b.home_slot||['hero','section'].includes(b.home_slot),'Choose a homepage placement.');metadata.home_slot=b.home_slot||'section';}
    if(type==='news'){
      if(previousMetadata.legacy_blog_slug)metadata.legacy_blog_slug=previousMetadata.legacy_blog_slug;
      if(previousMetadata.article_photo_url){
        metadata.article_photo_url=previousMetadata.article_photo_url;
        metadata.article_photo_alt=previousMetadata.article_photo_alt||'';
      }
      metadata.featured=b.featured==='on';
      metadata.pdf_url=text(b.pdf_url,1500,'Press release PDF');
      if(metadata.pdf_url){let url;try{url=new URL(metadata.pdf_url)}catch{}ensure((/^\/media\/\d+\/document\.pdf$/.test(metadata.pdf_url))||(url?.protocol==='https:'&&!url.username&&!url.password&&url.pathname.toLowerCase().endsWith('.pdf')),'Use a direct HTTPS PDF URL.');}
      if(isPressRelease(metadata)&&b.status==='published')ensure(metadata.pdf_url,'Add the approved PDF before publishing a press release.');
    }
    if(type==='production'){
      Object.assign(metadata,productionMetadata(b,previousEntry?json(previousEntry.metadata):{}));
      for(const credit of [...metadata.cast_credits,...metadata.crew_credits,...metadata.contributor_credits])if(credit.person_id)ensure((await rows(db,'SELECT id FROM production_people WHERE id=?',[credit.person_id])).length,'Choose an existing person profile.');
      for(const item of metadata.production_media){
        const local=item.url.match(/^\/media\/(\d+)(?:\/video\.mp4)?$/);
        if(local)ensure((await rows(db,'SELECT m.id FROM cms_media m WHERE m.id=? AND m.mime=? AND NOT EXISTS(SELECT 1 FROM talent_accounts t WHERE t.image_id=m.id)',[local[1],item.type==='poster'?'image/webp':'video/mp4'])).length||(item.type==='poster'&&(await rows(db,'SELECT m.id FROM cms_media m WHERE m.id=? AND m.mime IN ("image/png","image/jpeg","image/avif") AND NOT EXISTS(SELECT 1 FROM talent_accounts t WHERE t.image_id=m.id)',[local[1]])).length),'Choose existing studio images or MP4 media.');
        if(item.captions_url)ensure((await rows(db,'SELECT id FROM cms_media WHERE id=? AND mime="text/vtt"',[item.captions_url.split('/')[2]])).length,'Choose existing subtitle media.');
      }
      for(const item of metadata.epk_people)ensure((await rows(db,'SELECT id FROM production_people WHERE id=?',[item.person_id])).length,'Choose existing EPK biographies.');
      if(metadata.epk_url){
        const others=await rows(db,'SELECT id,metadata FROM cms_entries WHERE type="production" AND id<>? AND JSON_UNQUOTE(JSON_EXTRACT(metadata,"$.epk_url"))=?',[id||0,metadata.epk_url]);
        ensure(!others.some(entry=>(json(entry.metadata).epk_mode||'public')!=='public'),'This PDF belongs to another restricted press kit. Upload a separate file.');
        if(metadata.epk_mode!=='public'){
          const used=await rows(db,"SELECT id FROM cms_entries WHERE id<>? AND JSON_SEARCH(metadata,'one',?) IS NOT NULL LIMIT 1",[id||0,metadata.epk_url]);ensure(!used.length,'Use a separate PDF for a restricted press kit; this file is referenced by other content.');
        }
      }
      if(metadata.epk_url){
        const mediaId=metadata.epk_url.split('/')[2];
        ensure((await rows(db,'SELECT id FROM cms_media WHERE id=? AND mime="application/pdf"',[mediaId])).length,'Choose an uploaded PDF for the production press kit.');
      }
      for(const item of metadata.gallery){
        ensure((await rows(db,'SELECT m.id FROM cms_media m WHERE m.id=? AND m.mime LIKE "image/%" AND NOT EXISTS(SELECT 1 FROM talent_accounts t WHERE t.image_id=m.id)',[item.media_id])).length,'Choose existing studio images for the gallery.');
      }
    }
    if(type==='page'){if(metadata.page==='news')metadata.page='press-media';ensure(contentPageKeys.includes(metadata.page),'Choose a valid page.');}
    if(type==='page'&&metadata.page==='artist-digital-media-studio'){
      const year=text(b.year,4,'Shoot year');
      ensure(!year||/^[1-9][0-9]{3}$/.test(year),'Enter a four-digit shoot year.');
      if(year)metadata.year=year;
    }
    if(type==='legal')ensure(metadata.page==='legal'||contentPageKeys.includes(metadata.page),'Choose a valid page.');
    const videoPages=['feature-films','series-ott','documentaries','productions'];
    if(type==='production'||type==='page'){
      metadata.video_url=text(b.video_url,1500,'Video URL');
      metadata.video_caption=text(b.video_caption,300,'Video caption');
      metadata.video_captions_url=text(b.video_captions_url,1500,'Subtitle URL');metadata.video_language=text(b.video_language,20,'Subtitle language')||'en';
      ensure(/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})?$/.test(metadata.video_language),'Use a subtitle language code such as en or hi.');
      if(metadata.video_captions_url){const match=metadata.video_captions_url.match(/^\/media\/(\d+)\/captions\.vtt$/);ensure(match&&(await rows(db,'SELECT id FROM cms_media WHERE id=? AND mime="text/vtt"',[match[1]])).length,'Upload a valid WebVTT subtitle file.');}
      if(metadata.video_url){
        ensure(type==='production'||videoPages.includes(metadata.page),'Video sections are available for Feature Films, Series & OTT, Documentaries and Productions.');
        const local=metadata.video_url.match(/^\/media\/(\d+)\/video\.mp4$/);
        if(local)ensure((await rows(db,'SELECT id FROM cms_media WHERE id=? AND mime="video/mp4"',[local[1]])).length,'Selected video does not exist.');
        else{let url;try{url=new URL(metadata.video_url)}catch{}ensure(url?.protocol==='https:'&&!url.username&&!url.password&&url.pathname.toLowerCase().endsWith('.mp4'),'Use an uploaded video or a direct HTTPS MP4 URL.');}
        ensure(b.image_id,'Choose a poster image before saving a video.');
        ensure(metadata.video_caption,'Add a short video caption before saving.');
      }
    }
    let imageId=b.image_id ? Number(b.image_id) : null;
    if(imageId)ensure((await rows(db,'SELECT m.id FROM cms_media m WHERE m.id=? AND m.mime LIKE "image/%" AND NOT EXISTS(SELECT 1 FROM talent_accounts t WHERE t.image_id=m.id)',[imageId])).length,'Selected image does not exist.');
    let banner=req.files?.image?.[0];
    let uploaded=null,contentSaved=false;
    if(banner){
      ensure(type==='news','Upload content images from the image library.');
      banner=await optimizeImage(banner);
      const alt=text(b.banner_alt,300,'Banner description'),filename=await fileSave(banner,'webp');
      uploaded={filename,alt,file:banner};
    }
    let contentId;
    try {
      const connection=await db.getConnection();
      try{
        await connection.beginTransaction();
        const locked=id?(await rows(connection,'SELECT * FROM cms_entries WHERE id=? FOR UPDATE',[id]))[0]:null;
        if(type==='news')await lockCategorySelection(connection,type,metadata);
        if(type==='press_asset')Object.assign(metadata,await pressResourceMetadata(connection,b,previousMetadata,req.hostname));
        if(id){ensure(locked,'Content not found.',404);requireEntryRevision(locked,b.revision);await captureEntryRevision(connection,locked,'before-change',locked.updated_by,{initial:true});}
        if(uploaded){const media=await rows(connection,'INSERT INTO cms_media(filename,original_name,mime,size,alt,created_by) VALUES(?,?,?,?,?,?)',[uploaded.filename,path.basename(uploaded.file.originalname).slice(0,255),'image/webp',uploaded.file.size,uploaded.alt,req.user.id]);imageId=media.insertId;await storeMedia(connection,imageId,uploaded.file.buffer);}
        const existingPublication=(type==='news'||productionSection)&&locked?.status==='published'?locked.published_at:null;
        const publishedAt=b.status==='published'?(existingPublication||new Date()):null;
        const values=[title,slug,summary,body,imageId,JSON.stringify(metadata),b.status,publishedAt,req.user.id];
        if(id){await rows(connection,'UPDATE cms_entries SET title=?,slug=?,summary=?,body=?,image_id=?,metadata=?,status=?,published_at=?,updated_by=?,revision=revision+1,updated_at=UTC_TIMESTAMP() WHERE id=?',[...values,id]);contentId=id;}
        else{
          let suffix=1;
          while(true){
            if(automatic){slug=suffix===1?base:`${base}-${suffix}`;values[1]=slug;}
            try{contentId=(await rows(connection,'INSERT INTO cms_entries(title,slug,summary,body,image_id,metadata,status,published_at,updated_by,type,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,UTC_TIMESTAMP(),UTC_TIMESTAMP())',[...values,type,req.user.id])).insertId;break;}
            catch(error){if(!automatic||error.code!=='ER_DUP_ENTRY')throw error;suffix++;}
          }
        }
        const saved=(await rows(connection,'SELECT * FROM cms_entries WHERE id=?',[contentId]))[0];
        await captureEntryRevision(connection,saved,b.status==='published'?'publish':'save-draft',req.user.id);
        const action=publishingAction(locked?.status,b.status);
        await audit(connection,req.user,action,'content',contentId,{...contentAuditDetails(locked,saved),
          title:saved.title,location:{...contentActivityLocation(saved,productionSection),sectionKey:productionSection}});
        await connection.commit();contentSaved=true;
      }catch(error){await connection.rollback();throw error;}finally{connection.release();}
      if(productionSection){
        const section=productionSection==='basics'?'':`&section=${productionSection}`;
        return res.redirect(`/admin/content/${contentId}?saved=1${section}`);
      }
      res.redirect(`/admin/content?type=${type}${contentListSection(type,metadata)}&saved=1`);
    }catch(error){if(uploaded&&!contentSaved)await unlink(path.join(root,'storage/uploads',uploaded.filename)).catch(()=>{});throw error;}
  });

  app.post('/admin/content/:id/delete',admin,async(req,res)=>{
    ensure(/^[1-9]\d{0,9}$/.test(req.params.id),'Content not found.',404);
    ensure(req.body.confirm==='delete','Confirm permanent deletion.');
    const connection=await db.getConnection();
    let entry;
    try{
      await connection.beginTransaction();
      [entry]=await rows(connection,"SELECT id,type,metadata,revision FROM cms_entries WHERE id=? AND type IN ('news','production','team','career','press_asset','media_partner') FOR UPDATE",[req.params.id]);
      ensure(entry,'Content not found.',404);
      requireEntryRevision(entry,req.body.revision);
      await rows(connection,'DELETE FROM cms_entries WHERE id=?',[entry.id]);
      await audit(connection,req.user,'delete','content',entry.id);
      await connection.commit();
    }catch(error){
      await connection.rollback();
      if(error.code==='ER_ROW_IS_REFERENCED_2'){
        if(entry?.type==='media_partner')ensure(false,'This media partner is linked to another record. Archive the partner to hide it.',409);
        ensure(false,entry?.type==='production'
          ?'This production is linked to a casting call. Archive the production to keep the casting record.'
          :entry?.type==='news'
            ?'This news post is linked to a campaign. Archive the post to hide it while keeping the campaign record.'
            :entry?.type==='career'
              ?'This opportunity is linked to another record. Archive the opportunity to hide it.'
              :entry?.type==='press_asset'
                ?'This press resource is linked to another record. Archive the resource to hide it.'
                :'This team profile is linked to another record. Archive the profile to hide it.',409);
      }
      throw error;
    }finally{connection.release();}
    res.redirect(303,`/admin/content?type=${entry.type}${contentListSection(entry.type,json(entry.metadata))}&saved=1`);
  });
  app.post('/admin/content/:id/archive',editor,async(req,res)=>{
    const connection=await db.getConnection();
    try{await connection.beginTransaction();const record=(await rows(connection,'SELECT * FROM cms_entries WHERE id=? FOR UPDATE',[req.params.id]))[0];ensure(record,'Content not found.',404);ensure(record.type!=='legal','Use the managed legal editor to unpublish a legal document.');requireEntryRevision(record,req.body.revision);
      await captureEntryRevision(connection,record,'before-change',record.updated_by,{initial:true});
      await rows(connection,'UPDATE cms_entries SET status="archived",updated_by=?,revision=revision+1,updated_at=UTC_TIMESTAMP() WHERE id=?',[req.user.id,record.id]);
      const archived=(await rows(connection,'SELECT * FROM cms_entries WHERE id=?',[record.id]))[0];await captureEntryRevision(connection,archived,'archive',req.user.id);await audit(connection,req.user,'archive','content',record.id,{changes:[{field:'Publishing status',before:record.status,after:'archived'}]});await connection.commit();
    }catch(error){await connection.rollback();throw error;}finally{connection.release();}res.redirect('/admin/content?saved=1');
  });
  app.get('/admin/media/images.json',editor,async(req,res)=>{
    const images=await rows(db,'SELECT m.id,m.original_name,m.alt FROM cms_media m WHERE m.mime LIKE "image/%" AND NOT EXISTS(SELECT 1 FROM talent_accounts t WHERE t.image_id=m.id) ORDER BY m.id DESC');
    res.json({images});
  });
  app.get('/admin/media',editor,async(req,res)=>{
    const search=text(req.query.q,100,'Search'),format=['image/png','image/jpeg','image/webp','image/avif','video/mp4','application/pdf','text/vtt'].includes(req.query.format)?req.query.format:'',usage=['used','unused'].includes(req.query.usage)?req.query.usage:'',kind=['image','video','document','captions'].includes(req.query.kind)?req.query.kind:'';
    const asset=/^[1-9]\d{0,9}$/.test(req.query.asset??'')?Number(req.query.asset):null;
    const archived=req.query.view==='archived';
    const url=`CASE m.mime WHEN 'video/mp4' THEN CONCAT('/media/',m.id,'/video.mp4') WHEN 'application/pdf' THEN CONCAT('/media/',m.id,'/document.pdf') WHEN 'text/vtt' THEN CONCAT('/media/',m.id,'/captions.vtt') ELSE CONCAT('/media/',m.id) END`;
    const references=[`CONCAT('/media/',m.id)`,url];
    const linked=(column)=>references.map(ref=>`JSON_SEARCH(${column},'one',${ref}) IS NOT NULL`).join(' OR ');
    const entryReference=`(e.image_id=m.id OR ${linked('e.metadata')} OR (e.type='production' AND JSON_CONTAINS(COALESCE(JSON_EXTRACT(e.metadata,'$.gallery'),JSON_ARRAY()),JSON_OBJECT('media_id',m.id))))`;
    const galleryReference='(g.image_id=m.id OR g.video_id=m.id)';
    const contentUses=`(SELECT COUNT(*) FROM cms_entries e WHERE ${entryReference})+(SELECT COUNT(*) FROM cms_gallery_items g WHERE ${galleryReference})+(SELECT COUNT(*) FROM studio_awards a WHERE a.image_id=m.id)`;
    const peopleUses='(SELECT COUNT(*) FROM production_people p WHERE p.image_id=m.id)';
    const websiteUses=`(EXISTS(SELECT 1 FROM cms_site_modules s WHERE ${linked('s.draft')} OR ${linked('s.published')}))+(EXISTS(SELECT 1 FROM cms_managed_content d WHERE ${linked('d.draft')} OR ${linked('d.published')}))`;
    const revisionUses=`(EXISTS(SELECT 1 FROM cms_site_module_revisions r WHERE ${linked('r.snapshot')}))+(EXISTS(SELECT 1 FROM cms_managed_revisions h WHERE ${linked('h.snapshot')}))+(EXISTS(SELECT 1 FROM cms_entry_revisions r WHERE JSON_EXTRACT(r.snapshot,'$.image_id')=m.id OR JSON_CONTAINS(COALESCE(JSON_EXTRACT(r.snapshot,'$.metadata.gallery'),JSON_ARRAY()),JSON_OBJECT('media_id',m.id)) OR ${linked('r.snapshot')}))`;
    const archivedReferences=`(
      EXISTS(SELECT 1 FROM cms_entries e WHERE e.status='archived' AND ${entryReference})
      OR EXISTS(SELECT 1 FROM cms_gallery_items g WHERE g.status='archived' AND ${galleryReference})
      OR EXISTS(SELECT 1 FROM production_people p WHERE p.status='archived' AND p.image_id=m.id)
      OR EXISTS(SELECT 1 FROM studio_awards a WHERE a.status='archived' AND a.image_id=m.id)
    )`;
    const publishedReferences=`(
      EXISTS(SELECT 1 FROM cms_entries e WHERE e.status='published' AND e.published_at<=UTC_TIMESTAMP() AND ${entryReference})
      OR EXISTS(SELECT 1 FROM cms_gallery_items g WHERE g.status='published' AND ${galleryReference})
      OR EXISTS(SELECT 1 FROM production_people p WHERE p.status='published' AND p.published_at<=UTC_TIMESTAMP() AND p.image_id=m.id)
      OR EXISTS(SELECT 1 FROM studio_awards a WHERE a.status='published' AND a.image_id=m.id)
      OR EXISTS(SELECT 1 FROM cms_site_modules s WHERE ${linked('s.published')})
      OR EXISTS(SELECT 1 FROM cms_managed_content d WHERE ${linked('d.published')})
    )`;
    const media=await rows(db,`
      SELECT tracked.*,(content_uses+people_uses+website_uses+revision_uses) AS uses
      FROM (SELECT m.*,${url} AS url,${contentUses} AS content_uses,${peopleUses} AS people_uses,
        (${websiteUses}) AS website_uses,(${revisionUses}) AS revision_uses,${archived?publishedReferences:'0'} AS published_use
        FROM cms_media m
        WHERE NOT EXISTS(SELECT 1 FROM talent_accounts t WHERE t.image_id=m.id)
          AND (? IS NULL OR m.id=?)
          AND (m.original_name LIKE ? OR m.alt LIKE ?) AND (?='' OR m.mime=?)
          AND (?='' OR (?='image' AND m.mime LIKE 'image/%') OR (?='video' AND m.mime='video/mp4')
            OR (?='document' AND m.mime='application/pdf') OR (?='captions' AND m.mime='text/vtt'))
          ${archived?`AND ${archivedReferences}`:''}
      ) tracked
      HAVING (?='' OR (?='used' AND uses>0) OR (?='unused' AND uses=0)) ORDER BY id DESC`,
    [asset,asset,`%${search}%`,`%${search}%`,format,format,kind,kind,kind,kind,kind,usage,usage,usage]);
    for(const file of media)for(const key of ['uses','content_uses','people_uses','website_uses','revision_uses','published_use'])file[key]=Number(file[key]);
    res.render('media',{media,search,format,usage,kind,archived});
  });
  app.post('/admin/media/:id/description',editor,async(req,res)=>{
    const file=(await rows(db,'SELECT m.id,m.mime FROM cms_media m WHERE m.id=? AND NOT EXISTS(SELECT 1 FROM talent_accounts t WHERE t.image_id=m.id)',[req.params.id]))[0];ensure(file,'Media not found.',404);
    const alt=text(req.body.alt,300,'Description',!file.mime.startsWith('image/'));
    await rows(db,'UPDATE cms_media SET alt=? WHERE id=?',[alt,file.id]);await audit(db,req.user,'update','media',file.id);
    res.redirect(req.body.view==='archived'?'/admin/media?view=archived&saved=1':'/admin/media?saved=1');
  });
  app.post('/admin/media/:id/delete',editor,async(req,res)=>{
    const connection=await db.getConnection();let image;
    try{await connection.beginTransaction();image=(await rows(connection,'SELECT * FROM cms_media WHERE id=? FOR UPDATE',[req.params.id]))[0];ensure(image,'Image not found.',404);
      ensure(!(await rows(connection,'SELECT id FROM production_people WHERE image_id=? LIMIT 1',[req.params.id])).length,'This portrait is in use by a person profile.',409);
      ensure(!(await rows(connection,'SELECT id FROM cms_gallery_items WHERE image_id=? OR video_id=? LIMIT 1',[image.id,image.id])).length,'This media is used by a gallery item.',409);
      ensure(!(await rows(connection,'SELECT id FROM studio_awards WHERE image_id=? LIMIT 1',[image.id])).length,'This image is used by an award. Remove it from the award before deleting it.',409);
      const galleries=await rows(connection,`SELECT id FROM cms_entries WHERE type="production" AND JSON_CONTAINS(COALESCE(JSON_EXTRACT(metadata,'$.gallery'),JSON_ARRAY()),JSON_OBJECT('media_id',?)) LIMIT 1`,[Number(image.id)]);ensure(!galleries.length,'This image is used in a production gallery. Remove it from that gallery before deleting it.',409);
      const historical=await rows(connection,`SELECT id FROM cms_entry_revisions WHERE JSON_EXTRACT(snapshot,'$.image_id')=? OR JSON_CONTAINS(COALESCE(JSON_EXTRACT(snapshot,'$.metadata.gallery'),JSON_ARRAY()),JSON_OBJECT('media_id',?)) OR JSON_SEARCH(snapshot,'one',?) IS NOT NULL OR JSON_SEARCH(snapshot,'one',?) IS NOT NULL OR JSON_SEARCH(snapshot,'one',?) IS NOT NULL OR JSON_SEARCH(snapshot,'one',?) IS NOT NULL LIMIT 1`,[image.id,image.id,`/media/${image.id}`,`/media/${image.id}/video.mp4`,`/media/${image.id}/document.pdf`,`/media/${image.id}/captions.vtt`]);ensure(!historical.length,'This media is retained in content revision history. Keep it to allow earlier versions to be restored.',409);
      const references=[`/media/${image.id}`,`/media/${image.id}/video.mp4`,`/media/${image.id}/captions.vtt`,`/media/${image.id}/document.pdf`];
      for(const [table,columns]of [['cms_site_modules',['draft','published']],['cms_site_module_revisions',['snapshot']],['cms_managed_content',['draft','published']],['cms_managed_revisions',['snapshot']]]){
        const clauses=columns.flatMap(column=>references.map(()=>`JSON_SEARCH(${column},'one',?) IS NOT NULL`));
        const used=await rows(connection,`SELECT 1 FROM ${table} WHERE ${clauses.join(' OR ')} LIMIT 1`,columns.flatMap(()=>references));ensure(!used.length,'This media is used by website content or a saved revision. Keep it to preserve that content.',409);
      }
      const used=await rows(connection,`SELECT id FROM cms_entries WHERE image_id=? OR ${references.map(()=>"JSON_SEARCH(metadata,'one',?) IS NOT NULL").join(' OR ')} UNION ALL SELECT id FROM talent_accounts WHERE image_id=?`,[image.id,...references,image.id]);ensure(!used.length,'This image is in use. Remove it from its content before deleting it.',409);
      await rows(connection,'DELETE FROM cms_media WHERE id=?',[image.id]);await connection.commit();
    }catch(error){await connection.rollback();throw error;}finally{connection.release();}
    await unlink(path.join(root,'storage/uploads',image.filename)).catch(()=>{});await audit(db,req.user,'delete','media',image.id);res.redirect('/admin/media?saved=1');
  });
  // Upload independently of the content form; completion means the asset is persisted.
  app.post('/admin/media/upload',editor,async(req,res)=>{
    const original=req.files?.image?.[0];ensure(original,'Choose an image or MP4 video.');
    const video=req.body.kind==='video',document=req.body.kind==='document',captions=req.body.kind==='captions';
    ensure(['image','video','document','captions'].includes(req.body.kind||'image'),'Choose a supported media type.');

    let file,extension,mime;
    if(video){
      const b=original.buffer;let offset=0,ftyp=false,moov=false,mdat=false;
      while(offset+8<=b.length){
        let size=b.readUInt32BE(offset);const type=b.toString('ascii',offset+4,offset+8);let header=8;
        if(size===1){ensure(offset+16<=b.length,'Invalid MP4 video.');const large=b.readBigUInt64BE(offset+8);ensure(large<=BigInt(b.length),'Invalid MP4 video.');size=Number(large);header=16;}
        if(size===0)size=b.length-offset;
        ensure(size>=header&&offset+size<=b.length,'Invalid MP4 video.');
        if(type==='ftyp')ftyp=size>=16;if(type==='moov')moov=size>header;if(type==='mdat')mdat=size>header;
        offset+=size;
      }
      ensure(original.mimetype==='video/mp4'&&ftyp&&moov&&mdat&&offset===b.length,'Choose a valid MP4 video (up to 50 MB).');
      file=original;extension='mp4';mime='video/mp4';
    }else if(document){
      const b=original.buffer;ensure(original.mimetype==='application/pdf'&&b.length<=10*1024*1024&&b.subarray(0,5).toString()==='%PDF-'&&b.subarray(-1024).includes(Buffer.from('%%EOF')),'Choose a valid PDF up to 10 MB.');file=original;extension='pdf';mime='application/pdf';
    }else if(captions){
      let value;try{value=new TextDecoder('utf-8',{fatal:true}).decode(original.buffer)}catch{}ensure(original.size<=1024*1024&&typeof value==='string'&&/^WEBVTT(?:[ \t][^\r\n]*)?\r?\n/.test(value)&&!value.includes('\0')&&/\d{2}:\d{2}\.\d{3} --> (?:\d{2}:)?\d{2}:\d{2}\.\d{3}/.test(value),'Choose a valid UTF-8 WebVTT subtitle file up to 1 MB.');file=original;extension='vtt';mime='text/vtt';
    }else{file=await optimizeImage(original);extension='webp';mime='image/webp';}
    const collectionVideo=video&&req.user.role==='admin'&&req.body.collection_video==='true';
    const alt=text(req.body.alt,300,video?'Video description':extension==='webp'?'Image description':'File description',extension!=='webp'&&!collectionVideo),filename=await fileSave(file,extension);
    let id;
    try{const result=await insertMedia(db,[filename,path.basename(original.originalname).slice(0,255),mime,file.size,alt,req.user.id,document&&req.body.epk_private==='true'],file.buffer);id=result.insertId;}
    catch(error){await unlink(path.join(root,'storage/uploads',filename)).catch(()=>{});throw error;}
    await audit(db,req.user,'upload','media',id);
    res.status(201).json({id,url:video?`/media/${id}/video.mp4`:document?`/media/${id}/document.pdf`:captions?`/media/${id}/captions.vtt`:`/media/${id}`,mime,name:path.basename(original.originalname),alt,size:file.size});
  });
  app.post('/admin/media',editor,async(req,res)=>{
    const original=req.files?.image?.[0];ensure(original,'Choose an image.');const file=await optimizeImage(original),kind=['webp','image/webp'];
    const alt=text(req.body.alt,300,'Alternative text'),filename=await fileSave(file,kind[0]);
    try{const result=await insertMedia(db,[filename,path.basename(file.originalname).slice(0,255),kind[1],file.size,alt,req.user.id,false],file.buffer);await audit(db,req.user,'upload','media',result.insertId);}catch(error){await unlink(path.join(root,'storage/uploads',filename));throw error;}
    res.redirect('/admin/media?saved=1');
  });
  app.get(['/media/:id','/media/:id/video.mp4','/media/:id/document.pdf','/media/:id/captions.vtt'],async(req,res)=>{
    const image=(await rows(db,'SELECT filename,size,mime,private_epk,created_by,alt FROM cms_media WHERE id=?',[req.params.id]))[0];ensure(image,'Image not found.',404);
    const owner=(await rows(db,'SELECT id,role,status,visible,contact_checked FROM talent_accounts WHERE image_id=?',[req.params.id]))[0];
    // Talent uploads use this portrait description even after a member replaces their photo.
    const talentPortrait=owner||(!image.created_by&&/^[a-f0-9-]{36}\.(?:png|jpe?g|webp)$/.test(image.filename)&&image.alt?.endsWith(' portfolio portrait'));
    if(talentPortrait){
      res.set('Cache-Control','private, no-store');
      if(!hasModule(req.user,'talent')){
        const permitted=owner&&owner.status!=='suspended'&&(owner.id===req.session.memberId||
          (owner.role==='artist'&&owner.status==='approved'&&owner.visible&&owner.contact_checked));
        if(!permitted||!req.session.memberId||!(await rows(db,"SELECT id FROM talent_accounts WHERE id=? AND session_version=? AND status<>'suspended'",[req.session.memberId,req.session.memberSessionVersion??0])).length)return res.status(404).end();
      }
    }
    if(image.mime==='application/pdf'&&!hasModule(req.user,'production')){
      const privateUse=await rows(db,`SELECT id FROM cms_entries WHERE type='production' AND JSON_UNQUOTE(JSON_EXTRACT(metadata,'$.epk_url'))=? AND COALESCE(JSON_UNQUOTE(JSON_EXTRACT(metadata,'$.epk_mode')),'public')<>'public' LIMIT 1`,[`/media/${req.params.id}/document.pdf`]);
      ensure(!image.private_epk&&!privateUse.length,'Media not found.',404);
    }
    const suffix=req.path.split('/').at(-1);const expected={'video.mp4':'video/mp4','document.pdf':'application/pdf','captions.vtt':'text/vtt'}[suffix];ensure(!expected||image.mime===expected,'Media not found.',404);
    if(image.mime==='application/pdf')res.set('Content-Disposition','attachment; filename="kemsor-resource.pdf"');
    if(owner&&!expected){
      const portraitColumn=req.query.view==='avatar'?'avatar':'image';
      const [portrait]=await rows(db,`SELECT ${portraitColumn} AS bytes FROM member_portraits WHERE media_id=?`,[req.params.id]);
      if(portrait)return res.type('webp').send(portrait.bytes);
    }
    const directory=bundledNewsPhotos.has(image.filename)?'public/news-assets':'storage/uploads';
    const filename=directory==='storage/uploads'&&!talentPortrait
      ?await mediaPath(db,req.params.id,image):path.join(root,directory,image.filename);
    res.set({'Content-Type':filename.endsWith('.jpeg')?'image/jpeg':image.mime,'Cache-Control':talentPortrait?'private, no-store':'public, max-age=86400'});
    const maxDimension=talentPortrait
      ?(req.query.view==='avatar'?320:undefined)
      :mediaPreviewSizes.get(req.query.view);
    if(maxDimension&&!expected&&['image/jpeg','image/png','image/webp'].includes(image.mime)){
      const preview=await mediaImagePreview(filename,maxDimension).catch(()=>null);
      if(preview)return res.type('webp').send(preview);
    }
    res.sendFile(filename);
  });
  app.get('/admin/enquiries',manager,async(req,res)=>{
    const {section,state,where:scope,params:scopeParams}=enquiryListScope(req.query),workflow=workflowFilters(req.query,req.user.id,'enquiry');
    const category=Object.hasOwn(categories,req.query.category)?req.query.category:'',search=text(req.query.q,100,'Search');
    const tail=`AND (?="" OR category=?) AND (name LIKE ? OR email LIKE ? OR subject LIKE ? OR tags LIKE ? OR source LIKE ?)`;
    const where=`WHERE ${scope} AND ${workflow.where} ${tail}`,params=[...scopeParams,...workflow.params,category,category,...Array(5).fill(`%${search}%`)];
    const total=Number((await rows(db,`SELECT COUNT(*) AS total FROM cms_enquiries ${where}`,params))[0].total);
    const summary=await workflowSummary(db,'cms_enquiries',`${scope} AND ${workflow.withoutDue} ${tail}`,params,workflow.active);
    const table=tableView(req,total,{name:'name',subject:'subject',category:'category',status:'status',received:'created_at',follow_up:followUpOrder('enquiry')},'follow_up',{section,status:state,category,q:search,owner:workflow.owner,priority:workflow.priority,due:workflow.due},'asc');
    const enquiries=await rows(db,`SELECT id,category,name,email,contact_phone,whatsapp,subject,shoot_goal,status,created_at,assigned_to,priority,follow_up_at,next_action,(SELECT CONCAT(u.name,IF(u.active=0,' (inactive)','')) FROM cms_users u WHERE u.id=cms_enquiries.assigned_to) AS assigned_name FROM cms_enquiries ${where} ORDER BY ${table.order} LIMIT ${table.limit} OFFSET ${table.offset}`,params);
    const categoryOptions=Object.entries(categories).filter(([key])=>!['contact','other'].includes(section)||!partnershipOnlyCategories.includes(key));
    res.render('enquiries',{enquiries,state,category,categoryOptions,search,table,section,enquirySection:section,workflow,summary,followUpState});
  });
  app.get('/admin/enquiries/export.csv',manager,async(req,res)=>{
    const {section,where:scope,params:scopeParams}=enquiryListScope(req.query),workflow=workflowFilters(req.query,req.user.id,'enquiry');
    const category=Object.hasOwn(categories,req.query.category)?req.query.category:'',search=text(req.query.q,100,'Search');
    const entries=await rows(db,`SELECT id,category,name,email,organisation,subject,status,assigned_to,priority,tags,source,follow_up_at,next_action,created_at,contact_phone,shoot_goal FROM cms_enquiries WHERE ${scope} AND ${workflow.where} AND (?="" OR category=?) AND (name LIKE ? OR email LIKE ? OR subject LIKE ? OR tags LIKE ? OR source LIKE ?) ORDER BY id DESC LIMIT 10000`,[...scopeParams,...workflow.params,category,category,...Array(5).fill(`%${search}%`)]);
    const columns=['id','category','name','email','organisation','subject','status','assigned_to','priority','tags','source','follow_up_at','next_action','created_at'];
    if(section==='artist-studio')columns.push('contact_phone','shoot_goal');
    const cell=value=>'"'+String(value??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';
    await audit(db,req.user,'export','enquiries',String(entries.length));
    res.set({'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="studio-enquiries.csv"'}).send([columns.join(','),...entries.map(entry=>columns.map(key=>cell(entry[key])).join(','))].join('\r\n'));
  });
  app.get('/admin/enquiries/:id',manager,async(req,res)=>{
    const enquiry=(await rows(db,'SELECT * FROM cms_enquiries WHERE id=?',[req.params.id]))[0];ensure(enquiry,'Enquiry not found.',404);
    const notes=await rows(db,'SELECT n.*,u.name FROM cms_enquiry_notes n LEFT JOIN cms_users u ON u.id=n.user_id WHERE enquiry_id=? ORDER BY n.id DESC',[enquiry.id]);
    const users=await rows(db,'SELECT id,name,active FROM cms_users WHERE (active=1 AND role IN ("admin","enquiry_manager")) OR id=?',[enquiry.assigned_to||0]);
    const history=await rows(db,'SELECT h.*,u.name FROM cms_enquiry_history h LEFT JOIN cms_users u ON u.id=h.user_id WHERE enquiry_id=? ORDER BY h.id DESC',[enquiry.id]);
    const timeline=await recordTimeline(db,'enquiry',enquiry,notes,history,users);
    const artistScope=enquiryListScope({section:'artist-studio'});
    const [artistEnquiry]=await rows(db,`SELECT id FROM cms_enquiries WHERE id=? AND ${artistScope.where}`,[enquiry.id,...artistScope.params]);
    const inbox=artistEnquiry?'artist-studio':enquiry.partnership_form?'partnerships':'';
    const back=workflowReturn(req.query.return_to??(inbox?`/admin/enquiries?section=${inbox}`:undefined),'enquiry');
    const enquirySection=new URL(back,'http://local').searchParams.get('section');
    res.render('enquiry',{enquiry,attachmentAvailable:await enquiryAttachment(db,enquiry),notes,users,history,timeline,back,enquirySection,artistEnquiry:Boolean(artistEnquiry),returnTo:inbox||typeof req.query.return_to==='string'?back:'',followUp:followUpState(enquiry,'enquiry')});
  });
  app.post('/admin/enquiries/:id',manager,async(req,res)=>{
    ensure(statuses.includes(req.body.status),'Choose a valid status.');const note=text(req.body.note,4000,'Follow-up note');
    const connection=await db.getConnection();
    try{
      await connection.beginTransaction();
      const old=(await rows(connection,'SELECT * FROM cms_enquiries WHERE id=? FOR UPDATE',[req.params.id]))[0];ensure(old,'Enquiry not found.',404);
      const fields=workflowDetails(req.body,old),assigned=fields.assigned;
      if(assigned&&assigned!==old.assigned_to)ensure((await rows(connection,'SELECT id FROM cms_users WHERE id=? AND active=1 AND role IN ("admin","enquiry_manager")',[assigned])).length,'Choose an active enquiry manager.');
      ensure(req.body.status!=='assigned'||assigned,'Assign an internal user before selecting Assigned.');
      const changes=workflowChanges(old,fields);
      await rows(connection,'UPDATE cms_enquiries SET status=?,assigned_to=?,priority=?,tags=?,source=?,follow_up_at=?,next_action=? WHERE id=?',[req.body.status,assigned,fields.priority,fields.tags,fields.source,fields.followUp,fields.nextAction,req.params.id]);
      if(old.status!==req.body.status||Object.keys(changes).length)await rows(connection,'INSERT INTO cms_enquiry_history(enquiry_id,user_id,from_status,to_status,assigned_to,changes) VALUES(?,?,?,?,?,?)',[req.params.id,req.user.id,old.status,req.body.status,assigned,JSON.stringify(changes)]);
      if(note)await rows(connection,'UPDATE cms_enquiries SET updated_at=UTC_TIMESTAMP() WHERE id=?',[req.params.id]);
      if(note)await rows(connection,'INSERT INTO cms_enquiry_notes(enquiry_id,user_id,note) VALUES(?,?,?)',[req.params.id,req.user.id,note]);
      await audit(connection,req.user,'update','enquiry',req.params.id,workflowAuditDetails(old.status,req.body.status,changes,note));await connection.commit();
    }catch(error){await connection.rollback();throw error}finally{connection.release()}
    res.redirect(workflowRecordUrl('enquiry',req.params.id,req.body.return_to,true));
  });
  app.get('/admin/enquiries/:id/attachment',manager,async(req,res)=>{
    const e=(await rows(db,'SELECT id,attachment_filename,attachment_name FROM cms_enquiries WHERE id=?',[req.params.id]))[0];ensure(e?.attachment_filename,'Attachment not found.',404);
    const bytes=await enquiryAttachment(db,e,true);
    ensure(bytes,'This attachment is unavailable. Restore it from a backup or ask the sender to resend it.',404);
    await audit(db,req.user,'download_attachment','enquiry',req.params.id);
    res.set('Cache-Control','private, no-store').attachment(e.attachment_name||e.attachment_filename).type('application/octet-stream').send(bytes);
  });
  app.post('/admin/enquiries/:id/delete',admin,async(req,res)=>{
    await deletePersonalRecord(db,'enquiry',req.params.id,{user:req.user});
    res.redirect('/admin/enquiries?saved=1');
  });
  app.get('/admin/settings',admin,async(req,res)=>res.render('settings',{settings:await settings(db)}));
  app.get('/admin/email',admin,async(req,res)=>{
    const [deliveries,recentIndividual]=await Promise.all([
      rows(db,"SELECT id,receipt_key,recipient,status,attempts,available_at,created_at,sent_at,TIMESTAMPDIFF(SECOND,created_at,sent_at) AS handoff_seconds,last_error,provider_message_id FROM cms_email_outbox WHERE log_cleared_at IS NULL OR status IN ('pending','sending','failed') ORDER BY id DESC LIMIT 50"),
      rows(db,`SELECT status,TIMESTAMPDIFF(SECOND,created_at,sent_at) AS handoff_seconds FROM cms_email_outbox
        WHERE campaign_id IS NULL AND log_cleared_at IS NULL AND status<>'cancelled'
        AND created_at<=DATE_SUB(UTC_TIMESTAMP(),INTERVAL 15 SECOND) ORDER BY id DESC LIMIT 50`),
    ]);
    const withinTarget=recentIndividual.filter(mail=>mail.status==='sent'&&mail.handoff_seconds>=0&&mail.handoff_seconds<=15).length;
    res.render('email',{
      configuration:mailConfiguration(options.smtpEnvironment || process.env),check:req.session.mailCheck || null,cleared:req.query.cleared==='1',
      deliveries,handoff:{total:recentIndividual.length,withinTarget},
    });
  });
  const checkEmailConnection=supportRelay=>async(req,res)=>{
    ensure(!await rateLimited(db,`smtp-check:${req.user.id}`,5,60),'Wait a minute before checking the SMTP connection again.',429);
    const current=options.smtpEnvironment || process.env;
    const result=await verifyMailConnection(supportRelay?{...current,EMAIL_TRANSPORT:'relay'}:current,options.mailTransport);
    req.session.mailCheck={...result,label:supportRelay?'Support relay test':'Configured email service',at:new Date().toISOString()};await saveSession(req);
    await audit(db,req.user,'verify_connection',supportRelay?'support_relay':'email',result.ok?'ok':'failed');
    if(req.get('Accept')?.includes('application/json'))return res.json({redirect:'/admin/email'});
    res.redirect(303,'/admin/email');
  };
  app.post('/admin/email/verify',admin,checkEmailConnection(false));
  app.post('/admin/email/verify-relay',admin,checkEmailConnection(true));
  app.post('/admin/email/clear',admin,async(req,res)=>{
    ensure(req.body.confirm==='clear','Confirm clearing the email delivery log.');
    await clearAdminLog(db,req.user,'email_delivery');
    res.redirect(303,'/admin/email?cleared=1');
  });
  app.post('/admin/email/:id/retry',admin,async(req,res)=>{
    ensure(mailConfiguration(options.smtpEnvironment || process.env).enabled,'Enable email delivery before retrying confirmation emails.');
    const result=await rows(db,"UPDATE cms_email_outbox SET status='pending',attempts=0,available_at=UTC_TIMESTAMP(),last_error=NULL,claim_token=NULL WHERE id=? AND status='failed'",[req.params.id]);
    ensure(result.affectedRows,'Only failed confirmations can be retried. Sent or in-progress emails were not changed.');
    await audit(db,req.user,'retry','email_receipt',req.params.id);
    wakeMailWorker(db);
    wakeMailWorker(db,true);
    if(req.get('Accept')?.includes('application/json'))return res.json({redirect:'/admin/email'});
    res.redirect(303,'/admin/email');
  });
  app.post('/admin/settings',admin,async(req,res)=>{
    const b=req.body;const values={};
    for(const name of ['facebook','instagram','youtube','linkedin']){
      values[name]=text(b[name],500,name);
      if(values[name]){let parsed;try{parsed=new URL(values[name]);}catch{}ensure(parsed?.protocol==='https:',`Use a complete HTTPS URL for ${name}.`);const domains={facebook:['facebook.com','www.facebook.com'],instagram:['instagram.com','www.instagram.com'],youtube:['youtube.com','www.youtube.com','youtu.be'],linkedin:['linkedin.com','www.linkedin.com']}[name];ensure(domains.includes(parsed.hostname),`Choose an official ${name} profile URL.`);}
    }
    const publicTextFields={contact_email:254,contact_phone:40,contact_landline:40,contact_whatsapp:40,contact_website:500,contact_address:1000,contact_note:300,map_location:300,map_caption:300,footer_kicker:100,footer_title:100,footer_accent:100,footer_description:1000,footer_cta_label:60,footer_copyright:150,footer_social_label:60};
    for(const [name,max]of Object.entries(publicTextFields))if(Object.hasOwn(b,name))values[name]=text(b[name],max,name);
    if(values.contact_email)ensure(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.contact_email),'Enter a valid contact email address.');
    if(values.contact_phone)ensure(/^[+\d\s().-]+$/.test(values.contact_phone),'Use numbers and standard phone punctuation for the contact phone.');
    for(const name of ['contact_landline','contact_whatsapp'])if(values[name])ensure(/^\+?[\d\s().-]+$/.test(values[name])&&values[name].replace(/\D/g,'').length>=7&&values[name].replace(/\D/g,'').length<=15,`Enter a valid ${name==='contact_landline'?'landline':'WhatsApp'} number.`);
    if(values.contact_website){let url;try{url=new URL(values.contact_website);}catch{}ensure(url?.protocol==='https:'&&!url.username&&!url.password&&!/[\r\n]/.test(values.contact_website),'Enter a complete HTTPS website address without login details.');}
    values.script_submissions_enabled=b.script_submissions_enabled==='on';values.script_terms=text(b.script_terms,12000,'Submission terms');values.script_terms_version=text(b.script_terms_version,100,'Submission terms version');if(values.script_submissions_enabled)ensure(values.script_terms&&values.script_terms_version,'Publish approved submission terms and their version before enabling scripts.');
    values.enquiries_enabled=b.enquiries_enabled==='on';values.attachments_enabled=b.attachments_enabled==='on';
    values.privacy_notice=text(b.privacy_notice,4000,'Privacy notice');values.consent_version=text(b.consent_version,100,'Consent version');
    if(values.enquiries_enabled)ensure(values.privacy_notice && values.consent_version,'Add the approved privacy notice and its version before enabling enquiries.');
    const conn=await db.getConnection();try{await conn.beginTransaction();
      for(const [name,value] of Object.entries(values))await rows(conn,'INSERT INTO cms_settings(name,value) VALUES(?,?) ON DUPLICATE KEY UPDATE value=VALUES(value)',[name,JSON.stringify(value)]);
      await audit(conn,req.user,'update','settings','site');await conn.commit();
    }catch(error){await conn.rollback();throw error;}finally{conn.release();}
    res.redirect('/admin/settings?saved=1');
  });
  app.use(staffAccessRouter(db));
  app.use(accountDeletionRouter(db));
  app.get('/admin/users',admin,async(req,res)=>res.render('users',{staffRoles,permissionGuide,users:(await rows(db,'SELECT id,name,email,role,active,is_default_admin,module_access FROM cms_users ORDER BY id')).filter(account=>canManageModuleAccount(req.user,account))}));
  app.post('/admin/users',admin,async(req,res)=>{
    const b=req.body;const name=text(b.name,100,'Name',true),email=text(b.email,254,'Email',true).toLowerCase();ensure(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Enter a valid email.');ensure(['admin','editor','enquiry_manager'].includes(b.role),'Choose a valid role.');const password=text(b.password,200,'Password',true);ensure(password.length>=12,'Use a password of at least 12 characters.');
    const result=await rows(db,'INSERT INTO cms_users(name,email,role,password_hash,module_access) VALUES(?,?,?,?,?)',[name,email,b.role,await hashPassword(password),JSON.stringify(selectedModules(b,req.user))]);await audit(db,req.user,'create','user',result.insertId);res.redirect('/admin/users?saved=1');
  });
  app.get('/admin/profile',async(req,res)=>{
    const profile=(await rows(db,'SELECT name,email,role,active,created_at FROM cms_users WHERE id=?',[req.user.id]))[0];
    res.render('profile',{profile,title:'My profile | Kemsor CMS'});
  });
  app.get('/admin/password',(req,res)=>res.render('password'));
  app.post('/admin/password',async(req,res)=>{
    const old=(await rows(db,'SELECT password_hash FROM cms_users WHERE id=?',[req.user.id]))[0];ensure(await verifyPassword(text(req.body.current,200,'Current password',true),old.password_hash),'Current password is incorrect.');const next=text(req.body.password,200,'New password',true);ensure(next.length>=12,'Use a password of at least 12 characters.');
    ensure(next===req.body.confirm,'Passwords do not match.');
    await rows(db,'UPDATE cms_users SET password_hash=? WHERE id=?',[await hashPassword(next),req.user.id]);
    const id=req.user.id;await rows(db,"DELETE FROM cms_sessions WHERE JSON_EXTRACT(data,'$.userId')=?",[id]);await regenerate(req);req.session.userId=id;req.session.csrf=token();await saveSession(req);await audit(db,req.user,'change_password','user',id);res.redirect('/admin/profile?saved=1#password');
  });
  app.use(auditLogRouter(db));
  app.get('/api/csrf',async(req,res)=>{await saveSession(req);res.json({token:req.session.csrf});});
  app.use(studioChatRouter(db));
  app.get('/api/site',async(req,res)=>{
    const config=await settings(db);
    let cursor=null;if(req.query.cursor){try{ensure(typeof req.query.cursor==='string'&&req.query.cursor.length<700,'Invalid content cursor.');cursor=JSON.parse(Buffer.from(req.query.cursor,'base64url').toString());}catch{ensure(false,'Invalid content cursor.');}ensure(cursor&&Number.isSafeInteger(cursor.id)&&cursor.id>0&&Number.isSafeInteger(cursor.max)&&cursor.max>=cursor.id&&/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(cursor.time)&&/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(cursor.before),'Invalid content cursor.');}
    const snapshot=cursor?{max_id:cursor.max,publication_bound:cursor.before}:(await rows(db,'SELECT COALESCE(MAX(id),0) AS max_id,UTC_TIMESTAMP() AS publication_bound FROM cms_entries'))[0];
    const params=[snapshot.max_id,snapshot.publication_bound];if(cursor)params.push(cursor.time,cursor.time,cursor.id);
    const records=await rows(db,`SELECT e.id,e.type,e.title,e.slug,e.summary,e.body,e.metadata,e.published_at,e.updated_at,m.id AS media_id,m.alt AS image_alt FROM cms_entries e LEFT JOIN cms_media m ON m.id=e.image_id WHERE e.type NOT IN ("legal","blog","press_coverage") AND (e.type!='team' OR ${boardCondition}) AND e.status="published" AND e.published_at<=UTC_TIMESTAMP() AND e.id<=? AND e.published_at<=? ${cursor?'AND (e.published_at<? OR (e.published_at=? AND e.id<?))':''} ORDER BY e.published_at DESC,e.id DESC LIMIT 301`,params);
    const hasMore=records.length>300,entries=records.slice(0,300),last=entries.at(-1);
    const nextCursor=hasMore?Buffer.from(JSON.stringify({id:last.id,time:last.published_at,max:Number(snapshot.max_id),before:snapshot.publication_bound})).toString('base64url'):null;
    res.json({nextCursor,...await publicManagedContent(db),siteModules:await publishedSiteModules(db),entries:entries.map(e=>({...e,metadata:e.type==='production'?publicProductionMetadata(json(e.metadata)):json(e.metadata),image_url:e.media_id?`/media/${e.media_id}`:null})),settings:Object.fromEntries(['facebook','instagram','youtube','linkedin','contact_email','contact_phone','contact_landline','contact_whatsapp','contact_website','contact_address','contact_note','map_location','map_caption','footer_kicker','footer_title','footer_accent','footer_description','footer_cta_label','footer_copyright','footer_social_label','enquiries_enabled','attachments_enabled','privacy_notice','consent_version','script_submissions_enabled','script_terms','script_terms_version'].map(key=>[key,config[key]??null]))});
  });
  app.post(['/api/enquiries','/api/partnership-enquiries','/api/artist-studio-enquiries'],async(req,res)=>{
    const partnershipForm=req.path==='/api/partnership-enquiries',artistStudioForm=req.path==='/api/artist-studio-enquiries';
    const config=await settings(db);ensure(config.enquiries_enabled,'Enquiries are not enabled yet.',503);
    ensure(!req.body.website,'Please leave the website field empty.');
    ensure(!(await rateLimited(db,`enquiry:${req.ip}`,5,600)),'Too many enquiries. Try again in ten minutes.',429);
    const b=req.body,category=artistStudioForm?'creative':b.category;
    ensure(Object.hasOwn(categories,category),'Choose a valid enquiry category.');
    ensure(!partnershipForm||partnershipEnquiryCategories.includes(category),'Choose a valid partnership type.');
    const shootGoal=artistStudioForm?text(b.shoot_goal,100,'Shoot goal',true):'';
    ensure(!artistStudioForm||artistStudioShootGoals.includes(shootGoal),'Choose a valid shoot goal.');
    const name=text(b.name,100,'Name',true),email=text(b.email,254,'Email',true);ensure(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Enter a valid email.');
    const {contactPhone,whatsapp}=enquiryPhones(b);
    ensure(!artistStudioForm||contactPhone,'Enter your contact number.');
    const organisation=text(b.organisation,150,'Organisation'),subject=artistStudioForm?artistStudioEnquirySubject:text(b.subject,200,'Subject',true);
    let message=text(b.message,8000,'Message',true);
    const source=artistStudioForm?artistStudioEnquiryPath:partnershipForm?'/partner-with-us/':text(b.source,200,'Source')||'website';
    if(category==='copyright'){const evidence=text(b.evidence_url,1000,'Evidence URL',true);let parsed;try{parsed=new URL(evidence)}catch{}ensure(['http:','https:'].includes(parsed?.protocol),'Enter a valid evidence URL.');message+=`\n\nEvidence URL: ${evidence}`;}
    ensure(b.consent===true || b.consent==='true' || b.consent==='on','Accept the privacy notice to send your enquiry.');
    let filename=null,fileName=null,mime=null;const file=req.files?.attachment?.[0];
    if(file){ensure(config.attachments_enabled,'Attachments are not enabled.');let kind=imageKind(file);if(file.mimetype==='application/pdf' && file.buffer.subarray(0,5).toString()==='%PDF-')kind=['pdf','application/pdf'];ensure(kind,'Only PDF, PNG, JPEG or WebP attachments are allowed.');filename=await fileSave(file,kind[0]);fileName=path.basename(file.originalname).slice(0,255);mime=kind[1];}
    try{
      const reference=await saveWithReceipt(db,'enquiry',name,email,async connection=>{
        const result=await rows(connection,'INSERT INTO cms_enquiries(category,name,email,organisation,subject,message,contact_phone,whatsapp,consent_at,consent_version,attachment_filename,attachment_name,attachment_mime,source,partnership_form,artist_studio_form,shoot_goal) VALUES(?,?,?,?,?,?,?,?,UTC_TIMESTAMP(),?,?,?,?,?,?,?,?)',[category,name,email,organisation,subject,message,contactPhone,whatsapp,config.consent_version,filename,fileName,mime,source,partnershipForm,artistStudioForm,shootGoal]);
        if(file)await storeEnquiryAttachment(connection,result.insertId,file.buffer);
        return result;
      },{category,subject,contactPhone,whatsapp});
      res.status(201).json({reference,message:'Your enquiry has been recorded for the studio.'});
    }catch(error){if(filename)await unlink(path.join(root,'storage/uploads',filename)).catch(()=>{});throw error;}
  });
  app.use(siteModulesRouter(db));
  app.use(managedContentRouter(db));
  app.use(galleryRouter(db));
  app.use(operationsRouter(db));
  app.use(newsAlertsRouter(db));
  app.use(newsCampaignsRouter(db));
  app.use(kpiRouter(db));
  app.use(reportsRouter(db));
  app.use(bulkRouter(db));
  app.use(enquiryRepliesRouter(db,options.smtpEnvironment || process.env));
  app.use(careersRouter(db));
  app.use(epkAdminRouter(db));
  app.use(productionPeopleRouter(db));
  app.use(castingApplicationsRouter(db));
  app.use(castingCallsRouter(db));
  app.use(studioAwardsRouter(db));
  app.use(newsCoverageRouter(db,options.articlePreview));
  app.use(pressReviewsRouter(db,{mailEnv:options.smtpEnvironment||process.env,frontendDirectory:options.frontendDirectory,...options.pressReviews}));
  app.use(talentRouter(db,{imageKind}));
  app.use(websiteNotFound(options.frontendDirectory));
  app.use((req,res)=>res.status(404).render('error',{message:'Page not found.',status:404}));
  app.use((error,req,res,next)=>{
    if(res.headersSent)return next(error);
    const status=error.code==='ER_DUP_ENTRY'?422:error instanceof multer.MulterError?422:error.status || 500;
    const message=error.code==='ER_DUP_ENTRY'?'That email or content slug already exists.':error instanceof multer.MulterError?'The upload could not be accepted. Try again; photos are optimized automatically.':status===500?'The CMS could not complete this request. Please try again.':error.message;
    if(status===500)console.error('CMS request failed:',error);
    if(req.path.startsWith('/api/') || (req.path.startsWith('/admin/') && req.get('Accept')?.includes('application/json'))){
      const fields={...error.fields};
      const mappings=[[/This image could not/,'image'],[/contact email/i,'contact_email'],[/contact phone/i,'contact_phone'],[/^Title|^Title is/,'title'],[/^Name /,'name'],[/^Email |email address|valid email/i,'email'],[/^Summary/,'summary'],[/^Body/,'body'],[/slug|lowercase letters/i,'slug'],[/publishing status/i,'status'],[/valid page/i,'page'],[/selected image/i,'image_id'],[/banner description/i,'banner_alt'],[/banners|banner|content images/i,'image'],[/privacy notice.*version|approved privacy/i,'privacy_notice'],[/current password/i,'current'],[/password/i,'password']];
      const match=mappings.find(([pattern])=>pattern.test(message));if(match&&!Object.keys(fields).length)fields[match[1]]=message;
      if(error instanceof multer.MulterError)fields[error.field || (req.path==='/admin/news/save'?'image':'attachment')]=message;
      return res.status(status).json({error:message,fields,...(error.code==='CONTENT_CONFLICT'?{code:error.code,conflict:error.conflict}:{})});
    }
    res.status(status).render('error',{message,status,title:`Error ${status} — Kemsor CMS`,user:req.user||null,unreadCount:res.locals.unreadCount||0,csrf:res.locals.csrf||'',saved:false,adminBreadcrumbs:context=>adminBreadcrumbs(req.path,req.query,context),currentPath:req.path,currentType:'',notifications:[],websiteUrl:process.env.WEBSITE_URL || '/',types});
  });
  return app;
}
