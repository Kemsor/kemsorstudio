import {showreelCategory} from '../../shared/gallery-categories.js';

export function showreelClip(item){
 return {
  id:`showreel-upload-${item.id}`,
  label:item.title,
  description:item.description,
  src:item.video_id?`/media/${item.video_id}/video.mp4`:item.destination,
  poster:item.image_id?`/media/${item.image_id}`:item.poster_url||undefined,
  captions:item.captions_url,
  language:item.captions_language,
 };
}

export async function fetchShowreels(signal){
 const query=new URLSearchParams({category:showreelCategory,kind:'video',latest:'1'});
 const response=await fetch(`/api/gallery?${query}`,{signal});
 if(!response.ok)throw new Error('Showreels unavailable');
 const result=await response.json();
 return result.items.map(showreelClip);
}
