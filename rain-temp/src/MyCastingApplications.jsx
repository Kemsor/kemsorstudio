import React,{useEffect,useState} from 'react';
import {api,siteLink} from './talent-api';
import SiteIcon from './SiteIcon';

const statusLabels={submitted:'Submitted',reviewing:'Under review',shortlisted:'Shortlisted',rejected:'Declined'};
const submittedDate=new Intl.DateTimeFormat('en-GB',{dateStyle:'medium'});

export default function MyCastingApplications({applicationId}){
 const [page,setPage]=useState(1),[data,setData]=useState(null),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 useEffect(()=>{let current=true;setData(null);setError('');const query=applicationId?`id=${encodeURIComponent(applicationId)}`:`page=${page}`;api(`/api/casting-applications?${query}`).then(data=>{if(current)setData(data);}).catch(error=>{if(current)setError(error.message);});return()=>{current=false;};},[applicationId,page,retry]);
 return <section className="member-panel member-casting" aria-label="My casting applications">
  {applicationId&&<a className="member-casting-back" href={siteLink('profile')+'#applications'}>View all applications</a>}
  {error?<div role="alert"><p>{error}</p><button className="member-outline" onClick={()=>setRetry(value=>value+1)}>Try again</button></div>
   :!data?<p role="status">Loading applications…</p>
   :!data.applications.length?<div className="member-casting-empty">
    <span className="member-casting-icon"><SiteIcon name="script" size={24}/></span>
    <div><h2>{applicationId?'Application unavailable':'No casting applications yet'}</h2>
     <p>{applicationId?'You can review your other applications in this workspace.':'When you apply for a role, you can track its status here.'}</p></div>
    <a className="member-primary" href={applicationId?siteLink('profile')+'#applications':siteLink('produce/casting')+'#casting-calls'}>
     {applicationId?'View applications':'Explore casting calls'}<SiteIcon name="arrow" size={16}/>
    </a>
   </div>:<>
    <ul className="member-casting-list">{data.applications.map(application=><li key={application.id}>
     <article className="member-casting-record">
      <div><h2>{application.call_title||'Casting application'}</h2>
       {application.role_name&&<p>{application.role_name}</p>}
       <small>CAST-{String(application.id).padStart(6,'0')} · Submitted {submittedDate.format(new Date(application.created_at.replace(' ','T')+'Z'))}</small>
      </div>
      <span className="member-casting-status" data-status={application.status}>{statusLabels[application.status]||application.status}</span>
     </article></li>)}</ul>
    {!applicationId&&(page>1||data.hasMore)&&<nav className="member-casting-pagination" aria-label="My application pages">
     <button className="member-outline" disabled={page===1} onClick={()=>setPage(value=>value-1)}>Previous</button>
     <span aria-live="polite">Page {page}</span>
     <button className="member-outline" disabled={!data.hasMore} onClick={()=>setPage(value=>value+1)}>Next</button>
    </nav>}
   </>}
 </section>;
}
