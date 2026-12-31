import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import express from 'express';
import request from 'supertest';
import {website,websiteNotFound} from '../src/website.js';

test('Unified hosting serves website pages while preserving API and admin routes',async()=>{
 const directory=await mkdtemp(path.join(tmpdir(),'kemsor-website-'));
 try{
  await writeFile(path.join(directory,'index.html'),'<h1>Studio</h1>');
  await mkdir(path.join(directory,'news'));
  await writeFile(path.join(directory,'news/index.html'),'<h1>News</h1>');
  await mkdir(path.join(directory,'capabilities'));
  await writeFile(path.join(directory,'capabilities/index.html'),'<h1>Capabilities</h1>');
  await mkdir(path.join(directory,'shoot-in-uttarakhand'));
  await writeFile(path.join(directory,'shoot-in-uttarakhand/index.html'),'<h1>Shoot in Uttarakhand</h1>');
  await mkdir(path.join(directory,'api'));
  await writeFile(path.join(directory,'api/site'), 'must not shadow the API');
  const app=express();app.use(website(directory));
  app.get('/api/site',(req,res)=>res.json({entries:[]}));
  app.get('/admin/login',(req,res)=>res.send('CMS login'));
  await request(app).get('/').expect(200).expect('Cache-Control','no-cache');
  await request(app).get('/news/').expect(200).then(r=>assert.match(r.text,/<h1>News<\/h1>/));
  const redirects=[
   ['/production-services/', ['services','capabilities','develop','develop/story-script','develop/packaging-talent','develop/budgeting-scheduling',
    'produce','produce/line-production','produce/casting','produce/locations-logistics','produce/crew-equipment','produce/set-production-design','produce/shooting-on-location']],
   ['/co-productions/', ['finance','finance/finance-structuring','finance/co-production','finance/international-co-productions']],
   ['/release/distribution-release-support/', ['release']],
  ];
  for(const [destination,sources] of redirects)for(const source of sources)for(const ending of ['','/','/index.html']){
   const route='/'+source+ending;
   await request(app).get(route+'?ref=footer&x=a%2Fb').expect(301).expect('Location',destination+'?ref=footer&x=a%2Fb');
   await request(app).head(route).expect(301).expect('Location',destination);
  }
  for(const page of ['production-services','co-productions','release/distribution-release-support','release/festival-awards-strategy','filmdesk','sitemap']){
   await mkdir(path.join(directory,page),{recursive:true});
   await writeFile(path.join(directory,page,'index.html'),page);
   await request(app).get('/'+page+'/').expect(200,page);
  }
  await request(app).get('/shoot-in-uttarakhand/').expect(200,'<h1>Shoot in Uttarakhand</h1>');
  for(const route of ['/showreel','/showreel/','/showreel/index.html']){
   await request(app).get(route+'?ref=footer').expect(301).expect('Location','/gallery/?ref=footer&category=kemsor-showreel');
   await request(app).head(route).expect(301).expect('Location','/gallery/?category=kemsor-showreel');
  }
  for(const route of ['/india-production-services','/india-production-services/','/india-production-services/index.html']){
   await request(app).get(route+'?ref=footer').expect(301).expect('Location','/shoot-in-uttarakhand/?ref=footer');
   await request(app).head(route).expect(301).expect('Location','/shoot-in-uttarakhand/');
  }
  await request(app).get('/api/site').expect(200,{entries:[]});
  await request(app).get('/admin/login').expect(200,'CMS login');
  await request(app).get('/admin/login').expect('X-Robots-Tag','noindex, follow');
  await request(app).get('/api/site').expect('X-Robots-Tag','noindex, follow');
  for(const route of ['/login/','/join/','/profile/'])await request(app).get(route).expect('X-Robots-Tag','noindex, follow');
  for(const [source,destination] of [['/projects','/productions/'],['/projects/','/productions/'],['/projects/index.html','/productions/'],['/blog/','/news/'],['/press-media/','/news/'],['/press-release/','/news/'],['/index.html','/'],['/press-release/index.html','/news/'],['/news/index.html','/news/']]){
   await request(app).get(source+'?ref=archive').expect(301).expect('Location',destination+'?ref=archive');
   await request(app).head(source).expect(301).expect('Location',destination);
  }
  await request(app).get('/missing/index.html').expect(404);
  await request(app).post('/projects/').expect(404);
  await request(app).get('/.env').expect(404);
  await request(app).get('/missing-page/').expect(404);
 }finally{await rm(directory,{recursive:true,force:true});}
});

test('Public missing pages use the themed document with a genuine 404 status',async()=>{
 const directory=await mkdtemp(path.join(tmpdir(),'kemsor-404-'));
 try{
  await writeFile(path.join(directory,'index.html'),'<h1>Studio</h1>');
  await writeFile(path.join(directory,'404.html'),'<h1>Scene not found</h1><a href="/">Return home</a>');
  const app=express();app.use(website(directory));
  app.get('/api/check',(req,res)=>res.json({ok:true}));
  app.get('/admin/login',(req,res)=>res.send('CMS login'));
  app.use(websiteNotFound(directory));app.use((req,res)=>res.status(404).send('Original fallback'));
  for(const url of ['/missing-page/','/missing/nested/path/','/missing-page/?from=old-link']){
   await request(app).get(url).set('Accept','text/html').expect(404).expect('X-Robots-Tag','noindex, follow').expect('Cache-Control','no-cache').then(res=>assert.match(res.text,/Scene not found/));
  }
  await request(app).head('/missing-page/').expect(404).then(res=>assert.equal(res.text,undefined));
  for(const url of ['/api/missing','/admin/missing','/media/missing','/assets/missing.webp'])await request(app).get(url).expect(404,'Original fallback');
  await request(app).get('/missing-page/').set('Accept','application/json').expect(404,'Original fallback');
  await request(app).post('/missing-page/').expect(404,'Original fallback');
  await request(app).get('/api/check').expect(200,{ok:true});
  await request(app).get('/admin/login').expect(200,'CMS login');
 }finally{await rm(directory,{recursive:true,force:true});}
});

test('Inner pages preload the published hero image when it replaces the default',async()=>{
 const directory=await mkdtemp(path.join(tmpdir(),'kemsor-contact-'));
 try{
  await writeFile(path.join(directory,'index.html'),'<h1>Studio</h1>');
  await mkdir(path.join(directory,'contact'));
  await writeFile(path.join(directory,'contact/index.html'),'<head><title>Contact</title><link rel="canonical" href="https://kemsorstudio.com/contact/"><link rel="preload" as="image" imagesrcset="/assets/contact.webp 800w" data-page-hero-preload="default"></head>');
  await mkdir(path.join(directory,'shoot-in-uttarakhand'));
  await writeFile(path.join(directory,'shoot-in-uttarakhand/index.html'),'<head><title>Shoot in Uttarakhand</title><link rel="preload" as="image" imagesrcset="/assets/foothill-lake.webp 768w" data-page-hero-preload="default"></head>');
  await mkdir(path.join(directory,'for-actors'));
  await writeFile(path.join(directory,'for-actors/index.html'),'<head><title>For Actors</title><link rel="preload" as="image" imagesrcset="/assets/talent.webp 800w" data-page-hero-preload="default"></head>');
  const modules={'seo:contact':{title:'Studio enquiries'}};
  const db={execute:async (_sql,keys)=>[keys.filter(key=>modules[key]).map(module_key=>({module_key,published:JSON.stringify(modules[module_key])}))]};
  const app=express();app.use(website(directory,db));

  await request(app).get('/contact/').expect(200).then(res=>{
   assert.match(res.text,/data-page-hero-preload="default"/);
   assert.match(res.text,/<title>Studio enquiries<\/title>/);
  });
  modules['hero:contact']={image:'/media/123'};
  await request(app).get('/contact/').expect(200).then(res=>{
   assert.match(res.text,/<link rel="preload" as="image" href="\/media\/123" fetchpriority="high">/);
   assert.doesNotMatch(res.text,/contact\.webp/);
   assert.match(res.text,/<title>Studio enquiries<\/title>/);
  });
  modules['hero:contact']={image:'https://images.example.test/contact.webp'};
  await request(app).get('/contact/').expect(200).then(res=>assert.doesNotMatch(res.text,/rel="preload"/));
  modules['hero:shoot-in-uttarakhand']={image:'/media/456',imageAlt:'Lake </script>'};
  await request(app).get('/shoot-in-uttarakhand/').expect(200).then(res=>{
   assert.match(res.text,/href="\/media\/456" fetchpriority="high"/);
   assert.doesNotMatch(res.text,/foothill-lake\.webp/);
   const [,initialHero]=res.text.match(/id="initial-page-hero">(.+?)<\/script>/);
   assert.deepEqual(JSON.parse(initialHero),{'hero:shoot-in-uttarakhand':modules['hero:shoot-in-uttarakhand']});
  });
  await request(app).get('/talent-hunt/?id=12').expect(301).expect('Location','/for-actors/?id=12');
  modules['hero:talent-hunt']={image:'/media/789'};
  await request(app).get('/for-actors/').expect(200).then(res=>{
   assert.match(res.text,/href="\/media\/789\?view=article" fetchpriority="high" media="\(max-width: 700px\)"/);
   assert.match(res.text,/href="\/media\/789\?view=banner" fetchpriority="high" media="not all and \(max-width: 700px\)"/);
   assert.doesNotMatch(res.text,/data-page-hero-preload="default"/);
  });
  await request(app).get('/for-actors/?id=12').expect(200).then(res=>{
   assert.doesNotMatch(res.text,/rel="preload"/);
   assert.match(res.text,/id="initial-page-hero"/);
  });
 }finally{await rm(directory,{recursive:true,force:true});}
});

test('Public metadata uses the News listing key and preserves noindex for login pages',async()=>{
 const directory=await mkdtemp(path.join(tmpdir(),'kemsor-listing-metadata-'));
 try{
  await writeFile(path.join(directory,'index.html'),'<html><head><title>Studio</title></head></html>');
  for(const route of ['news','login']){
   await mkdir(path.join(directory,route));
   await writeFile(path.join(directory,route,'index.html'),`<html><head><title>Default</title><link rel="canonical" href="https://kemsorstudio.com/${route}/"></head></html>`);
  }
  const metadata={'seo:press-media':{title:'Studio announcements'},'seo:login':{description:'Sign in to your account'}};
  const db={execute:async (_sql,keys)=>[keys.filter(key=>metadata[key]).map(module_key=>({module_key,published:JSON.stringify(metadata[module_key])}))]};
  const app=express();app.use(website(directory,db));
  const news=await request(app).get('/news/').expect(200);
  assert.match(news.text,/<title>Studio announcements<\/title>/);
  assert.match(news.text,/KEMSOR announcements, production updates/);
  const login=await request(app).get('/login/').expect(200).expect('X-Robots-Tag','noindex, follow');
  assert.match(login.text,/<meta name="description" content="Sign in to your account">/);
  assert.match(login.text,/<meta name="robots" content="noindex, follow">/);
 }finally{await rm(directory,{recursive:true,force:true});}
});
