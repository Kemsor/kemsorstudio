import React,{useState} from 'react';
import PhotoGalleryViewer from './PhotoGalleryViewer';
export default function ProductionGallery({images=[],title="Gallery",headingId="production-gallery-title"}){
 const [active,setActive]=useState(null);
 if(!images.length)return null;
 const photos=images.map(item=>({...item,src:`/media/${item.media_id}`}));
 return <section className="production-gallery" aria-labelledby={headingId}>
  <h2 id={headingId}>{title}</h2>
  <div className="production-gallery-grid">{photos.map((item,index)=><figure key={item.media_id}>
   <button type="button" onClick={()=>setActive(index)} aria-label={`View image ${index+1}: ${item.alt}`}>
    <img src={item.src} alt={item.alt} loading="lazy"/><span aria-hidden="true">View full size →</span>
   </button>
   <figcaption><span>{item.kind==='poster'?'Poster':item.kind==='behind_the_scenes'?'Behind the scenes':'Production still'}</span>{item.caption&&<p>{item.caption}</p>}</figcaption>
  </figure>)}</div>
  <PhotoGalleryViewer images={photos} active={active} onSelect={setActive} label="Production gallery viewer"/>
 </section>;
}
