import React,{useState} from 'react';
import {Maximize2} from 'lucide-react';
import StudioImage from './StudioImage';
import PhotoGalleryViewer from './PhotoGalleryViewer';
import './production-poster.css';

export default function ProductionPoster({src,alt,title,priority=false}){
 const [active,setActive]=useState(null);
 return <>
  <button type="button" className="production-poster-trigger" aria-label={`Enlarge poster for ${title}`} aria-haspopup="dialog" onClick={()=>setActive(0)}>
   <StudioImage src={src} alt={alt} fetchPriority={priority?'high':'auto'}/>
   <span aria-hidden="true"><Maximize2 size={18}/></span>
  </button>
  {active!==null&&<PhotoGalleryViewer images={[{src,alt}]} active={active} onSelect={setActive} label={`Poster for ${title}`} zoomable fullScreen/>}
 </>;
}
