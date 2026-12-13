import React,{useEffect,useRef,useState} from 'react';
import {Bell} from 'lucide-react';
import {api} from '../talent-api';

const dateFormat=new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short'});
const displayDate=value=>dateFormat.format(new Date(value.includes('T')?value:value.replace(' ','T')+'Z'));
const destination=href=>import.meta.env.BASE_URL+href.slice(1);

export default function MemberNotifications(){
 const disclosure=useRef(null);
 const [feed,setFeed]=useState({items:[],unread:0});
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 useEffect(()=>{
  const closeOutside=event=>{
   const details=disclosure.current;
   if(details?.open&&!details.contains(event.target))details.open=false;
  };
  document.addEventListener('click',closeOutside,true);
  return ()=>document.removeEventListener('click',closeOutside,true);
 },[]);
 useEffect(()=>{
  let active=true;
  let pending=false;
  async function refresh(){
   if(document.hidden||pending||busy)return;
   pending=true;
   try{
    const data=await api('/api/talent/notifications');
    if(active){setFeed(data);setError('');}
   }catch{if(active)setError('Unable to load notifications.');}
   finally{pending=false;}
  }
  refresh();
  const timer=window.setInterval(refresh,30000);
  window.addEventListener('focus',refresh);
  document.addEventListener('visibilitychange',refresh);
  return ()=>{
   active=false;
   window.clearInterval(timer);
   window.removeEventListener('focus',refresh);
   document.removeEventListener('visibilitychange',refresh);
  };
 },[busy]);
 async function markRead(id){
  setBusy(true);
  try{
   await api('/api/talent/notifications/read',{id});
   setFeed(previous=>{
    const items=previous.items.map(item=>id==='all'||id===item.id
     ?{...item,read_at:item.read_at||true}:item);
    return {items,unread:id==='all'?0:Math.max(0,previous.unread-1)};
   });
   setError('');
  }catch{setError('Unable to mark notifications as read.');}
  finally{setBusy(false);}
 }
 return <details className="member-notifications" ref={disclosure} onKeyDown={event=>{
  if(event.key==='Escape'&&disclosure.current.open){
   event.stopPropagation();
   disclosure.current.open=false;
   disclosure.current.querySelector('summary').focus();
  }
 }}>
  <summary aria-label={`Notifications, ${feed.unread} unread`}>
   <Bell aria-hidden="true" size={19}/>
   {feed.unread>0&&<span className="member-notification-badge" aria-hidden="true">{feed.unread>99?'99+':feed.unread}</span>}
  </summary>
  <section className="member-notification-panel" aria-label="Member notifications">
   <header><h2>Notifications</h2><button type="button" disabled={busy||!feed.unread} onClick={()=>markRead('all')}>Mark all as read</button></header>
   {error&&<p role="alert">{error}</p>}
   {feed.items.length===0&&!error&&<p>No notifications yet.</p>}
   <ul>{feed.items.map(item=><li key={item.id}>
    <a href={destination(item.href)} onClick={async event=>{
     if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
     disclosure.current.open=false;
     if(item.read_at||busy)return;
     event.preventDefault();
     await markRead(item.id);
     location.assign(destination(item.href));
    }}>{item.title}</a>
    {item.message&&<p>{item.message}</p>}
    <small>{displayDate(item.created_at)}{item.read_at?'':' · Unread'}</small>
    {!item.read_at&&<button type="button" disabled={busy} onClick={()=>markRead(item.id)} aria-label={`Mark ${item.title} as read`}>Mark as read</button>}
   </li>)}</ul>
  </section>
 </details>;
}
