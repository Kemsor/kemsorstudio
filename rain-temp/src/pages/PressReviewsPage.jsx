import React,{useEffect,useState} from 'react';
import {InnerPageBanner} from '../ManagedHero';
import PageBreadcrumbs from '../PageBreadcrumbs';
import PressReviewList from '../PressReviewList';
import {CTA} from '../PageUI';

export default function PressReviewsPage(){
 const [selection,setSelection]=useState({production:'',page:1});
 const [data,setData]=useState(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState(false);
 const {production,page}=selection;
 useEffect(()=>{
  const controller=new AbortController();
  const query=new URLSearchParams({page});
  if(production)query.set('production',production);
  fetch('/api/press-reviews?'+query,{signal:controller.signal})
   .then(response=>{
    if(!response.ok)throw new Error('Unable to load reviews.');
    return response.json();
   })
   .then(result=>{setData(result);setError(false);})
   .catch(()=>{if(!controller.signal.aborted)setError(true);})
   .finally(()=>{if(!controller.signal.aborted)setLoading(false);});
  return ()=>controller.abort();
 },[production,page]);

 function browse(next){
  setLoading(true);
  setSelection(next);
 }
 const hasFilter=(data?.productions.length||0)>1;
 const status=loading?<p role="status">Loading reviews…</p>:
  error?<p role="alert">Reviews are temporarily unavailable.</p>:
  !data?.reviews.length?<p role="status">{production?'No press reviews for this production.':'No press reviews have been published yet.'}</p>:null;

 return <>
  <InnerPageBanner headingId="press-reviews-title" className="inner-page-banner-compact"
   breadcrumb={<PageBreadcrumbs page="press-reviews" parentPage="news"/>}>
   <h1 id="press-reviews-title">Press Reviews</h1>
   <p>Read what critics and publications have written about KEMSOR productions.</p>
  </InnerPageBanner>
  <div className="press-review-directory">
   <div className="press-review-directory-toolbar">
    {hasFilter?<label>Filter by production
     <select value={production} onChange={event=>browse({production:event.target.value,page:1})}>
      <option value="">All productions</option>
      {data.productions.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}
     </select>
    </label>:status}
    <CTA href="/api/press-reviews/submit">Submit a review</CTA>
   </div>
   {hasFilter&&status}
   {!loading&&!error&&data?.reviews.length>0&&<PressReviewList reviews={data.reviews} showProduction/>}
   {!loading&&!error&&(page>1||data?.hasMore)&&<nav className="press-review-pagination" aria-label="Press review pages">
    <button type="button" disabled={page===1} onClick={()=>browse({production,page:page-1})}>Previous</button>
    <span>Page {page}</span>
    <button type="button" disabled={!data.hasMore} onClick={()=>browse({production,page:page+1})}>Next</button>
   </nav>}
  </div>
 </>;
}
