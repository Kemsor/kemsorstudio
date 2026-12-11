import React from 'react';
import {CmsText,useCms} from '../CmsContent';
import {InnerPageBanner} from '../ManagedHero';
import PageBreadcrumbs from '../PageBreadcrumbs';
import StudioImage from '../StudioImage';
import {getStudioContacts} from '../studioContact';
import {isPressResource,pressDownloads} from '../pressResources';
import './press-resources.css';

const formats={document:'PDF',image:'Image',video:'MP4',link:'External link'};
const base=import.meta.env.BASE_URL;

export default function PressResourcesPage(){
 const {entries,settings,connected}=useCms();
 const resources=entries.filter(isPressResource);
 const productions=new Map(entries.filter(entry=>entry.type==='production').map(entry=>[Number(entry.id),entry]));
 const {email:studioEmail}=getStudioContacts(settings);

 return <div className="press-resources-page">
  <InnerPageBanner className="inner-page-banner-compact" headingId="press-resources-title"
   breadcrumb={<PageBreadcrumbs page="press-resources" parentPage="news"/>}>
   <h1 id="press-resources-title">Press resources</h1>
   <p>Download electronic press kits and approved media from KEMSOR Studios.</p>
  </InnerPageBanner>
  <div className="press-directory">
   {!connected&&<p role="status">Loading press resources…</p>}
   {connected&&!resources.length&&<p>No press resources have been published yet.</p>}
   {resources.map(entry=>{
    const metadata=entry.metadata;
    const production=productions.get(Number(metadata.press_production_id));
    const downloads=pressDownloads(metadata);
    return <article className="press-kit" key={entry.id} id={entry.slug} aria-labelledby={`press-kit-${entry.id}`}>
     <div className="press-kit-copy">
      {metadata.category&&<p className="page-eyebrow">{metadata.category}</p>}
      <h2 id={`press-kit-${entry.id}`}>{entry.title}</h2>
      {production&&<p><a className="line-link" href={`${base}productions/${encodeURIComponent(production.slug)}/`}>{production.title}</a></p>}
      {entry.summary&&<p className="press-kit-summary">{entry.summary}</p>}
      {entry.image_url&&<StudioImage src={entry.image_url} alt={entry.image_alt||''} loading="lazy" decoding="async"/>}
      <CmsText text={entry.body} richText={metadata.rich_text}/>
      {metadata.press_credits&&<div><h3>Credits and biographies</h3><CmsText text={metadata.press_credits}/></div>}
      {metadata.press_release_details&&<div><h3>Release and festival information</h3><CmsText text={metadata.press_release_details}/></div>}
     </div>
     <div className="press-kit-files">
      <h3>Downloads</h3>
      <ul>
       {downloads.map((file,index)=>{
        const local=file.url.startsWith('/media/');
        return <li key={`${index}-${file.url}`}>
         <a href={file.url} download={local?true:undefined}>
          <span>{file.label}</span>
          <span className="press-file-format">{formats[file.kind]} <span aria-hidden="true">{local?'↓':'↗'}</span></span>
         </a>
        </li>;
       })}
      </ul>
      {metadata.usage&&<p><strong>Usage permission</strong><br/>{metadata.usage}</p>}
      {(metadata.press_contact_name||metadata.press_contact_email)&&<p>
       <strong>Media contact</strong><br/>
       {metadata.press_contact_name&&<>{metadata.press_contact_name}<br/></>}
       {metadata.press_contact_email&&<a href={`mailto:${metadata.press_contact_email}`}>{metadata.press_contact_email}</a>}
      </p>}
     </div>
    </article>;
   })}
   <p className="press-directory-contact">For media enquiries, email <a href={`mailto:${studioEmail}`}>{studioEmail}</a>.</p>
  </div>
 </div>;
}
