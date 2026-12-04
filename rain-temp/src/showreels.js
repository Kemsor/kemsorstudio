import {getSiteVideo} from './siteVideo';
import {cmsText,cmsData} from './siteContent';

const studioClips=cmsData(()=>([
 {src:'/assets/motion-films/city-conversation-preview.mp4',poster:'/assets/motion-films/city-conversation.webp',label:cmsText("HomePage","4f5be475a0ed158b","City stories")},
 {src:'/assets/motion-films/period-intrigue-preview.mp4',poster:'/assets/motion-films/period-intrigue.webp',label:cmsText("HomePage","67334dd611e2dd19","Period worlds")},
 {src:'/assets/motion-films/field-encounter-preview.mp4',poster:'/assets/motion-films/field-encounter.webp',label:cmsText("HomePage","2a344bc623514623","Stories in motion")},
 {src:'/assets/motion-films/theatre-facade.mp4',poster:'/assets/motion-films/theatre-facade-960.webp',label:cmsText("HomePage","d032375ab0938ab1","The big screen")},
]));
export function legacyShowreels(){
 return studioClips.map((fallback,index)=>getSiteVideo(`showreel-${index+1}`,fallback))
  .filter(clip=>clip.enabled).sort((a,b)=>a.position-b.position);
}

export function showreelClip(item){
 return {
  id:`showreel-upload-${item.id}`,
  label:item.title,
  description:item.description,
  postedAt:item.posted_at,
  src:`/media/${item.video_id}/video.mp4`,
  poster:item.image_id?`/media/${item.image_id}`:undefined,
 };
}

export async function fetchShowreels(query,signal){
 const response=await fetch(`/api/showreels?${new URLSearchParams(query)}`,{signal});
 if(!response.ok)throw new Error('Showreels unavailable');
 const result=await response.json();
 if(!Array.isArray(result.items))throw new Error('Showreels unavailable');
 return result;
}
