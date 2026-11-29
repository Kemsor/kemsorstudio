import React from 'react';
import {ArrowLeft,ArrowUpRight,Play} from 'lucide-react';
import {ProductionCredits,ProductionRights,ProductionMedia,ProductionEvents} from '../ProductionExtras';
import ProductionGallery from '../ProductionGallery';
import {CmsText} from '../CmsContent';
import CmsVideo from '../CmsVideo';
import './production-detail.css';

const stageLabels={
 upcoming:'Upcoming',coming_soon:'Coming soon',in_development:'In development',
 in_pre_production:'Pre-production',in_production:'In production',
 in_post_production:'In post-production',released:'Released',
};
const dateFormat=new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});

export default function ProductionDetailPage(){
 const record=JSON.parse(document.getElementById('production-record')?.textContent||'null');
 if(!record)return <section className="production-detail"><h1>Production not found</h1><a href="/productions/">Explore productions</a></section>;
 const meta=record.metadata||{};
 const media=meta.production_media||[];
 const poster=media.find(item=>item.type==='poster'&&item.url);
 const artwork=poster?.url||record.image_url;
 const status=stageLabels[meta.production_stage];
 const releaseDate=meta.release_date?new Date(`${meta.release_date}T00:00:00Z`):null;
 const release=meta.release_note||(releaseDate&&!Number.isNaN(releaseDate.getTime())?`Release date · ${dateFormat.format(releaseDate)}`:'');
 const facts=[['Genres',meta.genres?.join(', ')],['Languages',meta.language],['Production year',meta.year]].filter(([,value])=>value);
 const hasOverview=Boolean(record.body||meta.rich_text||facts.length);
 const hasCredits=Boolean(meta.cast_credits?.length||meta.crew_credits?.length||meta.contributor_credits?.length);
 const showVideo=meta.video_url&&!media.some(item=>item.url===meta.video_url);
 const hasMedia=Boolean(media.length||meta.gallery?.length||showVideo);
 const hasVideo=Boolean(showVideo||media.some(item=>['trailer','teaser','behind_the_scenes'].includes(item.type)));
 const hasPress=Boolean(meta.epk_url||meta.epk_structured);
 const hasEvents=Boolean(meta.awards?.length||meta.screenings?.length);
 const hasRights=Boolean(meta.rights_summary||meta.rights_holder||meta.rights_status||meta.rights_territories||meta.platform_links?.length);
 const sections=[hasOverview&&['overview','Overview'],hasCredits&&['credits','Credits'],hasMedia&&['media','Media'],hasEvents&&['events','Awards & screenings'],hasRights&&['availability','Availability'],hasPress&&['press','Press kit']].filter(Boolean);

 return <article className="production-feature">
  <header className="pf-hero">
   {artwork&&<img className="pf-backdrop" src={artwork} alt="" aria-hidden="true" fetchPriority="low"/>}
   <div className="pf-shell">
    <a className="pf-back" href="/productions/"><ArrowLeft size={17} aria-hidden="true"/> All productions</a>
    <div className={artwork?'pf-hero-grid':'pf-hero-grid pf-hero-text-only'}>
     <div className="pf-intro">
      <div className="pf-meta">{meta.format&&<span>{meta.format}</span>}{status&&<span className="pf-status"><span aria-hidden="true"/>{status}</span>}</div>
      <h1>{record.title}</h1>
      {record.summary&&<p className="pf-logline">{record.summary}</p>}
      {release&&<p className="pf-release">{release}</p>}
      {(hasVideo||hasOverview||hasPress)&&<div className="pf-actions">
       {hasVideo?<a href="#media"><Play size={16} aria-hidden="true"/> Watch</a>:hasOverview&&<a href="#overview">Explore the film</a>}
       {hasPress&&<a className="pf-action-secondary" href="#press">Press kit <ArrowUpRight size={16} aria-hidden="true"/></a>}
      </div>}
     </div>
     {artwork&&<figure className="pf-artwork">
      <a href={artwork} target="_blank" rel="noopener noreferrer" aria-label={`View full artwork for ${record.title}`}>
       <img src={artwork} alt={poster?.alt||record.image_alt||`Poster for ${record.title}`} fetchPriority="high" decoding="async"/>
       <span className="pf-artwork-open" aria-hidden="true"><ArrowUpRight size={19}/></span>
      </a>
     </figure>}
    </div>
   </div>
  </header>
  {sections.length>1&&<nav className="pf-section-nav" aria-label="Production sections"><div className="pf-shell">
   {sections.map(([id,label])=><a key={id} href={`#${id}`}>{label}</a>)}
  </div></nav>}
  {sections.length>0&&<div className="production-detail pf-content">
   {hasOverview&&<section className="pf-overview" id="overview" aria-labelledby="pf-overview-title">
    <div>
     <h2 id="pf-overview-title">{record.body||meta.rich_text?'Synopsis':'Production details'}</h2>
     <CmsText richText={meta.rich_text} text={record.body}/>
    </div>
    {facts.length>0&&<dl className="pf-facts">{facts.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
   </section>}
   {hasCredits&&<div className="pf-section" id="credits"><ProductionCredits metadata={meta}/></div>}
   {hasMedia&&<div className="pf-section" id="media">
    {showVideo&&<section className="production-detail-video"><h2>Watch</h2><CmsVideo entry={record}/></section>}
    <ProductionMedia metadata={meta} record={record}/>
    <ProductionGallery images={meta.gallery||[]}/>
   </div>}
   {hasEvents&&<div className="pf-section" id="events"><ProductionEvents metadata={meta}/></div>}
   {hasRights&&<div className="pf-section" id="availability"><ProductionRights metadata={meta}/></div>}
   {hasPress&&<section className="production-press-kit" id="press"><h2>Press kit</h2><p>Official media materials for {record.title}.</p><div className="pf-press-actions">
    {meta.epk_structured&&<a href={`/productions/${record.slug}/press-kit/`} className="production-epk-download">View press kit <ArrowUpRight size={16} aria-hidden="true"/></a>}
    {meta.epk_url&&<a href={`/productions/${record.slug}/press-kit.pdf`} download className="production-epk-download">Download PDF</a>}
   </div></section>}
  </div>}
 </article>;
}
