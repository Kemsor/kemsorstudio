import {currentPageContentKey,getSiteModule} from './siteContent';
import {pagesWithAuthoredFaqs} from '../../shared/inner-page-content.js';
import useHeroPhotoBackground from './useHeroPhotoBackground';
import contentPages from '../../shared/content-pages.json';
import { CookieConsentProvider, CookiePreferences } from './CookieConsent';
import SeoMetadata from './SeoMetadata';
import './inner-layout-repairs.css';
import PageProgress from './PageProgress';
import {incomingTransition} from './page-transition';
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
import { OpeningLoader, TaskLoader } from './Loading';

if (location.hash === '#home') history.replaceState(history.state, '', `${location.pathname}${location.search}`);
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
if (!location.hash) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });

const ManagedPageFaq=lazy(()=>import('./FaqPanel').then(module=>({default:module.ManagedPageFaq})));
const memberAccess=(name,type)=>lazy(()=>import('./pages/TalentPages').then(module=>{
 const Page=module[name];
 return {default:()=> <Page type={type}/>};
}));

const routes={
 'person-detail':lazy(()=>import('./pages/ProductionPersonPage')),
 'production-detail':lazy(()=>import('./pages/ProductionDetailPage')),
 gallery:lazy(()=>import('./pages/GalleryPage')),
 'news-article':lazy(()=>import('./pages/NewsPage').then(module=>({default:module.NewsArticlePage}))),
 'sitemap':lazy(()=>import('./pages/SitemapPage')),
 'privacy-policy':lazy(()=>import('./pages/PrivacyPolicyPage')),
 'press-media':lazy(()=>import('./pages/PressMediaPage')),
 'partner-with-us':lazy(()=>import('./pages/PartnerWithUsPage')),
 'documentaries':lazy(()=>import('./pages/DocumentariesPage')),
 'series-ott':lazy(()=>import('./pages/SeriesOttPage')),
 'short-films':lazy(()=>import('./pages/ShortFilmsPage')),
 'feature-films':lazy(()=>import('./pages/FeatureFilmsPage')),
 'shoot-in-uttarakhand':lazy(()=>import('./pages/ShootInUttarakhandPage')),
 'how-we-work':lazy(()=>import('./pages/HowWeWorkPage')),
 'talent-hunt':lazy(()=>import('./pages/TalentPages').then(m=>({default:m.FindTalentPage}))),
 'join':memberAccess('JoinPage'),
 'join-artist':memberAccess('JoinPage','artist'),
 'join-director':memberAccess('JoinPage','director'),
 'login':memberAccess('LoginPage'),
 'login-artist':memberAccess('LoginPage','artist'),
 'login-director':memberAccess('LoginPage','director'),
 'profile':lazy(()=>import('./pages/TalentPages').then(m=>({default:m.ProfilePage}))),
 'script-to-production':lazy(()=>import('./pages/ProductionTool')),

 'post-production':lazy(()=>import('./pages/PostProductionPage')),
 'artist-studio-enquiry':lazy(()=>import('./pages/ArtistStudioEnquiryPage')),
 'artist-digital-media-studio':lazy(()=>import('./pages/ArtistMediaStudioPage')),
 release:lazy(()=>import('./pages/ReleaseOverviewPage')),
 'distribution-release':lazy(()=>import('./pages/DistributionReleasePage')),
 'festival-awards':lazy(()=>import('./pages/FestivalAwardsPage')),
 home:lazy(()=>import('./HomePage')),
 leadership:lazy(()=>import('./pages/LeadershipPage')),
 about:lazy(()=>import('./pages/StudioPages').then(module=>({default:module.AboutPage}))),
 'shooting-on-location':lazy(()=>import('./pages/ShootingProductionPage')),
 'set-production-design':lazy(()=>import('./pages/SetProductionDesignPage')),
 'locations-logistics':lazy(()=>import('./pages/LocationsLogisticsPage')),
 'crew-equipment':lazy(()=>import('./pages/CrewEquipmentPage')),
 'budgeting-scheduling': lazy(() => import('./pages/BudgetingSchedulingPage')),
 'packaging-talent': lazy(() => import('./pages/PackagingTalentPage')),
 'story-script': lazy(() => import('./pages/StoryScriptPage')),
 develop: lazy(() => import('./pages/DevelopPage')),
 'co-production': lazy(() => import('./pages/CoProductionPage')),
 'finance-structuring': lazy(() => import('./pages/FinanceStructuringPage')),
 'international-co-productions': lazy(() => import('./pages/InternationalCoProductionsPage')),
  finance:lazy(()=>import('./pages/FinancePage')),
 'what-we-make':lazy(()=>import('./pages/WhatWeMakePage')),
 'casting-call':lazy(()=>import('./pages/CastingCallPage')),
 casting:lazy(()=>import('./pages/CastingPage')),
 'line-production':lazy(()=>import('./pages/LineProductionPage')),
 produce:lazy(()=>import('./pages/ProducePage')),
 services:lazy(()=>import('./pages/ServicesPage').then(module=>({default:module.ServicesPage}))),
 productions:lazy(()=>import('./pages/ProductionsPage').then(module=>({default:module.ProductionsPage}))),
 news:lazy(()=>import('./pages/NewsPage').then(module=>({default:module.NewsPage}))),
 legal:lazy(()=>import('./pages/LegalPage')),
 'career-application':lazy(()=>import('./pages/CareersPage').then(module=>({default:module.CareerApplicationPage}))),
 careers:lazy(()=>import('./pages/CareersPage').then(module=>({default:module.CareersPage}))),
 internships:lazy(()=>import('./pages/CareersPage').then(module=>({default:module.InternshipsPage}))),
};
const dedicatedEntries = new Set(['home', 'contact']);
function shouldShowOpening() {
 if(incomingTransition())return false;
 const navigation=performance.getEntriesByType('navigation')[0];
 if(navigation?.type==='back_forward')return false;
 if(navigation?.type==='reload')return true;
 try {
  return !document.referrer || new URL(document.referrer).origin!==location.origin;
 } catch { return true; }
}
function PendingPage() {
 const [visible,setVisible]=useState(false);
 useEffect(()=>{
  const timer=setTimeout(()=>setVisible(true),300);
  return()=>clearTimeout(timer);
 },[]);
 return <div className="page-pending" aria-busy="true">{visible&&<><div className="page-route-progress" role="progressbar" aria-label="Loading page"><i/></div><TaskLoader label="Opening the next chapter"/></>}</div>;
}
function ReadyPage({children,paused,reduced,onReady}) {
 useReveals(paused||reduced);
 useEffect(() => { onReady(); }, [onReady]);
 useEffect(()=>{
  let cancelled=false,frame;
  const scrollToAnchor=()=>{
   let id;
   try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}
   if(!id)return;
   frame=requestAnimationFrame(()=>{if(!cancelled)document.getElementById(id)?.scrollIntoView({behavior:'instant',block:'start'});});
  };
  document.fonts.ready.then(scrollToAnchor);
  return()=>{cancelled=true;cancelAnimationFrame(frame);};
 },[]);
 return children;
}
function App({ entryPage }) {
 useCms(); // Refresh source-backed page content without remounting page state.
 const requested=document.body.dataset.page||location.pathname.slice(import.meta.env.BASE_URL.length).split('/').filter(Boolean)[0]||'home';
 const page=entryPage||routes[requested]?requested:'home';
 const faqPage = currentPageContentKey();
 const addFaq = faqPage && !pagesWithAuthoredFaqs.includes(faqPage) && getSiteModule(`faq:${faqPage}`,{}).items?.length;
 const Page=entryPage||routes[page];
 const reduced=useReducedMotion();
 const [opening,setOpening]=useState(()=>!dedicatedEntries.has(page) && page!=='artist-studio-enquiry' && !new URLSearchParams(location.search).has('admin_preview') && shouldShowOpening());
 const [ready,setReady]=useState(false);
 const [switching,setSwitching]=useState(false);
 const onReady=useCallback(()=>setReady(true),[]);
 const finishOpening=useCallback(()=>setOpening(false),[]);
 useEffect(()=>{
  if(!opening)return;
  const previous=document.body.style.overflow;
  document.body.style.overflow='hidden';
  return()=>{document.body.style.overflow=previous;};
 },[opening]);
 useHeroPhotoBackground(ready && page!=='home');
 const paused=switching;
 useSmoothScroll(reduced || opening || paused || !ready);
 useThemeMotion(ready && !opening && !reduced);
 useEffect(()=>{
  if(location.hash)return;
  const reset=()=>window.scrollTo({top:0,left:0,behavior:'instant'});
  reset();
  const frame=requestAnimationFrame(reset);
  return()=>cancelAnimationFrame(frame);
 },[page]);

 return <><SeoMetadata page={page}/><PageProgress ready={ready} onActiveChange={setSwitching}/><CursorDot/>{opening&&<OpeningLoader ready={ready} reduced={reduced} onComplete={finishOpening}/>}<div id="top" className={`creative-site site-page-${page}`} data-motion={paused?'paused':'playing'} inert={opening||switching?true:undefined} aria-hidden={opening||switching?true:undefined}>
  <a className="skip-link" href="#main">Skip to content</a>
  <Header page={page}/>
  <main id="main" tabIndex="-1" className={page==='home'?'':'inner-page editorial-inner'}><TextMotionProvider disabled={reduced||paused} suspended={opening}><Suspense fallback={<PendingPage/>}><ReadyPage paused={paused} reduced={reduced} onReady={onReady}><Page paused={paused||opening} reduced={reduced}/>{page!=='artist-digital-media-studio' && contentPages.some(item=>item.key===page) && <CmsPageSections page={page}/>}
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
