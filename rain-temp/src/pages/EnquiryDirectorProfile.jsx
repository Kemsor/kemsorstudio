import React,{useState} from 'react';
import {api} from '../talent-api';
import {profileCountryName} from '../../../shared/member-location.js';

function professionalLink(value){
 try{
  const url=new URL(value);
  return url.protocol==='https:'&&!url.username&&!url.password?url.href:null;
 }catch{return null;}
}

export default function EnquiryDirectorProfile({enquiryId}){
 const [director,setDirector]=useState(null);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState('');
 async function load(){
  if(loading||director)return;
  setLoading(true);
  setError('');
  try{setDirector((await api(`/api/talent/enquiries/${enquiryId}/director`)).director);}
  catch(error){setError(error.message);}
  finally{setLoading(false);}
 }
 const website=professionalLink(director?.director_website);
 const portfolio=professionalLink(director?.showreel);
 return <details className="member-enquiry-director" onToggle={event=>{
  if(event.currentTarget.open&&!error)load();
 }}>
  <summary>View director’s profile</summary>
  {loading&&<p role="status">Loading director profile…</p>}
  {error&&<p role="alert">{error} <button type="button" onClick={load}>Try again</button></p>}
  {director&&<div className="member-enquiry-director-details">
   <h4>{director.name}</h4>
   <p>{[director.specialty,director.department,director.organisation,director.city||profileCountryName(director.location_country)].filter(Boolean).join(' · ')}</p>
   {director.bio&&<p>{director.bio}</p>}
   {director.credits&&<p><strong>Credits</strong><br/>{director.credits}</p>}
   {director.director_formats.length>0&&<p><strong>Formats</strong> {director.director_formats.join(', ')}</p>}
   {director.languages&&<p><strong>Languages</strong> {director.languages}</p>}
   {(website||portfolio)&&<p className="member-director-links">
    {website&&<a href={website} target="_blank" rel="noopener noreferrer">Visit website</a>}
    {portfolio&&<a href={portfolio} target="_blank" rel="noopener noreferrer">View portfolio</a>}
   </p>}
  </div>}
 </details>;
}
