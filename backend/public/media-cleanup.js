{
 const form=document.querySelector('#library-cleanup');
 const all=form.querySelector('[data-select-unused]');
 const files=[...document.querySelectorAll('input[form="library-cleanup"][name="selected"]')];
 const confirmBox=form.elements.confirm;
 function update(){
  const chosen=files.filter(input=>input.checked);
  const bytes=chosen.reduce((n,input)=>n+Number(input.dataset.bytes),0);
  all.checked=chosen.length===Math.min(50,files.length);
  all.indeterminate=chosen.length>0&&!all.checked;
  for(const file of files)file.disabled=!file.checked&&chosen.length>=50;
  form.querySelector('output').textContent=chosen.length+' selected · '+(bytes/1048576).toFixed(2)+' MB';
  form.querySelector('button').disabled=!chosen.length||!confirmBox.checked;
 }
 all.addEventListener('change',()=>{
  files.forEach((file,index)=>{file.checked=all.checked&&index<50;});
  confirmBox.checked=false;
  update();
 });
 for(const file of files)file.addEventListener('change',()=>{confirmBox.checked=false;update();});
 confirmBox.addEventListener('change',update);
 update();
}
