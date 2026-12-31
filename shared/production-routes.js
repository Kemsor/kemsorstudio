// The original format pages now live within the production guide.
export function productionDestination(url) {
  const match = url.match(/^\/what-we-make(?:\/(feature-films|series-ott|documentaries|short-films))?(?:\/index\.html|\/)?(\?[^#]*)?(?:#.*)?$/);
  if (!match) return null;
  return '/productions/' + (match[2] || '') + '#' + (match[1] || 'what-we-make');
}

const retiredServices = new Map([
  ...[
    '/services', '/capabilities', '/develop', '/develop/story-script',
    '/develop/packaging-talent', '/develop/budgeting-scheduling',
    '/produce', '/produce/line-production', '/produce/casting',
    '/produce/locations-logistics', '/produce/crew-equipment',
    '/produce/set-production-design', '/produce/shooting-on-location',
  ].map(path => [path, '/production-services/']),
  ...[
    '/finance', '/finance/finance-structuring', '/finance/co-production',
    '/finance/international-co-productions',
  ].map(path => [path, '/co-productions/']),
  ['/release', '/release/distribution-release-support/'],
]);

// Only match retired pages. Both children under /release/ are still public.
export function legacyDestination(url) {
  const [, path, suffix] = url.match(/^([^?#]*)(.*)$/s);
  const destination = retiredServices.get(path.replace(/\/(?:index\.html)?$/, ''));
  if (!destination) return productionDestination(url);
  if (path.match(/^\/(services|capabilities)\/?$/) && suffix === '#capability-post') {
    return '/post-production/';
  }
  return destination + suffix;
}
