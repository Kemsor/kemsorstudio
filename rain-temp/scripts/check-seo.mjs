import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pageInfo, pageHref } from '../src/pageInfo.js';
import { sitePages, sitemapPages } from '../src/sitePages.js';
import { defaultSiteUrl, pageSeo, schemaJson } from '../src/seo.js';

const directory = resolve(process.argv[2] || 'dist');
const origin = process.argv[3] || defaultSiteUrl;
const base = process.argv[4] || '/';
const decode = value => value.replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');
const tags = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map(([tag]) => Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([,key,value])=>[key,decode(value)])));
for(const {key,href,indexable} of sitePages) {
 const html = readFileSync(resolve(directory,`.${href}index.html`),'utf8');
 const expected = pageSeo(key,{origin,base});
 const meta = tags(html,'meta');
 const get = key => meta.filter(tag=>tag.name===key || tag.property===key);
 const titles = [...html.matchAll(/<title>([\s\S]*?)<\/title>/gi)];
 assert.equal(titles.length,1,`${href}: title count`);
 assert.equal(decode(titles[0][1]),pageInfo[key].title);
 const canonical = tags(html,'link').filter(tag=>tag.rel==='canonical');
 assert.equal(canonical.length,1,`${href}: canonical count`);
 assert.equal(canonical[0].href,expected.canonical);
 if(['about','services','shoot-in-uttarakhand','productions','contact','careers','career-application','script-to-production','develop','story-script','packaging-talent','budgeting-scheduling','how-we-work','partner-with-us','artist-digital-media-studio','produce','line-production','casting','locations-logistics','crew-equipment','set-production-design','shooting-on-location','finance','finance-structuring','co-production','international-co-productions','what-we-make','documentaries','feature-films','series-ott','short-films','post-production','release','distribution-release','festival-awards','legal','privacy-policy','sitemap','talent-hunt'].includes(key)){
  const preloads=tags(html,'link').filter(tag=>tag['data-page-hero-preload']==='default');
  assert.equal(preloads.length,1,`${href}: hero preload count`);
  const [preload]=preloads;
  assert.equal(preload?.as,'image');
  assert.equal(preload.fetchpriority,'high');
  assert.ok(html.indexOf('name="viewport"')<html.indexOf('data-page-hero-preload'));
  if(preload.imagesrcset)assert.equal(preload.imagesizes,'100vw');
  for(const candidate of (preload.imagesrcset||preload.href).split(', '))assert.ok(existsSync(resolve(directory,candidate.split(' ')[0].slice(base.length))),candidate);
  if(key==='shoot-in-uttarakhand')assert.deepEqual(preload.imagesrcset.split(', ').map(candidate=>candidate.split(' ')[1]),['480w','800w','1280w','1600w']);
 }
 for(const [name,value] of Object.entries({description:expected.description,'og:title':expected.title,'og:description':expected.description,'og:url':expected.canonical,'og:image':expected.image,'twitter:card':'summary_large_image','twitter:title':expected.title,'twitter:description':expected.description,'twitter:image':expected.image,robots:expected.robots})) {
  assert.equal(get(name).length,1,`${href}: ${name} count`);
  assert.equal(get(name)[0].content,value,`${href}: ${name}`);
 }
 const schemas = [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
 assert.equal(schemas.length,indexable?1:0,`${href}: schema count`);
 const copy=html.match(/<div id="root"><main class="public-copy">([\s\S]*?)<\/main><\/div>/)?.[1];
 assert.equal(Boolean(copy),indexable,`${href}: only public pages receive snapshots`);
 if(indexable) {
  assert.equal((copy.match(/<h1>[^<]+<\/h1>/g)||[]).length,1,`${href}: public heading`);
  assert.match(copy,/<p>[^<]+<\/p>/,`${href}: public text`);
  assert.doesNotMatch(copy,/<(?:form|input|script|video|img)\b|Checking your session|Loading [^<]*…|#capability-post/);
  if(key==='shooting-on-location'){
   assert.match(copy,/Shoot-day management/);
   assert.doesNotMatch(copy,/Related work|See related work|FOCUS ON THE FRAME|UNIT · SCHEDULE · STORY/i);
   assert.match(copy,/Dehradun/);
   assert.equal(expected.title,'On-Location Film Production in India | Kemsor Studios');
   assert.match(copy,/href="[^"]*\/post-production\/"/);
  }
  const schema=JSON.parse(schemas[0][1]);
  if(key==='shooting-on-location'){
   const faq=schema['@graph'].find(item=>item['@type']==='FAQPage');
   const questions=copy.match(/<section id="questions">([\s\S]+?)<\/section>/)[1];
   const visible=[...questions.matchAll(/<p>(.*?)<\/p>/g)].map(match=>decode(match[1]));
   assert.equal(faq.mainEntity.length,6);
   assert.deepEqual(visible,faq.mainEntity.flatMap(item=>[item.name,item.acceptedAnswer.text]));
   const trail=schema['@graph'].find(item=>item['@type']==='BreadcrumbList').itemListElement;
   assert.deepEqual(trail.map(item=>[item.position,item.item]),[
    [1,new URL(base,origin).href],[2,new URL(base+'#services',origin).href],
    [3,new URL(base+'produce/',origin).href],[4,expected.canonical],
   ]);
  }
  const page=schema['@graph'].find(item=>item['@id']===`${expected.canonical}#webpage`);
  const businesses=schema['@graph'].filter(item=>item['@type']==='LocalBusiness');
  assert.equal(businesses.length,key==='home'?1:0,`${href}: homepage LocalBusiness`);
  if(key==='home'){
   const business=businesses[0];
   assert.equal(business.name,'Kemsor Studios');
   assert.equal(business.alternateName,'Kemsor Studios Dehradun');
   assert.equal(business.url,new URL(base,origin).href);
   assert.equal(business.email,'info@kemsorstudio.com');
   assert.equal(business.telephone,'+91-135-4097742');
   assert.deepEqual(business.address,{'@type':'PostalAddress',streetAddress:'Indraprasth Colony, Lane No. 6, Ring Road, Nathanpur',addressLocality:'Dehradun',addressRegion:'Uttarakhand',postalCode:'248001',addressCountry:'IN'});
   assert.deepEqual(business.areaServed,['Dehradun','Uttarakhand','India']);
   assert.deepEqual(business.sameAs,[]);
   assert.equal(page.about['@id'],business['@id']);
   assert.equal(schema['@graph'].find(item=>item['@type']==='WebSite').publisher['@id'],business['@id']);
  }
  assert.equal(page.url,expected.canonical);
  assert.equal(page.name,expected.title);
  assert.equal(schema['@graph'].filter(item=>item['@type']==='BreadcrumbList').length,key==='home'?0:1);
 }
 assert.ok(existsSync(resolve(directory,'assets/hero-films/kemsor-story-1600.webp')));
}
const xml=readFileSync(resolve(directory,'sitemap.xml'),'utf8');
const locations=[...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(([,url])=>decode(url));
assert.deepEqual(new Set(locations),new Set(sitemapPages.map(page=>pageSeo(page.key,{origin,base}).canonical)));
assert.ok(readFileSync(resolve(directory,'robots.txt'),'utf8').includes(new URL(`${base}sitemap.xml`,origin).href));
for(const [route,destination] of [['services','production-services'],['projects','productions'],['blog','news'],['press-media','news'],['press-release','news'],['post','post-production'],['showreel','gallery'],['latest-openings','careers']]) {
 const html=readFileSync(resolve(directory,route,'index.html'),'utf8');
 assert.equal(tags(html,'meta').find(tag=>tag.name==='robots')?.content.includes('noindex'),true);
 assert.ok(html.includes(`../${destination}/`));
}
assert.ok(!schemaJson({'name':'</script><script>alert(1)</script>'}).includes('</script>'));
const cms=pageSeo('contact',{origin,base,title:'Approved CMS title',description:'Approved CMS description'});
assert.equal(cms.schema['@graph'][2].name,'Approved CMS title');
assert.equal(cms.canonical,new URL(`${base}contact/`,origin).href);
console.log(`SEO checks passed: ${sitePages.length} pages, ${locations.length} sitemap URLs, metadata, structured data and redirects (${origin}${base}).`);
