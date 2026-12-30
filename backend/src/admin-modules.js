import {rows,json} from './db.js';
import {enquiryListScope} from './enquiry-options.js';

const publishing=['admin','editor'];
const inbox=['admin','enquiry_manager'];
const administrators=['admin'];
const everyone=['admin','editor','enquiry_manager'];

export const adminModules=[
 ['General','overview','Overview','/admin','overview',everyone],
 ['General','notifications','Notifications','/admin/notifications','bell',everyone],
 ['Publishing','news','News posts','/admin/content?type=news','news',publishing],
 ['Publishing','news_categories','News categories','/admin/news-categories/manage','news',publishing],
 ['Publishing','gallery','Gallery','/admin/gallery','media',administrators],
 ['Publishing','awards','Awards','/admin/awards','award',publishing],
 ['Publishing','press_reviews','Press Reviews','/admin/press-reviews','review',publishing],
 ['Website pages','site_content','Website pages','/admin/pages','page',publishing],
 ['Website pages','pages','Additional page entries','/admin/pages','page',publishing],
 ['Website pages','production','Productions','/admin/content?type=production','production',publishing],
 ['Website pages','press_asset','Press resources','/admin/content?type=press_asset','press_asset',publishing],
 ['Website pages','team','Board of Directors','/admin/content?type=team&section=board','team',publishing],
 ['Website pages','media_partner','Media partners','/admin/content?type=media_partner','media_partner',publishing],
 ['Website pages','media','Media library','/admin/media','media',publishing],
 ['Careers & casting','career','Career opportunities','/admin/content?type=career','career',publishing],
 ['Careers & casting','applications','Career applications','/admin/applications','career',inbox],
 ['Careers & casting','casting','Casting calls','/admin/casting','team',publishing],
 ['Careers & casting','casting_applications','Casting applications','/admin/casting-applications','review',publishing],
 ['Careers & casting','casting_settings','Casting application settings','/admin/casting-application-settings','settings',administrators],
 ['Enquiries','enquiries','Contact page enquiries','/admin/enquiries','enquiries',inbox],
 ['Enquiries','partnerships','Partnership enquiries','/admin/enquiries?section=partnerships','enquiries',inbox],
 ['Enquiries','talent_enquiries','Talent enquiries','/admin/talent/enquiries','enquiries',administrators],
 ['Users & members','talent','Member registrations','/admin/talent','team',administrators],
 ['Users & members','users','Admin users & roles','/admin/users','password',administrators],
 ['Production','filmdesk','FilmDesk submissions','/admin/filmdesk','career',administrators],
 ['Settings & activity','settings','Site settings','/admin/settings','settings',administrators],
 ['Settings & activity','news_campaigns','News campaigns','/admin/news-campaigns','news',administrators],
 ['Settings & activity','newsletter','News alert subscribers','/admin/newsletter','bell',administrators],
 ['Settings & activity','legal','Legal documents','/admin/manage/legal','legal',administrators],
 ['Settings & activity','operations','Operations & backups','/admin/operations','production',administrators],
 ['Settings & activity','email','Email delivery','/admin/email','enquiries',administrators],
 ['Settings & activity','audit','Activity log','/admin/audit','audit',administrators],
 ['Reporting','kpi','KPI & outcomes','/admin/kpi','audit',inbox],
 ...[['enquiries','Enquiry reports',inbox],['applications','Career reports',inbox],
  ['content','Publishing reports',publishing],['registrations','Registration reports',administrators],
  ['talent','Talent enquiry reports',administrators],['projects','FilmDesk reports',administrators],
  ['activity','Activity reports',administrators]].map(([type,label,roles])=>
  ['Reporting','report_'+type,label,'/admin/reports/'+type,'audit',roles]),
].map(([group,key,label,href,icon,roles])=>({group,key,label,href,icon,roles}));

const modulesByKey=new Map(adminModules.map(module=>[module.key,module]));
export function hasModule(user,key){
 const module=modulesByKey.get(key);
 return Boolean(module?.roles.includes(user?.role)&&(user.module_access==null||json(user.module_access).includes(key)));
}

export function selectedModules(body,actor){
 const submitted=body.modules??[];
 const keys=[...new Set(Array.isArray(submitted)?submitted:[submitted])];
 if(!keys.every(key=>hasModule({role:body.role},key)))throw Object.assign(new Error('Choose modules available to the selected role.'),{status:422});
 if(!keys.every(key=>hasModule(actor,key)))throw Object.assign(new Error('You can only grant modules you can access.'),{status:403});
 return keys.sort();
}

export function canManageModuleAccount(actor,target){
 return actor.module_access==null||(target.module_access!=null&&json(target.module_access).every(key=>hasModule(actor,key)));
}

const contentModules={news:'news',blog:'news',production:'production',press_asset:'press_asset',team:'team',
 media_partner:'media_partner',career:'career',home:'pages',page:'pages',legal:'legal'};
export const hasContentModule=(user,type)=>Object.hasOwn(contentModules,type)&&hasModule(user,contentModules[type]);

export async function canAccessEnquiry(db,user,id){
 if(user.module_access==null)return true;
 const contact=hasModule(user,'enquiries'),partner=hasModule(user,'partnerships');
 if(contact&&partner)return true;
 if(!contact&&!partner)return false;
 const scopes=(partner?['partnerships']:['contact','artist-studio']).map(section=>enquiryListScope({section}));
 return Boolean((await rows(db,`SELECT id FROM cms_enquiries WHERE id=? AND (${scopes.map(scope=>`(${scope.where})`).join(' OR ')})`,
  [id,...scopes.flatMap(scope=>scope.params)]))[0]);
}

const pathModules={
 'news-categories':'news_categories','blog-categories':'news_categories',gallery:'gallery',showreels:'gallery',
 'news-coverage':'news',awards:'awards','press-reviews':'press_reviews',
 'site-content':'site_content',pages:'pages',news:'news',career:'career',applications:'applications',
 casting:'casting','casting-applications':'casting_applications','casting-application-settings':'casting_settings',
 enquiries:'enquiries',filmdesk:'filmdesk',settings:'settings','news-campaigns':'news_campaigns',
 newsletter:'newsletter',operations:'operations',email:'email',audit:'audit',kpi:'kpi',users:'users',
 'production-epks':'production',notifications:'notifications','notifications.json':'notifications',
};

export async function adminRequestAllowed(db,user,path,query={},body={},method='GET'){
 if(user.module_access==null)return true;
 let parts;
 try{parts=path.split('/').map(part=>decodeURIComponent(part).toLowerCase());}catch{return false;}
 const [,root,section,child,recordId]=parts;
 if(root!=='admin')return true;
 if(!section||['login','logout','mfa','profile','permissions','password','search.json'].includes(section))return true;
 if(child==='save'&&['content','news','career'].includes(section))return hasContentModule(user,body.type);
 if(section==='pages'&&recordId!=='sections')return hasModule(user,'site_content')||hasModule(user,'pages');
 if(section==='content'){
  const type=/^\d+$/.test(child)
   ?(await rows(db,'SELECT type FROM cms_entries WHERE id=?',[child]))[0]?.type
   :(!child||child==='new')?query.type||'news':null;
  return hasContentModule(user,type);
 }
 if(section==='tables'&&recordId==='bulk')return child==='content'||
  (child==='enquiries'&&hasModule(user,'partnerships'))||
  hasModule(user,{enquiries:'enquiries',applications:'applications',members:'talent'}[child]);
 if(section==='enquiries'){
  if(/^\d+$/.test(child))return canAccessEnquiry(db,user,child);
  if(child&&child!=='export.csv')return false;
  if(['all','other'].includes(query.section))return hasModule(user,'enquiries')&&hasModule(user,'partnerships');
  return hasModule(user,query.section==='partnerships'?'partnerships':'enquiries');
 }
 if(section==='reports'){
  if(!child&&!query.type)return adminModules.some(module=>module.key.startsWith('report_')&&hasModule(user,module.key));
  return hasModule(user,'report_'+(child==='download.csv'?query.type:child||query.type));
 }
 if(section==='media'){
  if(['upload','images.json'].includes(child))return ['media','news','gallery','site_content','pages','production','press_asset','awards','team','media_partner','casting','legal'].some(key=>hasModule(user,key));
  return hasModule(user,'media');
 }
 if(section==='manage')return hasModule(user,child==='legal'?'legal':'site_content');
 if(section==='operations'&&child)return hasModule(user,'operations')&&
  (child==='enquiry'?await canAccessEnquiry(db,user,recordId):child==='application'&&hasModule(user,'applications'));
 if(section==='talent')return hasModule(user,child==='projects'?'filmdesk':child==='enquiries'?'talent_enquiries':'talent');
 if(section==='replies')return child==='enquiry'?canAccessEnquiry(db,user,recordId):hasModule(user,{application:'applications',talent:'talent_enquiries'}[child]);
 if(section==='users'&&method!=='GET'&&child){
  if(!hasModule(user,'users'))return false;
  const [target]=await rows(db,'SELECT module_access FROM cms_users WHERE id=?',[child]);
  return Boolean(target&&canManageModuleAccount(user,target));
 }
 return Object.hasOwn(pathModules,section)&&hasModule(user,pathModules[section]);
}

export async function filterAdminNotifications(db,user,items){
 if(user.module_access==null)return items;
 const allowed=await Promise.all(items.map(item=>adminRequestAllowed(db,user,item.href.split(/[?#]/)[0])));
 return items.filter((_,index)=>allowed[index]);
}
