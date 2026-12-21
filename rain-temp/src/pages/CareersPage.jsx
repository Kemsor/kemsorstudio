import {isInternshipOpportunity,isPublicCareerOpportunity} from '../../../shared/career-opportunities.js';
import ManagedHero from '../ManagedHero';
import PageBreadcrumbs from '../PageBreadcrumbs';
import {cmsDocument,cmsText} from '../siteContent';
import React,{useState} from 'react';
import {ArrowUpRight, Clock3, MapPin, Plus} from 'lucide-react';
import MotionHeading from '../TextMotion';
import {EditorialHero} from '../EditorialPage';
import {CTA,TextLink} from '../PageUI';
import CareerApplication from '../CareerApplication';
import {CastingPages,CastingPostedAt,castingApplicationStatus,castingCallHref,useCastingCalls} from '../CastingCalls';
import {CmsText,useCms} from '../CmsContent';
import preservedContent from '../../../shared/careers-content.json';
const content=cmsDocument('careers-copy',preservedContent);
import './careers-list.css';
import './careers-page.css';


const jobLabels=role=>[role.metadata?.category,role.metadata?.role].filter(Boolean);

function OpportunityRow({job,call,titleAs:Title='h3'}){
 const casting=Boolean(call);
 const entry=call||job;
 const details=entry.metadata||{};
 const href=casting?castingCallHref(entry.id):`/career-application/?role=${encodeURIComponent(entry.id)}`;
 const location=casting?call.location:details.location;
 const timing=casting?castingApplicationStatus(call):details.role;
 return <article className="career-listing" data-casting={casting||undefined} id={casting?`casting-call-${entry.id}`:entry.slug}>
  <div className="career-role-copy">
   <Title>{entry.title}</Title>
   {entry.summary&&<p className="career-summary">{entry.summary}</p>}
   <ul className="career-meta" aria-label="Opportunity information">
    {casting&&<li>Casting call</li>}
    {location&&<li><MapPin size={14} aria-hidden="true"/>{location}</li>}
    {casting&&call.published_at&&<li>Posted <CastingPostedAt value={call.published_at}/></li>}
    {timing&&<li><Clock3 size={14} aria-hidden="true"/>{timing}</li>}
    {!casting&&[details.category,details.work_arrangement].filter(Boolean).map((value,index)=><li key={index}>{value}</li>)}
   </ul>
   {job&&(job.body||details.rich_text)&&<details className="career-role-details">
    <summary>{cmsText("CareersPage","2ea9f848e8076182","View role details")} <Plus size={15} aria-hidden="true"/></summary>
    <div><CmsText richText={details.rich_text} text={job.body}/></div>
   </details>}
  </div>
  <div className="career-row-actions">
   {call?.can_apply&&<CTA href={`${href}#apply`}>Apply now</CTA>}
   <a className="career-row-action" href={href} aria-label={`${casting?'View details for':'Apply for'} ${entry.title}`}>
    {casting?'View details':'Apply'} <ArrowUpRight size={18} aria-hidden="true"/>
   </a>
  </div>
 </article>;
}

function CareerOpenings(){
 const [filter,setFilter]=useState(()=>new URLSearchParams(location.search).get('filter')||'all');
 const {entries}=useCms();
 const {data,page,setPage,loading,error,retry}=useCastingCalls();
 const roles=entries.filter(isPublicCareerOpportunity);
 const filters=[['all','View all'],['jobs','Jobs'],['internships','Internships'],['casting','Casting calls'],
  ...Array.from(new Set(roles.flatMap(jobLabels)),label=>[`job:${label}`,label])];
 const selected=filters.some(([key])=>key===filter)?filter:'all';
 const visibleJobs=selected==='casting'?[]:roles.filter(job=>{
  if(selected==='internships')return isInternshipOpportunity(job);
  if(selected==='jobs')return !isInternshipOpportunity(job);
  return !selected.startsWith('job:')||jobLabels(job).includes(selected.slice(4));
 });
 const showCasting=selected==='all'||selected==='casting';
 const calls=showCasting&&!loading&&!error?data.calls:[];
 const empty=!visibleJobs.length&&!calls.length&&(!showCasting||(!loading&&!error));
 return <section className="careers-openings-band" id="openings" aria-labelledby="careers-openings">
  <div className="careers-section careers-list-page">
   <MotionHeading as="h2" id="careers-openings">Latest openings</MotionHeading>
   <p className="careers-openings-intro">Explore studio jobs and casting calls at Kemsor.</p>
   <div className="careers-filters" role="group" aria-label="Filter opportunities">
    {filters.map(([key,label])=><button type="button" key={key} aria-pressed={selected===key} onClick={()=>setFilter(key)}>{label}</button>)}
   </div>
   <div className="career-list">
    {visibleJobs.map(job=><OpportunityRow key={`job-${job.id}`} job={job}/>)}
    {calls.map(call=><OpportunityRow key={`casting-${call.id}`} call={call}/>)}
   </div>
   <div className="careers-opening-status" aria-live="polite">
    {showCasting&&loading&&<p>Loading casting calls…</p>}
    {showCasting&&error&&<div role="alert"><p>{error}</p><button type="button" onClick={retry}>Try again</button></div>}
    {empty&&<p>{selected==='casting'?'No casting calls are currently announced.':selected==='all'?'No current openings. Please check back soon.':'No jobs are currently listed.'}</p>}
   </div>
   {showCasting&&!loading&&!error&&<CastingPages page={page} hasMore={data.hasMore} setPage={setPage}/>}
  </div>
 </section>;
}

export function CareersPage() {
 return <div className="careers-page">
  <EditorialHero compact page="careers" eyebrow="Careers at KEMSOR Studios" title={content.title}
   description={content.intro} foot={<div className="careers-hero-foot">Staff roles · Freelance crew · Internships</div>}
   actions={<><CTA href="/career-application/">Apply now</CTA><TextLink href="#ways">Ways to join</TextLink></>}/>
  <CareerOpenings/>
  <section className="careers-ways-band" id="ways" aria-labelledby="careers-ways">
   <div className="careers-section">
   <MotionHeading as="h2" id="careers-ways">Three ways to join</MotionHeading>
   <p>Pick the one that fits where you are right now. All three use the same short application form.</p>
   <div className="careers-paths">
    <article>
     <h3>Studio jobs</h3>
     <p>Full-time roles across our seven teams:</p>
     <ul>{content.teams.map(([team])=><li key={team}>{team}</li>)}</ul>
     <CTA href="/career-application/">Apply for a job</CTA>
    </article>
    <article id="crew-network">
     <h3>Freelance crew</h3>
     <p>Camera, lighting, sound, art, costume, makeup, production, editing or VFX. Register once with your credits and showreel, and we will call you when a project needs your skills.</p>
     <p>Best for working technicians and creative professionals.</p>
     <CTA href="/career-application/?type=freelance">Join the crew network</CTA>
    </article>
    <article id="internships">
     <h3>Internships</h3>
     <p>For students and fresh graduates who want to learn on live projects in development, production and post-production.</p>
     <p>3 to 6 months · intakes open twice a year</p>
     <CTA href="/careers/?filter=internships#openings">View available internships</CTA>
     <TextLink href="/career-application/?type=internship">Apply for an internship</TextLink>
    </article>
   </div>
   </div>
  </section>
  <section className="careers-section careers-notice">
   <div><h2>Beware of fake job offers</h2><p>We never ask for money at any stage of hiring. Real openings appear only on this page and our verified social accounts. Report anything suspicious to <a href="mailto:careers@kemsor.com">careers@kemsor.com</a>.</p></div>
   <div><h2>Questions?</h2><p>Write to <a href="mailto:info@kemsorstudio.com">info@kemsorstudio.com</a>.</p></div>
  </section>
 </div>;
}
export default CareersPage;

export function InternshipsPage(){
 const {entries,connected}=useCms();
 const opportunities=entries.filter(entry=>isPublicCareerOpportunity(entry)&&isInternshipOpportunity(entry));
 return <div className="careers-page internships-page">
  <section className="careers-openings-band internships-board" aria-labelledby="internships-title">
   <div className="careers-section careers-list-page">
    <div className="internships-heading">
     <PageBreadcrumbs page="internships" parentPage="careers"/>
     <MotionHeading as="h1" id="internships-title">Internships</MotionHeading>
     <p className="careers-openings-intro">Explore current internships in development, production, and post-production at KEMSOR Studios.</p>
    </div>
    <div className="career-list">
     {opportunities.map(job=><OpportunityRow key={job.id} job={job} titleAs="h2"/>)}
    </div>
    <div className={`internships-application${opportunities.length?' internships-application-after-list':''}`}>
     <div className="internships-status" role="status">
      {!opportunities.length&&<p>{connected?'No internships are currently open.':'Loading internship opportunities…'}</p>}
     </div>
     <CTA href="/career-application/?type=internship">Send a general internship application</CTA>
    </div>
   </div>
  </section>
 </div>;
}

const applicationTypes={general:'A studio job',internship:'An internship',freelance:'Freelance crew'};

export function CareerApplicationPage(){
 const {entries,connected}=useCms();
 const params=new URLSearchParams(typeof window==='undefined'?'':window.location.search);
 const roleId=params.get('role');
 const [intake,setIntake]=useState(()=>Object.hasOwn(applicationTypes,params.get('type'))?params.get('type'):'general');
 const [busy,setBusy]=useState(false);
 const role=roleId?entries.find(entry=>isPublicCareerOpportunity(entry)&&String(entry.id)===roleId):null;
 if(roleId&&!role)return <div className="careers-page career-form-page"><ManagedHero title="Career application" description="Apply to work with KEMSOR Studios."/><section className="career-form-wrap"><p role="status">{connected?'This opportunity is no longer available. Please choose a current opening.':'Loading application…'}</p>{connected&&<TextLink href="/careers/#openings">View latest openings</TextLink>}</section></div>;
 return <div className="careers-page career-form-page"><ManagedHero title={role?.title||"Career application"} description="Send your résumé and tell us about your experience."/><div className="career-form-wrap">
 {!role&&<><p id="career-intake-label">I am applying for</p><div className="careers-intake-switch" role="group" aria-labelledby="career-intake-label">{Object.entries(applicationTypes).map(([value,label])=><button key={value} type="button" disabled={busy} aria-pressed={intake===value} onClick={()=>setIntake(value)}>{label}</button>)}</div></>}
 <CareerApplication key={role?.id||intake} inline titleAs="h2" onBusyChange={setBusy} role={role||{id:intake,title:{general:'Studio job application',internship:'Internship application',freelance:'Freelance crew application'}[intake]}}/>
 </div></div>;
}
