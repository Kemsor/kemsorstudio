import {productionDestination} from '../../shared/production-routes.js';
import {shootingFaqs} from '../../shared/shooting-faqs.js';
import express from 'express';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { rows,json } from './db.js';
import { publishedHero, publishedQuestions, renderSeoHead } from './seo-html.js';
import { pageSeo,defaultSiteUrl,schemaJson } from '../../rain-temp/src/seo.js';
import { showreelCategory } from '../../shared/gallery-categories.js';
import { compactHeroImageMedia,mediaImageUrl } from '../../shared/media-images.js';
import { sitePages } from '../../rain-temp/src/sitePages.js';

export const websiteDirectory=fileURLToPath(new URL('../../rain-temp/dist/',import.meta.url));
const metadataPages=new Map(sitePages.map(page=>[page.href,page.key]));
const defaultHeroPreload=/<link\b[^>]*\bdata-(?:page|contact)-hero-preload="default"[^>]*>/i;

function heroPreload(image,page) {
  const link=(url,media='')=>`<link rel="preload" as="image" href="${url}" fetchpriority="high"${media? ` media="${media}"`:''}>`;
  if(page!=='talent-hunt')return link(image);
  return link(mediaImageUrl(image,'article'),compactHeroImageMedia)+'\n'+link(mediaImageUrl(image,'banner'),`not all and ${compactHeroImageMedia}`);
}

// Hosting the built website beside the API keeps cookies, uploads and CSRF on one origin.
export function website(directory=websiteDirectory,db) {
  if(!existsSync(path.join(directory,'index.html')))return (req,res,next)=>next();
  const files=express.static(directory,{dotfiles:'deny',setHeaders(res,file){
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
    res.setHeader('Cache-Control',file.endsWith('.html')?'no-cache':'public, max-age=604800');
  }});
  return async (req,res,next)=>{
    if(/^\/(?:admin|api|login|join|profile)(?:\/|$)/.test(req.path))res.setHeader('X-Robots-Tag','noindex, follow');
    if(/^\/(?:api|admin|media|health)(?:\/|$)/.test(req.path))return next();
    if(['GET','HEAD'].includes(req.method)){
      const production = productionDestination(req.originalUrl);
      if (production) return res.redirect(301, production);
      const query=req.originalUrl.includes('?')?req.originalUrl.slice(req.originalUrl.indexOf('?')):'';
      if(/^\/(?:talent-hunt|find-talent)(?:\/|\/index\.html)?$/.test(req.path))return res.redirect(301,`/for-actors/${query}`);
      if(/^\/team(?:\/|\/index\.html)?$/.test(req.path))return res.redirect(302,`/leadership/${query}`);
      if(/^\/post(?:\/|\/index\.html)?$/.test(req.path))return res.redirect(301,`/post-production/${query}`);
      if(/^\/services(?:\/|\/index\.html)?$/.test(req.path))return res.redirect(301,`/capabilities/${query}`);
      if(/^\/india-production-services(?:\/|\/index\.html)?$/.test(req.path))return res.redirect(301,`/shoot-in-uttarakhand/${query}`);
      if(/^\/showreel(?:\/|\/index\.html)?$/.test(req.path)){
        const search=new URLSearchParams(query);
        search.set('category',showreelCategory);
        return res.redirect(301,`/gallery/?${search}`);
      }
      const legacy=req.path.match(/^\/(projects|blog|press-media|press-release|script-to-production|latest-openings)(?:\/|\/index\.html)?$/);
      if(legacy?.[1]==='latest-openings')return res.redirect(301,`/careers/${query}#openings`);
      if(legacy)return res.redirect(301,`/${legacy[1]==='projects'?'productions':['blog','press-media','press-release'].includes(legacy[1])?'news':'filmdesk'}/${query}`);
      if(req.path.endsWith('/index.html')){
        const destination=req.path.slice(0,-'index.html'.length);
        if(existsSync(path.join(directory,`.${req.path}`)))return res.redirect(301,destination+query);
      }
      const page=metadataPages.get(req.path);
      if(db&&page){
        const filename=path.join(directory,`.${req.path}index.html`);
        if(existsSync(filename)){
          const metadataKey=`seo:${page}`;
          const heroKey=`hero:${page}`;
          const keys=[metadataKey,heroKey];
          const shooting=page==='shooting-on-location';
          if(shooting)keys.push('faq:shooting-on-location','copy:ShootingProductionPage');
          const records=await rows(db,`SELECT module_key,published FROM cms_site_modules WHERE module_key IN (${keys.map(()=>'?').join(',')})`,keys);
          const published=Object.fromEntries(records.map(record=>[record.module_key,json(record.published)]));
          const metadata=published[metadataKey];
          const hero=published[heroKey];
          const heroImage=hero?.image;
          const copy=published['copy:ShootingProductionPage'];
          const faq=published['faq:shooting-on-location'];
          const faqs=shooting&&(faq||copy)?shootingFaqs(faq,copy):undefined;
          const talentProfile=page==='talent-hunt'&&Boolean(new URLSearchParams(query).get('id'));
          if(faqs||metadata?.title||metadata?.description||heroImage||hero?.title||hero?.description||talentProfile){
            let html=await readFile(filename,'utf8');
            if(hero?.title||hero?.description)html=publishedHero(html,hero);
            if(heroImage){
              const preload=/^\/media\/\d+$/.test(heroImage)
                ? `${talentProfile?'':heroPreload(heroImage,page)}\n<script type="application/json" id="initial-page-hero">${schemaJson({[heroKey]:{image:heroImage,imageAlt:hero.imageAlt}})}</script>`
                : '';
              html=html.replace(defaultHeroPreload,preload);
            }else if(talentProfile){
              html=html.replace(defaultHeroPreload,'');
            }
            if(faqs)html=publishedQuestions(html,faqs,copy?.['1d8df5d87ee810e8']);
            if(faqs||metadata?.title||metadata?.description){
              const canonical=html.match(/<link\b(?=[^>]*\brel=["']canonical["'])[^>]*\bhref=["']([^"']+)["']/i)?.[1];
              const origin=canonical||process.env.SITE_URL||process.env.VITE_SITE_URL||defaultSiteUrl;
              html=renderSeoHead(html,pageSeo(page==='press-media'?'news':page,{origin,title:metadata?.title,description:metadata?.description,faqs}));
            }
            return res.set({'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'})
              .type('html').send(html);
          }
        }
      }
    }
    return files(req,res,next);
  };
}

// Run after API, CMS and public-file routes so missing assets never receive HTML.
export function websiteNotFound(directory=websiteDirectory){
 const page=path.join(directory,'404.html');
 return (req,res,next)=>{
  if(!['GET','HEAD'].includes(req.method)||/^\/(?:api|admin|media|health|assets)(?:\/|$)/.test(req.path)||!req.accepts('html')||!existsSync(page))return next();
  res.status(404).set({'Cache-Control':'no-cache','X-Robots-Tag':'noindex, follow'}).sendFile(page);
 };
}
