import {productionDestination} from '../shared/production-routes.js';
import {publicPages} from './prerender-plugin.js';
import {readdirSync,readFileSync} from 'node:fs';
import { defineConfig, loadEnv } from 'vite';
import { frontendSeo } from './seo-plugin.js';
import { initialLoadingScreen } from './initial-loading.js';
import { siteOrigin, defaultSiteUrl } from './src/seo.js';
import { resolve } from 'node:path';
import { sitemapAssets } from './sitemap-plugin.js';
import {showreelCategory} from '../shared/gallery-categories.js';
import {websiteBuildSignature,websiteBuildStamp} from '../scripts/website-build-signature.mjs';

const entries=['awards','press-resources','press-reviews','showreel','gallery','leadership','team','sitemap','privacy-policy','partner-with-us','what-we-make/documentaries','what-we-make/series-ott','what-we-make/short-films','what-we-make/feature-films','shoot-in-uttarakhand','how-we-work','press-release','press-media','post','production-services','co-productions','post-production','artist-digital-media-studio','artist-digital-media-studio/enquiry','release','release/distribution-release-support','release/festival-awards-strategy','home','about','develop','develop/story-script','develop/packaging-talent','develop/budgeting-scheduling','finance','finance/co-production','finance/finance-structuring','finance/international-co-productions','what-we-make','produce','produce/line-production','produce/casting','produce/crew-equipment','produce/locations-logistics','produce/set-production-design','produce/shooting-on-location','capabilities','services','productions','projects','news','blog','careers','internships','career-application','casting-call','latest-openings','contact','legal','for-actors','join','join/artist','join/director','login','login/artist','login/director','profile','filmdesk','script-to-production'];
// Prefix runtime JSX/JS paths when hosting this static site in a subdirectory.
// Vite already applies its base to HTML, CSS and generated chunk imports.
const runtimeBase = () => {
 let base='/';
 return {
  name:'kemsor-runtime-base',
  apply:'build',
  configResolved(config){base=config.base;},
  transform(code,id){
   if(base==='/'||!/[\\/]src[\\/].*\.[jt]sx?$/.test(id))return null;
   return {
    code:code.replace(/(['"`])\/(?=(?:assets|leadership|team|partner-with-us|about|how-we-work|shoot-in-uttarakhand|develop|finance|what-we-make|produce|release|post|production-services|co-productions|post-production|artist-digital-media-studio|capabilities|productions|projects|press-release|press-media|news|gallery|showreel|blog|careers|internships|career-application|casting-call|latest-openings|contact|privacy-policy|sitemap|legal|for-actors|join|login|profile|filmdesk|script-to-production)\/|\$\{page\}\/|#home)/g,(_,quote)=>quote+base),
    map:null,
   };
  },
 };
};
const legacyPages=()=>{
 const redirects={'talent-hunt':'for-actors','find-talent':'for-actors',post:'post-production',services:'capabilities','india-production-services':'shoot-in-uttarakhand'};
 const configure=server=>{
  server.middlewares.use((req,res,next)=>{
   const production = productionDestination(req.url || '');
   if (production && ['GET','HEAD'].includes(req.method)) {
    return res.writeHead(301,{Location:server.config.base+production.slice(1)}).end();
   }
   const match=(req.url||'').match(/^\/(post|services|india-production-services|showreel|talent-hunt|find-talent)(?:\/|\/index\.html)?(\?.*)?$/);
   if(!['GET','HEAD'].includes(req.method)||!match)return next();
   const [,page,query='']=match;
   if(page==='showreel'){
    const search=new URLSearchParams(query);
    search.set('category',showreelCategory);
    return res.writeHead(301,{Location:`${server.config.base}gallery/?${search}`}).end();
   }
   res.writeHead(301,{Location:`${server.config.base}${redirects[page]}/${query}`}).end();
  });
 };
 return {name:'kemsor-legacy-pages',configureServer:configure,configurePreviewServer:configure};
};
const legacyPress=()=>({name:'kemsor-legacy-press',configureServer(server){
 server.middlewares.use((req,res,next)=>{
  if(!['GET','HEAD'].includes(req.method)||!/^\/(?:blog|press-media|press-release)(?:\/|\/index\.html)?(?:\?|$)/.test(req.url||''))return next();
  const query=(req.url||'').match(/\?.*$/)?.[0]||'';
  res.writeHead(301,{Location:`${server.config.base}news/${query}`}).end();
 });
}});
const legalPages=()=>({name:'kemsor-legal-pages',configureServer(server){server.middlewares.use((req,res,next)=>{if(/^\/legal\/[a-z0-9-]+\/?(?:\?.*)?$/.test(req.url||''))req.url='/legal/index.html';next();});}});
const notFoundPage=()=>({name:'kemsor-not-found',configureServer(server){
 server.middlewares.use((req,res,next)=>{
  const pathname=(req.url||'/').split('?')[0];
  const route=pathname.replace(/^\/|\/$/g,'').replace(/\/index\.html$/,'');
  if(!['GET','HEAD'].includes(req.method)||!req.headers.accept?.includes('text/html')||/^\/(?:api|admin|media|health|assets|legal)(?:\/|$)/.test(pathname)||(pathname.includes('.')&&!pathname.endsWith('.html'))||/^\/(?:productions|news)\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\/|$)/.test(pathname)||pathname==='/404.html'||pathname==='/index.html'||!route||entries.includes(route))return next();
  res.statusCode=404;res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('X-Robots-Tag','noindex, follow');
  res.end(req.method==='HEAD'?'':readFileSync(resolve(import.meta.dirname,'public/404.html')));
 });
}});
export default defineConfig(({mode}) => {
 const env=loadEnv(mode,process.cwd(),'');
 const origin=siteOrigin(process.env.SITE_URL||env.SITE_URL||env.VITE_SITE_URL||defaultSiteUrl);
 return {
 define:{'import.meta.env.VITE_SITE_URL':JSON.stringify(origin)},
 plugins:[legacyPages(),legacyPress(),notFoundPage(),legalPages(),runtimeBase(),sitemapAssets(origin),frontendSeo(origin),initialLoadingScreen(),publicPages(),{
  name:'kemsor-build-signature',apply:'build',generateBundle(){
   this.emitFile({type:'asset',fileName:websiteBuildStamp,source:websiteBuildSignature()});
  },
 }],
 appType:'mpa',
 server:{port:3007,strictPort:true,proxy:Object.fromEntries([...new Set(['/health','/admin','/api','/media','/script-submission','^/[a-z0-9-]+\\.(?:js|css)(?:\\?|$)','^/assets/[^/]+-[A-Za-z0-9_-]{8,}\\.(?:js|css)$','^/(?:productions|news)/[a-z0-9]+(?:-[a-z0-9]+)*(?:/|$)',...readdirSync(resolve(import.meta.dirname,'../backend/public')).filter(file=>!file.startsWith('.')).map(file=>'/'+file)])].map(prefix=>[prefix,{target:'http://127.0.0.1:8100'}]))},
 preview:{port:4177,strictPort:true},
 build:{target:'es2022',rollupOptions:{input:Object.fromEntries(entries.map(page=>[page,resolve(process.cwd(),page==='home'?'index.html':`${page}/index.html`)]))}},
};
});
