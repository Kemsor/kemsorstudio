import {enquiryNumber,enquiryPhoneError} from '../../shared/enquiry-phone-validation.js';

function readNumber(body,field,label){
 const value=enquiryNumber(body[field+'_code'],body[field],body[field+'_country']);
 if(!value){
  const message=enquiryPhoneError(label);
  throw Object.assign(new Error(message),{status:422,fields:{[field]:message}});
 }
 return value;
}

export function enquiryPhones(body){
 if(!['contact_phone_code','contact_phone','whatsapp_code','whatsapp'].some(key=>Object.hasOwn(body,key))){
  return {contactPhone:null,whatsapp:null};
 }
 const whatsapp=body.whatsapp;
 const hasWhatsApp=whatsapp!=null&&(typeof whatsapp!=='string'||whatsapp.trim()!=='');
 return {
  contactPhone:readNumber(body,'contact_phone','contact number'),
  whatsapp:hasWhatsApp?readNumber(body,'whatsapp','WhatsApp number'):null
 };
}
