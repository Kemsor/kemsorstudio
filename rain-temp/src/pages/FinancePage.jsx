import FaqPanel from '../FaqPanel';
import {cmsText,cmsData} from '../siteContent';
import StudioImage from '../StudioImage';
import SiteIcon from '../SiteIcon';
import MotionHeading, { MotionCopy } from '../TextMotion';
import PageVisuals from '../VisualChapters';
import ProcessRoadmap from '../ProcessRoadmap';
import SectionSubmenu from '../SectionSubmenu';
import React from 'react';
import { CTA, TextLink } from '../PageUI';
import './finance-refinement.css';

// Supplied copy: Kemsor_02_Finance_Main_Page_Content.docx.pdf.
const pack = cmsData(()=>([
  [cmsText("FinancePage","7a6eafea1e48ff10","Creative package"), cmsText("FinancePage","3ca47581f389cc0f","Script, treatment and creative vision")],
  [cmsText("FinancePage","201341902c7bc0eb","Budget"), cmsText("FinancePage","6290121b9a8380a6","Top sheet and detail, with contingency")],
  [cmsText("FinancePage","4547fe34cfb46e5a","Sources & gap summary"), cmsText("FinancePage","d67365270e4b81b0","What’s committed, and what’s still needed")],
  [cmsText("FinancePage","062fd9b9da3db4ce","Cash-flow schedule"), cmsText("FinancePage","bceddaf442826189","Money mapped to every production stage")],
  [cmsText("FinancePage","3e148e1425965649","Production plan"), cmsText("FinancePage","9ca5049eac96cf3d","Team, schedule, locations and approach")],
]));
const comparison = cmsData(()=>([
  [cmsText("FinancePage","7a7785eb5eade163","A story worth telling"), cmsText("FinancePage","8c4caf4259905a3c","“What will it cost to make?”"), cmsText("FinancePage","65794934fb43e37e","A budget grounded in production realities, line by line")],
  [cmsText("FinancePage","968bda21a19cf142","A creative vision"), cmsText("FinancePage","d67f6bae69a1c89c","“Can this team deliver it?”"), cmsText("FinancePage","0b1a5d0d4bab0e17","A production plan covering team, locations and approach")],
  [cmsText("FinancePage","49d7fa25f447db94","A sense of momentum"), cmsText("FinancePage","88f15bb6e646f1a0","“When will it be finished?”"), cmsText("FinancePage","eeef4dab0efd4086","A realistic schedule from development to delivery")],
  [cmsText("FinancePage","78eb6e4a3ab309ff","An audience in mind"), cmsText("FinancePage","7a9aecf130467f36","“How does it reach people?”"), cmsText("FinancePage","e2807060742fbd61","A release path through platforms and distributors")],
]));
const services = cmsData(()=>([
  { id: 'finance-structuring', title: cmsText("FinancePage","46dd4fa053ab2fd5","Finance Structuring"), headline: cmsText("FinancePage","5068347c078553f7","Build the money around the story."), description: cmsText("FinancePage","0ae8682734319cbc","How much, from whom, arriving when and paying for what, brought together in one finance plan."), highlights: [cmsText("FinancePage","a64dcda9898007e1","Budget with contingency"), cmsText("FinancePage","1d886a212e47d817","Sources & gap summary"), cmsText("FinancePage","928c7e2cfb7a62f5","Cash-flow schedule by stage")], action: cmsText("FinancePage","20503d71f30417cd","Explore Finance Structuring"), href: '/finance/finance-structuring/' },
  { id: 'co-production', title: cmsText("FinancePage","56109afa79fe9cdf","Co-Production"), headline: cmsText("FinancePage","b34fd0f0d471b00e","Two companies. One project. No confusion."), description: cmsText("FinancePage","9a74f09c66ec3166","Partners agree on contributions, decisions and responsibilities before cameras roll."), highlights: [cmsText("FinancePage","95dd38e9c37f1611","Six questions answered upfront"), cmsText("FinancePage","cb076aa5c50e74a0","Partner Alignment Brief"), cmsText("FinancePage","87e7ecc60290e36b","Kemsor as partner or producer")], action: cmsText("FinancePage","8a7d7e65378b3012","Explore Co-Production"), href: '/finance/co-production/' },
  { id: 'international-co-productions', title: cmsText("FinancePage","943635bfe8cd851e","International Co-Productions"), headline: cmsText("FinancePage","cde7e2331579aee5","One story. Many countries. One plan."), description: cmsText("FinancePage","6a925a391ab6b144","One plan for partners in India and abroad, with production support on the ground in India."), highlights: [cmsText("FinancePage","11c4ee67cf029d8e","Partners into India"), cmsText("FinancePage","559143a45ce4ffe4","Indian projects to the world"), cmsText("FinancePage","c148b2957e25fe54","Reporting across time zones")], action: cmsText("FinancePage","7003c2abb57784fe","Explore International Co-Productions"), href: '/finance/international-co-productions/' },
]));
const serviceVisuals = [
 ['development-packaging','Creative planning and project development'],
 ['financing-co-production','Film financing and co-production planning'],
 ['india-production-services','Production collaboration on location in India'],
];
const creatorBenefits = cmsData(()=>([
  cmsText("FinancePage","2bdc11ed0ae625cb","Shape the script and creative package into a project ready to pitch"),
  cmsText("FinancePage","b3f14b576a8a292e","Build a budget and schedule that stand up to scrutiny"),
  cmsText("FinancePage","eae17fc80875ddb5","Prepare the production plan financiers ask about first"),
  cmsText("FinancePage","66f8047d1377b6a5","Bring financiers and investors into the conversation"),
  cmsText("FinancePage","425053b1a03ea41f","Support you through discussions with clear answers"),
  cmsText("FinancePage","1ba108780c0eed2e","Carry the agreed plan straight into production"),
]));
const financierBenefits = cmsData(()=>([
  cmsText("FinancePage","446f577445137d9d","Projects presented with clear budgets, schedules and plans"),
  cmsText("FinancePage","ce547868838af7e4","Numbers grounded in production realities, not optimism"),
  cmsText("FinancePage","0c436245665da4b3","Risks and decisions shared early, in time to act on them"),
  cmsText("FinancePage","706c1ad7003a9cbc","A production partner that can also run the shoot"),
  cmsText("FinancePage","ddb3df9f79a3d87b","Regular production reporting once cameras roll"),
  cmsText("FinancePage","ad00e9b59cc93442","Features, series, documentaries and short films"),
]));
const steps = cmsData(()=>([
  [cmsText("FinancePage","036dc8f2330fd210","Assess"), cmsText("FinancePage","ddb3093079ad1c7c","We review the project and its creative goals, then assess where it stands and what it needs for financing.")],
  [cmsText("FinancePage","ba8a18bbf54694c3","Structure"), cmsText("FinancePage","6a9f77d7015599e0","Budget, sources, cash flow and production plan, built into one finance-ready pack.")],
  [cmsText("FinancePage","0bff4570e138ccb1","Connect"), cmsText("FinancePage","c9961eca269e336f","Financiers, investors and co-production partners in India or abroad, brought into the conversation with a clear plan.")],
  [cmsText("FinancePage","e129d31f568986bb","Carry through"), cmsText("FinancePage","3afc7c2ecb0e7b3b","The agreed plan carries into pre-production so the team can deliver what was promised.")],
]));
const principles = cmsData(()=>([
  [cmsText("FinancePage","270d172fd161ecc1","Numbers that hold up"), cmsText("FinancePage","3edc27a236561932","Budgets and schedules grounded in production realities, not optimism.")],
  [cmsText("FinancePage","04ac126e77ebcb46","No surprises"), cmsText("FinancePage","72e33d8ea815e38b","Financiers and partners hear about risks and decisions in time to act on them.")],
  [cmsText("FinancePage","571e86cca1e1e393","Story first"), cmsText("FinancePage","1f6e221145239cf2","Every budget line is measured against what the story needs.")],
]));
const questions = cmsData(()=>([
  [cmsText("FinancePage","264b93277d65df7a","Do you guarantee funding for my project?"), cmsText("FinancePage","f28065e015b6e41f","No. Financing depends on the project and the decisions of potential partners. We help prepare the materials and production plan for those discussions.")],
  [cmsText("FinancePage","a7e897fb8cf99969","What do I need before we talk?"), cmsText("FinancePage","9a52fe4ee627ddb1","A script or a strong treatment is enough to start. We help build the rest: the creative package, budget, schedule and production plan.")],
  [cmsText("FinancePage","6b6de1507f1d3484","Can investors approach Kemsor looking for projects?"), cmsText("FinancePage","27b05ef7d81a31e9","Yes. Financiers and investors are welcome to start a conversation about projects in development across features, series, documentaries and short films.")],
  [cmsText("FinancePage","f5be3b5f8a331eff","Which finance service do I need?"), cmsText("FinancePage","b8af956a662f9a5a","Need a plan for how the project is funded? Start with Finance Structuring. Making it with another company? Co-Production. Partners in other countries? International Co-Productions. Not sure? Start a conversation and we’ll point you to the right one.")],
  [cmsText("FinancePage","547bb02ffca77d94","Does Kemsor give investment advice?"), cmsText("FinancePage","e943068992106d7a","No. We coordinate financing and production planning. Investors and creators should take their own financial, legal and tax advice.")],
]));
function Label({children}) {
 return <p className="finance-chapter-label">{children}</p>;
}

export default function FinancePage() {
 return <PageVisuals page="finance"><div className="finance-editorial">
  <nav aria-label="Breadcrumb">
   <a href="/">{cmsText("FinancePage","8cc26e523fd76560","Kemsor Studios")}</a><span aria-hidden="true">/</span>
   <a href="/capabilities/">{cmsText("FinancePage","c9e2773f6cffc58b","Capabilities")}</a><span aria-hidden="true">/</span>
   <span aria-current="page">{cmsText("FinancePage","c3671a312e88b6b4","Finance")}</span>
  </nav>
  <section className="inner-hero" aria-labelledby="finance-title">
   <StudioImage mediaSlot="FinancePage-1" src="/assets/stills/financing-co-production-1600.webp" srcSet={[640,960,1600].map(width=>`/assets/stills/financing-co-production-${width}.webp ${width}w`).join(', ')} sizes="100vw" alt="" fetchPriority="high"/>
   <MotionHeading as="h1" id="finance-title">{cmsText("FinancePage","bc44e74fcc086c0f","Finance.")}<span>{cmsText("FinancePage","6f633b7fb5beee02","Make the story")}<br/>{cmsText("FinancePage","7f70c29124fc604e","fundable.")}</span></MotionHeading>
   <MotionCopy>{cmsText("FinancePage","bd0e8575a889c4c1","Financiers need a plan they can assess. Kemsor structures the finance, aligns co-production partners in India and abroad, and brings financiers and investors into the conversation with a clear production plan.")}</MotionCopy>
  </section>
  <SectionSubmenu section="finance" page="finance"/>

  <div className="finance-paper">
   <section className="finance-chapter" id="finance-chapter-3" aria-labelledby="finance-gap-title">
    <div className="finance-spread">
     <div className="finance-essay">
      <Label>{cmsText("FinancePage","30c6d791cdd04ef1","THE FINANCE GAP")}</Label>
      <MotionHeading as="h2" id="finance-gap-title">{cmsText("FinancePage","7db2cfc8ccb9dbf0","A story also needs a production plan.")}{' '}<em>{cmsText("FinancePage","c8824f41b13e1f13","We help prepare that plan.")}</em></MotionHeading>
      <MotionCopy>{cmsText("FinancePage","8b04e625c0f6b325","A financier needs to know what the film will cost, how long it will take, who will make it and how it will reach an audience. Clear answers help the conversation move forward.")}</MotionCopy>
      <div className="finance-editorial-actions">
       <CTA href="#for-creators">{cmsText("FinancePage","0fe86c3cc97b5707","I’m raising finance")}</CTA>
       <TextLink href="#for-financiers">{cmsText("FinancePage","56dd2d1079accdad","I’m looking to invest")}</TextLink>
      </div>
     </div>
     <figure className="finance-editorial-image"><StudioImage mediaSlot="FinancePage-gap" src="/assets/stills/work-location-lighting-960.webp" alt="Film crew coordinating a location shoot" sizes="auto, (max-width:760px) 92vw, 45vw" loading="lazy" width="960" height="640"/></figure>
    </div>
    <ul className="finance-question-list" role="list">{comparison.map(([bring,ask,answer])=><li key={bring}>
     <h3>{bring}</h3><p className="finance-question-quote">{ask}</p><p>{answer}</p>
    </li>)}</ul>
   </section>
  </div>

  <section className="finance-chapter" id="finance-chapter-4" aria-labelledby="finance-services-title">
   <div className="finance-essay">
    <Label>{cmsText("FinancePage","c74e9aa1f51636f3","OUR FINANCE SERVICES")}</Label>
    <MotionHeading as="h2" id="finance-services-title">{cmsText("FinancePage","6f55e1510cb5d97c","Three ways we finance")}{' '}<em>{cmsText("FinancePage","6cf1e34381e59a97","stories.")}</em></MotionHeading>
    <MotionCopy>{cmsText("FinancePage","c470505f4aa824e1","Explore finance planning, co-production and international partnerships. Choose the service that fits your project’s current needs.")}</MotionCopy>
   </div>
   <div className="finance-service-rows">{services.map((service,index)=><article className="finance-service-row" id={service.id} key={service.id}>
    <figure className="finance-editorial-image"><StudioImage sizes="auto, (max-width:760px) 92vw, 34vw" mediaSlot={`FinancePage-service-${index+1}`} src={`/assets/stills/${serviceVisuals[index][0]}-960.webp`} alt={serviceVisuals[index][1]} loading="lazy" width="960" height="540"/></figure>
    <div>
     <h3>{service.title}</h3>
     <p className="finance-service-lead">{service.headline}</p>
     <p>{service.description}</p>
     <ul className="finance-inline-list" role="list">{service.highlights.map(highlight=><li key={highlight}>{highlight}</li>)}</ul>
     <TextLink href={service.href}>{service.action}</TextLink>
    </div>
   </article>)}</div>
  </section>

  <div className="finance-paper">
   <section className="finance-chapter finance-spread" id="finance-ready-pack" aria-labelledby="finance-pack-title">
    <div className="finance-essay">
     <Label>{cmsText("FinancePage","6f1488376ce5f114","Illustrative pack contents")}</Label>
     <MotionHeading as="h2" id="finance-pack-title">{cmsText("FinancePage","780d1bf1111a4ff1","Finance-ready pack")}</MotionHeading>
     <p><TextLink href="/finance/finance-structuring/">{cmsText("FinancePage","d66f084ca69cfc57","Built through Finance Structuring")}</TextLink></p>
    </div>
    <dl className="finance-pack-list">{pack.map(([title,line])=><div key={title}><dt>{title}</dt><dd>{line}</dd></div>)}</dl>
   </section>
  </div>

  <section className="finance-chapter" id="finance-chapter-5" aria-labelledby="finance-audiences-title">
   <Label>{cmsText("FinancePage","a6846855088516d7","TWO SIDES OF THE TABLE")}</Label>
   <MotionHeading as="h2" id="finance-audiences-title">{cmsText("FinancePage","3712866ca1fc7f71","Two sides of the table.")}{' '}<em>{cmsText("FinancePage","3f9f564e33a0e5d3","One clear plan between them.")}</em></MotionHeading>
   <div className="finance-audience-columns">
    <article id="for-creators" aria-labelledby="finance-creators-title">
     <Label>{cmsText("FinancePage","89ca5202bd516d1a","FOR CREATORS & PRODUCERS · RAISING FINANCE")}</Label>
     <h3 id="finance-creators-title">{cmsText("FinancePage","7bc73eee807825cf","You have the story.")}{' '}{cmsText("FinancePage","0479c1b3ca6b7664","We help you make the case.")}</h3>
     <ul className="finance-check-list" role="list">{creatorBenefits.map(line=><li key={line}><SiteIcon name="check" size={16} aria-hidden="true"/><span>{line}</span></li>)}</ul>
     <CTA href="/contact/?category=creative#project-brief">{cmsText("FinancePage","c6f4cb7e68b8533a","Start with your project")}</CTA>
    </article>
    <article id="for-financiers" aria-labelledby="finance-investors-title">
     <Label>{cmsText("FinancePage","65191246f0301f6c","FOR FINANCIERS & INVESTORS · LOOKING FOR PROJECTS")}</Label>
     <h3 id="finance-investors-title">{cmsText("FinancePage","39b70e5bb9299095","You have the capital.")}{' '}{cmsText("FinancePage","5d2e893f921d5f27","We bring projects with a plan.")}</h3>
     <ul className="finance-check-list" role="list">{financierBenefits.map(line=><li key={line}><SiteIcon name="check" size={16} aria-hidden="true"/><span>{line}</span></li>)}</ul>
     <CTA href="/partner-with-us/?category=financing#partnership-enquiry">{cmsText("FinancePage","67bebc1cd1670a3e","Talk to us about investing")}</CTA>
    </article>
   </div>
  </section>

  <div className="finance-paper">
   <section className="finance-chapter finance-roadmap" id="finance-chapter-6" aria-labelledby="finance-process-title">
    <Label>{cmsText("FinancePage","81720a5667dd43da","HOW IT WORKS")}</Label>
    <MotionHeading as="h2" id="finance-process-title">{cmsText("FinancePage","bd19e28779bb0600","From first conversation")}{' '}<em>{cmsText("FinancePage","b71b6e4dab4b1428","to first shoot day.")}</em></MotionHeading>
    <MotionCopy>{cmsText("FinancePage","6f7d51bb76b55613","Our production team carries the agreed finance plan into preparation and filming, tracking the budget, schedule and commitments made to partners.")}</MotionCopy>
    <ProcessRoadmap steps={steps} icons={['target','briefcase','partnership','film']}/>
   </section>
  </div>

  <section className="finance-chapter" id="finance-chapter-7" aria-label="Our finance principles">
   <dl className="finance-principle-list">{principles.map(([title,line])=><div key={title}><dt>{title}</dt><dd>{line}</dd></div>)}</dl>
  </section>

  <section className="finance-chapter finance-related-work" id="finance-chapter-8" aria-labelledby="finance-work-title">
   <MotionHeading as="h2" id="finance-work-title">{cmsText("FinancePage","6a6614cc9b1751e8","Related work.")}</MotionHeading>
   <TextLink href="/productions/">{cmsText("FinancePage","3a97545e05b0ad86","Explore productions")}</TextLink>
  </section>

  <section data-managed-faq className="standard-faq-simple" id="finance-chapter-9" aria-labelledby="finance-questions-title">
   <FaqPanel heading={<><Label>{cmsText("FinancePage","68c175702a78f980","QUESTIONS · STRAIGHT ANSWERS ABOUT MONEY")}</Label><MotionHeading as="h2" id="finance-questions-title">{cmsText("FinancePage","c305b5fa42687dcc","Straight answers")}{' '}<em>{cmsText("FinancePage","29b6564db179b503","about money.")}</em></MotionHeading></>}>
    <div className="standard-faq-list">{questions.map(([question,answer])=><details key={question}><summary>{question}<span aria-hidden="true"><SiteIcon name="chevron" size={16}/></span></summary><p>{answer}</p></details>)}</div>
   </FaqPanel>
  </section>

  <section className="finance-chapter finance-editorial-closing inner-closing" id="finance-chapter-10" aria-labelledby="finance-closing-title">
   <div className="finance-spread">
    <MotionHeading as="h2" id="finance-closing-title">{cmsText("FinancePage","e0ee9a67b3a9e8d1","Make the story")}{' '}<em>{cmsText("FinancePage","d42f451f48db2695","fundable.")}</em></MotionHeading>
    <div>
     <MotionCopy>{cmsText("FinancePage","903d20f1aec9c6ab","Raising finance or looking for projects, it starts with a conversation. We’ll show you what a clear plan looks like.")}</MotionCopy>
     <div className="finance-editorial-actions">
      <CTA href="#for-creators">{cmsText("FinancePage","2fa383e1f7267977","I’m raising finance")}</CTA>
      <TextLink href="#for-financiers">{cmsText("FinancePage","fd747ce2bef65c06","I’m looking to invest")}</TextLink>
     </div>
    </div>
   </div>
   <MotionCopy className="finance-disclosure">{cmsText("FinancePage","0472d6b4c0271280","Kemsor coordinates financing and co-production planning. It does not provide investment, legal or tax advice, and does not guarantee financing or returns.")}</MotionCopy>
  </section>
 </div></PageVisuals>;
}
