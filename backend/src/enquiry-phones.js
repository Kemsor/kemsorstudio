import callingCodes from '../../shared/country-calling-codes.json' with {type:'json'};

const validCodes=new Set(Object.values(callingCodes).map(code=>`+${code}`));

function readNumber(code,number,label){
 const validInput=typeof number==='string'&&number.length<=30&&/^[\d ()-]+$/.test(number);
 const digits=validInput?number.replace(/\D/g,''):'';
 if(!validCodes.has(code)||digits.length<4||code.length+digits.length>16){
  throw Object.assign(new Error(`Choose a country code and enter a valid ${label} without the country code.`),{status:422});
 }
 return code+digits;
}

export function enquiryPhones(body){
 if(!['contact_phone_code','contact_phone','whatsapp_code','whatsapp'].some(key=>Object.hasOwn(body,key))){
  return {contactPhone:null,whatsapp:null};
 }
 return {
  contactPhone:readNumber(body.contact_phone_code,body.contact_phone,'contact number'),
  whatsapp:readNumber(body.whatsapp_code,body.whatsapp,'WhatsApp number')
 };
}
