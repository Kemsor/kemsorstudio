import React from 'react';
import {prerenderToNodeStream} from 'react-dom/static';
import {routes} from './routes';
import {CookieConsentProvider} from './CookieConsent';
import {TextMotionProvider} from './TextMotion';
import ContactPage from './pages/ContactPage';
import {sitePages} from './sitePages';

for(const {key,href,indexable} of sitePages){
 if(!indexable)continue;
 // This process renders anonymous routes serially, without a browser or member session.
 globalThis.location=new URL(href,'https://kemsorstudio.com');
 globalThis.document={body:{dataset:{page:key}}};
 const Page=key==='contact'?ContactPage:routes[key];
 try{
  const {prelude}=await prerenderToNodeStream(
   <CookieConsentProvider><TextMotionProvider disabled><Page paused reduced/></TextMotionProvider></CookieConsentProvider>,
   {onError(error){console.error(key,error.message);process.exitCode=1;}}
  );
  let html='';
  prelude.setEncoding('utf8');
  for await(const chunk of prelude)html+=chunk;
  process.send({key,html});
 }catch(error){console.error(key,error.stack.split('\n').slice(0,3).join(' '));process.exitCode=1;}
}
