import React,{useEffect,useState} from 'react';
import {useCookieConsent} from '../CookieConsent';
import {useCms} from '../CmsContent';
import {fetchShowreels,legacyShowreels,showreelClip} from '../showreels';
import './showreel-page.css';

const dateFormat=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const isExternal=url=>url&&new URL(url,location.origin).origin!==location.origin;

function ShowreelCard({clip,preferences,openPreferences}){
 const externalAllowed=preferences?.externalMedia;
 const poster=externalAllowed||!isExternal(clip.poster)?clip.poster:undefined;
 const blocked=isExternal(clip.src)&&!externalAllowed;
 return <article className="showreel-library-card">
  <div className="showreel-library-screen">
   {blocked?<button type="button" onClick={openPreferences}>Allow external media to watch</button>
    :<video src={clip.src} poster={poster} controls playsInline preload="none" aria-label={clip.label}>
     {clip.captions&&(externalAllowed||!isExternal(clip.captions))&&<track kind="subtitles" src={clip.captions} srcLang={clip.language||'en'} label={(clip.language||'en').toUpperCase()}/>}
    </video>}
  </div>
  <div className="showreel-library-copy">
   <h2>{clip.label}</h2>
   {clip.description&&<p>{clip.description}</p>}
   {clip.date&&<time dateTime={clip.date}>{dateFormat.format(new Date(clip.date+'T00:00Z'))}</time>}
  </div>
 </article>;
}

export default function ShowreelPage(){
 const {preferences,openPreferences}=useCookieConsent();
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
 return <div className="showreel-library">
  <header className="showreel-library-header">
   <h1 id="showreel-library-title" tabIndex={-1}>Kemsor Showreel</h1>
  </header>
  {error?<div role="alert"><p>Could not load the showreels.</p><button type="button" onClick={()=>{setError(false);setRetry(retry+1);}}>Try again</button></div>
   :!result?<p role="status">Loading showreels…</p>
   :!clips.length?<p role="status">No showreels are currently published.</p>
   :<div className="showreel-library-grid">{clips.map(clip=><ShowreelCard key={clip.id} clip={clip} preferences={preferences} openPreferences={openPreferences}/>)}</div>}
  {result&&(page>1||result.hasMore)&&<nav className="showreel-library-pages" aria-label="Showreel pages">
   <button type="button" disabled={page===1} onClick={()=>changePage(page-1)}>Previous</button>
   <span>Page {page}</span>
   <button type="button" disabled={!result.hasMore} onClick={()=>changePage(page+1)}>Next</button>
  </nav>}
 </div>;
}
