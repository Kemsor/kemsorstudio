for(const form of document.querySelectorAll('form:has(.staff-module-access)')){
 const role=form.elements.role;
 const update=()=>{
  for(const label of form.querySelectorAll('[data-module-roles]')){
   const available=label.dataset.moduleRoles.split(' ').includes(role.value);
   label.hidden=!available;
   label.querySelector('input').disabled=!available;
  }
  for(const group of form.querySelectorAll('.staff-module-access fieldset')){
   group.hidden=!group.querySelector('input:not(:disabled)');
  }
 };
 role.addEventListener('change',update);
 update();
}
