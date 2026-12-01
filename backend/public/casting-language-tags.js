const splitLanguages=value=>value.split(',').map(language=>language.trim()).filter(Boolean);

export function enhanceCastingLanguageInput(input){
 const form=input.form;
 const list=input.parentElement.querySelector('.casting-language-tags');
 const limit=input.maxLength;
 const unique=languages=>[...new Map(languages.map(language=>[language.toLowerCase(),language])).values()];
 let tags=unique(splitLanguages(input.value));
 input.value='';

 function sync(){
  const value=unique([...tags,...splitLanguages(input.value)]).join(', ');
  input.dataset.languageTagsValue=value;
  input.required=!tags.length;
  input.setCustomValidity(value.length>limit?`Keep the combined languages within ${limit} characters.`:
   !value&&input.value?'Enter at least one language.':'');
 }

 function render(){
  list.replaceChildren(...tags.map((language,index)=>{
   const tag=document.createElement('li');
   const remove=document.createElement('button');
   remove.type='button';
   remove.textContent='×';
   remove.setAttribute('aria-label',`Remove ${language}`);
   remove.addEventListener('click',()=>{
    tags.splice(index,1);
    render();
    input.dispatchEvent(new Event('input',{bubbles:true}));
    input.focus();
   });
   tag.append(language,remove);
   return tag;
  }));
  sync();
 }

 function commit(keepDraft){
  const parts=input.value.split(',');
  const draft=keepDraft?parts.pop():'';
  tags=unique([...tags,...parts.map(part=>part.trim()).filter(Boolean)]);
  input.value=draft;
  render();
 }

 function onInput(event){
  if(event.isComposing)return;
  if(input.value.includes(','))commit(true);
  else sync();
 }
 function onKeyDown(event){
  if(event.key!=='Enter'||event.isComposing||!input.value.trim())return;
  event.preventDefault();
  commit(false);
  input.dispatchEvent(new Event('input',{bubbles:true}));
 }
 function onFormData(event){
  event.formData.set(input.name,input.dataset.languageTagsValue);
 }

 render();
 input.addEventListener('input',onInput);
 input.addEventListener('compositionend',onInput);
 input.addEventListener('keydown',onKeyDown);
 form.addEventListener('formdata',onFormData);
 return ()=>{
  input.removeEventListener('input',onInput);
  input.removeEventListener('compositionend',onInput);
  input.removeEventListener('keydown',onKeyDown);
  form.removeEventListener('formdata',onFormData);
  input.value=input.dataset.languageTagsValue;
  delete input.dataset.languageTagsValue;
  input.required=true;
  input.setCustomValidity('');
  list.replaceChildren();
 };
}

document.querySelectorAll('[data-casting-language-input]').forEach(enhanceCastingLanguageInput);
