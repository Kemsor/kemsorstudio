import React,{useId} from 'react';
import {MemberCallingCodeOptions} from './pages/MemberProfileFields';

export default function MemberContactField(){
 const id=useId();
 return <fieldset className="member-registration-phone">
  <legend>Contact number</legend>
  <div className="member-registration-phone-controls">
   <label className="talent-field">Country code
    <select name="contact_phone_country" defaultValue="IN" autoComplete="tel-country-code" required>
     <MemberCallingCodeOptions/>
    </select>
   </label>
   <label className="talent-field">Mobile number
    <input type="tel" name="contact_phone" autoComplete="tel-national" required maxLength={30}
     placeholder="Mobile number" aria-describedby={id}/>
   </label>
  </div>
  <small id={id}>Enter the number without its country code. It stays private to you and the studio.</small>
 </fieldset>;
}
