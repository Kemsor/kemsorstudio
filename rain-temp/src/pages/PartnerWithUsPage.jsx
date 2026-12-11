import SectionSubmenu from '../SectionSubmenu';
import {cmsText} from '../siteContent';
import {useCms} from '../CmsContent';
import StudioImage from '../StudioImage';
import PageVisuals from '../VisualChapters';
import React, {useEffect,useState} from 'react';
import {CTA} from '../PageUI';
import {partnerRoutes} from './partnerRoutes';
import EnquiryForm from '../EnquiryForm';
import {partnershipEnquiryCategories,partnershipEnquiryHref} from '../../../shared/partnership-enquiry.js';
import './partner-with-us.css';

const formHref=(category,options)=>import.meta.env.BASE_URL+partnershipEnquiryHref(category,options).slice(1);

function RouteList({title,items,ordered=false}){const Tag=ordered?'ol':'ul';return <section className="partner-route-list"><h3>{title}</h3><Tag>{items.map(item=><li key={item}>{item}</li>)}</Tag></section>}
export default function PartnerWithUsPage(){
 const {entries}=useCms();
 const mediaPartners=entries.filter(entry=>entry.type==='media_partner'&&entry.image_url);
 const params=new URLSearchParams(location.search);
 const initial=()=>{const id=new URLSearchParams(location.search).get('route');return partnerRoutes.some(route=>route.id===id)?id:'filmmakers';};
 const [active,setActive]=useState(initial);
 useEffect(()=>{const back=()=>setActive(initial());addEventListener('popstate',back);return()=>removeEventListener('popstate',back);},[]);
 const route=partnerRoutes.find(route=>route.id===active);
 const incomingCategory=params.get('category');
 const category=partnershipEnquiryCategories.includes(incomingCategory)?incomingCategory:params.has('route')?route.category:'partnerships';
 const choose=id=>{setActive(id);const url=new URL(location.href);url.searchParams.set('route',id);history.replaceState(history.state,'',`${url.pathname}${url.search}${url.hash}`);};
 const selectedIndex=partnerRoutes.findIndex(item=>item.id===active);
 return <PageVisuals page="partner-with-us"><div className="partner-page">
  <section className="inner-hero partner-page-hero partner-width"><p className="partner-page-eyebrow">{cmsText("PartnerWithUsPage","6b12f79334b87c46","PARTNER WITH US")}</p><h1>{cmsText("PartnerWithUsPage","cbe8a0231f5c169d","Partner with us.")}</h1><h2>{cmsText("PartnerWithUsPage","4312a5ad1dafa0e7","Four ways in.")}<br/><span>{cmsText("PartnerWithUsPage","02b4a7daf8e8b7f6","One team behind every one.")}</span></h2><p>{cmsText("PartnerWithUsPage","cfa090add84f0987","Choose the option that fits your role and project. Each route explains how Kemsor can help and what to include in your enquiry.")}</p></section>
  <SectionSubmenu section="studio" page="partner-with-us"/>
  <section className="partner-route-picker partner-width" aria-labelledby="partner-route-label">
   <p className="partner-page-eyebrow" id="partner-route-label">{cmsText("PartnerWithUsPage","0270484c5651c92a","CHOOSE YOUR ROUTE")}</p>
   <select className="partner-route-select" aria-labelledby="partner-route-label" aria-controls="partner-route-panel" value={active} onChange={event=>choose(event.target.value)}>
    {partnerRoutes.map(item=><option key={item.id} value={item.id}>{item.tag.replace(/^For /,'')}</option>)}
   </select>
   <section id="partner-route-panel" className="partner-connected-panel" aria-labelledby="partner-route-heading" key={active}>
    <div className="partner-selected-intro">
     <div className="partner-selected-card"><StudioImage mediaSlot="PartnerWithUsPage-1" src={`/assets/stills/${['work-period-camera','work-camera-crew','financing-co-production','daylight-valley-production'][selectedIndex]}-640.webp`} sizes="auto, (max-width: 800px) 80vw, 30vw" alt="" width="640" height="360" loading="lazy" decoding="async"/><div className="partner-selected-copy"><strong>{route.card}</strong><p>{route.line}</p></div></div>
     <div className="partner-route-heading"><p className="partner-page-eyebrow">{route.tag}</p><h2 id="partner-route-heading">{route.heading}</h2><p>{route.intro}</p></div>
    </div>
   <div className="partner-route-grid"><div className="partner-route-copy"><RouteList title={cmsText("PartnerWithUsPage","a6b9a2ad040a16d6","What we offer you")} items={route.offers}/><RouteList title={cmsText("PartnerWithUsPage","6dd74e5cb2f4f252","What to send")} items={route.send}/><RouteList title={cmsText("PartnerWithUsPage","464f1640c107281d","What happens next")} items={route.next} ordered/><aside className="partner-route-note">{route.note}</aside></div><section className="partner-route-form"><h3>{route.formHeading}</h3><p>Use the partnership form to share a short brief.</p><CTA href={formHref(route.category,{route:route.id})}>{route.submit}</CTA></section></div>
   </section>
  </section>
  {mediaPartners.length>0&&<section className="partner-media partner-width" aria-labelledby="partner-media-heading">
   <h2 id="partner-media-heading">Media partners</h2>
   <div className="partner-media-grid">{mediaPartners.map(partner=>{
    const website=partner.metadata?.website_url;
    const logo=<StudioImage className="partner-media-logo" src={partner.image_url} alt={partner.image_alt||partner.title} loading="lazy" decoding="async"/>;
    return website?.startsWith('https://')
     ?<a href={website} key={partner.id} aria-label={partner.title}>{logo}</a>
     :<div key={partner.id}>{logo}</div>;
   })}</div>
  </section>}
  <section className="partner-business-channels partner-width"><h2>{cmsText("PartnerWithUsPage","a68d106b81002f89","Other ways to work together")}</h2><div>{[[cmsText("PartnerWithUsPage","584b423c36148843","Marketing & brand collaboration"),'brand'],[cmsText("PartnerWithUsPage","286f1ef0d1b8610a","Distribution & OTT partnerships"),'distribution'],[cmsText("PartnerWithUsPage","df1f3e0ef4bd2d48","Production partner registration"),'partner_registration'],[cmsText("PartnerWithUsPage","aa7fb42209f721f4","Strategic business partnerships"),'partnerships']].map(([label,category])=><a className="line-link" key={category} href={formHref(category)}>{label}</a>)}</div></section>
  <section className="partner-general partner-width"><div><h2>{cmsText("PartnerWithUsPage","2ac6f0c0a291bc48","Not sure which route fits?")}</h2><p>{cmsText("PartnerWithUsPage","9b9607e2402d2fee","Write to us anyway. We’ll point you to the right person.")}</p></div><CTA href="/contact/?via=partnership#project-brief">{cmsText("PartnerWithUsPage","57d106bf5878bc1a","General enquiry")}</CTA></section>
  <section className="partner-enquiry-section partner-width" id="partnership-enquiry" aria-labelledby="partnership-enquiry-title">
   <h2 id="partnership-enquiry-title">Partnership enquiry</h2>
   <EnquiryForm standalone partnership showHeading={false} sectionId={null} initialCategory={category}
    initialSubject={(params.get('subject')||'').slice(0,200)} />
  </section>
 </div></PageVisuals>;
}
