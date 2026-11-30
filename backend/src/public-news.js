import { Router } from 'express';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { rows, json } from './db.js';
import { websiteDirectory } from './website.js';
import { richTextHtml, safeRichLink } from '../public/rich-text-core.js';
import { studioNewsHref } from '../../shared/press-releases.js';
import { pageSeo, schemaJson, seoMetaTags } from '../../rain-temp/src/seo.js';

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));

function articleBody(story) {
  try {
    if (story.metadata.rich_text) return richTextHtml(story.metadata.rich_text);
  } catch {
    // Older invalid formatting can still be served as plain paragraphs.
  }
  return String(story.body || '').split(/\n\s*\n/).filter(Boolean).map(text => `<p>${escape(text)}</p>`).join('');
}

function articleSeo(story) {
  const seo = pageSeo('press-media', {
    origin: 'https://kemsorstudio.com',
    href: studioNewsHref(story.slug),
    label: story.title,
    title: story.metadata.seo_title || `${story.title} | Kemsor Studios`,
    description: story.metadata.seo_description || story.summary || story.title,
  });
  seo.ogType = 'article';
  if (story.image_url) {
    seo.image = new URL(story.image_url, seo.canonical).href;
    seo.imageAlt = story.image_alt || story.title;
  }
  const graph = seo.schema['@graph'];
  const articleId = `${seo.canonical}#article`;
  graph[2].mainEntity = { '@id': articleId };
  graph[3].itemListElement.splice(1, 0, {
    '@type': 'ListItem', position: 2, name: 'News', item: new URL('/news/', seo.canonical).href,
  });
  graph[3].itemListElement[2].position = 3;
  graph.push({
    '@type': 'NewsArticle', '@id': articleId, mainEntityOfPage: { '@id': graph[2]['@id'] },
    headline: story.title, description: seo.description, publisher: { '@id': graph[0]['@id'] },
    datePublished: story.published_at, dateModified: story.updated_at,
    ...(story.image_url ? { image: seo.image } : {}),
  });
  return seo;
}

function articleHtml(story) {
  const { metadata } = story;
  const image = story.image_url ? `<img src="${story.image_url}" alt="${escape(story.image_alt)}">` : '';
  const photo = /^\/media\/\d+$/.test(metadata.article_photo_url || '')
    ? `<figure><img src="${metadata.article_photo_url}" alt="${escape(metadata.article_photo_alt)}" loading="lazy"></figure>` : '';
  const pdf = safeRichLink(metadata.pdf_url);
  return `<main><article class="news-article"><a href="/news/">Back to News</a><h1>${escape(story.title)}</h1>${story.summary ? `<p>${escape(story.summary)}</p>` : ''}${image}${articleBody(story)}${photo}${pdf ? `<a href="${escape(pdf)}">Download PDF</a>` : ''}</article></main>`;
}

export function publicNewsRouter(db, directory = websiteDirectory) {
  const router = Router();
  router.get('/news/:slug', async (req, res) => {
    const { slug } = req.params;
    const notFound = () => res.status(404).set('X-Robots-Tag', 'noindex').send('News article not found.');
    if (slug === 'index.html') {
      const queryIndex = req.originalUrl.indexOf('?');
      return res.redirect(301, '/news/' + (queryIndex < 0 ? '' : req.originalUrl.slice(queryIndex)));
    }
    if (slug.length > 190 || !slugPattern.test(slug)) return notFound();
    const entry = (await rows(db, `
      SELECT e.id, e.slug, e.title, e.summary, e.body, e.metadata, e.image_id, m.alt AS image_alt,
             e.published_at, e.updated_at
      FROM cms_entries e LEFT JOIN cms_media m ON m.id = e.image_id
      WHERE e.type = 'news' AND e.status = 'published' AND e.published_at <= UTC_TIMESTAMP()
        AND e.slug = ? LIMIT 1
    `, [slug]))[0];
    if (!entry) return notFound();
    const canonicalPath = studioNewsHref(entry.slug);
    if (req.path !== canonicalPath) return res.redirect(301, canonicalPath);
    const iso = time => time ? time.replace(' ', 'T') + 'Z' : undefined;
    const story = {
      ...entry, metadata: json(entry.metadata) || {},
      image_url: entry.image_id ? `/media/${entry.image_id}` : null,
      published_at: iso(entry.published_at), updated_at: iso(entry.updated_at),
    };
    let html;
    try {
      html = await readFile(path.join(directory, 'news/index.html'), 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') return res.status(503).send('Website build is not available.');
      throw error;
    }
    const seo = articleSeo(story);
    const tags = [
      `<title>${escape(seo.title)}</title>`,
      `<link rel="canonical" href="${escape(seo.canonical)}">`,
      ...seoMetaTags(seo).map(attrs => `<meta ${Object.entries(attrs).map(([key, value]) => `${key}="${escape(value)}"`).join(' ')}>`),
      `<script type="application/ld+json" id="site-structured-data">${schemaJson(seo.schema)}</script>`,
    ];
    html = html
      .replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, '')
      .replace(/<link\b(?=[^>]*\brel=["']canonical["'])[^>]*>/gi, '')
      .replace(/<meta\b(?=[^>]*(?:name|property)=["'](?:description|robots|og:[^"']+|twitter:[^"']+)["'])[^>]*>/gi, '')
      .replace(/<script\b[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace('data-page="press-media"', 'data-page="news-article"')
      .replace('<div id="root"></div>', () => `<div id="root">${articleHtml(story)}</div><script id="news-record" type="application/json">${schemaJson(story)}</script>`)
      .replace('</head>', () => `${tags.join('\n')}\n</head>`);
    res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }).type('html').send(html);
  });
  return router;
}
