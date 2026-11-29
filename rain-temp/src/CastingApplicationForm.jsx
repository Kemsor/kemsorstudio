import React,{useRef,useState} from 'react';
import {api} from './talent-api';

export default function CastingApplicationForm({call,settings}){
 const submitting=useRef(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState('');
 async function submit(event){
  event.preventDefault();
  if(submitting.current)return;
  const fields=Object.fromEntries(new FormData(event.currentTarget));
  submitting.current=true;
  setBusy(true);
  setError('');
  try{
   const response=await api(`/api/casting-calls/${call.id}/applications`,{...fields,guest:true,consent:fields.consent==='on',terms_version:settings.version});
   setSuccess(response.message);
  }catch(error){setError(error.message);}
  finally{submitting.current=false;setBusy(false);}
 }
 if(!settings.enabled)return <p>Online applications are currently unavailable.</p>;
 if(success)return <p role="status">{success}</p>;
 return <form onSubmit={submit}>
  <label>Role<select name="role_key" required defaultValue={call.roles.length===1?call.roles[0].id:''}>
   <option value="">Choose a role</option>{call.roles.map(role=><option key={role.id} value={role.id}>{role.name}</option>)}
  </select></label>
  <label>Full name<input name="name" autoComplete="name" required maxLength="160"/></label>
  <label>Phone number<input name="phone" type="tel" autoComplete="tel" required maxLength="40"/></label>
  <label>Email address<input name="email" type="email" autoComplete="email" required maxLength="254"/></label>
  <label>Location<input name="location" autoComplete="address-level2" required maxLength="200"/></label>
  <label>Address<textarea name="address" autoComplete="street-address" rows="2" required maxLength="1000"/></label>
  <label>Experience<textarea name="experience" rows="4" required maxLength="4000"/></label>
  <label>Audition or portfolio links (optional)<textarea name="audition_links" rows="2" maxLength="8000"/><small>Paste up to five share links, one per line. You can leave this field blank.</small></label>
  <details><summary>Casting application terms</summary><p className="casting-requirements">{settings.terms}</p></details>
  <label className="casting-consent"><input type="checkbox" name="consent" required/> I accept the casting application terms and agree to share these details with the casting team.</label>
  {error&&<p role="alert">{error}</p>}
  <button type="submit" disabled={busy}>{busy?'Submitting…':'Submit application'}</button>
 </form>;
}
