import ManagedHero from '../ManagedHero';
import PageBreadcrumbs from '../PageBreadcrumbs';
import {cmsText} from "../siteContent.js";
import React, {useState} from 'react';
import {ArrowRight,Search,Compass} from 'lucide-react';
import {sitemapGroups} from '../sitePages';
import './sitemap-page.css';

const descriptions=[
 'Meet the studio, explore our work and see how to join us.',
 'Explore production services, partnerships, post-production and release.',
 'Explore filming locations, productions, opportunities for actors and studio news.',
];
export default function SitemapPage(){
 const [query,setQuery]=useState('');
 const groups=sitemapGroups.map((group,index)=>({...group,id:`directory-${index+1}`,number:String(index+1).padStart(2,'0'),description:descriptions[index]}));
 const count=new Set(groups.flatMap(group=>group.pages.map(page=>page.href))).size;
 const search=query.trim().toLocaleLowerCase();
 const visible=groups.map(group=>({...group,pages:group.pages.filter(page=>`${page.label} ${group.title}`.toLocaleLowerCase().includes(search))})).filter(group=>group.pages.length);
 const matched=visible.reduce((sum,group)=>sum+group.pages.length,0);
 return <>
  <ManagedHero
   title={`${cmsText("SitemapPage","18c381d77aee0894","Every story starts")} ${cmsText("SitemapPage","c561d6b1dc802ca1","somewhere.")}`}
   description={cmsText("SitemapPage","143679fba8d1daa7","Browse KEMSOR’s studio pages, productions, services and contact information.")}
   breadcrumb={<PageBreadcrumbs page="sitemap"/>}
  />
  <div className="sitemap-page">
  <section className="sitemap-directory" aria-labelledby="sitemap-directory-title">
   <div className="sitemap-tools"><div><p className="sitemap-eyebrow">{cmsText("SitemapPage","cdab283e80ca97a5","THE COMPLETE PICTURE")}</p><h2 id="sitemap-directory-title">{cmsText("SitemapPage","830898ef792f0200","Explore the website")}</h2></div><div className="sitemap-search"><Search size={19} aria-hidden="true"/><label className="sitemap-sr-only" htmlFor="sitemap-search">{cmsText("SitemapPage","53a2954559648f7f","Search pages and sections")}</label><input id="sitemap-search" type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Find a page or section…" autoComplete="off"/>{query&&<button type="button" onClick={()=>setQuery('')}>{cmsText("SitemapPage","21156b2fde2d2432","Clear")}</button>}</div></div>
   <nav className="sitemap-jumps" aria-label="Sitemap sections">{visible.map(group=><a key={group.id} href={`#${group.id}`}>{group.title}<ArrowRight size={13} aria-hidden="true"/></a>)}</nav>
   <p className="sitemap-results" role="status">{search?`${matched} ${matched===1?'page':'pages'} found for ${query.trim()}`:`Browse all ${count} pages below.`}</p>
   <div className="sitemap-groups">{visible.map(group=><section className="sitemap-card" id={group.id} key={group.id} aria-labelledby={`${group.id}-title`}><div className="sitemap-card-heading"><span className="sitemap-number" aria-hidden="true">{group.number}</span><span className="sitemap-page-count">{group.pages.length} {group.pages.length===1?'page':'pages'}</span></div><h3 id={`${group.id}-title`}>{group.title}</h3><p>{group.description}</p><ul>{group.pages.map(page=><li key={page.href}><a href={page.href} aria-current={page.key==='sitemap'?'page':undefined}><span>{page.label}</span><ArrowRight size={17} strokeWidth={1.5} aria-hidden="true"/></a></li>)}</ul></section>)}</div>
   {!visible.length&&<div className="sitemap-empty"><Compass size={36} aria-hidden="true"/><h3>{cmsText("SitemapPage","22c45963b7538389","Let’s find another way.")}</h3><p>{cmsText("SitemapPage","5accf1742e91a23c","No pages match your search. Try “productions”, “careers” or “studio”.")}</p><button type="button" onClick={()=>setQuery('')}>{cmsText("SitemapPage","bf9e8655d20671aa","Show all pages ")}<ArrowRight size={16} aria-hidden="true"/></button></div>}
  </section>
  <div className="sitemap-bottom"><div><p className="sitemap-eyebrow">{cmsText("SitemapPage","3f8f420ea2af244a","CONTACT KEMSOR")}</p><h2>{cmsText("SitemapPage","6815e9a4f4a24725","Still looking for something?")}</h2></div><a href="/contact/">{cmsText("SitemapPage","dc9dc0e900fe7b24","Talk to the studio ")}<ArrowRight size={20} aria-hidden="true"/></a></div>
 </div></>;
}
