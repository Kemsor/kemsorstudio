import React from 'react';
import StudioImage from './StudioImage';
import './principle-steps.css';

const images = ['studio-interview.webp', 'finance.webp', 'post.webp', 'valley.webp'];

export default function PrincipleSteps({ items }) {
  return <ul className="principle-timeline" role="list">
    {items.map(([title, copy], index) => <li className="principle-timeline-step" key={title}>
      <div className="principle-timeline-card">
        <div>
          <h3>{title}</h3>
          <p>{copy}</p>
        </div>
        <StudioImage mediaSlot="PrincipleSteps-1" src={`/assets/designer-services/${images[index]}`} alt=""
          loading="lazy" decoding="async" sizes="(max-width: 640px) 72px, 104px"/>
      </div>
    </li>)}
  </ul>;
}
