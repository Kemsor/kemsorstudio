const localResource=/^\/media\/\d+(?:\/(?:document\.pdf|video\.mp4))?$/;

function downloadUrl(value){
 if(typeof value!=='string')return '';
 if(localResource.test(value))return value;
 try{
  const url=new URL(value);
  if(url.protocol==='https:'&&!url.username&&!url.password)return url.href;
 }catch{}
 return '';
}

export function pressDownloads(metadata){
 const files=(Array.isArray(metadata?.press_downloads)?metadata.press_downloads:[])
  .map(item=>({...item,url:downloadUrl(item?.url)}))
  .filter(item=>item.url&&item.label);
 const legacyUrl=downloadUrl(metadata?.asset_url);
 if(legacyUrl&&!files.some(file=>file.url===legacyUrl))files.push({label:'Approved resource',url:legacyUrl,kind:'link'});
 return files;
}

export const isPressResource=entry=>entry.type==='press_asset'&&pressDownloads(entry.metadata).length>0;
