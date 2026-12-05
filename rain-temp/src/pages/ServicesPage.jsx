import React, {useEffect, useRef, useState} from 'react';
import {ArrowDown, ArrowUpRight, ChevronLeft, ChevronRight, Pause, Play, Plus} from 'lucide-react';
import {cmsText,cmsData,getSiteModule} from '../siteContent';
import StudioImage from '../StudioImage';
import ProduceProcess from '../ProduceProcess';
import './services-page.css';

const chapters = cmsData(()=>([
  {
    id: 'development',
    label: cmsText("ServicesPage","887971590efa851b","DEVELOPMENT & PACKAGING"),
    image: 'camera-detail',
    alt: cmsText("ServicesPage","6b9acc3a4613dd1c","A close view of professional cinema camera equipment"),
    description: cmsText("ServicesPage","a4e0d31f7886f5c2","Development brings the story, script, collaborators and production approach together. Start with the material you have and the decisions still to be made."),
    details: [
      [cmsText("ServicesPage","ed3995abc38fe437","Story & script development"), cmsText("ServicesPage","7ebbfe5f8798018e","Shape the concept, treatment and screenplay around a clear creative direction. Share the format, language, intended audience and any references that explain the world of the story.")],
      [cmsText("ServicesPage","ba97541e184481b9","Packaging & talent attachment"), cmsText("ServicesPage","a1d52d06682ec233","Bring the project materials and attached collaborators into one picture. Identify the creative roles, talent conversations and production support you want to discuss.")],
    ],
    link: [cmsText("ServicesPage","f02466e428559726","Explore Develop"), '/develop/'],
  },
  {
    id: 'capability-financing',
    label: cmsText("ServicesPage","895b024dcf568718","FINANCING & CO-PRODUCTION"),
    image: 'financing',
    alt: cmsText("ServicesPage","4926076446edb64b","Film collaborators studying a screenplay and storyboards in a production office"),
    description: cmsText("ServicesPage","8106e8e880d200e2","The project package, production approach and funding conversations need to work together. Outline the current stage and the partnerships you want to explore."),
    details: [
      [cmsText("ServicesPage","acc0612d929079e5","Film financing & investment"), cmsText("ServicesPage","fba532bebd835d92","Structure funding conversations and investment coordination around the project’s scope, package and production requirements.")],
      [cmsText("ServicesPage","0a4a683cc3404016","Co-production"), cmsText("ServicesPage","71e60cea421d68bd","Bring attached partners, the proposed collaboration and the production responsibilities into the same conversation. Define the support needed across teams and locations.")],
    ],
    link: [cmsText("ServicesPage","c2c4b8b45f247ef5","Explore international co-productions"), '/finance/international-co-productions/'],
  },
  {
    id: 'capability-planning',
    label: cmsText("ServicesPage","dcb3720326e1bd5a","LOCATIONS, BUDGETS & SCHEDULES"),
    image: 'planning',
    alt: cmsText("ServicesPage","a635adf89ac68b35","Production collaborators reviewing a shoot plan in a historic courtyard"),
    description: cmsText("ServicesPage","90075e402693737a","Pre-production turns the creative brief into a working plan. Locations, timing, people and logistics all need a place in it."),
    details: [
      [cmsText("ServicesPage","1b30fe2401d453c5","Budgeting & scheduling"), cmsText("ServicesPage","4ccc2a4653232d73","Connect the production scope, script breakdown and availability to the budget and schedule. Bring dependencies and decisions into the plan before the shoot begins.")],
      [cmsText("ServicesPage","f5041c954a120e08","Production management"), cmsText("ServicesPage","5b2c6a049f1a193f","Keep schedules, budgets, people and decisions aligned. Agree on how updates reach the collaborators who need the current plan.")],
      [cmsText("ServicesPage","62b418a24d27fe75","Location & logistics management"), cmsText("ServicesPage","a8c9f2bbd71345b1","Plan locations, travel and production logistics together. Share intended locations, shooting dates and access requirements so the scope can be discussed.")],
    ],
    link: [cmsText("ServicesPage","860bf3e14860cf90","Explore budgeting & scheduling"), '/develop/budgeting-scheduling/'],
  },
  {
    id: 'capability-casting',
    label: cmsText("ServicesPage","2f487ce662d467e8","CASTING & TALENT"),
    image: 'casting',
    alt: cmsText("ServicesPage","aba9d790b0455258","An actress rehearsing a scene during a casting session"),
    description: cmsText("ServicesPage","47014325f4cdc508","Performance changes the feeling of a scene. Casting and talent coordination connect that creative decision to the practical needs of the production."),
    details: [
      [cmsText("ServicesPage","adcdbcf8df05c186","Casting & talent coordination"), cmsText("ServicesPage","0a6e3971a1742df2","Manage casting, talent and artist coordination around the brief. Share character descriptions, casting references and attached artists.")],
      [cmsText("ServicesPage","8001c962de704773","Availability & production planning"), cmsText("ServicesPage","4a40272346c173e3","Bring talent availability, rehearsals and shoot requirements into the schedule. Keep the relevant creative and production collaborators connected as the plan develops.")],
    ],
    link: [cmsText("ServicesPage","83d8cec8c292604b","Explore casting services"), '/produce/casting/'],
  },
  {
    id: 'capability-filming',
    label: cmsText("ServicesPage","f530a3c4d214ffd2","CREW, CAMERA & PRODUCTION"),
    image: 'filming',
    alt: cmsText("ServicesPage","75ae85dfaea08d83","A cinematographer operating a cinema camera on an atmospheric set"),
    description: cmsText("ServicesPage","7ae63ab1f5bb4bb7","Production brings the people, resources and decisions together on the day. The work calls for a shared plan and clear coordination on the ground."),
    details: [
      [cmsText("ServicesPage","b256dec03d4155b4","Line production & production management"), cmsText("ServicesPage","fb7ea48143ee1b3f","On-ground production leadership and coordination. Connect the schedule, budget, people and day-to-day decisions that keep the shoot moving.")],
      [cmsText("ServicesPage","ba79e7478a79838c","Crew & equipment management"), cmsText("ServicesPage","f715e16f5a0576cc","Assemble and coordinate crew, equipment and vendors around the production approach. Share the technical requirements and the team already attached.")],
      [cmsText("ServicesPage","94c192440fb1a265","Shooting & on-location production"), cmsText("ServicesPage","cffe96bbb39e78ff","Support the shoot on location, with the people and logistics aligned to the current production plan.")],
    ],
    link: [cmsText("ServicesPage","080ce0d7bfdcc5b2","Plan a shoot in Uttarakhand"), '/shoot-in-uttarakhand/'],
  },
  {
    id: 'capability-design',
    label: cmsText("ServicesPage","88f8e9141fb5add3","SET & PRODUCTION DESIGN"),
    image: 'design',
    alt: cmsText("ServicesPage","4ba22b9fde957f9c","Production designers creating the visual details of a period film set"),
    description: cmsText("ServicesPage","48743e1b9ad39fe7","Place, texture and the details in a frame help an audience understand the world. Production design connects that visual direction to the production plan."),
    details: [
      [cmsText("ServicesPage","05d1a37470f8e9ed","Set design & production design"), cmsText("ServicesPage","993444be7bd33876","Shape the visual world of the production around the script, creative references and intended locations.")],
      [cmsText("ServicesPage","1ad7dd0b0795c8f7","Art & production coordination"), cmsText("ServicesPage","8a061572eed41a6b","Connect the design requirements to locations, the schedule and the wider production team. Discuss what the story needs and how the visual approach fits the scope.")],
    ],
    link: [cmsText("ServicesPage","eeb4313c9a123cc3","Explore set & production design"), '/produce/set-production-design/'],
  },
  {
    id: 'capability-post',
    label: cmsText("ServicesPage","f8bf835d8fe7b995","POST-PRODUCTION & RELEASE"),
    image: 'post',
    alt: cmsText("ServicesPage","2b0a9c6b2090c3bf","A colorist refining a film in a grading and screening suite"),
    description: cmsText("ServicesPage","fd6d93a6f26fd9b6","Plan the handover after the shoot, the post-production work and the materials required for delivery."),
    details: [
      [cmsText("ServicesPage","51347a8ee15959b3","Post-production supervision"), cmsText("ServicesPage","98fa1189a3c99ff4","Oversee the path from captured material to the finished cut. Clarify the responsibilities and handovers across editing, sound, finishing and delivery.")],
      [cmsText("ServicesPage","7b31989d3e85f084","Distribution & release support"), cmsText("ServicesPage","2f2c07046c8ebb6c","Prepare the strategy and supporting materials needed for release. Discuss the format, audience and production partners involved in the next stage.")],
    ],
    link: [cmsText("ServicesPage","be739aad7abd78bb","Post-Production Supervision"), '/post-production/'],
  },
]));

const process = cmsData(()=>([
  [cmsText("ServicesPage","12a5cc282197fd37","Development & packaging"), cmsText("ServicesPage","772f0b5fa441ff83","Shape the concept, materials, creative team and production approach.")],
  [cmsText("ServicesPage","48b274edbf2e9440","Financing & co-production"), cmsText("ServicesPage","4aed781177b225df","Structure the project for funding conversations and production partnerships.")],
  [cmsText("ServicesPage","53e1b538688bd082","Pre-production"), cmsText("ServicesPage","dc4b5f4f0c7d6c6b","Prepare schedules, budgets, locations, casting, crew and logistics.")],
  [cmsText("ServicesPage","a0771b6227b54660","Production & line production"), cmsText("ServicesPage","c1f56731b4f52d10","Coordinate the people, resources and decisions that keep the shoot moving.")],
  [cmsText("ServicesPage","02d045aa57b49e9d","Post-production"), cmsText("ServicesPage","d1df1eacb3c99c40","Supervise the path from captured material to the finished film or series.")],
  [cmsText("ServicesPage","94e943371e9fdc8d","Distribution & release"), cmsText("ServicesPage","111a2c2d4a03f144","Support the strategy and materials needed to bring the work to audiences.")],
]));

const defaultHeroImage='/assets/supplied/editorial/sunlit-colonnade.webp';
const projectBrief='/contact/?category=creative#project-brief';

function ServiceCard({chapter}){
 return <article className="svc-card" id={chapter.id} aria-labelledby={`${chapter.id}-title`}>
  <StudioImage className="svc-card-image" mediaSlot="ServicesPage-1" src={`/assets/services/${chapter.image}.webp`} alt={chapter.alt} width="640" height="360" sizes="(max-width: 640px) 90vw, (max-width: 980px) 45vw, 380px"/>
  <div className="svc-card-content">
   <h3 id={`${chapter.id}-title`}>{chapter.label}</h3>
   <p>{chapter.description}</p>
   <details className="svc-details">
    <summary>What’s included <Plus size={17} aria-hidden="true"/></summary>
    <dl>{chapter.details.map(([title,description])=><div key={title}><dt>{title}</dt><dd>{description}</dd></div>)}</dl>
   </details>
   <a className="svc-link" href={chapter.link[1]}>{chapter.link[0]} <ArrowUpRight size={16} aria-hidden="true"/></a>
  </div>
 </article>;
}

function scrollCapability(viewport,direction){
 const [first,second] = viewport.children;
 viewport.scrollBy({left:direction * (second.offsetLeft - first.offsetLeft)});
}

function CapabilityCards(){
 const rail = useRef(null);
 const [atStart,setAtStart] = useState(true);
 const [atEnd,setAtEnd] = useState(false);
 const [paused,setPaused] = useState(false);

 useEffect(()=>{
  const viewport = rail.current;
  function updateEdges(){
   setAtStart(viewport.scrollLeft <= 1);
   setAtEnd(viewport.scrollLeft + viewport.clientWidth >= viewport.scrollWidth - 1);
  }
  const resize = new ResizeObserver(updateEdges);
  resize.observe(viewport);
  viewport.addEventListener('scroll',updateEdges,{passive:true});
  updateEdges();
  return ()=>{
   resize.disconnect();
   viewport.removeEventListener('scroll',updateEdges);
  };
 },[]);

 useEffect(()=>{
  if(paused) return;
  const viewport = rail.current;
  const slider = viewport.parentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false;
  let lastScroll = 0;
  const observer = new IntersectionObserver(([entry])=>{
   visible = entry.intersectionRatio >= .2;
  },{threshold:.2});
  const recordScroll = ()=>{lastScroll = performance.now();};
  observer.observe(viewport);
  viewport.addEventListener('scroll',recordScroll,{passive:true});
  const timer = window.setInterval(()=>{
   const focused = document.activeElement;
   const navigating = slider.contains(focused) && !focused?.matches('.svc-card-playback');
   if(!visible || document.hidden || reducedMotion.matches || viewport.matches(':hover') || navigating || performance.now()-lastScroll < 3500) return;
   if(viewport.scrollLeft + viewport.clientWidth >= viewport.scrollWidth - 1){
    viewport.scrollTo({left:0,behavior:'instant'});
   }else{
    scrollCapability(viewport,1);
   }
  },4500);
  return ()=>{
   window.clearInterval(timer);
   observer.disconnect();
   viewport.removeEventListener('scroll',recordScroll);
  };
 },[paused]);

 function move(direction){
  if(direction < 0 ? atStart : atEnd) return;
  scrollCapability(rail.current,direction);
 }

 return <div className="svc-card-slider">
  <div className="svc-card-controls">
   <button type="button" className="svc-card-playback" aria-label={paused?'Resume automatic sliding':'Pause automatic sliding'} aria-controls="capability-cards" onClick={()=>setPaused(value=>!value)}>
    {paused?<Play size={17} aria-hidden="true"/>:<Pause size={17} aria-hidden="true"/>}
   </button>
   <button type="button" aria-label="Previous capability" aria-controls="capability-cards" aria-disabled={atStart} onClick={()=>move(-1)}><ChevronLeft size={20} aria-hidden="true"/></button>
   <button type="button" aria-label="Next capability" aria-controls="capability-cards" aria-disabled={atEnd} onClick={()=>move(1)}><ChevronRight size={20} aria-hidden="true"/></button>
  </div>
  <div className="svc-cards" id="capability-cards" ref={rail} role="region" aria-labelledby="capabilities-title" tabIndex={0} data-lenis-prevent-horizontal>
   {chapters.map(chapter=><ServiceCard key={chapter.id} chapter={chapter}/>)}
  </div>
 </div>;
}

export function ServicesPage(){
 const hero=getSiteModule('hero:services',{});
 const heroImage=hero.image||defaultHeroImage;
 const heroAlt=hero.imageAlt??(hero.image?'':'Sunlit stone colonnade on a city street');
 return <div className="services-overview">
  <section className="svc-hero" aria-labelledby="services-title">
   <StudioImage className="svc-hero-image" src={heroImage} alt={heroAlt} altOverride={hero.image?heroAlt:undefined} fetchPriority="high" sizes="100vw"/>
   <div className="svc-shell svc-hero-inner">
    <div className="svc-hero-copy">
     <h1 id="services-title">{hero.title||'Capabilities'}</h1>
     <p>{hero.description||cmsText("ServicesPage","d4f6a4c09e605d72","Financing, locations, casting, crew, production and post. Practical support for the decisions and details that make a shoot work.")}</p>
     <div className="svc-actions">
      <a className="svc-button" href="#capabilities">Explore capabilities <ArrowDown size={17} aria-hidden="true"/></a>
      <a className="svc-button svc-button-outline" href={projectBrief}>Start a project <ArrowUpRight size={17} aria-hidden="true"/></a>
     </div>
    </div>
   </div>
  </section>

  <div className="svc-shell svc-content">
   <section id="capabilities" aria-labelledby="capabilities-title">
    <div className="svc-section-heading">
     <h2 id="capabilities-title">Production capabilities</h2>
     <p>{cmsText("ServicesPage","fd3c7794183176c6","Tell us what is ready, which collaborators are attached and the support you want to discuss. We shape our role around the stage and scope of the production.")}</p>
    </div>
    <CapabilityCards/>
   </section>

   <section className="svc-india" id="india-production-services" aria-labelledby="india-support-title">
    <StudioImage mediaSlot="ServicesPage-2" src="/assets/services/planning.webp" alt="Production collaborators reviewing a location plan in a courtyard" width="960" height="640" sizes="(max-width: 760px) 90vw, 46vw"/>
    <div className="svc-india-copy">
     <h2 id="india-support-title">India Production Services</h2>
     <p>{cmsText("ServicesPage","d1ab299680b4b713","Locations, casting coordination, crew and equipment, logistics and line production. Outline your intended locations in India, shooting dates and production requirements so the scope of support can be discussed.")}</p>
     <a className="svc-button" href="/shoot-in-uttarakhand/">Explore shooting in Uttarakhand <ArrowUpRight size={17} aria-hidden="true"/></a>
    </div>
   </section>

  </div>

  <section className="svc-process" id="production-process" aria-labelledby="services-process-title">
   <ProduceProcess title="How we work" steps={process} columns={3} aria-labelledby="services-process-title"
    actionHref="/how-we-work/" actionLabel="Explore our process"/>
  </section>

  <div className="svc-shell svc-content">
   <section className="svc-festivals" id="festival-strategy" aria-labelledby="festival-strategy-title">
    <div>
     <h2 id="festival-strategy-title">Festival & awards strategy</h2>
     <p>{cmsText("ServicesPage","93ce8d9e6b155365","Festival submissions and awards planning begin with the project’s release priorities.")}</p>
    </div>
    <a className="svc-link" href="/release/festival-awards-strategy/">Explore festival support <ArrowUpRight size={17} aria-hidden="true"/></a>
   </section>
  </div>

  <section className="svc-contact" id="start-a-project" aria-labelledby="services-contact-title"><div className="svc-shell">
   <div>
    <h2 id="services-contact-title">{cmsText("ServicesPage","83d50b61b1261ef5","Bring us the starting point.")}</h2>
    <p>{cmsText("ServicesPage","dbf4bc71b199aca2","A script, a brief or a production already in progress. Share the project stage, proposed schedule and the support you need.")}</p>
   </div>
   <a className="svc-button" href={projectBrief}>{cmsText("ServicesPage","2c67c50d8c7a3f6b","Discuss your production")} <ArrowUpRight size={17} aria-hidden="true"/></a>
  </div></section>
 </div>;
}
export default ServicesPage;
