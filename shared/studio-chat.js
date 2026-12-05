export const studioTopics = {
  casting: {
    terms: /\b(casting calls?|auditions?|acting roles?|apply for (?:a )?role|castings?|(?:role|part) in (?:a |your )?(?:film|movie)|want to act)\b/i,
    answer: 'Open Casting Calls, choose an open role and select Apply now to see its requirements and application form.',
    links: [['Casting Calls', '/produce/casting/#casting-calls']],
  },
  careers: {
    terms: /\b(careers?|jobs?|job openings?|vacanc(?:y|ies)|internships?|freelanc\w*|work (?:at|for) (?:the studio|kemsor))\b/i,
    answer: 'Careers is the place to check studio openings, internships and freelance opportunities.',
    links: [['Careers', '/careers/']],
  },
  talent: {
    terms: /\b(talent hunt|find talent|hire|find (?:an? |the )?(?:actors?|artists?|cast|crew)|artist profiles?|shortlist\w*)\b/i,
    answer: 'Sign in to Talent Hunt to browse artist profiles and filter by discipline, location and language.',
    links: [['Talent Hunt', '/talent-hunt/']],
  },
  account: {
    terms: /\b(sign ?up|sign in|log ?in|register|registration|create (?:an? |my )?(?:account|profile)|join (?:kemsor|the network))\b/i,
    answer: 'Choose Artist or Director when creating a Talent Network account or signing in.',
    links: [['Create an account', '/join/'], ['Log in', '/login/']],
  },
  india: {
    terms: /\b(shoot(?:ing)? in india|india production|line production|film permits?|(?:filming|shooting) locations?|location scouting|international productions?)\b/i,
    answer: 'Kemsor supports shoots in Uttarakhand with locations, permits, crew and local production services.',
    links: [['Shoot in Uttarakhand', '/shoot-in-uttarakhand/']],
  },
  finance: {
    terms: /\b(financ(?:e|ing|ial)|fund(?:ing|raise)?|invest(?:ors?|ment)?|co[- ]productions?)\b/i,
    answer: 'Start with Finance for production financing and co-production support.',
    links: [['Finance', '/finance/']],
  },
  post: {
    terms: /\b(post[- ]production|edit(?:ing|ors?)|colour grading|color grading|sound mixing|vfx)\b/i,
    answer: 'Post-production covers editing, finishing and other post services.',
    links: [['Post-production', '/post-production/']],
  },
  crew: {
    terms: /\b(equipment|gear rental|camera rental|camera crew|lighting crew|crew and kit)\b/i,
    answer: 'Crew & Equipment explains how the studio supports crew sourcing and production equipment.',
    links: [['Crew & Equipment', '/produce/crew-equipment/']],
  },
  artistStudio: {
    terms: /\b(headshots?|self[- ]tapes?|audition tapes?|artist studio|artist media|showreel shoots?|portfolio shoots?)\b/i,
    answer: 'Visit the Artist & Digital Media Studio to explore portfolio shoots and artist media services.',
    links: [['Artist & Digital Media Studio', '/artist-digital-media-studio/']],
  },
  project: {
    terms: /\b(production services?|production support|develop(?:ing)? (?:a |my )?film|make (?:a |my )?film|scripts?|screenplays?|project briefs?|production compan(?:y|ies))\b/i,
    answer: 'Explore the studio’s production services, then share your project stage and the support you need through the enquiry form.',
    links: [['Production capabilities', '/capabilities/'], ['Send an enquiry', '/contact/#project-brief']],
  },
  productions: {
    terms: /\b(uttarakhand story|film slate|films? you (?:make|made)|what (?:films|series)|watch|releases?|productions?)\b/i,
    answer: 'Visit Productions to explore KEMSOR’s films, series, documentaries and shorts.',
    links: [['Productions', '/productions/']],
  },
  news: {
    terms: /\b(news|press|interviews?|announcements?|media kit|newsletters?)\b/i,
    answer: 'News includes studio announcements, production updates and email alerts. Use the contact form for press enquiries.',
    links: [['Studio News', '/news/'], ['Press enquiries', '/contact/?category=press']],
  },
  gallery: {
    terms: /\b(gallery|photos?|photographs?|pictures?|videos?|stills)\b/i,
    answer: 'Open the Gallery to browse studio photos and videos.',
    links: [['Gallery', '/gallery/']],
  },
  filmdesk: {
    terms: /\b(filmdesk|film desk|private workspace|production workspace|production tool)\b/i,
    answer: 'FilmDesk is the studio’s workspace for developing and planning productions.',
    links: [['FilmDesk', '/filmdesk/']],
  },
  contact: {
    terms: /\b(contact|enquir(?:y|ies)|inquir(?:y|ies)|whatsapp|email|phone|address|map|reach|speak to)\b/i,
    answer: 'The Contact page has the enquiry form, studio phone numbers, WhatsApp and directions.',
    links: [['Contact the studio', '/contact/']],
  },
  about: {
    terms: /\b(about|founder|leadership|dev raturi|studio history|who (?:are you|runs kemsor))\b/i,
    answer: 'About KEMSOR introduces the studio and its leadership.',
    links: [['About KEMSOR', '/about/']],
  },
};

const followUp = /^(?:and |what about )?(?:how (?:do|can|should) i (?:apply|start|join|sign up)|how (?:does|will) (?:it|that) work|where (?:do|can) i (?:apply|find (?:it|them)|start)|what (?:next|do i need|are the requirements))\??$/i;

export function studioGuideTopic(question, previousTopic) {
  if (Object.hasOwn(studioTopics, previousTopic) && followUp.test(question)) return previousTopic;
  return Object.keys(studioTopics).find(topic => studioTopics[topic].terms.test(question)) || '';
}

export function studioGuideReply(topic) {
  const selected = Object.hasOwn(studioTopics, topic) ? studioTopics[topic] : null;
  const { answer, links } = selected || {
    answer: 'I can help you find your way around KEMSOR. Are you looking for an audition, an artist, production support or the studio’s contact details?',
    links: [['Casting Calls', '/produce/casting/#casting-calls'], ['Talent Hunt', '/talent-hunt/'], ['Contact', '/contact/']],
  };
  return { topic: selected ? topic : '', answer, links };
}
