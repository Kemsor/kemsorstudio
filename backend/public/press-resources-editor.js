for(const editor of document.querySelectorAll('[data-press-downloads]')){
  const container=editor.querySelector('[data-press-download-rows]');
  const input=editor.querySelector('[name="press_downloads"]');
  const status=editor.querySelector('[data-press-download-status]');
  const buttons=[...editor.querySelectorAll('[data-add-press-download]')];
  const limit=Number(editor.dataset.limit);

  function sync(){
    const downloads=[...container.children].map(row=>({
      kind:row.dataset.pressDownloadKind,
      label:row.querySelector('[data-press-download-label]').value,
      url:row.querySelector('[data-press-download-url]').value,
    }));
    input.value=JSON.stringify(downloads);
    input.dispatchEvent(new Event('change',{bubbles:true}));
    buttons.forEach(button=>button.disabled=downloads.length>=limit);
  }

  function append(kind,download={}){
    const template=editor.querySelector(`[data-press-download-template="${kind}"]`);
    if(!template)return;
    const row=template.content.firstElementChild.cloneNode(true);
    const label=row.querySelector('[data-press-download-label]');
    label.value=download.label||'';
    row.querySelector('[data-press-download-url]').value=download.url||'';
    row.addEventListener('input',sync);
    row.addEventListener('change',sync);
    row.querySelector('[data-remove-press-download]').addEventListener('click',()=>{
      row.remove();
      sync();
      status.textContent='Download removed. Save the entry to apply the change.';
      buttons.find(button=>button.dataset.addPressDownload===kind).focus();
    });
    container.append(row);
    return label;
  }

  for(const download of JSON.parse(input.value||'[]'))append(download.kind,download);
  for(const button of buttons)button.addEventListener('click',()=>{
    if(container.children.length>=limit)return;
    append(button.dataset.addPressDownload)?.focus();
    sync();
  });
  buttons.forEach(button=>button.disabled=container.children.length>=limit);
}
