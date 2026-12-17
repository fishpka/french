import { getInternalHref } from '../seo.js';

export default function Navbar({ page, savedCount = 0 }) {
  const homeHref = getInternalHref('home');
  const isLessonPage = page === 'lessons' || page.startsWith('lessons-');
  const analyzerHref = page === 'home' ? '#analyzer' : `${homeHref}#analyzer`;

  return (
    <header className="navbar navbar--compact">
      <a className="navbar__brand" href={homeHref}>
        <span className="navbar__mark" aria-hidden="true">F</span>
        French
      </a>

      <nav className="navbar__nav" aria-label="主要導覽">
        <a href={analyzerHref} aria-current={page === 'home' ? 'location' : undefined}>分析器</a>
        <a href={getInternalHref('lessons')} aria-current={isLessonPage ? 'page' : undefined}>五分鐘法語</a>
        <a href={getInternalHref('my-vocabulary')} aria-current={page === 'my-vocabulary' ? 'page' : undefined}>
          我的生字{savedCount > 0 ? ` ${savedCount}` : ''}
        </a>
      </nav>
    </header>
  );
}
