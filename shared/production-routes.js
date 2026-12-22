// The original format pages now live within the production guide.
export function productionDestination(url) {
  const match = url.match(/^\/what-we-make(?:\/(feature-films|series-ott|documentaries|short-films))?(?:\/index\.html|\/)?(\?[^#]*)?(?:#.*)?$/);
  if (!match) return null;
  return '/productions/' + (match[2] || '') + '#' + (match[1] || 'what-we-make');
}
