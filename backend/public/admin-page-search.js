const pageSearch=document.querySelector('[data-page-search]');
if(pageSearch){
 const input=pageSearch.querySelector('input');
 const popup=pageSearch.querySelector('.admin-page-search-popup');
 const list=pageSearch.querySelector('[role="listbox"]');
 const empty=pageSearch.querySelector('.admin-page-search-empty');
 const status=pageSearch.querySelector('[data-page-search-status]');
 const normalize=text=>text.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const pages=Array.from(document.querySelectorAll('a[data-page-search-terms]'),link=>({
  label:link.textContent.trim(),
  searchable:normalize(link.textContent+' '+link.dataset.pageSearchTerms),
  href:link.href,
 }));
 let matches=[],active=-1;

 function select(index){
  list.children[active]?.setAttribute('aria-selected','false');
  active=index;
  const option=list.children[active];
  if(option){
   option.setAttribute('aria-selected','true');
   input.setAttribute('aria-activedescendant',option.id);
   option.scrollIntoView({block:'nearest'});
  }else input.removeAttribute('aria-activedescendant');
 }
 function close(){
  select(-1);
  popup.hidden=true;
  input.setAttribute('aria-expanded','false');
 }
 function openPage(index){
  if(matches[index])location.assign(matches[index].href);
 }
 function search(){
  const query=normalize(input.value);
  if(!query){
   matches=[];
   status.textContent='';
   close();
   return;
  }
  const words=query.split(' ');
  matches=pages.filter(page=>words.every(word=>page.searchable.includes(word)));
  select(-1);
  list.replaceChildren(...matches.map((page,index)=>{
   const item=document.createElement('li');
   item.id=`admin-page-suggestion-${index}`;
   item.dataset.index=index;
   item.setAttribute('role','option');
   item.setAttribute('aria-selected','false');
   item.textContent=page.label;
   return item;
  }));
  list.hidden=!matches.length;
  empty.hidden=Boolean(matches.length);
  popup.hidden=false;
  input.setAttribute('aria-expanded',String(Boolean(matches.length)));
  status.textContent=matches.length?`${matches.length} matching ${matches.length===1?'page':'pages'}. Use the arrow keys to choose.`:'No matching pages.';
 }
 input.addEventListener('input',search);
 input.addEventListener('focus',search);
 input.addEventListener('blur',close);
 input.addEventListener('keydown',event=>{
  if(event.isComposing)return;
  if(event.key==='Escape'&&!popup.hidden){event.preventDefault();close();}
  if(event.key==='ArrowDown'||event.key==='ArrowUp'){
   if(popup.hidden)search();
   if(!matches.length)return;
   event.preventDefault();
   const last=matches.length-1;
   select(event.key==='ArrowDown'?(active+1)%matches.length:active<=0?last:active-1);
  }
  if(event.key==='Enter'&&!popup.hidden){
   event.preventDefault();
   const exact=matches.findIndex(page=>normalize(page.label)===normalize(input.value));
   openPage(active>=0?active:exact);
  }
 });
 list.addEventListener('mousedown',event=>{
  if(event.target.closest('[role="option"]'))event.preventDefault();
 });
 list.addEventListener('click',event=>{
  const option=event.target.closest('[role="option"]');
  if(option)openPage(Number(option.dataset.index));
 });
 pageSearch.hidden=false;
}
