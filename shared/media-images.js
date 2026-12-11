export const compactHeroImageMedia = '(max-width: 700px)';

export function mediaImageUrl(url, view) {
  return view && typeof url === 'string' && /^\/media\/\d+$/.test(url) ? `${url}?view=${view}` : url;
}
