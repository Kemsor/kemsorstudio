import React from 'react';
import {breadcrumbLabel, breadcrumbParents, breadcrumbAncestors} from './pageInfo';

export default function PageBreadcrumbs({page, label=breadcrumbLabel(page), parentPage=breadcrumbParents[page]}) {
 if (!label) return null;
 return <div className="page-breadcrumb-row">
  <nav className="site-breadcrumb" aria-label="Breadcrumb">
   <a href="/">Kemsor Studios</a>
   {breadcrumbAncestors(parentPage).map(([name,href]) => <React.Fragment key={href}>
    <span aria-hidden="true">/</span>
    <a href={href}>{name}</a>
   </React.Fragment>)}
   <span aria-hidden="true">/</span>
   <span aria-current="page">{label}</span>
  </nav>
 </div>;
}
