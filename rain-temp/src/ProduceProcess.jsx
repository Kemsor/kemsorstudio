import React from 'react';
import SiteIcon from './SiteIcon';
import './pages/produce-process.css';

export default function ProduceProcess({
 title,steps,label,description,className='',columns=steps.length,
 actionHref='/contact/?category=creative#project-brief',actionLabel='Contact us',
 'aria-labelledby':headingId
}){
 return <div className={`produce-stage-panel ${className}`}>
  <div className="produce-stage-heading">
   {label&&<p className="produce-stage-label">{label}</p>}
   <h2 id={headingId}>{title}</h2>
   {description&&<p className="produce-stage-description">{description}</p>}
  </div>
  <ol className="produce-stage-list" role="list" style={{'--produce-stage-count':columns}}>
   {steps.map(([step,description],index)=><li key={step}>
    <span className="produce-stage-number" aria-hidden="true">{String(index+1).padStart(2,'0')}</span>
    <div className="produce-stage-copy"><h3>{step}</h3><p>{description}</p></div>
   </li>)}
  </ol>
  {actionHref && <a className="produce-stage-contact" href={actionHref}>
   {actionLabel} <SiteIcon name="arrow" size={17} aria-hidden="true"/>
  </a>}
 </div>;
}
