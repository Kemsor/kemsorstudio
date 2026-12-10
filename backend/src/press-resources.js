import {rows} from './db.js';
const ensure=(valid,message)=>{
  if(!valid)throw Object.assign(new Error(message),{status:422});
};
const text=(value,max,label,required=false)=>{
  ensure(value==null||typeof value==='string',`Enter valid ${label.toLowerCase()}.`);
  const result=(value||'').trim();
  ensure(result.length<=max&&(!required||result),`Enter ${label.toLowerCase()} (up to ${max} characters).`);
  return result;
};

export const pressDownloadLimit=30;
export const pressDownloadKinds={
  document:'PDF',
  image:'Image',
  video:'MP4',
  link:'External link',
};

const localMedia=/^\/media\/([1-9]\d*)(?:\/(document\.pdf|video\.mp4))?$/;

async function resourceUrl(db,value,kind,hosts){
  const input=text(value,1000,'Download URL',true);
  let path=input;
  if(/^https:\/\//i.test(input)){
    let url;
    try{url=new URL(input);}catch{}
    ensure(url?.hostname&&!url.username&&!url.password,'Use a valid HTTPS download URL.');
    if(!hosts.has(url.hostname.toLowerCase()))return url.href;
    path=url.pathname;
    if(!path.startsWith('/media/'))return url.href;
  }
  const match=path.match(localMedia);
  ensure(match,'Use an uploaded file or an approved HTTPS download URL.');
  const [,id,suffix]=match;
  const media=(await rows(db,`SELECT m.mime,m.private_epk FROM cms_media m WHERE m.id=?
    AND NOT EXISTS (SELECT 1 FROM talent_accounts t WHERE t.image_id=m.id) FOR UPDATE`,[id]))[0];
  ensure(media&&!media.private_epk,'Choose an available public media-library file.');
  const mediaKind=media.mime==='application/pdf'?'document':media.mime==='video/mp4'?'video':media.mime.startsWith('image/')?'image':'';
  const canonicalSuffix={document:'document.pdf',video:'video.mp4'}[mediaKind];
  ensure(mediaKind&&(!suffix||suffix===canonicalSuffix)&&(!kind||kind==='link'||kind===mediaKind),'The selected file does not match its download type.');
  if(mediaKind==='document'){
    const restricted=await rows(db,`SELECT id FROM cms_entries WHERE type='production'
      AND JSON_UNQUOTE(JSON_EXTRACT(metadata,'$.epk_url'))=?
      AND COALESCE(JSON_UNQUOTE(JSON_EXTRACT(metadata,'$.epk_mode')),'public')<>'public' LIMIT 1`,[`/media/${id}/document.pdf`]);
    ensure(!restricted.length,'Choose a separate file for a public press resource.');
  }
  return `/media/${id}${canonicalSuffix?'/'+canonicalSuffix:''}`;
}

export async function pressResourceMetadata(db,body,previous,requestHost){
  const metadata={};
  for(const [key,label,max] of [
    ['usage','Usage permission',300],
    ['press_credits','Credits and biographies',4000],
    ['press_release_details','Release and festival information',3000],
    ['press_contact_name','Media contact name',150],
    ['press_contact_email','Media contact email',254],
  ])metadata[key]=text(body[key]??previous[key],max,label,key==='usage'&&body.status==='published');
  ensure(!metadata.press_contact_email||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(metadata.press_contact_email),'Enter a valid media contact email.');

  const production=body.press_production_id??String(previous.press_production_id||'');
  if(production){
    ensure(typeof production==='string'&&/^[1-9]\d*$/.test(production)
      &&(await rows(db,'SELECT id FROM cms_entries WHERE id=? AND type="production"',[production])).length,'Choose an existing production.');
    metadata.press_production_id=Number(production);
  }

  const hosts=new Set(['kemsorstudio.com','www.kemsorstudio.com',requestHost?.toLowerCase()]);
  for(const value of [process.env.WEBSITE_URL,process.env.SITE_URL]){
    if(value)try{hosts.add(new URL(value).hostname);}catch{}
  }
  const legacy=text(body.asset_url??previous.asset_url,1000,'Approved resource URL');
  if(legacy)metadata.asset_url=await resourceUrl(db,legacy,'',hosts);
  let downloads=previous.press_downloads||[];
  if(Object.hasOwn(body,'press_downloads')){
    const raw=text(body.press_downloads,50000,'Press downloads');
    try{downloads=raw?JSON.parse(raw):[];}catch{ensure(false,'Enter valid press downloads.');}
  }
  ensure(Array.isArray(downloads)&&downloads.length<=pressDownloadLimit,`Add up to ${pressDownloadLimit} downloads per press resource.`);
  metadata.press_downloads=[];
  for(const item of downloads){
    ensure(item&&typeof item.kind==='string'&&Object.hasOwn(pressDownloadKinds,item.kind),'Choose a valid download type.');
    const label=text(item.label,150,'Download label',true);
    const url=await resourceUrl(db,item.url,item.kind,hosts);
    metadata.press_downloads.push({kind:item.kind,label,url});
  }
  ensure(body.status!=='published'||metadata.asset_url||metadata.press_downloads.length,'Add at least one download before publishing.');
  return metadata;
}
