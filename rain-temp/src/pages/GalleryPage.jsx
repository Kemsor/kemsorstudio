import React,{useEffect,useRef,useState} from 'react';
import {ArrowUpRight,Play} from 'lucide-react';
import SiteIcon from '../SiteIcon';
import StudioClipViewer from '../StudioClipViewer';
import {useCookieConsent} from '../CookieConsent';
import {showreelClip} from '../showreels';
import {showreelCategory} from '../../../shared/gallery-categories.js';
import PageBreadcrumbs from '../PageBreadcrumbs';
import './gallery-page.css';

const dateFormat=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const previewPosters=new Map([
 ['/assets/motion-films/city-conversation.webp','/assets/gallery/city-stories.webp'],
 ['/assets/motion-films/period-intrigue.webp','/assets/gallery/period-worlds.webp'],
 ['/assets/motion-films/field-encounter.webp','/assets/gallery/stories-in-motion.webp'],
 ['/assets/motion-films/theatre-facade-960.webp','/assets/gallery/big-screen.webp'],
]);

function GalleryCard({item,viewer}){
 const player=useRef(null);
 const {preferences,openPreferences}=useCookieConsent();
 const clip=item.category===showreelCategory?showreelClip(item):null;
 const external=url=>url&&new URL(url,location.origin).origin!==location.origin;
 const available=url=>preferences?.externalMedia||!external(url);
 const picture=item.image_id?`/media/${item.image_id}`:clip?.poster;
 const imageUrl=available(picture)?picture:undefined;
 const previewUrl=imageUrl&&(item.image_id?`${imageUrl}?view=gallery`:previewPosters.get(imageUrl)||imageUrl);
 const photo=previewUrl&&<img src={previewUrl} alt={item.alt||''} loading="lazy" decoding="async"/>;
 const date=dateFormat.format(new Date(item.item_date+'T00:00Z'));
 const video=item.kind==='video';
 const videoUrl=clip?.src||(item.video_id?`/media/${item.video_id}/video.mp4`:undefined);
 const captions=available(clip?.captions)?clip?.captions:undefined;
 const destination=item.destination&&item.destination!==videoUrl?item.destination:undefined;
 const title=item.title||(clip?'KEMSOR showreel':'Gallery video');
 const enlarge=()=>{
  player.current.pause();
  viewer.current.open({...clip,src:videoUrl,poster:imageUrl,label:title,captions},player.current.currentTime);
 };
 return <article className="studio-gallery-card">
  {videoUrl?<div className="studio-gallery-media">
   {available(videoUrl)?<>
    <video ref={player} src={videoUrl} poster={previewUrl} controls controlsList="nofullscreen" playsInline preload="none" aria-label={title}>
     {captions&&<track kind="subtitles" src={captions} srcLang={clip.language||'en'} label={(clip.language||'en').toUpperCase()}/>}
    </video>
    <button type="button" className="studio-gallery-enlarge" aria-label={`Enlarge ${title}`} title="Enlarge video" onClick={enlarge}><SiteIcon name="expand" size={16}/></button>
   </>:<button type="button" className="studio-gallery-video-placeholder" onClick={openPreferences}>Allow external media to watch</button>}
  </div>:video?<div className="studio-gallery-media">
   {photo||<div className="studio-gallery-video-placeholder"><Play size={32} aria-hidden="true"/></div>}
  </div>:item.destination?<a className="studio-gallery-media" href={item.destination} aria-label={`Open ${item.title}`}>{photo}</a>:<div className="studio-gallery-media">{photo}</div>}
  <div className="studio-gallery-card-details">
   <h3>{title}</h3>
   <time dateTime={item.item_date}>{date}</time>
   {item.description&&<p>{item.description}</p>}
   {destination&&<a className="studio-gallery-watch" href={destination} aria-label={video?`View ${item.title}`:`Visit link for ${item.title}`}>{video?'View':'Visit link'} <ArrowUpRight size={16} aria-hidden="true"/></a>}
  </div>
 </article>;
}

export default function GalleryPage(){
 const viewer=useRef(null);
 const [category,setCategory]=useState(()=>new URLSearchParams(location.search).get('category')||'');
 const [categories,setCategories]=useState([]);
 const [year,setYear]=useState('');
 const [kind,setKind]=useState('');
 const [page,setPage]=useState(1);
 const [years,setYears]=useState([]);
 const [result,setResult]=useState(null);
 const [error,setError]=useState(false);
 const [retry,setRetry]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();
  const query=new URLSearchParams({category,year,kind,page:String(page)});
  fetch(`/api/gallery?${query}`,{signal:controller.signal})
   .then(response=>{if(!response.ok)throw new Error('Gallery unavailable');return response.json();})
   .then(data=>{setYears(data.years);setCategories(data.categories);setResult(data);})
   .catch(()=>{if(!controller.signal.aborted)setError(true);});
  return ()=>controller.abort();
 },[category,page,year,kind,retry]);
 const changePage=next=>{setResult(null);setError(false);setPage(next);};
 const changeFilter=(update,value)=>{changePage(1);update(value);};
 const changeCategory=value=>{
  changeFilter(setCategory,value);
  setKind('');
  setYear('');
  const url=new URL(location.href);
  if(value)url.searchParams.set('category',value);
  else url.searchParams.delete('category');
  history.replaceState(history.state,'',url);
 };
 const groups=new Map();
 for(const item of result?.items||[]){
  const itemYear=item.item_date.slice(0,4);
  if(!groups.has(itemYear))groups.set(itemYear,[]);
  groups.get(itemYear).push(item);
 }
 return <div className="studio-gallery">
  <header className="studio-gallery-heading">
   <PageBreadcrumbs page="gallery"/>
   <h1>Gallery</h1>
   <div className="studio-gallery-filters">
    <label>Category
     <select value={category} onChange={event=>changeCategory(event.target.value)}>
      <option value="">All categories</option>
      {categories.map(option=><option key={option.slug} value={option.slug}>{option.name}</option>)}
      {category&&!categories.some(option=>option.slug===category)&&<option value={category}>{category===showreelCategory?'KEMSOR Showreel':category}</option>}
     </select>
    </label>
    {category!==showreelCategory&&<label>Media type
     <select value={kind} onChange={event=>changeFilter(setKind,event.target.value)}>
      <option value="">All media</option><option value="photo">Photos</option><option value="video">Videos</option>
     </select>
    </label>}
    {!!years.length&&<label>Browse by year
     <select value={year} onChange={event=>changeFilter(setYear,event.target.value)}>
      <option value="">All years</option>
      {years.map(value=><option key={value} value={value}>{value}</option>)}
     </select>
    </label>}
   </div>
  </header>
  {error?<div role="alert"><p>Could not load the gallery.</p><button type="button" onClick={()=>{setError(false);setRetry(value=>value+1);}}>Try again</button></div>
   :!result?<p role="status">Loading gallery…</p>
   :!groups.size?<p className="studio-gallery-empty" role="status">{category||year||kind?'No gallery items match these filters.':'No gallery items have been published yet.'}</p>
   :[...groups].map(([heading,items])=><section key={heading} aria-labelledby={`gallery-${heading}`}>
    <h2 id={`gallery-${heading}`}>{heading}</h2>
    <div className="studio-gallery-grid">{items.map(item=><GalleryCard key={item.id} item={item} viewer={viewer}/>)}</div>
   </section>)}
  <StudioClipViewer ref={viewer}/>
  {result&&(result.hasMore||page>1)&&<nav className="studio-gallery-pages" aria-label="Gallery pages">
   <button type="button" disabled={page===1} onClick={()=>changePage(page-1)}>Previous</button>
   <span>Page {page}</span>
   <button type="button" disabled={!result.hasMore} onClick={()=>changePage(page+1)}>Next</button>
  </nav>}
 </div>;
}
