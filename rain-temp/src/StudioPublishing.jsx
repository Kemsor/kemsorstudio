import {studioNewsHref} from '../../shared/press-releases.js';
import { studioEmail } from './studioContact';
import StudioImage from './StudioImage';
import React from 'react';
import {useCms,CmsText} from './CmsContent';
import {TextLink} from './PageUI';
import './studio-publishing.css';

export function HomeNews(){
 const {entries}=useCms();const news=entries.filter(entry=>entry.type==='news').slice(0,3);
 if(!news.length)return null;
 return <section className="page-section homepage-news"><p className="page-eyebrow">FROM THE STUDIO</p><h2>News & highlights</h2><div className="publishing-cards">{news.map(entry=><article key={entry.id}><h3><a href={studioNewsHref(entry.slug,import.meta.env.BASE_URL)}>{entry.title}</a></h3><p>{entry.summary}</p></article>)}</div><TextLink href="/news/">News</TextLink></section>;
}
export function PressResources(){
 const {entries,settings}=useCms();const assets=entries.filter(entry=>entry.type==='press_asset');
 return <section className="page-section press-resources"><h2>Approved studio resources</h2>{!assets.length&&<p>Company profiles and approved media resources will be published here when available.</p>}<div className="publishing-cards">{assets.map(entry=><article key={entry.id}>{entry.image_url&&<StudioImage mediaSlot="StudioPublishing-2" src={entry.image_url} alt={entry.image_alt||entry.title} loading="lazy"/>}<h3>{entry.title}</h3><p>{entry.summary}</p><CmsText richText={entry.metadata?.rich_text} text={entry.body}/><p className="asset-usage">{entry.metadata?.usage}</p>{entry.metadata?.asset_url&&<a className="line-link" href={entry.metadata.asset_url} target="_blank" rel="noopener noreferrer">Open approved resource</a>}</article>)}</div><h3>Media enquiries</h3>{<p><a href={`mailto:${studioEmail}`}>{studioEmail}</a></p>}<TextLink href="/contact/?category=press#project-brief">Send a press enquiry</TextLink></section>;
}
