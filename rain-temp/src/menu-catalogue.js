import footerDefaults from '../../shared/footer-navigation.json' with {type:'json'};
import {navigation as headerDefaults} from './navigation.js';
import {getStudioContacts} from './studioContact.js';

export const headerCta = {label:'Talk to studio',href:'/contact/'};
export const headerMenu = headerDefaults;
export const footerMenu = footerDefaults;

const socialProfiles = [
 ['facebook','Facebook','https://www.facebook.com/kemsorstudio'],
 ['instagram','Instagram','https://www.instagram.com/kemsorstudio/'],
 ['youtube','YouTube','https://www.youtube.com/@kemsorstudio'],
 ['linkedin','LinkedIn',''],
 ['whatsapp','WhatsApp',''],
];
export function footerSocialProfiles(settings={}){
 const {whatsappHref}=getStudioContacts(settings);
 return socialProfiles.map(([id,label,fallback])=>({
  id,label,href:id==='whatsapp'?whatsappHref:typeof settings[id]==='string'&&(id!=='youtube'||settings[id].trim())?settings[id]:fallback,
 }));
}

const pagePositions = items => items.map((item,index)=>({
 value:'after:'+index,label:'After '+(item.label||item.title),
}));
export const defaultMenuPlacement = side => side==='header'?'header':'footer.custom';

export function menuPlacements(side){
 if(side==='footer')return [
  ...footerMenu.map((group,index)=>({
   id:`footer.${index}.links`,label:group.title,positions:pagePositions(group.links),
  })),
  {id:'footer.custom',label:'More pages',positions:[]},
 ];
 return [
  {id:'header',label:'Top-level link',positions:pagePositions(headerMenu)},
  ...headerMenu.flatMap((item,index)=>(item.groups||[]).map((group,groupIndex)=>({
   id:`header.${index}.groups.${groupIndex}.links`,
   label:group.title?`${item.label} → ${group.title.replace(/^\d+\s+/,'')}`:item.label,
   positions:pagePositions(group.links),
  }))),
 ];
}
