import {rows,json,settings,audit} from './db.js';
import {queueTalentReceipt,wakeMailWorker} from './mail.js';
import {notifyMember} from './member-notifications.js';
import {rateLimited} from './security.js';
import departments from '../../shared/professional-roles.json' with {type:'json'};
import {filmDeskGoals,filmDeskMaterials,filmDeskRoles,filmDeskTools,filmDeskVisitorQuestions} from '../../shared/filmdesk.js';
import {mkdir,writeFile,unlink,copyFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
import {csvCell} from './reports.js';
import {registerFilmDeskGuestRoutes} from './filmdesk-guest.js';
const storage=new URL('../storage/uploads/',import.meta.url);
const fail=(ok,message,status=422)=>{if(!ok)throw Object.assign(new Error(message),{status});};
const text=(value,max=8000)=>{fail(value===undefined||typeof value==='string','Invalid field.');const result=(value||'').trim();fail(result.length<=max,`Use at most ${max} characters.`);return result;};
export const filmDeskDepartments=[...departments,{id:'performers',name:'Acting & performance',roles:[{name:'Actor'},{name:'Voice artist'},{name:'Acting student'}]}];
export function cleanFilmDeskSetup(value){
 if(value===undefined)return {};
 fail(value&&typeof value==='object'&&!Array.isArray(value),'Complete your FilmDesk setup.');
 const department=filmDeskDepartments.find(item=>item.name===value.department);
 const focusedRole=filmDeskRoles.some(item=>item.department===value.department&&item.role===value.professional_role);
 fail(focusedRole||department?.roles.some(role=>role.name===value.professional_role),'Choose a valid FilmDesk role.');
 const goal=filmDeskGoals.find(item=>item.id===value.objective);fail(goal,'Choose what you want to achieve.');
 fail(filmDeskMaterials.some(item=>item.id===value.material),'Choose your starting material.');
 fail(value.confirmed===true,'Confirm your goals, constraints and assumptions.');
 const answers={};for(const key of [...goal.questions.map(([key])=>key),'material_notes'])answers[key]=text(value.answers?.[key],3000);
 return {department:department.name,professional_role:text(value.professional_role,150),objective:goal.id,material:value.material,answers,constraints:text(value.constraints,3000),assumptions:text(value.assumptions,3000),confirmed:true};
}
const publicProject=project=>{const {script_filename,...rest}=project;return {...rest,plan:json(project.plan),onboarding:project.onboarding?json(project.onboarding):{}};};
const checkRevision=(project,body,required=false)=>{if(required||body.revision!==undefined)fail(Number(body.revision)===project.revision,'This workspace changed in another tab. Reload before saving or sharing.',409);};

function visitorAttachmentName(file,imageKind){
 if(!file)return null;
 const extension=path.extname(file.originalname).toLowerCase();
 const image=imageKind(file)?.[0];
 const validDocument=(extension==='.pdf'&&file.buffer.subarray(0,5).toString()==='%PDF-')
  ||(extension==='.docx'&&file.buffer.subarray(0,4).equals(Buffer.from([0x50,0x4b,0x03,0x04])));
 const validImage=(extension==='.png'&&image==='png')||(['.jpg','.jpeg'].includes(extension)&&image==='jpg');
 fail(file.size>0&&file.size<=5*1024*1024&&(validDocument||validImage),'Attach a PDF, DOCX, JPG or PNG up to 5 MB.');
 return path.basename(file.originalname);
}

async function createVisitorPlan(db,req,res,imageKind){
 const body=req.body??{};
 const role=filmDeskRoles.find(item=>item.role===body.role);
 const goal=filmDeskGoals.find(item=>item.id===body.goal);
 const material=filmDeskMaterials.find(item=>item.id===body.material);
 fail(role&&goal&&material,'Choose a role, goal and starting material.');
 const title=text(body.title,200),brief=text(body.brief,3000),followUp=text(body.followUp,3000);
 fail(title&&brief,'Enter your project title and brief.');
 const name=text(body.name,100),email=text(body.email,254).toLowerCase();
 const organisation=text(body.organisation,150);
 const rawPhone=text(body.phone,30),phone=rawPhone.replace(/[ ()-]/g,'');
 fail(name&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Enter your name and a valid email address.');
 fail(/^\+[1-9]\d{6,14}$/.test(phone),'Enter a phone number with its country code.');
 fail(body.consent===true||(req.is('multipart/form-data')&&body.consent==='true'),'Confirm that Kemsor may save your contact details for this request.');
 const links=['social','additionalSocial','portfolio'].map(key=>text(body[key],500)).filter(Boolean);
 for(const link of links){
  const url=URL.canParse(link)?new URL(link):null;
  fail(url&&['https:','http:'].includes(url.protocol)&&!url.username&&!url.password,'Enter full profile links beginning with https:// or http://.');
 }
 fail(!await rateLimited(db,`filmdesk-visitor:${req.ip}`,5,600),'Too many requests. Try again in ten minutes.',429);
 const attachment=visitorAttachmentName(req.files?.attachment?.[0],imageKind);
 const roleLabel=role.label||role.role;
 const message=[`Professional role: ${roleLabel}`,...links.map(link=>`Profile or portfolio: ${link}`)].join('\n');
 const actions=goal.tools.map(key=>{
  const [,label,guidance]=filmDeskTools.find(tool=>tool[0]===key);
  return {label,guidance};
 });
 await rows(db,'INSERT INTO cms_enquiries(category,name,email,organisation,subject,message,contact_phone,consent_at,consent_version,source) VALUES(?,?,?,?,?,?,?,UTC_TIMESTAMP(),?,?)',
  ['creative',name,email,organisation,'FilmDesk visitor plan',message,phone,'filmdesk-contact-v1','/filmdesk/']);
 return res.set('Cache-Control','no-store').status(201).json({
  plan:{title,brief,followUp,attachment,questions:filmDeskVisitorQuestions[goal.id],role:roleLabel,goal:goal.label,material:material.label,actions}
 });
}

export function registerFilmDeskRoutes(router,db,{member,administrator,imageKind}){
 router.post('/api/production/visitor-plan',(req,res)=>createVisitorPlan(db,req,res,imageKind));
 const transaction=async(req,work)=>{const conn=await db.getConnection();try{await conn.beginTransaction();fail((await rows(conn,"SELECT id FROM talent_accounts WHERE id=? AND status!='suspended' FOR UPDATE",[req.member.id])).length,'Sign in to continue.',401);const p=(await rows(conn,'SELECT * FROM production_projects WHERE id=? AND account_id=? FOR UPDATE',[req.params.id,req.member.id]))[0];fail(p,'Project not found.',404);const result=await work(conn,p);await conn.commit();return result;}catch(error){await conn.rollback();throw error;}finally{conn.release();}};
 router.get('/api/production/config',member,(_req,res)=>res.json({departments:filmDeskDepartments,assistanceAvailable:false,imdbAvailable:false}));
 router.get('/api/production/projects',member,async(req,res)=>res.json({projects:await rows(db,'SELECT id,title,budget,currency,language,timeline,revision,reviewed_revision,updated_at FROM production_projects WHERE account_id=? ORDER BY id DESC',[req.member.id])}));
 router.get('/api/production/projects/:id',member,async(req,res)=>{const p=(await rows(db,'SELECT * FROM production_projects WHERE id=? AND account_id=?',[req.params.id,req.member.id]))[0];fail(p,'Project not found.',404);const submissions=await rows(db,'SELECT id,project_revision,status,studio_note,created_at,updated_at FROM filmdesk_submissions WHERE project_id=? AND account_id=? ORDER BY id DESC',[p.id,req.member.id]);res.json({project:publicProject(p),submissions,analysisAvailable:false,assistanceAvailable:false,imdbAvailable:false});});
 router.post('/api/production/projects',member,async(req,res)=>{
  fail(!(await rateLimited(db,`production-create:${req.member.id}`,20,3600)),'Too many projects. Try later.',429);
  const b=req.body,title=text(b.title,200);fail(title,'Project title is required.');const budget=Number(b.budget||0);fail(Number.isFinite(budget)&&budget>=0&&budget<=999999999999,'Enter a valid budget.');const currency=text(b.currency,3)||'INR';fail(/^[A-Z]{3}$/.test(currency),'Choose a 3-letter currency.');fail(!text(b.script_text,60000),'Create the workspace first, then attach material privately.');
  const onboarding=cleanFilmDeskSetup(b.onboarding),plan=Object.fromEntries(filmDeskTools.map(([key])=>[key,'']));
  const conn=await db.getConnection();try{await conn.beginTransaction();fail((await rows(conn,"SELECT id FROM talent_accounts WHERE id=? AND status!='suspended' FOR UPDATE",[req.member.id])).length,'Sign in to continue.',401);const r=await rows(conn,'INSERT INTO production_projects(account_id,title,budget,currency,language,timeline,goals,plan,onboarding) VALUES(?,?,?,?,?,?,?,?,?)',[req.member.id,title,budget,currency,text(b.language,100),text(b.timeline,500),text(b.goals,3000),JSON.stringify(plan),JSON.stringify(onboarding)]);await conn.commit();res.status(201).json({id:r.insertId,revision:1});}catch(e){await conn.rollback();throw e;}finally{conn.release();}
 });
 router.post('/api/production/projects/:id/plan',member,async(req,res)=>{const revision=await transaction(req,async(conn,p)=>{checkRevision(p,req.body);const previous=json(p.plan),plan={};for(const [key]of filmDeskTools)plan[key]=req.body[key]===undefined?(previous[key]||''):text(req.body[key]);await rows(conn,'UPDATE production_projects SET plan=?,revision=revision+1,reviewed_revision=NULL,reviewed_at=NULL WHERE id=?',[JSON.stringify(plan),p.id]);return p.revision+1;});res.json({ok:true,revision});});
 router.post('/api/production/projects/:id/setup',member,async(req,res)=>{const setup=cleanFilmDeskSetup(req.body.onboarding);const revision=await transaction(req,async(conn,p)=>{checkRevision(p,req.body,true);const title=req.body.title===undefined?p.title:text(req.body.title,200);fail(title,'Workspace title is required.');const budget=req.body.budget===undefined?Number(p.budget):Number(req.body.budget||0);fail(Number.isFinite(budget)&&budget>=0&&budget<=999999999999,'Enter a valid budget.');const currency=req.body.currency===undefined?p.currency:text(req.body.currency,3);fail(/^[A-Z]{3}$/.test(currency),'Choose a 3-letter currency.');await rows(conn,'UPDATE production_projects SET title=?,budget=?,currency=?,language=?,timeline=?,onboarding=?,revision=revision+1,reviewed_revision=NULL,reviewed_at=NULL WHERE id=?',[title,budget,currency,req.body.language===undefined?p.language:text(req.body.language,100),req.body.timeline===undefined?p.timeline:text(req.body.timeline,500),JSON.stringify(setup),p.id]);return p.revision+1;});res.json({ok:true,revision});});
 router.post('/api/production/projects/:id/review',member,async(req,res)=>{await transaction(req,async(conn,p)=>{checkRevision(p,req.body,true);fail(req.body.approved===true,'Confirm that you reviewed this version.');fail(Object.values(json(p.plan)).some(value=>typeof value==='string'&&value.trim()),'Add a working plan before approving.');await rows(conn,'UPDATE production_projects SET reviewed_revision=revision,reviewed_at=UTC_TIMESTAMP() WHERE id=?',[p.id]);});res.json({ok:true});});
 router.get('/api/production/projects/:id/export',member,async(req,res)=>{const p=(await rows(db,'SELECT * FROM production_projects WHERE id=? AND account_id=?',[req.params.id,req.member.id]))[0];fail(p,'Project not found.',404);fail(p.reviewed_revision===p.revision,'Review and approve the saved version before exporting.',409);const setup=p.onboarding?json(p.onboarding):{},plan=json(p.plan);const lines=[['FilmDesk workspace',p.title],['Version',p.revision],['Department',setup.department||''],['Professional role',setup.professional_role||''],['Goal',filmDeskGoals.find(g=>g.id===setup.objective)?.label||p.goals],['Material',filmDeskMaterials.find(m=>m.id===setup.material)?.label||''],['Constraints',setup.constraints||''],['Assumptions',setup.assumptions||''],...Object.entries(setup.answers||{}),['Budget',Number(p.budget)>0?`${p.currency} ${p.budget}`:'Not provided'],['Schedule',p.timeline],...filmDeskTools.map(([key,label])=>[label,plan[key]||''])];res.set({'Cache-Control':'no-store','Content-Disposition':`attachment; filename="filmdesk-project-${p.id}-v${p.revision}.csv"`}).type('text/csv').send('\uFEFF'+lines.map(line=>line.map(csvCell).join(',')).join('\r\n'));});
 router.post('/api/production/projects/:id/script',member,async(req,res)=>{
  const privateUpload=req.body.private_upload_consent==='true';if(!privateUpload){const config=await settings(db);fail(config.script_submissions_enabled&&config.script_terms&&config.script_terms_version,'Script uploads are not open until studio-approved submission terms are published.',503);fail(req.body.terms_accepted==='true','Accept the studio submission terms before uploading a script.');}
  const file=req.files?.attachment?.[0];fail(file,'Choose a PDF, DOCX or text document.');const ext=path.extname(file.originalname).toLowerCase();fail((ext==='.pdf'&&file.buffer.subarray(0,5).toString()==='%PDF-')||(ext==='.docx'&&file.buffer.subarray(0,2).toString()==='PK')||(ext==='.txt'&&!file.buffer.includes(0)),'Choose a valid PDF, DOCX or text file.');fail(file.size<=5*1024*1024,'Choose a file up to 5 MB.');
  const filename=`${randomUUID()}${ext}`;await mkdir(storage,{recursive:true});await writeFile(new URL(filename,storage),file.buffer,{mode:0o600});let old;
  try{const revision=await transaction(req,async(conn,p)=>{checkRevision(p,req.body,privateUpload);old=p.script_filename;await rows(conn,'UPDATE production_projects SET script_filename=?,script_name=?,script_text=?,revision=revision+1,reviewed_revision=NULL,reviewed_at=NULL WHERE id=?',[filename,path.basename(file.originalname).slice(0,255),ext==='.txt'?file.buffer.toString('utf8').slice(0,60000):null,p.id]);return p.revision+1;});if(old)await unlink(new URL(old,storage)).catch(()=>{});res.json({ok:true,revision});}catch(e){await unlink(new URL(filename,storage)).catch(()=>{});throw e;}
 });
 router.get('/api/production/projects/:id/script',member,async(req,res)=>{const p=(await rows(db,'SELECT script_filename,script_name FROM production_projects WHERE id=? AND account_id=?',[req.params.id,req.member.id]))[0];fail(p?.script_filename,'Document not found.',404);res.set('Cache-Control','no-store').download(path.join(storage.pathname,p.script_filename),p.script_name);});
 router.post('/api/production/projects/:id/submit',member,async(req,res)=>{
  fail(req.body.share_confirmed===true,'Confirm the material you want to share.');
  const config=await settings(db);fail(config.script_submissions_enabled&&config.script_terms&&config.script_terms_version,'Studio submissions are not open until approved submission terms are published.',503);fail(req.body.terms_accepted===true&&req.body.terms_version===config.script_terms_version,'Review and accept the current studio submission terms.');
  fail(Array.isArray(req.body.sections)&&req.body.sections.length<=filmDeskTools.length&&req.body.sections.every(key=>filmDeskTools.some(([id])=>id===key)),'Choose valid workspace sections.');const selected=[...new Set(req.body.sections)];fail(selected.length>0||req.body.include_script===true,'Choose material to share.');let copied;
  try{const id=await transaction(req,async(conn,p)=>{checkRevision(p,req.body,true);fail(p.reviewed_revision===p.revision,'Review and approve this saved version before submitting.',409);fail(!(await rows(conn,'SELECT id FROM filmdesk_submissions WHERE project_id=? AND project_revision=?',[p.id,p.revision])).length,'This version was already submitted.',409);const plan=json(p.plan);fail(selected.every(key=>typeof plan[key]==='string'&&plan[key].trim()),'Only sections containing reviewed material can be shared.');
   let scriptName=null;if(req.body.include_script===true){fail(p.script_filename,'No document is attached.');copied=`${randomUUID()}${path.extname(p.script_filename)}`;await copyFile(new URL(p.script_filename,storage),new URL(copied,storage));scriptName=p.script_name;}
   const snapshot={title:p.title,revision:p.revision,plan:Object.fromEntries(selected.map(key=>[key,plan[key]]))};
   const result=await rows(conn,'INSERT INTO filmdesk_submissions(project_id,account_id,project_revision,title,snapshot,script_filename,script_name,terms_version,terms_text) VALUES(?,?,?,?,?,?,?,?,?)',[p.id,req.member.id,p.revision,p.title,JSON.stringify(snapshot),copied||null,scriptName,config.script_terms_version,config.script_terms]);
   await notifyMember(conn,req.member.id,'FilmDesk submission received',p.title,`/filmdesk/?project=${p.id}#submission-${result.insertId}`,{filmdeskSubmissionId:result.insertId});
   await queueTalentReceipt(conn,req.member,{reference:`FD-${result.insertId}`,subject:'We received your FilmDesk submission',message:'Kemsor Studios has received the material you chose to share. Sign in to FilmDesk to follow its review status.'});
   return result.insertId;
  });wakeMailWorker(db);res.status(201).json({id,reference:`FD-${id}`,status:'received'});}catch(e){if(copied)await unlink(new URL(copied,storage)).catch(()=>{});throw e;}
 });
 registerFilmDeskGuestRoutes(router,db,{administrator,imageKind});
 router.get(['/admin/filmdesk','/admin/talent/projects'],administrator,async(req,res)=>{const submissions=await rows(db,`SELECT s.id,s.title,s.project_revision,s.status,s.created_at,
  COALESCE(a.name,JSON_UNQUOTE(JSON_EXTRACT(s.snapshot,'$.guest.name'))) AS name
  FROM filmdesk_submissions s LEFT JOIN talent_accounts a ON a.id=s.account_id ORDER BY s.id DESC LIMIT 200`);res.render('filmdesk-submissions',{submissions,submission:null,tools:filmDeskTools});});
 router.get('/admin/filmdesk/:id',administrator,async(req,res)=>{const submission=(await rows(db,'SELECT s.*,a.name,a.email FROM filmdesk_submissions s LEFT JOIN talent_accounts a ON a.id=s.account_id WHERE s.id=?',[req.params.id]))[0];fail(submission,'Submission not found.',404);submission.snapshot=json(submission.snapshot);res.render('filmdesk-submissions',{submissions:[],submission,tools:filmDeskTools});});
 router.get('/admin/filmdesk/:id/document',administrator,async(req,res)=>{const record=(await rows(db,'SELECT script_filename,script_name FROM filmdesk_submissions WHERE id=?',[req.params.id]))[0];fail(record?.script_filename,'Shared document not found.',404);res.set('Cache-Control','no-store').download(path.join(storage.pathname,record.script_filename),record.script_name);});
 router.post('/admin/filmdesk/:id',administrator,async(req,res)=>{
  const {status}=req.body;
  const titles={received:'FilmDesk submission received',reviewing:'FilmDesk submission under review',responded:'Studio responded to your FilmDesk submission',closed:'FilmDesk submission closed'};
  fail(typeof status==='string'&&Object.hasOwn(titles,status),'Choose a valid review status.');
  const note=text(req.body.studio_note,3000);
  const connection=await db.getConnection();
  try{
   await connection.beginTransaction();
   const [submission]=await rows(connection,'SELECT id,account_id,project_id,title,status,studio_note FROM filmdesk_submissions WHERE id=? FOR UPDATE',[req.params.id]);
   fail(submission,'Submission not found.',404);
   await rows(connection,'UPDATE filmdesk_submissions SET status=?,studio_note=? WHERE id=?',[status,note,submission.id]);
   if(submission.account_id&&submission.project_id&&(status!==submission.status||note!==(submission.studio_note||''))){
    const title=status===submission.status?'Studio updated your FilmDesk submission':titles[status];
    await notifyMember(connection,submission.account_id,title,submission.title,`/filmdesk/?project=${submission.project_id}#submission-${submission.id}`,{filmdeskSubmissionId:submission.id});
   }
   await audit(connection,req.user,'review','filmdesk_submission',submission.id,{changes:[{field:'Status',before:submission.status,after:status}]});
   await connection.commit();
  }catch(error){await connection.rollback();throw error;}finally{connection.release();}
  res.redirect(`/admin/filmdesk/${Number(req.params.id)}?saved=1`);
 });
}
