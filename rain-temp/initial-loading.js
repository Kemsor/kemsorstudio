const loadingStyles=`
.public-copy{margin:auto;max-width:72ch;padding:2rem 1.25rem;font:18px/1.6 system-ui,sans-serif;background:white;color:#201c17;overflow-wrap:anywhere}
.public-copy :is(h1,h2,h3,p){margin:1em 0;line-height:1.4}
.public-copy a{color:#624017;text-decoration:underline}
@media(scripting:none){body:has(.public-copy, #root>main) #initial-page-loading{display:none}}

.opening-loader{position:fixed;inset:0;z-index:10000;display:grid;place-items:center;padding:24px;background:#171109;color:#f8efdd;font:16px/1.5 system-ui,sans-serif;text-align:center}
.opening-loader strong{display:block;color:#edc37e;font:clamp(30px,7vw,56px)/1.15 Georgia,serif;letter-spacing:.14em}
.opening-loader progress{display:block;width:min(180px,65vw);height:5px;margin:20px auto 0;accent-color:#edc37e}
.opening-loader a{display:block;margin-top:16px;color:inherit;visibility:hidden;animation:opening-retry 0s 10s forwards}
@keyframes opening-retry{to{visibility:visible}}
`;

export function initialLoadingScreen(){
 return {
  name:'kemsor-initial-loading-screen',
  transformIndexHtml(html){
   if(!/<body\b[^>]*\bdata-page=/.test(html)||!html.includes('<div id="root"></div>'))return html;
   return {html,tags:[
    {tag:'style',children:loadingStyles,injectTo:'head'},
    {tag:'div',attrs:{id:'initial-page-loading',class:'opening-loader'},children:`<div>
     <strong>KEMSOR</strong>
     <p role="status">Preparing your page…</p>
     <progress aria-label="Loading page"></progress>
     <a href="">Reload page</a>
     <noscript><p>Enable JavaScript to open KEMSOR Studios.</p></noscript>
    </div>`,injectTo:'body-prepend'},
   ]};
  },
 };
}
