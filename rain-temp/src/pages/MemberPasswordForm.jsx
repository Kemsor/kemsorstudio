import React,{useState} from 'react';
import {api} from '../talent-api';
import {memberPasswordMinLength,memberPasswordMaxLength,memberPasswordRequirements,validMemberPassword} from '../../../shared/member-password.js';

export default function MemberPasswordForm({Field}){
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [changed,setChanged]=useState(false);
 const [formVersion,setFormVersion]=useState(0);

 async function submit(event){
  event.preventDefault();
  const {currentPassword,password,confirmation}=Object.fromEntries(new FormData(event.currentTarget));
  setError('');
  setChanged(false);
  if(!validMemberPassword(password)){
   setError(memberPasswordRequirements+' Start and end with a character other than a space.');
   return;
  }
  if(password!==confirmation){
   setError('The passwords do not match.');
   return;
  }
  setBusy(true);
  try{
   await api('/api/talent/password/change',{currentPassword,password,confirmation});
   setFormVersion(version=>version+1);
   setChanged(true);
  }catch(error){
   setError(error.message);
  }finally{
   setBusy(false);
  }
 }

 return <section className="member-panel member-password-panel" aria-label="Password settings">
  <form key={formVersion} className="talent-form" onSubmit={submit}>
   <Field label="Current password" name="currentPassword" type="password" visibilityLabel="current password"
    autoComplete="current-password" maxLength={memberPasswordMaxLength} required />
   <Field label="New password" name="password" type="password" visibilityLabel="new password"
    autoComplete="new-password" minLength={memberPasswordMinLength} maxLength={memberPasswordMaxLength}
    aria-describedby="member-password-requirements" required />
   <p id="member-password-requirements">{memberPasswordRequirements}</p>
   <Field label="Confirm new password" name="confirmation" type="password" visibilityLabel="confirmation password"
    autoComplete="new-password" minLength={memberPasswordMinLength} maxLength={memberPasswordMaxLength} required />
   <div className="member-actions">
    <button type="submit" className="member-primary" disabled={busy}>{busy?'Changing password…':'Change password'}</button>
   </div>
  </form>
  {error&&<p className="member-feedback is-error" role="alert">{error}</p>}
  {changed&&<p className="member-feedback" role="status">Password changed. Other sessions have been signed out.</p>}
 </section>;
}
