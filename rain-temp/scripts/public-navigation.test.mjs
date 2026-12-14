import assert from 'node:assert/strict';
import {test} from 'node:test';
import {applyNavigation} from '../src/siteContent.js';
import {pageSeo} from '../src/seo.js';

test('CMS menu links retain names and use the dedicated Post-Production page',()=>{
 const [item]=applyNavigation([{label:'Post-Production',href:'/capabilities/#capability-post'}],'header',{'header.0.label':'  '});
 assert.equal(item.href,'/post-production/');
 assert.equal(item.label,'Post-Production');
});

test('Breadcrumb parents respect the deployment path',()=>{
 for(const [key,path] of [['shooting-on-location','produce'],['press-reviews','news'],['internships','careers']]){
  const {schema,canonical}=pageSeo(key,{origin:'https://example.org',base:'/demo/'});
  const trail=schema['@graph'].find(item=>item['@type']==='BreadcrumbList').itemListElement;
  assert.deepEqual(trail.map(entry=>entry.item),['https://example.org/demo/',`https://example.org/demo/${path}/`,canonical]);
 }
});
