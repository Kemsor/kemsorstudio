export const artistStudioEnquiryPath = '/artist-digital-media-studio/enquiry/';
export const artistStudioEnquirySubject = 'Artist & Digital Media Studio';
export const artistStudioGoals = {
 portfolio:'Getting cast',
 photoshoot:'Getting signed or booked',
 reels:'Growing an audience',
 podcast:'Launching a podcast',
 undecided:'Not sure yet',
};
export const artistStudioShootGoals = Object.values(artistStudioGoals);

export function artistStudioEnquiryHref(goal) {
 return goal?`${artistStudioEnquiryPath}?${new URLSearchParams({goal})}`:artistStudioEnquiryPath;
}
