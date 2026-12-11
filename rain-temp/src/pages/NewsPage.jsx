import {blogCategoryNames} from '../blogCategories.js';
import {cmsText,cmsData} from "../siteContent.js";
import React,{useEffect,useState} from 'react';
import {studioNewsHref} from '../../../shared/press-releases.js';
import {compactHeroImageMedia,mediaImageUrl} from '../../../shared/media-images.js';
import StudioImage from '../StudioImage';
import MotionHeading from '../TextMotion';
import {TextLink} from '../PageUI';
import {CmsText,useCms} from '../CmsContent';
import {getStudioContacts} from '../studioContact';
import NewsAlertsForm from '../NewsAlertsForm';
import ManagedHero from '../ManagedHero';
import PageBreadcrumbs from '../PageBreadcrumbs';
import {isPressResource} from '../pressResources';
import './news-page.css';
import './newsroom-content.css';


const stages=cmsData(()=>([['in_development',cmsText("NewsPage","15df2df005da0780","Development")],['in_pre_production',cmsText("NewsPage","cea14036e75768e8","Pre-Production")],['in_production',cmsText("NewsPage","ee3c604cb7ffbdd2","Filming")],['in_post_production',cmsText("NewsPage","863941d9ccb5428d","Post-Production")],['released',cmsText("NewsPage","aeae1933a97921cc","Released")]]));
const clean=value=>String(value||'').toLowerCase().replace(/[^a-z]/g,'');
const categoriesOf=entry=>[...new Set(blogCategoryNames(entry.metadata).map(name=>/^pressreleases?$/.test(clean(name))?'Press Release':name))];
const categoryOf=entry=>categoriesOf(entry).join(' · ')||'News';
const date=value=>{if(!value)return '';const time=new Date(value.includes('T')?value:value.replace(' ','T')+'Z');return Number.isNaN(time.getTime())?'':new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:cmsText("NewsPage","dc472cff8d8e6ed9","Asia/Kolkata")}).format(time);};
const storyHref = story => studioNewsHref(story.slug, import.meta.env.BASE_URL);
const sectionAnchors = new Set(['latest','slate-tracker','get-alerts']);
const publishedNews = entries => entries.filter(entry=>entry.type==='news')
 .sort((a,b)=>String(b.published_at||'').localeCompare(String(a.published_at||''))||b.id-a.id);

function RelatedNews({story, entries, connected}) {
 const categories = new Set(categoriesOf(story).map(clean));
 const matches = entry => categoriesOf(entry).some(category => categories.has(clean(category)));
 const related = publishedNews(entries).filter(entry => entry.slug !== story.slug)
  .sort((a,b)=>Number(matches(b))-Number(matches(a))).slice(0,3);
 return <aside className="news-related" aria-labelledby="related-news-title">
  <h2 id="related-news-title">Related news</h2>
  {related.length ? <ul>
   {related.map(entry=><li key={entry.id}>
    <a href={storyHref(entry)}>
     <span className="newsroom-story-meta">{categoryOf(entry)}{entry.published_at && <> · <time>{date(entry.published_at)}</time></>}</span>
     <span>{entry.title}</span>
    </a>
   </li>)}
  </ul> : <p>{connected ? 'No related stories yet.' : 'Loading related news…'}</p>}
 </aside>;
}

function NewsHeroImage({story,fetchPriority}) {
 return <picture className="news-article-picture">
  <source media={compactHeroImageMedia} srcSet={mediaImageUrl(story.image_url,'article')}/>
  <img className="news-article-image" data-story={story.slug} src={mediaImageUrl(story.image_url,'banner')}
   alt={story.image_alt || ''} fetchPriority={fetchPriority} decoding="async"/>
 </picture>;
}

export function NewsArticlePage() {
 const {entries, connected} = useCms();
 const story = JSON.parse(document.getElementById('news-record')?.textContent || 'null');
 if (!story) return null;
 const {metadata} = story;
 const photo = metadata.article_photo_url;
 return <>
  <ManagedHero title={story.title} description={story.summary} usePageSettings={false}
   image={story.image_url ? <NewsHeroImage story={story}/> : undefined}
   breadcrumb={<PageBreadcrumbs parentPage="news" label={story.title}/>}/>
  <div className="news-article-page">
   <div className="news-article-layout">
    <article className="news-article" data-story={story.slug}>
     <p className="newsroom-story-meta">{categoryOf(story)}{story.published_at && <> · <time dateTime={story.published_at}>{date(story.published_at)}</time></>}</p>
     <div className="news-article-body">
      <CmsText text={story.body} richText={metadata.rich_text}/>
      {typeof photo==='string' && /^\/media\/\d+$/.test(photo) && <figure className="news-story-photo"><StudioImage src={mediaImageUrl(photo,'article')} alt={metadata.article_photo_alt || ''} loading="lazy"/></figure>}
      {metadata.pdf_url && <a className="line-link" href={metadata.pdf_url} target="_blank" rel="noopener noreferrer">{cmsText("NewsPage","052e6db4727e5920","Download PDF")}</a>}
     </div>
    </article>
    <RelatedNews story={story} entries={entries} connected={connected}/>
   </div>
  </div>
 </>;
}
export function NewsPage() {
 const {entries,settings,connected}=useCms();
 const {email:studioEmail}=getStudioContacts(settings);
 const [category,setCategory]=useState('All'),[search,setSearch]=useState(''),[count,setCount]=useState(6),[stage,setStage]=useState('all');
 const [hasPressReviews,setHasPressReviews]=useState(false);
 const news=publishedNews(entries);
 const categories=['All',...new Set([...news.flatMap(categoriesOf),...(category==='All'?[]:[category])])];
 const filtered=news.filter(entry=>(category==='All'||categoriesOf(entry).some(name=>clean(name)===clean(category)))&&`${entry.title} ${entry.summary} ${entry.body}`.toLowerCase().includes(search.trim().toLowerCase()));
 const productions=entries.filter(entry=>entry.type==='production'&&(stage==='all'||entry.metadata?.production_stage===stage));
 useEffect(()=>{setCount(6);},[category,search]);
 useEffect(()=>{
  const controller=new AbortController();
  fetch('/api/press-reviews?summary=1',{signal:controller.signal})
   .then(response=>response.ok?response.json():null)
   .then(data=>{if(data&&!controller.signal.aborted)setHasPressReviews(data.available||data.submissionsOpen);})
   .catch(()=>{});
  return ()=>controller.abort();
 },[]);
 useEffect(()=>{
  const oldSlug = new URLSearchParams(location.search).get('post');
  const hash = location.hash.slice(1);
  const entry = oldSlug
   ? news.find(item => item.metadata?.legacy_blog_slug === oldSlug || item.slug === oldSlug)
   : !sectionAnchors.has(hash) && news.find(item => item.slug === hash);
  if (entry) location.replace(storyHref(entry));
 },[news]);
 const browsing=category!=='All'||Boolean(search.trim());
 return <div className="newsroom-content-page">
  <div className="newsroom-editorial newsroom-shell">
   <header className="newsroom-masthead">
    <PageBreadcrumbs page="news"/>
    <div>
     <h1>News</h1>
     <p>{cmsText("NewsPage","50124190bcda2e88","Announcements and production updates from KEMSOR Studios.")}</p>
    </div>
    <nav className="newsroom-jump-nav" aria-label="News sections">
     <a href="#latest">Latest news</a>
     {entries.some(isPressResource)&&<a href={`${import.meta.env.BASE_URL}press-resources/`}>Press resources</a>}
     {hasPressReviews&&<a href={`${import.meta.env.BASE_URL}press-reviews/`}>Press Reviews</a>}
     <a href="#slate-tracker">{cmsText("NewsPage","958f39ad8d0f1ae6","Slate Tracker")}</a>
     <a href="#get-alerts">{cmsText("NewsPage","d2c2d17fbf5dca18","Get Alerts")}</a>
    </nav>
   </header>
   <section className="newsroom-latest" id="latest" aria-labelledby="newsroom-latest-title">
    <h2 className="newsroom-visually-hidden" id="newsroom-latest-title">Latest news</h2>
    {news.length>0&&<div className="newsroom-toolbar">
     {categories.length>1&&<div className="newsroom-category-filters" role="group" aria-label="Filter news by category">
      {categories.map(value=><button type="button" key={value} aria-pressed={category===value} onClick={()=>setCategory(value)}>{value}</button>)}
     </div>}
     <label className="newsroom-search">
      <span className="newsroom-visually-hidden">Search news</span>
      <input type="search" placeholder="Search news" value={search} maxLength={150} onChange={event=>setSearch(event.target.value)}/>
     </label>
    </div>}
    <p role="status" className={browsing||!connected?'newsroom-results':'newsroom-visually-hidden'}>
     {connected?`${filtered.length} ${filtered.length===1?'story':'stories'}`:'Loading news…'}
    </p>
    {!news.length&&connected&&<div className="newsroom-empty-state">
     <h3>{cmsText("NewsPage","ae2708be8faad49a","The first stories are on their way.")}</h3>
     <p>{cmsText("NewsPage","1f040188b34cee47","Sign up for alerts and be the first to know.")}</p>
     <a className="newsroom-story-link" href="#get-alerts">{cmsText("NewsPage","544d7a26bff87e1c","Get Alerts")} <span aria-hidden="true">→</span></a>
    </div>}
    {filtered.length>0&&<div className="newsroom-card-grid">
     {filtered.slice(0,count).map(entry=><article className="newsroom-news-card" id={entry.slug} key={entry.id}>
      <a className="newsroom-card-story" href={storyHref(entry)} aria-labelledby={`news-title-${entry.id}`}>
       {entry.image_url&&<StudioImage src={mediaImageUrl(entry.image_url,'card')} alt="" loading="lazy"/>}
       <div className="newsroom-card-copy">
        <p className="newsroom-story-meta"><span>{categoryOf(entry)}</span>{entry.published_at&&<time dateTime={entry.published_at}>{date(entry.published_at)}</time>}</p>
        <h3 id={`news-title-${entry.id}`}>{entry.title}</h3>
        {entry.summary&&<p className="newsroom-card-summary">{entry.summary}</p>}
       </div>
      </a>
      {entry.metadata?.pdf_url&&<a className="newsroom-story-link" href={entry.metadata.pdf_url} target="_blank" rel="noopener noreferrer">{cmsText("NewsPage","ec4ab384b56c3b10","Download PDF")}</a>}
     </article>)}
    </div>}
    {news.length>0&&!filtered.length&&<p>{cmsText("NewsPage","c0f51ca609cb0527","No stories match your search. Try another topic or keyword.")}</p>}
    {filtered.length>count&&<button type="button" className="newsroom-load-more" onClick={()=>setCount(value=>value+6)}>{cmsText("NewsPage","494d00e6f0e9e429","Load more stories")}</button>}
   </section>
  </div>
  <div className="newsroom-information">
   <div className="newsroom-slate-band">
    <section className="newsroom-shell newsroom-section" id="slate-tracker"><p className="page-eyebrow">{cmsText("NewsPage","bea07bf94e084a4e","SLATE TRACKER")}</p><MotionHeading as="h2">{cmsText("NewsPage","13f1cef8672ab44b","Where every story stands")}</MotionHeading><p>{cmsText("NewsPage","cbd23b502a0ebc98","Follow each KEMSOR production from first draft to release.")}</p><div className="newsroom-category-filters" role="group" aria-label="Filter productions by stage">{[['all',cmsText("NewsPage","494b3e08fb0adcee","All")],...stages].map(([value,label])=><button type="button" key={value} aria-pressed={stage===value} onClick={()=>setStage(value)}>{label}</button>)}</div><div className="newsroom-slate">{productions.map(entry=><article key={entry.id}><div><h3>{entry.title}</h3><p>{[entry.metadata?.format,entry.metadata?.language].filter(Boolean).join(' · ')}</p></div><div><strong>{stages.find(([value])=>value===entry.metadata?.production_stage)?.[1]||String(entry.metadata?.production_stage||'Announced').replaceAll('_',' ')}</strong><p>{cmsText("NewsPage","833645298ae36ba7","Updated ")}{date(entry.updated_at||entry.published_at)}</p></div></article>)}</div>{!productions.length&&<p>{cmsText("NewsPage","83720355f7bd2b94","Production updates will appear here when the studio publishes them.")}</p>}<p>{cmsText("NewsPage","ee3962650e947ec1","Titles still under wraps are listed as untitled until they are officially announced.")}</p><TextLink href="/productions/">{cmsText("NewsPage","9571ec85a7dcbbc7","See all productions")}</TextLink></section>
   </div>
   <div className="newsroom-alerts-band">
    <section className="newsroom-shell newsroom-section newsroom-alerts" id="get-alerts"><div><p className="page-eyebrow">Subscribe to newsletter</p><MotionHeading as="h2">{cmsText("NewsPage","ea8e8d37960e91bb","Be the first to know")}</MotionHeading><p>{cmsText("NewsPage","c9f714a713f39bc0","Receive studio announcements by email. Choose the updates you want and unsubscribe at any time.")}</p></div><NewsAlertsForm/></section>
   </div>
  <section className="newsroom-shell newsroom-section newsroom-closing"><h2>{cmsText("NewsPage","3b68d70612a4534c","Working on a story about KEMSOR?")}</h2><p>{cmsText("NewsPage","28338472b85864b7","Write to us at ")}<a href={`mailto:${studioEmail}`}>{studioEmail}</a>{cmsText("NewsPage","3b0175f12e901348"," and we will be happy to help.")}</p></section>
  </div>
 </div>;
}
export default NewsPage;
