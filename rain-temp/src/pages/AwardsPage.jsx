import React,{useEffect,useState} from 'react';
import {cmsApi} from '../CmsContent';
import {InnerPageBanner} from '../ManagedHero';
import SectionSubmenu from '../SectionSubmenu';
import StudioImage from '../StudioImage';
import './awards.css';

const kindLabels={award:'Award',recognition:'Recognition',selection:'Festival selection'};
const dates=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});

export default function AwardsPage(){
 const [awards,setAwards]=useState(null);
 const [failed,setFailed]=useState(false);
 useEffect(()=>{
  const controller=new AbortController();
  fetch(`${cmsApi}/awards`,{signal:controller.signal}).then(response=>{
   if(!response.ok)throw new Error('Awards unavailable');
   return response.json();
  }).then(data=>setAwards(data.awards)).catch(error=>{
   if(error.name!=='AbortError')setFailed(true);
  });
  return ()=>controller.abort();
 },[]);
 const years=new Map();
 for(const award of awards||[]){
  if(!years.has(award.event_year))years.set(award.event_year,[]);
  years.get(award.event_year).push(award);
 }
 return <div className="awards-page">
  <InnerPageBanner headingId="awards-title">
   <h1 id="awards-title">Awards</h1>
  </InnerPageBanner>
  <SectionSubmenu section="studio" page="awards"/>
  <div className="awards-directory">
   {failed?<p role="status">Awards are temporarily unavailable.</p>:
    !awards?<p role="status">Loading awards…</p>:
    !awards.length?<p>No awards or recognitions have been published yet.</p>:null}
   {[...years].map(([year,records])=><section key={year} className="awards-year" aria-labelledby={`awards-${year}`}>
    <h2 id={`awards-${year}`}>{year}</h2>
    <ul>{records.map(award=><li key={award.id}>
     <article className={award.image_url?'award-with-image':undefined}>
      <div className="award-copy">
       <p className="award-kind">{kindLabels[award.kind]}</p>
       <h3>{award.title}</h3>
       <p className="award-event">{award.event_name}
        {award.event_date&&<> · <time dateTime={award.event_date}>{dates.format(new Date(award.event_date+'T00:00:00Z'))}</time></>}
        {award.event_location&&<> · {award.event_location}</>}
       </p>
       <p className="award-recipient">{award.production_slug
        ? <a href={`${import.meta.env.BASE_URL}productions/${encodeURIComponent(award.production_slug)}/`}>{award.production_title}</a>
        : award.production_title||'KEMSOR Studios'}</p>
       {award.description&&<p className="award-description">{award.description}</p>}
       {award.event_url&&<a className="award-source" href={award.event_url}>Event details</a>}
      </div>
      {award.image_url&&<StudioImage className="award-image" src={award.image_url} alt={award.image_alt||''}/>}
     </article>
    </li>)}</ul>
   </section>)}
  </div>
 </div>;
}
