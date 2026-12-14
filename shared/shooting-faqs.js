import defaults from './inner-faq-defaults.json' with {type:'json'};

// Preserve the original copy editor fields when the FAQ editor has no override.
const legacyFields=[
 ['3119d575dade4f02','9985628fcb06599f'],
 ['f5676832acc2a55e','ec88c2b0938ed814'],
 ['cff7ade2bc82d5ca','38945be25760e734'],
];
export function shootingFaqs(faq,copy){
 if(Array.isArray(faq?.items))return faq.items;
 return defaults['shooting-on-location'].map((pair,index)=>pair.map((value,column)=>{
  const key=legacyFields[index]?.[column];
  return key&&typeof copy?.[key]==='string'?copy[key]:value;
 }));
}
