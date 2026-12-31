import React from 'react';
import { ArrowUpRight, Clapperboard, FilePenLine, MonitorPlay, Scissors, Wallet } from 'lucide-react';
import './production-journey.css';

const stages = {
  develop: { href: '/filmdesk/', Icon: FilePenLine },
  finance: { href: '/co-productions/', Icon: Wallet },
  produce: { href: '/production-services/', Icon: Clapperboard },
  'post-production': { href: '/post-production/', Icon: Scissors },
  release: { href: '/release/distribution-release-support/', Icon: MonitorPlay },
};

export default function ProductionJourney({ steps }) {
  return <ol className="production-journey" role="list" aria-label="Production stages">
    {steps.map(([title, copy, path]) => {
      const { href, Icon } = stages[path];
      return <li key={path}>
        <h3>
          <a href={href}>
            <Icon size={19} strokeWidth={1.6} aria-hidden="true"/>
            {title}
            <ArrowUpRight size={14} aria-hidden="true"/>
          </a>
        </h3>
        <p>{copy}</p>
      </li>;
    })}
  </ol>;
}
