import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { CircleUserRound } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabaseClient.js';
import { getInternalHref } from '../seo.js';

const AuthPanel = lazy(() => import('./AuthPanel.jsx'));

function AccountButton({ session }) {
  const dialog = useRef(null);
  const [open, setOpen] = useState(false);
  const label = session?.user ? '我的帳號' : '登入';

  useEffect(() => {
    dialog.current.close();
  }, [session?.user?.id]);

  return (
    <>
      <button type="button" className="navbar__account" aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
          dialog.current.showModal();
        }}>
        <CircleUserRound size={17} aria-hidden="true" />
        {label}
      </button>
      <dialog ref={dialog} className="navbar-account-dialog" aria-label={label}
        onClose={() => setOpen(false)}
        onClick={event => {
          if (event.target === event.currentTarget) dialog.current.close();
        }}>
        <div>
          <button type="button" className="auth-modal__close" aria-label="關閉帳號視窗"
            onClick={() => dialog.current.close()}>×</button>
          {open && (
            <Suspense fallback={<p role="status">載入帳號中…</p>}>
              <AuthPanel session={session} />
            </Suspense>
          )}
        </div>
      </dialog>
    </>
  );
}

export default function Navbar({ session, page, savedCount = 0 }) {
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
      {isSupabaseConfigured && <AccountButton session={session} />}
    </header>
  );
}
