import callingCodes from '../../shared/country-calling-codes.json' with {type:'json'};

const validCodes=new Set(Object.values(callingCodes).map(code=>`+${code}`));

function readNumber(code,number,label,field){
 const validInput=typeof number==='string'&&number.length<=30&&/^[\d ()-]+$/.test(number);
 const digits=validInput?number.replace(/\D/g,''):'';
 if(!validCodes.has(code)||digits.length<4||code.length+digits.length>16){
  const message=`Choose a country code and enter a valid ${label} without the country code.`;
  throw Object.assign(new Error(message),{status:422,fields:{[field]:message}});
 }
 return code+digits;
}

export function enquiryPhones(body){
 if(!['contact_phone_code','contact_phone','whatsapp_code','whatsapp'].some(key=>Object.hasOwn(body,key))){
  return {contactPhone:null,whatsapp:null};
 }
 const whatsapp=body.whatsapp;
 const hasWhatsApp=whatsapp!=null&&(typeof whatsapp!=='string'||whatsapp.trim()!=='');
 return {
  contactPhone:readNumber(body.contact_phone_code,body.contact_phone,'contact number','contact_phone'),
  whatsapp:hasWhatsApp?readNumber(body.whatsapp_code,whatsapp,'WhatsApp number','whatsapp'):null
 };
}
