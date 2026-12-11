import React,{useLayoutEffect,useRef} from 'react';

// Keep the server-rendered form and its native submission under the shared site layout.
export default function PressReviewFormPage(){
 const container=useRef(null);
 useLayoutEffect(()=>{
  const content=document.getElementById('press-review-content');
  if(!content)return;
  container.current.appendChild(content);
  if(!content.querySelector('.cf-turnstile'))return;
  const challenge=document.createElement('script');
  challenge.src='https://challenges.cloudflare.com/turnstile/v0/api.js';
  challenge.async=true;
  document.head.appendChild(challenge);
 },[]);
 return <div ref={container}/>;
}
