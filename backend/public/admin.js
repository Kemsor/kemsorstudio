window.adminRevealField = field => { for (let node=field?.parentElement; node; node=node.parentElement) { if(node.tagName==='DETAILS')node.open=true; } };
document.addEventListener('invalid',event=>window.adminRevealField(event.target),true);
// A single progress surface for navigation, upload transfer, and server processing.
const adminProgress=(()=>{
 const box=document.createElement('div');box.className='admin-loading-progress';box.hidden=true;
 const label=document.createElement('span');label.setAttribute('role','status');label.setAttribute('aria-live','polite');
 const track=document.createElement('div');track.className='admin-loading-track';track.setAttribute('role','progressbar');track.setAttribute('aria-label','Request progress');track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');
 const fill=document.createElement('i');track.append(fill);const uploadRing=window.createAdminUploadProgress?.();box.append(track,label);if(uploadRing)box.prepend(uploadRing.element);document.body.append(box);
 let delay,hideTimer,slowTimer;
 const show=(message,percent)=>{box.classList.remove('is-upload');uploadRing?.update('idle');clearTimeout(hideTimer);box.hidden=false;label.textContent=message;const measured=Number.isFinite(percent);box.classList.toggle('is-indeterminate',!measured);if(measured){const value=Math.max(0,Math.min(100,percent));fill.style.width=`${value}%`;track.setAttribute('aria-valuenow',String(Math.round(value)))}else{fill.style.width='';track.removeAttribute('aria-valuenow')}};
 const showUpload=(message,state,percent)=>{
  if(!uploadRing){show(message,percent);return;}
  clearTimeout(hideTimer);
  box.hidden=false;
  box.classList.add('is-upload');
  label.textContent=message;
  uploadRing.update(state,percent);
 };
 const finish=()=>{clearTimeout(delay);clearTimeout(slowTimer);if(box.hidden)return;show('Complete',100);hideTimer=setTimeout(()=>{box.hidden=true},250)};
 const navigation=({sidebar=false}={})=>{
  clearTimeout(delay);
  delay=setTimeout(()=>show('Opening page…'),sidebar?900:120);
  clearTimeout(slowTimer);
  slowTimer=setTimeout(()=>show('Still loading. Please wait…'),4500);
 };
 const cancel=()=>{clearTimeout(delay);clearTimeout(slowTimer);clearTimeout(hideTimer);box.hidden=true};
 addEventListener('pageshow',cancel);addEventListener('pagehide',cancel);addEventListener('offline',cancel);
 document.addEventListener('click',event=>{const link=event.target.closest?.('a[href]');if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||!link||link.hasAttribute('download')||link.target==='_blank')return;const url=new URL(link.href,location.href);if(url.origin===location.origin&&!/\.csv$/.test(url.pathname)&&(url.pathname!==location.pathname||url.search!==location.search))navigation({sidebar:Boolean(link.closest('.cms-nav'))})});
 document.addEventListener('submit',event=>{if(!event.defaultPrevented&&(event.target.method||'get').toLowerCase()==='get')navigation()});
 return {show,showUpload,finish,navigation,cancel};
})();
function adminUpload(action,data,signal,onProgress,onProcessing){
 return new Promise((resolve,reject)=>{
  if(signal.aborted){reject(new DOMException('Cancelled','AbortError'));return;}
  const xhr=new XMLHttpRequest();xhr.open('POST',action);xhr.setRequestHeader('Accept','application/json');
  const aborted=()=>xhr.abort();signal.addEventListener('abort',aborted,{once:true});
  xhr.upload.onprogress=event=>{if(event.lengthComputable)onProgress(event.loaded/event.total*100)};
  xhr.upload.onload=onProcessing;
  xhr.onload=()=>{signal.removeEventListener('abort',aborted);resolve({ok:xhr.status>=200&&xhr.status<300,redirected:xhr.responseURL!==new URL(action,location.href).href,url:xhr.responseURL,headers:{get:name=>xhr.getResponseHeader(name)},json:async()=>JSON.parse(xhr.responseText)})};
  xhr.onerror=()=>{signal.removeEventListener('abort',aborted);reject(new Error('Connection failed'))};xhr.onabort=()=>{signal.removeEventListener('abort',aborted);reject(new DOMException('Cancelled','AbortError'))};
  xhr.send(data);
 });
}
async function optimizeAdminImages(data,form){
 for(const field of form.querySelectorAll('input[type="file"][name="image"]')){
  const file=data.get(field.name);if(!(file instanceof File)||!file.size)continue;
  adminProgress.showUpload('Preparing image…','processing');
  // Original files remain selected if validation or the network fails.
  let bitmap;
  try{
   bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});
   const ratio=Math.min(1,2400/Math.max(bitmap.width,bitmap.height));
   const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.86));
   if(blob&&blob.size<file.size)data.set(field.name,blob,file.name);
  }catch{/* Server decoding is authoritative and provides an actionable error. */}finally{bitmap?.close()}
 }
}

const workspaceIcon = name => document.querySelector(`template[data-admin-icon="${name}"]`).content.cloneNode(true);
const dropdown=document.querySelector('.notification-dropdown');
if(dropdown){
 const list=dropdown.querySelector('.notification-items');
 const error=dropdown.querySelector('.notification-dropdown-error');
 let pending=false,items=null,actionPending=false;
 const iconNames={enquiry:'enquiries',draft:'page',talent:'team',application:'career',casting:'career',talent_enquiry:'enquiries',script_submission:'page',setup:'settings'};
 function render(){
  if(!items)return;
  const shown=items.filter(item=>item.active&&!item.read).slice(0,4);
  if(!shown.length){const empty=document.createElement('div');empty.className='notification-empty';const title=document.createElement('strong');title.textContent='You’re all caught up.';const copy=document.createElement('p');copy.textContent='New workspace updates will appear here.';empty.append(title,copy);list.replaceChildren(empty);return;}
  list.replaceChildren(...shown.map(item=>{
   const article=document.createElement('article');article.className=`notification-item ${item.read?'is-read':'is-unread'}`;
   const indicator=document.createElement('span');indicator.className=`notification-indicator tone-${item.tone}`;indicator.setAttribute('aria-hidden','true');
   indicator.append(workspaceIcon(iconNames[item.key.split(':')[0]]||'settings'));
   const content=document.createElement('div'),link=document.createElement('a');content.className='notification-content';link.href=item.href;
   const title=document.createElement('strong');title.textContent=item.title;const copy=document.createElement('span');copy.textContent=item.text;link.append(title,copy);content.append(link);
   if(item.date){const date=document.createElement('small');date.textContent=`${item.date} UTC`;content.append(date);}

   article.append(indicator,content);if(!item.read){const dot=document.createElement('span');dot.className='unread-dot';dot.setAttribute('aria-label','Unread');article.append(dot);}return article;
  }));
 }
 async function refresh(force=false){
  if(document.hidden||(pending&&!force))return;
  const request=Symbol();pending=request;
  try{const response=await fetch('/admin/notifications.json',{headers:{Accept:'application/json'}});if(!response.ok)throw new Error();const data=await response.json();if(pending!==request)return;items=data.items;
   document.querySelectorAll('[data-notification-count]').forEach(node=>{node.textContent=String(data.unread);node.hidden=!data.unread;});
   dropdown.querySelector('[data-notification-label]').textContent=`${data.unread} unread`;
   dropdown.querySelector('.notification-mark-all').disabled=!data.unread;
   if(force||!dropdown.open){
    render();
    const updates=document.querySelector('.dashboard-aside .notification-items');
    if(updates&&!updates.contains(document.activeElement))updates.replaceChildren(...Array.from(list.children).slice(0,3).map(node=>node.cloneNode(true)));
   }
  }catch{if(force){error.textContent='Unable to refresh notifications. Please try again.';error.hidden=false;}}finally{if(pending===request)pending=false;}
 }
 // A visible destination acknowledges its own alert. A shared list needs an exact fragment.
 async function acknowledgeOpenRecord(){
  if(document.hidden)return;
  const target=[...dropdown.querySelectorAll('[data-open-notification]')].find(node=>
   !node.dataset.fragment||location.hash==='#'+node.dataset.fragment);
  if(!target||target.dataset.sending)return;
  const fragment=target.dataset.fragment;
  if(fragment){
   const field={'setup-socials':'facebook','setup-enquiries':'enquiries_enabled'}[fragment];
   const section=field?document.querySelector('main [name="'+field+'"]')?.closest('details'):document.getElementById(fragment);
   if(!section)return;
   if(field){
    section.open=true;
    section.scrollIntoView({block:'center'});
   }
  }
  target.dataset.sending='true';
  try{
   const form=dropdown.querySelector('[data-notification-read-all]');
   const data=new URLSearchParams(new FormData(form));
   data.set('key',target.dataset.openNotification);
   const response=await fetch(form.action,{method:'POST',headers:{Accept:'application/json'},body:data,keepalive:true});
   if(!response.ok||!(await response.json()).ok)throw new Error();
   target.remove();
   await refresh(true);
  }catch{
   delete target.dataset.sending;
   error.textContent='Could not mark this update as read. Open Notifications to try again.';
   error.hidden=false;
  }
 }
 acknowledgeOpenRecord();
 window.addEventListener('hashchange',acknowledgeOpenRecord);
 window.addEventListener('pageshow',event=>{if(event.persisted)refresh(true);});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)acknowledgeOpenRecord();});
 dropdown.addEventListener('focusout',()=>setTimeout(()=>{if(!actionPending&&!dropdown.contains(document.activeElement))dropdown.open=false;},0));
 dropdown.addEventListener('toggle',()=>{dropdown.querySelector('summary').setAttribute('aria-expanded',String(dropdown.open));if(dropdown.open){error.hidden=true;refresh(true);}});
 dropdown.addEventListener('submit',async event=>{
  const form=event.target;if(form.action!==new URL('/admin/notifications/read',location.origin).href)return;
  event.preventDefault();if(actionPending)return;actionPending=true;const button=form.querySelector('button');button.disabled=true;error.hidden=true;
  try{const response=await fetch(form.action,{method:'POST',headers:{Accept:'application/json'},body:new FormData(form)});if(!response.ok)throw new Error();if(document.querySelector('.notification-page')){location.reload();return;}
  await refresh(true);
  dropdown.querySelector('summary').focus({preventScroll:true});}
  catch{button.disabled=false;error.textContent='Could not mark the update as read. Please try again.';error.hidden=false;button.focus({preventScroll:true});}
  finally{actionPending=false;}
 });
 document.addEventListener('click',event=>{if(!dropdown.contains(event.target))dropdown.open=false;});
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&dropdown.open){dropdown.open=false;dropdown.querySelector('summary').focus();}});
 setInterval(()=>refresh(false),30000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh(false);});
}

document.addEventListener('submit',event=>{const message=event.target.dataset.confirm;if(message&&!window.confirm(message))event.preventDefault();},true);

const slugPreview=document.querySelector('[data-auto-slug]');
const contentTitle=document.querySelector('.editor input[name="title"]');
if(slugPreview && contentTitle && !slugPreview.dataset.existingSlug){
 const preview=()=>{slugPreview.value=contentTitle.value.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,180).replace(/-$/,'') || (contentTitle.value.trim()?'content':'');};
 contentTitle.addEventListener('input',preview);preview();
}

document.querySelectorAll('input[type="password"]').forEach(input=>{
 const wrapper=document.createElement('span');wrapper.className='password-control';input.replaceWith(wrapper);wrapper.append(input);
 const button=document.createElement('button');button.type='button';button.className='password-eye';button.setAttribute('aria-label','Show password');button.setAttribute('aria-pressed','false');
 button.append(workspaceIcon('eye'));
 button.addEventListener('click',event=>{event.preventDefault();const show=input.type==='password';input.type=show?'text':'password';button.setAttribute('aria-label',show?'Hide password':'Show password');button.setAttribute('aria-pressed',String(show));button.replaceChildren(workspaceIcon(show?'eye-off':'eye'));});wrapper.append(button);
});

// Progressive form handling: failed saves leave the actual form and uploads in place.
for(const form of document.querySelectorAll('main form[method="post"],main form[method="POST"]')){
 if(form.closest('.notification-dropdown')||form.matches('[data-blog-category-form]'))continue;
 const invalidFields=new Map();
 form.noValidate=true;
 const clear=()=>{
  form.querySelectorAll('.admin-form-feedback').forEach(node=>node.remove());
  for(const field of invalidFields.keys())window.formValidation.clear(field);
  invalidFields.clear();
 };
 const feedback=(message,errors={},success=false)=>{
  clear();const box=document.createElement('div');box.className='admin-form-feedback';box.setAttribute('role',success?'status':'alert');box.classList.toggle('is-success',success);box.tabIndex=-1;
  const title=document.createElement('strong');title.textContent=success?'Saved successfully.':'A few details need attention';const copy=document.createElement('span');copy.textContent=message;box.append(title,copy);
  const list=document.createElement('ul');
  const fieldErrors=errors instanceof Map?errors:Object.entries(errors).map(([name,text])=>[
   [...form.elements].find(field=>field.type!=='hidden'&&(field.name===name||field.dataset.formErrorKey===name)),text,
  ]);
  for(const [field,text] of fieldErrors){
   if(!field)continue;
   window.formValidation.show(field,text,true);
   const row=document.createElement('li'),link=document.createElement('a');link.href='#';link.textContent=text;
   link.addEventListener('click',event=>{event.preventDefault();window.formValidation.reveal(field);});
   row.append(link);list.append(row);invalidFields.set(field,{row,box,client:errors instanceof Map});
  }
  if(list.childNodes.length)box.append(list);form.prepend(box);box.focus({preventScroll:true});box.scrollIntoView({block:'nearest',behavior:'instant'});return box;
 };
 const clearEdited=event=>{
  const field=event.target;
  for(const [current,{row,box,client}] of invalidFields){
   if(current!==field&&!(field.type==='radio'&&current.name===field.name))continue;
   if(client&&window.formValidation.message(current))continue;
   window.formValidation.clear(current);row.remove();invalidFields.delete(current);
   if(client&&!invalidFields.size)box.remove();
  }
 };
 form.addEventListener('input',clearEdited);
 form.addEventListener('change',clearEdited);
 // Track unsaved changes on non-publishing forms that have a Save action.
 if(form.querySelector('.admin-save')&&!form.matches('.editor')){
  const snapshot=()=>JSON.stringify([...form.elements].filter(field=>field.name&&field.name!=='_csrf'&&!['submit','button'].includes(field.type)).map(field=>[field.name,field.type==='file'?[...field.files].map(file=>[file.name,file.size,file.lastModified]):['checkbox','radio'].includes(field.type)?field.checked:field.multiple?[...field.selectedOptions].map(option=>option.value):(field.dataset.languageTagsValue??field.value)]));
  let initial=snapshot(),dirty=false;
  const state=document.createElement('small');state.className='admin-save-state';state.setAttribute('role','status');state.textContent='No unsaved changes';form.querySelector('.admin-save').after(state);
  const update=()=>{dirty=snapshot()!==initial;state.textContent=dirty?'Unsaved changes':'No unsaved changes';state.classList.toggle('is-dirty',dirty);};
  form.addEventListener('input',update);form.addEventListener('change',update);
  form.addEventListener('admin:saved',()=>{initial=snapshot();update();});
  window.addEventListener('beforeunload',event=>{if(dirty&&!window.adminSaveCompleted){event.preventDefault();event.returnValue='';}});
 }
 form.addEventListener('submit',async event=>{
  if(event.defaultPrevented)return;
  if(form.dataset.saving==='true'){event.preventDefault();return;}
  const errors=window.formValidation.fields(form);
  for(const field of form.elements){
   if(field.type==='file'&&field.name!=='image'&&field.files?.[0]?.size>5*1024*1024)errors.set(field,'Choose a file of up to 5 MB.');
  }
  if(errors.size){event.preventDefault();feedback('Check the highlighted fields and try again.',errors);return;}
  if(new URL(form.getAttribute('action')||location.href,location.href).pathname==='/admin/login'){adminProgress.navigation();return;}
  event.preventDefault();clear();
  const data=new FormData(form);if(event.submitter?.name)data.append(event.submitter.name,event.submitter.value);
  const buttons=[...form.querySelectorAll('button')].map(button=>({button,disabled:button.disabled}));
  const fields=[...form.elements].filter(field=>field.tagName!=='BUTTON').map(field=>({field,disabled:field.disabled}));
  const editors=[...form.querySelectorAll('[contenteditable]')].map(surface=>({surface,editable:surface.getAttribute('contenteditable'),readonly:surface.getAttribute('aria-readonly')}));
  const submitter=event.submitter,submitContent=submitter?[...submitter.childNodes]:[];
  form.dataset.saving='true';form.setAttribute('aria-busy','true');buttons.forEach(({button})=>button.disabled=true);fields.forEach(({field})=>field.disabled=true);editors.forEach(({surface})=>{surface.contentEditable='false';surface.setAttribute('aria-readonly','true');});if(submitter)submitter.textContent='Saving…';
  let requestSucceeded=false;
  const hasFiles=[...data.values()].some(value=>value instanceof File&&value.size);
  const confirmUpload=async()=>{
   if(!hasFiles)return;
   adminProgress.showUpload('Upload complete.','complete');
   await new Promise(resolve=>setTimeout(resolve,650));
  };
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),180000);
  adminProgress.show('Preparing request…');
  try{
   await optimizeAdminImages(data,form);
   const session=await fetch('/api/csrf',{headers:{Accept:'application/json'},credentials:'same-origin',signal:controller.signal});
   if(session.ok){const fresh=await session.json();data.set('_csrf',fresh.token);const input=form.querySelector('input[name="_csrf"]');if(input)input.value=fresh.token;}
   if(hasFiles)adminProgress.showUpload('Uploading…','uploading');
   else adminProgress.show('Saving…');
   const response=await adminUpload(form.getAttribute('action')||location.href,data,controller.signal,
    percent=>{if(hasFiles&&percent<100)adminProgress.showUpload('Uploading…','uploading',Math.min(99,Math.round(percent)));},
    ()=>{if(hasFiles)adminProgress.showUpload('Processing upload…','processing');});
   if(response.headers.get('content-type')?.includes('application/json')){const result=await response.json();if(!response.ok){const box=feedback(result.error||'Unable to save these details.',result.fields||{});if(result.code==='CONTENT_CONFLICT'&&result.conflict){box.querySelector('strong').textContent='Newer saved version detected.';const actions=document.createElement('div');actions.className='publishing-conflict-actions';for(const [label,url]of [['Open latest saved version',result.conflict.editorUrl],['Compare saved versions',result.conflict.historyUrl]]){const link=document.createElement('a');link.className='button quiet';link.textContent=label;link.href=url;link.target='_blank';link.rel='noopener noreferrer';actions.append(link);}if(form.matches('.editor')){const download=document.createElement('button');download.type='button';download.className='quiet';download.textContent='Download my unsaved copy';download.addEventListener('click',()=>{const fields={};for(const [key,value]of new FormData(form)){if(key==='_csrf'||/password/i.test(key))continue;const entry=value instanceof File?{name:value.name,size:value.size,type:value.type,note:'Selected files are not included in this copy.'}:value;if(key in fields)fields[key]=Array.isArray(fields[key])?[...fields[key],entry]:[fields[key],entry];else fields[key]=entry;}const url=URL.createObjectURL(new Blob([JSON.stringify({format:'kemsor-unsaved-content-v1',exportedAt:new Date().toISOString(),fields},null,2)],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download='kemsor-unsaved-content.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});actions.append(download);}box.append(actions);}return;}if(result.redirect){requestSucceeded=true;window.adminSaveCompleted=true;await confirmUpload();location.assign(result.redirect);return;}requestSucceeded=true;await confirmUpload();feedback(typeof result.message==='string'?result.message:'Your changes have been saved.',{},true);form.dispatchEvent(new CustomEvent('admin:saved'));return;}
   if(response.redirected&&response.ok){if(new URL(response.url).pathname==='/admin/login'){feedback('Your session has expired. Open the admin login in another tab, sign in, then retry. Your entries are still here.');return;}requestSucceeded=true;window.adminSaveCompleted=true;await confirmUpload();location.assign(response.url);return;}
   feedback('Unable to save right now. Your entries are still here; please try again.');
  }catch(error){feedback(error.name==='AbortError'?'The request timed out. Your entries are still here. Check the list before trying again to avoid duplicate submissions.':'Unable to connect. Your entries are still here; please try again.');}
  finally{clearTimeout(timeout);if(requestSucceeded&&!hasFiles)adminProgress.finish();else adminProgress.cancel();delete form.dataset.saving;form.removeAttribute('aria-busy');buttons.forEach(({button,disabled})=>button.disabled=disabled);fields.forEach(({field,disabled})=>field.disabled=disabled);editors.forEach(({surface,editable,readonly})=>{surface.setAttribute('contenteditable',editable);if(readonly===null)surface.removeAttribute('aria-readonly');else surface.setAttribute('aria-readonly',readonly);});if(submitter)submitter.replaceChildren(...submitContent);}
 });
}

// Publishing previews use current form values; no content is published by previewing.
for(const editor of document.querySelectorAll('form.editor')){
 const status=editor.querySelector('select[name="status"]'),state=editor.querySelector('[data-change-state]');
 const snapshot=()=>JSON.stringify([...editor.elements].filter(field=>field.name&&!['hidden','submit','button'].includes(field.type)).map(field=>[field.name,field.type==='file'?[...field.files].map(file=>[file.name,file.size,file.lastModified]):field.type==='checkbox'?field.checked:field.value]));
 let initial=snapshot(),dirty=false;
 const update=()=>{dirty=snapshot()!==initial;if(state){state.textContent=dirty?'Unsaved changes':'No unsaved changes';state.classList.toggle('is-dirty',dirty);}if(status&&editor.querySelector('[data-publishing-status]')){const badge=editor.querySelector('[data-publishing-status]');badge.textContent=status.value;badge.className=`badge badge-${status.value}`;editor.querySelector('[data-publishing-help]').textContent=dirty?'Selected status takes effect when saved':status.value==='published'?'Published on the website':status.value==='archived'?'Archived — hidden from the website':'Draft — visible only to publishing staff';}};
 editor.addEventListener('input',update);editor.addEventListener('change',update);editor.addEventListener('admin:saved',()=>{initial=snapshot();update();});
 window.addEventListener('beforeunload',event=>{if(dirty&&!window.adminSaveCompleted){event.preventDefault();event.returnValue='';}});

}

// Table views are stored only in this browser session and scoped to the signed-in user.
const tableTools=document.querySelector('[data-table-key]');
if(tableTools){
 const storageKey=`kemsor-table:${tableTools.dataset.tableUser}:${tableTools.dataset.tableKey}`;
 const status=tableTools.querySelector('[data-table-view-status]'),load=tableTools.querySelector('[data-load-table-view]');
 try{load.disabled=!sessionStorage.getItem(storageKey);}catch{}
 tableTools.querySelector('[data-save-table-view]').addEventListener('click',()=>{try{sessionStorage.setItem(storageKey,location.pathname+location.search);load.disabled=false;status.textContent='View saved for this session.';}catch{status.textContent='Your browser could not save this view.';}});
 load.addEventListener('click',()=>{try{const saved=sessionStorage.getItem(storageKey);if(!saved)return;const url=new URL(saved,location.origin);if(url.origin===location.origin&&url.pathname===location.pathname)location.assign(url.href);}catch{status.textContent='Unable to load the saved view.';}});
 const form=document.getElementById('table-bulk-form'),all=document.querySelector('[data-select-page]'),rows=[...document.querySelectorAll('[data-row-select]')];
 const action=form.querySelector('select[name="status"]'),submit=form.querySelector('[data-bulk-submit]'),clear=form.querySelector('[data-clear-selection]'),help=form.querySelector('[data-selection-help]');
 const sync=()=>{const selected=rows.filter(row=>row.checked).length;form.querySelector('[data-selection-count]').textContent=`${selected} selected`;submit.disabled=!selected||!action.value;clear.disabled=!selected;submit.textContent=selected?`Apply to ${selected} selected`:'Apply to selected';form.dataset.confirm=`${action.selectedOptions[0].textContent} for ${selected} selected ${selected===1?'record':'records'}?`;if(help)help.textContent=!selected?'Select records and choose an action to continue.':!action.value?'Choose an action for the selected records.':'Only the selected records on this page will change.';all.checked=rows.length>0&&selected===rows.length;all.indeterminate=selected>0&&selected<rows.length;all.disabled=!rows.length;rows.forEach(row=>row.closest('tr').classList.toggle('is-selected',row.checked));};
 all.addEventListener('change',()=>{rows.forEach(row=>row.checked=all.checked);sync();});action.addEventListener('change',sync);rows.forEach(row=>row.addEventListener('change',sync));clear.addEventListener('click',()=>{rows.forEach(row=>row.checked=false);sync();});sync();
 const wrap=all.closest('.table-wrap');if(wrap){wrap.classList.add('admin-data-table');wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label','Records table. Scroll to see more rows and columns.');}
}

for(const preview of document.querySelectorAll('.resume-preview'))preview.addEventListener('toggle',()=>{if(preview.open){const frame=preview.querySelector('[data-resume-src]');if(!frame.getAttribute('src'))frame.src=frame.dataset.resumeSrc;}});

const imageDialog=document.querySelector('[data-image-dialog]');
function previewLibraryImage(src,title){if(!imageDialog)return;imageDialog.querySelector('[data-image-dialog-title]').textContent=title;const img=imageDialog.querySelector('[data-image-dialog-image]');img.src=src;img.alt=title;imageDialog.showModal();}
imageDialog?.querySelector('[data-close-image]').addEventListener('click',()=>imageDialog.close());
imageDialog?.addEventListener('click',event=>{if(event.target===imageDialog){const box=imageDialog.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)imageDialog.close();}});
for(const button of document.querySelectorAll('[data-image-preview]'))button.addEventListener('click',()=>previewLibraryImage(button.dataset.imagePreview,button.dataset.imageTitle));
for(const img of document.querySelectorAll('[data-image-dimensions]')){const update=()=>{img.closest('.library-card').querySelector('[data-dimensions]').textContent=`${img.naturalWidth} × ${img.naturalHeight} px`;};img.addEventListener('load',update);img.addEventListener('error',()=>{img.closest('.library-card').querySelector('[data-dimensions]').textContent='Image unavailable';});if(img.complete&&img.naturalWidth)update();}
for(const select of document.querySelectorAll('[data-library-banner]')){const box=select.closest('.blog-banner-fields').querySelector('.library-banner-selection'),img=box.querySelector('[data-selected-banner]');const update=()=>{box.hidden=!select.value;if(select.value)img.src=`/media/${select.value}`;};select.addEventListener('change',update);box.querySelector('[data-selected-preview]').addEventListener('click',()=>previewLibraryImage(img.src,select.selectedOptions[0].textContent));update();}

for(const button of document.querySelectorAll('[data-dismiss-notice]'))button.addEventListener('click',()=>button.closest('.admin-saved-notice').remove());
