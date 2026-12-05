import React,{useEffect,useRef,useState} from 'react';
import {useCookieConsent} from '../CookieConsent';
import {useCms} from '../CmsContent';
import {fetchShowreels,legacyShowreels,showreelClip} from '../showreels';
import SiteIcon from '../SiteIcon';
import StudioClipViewer from '../StudioClipViewer';
import ManagedHero from '../ManagedHero';
import './showreel-page.css';

const postedAtFormat=new Intl.DateTimeFormat('en-IN',{
 day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata',timeZoneName:'short',
});
const isExternal=url=>url&&new URL(url,location.origin).origin!==location.origin;

function ShowreelCard({clip,preferences,openPreferences,viewer}){
 const video=useRef(null);
 const externalAllowed=preferences?.externalMedia;
 const poster=externalAllowed||!isExternal(clip.poster)?clip.poster:undefined;
 const blocked=isExternal(clip.src)&&!externalAllowed;
 const label=clip.label||'Kemsor showreel';
 const captions=externalAllowed||!isExternal(clip.captions)?clip.captions:undefined;
 const enlarge=()=>{
  video.current.pause();
  viewer.current.open({...clip,label,poster,captions},video.current.currentTime);
 };
 return <article className="showreel-library-card">
  {(clip.label||clip.postedAt)&&<header className="showreel-library-details">
   {clip.label&&<h2>{clip.label}</h2>}
   {clip.postedAt&&<time className="showreel-library-posted" dateTime={clip.postedAt}>{postedAtFormat.format(new Date(clip.postedAt))}</time>}
  </header>}
  <div className="showreel-library-screen">
   {blocked?<button type="button" onClick={openPreferences}>Allow external media to watch</button>
    :<video ref={video} src={clip.src} poster={poster} controls controlsList="nofullscreen" playsInline preload="none" aria-label={label}>
     {captions&&<track kind="subtitles" src={captions} srcLang={clip.language||'en'} label={(clip.language||'en').toUpperCase()}/>}
    </video>}
   {!blocked&&<button type="button" className="showreel-library-enlarge" aria-label={`Enlarge ${label}`} title="Enlarge video" onClick={enlarge}><SiteIcon name="expand" size={16}/></button>}
  </div>
  {clip.description&&<p className="showreel-library-copy">{clip.description}</p>}
 </article>;
}

export default function ShowreelPage(){
 const {preferences,openPreferences}=useCookieConsent();
 const viewer=useRef(null);
 useCms();
 const [page,setPage]=useState(1);
 const [result,setResult]=useState(null);
 const [error,setError]=useState(false);
 const [retry,setRetry]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();
  fetchShowreels({page},controller.signal).then(setResult)
   .catch(()=>{if(!controller.signal.aborted)setError(true);});
  return()=>controller.abort();
 },[page,retry]);
 const clips=result?(result.configured?result.items.map(showreelClip):legacyShowreels()):[];
 const changePage=next=>{
  setResult(null);
  setPage(next);
  document.getElementById('showreel-library-title')?.focus();
 };
 return <>
  <ManagedHero heading={<h1 id="showreel-library-title" tabIndex={-1}>Kemsor Showreel</h1>}/>
  <div className="showreel-library">
  {error?<div role="alert"><p>Could not load the showreels.</p><button type="button" onClick={()=>{setError(false);setRetry(retry+1);}}>Try again</button></div>
   :!result?<p role="status">Loading showreels…</p>
   :!clips.length?<p role="status">No showreels are currently published.</p>
   :<div className="showreel-library-grid">{clips.map(clip=><ShowreelCard key={clip.id} clip={clip} preferences={preferences} openPreferences={openPreferences} viewer={viewer}/>)}</div>}
  <StudioClipViewer ref={viewer}/>
  {result&&(page>1||result.hasMore)&&<nav className="showreel-library-pages" aria-label="Showreel pages">
   <button type="button" disabled={page===1} onClick={()=>changePage(page-1)}>Previous</button>
   <span>Page {page}</span>
   <button type="button" disabled={!result.hasMore} onClick={()=>changePage(page+1)}>Next</button>
  </nav>}
  </div>
 </>;
}
