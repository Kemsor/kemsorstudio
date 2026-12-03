import React from 'react';
import StudioImage from './StudioImage';
import './principle-steps.css';

const defaultImages = ['studio-interview.webp', 'finance.webp', 'post.webp', 'valley.webp']
  .map(file => `/assets/designer-services/${file}`);

export default function PrincipleSteps({ items, showImages = true, as: List = 'ul' }) {
  return <List className="principle-timeline" role="list">
    {items.map(([title, copy], index) => <li className="principle-timeline-step" key={title}>
      <div className={showImages ? "principle-timeline-card" : "principle-timeline-card principle-timeline-text"}>
        <div>
          <h3>{title}</h3>
          <p>{copy}</p>
        </div>
        {showImages && <StudioImage mediaSlot="PrincipleSteps-1" src={defaultImages[index]} alt=""
          loading="lazy" decoding="async" sizes="(max-width: 640px) 72px, 104px"/>}
      </div>
    </li>)}
  </List>;
}
