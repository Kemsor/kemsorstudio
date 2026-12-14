import {noIndexPages} from './seo.js';

const measurementId='G-5EWX7JBWMV';
const containerId='GTM-WW2DGZKX';
const disableKey='ga-disable-'+measurementId;
let loaded=false;

export function setAnalyticsConsent(allowed){
 if(!['kemsorstudio.com','www.kemsorstudio.com'].includes(location.hostname))return;
 if(noIndexPages.has(document.body.dataset.page)||/^(?:\/admin|\/api)(?:\/|$)/.test(location.pathname))return;
 const enabled=allowed===true;
 window[disableKey]=!enabled;
 if(!loaded&&!enabled)return;
 const layer=window.dataLayer=window.dataLayer||[];
 function gtag(){layer.push(arguments);}
 window.gtag ||= gtag;
 const consent={analytics_storage:enabled?'granted':'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'};
 if(loaded){
  gtag('consent','update',consent);
  if(!enabled){
   for(const name of ['_ga','_ga_'+measurementId.slice(2)]){
    for(const domain of ['','; Domain=kemsorstudio.com'])document.cookie=name+'=; Max-Age=0; Path=/'+domain;
   }
  }
  return;
 }
 // The published container owns the GA4 configuration and its page_view.
 gtag('consent','default',consent);
 gtag('js',new Date());
 layer.push({'gtm.start':Date.now(),event:'gtm.js'});
 const tag=document.createElement('script');
 tag.async=true;
 tag.src='https://www.googletagmanager.com/gtm.js?id='+containerId;
 loaded=true;
 document.head.appendChild(tag);
}
