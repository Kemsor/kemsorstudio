import {canEdit,canEnquire} from './security.js';
import {hasModule} from './admin-modules.js';
import {json} from './db.js';
import {pageInfo} from '../../rain-temp/src/pageInfo.js';
import {siteModuleActivity} from './site-modules.js';
import {categories} from './enquiry-options.js';

export function dashboardShortcuts(user){
 if(user.role==='admin')return [
  ['Review new enquiries','enquiries','/admin/enquiries?section=all&status=new'],
  ['Review pending profiles','review','/admin/talent?status=pending'],
  ['Review career applications','career','/admin/applications?status=new'],
  ['Add a news post','news','/admin/content/new?type=news',true],
  ['Upload media','media','/admin/media'],
 ];
 if(canEdit(user))return [
  ['Manage news posts','news','/admin/content?type=news'],
  ['Review drafts','review','/admin/content?type=all&status=draft'],
  ['Add a news post','news','/admin/content/new?type=news',true],
  ['Upload media','media','/admin/media'],
 ];
 return canEnquire(user)?[
  ['Review new enquiries','enquiries','/admin/enquiries?section=all&status=new'],
  ['Continue follow-ups','followup','/admin/enquiries?section=all&status=follow_up'],
  ['Review career applications','career','/admin/applications?status=new'],
 ]:[];
}

// The same scope is used by the All content list, dashboard totals and draft notifications.
export const boardCondition="COALESCE(JSON_TYPE(JSON_EXTRACT(metadata,'$.board_member'))='BOOLEAN' AND JSON_UNQUOTE(JSON_EXTRACT(metadata,'$.board_member'))='true', FALSE)";
export const contentListTypes=`type NOT IN ('legal','blog','press_coverage','home') AND (type<>'team' OR ${boardCondition})`;
export const contentTypes={news:'News',media_partner:'Media partners',career:'Careers',team:'Board of Directors',home:'Homepage & promotions',page:'Page content',legal:'Legal centre',production:'Productions',press_asset:'Press resources'};
export const productionSections={basics:'Production basics',details:'Synopsis and details',gallery:'Image gallery',credits:'Credits',media:'Video and media',rights:'Rights and links',events:'Awards and screenings',press:'Electronic press kit'};
export function publishingAction(previous,status){
 if(status==='published')return previous==='published'?'update_published':'publish';
 if(status==='archived'&&previous!=='archived')return 'archive';
 if(previous==='published')return 'unpublish';
 if(status==='draft')return 'save';
 return previous?'update':'create';
}

const administrator=user=>user.role==='admin';
const moduleAccess=key=>user=>hasModule(user,key);
const records={
 content:{allowed:canEdit,label:'Content',list:'/admin/content?type=all',detail:'/admin/content/',table:'cms_entries',title:'title',columns:',type,metadata',condition:" AND r.type NOT IN ('blog','press_coverage','legal')"},
 enquiry:{allowed:canEnquire,label:'Studio enquiry',list:'/admin/enquiries?section=all',detail:'/admin/enquiries/',table:'cms_enquiries',title:'subject',columns:',category'},
 career_application:{allowed:canEnquire,label:'Career application',list:'/admin/applications',detail:'/admin/applications/',table:'career_applications',title:'name',columns:',career_title'},
 talent:{allowed:administrator,label:'Member profile',list:'/admin/talent',detail:'/admin/talent/',table:'talent_accounts',title:'name',columns:',role,specialty'},
 media:{allowed:canEdit,label:'Media library',list:'/admin/media',table:'cms_media',title:'original_name'},
 casting_call:{allowed:moduleAccess('casting'),label:'Casting call',list:'/admin/casting',detail:'/admin/casting/',table:'casting_calls',title:'title'},
 casting_application:{allowed:moduleAccess('casting_applications'),label:'Casting application',list:'/admin/casting-applications',detail:'/admin/casting-applications/',table:'casting_applications',title:'call_title',columns:',role_name'},
 filmdesk_submission:{allowed:moduleAccess('filmdesk'),label:'FilmDesk submission',list:'/admin/filmdesk',detail:'/admin/filmdesk/',table:'filmdesk_submissions',title:'title'},
 gallery:{allowed:administrator,label:'Gallery',list:'/admin/gallery',detail:'/admin/gallery/',table:'cms_gallery_items',title:'title'},
 gallery_category:{allowed:administrator,label:'Gallery category',list:'/admin/gallery',table:'cms_gallery_categories',title:'name'},
 studio_award:{allowed:moduleAccess('awards'),label:'Awards',list:'/admin/awards',detail:'/admin/awards/',table:'studio_awards',title:'title',columns:',event_name'},
 press_review:{allowed:moduleAccess('press_reviews'),label:'Press reviews',list:'/admin/press-reviews',detail:'/admin/press-reviews/',table:'studio_press_reviews',title:'title',columns:',publication'},
 production_person:{allowed:canEdit,label:'Production credits',list:'/admin/people',detail:'/admin/people/',table:'production_people',title:'name'},
 news_campaign:{allowed:canEdit,label:'News campaign',list:'/admin/news-campaigns',table:'cms_news_campaigns',title:'subject'},
 email_receipt:{allowed:administrator,label:'Email delivery',list:'/admin/email',table:'cms_email_outbox',title:'subject'},
 kpi_report:{allowed:administrator,label:'KPI report',list:'/admin/kpi',detail:'/admin/kpi/reports/',table:'cms_kpi_reports',title:"CONCAT(cadence,' · ',period_start)"},
 hero:{allowed:administrator,label:'Homepage',list:'/admin/manage/hero',detail:'/admin/manage/hero/',table:'cms_managed_content',title:"JSON_UNQUOTE(JSON_EXTRACT(draft,'$.label'))",condition:" AND r.kind='hero'"},
 legal:{allowed:administrator,label:'Legal centre',list:'/admin/manage/legal',detail:'/admin/manage/legal/',table:'cms_managed_content',title:"JSON_UNQUOTE(JSON_EXTRACT(draft,'$.title'))",condition:" AND r.kind='legal'"},
 user:{allowed:administrator,label:'Staff account',list:'/admin/users',table:'cms_users',title:'name'},
};
const aliases={enquiries:'enquiry',applications:'career_application',members:'talent',application:'career_application',filmdesk:'filmdesk_submission',casting:'casting_application'};
const typeFor=event=>aliases[event.target_type]||event.target_type;

export function dashboardActivityScope(){
 const cases=Object.entries(records).map(([type,record])=>{
  const types=[type,...Object.keys(aliases).filter(alias=>aliases[alias]===type)];
  return `WHEN a.target_type IN (${types.map(value=>"'"+value+"'").join(',')}) THEN
   a.target_id REGEXP '^[1-9][0-9]{0,9}$' AND EXISTS(SELECT 1 FROM ${record.table} r WHERE r.id=CAST(a.target_id AS UNSIGNED)${record.condition||''})`;
 });
 return `a.log_cleared_at IS NULL AND a.action NOT IN ('login','member_login','member_logout')
  AND CASE WHEN a.action IN ('export','download_report') OR (a.target_type='kpi_report' AND a.action='download' AND a.target_id LIKE '%:%') THEN TRUE
  ${cases.join('\n')}
  WHEN a.target_type='site_content' THEN EXISTS(SELECT 1 FROM cms_site_modules m WHERE m.module_key=a.target_id)
  ELSE TRUE END`;
}

// Only known, role-appropriate destinations become links in the activity feed.
export function activityTarget(event,user){
 const type=typeFor(event),id=Number(event.target_id),valid=/^[1-9]\d{0,9}$/.test(String(event.target_id));
 const record=records[type];
 if(event.action==='export')return {label:type==='enquiry'?'Enquiries':humanize(event.target_type)};
 if(type==='user'&&valid&&id===user.id)return {label:'Staff account',href:'/admin/profile'};
 if(record&&!record.allowed(user))return {label:record.label,href:null,restricted:true};
 if(record?.allowed(user)&&valid)return {...record,id,
  query:`SELECT ${record.title} AS title${record.columns||''} FROM ${record.table} r WHERE r.id=?${record.condition||''}`,
  href:/^delete/.test(event.action)?record.list:(record.detail?record.detail+id:record.list)};
 if(type==='site_content'&&canEdit(user))return siteModuleActivity(event.target_id,readDetails(event).location,user);
 if(type==='settings'&&administrator(user))return {label:'Site settings',href:'/admin/settings'};
 if(event.action==='clear_log')return {label:event.target_type==='activity'?'Activity log':'Email delivery log'};
 return {label:record?.label||humanize(type||'Workspace'),href:administrator(user)?'/admin/audit':null};
}

const humanize=value=>String(value).replaceAll('_',' ').replace(/^./,letter=>letter.toUpperCase());
function readDetails(event){try{return json(event.details)||{};}catch{return {};}}
const activityDate=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric'});
const activityClock=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',hour:'numeric',minute:'2-digit',second:'2-digit',hour12:true});
export function dashboardTime(value){
 if(!value)return {iso:'',label:''};
 const date=new Date(typeof value==='string'?value.replace(' ','T').replace(/(?<!Z)$/,'Z'):value);
 if(!Number.isFinite(date.valueOf()))return {iso:'',label:''};
 return {iso:date.toISOString(),label:`${activityDate.format(date)} · ${activityClock.format(date)} IST`};
}
export function contentActivityLocation(entry,section){
 const metadata=json(entry.metadata)||{};
 const page=entry.type==='page'&&metadata.page?(pageInfo[metadata.page]?.label||metadata.page):contentTypes[entry.type];
 const defaultSection={home:metadata.home_slot==='hero'?'Hero':'Homepage section',news:'News post',production:'Production page',
  career:metadata.role==='Internship'?'Internship':'Career opening',press_asset:'Press resource',team:'Board member'};
 return {page:page||'Website content',section:productionSections[section]||defaultSection[entry.type]||'Content'};
}
export function describeActivity(event,user,target,record){
 const actions={login:'Signed in',member_login:'Signed in',member_logout:'Signed out',register:'Registered',save:'Saved draft',publish:'Published',
  update_published:'Updated published content',archive:'Archived',create:'Created',update:'Updated',review:'Reviewed',upload:'Uploaded',delete:'Deleted',
  delete_personal_data:'Deleted personal data for',change_password:'Changed password',toggle_access:'Changed access',bulk_draft:'Moved to draft',
  bulk_archived:'Archived',bulk_closed:'Closed',bulk_reviewing:'Started reviewing',profile_update:'Updated profile',site_publish:'Published',
  site_draft:'Saved draft',site_reset:'Restored defaults',site_restore:'Restored a draft revision',site_delete_slide:'Deleted slide from draft',
  site_remove_slide:'Removed slide from homepage',managed_publish:'Published',
  managed_draft:'Saved draft',managed_unpublish:'Unpublished',unpublish:'Unpublished',managed_restore_draft:'Restored a draft revision',restore_draft:'Restored a draft revision',
  queue_email_reply:'Queued an email reply',submit:'Submitted',clear_log:'Cleared log view',download_attachment:'Downloaded an attachment',
  request_changes:'Requested profile changes',compose_reply:'Wrote an email reply',scheduled_draft:'Created a scheduled draft',
  campaign_queued:'Queued a news campaign',retention_hold:'Placed a retention hold',retention_hold_released:'Released a retention hold'};
 const data=typeof record==='string'?{title:record}:record;
 const details=target.restricted?{}:readDetails(event),type=typeFor(event);
 const actor=event.name||(event.user_id?'Former staff member':type==='talent'&&data?.title?data.title:
  event.action==='scheduled_draft'?'Scheduled report':'Actor not recorded');
 const actionLabel=actions[event.action]||(event.action.startsWith('access_')?'Changed staff access':humanize(event.action));
 const location=details.location||(type==='content'&&data?.type?contentActivityLocation(data):null);
 const context=location?[location.page,location.section]:[target.context||target.label,
  data?.career_title||data?.role_name||data?.event_name||data?.publication||
  (data?.category?(categories[data.category]||humanize(data.category)):null)||
  (type==='talent'&&data?.role?(data.role==='artist'?'Artist / crew':data.specialty||'Film professional'):null)];
 const change=details.changes?.find?.(item=>item.field==='Status'||item.field==='Publishing status');
 const transition=change?.before&&change.after&&change.before!==change.after?`${humanize(change.before)} → ${humanize(change.after)}`:null;
 const changedFields=Array.isArray(details.changes)?details.changes.filter(item=>item!==change).map(item=>item.field).filter(Boolean).slice(0,3).join(', '):'';
 const extra=[transition,changedFields].filter(Boolean).join(' · ');
 const href=location&&type==='content'&&target.href&&Object.hasOwn(productionSections,location.sectionKey)&&location.sectionKey!=='basics'
  ?target.href+'?'+new URLSearchParams({section:location.sectionKey}):target.href;
 return {...event,actor,actionLabel,recordTitle:details.title||data?.title||target.title||`${target.label}${target.id?' #'+target.id:''}`,
  context:[...new Set(context.filter(Boolean))].join(' · '),extra,href,time:dashboardTime(event.created_at)};
}
