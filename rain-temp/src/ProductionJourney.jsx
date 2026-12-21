import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import JourneyArtwork from './JourneyArtwork';
import './production-journey.css';

const destinations = {
  develop: '/how-we-work/',
  finance: '/co-productions/#decisions',
  produce: '/production-services/',
  'post-production': '/post-production/',
  release: '/release/distribution-release-support/',
};

export default function ProductionJourney({ steps }) {
  return <ol className="production-journey" role="list" aria-label="Production stages">
    {steps.map(([title, copy, path], index) => <li key={path} className="journey-step">
      <span className="journey-marker" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
      <div className="journey-card">
        <div className="journey-stage-art" aria-hidden="true"><JourneyArtwork stage={path}/></div>
        <div className="journey-copy">
          <h3>{title}</h3>
          <p>{copy}</p>
          <a className="journey-link" href={destinations[path]} aria-label={`View ${title}`}>View <ArrowUpRight size={16} aria-hidden="true"/></a>
        </div>
      </div>
    </li>)}
  </ol>;
}
