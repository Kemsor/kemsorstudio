import React, { useEffect, useState } from 'react';
import './loading.css';

export function TaskLoader({ progress = 0, label = 'Preparing the next frame', overlay = false }) {
  const value = Math.max(0, Math.min(100, Math.round(progress)));
  return <div className={`task-loader${overlay ? ' task-loader-overlay' : ''}`} role="status">
    <div className="task-loader-copy"><span>{label}</span><strong aria-hidden="true">{String(value).padStart(2, '0')}<small>%</small></strong></div>
    <div className="loading-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}><span style={{ width: `${value}%` }} /></div>
    <span className="sr-only">{label}: {value} percent.</span>
  </div>;
}

export function useInitialPageLoading(ready, enabled) {
  const [opening, setOpening] = useState(enabled);
  useEffect(() => {
    if (!opening || !ready) return;
    let cancelled = false;
    const finish = () => {
      if (!cancelled) setOpening(false);
    };
    // Budget includes navigation so a slow request or broken image cannot hold the page open.
    const responseStart = performance.getEntriesByType('navigation')[0]?.responseStart || 0;
    const timer = setTimeout(finish, Math.max(0, responseStart + 7000 - performance.now()));
    const frame = requestAnimationFrame(() => {
      const visibleImages = [...document.querySelectorAll('#top img')].filter(image => {
        if (!image.currentSrc && !image.getAttribute('src') && !image.getAttribute('srcset')) return false;
        const {top, right, bottom, left, width, height} = image.getBoundingClientRect();
        return width > 0 && height > 0 && bottom > 0 && right > 0 && top < window.innerHeight && left < window.innerWidth;
      });
      const decoded = visibleImages.map(image => {
        if (image.loading === 'lazy') image.loading = 'eager';
        return image.decode();
      });
      Promise.allSettled([document.fonts.ready, ...decoded]).then(finish);
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [opening, ready]);
  useEffect(() => {
    if (!opening) document.getElementById('initial-page-loading')?.remove();
  }, [opening]);
  return opening;
}

// Percentage of the short buffer needed for playback, rather than the whole film.
export function useMediaProgress(media, active) {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const node = media.current;
    if (!active || !node) { setProgress(0); return; }
    const update = () => {
      const target = Math.min(3, Number.isFinite(node.duration) ? node.duration - node.currentTime : 3);
      let ahead = 0;
      for (let index = 0; index < node.buffered.length; index++) {
        if (node.buffered.start(index) <= node.currentTime + .1 && node.buffered.end(index) >= node.currentTime) ahead = node.buffered.end(index) - node.currentTime;
      }
      setProgress(node.readyState >= 3 ? 100 : Math.min(99, Math.round(ahead / Math.max(.1, target) * 100)));
    };
    const events = ['progress', 'loadedmetadata', 'loadeddata', 'canplay', 'waiting', 'stalled', 'playing'];
    events.forEach(event => node.addEventListener(event, update));
    update();
    return () => events.forEach(event => node.removeEventListener(event, update));
  }, [media, active]);
  return progress;
}
