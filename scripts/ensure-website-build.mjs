import {existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

// The host can restore a cached frontend alongside newer backend source.
// Rebuild before starting if that frontend is missing a required page.
const frontend=new URL('../rain-temp/',import.meta.url);
const requiredPages=['index.html','press-reviews/index.html'];
const hasWebsite=()=>requiredPages.every(page=>existsSync(new URL('dist/'+page,frontend)));

if(process.env.NODE_ENV==='production'&&!hasWebsite()){
 console.info('Rebuilding the public website before startup.');
 const cwd=fileURLToPath(frontend);
 const npm=process.platform==='win32'?'npm.cmd':'npm';
 const run=args=>{
  const result=spawnSync(npm,args,{cwd,stdio:'inherit'});
  if(result.error)throw result.error;
  if(result.status!==0)process.exit(result.status??1);
 };
 if(!existsSync(new URL('node_modules/vite/package.json',frontend)))run(['ci','--include=dev']);
 run(['run','build']);
 if(!hasWebsite())throw new Error('The public website build is missing a required page.');
}
