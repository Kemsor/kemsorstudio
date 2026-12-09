import {artistStudioEnquiryPath} from './artist-studio-enquiry.js';
import {partnershipEnquiryHref} from './partnership-enquiry.js';

const enquiry = (category, subject) =>
  `/contact/?category=${category}${subject ? `&subject=${encodeURIComponent(subject)}` : ''}#project-brief`;

export const specialRequestSubject = 'Special request to share a script or idea';
export const specialRequestPath = enquiry('creative', specialRequestSubject);

const forms = {
  terms: /\b(?:(?:which|what) form|where (?:do|can|should) i apply|where (?:is|are) (?:the )?(?:forms?|applications?)|application forms?|enquiry forms?)\b/i,
  answer: 'Choose the form that matches what you want to do. Tell me if it’s for a job, audition, studio shoot, partnership or project pitch and I can point you to the right one.',
  links: [['General and production enquiries', '/contact/#project-brief'], ['Career application', '/career-application/'], ['Casting Calls', '/produce/casting/#casting-calls'], ['Start a FilmDesk plan', '/filmdesk/#fd-visitor-plan']],
};

export const studioTopics = {
  actingSchool: {
    terms: /\b(acting school|acting (?:classes|course|lessons|training)|learn (?:screen )?acting|training (?:for actors|in acting))\b/i,
    answer: 'Use the Acting School enquiry form for questions about classes, dates or fees. It opens the Contact form with Creative enquiry and the Acting School subject already selected.',
    links: [['Acting School enquiry form', enquiry('creative', 'Acting School enquiry')], ['Acting School overview', '/#acting-school']],
  },
  verification: {
    terms: /\b(verif\w* (?:my |your )?email|email verif\w*|verification (?:email|link)|(?:confirm|activate) (?:my |your )?(?:email|account))\b/i,
    answer: 'After registering, open the verification link sent to your email and confirm your address. If you cannot find it, check your spam folder and confirm you entered the right email. If you still need help, contact the studio with the email used to register.',
    links: [['Log in after verification', '/login/'], ['Get help with your account', enquiry('general', 'Account verification help')]],
  },
  status: {
    terms: /\b(?:(?:status|track|check|update) (?:of |on )?(?:my |the )?(?:application|submission|enquiry)|(?:application|submission|enquiry) status|(?:was|has|is) my (?:application|submission|enquiry)|did you receive my|(?:have i|was i|am i) (?:been )?(?:accepted|approved|shortlisted|selected))\b/i,
    answer: 'I can guide you to the next step, but I can’t view private applications, submissions or enquiries. Check the email address you used for a receipt or update. If you contact the studio, include your reference if you have one.',
    links: [['Follow up with the studio', enquiry('general', 'Application or enquiry follow-up')]],
  },

  specialRequest: {
    terms: /\b(special request|unsolicited (?:script|screenplay|pitch)|ask (?:to|about) shar(?:e|ing) (?:my |a )?(?:script|idea))\b/i,
    answer: 'Send the studio a special request with your project title, format, a short logline and what you’d like to share. Use the enquiry form for the initial request and wait for the team to confirm how to send the full material.',
    links: [['Submit a special request', specialRequestPath], ['Start a FilmDesk plan', '/filmdesk/#fd-visitor-plan']],
  },
  development: {
    terms: /\b(story development|script development|script feedback|script coverage|budgeting|scheduling|project packaging|talent attachments?)\b/i,
    answer: 'Choose Story & Script for development, Packaging & Talent for putting a project package together, or Budgeting & Scheduling for defining scope and planning a shoot.',
    links: [['Story & Script', '/develop/story-script/'], ['Packaging & Talent', '/develop/packaging-talent/'], ['Budgeting & Scheduling', '/develop/budgeting-scheduling/'], ['Ask about development', enquiry('creative', 'Development enquiry')]],
  },
  shootProduction: {
    terms: /\b(set design|production design|set construction|shooting on location|on[- ]set (?:services|support))\b/i,
    answer: 'Explore on-location shooting support or set and production design. Share the proposed shoot dates, location and creative brief with the production team.',
    links: [['Shooting on Location', '/produce/shooting-on-location/'], ['Set & Production Design', '/produce/set-production-design/'], ['Send a production enquiry', enquiry('production')]],
  },
  brand: {
    terms: /\b(brand (?:collab\w*|partnership|marketing)|branded content|marketing enquiry)\b/i,
    answer: 'Use the marketing and brand collaboration form. Include the brand, the audience you want to reach and the kind of collaboration you have in mind.',
    links: [['Marketing and brand enquiry', enquiry('brand', 'Brand collaboration')]],
  },
  business: {
    terms: /\b(business (?:enquiry|inquiry|proposal)|vendor|supplier)\b/i,
    answer: 'Send a business enquiry with your company name, the purpose of your message and the best way to reach you.',
    links: [['Business enquiry', enquiry('business')]],
  },
  copyright: {
    terms: /\b(copyright|anti[- ]piracy|pirated|takedown)\b/i,
    answer: 'Use the copyright and anti-piracy enquiry route. Include the title, relevant URLs and details that help the studio identify the material.',
    links: [['Copyright and anti-piracy enquiry', enquiry('copyright')]],
  },
  internship: {
    terms: /\b(internships?|intern application|apply as an intern)\b/i,
    answer: 'Open the career application with Internship selected. Have your résumé and relevant experience ready. The Careers page explains the internship route and lists current openings.',
    links: [['Internship application', '/career-application/?type=internship'], ['Internships at KEMSOR', '/careers/#internships']],
  },
  freelance: {
    terms: /\b(freelanc\w*|crew network|join (?:your|the) crew|work as (?:a |an )?(?:camera operator|technician))\b/i,
    answer: 'Use the Freelance crew application to share your résumé, credits and any relevant reel. If you want to hire crew for a shoot, use the Crew & Equipment page.',
    links: [['Freelance crew application', '/career-application/?type=freelance'], ['Crew & Equipment services', '/produce/crew-equipment/']],
  },
  casting: {
    terms: /\b(casting calls?|auditions?|audition tapes?|acting roles?|apply for (?:a )?role|castings?|(?:role|part) in (?:a |your )?(?:film|movie)|want to act)\b/i,
    answer: 'Open Casting Calls, choose a current call and select Apply now. The application page lists the roles and asks for your contact details, experience and any relevant audition or portfolio links. Requirements can vary by call.',
    links: [['Casting Calls', '/produce/casting/#casting-calls']],
  },
  careers: {
    terms: /\b(careers?|jobs?|job openings?|vacanc(?:y|ies)|internships?|freelanc\w*|work (?:at|for) (?:the studio|kemsor))\b/i,
    answer: 'Open Latest openings to apply for a specific studio role. You can also use the general career application and select a studio job, internship or freelance crew.',
    links: [['Latest openings', '/careers/#openings'], ['Career application', '/career-application/']],
  },
  artistStudio: {
    terms: /\b(headshots?|self[- ]tapes?|artist (?:studio|media)|digital media studio|showreel shoots?|portfolio (?:shoots?|photos?)|reel shoots?|podcast (?:shoots?|recording)|photoshoots?)\b/i,
    answer: 'The Artist & Digital Media Studio offers portfolio shoots, reels and podcasts. Explore the shoot options, or open the enquiry form and tell the team what you need the finished work for.',
    links: [['Open the shoot enquiry form', artistStudioEnquiryPath], ['Explore shoot options', '/artist-digital-media-studio/#artist-shoot-options']],
  },
  artistRegistration: {
    terms: /\b(?:register|sign up|join|create (?:an? |my )?profile)\b.{0,45}\b(?:artist|actor|crew)\b/i,
    answer: 'Choose Artist registration to create a talent profile. Verify your email after registering, then sign in to complete your profile.',
    links: [['Artist registration form', '/join/artist/'], ['Artist login', '/login/artist/']],
  },
  directorRegistration: {
    terms: /\b(?:register|sign up|join|create (?:an? |my )?profile)\b.{0,45}\b(?:director|producer|hirer)\b/i,
    answer: 'Choose Director registration if you’re a director, producer or hiring talent. Verify your email before you sign in.',
    links: [['Director registration form', '/join/director/'], ['Director login', '/login/director/']],
  },
  talent: {
    terms: /\b(talent hunt|find talent|hire|find (?:an? |the )?(?:actors?|artists?|cast|crew)|artist profiles?|shortlist\w*)\b/i,
    answer: 'Sign in to Talent Hunt to browse artist profiles by discipline, location and language. If you want to list yourself as an artist or crew member, use Artist registration.',
    links: [['Talent Hunt', '/talent-hunt/'], ['Register as an artist', '/join/artist/']],
  },
  account: {
    terms: /\b(sign ?up|sign in|log ?in|register|registration|create (?:an? |my )?(?:account|profile)|join (?:kemsor|the network))\b/i,
    answer: 'Choose Artist if you want to create a talent profile, or Director if you’re a director, producer or hiring talent. Open the email verification link after registering, then sign in.',
    links: [['Create an account', '/join/'], ['Log in', '/login/']],
  },
  india: {
    terms: /\b(shoot(?:ing)? in india|uttarakhand(?! story)|india production|fixer services?|film(?:ing)? permits?|(?:filming|shooting) locations?)\b/i,
    answer: 'KEMSOR supports shoots in Uttarakhand with locations, permits, local cast and crew, and logistics. In the shoot enquiry, share the project format, dates, locations or look, and the help you need.',
    links: [['Shoot in Uttarakhand', '/shoot-in-uttarakhand/'], ['Uttarakhand shoot enquiry', enquiry('international', 'Uttarakhand shoot')]],
  },
  lineProduction: {
    terms: /\b(line production|production management|location scouting|locations and logistics|on[- ]location production)\b/i,
    answer: 'For a shoot that needs local planning or on-set support, start with Line Production & Production Management. Include your shoot dates, location and the services you’re looking for in the enquiry.',
    links: [['Line Production', '/produce/line-production/'], ['Locations & Logistics', '/produce/locations-logistics/'], ['Production services enquiry', enquiry('production')]],
  },
  partnerships: {
    terms: /\b(partner with (?:us|you|kemsor)|partner(?:ship)? (?:form|enquir(?:y|ies)|registration)|strategic partnerships?|collaborat\w* (?:with|on a film)|production partners?)\b/i,
    answer: 'Open Partner with Us and choose Filmmakers & Creators, Studios, Co-producers or International Productions. Each route explains what to share and opens the matching enquiry form.',
    links: [['Choose a partnership route', '/partner-with-us/'], ['Strategic partnership enquiry', partnershipEnquiryHref()]],
  },
  scriptSubmission: {
    terms: /\b(?:(?:send|submit|upload|share|pitch)\b.{0,42}\b(?:script|screenplay|film idea|story)|script submission|screenplay submission)\b/i,
    answer: 'Start in FilmDesk with a short brief, including your project’s format, logline and stage. In the signed-in workspace, review your plan and choose what to share with KEMSOR. Use the workspace’s submission options if script sharing is available for your project.',
    links: [['Start a FilmDesk plan', '/filmdesk/#fd-visitor-plan'], ['Story & Script support', '/develop/story-script/'], ['Submit a special request', specialRequestPath]],
  },
  filmdesk: {
    terms: /\b(filmdesk|film desk|private workspace|production workspace|production tool)\b/i,
    answer: 'Start with your role and goal, add a project brief, then enter your contact details to get a starter plan. Sign in for a workspace where you can build and review your production plan, export it or choose what to share with KEMSOR.',
    links: [['Open the FilmDesk starter form', '/filmdesk/#fd-visitor-plan'], ['Open FilmDesk', '/filmdesk/']],
  },
  finance: {
    terms: /\b(financ(?:e|ing|ial)|fund(?:ing|raise)?|invest(?:ors?|ment)?|co[- ]productions?)\b/i,
    answer: 'Start with Finance for production financing and co-production support.',
    links: [['Finance', '/finance/'], ['Finance Structuring', '/finance/finance-structuring/'], ['Co-production', '/finance/co-production/'], ['International Co-productions', '/finance/international-co-productions/'], ['Co-production & financing enquiry', partnershipEnquiryHref('financing')]],
  },
  post: {
    terms: /\b(post[- ]production|edit(?:ing|ors?)|colour grading|color grading|sound mixing|vfx)\b/i,
    answer: 'Post-production covers editing, finishing and other post services.',
    links: [['Post-production', '/post-production/'], ['Ask about post-production', enquiry('production', 'Post-production enquiry')]],
  },
  crew: {
    terms: /\b(equipment|gear rental|camera rental|camera crew|lighting crew|crew and kit)\b/i,
    answer: 'Crew & Equipment explains how the studio supports crew sourcing and production equipment.',
    links: [['Crew & Equipment', '/produce/crew-equipment/']],
  },
  releaseSupport: {
    terms: /\b(distribut(?:ion|ors?)|festival(?:s| submissions?| strategy| circuit)|awards strategy|release (?:support|strategy|plan)|ott (?:release|distribution))\b/i,
    answer: 'KEMSOR has separate routes for distribution and release support, and for festival and awards strategy. Share your format, stage of completion and what you want to achieve with the release.',
    links: [['Distribution & Release Support', '/release/distribution-release-support/'], ['Festival & Awards Strategy', '/release/festival-awards-strategy/'], ['Distribution enquiry', enquiry('distribution')]],
  },
  project: {
    terms: /\b(production services?|production support|develop(?:ing)? (?:a |my )?film|make (?:a |my )?film|scripts?|screenplays?|project briefs?|production compan(?:y|ies))\b/i,
    answer: 'Use the Production services enquiry for a quote or to discuss support. Include your project format, current stage, timing and what you need. Use FilmDesk if you’d like to build a plan from your brief first.',
    links: [['Send a production enquiry', enquiry('production')], ['Start a FilmDesk plan', '/filmdesk/#fd-visitor-plan'], ['Explore production capabilities', '/capabilities/']],
  },
  productions: {
    terms: /\b(uttarakhand story|film slate|films? you (?:make|made)|what (?:films|series)|watch|releases?|productions?)\b/i,
    answer: 'Visit Productions to explore KEMSOR’s films, series, documentaries and shorts.',
    links: [['Productions', '/productions/']],
  },
  news: {
    terms: /\b(news|press|interviews?|announcements?|media kit|newsletters?)\b/i,
    answer: 'News includes studio announcements, production updates and email alerts. Use the contact form for press enquiries.',
    links: [['Studio News', '/news/'], ['Sign up for news alerts', '/news/#get-alerts'], ['Press enquiry form', enquiry('press')]],
  },
  gallery: {
    terms: /\b(gallery|photos?|photographs?|pictures?|videos?|stills)\b/i,
    answer: 'Open the Gallery to browse studio photos and videos.',
    links: [['Gallery', '/gallery/']],
  },
  contact: {
    terms: /\b(contact|enquir(?:y|ies)|inquir(?:y|ies)|whatsapp|email|phone|address|map|reach|speak to)\b/i,
    answer: 'The Contact page has the enquiry form, studio phone numbers, WhatsApp and directions.',
    links: [['Open the enquiry form', '/contact/#project-brief'], ['Phone, WhatsApp and directions', '/contact/']],
  },
  about: {
    terms: /\b(about|founder|leadership|dev raturi|studio history|who (?:are you|runs kemsor))\b/i,
    answer: 'About KEMSOR introduces the studio and its leadership.',
    links: [['About KEMSOR', '/about/'], ['Studio leadership', '/leadership/']],
  },
  forms,
};

const followUp = /^(?:and )?(?:how (?:do|can|should) i (?:apply|start|join|sign up|submit(?: it)?)|how (?:does|will) (?:it|that) work|where (?:do|can|should) i (?:apply|find (?:it|them|the form)|start|submit(?: it)?)|where(?: is|'s) (?:the )?form|(?:send|show) me (?:the )?(?:form|link)|what (?:next|do i need|are the requirements))[?.!]*$/i;

export function studioGuideTopic(question, previousTopic) {
  if (Object.hasOwn(studioTopics, previousTopic) && followUp.test(question)) return previousTopic;
  return Object.keys(studioTopics).find(topic => studioTopics[topic].terms.test(question)) || '';
}

export function studioGuideReply(topic) {
  const selected = Object.hasOwn(studioTopics, topic) ? studioTopics[topic] : null;
  const { answer, links } = selected || {
    answer: 'I can help with KEMSOR’s services and forms. Tell me what you’re trying to do, such as apply for an audition, pitch a film, book a shoot or contact the studio.',
    links: [['Explore KEMSOR’s services', '/capabilities/'], ['Find a page', '/sitemap/'], ['Contact the studio', '/contact/#project-brief']],
  };
  return { topic: selected ? topic : '', answer, links };
}
