import {createHash} from 'node:crypto';
import {readdirSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const root=new URL('../',import.meta.url);
export const websiteBuildStamp='_frontend-build.txt';

export function websiteBuildSignature(){
 const hash=createHash('sha256');
 for(const file of ['prerender-plugin.js','initial-loading.js','seo-plugin.js','vite.config.js','package-lock.json']){
  hash.update(file).update('\0').update(readFileSync(new URL('rain-temp/'+file,root))).update('\0');
 }
 for(const directory of ['rain-temp/src/','shared/']){
  const base=new URL(directory,root);
  const files=readdirSync(base,{recursive:true,withFileTypes:true})
   .filter(entry=>entry.isFile())
   .map(entry=>entry.parentPath+'/'+entry.name)
   .sort();
  const prefix=fileURLToPath(base);
  for(const file of files)hash.update(directory+file.slice(prefix.length)).update('\0').update(readFileSync(file)).update('\0');
 }
 return hash.digest('hex');
}
