import React from 'react';
import SiteIcon from './SiteIcon';
import JourneyArtwork from './JourneyArtwork';
import './production-journey.css';

export default function ProductionJourney({ steps, exploreLabel }) {
  return <ol className="production-journey" role="list" aria-label="Production stages">
    {steps.map(([title, copy, path], index) => <li key={path} className="journey-step">
      <span className="journey-marker" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
      <div className="journey-card">
        <div className="journey-stage-art" aria-hidden="true"><JourneyArtwork stage={path}/></div>
        <h3>{title}</h3>
        <p>{copy}</p>
        <a className="journey-explore" href={`/${path}/`}>
          {exploreLabel}{title}<SiteIcon name="arrow" size={17}/>
        </a>
      </div>
    </li>)}
  </ol>;
}
