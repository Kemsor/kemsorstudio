import React,{useEffect,useState} from 'react';
import {CTA} from './PageUI';
import './casting-calls.css';

const applicationDate=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const postingTime=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true,timeZone:'Asia/Kolkata'});
export const formatCastingDate=value=>applicationDate.format(new Date(`${value}T00:00:00Z`));
export const castingCallHref=id=>`/casting-call/?id=${encodeURIComponent(id)}`;

export function CastingPostedAt({value}){
 const posted=new Date(value);
 return value&&!Number.isNaN(posted.getTime())?<time dateTime={value}>{postingTime.format(posted)} IST</time>:null;
}

export function castingApplicationStatus(call){
 if(call.state==='scheduled')return `Applications open ${formatCastingDate(call.opens_on)}`;
 if(call.state==='closed')return call.call_state==='closed'?'Applications closed':`Applications closed ${formatCastingDate(call.deadline)}`;
 return call.can_apply?`Apply through ${formatCastingDate(call.deadline)}`:'Online applications unavailable';
}
export function useCastingCalls(){
 const [data,setData]=useState({calls:[],hasMore:false}),[page,setPage]=useState(1),[loading,setLoading]=useState(true),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 useEffect(()=>{const controller=new AbortController();setLoading(true);setError('');fetch(`/api/casting-calls?page=${page}`,{signal:controller.signal}).then(async response=>{if(!response.ok)throw new Error('Casting calls could not be loaded. Please try again.');return response.json();}).then(setData).catch(error=>{if(error.name!=='AbortError')setError(error.message);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});return()=>controller.abort();},[page,retry]);
 return {data,page,setPage,loading,error,retry:()=>setRetry(value=>value+1)};
}

export function CastingPages({page,hasMore,setPage}){
 if(page===1&&!hasMore)return null;
 return <nav aria-label="Casting call pages">
  <button type="button" disabled={page===1} onClick={()=>setPage(value=>value-1)}>Previous</button>
  <span>Casting calls · Page {page}</span>
  <button type="button" disabled={!hasMore} onClick={()=>setPage(value=>value+1)}>Next</button>
 </nav>;
}

export default function CastingCalls(){
 const {data,page,setPage,loading,error,retry}=useCastingCalls();
 return <section id="casting-calls" className="casting-board" aria-labelledby="casting-board-title">
  <h2 id="casting-board-title">Casting calls</h2>
  {loading?<p role="status">Loading casting calls…</p>:error?<div role="alert"><p>{error}</p><button type="button" onClick={retry}>Try again</button></div>:<>
   {data.calls.length?<div className="casting-board-grid">{data.calls.map(call=><article key={call.id}>
    <h3>{call.title}</h3>
    <p>{call.summary}</p>
    <p className="casting-board-meta">{call.published_at&&<span>Posted <CastingPostedAt value={call.published_at}/></span>}<span>{castingApplicationStatus(call)}</span></p>
    <CTA href={`${castingCallHref(call.id)}${call.can_apply?'#apply':''}`}>{call.can_apply?'Apply now':'View details'}</CTA>
   </article>)}</div>:<p>No casting calls are currently announced. Check back for new opportunities.</p>}
   <CastingPages page={page} hasMore={data.hasMore} setPage={setPage}/>
  </>}
  <CTA className="cta-white casting-careers-cta" href="/careers/#openings">Explore studio careers</CTA>
 </section>;
}
