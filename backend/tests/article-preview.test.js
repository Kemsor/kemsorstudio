import test from 'node:test';
import assert from 'node:assert/strict';
import {articleUrl,publicAddress,readMetadata,articlePreview} from '../src/article-preview.js';

test('Article previews prefer Open Graph, decode entities and resolve relative images',()=>{
 const url=articleUrl('https://www.example.org/story/a#read');
 const meta=readMetadata(`<meta name="description" content="Fallback"><meta content="One &amp; two" property="og:description">
 <meta property="og:image" content="../photo.jpg"><meta property="og:site_name" content="Local Paper">`,url);
 assert.deepEqual(meta,{publisher:'Local Paper',summary:'One & two',image:'../photo.jpg'});
 assert.equal(articleUrl(meta.image,url).href,'https://www.example.org/photo.jpg');
 assert.deepEqual(readMetadata('<meta name="description" content="Fallback">',url),{publisher:'example.org',summary:'Fallback',image:undefined});
});
test('Article previews reject local addresses and unsupported URLs',async()=>{
 for(const url of ['file:///etc/test','https://[::1]','http://example.org','https://example.org:8080','https://name@example.org'])assert.throws(()=>articleUrl(url));
 for(const ip of ['127.0.0.1','192.168.1.10','169.254.169.254','10.1.2.3','172.16.1.1','0.0.0.0','::1'])assert.equal(publicAddress(ip),false);
 await assert.rejects(articlePreview(articleUrl('https://2130706433')),/Non-public/);
});
