import ProcessRoadmap from '../ProcessRoadmap';
import FaqPanel from '../FaqPanel';
import StudioImage from '../StudioImage';
import {cmsText,cmsData} from '../siteContent';
import PageVisuals from '../VisualChapters';
import SiteIcon from '../SiteIcon';
import MotionHeading, { MotionCopy } from '../TextMotion';
import React from 'react';
import { CTA, TextLink } from '../PageUI';
import SectionSubmenu from '../SectionSubmenu';
import './festival-awards.css';
import './distribution-release.css';
import './distribution-refinement.css';

// Public copy supplied in Kemsor_Release_01_Distribution_and_Release_Support_Content.docx.pdf.
const windows=cmsData(()=>([[cmsText("DistributionReleasePage","f833daa8aad3a5b1","Festival premiere"),cmsText("DistributionReleasePage","affc2a66d93add02","Builds attention, reviews, and industry interest before wider release.")],[cmsText("DistributionReleasePage","e1329cde81ed8760","Theatrical"),cmsText("DistributionReleasePage","68972512017dd0e1","Cinema release through a distributor, where the film suits the big screen.")],[cmsText("DistributionReleasePage","c1766e5984b61e91","Streaming / OTT"),cmsText("DistributionReleasePage","8c43fa68bcd10e3c","Platform release at home and on the go, exclusive or non-exclusive.")],[cmsText("DistributionReleasePage","9d839d2cd82b70fb","Broadcast & other markets"),cmsText("DistributionReleasePage","f276dc367222cba0","Television and other territories, often later in the sequence.")]]));
const checklists=cmsData(()=>([[cmsText("DistributionReleasePage","db601f17fb24e3d4","Delivery-ready"),[cmsText("DistributionReleasePage","cc625cff5e839af3","Picture master to specification"),cmsText("DistributionReleasePage","c653cafab9374348","Final mix and stems"),cmsText("DistributionReleasePage","41a9342c1c5374c2","Subtitles and captions"),cmsText("DistributionReleasePage","1226b5f40901ac02","Quality-control report passed")]],[cmsText("DistributionReleasePage","5f5406f4bac5ec3c","Marketing-ready"),[cmsText("DistributionReleasePage","f3cc2c8654aba015","Trailer and teaser"),cmsText("DistributionReleasePage","876942c5c21de12b","Key art and poster"),cmsText("DistributionReleasePage","bbffcfdfa2ad316a","Approved stills"),cmsText("DistributionReleasePage","e95ed3d82b380679","Short and long synopses")]],[cmsText("DistributionReleasePage","c2ee4e6812451e43","Paperwork-ready"),[cmsText("DistributionReleasePage","3c73657bbc27f679","Credits list"),cmsText("DistributionReleasePage","42bedb0b93306ad3","Music cue sheets"),cmsText("DistributionReleasePage","b6e13e83ee924344","Rights and clearance documents, as required"),cmsText("DistributionReleasePage","ecd826705208bad5","Delivery schedule signed off")]]]));
const steps=cmsData(()=>([[cmsText("DistributionReleasePage","d4e40eabe828978a","Assess"),cmsText("DistributionReleasePage","2efcee46eb2abf9a","We look at the film, its audience, and the rights holders’ goals.")],[cmsText("DistributionReleasePage","f6c86924f00ecacc","Plan"),cmsText("DistributionReleasePage","edb66a7a4a264170","Route, windows and timeline agreed with every partner.")],[cmsText("DistributionReleasePage","198f366c1d23a2f8","Prepare"),cmsText("DistributionReleasePage","2869908bf882cf79","Deliverables, marketing materials and paperwork built to each recipient’s specification.")],[cmsText("DistributionReleasePage","d4e18dea46a0bd7d","Coordinate"),cmsText("DistributionReleasePage","d4a9a452e31cdc1a","Specs, dates and approvals managed with platforms and distributors.")],[cmsText("DistributionReleasePage","13939f0b8272e5aa","Launch & report"),cmsText("DistributionReleasePage","c3cc51abdd3dfc57","Release delivered, with status reported to every partner.")]]));
const audiences=cmsData(()=>([cmsText("DistributionReleasePage","31e9d020789c52a2","Producers with a finished film"),cmsText("DistributionReleasePage","7f1a65ad89a24384","Platforms that need a reliable delivery partner"),cmsText("DistributionReleasePage","0cab35278b459feb","Co-producers releasing across territories"),cmsText("DistributionReleasePage","3653051bd18dd50d","Filmmakers planning their first release")]));
const questions=cmsData(()=>([[cmsText("DistributionReleasePage","64bae6b6fef19683","Do you negotiate distribution deals?"),cmsText("DistributionReleasePage","7d97f7df01a3be02","We coordinate with platforms and distributors and prepare everything they need. Rights holders and buyers agree on commercial terms, with their own legal advisors.")],[cmsText("DistributionReleasePage","99f0bfedca168ae0","Can you deliver to a platform’s specification?"),cmsText("DistributionReleasePage","f75af1ee00b39cdf","Yes. We build and check deliverables against the specification each platform or distributor provides.")],[cmsText("DistributionReleasePage","19340904953bd798","Do you make the trailer and poster?"),cmsText("DistributionReleasePage","ab8ab81e3c27c3f3","We plan and coordinate marketing materials with the right creative teams, so they’re ready on time and to spec.")],[cmsText("DistributionReleasePage","760bcbd325a53550","What if a delivery fails QC?"),cmsText("DistributionReleasePage","c5d9c3bf7bd4fb2e","We work through the QC notes, fix what’s needed, and redeliver.")]]));
function Label({children}){return <p className="release-label">{children}</p>}
function ReleaseBoard(){
 const quarters=[
  cmsText("DistributionReleasePage","fa81a3c290ea9e35","Q1"),
  cmsText("DistributionReleasePage","599cd9795a00e179","Q2"),
  cmsText("DistributionReleasePage","d354119192cef357","Q3"),
  cmsText("DistributionReleasePage","e5ab575028a579da","Q4"),
 ];
 const lanes=[
  [cmsText("DistributionReleasePage","73f030329a21b9c0","Festivals"),0],
  [cmsText("DistributionReleasePage","fd172c23e32c1fd2","Theatrical"),1],
  [cmsText("DistributionReleasePage","b00e13f2e5064697","Streaming / OTT"),2],
  [cmsText("DistributionReleasePage","6bac72801bf2a570","Broadcast"),3],
  [cmsText("DistributionReleasePage","4ba4d229f96e480d","Marketing"),null],
 ];
 return <figure className="distribution-board">
  <table aria-describedby="distribution-chart-caption">
   <thead><tr><th scope="col">{cmsText("DistributionReleasePage","4dc4cfc2c292d832","RELEASE PLAN")}</th>{quarters.map(quarter=><th scope="col" key={quarter}>{quarter}</th>)}</tr></thead>
   <tbody>{lanes.map(([label,firstQuarter])=><tr key={label}>
    <th scope="row">{label}</th>
    {quarters.map((quarter,index)=><td key={quarter} className={firstQuarter===null?'distribution-chart-marketing':firstQuarter===index?'distribution-chart-window':undefined}>
     <span className="distribution-chart-reading">{firstQuarter===null||firstQuarter===index?'Active':'—'}</span>
    </td>)}
   </tr>)}</tbody>
  </table>
  <figcaption id="distribution-chart-caption">{cmsText("DistributionReleasePage","56beaec6181e191c","Illustrative release plan. Timing and windows depend on the film and its agreements.")}</figcaption>
 </figure>;
}

export default function DistributionReleasePage(){
 return <PageVisuals page="distribution-release"><div className="release-page distribution-page">
  <nav className="release-breadcrumb release-width" aria-label="Breadcrumb">
   <a href="/">{cmsText("DistributionReleasePage","9b9e672490210335","Kemsor Studios")}</a><span aria-hidden="true">/</span>
   <a href="/release/">{cmsText("DistributionReleasePage","df5452be3fbb31f4","Release")}</a><span aria-hidden="true">/</span>
   <span aria-current="page">{cmsText("DistributionReleasePage","e0bb4988da32e9eb","Distribution & Release Support")}</span>
  </nav>
  <section className="inner-hero distribution-hero release-width" aria-labelledby="distribution-title">
   <div>
    <MotionHeading as="h1" id="distribution-title">{cmsText("DistributionReleasePage","986118a5c1018d9a","Distribution & Release Support.")}<em>{cmsText("DistributionReleasePage","2a1310023a67cd34","From final master to every screen.")}</em></MotionHeading>
    <MotionCopy>{cmsText("DistributionReleasePage","0df615c47166ebca","Platforms and distributors don’t just want a good film. They want it delivered to spec, with the right materials, paperwork, and timing. Kemsor prepares the materials and coordinates the release with the partners involved.")}</MotionCopy>
   </div>
  </section>
  <SectionSubmenu section="release" page="distribution-release"/>

  <div className="distribution-paper">
   <section className="distribution-chapter" id="release-windows" aria-labelledby="windows-title">
    <div className="distribution-spread">
     <div className="distribution-copy">
      <Label>{cmsText("DistributionReleasePage","a98e6eed6674f8fc","RELEASE WINDOWS")}</Label>
      <MotionHeading as="h2" id="windows-title">{cmsText("DistributionReleasePage","7eb15e5c41c4f452","Where, and in what order. ")}<em>{cmsText("DistributionReleasePage","b7a83fd19d00b33f","The sequence is a strategy.")}</em></MotionHeading>
      <MotionCopy>{cmsText("DistributionReleasePage","2a6b0be0eec0df86","A film can reach audiences in several places. The order matters; each window can affect the next. We help plan a sequence that fits the film and its partners.")}</MotionCopy>
      <TextLink href="#release-plan">{cmsText("DistributionReleasePage","da1037b2498b9d2f","See the release plan")}</TextLink>
     </div>
     <figure className="distribution-image"><StudioImage mediaSlot="DistributionReleasePage-audience" sizes="auto, (max-width:760px) 92vw, 45vw" src="/assets/supplied/collection/cinema-audience-960.webp" alt="An audience watching a film in a cinema" loading="lazy" width="960" height="640"/></figure>
    </div>
    <ol className="distribution-window-list" role="list">{windows.map(([title,description],index)=><li key={title}>
     <span aria-hidden="true"><SiteIcon name={['guide','film','video','people'][index]} size={20}/></span>
     <h3>{title}</h3><p>{description}</p>
    </li>)}</ol>
    <p className="distribution-note">{cmsText("DistributionReleasePage","756dde74f33b8d10","Every agreement sets its own windows. The plan always follows the contracts.")}</p>
    <ReleaseBoard/>
   </section>
  </div>

  <section className="distribution-chapter" id="release-ready" aria-labelledby="ready-title">
   <Label>{cmsText("DistributionReleasePage","986e8b1f77152d76","RELEASE-READY")}</Label>
   <MotionHeading as="h2" id="ready-title">{cmsText("DistributionReleasePage","6e043af635b585b4","Three kinds of ready. ")}<em>{cmsText("DistributionReleasePage","ba9c8d124011d49e","All three before release day.")}</em></MotionHeading>
   <div className="distribution-readiness">{checklists.map(([title,items])=><div className="distribution-checklist" key={title}>
    <h3>{title}</h3>
    <ul role="list">{items.map(item=><li key={item}><SiteIcon name="check" size={16} aria-hidden="true"/><span>{item}</span></li>)}</ul>
   </div>)}</div>
   <p className="distribution-note">{cmsText("DistributionReleasePage","a0f8b7b0a3b8c5db","Use this checklist for your film. Kemsor works through the full list on each release.")}</p>
  </section>

  <div className="distribution-paper">
   <section className="distribution-chapter distribution-roadmap" id="release-plan" aria-labelledby="plan-title">
    <Label>{cmsText("DistributionReleasePage","3e01114e063801d2","HOW WE SUPPORT A RELEASE")}</Label>
    <MotionHeading as="h2" id="plan-title">{cmsText("DistributionReleasePage","f456513e6dbb4623","Five steps ")}<em>{cmsText("DistributionReleasePage","bacc78bd8c14929a","to opening day.")}</em></MotionHeading>
    <ProcessRoadmap steps={steps} icons={['target','guide','script','partnership','film']}/>
   </section>
  </div>

  <section className="distribution-chapter distribution-spread" id="who-its-for" aria-labelledby="distribution-audience-title">
   <figure className="distribution-image distribution-launch-image"><StudioImage mediaSlot="DistributionReleasePage-launch" sizes="auto, (max-width:760px) 92vw, 45vw" src="/assets/motion-films/theatre-facade-960.webp" alt="A cinema ready to welcome its audience" loading="lazy" width="960" height="540"/></figure>
   <div>
    <MotionHeading as="h2" id="distribution-audience-title">{cmsText("DistributionReleasePage","df400ade6d218be1","Who it’s for")}</MotionHeading>
    <ul className="distribution-audience" role="list">{audiences.map(audience=><li key={audience}>{audience}</li>)}</ul>
   </div>
  </section>

  <section data-managed-faq className="standard-faq-simple" id="questions" aria-labelledby="distribution-questions-title">
   <FaqPanel heading={<><Label>{cmsText("DistributionReleasePage","131e0f180b77e4a4","QUESTIONS")}</Label><MotionHeading as="h2" id="distribution-questions-title">{cmsText("DistributionReleasePage","37724ebba7fe5308","Release questions, ")}<em>{cmsText("DistributionReleasePage","7a9d6e00242a5b0f","answered plainly.")}</em></MotionHeading></>}>
    <div className="standard-faq-list">{questions.map(([question,answer])=><details key={question}><summary>{question}<span aria-hidden="true"><SiteIcon name="chevron" size={16}/></span></summary><p>{answer}</p></details>)}</div>
   </FaqPanel>
  </section>

  <section className="distribution-chapter distribution-closing distribution-spread inner-closing" aria-labelledby="distribution-closing-title">
   <div>
    <Label>{cmsText("DistributionReleasePage","9f725296f0db828b","05 · RELEASE")}</Label>
    <MotionHeading as="h2" id="distribution-closing-title">{cmsText("DistributionReleasePage","09b8248b54eeeaee","Ready for ")}<em>{cmsText("DistributionReleasePage","39f58cd4fccceb04","every screen.")}</em></MotionHeading>
   </div>
   <div>
    <MotionCopy>{cmsText("DistributionReleasePage","ade65f0fe1d3dea3","Bring us your finished film or one still in post. We’ll plan the release and prepare the materials it needs.")}</MotionCopy>
    <div className="release-actions"><CTA href="/contact/?category=creative#project-brief">{cmsText("DistributionReleasePage","c1c9a5b1a8faa91f","Plan my release")}</CTA><TextLink href="/release/festival-awards-strategy/">{cmsText("DistributionReleasePage","0adaa0d40371523e","Festival & Awards Strategy")}</TextLink></div>
   </div>
  </section>
 </div></PageVisuals>;
}
