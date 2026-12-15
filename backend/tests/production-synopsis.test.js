import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {renderProductionDetail} from '../src/public-productions.js';
import {plainRichText} from '../public/rich-text-core.js';

test('Production previews put the short summary and full synopsis below the hero',async t=>{
 const directory=await mkdtemp(path.join(tmpdir(),'production-synopsis-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 await mkdir(path.join(directory,'productions'));
 await writeFile(path.join(directory,'productions/index.html'),'<html><head></head><body><div id="root"></div></body></html>');
 const render=async(summary,body)=>{
  const entry={id:1,title:'Film',slug:'film',summary,body,metadata:JSON.stringify({rich_text:plainRichText(body)})};
  const html=await renderProductionDetail(null,entry,directory,{preview:true});
  const [hero,content]=html.split('</header>');
  assert.doesNotMatch(hero.split('<header').at(-1),/Short text|Full description|Synopsis/);
  return content.split('</main>')[0];
 };
 assert.match(await render('Short text','Full description'),/<h2>Synopsis<\/h2>.*Short text.*Full description/);
 assert.match(await render('Short text',''),/<h2>Synopsis<\/h2>.*Short text/);
 assert.match(await render('','Full description'),/<h2>Synopsis<\/h2>.*Full description/);
 assert.equal((await render('Short text','Short text')).split('Short text').length,2);
 assert.doesNotMatch(await render('',''),/pf-overview/);
});
