import fs from 'node:fs';
import path from 'node:path';
import {
  buildBreadcrumbSchema,
  buildPageSchema,
  getAbsoluteUrl,
  getAssetUrl,
  getGuidePages,
  trimSlashes,
} from '../src/seoShared.mjs';
import { readSeoConfig, repoPaths } from './seoConfig.mjs';
import { frenchLessons, lessonAudioPath } from '../src/data/frenchLessons.mjs';

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function resolveInternalHref(config, href = '/') {
  if (/^https?:\/\//.test(href)) return href;
  const basePath = config.basePath;
  const normalized = href.startsWith('/') ? href.slice(1) : href;
  return `${basePath}${normalized}`;
}

function replaceOrInsert(headHtml, selectorRegex, replacement) {
  if (selectorRegex.test(headHtml)) return headHtml.replace(selectorRegex, replacement);
  return headHtml.replace('</head>', `    ${replacement}\n  </head>`);
}

function renderHead(html, config, page) {
  const canonicalUrl = getAbsoluteUrl(config, page);
  const imageUrl = getAssetUrl(config, config.ogImage);
  let output = html;

  output = output.replace(/<title>.*?<\/title>/s, `<title>${escapeHtml(page.title)}</title>`);
  output = replaceOrInsert(output, /<meta\s+name="description"[^>]*>/, `<meta name="description" content="${escapeHtml(page.description)}" />`);
  const robotsContent = page.index === false ? 'noindex, follow' : 'index, follow, max-image-preview:large';
  output = replaceOrInsert(output, /<meta\s+name="robots"[^>]*>/, `<meta name="robots" content="${robotsContent}" />`);
  output = replaceOrInsert(output, /<link\s+rel="canonical"[^>]*>/, `<link rel="canonical" href="${canonicalUrl}" />`);

  output = replaceOrInsert(output, /<meta\s+property="og:title"[^>]*>/, `<meta property="og:title" content="${escapeHtml(page.title)}" />`);
  output = replaceOrInsert(output, /<meta\s+property="og:description"[^>]*>/, `<meta property="og:description" content="${escapeHtml(page.description)}" />`);
  output = replaceOrInsert(output, /<meta\s+property="og:url"[^>]*>/, `<meta property="og:url" content="${canonicalUrl}" />`);
  output = replaceOrInsert(output, /<meta\s+property="og:image"[^>]*>/, `<meta property="og:image" content="${imageUrl}" />`);
  output = replaceOrInsert(output, /<meta\s+property="og:image:secure_url"[^>]*>/, `<meta property="og:image:secure_url" content="${imageUrl}" />`);
  output = replaceOrInsert(output, /<meta\s+name="twitter:title"[^>]*>/, `<meta name="twitter:title" content="${escapeHtml(page.title)}" />`);
  output = replaceOrInsert(output, /<meta\s+name="twitter:description"[^>]*>/, `<meta name="twitter:description" content="${escapeHtml(page.description)}" />`);
  output = replaceOrInsert(output, /<meta\s+name="twitter:image"[^>]*>/, `<meta name="twitter:image" content="${imageUrl}" />`);

  const schemaScript = (id, value) => {
    const data = JSON.stringify(value).replaceAll('<', '\\u003c');
    return `<script id="${id}" type="application/ld+json">${data}</script>`;
  };
  const schemas = [schemaScript('seo-page-schema', buildPageSchema(config, page))];
  if (page.breadcrumb.length > 1) {
    schemas.push(schemaScript('seo-breadcrumb-schema', buildBreadcrumbSchema(config, page)));
  }
  output = output.replace(
    /<script id="seo-page-schema" type="application\/ld\+json">.*?<\/script>/s,
    () => schemas.join('\n    '),
  );

  return output;
}

function renderLessonFallback(config) {
  const audio = (lesson, clip, term) =>
    `<audio controls preload="none" aria-label="播放發音：${escapeHtml(term)}" src="${escapeHtml(config.basePath + lessonAudioPath(lesson.id, clip))}"></audio>`;

  const links = frenchLessons.map(({ id, level, title }) => `<li><a href="#${id}">${level} · ${escapeHtml(title)}</a></li>`).join('');
  const sections = frenchLessons.map((lesson) => `
    <section class="seo-static-section" id="${lesson.id}">
      <h2>${lesson.level} · ${escapeHtml(lesson.title)}</h2>
      <p>${escapeHtml(lesson.goal)}</p>
      <h3>單字與發音 · 2 分鐘</h3>
      <ul>
        ${lesson.words.map(([term, meaning], index) => `
          <li><p><strong lang="fr">${escapeHtml(term)}</strong> · ${escapeHtml(meaning)}</p>
            ${audio(lesson, index + 1, term)}
          </li>
        `).join('')}
      </ul>
      <h3>常用文法 · 2 分鐘</h3>
      <p><strong>${escapeHtml(lesson.grammar)}</strong> ${escapeHtml(lesson.explanation)}</p>
      <p lang="fr">${escapeHtml(lesson.example)}</p>
      <p>${escapeHtml(lesson.translation)}</p>
      ${audio(lesson, 'example', lesson.example)}
      <p><strong>發音提示</strong> ${escapeHtml(lesson.pronunciation)}</p>
      <p><strong>開口練習</strong> ${escapeHtml(lesson.practice)}</p>
      <h3>快速自測 · 1 分鐘</h3>
      <p>${escapeHtml(lesson.quiz.prompt)}</p>
      <ol lang="${lesson.quiz.optionLanguage || 'fr'}">
        ${lesson.quiz.options.map((option) => `<li>${escapeHtml(option)}</li>`).join('')}
      </ol>
      <details>
        <summary>查看答案</summary>
        <p>${lesson.quiz.answer + 1}. ${escapeHtml(lesson.quiz.feedback)}</p>
      </details>
    </section>
  `).join('');
  return `<nav class="seo-static-section" aria-label="選擇法語程度"><ul>${links}</ul></nav>${sections}`;
}

function renderStaticBody(config, page) {
  const content = page.content || {};
  const benefits = content.benefits || [];
  const faqs = content.faqs || [];
  const previewRows = content.previewRows || [];
  const ctaHref = resolveInternalHref(config, content.ctaHref || page.path);
  const hasCta = content.ctaLabel && ctaHref !== resolveInternalHref(config, page.path);
  const guides = page.index === false ? [] : getGuidePages(config, page.id);

  return `
    <div id="root">
      <main class="seo-static-page" aria-labelledby="seo-static-title">
        <section class="seo-static-hero"${page.id === 'home' ? ' id="analyzer"' : ''}>
          ${content.eyebrow ? `<p class="seo-static-eyebrow">${escapeHtml(content.eyebrow)}</p>` : ''}
          <h1 id="seo-static-title">${escapeHtml(content.h1 || page.title)}</h1>
          <p>${escapeHtml(content.intro || page.description)}</p>
          ${hasCta ? `<a class="seo-static-cta" href="${escapeHtml(ctaHref)}">${escapeHtml(content.ctaLabel)}</a>` : ''}
        </section>
        ${page.id === 'lessons' ? renderLessonFallback(config) : ''}
        ${benefits.length ? `
          <section class="seo-static-section" aria-labelledby="seo-static-benefits">
            <h2 id="seo-static-benefits">${escapeHtml(content.benefitsHeading || '功能重點')}</h2>
            <ul>
              ${benefits.map((benefit) => `<li>${escapeHtml(benefit)}</li>`).join('')}
            </ul>
          </section>
        ` : ''}
        ${previewRows.length ? `
          <section class="seo-static-section" aria-labelledby="seo-static-preview">
            <h2 id="seo-static-preview">法文單字示例</h2>
            <p>下表用來示範詞性和 CEFR 欄位。登入後可查看實際排行榜。</p>
            <table>
              <thead>
                <tr>
                  <th scope="col">Normalized word</th>
                  <th scope="col">詞性</th>
                  <th scope="col">CEFR</th>
                  <th scope="col">出現次數</th>
                </tr>
              </thead>
              <tbody>
                ${previewRows.map((row) => `
                  <tr>
                    <td lang="fr">${escapeHtml(row.word)}</td>
                    <td>${escapeHtml(row.partOfSpeech)}</td>
                    <td>${escapeHtml(row.cefrLevel)}</td>
                    <td>登入後查看</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </section>
        ` : ''}
        ${faqs.length || guides.length ? `
          <div class="learning-resources">
            ${faqs.length ? `
              <section class="learning-faq" aria-labelledby="${page.id}-faq">
                <h2 id="${page.id}-faq">${escapeHtml(content.faqHeading || '常見問題')}</h2>
                <div class="learning-faq__items">
                  ${faqs.map((faq, index) => `
                    <details${index === 0 ? ' open' : ''}>
                      <summary>${escapeHtml(faq.question)}<span aria-hidden="true"></span></summary>
                      <p>${escapeHtml(faq.answer)}</p>
                    </details>
                  `).join('')}
                </div>
              </section>
            ` : ''}
            ${guides.length ? `
              <nav class="learning-guides" aria-labelledby="french-guide-links">
                <h2 id="french-guide-links">快速跳轉</h2>
                <ul>
                  ${guides.map((guide) => `
                    <li><a href="${escapeHtml(resolveInternalHref(config, guide.path))}">
                      ${escapeHtml(guide.content.h1)}
                      <span class="learning-guides__arrow" aria-hidden="true">→</span>
                    </a></li>
                  `).join('')}
                </ul>
              </nav>
            ` : ''}
          </div>
        ` : ''}
      </main>
    </div>
  `;
}

function renderBody(html, config, page) {
  return html.replace(/<div id="root"><\/div>/, renderStaticBody(config, page));
}

const config = readSeoConfig();
const sourceHtml = fs.readFileSync(path.join(repoPaths.distDir, 'index.html'), 'utf8');
const homePage = config.pages.find((page) => page.path === '/');

if (homePage) {
  fs.writeFileSync(
    path.join(repoPaths.distDir, 'index.html'),
    renderBody(renderHead(sourceHtml, config, homePage), config, homePage),
  );
}

config.pages
  .filter((page) => page.path !== '/')
  .forEach((page) => {
    const pageDir = path.join(repoPaths.distDir, trimSlashes(page.path));
    fs.mkdirSync(pageDir, { recursive: true });
    fs.writeFileSync(
      path.join(pageDir, 'index.html'),
      renderBody(renderHead(sourceHtml, config, page), config, page),
    );
  });

console.log(`Prerendered ${config.pages.length} static SEO pages.`);
