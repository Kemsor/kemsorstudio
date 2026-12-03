import FaqPanel from '../FaqPanel';
import {cmsText,cmsData} from '../siteContent';
import StudioImage from '../StudioImage';
import SiteIcon from '../SiteIcon';
import MotionHeading, { MotionCopy } from '../TextMotion';
import React from 'react';
import { ProduceProcessSteps } from '../ProduceProcess';
import EditorialPage from '../EditorialPage';
import { CTA, TextLink } from '../PageUI';
import './produce-page.css';
import './develop-refinement.css';
import './finance-page.css';
import './develop-page.css';

const services = cmsData(()=>([
  {id:'story-script', title:cmsText("DevelopPage","1667badd64004076","Story & Script Development"), headline:cmsText("DevelopPage","0184fcbb06bee0f2","Every draft closer to the screen."), body:cmsText("DevelopPage","2457d59353631d64","Structure, character and stakes, reviewed by people who understand the cost of filming."), highlights:[cmsText("DevelopPage","41d95f4e4484322b","Creative read and production read"),cmsText("DevelopPage","9ae74f89c946673a","Logline, synopsis and treatment"),cmsText("DevelopPage","44f15eaf7062f1b7","Notes that help the writer lead")], action:cmsText("DevelopPage","2bfcf818cdec8112","Explore Story & Script"), href:'/develop/story-script/'},
  {id:'packaging-talent', title:cmsText("DevelopPage","147e2fb505e5de9e","Packaging & Talent Attachment"), headline:cmsText("DevelopPage","c1c39743c7eb3741","Give financiers a reason to say yes."), body:cmsText("DevelopPage","be769c2c70cfe9fe","Director, cast approach, look and plan assembled into a project package."), highlights:[cmsText("DevelopPage","cd45b2fdb944c618","The full project package"),cmsText("DevelopPage","f273c36e7dd84e30","Honest attachment status"),cmsText("DevelopPage","b532d5b0b3145c39","Packages for financiers and platforms")], action:cmsText("DevelopPage","60af1fc6d8c04d18","Explore Packaging & Talent"), href:'/develop/packaging-talent/'},
  {id:'budgeting-scheduling', title:cmsText("DevelopPage","6349050606defbf1","Budgeting & Scheduling"), headline:cmsText("DevelopPage","ca196550fcf9e54e","The truth about what it takes."), body:cmsText("DevelopPage","ea1a4682e1f78796","Cost and time, estimated from the script."), highlights:[cmsText("DevelopPage","4243fdf4462fe9e0","Script breakdown"),cmsText("DevelopPage","abcf12ca3e2d40b9","Budget and shooting schedule"),cmsText("DevelopPage","6c1ee33aef1fe980","Scenario options and assumptions")], action:cmsText("DevelopPage","a7943494e777799a","Explore Budgeting & Scheduling"), href:'/develop/budgeting-scheduling/'},
]));
const costs = cmsData(()=>([
  [cmsText("DevelopPage","b8f2f80feca46252","In development"),cmsText("DevelopPage","a300cc93c1c65a01","A conversation and a rewrite")],
  [cmsText("DevelopPage","0c312109a1c03b04","In pre-production"),cmsText("DevelopPage","256e700a7cb06143","Re-planning budgets, schedules and bookings")],
  [cmsText("DevelopPage","b2368cbd825ebb8d","During the shoot"),cmsText("DevelopPage","b8d91404663c71e4","Lost days, overtime and pressure on everyone")],
  [cmsText("DevelopPage","7ecc09b2f86ad341","In post-production"),cmsText("DevelopPage","391b700a70ee2bc1","Reshoots or living with the compromise")],
]));
const checklist = cmsData(()=>([
  [cmsText("DevelopPage","9c4ebd07ae56f920","A clear logline and synopsis"),cmsText("DevelopPage","2f33095ee95b0fdd","The story in one line, and in one page")],
  [cmsText("DevelopPage","7b14d4844299f9a9","A script ready to share"),cmsText("DevelopPage","75192239f2260745","A draft that reads well and can be made")],
  [cmsText("DevelopPage","20ad5a8133954f2d","A project package"),cmsText("DevelopPage","83bde92c54c72703","Director, cast approach, look and plan")],
  [cmsText("DevelopPage","1fd5b4f37f017654","An honest budget"),cmsText("DevelopPage","d976b2a03250bef0","Grounded in production realities, with contingency")],
  [cmsText("DevelopPage","f09e655714bf4593","A realistic schedule"),cmsText("DevelopPage","7343b368e8b31c65","Built around story, cast and locations")],
  [cmsText("DevelopPage","91243d9961184f82","A clear next step"),cmsText("DevelopPage","7a905b9a910c85b8","Into 02 Finance or straight into 03 Produce")],
]));
const steps = cmsData(()=>([
  [cmsText("DevelopPage","0eb1bf243c24e9cc","Listen"),cmsText("DevelopPage","06bf94ecd635d60e","We start with what the story needs to be and who it is for.")],
  [cmsText("DevelopPage","419eea6cdab98415","Shape"),cmsText("DevelopPage","bd8a61c4fe6cfa4a","Story and script developed with the writer in the lead.")],
  [cmsText("DevelopPage","9d34eb5af6bcc655","Package"),cmsText("DevelopPage","362dc8db737f9b1a","The right people and the right look attached to the project.")],
  [cmsText("DevelopPage","1fb3bf1bf90f114a","Plan"),cmsText("DevelopPage","f7d35e8497d67660","Budget and schedule built from the script up.")],
  [cmsText("DevelopPage","f909491402fa2ce9","Hand on"),cmsText("DevelopPage","b35af60382c86295","Into Finance or Production with the same team.")],
]));
const audiences = cmsData(()=>([
  [cmsText("DevelopPage","fb5e4b21b025784f","Writers with a script or an idea worth developing"), 'script'],
  [cmsText("DevelopPage","f5d745415ad2dd16","Directors building a project around their vision"), 'video'],
  [cmsText("DevelopPage","e07c8fcbe3c9dee4","Producers getting a project ready to pitch"), 'film'],
  [cmsText("DevelopPage","c2edcb9ee2e891a4","Platforms and studios developing projects with a production partner"), 'streaming'],
]));
const questions = cmsData(()=>([
  [cmsText("DevelopPage","221e531df0fa3045","Do I need a finished script?"),cmsText("DevelopPage","3d333e14800fc6aa","No. An idea, a treatment or an early draft is enough to start a conversation.")],
  [cmsText("DevelopPage","c0219b10599d8936","Which service do I start with?"),<>{cmsText("DevelopPage","bce05186f0e22f33","Still shaping the story? ")}<a href="/develop/story-script/">{cmsText("DevelopPage","bd08e03a43ce47c5","Story & Script Development")}</a>{cmsText("DevelopPage","5cfe6ac72c7d3067",". Script ready, need people and a pitch? ")}<a href="/develop/packaging-talent/">{cmsText("DevelopPage","fde131d844292b66","Packaging & Talent Attachment")}</a>{cmsText("DevelopPage","b1b896647393469c",". Need to know what it costs? ")}<a href="/develop/budgeting-scheduling/">{cmsText("DevelopPage","6d23b59b85f2e169","Budgeting & Scheduling")}</a>.</>],
  [cmsText("DevelopPage","75ba8c7447d65b40","How do I share my work safely?"),<>{cmsText("DevelopPage","ecb2030e7887532a","Send it through ")}<a href="/filmdesk/">{cmsText("DevelopPage","e72a49b3e32c3d4a","FilmDesk")}</a>{cmsText("DevelopPage","ddc1ad78ebbfb093",", where terms are accepted before any submission is reviewed.")}</>],
  [cmsText("DevelopPage","deacb6b5e36fb32d","What happens after development?"),<>{cmsText("DevelopPage","d77ce1e4a29b1825","Projects move into ")}<a href="/finance/">{cmsText("DevelopPage","c221da928cf9537b","02 Finance")}</a>{cmsText("DevelopPage","f0d6732236fc0c2a"," to secure funding, or straight into ")}<a href="/produce/">{cmsText("DevelopPage","42bb256a267e6dcc","03 Produce")}</a>{cmsText("DevelopPage","f8ffaf3e63f04b14"," with the same Kemsor team.")}</>],
]));
function Label({children}) {return <div className="produce-label"><span>{children}</span></div>;}
Label.displayName = 'EditorialLabel';

// Public copy from Kemsor_Develop_00_Develop_Overview_Content.docx.pdf.
export default function DevelopPage() {
  return <EditorialPage page="develop"><div className="produce-hub develop-page">
    <nav className="produce-breadcrumb" aria-label="Breadcrumb"><a href="/">{cmsText("DevelopPage","c9d08abe0a9fea77","Kemsor Studios")}</a><span aria-hidden="true">/</span><a href="/capabilities/">{cmsText("DevelopPage","0700d61481e14846","Capabilities")}</a><span aria-hidden="true">/</span><span aria-current="page">{cmsText("DevelopPage","1f6ebfa8dc4c0cf3","Develop")}</span></nav>
    <section className="inner-hero produce-hero" aria-labelledby="develop-title"><figure className="produce-hero-image" aria-hidden="true"><StudioImage mediaSlot="DevelopPage-1" src="/assets/stills/development-packaging-1600.webp" srcSet={[640,960,1600].map(w=>`/assets/stills/development-packaging-${w}.webp ${w}w`).join(', ')} sizes="100vw" alt="" fetchPriority="high" decoding="async"/></figure><div className="produce-hero-content"><p className="produce-kicker">{cmsText("DevelopPage","4e5091723f110f31","01 · DEVELOP")}</p><MotionHeading as="h1" id="develop-title">{cmsText("DevelopPage","aa78330450c88199","Develop.")}<span>{cmsText("DevelopPage","1276cdf2550be79a","Make it ready before it’s made.")}</span></MotionHeading><MotionCopy>{cmsText("DevelopPage","121c63fbd97b5e79","Kemsor helps shape the story, attach the right people, and budget and schedule the project so it’s ready to pitch, finance and make.")}</MotionCopy><div className="produce-actions"><CTA href="/filmdesk/">{cmsText("DevelopPage","d512a0f3f08cd9ab","Bring us your story")}</CTA><TextLink href="#ready-checklist">{cmsText("DevelopPage","de7f1b82d7edf296","See what “ready” looks like")}</TextLink></div></div><div className="editorial-hero-graphic develop-journey" aria-label="Development Journey example"><p className="develop-journey-label">{cmsText("DevelopPage","9ac27a33d130fde3","YOUR PROJECT · ILLUSTRATIVE JOURNEY")}</p><ol>{[[cmsText("DevelopPage","5bc2e5e96ff7cbcc","Idea"),cmsText("DevelopPage","77354630e426793b","Done")],[cmsText("DevelopPage","0591c548e5d06383","Story"),cmsText("DevelopPage","78215ebadb3856eb","Done")],[cmsText("DevelopPage","c1ab9fbcbef1ea07","Script"),cmsText("DevelopPage","75604207a26fbc4f","In progress")],[cmsText("DevelopPage","ffef1dba9b162165","Package"),cmsText("DevelopPage","bbf83f4742e941a6","Next")],[cmsText("DevelopPage","d6a7b1f37bb9c567","Plan"),cmsText("DevelopPage","7721b1fbe4b45146","Next")]].map(([title,status],i)=><li key={title} data-status={status}><strong>{title}</strong><small>{status}</small></li>)}</ol></div></section>

    <nav className="finance-subnav" aria-label="Development services"><span>{cmsText("DevelopPage","607ab5983a166cc3","01 · DEVELOP")}</span><a href="/develop/" aria-current="page">{cmsText("DevelopPage","a6d6027cc27bb5d7","Overview")}</a><a href="/develop/story-script/">{cmsText("DevelopPage","051211cc2c79066e","Story & Script")}</a><a href="/develop/packaging-talent/">{cmsText("DevelopPage","ffa4e5a657e4708c","Packaging & Talent")}</a><a href="/develop/budgeting-scheduling/">{cmsText("DevelopPage","2c922efdfec69cc2","Budgeting & Scheduling")}</a></nav>

    <section className="produce-section" id="cost-of-change" aria-labelledby="cost-title"><Label>{cmsText("DevelopPage","9b7abd47f32334de","WHY DEVELOPMENT DECIDES EVERYTHING · THE COST OF CHANGE")}</Label><MotionHeading as="h2" id="cost-title">{cmsText("DevelopPage","7f9717cfcacdaeb2","A change on the page costs a conversation.")}<br/><em>{cmsText("DevelopPage","3ade8b347c6b6def","A change on set can affect the schedule.")}</em></MotionHeading><MotionCopy className="develop-intro">{cmsText("DevelopPage","6ea85f6e86da181a","Development gives you time to identify and fix problems before money and people are committed. That’s why we put the work in here.")}</MotionCopy><div className="develop-costs"><div className="develop-cost-head" aria-hidden="true"><span>{cmsText("DevelopPage","d4fb6bcc6f2715c6","WHEN THE PROBLEM IS FOUND")}</span><span>{cmsText("DevelopPage","4898502357b57792","WHAT FIXING IT COSTS")}</span></div>{costs.map(([when,cost],i)=><article key={when}><h3>{when}</h3><p><span className="develop-mobile-label">{cmsText("DevelopPage","002c9d2729ddc579","WHAT FIXING IT COSTS")}</span>{cost}</p></article>)}</div></section>

    <section className="produce-section" id="development-services" aria-labelledby="services-title"><Label>{cmsText("DevelopPage","0d95173e2c13bf04","OUR DEVELOPMENT SERVICES · THREE STEPS TO READY")}</Label><MotionHeading as="h2" id="services-title">{cmsText("DevelopPage","effc61d8cc50b1b1","Three services.")}<br/><em>{cmsText("DevelopPage","18d7e8adb933d8f7","One project, ready to move.")}</em></MotionHeading><MotionCopy className="develop-intro">{cmsText("DevelopPage","e75fc10912765279","Use one, or all three. Scope is shaped to the project, never imposed as a fixed package.")}</MotionCopy><div className="finance-service-grid develop-service-grid">{services.map((service,i)=><article className="finance-service-card" id={service.id} key={service.id}><p className="finance-service-name">{service.title}</p><h3>{service.headline}</h3><p>{service.body}</p><ul className="develop-service-highlights" role="list">{service.highlights.map(line=><li key={line}><SiteIcon name="check" size={16}/><span>{line}</span></li>)}</ul><TextLink href={service.href || "/contact/?category=creative#project-brief"}>{service.action}</TextLink></article>)}</div></section>

    <section className="produce-section" id="ready-checklist" aria-labelledby="ready-title"><Label>{cmsText("DevelopPage","7ed4c26c1939c6af","WHAT “READY” LOOKS LIKE · THE DEVELOP EXIT CHECKLIST")}</Label><MotionHeading as="h2" id="ready-title">{cmsText("DevelopPage","873b521c122d216c","When development is done,")}<br/><em>{cmsText("DevelopPage","8b4c86a5709aa101","you’ll have all of this.")}</em></MotionHeading><MotionCopy className="develop-intro">{cmsText("DevelopPage","1c1d58115bf9d505","Development should leave you with a script, project package, budget and schedule that a financier, platform or partner can assess.")}</MotionCopy><dl data-independent className="line-production-deliverables studio-ledger studio-ledger-pairs">{checklist.map(([title,body])=><div key={title}><dt>{title}</dt><dd>{body}</dd></div>)}</dl><div className="develop-next"><CTA href="/finance/">{cmsText("DevelopPage","c7420fa200b68ec2","Next: 02 Finance")}</CTA></div></section>

    <section className="produce-section produce-stage-timeline" id="how-it-works" aria-labelledby="process-title"><Label>{cmsText("DevelopPage","7bc8c086ee2a8ed4","HOW IT WORKS · FROM IDEA TO READY")}</Label><MotionHeading as="h2" id="process-title">{cmsText("DevelopPage","dc4d741aa61f4c80","From idea")}<br/><em>{cmsText("DevelopPage","80d29fd4eacfe9b1","to ready.")}</em></MotionHeading><ProduceProcessSteps steps={steps} showNumbers={false}/></section>

    <section className="produce-section" id="who-its-for" aria-labelledby="audiences-title"><div><Label>{cmsText("DevelopPage","f186d7c181597cb7","WHO IT’S FOR · FINISHED SCRIPT OR EARLY IDEA")}</Label><MotionHeading as="h2" id="audiences-title">{cmsText("DevelopPage","ee4174e674f0459b","Who it’s for.")}<br/><em>{cmsText("DevelopPage","e965378f6150a2fb","Any stage, any format.")}</em></MotionHeading></div>
      <ul className="develop-audience-roles" role="list">
        {audiences.map(([line, icon]) => <li key={line}><strong>{line}</strong><SiteIcon name={icon} size={32}/></li>)}
      </ul>
    </section>

    {/* No approved project title, format, year or development credits supplied. */}
    <section className="produce-section produce-work" id="related-work" aria-labelledby="work-title"><Label>{cmsText("DevelopPage","3ffea5d877439733","RELATED WORK")}</Label><div><MotionHeading as="h2" id="work-title">{cmsText("DevelopPage","32d481e96fb44f68","Related work.")}</MotionHeading><TextLink href="/productions/">{cmsText("DevelopPage","b2f3743b740ecc1b","Explore productions")}</TextLink></div></section>

    <section data-managed-faq className="standard-faq-simple" id="questions" aria-labelledby="questions-title"><FaqPanel heading={<> <div><Label>{cmsText("DevelopPage","73c4f234cf7ce125","QUESTIONS · BEFORE YOU SEND YOUR STORY")}</Label><MotionHeading as="h2" id="questions-title">{cmsText("DevelopPage","22af3a38e9507e1a","Questions,")}<br/><em>{cmsText("DevelopPage","06dd950f674d7b9a","answered.")}</em></MotionHeading></div> </>}> <div className="standard-faq-list">{questions.map(([q,a])=><details key={q}><summary>{q}<span aria-hidden="true"><SiteIcon name="chevron" size={16} /></span></summary><p>{a}</p></details>)}</div> </FaqPanel></section>

    <section className="produce-section produce-closing finance-closing inner-closing" id="bring-your-story" aria-labelledby="closing-title"><Label>{cmsText("DevelopPage","3d900784f782d48c","01 · DEVELOP")}</Label><div><MotionHeading as="h2" id="closing-title">{cmsText("DevelopPage","0d1abe807a826090","Bring us the story")}<br/><em>{cmsText("DevelopPage","5df96fabf07f0cd4","at its earliest.")}</em></MotionHeading><div><MotionCopy>{cmsText("DevelopPage","b531a25f8451a1d7","Early development gives the team time to review options before production commitments. Share your idea, treatment or draft to start the conversation.")}</MotionCopy><div className="produce-actions"><CTA href="/contact/?category=creative#project-brief">{cmsText("DevelopPage","3eeecbe6375015cc","Bring us your story")}</CTA><TextLink href="/filmdesk/">{cmsText("DevelopPage","210987e4350f0d88","FilmDesk")}</TextLink></div></div></div></section>
  </div></EditorialPage>;
}
