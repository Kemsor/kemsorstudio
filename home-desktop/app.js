// Repeat the showreel once for a seamless horizontal loop.
const reelTrack=document.querySelector('.reel-grid');
const reelViewport=document.createElement('div');
reelViewport.className='reel-viewport';
reelTrack.before(reelViewport);
reelViewport.append(reelTrack);
for(const card of [...reelTrack.children]){
 const copy=card.cloneNode(true);
 copy.classList.add('reel-copy');
 copy.setAttribute('aria-hidden','true');
 copy.tabIndex=-1;
 reelTrack.append(copy);
}
// Repeat the work cards for a continuous moving strip.
const workTrack=document.querySelector('.work-grid');
const workViewport=document.createElement('div');
workViewport.className='work-viewport';
workTrack.before(workViewport);
workViewport.append(workTrack);
for(const card of [...workTrack.children]){
 const copy=card.cloneNode(true);
 copy.classList.add('work-copy');
 copy.setAttribute('aria-hidden','true');
 copy.tabIndex=-1;
 workTrack.append(copy);
}
const $ = selector => document.querySelector(selector);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const hero = $('#hero-video');
const pauseButton = $('#hero-pause');
const dialog = $('#film-dialog');
const dialogVideo = $('#dialog-video');
let heroPaused = reducedMotion.matches;
let heroVisible = true;
let slide = 0;
const films = [
 ['kemsor-story.mp4', 'kemsor-story-1600.webp', 'ON SET'],
 ['kemsor-production.mp4', 'kemsor-production-1600.webp', 'IN PRODUCTION'],
 ['city-conversation-preview.mp4', 'city-conversation.webp', 'CITY STORIES'],
 ['period-intrigue-preview.mp4', 'period-intrigue.webp', 'PERIOD WORLDS'],
 ['field-encounter-preview.mp4', 'field-encounter.webp', 'IN THE FIELD'],
];
const safePlay = video => { const result=video.play(); if(result)result.catch(()=>{}); };
function updateHero() {
 const shouldPlay = !heroPaused && heroVisible && !document.hidden && !dialog.open && !reducedMotion.matches;
 if(shouldPlay)safePlay(hero);else hero.pause();
 pauseButton.textContent=heroPaused?'▶':'Ⅱ';
 pauseButton.setAttribute('aria-label', heroPaused?'Play hero video':'Pause hero video');
}
function selectSlide(index) {
 slide=(index+films.length)%films.length;
 hero.src=`./assets/video/${films[slide][0]}`;
 hero.poster=`./assets/images/${films[slide][1]}`;
 $('#hero-caption').textContent=`CLIP ${String(slide+1).padStart(2,'0')} — ${films[slide][2]}`;
 document.querySelectorAll('[data-slide]').forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.slide)===slide)));
 updateHero();
}
pauseButton.addEventListener('click',()=>{heroPaused=!heroPaused;if(!heroPaused&&reducedMotion.matches){hero.style.display='block';}updateHero();if(!heroPaused&&reducedMotion.matches&&heroVisible&&!document.hidden)safePlay(hero);});
$('#hero-next').addEventListener('click',()=>selectSlide(slide+1));
document.querySelectorAll('[data-slide]').forEach(button=>button.addEventListener('click',()=>selectSlide(Number(button.dataset.slide))));
setInterval(()=>{if(!heroPaused&&heroVisible&&!document.hidden&&!dialog.open&&!reducedMotion.matches)selectSlide(slide+1);},14000);
new IntersectionObserver(entries=>{heroVisible=entries[0].isIntersecting;updateHero();},{threshold:.05}).observe($('.hero'));

function loadVideo(video) { const source=video.querySelector('source[data-src]');if(source){source.src=source.dataset.src;source.removeAttribute('data-src');video.load();} }
let ambientPaused=false;
const ambient=$('[data-ambient]');
const ambientControl=$('.media-control');
let ambientVisible=false;
function updateAmbient(){if(ambientVisible&&!ambientPaused&&!document.hidden&&!dialog.open&&!reducedMotion.matches){loadVideo(ambient);safePlay(ambient);}else ambient.pause();}
new IntersectionObserver(entries=>{ambientVisible=entries[0].isIntersecting;updateAmbient();},{threshold:.15}).observe(ambient);
ambientControl.addEventListener('click',()=>{ambientPaused=!ambientPaused;ambientControl.textContent=ambientPaused?'▶':'Ⅱ';ambientControl.setAttribute('aria-label',ambientPaused?'Play behind-the-scenes video':'Pause behind-the-scenes video');updateAmbient();if(!ambientPaused&&reducedMotion.matches){loadVideo(ambient);safePlay(ambient);}});
const hoverVideos=document.querySelectorAll('[data-hover]');
hoverVideos.forEach(video=>{
 const card=video.closest('button');
 const start=()=>{if(!reducedMotion.matches&&!document.hidden&&!dialog.open){loadVideo(video);safePlay(video);}};
 const stop=()=>video.pause();
 card.addEventListener('pointerenter',start);card.addEventListener('pointerleave',stop);
 card.addEventListener('focus',start);card.addEventListener('blur',stop);
 new IntersectionObserver(entries=>{if(!entries[0].isIntersecting)stop();},{threshold:.1}).observe(card);
});
let trigger;
document.querySelectorAll('[data-film]').forEach(button=>button.addEventListener('click',()=>{
 trigger=button;
 $('#film-title').textContent=button.dataset.title;
 dialogVideo.src=`./assets/video/${button.dataset.film}`;
 dialogVideo.muted=false;
 dialog.showModal();document.body.classList.add('modal-open');
 hero.pause();ambient.pause();hoverVideos.forEach(video=>video.pause());
 safePlay(dialogVideo);
}));
function closeFilm(){dialog.close();}
$('#close-film').addEventListener('click',closeFilm);
dialog.addEventListener('click',event=>{if(event.target===dialog){const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)closeFilm();}});
dialog.addEventListener('close',()=>{dialogVideo.pause();dialogVideo.removeAttribute('src');dialogVideo.load();document.body.classList.remove('modal-open');updateHero();updateAmbient();trigger?.focus();});
document.addEventListener('visibilitychange',()=>{updateHero();updateAmbient();if(document.hidden){hoverVideos.forEach(video=>video.pause());dialogVideo.pause();}});
reducedMotion.addEventListener('change',()=>{heroPaused=reducedMotion.matches;updateHero();updateAmbient();hoverVideos.forEach(video=>video.pause());});

const services=[
 {title:'Development & Packaging',description:'Shape the story and bring the right creative pieces together, before the first day on set.',items:['Story & script development','Creative packaging & talent','Budgeting & scheduling'],image:'development-packaging-960.webp',alt:'A creative team developing a film story',link:'develop/'},
 {title:'Financing & Co-production',description:'Build a practical financing structure around the ambition, scale and needs of your project.',items:['Film financing & investment','Co-production partnerships','Finance structuring'],image:'financing-co-production-960.webp',alt:'Film financing and production planning',link:'finance/'},
 {title:'Pre-production, Casting & Talent',description:'The people, places and practical decisions that give the shoot a clear starting point.',items:['Casting & talent coordination','Crew & locations','Set & production design'],image:'pre-production-casting-960.webp',alt:'Film crew preparing a scene before production',link:'produce/casting/'},
 {title:'Production & Line Production',description:'Keep the creative vision moving with people, equipment and on-location support working as one.',items:['Line production & management','Crew & equipment coordination','Shooting & on-location production'],image:'work-camera-crew-960.webp',alt:'A camera crew working together on a film set',link:'produce/line-production/'},
 {title:'Post-production & Release',description:'Bring every element into focus and prepare the finished story for its next audience.',items:['Editing, sound & colour','Post-production supervision','Distribution & release support'],image:'post-production-release-960.webp',alt:'An editing and colour grading suite',link:'post-production/'},
 {title:'India Production Services',description:'Local knowledge and coordinated production support for international stories filming in India.',items:['Locations, permits & logistics','Local cast, crew & equipment','On-ground production support'],image:'india-production-services-960.webp',alt:'A film production working on location in India',link:'india-production-services/'},
];
function selectService(index,focus=false){
 const service=services[index];
 document.querySelectorAll('[data-service]').forEach((button,i)=>{button.setAttribute('aria-selected',String(i===index));button.tabIndex=i===index?0:-1;if(focus&&i===index)button.focus();});
 $('#service-panel').setAttribute('aria-labelledby',`service-tab-${index}`);
 $('#stage-label').textContent=`STAGE ${String(index+1).padStart(2,'0')} / 06`;
 $('#service-title').textContent=service.title;
 $('#service-description').textContent=service.description;
 $('#service-list').replaceChildren(...service.items.map(text=>{const li=document.createElement('li');li.textContent=text;return li;}));
 $('#service-image').src=`./assets/images/${service.image}`;$('#service-image').alt=service.alt;
 $('#service-link').href=`http://127.0.0.1:3007/${service.link}`;
}
document.querySelectorAll('[data-service]').forEach((button,index)=>{
 button.tabIndex=index===2?0:-1;
 button.addEventListener('click',()=>selectService(index));
 button.addEventListener('pointerenter',event=>{
  if(event.pointerType==='mouse'||event.pointerType==='pen')selectService(index);
 });
 button.addEventListener('keydown',event=>{
  let next=index;
  if(event.key==='ArrowRight')next=(index+1)%services.length;
  else if(event.key==='ArrowLeft')next=(index+services.length-1)%services.length;
  else if(event.key==='Home')next=0;
  else if(event.key==='End')next=services.length-1;
  else return;
  event.preventDefault();selectService(next,true);
 });
});
const menuButton=$('.menu-toggle');const navigation=$('#navigation');
function closeMenu(){navigation.classList.remove('open');menuButton.setAttribute('aria-expanded','false');}
menuButton.addEventListener('click',()=>{const expanded=menuButton.getAttribute('aria-expanded')!=='true';menuButton.setAttribute('aria-expanded',String(expanded));navigation.classList.toggle('open',expanded);});
navigation.querySelectorAll('a').forEach(link=>link.addEventListener('click',closeMenu));
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&navigation.classList.contains('open')){closeMenu();menuButton.focus();}});
document.addEventListener('click',event=>{if(!event.target.closest('.header'))closeMenu();});
updateHero();


// Hide on downward scroll; a short upward gesture brings navigation back.
const header=$('.header');
let previousScroll=window.scrollY;
let scrollDirection=0;
let directionDistance=0;
let navFrame=0;
function updateNavigation(){
 navFrame=0;
 const current=Math.max(0,window.scrollY);
 const delta=current-previousScroll;
 const direction=Math.sign(delta);
 if(direction&&direction!==scrollDirection){directionDistance=0;scrollDirection=direction;}
 directionDistance+=Math.abs(delta);
 header.classList.toggle('is-scrolled',current>12);
 if(current<80||navigation.classList.contains('open')||header.querySelector(':focus-visible')){
  header.classList.remove('is-hidden');
 }else if(direction<0&&directionDistance>=8){
  header.classList.remove('is-hidden');
 }else if(direction>0&&directionDistance>=24){
  header.classList.add('is-hidden');
 }
 const hidden=header.classList.contains('is-hidden');
 header.inert=hidden;
 previousScroll=current;
}
window.addEventListener('scroll',()=>{if(!navFrame)navFrame=requestAnimationFrame(updateNavigation);},{passive:true});
header.addEventListener('focusin',()=>{header.classList.remove('is-hidden');header.inert=false;});
// Keyboard navigation can always reach the menu, even while it is tucked away.
document.addEventListener('keydown',event=>{if(event.key==='Tab'){header.classList.remove('is-hidden');header.inert=false;}});
updateNavigation();
