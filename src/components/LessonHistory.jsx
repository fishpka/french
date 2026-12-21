import { useEffect, useState } from 'react';
import { frenchLessons } from '../data/frenchLessons.mjs';
import { frenchDailyLessons } from '../data/frenchDailyLessons.mjs';
import { supabase } from '../lib/supabaseClient.js';
import { getInternalHref } from '../seo.js';

const courses = [
  { id: 'beginner', level: '新手', title: '法語字母與發音入門' },
  ...frenchDailyLessons,
  ...frenchLessons,
];

export function useLessonHistory(user) {
  const [remote, setRemote] = useState(null);
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    let active = true;
    async function refresh() {
      try {
        const { data, error } = await supabase.auth.getUser();
        if (error || data.user?.id !== userId) throw error;
        if (active) setRemote(data.user);
      } catch {
        if (active) setRemote({ id: userId, failed: true });
      }
    }
    refresh();
    return () => { active = false; };
  }, [userId]);

  const current = remote?.id === userId ? remote : null;
  const records = courses.flatMap(course => {
    const key = 'lesson_' + course.id;
    const times = [current?.user_metadata?.[key], user?.user_metadata?.[key]]
      .filter(time => Number.isSafeInteger(time) && time > 0 && time <= 8640000000000);
    return times.length ? [{ ...course, time: Math.max(...times) }] : [];
  }).sort((a, b) => b.time - a.time);
  return { records, failed: current?.failed, loading: Boolean(userId && !current) };
}

export function useLessonSave(userId, lessonId) {
  const [status, setStatus] = useState('');
  async function save() {
    if (!userId || status === 'saving') return;
    setStatus('saving');
    try {
      // A separate field per course keeps updates independent across devices.
      const { data, error } = await supabase.auth.updateUser({
        data: { ['lesson_' + lessonId]: Math.floor(Date.now() / 1000) },
      });
      setStatus(!error && data.user?.id === userId ? 'saved' : 'error');
    } catch {
      setStatus('error');
    }
  }
  const feedback = status && (
    <div role="status" className="lesson-save">
      {status === 'saving' && '正在儲存學習紀錄…'}
      {status === 'saved' && '已儲存至課程學習紀錄'}
      {status === 'error' && <>尚未儲存學習紀錄。<button type="button" onClick={save}>重試</button></>}
    </div>
  );
  return { save, feedback };
}

export function HistoryList({ history: { records, failed, loading } }) {
  return (
    <details className="course-history">
      <summary>課程學習紀錄 · 已完成 {records.length} / {courses.length} 堂</summary>
      {loading && <p role="status">正在同步紀錄…</p>}
      {failed && <p role="status">無法同步，僅顯示此裝置已有的紀錄。</p>}
      {!records.length && !loading && !failed && <p>答對快速自測或完成新手練習後，就會在這裡留下紀錄。</p>}
      {records.length > 0 && <ol>
        {records.map(({ id, level, title, time }) => {
          const page = id === 'beginner' ? 'lessons-beginner' : 'lessons-' + level.toLowerCase();
          const date = new Date(time * 1000);
          return (
            <li key={id}>
              <a href={getInternalHref(page, '?lesson=' + encodeURIComponent(id))}>{level} · {title}</a>
              <time dateTime={date.toISOString()}>{date.toLocaleString('zh-TW', { dateStyle: 'medium', timeStyle: 'short' })}</time>
            </li>
          );
        })}
      </ol>}
    </details>
  );
}

export default function LessonHistory({ user }) {
  const history = useLessonHistory(user);
  return <HistoryList history={history} />;
}
