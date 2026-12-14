import {schemaJson,seoMetaTags} from '../../rain-temp/src/seo.js';

const escape=value=>String(value).replace(/[&<>"']/g,char=>({
 '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;',
}[char]));

export function renderSeoHead(html,seo){
 const tags=[
  `<title>${escape(seo.title)}</title>`,
  `<link rel="canonical" href="${escape(seo.canonical)}">`,
  ...seoMetaTags(seo).map(attrs=>`<meta ${Object.entries(attrs).map(([key,value])=>`${key}="${escape(value)}"`).join(' ')}>`),
 ];
 if(seo.schema)tags.push(`<script type="application/ld+json" id="site-structured-data">${schemaJson(seo.schema)}</script>`);
 return html
  .replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi,'')
  .replace(/<link\b(?=[^>]*\brel=["']canonical["'])[^>]*>/gi,'')
  .replace(/<meta\b(?=[^>]*(?:name|property)=["'](?:description|robots|og:[^"']+|twitter:[^"']+)["'])[^>]*>/gi,'')
  .replace(/<script\b(?=[^>]*\bid=["']site-structured-data["'])[^>]*>[\s\S]*?<\/script>/gi,'')
  .replace('</head>',()=>`${tags.join('\n')}\n</head>`);
}

// Detail routes reuse a listing's document, but supply their own public record.
// Accept both older builds with an empty root and builds with a text snapshot.
export const pageRoot=/<div id="root">(?:<main class="public-copy">[\s\S]*?<\/main>)?<\/div>/;

export function publishedHero(html,hero){
 return html.replace(pageRoot,root=>root.replace(/<h1>[^<]*<\/h1>(?:\s*<p>[^<]*<\/p>)?/,block=>{
  if(hero.title)block=block.replace(/<h1>[^<]*<\/h1>/,()=>`<h1>${escape(hero.title)}</h1>`);
  if(hero.description){
   const description=`<p>${escape(hero.description)}</p>`;
   block=block.includes('<p>')?block.replace(/<p>[^<]*<\/p>/,()=>description):block+description;
  }
  return block;
 }));
}

export function publishedQuestions(html,items,heading){
 return html.replace(/<section id="questions">[\s\S]*?<\/section>/,()=>{
  if(!items.length)return '';
  const answers=items.map(([question,answer])=>`<p>${escape(question)}</p><p>${escape(answer)}</p>`).join('');
  return `<section id="questions"><h2>${escape(heading||'Questions.')}</h2>${answers}</section>`;
 });
}
