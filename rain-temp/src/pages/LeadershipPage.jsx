import {InnerPageBanner} from '../ManagedHero';
import PageBreadcrumbs from '../PageBreadcrumbs';
import React from 'react';
import {ArrowRight,Award,Quote} from 'lucide-react';
import {CmsText,useCms} from '../CmsContent';
import StudioImage from '../StudioImage';
import {cmsDocument,getSiteModule} from '../siteContent';
import {removeTrailingTitlePeriods} from '../hero-title';
import defaults from '../../../shared/leadership-content.json';
import {mediaImageUrl} from '../../../shared/media-images.js';
import './leadership-page.css';
const content=cmsDocument('leadership',defaults);
export default function LeadershipPage(){
 const {entries}=useCms();
 const board=entries.filter(entry=>entry.type==='team'&&entry.metadata?.board_member===true);
 const {title,image,imageAlt}=getSiteModule('hero:leadership',{});
 const heading=removeTrailingTitlePeriods(typeof title==='string'&&title ? title : content.pageTitle);
 return <div className="leadership-page">
  <InnerPageBanner className="leadership-banner" headingId="leadership-title"
    media={<StudioImage src={image||'/assets/uttarakhand/himalayan-summits-1120.webp'} alt={imageAlt||''} sizes="100vw" fetchPriority="high"/>}
    breadcrumb={<PageBreadcrumbs page="leadership"/>}>
   <h1 id="leadership-title">{heading}</h1>
  </InnerPageBanner>
  <section className="leadership-width leadership-profile" aria-labelledby="founder-name">
   <figure className="founder-portrait">
    <StudioImage mediaSlot="LeadershipPortrait" src={content.portrait}
     sizes="(max-width: 760px) min(440px, 90vw), min(38vw, 480px)"
     alt={content.portraitAlt} width="1023" height="1537" fetchPriority="high" decoding="async"/>
   </figure>
   <header className="founder-heading">
    <p className="leadership-kicker">{content.role}</p>
    <h2 id="founder-name">{content.name}</h2>
    <p className="founder-tagline">{content.tagline}</p>
   </header>
   <div className="founder-story">
    {content.paragraphs.map((paragraph,index)=>paragraph&&<p key={index}>{paragraph}</p>)}
    <a href="#screen-work">{content.workHeading} <ArrowRight size={17} aria-hidden="true"/></a>
   </div>
  </section>
  <figure className="leadership-width founder-quote">
   <Quote size={35} strokeWidth={1.3} aria-hidden="true"/>
   <blockquote><p>{content.quote}</p></blockquote>
   <figcaption>{content.name} <span>{content.role}, KEMSOR Studios</span></figcaption>
  </figure>
  <div className="leadership-width leadership-credits" id="screen-work">
   <section aria-labelledby="screen-work-heading">
    <p className="leadership-kicker">On screen</p>
    <h2 id="screen-work-heading">{content.workHeading}</h2>
    <ol className="leadership-work-list">
     {content.screenWork.map((title,index)=><li key={index}>
      <span aria-hidden="true">{String(index+1).padStart(2,'0')}</span>{title}
     </li>)}
    </ol>
   </section>
   <section className="leadership-honours" aria-labelledby="honours-heading">
    <Award size={48} strokeWidth={1.25} aria-hidden="true"/>
    <p className="leadership-kicker">Recognition</p>
    <h2 id="honours-heading">{content.honoursHeading}</h2>
    <ul>{content.honours.map((honour,index)=><li key={index}>{honour}</li>)}</ul>
   </section>
  </div>
  {board.length>0&&<section className="leadership-width leadership-board" id="board" aria-labelledby="leadership-board-heading">
   <h2 id="leadership-board-heading">Board of Directors</h2>
   <div className="leadership-board-grid">
    {board.map(member=><article className="director-profile" id={`board-${member.slug}`} key={member.id}>
     {member.image_url&&<figure className="director-portrait"><StudioImage src={mediaImageUrl(member.image_url,'article')} alt={member.image_alt||member.title} loading="lazy" decoding="async" width="640" height="800"/></figure>}
     <div>
      {member.metadata?.role&&<p className="leadership-kicker">{member.metadata.role}</p>}
      <h3>{member.title}</h3>
      {member.summary&&<p>{member.summary}</p>}
      <CmsText text={member.body} richText={member.metadata?.rich_text}/>
     </div>
    </article>)}
   </div>
  </section>}
  <div className="leadership-width leadership-next"><a href="/about/">Explore the studio <ArrowRight size={18} aria-hidden="true"/></a><a href="/contact/">Connect with KEMSOR <ArrowRight size={18} aria-hidden="true"/></a></div>
 </div>;
}
