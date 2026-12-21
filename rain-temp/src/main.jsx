import {routes} from './routes';
import {currentPageContentKey,getSiteModule} from './siteContent';
import {pagesWithAuthoredFaqs} from '../../shared/inner-page-content.js';
import useHeroPhotoBackground from './useHeroPhotoBackground';
import contentPages from '../../shared/content-pages.json';
import { CookieConsentProvider, CookiePreferences } from './CookieConsent';
import SeoMetadata from './SeoMetadata';
import './inner-layout-repairs.css';
import PageProgress from './PageProgress';
import CursorDot from './CursorDot';
import useThemeMotion from './useThemeMotion';
import './theme-motion.css';
import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Header from './Header';
import { TextMotionProvider } from './TextMotion';
import {MemberSessionProvider} from './MemberSession';
import Footer from './Footer';
import './internal-links.css';
import ExperienceTools from './ExperienceTools';
import { CmsProvider, CmsPageSections, useCms } from './CmsContent';
import { useReducedMotion, useReveals } from './useMotion';
import { useSmoothScroll } from './useSmoothScroll';
import './home.css';
import './theme.css';
import './pages.css';
import './experience.css';
import './workspace-clean.css';
import './design-refinement.css';
import './client-design.css';
import './homepage-direction.css';
import './navbar-showcase.css';
import './sleek-effects.css';
import './color-system.css';
import './footer-cinematic.css';
import './motion-polish.css';
import './readability-fixes.css';
import './typography-scale.css';
import './compact-buttons.css';
import './light-production-heroes.css';
import './editorial-page.css';
import './inner-white-surfaces.css';
import './header-motion.css';
import './neutral-palette.css';
import './immersive-opening.css';
import './hero-overlay-nav.css';
import './heading-tones.css';
import './breadcrumbs.css';
import './inner-heroes.css';
import './inner-page-frame.css';
import './inner-heading-system.css';
import './studio-ledger.css';
import './inner-unnumbered.css';
import './cta-system.css';
import './inner-template.css';
import './inner-closing.css';
import './service-page-layouts.css';
import './inner-hero-alignment.css';
import './display-headings.css';
import './navigation-type.css';
import './mobile-navigation.css';
import '../../backend/public/form-controls.css';
import '../../backend/public/form-validation.css';
import '../../backend/public/form-validation.js';
import './reference-navigation.css';
import './warm-background.css';
import './inner-paper-images.css';
import {useInitialPageLoading} from './Loading';

if (location.hash === '#home') history.replaceState(history.state, '', `${location.pathname}${location.search}`);
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
if (!location.hash) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });

const ManagedPageFaq=lazy(()=>import('./FaqPanel').then(module=>({default:module.ManagedPageFaq})));
const dedicatedEntries = new Set(['home', 'contact']);
function ReadyPage({children,paused,reduced,onReady}) {
 const {pending}=useCms();
 const waitingForHome=document.body.dataset.page==='home' && Boolean(pending);
 useReveals(paused||reduced||waitingForHome);
 useEffect(() => { onReady(); }, [onReady]);
 useEffect(()=>{
  let cancelled=false,frame;
  const scrollToAnchor=()=>{
   let id;
   try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}
   if(!id)return;
   frame=requestAnimationFrame(()=>{if(!cancelled)document.getElementById(id)?.scrollIntoView({behavior:'instant',block:'start'});});
  };
  if(!waitingForHome)document.fonts.ready.then(scrollToAnchor);
  return()=>{cancelled=true;cancelAnimationFrame(frame);};
 },[waitingForHome]);
 return children;
}
function App({ entryPage }) {
 useCms(); // Refresh source-backed page content without remounting page state.
 const requested=document.body.dataset.page||location.pathname.slice(import.meta.env.BASE_URL.length).split('/').filter(Boolean)[0]||'home';
 const page=entryPage||routes[requested]?requested:'home';
 const faqPage = currentPageContentKey();
 const showAdditional = page!=='home'||getSiteModule('home-visibility',{}).additional!==false;
 const addFaq = showAdditional && faqPage && !pagesWithAuthoredFaqs.includes(faqPage) && getSiteModule(`faq:${faqPage}`,{}).items?.length;
 const Page=entryPage||routes[page];
 const reduced=useReducedMotion();
 const [ready,setReady]=useState(false);
 const opening=useInitialPageLoading(ready,!new URLSearchParams(location.search).has('admin_preview'));
 const [switching,setSwitching]=useState(false);
 const onReady=useCallback(()=>setReady(true),[]);
 useEffect(()=>{
  if(!opening)return;
  const previous=document.body.style.overflow;
  document.body.style.overflow='hidden';
  return()=>{document.body.style.overflow=previous;};
 },[opening]);
 useHeroPhotoBackground(ready && page!=='home');
 const paused=switching;
 useSmoothScroll(reduced || opening || paused || !ready || page==='profile');
 useThemeMotion(ready && !opening && !reduced);
 useEffect(()=>{
  if(location.hash)return;
  const reset=()=>window.scrollTo({top:0,left:0,behavior:'instant'});
  reset();
  const frame=requestAnimationFrame(reset);
  return()=>cancelAnimationFrame(frame);
 },[page]);

 return <><SeoMetadata page={page}/><PageProgress ready={ready&&!opening} onActiveChange={setSwitching}/><CursorDot/><div id="top" className={`creative-site site-page-${page}`} data-motion={paused?'paused':'playing'} inert={opening||switching?true:undefined} aria-hidden={opening||switching?true:undefined}>
  <a className="skip-link" href="#main">Skip to content</a>
  <Header page={page}/>
  <main id="main" tabIndex="-1" className={page==='home'?'':'inner-page editorial-inner'}><TextMotionProvider disabled={reduced||paused} suspended={opening}><Suspense fallback={null}><ReadyPage paused={paused} reduced={reduced} onReady={onReady}><Page paused={paused||opening} reduced={reduced}/>{showAdditional && page!=='artist-digital-media-studio' && contentPages.some(item=>item.key===page) && <CmsPageSections page={page}/>}
  {Boolean(addFaq) && <Suspense fallback={null}><ManagedPageFaq page={faqPage}/></Suspense>}</ReadyPage></Suspense></TextMotionProvider></main>
  {ready&&<Footer page={page} reduced={reduced}/>}
  <ExperienceTools page={page} ready={ready}/>
 </div><CookiePreferences hidden={opening||switching}/></>;
}
export function mountSite(entryPage) {
 createRoot(document.getElementById('root')).render(<CookieConsentProvider><CmsProvider><MemberSessionProvider><App entryPage={entryPage}/></MemberSessionProvider></CmsProvider></CookieConsentProvider>);
}
if (!dedicatedEntries.has(document.body.dataset.page)) mountSite();

import './icons.css';

import './related-work.css';

import './produce-intro-surfaces.css';
