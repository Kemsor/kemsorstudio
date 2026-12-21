import ManagedHero, {InnerPageBanner,ResponsiveHeroImage} from '../ManagedHero';
import {defaultHeroImages} from '../default-hero-images';
import {mediaImageUrl} from '../../../shared/media-images.js';
import {memberSocialPlatforms} from '../../../shared/member-social-platforms.js';
import {memberPasswordMinLength,memberPasswordMaxLength,memberPasswordRequirements,validMemberPassword} from '../../../shared/member-password.js';
import CastingCalls from '../CastingCalls';
import PageBreadcrumbs from '../PageBreadcrumbs';
import StudioImage from '../StudioImage';
import MemberDashboard from './MemberDashboard';
import MemberContactField from '../MemberContactField';
import {MemberProfileField} from './MemberProfileFields';
import {profileCountryName} from '../../../shared/member-location.js';
import departments from '../../../shared/professional-roles.json';
import SiteIcon from '../SiteIcon';
import React,{useEffect,useState} from 'react';
import {api,siteLink,publicPreview,previewMessage} from '../talent-api';
import '../talent.css';
import {RememberMeField,useMember,WorkspaceReturnLink} from '../MemberSession';
import {getSiteModule} from '../siteContent';
import './talent-directory.css';
import './talent-discovery.css';
import './workspace-light.css';
import EnquirySuccess from '../EnquirySuccess';
import PasswordInput from '../PasswordInput';
import './auth-refinement.css';
import './talent-profile-refinement.css';
const link=siteLink;
const directoryPath=link('talent-hunt');
function directoryDestination(id){
 return /^[1-9]\d{0,9}$/.test(id||'')?`${directoryPath}?id=${id}`:directoryPath;
}
function readReturnPath(){
 const next=new URLSearchParams(location.search).get('next');
 if(!next)return '';
 try{
  const target=new URL(next,location.origin);
  if(target.origin===location.origin&&[directoryPath,import.meta.env.BASE_URL+'talent-hunt/'].includes(target.pathname))return directoryDestination(target.searchParams.get('id'));
 }catch{}
 return '';
}
function authLink(page,next=readReturnPath()){
 return next?`${link(page)}?${new URLSearchParams({next})}`:link(page);
}
const memberDestination=()=>readReturnPath()||link('profile');
function Notice({error,message}){return <>{error&&<p className="talent-notice" role="alert">{error}</p>}{message&&<p className="talent-notice" role="status">{message}</p>}</>}
function Field({label,name,type='text',...props}){return <label className="talent-field">{label}{type==='textarea'?<textarea name={name} {...props}/>:type==='password'?<PasswordInput name={name} {...props}/>:<input type={type} name={name} {...props}/>}</label>}
const formObject=form=>Object.fromEntries(new FormData(form));
function Portrait({person,view}){
 const [failedImage,setFailedImage]=useState(null);
 return person.image_id&&failedImage!==person.image_id
  ? <StudioImage src={mediaImageUrl(`/media/${person.image_id}`,view)} alt={`${person.name} portfolio portrait`}
     loading="lazy" onError={()=>setFailedImage(person.image_id)}/>
  : <div className="talent-initial" aria-hidden="true">{person.name?.slice(0,1)}</div>;
}
const accountTypes = {
 artist: {label:'Artist', role:'artist'},
 director: {label:'Director', role:'hirer'},
};
const directorDepartment=departments.find(department=>department.roles.some(role=>role.name==='Director'));

function AuthShell({joining,type,verifying,recoveryTitle,children}){
 const {user,loading}=useMember();
 const canStay=verifying||Boolean(recoveryTitle);
 useEffect(()=>{if(user&&!canStay)location.replace(memberDestination());},[user,canStay]);
 if(loading||(user&&!canStay))return <p className="talent-section" role="status">Opening your workspace…</p>;
 const account=accountTypes[type];
 const action=joining?'registration':'login';
 const title=recoveryTitle||(verifying?'Verify your email':account?`${account.label} ${action}`:joining?'Join the talent network':'Member login');
 return <section className={`auth-page auth-page-single ${joining?'auth-register':'auth-login'}`} aria-labelledby="auth-title">
  <div className="auth-panel">
   <a className="auth-back" href={link('talent-hunt')}>Back to For Actors</a>
   <h1 id="auth-title">{title}</h1>
   {publicPreview&&<p className="talent-notice" role="status">{previewMessage}</p>}
   {joining ? (!account&&<ul className="registration-links">
    {Object.entries(accountTypes).map(([key,option])=><li key={key}><a href={authLink(`join/${key}`)}>{option.label} registration</a></li>)}
   </ul>) : !recoveryTitle&&<nav className="login-paths" aria-label="Sign-in type">
    {Object.entries(accountTypes).map(([key,option])=><a key={key} href={authLink(`login/${key}`)} aria-current={type===key?'page':undefined}>{option.label} login</a>)}
   </nav>}
   {children}
  </div>
 </section>;
}
function RegistrationSelect({label,type,...props}){
 return <label className="talent-field">{label}<select {...props}/></label>;
}
function ProfessionalFields({initialDepartment='',initialRole='',profile=false}){
 const [department,setDepartment]=useState(initialDepartment),[specialty,setSpecialty]=useState(initialRole);
 const options=departments.find(item=>item.name===department)?.roles||[];
 const SelectField=profile?MemberProfileField:RegistrationSelect;
 return <>
  <SelectField label="Department" type="select" name="department" required value={department}
   onChange={e=>{setDepartment(e.target.value);setSpecialty('');}}>
   <option value="">Choose your department</option>
   {departments.map(item=><option key={item.id}>{item.name}</option>)}
  </SelectField>
  <SelectField label={profile?'Primary role':'Your professional role'} type="select" name="specialty" required disabled={!department} value={specialty} onChange={e=>setSpecialty(e.target.value)}>
   <option value="">{department?'Choose your role':'Choose a department first'}</option>
   {options.map(role=><option key={role.name}>{role.name}</option>)}
  </SelectField>
  <p className="professional-role-description" aria-live="polite">{options.find(role=>role.name===specialty)?.description}</p>
 </>;
}
export function JoinPage({type}){
 const legacyProfessional=!type&&new URLSearchParams(location.search).get('type')==='professional';
 const selectedType=legacyProfessional?'director':type;
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [verificationCode]=useState(()=>new URLSearchParams(location.hash.slice(1)).get('verify'));
 const [registered,setRegistered]=useState(false),[verified,setVerified]=useState(false);
 const signIn=authLink(selectedType?`login/${selectedType}`:'login');
 async function confirmEmail(event){
  event.preventDefault();
  setBusy(true);
  setError('');
  try{
   await api('/api/talent/verify-email',{token:verificationCode});
   history.replaceState(history.state,'',location.pathname+location.search);
   setVerified(true);
  }catch(error){setError(error.message);}finally{setBusy(false);}
 }
 async function submit(event){
  event.preventDefault();
  setBusy(true);
  setError('');
  const form=event.currentTarget;
  const data=formObject(form);
  try{
   await api('/api/talent/register',{...data,role:accountTypes[selectedType].role,consent:data.consent==='on',adult:data.adult==='on',next:readReturnPath()});
   setRegistered(true);
  }catch(error){if(!window.formValidation?.serverErrors(form,error.fields))setError(error.message);}finally{setBusy(false);}
 }
 return <AuthShell joining type={selectedType} verifying={verificationCode!==null}>
  {verificationCode!==null ? verified
   ? <p role="status">Email verified. <a href={signIn}>Sign in</a> to open your account.</p>
   : <form className="talent-form" onSubmit={confirmEmail}>
     <Notice error={error}/>
     <button className="talent-button" disabled={busy||publicPreview}>{busy?'Verifying…':'Confirm email'}</button>
     <p>Need a new link? <a href={signIn}>Sign in to request one</a>.</p>
    </form>
   : registered
   ? <p role="status">Check your email for a verification link. Once you confirm your email, <a href={signIn}>sign in</a>.</p>
   : selectedType?<form className="talent-form" onSubmit={submit}>
   {selectedType==='director'&&<ProfessionalFields initialDepartment={legacyProfessional?'':directorDepartment.name} initialRole={legacyProfessional?'':'Director'}/>}
   <Field label="Full name" name="name" placeholder="Your full name" autoComplete="name" required maxLength={100}/>
   <Field label="Email" name="email" type="email" placeholder="you@example.com" autoComplete="email" required maxLength={254}/>
   <MemberContactField/>
   <Field label="Password · at least 12 characters" name="password" type="password" placeholder="At least 12 characters" autoComplete="new-password" minLength={12} maxLength={200} required/>
   <label className="talent-check"><input type="checkbox" name="adult" required/> I am 18 or older.</label>
   <label className="talent-check"><input type="checkbox" name="consent" required/> I agree that KEMSOR may store my registration and profile details to operate this talent service. I choose separately whether to publish my portfolio.</label>
   <a href={link('legal')}>Privacy information</a>
   <Notice error={error}/>
   <button className="talent-button" disabled={busy||publicPreview}>{busy?'Creating your account…':'Create account'}</button>
   <p>Already registered? <a href={authLink(`login/${selectedType}`)}>Log in</a></p>
  </form>:<p>Already registered? <a href={authLink('login')}>Choose where to log in</a>.</p>}
 </AuthShell>;
}
function PasswordRecovery({type,resetToken,forgotHref,loginHref}){
 const [error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[changed,setChanged]=useState(false);
 const resetting=resetToken!==null;
 async function submit(event){
  event.preventDefault();
  const values=formObject(event.currentTarget);
  setError('');
  if(resetting&&!validMemberPassword(values.password)){
   setError(memberPasswordRequirements+' Start and end with a character other than a space.');
   return;
  }
  if(resetting&&values.password!==values.confirmation){setError('The passwords do not match.');return;}
  setBusy(true);
  try{
   if(resetting){
    await api('/api/talent/password/reset',{token:resetToken,password:values.password,confirmation:values.confirmation});
    history.replaceState(history.state,'',location.pathname+location.search);
    setChanged(true);
   }else{
    const response=await api('/api/talent/password/forgot',{email:values.email,role:accountTypes[type].role});
    setMessage(response.message);
   }
  }catch(error){setError(error.message);}finally{setBusy(false);}
 }
 const back=<p><a href={loginHref}>Back to {accountTypes[type].label} login</a></p>;
 return <AuthShell type={type} recoveryTitle={changed?'Password changed':resetting?'Create a new password':'Forgot password?'}>
  {changed?<div className="talent-form"><Notice message="Your password was changed successfully. Sign in again with your new password."/>{back}</div>:
   <form className="talent-form" onSubmit={submit}>
    {resetting?<>
     <p id="member-reset-password-rules">{memberPasswordRequirements}</p>
     <Field label="New password" name="password" type="password" visibilityLabel="new password" autoComplete="new-password" aria-describedby="member-reset-password-rules" minLength={memberPasswordMinLength} maxLength={memberPasswordMaxLength} required/>
     <Field label="Confirm new password" name="confirmation" type="password" visibilityLabel="confirmation password" autoComplete="new-password" minLength={memberPasswordMinLength} maxLength={memberPasswordMaxLength} required/>
    </>:<Field label="Registered email address" name="email" type="email" autoComplete="email" maxLength={254} required/>}
    <Notice error={error} message={message}/>
    <button className="talent-button" disabled={busy||publicPreview}>{busy?'Please wait…':resetting?'Change password':'Send reset link'}</button>
    {resetting&&<p><a href={forgotHref}>Request a new reset link</a></p>}
    {back}
   </form>}
 </AuthShell>;
}
const readResetToken=()=>new URLSearchParams(location.hash.slice(1)).get('reset');
export function LoginPage({type}){
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [resetToken,setResetToken]=useState(readResetToken);
 useEffect(()=>{
  const update=()=>setResetToken(readResetToken());
  window.addEventListener('hashchange',update);
  return ()=>window.removeEventListener('hashchange',update);
 },[]);
 const loginHref=authLink(type?`login/${type}`:'login');
 const recoveryUrl=new URL(loginHref,location.origin);
 recoveryUrl.searchParams.set('password','forgot');
 const forgotHref=recoveryUrl.pathname+recoveryUrl.search;
 async function submit(event){
  event.preventDefault();
  setBusy(true);
  setError('');
  try{
   const {rememberMe,...credentials}=formObject(event.currentTarget);
   await api('/api/talent/login',{...credentials,rememberMe:rememberMe==='on',role:accountTypes[type].role,next:readReturnPath()});
   location.assign(memberDestination());
  }catch(error){setError(error.message);setBusy(false);}
 }
 if(type&&(resetToken!==null||new URLSearchParams(location.search).get('password')==='forgot'))return <PasswordRecovery key={resetToken??'forgot'} type={type} resetToken={resetToken} forgotHref={forgotHref} loginHref={loginHref}/>;
 return <AuthShell type={type}>
  {type?<form className="talent-form" onSubmit={submit}>
   <Field label="Email" name="email" type="email" placeholder="you@example.com" autoComplete="email" required/>
   <Field label="Password" name="password" type="password" placeholder="Enter your password" autoComplete="current-password" required/>
   <RememberMeField/>
   <p><a href={forgotHref}>Forgot password?</a></p>
   <Notice error={error}/>
   <button className="talent-button" disabled={busy||publicPreview}>{busy?'Signing in…':'Sign in'}</button>
   <div className="auth-register-prompt"><p>New to KEMSOR?</p><a className="auth-register-button" href={authLink(`join/${type}`)}>Create an account</a></div>
   <p>For account access help, <a href={link('contact')}>contact the studio</a>.</p>
  </form>:<p>New to KEMSOR? <a href={authLink('join')}>Choose a registration page</a>.</p>}
 </AuthShell>;
}
export function FindTalentPage(){
 const {user,loading}=useMember();
 const id=new URLSearchParams(location.search).get('id');
 if(loading)return <p className="talent-section" role="status">Checking your session…</p>;
 if(!user){
  const next=directoryDestination(id);
  const hero=getSiteModule('hero:talent-hunt',{});
  return <InnerPageBanner headingId="talent-gate-title" video={hero.video} media={
   <ResponsiveHeroImage src={hero.image||defaultHeroImages['talent-hunt']} alt={hero.imageAlt||''}
    fallbackSrc={defaultHeroImages['talent-hunt']}/>
  }>
    <h1 id="talent-gate-title">{hero.title||'For Actors'}</h1>
    <p>{hero.description||'Log in or create an account to browse artists, search by craft and view profiles.'}</p>
    {publicPreview&&<p role="status">{previewMessage}</p>}
    <div className="talent-gate-actions">
     <a className="talent-button" href={authLink('login',next)}>Log in</a>
     <a className="talent-gate-signup" href={authLink('join',next)}>Sign up</a>
    </div>
  </InnerPageBanner>;
 }
 return id?<TalentProfilePage key={id} id={id}/>:<TalentDirectoryPage/>;
}

const canShortlist=member=>member?.role==='hirer'&&member.status!=='suspended';
const canEnquire=member=>canShortlist(member)&&member.status==='approved'&&member.contact_checked;

function TalentProfilePage({id}){
 const {user}=useMember();
 const [person,setPerson]=useState(null),[loading,setLoading]=useState(true);
 const [error,setError]=useState(''),[message,setMessage]=useState('');
 const [busy,setBusy]=useState(false),[sent,setSent]=useState(false);
 const saved=Boolean(person?.shortlisted);
 useEffect(()=>{
  let active=true;
  api(`/api/talent/person/${encodeURIComponent(id)}`).then(data=>{if(active)setPerson(data.person);})
   .catch(error=>{if(active)setError(error.message);}).finally(()=>{if(active)setLoading(false);});
  return()=>{active=false;};
 },[id]);
 useEffect(()=>{
  if(!person)return;
  const previousTitle=document.title;
  document.title=`${person.name} · For Actors | KEMSOR`;
  return()=>{document.title=previousTitle;};
 },[person]);

 async function save(){
  setBusy(true);setError('');
  try{
   const {shortlisted}=await api(`/api/talent/shortlists/${person.id}`,{remove:saved});
   setPerson(previous=>({...previous,shortlisted}));
   setMessage(shortlisted?'Saved to your shortlist.':'Removed from your shortlist.');
  }catch(error){setError(error.message);}finally{setBusy(false);}
 }
 async function enquire(event){
  event.preventDefault();setBusy(true);setError('');
  try{
   await api('/api/talent/enquiries',{...formObject(event.currentTarget),artistId:person.id});setSent(true);
  }catch(error){setError(error.message);}finally{setBusy(false);}
 }
 return <>
  <ManagedHero className="inner-page-banner-compact" title={person?.name||'Talent profile'} description={person?.profession} usePageSettings={false}
    breadcrumb={<PageBreadcrumbs label={person?.name||'Talent profile'} parentPage="talent-hunt"/>}/>
  <div className="talent-directory directory-workspace talent-profile-page">
   <header className="directory-heading">
    <div><a className="talent-profile-back" href={directoryPath}><SiteIcon name="arrow-left" size={16}/>Back to For Actors</a></div>
    <a href={link('profile')} className="directory-join">Back to workspace</a>
   </header>
   <section className="talent-profile-content">
    <Notice error={error} message={message}/>
    {loading?<p role="status">Opening profile…</p>:!person?<div className="directory-empty">
     <h2>Profile unavailable</h2><a href={directoryPath}>Browse profiles</a>
    </div>:<article className="talent-profile-sheet">
     <aside className="talent-profile-portrait">
      <Portrait person={person}/><span className="talent-profile-badge">REVIEWED BY KEMSOR</span>
      <h2>{person.name}</h2><p>{person.profession}</p><p><SiteIcon name="location" size={16}/>{person.city||profileCountryName(person.location_country)}</p>
      {canShortlist(user)&&<button className="talent-button" onClick={save} disabled={busy} aria-pressed={saved}><SiteIcon name="bookmark" size={17}/>{saved?'Remove from shortlist':'Save to shortlist'}</button>}
      {person.showreel&&<a href={person.showreel} target="_blank" rel="noopener noreferrer">View portfolio</a>}
      {Object.keys(person.social_links||{}).length>0&&<ul className="talent-profile-socials" aria-label="Social profiles">{memberSocialPlatforms.filter(({id})=>person.social_links[id]).map(({id,label})=><li key={id}><a href={person.social_links[id]} target="_blank" rel="noopener noreferrer">{label}</a></li>)}</ul>}
     </aside>
     <div className="talent-profile-details">
      <h2>About {person.name.split(' ')[0]}</h2><p>{person.bio}</p>
      <div className="directory-tags">{person.skills?.split(',').filter(Boolean).map(skill=><span key={skill}>{skill.trim()}</span>)}</div>
      <dl>
       <div><dt>Languages</dt><dd>{person.languages||'Not listed'}</dd></div>
       <div><dt>Experience & credits</dt><dd>{person.credits||'Not listed'}</dd></div>
       <div><dt>Availability</dt><dd>{person.availability||'Discuss with the studio'}</dd></div>
      </dl>
      {canEnquire(user)&&(sent?<EnquirySuccess message="Your enquiry has been sent. The member can respond through their workspace." onAnother={()=>setSent(false)}/>
       :<form className="talent-form" onSubmit={enquire}>
        <h3>Make an introduction</h3>
        <Field label="Project / role" name="project" placeholder="e.g. Supporting role in a short film" required maxLength={200}/>
        <Field label="Details, dates and budget" name="message" type="textarea" placeholder="Describe the role, shoot dates and budget range." required maxLength={4000}/>
        <button className="talent-button" disabled={busy}>{busy?'Sending…':'Send enquiry'}</button>
       </form>)}
     </div>
    </article>}
   </section>
  </div>
 </>;
}

const emptyFilters={q:'',city:'',profession:'',language:''};
function TalentDirectoryPage(){
 const {user}=useMember();
 const [directoryFilters,setDirectoryFilters]=useState({city:[],profession:[],language:[]});
 const [people,setPeople]=useState([]),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [busy,setBusy]=useState(true),[page,setPage]=useState(1);
 const [saving,setSaving]=useState(false);
 const [filters,setFilters]=useState(emptyFilters),[applied,setApplied]=useState(emptyFilters);
 async function search(f=filters,p=1){
  setBusy(true);setError('');
  try{
   const result=await api(`/api/talent?${new URLSearchParams({...f,page:p})}`);
   setPeople(result.people);setDirectoryFilters(result.filters);setPage(p);setApplied(f);
  }catch(error){setError(error.message);}finally{setBusy(false);}
 }
 useEffect(()=>{search(emptyFilters);},[]);
 async function save(person){
  setError('');setMessage('');setSaving(true);
  try{
   const {shortlisted}=await api(`/api/talent/shortlists/${person.id}`,{remove:Boolean(person.shortlisted)});
   setPeople(previous=>previous.map(item=>item.id===person.id?{...item,shortlisted}:item));
   setMessage(shortlisted?'Saved to your shortlist.':'Removed from your shortlist.');
  }catch(error){setError(error.message);}finally{setSaving(false);}
 }
 function reset(){setFilters(emptyFilters);search(emptyFilters);}
 const openProfile=person=>location.assign(directoryDestination(person.id));
 return <div className="talent-directory directory-workspace directory-discovery">
  <ManagedHero title="For Actors" description="Search by discipline, location and language."
   image={defaultHeroImages['talent-hunt']} responsiveCmsImage/>
  <section className="directory-content" id="talent-results">
   <WorkspaceReturnLink/>
   <form className="directory-filters" onSubmit={event=>{event.preventDefault();search();}}>
    <Field label="Search talent" name="q" placeholder="Name or skill…" value={filters.q} onChange={event=>setFilters({...filters,q:event.target.value})}/>
    {[['profession','Discipline'],['city','Location'],['language','Language']].map(([key,label])=><label className="talent-field" key={key}>{label}
     <select value={filters[key]} onChange={event=>setFilters({...filters,[key]:event.target.value})}>
      <option value="">Any {label.toLowerCase()}</option>{directoryFilters[key].map(value=><option key={value}>{value}</option>)}
     </select>
    </label>)}
    <button className="talent-button" disabled={busy}><SiteIcon name="people" size={17}/> Search</button>
   </form>
   {directoryFilters.profession.length>0&&<div className="discovery-disciplines"><span>Explore a craft</span>
    {directoryFilters.profession.slice(0,6).map(discipline=><button key={discipline} disabled={busy} aria-pressed={applied.profession===discipline} onClick={()=>{
     const next={...filters,profession:applied.profession===discipline?'':discipline};setFilters(next);search(next);
    }}>{discipline}</button>)}
   </div>}
   <div className="directory-results-heading"><h2>{busy?'Finding talent…':`${people.length} ${people.length===1?'profile':'profiles'} on this page`}</h2><button disabled={busy} onClick={reset}>Reset filters</button></div>
   <Notice error={error} message={message}/>
   {busy&&<div className="discovery-loading" role="status"><span>Loading profiles…</span><div>{[0,1,2,3].map(index=><i key={index}/>)}</div></div>}
   {!busy&&people.length>0?<div className="directory-grid">{people.map(person=><article className="directory-card" key={person.id}>
    <div className="directory-card-image">
     <button className="directory-open-image" aria-label={`View ${person.name}'s profile`} onClick={()=>openProfile(person)}><Portrait person={person}/></button>
     <span className="directory-card-badge">REVIEWED</span>
     {canShortlist(user)&&<button type="button" className="directory-save" aria-label={`Shortlist ${person.name}`} aria-pressed={Boolean(person.shortlisted)} disabled={saving} onClick={()=>save(person)}><SiteIcon name="bookmark" size={16}/>{person.shortlisted?'Saved':'Save'}</button>}
    </div>
    <div className="directory-card-info">
     <p className="directory-discipline">{person.profession||'Artist / Crew'}</p><h3><button onClick={()=>openProfile(person)}>{person.name}</button></h3>
     <p className="directory-location"><span aria-hidden="true"><SiteIcon name="location" size={14}/></span> {person.city||profileCountryName(person.location_country)||'Location not listed'}</p>
     <div className="directory-tags">{person.skills?.split(',').slice(0,2).map(skill=><span key={skill}>{skill.trim()}</span>)}</div>
     <div className="directory-card-foot"><span>{person.languages?.split(',').slice(0,2).join(' / ')}</span><button onClick={()=>openProfile(person)} aria-label={`View profile for ${person.name}`}>View profile <SiteIcon name="arrow" size={16}/></button></div>
    </div>
   </article>)}</div>:!busy&&!error&&<div className="directory-empty"><h3>No profiles found.</h3><p>Try a different discipline, location or language.</p></div>}
   <div className="talent-actions">
    <button disabled={page===1||busy} onClick={()=>search(applied,page-1)}><SiteIcon name="arrow-left" size={16}/> Previous</button>
    <span>Page {page}</span><button disabled={people.length<24||busy} onClick={()=>search(applied,page+1)}>Next <SiteIcon name="arrow" size={16}/></button>
   </div>
   <CastingCalls/>
   <div className="directory-bottom-cta inner-closing"><div><h2>Let your work speak.</h2><p>Keep your profile up to date for your next opportunity.</p></div><a className="talent-button" href={link('profile')}>My workspace</a></div>
  </section>
 </div>;
}
export function ProfilePage(){return <MemberDashboard Field={Field} Portrait={Portrait} ProfessionalFields={ProfessionalFields}/>;}
