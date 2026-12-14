import React from 'react';
import SiteIcon from './SiteIcon';
import './pages/produce-process.css';

export function ProduceProcessSteps({steps, columns=steps.length, showNumbers=true}) {
 return <ol className="produce-stage-list" role="list" style={{'--produce-stage-count':columns}}>
   {steps.map(([step,description],index)=>{
    const number=String(index+1).padStart(2,'0');
    return <li key={step}>
     {showNumbers && <span className="produce-stage-number" aria-hidden="true"><span>{number[0]}</span>{number.slice(1)}</span>}
     <div className="produce-stage-copy"><h3>{step}</h3><p>{description}</p></div>
    </li>;
   })}
  </ol>;
}

export default function ProduceProcess({
 title,steps,label,description,sectionNumber,className='',columns=steps.length,
 actionHref='/contact/?category=creative#project-brief',actionLabel='Contact us',
 'aria-labelledby':headingId
}){
 return <div className={`produce-stage-panel ${className}`}>
  <div className="produce-stage-heading">
   {sectionNumber&&<span className="related-showcase-count">{sectionNumber}</span>}
   {label&&<p className="produce-stage-label">{label}</p>}
   <h2 id={headingId}>{title}</h2>
   {description&&<p className="produce-stage-description">{description}</p>}
  </div>
  <ProduceProcessSteps steps={steps} columns={columns}/>
  {actionHref && <a className="produce-stage-contact" href={actionHref}>
   {actionLabel} <SiteIcon name="arrow" size={17} aria-hidden="true"/>
  </a>}
 </div>;
}
