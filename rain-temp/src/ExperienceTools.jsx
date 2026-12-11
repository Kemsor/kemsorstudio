import {cmsText} from "./siteContent.js";
import React, { useEffect, useState } from 'react';
import SiteIcon from './SiteIcon';
import { useCms } from './CmsContent';
import { getStudioContacts } from './studioContact';
import StudioChat from './StudioChat';
import './experience-utilities.css';

export default function ExperienceTools({ page, ready }) {
  const { settings } = useCms();
  const { whatsappHref } = getStudioContacts(settings);
  const [topVisible, setTopVisible] = useState(false);
  const [chatVisible, setChatVisible] = useState(false);
  useEffect(() => {
    const main = document.getElementById('main');
    let frame;
    const update = () => {
      frame = null;
      // Fixed thresholds avoid mobile toolbar resizing and content-dependent flicker.
      // Once shown, keep the control available until the visitor is near the top.
      const position=Math.max(0,window.scrollY);
      setTopVisible(visible=>visible?position>80:position>320);
      const hero = main?.querySelector('.immersive-opening, .inner-page-banner, .inner-hero, .page-hero');
      setChatVisible(ready && (hero ? hero.getBoundingClientRect().bottom <= 0 : position > 320));
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    const layout = new ResizeObserver(schedule);
    if (main) layout.observe(main);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      layout.disconnect();
    };
  }, [page, ready]);
  return <aside className="experience-tools" aria-label="Site tools">
    <StudioChat visible={chatVisible}/>
    <div className="experience-floating-actions">
      {whatsappHref&&<a className="experience-whatsapp" href={whatsappHref} target="_blank" rel="noopener noreferrer" aria-label="Chat with Kemsor Studios on WhatsApp" title="Chat on WhatsApp">
        <img src={`${import.meta.env.BASE_URL}assets/icons/whatsapp-floating.webp`} alt="" width="96" height="64" />
      </a>}
      <button className={`experience-top experience-top-floating${topVisible ? ' is-visible' : ''}`} type="button" aria-label="Back to top" title={cmsText("ExperienceTools","11841fba5791f174","Back to top")} disabled={!topVisible} onClick={() => window.scrollTo({ top: 0, behavior: document.documentElement.hasAttribute('data-short-page') || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })}><SiteIcon name="arrow-up" size={20}/></button>
    </div>
  </aside>;
}
