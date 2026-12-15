import { Router } from 'express';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { rows, json } from './db.js';
import { websiteDirectory } from './website.js';
import { richTextHtml, safeRichLink } from '../public/rich-text-core.js';
import { studioNewsHref } from '../../shared/press-releases.js';
import { compactHeroImageMedia, mediaImageUrl } from '../../shared/media-images.js';
import { pageSeo, schemaJson } from '../../rain-temp/src/seo.js';
import { pageRoot, renderSeoHead } from './seo-html.js';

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
  const image = story.image_url
    ? `<picture class="news-article-picture"><source media="${compactHeroImageMedia}" srcset="${mediaImageUrl(story.image_url, 'article')}"><img class="news-article-image" src="${mediaImageUrl(story.image_url, 'banner')}" alt="${escape(story.image_alt)}" fetchpriority="high" decoding="async"></picture>`
    : '';
  const photo = /^\/media\/\d+$/.test(metadata.article_photo_url || '')
    ? `<figure><img src="${mediaImageUrl(metadata.article_photo_url, 'article')}" alt="${escape(metadata.article_photo_alt)}" loading="lazy" decoding="async"></figure>` : '';
  const pdf = safeRichLink(metadata.pdf_url);
  return `<main>${image}<article class="news-article"><a href="/news/">Back to News</a><h1>${escape(story.title)}</h1>${story.summary ? `<p>${escape(story.summary)}</p>` : ''}${articleBody(story)}${photo}${pdf ? `<a href="${escape(pdf)}">Download PDF</a>` : ''}</article></main>`;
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
    html = renderSeoHead(html,articleSeo(story))
      .replace('data-page="press-media"', 'data-page="news-article"')
      .replace(pageRoot, () => `<div id="root">${articleHtml(story)}</div><script id="news-record" type="application/json">${schemaJson(story)}</script>`);
    res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }).type('html').send(html);
  });
  return router;
}
