import React,{useId} from 'react';

export default function MemberContactField({number=''}){
 const id=useId();
 return <label className="talent-field">
  Contact number
  <input type="tel" name="contact_phone" autoComplete="tel" required maxLength={30}
   defaultValue={number} placeholder="e.g. +91 98765 43210" aria-describedby={id}/>
  <small id={id}>Private to you and the studio. Include the country code for numbers outside India.</small>
 </label>;
}
