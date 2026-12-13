import React,{createContext,useContext,useId,useState} from 'react';
import callingCodes from '../../../shared/country-calling-codes.json';
import {indiaStates,otherCity,profileCountries,profileCountryName} from '../../../shared/member-location.js';
import {memberPhoneParts} from '../../../shared/enquiry-phone-validation.js';

export const MemberProfileErrors=createContext({});
const states=Object.keys(indiaStates).sort((a,b)=>a.localeCompare(b));
const countries=profileCountries.map(code=>[code,profileCountryName(code)])
 .sort((a,b)=>Number(b[0]==='IN')-Number(a[0]==='IN')||a[1].localeCompare(b[1]));

function FieldError({id,message}){
 return <span className="member-field-error-slot" id={id} aria-live="polite">{message}</span>;
}

export function MemberProfileField({label,name,type='text',children,...props}){
 const errors=useContext(MemberProfileErrors);
 const id=useId();
 const inputProps={...props,name,'aria-label':props['aria-label']||label,'aria-invalid':errors[name]?true:undefined,
  'aria-describedby':[id,props['aria-describedby']].filter(Boolean).join(' ')};
 return <label className="talent-field member-profile-field">
  <span className="member-profile-label">{label}</span>
  <FieldError id={id} message={errors[name]}/>
  {type==='select'?<select {...inputProps}>{children}</select>:type==='textarea'?<textarea {...inputProps}/>:<input {...inputProps} type={type}/>}
 </label>;
}

export function MemberFormatError(){
 const {director_formats}=useContext(MemberProfileErrors);
 return <FieldError id="member-format-error" message={director_formats}/>;
}

function initialLocation(user){
 let state=user.base_state||'';
 if(!Object.hasOwn(indiaStates,state)&&state){
  state=Object.keys(indiaStates).find(name=>name.toLowerCase()===state.toLowerCase())||'';
 }
 if(!state&&user.city&&!user.location_country){
  const matches=Object.keys(indiaStates).filter(name=>indiaStates[name].includes(user.city));
  if(matches.length===1)state=matches[0];
 }
 return {state,country:user.location_country||(state?'IN':'')};
}

export function MemberLocationFields({user}){
 const [initial]=useState(()=>initialLocation(user));
 const [country,setCountry]=useState(initial.country);
 const [state,setState]=useState(initial.state);
 const [city,setCity]=useState(()=>!user.city?'':(indiaStates[initial.state]||[]).includes(user.city)?user.city:otherCity);
 const [customCity,setCustomCity]=useState(user.city||'');
 return <>
  <MemberProfileField label="Country" type="select" name="location_country" value={country} autoComplete="country" required
   onChange={event=>setCountry(event.target.value)}>
   <option value="">Choose a country</option>
   {countries.map(([code,name])=><option key={code} value={code}>{name}</option>)}
  </MemberProfileField>
  {country==='IN'&&<>
   <MemberProfileField label="State or union territory" type="select" name="base_state" value={state} autoComplete="address-level1" required
    onChange={event=>{setState(event.target.value);setCity('');setCustomCity('');}}>
    <option value="">Choose a state or union territory</option>
    {states.map(name=><option key={name}>{name}</option>)}
   </MemberProfileField>
   <MemberProfileField label="City or town" type="select" name="city" value={city} required disabled={!state}
    onChange={event=>setCity(event.target.value)}>
    <option value="">{state?'Choose a city or town':'Select a state first'}</option>
    {(indiaStates[state]||[]).map(name=><option key={name}>{name}</option>)}
    <option value={otherCity}>Other city or town</option>
   </MemberProfileField>
   {city===otherCity&&<MemberProfileField label="Your city or town" name="other_city" value={customCity}
    onChange={event=>setCustomCity(event.target.value)} required maxLength={100}/>}
  </>}
  {country&&country!=='IN'&&<MemberProfileField label="Address" name="location_address" type="textarea"
   autoComplete="street-address" defaultValue={user.location_address||''} rows={2} required maxLength={300}
   aria-describedby="member-address-privacy"/>}
  {country&&country!=='IN'&&<small id="member-address-privacy" className="member-profile-field-hint">Your address is private to you and the studio.</small>}
 </>;
}

export function MemberProfilePhone({number}){
 const phone=memberPhoneParts(number);
 return <div className="member-profile-phone">
  <div className="member-profile-phone-controls">
   <MemberProfileField label="Country code" name="contact_phone_country" type="select" defaultValue={phone.country} autoComplete="tel-country-code" required>
    <MemberCallingCodeOptions/>
   </MemberProfileField>
   <MemberProfileField label="Mobile number" name="contact_phone" type="tel" defaultValue={phone.number} placeholder="Number without country code"
    autoComplete="tel-national" aria-describedby="member-phone-privacy" required maxLength={30}/>
  </div>
  <small className="member-profile-field-hint" id="member-phone-privacy">Private to you and the studio.</small>
 </div>;
}

export function MemberCallingCodeOptions(){
 return countries.map(([code,name])=><option key={code} value={code}>+{callingCodes[code]} · {name}</option>);
}
