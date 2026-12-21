import {getSiteModule} from './siteContent';
import {applyNavigation,cmsText} from './siteContent';
import StudioImage from './StudioImage';
import AccountDropdown from './AccountDropdown';
import SiteIcon from './SiteIcon';
import React, { useEffect, useRef, useState } from 'react';
import {createPortal} from 'react-dom';
import { headerMenu, headerCta } from './menu-catalogue';
import './header.css';
import {createHeaderScroll} from './header-scroll';
import {useMember} from './MemberSession';

const drawerQuery = '(max-width: 1100px)';

function RollingLabel({ children }) {
  return <span className="creative-nav-roll"><span className="creative-nav-roll-track"><span>{children}</span><span aria-hidden="true">{children}</span></span></span>;
}

export default function Header({ page = 'home' } = {}) {
  const {user,loading}=useMember();
  const [drawerMode, setDrawerMode] = useState(() => typeof window !== 'undefined' && window.matchMedia(drawerQuery).matches);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerHost,setDrawerHost]=useState(null);
  useEffect(()=>setDrawerHost(document.getElementById('top')),[]);
  const [accountOpen,setAccountOpen]=useState(false);
  const [activePanel, setActivePanel] = useState(null);

  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(() => typeof window !== 'undefined' && window.scrollY >= 48);
  useEffect(()=>{
    let frame;
    const scrollRange=()=>Math.max(0,document.documentElement.scrollHeight-window.innerHeight);
    const measureScroll=()=>Math.max(0,Math.min(window.scrollY,scrollRange()));
    const decide=createHeaderScroll(measureScroll());
    setHidden(false);
    const update=()=>{
      frame=null;
      const blocked=page==='profile'||document.documentElement.hasAttribute('data-short-page')||scrollRange()<window.innerHeight||drawerOpen||(!drawerMode&&Boolean(activePanel))||accountOpen||(headerRef.current?.contains(document.activeElement)&&document.activeElement?.matches(':focus-visible'));
      setHidden(decide(measureScroll(),performance.now(),blocked));
    };
    const scroll=()=>{if(!frame)frame=requestAnimationFrame(update)};
    window.addEventListener('scroll',scroll,{passive:true});
    window.addEventListener('kemsor:scroll-mode',scroll);
    return()=>{window.removeEventListener('scroll',scroll);window.removeEventListener('kemsor:scroll-mode',scroll);cancelAnimationFrame(frame)};
  },[page,drawerMode,drawerOpen,activePanel,accountOpen]);
  const [currentHash, setCurrentHash] = useState(() => typeof window !== 'undefined' ? window.location?.hash || '' : '');
  const headerRef = useRef(null);
  const navRef = useRef(null);
  const drawerBodyRef = useRef(null);
  useEffect(()=>{
    const header=headerRef.current;
    if(!header)return;
    const surface=header.querySelector('.creative-header-inner');
    // Layout geometry stays stable while the header transforms offscreen.
    const update=()=>document.documentElement.style.setProperty('--inner-nav-bottom',`${Math.max(0,header.offsetTop+(surface?.offsetTop||0)+(surface||header).offsetHeight)}px`);
    const observer=new ResizeObserver(update);
    observer.observe(header);
    if(surface)observer.observe(surface);
    update();
    window.addEventListener('resize',update);
    return()=>{observer.disconnect();window.removeEventListener('resize',update);document.documentElement.style.removeProperty('--inner-nav-bottom');};
  },[]);

  const toggleRef = useRef(null);
  const closeRef = useRef(null);
  const triggerRefs = useRef({});
  const hoverTimer = useRef(null);
  useEffect(() => {
    let frame = 0;
    let compact = window.scrollY >= 48;
    // Separate entry and exit points prevent trackpad inertia and small scroll
    // corrections from reversing the header transition around a single pixel.
    const update = () => {
      frame = 0;
      const current = Math.max(0, window.scrollY);
      const next = !document.documentElement.hasAttribute('data-short-page') && (compact ? current > 12 : current >= 48);
      if (next !== compact) {
        compact = next;
        setScrolled(next);
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('kemsor:scroll-mode', onScroll);
    onScroll();
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('kemsor:scroll-mode', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  let currentItem = { 'documentaries':'work', 'series-ott':'work', 'short-films':'work', 'feature-films':'work', 'shoot-in-uttarakhand':'india', 'production-services':'work', 'co-productions':'work', 'post-production':'work','artist-digital-media-studio':'work', release:'work', 'distribution-release':'work', 'festival-awards':'work', 'talent-hunt':'talent',join:'talent',login:'talent',profile:'talent','script-to-production':'script-tool', about: 'studio', 'how-we-work':'studio', careers: 'studio', 'shooting-on-location': 'work', 'set-production-design': 'work', 'locations-logistics': 'work', 'crew-equipment': 'work', 'story-script': 'work', 'packaging-talent': 'work', 'budgeting-scheduling': 'work', develop: 'work', finance: 'work', 'co-production': 'work', 'finance-structuring': 'work', 'international-co-productions': 'work', 'what-we-make': 'work', casting: 'work', 'line-production': 'work', produce: 'work', services: 'work', 'person-detail':'productions','production-detail':'productions', productions: 'productions', news: 'newsroom', 'news-article':'newsroom', blog: 'blog', contact: 'project' }[page];
  if (page === 'services' && currentHash === '#india-production-services') currentItem = 'india';
  if (page === 'services' && currentHash === '#production-process') currentItem = 'studio';
  if (page === 'contact' && ['#filmmakers', '#studios', '#co-producers', '#international-productions'].includes(currentHash)) currentItem = 'partners';
  const navigationItems = applyNavigation(headerMenu);
  const navSettings=getSiteModule('navigation',{});
  const ctaLabel=navSettings['header.cta.label']||headerCta.label;
  const ctaHref=navSettings['header.cta.href']||headerCta.href;
  const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
  const matchesPath = href => (new URL(href, window.location.href).pathname.replace(/\/+$/, '') || '/') === currentPath;
  const dropdownLinks = navigationItems.flatMap(item => item.groups?.flatMap(group => group.links.filter(link=>link.href)) || []);
  const currentSubLink = (currentHash && dropdownLinks.find(link => matchesPath(link.href) && new URL(link.href, window.location.href).hash === currentHash))
    || dropdownLinks.find(link => matchesPath(link.href) && !new URL(link.href, window.location.href).hash);
  const currentMenu = navigationItems.find(item => item.href ? matchesPath(item.href) : item.groups?.some(group => group.links.includes(currentSubLink)));
  if (currentMenu) currentItem = currentMenu.id;

  const clearHoverTimer = () => {
    clearTimeout(hoverTimer.current);
    hoverTimer.current = null;
  };

  const closeDrawer = (restoreFocus = true) => {
    clearHoverTimer();
    setDrawerOpen(false);
    // Keep expanded links in place while the drawer slides out.
    if (!drawerMode) setActivePanel(null);
    if (restoreFocus) toggleRef.current?.focus({preventScroll:true});
  };

  const followLink = (href, event) => {
    if (event && (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
    closeDrawer(false);
    const target = new URL(href, window.location.href);
    if (target.origin !== window.location.origin || target.pathname !== window.location.pathname || target.search !== window.location.search) return;
    setCurrentHash(target.hash);
    requestAnimationFrame(() => {
      const destination = target.hash ? document.getElementById(decodeURIComponent(target.hash.slice(1))) : document.querySelector('main');
      if (!destination) return;
      if (!destination.hasAttribute('tabindex')) destination.setAttribute('tabindex', '-1');
      destination.focus({ preventScroll: true });
    });
  };

  useEffect(() => {
    const updateHash = () => setCurrentHash(window.location.hash);
    updateHash();
    closeDrawer(false);
    window.addEventListener('hashchange', updateHash);
    window.addEventListener('popstate', updateHash);
    return () => {
      window.removeEventListener('hashchange', updateHash);
      window.removeEventListener('popstate', updateHash);
    };
  }, [page]);

  const enterItem = (event, item) => {
    if (drawerMode || event.pointerType !== 'mouse') return;
    clearHoverTimer();
    setActivePanel(item.groups ? item.id : null);
  };

  const leaveItem = event => {
    if (drawerMode || event.pointerType !== 'mouse') return;
    clearHoverTimer();
    const item = event.currentTarget;
    hoverTimer.current = setTimeout(() => {
      if (!item.querySelector('.creative-dropdown:not([hidden])')?.contains(document.activeElement)) setActivePanel(null);
    }, 160);
  };

  useEffect(() => {
    const query = window.matchMedia(drawerQuery);
    const update = () => {
      clearHoverTimer();
      setDrawerMode(query.matches);
      setDrawerOpen(false);
      setActivePanel(null);
    };
    query.addEventListener('change', update);
    return () => { query.removeEventListener('change', update); clearHoverTimer(); };
  }, []);

  useEffect(() => {
    const onKeyDown = event => {
      if (event.key !== 'Escape') return;
      if (drawerOpen) closeDrawer();
      else if (!drawerMode && activePanel) {
        clearHoverTimer();
        setActivePanel(null);
        triggerRefs.current[activePanel]?.focus();
      }
    };
    const onOutsidePointer = event => {
      if (!drawerMode && !headerRef.current?.contains(event.target) && !navRef.current?.contains(event.target)) {
        clearHoverTimer();
        setActivePanel(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onOutsidePointer);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onOutsidePointer);
    };
  }, [drawerMode, drawerOpen, activePanel]);

  useEffect(() => {
    if (!drawerOpen) return;
    drawerBodyRef.current.scrollTop = 0;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const background = [...document.querySelectorAll('main, footer, .experience-tools')].filter(element => !element.contains(headerRef.current));
    const originalInert = background.map(element => element.inert);
    background.forEach(element => { element.inert = true; });
    const firstFrame = requestAnimationFrame(() => closeRef.current?.focus({preventScroll:true}));
    const trapFocus = event => {
      if (event.key !== 'Tab') return;
      const controls = [...navRef.current.querySelectorAll('a, button')].filter(element => element.getClientRects().length > 0 && !element.closest('[hidden]'));
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (!controls.length) return;
      if (!navRef.current.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first.focus();
      }
    };
    document.addEventListener('keydown', trapFocus);
    return () => {
      cancelAnimationFrame(firstFrame);
      document.body.style.overflow = originalOverflow;
      background.forEach((element, index) => { element.inert = originalInert[index]; });
      document.removeEventListener('keydown', trapFocus);
    };
  }, [drawerOpen]);

  const focusDropdown = (event, item) => {
    if (![cmsText("Header","f20d65bf9fabc1ae","ArrowDown"), cmsText("Header","45aa8a6a6432554d","ArrowUp")].includes(event.key)) return;
    event.preventDefault();
    clearHoverTimer();
    setActivePanel(item.id);
    requestAnimationFrame(() => {
      const links = navRef.current.querySelectorAll(`#creative-menu-${item.id} a`);
      (event.key === 'ArrowUp' ? links[links.length - 1] : links[0])?.focus();
    });
  };

  const navigation = <nav ref={navRef} id="creative-navigation" className="creative-nav" aria-label="Main navigation" aria-hidden={drawerMode && !drawerOpen ? true : undefined} inert={drawerMode && !drawerOpen} data-open={drawerMode ? drawerOpen : undefined} onBlur={event => { if (!drawerMode && !event.currentTarget.contains(event.relatedTarget)) setActivePanel(null); }}>
          <div className="creative-nav-drawer-head"><span>{cmsText("Header","bb1ee5567870d5af","THE STUDIO INDEX")}</span><button ref={closeRef} type="button" onClick={() => closeDrawer()} aria-label="Close navigation">{cmsText("Header","6b80cfee72cc8502","Close ")}<span aria-hidden="true"><SiteIcon name="close" size={16} /></span></button></div>
          <div ref={drawerBodyRef} className="creative-nav-drawer-body" data-lenis-prevent>
          <div className="creative-nav-list">
            {navigationItems.map(item => <div className={`creative-nav-item creative-nav-item-${item.id}`} data-current={currentItem === item.id} key={item.id} onPointerEnter={event => enterItem(event, item)} onPointerLeave={leaveItem}>
              {item.href ? <a aria-label={item.label} className={item.cta ? 'creative-nav-cta' : 'creative-nav-direct'} href={item.href} aria-current={currentItem === item.id ? currentHash && item.href.endsWith(currentHash) ? 'location' : 'page' : undefined} onClick={event => followLink(item.href, event)}><RollingLabel>{item.label}</RollingLabel>{item.cta && <span className="creative-nav-cta-mark" aria-hidden="true"><SiteIcon name="plus" size={16} /></span>}</a> : <>
                {item.overview&&<a className="creative-nav-direct" href={item.overview} onClick={event=>followLink(item.overview,event)} aria-current={matchesPath(item.overview)?'page':undefined}><RollingLabel>{item.label}</RollingLabel></a>}
                <button aria-label={item.overview?item.label+' menu':undefined} ref={element => { triggerRefs.current[item.id] = element; }} type="button" className="creative-nav-trigger" aria-current={currentItem === item.id ? 'page' : undefined} aria-expanded={activePanel === item.id} aria-controls={`creative-menu-${item.id}`} onClick={event => {
                  clearHoverTimer();
                  setActivePanel(drawerMode || event.detail === 0 ? activePanel === item.id ? null : item.id : item.id);
                }} onKeyDown={event => focusDropdown(event, item)}>{!item.overview&&<RollingLabel>{item.label}</RollingLabel>}<span className="creative-nav-chevron" aria-hidden="true"><SiteIcon name="chevron" size={12} /></span></button>
                <div id={`creative-menu-${item.id}`} className="creative-dropdown" hidden={activePanel !== item.id}>
                  <div className="creative-dropdown-groups">{item.groups.map((group, index) => {
                    const links = group.links.map(link => link.pending ? <span className="creative-coming-soon" key={link.label}>{link.label}<small>Coming soon</small></span> : <a key={link.href} href={link.href} aria-label={link.label} aria-current={currentSubLink === link ? new URL(link.href, window.location.href).hash ? 'location' : 'page' : undefined} onClick={event => followLink(link.href, event)}><span className="creative-dropdown-label">{link.label}</span></a>);
                    return <div className="creative-nav-group" key={group.title || index}>
                      {group.title && <p className="creative-nav-group-title">{group.title}</p>}{links}
                    </div>;
                  })}</div>
                </div>
              </>}
            </div>)}
          </div>
          <div className="creative-nav-mobile-account" aria-label="Account">
            <AccountDropdown mobile/>
          </div>
          <p className="creative-nav-drawer-foot">{cmsText("Header","9503bc8f674cd51d","Film. Series. Documentaries.")}<br />{cmsText("Header","3c8d270e69ad31f5","Good stories start with a conversation.")}</p>
          </div>
        </nav>;

  return <>
    <header ref={headerRef} className="creative-header reference-navigation" data-page={page} data-overlay="true" data-scrolled={scrolled} data-panel-open={!drawerMode && Boolean(activePanel)} data-drawer-open={drawerOpen} data-hidden={hidden && !drawerOpen && (drawerMode || !activePanel) && !accountOpen} onFocusCapture={() => setHidden(false)}>
      <div className="creative-header-inner">
        <a className="creative-header-brand" href="/" onClick={event => followLink('/', event)} aria-label="Kemsor Studios home">
          <picture>{!getSiteModule('branding',{}).logo&&<source srcSet="/assets/kemsor-logo.webp" type="image/webp" />}<StudioImage mediaSlot="Header-1" src={getSiteModule('branding',{}).logo||'/assets/kemsor-logo.svg'} alt={getSiteModule('branding',{}).alt||'Kemsor Studios'} width="3650" height="3300" loading="eager" decoding="async" /></picture><span className="header-wordmark">KEMSOR</span>
        </a>
        {!drawerMode&&navigation}
        <div className="creative-header-controls">
          {!loading&&user?.role!=='artist'&&<a href={ctaHref} className="header-script-tool" aria-current={matchesPath(ctaHref)?'page':undefined}><b className="cta-label">{ctaLabel}</b> <span aria-hidden="true"><SiteIcon name="arrow-right" size={16} /></span></a>}
          <div className="header-account-links" aria-label="Account links"><AccountDropdown onOpenChange={setAccountOpen}/></div>
          <button ref={toggleRef} type="button" className="creative-nav-toggle" aria-label={drawerOpen?'Close menu':'Open menu'} aria-expanded={drawerOpen} aria-controls="creative-navigation" onClick={() => { if (drawerOpen) closeDrawer(); else { clearHoverTimer(); setActivePanel(null); setDrawerOpen(true); } }}>
            <span>{drawerOpen ? 'Close' : 'Menu'}</span><span className="creative-nav-toggle-icon" aria-hidden="true"><SiteIcon name={drawerOpen?'close':'menu'} size={23} /></span>
          </button>
        </div>
      </div>
    </header>
    {drawerMode&&drawerHost&&createPortal(<div className="creative-header reference-navigation creative-drawer-layer" data-page={page} data-overlay="true" data-drawer-open={drawerOpen} onFocusCapture={()=>setHidden(false)}>{navigation}</div>,drawerHost)}
    {drawerMode&&<button type="button" className="creative-nav-backdrop" data-open={drawerOpen} aria-label="Close navigation backdrop" aria-hidden={!drawerOpen} disabled={!drawerOpen} tabIndex={-1} onClick={() => closeDrawer()} />}
  </>;
}
