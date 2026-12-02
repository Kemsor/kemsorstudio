import {cmsText} from "./siteContent.js";
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import SiteIcon from './SiteIcon';
import { guideFlows } from './guideFlows';
import { useCms } from './CmsContent';
import { getStudioContacts } from './studioContact';
import StudioChat from './StudioChat';
import './experience-utilities.css';

export default function ExperienceTools({ page, ready }) {
  const { entries, settings } = useCms();
  const { whatsappHref } = getStudioContacts(settings);
  const dialog = useRef(null);
  const opener = useRef(null);
  const [guideTarget, setGuideTarget] = useState(null);
  const [topVisible, setTopVisible] = useState(false);
  const [chatVisible, setChatVisible] = useState(false);
  const [flow, setFlow] = useState(null);
  useEffect(() => {
    setGuideTarget(document.getElementById('footer-guide-slot'));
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
  const openGuide = event => { opener.current = event.currentTarget; setFlow(null); dialog.current.showModal(); };
  return <aside className="experience-tools" aria-label="Site tools">
    <StudioChat visible={chatVisible}/>
    <div className="experience-floating-actions">
      {whatsappHref&&<a className="experience-whatsapp" href={whatsappHref} target="_blank" rel="noopener noreferrer" aria-label="Chat with Kemsor Studios on WhatsApp" title="Chat on WhatsApp">
        <img src={`${import.meta.env.BASE_URL}assets/icons/whatsapp-floating.png`} alt="" width="96" height="64" />
      </a>}
      <button className={`experience-top experience-top-floating${topVisible ? ' is-visible' : ''}`} type="button" aria-label="Back to top" title={cmsText("ExperienceTools","11841fba5791f174","Back to top")} disabled={!topVisible} onClick={() => window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })}><SiteIcon name="arrow-up" size={20}/></button>
    </div>
    {guideTarget && createPortal(<button className="experience-guide-launch" type="button" onClick={openGuide} aria-haspopup="dialog">{cmsText("ExperienceTools","ebfff2dcbf9b60ab","Studio guide ")}<span aria-hidden="true"><SiteIcon name="arrow" size={16} /></span></button>, guideTarget)}
    <dialog ref={dialog} className="studio-guide" aria-labelledby="studio-guide-title" onClose={() => opener.current?.focus()} onClick={event => { if (event.target === event.currentTarget) dialog.current.close(); }}>
      <div className="studio-guide-head"><div><p className="page-eyebrow">{cmsText("ExperienceTools","a43e34bb10d0f9f2","KEMSOR / YOUR WAY THROUGH")}</p><h2 id="studio-guide-title">{cmsText("ExperienceTools","423f3ee7d5b9ce1f","Studio guide")}</h2></div><button type="button" autoFocus aria-label="Close studio guide" onClick={() => dialog.current.close()}>×</button></div>
      <p className="studio-guide-intro">{cmsText("ExperienceTools","e1af6478e9d083a8","What brings you here? Choose a starting point.")}</p>
      <div className="studio-guide-options">{guideFlows.map(item => <button key={item.id} type="button" aria-pressed={flow?.id === item.id} onClick={() => setFlow(item)}>{item.title}<span aria-hidden="true"><SiteIcon name="arrow" size={16} /></span></button>)}</div>
      {flow && <div className="studio-guide-answer"><p role="status">{flow.id === 'careers' && entries.some(entry => entry.type === 'career') ? 'Explore the current roles and their requirements, or discuss a production partnership with the studio.' : flow.text}</p><div>{[...flow.links, ...(settings.enquiries_enabled && ['project', 'india', 'careers'].includes(flow.id) ? [[cmsText("ExperienceTools","489d54af69627a6f","Send a studio enquiry"), '/contact/#send-enquiry']] : [])].map(([label, href]) => <a key={href} href={href} onClick={() => dialog.current.close()}>{label}<span aria-hidden="true"><SiteIcon name="arrow" size={16} /></span></a>)}</div></div>}
    </dialog>
  </aside>;
}
