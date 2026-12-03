import React, { useId } from 'react';
import SiteIcon from './SiteIcon';
import './process-roadmap.css';

export default function ProcessRoadmap({ steps, icons, showNumbers = false }) {
  const id = useId();
  const gradientId = `${id}-gradient`;
  const trackId = `${id}-track`;
  const rowCount = Math.ceil(steps.length / 2);
  const rows = Array.from({ length: rowCount }, (_, index) => index);
  const rowSpacing = 100 / (rowCount - 1);

  return (
    <div className={showNumbers ? "process-roadmap process-roadmap-numbered" : "process-roadmap"} style={{
      '--roadmap-rows': rowCount,
      '--roadmap-path-height': `${100 * (rowCount - 1) / rowCount}%`,
    }}>
      <svg className="process-roadmap-path" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop stopColor="#8b542a"/>
            <stop offset=".55" stopColor="#d5a650"/>
            <stop offset="1" stopColor="#a76b37"/>
          </linearGradient>
          <mask id={trackId} x="0" y="-4%" width="100%" height="108%">
            {rows.map(row => {
              const y = `${row * rowSpacing}%`;
              const turnsRight = row % 2 === 0;
              const lastRow = row === rowCount - 1;
              const turnX = turnsRight ? '80%' : '20%';
              const singleStop = lastRow && steps.length % 2 === 1;

              return <React.Fragment key={row}>
                <line x1={row > 0 && (turnsRight || !lastRow) ? '20%' : singleStop ? '75%' : '25%'} y1={y}
                  x2={lastRow && turnsRight ? (singleStop ? '25%' : '75%') : '80%'} y2={y}/>
                {!lastRow && <svg x={turnX} y={y} width="100%" height={`${rowSpacing}%`}
                  viewBox="0 0 100 200" preserveAspectRatio="xMinYMid meet" overflow="visible">
                  <path d={turnsRight ? 'M0 0 A100 100 0 0 1 0 200' : 'M0 0 A100 100 0 0 0 0 200'}/>
                </svg>}
              </React.Fragment>;
            })}
          </mask>
        </defs>
        <rect y="-3" width="100%" height="100%" fill={`url(#${gradientId})`} mask={`url(#${trackId})`} className="process-roadmap-color"/>
      </svg>
      <ol className="process-roadmap-steps" role="list">
        {steps.map(([title, copy], index) => {
          const row = Math.floor(index / 2);
          const column = row % 2 === 0 ? index % 2 + 1 : 2 - index % 2;

          return <li key={title} style={{'--roadmap-row': row + 1, '--roadmap-column': column}}>
            <span className="process-roadmap-stop" aria-hidden="true">
              {!showNumbers && <SiteIcon name={icons[index]} size={20}/>}
            </span>
            {showNumbers && <span className="process-roadmap-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>}
            <div className="process-roadmap-copy">
              <h3>{title}</h3>
              <p>{copy}</p>
            </div>
          </li>;
        })}
      </ol>
    </div>
  );
}
