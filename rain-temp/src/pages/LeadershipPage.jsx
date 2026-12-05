import SectionSubmenu from '../SectionSubmenu';
import {InnerPageBanner} from '../ManagedHero';
import PageBreadcrumbs from '../PageBreadcrumbs';
import React from 'react';
import {ArrowRight,Award,Quote,Clapperboard,Film,Video} from 'lucide-react';
import {CmsText,useCms} from '../CmsContent';
import StudioImage from '../StudioImage';
import {cmsDocument,getSiteModule} from '../siteContent';
import {removeTrailingTitlePeriods} from '../hero-title';
import defaults from '../../../shared/leadership-content.json';
import './leadership-page.css';
import './leadership-refinement.css';
const content=cmsDocument('leadership',defaults);
export default function LeadershipPage(){
 const {entries}=useCms();
 const board=entries.filter(entry=>entry.type==='team'&&entry.metadata?.board_member===true);
 const suppliedPortrait=content.portrait===defaults.portrait;
 const {title}=getSiteModule('hero:leadership',{});
 const heading=removeTrailingTitlePeriods(typeof title==='string'&&title ? title : content.pageTitle);
 return <div className="leadership-page">
  <InnerPageBanner className="leadership-banner" headingId="leadership-title"
    breadcrumb={<PageBreadcrumbs page="leadership" label={content.pageTitle}/>}>
   <h1 id="leadership-title">{heading}</h1>
  </InnerPageBanner>
  <SectionSubmenu section="studio" page="leadership"/>
  <div className="leadership-width">
   <section className="leadership-profile" aria-labelledby="founder-name">
    <figure className="leadership-portrait"><StudioImage mediaSlot="LeadershipPortrait" src={content.portrait} srcSet={suppliedPortrait?[480,768,1023].map(width=>`/assets/leadership/dev-raturi-${width}.webp ${width}w`).join(', '):undefined} sizes="(max-width:760px) 90vw, 43vw" alt={content.portraitAlt} width="1023" height="1537" fetchPriority="high" decoding="async"/><figcaption><span>MR. {content.name.toUpperCase()}</span><span>{content.role}</span></figcaption></figure>
    <div className="leadership-biography"><p className="leadership-kicker leadership-role"><span/>{content.role}</p><h2 id="founder-name">{content.name}</h2><p className="leadership-tagline">{content.tagline}</p><div className="leadership-biography-copy">{content.paragraphs.map((paragraph,index)=><p key={index}>{paragraph}</p>)}</div><a className="leadership-text-link" href="#screen-work">Selected screen work <ArrowRight size={17} aria-hidden="true"/></a></div>
   </section>
  </div>
  <div className="leadership-highlights leadership-width"><section className="leadership-quote" aria-label="Founder's vision"><div className="leadership-quote-inner"><Quote size={32} strokeWidth={1.2} aria-hidden="true"/><blockquote><p>“{content.quote}”</p><footer>{content.name}<span>{content.role}, KEMSOR Studios</span></footer></blockquote></div></section></div>
  <div className="leadership-work-band">
  <header className="leadership-work-heading leadership-width" id="screen-work"><p className="leadership-kicker">ON SCREEN</p><h2 id="screen-work-heading">{content.workHeading}</h2></header>
  <section className="leadership-recognition leadership-width" aria-labelledby="honours-heading"><div className="leadership-honours"><Award size={33} strokeWidth={1.2} aria-hidden="true"/><p className="leadership-kicker">RECOGNITION</p><h2 id="honours-heading">{content.honoursHeading}</h2><ul>{content.honours.map((honour,index)=><li key={index}>{honour}</li>)}</ul></div></section>
  <section className="leadership-screen-work leadership-width" aria-labelledby="screen-work-heading"><Video className="leadership-screen-camera" size={420} strokeWidth={.65} aria-hidden="true"/><ol className="leadership-work-list">{content.screenWork.map((title,index)=><li key={index}><span className="leadership-work-icon" aria-hidden="true">{React.createElement([Clapperboard,Film,Video][index%3],{size:25,strokeWidth:1.5})}</span><h3>{title}</h3><span className="leadership-work-rule" aria-hidden="true"/></li>)}</ol></section>
  </div>
  {board.length>0&&<section className="leadership-width leadership-board" id="board" aria-labelledby="leadership-board-heading">
   <h2 id="leadership-board-heading">Board of Directors</h2>
   <div className="leadership-board-grid">
    {board.map(member=><article className="leadership-board-profile" id={`board-${member.slug}`} key={member.id}>
     {member.image_url&&<figure className="leadership-board-portrait"><StudioImage src={member.image_url} alt={member.image_alt||member.title} loading="lazy" decoding="async" width="640" height="800"/></figure>}
     <div>
      {member.metadata?.role&&<p className="leadership-kicker leadership-role"><span/>{member.metadata.role}</p>}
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
