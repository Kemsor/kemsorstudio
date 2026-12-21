import ManagedHero from '../ManagedHero';
import MemberNotifications from './MemberNotifications';
import EnquiryDirectorProfile from './EnquiryDirectorProfile';
import MemberPasswordForm from './MemberPasswordForm';
import {MemberProfileErrors,MemberProfileField,MemberLocationFields,MemberProfilePhone,MemberFormatError} from './MemberProfileFields';
import {directorFormats} from '../../../shared/director-profile.js';
import {memberSocialPlatforms} from '../../../shared/member-social-platforms.js';
import {memberProfileErrors,profileNameMinimum,profileIntroductionMinimum} from '../../../shared/member-profile-validation.js';
import MyCastingApplications from '../MyCastingApplications';
import React,{useEffect,useRef,useState} from 'react';
import SiteIcon from '../SiteIcon';
import {api,siteLink,publicPreview} from '../talent-api';
import {LogoutButton} from '../MemberSession';
import './member-dashboard.css';
import './member-studio.css';
import {memberTab,profileReadiness,matchingItems} from '../member-workspace';
const tabs=[['overview','home','Overview'],['profile','script','My profile'],['saved','bookmark','Shortlist'],['messages','contact','Conversations'],['applications','script','My applications'],['password','lock','Change password']];
export default function MemberDashboard({Field,Portrait,ProfessionalFields}){
 const requestedSection=useRef(null),mobileMenu=useRef(null);
 const [mobileNavOpen,setMobileNavOpen]=useState(false),[mobilePhotoOpen,setMobilePhotoOpen]=useState(false);
 const [fieldErrors,setFieldErrors]=useState({});
 const linkedRecord=new URLSearchParams(location.search);
 const linkedEnquiry=linkedRecord.get('enquiry'),linkedApplication=linkedRecord.get('application');
 const [query,setQuery]=useState(''),[conversationStatus,setConversationStatus]=useState('all');
 const [user,setUser]=useState(),[workspace,setWorkspace]=useState({saved:[],enquiries:[]}),[tab,setTab]=useState(()=>memberTab(location.hash)),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[photoBusy,setPhotoBusy]=useState(false);
 async function load(){const data=await api('/api/talent/session');setUser(data.user);if(data.user)setWorkspace(await api('/api/talent/workspace'));}
 useEffect(()=>{load().catch(e=>setError(e.message));},[]);
 useEffect(()=>{
  const sync=()=>{setTab(memberTab(location.hash,user?.role));setQuery('');setConversationStatus('all');};
  sync();window.addEventListener('hashchange',sync);window.addEventListener('popstate',sync);
  return()=>{window.removeEventListener('hashchange',sync);window.removeEventListener('popstate',sync);};
 },[user?.role]);
 useEffect(()=>{
  if(tab!=='profile'||!requestedSection.current)return;
  const frame=requestAnimationFrame(()=>{
   const {section,field}=requestedSection.current;requestedSection.current=null;
   const target=document.getElementById(section);
   target?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth',block:'start'});
   const control=field?target?.querySelector(`[name="${field}"]`):target?.querySelector('input,select,textarea');
   control?.focus({preventScroll:true});
  });
  return()=>cancelAnimationFrame(frame);
 },[tab]);
 function navigate(next,section,field){
  if(mobileNavOpen){mobileMenu.current?.focus({preventScroll:true});setMobileNavOpen(false);}
  if(section==='member-portrait')setMobilePhotoOpen(true);
  requestedSection.current=section?{section,field}:null;setTab(next);setFieldErrors({});setError('');setMessage('');setQuery('');setConversationStatus('all');
  if(location.hash!==`#${next}`||linkedEnquiry||linkedApplication)history.pushState(null,'',`${location.pathname}#${next}`);
  if(!section)requestAnimationFrame(()=>window.scrollTo({top:0,left:0,behavior:'instant'}));
 }
 function showFieldErrors(form,fields){
  setFieldErrors(fields);
  const first=Array.from(form.elements).find(control=>control.name&&fields[control.name]&&!control.disabled);
  requestAnimationFrame(()=>first?.focus());
 }
 function clearEditedField(event){
  const field=event.target.name;
  const dependent={location_country:['base_state','city','other_city','location_address'],
   base_state:['city','other_city'],city:['other_city'],contact_phone_country:['contact_phone'],department:['specialty']};
  const edited=[field,...(dependent[field]||[])];
  if(!edited.some(name=>fieldErrors[name]))return;
  setFieldErrors(previous=>{
   const next={...previous};
   for(const name of edited)delete next[name];
   return next;
  });
 }
 async function submit(event){
  event.preventDefault();
  const form=event.currentTarget;
  const values=new FormData(form);
  const data=Object.fromEntries(values);
  if(user.role==='hirer')data.director_formats=values.getAll('director_formats');
  setError('');setMessage('');
  const fields=memberProfileErrors(data);
  for(const control of form.elements){
   if(!control.name||!control.willValidate)continue;
   if(control.validity.valueMissing||control.required&&!control.value.trim())fields[control.name]='This field is required.';
   else if(control.validity.typeMismatch)fields[control.name]='Enter a full website URL.';
  }
  if(Object.keys(fields).length){showFieldErrors(form,fields);return;}
  setFieldErrors({});
  const social_links=Object.fromEntries(memberSocialPlatforms.map(({id})=>[id,data[id]]));
  for(const {id} of memberSocialPlatforms)delete data[id];
  setBusy(true);
  try{
   const result=await api('/api/talent/profile',{...data,social_links,visible:data.visible==='on'});
   await load();setMessage(result.message);
  }catch(error){
   if(Object.keys(error.fields||{}).length)showFieldErrors(form,error.fields);
   else setError(error.message);
  }finally{setBusy(false);}

 }
 async function photo(event){
  event.preventDefault();
  const form=event.currentTarget;
  const data=new FormData(form);
  const file=data.get('image');
  setMessage('');setError('');
  if(!file?.size){showFieldErrors(form,{...fieldErrors,image:'Choose a portrait photo.'});return;}
  if(file.size>5*1024*1024){showFieldErrors(form,{...fieldErrors,image:'Choose a photo up to 5 MB.'});return;}
  setPhotoBusy(true);
  try{
   await api('/api/talent/photo',data);
   await load();
   setFieldErrors(previous=>({...previous,image:undefined}));
   setMessage('Portrait updated.');
  }catch(error){
   showFieldErrors(form,{...fieldErrors,image:error.message});
  }finally{setPhotoBusy(false);}
 }
 async function respond(id,status){setBusy(true);setError('');try{await api(`/api/talent/enquiries/${id}`,{status});await load();setMessage('Your response has been saved.');}catch(e){setError(e.message);}finally{setBusy(false);}}
 const professional=user?.role==='hirer',readiness=profileReadiness(user),complete=readiness.percent;
 const checklist=readiness.checks.filter(item=>item.key!=='contact_phone');
 const missing=checklist.filter(item=>!item.complete),menu=tabs.filter(([key])=>(key!=='saved'||professional)&&(key!=='applications'||!professional));
 const filteredSaved=matchingItems(workspace.saved,query,['name','profession','city','skills']);
 const selectedConversations=linkedEnquiry?workspace.enquiries.filter(item=>String(item.id)===linkedEnquiry):workspace.enquiries;
 const filteredConversations=matchingItems(selectedConversations,query,['project','other_name','message']).filter(item=>conversationStatus==='all'||item.status===conversationStatus);
 const unread=workspace.enquiries.filter(e=>e.status==='new').length;
 const status=user?.status==='approved'?'Studio reviewed':user?.status==='suspended'?'Account paused':'Awaiting review';
 const badge=<span className={`member-status ${user?.status==='approved'?'is-approved':''}`}><i/>{status}</span>;
 function empty(icon,title,copy,action){return <div className="member-empty"><SiteIcon name={icon} size={28}/><h3>{title}</h3><p>{copy}</p>{action}</div>}
 function conversations(items){return items.map(item=><article className="member-conversation" key={item.id}><div className="member-conversation-top"><span className="member-person-initial">{item.other_name?.slice(0,1)}</span><div><h3>{item.project}</h3><p>{item.other_name}</p></div><span className="member-tag">{item.status}</span></div><p className="member-message-text">{item.message}</p>{!professional&&<EnquiryDirectorProfile enquiryId={item.id}/>}
  {!professional&&item.status==='new'&&<div className="member-actions"><button disabled={busy} onClick={()=>respond(item.id,'interested')}>Interested</button><button disabled={busy} onClick={()=>respond(item.id,'declined')}>Decline</button></div>}</article>)}
 if(user===undefined)return <section className="member-loading" role="status">{error||'Opening your studio workspace…'}{error&&<button onClick={()=>{setError('');load().catch(e=>setError(e.message));}}>Try again</button>}</section>;
 if(!user)return <><ManagedHero title="Member workspace" description="Sign in to manage your profile, build connections and keep your conversations in one place." responsiveCmsImage/><section className="member-loading member-sign-in"><div className="member-gate-mark"><SiteIcon name="film" size={32}/></div><p className="member-kicker">YOUR PRIVATE WORKSPACE</p><h2>Your next chapter starts here</h2><p>Sign in to manage your profile, build connections and keep your conversations in one place.</p><div><a className="member-gate-primary" href={siteLink('login')}>Sign in to your workspace <SiteIcon name="arrow" size={17}/></a><a href={siteLink('join')}>New here? Join Kemsor</a></div></section></>;
 return <div className="member-dashboard" data-member-tab={tab}><aside id="member-sidebar" className="member-sidebar" data-mobile-nav-open={mobileNavOpen} data-lenis-prevent>
  <button type="button" className="member-mobile-menu" ref={mobileMenu} aria-expanded={mobileNavOpen}
   aria-controls="member-dashboard-nav member-sidebar-utilities" onClick={()=>setMobileNavOpen(open=>!open)}>
   <SiteIcon name="menu" size={19}/><span>Workspace menu</span><span className="member-mobile-menu-current">{menu.find(([key])=>key===tab)?.[2]}</span>
  </button>
  <a className="member-brand" href={siteLink('profile')}><img src={`${import.meta.env.BASE_URL}assets/profile/workspace-mark.webp`} width="48" height="44" alt=""/><div>KEMSOR<small>THE STUDIO WORKSPACE</small></div></a><div className="member-identity"><Portrait person={user} view="avatar"/><strong>{user.name}</strong><small>{user.specialty||user.profession||(professional?'Film professional':'Artist / Crew')}</small>{badge}</div><p className="member-nav-label">YOUR WORKSPACE</p><nav id="member-dashboard-nav" aria-label="Member dashboard" style={{'--member-nav-count':menu.length}}>{menu.map(([key,icon,label])=><button type="button" key={key} aria-current={tab===key?'page':undefined} onClick={()=>navigate(key)}><SiteIcon name={icon} size={19}/><span>{label}</span>{key==='messages'&&unread>0&&<small>{unread}</small>}{key==='saved'&&workspace.saved.length>0&&<small>{workspace.saved.length}</small>}</button>)}</nav><div className="member-sidebar-bottom" id="member-sidebar-utilities">{<a href={siteLink('script-to-production')}><SiteIcon name="film" size={18}/>FilmDesk</a>}<a href={siteLink('contact')}><SiteIcon name="contact" size={18}/>Studio support</a><LogoutButton/></div></aside>
 <div className="member-main"><header className="member-topbar"><p><span className="member-live-dot"/> MY STUDIO <span>/ {menu.find(([key])=>key===tab)?.[2]}</span></p><div className="member-topbar-actions"><a href={siteLink('talent-hunt')}><SiteIcon name="people" size={18}/> Find artists</a><MemberNotifications/></div></header><div className="member-content" id="member-workspace"><header className="member-page-heading"><div className="member-heading-copy">{tab!=='applications'&&tab!=='password'&&<p className="member-kicker">{tab==='overview'?'YOUR NEXT CHAPTER':tab==='profile'?'MAKE YOUR INTRODUCTION':tab==='saved'?'YOUR PRODUCTION NETWORK':'KEEP THE CONVERSATION MOVING'}</p>}<h1>{tab==='overview'?<>Welcome back, <em>{user.name.split(' ')[0]}.</em></>:tab==='profile'?'My profile':tab==='applications'?'Casting applications':tab==='password'?'Change password':tab==='saved'?<>People worth <em>remembering.</em></>:<>Stories start <em>with a conversation.</em></>}</h1><p>{tab==='overview'?'A little planning. The right people. Your next great story.':tab==='profile'?'Keep your experience, skills and availability up to date.':tab==='applications'?'Track the status of each role you have applied for.':tab==='password'?'Update the password you use to sign in to your workspace.':tab==='saved'?'The artists and crew you have saved for your next project.':professional?'Follow the introductions you have made.':'Review project enquiries and let collaborators know you are interested.'}</p></div><div className="member-heading-actions">{tab==='overview'&&<div className="member-readiness-ring" style={{'--readiness':`${complete}%`}} role="img" aria-label={`Profile completeness ${complete} percent`}><span>{complete}<small>%</small></span></div>}{tab!=='profile'&&tab!=='applications'&&tab!=='password'&&<button className="member-outline" onClick={()=>navigate('profile')}><SiteIcon name="script" size={18}/>Edit profile</button>}</div></header>
 {tab!=='profile'&&<>{error&&<p className="member-feedback is-error" role="alert">{error}</p>}{message&&<p className="member-feedback" role="status">{message}</p>}</>}
 {tab==='profile'&&!professional&&<dl className="member-shortlist-count">
  <dt><SiteIcon name="bookmark" size={18}/> Shortlisted by directors</dt>
  <dd>{workspace.shortlistedByCount??'—'}</dd>
 </dl>}
 {tab==='overview'&&!user.contact_phone&&<p className="member-feedback">Add your private contact number. <button type="button" className="member-outline" onClick={()=>navigate('profile','member-essentials','contact_phone')}>Add contact number</button></p>}
 {tab==='overview'&&<><div className="member-metrics"><button onClick={()=>navigate('profile')}><span><SiteIcon name="script"/>Profile completeness</span><strong>{complete}<small>%</small></strong><p>Make your introduction complete</p><div className="member-progress" role="progressbar" aria-label="Profile completeness" aria-valuenow={complete} aria-valuemin={0} aria-valuemax={100}><i style={{width:`${complete}%`}}/></div></button><button onClick={()=>navigate('messages')}><span><SiteIcon name="contact"/>Conversations</span><strong>{workspace.enquiries.length.toString().padStart(2,'0')}</strong><p>{unread?`${unread} awaiting a response`:'Your introductions, in one place'}</p></button><button onClick={()=>professional?navigate('saved'):location.assign(siteLink('talent-hunt'))}><span><SiteIcon name={professional?'bookmark':'people'}/>{professional?'Saved talent':'Talent network'}</span><strong>{professional?workspace.saved.length.toString().padStart(2,'0'):<SiteIcon name="people" size={35}/>}</strong><p>{professional?'Build the team behind the story':'Meet the people behind the frame'}</p></button></div>
 <section className="member-readiness-panel" aria-labelledby="readiness-title"><div className="member-readiness-copy"><span className="member-section-mark"><SiteIcon name="target" size={20}/></span><div><p className="member-kicker">YOUR INTRODUCTION, AT A GLANCE</p><h2 id="readiness-title">{complete===100?'Ready for your next chapter.':'Every detail tells your story.'}</h2><p>{readiness.done} of {readiness.total} profile details added.</p><p><strong>Studio approval</strong> · {status}</p></div></div><div className="member-checklist">{(missing.length?missing.slice(0,3):checklist.slice(0,3)).map(item=><button key={item.key} onClick={()=>navigate('profile',item.section,['showreel','contact_phone'].includes(item.key)?item.key:undefined)}><span className={item.complete?'is-done':''}><SiteIcon name={item.complete?'check':'plus'} size={14}/></span>{item.complete?item.label:`Add ${item.label.toLowerCase()}`}<SiteIcon name="arrow" size={14}/></button>)}</div></section>
 <div className="member-overview-grid"><section className="member-feature"><div className="member-feature-decoration" aria-hidden="true"><SiteIcon name="film" size={170}/></div><p className="member-kicker">PEOPLE. PLANNING. PRODUCTION.</p><h2>{professional?<>Your next story.<br/><em>The right cast.</em></>:<>Your work deserves<br/><em>to be seen.</em></>}</h2><p>{professional?'Discover reviewed artists and crew by discipline, location and language. Save the people who feel right for your project.':'Build a thoughtful profile that gives the studio a clear picture of your craft and experience.'}</p><a className="member-primary" href={professional?siteLink('talent-hunt'):'#'} onClick={professional?undefined:e=>{e.preventDefault();navigate('profile');}}><SiteIcon name={professional?'people':'script'} size={18}/>{professional?'Search artists':'Build your profile'}</a></section><section className="member-panel member-next"><p className="member-kicker">A FEW GOOD NEXT STEPS</p><h2>Keep things moving.</h2><button onClick={()=>navigate('profile')}><div><strong>{complete===100?'Keep your profile current':'Complete your introduction'}</strong><small>{missing.length?`Add your ${missing.slice(0,3).map(item=>item.label.toLowerCase()).join(', ')}.`:'Review availability and recent credits.'}</small></div><SiteIcon name="script" size={18}/></button><a href={siteLink('talent-hunt')}><div><strong>Explore the network</strong><small>Find a discipline, a skill, a collaborator.</small></div><SiteIcon name="people" size={18}/></a><button onClick={()=>navigate('messages')}><div><strong>Check your conversations</strong><small>{workspace.enquiries.length?'Pick up where you left off.':'Your future introductions will appear here.'}</small></div><SiteIcon name="contact" size={18}/></button></section></div><section className="member-panel"><div className="member-panel-heading"><div><p className="member-kicker">YOUR CONNECTIONS</p><h2>Recent conversations</h2></div><button onClick={()=>navigate('messages')}>View all</button></div>{workspace.enquiries.length?conversations(workspace.enquiries.slice(0,2)):empty('contact','Your next conversation starts here.',professional?'Find an artist, explore their work and make an introduction.':'Project enquiries will appear here when collaborators get in touch.',<a href={siteLink('talent-hunt')}>Explore artists & crew</a>)}</section></>}
 {tab==='profile'&&<MemberProfileErrors.Provider value={fieldErrors}><div className="member-profile-grid member-profile-editor"><aside id="member-portrait" className="member-panel member-portrait" data-mobile-photo-open={mobilePhotoOpen}><p className="member-kicker">YOUR PROFILE CARD</p><Portrait person={user} view="avatar"/><h2>{user.name}</h2>{badge}<p>Your email stays private.<br/>{user.email}</p><button type="button" className="member-outline member-portrait-toggle" aria-expanded={mobilePhotoOpen}
  aria-controls="member-portrait-form" onClick={()=>setMobilePhotoOpen(open=>!open)}>
  {mobilePhotoOpen?'Hide photo controls':'Change profile photo'}
 </button><form id="member-portrait-form" onSubmit={photo} onChange={clearEditedField} noValidate><MemberProfileField label="Portrait photo · PNG, JPEG or WebP, max 5 MB" name="image" type="file" accept="image/png,image/jpeg,image/webp" required/><button className="member-outline" disabled={photoBusy}>{photoBusy?'Uploading…':'Update portrait'}</button></form><p className="member-review-note"><SiteIcon name="lock" size={17}/>{user.status==='approved'?'Your profile is approved.':'Your profile is awaiting studio review.'}</p></aside><form className="talent-form member-profile-form member-sectioned-form" onSubmit={submit} onChange={clearEditedField} noValidate key={user.id}><section id="member-essentials" className="member-panel member-edit-section"><div className="member-edit-heading"><span className="member-editor-number">01</span><div><h2>The essentials</h2><p>Your name, location and place in the industry.</p></div></div><div className="member-field-grid"><MemberProfileField label="Professional name" name="name" placeholder="Name used in your credits" defaultValue={user.name} required minLength={profileNameMinimum} maxLength={100}/><MemberLocationFields user={user}/><MemberProfilePhone number={user.contact_phone}/><MemberProfileField label={professional?"Production company or affiliation":"Organisation"} name="organisation" placeholder="Company or organisation name" defaultValue={user.organisation||''} maxLength={150}/>{!professional&&<MemberProfileField label="Profession / department" name="profession" placeholder="e.g. Actor or cinematographer" defaultValue={user.profession||''} maxLength={100}/>}</div>{professional&&<div className="member-field-grid member-department-fields"><ProfessionalFields profile initialDepartment={user.department} initialRole={user.specialty}/></div>}</section><section id="member-craft" className="member-panel member-edit-section"><div className="member-edit-heading"><span className="member-editor-number">02</span><div><h2>Your craft & experience</h2><p>Give collaborators a feel for your work.</p></div></div><div className="member-field-grid"><MemberProfileField label="Languages" name="languages" placeholder="e.g. Hindi, English" defaultValue={user.languages||''} maxLength={300}/><MemberProfileField label="Skills" name="skills" placeholder="e.g. Voice acting, dance" defaultValue={user.skills||''} maxLength={500}/><MemberProfileField label="Your introduction" name="bio" placeholder="Introduce yourself and the work you do (at least 20 characters)." type="textarea" minLength={profileIntroductionMinimum} defaultValue={user.bio||''} maxLength={3000}/><MemberProfileField label={professional?"Selected credits":"Credits / experience"} name="credits" placeholder={professional?"Project title, your role, and year. Add one credit per line.":"List relevant productions, roles or training."} type="textarea" defaultValue={user.credits||''} maxLength={3000}/></div></section>{professional&&<section className="member-panel member-edit-section">
 <fieldset id="member-director-formats" className="member-director-formats">
  <legend>Formats you work in</legend><MemberFormatError/>
  <div className="member-director-format-options">
   {directorFormats.map(format=><label className="talent-check" key={format}>
    <input type="checkbox" name="director_formats" aria-describedby="member-format-error" aria-invalid={fieldErrors.director_formats?true:undefined} value={format} defaultChecked={user.director_formats?.includes(format)}/> {format}
   </label>)}
  </div>
 </fieldset>
 </section>}<section id="member-availability" className="member-panel member-edit-section"><div className="member-edit-heading"><span className="member-editor-number">03</span><div><h2>Ready for the next story</h2><p>Share your portfolio and let us know when you are available.</p></div></div><div className="member-field-grid"><MemberProfileField label="Availability / work preferences" name="availability" placeholder="e.g. Available for shoots in Uttarakhand" defaultValue={user.availability||''} maxLength={300}/>{professional&&<MemberProfileField label="Website" name="director_website" type="url" placeholder="https://yourwebsite.com" defaultValue={user.director_website||''} maxLength={500}/>}<MemberProfileField label="Showreel or portfolio URL" name="showreel" placeholder="https://example.com/showreel" type="url" defaultValue={user.showreel||''} maxLength={500}/></div>{!professional&&<label className="talent-check member-visibility"><input type="checkbox" name="visible" defaultChecked={!!user.visible}/> Publish my professional profile in the For Actors directory after approval. My email stays private.</label>}</section><section id="member-social-links" className="member-panel member-edit-section"><div className="member-edit-heading"><span className="member-editor-number" aria-hidden="true">04</span><div><h2>Social media links</h2><p>{professional?'Optional links for the studio to review.':'Optional links appear on your reviewed profile when you choose to publish it.'}</p></div></div><div className="member-field-grid">{memberSocialPlatforms.map(({id,label,example})=><MemberProfileField key={id} label={label} name={id} type="url" placeholder={example} defaultValue={user.social_links?.[id]||''} maxLength={500}/>)}</div></section><div className="member-save-row member-panel"><div><strong>{user.status==='approved'?'Update your profile':'Save your profile for review'}</strong><p>{user.status==='approved'?'Your updates are saved immediately.':'The studio reviews your profile before publication.'}</p></div><button className="member-primary" disabled={busy||publicPreview}><SiteIcon name="check" size={18}/>{busy?'Saving…':user.status==='approved'?'Save profile':'Save & submit for review'}</button></div>
  {error?<p className="member-feedback is-error" role="alert">{error}</p>:message?<p className="member-feedback" role="status">{message}</p>:null}
 </form></div></MemberProfileErrors.Provider>}
 {tab==='password'&&<MemberPasswordForm Field={Field}/>}
 {tab==='saved'&&professional&&<section className="member-panel"><div className="member-list-toolbar"><label>Search your shortlist<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Name, discipline or location"/></label><p>{filteredSaved.length} of {workspace.saved.length} saved people</p></div>{filteredSaved.length?<div className="member-saved-grid">{filteredSaved.map(person=><article className="member-saved" key={person.id}><Portrait person={person}/><span className="member-tag">{person.profession||'Artist / Crew'}</span><h2>{person.name}</h2><p><SiteIcon name="location" size={15}/>{person.city||'Location not listed'}</p><div><a href={`${siteLink('talent-hunt')}?id=${person.id}`}>View profile</a><button aria-label={`Remove ${person.name} from shortlist`} onClick={async()=>{try{await api(`/api/talent/shortlists/${person.id}`,{remove:true});await load();}catch(e){setError(e.message);}}}><SiteIcon name="close" size={16}/>Remove</button></div></article>)}</div>:workspace.saved.length?empty('bookmark','No matches in your shortlist.','Try another name, discipline or location.',<button className="member-outline" onClick={()=>setQuery('')}>Clear search</button>):empty('bookmark','Leave room for the right people.','Save artists from the directory to build a shortlist for your project.',<a className="member-primary" href={siteLink('talent-hunt')}>Find artists</a>)}</section>}
 {tab==='applications'&&!professional&&<MyCastingApplications applicationId={linkedApplication}/>}
 {tab==='messages'&&<section className="member-panel">{linkedEnquiry&&<a href={siteLink('profile')+'#messages'}>View all conversations</a>}<div className="member-list-toolbar"><label>Search conversations<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Person, project or message"/></label><div className="member-status-filter"><label htmlFor="member-conversation-status">Status</label><select id="member-conversation-status" value={conversationStatus} onChange={e=>setConversationStatus(e.target.value)}><option value="all">All conversations</option><option value="new">Awaiting response</option><option value="interested">Interested</option><option value="declined">Declined</option></select></div></div>{filteredConversations.length?conversations(filteredConversations):workspace.enquiries.length?empty('contact','No conversations match.','Try another search or choose a different status.',<button className="member-outline" onClick={()=>{setQuery('');setConversationStatus('all');}}>Clear filters</button>):empty('contact','A good introduction goes a long way.',professional?'Your sent project enquiries will appear here.':'Your project invitations will appear here.')}</section>}
 {tab!=='applications'&&<footer className="member-workspace-foot"><a href={siteLink('contact')}>Need a hand? Talk to the studio</a></footer>}</div></div></div>;
}
