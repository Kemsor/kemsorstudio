import FaqPanel from '../FaqPanel';
import {cmsText,cmsData,getSiteModule} from '../siteContent';
import {useCms} from '../CmsContent';
import budgetingEditor from '../../../backend/public/budgeting-editor-sections.json';
import StudioImage from '../StudioImage';
import SiteIcon from '../SiteIcon';
import MotionHeading, { MotionCopy } from '../TextMotion';
import React from 'react';
import PageVisuals from '../VisualChapters';
import SectionSubmenu from '../SectionSubmenu';
import { CTA, TextLink } from '../PageUI';
import './budgeting-scheduling.css';

const tags = cmsData(()=>([cmsText("BudgetingSchedulingPage","1e2e869fbf931171","Cast"),cmsText("BudgetingSchedulingPage","3e954ccb3a73f750","Extras"),cmsText("BudgetingSchedulingPage","620df869bd0ff00f","Locations"),cmsText("BudgetingSchedulingPage","43df8850f130b3ab","Day / Night"),cmsText("BudgetingSchedulingPage","0a7f2dc3407daca6","Interior / Exterior"),cmsText("BudgetingSchedulingPage","88a74f4bfe5fc410","Props"),cmsText("BudgetingSchedulingPage","cc86862eb72dc0e8","Costume & make-up"),cmsText("BudgetingSchedulingPage","1d2b70f45233eee7","Vehicles"),cmsText("BudgetingSchedulingPage","bfd871ddbe007953","Stunts"),cmsText("BudgetingSchedulingPage","b19672c4a125b136","VFX"),cmsText("BudgetingSchedulingPage","177452939aad7dfe","Special equipment"),cmsText("BudgetingSchedulingPage","25663c17518a5235","Animals")]));
const budget = cmsData(()=>([
  [cmsText("BudgetingSchedulingPage","e71d98c50c1591d2","Above-the-line"),cmsText("BudgetingSchedulingPage","ab123eb81ea8a9cc","Story rights, writers, director, producers and key cast")],
  [cmsText("BudgetingSchedulingPage","f349fc0c58453dfb","Production (below-the-line)"),cmsText("BudgetingSchedulingPage","39135ae0b2fd9864","Crew, equipment, locations, art, costume, transport and unit costs")],
  [cmsText("BudgetingSchedulingPage","50f56e7e61d99e80","Post-production"),cmsText("BudgetingSchedulingPage","80b1e375db9766d2","Edit, sound, colour, VFX and deliverables")],
  [cmsText("BudgetingSchedulingPage","2d9cc789fbbc059f","Other costs"),cmsText("BudgetingSchedulingPage","df3e4a46c6cb0ec2","Insurance, legal and other production overheads")],
  [cmsText("BudgetingSchedulingPage","c45a699015b82668","Contingency"),cmsText("BudgetingSchedulingPage","322eb2f6c60a57e9","Protection for the changes every production meets")],
]));
const optimises = cmsData(()=>([cmsText("BudgetingSchedulingPage","cfd50ed63d8b1be2","Fewer company moves"),cmsText("BudgetingSchedulingPage","9b25a2dc6b47b1e6","Cast days used efficiently"),cmsText("BudgetingSchedulingPage","5c369c853b8d18a0","Day and night work grouped"),cmsText("BudgetingSchedulingPage","0212d7b2594fbee8","Weather and light planned for")]));
const scenarios = cmsData(()=>([
  [cmsText("BudgetingSchedulingPage","657527930e868be8","A"),cmsText("BudgetingSchedulingPage","a21c18ac5eda70c6","Full vision"),cmsText("BudgetingSchedulingPage","e415d37993840f33","The story as written, with everything it asks for.")],
  [cmsText("BudgetingSchedulingPage","1414730c7061366c","B"),cmsText("BudgetingSchedulingPage","339e8099978b71a4","Efficient"),cmsText("BudgetingSchedulingPage","c966492d45f09a3e","Savings through fewer locations and tighter days, with the story intact.")],
  [cmsText("BudgetingSchedulingPage","5d21cca734599bf3","C"),cmsText("BudgetingSchedulingPage","9ecaa1d9fd7073e7","Essential"),cmsText("BudgetingSchedulingPage","a8da6e4312ca40aa","The leanest version that still tells the story well.")],
]));
const deliverables = cmsData(()=>([
  cmsText("BudgetingSchedulingPage","883fc59262af3ae8","Scene-by-scene script breakdown"),
  cmsText("BudgetingSchedulingPage","166910e4d358e387","Budget top sheet and detailed budget"),
  cmsText("BudgetingSchedulingPage","5433d76fab0ccab9","Shooting schedule and stripboard"),
  cmsText("BudgetingSchedulingPage","2b6a72a00a5d35ea","Scenario options with trade-offs explained"),
  cmsText("BudgetingSchedulingPage","51091942056ef3b9","An assumptions log showing what every number depends on"),
]));
const questions = cmsData(()=>([
  [cmsText("BudgetingSchedulingPage","d5d5b2524908a4ef","How accurate is a development budget?"),cmsText("BudgetingSchedulingPage","1811218b4b3e6db0","As accurate as the script and assumptions behind it. We log every assumption and update the budget as the project firms up.")],
  [cmsText("BudgetingSchedulingPage","36b69aa88219800d","Can you budget from a treatment?"),cmsText("BudgetingSchedulingPage","5177befafe4cecfe","Yes, as an early estimate range. A detailed budget needs a script.")],
  [cmsText("BudgetingSchedulingPage","7125122343ae7fad","Is the budget used once production starts?"),<>{cmsText("BudgetingSchedulingPage","0aae2f3579110b72","Yes. It becomes the baseline that ")}<a href="/produce/line-production/">{cmsText("BudgetingSchedulingPage","921a2e00a2e499b5","Line Production")}</a>{cmsText("BudgetingSchedulingPage","318348890a3576f0"," manages against.")}</>],
  [cmsText("BudgetingSchedulingPage","4373c7095bea0205","Can you re-budget an existing budget?"),cmsText("BudgetingSchedulingPage","31aa088c7bc8842e","Yes. We review it against the script and production realities, and show you where it holds and where it doesn’t.")],
]));
function Label({children}){return <p className="budget-label">{children}</p>}

const sampleScenes=cmsData(()=>[
 ['01',cmsText("BudgetingSchedulingPage","bbe00b0c551957c6","INT."),cmsText("BudgetingSchedulingPage","967a863a45aa3912","DAY")],
 ['02',cmsText("BudgetingSchedulingPage","a57ef016ce9e7222","EXT."),cmsText("BudgetingSchedulingPage","209515718553fd85","DAY")],
 ['03',cmsText("BudgetingSchedulingPage","6b70c8a33d2d6ff9","EXT."),cmsText("BudgetingSchedulingPage","6fbb3d29677d3568","NIGHT")],
]);

function Stripboard(){
 return <figure className="budget-stripboard">
  <figcaption>{cmsText("BudgetingSchedulingPage","dd883303f90cec7e","STRIPBOARD · ILLUSTRATIVE")}</figcaption>
  <p>{cmsText("BudgetingSchedulingPage","92b9c7b370106314","DAY 1")}</p>
  <ol role="list">{sampleScenes.map(([scene,place,time],index)=><li key={scene} className={index===2?'budget-scene-night':undefined}>
   <strong>{cmsText("BudgetingSchedulingPage","e9933769118a9a12","SC. ")}{scene}</strong><span>{place}</span><span>{time}</span>
  </li>)}</ol>
 </figure>;
}

export default function BudgetingSchedulingPage(){
 useCms();
 const overrides=getSiteModule('copy:BudgetingSchedulingPage',{});
 const enabled=id=>Object.hasOwn(budgetingEditor.sections,id)&&overrides[`sections.${id}.enabled`]!==false;
 return <PageVisuals page="budgeting-scheduling"><div className="budget-editorial">
  <nav aria-label="Breadcrumb">
   <a href="/">{cmsText("BudgetingSchedulingPage","7fc56cef2db71059","Kemsor Studios")}</a><span aria-hidden="true">/</span>
   <a href="/develop/">{cmsText("BudgetingSchedulingPage","c6394c806477dd7c","Develop")}</a><span aria-hidden="true">/</span>
   <span aria-current="page">{cmsText("BudgetingSchedulingPage","2a190515d87a2b82","Budgeting & Scheduling")}</span>
  </nav>
  <section className="inner-hero" aria-labelledby="budgeting-title">
   <StudioImage mediaSlot="BudgetingSchedulingPage-1" src="/assets/services/planning-1600.webp" srcSet={[640,960,1600].map(w=>`/assets/services/planning-${w}.webp ${w}w`).join(', ')} sizes="100vw" alt="" fetchPriority="high" decoding="async"/>
   <MotionHeading as="h1" id="budgeting-title">{cmsText("BudgetingSchedulingPage","f4af5d1d710b1d01","Budgeting & Scheduling.")}<span>{cmsText("BudgetingSchedulingPage","b8a82e4daeeae847","The truth about what it takes.")}</span></MotionHeading>
   <MotionCopy>{cmsText("BudgetingSchedulingPage","abfa40c9ecef3116","Before anyone commits money, you need two reliable figures: what the project costs and how long it takes to make. We build both from the script and the practical requirements of production.")}</MotionCopy>
  </section>
  <SectionSubmenu section="develop" page="budgeting-scheduling"/>

  {enabled('script-breakdown')&&<div className="budget-paper">
   <section className="budget-chapter budget-spread" id="script-breakdown" aria-labelledby="breakdown-title">
    <div className="budget-copy">
     <Label>{cmsText("BudgetingSchedulingPage","ffb98d283f86d7b9","IT STARTS WITH A BREAKDOWN · EVERY SCENE, EVERY NEED")}</Label>
     <MotionHeading as="h2" id="breakdown-title">{cmsText("BudgetingSchedulingPage","088cfbacc807000e","Every number starts")}{' '}<em>{cmsText("BudgetingSchedulingPage","1a480bcacf3e509e","with a scene.")}</em></MotionHeading>
     <MotionCopy>{cmsText("BudgetingSchedulingPage","9101f6503d6c5e56","We break the script down scene by scene and list what each one needs. The breakdown gives the budget a clear basis and helps us check that nothing has been missed.")}</MotionCopy>
     <div className="budget-actions">
      <CTA href="/filmdesk/">{cmsText("BudgetingSchedulingPage","c12f55d0aa5bcfb5","Budget my project")}</CTA>
      {enabled('deliverables')&&<TextLink href="#deliverables">{cmsText("BudgetingSchedulingPage","e29e45b101e9464a","See the deliverables")}</TextLink>}
     </div>
    </div>
    <figure className="budget-scene">
     <figcaption>{cmsText("BudgetingSchedulingPage","33b5efeb6aba5cb9","EXAMPLE SCENE")}</figcaption>
     <h3>{cmsText("BudgetingSchedulingPage","3bcd7cf7e7a04ac5","SC. # / EXT. LOCATION / NIGHT")}</h3>
     <ul role="list">{tags.map(tag=><li key={tag}>{tag}</li>)}</ul>
     <p>{cmsText("BudgetingSchedulingPage","e3322622a81d5362","Every tag becomes a line in the budget and a constraint in the schedule.")}</p>
    </figure>
   </section>
  </div>}

  {enabled('the-budget')&&<section className="budget-chapter budget-spread budget-spread-top" id="the-budget" aria-labelledby="budget-title">
   <div className="budget-copy">
    <Label>{cmsText("BudgetingSchedulingPage","1eac2e1ce780594e","THE BUDGET · TOP TO BOTTOM")}</Label>
    <MotionHeading as="h2" id="budget-title">{cmsText("BudgetingSchedulingPage","7f6045b8af131207","A budget you can read")}{' '}<em>{cmsText("BudgetingSchedulingPage","602a40ee55027ec6","from top to bottom.")}</em></MotionHeading>
    <MotionCopy>{cmsText("BudgetingSchedulingPage","39458b9bcd4d3f80","Presented with a top sheet for the big picture and supporting detail for each line, in the format financiers and producers expect.")}</MotionCopy>
   </div>
   <dl className="budget-top-sheet">{budget.map(([title,body])=><div key={title}><dt>{title}</dt><dd>{body}</dd></div>)}</dl>
  </section>}

  {enabled('the-schedule')&&<div className="budget-paper">
   <section className="budget-chapter" id="the-schedule" aria-labelledby="schedule-title">
    <div className="budget-spread">
     <div className="budget-copy">
      <Label>{cmsText("BudgetingSchedulingPage","e3c586edee00cb40","THE SCHEDULE · BUILT FOR THE SHOOT")}</Label>
      <MotionHeading as="h2" id="schedule-title">{cmsText("BudgetingSchedulingPage","3b747454392c3c98","A good schedule saves money.")}{' '}<em>{cmsText("BudgetingSchedulingPage","529113126eea2ebe","A bad one spends it.")}</em></MotionHeading>
      <MotionCopy>{cmsText("BudgetingSchedulingPage","1429bd5d00055226","We build the shooting schedule from the breakdown, grouping scenes by location, cast availability, day and night. This reduces travel between setups and makes better use of each shoot day.")}</MotionCopy>
      <MotionCopy>{cmsText("BudgetingSchedulingPage","7e8674f356c0c595","The schedule and the budget are built together. Change one, and you see the effect on the other.")}</MotionCopy>
     </div>
     <Stripboard/>
    </div>
    <div className="budget-schedule-benefits">
     <h3>{cmsText("BudgetingSchedulingPage","8c28d62e14e0c1f7","What the schedule optimises")}</h3>
     <ul className="budget-checklist" role="list">{optimises.map(line=><li key={line}><SiteIcon name="check" size={16} aria-hidden="true"/><span>{line}</span></li>)}</ul>
    </div>
   </section>
  </div>}

  {enabled('scenario-budgets')&&<section className="budget-chapter" id="scenario-budgets" aria-labelledby="scenarios-title">
   <div className="budget-copy">
    <Label>{cmsText("BudgetingSchedulingPage","9716497f2e94d5a1","OPTIONS, NOT ULTIMATUMS · SCENARIO BUDGETS")}</Label>
    <MotionHeading as="h2" id="scenarios-title">{cmsText("BudgetingSchedulingPage","ec7bef1869efaedf","Options,")}{' '}<em>{cmsText("BudgetingSchedulingPage","9c0c43bee4c54955","not ultimatums.")}</em></MotionHeading>
    <MotionCopy>{cmsText("BudgetingSchedulingPage","b9e9c27d4168d3b8","When money is tight, the answer isn’t a single number. We show you scenarios and exactly what each one changes on screen, so producers make the call with eyes open.")}</MotionCopy>
   </div>
   <ol className="budget-options" role="list">{scenarios.map(([letter,title,description])=><li key={letter}>
    <span className="budget-option-letter"><small>{cmsText("BudgetingSchedulingPage","34c95236ecc05182","SCENARIO ")} </small>{letter}</span><h3>{title}</h3><p>{description}</p>
   </li>)}</ol>
  </section>}

  {enabled('deliverables')&&<div className="budget-paper">
   <section className="budget-chapter budget-spread" id="deliverables" aria-labelledby="deliverables-title">
    <div className="budget-copy">
     <Label>{cmsText("BudgetingSchedulingPage","f5cee9eba8efe5e6","WHAT YOU RECEIVE · DELIVERABLES")}</Label>
     <MotionHeading as="h2" id="deliverables-title">{cmsText("BudgetingSchedulingPage","da40c9250e04050c","What you receive.")}{' '}<em>{cmsText("BudgetingSchedulingPage","cfbbb04ed255dd53","Ready for financiers.")}</em></MotionHeading>
     <ul className="budget-checklist budget-handoff-list" role="list">{deliverables.map(line=><li key={line}><SiteIcon name="check" size={16} aria-hidden="true"/><span>{line}</span></li>)}</ul>
     <MotionCopy>{cmsText("BudgetingSchedulingPage","5fff83dfe779c660","Feeds directly into ")}<a href="/finance/finance-structuring/">{cmsText("BudgetingSchedulingPage","b37f89f2754528c1","Finance Structuring")}</a>{cmsText("BudgetingSchedulingPage","06a53fc78cbb0443"," and ")}<a href="/produce/line-production/">{cmsText("BudgetingSchedulingPage","fb284831d5add5b3","Line Production")}</a>.</MotionCopy>
    </div>
    <figure className="budget-handoff-photo"><StudioImage src="/assets/budgeting-scheduling/box-camera-and-prints-960.webp" alt="" loading="lazy" sizes="auto, (max-width:760px) 92vw, 45vw"/></figure>
   </section>
  </div>}

  {enabled('related-work')&&<section className="budget-chapter budget-related-work" id="related-work" aria-labelledby="work-title">
   <MotionHeading as="h2" id="work-title">{cmsText("BudgetingSchedulingPage","d7df1b8f443e3f54","Related work.")}</MotionHeading>
   <TextLink href="/productions/">{cmsText("BudgetingSchedulingPage","423541567ca14d41","Explore productions")}</TextLink>
  </section>}

  {enabled('questions')&&<section data-managed-faq className="standard-faq-simple" id="questions" aria-labelledby="questions-title">
   <FaqPanel heading={<><Label>{cmsText("BudgetingSchedulingPage","a7d6f37c4446acb1","QUESTIONS · ABOUT THE NUMBERS")}</Label><MotionHeading as="h2" id="questions-title">{cmsText("BudgetingSchedulingPage","c7bfffb01dd2946c","Questions")}{' '}<em>{cmsText("BudgetingSchedulingPage","0c4df4d7ffe07728","about the numbers.")}</em></MotionHeading></>}>
    <div className="standard-faq-list">{questions.map(([q,a])=><details key={q}><summary>{q}<span aria-hidden="true"><SiteIcon name="chevron" size={16}/></span></summary><p>{a}</p></details>)}</div>
   </FaqPanel>
  </section>}

  {enabled('budget-your-project')&&<section className="budget-chapter budget-spread budget-closing inner-closing" id="budget-your-project" aria-labelledby="closing-title">
   <MotionHeading as="h2" id="closing-title">{cmsText("BudgetingSchedulingPage","439038bb29f47d72","Know what it takes")}{' '}<em>{cmsText("BudgetingSchedulingPage","e99aa454518b4134","before you commit.")}</em></MotionHeading>
   <div>
    <MotionCopy>{cmsText("BudgetingSchedulingPage","4ec7b098bccdcc27","Send us the script. We’ll show you what it costs, how long it takes, and what your options are.")}</MotionCopy>
    <div className="budget-actions"><CTA href="/filmdesk/">{cmsText("BudgetingSchedulingPage","0616500047425427","Budget my project")}</CTA><TextLink href="/finance/finance-structuring/">{cmsText("BudgetingSchedulingPage","826bca2d84695a5d","Explore Finance Structuring")}</TextLink></div>
   </div>
  </section>}
 </div></PageVisuals>;
}
