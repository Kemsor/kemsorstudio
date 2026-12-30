import {careerApplicationSections} from '../src/career-fields.js';
// Real header assets and isolated notification endpoints; no live accounts or messages.
import assert from 'node:assert/strict';
import express from 'express';
import {hasModule} from '../src/admin-modules.js';
import {adminBreadcrumbs} from '../src/admin-breadcrumbs.js';
import ejs from 'ejs';
import {chromium} from 'playwright';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {adminIcon} from '../src/icons.js';
const root=path.resolve(import.meta.dirname,'..'),app=express();app.use(express.static(path.join(root,'public')));
const items=Array.from({length:7},(_,i)=>({key:`enquiry:${i+1}`,title:i%2?'Career application received':'New production enquiry',text:`Studio update ${i+1}: a new collaboration is ready for your review.`,date:'2026-11-18 08:30:00',href:`/admin/enquiries/${i+1}`,tone:'coral',active:true,read:i>3}));
app.get(['/admin/header-check','/admin/notifications'],async(req,res,next)=>{try{
 const locals={title:'Header check',user:{id:1,name:'Studio Administrator',role:'admin'},csrf:'fixture',notifications:items,unreadCount:items.filter(n=>!n.read).length,saved:false,websiteUrl:'https://example.test/',currentPath:req.path,currentType:'',adminIcon,hasModule,careerApplicationSections,adminBreadcrumbs:ctx=>adminBreadcrumbs(req.path,req.query,ctx)};
 if(req.path==='/admin/notifications')return res.send(await ejs.renderFile(path.join(root,'views/notifications.ejs'),{
  ...locals,items,badgeCount:0,kind:'all',view:'all',preferences:[{key:'enquiry',label:'Studio enquiries',enabled:true},{key:'talent',label:'New user registrations',enabled:true}]
 }));
 res.send(await ejs.renderFile(path.join(root,'views/head.ejs'),locals)+'<h1>Studio overview.</h1><p>Review your latest studio updates.</p>'+await ejs.renderFile(path.join(root,'views/foot.ejs'),locals));
}catch(e){next(e);}});
app.get('/admin/notifications.json',(req,res)=>res.json({items,unread:items.filter(n=>!n.read).length}));
app.get('/admin/enquiries/:id',(req,res)=>res.send('Enquiry '+req.params.id));
const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
const screenshots=await mkdtemp(path.join(tmpdir(),'kemsor-admin-header-'));
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
 await page.goto(`http://127.0.0.1:${server.address().port}/admin/header-check`);
 assert.equal(await page.locator('.admin-theme-control').count(),0);assert.equal(await page.getByRole('link',{name:'My profile',exact:true}).count(),1);
 const bell=page.locator('.admin-bell');
 assert.equal(await bell.locator('[data-notification-count]').textContent(),'4');
 assert.equal(await page.locator('.notification-popover').count(),0);
 await bell.press('Enter');
 await page.waitForURL('**/admin/notifications');
 assert.equal(await bell.locator('[data-notification-count]').isVisible(),false);
 assert.equal(await page.locator('.stream-day a').count(),items.length);
 for(const width of [1440,768,390,320]){
  await page.setViewportSize({width,height:800});await page.waitForTimeout(200);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`header at ${width}`);
  const box=await bell.boundingBox();assert.ok(box&&box.x>=0&&box.x+box.width<=width+1,'Bell at '+width);
  await page.screenshot({path:path.join(screenshots,`header-notifications-${width}.png`),fullPage:true});
 }
 await page.locator('.stream-day a').first().click();
 await page.waitForURL('**/admin/enquiries/1');
 assert.deepEqual(errors,[]);
 console.log('Passed direct bell navigation, responsive notification feed, cleared badge and row links.',screenshots);
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
