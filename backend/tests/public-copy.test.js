import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pageRoot,publishedHero} from '../src/seo-html.js';

const shell='<div id="root"><main class="public-copy"><h1>Original</h1>\n<p>Intro</p>\n<h2>Further reading</h2></main></div>';

test('Published hero updates only the heading and introduction, escaping CMS text',()=>{
 const updated=publishedHero(shell,{title:'A & B',description:'<script>alert(1)</script> $&'});
 assert.equal(updated,'<div id="root"><main class="public-copy"><h1>A &amp; B</h1>\n<p>&lt;script&gt;alert(1)&lt;/script&gt; $&amp;</p>\n<h2>Further reading</h2></main></div>');
 assert.equal(publishedHero(shell,{image:'/media/3'}),shell);
});

test('Detail routes replace listing content in both current and legacy builds',()=>{
 for(const root of [shell,'<div id="root"></div>']){
  const html='<body>'+root+'<script src="/app.js"></script></body>';
  assert.equal(html.replace(pageRoot,'RECORD'),'<body>RECORD<script src="/app.js"></script></body>');
 }
});

test('Shooting page schema and public HTML follow edited and disabled FAQs',async()=>{
 const {publishedQuestions}=await import('../src/seo-html.js');
 const {shootingFaqs}=await import('../../shared/shooting-faqs.js');
 const {pageSeo}=await import('../../rain-temp/src/seo.js');
 const markup='<section id="questions"><h2>Questions.</h2><p>Old</p></section>';
 const schema=faqs=>pageSeo('shooting-on-location',{faqs}).schema['@graph'].find(item=>item['@type']==='FAQPage');
 assert.equal(shootingFaqs().length,6);
 const legacy=shootingFaqs(null,{'3119d575dade4f02':'New question?'});
 assert.equal(schema(legacy).mainEntity[0].name,'New question?');
 const edited=shootingFaqs({items:[['Where?','Hills & <lake>']]});
 assert.equal(schema(edited).mainEntity[0].acceptedAnswer.text,'Hills & <lake>');
 assert.equal(publishedQuestions(markup,edited),'<section id="questions"><h2>Questions.</h2><p>Where?</p><p>Hills &amp; &lt;lake&gt;</p></section>');
 const disabled=shootingFaqs({items:[]});
 assert.equal(schema(disabled),undefined);
 assert.equal(publishedQuestions(markup,disabled),'');
});
