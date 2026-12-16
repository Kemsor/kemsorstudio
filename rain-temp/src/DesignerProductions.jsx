import React, {useEffect,useState} from 'react';
import defaults from '../../shared/home-work-in-frame.json';
import {cmsText,getSiteModule} from './siteContent';
import {useCms} from './CmsContent';
import StudioImage from './StudioImage';
import SiteIcon from './SiteIcon';
import {CTA} from './PageUI';
import './designer-productions.css';

const resolvePath = value => {
 const base=import.meta.env.BASE_URL;
 return base!=='/' && value.startsWith('/') && !value.startsWith(base) ? base+value.slice(1) : value;
};
const releaseDateFormat=new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const releaseNote=metadata=>{
 if(metadata?.release_note?.trim())return metadata.release_note.trim();
 if(!/^\d{4}-\d{2}-\d{2}$/.test(metadata?.release_date||''))return '';
 const date=new Date(`${metadata.release_date}T00:00:00Z`);
 if(Number.isNaN(date.getTime())||date.toISOString().slice(0,10)!==metadata.release_date)return '';
 return `${metadata.production_stage==='released'?'Released':'Release date'} · ${releaseDateFormat.format(date)}`;
};
const priorCopy = (key, fallback) => cmsText('DesignerProductions', key, fallback);
const imageSlot=item=>item.production||item.hasEditedImage?undefined:item.poster?'DesignerProductions-poster':'DesignerProductions-1';
const artworkKey=item=>`${item.id}:${item.image}`;

function NeighborArtwork({item}){
 if(!item?.image)return null;
 return <StudioImage
  mediaSlot={imageSlot(item)}
  src={item.image}
  alt=""
  altOverride=""
  loading="lazy"
 />;
}

export default function DesignerProductions({reduced=false}){
 const {entries}=useCms();
 const values=getSiteModule('home-work-in-frame',{});
 const copy=(field,key)=>values[field]??priorCopy(key,defaults[field]);
 const referenceSlides=defaults.slides.map((item,index)=>{
  const prefix=`slides.${item.id}.`;
  const value=key=>values[prefix+key];
  return {
   ...item,
   title:value('title')??(item.titleKey?cmsText('HomepageServiceData',item.titleKey,item.title):item.title),
   category:value('category')??(item.categoryKey?cmsText('HomepageServiceData',item.categoryKey,item.category):item.category),
   image:resolvePath(value('image')??item.image),
   hasEditedImage:Boolean(value('image')),
   alt:value('alt'),
   href:resolvePath(value('href')??item.href),
   note:item.id==='featured'?'':value('note')??item.note,
   position:value('position')??index+1,
   enabled:value('enabled')??true,
   showCaption:!item.poster||value('title')!==undefined||value('category')!==undefined,
  };
 }).filter(item=>item.enabled).sort((a,b)=>a.position-b.position);
 const featured=referenceSlides.find(item=>item.id==='featured');
 const productionSlides=entries.filter(entry=>entry.type==='production').map(entry=>{
  const isFeatured=['the-uttarakhand-story','uttarakhand-story'].includes(entry.slug)||entry.title.trim().toLowerCase()===defaults.slides[0].title.toLowerCase();
  const media=entry.metadata?.production_media;
  const poster=Array.isArray(media)?media.find(item=>item?.type==='poster'&&item.url):undefined;
  const fallback=isFeatured?featured:undefined;
  return {
   id:`production-${entry.id}`,
   title:entry.title,
   category:entry.metadata?.format||fallback?.category||'Production',
   image:poster?.url||entry.image_url||fallback?.image,
   alt:poster?.alt||entry.image_alt||fallback?.alt||'',
   href:resolvePath(`/productions/${entry.slug}/`),
   note:releaseNote(entry.metadata),
   poster:Boolean(poster||fallback?.poster),
   showCaption:true,
   production:true,
   replacesFeatured:isFeatured,
  };
 }).filter(item=>!item.replacesFeatured||values['slides.featured.deleted']!==true);
 const slides=[...productionSlides,...referenceSlides.filter(item=>item.id!=='featured'||!productionSlides.some(slide=>slide.replacesFeatured))];
 const [position,setPosition]=useState(0);
 const [paused,setPaused]=useState(false);
 const [portraitImages,setPortraitImages]=useState({});
 const count=slides.length;
 const active=count?position%count:0;
 const selected=slides[active];
 const hasFramedArtwork=item=>Boolean(item.production&&item.image&&(item.poster||portraitImages[artworkKey(item)]));
 const advance=direction=>setPosition(index=>(index+direction+count)%count);
 useEffect(()=>{
  if(reduced||paused||count<2)return;
  const timer=setInterval(()=>{if(!document.hidden)setPosition(index=>(index+1)%count);},5000);
  return()=>clearInterval(timer);
 },[reduced,paused,position,count]);
 if(values.enabled===false)return null;
 const buttonHref=values.buttonHref??defaults.buttonHref;
 return <section id="productions" className="motion-work" aria-labelledby="motion-work-title" data-reduced={reduced}>
  <div className="mw-layout">
   <div className="mw-intro">
    <span className="mw-pill"><SiteIcon name="scan" size={15}/>{copy('eyebrow','57eb1614793facc1')}</span>
    <p className="mw-eyebrow">{copy('eyebrow','f68dccc8bd02a991')}</p>
    <h2 id="motion-work-title">{copy('title','4bfeb5a2c769cf7b')}<br/><span className="heading-accent">{copy('accent','5e3ea49a74a344f7')}</span></h2>
    <p className="mw-description">{copy('description','c326534e81be93cb')}</p>
    {buttonHref&&<CTA href={resolvePath(buttonHref)} className="cta-white">{copy('buttonLabel','c582c4db08413e5f')}</CTA>}
   </div>
   {selected&&<div className="mw-gallery-wrap" onMouseEnter={()=>setPaused(true)} onMouseLeave={()=>setPaused(false)} onFocusCapture={()=>setPaused(true)} onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget))setPaused(false)}}>
    {selected.note&&<p className="mw-release-title">{selected.note}</p>}
    <div className="mw-gallery" role="region" aria-roledescription="carousel" aria-label="Productions and references" tabIndex={0} onKeyDown={event=>{if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();advance(event.key==='ArrowLeft'?-1:1)}}}>
     <div className="mw-frame"><div className="mw-slide-track" style={{transform:`translateX(-${active*100}%)`}}>{slides.map((item,index)=>{
      const imageKey=artworkKey(item);
      const framed=hasFramedArtwork(item);
      const neighbor=offset=>slides[(index+offset+count)%count];
      return <article key={item.id} className={`mw-card${active===index?' is-active':''}${framed?' mw-framed-art':''}${item.image?'':' mw-no-art'}`} aria-hidden={active!==index} aria-label={`${index+1} of ${count}`}>
       {framed&&count>1&&<div className="mw-backdrop" aria-hidden="true">
        <div className="mw-backdrop-prev"><NeighborArtwork item={neighbor(-1)}/></div>
        <div className="mw-backdrop-next"><NeighborArtwork item={neighbor(1)}/></div>
       </div>}
       {item.image&&<StudioImage
        mediaSlot={imageSlot(item)}
        src={item.image}
        alt={item.production?item.alt:item.poster?defaults.slides[0].alt:''}
        altOverride={item.production?undefined:item.alt}
        loading="lazy"
        width="640"
        height="900"
        onLoad={item.production&&!item.poster?event=>{
         const image=event.currentTarget;
         const portrait=image.naturalWidth<=image.naturalHeight;
         setPortraitImages(current=>Boolean(current[imageKey])===portrait?current:{...current,[imageKey]:portrait});
        }:undefined}
       />}
       {item.showCaption&&!framed&&<><span className="mw-scrim" aria-hidden="true"/><div className="mw-caption"><small>{item.category}</small><strong>{item.title}</strong>{!item.production&&!item.poster&&<span>{copy('referenceLabel','a933db72f5fd6764')}</span>}</div></>}
       {item.production&&item.image&&active===index&&<a className="mw-production-link" href={item.href} aria-label={`View production: ${item.title}`}/>}
      </article>;
     })}</div></div>
     {count>1&&<div className="mw-slide-controls"><button type="button" onClick={()=>advance(-1)} aria-label="Previous slide">←</button><span>{active+1} / {count}</span><button type="button" onClick={()=>advance(1)} aria-label="Next slide">→</button></div>}
    </div>
    <div className="mw-slide-details">
     {selected.showCaption&&hasFramedArtwork(selected)&&<div className="mw-framed-caption">
      <strong>{selected.title}</strong>
      <small>{selected.category}{!selected.production&&!selected.poster&&` · ${copy('referenceLabel','a933db72f5fd6764')}`}</small>
     </div>}
     {selected.href&&<a className="mw-format-link" href={selected.href}>{selected.production?"View production":`Explore ${selected.category}`}<SiteIcon name="arrow" size={18}/></a>}
    </div>
   </div>}
  </div>
 </section>;
}
