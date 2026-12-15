import {pageRoot} from './seo-html.js';
import {resolveProductionPeople} from './production-people.js';
import {productionDetailFacts,productionSynopsis} from '../../shared/production-detail.js';
import {productionExtraHtml} from './production-extra-html.js';
import {fileURLToPath} from 'node:url';
import {Router} from 'express';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {rows,json} from './db.js';
import {publicProductionMetadata} from './production-records.js';
import {websiteDirectory} from './website.js';
import {richTextHtml} from '../public/rich-text-core.js';
import {publishedPressReviews} from './press-reviews.js';
import {productionSeo,productionHref} from '../../rain-temp/src/productionSeo.js';
import {seoMetaTags,schemaJson,defaultSiteUrl} from '../../rain-temp/src/seo.js';
const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export const publishedProductionsSql='SELECT e.id,e.title,e.slug,e.summary,e.body,e.metadata,e.image_id,m.alt AS image_alt FROM cms_entries e LEFT JOIN cms_media m ON m.id=e.image_id WHERE e.type="production" AND e.status="published" AND e.published_at<=UTC_TIMESTAMP()';
export function publicProductionsRouter(db,directory=websiteDirectory){
 const router=Router();
 router.get('/productions/:slug',async(req,res)=>{
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(req.params.slug))return res.status(404).send('Production not found.');
  const entry=(await rows(db,`${publishedProductionsSql} AND e.slug=? LIMIT 1`,[req.params.slug]))[0];
  if(!entry)return res.status(404).set('X-Robots-Tag','noindex').send('Production not found.');
  if(!req.path.endsWith('/'))return res.redirect(301,productionHref(entry.slug));
  let html;
  try{html=await renderProductionDetail(db,entry,directory);}
  catch(error){if(error.code==='ENOENT')return res.status(503).send('Website build is not available.');throw error;}
  res.set({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).type('html').send(html);
 });
 return router;
}

export async function renderProductionDetail(db,entry,directory=websiteDirectory,{preview=false}={}){
  const record={id:entry.id,title:entry.title,slug:entry.slug,summary:entry.summary,body:entry.body,metadata:await resolveProductionPeople(db,publicProductionMetadata(json(entry.metadata)||{})),image_url:entry.image_id?`/media/${entry.image_id}`:null,image_alt:entry.image_alt};
  record.reviews=preview?[]:await publishedPressReviews(db,{productionId:entry.id});
  const htmlSource=await readFile(path.join(directory,'productions/index.html'),'utf8');
  let html=htmlSource;
  const seo=productionSeo(record,{origin:process.env.SITE_URL||process.env.VITE_SITE_URL||defaultSiteUrl});
  if(preview)seo.robots='noindex, nofollow';
  html=html.replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi,'').replace(/<link\b(?=[^>]*\brel=["']canonical["'])[^>]*>/gi,'').replace(/<meta\b(?=[^>]*(?:name|property)=["'](?:description|robots|og:[^"']+|twitter:[^"']+)["'])[^>]*>/gi,'').replace(/<script\b[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi,'');
  const tags=[`<title>${escape(seo.title)}</title>`,`<link rel="canonical" href="${escape(seo.canonical)}">`,...seoMetaTags(seo).map(attrs=>`<meta ${Object.entries(attrs).map(([key,value])=>`${key}="${escape(value)}"`).join(' ')}>`),`<script type="application/ld+json" id="site-structured-data">${schemaJson(seo.schema)}</script>`];
  const meta=record.metadata;
  const facts=productionDetailFacts(meta);
  const poster=meta.production_media?.find(item=>item.type==='poster'&&item.url);
  const artwork=poster?.url||record.image_url;
  const playback=meta.production_media?.find(item=>item.type==='trailer')?.url||meta.video_url;
  const links=(meta.platform_links||[]).filter(item=>item.kind==='watch'||item.kind==='tickets');
  const {summary,body}=productionSynopsis(record);
  const synopsis=!body?'':meta.rich_text?richTextHtml(meta.rich_text):`<p>${escape(body)}</p>`;
  const creditsHtml=[['Cast',meta.cast_credits],['Crew',meta.crew_credits],['Contributors',meta.contributor_credits]].filter(([,credits])=>credits?.length).map(([label,credits])=>`<section class="production-credits"><h2>${label}</h2><ul>${credits.map(credit=>`<li><strong>${credit.profile?`<a href="/people/${credit.profile.slug}/">${escape(credit.name)}</a>`:escape(credit.name)}</strong>${credit.role?`<span>${escape(credit.role)}</span>`:''}</li>`).join('')}</ul></section>`).join('');
  const galleryHtml=meta.gallery?.length?`<section class="production-gallery"><h2>Gallery</h2>${meta.gallery.map(item=>`<figure><a href="/media/${item.media_id}"><img src="/media/${item.media_id}" alt="${escape(item.alt)}" loading="lazy"></a><figcaption>${item.kind==='behind_the_scenes'?'Behind the scenes':'Production still'}${item.caption?` — ${escape(item.caption)}`:''}</figcaption></figure>`).join('')}</section>`:'';
  const epkHtml=(meta.epk_url||meta.epk_structured)?`<section class="production-press-kit"><h2>Press kit</h2><p>Download the approved electronic press kit for this production.</p>${meta.epk_structured?`<a href="${productionHref(entry.slug)}press-kit/">View structured press kit</a>`:''}${meta.epk_url?`<a href="${productionHref(entry.slug)}press-kit.pdf?view=inline" target="_blank" rel="noopener noreferrer">Download press kit (PDF)</a>`:''}</section>`:'';
  const reviewsHtml=record.reviews.length?`<section id="reviews" class="press-reception"><h2>Critical Reception</h2><ul>${record.reviews.map(review=>`<li><h3>${escape(review.title)}</h3>${review.rating?`<p>${escape(review.rating)}</p>`:''}${review.excerpt?`<blockquote>${escape(review.excerpt)}</blockquote>`:''}<p>${escape([review.critic,review.publication,review.review_date].filter(Boolean).join(' · '))}</p><a href="${escape(review.source_url)}" rel="noopener noreferrer">Read original review</a></li>`).join('')}</ul></section>`:'';
  const content=`<main class="production-feature">
   <header class="pf-hero"><div class="pf-shell"><a class="pf-back" href="/productions/">All productions</a>
   <div class="pf-hero-grid${artwork?'':' pf-hero-text-only'}">
    ${artwork?`<figure class="pf-artwork"><img src="${escape(artwork)}" alt="${escape(poster?.alt||record.image_alt||record.title)}"></figure>`:''}
    <div class="pf-intro"><div class="pf-meta">${escape([meta.format,meta.production_stage?.replaceAll('_',' ')].filter(Boolean).join(' · '))}</div>
     <h1>${escape(record.title)}</h1>
     ${facts.length?`<dl class="pf-facts">${facts.map(([label,value])=>`<div><dt>${label}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl>`:''}
     ${meta.release_note||meta.release_date?`<p class="pf-release">${escape(meta.release_note||meta.release_date)}</p>`:''}
     ${playback||links.length?`<div class="pf-actions">${playback?`<a href="${escape(playback)}">Watch ${meta.production_media?.some(item=>item.type==='trailer')?'trailer':'video'}</a>`:''}${links.map(item=>`<a href="${escape(item.url)}">${escape(item.label)}</a>`).join('')}</div>`:''}
    </div>
   </div></div></header>
   <div class="production-detail pf-content">
    ${summary||synopsis?`<section class="pf-overview" id="overview"><h2>Synopsis</h2>${summary?`<p class="pf-summary">${escape(summary)}</p>`:''}${synopsis}</section>`:''}
    ${creditsHtml}${productionExtraHtml(meta)}${reviewsHtml}${epkHtml}${galleryHtml}
   </div></main>`;
  html=html.replace(/data-page=["']productions["']/,'data-page="production-detail"').replace(pageRoot,()=>`<div id="root">${content}</div><script id="production-record" type="application/json">${schemaJson({...record,...(preview?{privatePreview:true}:{})})}</script>`).replace('</head>',()=>tags.join('\n')+'\n</head>');
  return html;
}
