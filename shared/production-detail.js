export function productionDetailFacts(metadata){
 const directors=(metadata.crew_credits||[])
  .filter(credit=>/^(?:(?:co|film)[ -])?director$/i.test(credit.role?.trim()))
  .map(credit=>credit.name);
 const cast=(metadata.cast_credits||[]).slice(0,3).map(credit=>credit.name);
 const minutes=Number(metadata.runtime_minutes);
 const runtime=Number.isInteger(minutes)&&minutes>0
  ?[minutes>=60&&Math.floor(minutes/60)+'h',minutes%60&&minutes%60+'m'].filter(Boolean).join(' ')
  :'';
 return [
  ['Genre',metadata.genres?.join(', ')],
  ['Runtime',runtime],
  ['Director',[...new Set(directors)].join(', ')],
  ['Starring',cast.join(', ')],
  ['Languages',metadata.language],
  ['Production year',metadata.year],
 ].filter(([,value])=>value);
}

export function productionSynopsis(record){
 const summary=record.summary?.trim()||'';
 const body=record.body?.trim()||'';
 // Older records sometimes repeat the short summary in the full description.
 return {summary,body:body===summary?'':body};
}
