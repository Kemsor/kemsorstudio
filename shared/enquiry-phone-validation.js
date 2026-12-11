import parsePhoneNumber from 'libphonenumber-js/max';
import callingCodes from './country-calling-codes.json' with {type:'json'};

const validCodes=new Set(Object.values(callingCodes).map(code=>`+${code}`));
const dummyNumber=/^(\d)\1+$|^(\d{2,3})\2{3,}$/;

export function enquiryNumber(code,number,country){
 if(!validCodes.has(code)||typeof number!=='string'||number.length>30||!/^[\d ()-]+$/.test(number))return null;
 if(country!==undefined&&(!Object.hasOwn(callingCodes,country)||code!==`+${callingCodes[country]}`))return null;
 const digits=number.replace(/\D/g,'');
 const parsed=country
  ?parsePhoneNumber(digits,{defaultCountry:country,extract:false})
  :parsePhoneNumber(code+digits,{extract:false});
 if(!parsed?.isValid()||`+${parsed.countryCallingCode}`!==code||dummyNumber.test(parsed.nationalNumber))return null;
 return parsed.number;
}

export function enquiryPhoneError(label){
 return `Enter a valid ${label} for the selected country without its country code.`;
}
