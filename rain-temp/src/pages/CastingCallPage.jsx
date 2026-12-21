import React,{useEffect,useState} from 'react';
import CastingApplicationForm from '../CastingApplicationForm';
import {CastingPostedAt,castingApplicationStatus,formatCastingDate} from '../CastingCalls';
import {CTA,TextLink} from '../PageUI';
import ManagedHero from '../ManagedHero';
import PageBreadcrumbs from '../PageBreadcrumbs';
import '../casting-calls.css';

export default function CastingCallPage(){
 const [call,setCall]=useState(null);
 const [settings,setSettings]=useState(null);
 const [error,setError]=useState('');
 const canApply=call?.state==='open'&&settings?.enabled;
 useEffect(()=>{
  const id=new URLSearchParams(location.search).get('id');
  if(!/^[1-9]\d{0,9}$/.test(id||'')){setError('Casting call not found.');return;}
  const controller=new AbortController();
  const load=async(path,message)=>{
   const response=await fetch(path,{signal:controller.signal});
   if(!response.ok)throw new Error(response.status===404?'Casting call not found.':message);
   return response.json();
  };
  load(`/api/casting-calls/${id}`,'Could not load the casting call. Please refresh to try again.')
   .then(record=>{setCall(record);document.title=`${record.title} | Kemsor Studios`;})
   .catch(error=>{if(!controller.signal.aborted)setError(error.message);});
  load('/api/casting-application-settings','Could not load application settings.')
   .then(setSettings)
   .catch(()=>{if(!controller.signal.aborted)setSettings({unavailable:true});});
  return ()=>controller.abort();
 },[]);
 useEffect(()=>{
  if(!canApply||location.hash!=='#apply')return;
  const frame=requestAnimationFrame(()=>document.getElementById('apply')?.scrollIntoView({block:'start'}));
  return ()=>cancelAnimationFrame(frame);
 },[canApply]);
 return <>
  {call&&!error&&<ManagedHero className="inner-page-banner-compact" title={call.title} description={call.summary} usePageSettings={false}
   breadcrumb={<PageBreadcrumbs label={call.title} parentPage="careers"/>}/>}
  <div className="casting-detail">
  <TextLink href="/careers/?filter=casting#openings">Back to casting calls</TextLink>
  {error?<h1>{error}</h1>:!call?<p role="status">Loading casting call…</p>:<>
   <header className="casting-detail-header">
    <dl>
     <div><dt>Location</dt><dd>{call.location}</dd></div>
     {call.published_at&&<div><dt>Posted</dt><dd><CastingPostedAt value={call.published_at}/></dd></div>}
     <div><dt>Application dates (IST)</dt><dd>{call.opens_on?`${formatCastingDate(call.opens_on)} to `:'Through '}{formatCastingDate(call.deadline)}</dd></div>
     {call.production_slug&&<div><dt>Production</dt><dd><a href={`/productions/${call.production_slug}/`}>{call.production_title}</a></dd></div>}
    </dl>
    {canApply&&<CTA href="#apply">Apply now</CTA>}
    {call.state!=='open'&&<p>{castingApplicationStatus(call)}.</p>}
   </header>
   <section aria-labelledby="casting-roles">
    <h2 id="casting-roles">Roles</h2>
    <ul className="casting-detail-roles">{call.roles.map(role=><li key={role.id}>
     <h3>{role.name}</h3>
     {role.playing_age&&<p>Playing age: {role.playing_age}</p>}
     {role.character_gender&&<p>Character gender: {role.character_gender}</p>}
     {role.language&&<p>Language or accent: {role.language}</p>}
     {role.eligibility&&<p>{role.eligibility}</p>}
    </li>)}</ul>
   </section>
   <section aria-labelledby="casting-audition">
    <h2 id="casting-audition">Requirements and audition details</h2>
    <p className="casting-requirements">{call.requirements}</p>
   </section>
   {call.state==='open'&&<section className="casting-apply" id="apply" aria-labelledby="casting-apply-title">
    <h2 id="casting-apply-title">Apply for a role</h2>
    {!settings?<p role="status">Loading application form…</p>:settings.unavailable?<p role="alert">The application form could not load. Please refresh to try again.</p>:<CastingApplicationForm call={call} settings={settings}/>}
   </section>}
  </>}
  </div>
 </>;
}
