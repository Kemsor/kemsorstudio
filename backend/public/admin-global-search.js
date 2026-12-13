const adminSearch=document.querySelector('[data-admin-search]');
if(adminSearch){
 const input=adminSearch.querySelector('input');
 const popup=adminSearch.querySelector('.admin-global-search-popup');
 const list=adminSearch.querySelector('[role="listbox"]');
 const message=adminSearch.querySelector('[data-search-message]');
 const status=adminSearch.querySelector('[data-search-status]');
 let matches=[],active=-1,timer,request;

 function select(index){
  list.children[active]?.setAttribute('aria-selected','false');
  active=index;
  const option=list.children[active];
  if(!option){
   input.removeAttribute('aria-activedescendant');
   return;
  }
  option.setAttribute('aria-selected','true');
  input.setAttribute('aria-activedescendant',option.id);
  option.scrollIntoView({block:'nearest'});
 }

 function close(){
  clearTimeout(timer);
  request?.abort();
  select(-1);
  matches=[];
  list.replaceChildren();
  popup.hidden=true;
  input.setAttribute('aria-expanded','false');
 }

 function show(suggestions,note){
  matches=suggestions;
  list.replaceChildren(...matches.map(({label,detail},index)=>{
   const option=document.createElement('li');
   option.id=`admin-global-suggestion-${index}`;
   option.dataset.index=index;
   option.setAttribute('role','option');
   option.setAttribute('aria-selected','false');
   const title=document.createElement('span');
   const context=document.createElement('small');
   title.textContent=label;
   context.textContent=detail;
   option.append(title,context);
   return option;
  }));
  message.textContent=note;
  message.hidden=Boolean(matches.length);
  list.hidden=!matches.length;
  popup.hidden=false;
  input.setAttribute('aria-expanded',String(Boolean(matches.length)));
  status.textContent=matches.length?`${matches.length} suggestions. Use the arrow keys to choose.`:note;
 }

 function search(){
  close();
  status.textContent='';
  const query=input.value.trim();
  if(query.length<2)return;
  timer=setTimeout(async()=>{
   const controller=new AbortController();
   request=controller;
   try{
    const response=await fetch('/admin/search.json?'+new URLSearchParams({q:query}),{
     signal:controller.signal,headers:{Accept:'application/json'},
    });
    if(!response.ok)throw new Error('Search unavailable');
    const {suggestions}=await response.json();
    if(!controller.signal.aborted)show(suggestions,'No matching items.');
   }catch{
    if(!controller.signal.aborted)show([],'Search is unavailable. Try again.');
   }
  },180);
 }

 function open(index){
  const match=matches[index];
  if(match&&!popup.hidden)location.assign(match.href);
 }

 input.addEventListener('input',event=>{if(!event.isComposing)search();});
 input.addEventListener('compositionend',search);
 input.addEventListener('focus',search);
 input.addEventListener('keydown',event=>{
  if(event.isComposing)return;
  if(event.key==='Escape'){
   if(!popup.hidden)event.preventDefault();
   close();
  }
  if(event.key==='Enter'){
   event.preventDefault();
   if(active>=0)open(active);
   return;
  }
  if(!['ArrowDown','ArrowUp'].includes(event.key)||!matches.length)return;
  event.preventDefault();
  const last=matches.length-1;
  select(event.key==='ArrowDown'?(active+1)%matches.length:active<=0?last:active-1);
 });
 list.addEventListener('mousedown',event=>event.preventDefault());
 list.addEventListener('click',event=>{
  const option=event.target.closest('[data-index]');
  if(option)open(Number(option.dataset.index));
 });
 for(const event of ['pointerdown','focusin']){
  document.addEventListener(event,event=>{
   if(!adminSearch.contains(event.target))close();
  });
 }
 adminSearch.hidden=false;
}
