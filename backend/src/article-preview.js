import {resolve4} from 'node:dns/promises';
import {get} from 'node:https';
import {isIP} from 'node:net';
import ipaddr from 'ipaddr.js';
import {parse} from 'parse5';
import sharp from 'sharp';

export function articleUrl(value,base){
 if(typeof value!=='string'||value.length>2048)throw new Error('Expected a URL.');
 const url=new URL(value,base);
 if(url.hostname.startsWith('[')||url.protocol!=='https:'||url.username||url.password||url.port||url.href.length>2048)
  throw new Error('Expected an HTTPS URL.');
 url.hash='';
 return url;
}

export function publicAddress(ip){
 return isIP(ip)===4&&ipaddr.parse(ip).range()==='unicast';
}

// Connect only to a checked address. Keep the original hostname for TLS and Host.
async function download(url,image,signal,redirects=0){
 const host=url.hostname;
 const addresses=isIP(host)?[host]:await resolve4(host);
 signal.throwIfAborted();
 if(!addresses.length||!addresses.every(publicAddress))throw new Error('Non-public address.');
 const res=await new Promise((resolve,reject)=>{
  get(url,{agent:false,family:4,signal,lookup:(_host,_opts,done)=>done(null,addresses[0],4),
   headers:{'User-Agent':'KemsorNewsPreview/1.0','Accept':image?'image/*':'text/html','Accept-Encoding':'identity'}
  },resolve).on('error',reject);
 });
 try{
  if([301,302,303,307,308].includes(res.statusCode)&&res.headers.location&&redirects<4)
   return download(articleUrl(res.headers.location,url),image,signal,redirects+1);
  const type=(res.headers['content-type']||'').split(';')[0].trim().toLowerCase();
  if(res.statusCode!==200||!(image?['image/jpeg','image/png','image/webp','image/avif','image/gif'].includes(type):type==='text/html'))
   throw new Error('Unexpected response.');
  const limit=image?5*1024*1024:1024*1024;
  const chunks=[];
  let size=0;
  for await(const chunk of res){
   size+=chunk.length;
   if(size>limit&&image)throw new Error('Banner too large.');
   chunks.push(chunk);
   if(size>=limit)break;
  }
  return {url,bytes:Buffer.concat(chunks).subarray(0,limit)};
 }finally{res.destroy();}
}

// Preserve the publisher's calendar day, even for times near midnight.
function calendarDay(value){
 const day=typeof value==='string'&&value.trim().match(/^\d{4}-\d\d-\d\d(?=$|[T ])/i)?.[0];
 if(!day||day<'1000-01-01'||!Number.isFinite(Date.parse(day)))return null;
 return new Date(day).toISOString().startsWith(day)?day:null;
}

function articleSchema(text){
 try{
  const data=JSON.parse(text);
  const nodes=Array.isArray(data)?data:[data];
  return nodes.flatMap(node=>node?.['@graph']||node).find(node=>
   [node?.['@type']].flat().some(type=>/Article$|BlogPosting$|ReportageNewsArticle$/i.test(type)));
 }catch{return null;}
}

export function readMetadata(html,url){
 const fields=new Map();
 let schema,htmlTitle,headline,bylineDate;
 const stack=[parse(html)];
 while(stack.length){
  const node=stack.pop();
  if(node.tagName==='script'&&!schema&&node.attrs.some(a=>a.name==='type'&&a.value.toLowerCase()==='application/ld+json'))
   schema=articleSchema(node.childNodes[0]?.value);
  if(node.tagName==='title')htmlTitle||=node.childNodes[0]?.value;
  if(node.tagName==='h1')headline||=node.childNodes.map(child=>child.value||'').join('');
  if(node.tagName==='time'&&!bylineDate){
   const attrs=Object.fromEntries(node.attrs.map(a=>[a.name,a.value]));
   if(attrs.itemprop==='datePublished'||/\bpublished\b/.test(attrs.class))bylineDate=calendarDay(attrs.datetime);
  }
  if(node.tagName==='meta'){
   const attrs=Object.fromEntries(node.attrs.map(a=>[a.name,a.value]));
   const key=(attrs.property||attrs.name||attrs.itemprop||'').toLowerCase();
   const value=attrs.content?.replace(/\s+/g,' ').trim();
   if(value&&!fields.has(key))fields.set(key,value);
  }
  if(node.childNodes)for(let i=node.childNodes.length-1;i>=0;i--)stack.push(node.childNodes[i]);
 }
 const first=(...keys)=>keys.map(k=>fields.get(k)).find(Boolean);
 const title=[first('og:title','twitter:title'),schema?.headline,headline,htmlTitle]
  .find(value=>typeof value==='string'&&value.trim())?.replace(/\s+/g,' ').trim();
 const originalDate=[fields.get('article:published_time'),schema?.datePublished,fields.get('datepublished'),
  fields.get('pubdate'),fields.get('publishdate'),fields.get('parsely-pub-date'),bylineDate].map(calendarDay).find(Boolean);
 const summary=first('og:description','twitter:description','description')||'';
 return {
  title,originalDate,
  publisher:(first('og:site_name','application-name')||url.hostname.replace(/^www\./,'')).slice(0,255),
  summary:summary.length>240?summary.slice(0,239).trimEnd()+'…':summary,
  image:first('og:image:secure_url','og:image','og:image:url','twitter:image','twitter:image:src')
 };
}

export async function articlePreview(url){
 const signal=AbortSignal.timeout(12000);
 const page=await download(url,false,signal);
 const {image,...metadata}=readMetadata(page.bytes.toString('utf8'),page.url);
 let banner=null;
 if(image){
  try{
   const photo=await download(articleUrl(image,page.url),true,signal);
   // Never serve or render remote markup, including SVG masquerading as an image.
   const input=sharp(photo.bytes,{limitInputPixels:20000000});
   if(['jpeg','png','webp','gif','heif'].includes((await input.metadata()).format))
    banner=await input.rotate().resize({width:960,height:600,fit:'inside',withoutEnlargement:true}).webp({quality:82}).toBuffer();
  }catch{ /* A missing publisher image should not prevent a text card. */ }
 }
 return {...metadata,banner};
}
