import ManagedHero from '../ManagedHero';
import PageBreadcrumbs from '../PageBreadcrumbs';
import React from 'react';
import './production-detail.css';
export default function ProductionPersonPage(){
 const person=JSON.parse(document.getElementById('person-record')?.textContent||'null');if(!person)return <section className="production-detail"><h1>Profile not found</h1></section>;
 return <><ManagedHero title={person.name} description={person.profession} usePageSettings={false} breadcrumb={<PageBreadcrumbs parentPage="productions" label={person.name}/>}/><article className="production-detail production-person"><div className={`production-detail-grid ${person.image_url?'':'without-poster'}`}>{person.image_url&&<figure><img src={person.image_url} alt={person.image_alt||person.name}/></figure>}<section><h2>Biography</h2><p className="production-preserve-lines">{person.biography}</p>{person.website&&<a href={person.website} target="_blank" rel="noopener noreferrer">Official website →</a>}</section></div>{person.productions?.length>0&&<section><h2>Productions</h2><ul>{person.productions.map(production=><li key={production.slug}><a href={`/productions/${production.slug}/`}>{production.title}</a></li>)}</ul></section>}</article></>;
}
