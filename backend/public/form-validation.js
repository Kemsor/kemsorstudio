(() => {
 const controls='input:not([type=hidden]), select, textarea';
 const plainTextTypes=new Set(['text','search','email','tel','url','password']);
 const inlineErrors=new WeakMap();
 const summaries=new WeakMap();
 let nextError=0;

 function labelFor(field){
  return field.labels?.[0]||null;
 }
 function labelText(field){
  const label=labelFor(field);
  const text=label&&Array.from(label.childNodes)
   .filter(node=>node.nodeType===Node.TEXT_NODE||node.matches?.('span:not([aria-hidden=true])'))
   .map(node=>node.textContent.trim()).filter(Boolean).join(' ');
  return field.getAttribute('aria-label')||text||'This field';
 }
 function message(field){
  if(!field.willValidate)return '';
  const {validity}=field;
  const blank=field.required&&(field.tagName==='TEXTAREA'||plainTextTypes.has(field.type))&&!field.value.trim();
  if(validity.valueMissing||blank){
   if(field.type==='checkbox')return field.dataset.requiredMessage||'Confirm this checkbox to continue.';
   if(field.type==='radio')return 'Choose one of the options.';
   if(field.type==='file')return 'Choose a file to continue.';
   if(field.tagName==='SELECT')return `Select an option for ${labelText(field)}.`;
   return `${labelText(field)} is required.`;
  }
  if(validity.typeMismatch&&field.type==='email')return 'Enter a valid email address, such as name@example.com.';
  if(validity.typeMismatch&&field.type==='url')return 'Enter a full URL, including https://.';
  if(field.dataset.phoneFormat&&field.value.trim()){
   const national=field.dataset.phoneFormat==='national';
   const accepted=national?/^[\d ()-]+$/:/^[+\d(). -]+$/;
   const length=field.value.replace(/\D/g,'').length;
   const codeLength=national?(field.form?.elements.namedItem(field.name+'_code')?.value.length||0):0;
   if(!accepted.test(field.value)||length<(national?4:7)||length+codeLength>(national?16:15)){
    return national?'Enter a valid number without the country code.':'Enter a valid phone number with 7 to 15 digits.';
   }
  }
  return validity.valid?'':field.validationMessage;
 }

 function reveal(field){
  for(let node=field.parentElement;node&&node!==field.form;node=node.parentElement){
   if(node.tagName==='DETAILS')node.open=true;
  }
  field.focus({preventScroll:true});
  field.scrollIntoView({block:'center',behavior:'instant'});
 }

 function clear(field){
  const note=inlineErrors.get(field);
  if(!note)return;
  note.remove();
  inlineErrors.delete(field);
  field.removeAttribute('aria-invalid');
  const ids=(field.getAttribute('aria-describedby')||'').split(/\s+/).filter(id=>id&&id!==note.id);
  if(ids.length)field.setAttribute('aria-describedby',ids.join(' '));
  else field.removeAttribute('aria-describedby');
 }

 function show(field,text,admin=false){
  clear(field);
  const note=document.createElement('small');
  note.className=admin?'form-inline-error admin-field-error':'form-inline-error';
  if(admin)note.dataset.formFieldError='true';
  note.id=`form-validation-${++nextError}`;
  note.textContent=text;
  field.setAttribute('aria-invalid','true');
  field.setAttribute('aria-describedby',`${field.getAttribute('aria-describedby')||''} ${note.id}`.trim());
  const label=labelFor(field);
  (label?.contains(field)?label:field).after(note);
  inlineErrors.set(field,note);
 }

 function fields(form){
  const errors=new Map();
  const radioGroups=new Set();
  for(const field of form.elements){
   if(!field.matches?.(controls))continue;
   const error=message(field);
   if(!error)continue;
   if(field.type==='radio'&&field.name){
    if(radioGroups.has(field.name))continue;
    radioGroups.add(field.name);
   }
   errors.set(field,error);
  }
  return errors;
 }

 function clearSummary(form){
  const state=summaries.get(form);
  if(!state)return;
  for(const field of state.rows.keys())clear(field);
  state.box.remove();
  summaries.delete(form);
 }

 function present(form,errors,server=false){
  clearSummary(form);
  const box=document.createElement('div');
  box.className='form-validation-summary';
  box.setAttribute('role','alert');
  box.tabIndex=-1;
  const title=document.createElement('strong');
  title.textContent='A few details need attention';
  const list=document.createElement('ul');
  const rows=new Map();
  for(const [field,text] of errors){
   show(field,text);
   const row=document.createElement('li');
   const link=document.createElement('button');
   link.type='button';
   link.textContent=text;
   link.addEventListener('click',()=>reveal(field));
   row.append(link);
   list.append(row);
   rows.set(field,row);
  }
  box.append(title,list);
  form.prepend(box);
  summaries.set(form,{box,rows,server});
  box.focus({preventScroll:true});
  box.scrollIntoView({block:'nearest',behavior:'instant'});
 }

 function serverErrors(form,errors){
  const mapped=new Map();
  for(const [name,text] of Object.entries(errors||{})){
   const field=Array.from(form.elements).find(control=>control.name===name&&control.type!=='hidden');
   if(field&&typeof text==='string')mapped.set(field,text);
  }
  if(mapped.size)present(form,mapped,true);
  return mapped.size>0;
 }

 function markRequired(form){
  const labels=new Set();
  const radioGroups=new Set();
  for(const field of form.elements){
   if(!field.matches?.(controls)||(!field.required&&!field.hasAttribute('data-required-label')))continue;
   let label=labelFor(field);
   if(field.type==='radio'&&field.name){
    if(radioGroups.has(field.name))continue;
    radioGroups.add(field.name);
    label=field.closest('fieldset')?.querySelector(':scope > legend')||label;
   }
   if(label)labels.add(label);
  }
  for(const mark of form.querySelectorAll('.form-required-mark')){
   if(!labels.has(mark.parentElement)){
    mark.parentElement.classList.remove('form-required-label');
    mark.remove();
   }
  }
  for(const label of labels){
   if(label.querySelector(':scope > .form-required-mark')){
    label.classList.add('form-required-label');
    continue;
   }
   const mark=document.createElement('span');
   mark.className='form-required-mark';
   mark.setAttribute('aria-hidden','true');
   label.classList.add('form-required-label');
   label.prepend(mark);
  }
  const key=form.querySelector(':scope > .form-required-key');
  if(labels.size&&!key){
   const note=document.createElement('p');
   note.className='form-required-key';
   note.textContent='* Required fields';
   form.prepend(note);
  }else if(!labels.size)key?.remove();
 }

 const pending=new Set();
 let scheduled=false;
 function schedule(form){
  if(!form||form.hasAttribute('data-validation-ignore'))return;
  pending.add(form);
  if(scheduled)return;
  scheduled=true;
  queueMicrotask(()=>{
   scheduled=false;
   for(const item of pending)if(item.isConnected)markRequired(item);
   pending.clear();
  });
 }
 Array.from(document.forms).forEach(schedule);
 new MutationObserver(records=>{
  for(const record of records){
   schedule(record.target.closest?.('form')||record.target.form);
   if(record.type==='attributes')continue;
   for(const node of record.addedNodes){
    if(node.nodeType!==Node.ELEMENT_NODE)continue;
    if(node.matches('form'))schedule(node);
    else for(const form of node.querySelectorAll('form'))schedule(form);
   }
  }
 }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['required','data-required-label']});

 const invalidForms=new Set();
 document.addEventListener('invalid',event=>{
  const form=event.target.form;
  if(!form||form.noValidate||form.hasAttribute('data-validation-ignore'))return;
  event.preventDefault();
  if(invalidForms.has(form))return;
  invalidForms.add(form);
  queueMicrotask(()=>{
   invalidForms.delete(form);
   const errors=fields(form);
   if(errors.size)present(form,errors);
  });
 },true);

 document.addEventListener('submit',event=>{
  const form=event.target;
  if(form.noValidate||event.submitter?.formNoValidate||form.hasAttribute('data-validation-ignore'))return;
  const errors=fields(form);
  if(errors.size){
   event.preventDefault();
   event.stopImmediatePropagation();
   present(form,errors);
  }else clearSummary(form);
 },true);

 function onEdit(event){
  const field=event.target;
  const state=summaries.get(field.form);
  if(!state)return;
  for(const [current,row] of state.rows){
   if(current!==field&&!(field.type==='radio'&&current.name===field.name))continue;
   if(!state.server&&message(current))continue;
   clear(current);
   row.remove();
   state.rows.delete(current);
  }
  if(!state.rows.size)clearSummary(field.form);
 }
 document.addEventListener('input',onEdit);
 document.addEventListener('change',onEdit);
 window.formValidation={message,fields,show,clear,reveal,serverErrors};
})();
