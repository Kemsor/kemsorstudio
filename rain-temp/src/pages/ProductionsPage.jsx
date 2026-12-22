import SiteIcon from '../SiteIcon';
import ProductionFormatsRail from '../ProductionFormatsRail';
import ProductionJourney from '../ProductionJourney';
import FaqPanel from '../FaqPanel';
import {cmsText, getSiteModule} from '../siteContent';
import StudioImage from '../StudioImage';
import formats from './production-formats.json';
import faqDefaults from '../../../shared/inner-faq-defaults.json';
import {Film,Clapperboard} from 'lucide-react';
import CmsVideo from '../CmsVideo';
import React, { useEffect, useState } from 'react';
import ProductionPoster from '../ProductionPoster';
import ManagedHero from '../ManagedHero';
import MotionHeading from '../TextMotion';
import { CTA, TextLink } from '../PageUI';
import { useCms } from '../CmsContent';
import './produce-page.css';
import './productions-page.css';

const statuses = [['upcoming','Upcoming'],['coming_soon','Coming Soon'],['in_development','In Development'],['in_pre_production','Pre-Production'],['in_production','In Production'],['in_post_production','In Post-Production'],['released','Released']];
const steps = [
 ['Develop','Script reads, rewrites, a logline, synopsis and production assessment.','develop'],
 ['Finance','A budget, finance plan and partners to close the funding gap.','finance'],
 ['Produce','Line production, casting, locations, crew and the shoot.','produce'],
 ['Post','Editing, sound, colour, visual effects and quality checks.','post-production'],
 ['Release','Festivals, distribution and delivery to platforms.','release'],
];
const formatNames = {
 'feature-films':['featurefilm','featurefilms','feature'],
 'series-ott':['series','seriesott','webseries','ottseries'],
 documentaries:['documentary','documentaries'],
 'short-films':['shortfilm','shortfilms','short'],
};
const normalize = value => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g,'');
const stageOf = entry => normalize(entry.metadata?.production_stage || entry.metadata?.status);
function SlateProduction({entry}) {
 const meta=entry.metadata||{};
 const href=`/productions/${entry.slug}/`;
 const stage=meta.production_stage||meta.status;
 const status=statuses.find(([key])=>normalize(key)===stageOf(entry))?.[1]||String(stage||'').replaceAll('_',' ');
 const poster=meta.production_media?.find(item=>item.type==='poster'&&item.url);
 const artwork=poster?.url||entry.image_url;
 const details=[meta.format,meta.language,meta.year].filter(Boolean).join(' · ');
 return <article id={`production-${entry.slug}`}>
  <div className="production-card-artwork">
   {artwork?<ProductionPoster src={artwork} title={entry.title} alt={poster?.alt||entry.image_alt||entry.title}/>:meta.video_url?<CmsVideo entry={entry}/>:<div className="production-poster-empty" aria-label="Production artwork to be announced">
    <Clapperboard size={38} strokeWidth={1} aria-hidden="true"/>
   </div>}
   {status&&<span className="production-status">{status}</span>}
  </div>
  <div className="production-card-copy">
   <h3><a href={href}>{entry.title}</a></h3>
   {details&&<p className="production-card-meta">{details}</p>}
   {entry.summary&&<p>{entry.summary}</p>}
   <CTA href={href}>View production</CTA>
  </div>
 </article>;
}
function Slate({projects,format,setFormat,status,setStatus}) {

 const visible = projects.filter(entry => (status==='all'||stageOf(entry)===normalize(status))&&(format==='all'||normalize(entry.metadata?.format)===normalize(format)));
 return <section className="productions-section" id="production-announcements" aria-labelledby="slate-title"><span id="project-showcase" className="productions-anchor"/><div className="productions-section-heading"><div><p className="produce-label">{cmsText("ProductionsPage","4379d6962001cc9a","02 / THE SLATE")}</p><MotionHeading as="h2" id="slate-title">{cmsText("ProductionsPage","22828d860b6ac629","Stories taking shape.")}</MotionHeading></div><p>{cmsText("ProductionsPage","ec0cef0623784c51","Explore films and series in development, in production and ready for release.")}</p></div>
  {projects.length>0 && <>
  <div className="productions-filters">
   <label>{cmsText("ProductionsPage","9ae736f3b0d25f0b","Status")}
    <select value={status} onChange={event=>setStatus(event.target.value)}>
     <option value="all">{cmsText("ProductionsPage","0f53d1511f775317","All")}</option>
     {statuses.map(([value,label])=><option key={value} value={value}>{label}</option>)}
    </select>
   </label>
   <label>{cmsText("ProductionsPage","4a90381560b51a9e","Format")}
    <select value={format} onChange={event=>setFormat(event.target.value)}>
     <option value="all">{cmsText("ProductionsPage","3087b5a0c0a5527f","All formats")}</option>
     {[...new Set(projects.map(entry=>entry.metadata?.format).filter(Boolean))].map(title=><option key={title}>{title}</option>)}
    </select>
   </label>
  </div>
  <p className="productions-result" role="status">{`${visible.length} ${visible.length===1?'production':'productions'}`}</p></>}
  {!visible.length?<div className="productions-empty"><Film size={38} strokeWidth={1} aria-hidden="true"/><span aria-hidden="true">{cmsText("ProductionsPage","c69429d84c2fd9fe","THE NEXT CHAPTER")}</span><h3>{projects.length?'No productions match these filters.':'Our first titles will be announced here.'}</h3>{projects.length?<button type="button" className="creative-cta" onClick={()=>{setStatus('all');setFormat('all');}}>{cmsText("ProductionsPage","9545b58186824cf0","Clear filters")}</button>:<p>{cmsText("ProductionsPage","5ffcd0243b457bd7","Follow the ")}<a href="/news/">{cmsText("ProductionsPage","0ff5a4d198db2236","News")}</a>{cmsText("ProductionsPage","581b5cf6b4308e0e"," for slate news.")}</p>}</div>:<div className="productions-cards">{visible.map(entry=><SlateProduction key={entry.id} entry={entry}/>)}</div>}
 </section>;
}
function FormatChapter({item,index,slateFormat,onFilter}) {
 const {id,title,image,lead,topics,href,cta} = item;
 return <section className="productions-section format-chapter" id={id} aria-labelledby={id+'-title'}>
   <figure>
     <StudioImage src={image} alt="" loading="lazy" decoding="async"/>
     <figcaption>0{index+1} / 04</figcaption>
   </figure>
   <div className="chapter-copy">
     <h2 id={id+'-title'}>{title}</h2>
     <p>{lead}</p>
     <div className="chapter-topics">
       {topics.map(([label,paragraph,items],i)=><details key={label} name={id} open={i===0}>
         <summary>{label}<SiteIcon name="chevron" size={16}/></summary>
         {paragraph && <p>{paragraph}</p>}
         {items && <dl>{items.map(([term,text])=><div key={term}><dt>{term}</dt><dd>{text}</dd></div>)}</dl>}
       </details>)}
     </div>
     <div className="chapter-actions">
       <CTA href={href}>{cta}</CTA>
       {id==='short-films' && <TextLink href="/for-actors/">Join the Talent Network</TextLink>}
       {slateFormat && <a className="chapter-slate" href="#production-announcements" onClick={()=>onFilter(slateFormat)}>See {title.toLowerCase().replace(' & ott','')} on the slate ↓</a>}
     </div>
   </div>
 </section>;
}

function ProductionQuestions() {
 const questions = faqDefaults.productions;
 const groups = [['Getting started',0,3],['Feature films',3,5],['Series & OTT',5,8],['Documentaries',8,11],['Short films',11,13],['Working with KEMSOR',13,15]];
 return <section id="questions" data-managed-faq className="productions-section productions-questions">
   <FaqPanel heading={<div><p className="produce-label">FAQ</p><h2>Questions before you pitch</h2></div>}>
    {groups.map(([label,start,end])=><div className="standard-faq-list" key={label}>
      <h3>{label}</h3>
      {questions.slice(start,end).map(([question,answer])=><details key={question}>
        <summary>{question}<span aria-hidden="true"><SiteIcon name="chevron" size={16}/></span></summary><p>{answer}</p>
      </details>)}
    </div>)}
   </FaqPanel>
 </section>;
}

export function ProductionsPage() {
 const {entries} = useCms();
 const projects = entries.filter(entry=>entry.type==='production');
 const [format,setFormat] = useState('all');
 const [status,setStatus] = useState('all');
 // Poster sizes arrive after the initial anchor scroll. Keep the requested
 // section in place only until the visitor starts navigating.
 useEffect(()=>{
   const hash=location.hash;
   if(!['#production-process','#questions'].includes(hash))return;
   const target=document.getElementById(hash.slice(1));
   if(!target)return;
   const observer=new ResizeObserver(()=>{
     if(location.hash===hash)target.scrollIntoView({behavior:'instant',block:'start'});
   });
   const events=['wheel','touchstart','pointerdown','keydown','hashchange'];
   const stop=()=>{
     observer.disconnect();
     events.forEach(event=>window.removeEventListener(event,stop));
   };
   observer.observe(document.getElementById('production-announcements'));
   events.forEach(event=>window.addEventListener(event,stop,{passive:true}));
   return stop;
 },[]);
 const brief='/contact/?category=creative#project-brief';
 const hasFaq=getSiteModule('faq:productions',{}).items?.length!==0;
 return <div className="produce-hub productions-page">
   <ManagedHero eyebrow="Productions" title="From first page to first screening"
     description="KEMSOR Studios is a film production company in Dehradun, India. We make feature films, series, documentaries and shorts, from development through release."
     image={<StudioImage mediaSlot="EditorialPage-1" src="/assets/stills/fort-helicopter-action-1600.webp" alt=""/>}
     fallbackVideo="/assets/hero-films/studio-9810147-preview.mp4"
     action={<div className="chapter-actions"><CTA href={brief}>Start a Project</CTA><TextLink href="#production-announcements">See the slate</TextLink></div>}/>
   <section className="productions-section" id="what-we-make">
     <div className="productions-intro">
       <div><p className="produce-label">Our productions</p><h2>Four formats. One team that stays on the project.</h2></div>
       <div><p>When a project changes hands between development, financing, the shoot and post, the next team has to learn why the last one made each decision. That takes time, and the filmmaker’s original intentions can get lost.</p>
       <p>At KEMSOR, the people who read your first draft also track the budget during the shoot and check the finished work before release. We can also join for a single stage, working alongside your existing partners with one plan, one budget and clear responsibilities.</p></div>
     </div>
     <ProductionFormatsRail formats={formats}/>
   </section>
   {formats.map((item,index)=>{
     const match=projects.find(entry=>formatNames[item.id].includes(normalize(entry.metadata?.format)));
     return <FormatChapter key={item.id} item={item} index={index} slateFormat={match?.metadata.format} onFilter={value=>{setStatus('all');setFormat(value)}}/>;
   })}
   <Slate projects={projects} format={format} setFormat={setFormat} status={status} setStatus={setStatus}/>
   <section className="productions-section productions-process-section" id="production-process">
     <h2>From first draft to first screening</h2>
     <p>Whether you have an idea or a film halfway through post, you can work with us on all five stages or just the one you need.</p>
     <ProductionJourney steps={steps}/>
   </section>
   {hasFaq && <ProductionQuestions/>}
   <section className="productions-section productions-closing inner-closing">
     <p className="produce-label">Your next production</p>
     <div><h2>Send us page one.</h2><div>
       <p>Have an idea, a pilot or a rough cut? Tell us where your project stands and what you need next. We reply to every enquiry within five working days.</p>
       <div className="productions-actions"><CTA href="/filmdesk/">Pitch via Filmdesk</CTA><CTA href={brief}>Start a Project</CTA></div>
     </div></div>
   </section>
 </div>;
}
export default ProductionsPage;
