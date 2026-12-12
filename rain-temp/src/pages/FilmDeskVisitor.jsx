import React,{useEffect,useRef,useState} from 'react';
import {api,siteLink} from '../talent-api';
import {useMember} from '../MemberSession';
import {filmDeskGoals,filmDeskMaterials,filmDeskRoles,filmDeskVisitorQuestions} from '../../../shared/filmdesk';

const steps=['Role and goal','Project brief','Contact details'];

export default function FilmDeskVisitor({disabled,onSignIn}){
 const [step,setStep]=useState(0);
 const [details,setDetails]=useState({});
 const [attachment,setAttachment]=useState(null);
 const [attachmentError,setAttachmentError]=useState('');
 function selectAttachment(event){
  const file=event.target.files[0];
  if(!file)return;
  if(!/\.(pdf|docx|jpe?g|png)$/i.test(file.name)||!file.size||file.size>5*1024*1024){
   setAttachmentError('Choose a PDF, DOCX, JPG or PNG up to 5 MB.');
  }else{
   setAttachment(file);
   setAttachmentError('');
  }
  event.target.value='';
 }

 const questions=filmDeskVisitorQuestions[details.goal];
 const [plan,setPlan]=useState(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const {signIn}=useMember();
 const [signingIn,setSigningIn]=useState(false);
 const [signInError,setSignInError]=useState('');
 const signInDialog=useRef(null);
 const heading=useRef(null);
 const focusHeading=useRef(false);

 useEffect(()=>{
  if(focusHeading.current)heading.current?.focus();
 },[step,plan]);

 const change=event=>{
  const {name,type,checked,value}=event.target;
  setDetails(current=>{
   if(name==='goal'&&current.goal!==value)return {...current,goal:value,brief:'',followUp:''};
   return {...current,[name]:type==='checkbox'?checked:value};
  });
 };
 const input=(name,label,attributes={})=><label>{label}
  <input {...attributes} name={name} value={details[name]??''} onChange={change}/>
 </label>;
 const select=(name,label,options)=><label>{label}
  <select aria-label={label} name={name} value={details[name]??''} onChange={change} required>
   <option value="">Choose {label.toLowerCase()}</option>
   {options.map(([value,caption])=><option key={value} value={value}>{caption}</option>)}
  </select>
 </label>;

 async function submitSignIn(event){
  event.preventDefault();
  if(signingIn)return;
  const {rememberMe,...credentials}=Object.fromEntries(new FormData(event.currentTarget));
  setSigningIn(true);
  setSignInError('');
  try{
   await signIn({...credentials,rememberMe:rememberMe==='on'});
   onSignIn(details);
  }catch(error){
   setSignInError(error.message);
   setSigningIn(false);
  }
 }

 async function submit(event){
  event.preventDefault();
  if(busy||disabled)return;
  focusHeading.current=true;
  if(step<2){setStep(step+1);return;}
  setBusy(true);
  setError('');
  try{
   let payload=details;
   if(attachment){
    payload=new FormData();
    for(const [name,value] of Object.entries(details))payload.set(name,String(value));
    payload.set('attachment',attachment);
   }
   const {plan}=await api('/api/production/visitor-plan',payload);
   setPlan(plan);
   setDetails({});
   setAttachment(null);
   setAttachmentError('');
  }catch(error){
   setError(error.message);
  }finally{
   setBusy(false);
  }
 }

 return <section className="fd-panel fd-visitor" id="fd-visitor-plan" aria-labelledby="fd-visitor-heading">
  {plan?<div className="fd-fields">
   <div>
    <h2 id="fd-visitor-heading" ref={heading} tabIndex={-1}>Your starter plan</h2>
    <h3>{plan.title}</h3>
    <p>{plan.role} · {plan.goal} · {plan.material}</p>
   </div>
   <dl className="fd-summary">
    <div><dt>{plan.questions[0]}</dt><dd>{plan.brief}</dd></div>
    {plan.attachment&&<div><dt>Supporting material</dt><dd>{plan.attachment}</dd></div>}
    {plan.followUp&&<div><dt>{plan.questions[1]}</dt><dd>{plan.followUp}</dd></div>}
   </dl>
   <div>
    <h3>Next steps</h3>
    <ol className="fd-visitor-actions">
     {plan.actions.map(({label,guidance})=><li key={label}><strong>{label}</strong><p>{guidance}</p></li>)}
    </ol>
   </div>
   <div className="fd-actions">
    <button type="button" onClick={()=>{setPlan(null);setStep(0);}}>Start another plan</button>
   </div>
  </div>:<>
   <div className="fd-form-header">
    <h2 id="fd-visitor-heading" ref={heading} tabIndex={-1}>{step===0?'Build your starter plan':steps[step]}</h2>
    <p>Tell us what you’re working on and submit your contact details to see your plan.</p>
   </div>
   <ol className="fd-steps" aria-label="Starter plan progress">
    {steps.map((label,index)=><li key={label} aria-current={step===index?'step':undefined}><span aria-hidden="true">{index+1}</span>{label}</li>)}
   </ol>
   <form onSubmit={submit}>
    <fieldset className="fd-fields" disabled={busy||disabled}>
     {step===0&&<div className="fd-pair">
      {select('role','Professional role',filmDeskRoles.map(role=>[role.role,role.label||role.role]))}
      {select('goal','Goal',filmDeskGoals.map(goal=>[goal.id,goal.label]))}
     </div>}
     {step===1&&<>
      <div className="fd-pair">
       {input('title','Project title',{maxLength:200,required:true})}
       {select('material','Starting material',filmDeskMaterials.map(item=>[item.id,item.label]))}
      </div>
      <label>{questions[0]}
       <textarea name="brief" value={details.brief??''} onChange={change} rows={4} maxLength={3000} required/>
      </label>
      <label>{questions[1]} (optional)
       <textarea name="followUp" value={details.followUp??''} onChange={change} rows={3} maxLength={3000}/>
      </label>
      <div>
       <label>Attach supporting material (optional)
        <input type="file" accept=".pdf,.docx,.jpg,.jpeg,.png" onChange={selectAttachment} aria-describedby="fd-attachment-help"/>
       </label>
       <p id="fd-attachment-help">One PDF, DOCX, JPG or PNG up to 5 MB. FilmDesk lists the filename in your starter plan. It uses your written answers to prepare the plan and discards the file after submission.</p>
       {attachment&&<div className="fd-actions"><p>{attachment.name}</p><button type="button" onClick={()=>{setAttachment(null);setAttachmentError('');}}>Remove file</button></div>}
       {attachmentError&&<p className="fd-notice fd-error" role="alert">{attachmentError}</p>}
      </div>
     </>}
     {step===2&&<>
      <div className="fd-actions">
       <p>Already have an account?</p>
       <button type="button" onClick={()=>{setSignInError('');signInDialog.current.showModal();}}>Sign in to FilmDesk</button>
      </div>
      <div className="fd-pair">
       {input('name','Full name',{autoComplete:'name',maxLength:100,required:true})}
       {input('email','Email',{type:'email',autoComplete:'email',maxLength:254,required:true})}
       {input('phone','Phone number with country code',{type:'tel',autoComplete:'tel',placeholder:'+91 98765 43210',maxLength:30,required:true})}
       {input('organisation','Company or studio (optional)',{autoComplete:'organization',maxLength:150})}
       {input('social','Social profile link (optional)',{type:'url',placeholder:'https://www.instagram.com/…',maxLength:500})}
       {input('additionalSocial','Another social profile link (optional)',{type:'url',placeholder:'https://www.linkedin.com/in/…',maxLength:500})}
       {input('portfolio','Website or portfolio (optional)',{type:'url',placeholder:'https://…',maxLength:500})}
      </div>
      <p>Kemsor saves your contact details for this request. Your project brief is used to show your starter plan. See our <a href={siteLink('privacy-policy')}>Privacy Policy</a>.</p>
      <label className="fd-check">
       <input type="checkbox" name="consent" checked={details.consent??false} onChange={change} required/>
       I agree that Kemsor may save my contact details for this request.
      </label>
     </>}
     {error&&<p className="fd-notice fd-error" role="alert">{error}</p>}
     <div className="fd-actions">
      {step>0&&<button type="button" onClick={()=>{focusHeading.current=true;setError('');setStep(step-1);}}>Back</button>}
      <button className="fd-primary" type="submit">{busy?'Preparing your plan…':step===2?'Show my plan':'Continue'}</button>
     </div>
    </fieldset>
   </form>
  </>}
  <dialog className="fd-panel fd-sign-in" ref={signInDialog} aria-labelledby="fd-sign-in-title"
   onCancel={event=>{if(signingIn)event.preventDefault();}}
   onClose={()=>signInDialog.current?.querySelector('form').reset()}>
   <h2 id="fd-sign-in-title">Sign in to FilmDesk</h2>
   <form onSubmit={submitSignIn}>
    <fieldset className="fd-fields" disabled={signingIn}>
     <label>Email<input name="email" type="email" autoComplete="username" maxLength={254} required/></label>
     <label>Password<input name="password" type="password" autoComplete="current-password" maxLength={200} required/></label>
     <label className="fd-check"><input type="checkbox" name="rememberMe"/> Remember me on this device</label>
     {signInError&&<p className="fd-notice fd-error" role="alert">{signInError}</p>}
     <div className="fd-actions">
      <button className="fd-primary" type="submit">{signingIn?'Signing in…':'Sign in'}</button>
      <button type="button" onClick={()=>signInDialog.current.close()}>Cancel</button>
     </div>
    </fieldset>
   </form>
  </dialog>
 </section>;
}
