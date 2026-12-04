import React,{useState} from 'react';
import {filmDeskGoals,filmDeskMaterials,filmDeskRoles} from '../../../shared/filmdesk';
const roleKey=({department,role})=>department+' / '+role;
const steps=['Your role','Your goal','Your material','A few details','Confirm your brief'];
export default function FilmDeskOnboarding({initial,user,onComplete,onCancel,busy}){
 const setup=initial?.onboarding||{};
 const savedRole=setup.department&&setup.professional_role?{department:setup.department,role:setup.professional_role}:null;
 const matchedRole=filmDeskRoles.find(item=>item.department===user?.department&&item.role===user?.specialty);
 const startingRole=savedRole||matchedRole;
 const roles=savedRole&&!filmDeskRoles.some(item=>roleKey(item)===roleKey(savedRole))
  ?[...filmDeskRoles,savedRole]:filmDeskRoles;
 const [step,setStep]=useState(0),[data,setData]=useState({title:initial?.title||'',budget:initial?.budget||'',currency:initial?.currency||'INR',language:initial?.language||'',timeline:initial?.timeline||'',goals:initial?.goals||'',onboarding:{department:startingRole?.department||'',professional_role:startingRole?.role||'',objective:setup.objective||'',material:setup.material||'',answers:setup.answers||{},constraints:setup.constraints||'',assumptions:setup.assumptions||'',confirmed:false}});
 const update=(key,value)=>setData(previous=>({...previous,[key]:value}));
 const choose=(key,value)=>setData(previous=>({...previous,onboarding:{...previous.onboarding,[key]:value,confirmed:key==='confirmed'?value:false,...(key==='objective'?{answers:{}}:{})}}));
 const answer=(key,value)=>choose('answers',{...data.onboarding.answers,[key]:value});
 const goal=filmDeskGoals.find(item=>item.id===data.onboarding.objective);
 const currentRole=roles.find(item=>item.department===data.onboarding.department&&item.role===data.onboarding.professional_role);
 const selectRole=value=>{
  const selected=roles.find(item=>roleKey(item)===value);
  setData(previous=>({...previous,onboarding:{...previous.onboarding,department:selected?.department||'',professional_role:selected?.role||'',confirmed:false}}));
 };
 const submit=event=>{event.preventDefault();if(step<4)setStep(step+1);else onComplete({...data,onboarding:{...data.onboarding,confirmed:true}});};
 return <form className="fd-onboarding" onSubmit={submit}>
  <ol className="fd-steps" aria-label="Workspace setup">{steps.map((label,index)=><li key={label} aria-current={index===step?'step':undefined}><span>{index+1}</span>{label}</li>)}</ol>
  <div className="fd-form-header"><p className="fd-eyebrow">STEP {step+1} OF {steps.length}</p><h2>{steps[step]}</h2><p>{['Choose the role that best describes your work on this project.','Start with the decision or piece of work you want to move forward.','A screenplay is optional. You can attach a document privately after setup.','These questions adapt to your goal. Leave estimates blank when you do not know yet.','Check the brief before creating your personalised workspace.'][step]}</p></div>
  <fieldset disabled={busy} className="fd-fields">
   {step===0&&<label>Professional role
    <select aria-label="Professional role" value={currentRole?roleKey(currentRole):''} onChange={event=>selectRole(event.target.value)} required>
     <option value="">Choose your role</option>
     {roles.map(item=><option key={roleKey(item)} value={roleKey(item)}>{item.label||item.role}</option>)}
    </select>
   </label>}
   {step===1&&<div className="fd-choice-grid">{filmDeskGoals.map(item=><label className="fd-choice" key={item.id}><input type="radio" name="objective" required value={item.id} checked={item.id===data.onboarding.objective} onChange={()=>choose('objective',item.id)}/><span>{item.label}</span></label>)}</div>}
   {step===2&&<><div className="fd-choice-grid">{filmDeskMaterials.map(item=><label className="fd-choice" key={item.id}><input type="radio" name="material" required checked={item.id===data.onboarding.material} onChange={()=>choose('material',item.id)}/><span>{item.label}</span></label>)}</div><label>What do you already have? (optional)<textarea rows="3" maxLength={3000} value={data.onboarding.answers.material_notes||''} onChange={event=>answer('material_notes',event.target.value)} placeholder="Summarise the material or references available. No script is required."/></label></>}
   {step===3&&<><label>Workspace title<input required maxLength={200} value={data.title} onChange={event=>update('title',event.target.value)} placeholder="A working title is fine"/></label>{goal?.questions.map(([key,label])=><label key={key}>{label}<textarea rows="3" maxLength={3000} placeholder="Add a short answer for your brief" value={data.onboarding.answers[key]||''} onChange={event=>answer(key,event.target.value)}/></label>)}<div className="fd-pair"><label>Budget estimate (optional)<input type="number" min="0" max="999999999999" step="0.01" placeholder="e.g. 250000" value={data.budget} onChange={event=>update('budget',event.target.value)}/></label><label>Currency<select aria-label="Currency" value={data.currency} onChange={event=>update('currency',event.target.value)}>{['INR','USD','EUR','GBP'].map(currency=><option key={currency}>{currency}</option>)}</select></label><label>Language (optional)<input maxLength={100} placeholder="e.g. Hindi and English" value={data.language} onChange={event=>update('language',event.target.value)}/></label><label>Timing / target dates (optional)<input maxLength={500} placeholder="e.g. 4 weeks of pre-production" value={data.timeline} onChange={event=>update('timeline',event.target.value)}/></label></div></>}
   {step===4&&<><dl className="fd-summary"><div><dt>Workspace</dt><dd>{data.title}</dd></div><div><dt>Role</dt><dd>{currentRole?.label||data.onboarding.professional_role}</dd></div><div><dt>Goal</dt><dd>{goal?.label}</dd></div><div><dt>Material</dt><dd>{filmDeskMaterials.find(item=>item.id===data.onboarding.material)?.label}</dd></div>{Object.entries(data.onboarding.answers).filter(([,value])=>value).map(([key,value])=><div key={key}><dt>{goal?.questions.find(([id])=>id===key)?.[1]||'Starting material'}</dt><dd>{value}</dd></div>)}</dl><label>Constraints to work within<textarea rows="3" maxLength={3000} value={data.onboarding.constraints} onChange={event=>choose('constraints',event.target.value)} placeholder="Budget limits, timing, people, rights or production requirements"/></label><label>Assumptions to confirm<textarea rows="3" maxLength={3000} value={data.onboarding.assumptions} onChange={event=>choose('assumptions',event.target.value)} placeholder="Record what is provisional and what still needs verification"/></label><label className="fd-check"><input type="checkbox" required checked={data.onboarding.confirmed} onChange={event=>choose('confirmed',event.target.checked)}/><span>I have checked my goals, constraints and assumptions. This creates a private workspace.</span></label></>}
   <div className="fd-actions">{step>0&&<button type="button" onClick={()=>setStep(step-1)}>Back</button>}<button type="submit" className="fd-primary" disabled={busy}>{busy?'Saving…':step===4?(initial?.id?'Update workspace setup':'Create private workspace'):'Continue'}</button>{onCancel&&<button type="button" onClick={onCancel}>Cancel</button>}</div>
  </fieldset>
 </form>;
}
