import {cmsText} from "./siteContent.js";
import StudioImage from './StudioImage';
import RollingLabel from './RollingLabel';
import MotionHeading from './TextMotion';
import React from 'react';
import SiteIcon from './SiteIcon';

export const Arrow = () => null;
export function FrameMark({ className = '' }) {
  return <SiteIcon name="scan" size={48} className={`frame-mark ${className}`} />;
}
export function CTA({ children = 'Start with a story', href = '/contact/#project-brief', className = '', tabIndex, 'aria-label': ariaLabel }) {
  return <a className={`creative-cta ${className}`} href={href} tabIndex={tabIndex} aria-label={ariaLabel}>{className.includes('cta-white')?<RollingLabel>{children}</RollingLabel>:<span>{children}</span>}<span className="cta-arrow"><SiteIcon name={href.includes('script')?'script':href.includes('productions')?'film':href.includes('contact')?'contact':href.includes('join')?'people':'partnership'}/></span></a>;
}
export function IndexLabel({ children, right }) {
  return <div className="index-label"><span>{children}</span>{right && <span className="index-right">{right}</span>}</div>;
}

export function TextLink({href,children}) {
 return <a className="line-link" href={href}>{children}<Arrow /></a>;
}
export function PageHero({eyebrow,title,accent,description,image,alt,caption='FROM IDEA TO SCREEN'}) {
 return <section className={`page-hero ${image?'':'page-hero-text'}`}>
  <div className="page-hero-docket"><a href="/">{cmsText("PageUI","ab186d849d736f0e","KEMSOR STUDIOS")}</a><span>{eyebrow}</span></div>
  <div className="page-hero-grid"><div className="page-hero-copy"><p className="page-eyebrow">{eyebrow}</p><MotionHeading as="h1" tabIndex="-1">{title}{accent&&<><br/><span>{accent}</span></>}</MotionHeading>{description&&<p className="page-lead">{description}</p>}</div>
   {image&&<figure className="page-hero-image"><StudioImage mediaSlot="PageUI-1" src={image} alt={alt||''} width="1672" height="941" fetchPriority="high" decoding="async"/><span className="page-image-bracket" aria-hidden="true"/><figcaption>{caption}<FrameMark/></figcaption></figure>}
  </div>
 </section>;
}
export function SectionHeading({index,label,title,description}) {
 return <><IndexLabel index={index}>{label}</IndexLabel><div className="page-section-heading" data-reveal><MotionHeading as="h2">{title}</MotionHeading>{description&&<p>{description}</p>}</div></>;
}
export function PageCTA({eyebrow='YOUR NEXT CHAPTER',title='What are you working on?',description='Start with a script, a concept or a production already in progress. Tell us where the work stands.',href='/contact/#project-brief',children='Start with a story'}) {
 return <section className="page-next page-section inner-closing"><IndexLabel index="+">{eyebrow}</IndexLabel><div className="page-next-layout" data-reveal><MotionHeading as="h2">{title}</MotionHeading><div><p>{description}</p><CTA href={href}>{children}</CTA></div><FrameMark className="page-next-mark"/></div></section>;
}
