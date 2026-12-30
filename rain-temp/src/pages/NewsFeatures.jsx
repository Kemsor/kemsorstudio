import React,{useEffect,useRef,useState} from 'react';
import {ArrowUpRight,Pause,Play} from 'lucide-react';
import {cmsApi} from '../CmsContent';
import {mediaImageUrl} from '../../../shared/media-images.js';

const pressDate=new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});

export function PressCoverage(){
 const grid=useRef(null);
 const [articles,setArticles]=useState([]);
 const [columns,setColumns]=useState(0);
 const [batches,setBatches]=useState(1);
 const [hasMore,setHasMore]=useState(true);
 const [failed,setFailed]=useState(false);
 const count=columns*2*batches;
 const loading=hasMore&&articles.length<count&&!failed;
 useEffect(()=>{
  const element=grid.current;
  const observer=new ResizeObserver(()=>{
   const tracks=getComputedStyle(element).gridTemplateColumns;
   setColumns(tracks.split(' ').length);
  });
  observer.observe(element);
  return ()=>observer.disconnect();
 },[]);
 useEffect(()=>{
  if(!loading)return;
  const controller=new AbortController();
  const limit=Math.min(count-articles.length,60);
  fetch(cmsApi+'/news-coverage?limit='+limit+'&offset='+articles.length,{signal:controller.signal})
   .then(response=>response.ok?response.json():null)
   .then(data=>{
    if(controller.signal.aborted)return;
    if(!Array.isArray(data?.articles))throw new Error('Invalid article list');
    setArticles(previous=>[...previous,...data.articles]);
    setHasMore(Boolean(data.hasMore&&data.articles.length));
   })
   .catch(()=>{if(!controller.signal.aborted)setFailed(true);});
  return ()=>controller.abort();
 },[articles.length,count,loading]);
 return <section className="newsroom-section newsroom-coverage" id="in-the-press" aria-labelledby="coverage-title">
  <h2 id="coverage-title">Kemsor in the Press</h2>
  {!hasMore&&!articles.length&&<p>Articles about Kemsor from other publications will appear here.</p>}
  <div ref={grid} id="press-articles" className="newsroom-card-grid" aria-busy={loading}>
   {articles.slice(0,count).map(article=><article className="newsroom-news-card" key={article.id}>
    <a className="newsroom-card-story" href={article.url} target="_blank" rel="noopener noreferrer">
     {article.has_banner===1&&<img src={cmsApi+'/news-coverage/'+article.id+'/banner?v='+article.revision} alt="" loading="lazy"/>}
     <div className="newsroom-card-copy">
      <p className="newsroom-story-meta coverage-source"><span>{article.publisher}</span><ArrowUpRight size={17} aria-hidden="true"/></p>
      {article.original_date&&<time className="coverage-date" dateTime={article.original_date}>{pressDate.format(new Date(article.original_date))}</time>}
      <h3>{article.title}</h3>
      {article.summary&&<p className="newsroom-card-summary">{article.summary}</p>}
      <span className="newsroom-visually-hidden">Opens in a new tab</span>
     </div>
    </a>
   </article>)}
  </div>
  {failed&&<p role="alert">Could not load press coverage.</p>}
  {(hasMore||articles.length>count)&&columns>0&&<button type="button" aria-controls="press-articles"
   className="newsroom-load-more" disabled={loading}
   onClick={()=>failed?setFailed(false):setBatches(n=>n+1)}>
   {failed?'Try again':loading?'Loading…':'View all'}
  </button>}
 </section>;
}

export function MediaPartners({entries}){
 const [paused,setPaused]=useState(false);
 const [failed,setFailed]=useState([]);
 const partners=entries.filter(entry=>entry.type==='media_partner'&&entry.image_url&&!failed.includes(entry.image_url));
 if(!partners.length)return null;
 const sliding=partners.length>1;
 return <section className="media-partners newsroom-section" id="media-partners" aria-labelledby="partners-heading">
  <div className="media-partners-heading">
   <h2 id="partners-heading">Media partners</h2>
   {sliding&&<button type="button" onClick={()=>setPaused(value=>!value)} aria-label={paused?'Play partner logos':'Pause partner logos'}>
    {paused?<Play size={16}/>:<Pause size={16}/>}
   </button>}
  </div>
  <div className="media-partners-window">
   <div className={'media-partners-track'+(paused?' is-paused':'')+(sliding?'':' single-logo')}
    style={{'--partner-duration':Math.max(14,partners.length*4)+'s'}}>
    {Array.from({length:sliding?4:1},(_,copy)=><div className="media-partners-set" key={copy} aria-hidden={copy>0}>
     {partners.map(({id,title,image_url,metadata})=>{
      const logo=<img alt={title} src={mediaImageUrl(image_url,'card')} decoding="async"
       onError={()=>setFailed(list=>list.includes(image_url)?list:[...list,image_url])}/>;
      return metadata?.website_url?.startsWith('https://')
       ?<a key={id} className="media-partner-logo" href={metadata.website_url} target="_blank" rel="noopener noreferrer" tabIndex={copy?-1:0}>{logo}</a>
       :<div key={id} className="media-partner-logo">{logo}</div>;
     })}
    </div>)}
   </div>
  </div>
 </section>;
}
