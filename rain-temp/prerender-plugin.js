import {parseFragment} from 'parse5';
import {sitePages} from './src/sitePages.js';
import {pageInfo} from './src/pageInfo.js';

import {build} from 'vite';
import {fork} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {resolve} from 'node:path';

export async function renderPages(base='/'){
 const outDir=await mkdtemp(resolve(import.meta.dirname,'.prerender-'));
 const pages=new Map();
 try{
  await build({configFile:false,base,publicDir:false,logLevel:'error',
   build:{ssr:'src/prerender.jsx',outDir,rollupOptions:{output:{entryFileNames:'render.mjs'}}}});
  await new Promise((done,fail)=>{
   const child=fork(resolve(outDir,'render.mjs'),[],{execArgv:[]});
   child.on('message',({key,html})=>pages.set(key,html));
   child.on('error',fail);
   child.on('close',code=>code===0?done():fail(new Error('Public page rendering failed')));
  });
  return pages;
 }finally{await rm(outDir,{recursive:true,force:true});}
}

const escape=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const attr=(node,key)=>node.attrs?.find(item=>item.name===key)?.value;
const skip=node=>['script','style','svg','video','form','dialog','select','textarea','noscript'].includes(node.tagName)
 ||attr(node,'aria-hidden')==='true'||attr(node,'role')==='status'||attr(node,'hidden')!==undefined;
function text(node){
 if(skip(node))return '';
 if(node.nodeName==='#text')return node.value;
 return (node.childNodes||[]).map(text).join(' ').replace(/\s+/g,' ').replace(/ +([.,?!])/g,'$1').trim();
}

// Only emit text and named links. Loading video, images or interactive controls
// twice would compete with the resources the interactive page actually needs.
export function readablePage(html,key,base){
 const blocks=[];
 function visit(node){
  if(skip(node))return;
  const tag=node.tagName;
  if(key==='shooting-on-location'&&attr(node,'data-managed-faq')!==undefined){
   blocks.push('<section id="questions">');
   node.childNodes.forEach(visit);
   blocks.push('</section>');
   return;
  }
  if(tag==='a'){
   const href=attr(node,'href');
   const label=text(node)||attr(node,'aria-label');
   if(label&&href&&/^(?:\/(?!\/)|mailto:|tel:|https:\/\/)/.test(href)){
    const url=href.startsWith('/')&&!href.startsWith(base)?base+href.slice(1):href;
    blocks.push(`<p><a href="${escape(url)}">${escape(label)}</a></p>`);
   }
   return;
  }
  if(['h1','h2','h3','h4','h5','h6','p','li','summary','blockquote','dt','dd'].includes(tag)){
   const value=text(node);
   if(/^Loading .*…$/.test(value)||value.includes('will appear here when'))return;
   const element=tag==='dt'?'h3':['li','summary','dd'].includes(tag)?'p':tag;
   if(value)blocks.push(`<${element}>${escape(value)}</${element}>`);
   return;
  }
  node.childNodes?.forEach(visit);
 }
 visit(parseFragment(html));
 if(!blocks.some(block=>block.startsWith('<h1>')))blocks.unshift(`<h1>${escape(pageInfo[key].label)}</h1>`);
 if(!blocks.some(block=>block.startsWith('<p>')&&!block.includes('<a ')))blocks.push(`<p>${escape(pageInfo[key].description)}</p>`);
 return `<main class="public-copy">${blocks.join('\n')}</main>`;
}

export function publicPages(){
 let pages,base;
 return {
  name:'kemsor-public-pages',apply:'build',
  configResolved(config){base=config.base;},
  async buildStart(){pages=await renderPages(base);},
  transformIndexHtml:{order:'post',handler(html){
   const key=html.match(/<body\b[^>]*data-page="([^"]+)"/)?.[1];
   if(!sitePages.some(page=>page.indexable&&page.key===key))return;
   if(!pages.get(key)||!html.includes('<div id="root"></div>'))throw Error('Missing public page: '+key);
   return html.replace('<div id="root"></div>',()=>`<div id="root">${readablePage(pages.get(key),key,base)}</div>`);
  }},
 };
}
