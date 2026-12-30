import { rows, settings } from './db.js';
import { canEdit, canEnquire } from './security.js';
import {hasModule} from './admin-modules.js';
import {followUpStatuses} from './enquiry-options.js';
import {dashboardShortcuts,activityTarget,describeActivity,dashboardActivityScope,dashboardTime,contentListTypes,contentActivityLocation} from './dashboard-presentation.js';
export const notificationCategories=user=>({
  ...(canEnquire(user)?{enquiry:'Studio enquiries',application:'Career applications'}:{}),
  ...(hasModule(user,'casting_applications')?{casting:'Casting applications'}:{}),
  ...(hasModule(user,'talent_enquiries')?{talent_enquiry:'Talent enquiries'}:{}),
  ...(hasModule(user,'filmdesk')?{script_submission:'Private script submissions'}:{}),
  ...(canEdit(user)?{draft:'Drafts and publishing'}:{}),
  ...(user.role==='admin'?{talent:'New user registrations',setup:'Site setup reminders'}:{}),
});
export async function notificationPreferences(db,user){const stored=await rows(db,'SELECT category,enabled FROM cms_notification_preferences WHERE user_id=?',[user.id]);return Object.entries(notificationCategories(user)).map(([key,label])=>({key,label,enabled:stored.find(item=>item.category===key)?.enabled!==0}));}
export async function notifications(db,user,{includeMuted=false}={}) {
  const items=[];
  const categories=notificationCategories(user);
  if(canEnquire(user)){
    const enquiries=await rows(db,'SELECT id,subject,updated_at FROM cms_enquiries WHERE status="new" ORDER BY id DESC LIMIT 20');
    const applications=await rows(db,'SELECT id,name,career_title,updated_at FROM career_applications WHERE status="new" ORDER BY id DESC LIMIT 20');
    for(const a of applications)items.push({key:`application:${a.id}`,tone:'amber',title:'New career application',text:`${a.name} · ${a.career_title}`,href:`/admin/applications/${a.id}`,date:a.updated_at});
    for(const e of enquiries)items.push({key:`enquiry:${e.id}`,tone:'coral',title:'New studio enquiry',text:e.subject,href:`/admin/enquiries/${e.id}`,date:e.updated_at});
  }
  if(categories.casting){
    const applications=await rows(db,"SELECT id,call_title,role_name,updated_at FROM casting_applications WHERE status='submitted' ORDER BY updated_at DESC,id DESC LIMIT 20");
    for(const a of applications)items.push({key:`casting:${a.id}`,tone:'amber',title:'New casting application',text:`${a.call_title} · ${a.role_name}`,href:`/admin/casting-applications/${a.id}`,date:a.updated_at});
  }
  if(categories.talent_enquiry){
    const enquiries=await rows(db,"SELECT id,project,created_at FROM talent_enquiries WHERE status='new' ORDER BY id DESC LIMIT 20");
    for(const e of enquiries)items.push({key:`talent_enquiry:${e.id}`,tone:'coral',title:'New talent enquiry',text:e.project,href:`/admin/talent/enquiries#talent-enquiry-${e.id}`,date:e.created_at});
  }
  if(categories.script_submission){
    const submissions=await rows(db,`SELECT id,title,updated_at FROM filmdesk_submissions
      WHERE status='received' AND project_id IS NULL AND account_id IS NULL
      ORDER BY id DESC LIMIT 20`);
    for(const s of submissions)items.push({key:`script_submission:${s.id}`,tone:'amber',title:'New private script submission',text:s.title,href:`/admin/filmdesk/${s.id}`,date:s.updated_at});
  }
  if(canEdit(user)){
    const drafts=await rows(db,`SELECT id,title,updated_at FROM cms_entries WHERE ${contentListTypes} AND status='draft' ORDER BY updated_at DESC,id DESC LIMIT 10`);
    for(const d of drafts)items.push({key:`draft:${d.id}:${d.updated_at.replace(/\D/g,'')}`,tone:'violet',title:'Draft awaiting publication',text:d.title,href:`/admin/content/${d.id}`,date:d.updated_at});
  }
  if(user.role==='admin'){
    const pending=await rows(db,"SELECT id,name,updated_at FROM talent_accounts WHERE status='pending' ORDER BY updated_at DESC LIMIT 20");
    for(const a of pending)items.push({key:`talent:${a.id}:${a.updated_at.replace(/\D/g,'')}`,tone:'violet',title:'New user registration',text:a.name,href:`/admin/talent/${a.id}`,date:a.updated_at});
    const config=await settings(db);
    if(!config.enquiries_enabled)items.push({key:'setup:enquiries',tone:'amber',title:'Enquiry form is switched off',text:'Add the approved privacy notice and enable submissions when ready.',href:'/admin/settings#setup-enquiries',date:null});
    if(!config.facebook || !config.instagram || !config.youtube || !config.linkedin)items.push({key:'setup:socials',tone:'mint',title:'Connect the studio’s social profiles',text:'Complete Facebook, Instagram, YouTube and LinkedIn links.',href:'/admin/settings#setup-socials',date:null});
  }
  // Keep snapshots independently of current tasks and notification preferences.
  const conn=await db.getConnection();
  try{
    await conn.beginTransaction();await rows(conn,'SELECT id FROM cms_users WHERE id=? FOR UPDATE',[user.id]);
    // A reminder can reopen with the same key. Compare before clearing active flags.
    const previous=items.length?await rows(conn,`SELECT h.notification_key,h.active,h.event_date,h.text,h.seen_at,r.read_at
      FROM cms_notification_history h LEFT JOIN cms_notification_reads r
      ON r.user_id=h.user_id AND r.notification_key=h.notification_key
      WHERE h.user_id=? AND h.notification_key IN (${items.map(()=>"?").join(",")})`,[user.id,...items.map(item=>item.key)]):[];
    const byKey=new Map(previous.map(record=>[record.notification_key,record]));
    for(const item of items){
      const old=byKey.get(item.key);
      if(old&&(!old.active||old.text!==item.text||item.date>old.event_date)){
        if(old.seen_at)await rows(conn,'UPDATE cms_notification_history SET seen_at=NULL WHERE user_id=? AND notification_key=?',[user.id,item.key]);
        if(old.read_at&&(!old.active||old.text!==item.text||item.date>old.read_at))
        await rows(conn,'DELETE FROM cms_notification_reads WHERE user_id=? AND notification_key=?',[user.id,item.key]);
      }
    }
    await rows(conn,'UPDATE cms_notification_history SET active=0 WHERE user_id=?',[user.id]);
    for(const item of items){const category=item.key.split(':')[0],source=Number(item.key.split(':')[1]);
      await rows(conn,'INSERT INTO cms_notification_history(user_id,notification_key,category,source_id,tone,title,text,href,event_date,active) VALUES(?,?,?,?,?,?,?,?,?,1) ON DUPLICATE KEY UPDATE active=1,event_date=VALUES(event_date),title=VALUES(title),text=VALUES(text),href=VALUES(href)',[user.id,item.key,category,Number.isSafeInteger(source)&&source>0?source:null,item.tone,item.title,item.text,item.href,item.date]);
    }
    await conn.commit();
  }catch(error){await conn.rollback();throw error;}finally{conn.release();}
  const preferences=await notificationPreferences(db,user),allowed=new Set(preferences.filter(item=>includeMuted||item.enabled).map(item=>item.key));
  const read=await rows(db,'SELECT notification_key FROM cms_notification_reads WHERE user_id=?',[user.id]);const keys=new Set(read.map(r=>r.notification_key));
  const history=await rows(db,'SELECT * FROM cms_notification_history WHERE user_id=? ORDER BY active DESC,COALESCE(event_date,first_seen_at) DESC LIMIT 200',[user.id]);
  return history.filter(item=>allowed.has(item.category)).map(item=>({key:item.notification_key,tone:item.tone,title:item.title,text:item.text,href:item.href,date:item.event_date||item.first_seen_at,seen:Boolean(item.seen_at),active:Boolean(item.active),read:keys.has(item.notification_key)||!item.active})).sort((a,b)=>Number(a.read)-Number(b.read)||String(b.date||'').localeCompare(String(a.date||'')));

}
export async function dashboard(db,user){
  const publishing=canEdit(user),inbox=canEnquire(user);
  const counts=publishing ? await rows(db,`SELECT type,status,COUNT(*) AS total FROM cms_entries WHERE ${contentListTypes} GROUP BY type,status`) : [];
  const enquiryCounts=inbox ? await rows(db,'SELECT status,COUNT(*) AS total FROM cms_enquiries GROUP BY status') : [];
  const applicationCounts=inbox?await rows(db,'SELECT status,COUNT(*) AS total FROM career_applications GROUP BY status'):[];
  const totalFor=(list,status)=>list.filter(r=>r.status===status).reduce((n,r)=>n+Number(r.total),0);
  const metrics=[];
  if(publishing){metrics.push({label:'Published stories & content',value:totalFor(counts,'published'),hint:'Published records',href:'/admin/content?type=all&status=published',tone:'violet',icon:'news'},{label:'Saved drafts',value:totalFor(counts,'draft'),hint:'Drafts across all content types',emptyHint:'No saved drafts to review.',href:'/admin/content?type=all&status=draft',tone:'amber',icon:'blog'});}
  if(inbox){metrics.push({label:'New enquiries',value:totalFor(enquiryCounts,'new'),hint:'Ready for a first response',href:'/admin/enquiries?section=all&status=new',tone:'coral',icon:'enquiries'},{label:'Follow-ups in progress',value:followUpStatuses.reduce((total,status)=>total+totalFor(enquiryCounts,status),0),hint:'Keep the conversation moving',href:'/admin/enquiries?section=all&status=follow_up',tone:'mint',icon:'followup'});}
  if(inbox)metrics.push({label:'New career applications',value:totalFor(applicationCounts,'new'),hint:'Review candidates and respond',href:'/admin/applications?status=new',tone:'coral',icon:'career'});
  const registrations=user.role==='admin'?await rows(db,'SELECT status,COUNT(*) AS total FROM talent_accounts GROUP BY status'):[];
  const recentRegistrations=user.role==='admin'?await rows(db,'SELECT id,name,role,specialty,status,created_at FROM talent_accounts ORDER BY id DESC LIMIT 5'):[];
  if(user.role==='admin')metrics.push({label:'All registrations',value:registrations.reduce((n,r)=>n+Number(r.total),0),hint:'Artists, crew and film professionals',href:'/admin/talent',tone:'violet',icon:'team'},{label:'Profiles awaiting review',value:totalFor(registrations,'pending'),hint:'Check contact details and approve',href:'/admin/talent?status=pending',tone:'amber',icon:'review'});
  const recentContent=publishing ? (await rows(db,`SELECT e.id,e.type,e.title,e.status,e.metadata,e.updated_at,u.name AS editor FROM cms_entries e LEFT JOIN cms_users u ON u.id=e.updated_by WHERE ${contentListTypes} AND e.status<>'archived' ORDER BY e.updated_at DESC,e.id DESC LIMIT 6`))
    .map(entry=>({...entry,time:dashboardTime(entry.updated_at),location:contentActivityLocation(entry)})) : [];
  const recentEnquiries=inbox ? await rows(db,'SELECT id,subject,name,category,status,created_at FROM cms_enquiries ORDER BY id DESC LIMIT 5') : [];
  const activityScope=dashboardActivityScope();
  const activityRows=await rows(db,`SELECT a.*,u.name FROM cms_audit a LEFT JOIN cms_users u ON u.id=a.user_id
    WHERE (?='admin' OR a.user_id=?) AND ${activityScope} ORDER BY a.created_at DESC,a.id DESC LIMIT 8`,[user.role,user.id]);
  const activity=await Promise.all(activityRows.map(async event=>{
    const target=activityTarget(event,user);
    const record=target.query?(await rows(db,target.query,[target.id]))[0]:null;
    return target.query&&!record?null:describeActivity(event,user,target,record);
  }));
  const priorities=['New enquiries','New career applications','Profiles awaiting review','Saved drafts'];
  const attentionTasks=priorities.map(label=>metrics.find(metric=>metric.label===label)).filter(Boolean);
  metrics.sort((a,b)=>(priorities.includes(a.label)?priorities.indexOf(a.label):100)-(priorities.includes(b.label)?priorities.indexOf(b.label):100));
  const attentionTotal=attentionTasks.reduce((total,item)=>total+item.value,0);
  const nextTask=attentionTasks.find(item=>item.value>0)||null;
  const shortcuts=dashboardShortcuts(user);
  const localDay="DATE(DATE_ADD(a.created_at,INTERVAL 330 MINUTE))";
  const weekly=await rows(db,`SELECT ${localDay} AS day,COUNT(*) AS total FROM cms_audit a
    WHERE a.created_at>=DATE_SUB(DATE(DATE_ADD(UTC_TIMESTAMP(),INTERVAL 330 MINUTE))-INTERVAL 6 DAY,INTERVAL 330 MINUTE)
    AND (?='admin' OR a.user_id=?) AND ${activityScope} GROUP BY ${localDay}`,[user.role,user.id]);
  const days=await rows(db,'SELECT DATE(DATE_ADD(UTC_TIMESTAMP(),INTERVAL 330 MINUTE)) AS today');
  const today=new Date(`${days[0].today}T00:00:00Z`);
  const series=Array.from({length:7},(_,i)=>{const date=new Date(today);date.setUTCDate(date.getUTCDate()-6+i);const iso=date.toISOString().slice(0,10);return {label:date.toLocaleDateString('en-IN',{weekday:'short',timeZone:'UTC'}),total:Number(weekly.find(r=>r.day===iso)?.total || 0)};});
  const media=publishing ? Number((await rows(db,'SELECT COUNT(*) AS total FROM cms_media'))[0].total) : 0;
  return {attentionTasks,attentionTotal,nextTask,shortcuts,recentRegistrations,publishing,inbox,counts,enquiryCounts,metrics,recentContent,recentEnquiries,activity:activity.filter(Boolean),series,media,weeklyTotal:series.reduce((n,d)=>n+d.total,0)};
}
