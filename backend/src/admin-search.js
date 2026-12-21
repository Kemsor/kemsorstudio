import {sitemapPages} from '../../rain-temp/src/sitePages.js';
import {adminModules,hasContentModule,hasModule} from './admin-modules.js';
import {boardCondition,contentTypes} from './dashboard-presentation.js';
import {rows} from './db.js';
import {enquiryListScope} from './enquiry-options.js';
import {pageEditorGroups} from './site-modules.js';

const normalize=value=>value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
const literalLike=value=>value.replace(/[!%_]/g,'!$&');
const contentKinds=['news','production','team','career','press_asset','media_partner','home','page'];
const recordSources=[
 ['casting','casting_calls','title','location','Casting call','/admin/casting/'],
 ['casting_applications','casting_applications','call_title','role_name','Casting application','/admin/casting-applications/'],
 ['awards','studio_awards','title','event_name,production_title','Award','/admin/awards/'],
 ['gallery','cms_gallery_items','title','description','Gallery item','/admin/gallery/'],
 ['press_reviews','studio_press_reviews','title','publication,critic','Press review','/admin/press-reviews/'],
 ['talent','talent_accounts','name','email,role','Member','/admin/talent/'],
 ['applications','career_applications','name','career_title,email','Career application','/admin/applications/'],
 ['filmdesk','filmdesk_submissions','title','status','FilmDesk submission','/admin/filmdesk/'],
];
const additionalDestinations=[
 ['My profile','/admin/profile','Account'],
 ['Change password','/admin/password','Account'],
 ['Roles & permissions','/admin/permissions','Account'],
 ['Board of Directors','/admin/content?type=team&section=board','Leadership','team'],
 ['Internship opportunities','/admin/content?type=career&section=internship','Careers & casting','career'],
 ['Artists & crew','/admin/talent?role=artist','Users & members','talent'],
 ['Directors & producers','/admin/talent?role=hirer','Users & members','talent'],
];

export async function adminSearch(db,user,input){
 const query=typeof input==='string'?input.trim():'';
 if(query.length<2||query.length>100)return [];
 const prefix=literalLike(query)+'%';
 const contains='%'+literalLike(query)+'%';
 const words=normalize(query).split(/\s+/);
 const destinations=adminModules.filter(module=>hasModule(user,module.key))
  .map(({key,label,href,group})=>({label,href,detail:group,terms:key==='overview'?'dashboard':''}));
 for(const [label,href,detail,module] of additionalDestinations){
  if(module&&!hasModule(user,module))continue;
  destinations.push({label,href,detail,terms:''});
 }

 const sources=recordSources.filter(([module])=>hasModule(user,module)).map(([,table,title,fields,detail,path])=>
  rows(db,`SELECT id,${title} AS label FROM ${table}
    WHERE CONCAT_WS(' ',${title},${fields}) LIKE ? ESCAPE '!'
    ORDER BY (${title} LIKE ? ESCAPE '!') DESC,id DESC LIMIT 8`,[contains,prefix])
   .then(records=>records.map(({id,label})=>({label,href:path+id,detail}))));
 const types=contentKinds.filter(type=>hasContentModule(user,type));
 if(types.length)sources.push(rows(db,`SELECT id,type,title AS label FROM cms_entries
   WHERE (type<>'page' OR JSON_UNQUOTE(JSON_EXTRACT(metadata,'$.page')) IN (${sitemapPages.map(()=>'?').join(',')}))
   AND (type<>'team' OR ${boardCondition}) AND type IN (${types.map(()=>'?').join(',')}) AND CONCAT_WS(' ',title,slug) LIKE ? ESCAPE '!'
   ORDER BY (title LIKE ? ESCAPE '!') DESC,id DESC LIMIT 12`,[...sitemapPages.map(page=>page.key),...types,contains,prefix])
  .then(records=>records.map(({id,type,label})=>({label,href:'/admin/content/'+id,detail:contentTypes[type]}))));

 if(hasModule(user,'media'))sources.push(rows(db,`SELECT m.id,m.original_name AS label FROM cms_media m
   WHERE NOT EXISTS(SELECT 1 FROM talent_accounts t WHERE t.image_id=m.id)
     AND m.original_name LIKE ? ESCAPE '!'
   ORDER BY (m.original_name LIKE ? ESCAPE '!') DESC,m.id DESC LIMIT 8`,[contains,prefix])
  .then(records=>records.map(({id,label})=>({label,href:'/admin/media?asset='+id,detail:'Media library'}))));

 const contact=hasModule(user,'enquiries'),partner=hasModule(user,'partnerships');
 const enquiryScopes=contact&&partner?['all']:partner?['partnerships']:contact?['contact','artist-studio']:[];
 if(enquiryScopes.length){
  const scopes=enquiryScopes.map(section=>enquiryListScope({section}));
  sources.push(rows(db,`SELECT id,COALESCE(NULLIF(subject,''),name) AS label FROM cms_enquiries
    WHERE (${scopes.map(scope=>`(${scope.where})`).join(' OR ')})
      AND CONCAT_WS(' ',subject,name,email) LIKE ? ESCAPE '!'
    ORDER BY (subject LIKE ? ESCAPE '!') DESC,id DESC LIMIT 8`,[...scopes.flatMap(scope=>scope.params),contains,prefix])
   .then(records=>records.map(({id,label})=>({label,href:'/admin/enquiries/'+id,detail:'Enquiry'}))));
 }

 const canEditSite=hasModule(user,'site_content');
 const managedKinds=user.role==='admin'?[
  ...(canEditSite?['hero']:[]),...(hasModule(user,'legal')?['legal']:[]),
 ]:[];
 if(managedKinds.length){
  const title="COALESCE(JSON_UNQUOTE(JSON_EXTRACT(draft,'$.title')), JSON_UNQUOTE(JSON_EXTRACT(draft,'$.label')), slug)";
  sources.push(rows(db,`SELECT id,kind,${title} AS label FROM cms_managed_content
    WHERE kind IN (${managedKinds.map(()=>'?').join(',')}) AND CONCAT_WS(' ',${title},slug) LIKE ? ESCAPE '!'
    ORDER BY (${title} LIKE ? ESCAPE '!') DESC,id DESC LIMIT 8`,[...managedKinds,contains,prefix])
   .then(records=>records.map(({id,kind,label})=>({
    label,href:`/admin/manage/${kind}/${id}`,detail:kind==='hero'?'Homepage slide':'Legal document',
   }))));
 }
 const [records,groups]=await Promise.all([Promise.all(sources),
  canEditSite||hasModule(user,'pages')?pageEditorGroups(db,user.role):[]]);
 for(const {pages} of groups)for(const page of pages){
  destinations.push({label:page.label,href:page.href,detail:'Website page',terms:page.searchTerms});
  for(const section of page.sections){
   const allowed=section.href.startsWith('/admin/content?')?hasModule(user,'team'):canEditSite;
   if(allowed)destinations.push({label:section.label,href:section.href,detail:page.label,terms:page.label});
  }
 }
 const matchingDestinations=destinations.filter(({label,detail,terms})=>{
  const text=normalize([label,detail,terms].join(' '));
  return words.every(word=>text.includes(word));
 });
 const normalizedQuery=normalize(query);
 const score=label=>normalize(label)===normalizedQuery?2:normalize(label).startsWith(normalizedQuery)?1:0;
 const matches=[...matchingDestinations,...records.flat()]
  .filter(item=>item.label).sort((a,b)=>score(b.label)-score(a.label));
 const seen=new Set();
 return matches.filter(({href})=>!seen.has(href)&&seen.add(href)).slice(0,12)
  .map(({label,href,detail})=>({label,href,detail}));
}
