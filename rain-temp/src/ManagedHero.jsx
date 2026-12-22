import React, {Children, cloneElement, isValidElement, useId, useState} from 'react';
import {useCookieConsent} from './CookieConsent';
import {useReducedMotion} from './useMotion';
import PageBreadcrumbs from './PageBreadcrumbs';
import StudioImage from './StudioImage';
import {defaultHeroImages} from './default-hero-images';
import {currentPageContentKey,getSiteModule} from './siteContent';
import {isTextElement} from './TextMotion';
import {removeTrailingTitlePeriods} from './hero-title';
import {compactHeroImageMedia,mediaImageUrl} from '../../shared/media-images.js';
import './managed-hero.css';

function copyText(node) {
  if (typeof node==='string'||typeof node==='number') return String(node);
  if (Array.isArray(node)) return node.map(copyText).join(' ');
  if (!isValidElement(node)||node.props['aria-hidden']) return '';
  return node.type==='br'?' ':copyText(node.props.children);
}

function mainHeading(node) {
  if (!isValidElement(node)) return node;
  const parts=Children.toArray(node.props.children);
  const accent=parts.findIndex((part,index)=>
    isValidElement(part)&&part.type!=='br'&&
    typeof parts[index-1]==='string'&&/[.!?]$/.test(parts[index-1].trim()));
  return accent>0?parts.slice(0,accent):node;
}

function authoredBanner(source) {
  let heading,description,image;
  function visit(node) {
    if (!isValidElement(node)) return;
    if (!heading&&isTextElement(node,'h1')) heading=node;
    else if (heading&&!description&&isTextElement(node,'p')) description=node;
    if (!image&&(node.type==='img'||node.type===StudioImage)) image=node;
    if (typeof node.type==='string'||node.type===React.Fragment) Children.forEach(node.props.children,visit);
  }
  visit(source);
  return {heading,description,image};
}

function resolveAsset(url) {
  const base=import.meta.env.BASE_URL;
  return base!=='/'&&url.startsWith('/')&&!url.startsWith(base)?base+url.slice(1):url;
}

function BannerVideo({src}) {
  const [playing,setPlaying]=useState(false);
  const reduced=useReducedMotion();
  const {preferences}=useCookieConsent();
  const url=new URL(src,location.href);
  if(reduced||navigator.connection?.saveData||(url.origin!==location.origin&&!preferences?.externalMedia))return null;
  return <video src={src} muted autoPlay loop playsInline aria-hidden="true" preload="none"
    data-playing={playing} onPlaying={()=>setPlaying(true)} onError={()=>setPlaying(false)}/>;
}

export function InnerPageBanner({headingId, className, media, video, breadcrumb, children}) {
  const videoSrc=video&&resolveAsset(video);
  return <section className={className ? `inner-page-banner ${className}` : 'inner-page-banner'} aria-labelledby={headingId}>
    {(media||videoSrc)&&<div className="inner-page-banner-media">
      {media}
      {videoSrc&&<BannerVideo key={videoSrc} src={videoSrc}/>}
    </div>}
    <div className="inner-page-banner-copy">{children}</div>
    {breadcrumb ?? <PageBreadcrumbs page={document.body.dataset.page}/>}
  </section>;
}

export function ResponsiveHeroImage({src,alt,fallbackSrc}) {
  const [failedSrc,setFailedSrc]=useState(null);
  if(failedSrc===src&&fallbackSrc) {
    return <StudioImage src={fallbackSrc} alt="" fetchPriority="high" sizes="100vw"/>;
  }
  const onError=fallbackSrc&&fallbackSrc!==src?()=>setFailedSrc(src):undefined;
  const desktopSrc=mediaImageUrl(src,'banner');
  if(desktopSrc===src)return <StudioImage src={src} alt={alt} fetchPriority="high" sizes="100vw" onError={onError}/>;
  return <picture className="inner-page-hero-picture">
    <source media={compactHeroImageMedia} srcSet={mediaImageUrl(src,'article')}/>
    <img src={desktopSrc} alt={alt} fetchPriority="high" decoding="async" onError={onError}/>
  </picture>;
}

export default function ManagedHero({children, action, fallbackVideo, eyebrow, heading, title, description, image, id, breadcrumb, className, usePageSettings=true, responsiveCmsImage=false}) {
  const fallbackId=useId();
  const source=children?Children.only(children):null;
  const authored=source?authoredBanner(source):{};
  const pageKey=usePageSettings?currentPageContentKey():null;
  const settings=pageKey?getSiteModule(`hero:${pageKey}`,{}):{};
  const titleText=removeTrailingTitlePeriods(copyText(settings.title||title||mainHeading(heading||authored.heading))).replace(/\s+/g,' ');
  const descriptionText=copyText(settings.description||description||authored.description).replace(/\s+/g,' ').trim();
  const authoredHeading=heading||authored.heading;
  const headingId=id||authoredHeading?.props?.id||fallbackId;
  const backdrop=image||authored.image||defaultHeroImages[pageKey];
  const media=settings.image
    ?responsiveCmsImage
      ?<ResponsiveHeroImage src={settings.image} alt={settings.imageAlt||''} fallbackSrc={typeof backdrop==='string'?backdrop:undefined}/>
      :<img src={resolveAsset(settings.image)} alt={settings.imageAlt||''} fetchPriority="high"/>
    :typeof backdrop==='string'
      ?<StudioImage src={backdrop} alt="" fetchPriority="high" sizes="100vw"/>
      :isValidElement(backdrop)?cloneElement(backdrop,{sizes:'100vw',fetchPriority:'high'}):null;

  return <InnerPageBanner className={className} headingId={headingId} media={media} video={settings.video ?? (settings.image ? undefined : fallbackVideo)} breadcrumb={breadcrumb}>
    {eyebrow && <span className="banner-eyebrow">{eyebrow}</span>}
    <h1 id={headingId} tabIndex={authoredHeading?.props?.tabIndex}>{titleText}</h1>
    {descriptionText&&<p>{descriptionText}</p>}
    {action}
  </InnerPageBanner>;
}
