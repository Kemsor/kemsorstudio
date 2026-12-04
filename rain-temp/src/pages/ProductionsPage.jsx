import SiteIcon from '../SiteIcon';
import ProductionFormatsRail from '../ProductionFormatsRail';
import SectionSubmenu from '../SectionSubmenu';
import ProductionJourney from '../ProductionJourney';
import FaqPanel from '../FaqPanel';
import {cmsText,cmsData} from '../siteContent';
import {pageHref} from '../pageInfo';
import {ArrowRight,Film,Clapperboard} from 'lucide-react';
import CmsVideo from '../CmsVideo';
import React, { useEffect, useState } from 'react';
import StudioImage from '../StudioImage';
import { EditorialHero } from '../EditorialPage';
import MotionHeading from '../TextMotion';
import { CTA, TextLink } from '../PageUI';
import { useCms, CmsText } from '../CmsContent';
import './produce-page.css';
import './productions-page.css';

const formats = cmsData(()=>([
 ['feature-films', cmsText("ProductionsPage","671312ff833cb5a4","Feature Films"), cmsText("ProductionsPage","01d80bbb1ed2f615","Theatrical and streaming features in Hindi, English and regional languages, from intimate dramas to large-scale genre films."), 'coastal-motorcycle-chase'],
 ['series-ott', cmsText("ProductionsPage","2b8e9fa3b31f4318","Series & OTT"), cmsText("ProductionsPage","81bd20172d0495fb","Scripted and unscripted series for streaming platforms, developed with the writers’ room and delivered to platform specs."), 'courtyard-dance-production'],
 ['documentaries', cmsText("ProductionsPage","022cc375d4a3c908","Documentaries"), cmsText("ProductionsPage","9d84676b34a65d03","Feature and series documentaries built on access, research and patient storytelling."), 'daylight-forest-action'],
 ['short-films', cmsText("ProductionsPage","30b9c6bdc7e970af","Short Films"), cmsText("ProductionsPage","e218c6ba06e58447","Short fiction for festivals and digital release, and a proving ground for new directors."), 'family-drama-scene'],
]));
const statuses = [['upcoming','Upcoming'],['coming_soon','Coming Soon'],['in_development','In Development'],['in_pre_production','Pre-Production'],['in_production','In Production'],['in_post_production','In Post-Production'],['released','Released']];
const steps = cmsData(()=>([[cmsText("ProductionsPage","85bccec58f89c006","Develop"),cmsText("ProductionsPage","5167bb3d0c371ed4","Script, packaging, budget and schedule."),'develop'],[cmsText("ProductionsPage","d7e0367f15e9aaaf","Finance"),cmsText("ProductionsPage","2b433dc9a62630f9","Financing structure, co-producers and partners."),'finance'],[cmsText("ProductionsPage","04cc5dfdaa08cdbc","Produce"),cmsText("ProductionsPage","bbfb0580ac951a18","Casting, locations, crew and the shoot."),'produce'],[cmsText("ProductionsPage","fe8ef7654eb4ad40","Post"),cmsText("ProductionsPage","ccf3d570d3c3e1bd","Edit, VFX, sound, music and colour."),'post-production'],[cmsText("ProductionsPage","41c8dc698d662848","Release"),cmsText("ProductionsPage","e059d791859b1d6b","Distribution, platforms, festivals and awards."),'release']]));
const questions = cmsData(()=>([
 [cmsText("ProductionsPage","493d0fdfa192b66d","What does KEMSOR Studios produce?"),cmsText("ProductionsPage","c3d3febb0307711f","Feature films, series for OTT platforms, documentaries and short films. Each project is developed, financed and produced in-house.")],
 [cmsText("ProductionsPage","bf2133121e8c15f7","Do you accept scripts from new writers and directors?"),cmsText("ProductionsPage","92940a116b24a948","Yes. Use Start a Project to share a logline and a short synopsis. Full scripts are reviewed only after you accept our submission terms.")],
 [cmsText("ProductionsPage","4783b03188344f9c","Do you produce web series for OTT platforms?"),cmsText("ProductionsPage","63580f1a316bd70b","Yes. We develop and produce scripted and unscripted series and deliver them to each platform’s technical specifications.")],
 [cmsText("ProductionsPage","1ee492ac5271335a","Can international producers shoot in India with KEMSOR?"),cmsText("ProductionsPage","0124b916c84653f6","Yes. Our India Production Services team handles line production, permits, locations, crew and equipment.")],
 [cmsText("ProductionsPage","a757196454833d6a","Where is KEMSOR Studios based?"),cmsText("ProductionsPage","e4e0acf90ffc7c0a","In Dehradun, India, with productions across the country.")],
]));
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
   {artwork?<a href={href} className="production-card-poster" aria-label={`View ${entry.title}`}>
    <StudioImage src={artwork} alt={poster?.alt||entry.image_alt||entry.title} loading="lazy"/>
   </a>:meta.video_url?<CmsVideo entry={entry}/>:<div className="production-poster-empty" aria-label="Production artwork to be announced">
    <Clapperboard size={38} strokeWidth={1} aria-hidden="true"/>
   </div>}
   {status&&<span className="production-status">{status}</span>}
  </div>
  <div className="production-card-copy">
   <h3><a href={href}>{entry.title}</a></h3>
   {details&&<p className="production-card-meta">{details}</p>}
   {entry.summary&&<p>{entry.summary}</p>}
   <a className="line-link" href={href}>View production <ArrowRight size={16} aria-hidden="true"/></a>
  </div>
 </article>;
}
function Slate() {
 const { entries } = useCms();
 const [status,setStatus] = useState('all');
 const [format,setFormat] = useState('all');
 const projects = entries.filter(entry => entry.type === 'production');
 const visible = projects.filter(entry => (status==='all'||stageOf(entry)===normalize(status))&&(format==='all'||normalize(entry.metadata?.format)===normalize(format)));
 return <section className="productions-section" id="production-announcements" aria-labelledby="slate-title"><span id="project-showcase" className="productions-anchor"/><div className="productions-section-heading"><div><p className="produce-label">{cmsText("ProductionsPage","4379d6962001cc9a","02 / THE SLATE")}</p><MotionHeading as="h2" id="slate-title">{cmsText("ProductionsPage","22828d860b6ac629","Stories taking shape.")}</MotionHeading></div><p>{cmsText("ProductionsPage","ec0cef0623784c51","Explore films and series in development, in production and ready for release.")}</p></div>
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
     {formats.map(([,title])=><option key={title}>{title}</option>)}
    </select>
   </label>
  </div>
  <p className="productions-result" role="status">{projects.length ? `${visible.length} ${visible.length===1?'production':'productions'}` : 'Slate announcements coming soon'}</p>
  {!visible.length?<div className="productions-empty"><Film size={38} strokeWidth={1} aria-hidden="true"/><span aria-hidden="true">{cmsText("ProductionsPage","c69429d84c2fd9fe","THE NEXT CHAPTER")}</span><h3>{projects.length?'No productions match these filters.':'Our first titles will be announced here.'}</h3>{projects.length?<button type="button" onClick={()=>{setStatus('all');setFormat('all');}}>{cmsText("ProductionsPage","9545b58186824cf0","Clear filters")}</button>:<p>{cmsText("ProductionsPage","5ffcd0243b457bd7","Follow the ")}<a href="/news/">{cmsText("ProductionsPage","0ff5a4d198db2236","News")}</a>{cmsText("ProductionsPage","581b5cf6b4308e0e"," for slate news.")}</p>}</div>:<div className="productions-cards">{visible.map(entry=><SlateProduction key={entry.id} entry={entry}/>)}</div>}
 </section>;
}
export function ProductionsPage() {
 const [activeSection,setActiveSection]=useState(()=>location.hash.slice(1)||'what-we-make');
 useEffect(()=>{
  const update=()=>setActiveSection(location.hash.slice(1)||'what-we-make');
  window.addEventListener('hashchange',update);
  return()=>window.removeEventListener('hashchange',update);
 },[]);
 return <div className="produce-hub productions-page">
  <EditorialHero page="productions" eyebrow={cmsText("ProductionsPage","9e924500b90f720a","PRODUCTIONS")} title={cmsText("ProductionsPage","17ff19148aecfc8c","A film production company in India,")} accent={cmsText("ProductionsPage","eaad58d4ebb36c07","built for the whole life of a story")} description={cmsText("ProductionsPage","f7cd430e2c73c71a","Feature films, series, documentaries and short films. Developed, financed, produced, and released by one studio.")} image="/assets/stills/fort-helicopter-action-1600.webp" alt={"Illustrative helicopter action sequence above an Indian fort"} actions={<><CTA href="#production-announcements">{cmsText("ProductionsPage","079138a04984e61a","See the slate")}</CTA><TextLink href="/contact/?category=creative#project-brief">{cmsText("ProductionsPage","9fd0be9fb654abd1","Start a Project")}</TextLink></>}/>
  <SectionSubmenu page={activeSection} onNavigate={setActiveSection} menu={{label:'PRODUCTIONS',name:'Explore productions',href:'/productions/',pages:[['what-we-make',cmsText("ProductionsPage","a05b87eb8456f541","The formats")],['production-announcements',cmsText("ProductionsPage","eb7774360851b987","The slate")],['production-process',cmsText("ProductionsPage","4dff028493c9507f","Our approach")]]}}/>
  <section className="productions-section productions-intro"><div><p className="produce-label">{cmsText("ProductionsPage","bd11edd4f17ba50f","ABOUT OUR PRODUCTIONS")}</p><MotionHeading as="h2">{cmsText("ProductionsPage","d804b6f4b74a5103","How we work on a production")}</MotionHeading></div><div><p>{cmsText("ProductionsPage","2cd1b6a0eb76d06b","KEMSOR Studios works across script development, finance planning, production, post-production and release. We can manage a project across these stages or support the work already in place.")}</p><p>{cmsText("ProductionsPage","d3a20b0e54546506","Based in Dehradun, we bring creative and production planning together. The team tracks the budget, schedule and responsibilities from the first draft through to release.")}</p></div></section>
  <section className="productions-section" id="what-we-make"><div className="productions-section-heading"><div><p className="produce-label">{cmsText("ProductionsPage","523c9e7c392e55de","01 / THE FORMATS")}</p><MotionHeading as="h2">{cmsText("ProductionsPage","3f114a56087f2dbc","One studio.")}<br/>{cmsText("ProductionsPage","60d2542784d6aecb","Many ways to tell a story.")}</MotionHeading></div><p>{cmsText("ProductionsPage","c43a472945f5f41b","Different formats. The same commitment to the story, the craft and the people who make it.")}</p></div><ProductionFormatsRail formats={formats} formatLabel={cmsText("ProductionsPage","f2b3323fdeceabce","THE FORMAT")} exploreLabel={cmsText("ProductionsPage","8903bf2186384f4f","Explore ")}/></section>
  <Slate/>
  <section className="productions-section productions-process-section" id="production-process"><p className="produce-label">{cmsText("ProductionsPage","e96c1a8028cb4205","HOW EVERY PRODUCTION IS MADE")}</p><MotionHeading as="h2">{cmsText("ProductionsPage","4d612b1b633cb12b","From first draft to final release")}</MotionHeading><ProductionJourney steps={steps} exploreLabel={cmsText("ProductionsPage","649d3ed0d562d77c","Explore ")}/></section>
  <section data-managed-faq className="productions-section productions-questions"><FaqPanel heading={<> <div><p className="produce-label">{cmsText("ProductionsPage","3de8b1dd7a1ccacd","FAQ")}</p><MotionHeading as="h2">{cmsText("ProductionsPage","0ad372f62e30f5e1","Frequently asked questions")}</MotionHeading></div> </>}> <div className="standard-faq-list">{questions.map(([question,answer])=><details key={question}><summary>{question}<span aria-hidden="true"><SiteIcon name="chevron" size={16}/></span></summary><p>{answer}</p></details>)}</div> </FaqPanel></section>
  <section className="productions-section productions-closing inner-closing"><p className="produce-label">{cmsText("ProductionsPage","5a8cc783ffa25409","YOUR NEXT PRODUCTION")}</p><div><MotionHeading as="h2">{cmsText("ProductionsPage","9132042134ac18bd","The next story")}<br/>{cmsText("ProductionsPage","95514401e8751dda","could be yours.")}</MotionHeading><div><p>{cmsText("ProductionsPage","143a87208a185a57","Tell us about your film or series. We reply to every enquiry within 5 working days.")}</p><div className="productions-actions"><CTA href="/contact/?category=creative#project-brief">{cmsText("ProductionsPage","cb7b92432f6660b4","Start a Project")}</CTA><TextLink href="/partner-with-us/">{cmsText("ProductionsPage","2c0d5d16e965b24c","Partner With Us")}</TextLink></div></div></div></section>
 </div>;
}
export default ProductionsPage;
