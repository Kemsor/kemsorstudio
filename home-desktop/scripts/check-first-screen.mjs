import {chromium} from '../../backend/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
try{
 const page=await browser.newPage({reducedMotion:'reduce'});
 for(const [width,height] of [[1440,900],[1366,768],[1024,768],[390,844],[375,667],[320,568]]){
  await page.setViewportSize({width,height});await page.goto('http://127.0.0.1:3011/');await page.evaluate(()=>document.fonts.ready);
  const bounds=await page.evaluate(()=>{const box=s=>{const r=document.querySelector(s).getBoundingClientRect();return {top:r.top,bottom:r.bottom}};return {hero:box('.hero'),copy:box('.hero-copy'),buttons:box('.hero .actions'),strip:box('.format-strip'),height:innerHeight};});
  assert.ok(bounds.strip.bottom<=height+1,`strip fits ${width}x${height}`);
  assert.ok(bounds.copy.top>=bounds.hero.top,`heading fits ${width}x${height}`);
  assert.ok(bounds.buttons.bottom<=bounds.hero.bottom,`buttons fit ${width}x${height}`);
  console.log(`${width}x${height}: hero, buttons and strip fit`);
 }
}finally{await browser.close();}
