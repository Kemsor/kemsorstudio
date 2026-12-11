import React, { useEffect, useId, useRef, useState } from 'react';
import { cmsApi, useCms } from './CmsContent';
import { TaskLoader } from './Loading';
import EnquirySuccess from './EnquirySuccess';
import categories from '../../shared/enquiry-categories.json';
import {partnershipEnquiryCategories,partnershipOnlyCategories} from '../../shared/partnership-enquiry.js';
import {artistStudioShootGoals} from '../../shared/artist-studio-enquiry.js';
import callingCodes from '../../shared/country-calling-codes.json';

const contactOptions=Object.entries(categories).filter(([key])=>!partnershipOnlyCategories.includes(key));
const partnershipOptions=partnershipEnquiryCategories.map(key=>[key,categories[key]]);

const regionNames = new Intl.DisplayNames(['en-IN'], { type: 'region' });
const countryOptions = Object.entries(callingCodes)
  .map(([country, code]) => ({ country, code: `+${code}`, name: regionNames.of(country) }))
  .sort((a, b) => Number(b.country === 'IN') - Number(a.country === 'IN') || a.name.localeCompare(b.name));

function PhoneFields({ name, label, autoComplete, required = true }) {
  const id = useId();
  const [country, setCountry] = useState('IN');
  return <fieldset className="enquiry-phone-field story-field">
    <legend>{label}{!required && ' (optional)'}</legend>
    <div className="enquiry-phone-inputs">
      <label htmlFor={`${id}-country`}>Country code
        <select id={`${id}-country`} name={`${name}_country`} aria-label={`${label} country code`} value={country} onChange={event => setCountry(event.target.value)} autoComplete={autoComplete ? 'tel-country-code' : 'off'} required={required}>
          {countryOptions.map(option => <option key={option.country} value={option.country}>{option.code} {option.name}</option>)}
        </select>
      </label>
      <input type="hidden" name={`${name}_code`} value={`+${callingCodes[country]}`}/>
      <label htmlFor={id}>Number
        <input id={id} name={name} aria-label={label} aria-describedby={`${id}-hint`} placeholder="Number without country code" type="tel" inputMode="tel" data-phone-format="national" autoComplete={autoComplete ? 'tel-national' : 'off'} required={required} maxLength="30"/>
      </label>
    </div>
    <small id={`${id}-hint`}>Enter the number without its country code.</small>
  </fieldset>;
}

export default function EnquiryForm({ standalone = false, title = 'Studio enquiry', initialCategory = 'business', initialSubject = '', showHeading = true, artistBrief = false, initialShootGoal = '', partnership = false, requireContactNumbers = false, sectionId = 'send-enquiry' }) {
  const { settings, connected } = useCms();
  const request = useRef(null);
  const mounted = useRef(true);
  const [busy, setBusy] = useState(false);
  const [showLoader, setShowLoader] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);
  const [selectedCategory,setSelectedCategory]=useState(initialCategory);
  const [error, setError] = useState('');
  useEffect(() => () => { mounted.current = false; request.current?.abort(); }, []);
  useEffect(() => {
    if (!busy) { setShowLoader(false); return; }
    const timer = setTimeout(() => setShowLoader(true), 300);
    return () => clearTimeout(timer);
  }, [busy]);
  const submit = async event => {
    event.preventDefault(); if (busy) return;
    const form = event.currentTarget, data = new FormData(form);
    setBusy(true); setProgress(0); setResult(null); setError('');
    try {
      if(data.has('contact_phone')){
        const {enquiryNumber,enquiryPhoneError}=await import('../../shared/enquiry-phone-validation.js');
        if(!mounted.current)return;
        const fields={};
        for(const [field,label] of [['contact_phone','contact number'],['whatsapp','WhatsApp number']]){
          if(field==='whatsapp'&&!data.get(field)?.trim())continue;
          if(!enquiryNumber(data.get(field+'_code'),data.get(field),data.get(field+'_country')))fields[field]=enquiryPhoneError(label);
        }
        if(Object.keys(fields).length){
          if(!window.formValidation.serverErrors(form,fields))setError(Object.values(fields)[0]);
          return;
        }
      }
      const csrf = await fetch(`${cmsApi}/csrf`, { credentials: 'same-origin', signal: AbortSignal.timeout(10000) });
      if (!csrf.ok) throw new Error('Could not prepare the enquiry. Please try again.');
      const { token } = await csrf.json(); if (!mounted.current) return;
      setProgress(10);
      const response = await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest(); request.current = xhr;
        xhr.open('POST', `${cmsApi}/${artistBrief?'artist-studio-enquiries':partnership?'partnership-enquiries':'enquiries'}`); xhr.setRequestHeader('X-CSRF-Token', token); xhr.timeout = 30000;
        xhr.upload.onprogress = event => { if (event.lengthComputable && mounted.current) setProgress(10 + Math.round(event.loaded / event.total * 70)); };
        xhr.upload.onload = () => { if (mounted.current) setProgress(90); };
        xhr.onload = () => { let value; try { value = JSON.parse(xhr.responseText); } catch { reject(new Error('The enquiry service is unavailable. Please try again.')); return; } if (xhr.status >= 200 && xhr.status < 300) resolve(value); else reject(Object.assign(new Error(value.error || 'Could not send your enquiry.'),{fields:value.fields})); };
        xhr.onerror = () => reject(new Error('Could not connect. Please check your connection and try again.'));
        xhr.ontimeout = () => reject(new Error('The request timed out. Check with the studio before sending again.'));
        xhr.onabort = () => reject(new Error('Sending was cancelled.'));
        xhr.send(data);
      });
      if (!mounted.current) return;
      setProgress(100); setResult(response); form.reset();
    } catch (reason) { if (mounted.current && !window.formValidation.serverErrors(form,reason.fields)) setError(reason.message); }
    finally { request.current = null; if (mounted.current) setBusy(false); }
  };
  return <section className={standalone ? "partner-enquiry-page" : "page-section page-split"} id={sectionId}>
    {standalone ? (showHeading && <header className="partner-enquiry-heading"><a href="/" aria-label="Kemsor Studios home">KEMSOR STUDIOS</a><h1>{title}</h1></header>) : <div className="page-copy"><p className="page-eyebrow">CONTACT / THE STUDIO INBOX</p><h2>A conversation<br />starts here.</h2><p>Choose the kind of enquiry and tell the studio what you need. Keep the downloadable project brief above for your own records.</p></div>}
    {(!connected || !settings.enquiries_enabled) && !standalone ? <div className="page-copy"><p>Studio enquiries will open here when the contact workspace is ready.</p></div> : result ? <EnquirySuccess reference={result.reference} onAnother={()=>setResult(null)}/> : <form className="project-form page-brief-form cms-enquiry-form" onSubmit={submit} aria-label={artistBrief?"Send an Artist Studio enquiry":partnership?"Send a partnership enquiry":"Send a studio enquiry"}>
      {standalone && (!connected || !settings.enquiries_enabled) && <p role="status">Enquiry submissions are currently unavailable. Please try again later.</p>}
      <fieldset className="enquiry-fields" disabled={busy || !connected || !settings.enquiries_enabled}>
      <div className="form-fields">
        {!artistBrief && <label>{partnership?"Partnership type":"Enquiry category"}<select name="category" required defaultValue={initialCategory} onChange={event=>setSelectedCategory(event.target.value)}>{(partnership?partnershipOptions:contactOptions).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label>}
        <label>Your name<input name="name" placeholder="Your full name" required maxLength="100" autoComplete="name" /></label>
        <label className={requireContactNumbers ? "story-field" : undefined}>Email<input type="email" name="email" placeholder="you@example.com" required maxLength="254" autoComplete="email" /></label>
        {(requireContactNumbers||artistBrief) && <>
          <PhoneFields name="contact_phone" label="Contact number" autoComplete/>
          {!artistBrief&&<PhoneFields name="whatsapp" label="WhatsApp number" required={false}/>}
        </>}
        {artistBrief ? <>
          <label>Shoot goal<select name="shoot_goal" required defaultValue={initialShootGoal}>
            <option value="">Choose a goal</option>{artistStudioShootGoals.map(goal=><option key={goal}>{goal}</option>)}
          </select></label>
        </> : <>
        <label className={requireContactNumbers ? "story-field" : undefined}>Organisation<input name="organisation" placeholder="Company or organisation name" maxLength="150" autoComplete="organization" /></label>
        <label className="story-field">Subject<input name="subject" placeholder="What is your enquiry about?" defaultValue={initialSubject} required maxLength="200" /></label>
        </>}
        {selectedCategory==='copyright'&&<label className="story-field">Evidence / infringing URL<input type="url" name="evidence_url" required maxLength="1000" placeholder="https://example.com/evidence"/></label>}<input type="hidden" name="source" value={location.pathname+location.search}/><label className="story-field">{artistBrief ? 'Tell us about the shoot' : partnership?'Your partnership enquiry':'Your enquiry'}<textarea name="message" placeholder={artistBrief ? "Tell us the shoot goal, dates and location." : "Tell us what you need and share any relevant dates or details."} rows="6" required maxLength={8000} /></label>
        {settings.attachments_enabled && <label className="story-field">Optional attachment<input name="attachment" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" /><span>PDF, JPEG, PNG or WebP. Maximum 5 MB.</span></label>}
      </div>
      <label className="enquiry-honeypot" aria-hidden="true">Website<input name="website" tabIndex="-1" autoComplete="off" /></label>
      <p className="cms-enquiry-notice">{settings.privacy_notice}</p>
      <label className="check"><input type="checkbox" name="consent" value="true" required />I agree to my details being used for this enquiry as described above.</label>
      <button type="submit" className="creative-cta" disabled={busy}><span>{busy ? 'Sending enquiry…' : artistBrief ? 'Send shoot enquiry' : partnership?'Send partnership enquiry':'Send enquiry'}</span></button>
      </fieldset>
      {showLoader && <TaskLoader progress={progress} label="Sending your enquiry" />}
      {error && <p className="cms-enquiry-status" role="alert">{error}</p>}
    </form>}
  </section>;
}
