import categories from '../../shared/enquiry-categories.json' with {type:'json'};
import {partnershipOnlyCategories} from '../../shared/partnership-enquiry.js';
export {categories};
export const statuses=['new','assigned','in_review','information_required','contacted','meeting_scheduled','qualified','accepted','converted','rejected','closed','spam'];
export const followUpStatuses=['assigned','in_review','information_required','contacted','meeting_scheduled','qualified','accepted'];
// Shared by the list and CSV export so dashboard links and exports show the same scope.
export function enquiryListScope(query){
 const section=['all','other','partnerships','artist-studio'].includes(query.section)?query.section:'contact';
 const state=[...statuses,'follow_up'].includes(query.status)?query.status:'';
 const contact="COALESCE(source,'') REGEXP '(^|/)contact(/index[.]html|/)?([?].*)?$'";
 const partnership=`(partnership_form=1 OR category IN (${partnershipOnlyCategories.map(()=>'?').join(',')})
  OR COALESCE(source,'') REGEXP '(^|/)partner-with-us(/index[.]html|/)?([?].*)?$'
  OR (${contact} AND COALESCE(source,'') REGEXP '[?&](via=partnership|partner=(filmmakers|studios|co-producers|international-productions))(&|$)'))`;
 const artistStudio=`(artist_studio_form=1 OR (category='creative' AND subject='Artist & Digital Media Studio'
  AND COALESCE(source,'') REGEXP '(^|/)artist-digital-media-studio(/index[.]html|/)?([?].*)?$'))`;
 const scopes={
  all:'1=1',
  contact:`(${contact}) AND NOT ${partnership} AND NOT ${artistStudio}`,
  other:`NOT (${contact}) AND NOT ${partnership} AND NOT ${artistStudio}`,
  partnerships:`${partnership} AND NOT ${artistStudio}`,
  'artist-studio':artistStudio,
 };
 const scopeParams=['all','artist-studio'].includes(section)?[]:partnershipOnlyCategories;
 const condition=state==='follow_up'?`status IN (${followUpStatuses.map(()=>'?').join(',')})`:'(?="" OR status=?)';
 return {section,state,where:`${scopes[section]} AND ${condition}`,params:[...scopeParams,...(state==='follow_up'?followUpStatuses:[state,state])]};
}
export function workflowFields(body){
 const priority=body.priority||'normal',tags=typeof body.tags==='string'?body.tags.trim():'',source=typeof body.source==='string'?body.source.trim():'website';
 if(!['low','normal','high','urgent'].includes(priority)||tags.length>500||source.length>200)throw Object.assign(new Error('Check priority, tags and source.'),{status:422});
 let followUp=null;
 if(body.follow_up_at){
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(body.follow_up_at)||Number.isNaN(Date.parse(body.follow_up_at+'Z')))throw Object.assign(new Error('Choose a valid follow-up date and time (UTC).'),{status:422});
  if(new Date(body.follow_up_at+'Z').toISOString().slice(0,16)!==body.follow_up_at)throw Object.assign(new Error('Choose a real calendar date for follow-up.'),{status:422});
  followUp=body.follow_up_at.replace('T',' ')+':00';
 }
 return {priority,tags,source,followUp};
}
