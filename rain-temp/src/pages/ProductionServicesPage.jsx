import React from 'react';
import { EditorialHero } from '../EditorialPage';
import { CTA, TextLink } from '../PageUI';
import StudioImage from '../StudioImage';
import FaqPanel from '../FaqPanel';
import SiteIcon from '../SiteIcon';
import './production-services.css';

const enquiry = '/contact/?category=production#project-brief';
const sections = [
  {
    "title": "Line Production & Production Management",
    "image": "slate-and-workspace",
    "paragraphs": [
      "A budget gets written once and then tested every single day.",
      "We start by breaking the script down scene by scene: who is in it, where it is shot and how long it should take. The budget and the schedule come out of that breakdown, not out of a template from the last job.",
      "Once you are shooting, spend is tracked against every line of the budget. You get a cost report you can actually read: what has gone, what is committed and what is left.",
      "The production office handles contracts, crew deal memos, insurance and approvals. We also hire and brief your heads of department, so camera, art, costume, make-up and sound all work from the same schedule and the same numbers.",
      "If the script and the money don’t match, you will hear it from us during prep, along with options. Not in week three of the shoot."
    ]
  },
  {
    "title": "Casting & Talent Coordination",
    "image": "makeup-for-camera",
    "paragraphs": [
      "We run casting calls and auditions, then send the director shortlists with tapes and availability attached. That way, nobody falls for an actor who is already booked on another show that month.",
      "Producers can also cast from the KEMSOR Talent Network, our own register of actors.",
      "Already have your leads? We take their dates, travel and call times and fit them into the schedule with everyone else.",
      "On set, someone from our team looks after the cast: rooms, make-up and costume timings, meals and pick-ups. Actors shouldn’t have to chase anyone to find out when they are needed."
    ],
    "link": [
      "Are you an actor?",
      "Visit For Actors",
      "/for-actors/"
    ]
  },
  {
    "title": "Locations, Permits & Logistics",
    "image": "waterside-crew",
    "paragraphs": [
      "A location photo shows you what a place looks like. A recce tells you whether you can actually shoot there. Can a generator truck get up the road? Does a temple bell ring every hour? Where is the light at four in the afternoon?",
      "We scout first, then take your HODs on the recce before anything is locked. We apply for whatever permissions each location needs, whether from the local administration, the forest department or private owners, and we carry them on the day.",
      "Travel, stays and ground transport are booked around the schedule. In the hills, this matters more than anywhere: drives are long, roads can close in the monsoon, and a backup location can save the day. We plan for all of that from the start."
    ],
    "link": [
      "Filming in the mountains?",
      "Shoot in Uttarakhand",
      "/shoot-in-uttarakhand/"
    ]
  },
  {
    "title": "Crew & Equipment",
    "image": "ready-camera-rig",
    "paragraphs": [
      "We would rather crew you correctly than crew you big. A two-day ad doesn’t need a feature-sized unit, and a feature can’t run on an ad crew.",
      "We hire local crew, from heads of department to assistants, drivers and spot boys. Camera, lenses, lighting and grip are chosen with your DOP. Hiring locally cuts travel and stay costs, and it gives you people who already know the ground."
    ]
  },
  {
    "title": "Set & Production Design",
    "image": "miniature-set",
    "paragraphs": [
      "Our art department designs and builds sets, or dresses real locations to fit the script. Props are sourced or made, logged scene by scene, and ready before they are called.",
      "The director signs off every set during prep. A unit should never stand around waiting for paint to dry."
    ]
  },
  {
    "title": "On the Shoot",
    "image": "monitoring-the-shot",
    "paragraphs": [
      "Our team is on set every shoot day, from first call to pack-up. Call sheets and movement orders go out the night before. When it rains, a lead is delayed or a location falls through, we switch to the backup and keep the day moving.",
      "We plan safety department by department, covering stunts, vehicles, heights and water. We also hold to proper turnaround, meals and rest for the crew, because tired crews make expensive mistakes.",
      "Producers get a wrap report every evening: scenes completed, time used and spend against the plan. At the end, footage and sound are backed up, labelled and handed to the edit team, ours or yours."
    ],
    "link": [
      "Need the edit, colour and sound as well?",
      "Post-Production",
      "/post-production/"
    ]
  }
];

const questions = [
  [
    "Can you handle the whole production, or just part of it?",
    "Either. Some clients give us the full production. Others only need line production, casting or local crew, and we fit around their existing team."
  ],
  [
    "What kinds of projects do you work on?",
    "Feature films, web series, short films, commercials, brand films and music videos."
  ],
  [
    "How early should we get in touch?",
    "For a feature or a series, as soon as you have a working script. For commercials and shorter projects, a few weeks’ notice is usually enough."
  ],
  [
    "Do you arrange shooting permits?",
    "Yes. We apply for and coordinate location permissions as part of pre-production."
  ],
  [
    "Can you work with actors we’ve already cast?",
    "Yes. We coordinate their schedules, travel and call times along with the rest of the cast."
  ],
  [
    "Will we get updates during the shoot?",
    "Yes. Producers receive daily progress and cost reports for the length of the shoot."
  ]
];

export default function ProductionServicesPage() {
 return <>
  <EditorialHero page="production-services" title="Production Services" description="Line production and on-ground management for film, series and ad shoots"/>
  <div className="production-services">
   <div className="ps-intro">
    <p>We budget the shoot, hire the crew, clear the permits and run the set, all the way to the call sheet for your last day.</p>
    <CTA href={enquiry}>Plan your production</CTA>
   </div>
   {sections.map(({title,image,paragraphs,link},index)=>
    <section className="ps-chapter" key={title} aria-labelledby={'ps-'+index}>
     <div>
      <h2 id={'ps-'+index}>{title}</h2>
      {paragraphs.map(text=><p key={text}>{text}</p>)}
      {link && <p>{link[0]} <TextLink href={link[2]}>{link[1]}</TextLink></p>}
     </div>
     <StudioImage src={'/assets/supplied/collection/'+image+'-960.webp'} alt="" loading="lazy" sizes="(max-width: 800px) 90vw, 40vw"/>
    </section>
   )}
  </div>
  <section data-managed-faq className="standard-faq-simple" id="questions" aria-labelledby="ps-faq">
   <FaqPanel heading={<h2 id="ps-faq">Frequently Asked Questions</h2>}>
    <div className="standard-faq-list">
     {questions.map(([question,answer])=><details key={question}>
      <summary>{question}<span aria-hidden="true"><SiteIcon name="chevron" size={16}/></span></summary>
      <p>{answer}</p>
     </details>)}
    </div>
   </FaqPanel>
  </section>
  <section className="production-services inner-closing">
   <h2>Planning a Production?</h2>
   <div className="ps-intro">
    <p>Tell us about your project, your dates and your budget range, and our production team will get back to you.</p>
    <CTA href={enquiry}>Plan your production</CTA>
   </div>
  </section>
 </>;
}
