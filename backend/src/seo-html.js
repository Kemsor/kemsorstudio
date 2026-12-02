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
