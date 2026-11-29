import React,{useEffect,useState} from 'react';
import {CTA,TextLink} from './PageUI';
import './casting-calls.css';
export default function CastingCalls(){
 const [data,setData]=useState({calls:[],hasMore:false}),[page,setPage]=useState(1),[loading,setLoading]=useState(true),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 useEffect(()=>{const controller=new AbortController();setLoading(true);setError('');fetch(`/api/casting-calls?page=${page}`,{signal:controller.signal}).then(async response=>{if(!response.ok)throw new Error('Casting calls could not be loaded. Please try again.');return response.json();}).then(setData).catch(error=>{if(error.name!=='AbortError')setError(error.message);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});return()=>controller.abort();},[page,retry]);
 return <section id="casting-calls" className="casting-board" aria-labelledby="casting-board-title">
  <h2 id="casting-board-title">Casting calls</h2>
  {loading?<p role="status">Loading casting calls…</p>:error?<div role="alert"><p>{error}</p><button type="button" onClick={()=>setRetry(value=>value+1)}>Try again</button></div>:<>
   {data.calls.length?<div className="casting-board-grid">{data.calls.map(call=><article key={call.id}>
    <h3>{call.title}</h3>
    <p>{call.summary}</p>
    <CTA href={`/casting-call/?id=${call.id}`}>View details</CTA>
   </article>)}</div>:<p>No casting calls are currently announced. Check back for new opportunities.</p>}
   {(page>1||data.hasMore)&&<nav aria-label="Casting call pages">
    <button type="button" disabled={page===1} onClick={()=>setPage(value=>value-1)}>Previous</button>
    <span>Page {page}</span>
    <button type="button" disabled={!data.hasMore} onClick={()=>setPage(value=>value+1)}>Next</button>
   </nav>}
  </>}
  <p><TextLink href="/careers/#openings">Explore studio careers</TextLink></p>
 </section>;
}
