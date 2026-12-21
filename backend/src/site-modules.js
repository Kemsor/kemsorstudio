import workInFrame from '../../shared/home-work-in-frame.json' with {type:'json'};
import {editableInnerPages,maxPageFaqs} from '../../shared/inner-page-content.js';
import faqDefaults from '../../shared/inner-faq-defaults.json' with {type:'json'};
import {applyNavigation} from '../../rain-temp/src/siteContent.js';
import {headerMenu,footerMenu,headerCta,footerSocialProfiles,menuPlacements,defaultMenuPlacement} from '../../rain-temp/src/menu-catalogue.js';
import contentPages from '../../shared/content-pages.json' with {type:'json'};
import {pageHref,pageInfo} from '../../rain-temp/src/pageInfo.js';
import {sitePages} from '../../rain-temp/src/sitePages.js';
import leadership from '../../shared/leadership-content.json' with {type:'json'};
import {Router} from 'express';
import {rows,json,audit,settings} from './db.js';
import {canEdit} from './security.js';
import budgetingEditor from '../public/budgeting-editor-sections.json' with {type:'json'};
import copy from '../../shared/site-copy-catalogue.json' with {type:'json'};
import images from '../../shared/site-image-slots.json' with {type:'json'};
import videos from '../../shared/site-video-defaults.json' with {type:'json'};
import careers from '../../shared/careers-content.json' with {type:'json'};
const fail=(condition,message,status=422)=>{if(!condition)throw Object.assign(new Error(message),{status});};
const modules=new Map();
for(const [key,group]of Object.entries(copy))modules.set(`copy:${key}`,{label:group.label,area:'Existing page copy',fields:group.fields});
const budgetingModule=modules.get('copy:BudgetingSchedulingPage');
budgetingModule.label='Budgeting & Scheduling';
budgetingModule.href=pageHref('budgeting-scheduling');
budgetingModule.fields=[
 ...Object.entries(budgetingEditor.sections).map(([id,section])=>({
  key:`sections.${id}.enabled`,label:'Show this section',section,type:'boolean',default:true,
 })),
 ...budgetingModule.fields,
];
const moduleSections=new Map();
for(const [key,module] of modules){
 const metadata=module===budgetingModule?budgetingEditor:null;
 const groups=new Map();
 for(const field of module.fields){
  const colon=field.label.indexOf(':');
  const prefix=colon>0?field.label.slice(0,colon):'';
  const label=field.section||metadata?.fields[field.key]||
   (prefix?prefix.replaceAll('_',' ').replace(/^./,character=>character.toUpperCase()):'Page content');
  const faqLayout=metadata&&label==='FAQs';
  const layoutLabel=faqLayout&&metadata.faqLayoutLabels[field.key];
  if(faqLayout&&!field.section&&!layoutLabel)continue;
  if(!groups.has(label))groups.set(label,[]);
  groups.get(label).push({...field,label:layoutLabel||metadata?.labels[field.key]||(prefix?field.label.slice(colon+1).trim():field.label)});
 }
 const labels=[...(metadata?.order||[]).filter(label=>groups.has(label)),
  ...[...groups.keys()].filter(label=>!metadata?.order.includes(label))];
 if(labels.length>1)moduleSections.set(key,new Map(labels.map(label=>[
  metadata?label.toLowerCase().replaceAll(' ','-'):label,
  {label:metadata&&label==='FAQs'?'FAQ layout':label,fields:groups.get(label)},
 ])));
}
const sectionValues=(values,keys,include)=>Object.fromEntries(
 Object.entries(values||{}).filter(([key])=>keys.has(key)===include),
);
const editUrl=(key,section)=>'/admin/site-content/edit?'+new URLSearchParams(section?{key,section}:{key});
const budgetingFaqKey='faq:budgeting-scheduling';

for(const [key,item]of Object.entries(images)){
 const moduleKey=`images:${encodeURIComponent(item.page)}`;
 if(!modules.has(moduleKey))modules.set(moduleKey,{label:item.page==='/'?'Homepage images':item.page,area:'Image placements',fields:[]});
 modules.get(moduleKey).fields.push({key:`${item.id}.src`,label:`${item.slot} · ${item.original.split('/').at(-1)}`,type:'image',default:item.value?.src||''},{key:`${item.id}.alt`,label:`${item.slot} · Image description`,type:'text',default:item.value?.alt||''});
}
const videoFields=[];
for(const [key,slot]of Object.entries(videos))for(const [field,type,value]of [['enabled','boolean',true],['position','number',Object.keys(videos).indexOf(key)+1],['label','text',slot.label],['src','video',slot.src],['poster','image',slot.poster],['captions','captions',''],['language','language','en']]){if(field==='position'&&!key.startsWith('showreel-'))continue;videoFields.push({key:`${key}.${field}`,label:`${key} · ${field}`,type,default:value});}
for(const [key,slot]of Object.entries(videos))if(key.startsWith('showreel-'))videoFields.push({key:`${key}.description`,label:`${key} · Text under the reel title`,type:'text',default:slot.description||''});
modules.set('branding',{label:'Website logo',area:'Branding',adminOnly:true,fields:[{key:'logo',label:'Logo image (leave blank for supplied logo)',type:'image',default:''},{key:'alt',label:'Logo description',type:'text',default:'Kemsor Studios'}]});
videoFields.push(
 {key:'showreel.title',label:'Showreel heading: Title',type:'text',default:''},
 {key:'showreel.eyebrow',label:'Showreel heading: Eyebrow',type:'text',default:''},
);
modules.set('videos',{label:'Page videos',area:'Video sections',fields:videoFields});
const showreelField = key => /^showreel[.-]/.test(key);
const showreelFields = videoFields.filter(field=>field.key.startsWith('showreel.'));
const pageVideoFields = videoFields.filter(field=>!showreelField(field.key));
const showreelValues = (values,include) => Object.fromEntries(Object.entries(values||{}).filter(([key])=>showreelField(key)===include));
const visibilityKey='home-visibility';
modules.set(visibilityKey,{
 label:'Section visibility',area:'Home Page',adminOnly:true,href:'/',
 fields:Object.entries({
  formats:'Film formats strip',about:'About Kemsor',stats:'Studio statistics',showreel:'Kemsor showreel',
  services:'What We Do',work:'The work. In frame.',process:'How work begins',
  partners:'Work with Kemsor',acting:'Acting School',journey:'Where are you in the journey?',
  additional:'Additional homepage content',
 }).map(([key,label])=>({key,label,type:'boolean',default:true})),
});
const workInFrameFields = [
 ...[['eyebrow','Eyebrow'],['title','Title'],['accent','Accent line'],['description','Description'],['buttonLabel','Button label'],['buttonHref','Button destination'],['referenceLabel','Reference caption']].map(([key,label])=>({
  key,label:`Section: ${label}`,type:key==='buttonHref'?'link':'text',default:workInFrame[key],
 })),
 ...workInFrame.slides.flatMap((slide,index)=>{
  const imageId=slide.image.replace(/\.[^.]+$/,'');
  const placement=images[`/|${slide.poster?'DesignerProductions-poster':'DesignerProductions-1'}|${imageId}`]?.value;
  return [
   ['enabled','Show this slide','boolean',true],['position','Display order','number',index+1],
   ['title','Title','text',slide.title],['category','Category','text',slide.category],
   ['image','Image or poster','image',placement?.src||slide.image],['alt','Image description','text',placement?.alt||slide.alt||''],
   ['href','Link destination','link',slide.href],
   ...(slide.id==='featured'?[]:[['note','Note above the slide','text',slide.note||'']]),
  ].map(([key,label,type,value])=>({key:`slides.${slide.id}.${key}`,label:`Slide ${index+1} · ${slide.title}: ${label}`,type,default:value}));
 }),
];
modules.set('home-work-in-frame',{label:'The work. In frame.',area:'Homepage',adminOnly:true,href:'/#productions',fields:workInFrameFields});
const workInFrameKey='home-work-in-frame';
const workInFrameSections=new Map([
 ['settings',{label:'Section settings',fields:workInFrameFields.filter(field=>!field.key.startsWith('slides.'))}],
 ...workInFrame.slides.map(slide=>['slide-'+slide.id,{
  label:slide.title,slide:slide.id,fields:workInFrameFields.filter(field=>field.key.startsWith(`slides.${slide.id}.`)),
 }]),
]);
moduleSections.set(workInFrameKey,workInFrameSections);
const slideDeleted=(values,id)=>values?.[`slides.${id}.deleted`]===true;
function workSlide(section,values){
 const prefix=`slides.${section.slide}.`;
 return Object.fromEntries(section.fields.map(field=>[field.key.slice(prefix.length),values[field.key]??field.default]));
}

const navFields=[];
function navFieldsFor(items,prefix){items.forEach((node,index)=>{const key=`${prefix}.${index}`;for(const field of ['label','title','href'])if(node[field])navFields.push({key:`${key}.${field}`,label:`${node.label||node.title||'Navigation group'} · ${field}`,type:field==='href'?'link':'text',default:node[field]});navFields.push({key:`${key}.enabled`,label:`${node.label||node.title||'Navigation group'} · visible`,type:'boolean',default:node.enabled!==false},{key:`${key}.position`,label:`${node.label||node.title||'Navigation group'} · order`,type:'number',default:index+1});if(node.groups)navFieldsFor(node.groups,key+'.groups');if(node.links)navFieldsFor(node.links,key+'.links');});}
navFieldsFor(headerMenu,'header');navFieldsFor(footerMenu,'footer');
navFields.push(
 {key:'header.cta.label',label:'Button text',type:'text',default:headerCta.label},
 {key:'header.cta.href',label:'Button destination',type:'link',default:headerCta.href},
 ...['header','footer'].map(side=>({key:`${side}.customLinks`,type:'customLinks',default:[]})),
 ...footerSocialProfiles().map(profile=>({key:`footer.social.${profile.id}.enabled`,label:profile.label,type:'boolean',default:true})),
);
modules.set('navigation',{label:'Header & footer navigation',area:'Navigation',adminOnly:true,fields:navFields});
moduleSections.set('navigation',new Map([
 ['header',{label:'Header navigation',fields:navFields.filter(field=>field.key.startsWith('header.'))}],
 ['footer',{label:'Footer navigation',fields:navFields.filter(field=>field.key.startsWith('footer.'))}],
]));
const careerFields=[];
function flatten(value,path=[]){if(typeof value==='string'){if(path[0]==='teams'&&path.at(-1)==='0')return;careerFields.push({key:path.join('.'),label:path.join(' / '),type:'text',default:value});}else for(const [key,item]of Object.entries(value))flatten(item,[...path,key]);}
flatten(careers);modules.set('careers-copy',{label:'Careers page copy',area:'Existing page copy',fields:careerFields});
const leadershipFields=[];
function leadershipControls(value,path=[]){if(typeof value==='string'){const key=path.join('.');const label=path[0]==='paragraphs'?`Biography paragraph ${Number(path[1])+1}`:path[0]==='screenWork'?`Screen credit ${Number(path[1])+1}`:path[0]==='honours'?`Honour ${Number(path[1])+1}`:({pageTitle:'Page title',eyebrow:'Section heading',name:'Name',role:'Role',portrait:'Portrait image',portraitAlt:'Portrait description',tagline:'Introduction',quote:'Founder quote',workHeading:'Screen work heading',honoursHeading:'Honours heading'}[key]||key);leadershipFields.push({key,label,type:key==='portrait'?'image':'text',default:value});}else for(const [key,item]of Object.entries(value))leadershipControls(item,[...path,key]);}
leadershipControls(leadership);modules.set('leadership',{label:'Leadership · Dev Raturi',area:'Studio pages',fields:leadershipFields});
const heroFields = [
 {key:'image',label:'Hero image or video poster',type:'image',default:''},
 {key:'imageAlt',label:'Image description',type:'text',default:''},
 {key:'video',label:'Hero video (MP4, optional)',type:'video',default:''},
 {key:'title',label:'Hero title',type:'text',default:''},
 {key:'description',label:'Hero caption',type:'text',default:''},
];
for (const page of editableInnerPages) {
 const settings={label:page.label,adminOnly:true,href:pageHref(page.key)};
 if(page.key!=='press-media')modules.set(`hero:${page.key}`,{
  ...settings,area:'Hero section',fields:page.key==='leadership'?heroFields.filter(field=>field.key==='title'):heroFields,
 });
 modules.set(`faq:${page.key}`,{...settings,area:'FAQs',fields:[],faq:faqDefaults[page.key]||[],faqLimit:maxPageFaqs});
}

const pageCopyModules={
 home:['HomePage','DesignerServices','DesignerProductions','HomepageServiceData'],
 about:['StudioPages'],
 release:['ReleaseOverviewPage'],
 'press-media':['NewsPage'],
 legal:['LegalPage'],
};
const pageDirectoryUrl=page=>'/admin/pages/'+encodeURIComponent(page==='talent-hunt'?'for-actors':page);
const pageRegistry=new Map([
 ['home',{key:'home',label:'Home Page'}],
 ...editableInnerPages.map(page=>[page.key,page]),
]);
for(const page of sitePages){
 if(!pageRegistry.has(page.key))pageRegistry.set(page.key,page);
 const defaults=pageInfo[page.key==='press-media'?'news':page.key];
 modules.set(`seo:${page.key}`,{
  label:`${pageRegistry.get(page.key).label} · SEO metadata`,
  area:'SEO metadata',href:page.href,
  fields:[
   {key:'title',label:'Meta title',type:'text',default:'',maxLength:200,placeholder:defaults.title},
   {key:'description',label:'Meta description',type:'text',default:'',maxLength:300,placeholder:defaults.description},
  ],
 });
}
const pagesWithoutEditableHero=new Set(['press-media','partner-with-us','privacy-policy']);
function pageCopyKeys(page){
 const component=page.split('-').map(word=>word[0].toUpperCase()+word.slice(1)).join('')+'Page';
 return (pageCopyModules[page]||[component]).map(name=>'copy:'+name).filter(key=>modules.has(key));
}
export function pageEditors(page,role,hasExistingFaq=false){
 const entry=pageRegistry.get(page);
 if(!entry)return null;
 const sections=[];
 if(role==='admin'){
  if(page==='home')sections.push(
   {label:'Hero',href:'/admin/manage/hero'},
   {label:modules.get(visibilityKey).label,href:editUrl(visibilityKey)},
   {label:modules.get('home-work-in-frame').label,href:editUrl('home-work-in-frame')},
  );
  else if(modules.has('hero:'+page)&&!pagesWithoutEditableHero.has(page)){
   sections.push({label:'Hero',href:editUrl('hero:'+page)});
  }
  if(modules.has('faq:'+page)&&(faqDefaults[page]?.length||hasExistingFaq)){
   sections.push({label:'FAQs',href:editUrl('faq:'+page)});
  }
  if(modules.has('seo:'+page)){
   sections.push({label:'Meta title & description',href:editUrl('seo:'+page)});
  }
  if(page==='leadership')sections.push({label:'Board of Directors',href:'/admin/content?type=team&section=board'});
 }
 return {module:{...entry,href:pageHref(page)},sections};
}

export async function pageEditorGroups(db,role){
 const records=await rows(db,"SELECT module_key,published,draft FROM cms_site_modules WHERE module_key='navigation' OR module_key LIKE 'faq:%'");
 const record=records.find(item=>item.module_key==='navigation');
 const existingFaqs=new Set(records.filter(item=>item.module_key.startsWith('faq:')&&Object.hasOwn(json(item.draft)||{},'items')).map(item=>item.module_key.slice(4)));
 const menu=applyNavigation(headerMenu,'header',json(record?.published)||{});
 const pagesByHref=new Map([...pageRegistry].map(([key,page])=>[pageHref(key),page]));
 const seen=new Set();
 const add=(href,label)=>{
  const pathname=href?.startsWith('/')?href.split(/[?#]/)[0].replace(/\/?$/,'/'):href;
  const page=pagesByHref.get(pathname);
  if(!page||seen.has(page.key))return [];
  seen.add(page.key);
  const {sections,module}=pageEditors(page.key,role,existingFaqs.has(page.key));
  if(!sections.length)return [];
  return [{key:page.key,module,label:label||page.label,href:pageDirectoryUrl(page.key),sections,
   searchTerms:[page.label,page.key,pageHref(page.key),...(page.key==='home'?[modules.get(visibilityKey).label,modules.get(workInFrameKey).label]:[])].join(' ')}];
 };
 const groups=[];
 for(const item of menu){
  const pages=add(item.href||item.overview,item.label);
  const children=(item.groups||[]).flatMap(group=>
   (group.links||[]).flatMap(link=>add(link.href,link.label)));
  groups.push({label:item.label,pages:[...pages,...children],hasOverview:pages.length>0});
 }
 return groups.filter(group=>group.pages.length);
}

function parentPageForModule(key){
 if(key.startsWith('hero:')||key.startsWith('faq:')||key.startsWith('seo:'))return key.slice(key.indexOf(':')+1);
 if(key.startsWith('copy:'))return [...pageRegistry.keys()].find(page=>pageCopyKeys(page).includes(key));
 if(key.startsWith('images:'))return [...pageRegistry.keys()].find(page=>key==='images:'+encodeURIComponent(pageHref(page)));
 if(key==='leadership'||key==='careers-copy')return key==='leadership'?'leadership':'careers';
 if(key===workInFrameKey||key===visibilityKey)return 'home';
}

function validatePageFaq(module,body) {
 const array = value => value === undefined ? [] : Array.isArray(value) ? value : [value];
 const questions=array(body.faq_question), answers=array(body.faq_answer);
 fail(questions.length===answers.length&&questions.length<=module.faqLimit,`Use up to ${module.faqLimit} questions and answers.`);
 const items=[];
 for (const [index,question] of questions.entries()) {
  const answer=answers[index];
  fail(typeof question==='string'&&typeof answer==='string'&&question.length<=300&&answer.length<=4000,'Keep questions within 300 characters and answers within 4,000 characters.');
  const pair=[question.trim(),answer.trim()];
  if (pair.every(value=>!value)) continue;
  fail(pair.every(Boolean),'Fill in both the question and answer, or remove the row.');
  items.push(pair);
 }
 return JSON.stringify(items)===JSON.stringify(module.faq)?{}:{items};
}

export const siteModuleCatalogue=modules;
export function siteModuleActivity(key,location,user){
 const module=modules.get(key);
 if(!module||(module.adminOnly&&user.role!=='admin'))return {label:'Website content',href:null,restricted:true};
 const [kind,identifier]=key.split(':');
 const mappedPage=kind==='copy'?[...pageRegistry.keys()].find(page=>pageCopyKeys(page).includes(key)):identifier;
 const page=['hero','faq','seo','copy'].includes(kind)?pageRegistry.get(mappedPage)?.label:
  key.startsWith('home-')?'Homepage':key==='leadership'?'Leadership':key==='careers-copy'?'Careers':null;
 const title=page||module.label;
 const section=location?.sectionId;
 return {label:'Website content',title,context:location?.section||module.area,href:editUrl(key,section)};
}
export async function publishedSiteModules(db){return Object.fromEntries((await rows(db,'SELECT module_key,published FROM cms_site_modules WHERE published IS NOT NULL')).map(row=>[row.module_key,json(row.published)]));}
const hasSectionVisibility=(body,key)=>body.section_visibility==='1'||
 Object.hasOwn(body,`value:${key}`)||Object.hasOwn(body,`value:${key.replace(/enabled$/, 'position')}`);
function customMenuLinks(body,side){
 const array=value=>value===undefined?[]:Array.isArray(value)?value:[value];
 const labels=array(body.menu_link_label),paths=array(body.menu_link_href),positions=array(body.menu_link_position);
 const placements=array(body.menu_link_placement);
 const choices=new Map(menuPlacements(side).map(choice=>[choice.id,choice]));
 fail(labels.length===paths.length&&labels.length===positions.length&&(!placements.length||labels.length===placements.length)&&labels.length<=12,'Add up to 12 custom page links.');
 const links=[];
 for(const [index,label] of labels.entries()){
  const path=paths[index],placement=placements[index]??defaultMenuPlacement(side);
  const choice=choices.get(placement);
  const selectedPosition=positions[index];
  const position=typeof selectedPosition==='string'&&/^\d+$/.test(selectedPosition)?Number(selectedPosition):selectedPosition;
  fail(typeof label==='string'&&typeof path==='string','Enter a page name and URL.');
  if(!label.trim()&&!path.trim())continue;
  const href=path.trim();
  fail(label.trim()&&label.trim().length<=100,'Enter a page name of up to 100 characters.');
  fail(href.length<=500&&/^\/(?!\/)/.test(href)&&!/[\\\s\u0000-\u001f\u007f]/.test(href),'Use a website path that starts with a single slash.');
  fail(choice,'Choose where the page should appear.');
  fail(position==='first'||position==='last'||choice.positions.some(option=>option.value===position)||
   (placement===defaultMenuPlacement(side)&&Number.isInteger(position)&&position>=1&&position<=1000),
   'Choose a valid position for this menu location.');
  fail(!links.some(link=>link.href===href),'Add each custom page URL only once.');
  links.push({label:label.trim(),href,placement,position});
 }
 return links;
}
export function validateSiteModule(key,body,fields){
 const module=modules.get(key);fail(module,'Unknown website area.',404);
 if(module.faq)return validatePageFaq(module,body);
 const result={};
 for(const field of fields||module.fields){
  if(field.type==='customLinks'){
   if(body.menu_custom_links==='1'){
    const links=customMenuLinks(body,field.key.split('.')[0]);
    if(links.length)result[field.key]=links;
   }
   continue;
  }
  const raw=body[`value:${field.key}`];let value;
  if(field.type==='boolean'&&field.section&&!hasSectionVisibility(body,field.key))continue;
  if(field.type==='boolean')value=raw==='on';
  else if(field.type==='number'){value=Number(raw??field.default);fail(Number.isInteger(value)&&value>=1&&value<=1000,'Use an order from 1 to 1000.');}
  else{value=typeof raw==='string'?raw:field.default;fail(typeof value==='string'&&value.length<=12000,'Keep text within 12,000 characters.');
   if(['image','video','captions','link'].includes(field.type)&&value){
    let url;try{url=new URL(value,'https://local.invalid')}catch{}fail(url&&!url.username&&!url.password&&!/[\r\n]/.test(value)&&((value.startsWith('/')&&!value.startsWith('//'))||value.startsWith('#')||url.protocol==='https:'||(field.type==='link'&&['mailto:','tel:'].includes(url.protocol))),'Use a local path or an approved HTTPS URL.');
    if(field.type==='image')fail((value.startsWith('/')&&!value.startsWith('//'))||url.protocol==='https:','Use an image path or HTTPS image URL.');
    if(field.type==='video')fail(url.pathname.toLowerCase().endsWith('.mp4'),'Videos must use direct MP4 URLs.');
    if(field.type==='captions')fail(/^\/media\/\d+\/captions\.vtt$/.test(value),'Upload a WebVTT subtitle file.');
   }
   if(field.type==='language')fail(/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})?$/.test(value),'Use a language code such as en or hi.');
  }
  if(key.startsWith('hero:')||key.startsWith('seo:'))value=value.trim();
  if(field.maxLength)fail(typeof raw!=='object'&&value.length<=field.maxLength,`${field.label} must be up to ${field.maxLength} characters.`);
  if(field.key==='header.cta.label'){
   value=value.trim();
   fail(value.length>0&&value.length<=80,'Enter a header button label of up to 80 characters.');
  }
  if(field.key==='header.cta.href')fail(value.trim(),'Enter a header button destination.');
  if(value!==field.default)result[field.key]=value;
 }
 if(key.startsWith('hero:')){
  fail(!result.title||result.title.length<=200,'Keep the hero title within 200 characters.');
  fail(!result.description||result.description.length<=2000,'Keep the hero description within 2,000 characters.');
  fail(!result.imageAlt||result.imageAlt.length<=254,'Keep the image description within 254 characters.');
 }
 if(key==='home-work-in-frame'){
  const read=name=>result[name]??workInFrameFields.find(field=>field.key===name)?.default;
  if(!fields||fields.some(field=>field.key==='title'))fail(read('title').trim(),'Enter a section title.');
  for(const slide of workInFrame.slides){
   const prefix=`slides.${slide.id}.`;
   if(fields&&!fields.some(field=>field.key.startsWith(prefix)))continue;
   if(read(prefix+'enabled'))fail(read(prefix+'title').trim()&&read(prefix+'category').trim()&&read(prefix+'image'), 'Every visible slide needs a title, category and image.');
  }
 }
 if(key==='videos')for(const slot of Object.keys(videos)){
  if(fields&&!fields.some(field=>field.key===`${slot}.enabled`))continue;const read=name=>Object.hasOwn(result,`${slot}.${name}`)?result[`${slot}.${name}`]:module.fields.find(f=>f.key===`${slot}.${name}`).default;if(read('enabled'))fail(read('src')&&read('poster')&&read('label'),'Every visible video needs a file, poster and label.');}
 return result;
}
export function siteModulesRouter(db){
 const router=Router();router.use('/admin/site-content',(req,res,next)=>{res.set('Content-Security-Policy',"default-src 'self'; img-src 'self' data: https:; media-src 'self' https:; style-src 'self'; script-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'self'");next();});router.use('/admin/site-content',(req,res,next)=>canEdit(req.user)?next():next(Object.assign(new Error('Publishing access required.'),{status:403})));
 router.get('/admin/site-content',(req,res)=>res.redirect(302,'/admin/pages'));
 router.get('/admin/site-content/edit',async(req,res)=>{
  const key=req.query.key,entry=modules.get(key);fail(entry,'Unknown website area.',404);fail(!entry.adminOnly||req.user.role==='admin','Administrator access required.',403);
  const showreel=key==='videos'&&req.query.section==='showreel';
  const sections=moduleSections.get(key);
  if(key===workInFrameKey){
   const [row]=await rows(db,'SELECT draft,published,revision FROM cms_site_modules WHERE module_key=?',[key]);
   const draft=json(row?.draft)||{},published=json(row?.published)||{};
   const [visibility]=await rows(db,'SELECT published FROM cms_site_modules WHERE module_key=?',[visibilityKey]);
   const visible=json(visibility?.published);
   const sectionEnabled=visible?visible.work!==false:published.enabled!==false;
   if(req.query.section===undefined){
    const slides=[],pendingDeletes=[];
    for(const [id,section] of workInFrameSections){
     if(!section.slide)continue;
     if(slideDeleted(draft,section.slide)){
      if(!slideDeleted(published,section.slide))pendingDeletes.push({id,title:workSlide(section,published).title});
      continue;
     }
     slides.push({...workSlide(section,draft),editHref:editUrl(key,id),viewHref:editUrl(key,id)+'&view=1',id,
      live:!slideDeleted(published,section.slide)&&sectionEnabled&&workSlide(section,published).enabled});
    }
    slides.sort((a,b)=>a.position-b.position);
    const history=await rows(db,'SELECT revision,action,created_at FROM cms_site_module_revisions WHERE module_key=? ORDER BY revision DESC LIMIT 10',[key]);
    const pending=Object.keys({...draft,...published}).some(field=>JSON.stringify(draft[field])!==JSON.stringify(published[field]));
    return res.render('work-in-frame-list',{key,module:entry,slides,revision:row?.revision||0,pending,pendingDeletes,history,
     sectionEnabled});
   }
   const section=sections.get(req.query.section);
   fail(section&&(!section.slide||!slideDeleted(draft,section.slide)),'Slide or section not found.',404);
   const slide=section.slide?workSlide(section,draft):null;
   if(req.query.view==='1'){
    fail(slide,'Slide not found.',404);
    return res.render('work-in-frame-slide',{slide,editHref:editUrl(key,req.query.section),listHref:editUrl(key),
     sectionEnabled});
   }
   const module={...entry,label:slide?.title||section.label,fields:section.fields,href:null};
   return res.render('site-module-edit',{key,module,draft,revision:row?.revision||0,live:Boolean(row?.published),history:[],
    sectionId:req.query.section,sectionsUrl:editUrl(key),sectionsLabel:entry.label});
  }
  if(sections&&req.query.section===undefined){
   const links=[...sections].map(([id,section])=>({
    label:entry===budgetingModule&&id==='faqs'?'FAQs':section.label,
    href:editUrl(key,id),
   }));
   return res.render('site-module-sections',{module:entry,sections:links});
  }
  const section=sections?.get(req.query.section);
  if(sections)fail(section,'Unknown page section.',404);
  const module=section?{...entry,label:section.label,area:entry.label,fields:section.fields}:
   showreel?{...entry,label:'Homepage showreel',href:'/#showreel',fields:showreelFields}:key==='videos'?{...entry,label:'Page videos',fields:pageVideoFields}:entry;
  const row=(await rows(db,'SELECT * FROM cms_site_modules WHERE module_key=?',[key]))[0];
  const draft=row?json(row.draft):{};
  const sectionKeys=section&&new Set(section.fields.map(field=>field.key));
  const live=section?Object.keys(sectionValues(json(row?.published),sectionKeys,true)).length>0:showreel?Boolean(row?.published&&Object.keys(showreelValues(json(row.published),true)).length):Boolean(row?.published);
  const historyQuery='SELECT revision,action,created_at FROM cms_site_module_revisions WHERE module_key=? ORDER BY revision DESC LIMIT 10';
  const history=await rows(db,historyQuery,[key]);
  if(key===visibilityKey){
   // Honour the original slideshow switch until the first visibility publication.
   let published=json(row?.published);
   if(!published){
    const [work]=await rows(db,'SELECT published FROM cms_site_modules WHERE module_key=?',[workInFrameKey]);
    published={work:json(work?.published)?.enabled!==false};
   }
   return res.render('home-visibility',{key,module,draft:row?draft:published,published,revision:row?.revision||0,history});
  }
  const budgetingFaqLayout=entry===budgetingModule&&req.query.section==='faqs';
  let faqEditor;
  if(budgetingFaqLayout&&req.user.role==='admin'){
   const [faqRows,faqHistory]=await Promise.all([
    rows(db,'SELECT revision,draft FROM cms_site_modules WHERE module_key=?',[budgetingFaqKey]),
    rows(db,historyQuery,[budgetingFaqKey]),
   ]);
   const faqRow=faqRows[0];
   faqEditor={key:budgetingFaqKey,module:modules.get(budgetingFaqKey),
    draft:json(faqRow?.draft)||{},revision:faqRow?.revision||0,history:faqHistory};
  }
  if(key==='navigation'){
   const sectionId=req.query.section;
   return res.render('site-navigation-edit',{key,module,draft,revision:row?.revision||0,history,sectionId,
    menu:sectionId==='header'?headerMenu:footerMenu,
    placements:menuPlacements(sectionId),defaultPlacement:defaultMenuPlacement(sectionId),
    socials:sectionId==='footer'?footerSocialProfiles(await settings(db)):[],
   });
  }
  const page=showreel?'home':parentPageForModule(key);
  res.render('site-module-edit',{key,module,draft,revision:row?.revision||0,live,history,showreel,budgetingFaqLayout,faqEditor,
   sectionId:section?req.query.section:null,
   sectionsUrl:page?pageDirectoryUrl(page):section?editUrl(key):null,
   sectionsLabel:page?pageRegistry.get(page).label:entry.label});
 });
 router.post('/admin/site-content/save',async(req,res)=>{
  const key=req.body.module_key,module=modules.get(key);fail(module,'Unknown website area.',404);fail(!module.adminOnly||req.user.role==='admin','Administrator access required.',403);
  const showreel=key==='videos'&&req.body.section==='showreel';
  const sectionId=req.body.section;
  const placement=req.body.placement;
  const placementFields=typeof placement==='string'&&key.startsWith('images:')
   ?module.fields.filter(field=>field.key===placement+'.src'||field.key===placement+'.alt'):[];
  if(placement!==undefined)fail(placementFields.some(field=>field.type==='image'),'Unknown image placement.',404);
  const section=placementFields.length?{fields:placementFields}:moduleSections.get(key)?.get(sectionId);
  if(sectionId!==undefined)fail(section||showreel,'Unknown page section.',404);
  const action=req.body.action;
  const removeLiveSlide=key===workInFrameKey&&action==='remove_slide';
  const deleteSlide=key===workInFrameKey&&(action==='delete_slide'||removeLiveSlide);
  const publishDraft=key===workInFrameKey&&action==='publish_draft';
  fail(deleteSlide||publishDraft||['draft','publish','reset','restore'].includes(action),'Choose a valid action.');
  if(deleteSlide)fail(section?.slide&&req.body.confirm==='delete','Confirm which slide to delete.');
  if(publishDraft)fail(!section,'Publish the complete draft from the slide list.');
  let fields=section?.fields||(key==='videos'?(showreel?showreelFields:pageVideoFields):module.fields);
  const menuEditor=key==='navigation'&&section&&req.body.menu_editor==='1'&&['draft','publish'].includes(action);
  if(menuEditor){
   fields=fields.filter(field=>field.key.startsWith('header.cta.')||field.type==='boolean'||(field.type==='customLinks'&&req.body.menu_custom_links==='1')||
    (field.type==='number'&&(sectionId==='header'||field.key.includes('.links.'))));
  }
  if(key==='navigation'&&section&&['draft','publish'].includes(action)&&req.body.menu_custom_links!=='1'){
   fields=fields.filter(field=>field.type!=='customLinks');
  }
  let draft=deleteSlide||publishDraft||['reset','restore'].includes(action)?{}:validateSiteModule(key,req.body,fields);
  for(const field of fields){const value=draft[field.key];if(['image','video','captions'].includes(field.type)&&value){const match=value.match(/^\/media\/(\d+)(?:\/(video\.mp4|captions\.vtt))?$/);if(match){const media=(await rows(db,'SELECT m.mime FROM cms_media m WHERE m.id=? AND NOT EXISTS(SELECT 1 FROM talent_accounts t WHERE t.image_id=m.id)',[match[1]]))[0];fail(media&&(field.type==='image'?media.mime.startsWith('image/'):field.type==='video'?media.mime==='video/mp4':media.mime==='text/vtt'),'The selected uploaded media does not exist or has the wrong type.');}}}
  let revision,savedPlacement;
  const connection=await db.getConnection();try{await connection.beginTransaction();const current=(await rows(connection,'SELECT * FROM cms_site_modules WHERE module_key=? FOR UPDATE',[key]))[0];fail(Number(req.body.revision)===(current?.revision||0),'This content changed. Reload before saving.',409);
   const previousDraft=json(current?.draft)||{};
   if(key===workInFrameKey&&section?.slide&&!removeLiveSlide)fail(!slideDeleted(previousDraft,section.slide),'Slide not found.',404);
   if(module===budgetingModule&&(action==='draft'||action==='publish')){
    const previous=json(current?.draft)||{};
    for(const field of fields.filter(field=>field.section&&field.type==='boolean')){
     if(!hasSectionVisibility(req.body,field.key)&&Object.hasOwn(previous,field.key))draft[field.key]=previous[field.key];
    }
   }
   if(action==='restore'){fail(Number.isSafeInteger(Number(req.body.restore_revision))&&Number(req.body.restore_revision)>0,'Choose a revision to restore.');const previous=(await rows(connection,'SELECT snapshot FROM cms_site_module_revisions WHERE module_key=? AND revision=?',[key,Number(req.body.restore_revision)]))[0];fail(previous,'Revision not found.',404);draft=json(previous.snapshot).draft;}
   const live=current?.published?json(current.published):null;
   if(publishDraft)draft=previousDraft;
   let slideRemoval;
   if(deleteSlide){
    const keys=new Set(fields.map(field=>field.key));
    slideRemoval={
     keys,
     values:{[`slides.${section.slide}.enabled`]:false,[`slides.${section.slide}.deleted`]:true},
    };
    draft={...sectionValues(previousDraft,keys,false),...slideRemoval.values};
   }
   // Older whole-section forms may still submit after a slide was deleted.
   if(key===workInFrameKey&&!section&&(action==='draft'||action==='publish')){
    for(const [field,value] of Object.entries(previousDraft)){
     if(value===true&&/^slides\.[^.]+\.deleted$/.test(field)){
      const prefix=field.slice(0,-'deleted'.length);
      draft=Object.fromEntries(Object.entries(draft).filter(([name])=>!name.startsWith(prefix)));
      draft[field]=true;
      draft[prefix+'enabled']=false;
     }
    }
   }
   let published=action==='publish'||publishDraft?draft:action==='reset'?null:live;
   if(removeLiveSlide)published={...sectionValues(live,slideRemoval.keys,false),...slideRemoval.values};
   if(action==='reset')draft={};
   if(key===visibilityKey&&action==='reset')published={};
   if(key===workInFrameKey&&!section&&previousDraft.enabled===false)draft.enabled=false;
   if(key==='navigation'&&!section&&req.body.menu_custom_links!=='1'){
    for(const side of ['header','footer']){
     const customKey=`${side}.customLinks`;
     const savedDraft=json(current?.draft)?.[customKey];
     if(savedDraft&&(action==='draft'||action==='publish'))draft[customKey]=savedDraft;
     if(live?.[customKey]&&action==='publish')published={...published,[customKey]:live[customKey]};
    }
   }
   if(section&&!deleteSlide){
    const keys=new Set(fields.map(field=>field.key));
    if(key===workInFrameKey&&section.slide)keys.add(`slides.${section.slide}.deleted`);
    const next=sectionValues(draft,keys,true);
    draft={...sectionValues(json(current?.draft),keys,false),...next};
    if(action==='publish'||action==='reset'){
     published={...sectionValues(live,keys,false),...next};
     if(!Object.keys(published).length)published=null;
    }
   }
   if(key==='videos'){
    const next=showreelValues(draft,showreel);
    draft={...showreelValues(json(current?.draft),!showreel),...next};
    if(action==='publish'||action==='reset'){
     published={...showreelValues(live,!showreel),...next};
     if(!Object.keys(published).length)published=null;
    }
   }
   revision=(current?.revision||0)+1;
   if(placement)savedPlacement=Object.fromEntries(fields.map(field=>[field.key,draft[field.key]??field.default]));
   await rows(connection,'INSERT INTO cms_site_modules(module_key,draft,published,revision,updated_by) VALUES(?,?,?,?,?) ON DUPLICATE KEY UPDATE draft=VALUES(draft),published=VALUES(published),revision=VALUES(revision),updated_by=VALUES(updated_by)',[key,JSON.stringify(draft),published?JSON.stringify(published):null,revision,req.user.id]);
   await rows(connection,'INSERT INTO cms_site_module_revisions(module_key,revision,snapshot,action,created_by) VALUES(?,?,?,?,?)',[key,revision,JSON.stringify({draft,published}),action,req.user.id]);
   const usePublished=action==='publish'||publishDraft||removeLiveSlide;
   const previousValues=usePublished?live:previousDraft;
   const nextValues=usePublished?published:draft;
   const area=placement?placementFields[0].label:showreel?'Showreel':section?.slide?workSlide(section,previousValues||{}).title:section?.label||module.area;
   const changes=fields.filter(field=>JSON.stringify(previousValues?.[field.key])!==JSON.stringify(nextValues?.[field.key])).map(field=>({field:field.label||'Custom navigation links'}));
   await audit(connection,req.user,`site_${publishDraft?'publish':action}`,'site_content',key,{location:{section:area,sectionId:deleteSlide?undefined:sectionId},changes,revision});
   await connection.commit();
  }catch(error){await connection.rollback();throw error;}finally{connection.release();}
  if(placement&&req.accepts(['html','json'])==='json')return res.json({revision,values:savedPlacement});
  res.redirect(`${editUrl(key,deleteSlide?undefined:sectionId)}&saved=1${placement?'#image-'+encodeURIComponent(placement):''}`);
 });return router;
}
