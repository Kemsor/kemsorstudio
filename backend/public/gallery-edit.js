const galleryEditor=document.querySelector('[data-gallery-editor]');
if(galleryEditor){
 const kind=galleryEditor.elements.kind;
 const videoFields=galleryEditor.querySelector('[data-gallery-video]');
 const imageLabel=galleryEditor.querySelector('[data-gallery-image-label]');
 const imageHelp=galleryEditor.querySelector('[data-gallery-image-help]');
 const updateMediaFields=()=>{
  const showVideo=kind.value==='video';
  videoFields.hidden=!showVideo;
  galleryEditor.elements.video_id.disabled=!showVideo;
  imageLabel.textContent=showVideo?'Video thumbnail (optional)':'Photo';
  imageHelp.textContent=showVideo?'Choose a photo to display above the View button.':'Choose a library image or upload a photo below.';
 };
 kind.addEventListener('change',updateMediaFields);
 updateMediaFields();
}
