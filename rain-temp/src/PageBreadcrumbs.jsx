import React from 'react';
import {pageInfo,pageHref,breadcrumbParents} from './pageInfo';

export default function PageBreadcrumbs({page,label=pageInfo[page]?.label,parentPage=breadcrumbParents[page],children}){
 if(!children&&!label)return null;
 return <div className="page-breadcrumb-row">
  {children || <nav className="site-breadcrumb" aria-label="Breadcrumb">
   <a href="/">Kemsor Studios</a>
   <span aria-hidden="true">/</span>
   {parentPage&&<>
    <a href={pageHref(parentPage)}>{pageInfo[parentPage].label}</a>
    <span aria-hidden="true">/</span>
   </>}
   <span aria-current="page">{label}</span>
  </nav>}
 </div>;
}
