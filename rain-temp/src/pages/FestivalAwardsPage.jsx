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
import './festival-refinement.css';

// Public copy: Kemsor_Release_02_Festival_and_Awards_Strategy_Content.docx.pdf.
// The source's publishing confirmations are internal, not public page copy.
const premieres=cmsData(()=>([['i',cmsText("FestivalAwardsPage","53aa1a5916912689","World premiere"),cmsText("FestivalAwardsPage","dee6a271db41d04b","First public screening anywhere.")],['ii',cmsText("FestivalAwardsPage","d49d0eb574c8ab8b","International premiere"),cmsText("FestivalAwardsPage","fb38df1633def963","First screening outside the home country.")],['iii',cmsText("FestivalAwardsPage","6ac354ee651ff564","Regional/national premiere"),cmsText("FestivalAwardsPage","f3b236e9de19c176","First screening in a region or country.")]]));
const criteria=cmsData(()=>([[cmsText("FestivalAwardsPage","ac0814bf072c3901","Fit"),cmsText("FestivalAwardsPage","e15efbac7f5324bb","Does the festival programme films like yours?")],[cmsText("FestivalAwardsPage","a53ba0ca38363455","Premiere rules"),cmsText("FestivalAwardsPage","c213d441f6dcebe9","What status does it ask for, and can you give it?")],[cmsText("FestivalAwardsPage","f4ec4ab57861b334","Category & section"),cmsText("FestivalAwardsPage","4fd5e39498c0fef0","Where would the film be seen, and against what?")],[cmsText("FestivalAwardsPage","73a9aa0999bf4b54","Audience & industry"),cmsText("FestivalAwardsPage","e83ca5dfaf25b803","Who is in the room: audiences, press, buyers?")],[cmsText("FestivalAwardsPage","520a89c7205e38e3","Timing"),cmsText("FestivalAwardsPage","9f3a3966e7a5f3ed","Does the date fit the wider release plan?")],[cmsText("FestivalAwardsPage","8a32196bda6be5ad","Cost"),cmsText("FestivalAwardsPage","17b039a455e164eb","Fees and attendance, weighed against the value.")]]));
const steps=cmsData(()=>([cmsText("FestivalAwardsPage","10dd6045d0696fa1","Target list agreed"),cmsText("FestivalAwardsPage","79957ed399a1237a","Submission calendar built"),cmsText("FestivalAwardsPage","9d687cfbdfa387a1","Screeners and materials ready"),cmsText("FestivalAwardsPage","af07b81f8a62bd7b","Submissions tracked"),cmsText("FestivalAwardsPage","00ea69847c799744","Selections, travel and premiere planned")]));
const kit=cmsData(()=>([cmsText("FestivalAwardsPage","49c9871775514032","Secure screener link"),cmsText("FestivalAwardsPage","fca93df7bd7745d2","Logline and synopses"),cmsText("FestivalAwardsPage","7a0fe1ce88cef650","Director’s statement"),cmsText("FestivalAwardsPage","16658a72cc67f807","Stills and poster"),cmsText("FestivalAwardsPage","bfa3653af36e7802","Trailer"),cmsText("FestivalAwardsPage","3d13973b2ff8310f","Press kit / EPK"),cmsText("FestivalAwardsPage","203450c5e5fde223","Credits and technical details"),cmsText("FestivalAwardsPage","9f737630343eae27","Subtitled version")]));
const awards=cmsData(()=>([cmsText("FestivalAwardsPage","2f949f0d9f93d029","Eligibility check"),cmsText("FestivalAwardsPage","557f02f6ad963979","Category choice"),cmsText("FestivalAwardsPage","f632b5fca1bed6f5","Submission materials"),cmsText("FestivalAwardsPage","3fee154937e33f40","Deadline tracking")]));
const questions=cmsData(()=>([[cmsText("FestivalAwardsPage","0cab6bbd2023ef38","Can you get my film into a festival?"),cmsText("FestivalAwardsPage","b7f648e096ec3338","No one honestly can. We give the film its best chance: the right targets, strong materials, and on-time submissions.")],[cmsText("FestivalAwardsPage","9643e59f42d9e760","Should a short film do festivals?"),cmsText("FestivalAwardsPage","b900c5bbe871b5ee","Often, yes. Festivals are one of the main ways short films find audiences and recognition. We’ll help you choose the right ones.")],[cmsText("FestivalAwardsPage","3b72bb646660a187","My film has already screened. Is it too late?"),cmsText("FestivalAwardsPage","7b703f11fe54cec5","Not necessarily. Many festivals accept regional or other premiere status. We check each one.")],[cmsText("FestivalAwardsPage","eb2c1a1de9e466c2","How much does a festival run cost?"),cmsText("FestivalAwardsPage","49c788da0a3a9376","It depends on the number of festivals, fees, and travel. We plan a festival budget with you before submissions begin.")]]));
function Label({children}){return <p className="release-label">{children}</p>}
function SubmissionCalendar(){return <figure className="release-calendar"><div className="release-calendar-scroll" tabIndex="0" role="region" aria-label="Illustrative submission calendar"><div className="release-calendar-grid"><span className="release-calendar-key">{cmsText("FestivalAwardsPage","5f61748ba4283f13","ILLUSTRATIVE")}</span>{[cmsText("FestivalAwardsPage","1ce6d79a725e989d","JAN"),cmsText("FestivalAwardsPage","df7cfd3039051d9a","FEB"),cmsText("FestivalAwardsPage","42a748e6db318bb3","MAR"),cmsText("FestivalAwardsPage","41c6d7049bfb71c1","APR"),cmsText("FestivalAwardsPage","377c448874b5693d","MAY"),cmsText("FestivalAwardsPage","efe7326022ccc969","JUN"),cmsText("FestivalAwardsPage","f4c46cde3e7a1e3c","JUL"),cmsText("FestivalAwardsPage","57c57aba69b72a75","AUG"),cmsText("FestivalAwardsPage","462726e4825c53af","SEP"),cmsText("FestivalAwardsPage","3a270e69f0c97df9","OCT"),cmsText("FestivalAwardsPage","75581d3bfc2d89bd","NOV"),cmsText("FestivalAwardsPage","7e8441891b3ca026","DEC")].map(month=><span className="release-month" key={month}>{month}</span>)}{[cmsText("FestivalAwardsPage","d23e4bf5d6331747","Festival A"),cmsText("FestivalAwardsPage","81aa9cb12756b32c","Festival B"),cmsText("FestivalAwardsPage","0823b4ecf3d22701","Festival C")].map((festival,row)=><React.Fragment key={festival}><span className="release-calendar-name" style={{gridRow:row+2}}>{festival}</span>{[cmsText("FestivalAwardsPage","ef18c779b35280ca","Early"),cmsText("FestivalAwardsPage","e0f5d39ed5326b8e","Regular"),cmsText("FestivalAwardsPage","40a1300252e37413","Late")].map((deadline,index)=><span key={deadline} className={`release-deadline release-deadline-${index}`} style={{gridRow:row+2,gridColumn:`${2+row*2+index*2} / span 2`}}>{deadline}</span>)}</React.Fragment>)}<span className="release-premiere-marker">{cmsText("FestivalAwardsPage","094537d4a3966498","Premiere")}</span></div></div><figcaption>{cmsText("FestivalAwardsPage","c1edfcf94d5d8eef","Illustrative. Real calendars are built from each festival’s published dates.")}</figcaption></figure>}
export default function FestivalAwardsPage(){
 return <PageVisuals page="festival-awards"><div className="release-page festival-strategy-page">
  <nav className="release-breadcrumb release-width" aria-label="Breadcrumb">
   <a href="/">{cmsText("FestivalAwardsPage","20c00a98661892cd","Kemsor Studios")}</a><span aria-hidden="true">/</span>
   <a href="/release/">{cmsText("FestivalAwardsPage","d0c753d339857984","Release")}</a><span aria-hidden="true">/</span>
   <span aria-current="page">{cmsText("FestivalAwardsPage","86d911ab5f4896b5","Festival & Awards Strategy")}</span>
  </nav>
  <section className="inner-hero release-hero release-width" aria-labelledby="festival-title">
   <div>
    <MotionHeading as="h1" id="festival-title">{cmsText("FestivalAwardsPage","9982ed3e25c22cc7","Festival & Awards Strategy.")}<em>{cmsText("FestivalAwardsPage","536857daf6a2e8dc","Your premiere happens once.")}</em></MotionHeading>
    <MotionCopy>{cmsText("FestivalAwardsPage","1e922274989e8518","A festival run can launch a film or quietly waste its premiere. Kemsor helps you choose where to premiere, which festivals and awards to target, and what to submit, when, so the film’s first public moment counts.")}</MotionCopy>
   </div>
  </section>
  <SectionSubmenu section="release" page="festival-awards"/>

  <div className="festival-paper">
   <section className="festival-chapter festival-spread" id="premiere-status" aria-labelledby="premiere-title">
    <div className="festival-copy">
     <Label>{cmsText("FestivalAwardsPage","21b0b912be9eedac","PREMIERE STATUS")}</Label>
     <MotionHeading as="h2" id="premiere-title">{cmsText("FestivalAwardsPage","0907c818a3ca9aa2","A premiere is spent ")}<em>{cmsText("FestivalAwardsPage","671af4613901cf33","only once.")}</em></MotionHeading>
     <MotionCopy>{cmsText("FestivalAwardsPage","860d2e0bf87d1013","Many festivals ask for premiere status; the film must not have screened publicly before, or not in their region. Where you premiere first shapes where you can go next.")}</MotionCopy>
    </div>
    <figure className="festival-image festival-premiere-photo">
     <StudioImage src="/assets/festival-awards-strategy/premiere-audience-800.webp"
      srcSet="/assets/festival-awards-strategy/premiere-audience-480.webp 480w, /assets/festival-awards-strategy/premiere-audience-800.webp 800w, /assets/festival-awards-strategy/premiere-audience-1200.webp 1200w"
      sizes="auto, (max-width: 760px) 92vw, (max-width: 1300px) 45vw, 570px"
      alt="An audience settling into a cinema before a screening" loading="lazy" width="1200" height="800"/>
    </figure>
    <div className="festival-premiere-details">
     <dl className="festival-premiere-types">{premieres.map(([tier,title,meaning])=><div key={tier}><dt>{title}</dt><dd>{meaning}</dd></div>)}</dl>
     <p className="festival-note">{cmsText("FestivalAwardsPage","12075bc495323ec3","Every festival sets its own rules. We check them before you submit.")}</p>
     <TextLink href="#festival-kit">{cmsText("FestivalAwardsPage","9ba8f7e95a2d8452","Build the festival kit")}</TextLink>
    </div>
   </section>
  </div>

  <section className="festival-chapter festival-criteria" id="choosing-festivals" aria-labelledby="choosing-title">
   <Label>{cmsText("FestivalAwardsPage","db11007bfc5bddb6","CHOOSING FESTIVALS")}</Label>
   <MotionHeading as="h2" id="choosing-title">{cmsText("FestivalAwardsPage","b77834d745c40218","The right festivals, ")}<em>{cmsText("FestivalAwardsPage","a301155ef410493a","not the most festivals.")}</em></MotionHeading>
   <ProcessRoadmap steps={criteria} icons={['target','bookmark','film','people','guide','briefcase']}/>
  </section>

  <div className="festival-paper">
   <section className="festival-chapter" id="submission-calendar" aria-labelledby="calendar-title">
    <div className="festival-calendar-intro">
     <div>
      <Label>{cmsText("FestivalAwardsPage","8a1f7c7be36f48dd","THE SUBMISSION CALENDAR")}</Label>
      <MotionHeading as="h2" id="calendar-title">{cmsText("FestivalAwardsPage","e7483fdbdb301254","Deadlines don’t wait ")}<em>{cmsText("FestivalAwardsPage","dd6be1bd560629d7","for the final mix.")}</em></MotionHeading>
     </div>
     <MotionCopy>{cmsText("FestivalAwardsPage","5ae2eedbf70b4e8e","Festivals run on fixed calendars, often with early, regular, and late deadlines. We build one calendar for your film, so nothing is missed, and the edit is never rushed.")}</MotionCopy>
    </div>
    <SubmissionCalendar/>
    <ol className="festival-timeline" role="list">{steps.map(step=><li key={step}>{step}</li>)}</ol>
   </section>
  </div>

  <section className="festival-chapter festival-spread festival-kit" id="festival-kit" aria-labelledby="kit-title">
   <div className="festival-copy">
    <Label>{cmsText("FestivalAwardsPage","a78bf0f48a77eacc","THE FESTIVAL KIT")}</Label>
    <MotionHeading as="h2" id="kit-title">{cmsText("FestivalAwardsPage","6cada926f9988404","Everything programmers ")}<em>{cmsText("FestivalAwardsPage","66b58b3302ecc265","and press will ask for.")}</em></MotionHeading>
   </div>
   <ul className="festival-checklist" role="list">{kit.map(item=><li key={item}><SiteIcon name="check" size={16} aria-hidden="true"/>{item}</li>)}</ul>
  </section>

  <section className="festival-chapter festival-spread" id="awards" aria-labelledby="awards-title">
   <div className="festival-copy">
    <Label>{cmsText("FestivalAwardsPage","51bfaa1ee05f1981","AWARDS")}</Label>
    <MotionHeading as="h2" id="awards-title">{cmsText("FestivalAwardsPage","b4200c642983a09a","Awards follow ")}<em>{cmsText("FestivalAwardsPage","193f0a161d74d5ed","eligibility.")}</em></MotionHeading>
    <MotionCopy>{cmsText("FestivalAwardsPage","ccf3b82f57eb44f0","Awards have their own eligibility periods, qualifying screenings, categories and submission formats. We check what your film qualifies for, plan submissions and prepare the materials before the deadlines.")}</MotionCopy>
    <ul className="festival-checklist" role="list">{awards.map(item=><li key={item}><SiteIcon name="check" size={16} aria-hidden="true"/>{item}</li>)}</ul>
   </div>
   <figure className="festival-image festival-awards-photo"><StudioImage mediaSlot="FestivalAwardsPage-awards" sizes="auto, (max-width: 760px) 92vw, 45vw" src="/assets/supplied/collection/open-air-screening-960.webp" alt="An audience gathering for an outdoor film screening" loading="lazy" width="960" height="640"/></figure>
  </section>

  <section className="festival-chapter festival-note-band" aria-labelledby="honesty-title">
   <MotionHeading as="h2" id="honesty-title">{cmsText("FestivalAwardsPage","95da0b38e3ab83f8","No one can promise a selection.")}</MotionHeading>
   <MotionCopy>{cmsText("FestivalAwardsPage","a813cf8a01adfcf0","Programmers choose. What we control is the strategy, the materials, and the deadlines, and we control them carefully.")}</MotionCopy>
  </section>
  <section data-managed-faq className="standard-faq-simple" id="questions" aria-labelledby="festival-questions-title">
   <FaqPanel heading={<><Label>{cmsText("FestivalAwardsPage","62ec3373f90457dd","QUESTIONS")}</Label><MotionHeading as="h2" id="festival-questions-title">{cmsText("FestivalAwardsPage","a3400dae3182c2c1","Festival questions, ")}<em>{cmsText("FestivalAwardsPage","9e60f2e76225dfe8","honest answers.")}</em></MotionHeading></>}>
    <div className="standard-faq-list">{questions.map(([question,answer])=><details key={question}><summary>{question}<span aria-hidden="true"><SiteIcon name="chevron" size={16}/></span></summary><p>{answer}</p></details>)}</div>
   </FaqPanel>
  </section>
  <section className="festival-chapter festival-closing inner-closing" aria-labelledby="festival-closing-title">
   <div><Label>{cmsText("FestivalAwardsPage","89e3587e894d7736","05 · RELEASE")}</Label><MotionHeading as="h2" id="festival-closing-title">{cmsText("FestivalAwardsPage","d241254c111ec38e","Plan the premiere ")}<em>{cmsText("FestivalAwardsPage","d609f00c54b0995d","your film deserves.")}</em></MotionHeading></div>
   <div>
    <MotionCopy>{cmsText("FestivalAwardsPage","8b74365cdd6821e0","Tell us about the film and where it stands. We’ll build a festival and awards plan around it.")}</MotionCopy>
    <div className="release-actions"><CTA href="/contact/?category=creative#project-brief">{cmsText("FestivalAwardsPage","4700a6396613afe3","Plan my festival run")}</CTA><TextLink href="/release/distribution-release-support/">{cmsText("FestivalAwardsPage","9e7c84f39eb04b61","Distribution & Release Support")}</TextLink></div>
   </div>
  </section>
 </div></PageVisuals>;
}
