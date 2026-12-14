import { LogIn, LogOut, Mail } from 'lucide-react';
import { useId, useState } from 'react';
import { ANALYTICS_EVENTS, trackEvent } from '../lib/analytics.js';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient.js';

export default function AuthPanel({ session }) {
  const panelId = useId();
  const titleId = `${panelId}-title`;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const userEmail = session?.user?.email;

  const authenticate = async (event, mode) => {
    event.preventDefault();
    if (!supabase || !email || !password) return;

    setIsLoading(true);
    setStatus('');

    trackEvent(mode === 'sign-up' ? ANALYTICS_EVENTS.SIGNUP_CLICKED : ANALYTICS_EVENTS.LOGIN_CLICKED, {
      source_section: 'auth_panel',
      auth_state: 'logged_out',
    });

    try {
      const { error } = mode === 'sign-up'
        ? await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: new URL(import.meta.env.BASE_URL, window.location.origin).href,
          },
        })
        : await supabase.auth.signInWithPassword({ email, password });

      if (error) {
        setStatus(error.message);
      } else if (mode === 'sign-up') {
        setStatus('註冊完成。若 Supabase 要求驗證信箱，請先完成驗證。');
      } else {
        setStatus('已登入。');
      }
    } catch (error) {
      setStatus(error.message || '驗證失敗。');
    } finally {
      setIsLoading(false);
    }
  };

  const signOut = async () => {
    if (!supabase) return;
    setIsLoading(true);
    setStatus('');

    try {
      const { error } = await supabase.auth.signOut();
      setStatus(error ? error.message : '已登出。');
    } catch (error) {
      setStatus(error.message || '登出失敗。');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <section className="auth-panel" aria-labelledby={titleId}>
        <div>
          <p className="eyebrow">Account</p>
          <h2 id={titleId}>Supabase 尚未設定</h2>
        </div>
        <p>請在 `.env` 設定 `VITE_SUPABASE_URL` 與 `VITE_SUPABASE_ANON_KEY` 後重新啟動 dev server。</p>
      </section>
    );
  }

  if (userEmail) {
    return (
      <section className="auth-panel" aria-labelledby={titleId}>
        <div>
          <p className="eyebrow">Account</p>
          <h2 id={titleId}>已登入</h2>
          <p>{userEmail}</p>
        </div>
        <button type="button" onClick={signOut} disabled={isLoading}>
          <LogOut size={16} />
          登出
        </button>
        {status ? <small role="status">{status}</small> : null}
      </section>
    );
  }

  return (
    <section className="auth-panel" aria-labelledby={titleId}>
      <div>
        <p className="eyebrow">Account</p>
        <h2 id={titleId}>登入以追蹤進步</h2>
      </div>
      <form onSubmit={(event) => authenticate(event, event.nativeEvent.submitter?.value || 'sign-in')}>
        <div className="auth-panel__field">
          <label htmlFor={`${panelId}-email`}>Email</label>
          <div className="auth-panel__input">
            <Mail size={15} aria-hidden="true" />
            <input
              id={`${panelId}-email`}
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
            />
          </div>
        </div>
        <div className="auth-panel__field">
          <label htmlFor={`${panelId}-password`}>密碼</label>
          <div className="auth-panel__input">
            <LogIn size={15} aria-hidden="true" />
            <input
              id={`${panelId}-password`}
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </div>
        </div>
        <div className="auth-panel__actions">
          <button type="submit" value="sign-in" disabled={isLoading}>
            <LogIn size={16} aria-hidden="true" />
            登入
          </button>
          <button type="submit" value="sign-up" className="auth-panel__signup" disabled={isLoading}>
            註冊
          </button>
        </div>
      </form>
      <p>註冊後請到信箱完成驗證。</p>
      {status ? <small role="status">{status}</small> : null}
    </section>
  );
}
