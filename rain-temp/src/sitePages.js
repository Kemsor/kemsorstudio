import {navigation} from './navigation.js';
import { pageInfo, pageHref } from './pageInfo.js';
import { noIndexPages } from './seo.js';

// The HTML directory and search-engine sitemap share the canonical page metadata.
export const sitePages = [...new Map(Object.entries(pageInfo).filter(([key]) => key !== 'news' && key !== 'team').map(([key, info]) => [pageHref(key), {
 key, label: info.label, href: pageHref(key), indexable: !noIndexPages.has(key),
}])).values()];

const menuLinks = item => [
 ...(item.href||item.overview ? [{label:item.label,href:item.href||item.overview}] : []),
 ...(item.groups||[]).flatMap(group=>group.links),
];
const menuPaths=new Set(navigation.flatMap(menuLinks).map(link=>link.href));
export const sitemapPages=sitePages.filter(page=>page.indexable && menuPaths.has(page.href));
export const sitemapGroups=[
 ['About Kemsor',['home','studio']],
 ['What We Do',['work']],
 ['Productions & opportunities',['india','productions','talent','newsroom']],
].map(([title,ids])=>({title,pages:navigation.filter(item=>ids.includes(item.id)).flatMap(menuLinks).map(link=>({...link,key:link.href}))}));
