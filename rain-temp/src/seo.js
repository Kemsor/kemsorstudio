import {shootingFaqs} from '../../shared/shooting-faqs.js';
import { pageInfo, pageHref, breadcrumbParents, breadcrumbLabel, breadcrumbAncestors } from './pageInfo.js';

export const defaultSiteUrl = 'https://kemsorstudio.com';
export const noIndexPages = new Set(['login', 'login-artist', 'login-director', 'join', 'join-artist', 'join-director', 'profile', 'casting-call']);
export function siteOrigin(value = defaultSiteUrl) {
 const url = new URL(value);
 if (!['https:', 'http:'].includes(url.protocol)) throw new Error('Site URL must use HTTP or HTTPS');
 return url.origin;
}
export function pageSeo(page, { origin = defaultSiteUrl, base = '/', title, description, href, label, faqs } = {}) {
 const info = pageInfo[page];
 if (!info) throw new Error(`Unknown SEO page: ${page}`);
 const absolute = path => new URL(base !== '/' && path.startsWith(base) ? path : `${base}${path.replace(/^\//, '')}`, siteOrigin(origin)).href;
 const url = absolute(href||pageHref(page));
 const home = absolute('/');
 const organization = `${home}#organization`;
 const website = `${home}#website`;
 const name = title || info.title;
 const summary = description || info.description;
 const image = absolute('/assets/hero-films/kemsor-story-1600.webp');
 const indexable = !noIndexPages.has(page);
 const graph = [
  {'@type':'Organization','@id':organization,name:'Kemsor Studios',legalName:'KEMSOR STUDIOS PRIVATE LIMITED',url:home,logo:{'@type':'ImageObject',url:absolute('/assets/kemsor-logo.webp')}},
  {'@type':'WebSite','@id':website,url:home,name:'Kemsor Studios',publisher:{'@id':organization},inLanguage:'en'},
  {'@type':page==='contact'?'ContactPage':page==='about'?'AboutPage':'WebPage','@id':`${url}#webpage`,url,name,description:summary,isPartOf:{'@id':website},about:{'@id':organization},inLanguage:'en',...(page!=='home'?{breadcrumb:{'@id':`${url}#breadcrumb`}}:{})},
 ];
 // The homepage describes the studio as a local business using the same entity
 // referenced by the WebSite publisher and WebPage about properties.
 if(page==='home') Object.assign(graph[0],{
  '@type':'LocalBusiness',
  alternateName:'Kemsor Studios Dehradun',
  description:'Film production house in Dehradun and film production company in Uttarakhand for films, web series and documentaries.',
  url:home,
  email:'info@kemsorstudio.com',
  telephone:'+91-135-4097742',
  address:{
   '@type':'PostalAddress',
   streetAddress:'Indraprasth Colony, Lane No. 6, Ring Road, Nathanpur',
   addressLocality:'Dehradun',
   addressRegion:'Uttarakhand',
   postalCode:'248001',
   addressCountry:'IN',
  },
  areaServed:['Dehradun','Uttarakhand','India'],
  sameAs:[],
 });
 if(page==='shooting-on-location'){
  const items=faqs??shootingFaqs();
  if(items.length)graph.push({'@type':'FAQPage','@id':url+'#questions',isPartOf:{'@id':url+'#webpage'},
   mainEntity:items.map(([name,text])=>({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}))});
 }
 if(page!=='home'){
  const parent=label && href && href!==pageHref(page) ? page : breadcrumbParents[page];
  const trail=[['Home',home], ...breadcrumbAncestors(parent).map(([name,path])=>[name,absolute(path)])];
  trail.push([label||breadcrumbLabel(page),url]);
  graph.push({'@type':'BreadcrumbList','@id':`${url}#breadcrumb`,
   itemListElement:trail.map(([name,item],index)=>({'@type':'ListItem',position:index+1,name,item}))});
 }
 return {title:name,description:summary,canonical:url,image,imageAlt:'Cinematic production visual for Kemsor Studios',robots:indexable?'index, follow':'noindex, follow',schema:indexable?{'@context':'https://schema.org','@graph':graph}:null};
}
export function seoMetaTags(seo) {
 return [
  {name:'description',content:seo.description},
  {name:'robots',content:seo.robots},
  {property:'og:type',content:seo.ogType || 'website'},
  {property:'og:site_name',content:'Kemsor Studios'},
  {property:'og:locale',content:'en_IN'},
  {property:'og:title',content:seo.title},
  {property:'og:description',content:seo.description},
  {property:'og:url',content:seo.canonical},
  {property:'og:image',content:seo.image},
  {property:'og:image:alt',content:seo.imageAlt},
  {name:'twitter:card',content:'summary_large_image'},
  {name:'twitter:title',content:seo.title},
  {name:'twitter:description',content:seo.description},
  {name:'twitter:image',content:seo.image},
  {name:'twitter:image:alt',content:seo.imageAlt},
 ];
}
export const schemaJson = schema => JSON.stringify(schema).replace(/</g,'\\u003c');
