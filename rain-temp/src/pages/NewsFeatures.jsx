import React,{useEffect,useState} from 'react';
import {ArrowUpRight,Pause,Play} from 'lucide-react';
import {cmsApi} from '../CmsContent';
import {mediaImageUrl} from '../../../shared/media-images.js';

export function PressCoverage(){
 const [articles,setArticles]=useState(null);
 const [count,setCount]=useState(6);
 useEffect(()=>{
  const controller=new AbortController();
  fetch(cmsApi+'/news-coverage',{signal:controller.signal})
   .then(response=>response.ok?response.json():null)
   .then(data=>setArticles(Array.isArray(data?.articles)?data.articles:false))
   .catch(()=>{if(!controller.signal.aborted)setArticles(false);});
  return ()=>controller.abort();
 },[]);
 if(articles===false)return null;
 if(!articles)return <section id="in-the-press" className="newsroom-section newsroom-coverage" aria-busy="true"><h2>Kemsor in the Press</h2></section>;
 return <section className="newsroom-section newsroom-coverage" id="in-the-press" aria-labelledby="coverage-title">
  <h2 id="coverage-title">Kemsor in the Press</h2>
  {!articles.length&&<p>Articles about Kemsor from other publications will appear here.</p>}
  <div className="newsroom-card-grid">
   {articles.slice(0,count).map(article=><article className="newsroom-news-card" key={article.id}>
    <a className="newsroom-card-story" href={article.url} target="_blank" rel="noopener noreferrer">
     {article.has_banner===1&&<img src={cmsApi+'/news-coverage/'+article.id+'/banner?v='+article.revision} alt="" loading="lazy"/>}
     <div className="newsroom-card-copy">
      <p className="newsroom-story-meta coverage-source"><span>{article.publisher}</span><ArrowUpRight size={17} aria-hidden="true"/></p>
      <h3>{article.title}</h3>
      {article.summary&&<p className="newsroom-card-summary">{article.summary}</p>}
      <span className="newsroom-visually-hidden">Opens in a new tab</span>
     </div>
    </a>
   </article>)}
  </div>
  {articles.length>count&&<button className="newsroom-load-more" onClick={()=>setCount(n=>n+6)}>More press coverage</button>}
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
