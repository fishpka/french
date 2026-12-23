import { HistoryList, useLessonHistory, useLessonSave } from './LessonHistory.jsx';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Pause, Volume2 } from 'lucide-react';
import { lessonReadings } from '../data/lessonReadings.mjs';
import { frenchLessons, lessonAudioPath } from '../data/frenchLessons.mjs';
import { frenchDailyLessons, getDailyLessonState } from '../data/frenchDailyLessons.mjs';
import { ANALYTICS_EVENTS, trackEvent } from '../lib/analytics.js';
import { getInternalHref } from '../seo.js';

const alphabet = [
  ['A', '/a/', 'A'], ['B', '/be/', 'bé'], ['C', '/se/', 'cé'], ['D', '/de/', 'dé'],
  ['E', '/ə/', 'e'], ['F', '/ɛf/', 'effe'], ['G', '/ʒe/', 'gé'], ['H', '/aʃ/', 'hache'],
  ['I', '/i/', 'i'], ['J', '/ʒi/', 'ji'], ['K', '/ka/', 'ka'], ['L', '/ɛl/', 'elle'],
  ['M', '/ɛm/', 'emme'], ['N', '/ɛn/', 'enne'], ['O', '/o/', 'o'], ['P', '/pe/', 'pé'],
  ['Q', '/ky/', 'ku'], ['R', '/ɛʁ/', 'erre'], ['S', '/ɛs/', 'esse'], ['T', '/te/', 'té'],
  ['U', '/y/', 'u'], ['V', '/ve/', 'vé'], ['W', '/dubləve/', 'double vé'],
  ['X', '/iks/', 'ixe'], ['Y', '/iɡʁɛk/', 'i grec'], ['Z', '/zɛd/', 'zède'],
];

const soundLessons = [
  { text: 'é', sound: '/e/', example: 'été', hint: '像較緊的「ㄟ」；é 常出現在詞尾，例如 été。' },
  { text: 'è · ê', sound: '/ɛ/', example: 'mère · fête', hint: '嘴巴張開一些，像「ㄝ」；è 和 ê 常讀作 /ɛ/。' },
  { text: 'u', sound: '/y/', example: 'tu', hint: '先發「ㄧ」的口型，再把嘴唇圓起來。' },
  { text: 'ou', sound: '/u/', example: 'bonjour', hint: '像中文「ㄨ」，注意不要和法文 u 混在一起。' },
  { text: 'an · en', sound: '/ɑ̃/', example: 'enfant', hint: '鼻音，不要把 n 完整唸出來。' },
  { text: 'on', sound: '/ɔ̃/', example: 'bonjour', hint: '讓聲音從鼻腔共鳴，結尾的 n 不另外唸。' },
  { text: 'oi', sound: '/wa/', example: 'moi', hint: '連成「哇」的滑音。' },
  { text: 'ç', sound: '/s/', example: 'garçon', hint: 'c 加上 cedilla 後，在 a、o、u 前讀作 /s/。' },
];

function BeginnerLesson({ titleRef, onAudioPlayed, userId, completed }) {
  const { save, feedback } = useLessonSave(userId, 'beginner');
  const [playingId, setPlayingId] = useState('');
  const [audioError, setAudioError] = useState(false);
  const utteranceRef = useRef(null);

  useEffect(() => () => {
    if (utteranceRef.current && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  }, []);

  function speak(id, text, kind = 'word') {
    if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
      setAudioError(true);
      return;
    }
    setAudioError(false);
    if (playingId === id) {
      window.speechSynthesis.cancel();
      utteranceRef.current = null;
      setPlayingId('');
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'fr-FR';
    utterance.rate = 0.82;
    const frenchVoice = window.speechSynthesis.getVoices().find((voice) => voice.lang.toLowerCase().startsWith('fr'));
    if (frenchVoice) utterance.voice = frenchVoice;
    utterance.onstart = () => {
      setPlayingId(id);
      onAudioPlayed('A1', kind);
    };
    utterance.onend = () => {
      if (utteranceRef.current === utterance) setPlayingId('');
    };
    utterance.onerror = (event) => {
      if (utteranceRef.current !== utterance || event.error === 'canceled' || event.error === 'interrupted') return;
      setPlayingId('');
      setAudioError(true);
    };
    utteranceRef.current = utterance;
    setPlayingId(id);
    window.speechSynthesis.speak(utterance);
  }

  function speakButton(id, text, label, kind = 'word') {
    const isPlaying = playingId === id;
    const Icon = isPlaying ? Pause : Volume2;
    return (
      <button
        className="lesson-audio-button beginner-speak-button"
        type="button"
        onClick={() => speak(id, text, kind)}
        aria-label={`${isPlaying ? '暫停' : '播放'}法文發音：${label}`}
      >
        <Icon size={17} aria-hidden="true" />
        {isPlaying ? '暫停' : '播放'}
      </button>
    );
  }

  return (
    <article className="lesson-card beginner-card" aria-labelledby="beginner-title">
      <header className="lesson-card__heading">
        <span className="lesson-level">新手</span>
        <div>
          <h2 id="beginner-title" ref={titleRef} tabIndex={-1}>法語字母與發音入門</h2>
          <p>從字母名稱、常見母音到第一句招呼，零基礎也能跟著聽、跟著唸。</p>
        </div>
      </header>
      <p className="beginner-audio-note" role="status">
        {audioError ? '目前無法播放法文語音，請確認瀏覽器支援語音播放。' : '點擊播放即可聽法文語音；發音由裝置的法文語音提供。'}
      </p>

      <section className="lesson-section" aria-labelledby="beginner-alphabet-title">
        <header className="lesson-section__heading">
          <h3 id="beginner-alphabet-title">1. 認識 26 個字母</h3><span>約 2 分鐘</span>
        </header>
        <p className="beginner-section-copy">點字母旁的播放鍵，先聽法文的字母名稱，再看音標跟讀。</p>
        <ol className="beginner-alphabet">
          {alphabet.map(([letter, ipa, spoken]) => (
            <li key={letter}>
              <strong lang="fr">{letter}</strong>
              <span>{ipa}</span>
              {speakButton(`letter-${letter}`, spoken, `字母 ${letter}`, 'letter')}
            </li>
          ))}
        </ol>
        <p className="beginner-section-copy">小提醒：法文的 R 從喉嚨後方發出；U /y/ 和 OU /u/ 是兩個不同的音。</p>
      </section>

      <section className="lesson-section" aria-labelledby="beginner-sounds-title">
        <header className="lesson-section__heading">
          <h3 id="beginner-sounds-title">2. 幾個最常見的發音線索</h3><span>約 2 分鐘</span>
        </header>
        <div className="beginner-sounds">
          {soundLessons.map((item) => (
            <article className="beginner-sound" key={item.text}>
              <div className="beginner-sound__title"><strong lang="fr">{item.text}</strong><span>{item.sound}</span></div>
              <p>{item.hint}</p>
              {speakButton(`sound-${item.text}`, item.example, item.example)}
            </article>
          ))}
        </div>
      </section>

      <section className="lesson-section" aria-labelledby="beginner-practice-title">
        <header className="lesson-section__heading">
          <h3 id="beginner-practice-title">3. 開口說第一句</h3><span>約 1 分鐘</span>
        </header>
        <div className="beginner-greeting">
          <div><strong lang="fr">Bonjour ! Je m’appelle Célia.</strong><span>你好！我叫 Célia。</span></div>
          {speakButton('greeting', 'Bonjour ! Je m’appelle Célia.', 'Bonjour, je m’appelle Célia', 'example')}
        </div>
        <p className="beginner-section-copy">跟讀兩次：先慢慢唸 Bonjour，再連起來說 Je m’appelle⋯⋯，最後換成自己的名字。</p>
        {userId && (
          <div className="lesson-quiz__actions">
            <button type="button" className="beginner-finish" onClick={save}>{completed ? '完成複習' : '完成練習'}</button>
            {feedback}
          </div>
        )}
      </section>
    </article>
  );
}

function Lesson({ lesson, onNext, titleRef, onAudioPlayed, onQuizCompleted, userId, completed }) {
  const { save, feedback } = useLessonSave(userId, lesson.id);
  const audioRef = useRef(null);
  const utteranceRef = useRef(null);
  const [clip, setClip] = useState(null);
  const [audioError, setAudioError] = useState(false);
  const [choice, setChoice] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const quiz = lesson.quiz;
  const reading = lessonReadings[lesson.id];

  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      audio?.pause();
      if (lesson.useSpeech && utteranceRef.current && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, [lesson.useSpeech]);

  async function play(id, term) {
    const audio = audioRef.current;
    setAudioError(false);
    if (clip === id) {
      if (lesson.useSpeech && 'speechSynthesis' in window) window.speechSynthesis.cancel();
      else audio.pause();
      utteranceRef.current = null;
      setClip(null);
      return;
    }

    if (lesson.useSpeech) {
      if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
        setAudioError(true);
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(term);
      utterance.lang = 'fr-FR';
      utterance.rate = 0.86;
      const frenchVoice = window.speechSynthesis.getVoices().find((voice) => voice.lang.toLowerCase().startsWith('fr'));
      if (frenchVoice) utterance.voice = frenchVoice;
      utterance.onstart = () => onAudioPlayed(lesson.level, id === 'example' ? 'example' : 'word');
      utterance.onend = () => {
        if (utteranceRef.current === utterance) setClip(null);
      };
      utterance.onerror = (event) => {
        if (utteranceRef.current !== utterance || event.error === 'canceled' || event.error === 'interrupted') return;
        setClip(null);
        setAudioError(true);
      };
      utteranceRef.current = utterance;
      setClip(id);
      window.speechSynthesis.speak(utterance);
      return;
    }

    const source = import.meta.env.BASE_URL + lessonAudioPath(lesson.id, id);
    audio.src = source;
    setClip(id);
    try {
      await audio.play();
    } catch (error) {
      if (audio.getAttribute('src') !== source || error.name === 'AbortError') return;
      setClip(null);
      setAudioError(true);
      return;
    }

    if (audioRef.current === audio && audio.getAttribute('src') === source && !audio.paused) {
      onAudioPlayed(lesson.level, id === 'example' ? 'example' : 'word');
    }
  }

  function submitQuiz(event) {
    event.preventDefault();
    if (choice === null) return;
    setSubmitted(true);
    if (choice === quiz.answer) save();
    onQuizCompleted(lesson.level);
  }

  function audioButton(id, term) {
    const isPlaying = clip === id;
    const Icon = isPlaying ? Pause : Volume2;
    return (
      <button
        className="lesson-audio-button"
        type="button"
        onClick={() => play(id, term)}
        aria-label={`${isPlaying ? '暫停' : '播放'}發音：${term}`}
      >
        <Icon size={18} aria-hidden="true" />
        {isPlaying ? '暫停' : '播放'}
      </button>
    );
  }

  return (
    <article className="lesson-card" aria-labelledby="lesson-title">
      <header className="lesson-card__heading">
        <span className="lesson-level">{lesson.level}{completed && ' · 已完成'}</span>
        <div>
          <h2 id="lesson-title" ref={titleRef} tabIndex={-1}>{lesson.title}</h2>
          <p>{lesson.goal}</p>
        </div>
        {['A1', 'A2'].includes(lesson.level) && (
          <figure className={`lesson-card__illustration lesson-card__illustration--${lesson.level.toLowerCase()}`}>
            <img
              src={`${import.meta.env.BASE_URL}lesson-illustrations/${lesson.level.toLowerCase()}.svg`}
              alt={lesson.level === 'A1' ? '兩位朋友在巴黎街角用法語互相介紹' : '朋友在咖啡館用法語安排週末行程'}
              width="720"
              height="480"
              loading="eager"
              decoding="async"
            />
          </figure>
        )}
      </header>

      <audio ref={audioRef} preload="none" onEnded={() => setClip(null)} />
      <p className="lesson-audio-status" role="status">
        {audioError ? '發音暫時無法播放，請再試一次。' : ''}
      </p>

      <section className="lesson-section" aria-labelledby="lesson-words">
        <header className="lesson-section__heading">
          <h3 id="lesson-words">單字與發音</h3>
          <span>2 分鐘</span>
        </header>
        <p className="lesson-instruction">先聽一遍，再跟讀一次。</p>
        <ul className="lesson-words">
          {lesson.words.map(([term, meaning], index) => (
            <li key={term}>
              <div><strong lang="fr">{term}</strong><span>{meaning}</span></div>
              {audioButton(index + 1, term)}
            </li>
          ))}
        </ul>
      </section>

      <section className="lesson-section" aria-labelledby="lesson-grammar">
        <header className="lesson-section__heading">
          <h3 id="lesson-grammar">常用文法</h3>
          <span>2 分鐘</span>
        </header>
        <p className="lesson-rule">{lesson.grammar}</p>
        <p>{lesson.explanation}</p>
        <div className="lesson-example">
          <div>
            <p lang="fr">{lesson.example}</p>
            <p>{lesson.translation}</p>
          </div>
          {audioButton('example', lesson.example)}
        </div>
        <p className="lesson-practice"><strong>發音提示</strong> {lesson.pronunciation}</p>
        <p className="lesson-practice"><strong>開口練習</strong> {lesson.practice}</p>
      </section>

      {reading && (
        <section className="lesson-section lesson-reading" aria-labelledby="lesson-reading">
          <header className="lesson-section__heading">
            <h3 id="lesson-reading">延伸閱讀</h3>
            <span>{reading.text.split(/\s+/).length} 詞</span>
          </header>
          <div lang="fr">
            <h4>{reading.title}</h4>
            {reading.text.split('\n\n').map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </div>
          <p className="lesson-practice"><strong>讀後想一想</strong> {reading.question}</p>
          <details>
            <summary>查看中文解析</summary>
            <p>{reading.answer}</p>
          </details>
        </section>
      )}

      <section className="lesson-section" aria-labelledby="lesson-quiz">
        <header className="lesson-section__heading">
          <h3 id="lesson-quiz">快速自測</h3>
          <span>1 分鐘</span>
        </header>
        <form onSubmit={submitQuiz}>
          <fieldset className="lesson-quiz">
            <legend>{quiz.prompt}</legend>
            {quiz.options.map((option, index) => (
              <label key={option} className={choice === index ? 'is-selected' : undefined}>
                <input
                  type="radio"
                  name="lesson-answer"
                  checked={choice === index}
                  onChange={() => { setChoice(index); setSubmitted(false); }}
                />
                <span lang={quiz.optionLanguage || 'fr'}>{option}</span>
              </label>
            ))}
          </fieldset>
          <div className="lesson-quiz__actions">
            <button type="submit" disabled={choice === null}>確認答案</button>
            {submitted && choice === quiz.answer && onNext && (
              <button type="button" className="lesson-next" onClick={onNext}>
                下一個程度 <ArrowRight size={16} aria-hidden="true" />
              </button>
            )}
          </div>
          <div role="status" className="lesson-quiz__feedback">
            {submitted && (choice === quiz.answer ? (
              <div className="lesson-complete">
                <img src={`${import.meta.env.BASE_URL}lesson-illustrations/bravo.svg`} alt="" width="136" height="112" />
                <div>
                  <strong><span lang="fr">Bravo !</span> 本課任務完成！</strong>
                  <p>{quiz.feedback}</p>
                  <p>複習小提示：遮住法文，看著中文翻譯，試著把例句說一遍。</p>
                </div>
              </div>
            ) : `再試一次。${quiz.feedback}`)}
          </div>
          {feedback}
        </form>
      </section>
    </article>
  );
}

export default function FrenchLessons({ content, initialLevel = 'A1', pageId = 'lessons', user, children }) {
  const history = useLessonHistory(user);
  const completed = new Set(history.records.map(record => record.id));
  const selectedId = initialLevel;

  const titleRef = useRef(null);
  const startedLevels = useRef(new Set());
  const completedLevels = useRef(new Set());
  const lessonOptions = [
    { id: 'lessons-beginner', level: '新手', title: '字母與發音', selectedId: 'beginner' },
    ...['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((level) => ({ id: `lessons-${level.toLowerCase()}`, level, title: '每日教材', selectedId: level })),
  ];
  const dailyState = getDailyLessonState();
  const levelDailyLessons = frenchDailyLessons.filter((lesson) => lesson.level === selectedId);
  const selectedLevelLesson = frenchLessons.find((lesson) => lesson.level === selectedId);
  const dailyIndex = levelDailyLessons.length ? dailyState.dayNumber % levelDailyLessons.length : 0;
  const todayLesson = levelDailyLessons[dailyIndex];
  const dailyArchive = levelDailyLessons
    .map((lesson, index) => ({ lesson, courseNumber: index + 1, source: 'daily' }))
    .filter(({ lesson }) => lesson.id !== todayLesson?.id);
  const archiveItems = [
    ...dailyArchive,
    ...(selectedLevelLesson ? [{
      lesson: selectedLevelLesson,
      daysAgo: null,
      courseNumber: null,
      source: 'core',
      id: `core-${selectedLevelLesson.id}`,
    }] : []),
  ].sort((a, b) => (a.courseNumber ?? Number.MAX_SAFE_INTEGER) - (b.courseNumber ?? Number.MAX_SAFE_INTEGER));
  const [selectedDailyId, setSelectedDailyId] = useState(() => {
    const requested = new URLSearchParams(window.location.search).get('lesson');
    const item = archiveItems.find(entry => entry.lesson.id === requested);
    return item ? item.id || item.lesson.id : null;
  });
  const selectedArchiveItem = selectedDailyId
    ? archiveItems.find((item) => (item.id || item.lesson.id) === selectedDailyId)
    : null;
  const activeDailyLesson = selectedArchiveItem?.lesson || todayLesson;
  const activeDailyDate = new Date();

  function trackLessonStart(cefr) {
    if (startedLevels.current.has(cefr)) return;
    startedLevels.current.add(cefr);
    trackEvent(ANALYTICS_EVENTS.FRENCH_LESSON_STARTED, { cefr });
  }

  function trackLessonAudio(cefr, audioKind) {
    trackLessonStart(cefr);
    trackEvent(ANALYTICS_EVENTS.FRENCH_LESSON_AUDIO_PLAYED, { cefr, audio_kind: audioKind });
  }

  function trackQuizCompletion(cefr) {
    trackLessonStart(cefr);
    if (completedLevels.current.has(cefr)) return;
    completedLevels.current.add(cefr);
    trackEvent(ANALYTICS_EVENTS.FRENCH_LESSON_QUIZ_COMPLETED, { cefr });
  }

  return (
    <main className="app-shell french-lessons" id="home">
      <header className="lessons-intro">
        <h1>{content.h1}</h1>
        <p>{content.intro}</p>
      </header>
      {children}
      {user && <HistoryList history={history} />}
      <nav className="lesson-levels" aria-label="選擇法語程度">
        {lessonOptions.map((lesson) => (
          <a
            key={lesson.id}
            href={getInternalHref(lesson.id)}
            aria-current={pageId === lesson.id ? 'page' : undefined}
            className={selectedId === lesson.selectedId ? 'is-selected' : undefined}
          >
            <strong>{lesson.level}</strong>
            <span>{lesson.title}</span>
          </a>
        ))}
      </nav>
      {selectedId !== 'beginner' ? (
        <>
          <div className="daily-lesson-heading">
            <div>
              <p className="eyebrow">{selectedId} · {selectedDailyId ? (selectedArchiveItem?.source === 'core' ? '原有教材' : '教材庫') : `今日新課 · ${new Intl.DateTimeFormat('zh-TW', { month: 'long', day: 'numeric' }).format(activeDailyDate)}`}</p>
              <h2>{selectedDailyId ? '往期教材' : `${selectedId} 今日教材`}</h2>
              <p>{selectedDailyId ? '這個程度的過往課程都收錄在下方，可以隨時回顧。' : '本程度每天更新一堂課：聽單字、練句型，最後用一題小測驗確認記住了。'}</p>
            </div>
            {selectedDailyId && (
              <button className="daily-today-button" type="button" onClick={() => setSelectedDailyId(null)}>回到今日教材</button>
            )}
          </div>
          <Lesson
            key={`${user?.id}-${activeDailyLesson.id}`}
            userId={user?.id}
            completed={completed.has(activeDailyLesson.id)}
            lesson={{ ...activeDailyLesson, useSpeech: selectedArchiveItem?.source !== 'core' }}
            onNext={null}
            titleRef={titleRef}
            onAudioPlayed={trackLessonAudio}
            onQuizCompleted={trackQuizCompletion}
          />
          <section className="daily-archive" aria-labelledby="daily-archive-title">
            <header className="daily-archive__heading">
              <div><p className="eyebrow">{selectedId} · Lesson archive</p><h2 id="daily-archive-title">{selectedId} 往期教材</h2></div>
              <span>{archiveItems.length} 堂</span>
            </header>
            <div className="daily-archive__grid">
              {archiveItems.map(({ lesson, courseNumber, source, id }) => (
                <article
                  className="daily-archive__item"
                  key={id || lesson.id}
                >
                  <span className="daily-archive__date">{source === 'core' ? '原有分級課程' : `過往教材 · 第 ${String(courseNumber).padStart(2, '0')} 課`}</span>
                  <strong>{lesson.title}{completed.has(lesson.id) && ' · 已完成'}</strong>
                  <span>{lesson.goal}</span>
                    <button
                    className="daily-archive__open"
                    type="button"
                    onClick={() => {
                      setSelectedDailyId(id || lesson.id);
                      requestAnimationFrame(() => titleRef.current?.focus());
                    }}
                  >開啟教材</button>
                  <details className="daily-archive__details">
                    <summary>展開單字、文法與例句</summary>
                    <ul>{lesson.words.map(([word, meaning]) => <li key={word}><strong lang="fr">{word}</strong> · {meaning}</li>)}</ul>
                    <p><strong>{lesson.grammar}</strong> {lesson.explanation}</p>
                    <p lang="fr">{lesson.example}</p>
                    <p>{lesson.translation}</p>
                    <p><strong>發音提示：</strong>{lesson.pronunciation}</p>
                    <p><strong>開口練習：</strong>{lesson.practice}</p>
                    <p><strong>快速自測：</strong>{lesson.quiz.prompt}</p>
                    <ol>{lesson.quiz.options.map((option) => <li key={option}>{option}</li>)}</ol>
                    <p><strong>答案解析：</strong>{lesson.quiz.feedback}</p>
                  </details>
                </article>
              ))}
            </div>
            {!archiveItems.length && <p className="daily-archive__empty">每日新課會在這裡累積，往後可以隨時回來複習。</p>}
          </section>
        </>
      ) : (
        <BeginnerLesson key={user?.id || 'guest'} userId={user?.id} completed={completed.has('beginner')}
          titleRef={titleRef} onAudioPlayed={trackLessonAudio} />
      )}
    </main>
  );
}
