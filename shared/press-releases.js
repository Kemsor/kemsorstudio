export function isPressRelease(metadata){
 const categories=Array.isArray(metadata?.categories)?metadata.categories:[metadata?.category];
 return categories.some(category=>typeof category==='string'&&/^pressreleases?$/.test(category.toLowerCase().replace(/[^a-z]/g,'')));
}

export function studioNewsHref(slug,base='/'){
 return `${base}news/${encodeURIComponent(slug)}/`;
}
