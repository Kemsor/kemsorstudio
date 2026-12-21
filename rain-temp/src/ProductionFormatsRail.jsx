import React from 'react';
import StudioImage from './StudioImage';
import './production-formats-rail.css';

export default function ProductionFormatsRail({ formats }) {
  return <div className="format-frames">
    {formats.map(([id, title, text, image], index) => <article key={id} id={id}>
      <div className="format-frame">
        <div className="format-still">
          <StudioImage mediaSlot={`ProductionFormatsRail-${id}`} src={`/assets/stills/${image}-960.webp`}
            alt="" loading="lazy" sizes="auto, (max-width: 600px) 90vw, (max-width: 1100px) 45vw, 320px" width="960" height="540"/>
          <span aria-hidden="true">0{index + 1}</span>
        </div>
        <h3>{title}</h3>
      </div>
      <p>{text}</p>
    </article>)}
  </div>;
}
