import ManagedHero from '../ManagedHero';
import CastingCalls from '../CastingCalls';
import PageBreadcrumbs from '../PageBreadcrumbs';
import StudioImage from '../StudioImage';
import MemberDashboard from './MemberDashboard';
import departments from '../../../shared/professional-roles.json';
import SiteIcon from '../SiteIcon';
import { EditorialHero } from '../EditorialPage';
import React,{useEffect,useState} from 'react';
import {api,siteLink,publicPreview,previewMessage} from '../talent-api';
import '../talent.css';
import {useMember,LogoutButton} from '../MemberSession';
import {demoTalent} from '../demo-talent';
import {defaultHeroImages} from '../default-hero-images';
import './talent-directory.css';
import './talent-discovery.css';
import './workspace-light.css';
import EnquirySuccess from '../EnquirySuccess';
import PasswordInput from '../PasswordInput';
import './auth-refinement.css';
import './talent-profile-refinement.css';
const link=siteLink;
function Intro({eyebrow,title,children}){const {user,loading}=useMember();return <><EditorialHero compact page="profile" eyebrow={eyebrow} title={title} description={children}/><section className="talent-intro ep-workspace-nav">{publicPreview&&<p className="talent-notice" role="status">{previewMessage}</p>}<nav aria-label="Talent workspace"><a href={link('find-talent')}>Find Talent</a>{!loading&&!user&&<><a href={link('join')}>Join</a><a href={link('login')}>Login</a></>}<a href={link('profile')}>My Profile</a>{!loading&&<a href={link('script-to-production')}>FilmDesk <SiteIcon name="arrow" size={16} /></a>}{user&&<LogoutButton/>}</nav></section></>}
function Notice({error,message}){return <>{error&&<p className="talent-notice" role="alert">{error}</p>}{message&&<p className="talent-notice" role="status">{message}</p>}</>}
function Field({label,name,type='text',...props}){return <label className="talent-field">{label}{type==='textarea'?<textarea name={name} {...props}/>:type==='password'?<PasswordInput name={name} {...props}/>:<input type={type} name={name} {...props}/>}</label>}
const formObject=form=>Object.fromEntries(new FormData(form));
function Portrait({person}){return person.demo?<StudioImage mediaSlot="TalentPages-1" src={person.portrait} alt={`Dummy avatar for ${person.name}`} loading="lazy"/>:person.image_id?<StudioImage mediaSlot="TalentPages-2" src={`/media/${person.image_id}`} alt={`${person.name} portfolio portrait`} loading="lazy"/>:<div className="talent-initial" aria-hidden="true">{person.name?.slice(0,1)}</div>}
const accountTypes = {
 artist: {label:'Artist', role:'artist', description:'Manage your portfolio and casting opportunities.'},
 director: {label:'Director', role:'hirer', description:'For directors, casting teams, producers and other film professionals.'},
};
const directorDepartment=departments.find(department=>department.roles.some(role=>role.name==='Director'));

function AuthShell({joining,type,children}){
 const {user,loading}=useMember();
 useEffect(()=>{if(user)location.replace(link('profile'));},[user]);
 if(loading||user)return <p className="talent-section" role="status">Opening your workspace…</p>;
 const account=accountTypes[type];
 const action=joining?'registration':'login';
 const title=account?`${account.label} ${action}`:joining?'Join the talent network':'Member login';
 const heroKey=joining?'join':'login';
 const heroImage=defaultHeroImages[`${heroKey}-${type}`]||defaultHeroImages[heroKey];
 return <><ManagedHero title={title} description={account?.description} image={heroImage} usePageSettings={false}/>
 <section className={`auth-page auth-page-single ${joining?'auth-register':'auth-login'}`}>
  <div className="auth-panel">
   <a className="auth-back" href={link('find-talent')}>Back to talent network</a>
   <h2>{account ? (joining?'Create your account':'Sign in') : 'Choose your account type'}</h2>
   {publicPreview&&<p className="talent-notice" role="status">{previewMessage}</p>}
   {joining ? (!account&&<ul className="registration-links">
    {Object.entries(accountTypes).map(([key,option])=><li key={key}><a href={link(`join/${key}`)}>{option.label} registration</a></li>)}
   </ul>) : <nav className="login-paths" aria-label="Sign-in type">
    {Object.entries(accountTypes).map(([key,option])=><a key={key} href={link(`login/${key}`)} aria-current={type===key?'page':undefined}>{option.label} login</a>)}
   </nav>}
   {children}
  </div>
 </section></>;
}
function ProfessionalFields({initialDepartment='',initialRole=''}){
 const [department,setDepartment]=useState(initialDepartment),[specialty,setSpecialty]=useState(initialRole);
 const options=departments.find(item=>item.name===department)?.roles||[];
 return <><label className="talent-field">Which department are you in?<select name="department" required value={department} onChange={e=>{setDepartment(e.target.value);setSpecialty('');}}><option value="">Choose your department</option>{departments.map(item=><option key={item.id}>{item.name}</option>)}</select></label><label className="talent-field">Your professional role<select name="specialty" required disabled={!department} value={specialty} onChange={e=>setSpecialty(e.target.value)}><option value="">{department?'Choose your role':'Choose a department first'}</option>{options.map(item=><option key={item.name}>{item.name}</option>)}</select></label><p className="professional-role-description" aria-live="polite">{options.find(item=>item.name===specialty)?.description}</p></>;
}
export function JoinPage({type}){
 const legacyProfessional=!type&&new URLSearchParams(location.search).get('type')==='professional';
 const selectedType=legacyProfessional?'director':type;
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function submit(event){
  event.preventDefault();
  setBusy(true);
  setError('');
  const data=formObject(event.currentTarget);
  try{
   await api('/api/talent/register',{...data,role:accountTypes[selectedType].role,consent:data.consent==='on',adult:data.adult==='on'});
   location.assign(link('profile'));
  }catch(error){setError(error.message);setBusy(false);}
 }
 return <AuthShell joining type={selectedType}>
  {selectedType?<form className="talent-form" onSubmit={submit}>
   {selectedType==='director'&&<ProfessionalFields initialDepartment={legacyProfessional?'':directorDepartment.name} initialRole={legacyProfessional?'':'Director'}/>}
   <Field label="Full name" name="name" autoComplete="name" required maxLength={100}/>
   <Field label="Email" name="email" type="email" autoComplete="email" required maxLength={254}/>
   <Field label="Password · at least 12 characters" name="password" type="password" autoComplete="new-password" minLength={12} maxLength={200} required/>
   <label className="talent-check"><input type="checkbox" name="adult" required/> I am 18 or older.</label>
   <label className="talent-check"><input type="checkbox" name="consent" required/> I agree that KEMSOR may store my registration and profile details to operate this talent service. I choose separately whether to publish my portfolio.</label>
   <a href={link('legal')}>Privacy information</a>
   <Notice error={error}/>
   <button className="talent-button" disabled={busy||publicPreview}>{busy?'Creating your account…':'Create account'}</button>
   <p>Already registered? <a href={link(`login/${selectedType}`)}>Log in</a></p>
  </form>:<p>Already registered? <a href={link('login')}>Choose where to log in</a>.</p>}
 </AuthShell>;
}
export function LoginPage({type}){
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function submit(event){
  event.preventDefault();
  setBusy(true);
  setError('');
  try{
   await api('/api/talent/login',{...formObject(event.currentTarget),role:accountTypes[type].role});
   location.assign(link('profile'));
  }catch(error){setError(error.message);setBusy(false);}
 }
 return <AuthShell type={type}>
  {type?<form className="talent-form" onSubmit={submit}>
   <Field label="Email" name="email" type="email" autoComplete="email" required/>
   <Field label="Password" name="password" type="password" autoComplete="current-password" required/>
   <Notice error={error}/>
   <button className="talent-button" disabled={busy||publicPreview}>{busy?'Signing in…':'Sign in'}</button>
   <div className="auth-register-prompt"><p>New to KEMSOR?</p><a className="auth-register-button" href={link(`join/${type}`)}>Create an account</a></div>
   <p>For account access help, <a href={link('contact')}>contact the studio</a>.</p>
  </form>:<p>New to KEMSOR? <a href={link('join')}>Choose a registration page</a>.</p>}
 </AuthShell>;
}
export function FindTalentPage(){const id=new URLSearchParams(location.search).get('id');return id?<TalentProfilePage id={id}/>:<TalentDirectoryPage/>;}
function TalentProfilePage({id}){
 const demo=id.startsWith('demo-'),[person,setPerson]=useState(()=>demo?demoTalent.find(p=>p.id===id)||null:null),[loading,setLoading]=useState(!demo),[error,setError]=useState(''),[message,setMessage]=useState(''),[saved,setSaved]=useState(false),[busy,setBusy]=useState(false),[sent,setSent]=useState(false);
 useEffect(()=>{if(demo)return;let active=true;api(`/api/talent/person/${encodeURIComponent(id)}`).then(data=>{if(active)setPerson(data.person);}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[id,demo]);
 useEffect(()=>{if(person)document.title=`${person.name} · ${person.demo?'Demo profile':'Talent profile'} | KEMSOR`;},[person]);
 async function save(){if(demo){setSaved(v=>!v);return;}setBusy(true);setError('');try{await api(`/api/talent/shortlists/${person.id}`,{remove:saved});setSaved(!saved);setMessage(saved?'Removed from your shortlist.':'Saved to your shortlist.');}catch(e){setError(e.message);}finally{setBusy(false);}}
 async function enquire(event){event.preventDefault();setBusy(true);setError('');try{await api('/api/talent/enquiries',{...formObject(event.currentTarget),artistId:person.id});setSent(true);}catch(e){setError(e.message);}finally{setBusy(false);}}
 return <><ManagedHero title={person?.name||"Talent profile"} description={person?.profession||"Explore the work and experience of talent in the KEMSOR network."} usePageSettings={false}/><div className="talent-directory directory-workspace talent-profile-page"><header className="directory-heading"><div><a className="talent-profile-back" href={`${link('find-talent')}${demo?'?view=demo':''}`}><SiteIcon name="arrow-left" size={16}/>Back to {demo?'demo directory':'Find Talent'}</a></div><a href={link('profile')} className="directory-join">My workspace</a></header><section className="talent-profile-content"><Notice error={error} message={message}/>{loading?<p role="status">Opening profile…</p>:!person?<div className="directory-empty"><h2>Profile unavailable</h2><p>This profile may no longer be published.</p><a href={link('find-talent')}>Browse the directory</a></div>:<><article className="talent-profile-sheet"><aside className="talent-profile-portrait"><Portrait person={person}/><span className="talent-profile-badge">{demo?'DEMO · FICTIONAL PROFILE':'REVIEWED BY KEMSOR'}</span><h2>{person.name}</h2><p>{person.profession}</p><p><SiteIcon name="location" size={16}/>{person.city}</p><button className="talent-button" onClick={save} disabled={busy} aria-pressed={saved}><SiteIcon name="bookmark" size={17}/>{demo?(saved?'Remove demo save':'Save demo profile'):(saved?'Remove from shortlist':'Save to shortlist')}</button>{person.showreel&&<a href={person.showreel} target="_blank" rel="noopener noreferrer">View portfolio</a>}</aside><div className="talent-profile-details"><p className="page-eyebrow">{demo?'A PREVIEW OF THE TALENT NETWORK':'THE PERSON BEHIND THE WORK'}</p><h2>About {person.name.split(' ')[0]}</h2><p>{person.bio}</p><div className="directory-tags">{person.skills?.split(',').filter(Boolean).map(skill=><span key={skill}>{skill.trim()}</span>)}</div><dl><div><dt>Languages</dt><dd>{person.languages||'Not listed'}</dd></div><div><dt>Experience & credits</dt><dd>{person.credits||'Not listed'}</dd></div><div><dt>Availability</dt><dd>{person.availability||'Discuss with the studio'}</dd></div></dl>{demo?<p className="talent-profile-demo-note">Dummy avatar with a fictional name and biography. This is a design preview, not a real artist listing. Enquiries are disabled; demo saves last only on this page.</p>:sent?<EnquirySuccess message="Your enquiry has been sent. The member can respond through their workspace." onAnother={()=>setSent(false)}/>:<form className="talent-form" onSubmit={enquire}><h3>Make an introduction</h3><p>Approved professional accounts can send project enquiries. Contact details remain private.</p><Field label="Project / role" name="project" required maxLength={200}/><Field label="Details, dates and budget" name="message" type="textarea" required maxLength={4000}/><button className="talent-button" disabled={busy}>{busy?'Sending…':'Send enquiry'}</button></form>}</div></article></>}</section></div></>;
}
function TalentDirectoryPage(){
 const {user:member}=useMember();
 const [directoryFilters,setDirectoryFilters]=useState({city:[],profession:[],language:[]});
 const [mode,setMode]=useState(publicPreview||new URLSearchParams(location.search).get('view')==='demo'?'demo':'live'),[people,setPeople]=useState([]),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[page,setPage]=useState(1),[saved,setSaved]=useState([]),[filters,setFilters]=useState({q:'',city:'',profession:'',language:''}),[applied,setApplied]=useState({});
 async function search(f=filters,p=1){setPage(p);setApplied(f);setError('');if(mode==='demo')return;setBusy(true);try{const result=await api(`/api/talent?${new URLSearchParams({...f,page:p})}`);setPeople(result.people);setDirectoryFilters(result.filters||{city:[],profession:[],language:[]});}catch(e){setError(e.message);}finally{setBusy(false);}}
 useEffect(()=>{if(mode==='live')search({},1);setMessage('');},[mode]);

 const visible=mode==='demo'?demoTalent.filter(p=>Object.entries(applied).every(([key,value])=>!value||(key==='q'?`${p.name} ${p.skills}`:key==='language'?p.languages:p[key]||'').toLowerCase().includes(value.toLowerCase()))):people;
 async function save(p){if(p.demo){setSaved(s=>s.includes(p.id)?s.filter(id=>id!==p.id):[...s,p.id]);return;}try{await api(`/api/talent/shortlists/${p.id}`,{});setMessage('Saved to your shortlist.');}catch(e){setError(e.message);}}

 function reset(){const f={q:'',city:'',profession:'',language:''};setFilters(f);search(f,1);}
 function show(p){location.assign(`${link('find-talent')}?id=${encodeURIComponent(p.id)}`);}
 const disciplines=mode==='demo'?[...new Set(demoTalent.map(person=>person.profession))]:directoryFilters.profession;
 return <div className="talent-directory directory-workspace directory-discovery"><ManagedHero title="Find cast and crew" description="Search by discipline, location and language. View profiles and save people to your shortlist." image="/assets/stills/find-talent-team-1920.webp"/><PageBreadcrumbs page="find-talent"/>
 <section className="directory-content" id="talent-results"><div className="directory-toolbar"><div className="directory-tabs" role="group" aria-label="Directory view"><button aria-pressed={mode==='demo'} onClick={()=>{setMode('demo');setFilters({q:'',city:'',profession:'',language:''});setApplied({});setError('');}}>Demo directory <span>20</span></button><button aria-pressed={mode==='live'} onClick={()=>{setFilters({q:'',city:'',profession:'',language:''});setApplied({});setMode('live');}}>Studio talent</button></div><p><span className="discovery-status-dot"/>{mode==='demo'?'Explore the demo':'Studio-reviewed profiles'}</p></div>
 <form className="directory-filters" onSubmit={e=>{e.preventDefault();search();}}><Field label="Search talent" name="q" placeholder="Name or skill…" value={filters.q} onChange={e=>setFilters({...filters,q:e.target.value})}/>{[['profession','Discipline'],['city','Location'],['language','Language']].map(([key,label])=><label className="talent-field" key={key}>{label}<select value={filters[key]} onChange={e=>setFilters({...filters,[key]:e.target.value})}><option value="">All {label.toLowerCase()}s</option>{(mode==='demo'?[...new Set(demoTalent.flatMap(p=>key==='language'?p.languages.split(', '):[p[key]]))].sort():directoryFilters[key]).map(value=><option key={value}>{value}</option>)}</select></label>)}<button className="talent-button" disabled={busy}><SiteIcon name="people" size={17}/> Find talent</button></form>
 {disciplines.length>0&&<div className="discovery-disciplines"><span>Explore a craft</span>{disciplines.slice(0,6).map(discipline=><button key={discipline} disabled={busy} aria-pressed={applied.profession===discipline} onClick={()=>{const next={...filters,profession:applied.profession===discipline?'':discipline};setFilters(next);search(next,1);}}>{discipline}</button>)}</div>}
 <div className="directory-results-heading"><h2>{busy?'Finding talent…':`${visible.length} ${mode==='demo'?'demo profiles': 'profiles on this page'}`}</h2><button onClick={reset}>Reset filters</button></div>
 {mode==='demo'&&<p className="directory-demo-note">Design preview: these 20 profiles use a shared dummy avatar and fictional names. Demo saves last only on this page; enquiries are disabled.</p>}<Notice error={error} message={message}/>

 {busy&&<div className="discovery-loading" role="status"><span>Finding your next collaborators…</span><div>{[0,1,2,3].map(index=><i key={index}/>)}</div></div>}
 {!busy&&visible.length>0?<div className="directory-grid">{visible.map(p=><article className="directory-card" data-demo={p.demo?'true':undefined} key={p.id}><div className="directory-card-image"><button className="directory-open-image" aria-label={`View ${p.name}'s ${p.demo?'demo ':''}profile`} onClick={()=>show(p)}><Portrait person={p}/></button><span className="directory-card-badge">{p.demo?'DEMO':'REVIEWED'}</span><button className="directory-save" aria-label={`${p.demo&&saved.includes(p.id)?'Unsave':'Save'} ${p.name}${p.demo?' (demo)':''}`} aria-pressed={p.demo?saved.includes(p.id):undefined} onClick={()=>save(p)}><SiteIcon name="bookmark" fill={p.demo&&saved.includes(p.id)?'currentColor':'none'} /></button></div><div className="directory-card-info"><p className="directory-discipline">{p.profession||'Artist / Crew'}</p><h3><button onClick={()=>show(p)}>{p.name}</button></h3><p className="directory-location"><span aria-hidden="true"><SiteIcon name="location" size={14} /></span> {p.city||'Location not listed'}</p><div className="directory-tags">{p.skills?.split(',').slice(0,2).map(t=><span key={t}>{t.trim()}</span>)}</div><div className="directory-card-foot"><span>{p.languages?.split(',').slice(0,2).join(' / ')}</span><button onClick={()=>show(p)} aria-label={`View profile for ${p.name}`}>View profile <SiteIcon name="arrow" size={16} /></button></div></div></article>)}</div>:!busy&&<div className="directory-empty"><h3>No profiles found.</h3><p>Try a different discipline, location or language.</p><button onClick={reset}>Reset filters <SiteIcon name="arrow" size={16} /></button></div>}
 {mode==='live'&&<div className="talent-actions"><button disabled={page===1||busy} onClick={()=>search(filters,page-1)}><SiteIcon name="arrow-left" size={16} /> Previous</button><span>Page {page}</span><button disabled={people.length<24||busy} onClick={()=>search(filters,page+1)}>Next <SiteIcon name="arrow" size={16} /></button></div>}
 <CastingCalls/><div className="directory-bottom-cta inner-closing"><div><p className="page-eyebrow">YOUR NEXT ROLE STARTS HERE</p><h2>Let your work speak.</h2><p>{member?'Keep your profile up to date for your next opportunity.':'Create your profile and join the KEMSOR talent network.'}</p></div><a className="talent-button" href={link(member?'profile':'join')}>{member?'My workspace':'Join the network'}</a></div></section></div>;
}
export function ProfilePage(){return <MemberDashboard Field={Field} Portrait={Portrait} ProfessionalFields={ProfessionalFields}/>;}
