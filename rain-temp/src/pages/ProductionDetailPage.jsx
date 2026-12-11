import React from 'react';
import {ArrowUpRight,Play} from 'lucide-react';
import {InnerPageBanner} from '../ManagedHero';
import PageBreadcrumbs from '../PageBreadcrumbs';
import {ProductionCredits,ProductionRights,ProductionMedia,ProductionEvents} from '../ProductionExtras';
import ProductionGallery from '../ProductionGallery';
import PressReviewList from '../PressReviewList';
import {CmsText} from '../CmsContent';
import CmsVideo from '../CmsVideo';
import {productionDetailFacts} from '../../../shared/production-detail.js';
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
 const facts=productionDetailFacts(meta);
 const hasOverview=Boolean(meta.rich_text||(record.body&&record.body!==record.summary));
 const hasCredits=Boolean(meta.cast_credits?.length||meta.crew_credits?.length||meta.contributor_credits?.length);
 const showVideo=meta.video_url&&!media.some(item=>item.url===meta.video_url);
 const hasMedia=Boolean(media.length||meta.gallery?.length||showVideo);
 const hasTrailer=media.some(item=>item.type==='trailer');
 const hasVideo=Boolean(showVideo||hasTrailer||media.some(item=>['teaser','behind_the_scenes'].includes(item.type)));
 const watchLinks=(meta.platform_links||[]).filter(item=>item.kind==='watch'||item.kind==='tickets');
 const hasPress=Boolean(meta.epk_url||meta.epk_structured);
 const hasEvents=Boolean(meta.awards?.length||meta.screenings?.length);
 const hasRights=Boolean(meta.rights_summary||meta.rights_holder||meta.rights_status||meta.rights_territories||meta.platform_links?.length);
 const reviews=record.reviews||[];
 const sections=[record.summary&&hasOverview&&['overview','Overview'],hasCredits&&['credits','Credits'],hasMedia&&['media','Media'],hasEvents&&['events','Awards & screenings'],hasRights&&['availability','Availability'],reviews.length>0&&['reviews','Reviews'],hasPress&&['press','Press kit']].filter(Boolean);

 return <article className="production-feature">
  <InnerPageBanner className="pf-hero" headingId="production-title"
   breadcrumb={<PageBreadcrumbs parentPage="productions" label={record.title}/>}>
    {record.privatePreview&&<p className="pf-preview-label">Private website preview · <a href={`/admin/content/${record.id}`}>Back to editor</a></p>}
    <div className={artwork?'pf-hero-grid':'pf-hero-grid pf-hero-text-only'}>
     <div className="pf-intro">
      <div className="pf-meta">{meta.format&&<span>{meta.format}</span>}{status&&<span className="pf-status"><span aria-hidden="true"/>{status}</span>}</div>
      <h1 id="production-title">{record.title}</h1>
      {facts.length>0&&<dl className="pf-facts">{facts.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
      {record.summary?<p className="pf-logline">{record.summary}</p>:hasOverview&&<CmsText richText={meta.rich_text} text={record.body}/>}
      {release&&<p className="pf-release">{release}</p>}
      {(hasVideo||watchLinks.length>0||hasPress)&&<div className="pf-actions">
       {hasVideo&&<a href={hasTrailer?'#production-trailers':'#media'}><Play size={16} aria-hidden="true"/> {hasTrailer?'Watch trailer':'Watch video'}</a>}
       {watchLinks.map((item,index)=><a key={index} href={item.url} target="_blank" rel="noopener noreferrer">{item.label} <ArrowUpRight size={16} aria-hidden="true"/></a>)}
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
  </InnerPageBanner>
  {(sections.length>1||reviews.length>0)&&<nav className="pf-section-nav" aria-label="Production sections"><div className="pf-shell">
   {sections.map(([id,label])=><a key={id} href={`#${id}`}>{label}</a>)}
  </div></nav>}
  {sections.length>0&&<div className="production-detail pf-content">
   {record.summary&&hasOverview&&<section className="pf-overview" id="overview" aria-labelledby="pf-overview-title">
    <div>
     <h2 id="pf-overview-title">{record.body||meta.rich_text?'Synopsis':'Production details'}</h2>
     <CmsText richText={meta.rich_text} text={record.body}/>
    </div>
   </section>}
   {hasCredits&&<div className="pf-section" id="credits"><ProductionCredits metadata={meta}/></div>}
   {hasMedia&&<div className="pf-section" id="media">
    {showVideo&&<section className="production-detail-video"><h2>Watch</h2><CmsVideo entry={record}/></section>}
    <ProductionMedia metadata={meta} record={record}/>
    <ProductionGallery images={meta.gallery||[]}/>
   </div>}
   {hasEvents&&<div className="pf-section" id="events"><ProductionEvents metadata={meta}/></div>}
   {hasRights&&<div className="pf-section" id="availability"><ProductionRights metadata={meta}/></div>}
   {reviews.length>0&&<section className="press-reception" id="reviews" aria-labelledby="press-reception-title">
    <h2 id="press-reception-title">Critical Reception</h2>
    <PressReviewList reviews={reviews}/>
   </section>}
   {hasPress&&<section className="production-press-kit" id="press"><h2>Press kit</h2><p>Official media materials for {record.title}.</p><div className="pf-press-actions">
    {meta.epk_structured&&<a href={`/productions/${record.slug}/press-kit/`} className="production-epk-download">View press kit <ArrowUpRight size={16} aria-hidden="true"/></a>}
    {meta.epk_url&&<a href={`/productions/${record.slug}/press-kit.pdf`} download className="production-epk-download">Download PDF</a>}
   </div></section>}
  </div>}
 </article>;
}
