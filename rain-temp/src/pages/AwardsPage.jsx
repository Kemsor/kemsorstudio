import React,{useEffect,useState} from 'react';
import {Trophy} from 'lucide-react';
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
 return <div className="awards-page">
  <InnerPageBanner className="inner-page-banner-compact" headingId="awards-title">
   <h1 id="awards-title">Awards</h1>
  </InnerPageBanner>
  <SectionSubmenu section="studio" page="awards"/>
  <div className="awards-directory">
   {failed?<p role="status">Awards are temporarily unavailable.</p>:
    !awards?<p role="status">Loading awards…</p>:
    !awards.length?<p>No awards or recognitions have been published yet.</p>:
    <ul className="awards-grid" role="list">{awards.map(award=><li key={award.id}>
     <article>
      <div className="award-artwork">
       {award.image_url?<StudioImage className="award-image" src={award.image_url} alt={award.image_alt||''}/>:<Trophy aria-hidden="true" size={36} strokeWidth={1.4}/>}
      </div>
      <div className="award-copy">
       <p className="award-kind">{kindLabels[award.kind]}</p>
       <h2>{award.title}</h2>
       <p className="award-event">{award.event_name} · {award.event_date
        ? <time dateTime={award.event_date}>{dates.format(new Date(award.event_date+'T00:00:00Z'))}</time>
        : award.event_year}
        {award.event_location&&<> · {award.event_location}</>}
       </p>
       <p className="award-recipient">{award.production_slug
        ? <a href={`${import.meta.env.BASE_URL}productions/${encodeURIComponent(award.production_slug)}/`}>{award.production_title}</a>
        : award.production_title||'KEMSOR Studios'}</p>
       {award.description&&<p className="award-description">{award.description}</p>}
       {award.event_url&&<a className="award-source" href={award.event_url}>Event details</a>}
      </div>
     </article>
    </li>)}</ul>}
  </div>
 </div>;
}
