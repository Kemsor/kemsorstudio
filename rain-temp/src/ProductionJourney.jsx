import React from 'react';
import {CTA} from './PageUI';
import JourneyArtwork from './JourneyArtwork';
import './production-journey.css';

export default function ProductionJourney({ steps }) {
  return <ol className="production-journey" role="list" aria-label="Production stages">
    {steps.map(([title, copy, path], index) => <li key={path} className="journey-step">
      <span className="journey-marker" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
      <div className="journey-card">
        <div className="journey-stage-art" aria-hidden="true"><JourneyArtwork stage={path}/></div>
        <div className="journey-copy">
          <h3>{title}</h3>
          <p>{copy}</p>
          <CTA href={`/${path}/`} aria-label={`View ${title}`}>View</CTA>
        </div>
      </div>
    </li>)}
  </ol>;
}
