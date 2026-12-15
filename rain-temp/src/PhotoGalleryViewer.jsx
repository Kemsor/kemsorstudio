import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import SiteIcon from './SiteIcon';
import './production-gallery.css';

export default function PhotoGalleryViewer({images, active, onSelect, label, zoomable = false, fullScreen = false}) {
  const dialog = useRef(null);
  const viewport = useRef(null);
  const drag = useRef(null);
  const [zoomed, setZoomed] = useState(false);
  const open = active !== null;
  const photo = images[active];

  useEffect(() => {
    if (!open) return;
    const element = dialog.current;
    const trigger = document.activeElement;
    const overflow = document.body.style.overflow;
    element.showModal();
    document.body.style.overflow = 'hidden';
    // The dialog itself cannot enter native fullscreen. Its viewer can.
    const viewer = element.querySelector('.production-gallery-viewer');
    const exitViewer = () => {
      if (!document.fullscreenElement && element.open) element.close();
    };
    if (fullScreen && document.fullscreenEnabled && !document.fullscreenElement) {
      viewer.addEventListener('fullscreenchange', exitViewer);
      viewer.requestFullscreen().catch(() => {
        // Keep the viewport-sized dialog when the browser denies fullscreen.
      });
    }
    return () => {
      viewer.removeEventListener('fullscreenchange', exitViewer);
      if (document.fullscreenElement === viewer) document.exitFullscreen().catch(() => {});
      if (element.open) element.close();
      document.body.style.overflow = overflow;
      trigger?.focus({preventScroll: true});
    };
  }, [open, fullScreen]);

  useLayoutEffect(() => {
    const panel = viewport.current;
    if (!panel) return;
    panel.scrollLeft = zoomed ? (panel.scrollWidth - panel.clientWidth) / 2 : 0;
    panel.scrollTop = zoomed ? (panel.scrollHeight - panel.clientHeight) / 2 : 0;
  }, [active, zoomed]);

  const close = () => {
    setZoomed(false);
    onSelect(null);
  };

  const step = direction => {
    setZoomed(false);
    onSelect((active + direction + images.length) % images.length);
  };

  const handleKeys = event => {
    if (zoomed && viewport.current?.contains(event.target)) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      step(event.key === 'ArrowLeft' ? -1 : 1);
    }
  };

  const startDrag = event => {
    if (!zoomed || event.pointerType !== 'mouse' || event.button !== 0) return;
    const panel = event.currentTarget;
    panel.setPointerCapture(event.pointerId);
    drag.current = {
      x: event.clientX + panel.scrollLeft,
      y: event.clientY + panel.scrollTop,
    };
  };

  const dragPhoto = event => {
    if (!drag.current) return;
    event.currentTarget.scrollLeft = drag.current.x - event.clientX;
    event.currentTarget.scrollTop = drag.current.y - event.clientY;
  };

  return <dialog ref={dialog} className={`production-gallery-dialog${zoomable ? ' gallery-zoomable' : ''}`}
    data-fullscreen={fullScreen || undefined} aria-label={label} onClose={close} onKeyDown={handleKeys} onClick={event => {
      if (event.target === event.currentTarget) close();
    }}>
    <div className="production-gallery-viewer">
      <button type="button" className="gallery-close" onClick={close} autoFocus>Close ×</button>
      {photo && <>
        {zoomable ? <div className="gallery-zoom-viewport" ref={viewport} data-zoomed={zoomed}
          role="region" aria-label="Photo preview" tabIndex={zoomed ? 0 : undefined}
          onPointerDown={startDrag} onPointerMove={dragPhoto} onLostPointerCapture={() => {drag.current = null;}}>
          <div className="gallery-zoom-frame"><img src={photo.src} alt={photo.alt}/></div>
        </div> : <figure>
          <img src={photo.src} alt={photo.alt}/>
          {photo.caption && <figcaption>{photo.caption}</figcaption>}
        </figure>}
        <div className="gallery-controls">
          {images.length>1&&<button type="button" onClick={() => step(-1)} aria-label="Previous gallery image">
            {zoomable ? <SiteIcon name="arrow-left" size={19}/> : '← Previous'}
          </button>}
          {zoomable && <button type="button" className="gallery-zoom-control" onClick={() => setZoomed(value => !value)}>
            <SiteIcon name={zoomed ? 'minus' : 'plus'} size={18}/>{zoomed ? 'Zoom out' : 'Zoom in'}
          </button>}
          {images.length>1&&<span role="status" aria-live="polite">{active + 1} / {images.length}</span>}
          {images.length>1&&<button type="button" onClick={() => step(1)} aria-label="Next gallery image">
            {zoomable ? <SiteIcon name="arrow" size={19}/> : 'Next →'}
          </button>}
        </div>
      </>}
    </div>
  </dialog>;
}
