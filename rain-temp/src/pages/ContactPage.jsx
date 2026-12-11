import {cmsText} from '../siteContent';
import { ConsentMap } from '../CookieConsent';
import { getStudioContacts } from '../studioContact';
import {studioAddress,studioMapEmbed} from '../studioLocation';
import MotionHeading from '../TextMotion';
import { EditorialHero } from '../EditorialPage';
import { CTA, TextLink } from '../PageUI';
import React,{useEffect} from 'react';
import EnquiryForm from '../EnquiryForm';
import {WorkspaceReturnLink} from '../MemberSession';
import {useCms} from '../CmsContent';
import categories from '../../../shared/enquiry-categories.json';
import {partnershipEnquiryCategories,partnershipOnlyCategories,partnershipEnquiryHref} from '../../../shared/partnership-enquiry.js';
import {specialRequestSubject} from '../../../shared/studio-chat.js';
import './contact-page.css';
const legacyPartnerCategories = {filmmakers:'creative',studios:'distribution','co-producers':'financing','international-productions':'international'};
export function ContactPage() {
 const {settings}=useCms();
 const {email:studioEmail,phone:studioPhone,phoneHref:studioPhoneHref,landline,landlineHref,whatsapp,whatsappHref,website,websiteLabel}=getStudioContacts(settings);
 const params=new URLSearchParams(location.search);
 const selectedCategory=params.get('category');
 const partnerRoute=params.get('partner')||location.hash.slice(1);
 const legacyCategory=Object.hasOwn(legacyPartnerCategories,partnerRoute)?legacyPartnerCategories[partnerRoute]:undefined;
 const partnership=params.get('via')==='partnership'||Boolean(legacyCategory)||partnershipOnlyCategories.includes(selectedCategory);
 const subject=(params.get('subject')||'').slice(0,200);
 const specialRequest=selectedCategory==='creative'&&subject===specialRequestSubject;
 const category=partnershipEnquiryCategories.includes(selectedCategory)?selectedCategory:legacyCategory;
 const partnerForm=import.meta.env.BASE_URL+partnershipEnquiryHref(category,{route:legacyCategory?partnerRoute:undefined,subject}).slice(1);
 useEffect(()=>{if(partnership)location.replace(partnerForm);},[partnership,partnerForm]);
 if(partnership)return <p role="status">Opening the partnership form…</p>;
 const enquiryCategory=Object.hasOwn(categories,selectedCategory)?selectedCategory:'general';
 const address=settings.contact_address&&!/sample|example/i.test(settings.contact_address)?settings.contact_address:studioAddress;
 return <><EditorialHero compact page="contact" eyebrow={cmsText("ContactPage","38eab4e9a0eecaab","CONTACT")} title={cmsText("ContactPage","2100e437109ba54f","General enquiry")} caption="LET’S START A CONVERSATION" description="Tell us about your story, your production or the support you need. Share a few details below, or contact the studio directly." actions={<><CTA href="#project-brief">Send an enquiry</CTA><TextLink href={`mailto:${studioEmail}`}>Email the studio</TextLink></>} foot={<div className="contact-hero-details"><span>Kemsor Studios · Dehradun, Uttarakhand</span><a href={studioPhoneHref}>{studioPhone}</a></div>}/><div className="contact-simple">
  <div className="contact-simple-grid">
   <WorkspaceReturnLink/>
   <section id="project-brief" className="contact-form-column" aria-labelledby="contact-form-title"><MotionHeading as="h2" id="contact-form-title" className="ep-form-heading">{specialRequest?"Special request to share a script or idea":cmsText("ContactPage","6c72d2d9e46ec942","General enquiry")}</MotionHeading>{specialRequest&&<p>Include your project title, format, a short logline and what you’d like to share. The studio can confirm how to send the full material.</p>}<p><a href={import.meta.env.BASE_URL+partnershipEnquiryHref().slice(1)}>Use the partnership enquiry form</a> for co-production, financing, and collaboration enquiries.</p><EnquiryForm standalone requireContactNumbers showHeading={false} initialCategory={enquiryCategory} initialSubject={subject}/></section>
   <aside className="contact-details" aria-labelledby="contact-details-title"><MotionHeading as="h2" id="contact-details-title">{cmsText("ContactPage","c4f0efba9892596f","Contact details")}</MotionHeading>{settings.contact_note&&<p className="contact-sample-label">{settings.contact_note}</p>}<dl><dt>{cmsText("ContactPage","5f434e833a259cc5","Email")}</dt><dd>{<a href={`mailto:${studioEmail}`}>{studioEmail}</a>}</dd>{landline&&<><dt>{cmsText("ContactPage","contact-landline-label","Landline")}</dt><dd><a href={landlineHref}>{landline}</a></dd></>}<dt>{cmsText("ContactPage","5d7f8cc7fd7df74f","Mobile (calls only)")}</dt><dd><a href={studioPhoneHref}>{studioPhone}</a></dd>{whatsapp&&<><dt>{cmsText("ContactPage","contact-whatsapp-label","WhatsApp only")}</dt><dd><a href={whatsappHref} target="_blank" rel="noopener noreferrer">{whatsapp}</a></dd></>}{website&&<><dt>{cmsText("ContactPage","contact-website-label","Website")}</dt><dd><a href={website} target="_blank" rel="noopener noreferrer">{websiteLabel}</a></dd></>}<dt>{cmsText("ContactPage","93223b77aec35cff","Address")}</dt><dd style={{whiteSpace:'pre-line'}}>{address}</dd></dl>
    <MotionHeading as="h2">{cmsText("ContactPage","0822e7f0e843498a","Find the studio")}</MotionHeading><p className="contact-map-caption">{settings.map_caption||'Dehradun, Uttarakhand'}</p><ConsentMap className="studio-location-map" title={cmsText("ContactPage","2b4e55daf55c6b21","Google Map showing Kemsor Studios in Dehradun")} src={settings.map_location&&!/sample|mumbai/i.test(settings.map_location)?`https://maps.google.com/maps?q=${encodeURIComponent(settings.map_location)}&z=15&output=embed`:studioMapEmbed} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/>

   </aside>
  </div>
 </div></>;
}
export default ContactPage;
