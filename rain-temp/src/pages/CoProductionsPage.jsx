import React, { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, Check, Coins, Film, Globe2, MapPin, Users } from 'lucide-react';
import ManagedHero from '../ManagedHero';
import { CTA, TextLink } from '../PageUI';
import StudioImage from '../StudioImage';
import FaqPanel from '../FaqPanel';
import SiteIcon from '../SiteIcon';
import { partnershipEnquiryHref } from '../../../shared/partnership-enquiry.js';
import './co-productions.css';

const enquiry = partnershipEnquiryHref('financing');

const decisions = [
  ["Final creative say", "Who locks the script and the cut when partners disagree."],
  ["Contributions", "Cash, services, crew, locations or rights, and what each is valued at."],
  ["Day-to-day control", "Who runs the set and signs off on spend during the shoot."],
  ["Disputes", "Who a disagreement goes to, and how fast it has to be settled."],
  ["Credits", "Order, size and placement, on screen and on the poster."],
  ["Delivery and release", "Who delivers to festivals, distributors and platforms, and who controls the release."],
];

const brief = [
  "The creative vision, in plain words everyone signs",
  "A contributions matrix: each partner, what they put in, and its value",
  "Who is responsible for what, from pre-production to delivery",
  "The decision path: who signs off on what, and by when",
  "One budget and one schedule for the whole production",
  "The release plan",
];

const crossBorder = [
  ["The story", "Each partner pictures a different film", "Creative goals agreed in writing, in one shared language, before pre-production"],
  ["The money", "Budgets in different currencies and formats that nobody can compare", "One budget, presented so every partner can read it and report from it"],
  ["The people", "Crew from several countries, each used to their own way of working", "Clear roles, and one production lead on set"],
  ["The footage", "Shoot in one country, post in another, and files lost in between", "Delivery specs agreed up front for every handover"],
];

const roles = [
  ["Co-producing partner", "We put resources into the film and share in it"],
  ["Production partner", "We run the shoot and the crew, usually in Uttarakhand"],
  ["Alignment partner", "We keep every partner working to the same plan, from first meeting to delivery"],
];

const steps = [
  ["Match", "We find out what each partner wants from the film, and tell you honestly if the fit isn’t there."],
  ["Align", "We work through the six decisions until every partner has answered them."],
  ["Document", "The Partner Alignment Brief goes to every partner and their lawyers."],
  ["Produce", "We split the work as agreed and deliver it as one production."],
];

const audience = [
  "Producers who have a project but not the whole budget",
  "Studios and production companies pooling slates or strengths",
  "International producers and platforms who need an Indian partner on the ground",
  "Indian creators taking a story to partners abroad",
  "Financiers who want to see a plan before they commit",
];

const questions = [
  ["Can our contribution be services rather than cash?", "Yes. Crew, equipment, locations, post-production or rights can count, as long as every partner agrees what they’re worth and that value goes in the brief."],
  ["What happens if a partner pulls out mid-production?", "The co-production agreement your lawyers draft should cover exit terms. The brief makes that easier, because each partner’s contribution and responsibilities are already written down, so you know what has to be replaced."],
  ["Can we bring our own heads of department to India?", "Yes. Many international partners bring a director of photography, a production designer or a producer of their own. We fill the rest of the crew locally and plan how the two teams work together."],
];

const cities = [
  ['London', 'Europe/London'], ['Mumbai', 'Asia/Kolkata'], ['Singapore', 'Asia/Singapore']
].map(([name, timeZone]) => ({
  name, format: new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit' })
}));

function PartnerClocks() {
  const [now, setNow] = useState(null);
  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(timer);
  }, []);
  return <div className="copro-clocks" role="group" aria-label="Local time in each city">
    {cities.map(({name, format}) => {
      const time = now && format.format(now);
      const [hour, minute] = time ? time.split(':').map(Number) : [0, 0];
      return <div key={name}>
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="48" stroke="#d8bd8c" fill="white"/>
          <circle cx="50" cy="50" r="42" fill="none" stroke="#c9bda9" pathLength="60" strokeDasharray=".25 .75" strokeWidth="3"/>
          {Array.from({length:12}, (_,i) => <path key={i} d="M50 6v7" stroke="#765425" strokeWidth="2" transform={`rotate(${i*30} 50 50)`}/>)}
          {time && <g strokeLinecap="round">
            <path d="M50 50V27" stroke="#231a12" strokeWidth="4" transform={`rotate(${hour*30+minute/2} 50 50)`}/>
            <path d="M50 56V17" stroke="#a86b13" strokeWidth="2.5" transform={`rotate(${minute*6} 50 50)`}/>
            <circle cx="50" cy="50" r="3" fill="#231a12"/>
          </g>}
        </svg>
        <strong>{name}</strong><time>{time || '––:––'}</time>
      </div>;
    })}
  </div>;
}

function DecisionList() {
  const [checked, setChecked] = useState([]);
  return <section className="copro-review" id="decisions">
    <div>
      <span className="copro-label">Pre-production checklist</span>
      <h2>Six things to agree <em>before the shoot</em></h2>
      <p>Co-productions rarely fall apart over the creative work. They fall apart over the cut nobody approved, the credit someone expected, or the bill nobody owned. These six decisions get settled in writing first.</p>
      <div className="copro-progress">
        <span role="status">{checked.length} of {decisions.length} reviewed</span>
        {checked.length > 0 && <button type="button" onClick={() => setChecked([])}>Reset</button>}
        <div><span style={{width: checked.length / decisions.length * 100 + '%'}}/></div>
      </div>
    </div>
    <ol className="copro-decisions">
      {decisions.map(([title, copy], index) => <li key={title}>
        <label>
          <span aria-hidden="true">0{index+1}</span>
          <span><strong>{title}</strong>{copy}</span>
          <input type="checkbox" checked={checked.includes(title)} onChange={event => {
            const add = event.target.checked;
            setChecked(prev => add ? [...prev, title] : prev.filter(t => t !== title));
          }}/>
        </label>
      </li>)}
    </ol>
  </section>;
}

const roleImages = ['cross-team-production', 'location-camera-team', 'studio-team-discussion'];
const borderIcons = [BookOpen, Coins, Users, Film];

function PartnershipLink() {
  return <CTA href={enquiry}>Start a partnership conversation</CTA>;
}

export default function CoProductionsPage() {
  return <>
    <ManagedHero className="copro-hero" title="Co-Productions"
      description="Make it together. Agree it first. We partner with producers in India and abroad, and settle who pays, decides and delivers before the camera rolls."
      action={<PartnershipLink/>}/>
    <div className="copro">
      <section className="copro-opening">
        <div className="copro-pair">
          <div>
            <span className="copro-label">Partnerships</span>
            <h2>Indian and <em>international partners</em></h2>
            <p>The partner might be a production house in Mumbai, a platform in Singapore or a producer in London. The film is shared, and so are the bills, the decisions and the money that comes back. Whoever the partner is, the job starts the same way: write down who brings what and who decides what, while everyone still agrees.</p>
          </div>
          <PartnerClocks/>
        </div>
        <div className="copro-pair copro-regions">
          <div>
            <h3><MapPin aria-hidden="true"/>Within India</h3>
            <p>Two Indian companies, one film. A typical case: one side has the script, the director and part of the budget. The other brings the rest of the money, or the production itself: crew, locations, equipment, the shoot. We help you put a value on each side’s share so the split reflects what was really put in.</p>
          </div>
          <div>
            <h3><Globe2 aria-hidden="true"/>Across borders</h3>
            <p>This runs both ways.</p>
            <ul>
              <li><strong>Into India.</strong> A foreign producer or platform wants to shoot here and needs an Indian partner who can actually run the set. We bring locations, crew, casting and line production from our base in Uttarakhand.</li>
              <li><strong>Out of India.</strong> An Indian creator has a story with an audience abroad. We help turn it into a budget and production plan that a foreign producer or financier can read without needing a translator.</li>
            </ul>
          </div>
        </div>
      </section>
      <section className="copro-split">
        <StudioImage src="/assets/supplied/collection/dolly-crew-1600.webp" alt="" loading="lazy" sizes="(max-width: 760px) 90vw, 42vw"/>
        <div>
          <h2>Why share <em>a film?</em></h2>
          <p>A partner spreads the budget, so nobody has to fund the whole film alone. A partner also spreads the risk: if the film underperforms, no one company takes the full loss.</p>
          <p>Just as useful is what partners bring besides money. One brings the story, another the production team, a third the audience and the markets to sell into.</p>
        </div>
      </section>
      <DecisionList/>
      <section className="copro-split">
        <div>
          <h2>The Partner <em>Alignment Brief</em></h2>
          <p>Those six answers go into one document every partner signs off on before money moves. It sets out:</p>
          <ul className="copro-checks">{brief.map(item => <li key={item}><Check aria-hidden="true"/>{item}</li>)}</ul>
          <p>It isn’t a contract. It is the production-side detail your lawyers draft the co-production agreement from, so they aren’t guessing at how the film will actually be made.</p>
        </div>
        <StudioImage src="/assets/supplied/collection/slate-and-workspace-1600.webp" alt="" loading="lazy" sizes="(max-width: 760px) 90vw, 42vw"/>
      </section>
      <section>
        <h2 id="border-title">Working <em>across borders</em></h2>
        <p>An international co-production has every problem a domestic one has, plus currencies, languages and a time difference. Four things cross the border, and each needs a plan.</p>
        <table aria-labelledby="border-title">
          <thead><tr><th scope="col">What moves</th><th scope="col">What goes wrong</th><th scope="col">What we do</th></tr></thead>
          <tbody>{crossBorder.map(([subject, issue, plan], index) => <tr key={subject}>
            <th scope="row"><span>{React.createElement(borderIcons[index], {"aria-hidden":true})}{subject}</span></th>
            <td><strong aria-hidden="true">What goes wrong</strong>{issue}</td>
            <td><strong aria-hidden="true">What we do</strong>{plan}</td>
          </tr>)}</tbody>
        </table>
        <div className="copro-pair copro-notes">
        <div><h3>Keeping in touch</h3><p>When your partner’s working day starts as yours ends, small decisions stall for days. So we agree up front how often updates go out. Each partner gets one named KEMSOR contact, and every decision is written down, so nobody wakes up to a change they didn’t approve.</p></div>
        <div><h3>Treaties and incentives</h3>
        <p>India has official co-production agreements with several countries, and treaty films can qualify for government incentives. If your project might qualify, we prepare the production-side material the application needs: budget, schedule, crew plan and location plan. You, your partners and your legal advisors confirm eligibility and file.</p></div>
        </div>
      </section>
      <section>
        <h2>Three ways <em>we come in</em></h2>
        <div className="copro-roles">
          {roles.map(([title, copy], index) => <div key={title}>
            <StudioImage src={`/assets/supplied/collection/${roleImages[index]}-960.webp`} alt="" loading="lazy" sizes="(max-width: 760px) 90vw, 30vw"/>
            <h3>{title}</h3><p>{copy}.</p>
          </div>)}
        </div>
      </section>
      <section className="copro-pair copro-process">
        <div>
          <h2>How it works</h2>
          <ol>{steps.map(([title, copy]) => <li key={title}><strong>{title}</strong>{copy}</li>)}</ol>
          <TextLink href="/production-services/">See Production Services</TextLink>
        </div>
        <div>
          <h2>Who it’s for</h2>
          <ul className="copro-checks">{audience.map(item => <li key={item}><ArrowRight aria-hidden="true"/>{item}</li>)}</ul>
        </div>
      </section>
    </div>
    <section data-managed-faq className="standard-faq-simple" id="questions" aria-labelledby="copro-faq">
      <FaqPanel heading={<h2 id="copro-faq">Frequently Asked Questions</h2>}>
        <div className="standard-faq-list">
          {questions.map(([question, answer]) => <details key={question}>
            <summary>{question}<span aria-hidden="true"><SiteIcon name="chevron" size={16}/></span></summary>
            <p>{answer}</p>
          </details>)}
        </div>
      </FaqPanel>
    </section>
    <div className="copro">
      <section className="copro-end">
        <h2>Have a film that needs a partner?</h2>
        <p>Send us a logline, your budget range, and who is already attached. We’ll reply with whether, and how, we can come in.</p>
        <div><PartnershipLink/><TextLink href="/productions/">See our productions</TextLink></div>
        <small>KEMSOR does not provide legal, tax or investment advice, or confirm eligibility for treaties or incentives.</small>
      </section>
    </div>
  </>;
}
