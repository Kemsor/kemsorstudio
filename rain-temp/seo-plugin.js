import { readFileSync } from 'node:fs';
import { optimizedImage } from './src/image-delivery.js';
import { defaultHeroImages, uttarakhandHeroSrcSet } from './src/default-hero-images.js';
import { pageSeo, seoMetaTags, schemaJson } from './src/seo.js';

const escapeHtml = value => value.replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
const heroSlides = JSON.parse(readFileSync(new URL('../shared/hero-slides.json', import.meta.url)));
const optimizedImages = JSON.parse(readFileSync(new URL('./src/optimized-images.json', import.meta.url)));
const placements = JSON.parse(readFileSync(new URL('./src/media-placements.json', import.meta.url)));
const pageHeroImages = {
 'shoot-in-uttarakhand': {src:defaultHeroImages['shoot-in-uttarakhand'],srcSet:uttarakhandHeroSrcSet},
 services: {src:defaultHeroImages.services},
 careers: {src:defaultHeroImages.careers},
 'career-application': {src:defaultHeroImages['career-application']},
 'script-to-production': {src:defaultHeroImages['script-to-production']},
 contact: {src:defaultHeroImages.contact},
 about: {src:'/assets/services/filming-1600.webp'},
 productions: placements['/productions/|EditorialPage-1|/assets/stills/fort-helicopter-action'],
};

function innerHeroPreload(page,base) {
 const image=pageHeroImages[page];
 if(!image)return '';
 const prefix=url=>base+url.slice(1);
 const optimized=optimizedImage(image.src,optimizedImages,base);
 const srcSet=optimized?.srcSet||image.srcSet?.split(', ').map(candidate=>prefix(candidate)).join(', ');
 const source=srcSet
  ? `imagesrcset="${escapeHtml(srcSet)}" imagesizes="100vw"`
  : `href="${escapeHtml(prefix(image.src))}"`;
 return `<link rel="preload" as="image" ${source} fetchpriority="high" data-page-hero-preload="default" />`;
}

export function frontendSeo(origin) {
 let base = '/';
 return {
  name:'kemsor-frontend-seo',
  configResolved(config) { base = config.base; },
  transformIndexHtml: {
   order:'post',
   handler(html) {
    const page = html.match(/<body\b[^>]*\bdata-page=["']([^"']+)["']/i)?.[1];
    // Legacy redirect documents have their own canonical destination.
    if (!page) return html;
    const seo = pageSeo(page,{origin,base});
    const hero = page === 'home' ? heroSlides.slice(-2)[0] : null;
    const posterSet = hero && (optimizedImage(hero.poster, optimizedImages, base)?.srcSet || hero.posterSrcSet?.split(', ').map(source => base + source.slice(1)).join(', '));
    const preload = posterSet ? `<link rel="preload" as="image" type="image/webp" imagesrcset="${escapeHtml(posterSet)}" imagesizes="100vw" fetchpriority="high" />` : '';
    const pagePreload = innerHeroPreload(page,base);
    const cleaned = html.replace('<!-- home-hero-preload -->', preload).replace('<!-- contact-hero-preload -->','')
     .replace(/<meta\b[^>]*\bname=["']viewport["'][^>]*>/i, tag=>pagePreload?`${tag}\n    ${pagePreload}`:tag)
     .replace('assets/fonts/manrope.ttf" as="font" type="font/ttf"', 'assets/fonts/manrope.woff2" as="font" type="font/woff2"').replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi,'').replace(/<meta\b(?=[^>]*\bname=["'](?:description|robots)["'])[^>]*>/gi,'');
    return {html:cleaned,tags:[
     {tag:'title',children:escapeHtml(seo.title),injectTo:'head'},
     {tag:'link',attrs:{rel:'canonical',href:seo.canonical},injectTo:'head'},
     ...seoMetaTags(seo).map(attrs=>({tag:'meta',attrs,injectTo:'head'})),
     ...(seo.schema?[{tag:'script',attrs:{type:'application/ld+json',id:'site-structured-data'},children:schemaJson(seo.schema),injectTo:'head'}]:[]),
    ]};
   },
  },
 };
}
