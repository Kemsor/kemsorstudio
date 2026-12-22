import {ArrowDownRight} from 'lucide-react';
import React from 'react';
import StudioImage from './StudioImage';
import './production-formats-rail.css';

export default function ProductionFormatsRail({ formats }) {
  return <div className="format-frames">
    {formats.map(({id, title, description, still}, index) => <article key={id}>
      <a href={`#${id}`} className="format-link">
        <div className="format-frame">
          <div className="format-still">
            <StudioImage mediaSlot={`ProductionFormatsRail-${id}`} src={`/assets/stills/${still}-960.webp`}
              alt="" loading="lazy" sizes="auto, (max-width: 600px) 90vw, (max-width: 1100px) 45vw, 320px" width="960" height="540"/>
            <span aria-hidden="true">0{index + 1}</span>
          </div>
          <h3>{title}<ArrowDownRight size={20} aria-hidden="true"/></h3>
        </div>
        <p>{description}</p>
      </a>
    </article>)}
  </div>;
}
