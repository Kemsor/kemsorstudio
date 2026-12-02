import React,{useRef,useState} from 'react';
import options from '../../shared/casting-application-options.json';
import {enhanceCastingLanguageInput} from '../../backend/public/casting-language-tags.js';
import '../../backend/public/casting-language-tags.css';
import {api} from './talent-api';

const languageInputRef=input=>input?enhanceCastingLanguageInput(input):undefined;

function LanguageField({name,label}){
 const id=`casting-${name}`;
 return <div className="casting-language-field">
  <label htmlFor={id}>{label}</label>
  <ul className="casting-language-tags" aria-label={`${label} selected`}></ul>
  <input ref={languageInputRef} id={id} name={name} placeholder={name==="languages_known" ? "e.g. Hindi, English" : "e.g. Garhwali"} aria-describedby={`${id}-help`} data-required-label maxLength={options.languageMaxLength} required />
  <small id={`${id}-help`}>Press comma or Enter to add each language.</small>
 </div>;
}

export default function CastingApplicationForm({call,settings}){
 const submitting=useRef(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState('');
 async function submit(event){
  event.preventDefault();
  if(submitting.current)return;
  const form=event.currentTarget;
  const fields=Object.fromEntries(new FormData(form));
  submitting.current=true;
  setBusy(true);
  setError('');
  try{
   const response=await api(`/api/casting-calls/${call.id}/applications`,{...fields,guest:true,consent:fields.consent==='on',terms_version:settings.version});
   setSuccess(response.message);
  }catch(error){if(!window.formValidation.serverErrors(form,error.fields))setError(error.message);}
  finally{submitting.current=false;setBusy(false);}
 }
 if(!settings.enabled)return <p>Online applications are currently unavailable.</p>;
 if(success)return <p role="status">{success}</p>;
 return <form onSubmit={submit}>
  <label>Role<select name="role_key" required defaultValue={call.roles.length===1?call.roles[0].id:''}>
   <option value="">Choose a role</option>{call.roles.map(role=><option key={role.id} value={role.id}>{role.name}</option>)}
  </select></label>
  <fieldset className="casting-fields">
   <legend>Personal information</legend>
   <label className="casting-wide-field">Full name<input name="name" placeholder="Your full name" autoComplete="name" required maxLength="160"/></label>
   <label>Date of birth<input name="date_of_birth" type="date" autoComplete="bday" required/><small>We calculate your age from this date.</small></label>
   <label>Gender<select name="gender" autoComplete="sex" defaultValue="" required>
    <option value="" disabled>Select gender</option>
    {options.genders.map(gender=><option key={gender}>{gender}</option>)}
   </select></label>
   <label className="casting-wide-field">Nationality<input name="nationality" placeholder="e.g. Indian" required maxLength="100"/></label>
   <label className="casting-wide-field">Current address<textarea name="address" placeholder="House or flat number, street and locality" autoComplete="street-address" rows="2" required maxLength="1000"/></label>
   <label>City<input name="location" placeholder="e.g. Dehradun" autoComplete="address-level2" required maxLength="200"/></label>
   <label>State<select name="state" autoComplete="address-level1" defaultValue="" required>
    <option value="" disabled>Select a state or union territory</option>
    <optgroup label="States">{options.states.map(state=><option key={state}>{state}</option>)}</optgroup>
    <optgroup label="Union territories">{options.unionTerritories.map(territory=><option key={territory}>{territory}</option>)}</optgroup>
   </select></label>
   <label>Mobile number<input name="phone" type="tel" data-phone-format="international" placeholder="e.g. +91 98765 43210" autoComplete="tel" required maxLength="40"/></label>
   <label>WhatsApp number (optional)<input name="whatsapp" type="tel" data-phone-format="international" placeholder="e.g. +91 98765 43210" maxLength="40"/></label>
   <label className="casting-wide-field">Email address<input name="email" type="email" placeholder="you@example.com" autoComplete="email" required maxLength="254"/></label>
  </fieldset>
  <fieldset className="casting-fields">
   <legend>Physical details and languages</legend>
   <label>Height (cm)<input name="height_cm" type="number" placeholder="e.g. 170" inputMode="decimal" min="0.01" step="0.01" required/></label>
   <label>Weight (kg)<input name="weight_kg" type="number" placeholder="e.g. 65" inputMode="decimal" min="0.01" step="0.01" required/></label>
   <label>Eye colour<input name="eye_colour" placeholder="e.g. Brown" required maxLength="80"/></label>
   <label>Hair colour<input name="hair_colour" placeholder="e.g. Black" required maxLength="80"/></label>
   <LanguageField name="languages_known" label="Languages known"/>
   <LanguageField name="native_language" label="Native language"/>
  </fieldset>
  <fieldset className="casting-fields">
   <legend>Audition experience</legend>
   <label className="casting-wide-field">Experience<textarea name="experience" placeholder="Mention any roles, training or related experience." rows="4" required maxLength="4000"/></label>
   <label className="casting-wide-field">Audition or portfolio links (optional)<textarea name="audition_links" placeholder="https://example.com/showreel" rows="2" maxLength="8000"/><small>Paste up to five share links, one per line.</small></label>
  </fieldset>
  <label>Signature<input name="signature" placeholder="Your full name as a signature" required maxLength="160"/><small>Type your full name to sign this application.</small></label>
  <details><summary>Casting application terms</summary><p className="casting-requirements">{settings.terms}</p></details>
  <label className="casting-consent"><input type="checkbox" name="consent" required/> I accept the casting application terms and agree to share these details with the casting team.</label>
  {error&&<p role="alert">{error}</p>}
  <button type="submit" disabled={busy}>{busy?'Submitting…':'Submit application'}</button>
 </form>;
}
