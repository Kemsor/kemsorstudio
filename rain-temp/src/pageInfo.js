import {navigation} from './navigation.js';
import {artistStudioEnquiryPath} from '../../shared/artist-studio-enquiry.js';

export const pageInfo = {
 awards:{label:'Awards',title:'Awards & Recognition | Kemsor Studios',description:'Explore awards, recognitions and festival selections for KEMSOR Studios and its productions.'},
 'artist-studio-enquiry':{label:'Artist Studio enquiry',title:'Artist Studio Enquiry | Kemsor Studios',description:'Enquire about a portfolio shoot, photoshoot, reels or a video podcast with Kemsor Studios.'},
 gallery:{label:'Gallery',title:'Gallery | Kemsor Studios',description:'Photos and videos from Kemsor Studios, organised by date.'},
 "casting-call": {label:"Casting call",title:"Casting Call | Kemsor Studios",description:"View the roles, audition details and application dates for a Kemsor Studios casting call."},
 "career-application": {"label":"Career application","title":"Apply for Film & Production Roles | Career Application","description":"Share your CV, portfolio and experience to apply for film and production roles. Tell us about your skills and the kind of work you want to pursue."},
 "team": {"label":"KEMSOR Team","title":"KEMSOR Team | Kemsor Studios","description":"Meet the people who work across production and studio operations at KEMSOR Studios."},
 "leadership": {"label":"Leadership","title":"Meet the Leadership | The People Behind Kemsor Studio","description":"Meet the people guiding Kemsor Studio’s creative vision, production decisions and the partnerships that bring its film and series projects to life."},
 'sitemap':{label:'Sitemap',title:'Sitemap | Kemsor Studios',description:'Browse all Kemsor Studios pages, including productions, capabilities, talent, studio information and policies.'},
 "privacy-policy": {"label":"Privacy Policy","title":"Privacy Policy | How Kemsor Studio Handles Your Data","description":"Learn how personal information shared through this website is collected, used and protected, and how to contact us with privacy questions."},
 "press-reviews": {"label":"Press Reviews","title":"Press Reviews | Kemsor Studios","description":"Read critic and press reviews of KEMSOR Studios productions from their original sources."},
 "press-resources": {"label":"Press resources","title":"Press Resources | Kemsor Studios","description":"Download electronic press kits and approved media from KEMSOR Studios."},
 "press-media": {"label":"News","title":"News | Kemsor Studios","description":"Studio announcements, production updates, press resources and news alerts from Kemsor Studios."},
 "partner-with-us": {"label":"Partner with us","title":"Partner With Us | Bring Your Next Film to the Screen","description":"Have a project or collaboration in mind? Talk to our team about film partnerships, shared production opportunities and bringing stories to the screen."},
 'documentaries':{label:'Documentaries',title:'Documentaries | Kemsor Studios',description:'The story is out there. We help you earn it. Kemsor produces authored documentaries for cinema, platforms and festivals with care for the story and its subjects.'},
 'series-ott':{label:'Series & OTT',title:'Series & OTT | Kemsor Studios',description:'Eight episodes. One promise. Kemsor plans series as seasons, keeping the story, cast, look and delivery consistent from the first episode to the last.'},
 'short-films':{label:'Short Films',title:'Short Films | Kemsor Studios',description:'Small film. Big step. Kemsor helps plan and produce short films built for a calling card, proof of concept, festival run or platform release.'},
 'feature-films':{label:'Feature Films',title:'Feature Films | Kemsor Studios',description:'Tell us where yours is. We’ll tell you what’s next. Explore how Kemsor supports your feature from an idea or script through finance, production and release.'},
 "shoot-in-uttarakhand": {"label": "Shoot in Uttarakhand", "title": "Film Shooting in Uttarakhand | Line Production & Fixer Services", "description": "Filming in India? Plan your Uttarakhand shoot with Kemsor Studios for line production, local fixer services, permits, scouting, casting, crew and logistics."},
 "how-we-work": {"label":"How We Work","title":"From First Draft to Final Cut | Our Filmmaking Process","description":"See how we take films and series from early development through financing, production and post-production, with a clear plan for each stage."},
 "talent-hunt": {"label":"For Actors","title":"For Actors | Kemsor Studios","description":"Find actors, crew and creative professionals for your next film or OTT series. Connect with talent that fits your characters and production needs."},
 "join": {"label":"Join KEMSOR","title":"Join Our Talent Network | Your Next Chapter in Film","description":"Share your portfolio, skills and experience to join our creative network. Connect with our team for opportunities in acting, filmmaking and production."},
 'login':{label:'Login',title:'Login | Kemsor Studios',description:'Sign in to your private KEMSOR workspace.'},
 'login-artist':{label:'Artist Login',title:'Artist Login | Kemsor Studios',description:'Sign in to manage your Kemsor artist profile and casting opportunities.'},
 'login-director':{label:'Director Login',title:'Director Login | Kemsor Studios',description:'Sign in to the Kemsor workspace for directors and other film professionals.'},
 'join-artist':{label:'Artist Registration',title:'Artist Registration | Kemsor Studios',description:'Create an artist account in the Kemsor Talent Network.'},
 'join-director':{label:'Director Registration',title:'Director Registration | Kemsor Studios',description:'Create an account for directors and film professionals in the Kemsor Talent Network.'},
 'profile':{label:'My Profile',title:'My Profile | Kemsor Studios',description:'Manage your profile and creative opportunities.'},
 "script-to-production": {label:'FilmDesk',title:'FilmDesk | A Private Filmmaking Workspace | Kemsor Studios',description:'Develop stories, prepare department plans, research people, plan production and post, or build a pitch with FilmDesk. A script is optional.'},

 "co-productions": {"label": "Co-Productions (India & International)", "title": "Film Co-Productions in India and Abroad | Kemsor Studios", "description": "See how Kemsor Studios works with Indian and international producers to agree budgets, creative decisions, production responsibilities and delivery."},
 "production-services": {"label": "Production Services", "title": "Production Services for Films, Series and Ad Shoots | Kemsor Studios", "description": "Plan your shoot with Kemsor Studios. Our team handles line production, casting, locations, permits, crew, equipment and set design from prep to wrap."},
 "post-production": {"label":"Post-Production Supervision","title":"Film Post-Production & Supervision Services | Kemsor Studios","description":"Film post-production supervised end-to-end: edit, sound, colour, VFX, and delivery, on time and on spec for film, OTT, and documentaries."},
 "artist-digital-media-studio": {label:"Artist & Digital Media Studio",title:"Artist & Digital Media Studio | Kemsor Studios",description:"Artist portfolios, photoshoots, reels and video podcasts made by Kemsor’s film crew. Plan your next creative shoot with Kemsor Studios."},
 "release": {"label":"Release","title":"Film Release & Distribution | Find Your Audience","description":"Plan your film’s path to audiences with release strategy and distribution support, considering theatrical, OTT and festival opportunities."},
 "distribution-release": {"label":"Distribution & Release Support","title":"Film Distribution Support | Prepare for Release","description":"Prepare your film for distribution with support for delivery requirements, distributor coordination and the practical steps leading up to release."},
 "festival-awards": {"label":"Festival & Awards Strategy","title":"Film Festival & Awards Strategy | Plan Your Circuit","description":"Build a festival and awards plan around your film, with targeted submissions, premiere planning and deadlines organised to support its release."},
 "home": {"label":"Home","title":"Film Production Company in India | Kemsor Studio","description":"From a first script to a finished film, Kemsor Studio works across story development, film and OTT production, post-production and release planning."},
 "about": {"label":"Studio","title":"About Kemsor Studio | The People Behind the Stories","description":"Get to know Kemsor Studio the people behind the company, our approach to storytelling and how we work with filmmakers and production partners."},
 "shooting-on-location": {"label":"Shooting & On-Location Production","title":"On-Location Film Production in India | Kemsor Studios","description":"Take your film beyond the studio with on-location shooting support for crew, equipment and daily coordination, tailored to each setting."},
 "set-production-design": {"label":"Set & Production Design","title":"Film Set & Production Design | Spaces That Tell Stories","description":"Give your story a world of its own with film set design, props and art direction shaped around your characters, setting and visual style."},
 "locations-logistics": {"label":"Locations & Logistics","title":"Film Location Scouting & Logistics | Ready for Your Shoot","description":"Find the right setting for every scene, with location scouting, filming permissions, travel and accommodation planned around your shoot."},
 "crew-equipment": {"label":"Crew & Equipment","title":"Film Crew & Equipment | The People and Tools Behind the Shot","description":"Plan your shoot with skilled film crew and camera, lighting and sound equipment selected to suit your scenes, production budget and schedule."},
 "international-co-productions": {"label":"International Co-Productions","title":"International Film Co-Productions | Stories Across Borders","description":"Bring your film to India through international co-production, connecting overseas partners with local talent, resources and production support."},
 "finance-structuring": {"label":"Finance Structuring","title":"Film Finance Structuring | Build a Clear Funding Plan","description":"Shape a funding plan around your film's budget, production needs and partner contributions, with a clear financial structure from the outset."},
 "co-production": {"label":"Co-Production","title":"Film Co-Production | Your Story, Our Shared Vision","description":"Bring your film or series to life through co-production, combining creative talent, shared resources and a clear plan for making it together."},
 "story-script": {"label":"Story & Script Development","title":"Story & Script Development | Film & OTT","description":"Shape your idea into a screenplay with support for story structure, character development and dialogue, preparing your film or web series for the next stage."},
 "packaging-talent": {"label":"Packaging & Talent Attachment","title":"Film Packaging | Talent Attachment Services","description":"Bring your script, director, cast and key creative talent together into a film package that supports financing discussions and production planning."},
 "budgeting-scheduling": {"label":"Budgeting & Scheduling","title":"Film Budgeting & Scheduling | Production Planning","description":"Plan your film or series with script-based budgets and shooting schedules that account for cast, crew, locations and the resources each scene needs."},
 "develop": {"label":"Develop","title":"Film & Series Development | Script, Budget & Packaging","description":"Develop your film or series with story and script support, talent packaging, budgeting and scheduling to prepare your project for production."},
 "finance": {"label":"Finance","title":"Film Financing | Co-Production Support","description":"Plan the financing of your film or series with support for financial structuring, co-production partnerships and international production collaborations."},
 "what-we-make": {"label":"What We Make","title":"What We Make | Feature Films, Web Series & Documentaries","description":"Explore our approach to feature films, web series, short films and documentaries, with stories shaped for different audiences, languages and screens."},
 "casting": {"label":"Casting & Talent","title":"Film & OTT Casting | Find the Face Behind Each Character","description":"Find actors who fit your story, with casting support for films and OTT series, from role breakdowns and auditions to shortlisting the right performers."},
 "line-production": {"label":"Line Production","title":"Line Production Services | Every Shoot Detail in Place","description":"Keep your film or series shoot on track with line production support for budgets, crew, suppliers and daily logistics, from preparation to wrap."},
 "produce": {"label":"Produce","title":"Film & Series Production | From Script to Shoot","description":"Move your film or series into production with casting, crew, locations and shoot coordination planned around your script, budget and schedule."},
 "services": {"label":"Capabilities","title":"Capabilities | Kemsor Studios","description":"Find support for every stage of your film or OTT series, from script development and financing to production, post-production and release."},
 "productions": {"label":"Productions","title":"Film Production Company in Dehradun, India | KEMSOR Studios","description":"Explore KEMSOR Studios’ feature films, series, documentaries and shorts. See the production slate and learn how to pitch a project in Dehradun, India."},
  news: { label: 'News', title: 'News | Kemsor Studios', description: 'KEMSOR announcements, production updates, slate tracker, press resources and news alerts.' },
 "careers": {"label":"Careers","title":"Careers in Film Production, Creative & Technical Roles","description":"Find your place behind the scenes with opportunities in filmmaking, creative development and technical production. Learn about our team and how to apply."},
 "internships": {"label":"Internships","title":"Film & Production Internships | KEMSOR Studios","description":"Browse current internships in development, production and post-production at KEMSOR Studios and apply for an opening."},
 "contact": {"label":"Contact","title":"Contact Kemsor Studio | Film & Production Enquiries","description":"Have a film idea, production requirement or partnership proposal? Get in touch with our team to discuss your project and the support you need."},
 "legal": {"label":"Legal","title":"Legal Information & Website Terms | Kemsor Studio","description":"Read the terms governing use of this website, including copyright, intellectual property and legal notices from Kemsor Studio."},
};
const explicitPagePaths = {'talent-hunt':'/for-actors/','artist-studio-enquiry':artistStudioEnquiryPath,'login-artist':'/login/artist/','login-director':'/login/director/','join-artist':'/join/artist/','join-director':'/join/director/'};
export const pageHref = page => explicitPagePaths[page] ?? (page === 'services' ? '/capabilities/' : page === 'script-to-production' ? '/filmdesk/' : page === 'documentaries' ? '/what-we-make/documentaries/' : page === 'series-ott' ? '/what-we-make/series-ott/' : page === 'short-films' ? '/what-we-make/short-films/' : page === 'feature-films' ? '/what-we-make/feature-films/' : page === 'home' ? '/' : page === 'press-media' ? '/news/' : page === 'distribution-release' ? '/release/distribution-release-support/' : page === 'festival-awards' ? '/release/festival-awards-strategy/' : page === 'budgeting-scheduling' ? '/develop/budgeting-scheduling/' : page === 'packaging-talent' ? '/develop/packaging-talent/' : page === 'story-script' ? '/develop/story-script/' : page === 'co-production' ? '/finance/co-production/' : page === 'finance-structuring' ? '/finance/finance-structuring/' : page === 'international-co-productions' ? '/finance/international-co-productions/' : page === 'shooting-on-location' ? '/produce/shooting-on-location/' : page === 'set-production-design' ? '/produce/set-production-design/' : page === 'locations-logistics' ? '/produce/locations-logistics/' : page === 'crew-equipment' ? '/produce/crew-equipment/' : page === 'casting' ? '/produce/casting/' : page === 'line-production' ? '/produce/line-production/' : `/${page}/`);

export const breadcrumbParents={
 'story-script':'develop','packaging-talent':'develop','budgeting-scheduling':'develop',
 'finance-structuring':'finance','co-production':'finance','international-co-productions':'finance',
 'line-production':'produce',casting:'produce','locations-logistics':'produce','crew-equipment':'produce','set-production-design':'produce','shooting-on-location':'produce',
 'feature-films':'productions','series-ott':'productions',documentaries:'productions','short-films':'productions',
 develop:'services',finance:'services',produce:'services',release:'services','what-we-make':'productions',
 team:'about','career-application':'careers','casting-call':'careers',
 'artist-studio-enquiry':'artist-digital-media-studio','privacy-policy':'legal',internships:'careers',
 'press-resources':'news','press-reviews':'news',
 'login-artist':'login','login-director':'login','join-artist':'join','join-director':'join',
};

const breadcrumbLabels = {team:'Leadership','artist-studio-enquiry':'Enquiry'};
const pagesByPath = new Map(Object.keys(pageInfo).map(page => [pageHref(page),page]));
for (const section of navigation) {
 breadcrumbLabels[section.page] = section.label;
 for (const group of section.groups || []) {
  for (const link of group.links) {
   const page = pagesByPath.get(link.href);
   if (!page || page === section.page) continue;
   breadcrumbParents[page] = section.page;
   breadcrumbLabels[page] = link.label;
  }
 }
}

export const breadcrumbLabel = page => breadcrumbLabels[page] || pageInfo[page]?.label;
export function breadcrumbAncestors(page) {
 const links = [];
 while (page && !links.includes(page)) {
  links.unshift(page);
  page = breadcrumbParents[page];
 }
 return links.map(key => [breadcrumbLabel(key),key==='services'?'/#services':pageHref(key)]);
}
