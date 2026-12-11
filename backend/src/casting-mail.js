import {brandedEmail,safeEmailUrl} from './email-templates.js';
import {rows} from './db.js';
import {defaultSiteUrl,siteOrigin} from '../../rain-temp/src/seo.js';
const oneLine=value=>String(value??'').replace(/\s+/g,' ').trim();
export function castingMail(application,account,status,eventId){
 const reference=`CAST-${String(application.id).padStart(6,'0')}`;
 const received=status==='submitted';
 if(!received&&!['shortlisted','rejected'].includes(status))return null;
 const headline=received?'Casting application received':status==='shortlisted'?'Your casting application has been shortlisted':'Update on your casting application';
 const copy=received?'Thank you for applying to Kemsor Studios. The casting team has received your application. If we need more information or would like to arrange an audition, we’ll contact you using the details you provided.':status==='shortlisted'?'Your application has been shortlisted. The casting team will contact you if further information or an audition is required. This is not a final casting confirmation.':'Thank you for your interest. Your application has not been selected for this role. We appreciate the time you took to apply.';
 return {key:received?`${reference}-RECEIVED`:`${reference}-${status.toUpperCase()}-${eventId}`,subject:`${headline} | ${reference}`,body:`Hello ${oneLine(account.name)||'there'},\n\n${copy}\n\nCasting call: ${oneLine(application.call_title)}\nRole: ${oneLine(application.role_name)}\nReference: ${reference}${account.guest_email?'':`\n\nTrack your application:\n${siteOrigin(process.env.SITE_URL||defaultSiteUrl)}/profile/#applications`}\n\nKemsor Studios`};
}
export async function queueCastingMail(connection,application,account,status,eventId=null){
 const mail=castingMail(application,account,status,eventId);if(!mail)return;
 await rows(connection,'INSERT INTO cms_email_outbox(receipt_key,recipient,subject,body,available_at,casting_application_id,casting_event_id,created_at) VALUES(?,?,?,?,UTC_TIMESTAMP(),?,?,UTC_TIMESTAMP())',[mail.key,account.email,mail.subject,mail.body,application.id,eventId]);
}
export function castingMailHtml(mail){
 const receipt=mail.receipt_key?.match(/^(CAST-\d+)-(RECEIVED|SHORTLISTED-\d+|REJECTED-\d+)$/);
 if(!receipt)return undefined;
 const [,reference,kind]=receipt;
 const paragraphs=mail.body.split(/\n\s*\n/);
 const detailsIndex=paragraphs.findIndex(paragraph=>paragraph.startsWith('Casting call: '));
 const details=paragraphs[detailsIndex]?.match(/^Casting call: (.+)\r?\nRole: (.+)\r?\nReference: CAST-\d+$/);
 const target=details?paragraphs.find(paragraph=>paragraph.startsWith('Track your application:\n'))?.split('\n')[1]:null;
 const tracking=safeEmailUrl(target,url=>url.pathname==='/profile/'&&url.hash==='#applications');
 return brandedEmail({
  section:'Casting team',title:mail.subject.split(' | ')[0],
  body:(details?paragraphs.slice(0,detailsIndex):paragraphs).join('\n\n'),
  detailsLabel:'APPLICATION DETAILS',
  details:[...(details?[['Casting call',details[1]],['Role',details[2]]]:[]),['Reference',reference]],
  action:tracking?{label:'Track your application',href:tracking}:undefined,
  next:!tracking&&kind==='RECEIVED'?'Keep this reference handy if you contact the casting team.':undefined,
 });
}
