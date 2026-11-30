import {blogCategoryNames} from '../blogCategories.js';
import {cmsText,cmsData} from "../siteContent.js";
import React,{useEffect,useState} from 'react';
import {studioNewsHref} from '../../../shared/press-releases.js';
import StudioImage from '../StudioImage';
import MotionHeading from '../TextMotion';
import {TextLink} from '../PageUI';
import {CmsText,useCms} from '../CmsContent';
import {getStudioContacts} from '../studioContact';
import NewsAlertsForm from '../NewsAlertsForm';
import './news-page.css';
import './newsroom-content.css';
import './press-media-refinement.css';


const stages=cmsData(()=>([['in_development',cmsText("NewsPage","15df2df005da0780","Development")],['in_pre_production',cmsText("NewsPage","cea14036e75768e8","Pre-Production")],['in_production',cmsText("NewsPage","ee3c604cb7ffbdd2","Filming")],['in_post_production',cmsText("NewsPage","863941d9ccb5428d","Post-Production")],['released',cmsText("NewsPage","aeae1933a97921cc","Released")]]));
const clean=value=>String(value||'').toLowerCase().replace(/[^a-z]/g,'');
const categoriesOf=entry=>[...new Set(blogCategoryNames(entry.metadata).map(name=>/^pressreleases?$/.test(clean(name))?'Press Release':name))];
const categoryOf=entry=>categoriesOf(entry).join(' · ')||'News';
const date=value=>{if(!value)return '';const time=new Date(value.includes('T')?value:value.replace(' ','T')+'Z');return Number.isNaN(time.getTime())?'':new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:cmsText("NewsPage","dc472cff8d8e6ed9","Asia/Kolkata")}).format(time);};
const clock=value=>{if(!value)return '';const time=new Date(value.includes('T')?value:value.replace(' ','T')+'Z');return Number.isNaN(time.getTime())?'':new Intl.DateTimeFormat('en-IN',{hour:'numeric',minute:'2-digit',timeZone:cmsText("NewsPage","8da560d1d972e170","Asia/Kolkata")}).format(time)+' IST';};
const about='KEMSOR Studios is an independent film and content studio based in Dehradun, India. It develops, finances, produces and releases feature films, series, documentaries and short films for cinema and streaming audiences, and offers full production services in India for international productions.';
const newsUrl = import.meta.env.BASE_URL + 'news/';
const storyHref = story => studioNewsHref(story.slug, import.meta.env.BASE_URL);
const sectionAnchors = new Set(['latest','slate-tracker','press-resources','press-room','get-alerts']);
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

export function NewsArticlePage() {
 const {entries, connected} = useCms();
 const story = JSON.parse(document.getElementById('news-record')?.textContent || 'null');
 if (!story) return null;
 const {metadata} = story;
 const photo = metadata.article_photo_url;
 return <div className="news-article-page">
  <a className="news-article-back" href={newsUrl}><span aria-hidden="true">←</span> Back to News</a>
  <div className="news-article-layout">
   <article className="news-article" data-story={story.slug}>
    <header>
     <p className="newsroom-story-meta">{categoryOf(story)}{story.published_at && <> · <time dateTime={story.published_at}>{date(story.published_at)}</time></>}</p>
     <h1>{story.title}</h1>
     {story.summary && <p className="news-story-summary">{story.summary}</p>}
    </header>
    {story.image_url && <StudioImage className="news-article-banner" src={story.image_url} alt={story.image_alt || ''} fetchPriority="high"/>}
    <div className="news-article-body">
     <CmsText text={story.body} richText={metadata.rich_text}/>
     {typeof photo==='string' && /^\/media\/\d+$/.test(photo) && <figure className="news-story-photo"><StudioImage src={photo} alt={metadata.article_photo_alt || ''} loading="lazy"/></figure>}
     {metadata.pdf_url && <a className="line-link" href={metadata.pdf_url} target="_blank" rel="noopener noreferrer">{cmsText("NewsPage","052e6db4727e5920","Download PDF")}</a>}
    </div>
   </article>
   <RelatedNews story={story} entries={entries} connected={connected}/>
  </div>
 </div>;
}
export function NewsPage() {
 const {entries,settings,connected}=useCms();
 const {email:studioEmail,phone:studioPhone,phoneHref:studioPhoneHref,landline,landlineHref,whatsapp,whatsappHref}=getStudioContacts(settings);
 const [category,setCategory]=useState('All'),[search,setSearch]=useState(''),[count,setCount]=useState(6),[stage,setStage]=useState('all'),[copyState,setCopyState]=useState('');
 const news=publishedNews(entries);
 const categories=['All',...new Set(news.flatMap(categoriesOf))];
 const lead=news.find(entry=>entry.metadata?.featured)||news[0];
 const filtered=news.filter(entry=>(category==='All'||categoriesOf(entry).some(name=>clean(name)===clean(category)))&&`${entry.title} ${entry.summary} ${entry.body}`.toLowerCase().includes(search.trim().toLowerCase()));
 const productions=entries.filter(entry=>entry.type==='production'&&(stage==='all'||entry.metadata?.production_stage===stage));
 const assets=entries.filter(entry=>entry.type==='press_asset');
 const kit=assets.find(entry=>['mediakit','fullmediakit'].includes(clean(entry.metadata?.category)));
 const partners=entries.filter(entry=>entry.type==='media_partner'&&!/sample|example/i.test(entry.metadata?.category||''));
 const socials=[[cmsText("NewsPage","c161afb7b9f35df6","Instagram"),settings.instagram??'https://www.instagram.com/kemsorstudio/'],[cmsText("NewsPage","51adf5e3e40c8b1a","Facebook"),settings.facebook??'https://www.facebook.com/kemsorstudio'],[cmsText("NewsPage","77c0f7610dbf469f","YouTube"),settings.youtube],[cmsText("NewsPage","564b6eb63f9daed1","LinkedIn"),settings.linkedin]].filter(([,href])=>href);
 useEffect(()=>{setCount(6);},[category,search]);
 useEffect(()=>{
  const oldSlug = new URLSearchParams(location.search).get('post');
  const hash = location.hash.slice(1);
  const entry = oldSlug
   ? news.find(item => item.metadata?.legacy_blog_slug === oldSlug || item.slug === oldSlug)
   : !sectionAnchors.has(hash) && news.find(item => item.slug === hash);
  if (entry) location.replace(storyHref(entry));
 },[news]);
 async function copyAbout(){try{await navigator.clipboard.writeText(about);setCopyState('Copied to clipboard.');}catch{setCopyState('Select the text above to copy it.');}}
 return <div className="newsroom-content-page">
  <header className="newsroom-heading">
   <h1>News</h1>
   <p>{cmsText("NewsPage","50124190bcda2e88","Announcements, production updates and press resources from KEMSOR Studios, as they happen.")}</p>
  </header>
  {news[0]&&<aside className="newsroom-update"><span>{cmsText("NewsPage","49df5537ca19e6b4","Latest update")}</span><time>{date(news[0].published_at)} · {clock(news[0].published_at)}</time><p>{news[0].title}</p><a href={storyHref(news[0])}>{cmsText("NewsPage","becd9b8d64334f11","Read more")}</a></aside>}
  <nav className="newsroom-jump-nav" aria-label="News sections"><a href="#latest">{cmsText("NewsPage","de8ee86e8ebb07ef","News")}</a><a href="#slate-tracker">{cmsText("NewsPage","958f39ad8d0f1ae6","Slate Tracker")}</a><a href="#press-resources">{"Press resources"}</a><a href="#get-alerts">{cmsText("NewsPage","d2c2d17fbf5dca18","Get Alerts")}</a></nav>
  {lead&&<section className="newsroom-section newsroom-lead" data-story={lead.slug}><div><p className="page-eyebrow">{cmsText("NewsPage","738f95203cc05126","LEAD STORY")}</p><p className="newsroom-story-meta">{categoryOf(lead)} · {date(lead.published_at)}</p><h2>{lead.title}</h2><p>{lead.summary}</p><a className="creative-cta" href={storyHref(lead)}>{cmsText("NewsPage","69600ffb6940fdc4","Read the story")}</a></div>{lead.image_url&&<StudioImage src={lead.image_url} alt={lead.image_alt||''} loading="lazy"/>}</section>}
  <section className="newsroom-section" id="latest"><p className="page-eyebrow">{cmsText("NewsPage","bdf72dd34af397d3","NEWS FROM KEMSOR")}</p><MotionHeading as="h2">{cmsText("NewsPage","2268537b549e47a9","The latest")}</MotionHeading><p>{cmsText("NewsPage","a725d6105ec63607","Every announcement from KEMSOR Studios, newest first.")}</p><div className="newsroom-search"><label>{cmsText("NewsPage","9ca05caa0089c473","Search news, titles or people")}<input type="search" value={search} maxLength={150} onChange={event=>setSearch(event.target.value)}/></label></div><div className="newsroom-category-filters" role="group" aria-label="Filter news by category">{categories.map(value=><button type="button" key={value} aria-pressed={category===value} onClick={()=>setCategory(value)}>{value}</button>)}</div>
   <p role="status" className="newsroom-results">{connected?`${filtered.length} ${filtered.length===1?'story':'stories'}`:'Loading news…'}</p>
   {!news.length&&connected?<div className="newsroom-empty-state"><h3>{cmsText("NewsPage","ae2708be8faad49a","The first stories are on their way.")}</h3><p>{cmsText("NewsPage","1f040188b34cee47","Sign up for alerts and be the first to know.")}</p><TextLink href="#get-alerts">{cmsText("NewsPage","544d7a26bff87e1c","Get Alerts")}</TextLink></div>:<><div className="newsroom-card-grid">{filtered.slice(0,count).map(entry=><article className="newsroom-news-card" id={entry.slug} key={entry.id}>{entry.id!==lead?.id&&entry.image_url&&<StudioImage src={entry.image_url} alt={entry.image_alt||''} loading="lazy"/>}<div className="newsroom-card-copy"><p className="newsroom-story-meta">{categoryOf(entry)} · {date(entry.published_at)}</p><h3>{entry.title}</h3><p>{entry.summary}</p><a className="line-link" href={storyHref(entry)}>{cmsText("NewsPage","da9f74f1ce6d43f5","Read the story")}</a>{entry.metadata?.pdf_url&&<a className="line-link" href={entry.metadata.pdf_url} target="_blank" rel="noopener noreferrer">{cmsText("NewsPage","ec4ab384b56c3b10","Download PDF")}</a>}</div></article>)}</div>{news.length>0&&!filtered.length&&<p>{cmsText("NewsPage","c0f51ca609cb0527","No stories match your search. Try another topic or keyword.")}</p>}{filtered.length>count&&<button type="button" className="newsroom-load-more" onClick={()=>setCount(value=>value+6)}>{cmsText("NewsPage","494d00e6f0e9e429","Load more stories")}</button>}</>}
  </section>
  <section className="newsroom-section" id="slate-tracker"><p className="page-eyebrow">{cmsText("NewsPage","bea07bf94e084a4e","SLATE TRACKER")}</p><MotionHeading as="h2">{cmsText("NewsPage","13f1cef8672ab44b","Where every story stands")}</MotionHeading><p>{cmsText("NewsPage","cbd23b502a0ebc98","Follow each KEMSOR production from first draft to release.")}</p><div className="newsroom-category-filters" role="group" aria-label="Filter productions by stage">{[['all',cmsText("NewsPage","494b3e08fb0adcee","All")],...stages].map(([value,label])=><button type="button" key={value} aria-pressed={stage===value} onClick={()=>setStage(value)}>{label}</button>)}</div><div className="newsroom-slate">{productions.map(entry=><article key={entry.id}><div><h3>{entry.title}</h3><p>{[entry.metadata?.format,entry.metadata?.language].filter(Boolean).join(' · ')}</p></div><div><strong>{stages.find(([value])=>value===entry.metadata?.production_stage)?.[1]||String(entry.metadata?.production_stage||'Announced').replaceAll('_',' ')}</strong><p>{cmsText("NewsPage","833645298ae36ba7","Updated ")}{date(entry.updated_at||entry.published_at)}</p></div></article>)}</div>{!productions.length&&<p>{cmsText("NewsPage","83720355f7bd2b94","Production updates will appear here when the studio publishes them.")}</p>}<p>{cmsText("NewsPage","ee3962650e947ec1","Titles still under wraps are listed as untitled until they are officially announced.")}</p><TextLink href="/productions/">{cmsText("NewsPage","9571ec85a7dcbbc7","See all productions")}</TextLink></section>
  <section className="newsroom-section" id="press-resources"><span id="press-room" className="press-legacy-anchor"/><MotionHeading as="h2">Press resources</MotionHeading><p>{cmsText("NewsPage","ce2124b69ffa622f","Everything journalists, broadcasters and festival teams need, in one place. No sign-up required.")}</p><div className="newsroom-press-grid"><article><h3>{cmsText("NewsPage","837168377684c373","Press Office")}</h3><p>{cmsText("NewsPage","c84314c6370da9b0","KEMSOR Studios Press Office")}</p><p><a href={`mailto:${studioEmail}`}>{studioEmail}</a><br/>{landline&&<><span>{cmsText("ContactPage","contact-landline-label","Landline")}: </span><a href={landlineHref}>{landline}</a><br/></>}<span>{cmsText("ContactPage","5d7f8cc7fd7df74f","Mobile (calls only)")}: </span><a href={studioPhoneHref}>{studioPhone}</a>{whatsapp&&<><br/><span>{cmsText("ContactPage","contact-whatsapp-label","WhatsApp only")}: </span><a href={whatsappHref} target="_blank" rel="noopener noreferrer">{whatsapp}</a></>}</p><p>{cmsText("NewsPage","0bc2434a172b0478","We reply within one working day, Monday to Friday, 10 AM to 6 PM IST.")}</p><div className="newsroom-actions"><a className="line-link" href={`mailto:${studioEmail}`}>{cmsText("NewsPage","0a813ca68544c0dc","Email the press office")}</a><TextLink href="/contact/?category=press">{cmsText("NewsPage","b269d78b4b3652ce","Request an interview")}</TextLink></div></article><article><h3>{cmsText("NewsPage","df55768b0e67258f","Media Kit")}</h3>{kit?.metadata?.asset_url?<a className="line-link" href={kit.metadata.asset_url} target="_blank" rel="noopener noreferrer">{cmsText("NewsPage","b2cd2991cb43ef0e","Download the full media kit")}</a>:<p>{cmsText("NewsPage","19739461f24be9c7","The full media kit will be available here when published.")}</p>}<CmsText text={kit?.body} richText={kit?.metadata?.rich_text}/><p>{cmsText("NewsPage","14daaebb8cfd53bb","Or choose what you need: logos, leadership photos, production stills, fact sheet and electronic press kits by title.")}</p><div className="newsroom-assets">{assets.filter(entry=>entry.id!==kit?.id).map(entry=><article key={entry.id}><h4>{entry.title}</h4>{entry.image_url&&<StudioImage src={entry.image_url} alt={entry.image_alt||entry.title} loading="lazy"/>}{entry.summary&&<p>{entry.summary}</p>}<CmsText text={entry.body} richText={entry.metadata?.rich_text}/>{entry.metadata?.asset_url&&<a href={entry.metadata.asset_url} target="_blank" rel="noopener noreferrer">{cmsText("NewsPage","88ad30f2fafe3c0e","Download resource")}</a>}{entry.metadata?.usage&&<p>{entry.metadata.usage}</p>}</article>)}</div><p>{cmsText("NewsPage","7440ea819fa565fc","Free for editorial use with the credit “Courtesy KEMSOR Studios”. Please do not alter our logos.")}</p></article></div>
   <div className="newsroom-press-grid newsroom-facts"><article><h3>{cmsText("NewsPage","c86da2211f419129","KEMSOR at a glance")}</h3><dl><dt>{cmsText("NewsPage","03d4777b84036a86","Name")}</dt><dd>{cmsText("NewsPage","ffda1fadb6302170","KEMSOR Studios Private Limited")}</dd><dt>{cmsText("NewsPage","ecb824b6dd6c7f22","Based in")}</dt><dd>{cmsText("NewsPage","8b42947b25e7e68a","Dehradun, India")}</dd><dt>{cmsText("NewsPage","a0a20c48a0213598","Leadership")}</dt><dd><a href="/about/#leadership">{cmsText("NewsPage","21d8d4ff2ee1432d","Meet the studio leadership")}</a></dd><dt>{cmsText("NewsPage","d130d60614ab8d11","What we make")}</dt><dd>{cmsText("NewsPage","3691846df640d4fb","Feature films, series and OTT, documentaries and short films")}</dd><dt>{cmsText("NewsPage","3c835fade01290c3","What we do")}</dt><dd>{cmsText("NewsPage","ef338c9f66c971fc","Develop, finance, produce and release, with full production services across India")}</dd></dl></article><article><h3>{cmsText("NewsPage","f7947ab5d40f8e54","About KEMSOR Studios")}</h3><p>{about}</p><button type="button" className="newsroom-copy" onClick={copyAbout}>{cmsText("NewsPage","779b7b45d124d5f1","Copy text")}</button><p role="status">{copyState}</p><h3>{cmsText("NewsPage","dd645a880e69aa3e","Press Releases")}</h3><p>Find official studio press notes and their approved PDFs under the Press Release category.</p><a className="line-link" href="#latest" onClick={()=>{setCategory('Press Release');setSearch('');}}>{cmsText("NewsPage","63d3f19dab98e725","View press releases")}</a></article></div>
   {partners.length>0&&<div className="newsroom-partners"><h3>{cmsText("NewsPage","5b6c5dd17e12a2f9","Media partners")}</h3>{partners.map(partner=><div key={partner.id}>{partner.image_url?<StudioImage src={partner.image_url} alt={partner.title} loading="lazy"/>:<span>{partner.title}</span>}</div>)}</div>}
  </section>
  <section className="newsroom-section newsroom-official"><div><p className="page-eyebrow">{cmsText("NewsPage","a855c56c1672a3f9","ONLY FROM US")}</p><h2>{cmsText("NewsPage","22e6d52cd1038b92","Only from us")}</h2><p>{cmsText("NewsPage","ad46b2ae27b1e2ce","KEMSOR shares news, casting calls and job openings only on this page and on our official accounts.")}</p><div className="newsroom-socials">{socials.map(([label,href])=><a key={label} href={href} target="_blank" rel="noopener noreferrer">{label}</a>)}</div></div><p>{cmsText("NewsPage","20375c7b799ebec8","KEMSOR never charges any fee for auditions, casting or jobs. If you receive a suspicious offer in our name, please report it to ")}<a href={`mailto:${studioEmail}`}>{studioEmail}</a>.</p></section>
  <section className="newsroom-section newsroom-alerts" id="get-alerts"><div><p className="page-eyebrow">{cmsText("NewsPage","5c0372d6d04e476c","GET ALERTS")}</p><MotionHeading as="h2">{cmsText("NewsPage","ea8e8d37960e91bb","Be the first to know")}</MotionHeading><p>{cmsText("NewsPage","c9f714a713f39bc0","Receive studio announcements by email. Choose the updates you want and unsubscribe at any time.")}</p></div><NewsAlertsForm/></section>
  <section className="newsroom-section newsroom-closing inner-closing"><h2>{cmsText("NewsPage","3b68d70612a4534c","Working on a story about KEMSOR?")}</h2><p>{cmsText("NewsPage","28338472b85864b7","Write to us at ")}<a href={`mailto:${studioEmail}`}>{studioEmail}</a>{cmsText("NewsPage","3b0175f12e901348"," and we will be happy to help.")}</p></section>
 </div>;
}
export default NewsPage;
