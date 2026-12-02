import categories from '../../shared/enquiry-categories.json' with {type:'json'};
export {categories};
export const statuses=['new','assigned','in_review','information_required','contacted','meeting_scheduled','qualified','accepted','converted','rejected','closed','spam'];
export const followUpStatuses=['assigned','in_review','information_required','contacted','meeting_scheduled','qualified','accepted'];
const partnershipCategories=['partnerships','brand','distribution','financing','partner_registration'];
// Shared by the list and CSV export so dashboard links and exports show the same scope.
export function enquiryListScope(query){
 const section=['all','other','partnerships'].includes(query.section)?query.section:'contact';
 const state=[...statuses,'follow_up'].includes(query.status)?query.status:'';
 const contact="COALESCE(source,'') REGEXP '(^|/)contact(/index[.]html|/)?([?].*)?$'";
 const partnership=`(category IN (${partnershipCategories.map(()=>'?').join(',')})
  OR COALESCE(source,'') REGEXP '(^|/)partner-with-us(/index[.]html|/)?([?].*)?$'
  OR (${contact} AND COALESCE(source,'') REGEXP '[?&](via=partnership|partner=(filmmakers|studios|co-producers|international-productions))(&|$)'))`;
 const scopes={all:'1=1',contact,other:`NOT (${contact})`,partnerships:partnership};
 const scopeParams=section==='partnerships'?partnershipCategories:[];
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
