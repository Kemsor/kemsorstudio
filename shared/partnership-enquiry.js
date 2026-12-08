export const partnershipOnlyCategories = ['partnerships', 'brand', 'distribution', 'financing', 'partner_registration'];
export const partnershipEnquiryCategories = [...partnershipOnlyCategories, 'business', 'production', 'creative', 'international', 'general'];

export function partnershipEnquiryHref(category = 'partnerships', {route, subject} = {}) {
 const query = new URLSearchParams({category});
 if(route)query.set('route',route);
 if(subject)query.set('subject',subject);
 return `/partner-with-us/?${query}#partnership-enquiry`;
}
