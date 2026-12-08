export function isInternshipOpportunity(entry){
 return String(entry.metadata?.role||'').trim().toLowerCase()==='internship';
}

export function isPublicCareerOpportunity(entry){
 return entry?.type==='career'&&
  !/^(?:sample|dummy|example|test)(?:-|$)/i.test(entry.slug||'')&&
  !/^(?:sample|dummy|example)\b/i.test(entry.title)&&
  !/sample|example/i.test(entry.metadata?.category||'');
}
