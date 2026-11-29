const castingRoles = document.querySelector('[data-casting-roles]');
if (castingRoles) {
 const list = castingRoles.querySelector('[data-role-list]');
 const template = castingRoles.querySelector('[data-role-template]');
 const add = castingRoles.querySelector('[data-add-role]');

 function updateButtons() {
  const roles = [...list.children];
  add.disabled = roles.length >= 50;
  roles.forEach((role, index) => {
   role.querySelector('legend').textContent = `Role ${index + 1}`;
   role.querySelector('[data-remove-role]').disabled = roles.length === 1;
  });
 }

 add.addEventListener('click', () => {
  list.append(template.content.cloneNode(true));
  updateButtons();
  list.lastElementChild.querySelector('input').focus();
 });
 list.addEventListener('click', event => {
  const remove = event.target.closest('[data-remove-role]');
  if (!remove || list.children.length <= 1) return;
  remove.closest('[data-casting-role]').remove();
  updateButtons();
  add.focus();
 });
 updateButtons();
}
