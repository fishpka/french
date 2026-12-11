import seoConfig from './data/seoPages.json';
import { buildBreadcrumbSchema, buildPageSchema, getAbsoluteUrl, getAssetUrl, getGuidePages, trimSlashes } from './seoShared.mjs';

export const seoPages = seoConfig.pages;
export const getRelatedGuides = (pageId) => getGuidePages(seoConfig, pageId);

export function getPageById(pageId) {
  return seoPages.find((page) => page.id === pageId) || seoPages[0];
}

export function getPageIdFromLocation(location = window.location) {
  const { basePath } = seoConfig;
  const pathname = trimSlashes(location.pathname);
  const base = trimSlashes(basePath);
  const relativePath = pathname === base ? '' : pathname.startsWith(`${base}/`) ? pathname.slice(base.length + 1) : pathname;
  const matchedPage = seoPages.find((page) => trimSlashes(page.path) === relativePath);
  const legacyTop100 = matchedPage?.id === 'home' && new URLSearchParams(location.search).get('page') === 'top-100-mots';
  return legacyTop100 ? 'top-100-mots' : matchedPage?.id || 'home';
}

export function getInternalHref(pageId, hash = '') {
  const page = getPageById(pageId);
  const normalizedPath = page.path === '/' ? '' : `${trimSlashes(page.path)}/`;
  return `${seoConfig.basePath}${normalizedPath}${hash}`;
}

function upsertMeta(selector, attributes) {
  const head = document.head;
  let element = document.head.querySelector(selector);

  if (!element) {
    element = document.createElement('meta');
    head.appendChild(element);
  }

  Object.entries(attributes).forEach(([name, value]) => {
    element.setAttribute(name, value);
  });
}

function upsertLink(selector, attributes) {
  const head = document.head;
  let element = document.head.querySelector(selector);

  if (!element) {
    element = document.createElement('link');
    head.appendChild(element);
  }

  Object.entries(attributes).forEach(([name, value]) => {
    element.setAttribute(name, value);
  });
}

function upsertJsonLd(id, schema) {
  let element = document.getElementById(id);
  if (!element) {
    element = document.createElement('script');
    element.id = id;
    element.type = 'application/ld+json';
    document.head.appendChild(element);
  }
  element.textContent = JSON.stringify(schema);
}

export function applySeoMetadata(pageId) {
  if (typeof document === 'undefined') return;

  const page = getPageById(pageId);
  const canonicalUrl = getAbsoluteUrl(seoConfig, page);
  const imageUrl = getAssetUrl(seoConfig, seoConfig.ogImage);

  document.documentElement.lang = seoConfig.defaultLocale;
  document.title = page.title;

  upsertMeta('meta[name="description"]', { name: 'description', content: page.description });
  upsertMeta('meta[name="robots"]', {
    name: 'robots',
    content: page.index === false ? 'noindex, follow' : 'index, follow, max-image-preview:large',
  });
  upsertLink('link[rel="canonical"]', { rel: 'canonical', href: canonicalUrl });

  upsertMeta('meta[property="og:type"]', { property: 'og:type', content: 'website' });
  upsertMeta('meta[property="og:site_name"]', { property: 'og:site_name', content: seoConfig.siteName });
  upsertMeta('meta[property="og:title"]', { property: 'og:title', content: page.title });
  upsertMeta('meta[property="og:description"]', { property: 'og:description', content: page.description });
  upsertMeta('meta[property="og:url"]', { property: 'og:url', content: canonicalUrl });
  upsertMeta('meta[property="og:image"]', { property: 'og:image', content: imageUrl });
  upsertMeta('meta[property="og:image:secure_url"]', { property: 'og:image:secure_url', content: imageUrl });
  upsertMeta('meta[property="og:image:type"]', { property: 'og:image:type', content: 'image/jpeg' });
  upsertMeta('meta[property="og:image:width"]', { property: 'og:image:width', content: '1280' });
  upsertMeta('meta[property="og:image:height"]', { property: 'og:image:height', content: '640' });
  upsertMeta('meta[property="og:image:alt"]', { property: 'og:image:alt', content: `${seoConfig.siteName} 預覽圖` });
  upsertMeta('meta[property="og:locale"]', { property: 'og:locale', content: 'zh_TW' });

  upsertMeta('meta[name="twitter:card"]', { name: 'twitter:card', content: 'summary_large_image' });
  upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: page.title });
  upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description', content: page.description });
  upsertMeta('meta[name="twitter:image"]', { name: 'twitter:image', content: imageUrl });
  upsertMeta('meta[name="twitter:image:alt"]', { name: 'twitter:image:alt', content: `${seoConfig.siteName} 預覽圖` });

  upsertJsonLd('seo-page-schema', buildPageSchema(seoConfig, page));
  if (page.breadcrumb.length > 1) {
    upsertJsonLd('seo-breadcrumb-schema', buildBreadcrumbSchema(seoConfig, page));
  } else {
    document.getElementById('seo-breadcrumb-schema')?.remove();
  }
}
