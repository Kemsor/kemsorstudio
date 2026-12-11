import { useEffect } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import './smooth-scroll.css';

// Smooth wheel input on desktop while keeping the actual document scroll position.
// Native touch, keyboard, nested panels and reduced-motion scrolling are preserved.
export function useSmoothScroll(disabled) {
  useEffect(() => {
    const pointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const main = document.getElementById('main');
    const root = document.scrollingElement;
    let cleanup;
    let short;
    const connect = () => {
      if (!root || !main) return;
      // A long footer does not make a short page a good candidate for inertia.
      // Ignore the header's reserved space so header size changes do not flip the mode.
      const content = main.scrollHeight - (parseFloat(getComputedStyle(main).paddingTop) || 0);
      const threshold = root.clientHeight * (short === false ? 0.9 : 1);
      const nextShort = Math.min(content, root.scrollHeight - root.clientHeight) < threshold;
      if (nextShort !== short) {
        short = nextShort;
        document.documentElement.toggleAttribute('data-short-page', short);
        window.dispatchEvent(new Event('kemsor:scroll-mode'));
      }
      if (disabled || !pointer.matches || short) {
        cleanup?.();
        cleanup = undefined;
        return;
      }
      if (cleanup) return;
      const lenis = new Lenis({
        autoRaf: true,
        lerp: 0.085,
        wheelMultiplier: 0.8,
        smoothWheel: true,
        syncTouch: false,
        anchors: true,
        prevent: node => node.matches?.('dialog, textarea, select, .creative-nav, .creative-dropdown, [data-lenis-prevent]'),
      });
      // Pinned visuals use the same scroll frame rather than trailing the
      // document by another animation frame.
      const syncVisuals = () => window.dispatchEvent(new Event('kemsor:smooth-scroll'));
      lenis.on('scroll', syncVisuals);
      // Existing drawers and dialogs lock body scrolling. Stop inertia immediately
      // when they open so the background cannot continue drifting underneath.
      const syncLock = () => {
        const locked = document.body.style.overflow === 'hidden' || Boolean(document.querySelector('dialog[open]'));
        if (locked && !lenis.isStopped) lenis.stop();
        else if (!locked && lenis.isStopped) lenis.start();
      };
      const observer = new MutationObserver(syncLock);
      observer.observe(document.body, { attributes: true, attributeFilter: ['style'] });
      observer.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['open'] });
      syncLock();
      cleanup = () => { observer.disconnect(); lenis.off('scroll', syncVisuals); lenis.destroy(); };
    };
    // CMS content, images and disclosures can change how far the page scrolls.
    const dimensions = new ResizeObserver(connect);
    dimensions.observe(document.body);
    if (main) dimensions.observe(main);
    connect();
    window.addEventListener('resize', connect);
    pointer.addEventListener('change', connect);
    return () => {
      dimensions.disconnect();
      window.removeEventListener('resize', connect);
      pointer.removeEventListener('change', connect);
      cleanup?.();
      document.documentElement.removeAttribute('data-short-page');
    };
  }, [disabled]);
}
