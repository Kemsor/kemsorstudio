export const platformUrlMessage='Enter a public HTTPS platform link, such as https://www.youtube.com/watch?v=example.';

export function normalizePlatformUrl(value){
 const raw=value.trim();
 const bareHost=/^(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?#]|$)/i;
 const address=bareHost.test(raw)?`https://${raw}`:raw;
 if(!/^https:\/\//i.test(address)||/[\s\\\x00-\x1f\x7f]/.test(address))return null;
 try{
  const url=new URL(address);
  return url.username||url.password?null:url.href;
 }catch{return null;}
}
