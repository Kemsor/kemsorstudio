import {chromium} from '../../backend/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
 await page.goto('http://127.0.0.1:3011/');
 await page.mouse.wheel(0,500);
 await page.waitForFunction(()=>document.querySelector('.header').classList.contains('is-hidden'));
 assert.equal(await page.locator('.header').evaluate(el=>getComputedStyle(el).borderBottomLeftRadius),'24px');
 await page.mouse.wheel(0,-12);
 await page.waitForFunction(()=>!document.querySelector('.header').classList.contains('is-hidden'));
 await page.mouse.wheel(0,100);
 await page.waitForFunction(()=>document.querySelector('.header').classList.contains('is-hidden'));
 await page.keyboard.press('Tab');
 assert.equal(await page.locator('.header').evaluate(el=>el.inert),false);
 await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
 await page.waitForFunction(()=>!document.querySelector('.header').classList.contains('is-scrolled'));
 console.log('Passed: hide on scroll down, reveal after 12px reverse scroll, rounded corners, keyboard access and top reset.');
}finally{await browser.close();}
