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
import { frenchDailyLessons } from '../src/data/frenchDailyLessons.mjs';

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

function renderLessonLevelLinks(config, currentPage) {
  const pages = config.pages.filter((page) => page.id === 'lessons' || page.id.startsWith('lessons-'));
  return `<nav class="seo-static-section" aria-label="選擇五分鐘法語程度"><ul>${pages.map((page) => `
    <li><a href="${escapeHtml(resolveInternalHref(config, page.path))}"${page.id === currentPage.id ? ' aria-current="page"' : ''}>${escapeHtml(page.content?.h1 || page.title)}</a></li>
  `).join('')}</ul></nav>`;
}

function renderDailyLesson(lesson) {
  return `
    <section class="seo-static-section" id="${escapeHtml(lesson.id)}">
      <h2>${lesson.level} · ${escapeHtml(lesson.title)}</h2>
      <p>${escapeHtml(lesson.goal)}</p>
      <h3>單字與中文解釋</h3>
      <ul>${lesson.words.map(([term, meaning]) => `<li><p><strong lang="fr">${escapeHtml(term)}</strong> · ${escapeHtml(meaning)}</p></li>`).join('')}</ul>
      <h3>文法重點</h3>
      <p><strong>${escapeHtml(lesson.grammar)}</strong> ${escapeHtml(lesson.explanation)}</p>
      <h3>法文例句與翻譯</h3>
      <p lang="fr">${escapeHtml(lesson.example)}</p>
      <p>${escapeHtml(lesson.translation)}</p>
      <p><strong>發音提示</strong> ${escapeHtml(lesson.pronunciation)}</p>
      <p><strong>開口練習</strong> ${escapeHtml(lesson.practice)}</p>
      <h3>快速自測</h3>
      <p>${escapeHtml(lesson.quiz.prompt)}</p>
      <ol lang="fr">${lesson.quiz.options.map((option) => `<li>${escapeHtml(option)}</li>`).join('')}</ol>
      <details><summary>查看答案與解析</summary><p>${lesson.quiz.answer + 1}. ${escapeHtml(lesson.quiz.feedback)}</p></details>
    </section>
  `;
}

function renderLegacyLesson(config, lesson) {
  const audio = (lesson, clip, term) =>
    `<audio controls preload="none" aria-label="播放發音：${escapeHtml(term)}" src="${escapeHtml(config.basePath + lessonAudioPath(lesson.id, clip))}"></audio>`;
  return `
    <section class="seo-static-section" id="core-${lesson.id}">
      <h2>${lesson.level} · ${escapeHtml(lesson.title)}（原有分級教材）</h2>
      <p>${escapeHtml(lesson.goal)}</p>
      <h3>單字與發音</h3>
      <ul>${lesson.words.map(([term, meaning], index) => `<li><p><strong lang="fr">${escapeHtml(term)}</strong> · ${escapeHtml(meaning)}</p>${audio(lesson, index + 1, term)}</li>`).join('')}</ul>
      <h3>常用文法</h3>
      <p><strong>${escapeHtml(lesson.grammar)}</strong> ${escapeHtml(lesson.explanation)}</p>
      <p lang="fr">${escapeHtml(lesson.example)}</p><p>${escapeHtml(lesson.translation)}</p>
      ${audio(lesson, 'example', lesson.example)}
      <p><strong>發音提示</strong> ${escapeHtml(lesson.pronunciation)}</p>
      <p><strong>開口練習</strong> ${escapeHtml(lesson.practice)}</p>
      <h3>快速自測</h3><p>${escapeHtml(lesson.quiz.prompt)}</p>
      <ol lang="${lesson.quiz.optionLanguage || 'fr'}">${lesson.quiz.options.map((option) => `<li>${escapeHtml(option)}</li>`).join('')}</ol>
      <details><summary>查看答案</summary><p>${lesson.quiz.answer + 1}. ${escapeHtml(lesson.quiz.feedback)}</p></details>
    </section>
  `;
}

function renderBeginnerFallback() {
  const alphabet = [
    ['A', '/a/'], ['B', '/be/'], ['C', '/se/'], ['D', '/de/'], ['E', '/ə/'], ['F', '/ɛf/'], ['G', '/ʒe/'],
    ['H', '/aʃ/'], ['I', '/i/'], ['J', '/ʒi/'], ['K', '/ka/'], ['L', '/ɛl/'], ['M', '/ɛm/'], ['N', '/ɛn/'],
    ['O', '/o/'], ['P', '/pe/'], ['Q', '/ky/'], ['R', '/ɛʁ/'], ['S', '/ɛs/'], ['T', '/te/'], ['U', '/y/'],
    ['V', '/ve/'], ['W', '/dubləve/'], ['X', '/iks/'], ['Y', '/iɡʁɛk/'], ['Z', '/zɛd/'],
  ];
  return `
    <section class="seo-static-section"><h2>法文字母 A–Z</h2><p>先熟悉 26 個字母的法文名稱和音標，再練習常見字母組合。</p>
      <ul class="seo-static-alphabet">${alphabet.map(([letter, sound]) => `<li lang="fr"><strong>${letter}</strong> · ${sound}</li>`).join('')}</ul>
    </section>
    <section class="seo-static-section"><h2>法文母音、鼻音與重音符號</h2>
      <ul><li><strong lang="fr">é</strong> 通常讀作 /e/，例如 été。</li><li><strong lang="fr">è、ê</strong> 常讀作 /ɛ/，例如 mère、fête。</li><li><strong lang="fr">u</strong> /y/ 與 <strong lang="fr">ou</strong> /u/ 是不同的音。</li><li><strong lang="fr">an、en、on</strong> 常形成鼻音，詞尾 n 通常不完整發出。</li><li><strong lang="fr">ç</strong> 在 a、o、u 前讀作 /s/，例如 garçon。</li></ul>
    </section>
    <section class="seo-static-section"><h2>第一句法語自我介紹</h2><p lang="fr">Bonjour ! Je m’appelle Célia.</p><p>你好！我叫 Célia。</p><p>播放語音跟讀 Bonjour 和 Je m’appelle，再換成自己的名字練習。</p></section>
  `;
}

function renderLessonFallback(config, page) {
  const links = renderLessonLevelLinks(config, page);
  if (page.id === 'lessons') return `${links}<section class="seo-static-section"><h2>選擇法語程度開始學習</h2><p>新手可以先練字母與發音；A1 到 C2 課程依程度安排單字、文法、法文例句和口說練習。每天的新教材直接放在各級課程，舊教材留在同一級下方。</p></section>`;
  if (page.id === 'lessons-beginner') return `${links}${renderBeginnerFallback()}`;

  const level = page.content?.courseLevel;
  const dailyLessons = frenchDailyLessons.filter((lesson) => lesson.level === level);
  const legacyLesson = frenchLessons.find((lesson) => lesson.level === level);
  const lessonList = dailyLessons.map(renderDailyLesson).join('');
  const illustration = ['A1', 'A2'].includes(level)
    ? `<figure class="seo-static-lesson-illustration"><img src="${escapeHtml(config.basePath + `lesson-illustrations/${level.toLowerCase()}.svg`)}" alt="${level === 'A1' ? '兩位朋友在巴黎街角用法語互相介紹' : '朋友在咖啡館用法語安排週末行程'}" width="720" height="480" loading="eager" decoding="async" /></figure>`
    : '';
  return `${links}${illustration}<section class="seo-static-section"><h2>${level} 五分鐘法語教材庫</h2><p>每天更新本程度課程。教材包含情境單字、文法說明、法文例句、發音提示和快速自測。</p></section>${lessonList}${legacyLesson ? renderLegacyLesson(config, legacyLesson) : ''}`;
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
        ${page.id === 'lessons' || page.id.startsWith('lessons-') ? renderLessonFallback(config, page) : ''}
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
