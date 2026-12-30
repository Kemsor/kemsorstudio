import React, {useState} from 'react';
import {Download} from 'lucide-react';
import FaqPanel from '../FaqPanel';
import {InnerPageBanner} from '../ManagedHero';
import PhotoGalleryViewer from '../PhotoGalleryViewer';
import SiteIcon from '../SiteIcon';
import StudioImage from '../StudioImage';
import {defaultHeroImages,uttarakhandHeroSrcSet} from '../default-hero-images';
import {CTA, TextLink} from '../PageUI';
import {cmsText, cmsData, getSiteModule} from '../siteContent';
import faqDefaults from '../../../shared/inner-faq-defaults.json';
import './shoot-in-uttarakhand.css';

const page = 'shoot-in-uttarakhand';
const planHref = '/contact/?category=international&subject=Uttarakhand%20shoot#project-brief';
const studioHref = '/contact/#project-brief';
const heroDescription = "Film among snow peaks, sacred rivers, colonial hill towns and tiger forests. From Delhi, you can reach Uttarakhand in approximately 2.5 hours by car or 45 minutes by air, depending on your destination. Kemsor is your line producer and fixer in Uttarakhand, India: one team for permits, locations, cast, crew and logistics, run to international standards.";

const photoPath = '/assets/uttarakhand/';
const photos = {
  'himalayan-summits': {
    caption: 'Himalayan peaks',
    alt: 'Snow-covered peaks above a forested ridge under a clear blue sky',
  },
  'ganga-temples': {
    caption: 'Temples on the Ganga',
    alt: 'A terraced temple and riverside buildings beneath wooded hills',
  },
  'hill-town-lake': {
    caption: 'Boating in the hills',
    alt: 'Rowboats on a lake surrounded by forested hills and a lakeside town',
  },
  'jim-corbett': {
    caption: 'Jim Corbett National Park',
    alt: 'A tiger crossing a forest track in front of safari vehicles in Jim Corbett National Park',
  },
  'snowy-sunset': {
    caption: 'Snow at sunset',
    alt: 'A small shrine on a snowy slope beneath an orange sunset',
  },
};

const extraPhotos = [
  ['sunlit-summit', 'Last light turning a Himalayan summit orange'],
  ['ridge-road', 'A winding road through forested hills'],
  ['temple-bells', 'Bronze bells hanging from chains at a temple'],
  ['lakeside-boats', 'Colourful boats moored on a mountain lake'],
  ['green-terraces', 'Bright green terraces on the side of a wooded valley', 640],
  ['snow-temple', 'A temple gateway and stone tower surrounded by snow'],
  ['river-valley-town', 'A turquoise river flowing through a town between steep slopes', 640],
  ['valley-camp', 'Colourful tents below a forested mountain slope'],
  ['alpine-meadow', 'An open hillside meadow below cloud-covered mountains'],
  ['mountain-pilgrimage', 'Visitors gathered outside a stone temple beneath rocky peaks'],
  ['evening-terraces', 'Terraced fields beneath wooded ridges at dusk'],
  ['river-rafts', 'Rafts on a river below a temple and wooded hills', 640],
  ['hillside-village', 'Colourful buildings clustered on a hillside'],
  ['snowy-valley', 'A snow-covered valley beneath a cloudy sky'],
  ['rugged-valley', 'A settlement on a rocky ridge above a wide riverbed', 640],
  ['clouded-mountains', 'Clouds hanging low over a hillside village and mountain ridges'],
].map(([name, alt, compactWidth]) => ({
  name,
  alt,
  thumbnail: `${photoPath}${name}${compactWidth ? '-' + compactWidth : ''}.webp`,
  src: `${photoPath}${name}-detail.webp`,
}));

const trust = cmsData(()=>([cmsText("ShootInUttarakhandPage","43e9ce4fe7b8586b","Delhi · ~2.5 hr by car or ~45 min by air"), cmsText("ShootInUttarakhandPage","51719ab050a80846","Four landscapes, one base"), cmsText("ShootInUttarakhandPage","0dbf98193df6ecc9","Permits filed in parallel"), cmsText("ShootInUttarakhandPage","e6725f8a8c6c9ad5","One producer, daily reports")]));

const services = cmsData(()=>([
  [cmsText("ShootInUttarakhandPage","8470ba2f80440154","Permits & fixing"), cmsText("ShootInUttarakhandPage","f5924f70478c86dd","Shooting permission through the state's single window, plus forest, district, temple and drone clearances, filed in parallel.")],
  [cmsText("ShootInUttarakhandPage","3ef72be2e1677ab1","Location scouting & recce"), cmsText("ShootInUttarakhandPage","8cba3e5392995919","Drive times, sun paths and a backup for every hill location.")],
  [cmsText("ShootInUttarakhandPage","189a20be1f725058","Casting"), cmsText("ShootInUttarakhandPage","64ce3173125e7a7e","Local Garhwali and Kumaoni faces through the Kemsor Talent Network, with leads from Mumbai.")],
  [cmsText("ShootInUttarakhandPage","b955408c36cf7a11","Crew & equipment"), cmsText("ShootInUttarakhandPage","5cc7a6333ff82c06","Local crew alongside your heads of department, with camera, grip and power built for hill roads.")],
  [cmsText("ShootInUttarakhandPage","f1c58b8f54731793","Logistics"), cmsText("ShootInUttarakhandPage","e71653a5266eb4ad","4x4 unit moves, hotels, catering at altitude and medical cover.")],
  [cmsText("ShootInUttarakhandPage","2386de0a4e86ae15","Budgets & reporting"), cmsText("ShootInUttarakhandPage","3c1fd92db661d2ce","Every assumption written down, with daily reports and costs in your currency.")],
]));

const locations = cmsData(()=>([
  [cmsText("ShootInUttarakhandPage","39e54a250a0b5d46","The High Himalaya"), cmsText("ShootInUttarakhandPage","1e82ac718b3be231","Auli, Chopta, Harsil"), cmsText("ShootInUttarakhandPage","634788d4ea775c33","Snowfields, alpine meadows and 7,000-metre peaks.")],
  [cmsText("ShootInUttarakhandPage","ce72fcda79429f27","The Sacred Ganga"), cmsText("ShootInUttarakhandPage","fb2018de840c0ff2","Rishikesh, Haridwar"), cmsText("ShootInUttarakhandPage","45bc8f8eab71c0d2","Ghats, ashrams, rapids and the evening aarti.")],
  [cmsText("ShootInUttarakhandPage","ba535d05f8831d4d","The Hill Towns"), cmsText("ShootInUttarakhandPage","a86a18b33e4c3daa","Mussoorie, Landour, Nainital"), cmsText("ShootInUttarakhandPage","91e1602be4fb1b25","Colonial streets, lakes and mountain mist.")],
  [cmsText("ShootInUttarakhandPage","3ee472b64f246dbc","Tiger Country"), cmsText("ShootInUttarakhandPage","a27b3015abed3c45","Jim Corbett"), cmsText("ShootInUttarakhandPage","d3523a139d195fc1","Sal forest and grassland in India's oldest national park.")],
]));

const reasons = cmsData(()=>([
  [cmsText("ShootInUttarakhandPage","a49ad69b18979041","One accountable producer"), cmsText("ShootInUttarakhandPage","d9437b1bc32ea681","The same Kemsor lead runs your shoot from first email to wrap, with no hand-offs.")],
  [cmsText("ShootInUttarakhandPage","6fb7d7a525c9333f","Honest numbers"), cmsText("ShootInUttarakhandPage","f86b0cf854801362","Budgets come with their assumptions written down. If something won't work, we say so early.")],
  [cmsText("ShootInUttarakhandPage","c4bf5cd17d482061","Mountain-ready schedules"), cmsText("ShootInUttarakhandPage","d527ff44167ccd55","Weather windows, buffer days and backup locations are built in from day one.")],
  [cmsText("ShootInUttarakhandPage","67dd7974b586cd4c","Shoot here, finish here"), <><a href="/post-production/">{cmsText("ShootInUttarakhandPage","d65450828c3fa6ab","Post-production")}</a>{cmsText("ShootInUttarakhandPage","78d26c3d7240b16f"," and ")}<a href="/co-productions/">{cmsText("ShootInUttarakhandPage","81c5ff05e378ae1d","co-production")}</a>{cmsText("ShootInUttarakhandPage","71f2b236b82a53dc"," in India are available when the project needs them.")}</>],
]));

const seasons = cmsData(()=>([
  [cmsText("ShootInUttarakhandPage","dda9a3f487fb12f3","March to June"), cmsText("ShootInUttarakhandPage","2287f4eb954cd38b","Prime window: clear skies and rhododendron bloom")],
  [cmsText("ShootInUttarakhandPage","3be209683af3977f","July to September"), cmsText("ShootInUttarakhandPage","35ffb977366e0217","Monsoon green, with buffer days for road closures")],
  [cmsText("ShootInUttarakhandPage","621566822bb1f3dc","October to November"), cmsText("ShootInUttarakhandPage","d5a43a240a54f190","Prime window: the clearest Himalayan views")],
  [cmsText("ShootInUttarakhandPage","7b3a1860190ff808","December to February"), cmsText("ShootInUttarakhandPage","1180e142a13434f0","Snow in Auli and Munsiyari, with short days")],
]));

function ShootActions() {
  return <div className="uttarakhand-actions">
    <CTA href={planHref}>{cmsText("ShootInUttarakhandPage","e88b1db789cf5214","Plan your Uttarakhand shoot")}</CTA>
    <TextLink href={studioHref}>{cmsText("ShootInUttarakhandPage","ead313916faf0039","Talk to the studio")}</TextLink>
  </div>;
}

function LocationPhoto({name, sizes, children}) {
  const {alt, caption} = photos[name];
  const photoClass = `uttarakhand-photo uttarakhand-photo--${name}`;
  const image = <StudioImage
    src={`${photoPath}${name}-1120.webp`}
    srcSet={[640, 800, 1120].map(width => `${photoPath}${name}-${width}.webp ${width}w`).join(', ')}
    sizes={sizes}
    alt={alt}
  />;

  if (!children) return <figure className={photoClass}>
    {image}
    <figcaption>{caption}</figcaption>
  </figure>;

  return <figure className="uttarakhand-location">
    <div className={photoClass}>{image}</div>
    <figcaption className="uttarakhand-gallery-copy">
      <span className="uttarakhand-photo-label">{caption}</span>
      {children}
    </figcaption>
  </figure>;
}

function MoreLocationPhotos() {
  const [expanded, setExpanded] = useState(false);
  const [active, setActive] = useState(null);
  const visiblePhotos = expanded ? extraPhotos : extraPhotos.slice(0, 5);
  return <div className="uttarakhand-more-photos">
    <div className="uttarakhand-photo-heading">
      <h3>Location gallery</h3>
      <button type="button" className="uttarakhand-photo-toggle" aria-expanded={expanded}
        aria-controls="uttarakhand-photo-grid" onClick={() => setExpanded(value => !value)}>
        {expanded ? 'Show fewer photos' : `Show all ${extraPhotos.length} photos`}
        <SiteIcon name="chevron" size={17}/>
      </button>
    </div>
    <ul id="uttarakhand-photo-grid" className="uttarakhand-photo-grid" data-expanded={expanded}>
      {visiblePhotos.map(({name, alt, thumbnail}, index) => <li key={name}>
        <button type="button" onClick={() => setActive(index)} aria-haspopup="dialog" aria-label={`View photo: ${alt}`}>
          <StudioImage src={thumbnail} alt=""/>
          <span aria-hidden="true"><SiteIcon name="expand" size={17}/></span>
        </button>
      </li>)}
    </ul>
    <PhotoGalleryViewer images={extraPhotos} active={active} onSelect={setActive} label="Uttarakhand photo gallery" zoomable/>
  </div>;
}

export default function ShootInUttarakhandPage() {
  const hero = getSiteModule(`hero:${page}`, {});
  return <div className="uttarakhand-page">
    <InnerPageBanner className="uttarakhand-hero" headingId="uttarakhand-title" video={hero.video} media={
      <StudioImage
          src={hero.image || defaultHeroImages[page]}
          srcSet={hero.image ? undefined : uttarakhandHeroSrcSet}
          alt={hero.image ? hero.imageAlt || '' : 'A lake winding between forested foothills and distant mountain ridges'}
          sizes="100vw"
          fetchPriority="high"
      />
    }>
      <h1 id="uttarakhand-title">{hero.title || cmsText("ShootInUttarakhandPage","hero-title","Film Shooting in Uttarakhand · Line Production & Fixer Services")}</h1>
      <p className="uttarakhand-display inner-page-banner-title">{cmsText("ShootInUttarakhandPage","4a6208963d1a335e","The Himalaya, ready for your camera.")}</p>
      <p className="uttarakhand-lead">{hero.description || cmsText("ShootInUttarakhandPage","hero-description",heroDescription)}</p>
      <ShootActions/>
    </InnerPageBanner>
    <div className="uttarakhand-trust">
      <ul className="uttarakhand-width" aria-label="Production at a glance">
        {trust.map((item, index) => <li key={item}>
          <SiteIcon name={['globe', 'location', 'script', 'people'][index]} size={19}/>
          <span>{item}</span>
        </li>)}
      </ul>
    </div>

    <section className="uttarakhand-width uttarakhand-locations" aria-labelledby="uttarakhand-locations">
      <div className="uttarakhand-section-heading">
        <h2 id="uttarakhand-locations">{cmsText("ShootInUttarakhandPage","fadbfd7e0665850a","Shooting locations in Uttarakhand")}</h2>
        <p>{cmsText("ShootInUttarakhandPage","809c688f1a4414fd","Four landscapes, one production base. Every location here sits within a day of Dehradun.")}</p>
      </div>
      <div className="uttarakhand-gallery">
        {locations.map(([title, places, description], index) => <LocationPhoto key={title}
          name={['himalayan-summits', 'ganga-temples', 'hill-town-lake', 'jim-corbett'][index]}
          sizes="(max-width: 540px) calc(100vw - 40px), (max-width: 1300px) 45vw, 590px">
          <h3>{title}</h3>
          <p className="uttarakhand-places">{places}</p>
          <p>{description}</p>
        </LocationPhoto>)}
      </div>
      <MoreLocationPhotos/>
    </section>

    <section className="uttarakhand-services" aria-labelledby="uttarakhand-services">
      <div className="uttarakhand-width">
        <h2 id="uttarakhand-services">{cmsText("ShootInUttarakhandPage","e7fc65efbe6957c8","Line production & fixer services in Uttarakhand")}</h2>
        <ul className="uttarakhand-service-list">
          {services.map(([title, description], index) => <li key={title}>
            <SiteIcon name={['script', 'guide', 'people', 'video', 'location', 'briefcase'][index]} size={24}/>
            <h3>{title}</h3>
            <p>{description}</p>
          </li>)}
        </ul>
      </div>
    </section>

    <section className="uttarakhand-width uttarakhand-producers" aria-labelledby="uttarakhand-producers">
      <LocationPhoto name="snowy-sunset" sizes="(max-width: 800px) 92vw, (max-width: 1300px) 43vw, 550px"/>
      <div className="uttarakhand-producer-copy">
        <h2 id="uttarakhand-producers">{cmsText("ShootInUttarakhandPage","625df167286bd0eb","Why international producers choose Kemsor")}</h2>
        <dl>{reasons.map(([title, description]) => <div key={title}><dt>{title}</dt><dd>{description}</dd></div>)}</dl>
      </div>
    </section>

    <div className="uttarakhand-planning">
      <div className="uttarakhand-width uttarakhand-planning-grid">
        <section aria-labelledby="uttarakhand-seasons">
          <h2 id="uttarakhand-seasons">{cmsText("ShootInUttarakhandPage","ff574041f13d00f3","When to shoot")}</h2>
          <table className="uttarakhand-seasons" aria-labelledby="uttarakhand-seasons">
            <thead><tr><th scope="col">{cmsText("ShootInUttarakhandPage","58a9f1809f22cfcd","Season")}</th><th scope="col">{cmsText("ShootInUttarakhandPage","c917d9868f53b1c1","What to expect")}</th></tr></thead>
            <tbody>{seasons.map(([season, description]) => <tr key={season}><th scope="row">{season}</th><td>{description}</td></tr>)}</tbody>
          </table>
        </section>
        <section className="uttarakhand-subsidy" aria-labelledby="uttarakhand-subsidy">
          <SiteIcon name="film" size={32}/>
          <h2 id="uttarakhand-subsidy">{cmsText("ShootInUttarakhandPage","d1a9512f32d3565c","Uttarakhand Film Policy 2024")}</h2>
          <p>{cmsText("ShootInUttarakhandPage","83ae6e260589b64f","Planning to film in Uttarakhand? Kemsor Studios can help you identify the incentives your production may qualify for and prepare the paperwork for your application.")}</p>
          <a className="uttarakhand-policy-download" href={`${import.meta.env.BASE_URL}downloads/uttarakhand-film-policy-2024.pdf`} target="_blank" rel="noopener noreferrer" aria-label="Download film policy (PDF, opens in a new tab)">
            <Download size={18} aria-hidden="true"/> Download film policy
          </a>
          <small>Hindi and English · PDF · 4.4 MB</small>
        </section>
      </div>
    </div>

    <section className="standard-faq-simple uttarakhand-faq" data-managed-faq aria-labelledby="uttarakhand-faq">
      <FaqPanel showImage={false} heading={<h2 id="uttarakhand-faq">{cmsText("ShootInUttarakhandPage","be0de402d8205943","Frequently asked questions")}</h2>}>
        <div className="standard-faq-list">
          {faqDefaults[page].map(([question, answer]) => <details key={question}>
            <summary>{question}<span aria-hidden="true"><SiteIcon name="chevron" size={16}/></span></summary>
            <p>{answer}</p>
          </details>)}
        </div>
      </FaqPanel>
    </section>

    <section className="uttarakhand-closing" aria-labelledby="uttarakhand-closing">
      <div className="uttarakhand-width">
        <div>
          <h2 id="uttarakhand-closing">{cmsText("ShootInUttarakhandPage","4e924138d155abab","Bring your story to the Himalaya.")}</h2>
          <p>{cmsText("ShootInUttarakhandPage","39ce916dede840fa","Send the script and your dates. We'll reply with locations, a permit plan and an honest schedule.")}</p>
        </div>
        <ShootActions/>
      </div>
    </section>
  </div>;
}
