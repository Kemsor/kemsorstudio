import FaqPanel from '../FaqPanel';
import ProcessRoadmap from '../ProcessRoadmap';
import {cmsText,cmsData} from '../siteContent';
import PageVisuals from '../VisualChapters';
import SiteIcon from '../SiteIcon';
import StudioImage from '../StudioImage';
import MotionHeading, { MotionCopy } from '../TextMotion';
import React,{useRef,useState} from 'react';
import { CTA, TextLink } from '../PageUI';
import SectionSubmenu from '../SectionSubmenu';
import './festival-awards.css';
import './post-production.css';
import './post-production-refinement.css';

const chapters=cmsData(()=>([['the-gap',cmsText("PostProductionPage","6003a217165d179c","00:01 The gap")],['the-pipeline',cmsText("PostProductionPage","28e332c27af07d39","00:02 The pipeline")],['picture-lock',cmsText("PostProductionPage","8f57f160795e8d10","00:03 Picture lock")],['what-we-supervise',cmsText("PostProductionPage","d711b577fd18b600","00:04 What we supervise")],['notes-reviews',cmsText("PostProductionPage","f223a17481fc79e0","00:05 Notes & reviews")],['deliverables',cmsText("PostProductionPage","ed256da298708b2a","00:06 Deliverables")],['by-format',cmsText("PostProductionPage","491a73f493a4e303","00:07 By format")]]));
const pipeline=cmsData(()=>([[cmsText("PostProductionPage","83f16cd37027e240","Ingest and organise"),cmsText("PostProductionPage","ec3f87dfe72f5da4","Footage, sound and data are checked, backed up and organised for the edit.")],[cmsText("PostProductionPage","b0acc70d657d3f65","Edit"),cmsText("PostProductionPage","ce40933ba3e8932c","Assembly, rough cut and fine cut, until the story works.")],[cmsText("PostProductionPage","6774587ac3bd475b","Picture lock"),cmsText("PostProductionPage","d802328c394e4c80","The cut is final. Everything after it builds on this timeline.")],[cmsText("PostProductionPage","75b89002b1801f71","VFX"),cmsText("PostProductionPage","2c80a26be44b01fd","Shots turned over, tracked and reviewed through to final.")],[cmsText("PostProductionPage","5a5be4d995bcf973","Sound"),cmsText("PostProductionPage","fb88da010ccd1377","Dialogue edit, effects, music and the final mix.")],[cmsText("PostProductionPage","28fd8eeb7fefc510","Colour"),cmsText("PostProductionPage","a5809a97d1acb1ad","The grade that gives the film its look.")],[cmsText("PostProductionPage","5626c9de8ce9886a","Deliverables and QC"),cmsText("PostProductionPage","761bba5cce5609a8","Masters, files and paperwork built and checked for delivery.")]]));
const responsibilities=cmsData(()=>([[cmsText("PostProductionPage","439292cda8ace8b7","Post-production schedule"),cmsText("PostProductionPage","82084e52131448ac","Every stage planned back from your delivery date, so no deadline surprises anyone.")],[cmsText("PostProductionPage","1c132a6b980623cf","Teams and facilities"),cmsText("PostProductionPage","cbeee6a05d3b966c","The right editors, sound, colour and VFX teams for the project and the budget.")],[cmsText("PostProductionPage","33800c24306a5496","Reviews and approvals"),cmsText("PostProductionPage","c9bb7eb6c009ed9f","Cuts reviewed on time, notes consolidated and decisions recorded.")],[cmsText("PostProductionPage","8117c4fc9f9e55f5","Post-production budget"),cmsText("PostProductionPage","bc3dcec8b294d52f","Spend tracked against plan, with changes flagged before they’re committed.")],[cmsText("PostProductionPage","12111951e827e58f","Technical standards"),cmsText("PostProductionPage","dbc36dbd32455c11","Formats, frame rates and specs kept consistent from ingest to master.")],[cmsText("PostProductionPage","827daecabd74e5b3","Delivery and QC"),cmsText("PostProductionPage","ec5fb2f00de697c1","Files built to each platform’s or distributor’s spec and checked before they ship.")]]));
const reviews=cmsData(()=>([[cmsText("PostProductionPage","840384b2bedd9dd5","Scheduled review rounds"),cmsText("PostProductionPage","125445d244ca7e2f","The director, producers and partners see each cut at agreed points.")],[cmsText("PostProductionPage","2faca95b6e26f1c7","Consolidated notes"),cmsText("PostProductionPage","4cda02ebc6902095","Feedback combined into one list, with conflicts resolved before they reach the editor.")],[cmsText("PostProductionPage","e64d4fcf735b68bb","Version tracking"),cmsText("PostProductionPage","da11281ec9556aaa","Every cut, mix and grade is labelled, so everyone reviews the same thing.")],[cmsText("PostProductionPage","d3fc4bf76451423c","Decisions on record"),cmsText("PostProductionPage","aa45f17118e42ef7","What was approved, by whom and when, so nobody goes back over settled ground.")]]));
const deliverables=cmsData(()=>([[cmsText("PostProductionPage","c7d7de638c2c9928","PICTURE"),cmsText("PostProductionPage","5f49be72e619c25a","Picture master"),cmsText("PostProductionPage","21628cc8af0ef396","The finished film in the required format")],[cmsText("PostProductionPage","534d888864457670","AUDIO"),cmsText("PostProductionPage","8ffcc6d328cdfa9a","Final mix and stems"),cmsText("PostProductionPage","f673fe813b3593df","The full mix, plus separate dialogue, music and effects")],[cmsText("PostProductionPage","004b46ba26440bb3","TEXT"),cmsText("PostProductionPage","b49ca71228c5a09a","Subtitles and captions"),cmsText("PostProductionPage","1e0ea24ef99a4602","Timed text files in the languages required")],[cmsText("PostProductionPage","2331088bbea83aca","MARKETING"),cmsText("PostProductionPage","ff42380e112e0ad8","Stills and promo materials"),cmsText("PostProductionPage","e8f333d349e07e57","Approved images and materials for release")],[cmsText("PostProductionPage","237dc1e734a2ba24","PAPERWORK"),cmsText("PostProductionPage","dd7620e6941ce8b0","Delivery documents"),cmsText("PostProductionPage","cb8682b2bf73918e","Credits, music cue sheets and other paperwork requested")],[cmsText("PostProductionPage","b6d8da5c4ba927b3","QC"),cmsText("PostProductionPage","0d2092ed80e3f2e9","Quality-control report"),cmsText("PostProductionPage","04ac1df15ae05f3f","Technical checks confirming the files meet the OTT delivery specifications")]]));
const formats=cmsData(()=>([[cmsText("PostProductionPage","9c76d20344a34bd9","Feature film post-production"),cmsText("PostProductionPage","1f89304f6680bd0b","One long timeline, with a mix and grade built for the big screen and every platform after it.")],[cmsText("PostProductionPage","e7d4f1559d607398","Web series and OTT post-production"),cmsText("PostProductionPage","72a4b1880eb14975","Many episodes in parallel, with look, sound and quality consistent from episode one to the finale.")],[cmsText("PostProductionPage","90f4ba5c25fcaf03","Documentary post-production"),cmsText("PostProductionPage","c4185488d0c007d2","Often the edit is where the story is truly written, shaped from hours of footage.")],[cmsText("PostProductionPage","4517cb5235989483","Short film post-production"),cmsText("PostProductionPage","958caaf9c8133391","Small budgets, high standards. Every finishing rupee goes where it shows on screen.")]]));
const audiences=cmsData(()=>([cmsText("PostProductionPage","efb70542aafe38e5","Producers with a finished shoot who need the film completed"),cmsText("PostProductionPage","8fab8a8f30fb1749","Directors who want their cut protected all the way through post"),cmsText("PostProductionPage","603f9617f8469ec0","Platforms and studios that need delivery on spec and on time"),cmsText("PostProductionPage","6e6bf813bcb75162","Productions that shot elsewhere and want to outsource film post-production to one accountable team")]));
const crafts=cmsData(()=>[
  [cmsText("PostProductionPage","ad67cebec3279a9f","Edit"), cmsText("PostProductionPage","f20f818634dded11","Our film editing services decide what the audience sees and when. Assembly, rough cut and fine cut, until the story works.")],
  [cmsText("PostProductionPage","2e8038613d66df2f","Sound"), cmsText("PostProductionPage","999451cbdbe9ad5c","Dialogue edit, sound design and mixing decide what the audience hears, and so what they feel.")],
  [cmsText("PostProductionPage","11e9b332e6abd026","Colour"), cmsText("PostProductionPage","894368a54952c219","Our colour grading services, including DI (digital intermediate), decide how the world on screen looks and feels.")],
  [cmsText("PostProductionPage","8c2bc0d445c19aab","VFX"), cmsText("PostProductionPage","a20873895e80a910","Through VFX supervision, visual effects post-production makes the impossible shot possible and the visible fix invisible.")],
  [cmsText("PostProductionPage","771ac82be8a9442d","Music"), cmsText("PostProductionPage","6e1b5216b31f1896","Film music and score carry the emotion the pictures can’t say alone.")],
  [cmsText("PostProductionPage","c080aec2824924fa","Delivery"), cmsText("PostProductionPage","0d1ddbb46a39d7cd","Deliverables and QC (quality control) get the finished film onto every screen it’s meant for.")],
]);
const promises=cmsData(()=>[
  [cmsText("PostProductionPage","2926b547ee93f6c7","On time"), cmsText("PostProductionPage","a48c7a2eec3b5b68","Your post-production schedule is planned back from your delivery date.")],
  [cmsText("PostProductionPage","6c6007be27b645be","On budget"), cmsText("PostProductionPage","8e768b4f7d54863c","Spend is tracked and changes are flagged early.")],
  [cmsText("PostProductionPage","2b21e7c1958e7c82","On spec"), cmsText("PostProductionPage","9a593c70a6252903","Everything is built to each platform’s requirements.")],
  [cmsText("PostProductionPage","06493113b5c7eaf6","On story"), cmsText("PostProductionPage","140ae51ff580db08","Every decision is measured against the story you set out to tell.")],
]);
const moments=cmsData(()=>[
  [cmsText("PostProductionPage","d59f54432e6a03de","Before the shoot (best)"), cmsText("PostProductionPage","5be6384842c84910","We plan the workflow, data handling and delivery requirements from day one.")],
  [cmsText("PostProductionPage","450a9dc79cae5d1d","During the shoot (good)"), cmsText("PostProductionPage","69b3a2413f76c445","Footage is checked and organised as it arrives, so the edit can start fast.")],
  [cmsText("PostProductionPage","d38df5e9142416fb","After wrap (most common)"), cmsText("PostProductionPage","af78b4bafc05f492","Post is supervised from the first cut to the final master.")],
  [cmsText("PostProductionPage","2b7871efc282c964","Stuck in post (we can help)"), cmsText("PostProductionPage","d67b6c885667050b","We take over a stalled film edit, re-plan the schedule and get it delivered.")],
]);
const questions=cmsData(()=>[
  [cmsText("PostProductionPage","6a240191f27b3584","What is post-production in film?"), cmsText("PostProductionPage","cd7cc1a424996ff6","Post-production is everything that happens after the shoot: editing, sound, colour grading, VFX, music and delivery. It’s the stage where footage becomes a finished film.")],
  [cmsText("PostProductionPage","758cdbb2706dd775","What does a post-production supervisor do?"), cmsText("PostProductionPage","be80bc5f4c574c87","A post-production supervisor plans and runs the whole post pipeline. That means the schedule, the budget, the teams, the review rounds and the final deliverables, so every department stays in sync until the master is delivered.")],
  [cmsText("PostProductionPage","bfe92c16502c0624","I already have an editor. Do I need post-production supervision?"), cmsText("PostProductionPage","5ef9d2580567a03a","Your editor shapes the cut. Supervision keeps the sound, colour, VFX, music and delivery teams working to the same schedule and budget around that cut. The two roles work best together.")],
  [cmsText("PostProductionPage","17f3f2dbff73bfca","When should post-production supervision start?"), cmsText("PostProductionPage","c324bdc825224536","Ideally before the shoot, so workflow, data handling and delivery requirements are planned from day one. Most projects come to us after wrap, and that works well too.")],
  [cmsText("PostProductionPage","a879a8799b885304","Can you finish a film shot by another company?"), cmsText("PostProductionPage","48681c4ec4ad9ab6","Yes. We regularly take over projects that were shot elsewhere, check the footage and records, and plan the post-production workflow from there.")],
  [cmsText("PostProductionPage","fd08adfc52fa000e","Is it too late if we’re already deep in post?"), cmsText("PostProductionPage","edcc4847e546f07e","No. We can take over a stalled film edit, re-plan the schedule and budget, and get the film delivered.")],
  [cmsText("PostProductionPage","32332b75c98f4a9a","What happens if we need changes after picture lock?"), cmsText("PostProductionPage","b106646d8e2c3770","Changes are possible, but each one can affect sound, VFX, colour and music. We show you the time and cost before anything is committed, so you can decide with full information.")],
  [cmsText("PostProductionPage","cdcb9b78d9f42644","What deliverables do OTT platforms require?"), cmsText("PostProductionPage","e287fa001d2e4af3","Usually a picture master, a final mix and stems, subtitles and captions, delivery paperwork and a QC report. The exact list comes from each platform’s own spec, such as Netflix or Amazon Prime delivery specs, and we build to that.")],
  [cmsText("PostProductionPage","04bb8d4b4cabbe61","Which formats do you finish?"), cmsText("PostProductionPage","ffec479c2cb191e9","Feature films, web series and OTT projects, documentaries and short films.")],
  [cmsText("PostProductionPage","b22f7a21810e3df1","Do you edit, mix and grade in-house?"), cmsText("PostProductionPage","0b55eb085cd3098a","We supervise the full post pipeline and bring in the right editorial, sound, colour and VFX teams for each project.")],
]);
function Label({children}){return <p className="release-label">{children}</p>}
function EditTimeline(){return <figure className="post-edit-timeline" aria-label="Illustrative edit timeline: VFX, picture, dialogue, music and effects"><div className="post-timeline-head"><span>{cmsText("PostProductionPage","a501e1547fd89873","EDIT TIMELINE")}</span><span>01:00:00:00</span></div><div className="post-timeline-tracks"><div className="post-timeline-ruler" aria-hidden="true"><span>00:59:58</span><span>01:00:00</span><span>01:00:02</span></div>{[[cmsText("PostProductionPage","86129b0c9c070624","V2"),cmsText("PostProductionPage","cc5f5312d7eb119c","VFX")],[cmsText("PostProductionPage","6beeb3419fe450b1","V1"),cmsText("PostProductionPage","06364a585e2c2b4b","Picture")],[cmsText("PostProductionPage","4c01a58e8a247b19","A1"),cmsText("PostProductionPage","8e9df1d1ad8bf0ab","Dialogue")],[cmsText("PostProductionPage","75e45f0c5e72b83d","A2"),cmsText("PostProductionPage","9c001345a402a4ac","Music")],[cmsText("PostProductionPage","9025f4c4b1f2153f","A3"),cmsText("PostProductionPage","e1db27e2258b36e3","Effects")]].map(([track,label],i)=><div className="post-track" key={track}><span>{track}</span><span>{label}</span><div className={`post-track-clips post-track-${i}`} aria-hidden="true"><i/><i/><i/></div></div>)}<div className="post-playhead" aria-hidden="true"/></div></figure>}
function PostLedger({items}) {
 return <dl className="post-ledger">{items.map(([title,description])=><div key={title}><dt>{title}</dt><dd>{description}</dd></div>)}</dl>;
}

const formatFrames=[
 ['Feature film','feature-films/theatre'],
 ['Series & OTT','series-ott/streaming-apps'],
 ['Documentary','documentaries/courtyard'],
 ['Short film','short-films/performer-with-film-slate'],
];

function PostFormatViewer(){
 const [selected,setSelected]=useState(0);
 const tabs=useRef([]);
 const [,image]=formatFrames[selected];
 const [title,description]=formats[selected];
 function move(event,index){
  let next;
  if(event.key==='ArrowRight')next=(index+1)%formatFrames.length;
  else if(event.key==='ArrowLeft')next=(index+formatFrames.length-1)%formatFrames.length;
  else if(event.key==='Home')next=0;
  else if(event.key==='End')next=formatFrames.length-1;
  else return;
  event.preventDefault();
  setSelected(next);
  tabs.current[next]?.focus();
 }
 return <div className="post-format-viewer">
  <div className="post-format-tabs" role="tablist" aria-labelledby="formats-title">
   {formatFrames.map(([label],index)=><button type="button" role="tab" id={`post-format-tab-${index}`}
    ref={tab=>{tabs.current[index]=tab;}} key={label} aria-selected={selected===index}
    tabIndex={selected===index?0:-1} aria-controls="post-format-frame"
    onClick={()=>setSelected(index)} onKeyDown={event=>move(event,index)}>{label}</button>)}
  </div>
  <div className="post-format-frame" id="post-format-frame" role="tabpanel" aria-labelledby={`post-format-tab-${selected}`} tabIndex={0}>
   <figure key={image}><StudioImage src={`/assets/${image}-800.webp`}
    srcSet={`/assets/${image}-480.webp 480w, /assets/${image}-800.webp 800w`}
    sizes="auto, (max-width:760px) 92vw, 48vw" alt="" loading="lazy"/></figure>
   <div className="post-format-description"><h3>{title}</h3><p>{description}</p></div>
  </div>
 </div>;
}

export default function PostProductionPage(){
 const [gap,...remainingChapters]=chapters;
 return <PageVisuals page="post-production"><div className="release-page post-page post-editorial">
  <nav className="release-breadcrumb release-width" aria-label="Breadcrumb">
   <a href="/">{cmsText("PostProductionPage","99de50a026c2702a","Kemsor Studios")}</a><span aria-hidden="true">/</span>
   <a href="/capabilities/">Capabilities</a><span aria-hidden="true">/</span>
   <span aria-current="page">{cmsText("PostProductionPage","05049cd7adaf7f08","Post-Production Supervision")}</span>
  </nav>
  <section className="inner-hero" aria-labelledby="post-title">
   <MotionHeading as="h1" id="post-title">{cmsText("PostProductionPage","9ad1149291492821","Film Post-Production, ")}<em>{cmsText("PostProductionPage","4536799f6b61a394","Supervised from First Cut to Final Master")}</em></MotionHeading>
   <MotionCopy>{cmsText("PostProductionPage","26f1b0f65e0332b4","The shoot gives you footage. Post gives you a film. Kemsor Studios supervises every stage of film post-production, from the edit, sound, colour and VFX through to music and delivery. We keep each department working to the same story, the same schedule and the same budget, right up to the final master.")}</MotionCopy>
  </section>
  <nav className="post-lifecycle" aria-label="Production lifecycle">
   <a href="/develop/">{cmsText("PostProductionPage","bac4bf43dcfc2ccb","01 Develop")}</a>
   <a href="/finance/">{cmsText("PostProductionPage","5e9102d02f640c12","02 Finance")}</a>
   <a href="/produce/">{cmsText("PostProductionPage","b252745fadb970f5","03 Produce")}</a>
   <a href="/post-production/" aria-current="page">{cmsText("PostProductionPage","abcba43e5674e507","04 Post")}</a>
  </nav>
  <SectionSubmenu id="post-chapters" menu={{label:'04 · POST',name:'Post-production chapters',href:'/post-production/',pages:[gap,['crafts-of-post','The six crafts'],...remainingChapters,['good-post','Four promises'],['when-to-call','When to start'],['questions','FAQ']]}}/>

  <div className="post-paper">
   <section className="post-chapter post-spread" id="the-gap" aria-labelledby="gap-title">
    <div className="post-essay">
     <Label>{cmsText("PostProductionPage","3bbd2e98fd79084f","THE GAP")}</Label>
     <MotionHeading as="h2" id="gap-title">{cmsText("PostProductionPage","380b9f51e7bc0432","Wrap is not the finish line. ")}<em>{cmsText("PostProductionPage","268937b1a8d4c539","It’s halfway.")}</em></MotionHeading>
     <MotionCopy>{cmsText("PostProductionPage","3d3ad5bbf3f9c682","After the shoot, your footage moves into editing, sound, colour and visual effects. Each department needs a clean handover and a schedule everyone has agreed to.")}</MotionCopy>
     <MotionCopy>{cmsText("PostProductionPage","12992c807d3dbd98","Editors, sound teams, colourists, VFX artists and composers often work in parallel. Without someone watching all of them, versions drift, notes conflict and deadlines slip.")}</MotionCopy>
     <MotionCopy>{cmsText("PostProductionPage","e641b16949b6d454","That’s the job of a post-production supervisor. Kemsor coordinates the cut, the schedule and the budget across every department, and keeps a record of each decision needed to finish the film.")}</MotionCopy>
     <div className="release-actions">
      <CTA href="/contact/?category=creative#project-brief">{cmsText("PostProductionPage","71f35f94c6e86a41","Bring us the footage")}</CTA>
      <TextLink href="#the-pipeline">{cmsText("PostProductionPage","a5126072593bc006","See the pipeline")}</TextLink>
     </div>
    </div>
    <figure className="post-editorial-image"><StudioImage src="/assets/supplied/refresh/microphone-performance-960.webp"
     sizes="auto, (max-width:760px) 92vw, 45vw" alt="" loading="lazy" width="960" height="640"/></figure>
   </section>
  </div>

  <section className="post-chapter post-spread post-spread-top" id="crafts-of-post" aria-labelledby="crafts-of-post-title">
   <div className="post-essay">
    <MotionHeading as="h2" id="crafts-of-post-title">{cmsText("PostProductionPage","7ac1f8a52eb91d4c","The six crafts of film post-production")}</MotionHeading>
    <MotionCopy>{cmsText("PostProductionPage","d8fdcf5ff6185908","Every craft in post changes what the audience feels. Our post-production services bring all six together under one plan.")}</MotionCopy>
   </div>
   <PostLedger items={crafts}/>
  </section>

  <div className="post-paper">
   <section className="post-chapter post-roadmap" id="the-pipeline" aria-labelledby="pipeline-title">
    <Label>{cmsText("PostProductionPage","a70083482a480d73","THE PIPELINE")}</Label>
    <MotionHeading as="h2" id="pipeline-title">{cmsText("PostProductionPage","4a630404f862f22f","The post-production pipeline: ")}<em>{cmsText("PostProductionPage","910e943f36141a85","seven stages, one supervisor")}</em></MotionHeading>
    <MotionCopy>{cmsText("PostProductionPage","31dc6a4cedae68c3","Post runs in a set order, with stages overlapping as the film comes together. We plan the whole post-production workflow for your film before the first frame is cut.")}</MotionCopy>
    <ProcessRoadmap steps={pipeline} icons={['guide','script','lock','video','film','eye','check']}/>
   </section>
  </div>

  <section className="post-chapter" id="picture-lock" aria-labelledby="lock-title">
   <div className="post-spread">
    <div className="post-essay">
     <Label>{cmsText("PostProductionPage","3ead902902f5197a","PICTURE LOCK")}</Label>
     <MotionHeading as="h2" id="lock-title">{cmsText("PostProductionPage","b646d80b1cf91758","Picture lock is a promise. ")}<em>{cmsText("PostProductionPage","8e3e80badd8775e5","We help everyone keep it.")}</em></MotionHeading>
     <MotionCopy>{cmsText("PostProductionPage","b63eda90994ed3f4","Once the cut is locked, sound, VFX, colour and music all build on that exact timeline. Change one shot after picture lock and the change ripples through every department touching it.")}</MotionCopy>
     <MotionCopy>{cmsText("PostProductionPage","91f6f39137963969","So we protect the lock. You get clear review rounds before it, a firm decision point, and an honest view of what any later change will cost in time and money.")}</MotionCopy>
    </div>
    <EditTimeline/>
   </div>
   <figure className="post-lock-impact">
    <p><SiteIcon name="lock" size={16} aria-hidden="true"/>{cmsText("PostProductionPage","981f4640e72940aa","One shot changes after lock")}</p>
    <ul role="list">{[cmsText("PostProductionPage","52a36f8f1239e81e","Sound re-edits the scene"),cmsText("PostProductionPage","cbe14236a5b6ebf4","VFX shot re-tracked"),cmsText("PostProductionPage","d4ca1fa4bf2aea5b","Colour re-graded"),cmsText("PostProductionPage","93b43f11fe79369a","Music re-timed")].map(item=><li key={item}>{item}</li>)}</ul>
    <figcaption>{cmsText("PostProductionPage","4cb1753b815cb49e","Every change after lock costs time in four places.")}</figcaption>
   </figure>
  </section>

  <div className="post-paper">
   <section className="post-chapter post-spread post-spread-top" id="what-we-supervise" aria-labelledby="supervise-title">
    <div>
     <Label>{cmsText("PostProductionPage","b47beec5fd318664","WHAT WE SUPERVISE")}</Label>
     <MotionHeading as="h2" id="supervise-title">{cmsText("PostProductionPage","52b7261b4b3a9b07","What a post-production supervisor manages for you")}</MotionHeading>
    </div>
    <PostLedger items={responsibilities}/>
   </section>
   <section className="post-chapter post-spread post-spread-top post-divided" id="notes-reviews" aria-labelledby="reviews-title">
    <div className="post-essay">
     <Label>{cmsText("PostProductionPage","332a2047d571c5c8","NOTES & REVIEWS")}</Label>
     <MotionHeading as="h2" id="reviews-title">{cmsText("PostProductionPage","ce752f37cebdede3","One set of notes. ")}<em>{cmsText("PostProductionPage","bcf5fcd7b07fca50","One version of the truth.")}</em></MotionHeading>
     <MotionCopy>{cmsText("PostProductionPage","388be82c97b2d92b","Too many voices in the review room can stall a film. We combine everyone’s feedback into one agreed list, settle conflicting notes and track decisions for each department.")}</MotionCopy>
    </div>
    <PostLedger items={reviews}/>
   </section>
  </div>

  <section className="post-chapter" id="deliverables" aria-labelledby="deliverables-title">
   <div className="post-spread">
    <div>
     <Label>{cmsText("PostProductionPage","e23726795eab9afc","DELIVERABLES")}</Label>
     <MotionHeading as="h2" id="deliverables-title">{cmsText("PostProductionPage","bfdec6726495d8ab","Film delivery requirements ")}<em>{cmsText("PostProductionPage","03adf9b8d87b0497","for OTT platforms and distributors")}</em></MotionHeading>
    </div>
    <MotionCopy>{cmsText("PostProductionPage","3eaa1422f4ec151e","The last mile is the longest list. Every platform and distributor sets out its own film delivery requirements, from Netflix and Amazon Prime delivery specs to broadcaster and festival formats. Typical deliverables include:")}</MotionCopy>
   </div>
   <dl className="post-delivery-package">
    {deliverables.map(([type,title,description],index)=><div className="post-delivery-item" key={type}>
     <dt><SiteIcon name={['film','volume','script','video','briefcase','check'][index]} size={27} aria-hidden="true"/>
      <span className="post-delivery-type">{type}</span>{title}</dt><dd>{description}</dd>
    </div>)}
   </dl>
   <p className="post-note">{cmsText("PostProductionPage","e05fc299fa5c8389","We work from each platform’s actual specification, not a template.")}</p>
  </section>

  <section className="post-chapter post-divided" id="by-format" aria-labelledby="formats-title">
   <div className="post-essay">
    <Label>{cmsText("PostProductionPage","9acea32635e7d6ec","BY FORMAT")}</Label>
    <MotionHeading as="h2" id="formats-title">{cmsText("PostProductionPage","fec4d92b39dea665","Post-production for every format")}</MotionHeading>
    <MotionCopy>{cmsText("PostProductionPage","cbcc9ca5266916b2","Every format finishes differently, so we plan each one on its own terms.")}</MotionCopy>
   </div>
   <PostFormatViewer/>
  </section>

  <div className="post-paper">
   <section className="post-chapter" id="good-post" aria-labelledby="good-post-title">
    <MotionHeading as="h2" id="good-post-title">{cmsText("PostProductionPage","69ccc924b99f3b8d","Four promises good post should keep")}</MotionHeading>
    <dl className="post-promise-line">{promises.map(([title,description])=><div key={title}><dt>{title}</dt><dd>{description}</dd></div>)}</dl>
   </section>
   <section className="post-chapter post-divided" id="when-to-call" aria-labelledby="when-to-call-title">
    <div className="post-essay">
     <MotionHeading as="h2" id="when-to-call-title">{cmsText("PostProductionPage","0545b3ff542184b5","When to bring in post-production supervision")}</MotionHeading>
     <MotionCopy>{cmsText("PostProductionPage","a7c4b1857f071e19","The best time is early. The second-best time is now.")}</MotionCopy>
    </div>
    <ol className="post-entry-timeline" role="list">{moments.map(([title,description])=><li key={title}><h3>{title}</h3><p>{description}</p></li>)}</ol>
   </section>
  </div>

  <section className="post-chapter" id="before-after" aria-labelledby="before-after-title">
   <div className="post-essay">
    <MotionHeading as="h2" id="before-after-title">{cmsText("PostProductionPage","b65e9b0eafdb51c7","End-to-end film post-production, from set to screen")}</MotionHeading>
    <MotionCopy>{cmsText("PostProductionPage","63e9f7968a935654","Post doesn’t start cold, and it doesn’t end at the master.")}</MotionCopy>
   </div>
   <div className="post-set-screen-images">
    <StudioImage src="/assets/finance/motorcycle-set-720.webp" srcSet="/assets/finance/motorcycle-set-480.webp 480w, /assets/finance/motorcycle-set-720.webp 720w, /assets/finance/motorcycle-set-960.webp 960w" sizes="auto, 46vw" alt="A film crew shooting a motorcycle scene on location" loading="lazy" width="960" height="640"/>
    <StudioImage src="/assets/release/cinema-audience-720.webp" srcSet="/assets/release/cinema-audience-480.webp 480w, /assets/release/cinema-audience-720.webp 720w, /assets/release/cinema-audience-960.webp 960w" sizes="auto, 46vw" alt="An audience watching a film on the big screen" loading="lazy" width="960" height="640"/>
   </div>
   <dl className="post-set-screen-stages">
    <div><dt><a href="/produce/">{cmsText("PostProductionPage","2785d5f4e1d72087","Before: Produce")}</a></dt><dd>{cmsText("PostProductionPage","316b078814eae8c5","Footage and production records are handed over in order by the team that ran the shoot.")}</dd></div>
    <div><dt>{cmsText("PostProductionPage","46bcaeeaeaaaed4d","Now: Post")}</dt><dd>{cmsText("PostProductionPage","2984a39aeea05f4f","Edit, sound, colour, VFX and deliverables supervised to the final master.")}</dd></div>
    <div><dt><a href="/release/">{cmsText("PostProductionPage","2c28a76483452942","Next: Release")}</a></dt><dd>{cmsText("PostProductionPage","917b9a9b45936a7f","Deliverables prepared, with coordination alongside platforms and distributors for release.")}</dd></div>
   </dl>
  </section>

  <section className="post-chapter post-spread post-spread-top post-divided" id="end-credits" aria-labelledby="credits-title">
   <div>
    <MotionHeading as="h2" id="credits-title">{cmsText("PostProductionPage","db250cabb77f1c65","Who our post-production services are for")}</MotionHeading>
    <ul className="post-audience-list" role="list">{audiences.map(audience=><li key={audience}>{audience}</li>)}</ul>
   </div>
   <div className="post-essay" id="post-production-india">
    <MotionHeading as="h2" id="post-production-india-title">{cmsText("PostProductionPage","c029fdf8f395024b","A film post-production studio in India")}</MotionHeading>
    <MotionCopy>{cmsText("PostProductionPage","9b4e75ced011f4d6","Kemsor Studios is a post-production company based in Dehradun, offering film post-production services in India to filmmakers across the country. Whether you’re finishing a feature, a series or a documentary, our post-production supervisor plans the work, the people and the budget needed to get your film finished well. From the first assembly to the final master, our film finishing services cover every step.")}</MotionCopy>
   </div>
  </section>

  <section data-managed-faq className="standard-faq-simple" id="questions" aria-labelledby="post-questions-title">
   <FaqPanel heading={<><Label>{cmsText("PostProductionPage","5d4c354462df9aa7","NOTES FROM THE EDIT SUITE")}</Label><MotionHeading as="h2" id="post-questions-title">{cmsText("PostProductionPage","e0b0c447687977a0","Questions ")}<em>{cmsText("PostProductionPage","d2f865c2da63458e","before you hand over the drives")}</em></MotionHeading></>}>
    <div className="standard-faq-list">{questions.map(([question,answer])=><details key={question}><summary>{question}<span aria-hidden="true"><SiteIcon name="chevron" size={16}/></span></summary><p>{answer}</p></details>)}</div>
   </FaqPanel>
  </section>

  <section className="post-chapter post-spread post-editorial-closing inner-closing" aria-labelledby="post-closing-title">
   <MotionHeading as="h2" id="post-closing-title">{cmsText("PostProductionPage","8ae247150f247a18","Bring us the footage. ")}<em>{cmsText("PostProductionPage","42aef7e176d076db","We’ll bring you the film.")}</em></MotionHeading>
   <div>
    <MotionCopy>{cmsText("PostProductionPage","86c81965260a248b","Whether your film isn’t shot yet, has just wrapped or is stuck in the edit, tell us where it stands. We’ll plan the post-production work needed to finish it properly.")}</MotionCopy>
    <div className="release-actions"><CTA href="/contact/?category=creative#project-brief">{cmsText("PostProductionPage","23c8301aaa835507","Bring us the footage")}</CTA><TextLink href="/contact/">{cmsText("PostProductionPage","fce7747820d9a2e4","Talk to the studio")}</TextLink></div>
   </div>
  </section>
 </div></PageVisuals>;
}
