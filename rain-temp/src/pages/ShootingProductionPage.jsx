import FaqPanel from '../FaqPanel';
import {shootingFaqs} from '../../../shared/shooting-faqs.js';
import {cmsText,cmsData,getSiteModule} from '../siteContent';
import StudioImage from '../StudioImage';
import SiteIcon from '../SiteIcon';
import MotionHeading, { MotionCopy } from '../TextMotion';
import ProduceLayout from '../ProduceLayout';
import ProduceProcess from '../ProduceProcess';
import AudienceCollage from '../AudienceCollage';
import RelatedServicesShowcase from '../RelatedServicesShowcase';
import React from 'react';
import { CTA } from '../PageUI';
import './produce-page.css';
import './produce-refinement.css';
import './line-production-page.css';

// Copy: Kemsor_Produce_06_Shooting_and_On-Location_Production.docx.pdf.
// Local draft: confirm safety responsibilities and data-handling/handover scope before publishing.
const included = cmsData(()=>([
  [cmsText("ShootingProductionPage","016fd8bca8934982","Shoot-day management"), cmsText("ShootingProductionPage","732b47b93ff43ef3","Each department gets a call sheet with reporting times, access points and the order of scenes.")],
  [cmsText("ShootingProductionPage","dd7f04957909bada","On-location operations"), cmsText("ShootingProductionPage","abbd8387c145e03f","We check access, parking, power and space for makeup, wardrobe and meals before the unit arrives.")],
  [cmsText("ShootingProductionPage","401763eb9ec407fd","Multi-location & outdoor shoots"), cmsText("ShootingProductionPage","8adb56161cac7dea","We plan travel between locations and flag which scenes can move indoors if the weather turns.")],
  [cmsText("ShootingProductionPage","acff3794d5651124","Set safety & welfare"), cmsText("ShootingProductionPage","4f8dce487fafc888","We plan breaks, drinking water and shelter around the conditions at each location.")],
  [cmsText("ShootingProductionPage","4fcbe463e0b4eef6","Daily progress reports"), cmsText("ShootingProductionPage","f88265e168eaecfe","Producers get a record of scenes completed, time used and any changes to the next day’s plan.")],
  [cmsText("ShootingProductionPage","24d0e1b392e79966","Footage handover"), cmsText("ShootingProductionPage","349155e41869dafb","Footage and records handed to post-production in order.")],
]));
const steps = cmsData(()=>([
  [cmsText("ShootingProductionPage","f95c72d5906e0a4e","Prepare"), cmsText("ShootingProductionPage","1e07bd33e7246e1e","Share a scene breakdown and dates. We check locations, permissions and crew needs.")],
  [cmsText("ShootingProductionPage","ac1b2df005079fdf","Run the day"), cmsText("ShootingProductionPage","5f5016aa2784c122","The unit is managed on set and on location, hour by hour.")],
  [cmsText("ShootingProductionPage","e7bcaba71fc0e06f","Report"), cmsText("ShootingProductionPage","8fedb90d20776b60","We track completed shots and tell the producer what still needs time.")],
  [cmsText("ShootingProductionPage","caf2990f4edf66fa","Wrap & hand over"), cmsText("ShootingProductionPage","a5fb47ec576c8605","Locations returned, footage handed to post, the shoot closed properly.")],
]));
const audiences = cmsData(()=>([
  [cmsText("ShootingProductionPage","f77a92a03604e5f9","Productions"), cmsText("ShootingProductionPage","6f47e00247c2828a","Productions that need a shoot run reliably, day after day")],
  [cmsText("ShootingProductionPage","899b77a57db935f2","Directors"), cmsText("ShootingProductionPage","3130030965197ee9","Directors who want to focus on performance and the frame")],
  [cmsText("ShootingProductionPage","50742c717d79be16","International productions"), cmsText("ShootingProductionPage","c576f57fedee3d2d","International productions filming on location in India")],
]));
const related = cmsData(()=>([
  ['01', cmsText("ShootingProductionPage","482243b6a3ff5275","Line Production & Production Management"), '/produce/line-production/', '/assets/supplied/collection/crew-discussion-640.webp', null, 'Camera and sound crew discussing a shot on set'],
  ['02', cmsText("ShootingProductionPage","2ec4d797494d3a16","Locations & Logistics"), '/produce/locations-logistics/', '/assets/uttarakhand/foothill-lake-1280.webp', null, 'A lake winding between forested hills in Uttarakhand'],
  ['03', cmsText("ShootingProductionPage","56fa6af663fc86a6","Crew & Equipment"), '/produce/crew-equipment/', '/assets/supplied/collection/complete-camera-rig-640.webp', null, 'Cinema camera rig with a monitor and microphone'],
  ['04', cmsText("ShootingProductionPage","c44bb9615e98684c","Post-Production Supervision"), '/post-production/', '/assets/services/post.webp', null, 'Colourist matching a sunset shot across grading monitors'],
]));
function Label({ children, end }) {
  return <div className="produce-label"><span>{children}</span>{end && <span>{end}</span>}</div>;
}

Label.displayName = 'EditorialLabel';

export default function ShootingProductionPage() {
  const questions=shootingFaqs(getSiteModule('faq:shooting-on-location'),getSiteModule('copy:ShootingProductionPage'));
  return <ProduceLayout page="shooting-on-location" closingTitle="Planning a shoot?" closingCopy="Share your locations, dates and scene breakdown. Tell us which crew and equipment you already have and where you need local support."><div className="produce-hub shooting-on-location-page">
    <nav className="produce-breadcrumb" aria-label="Breadcrumb"><a href="/">{cmsText("ShootingProductionPage","1ce44f1b09a28e46","Kemsor Studios")}</a><span aria-hidden="true">/</span><a href="/produce/">{cmsText("ShootingProductionPage","f807e84c5dfae6b5","Produce")}</a><span aria-hidden="true">/</span><span aria-current="page">{cmsText("ShootingProductionPage","9e6fd0d7ede968a3","Shooting & On-Location Production")}</span></nav>

    <section className="inner-hero produce-hero produce-hero-light line-production-hero" aria-labelledby="shooting-on-location-title"><figure className="produce-hero-image" aria-hidden="true"><StudioImage mediaSlot="ShootingProductionPage-1" src="/assets/stills/fort-action-production-1600.webp" srcSet={[640, 960, 1600].map(width => `/assets/stills/fort-action-production-${width}.webp ${width}w`).join(', ')} sizes="100vw" alt={"Supplied illustration of an action scene being filmed at a fort, with a camera crew, performers and vehicles"} width="1600" height="640" fetchPriority="high" decoding="async"/></figure><div className="produce-hero-content"><p className="produce-kicker">{cmsText("ShootingProductionPage","7c7069a901fd553d","PRODUCE · ON SET")}</p><MotionHeading as="h1" id="shooting-on-location-title">{cmsText("ShootingProductionPage","a8ee3772aadb8140","Shooting & On-Location Production.")}<span>{cmsText("ShootingProductionPage","6a7f397541f8b902","Cameras rolling. Everything else handled.")}</span></MotionHeading><MotionCopy>{cmsText("ShootingProductionPage","a1bfe9c3323ae8bf","Kemsor manages the shoot day on set and on location so the director, cast and crew can focus on filming.")}</MotionCopy><div className="produce-actions"><CTA href="/contact/?category=creative#project-brief">{cmsText("ShootingProductionPage","ce532dd2fc4914b8","Plan your shoot")}</CTA></div></div><div className="produce-hero-foot"><a href="/produce/"><SiteIcon name="arrow-left" size={16} />{cmsText("ShootingProductionPage","a49337b5f4632d48"," Back to Produce")}</a><a href="#shooting-on-location-included">{cmsText("ShootingProductionPage","fa4efca5b663ec44","What’s included ")}<span aria-hidden="true"><SiteIcon name="arrow-down" size={16} /></span></a></div></section>

    <section className="produce-section produce-intro" aria-labelledby="shooting-on-location-why"><div><Label>{cmsText("ShootingProductionPage","84ead48f98ef379f","WHY IT MATTERS")}</Label><MotionHeading as="h2" id="shooting-on-location-why">{cmsText("ShootingProductionPage","f6cfc6bfe92f5c0a","Keep the unit moving.")}<br/><em>{cmsText("ShootingProductionPage","78da1288c7448b6e","Keep the story at the centre.")}</em></MotionHeading></div><div className="produce-copy"><MotionCopy>{cmsText("ShootingProductionPage","436ef0ebd1e86984","A street scene in Dehradun and a hilltop exterior may look close on a map. On a shoot day, the time it takes to load equipment, move vehicles and get the cast ready can decide whether you catch the last light.")}</MotionCopy><MotionCopy>{cmsText("ShootingProductionPage","3f24ab59f544d28d","For example, if a scene needs sunset over the hills, we work back from that window. We schedule the move, check where the vans can stop and allow time to carry the camera and sound kit to the set.")}</MotionCopy></div></section>

    <section className="produce-section line-production-included" id="shooting-on-location-included" aria-labelledby="shooting-on-location-included-title"><Label end="FROM DAY ONE TO THE FINAL WRAP">{cmsText("ShootingProductionPage","66ca3aeeb0acda01","WHAT’S INCLUDED")}</Label><MotionHeading as="h2" id="shooting-on-location-included-title">{cmsText("ShootingProductionPage","10cd66ca3ccd24a2","What’s included.")}</MotionHeading><div className="line-production-scope"><dl className="line-production-deliverables studio-ledger studio-ledger-pairs">{included.map(([title, description], index) => <div key={title}><dt>{title}</dt><dd>{description}</dd></div>)}</dl><figure className="line-production-planning"><StudioImage mediaSlot="ShootingProductionPage-2" src="/assets/stills/daylight-snow-production-960.webp" alt={"Supplied illustration of a film crew coordinating a scene on a snowy mountain location"} width="1672" height="941" loading="lazy" decoding="async"/></figure></div></section>

    <ProduceProcess actionHref={null} className="produce-stage-timeline" id="produce-process" aria-labelledby="shooting-on-location-process-title" description="An interview may need only a producer, a camera operator and a sound recordist. A street scene with extras can also call for assistant directors, drivers and a team to coordinate the crowd." title={cmsText("ShootingProductionPage","042eb5ee9a696993","How we work.")} steps={steps}/>

    <AudienceCollage smallImageSizes="auto, (max-width: 700px) 35vw, 20vw" id="shooting-on-location-audiences-title" label={cmsText("ShootingProductionPage","6a8c2b565a8ed27c","WHO IT’S FOR")} heading={cmsText("ShootingProductionPage","2a53a2b39d745844","Who it’s for.")} audiences={audiences} images={["/assets/supplied/collection/outdoor-camera-prep-640.webp","/assets/supplied/collection/waterside-crew-640.webp"]} eyebrow={null}/>

    <RelatedServicesShowcase imageSizes="auto, (max-width: 660px) 77vw, (max-width: 1000px) 45vw, 22vw" id="shooting-on-location-related-title" label={cmsText("ShootingProductionPage","c8eb03a12e7585b1","CONNECTED PRODUCTION SUPPORT")} heading={cmsText("ShootingProductionPage","46ca18ea0a55dd58","Related services.")} intro="A successful shoot depends on production management, locations, crew and post handover working from the same plan." items={related} actionLabel={cmsText("ShootingProductionPage","98039b417cf97707","Explore service")}/>

    {questions.length>0&&<section data-managed-faq className="produce-section produce-questions" aria-labelledby="shooting-on-location-questions-title"><FaqPanel heading={<> <div><Label>{cmsText("ShootingProductionPage","0170105e974aaa5f","A FEW THINGS TO KNOW")}</Label><MotionHeading as="h2" id="shooting-on-location-questions-title">{cmsText("ShootingProductionPage","1d8df5d87ee810e8","Questions.")}</MotionHeading></div> </>}> <div className="standard-faq-list">{questions.map(([question, answer]) => <details key={question}><summary>{question}<span aria-hidden="true"><SiteIcon name="chevron" size={16} /></span></summary><p>{answer}</p></details>)}</div> </FaqPanel></section>}
  </div></ProduceLayout>;
}
