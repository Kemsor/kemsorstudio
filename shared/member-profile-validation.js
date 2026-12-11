export const profileNameMinimum=2;
export const profileIntroductionMinimum=20;

const letter=/\p{L}/u;
const textFields={
 city:'City',
 profession:'Profession',
 languages:'Languages',
 skills:'Skills',
};

export function memberProfileErrors(profile){
 const fields={};
 const name=profile.name.trim();
 const introduction=profile.bio.trim();
 if([...name].length<profileNameMinimum||!letter.test(name)){
  fields.name='Enter a professional name of at least 2 characters that includes a letter.';
 }
 if(introduction&&([...introduction].length<profileIntroductionMinimum||!letter.test(introduction))){
  fields.bio='Enter an introduction of at least 20 characters that includes a letter, or leave it blank.';
 }
 for(const [field,label] of Object.entries(textFields)){
  if(profile[field]?.trim()&&!letter.test(profile[field]))fields[field]=`${label} must include at least one letter.`;
 }
 return fields;
}
