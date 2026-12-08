const galleryEditor=document.querySelector('[data-gallery-editor]');
if(galleryEditor){
 const kind=galleryEditor.elements.kind;
 const category=galleryEditor.elements.category_id;
 const title=galleryEditor.elements.title;
 const videoFields=galleryEditor.querySelector('[data-gallery-video]');
 const imageFields=galleryEditor.querySelector('[data-gallery-image]');
 const thumbnail=galleryEditor.querySelector('[data-gallery-thumbnail]');
 const imageLabel=galleryEditor.querySelector('[data-gallery-image-label]');
 const imageHelp=galleryEditor.querySelector('[data-gallery-image-help]');
 const destination=galleryEditor.elements.destination;
 const updateMediaFields=()=>{
  const showreel=category.selectedOptions[0]?.dataset.showreel==='true';
  if(showreel)kind.value='video';
  kind.querySelector('[value=photo]').disabled=showreel;
  title.required=!showreel;
  const showVideo=kind.value==='video';
  videoFields.hidden=!showVideo;
  thumbnail.hidden=!showVideo;
  if(showVideo)thumbnail.append(imageFields);
  else videoFields.before(imageFields);
  galleryEditor.elements.video_id.disabled=!showVideo;
  galleryEditor.elements.image_id.required=!showVideo;
  galleryEditor.elements.video_id.required=showVideo&&!destination.value.trim();
  imageLabel.textContent=showVideo?'Thumbnail image':'Photo';
  imageHelp.textContent=showVideo?'Choose a photo to display above the View button.':'Choose a library image or upload a photo below.';
 };
 kind.addEventListener('change',updateMediaFields);
 category.addEventListener('change',updateMediaFields);
 destination.addEventListener('input',()=>{galleryEditor.elements.video_id.required=kind.value==='video'&&!destination.value.trim();});
 updateMediaFields();
}
