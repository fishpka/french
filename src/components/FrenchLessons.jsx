import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Pause, Volume2 } from 'lucide-react';
import { frenchLessons, lessonAudioPath } from '../data/frenchLessons.mjs';
import { ANALYTICS_EVENTS, trackEvent } from '../lib/analytics.js';

function Lesson({ lesson, onNext, titleRef, onAudioPlayed, onQuizCompleted }) {
  const audioRef = useRef(null);
  const [clip, setClip] = useState(null);
  const [audioError, setAudioError] = useState(false);
  const [choice, setChoice] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const quiz = lesson.quiz;

  useEffect(() => {
    const audio = audioRef.current;
    return () => audio?.pause();
  }, []);

  async function play(id) {
    const audio = audioRef.current;
    setAudioError(false);
    if (clip === id) {
      audio.pause();
      setClip(null);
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
    onQuizCompleted(lesson.level);
  }

  function audioButton(id, term) {
    const isPlaying = clip === id;
    const Icon = isPlaying ? Pause : Volume2;
    return (
      <button
        className="lesson-audio-button"
        type="button"
        onClick={() => play(id)}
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
        <span className="lesson-level">{lesson.level}</span>
        <div>
          <h2 id="lesson-title" ref={titleRef} tabIndex={-1}>{lesson.title}</h2>
          <p>{lesson.goal}</p>
        </div>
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
          <p role="status" className="lesson-quiz__feedback">
            {submitted && (choice === quiz.answer ? `答對了！${quiz.feedback}` : `再試一次。${quiz.feedback}`)}
          </p>
        </form>
      </section>
    </article>
  );
}

export default function FrenchLessons({ content }) {
  const [selected, setSelected] = useState(0);
  const titleRef = useRef(null);
  const startedLevels = useRef(new Set());
  const completedLevels = useRef(new Set());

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

  const nextLesson = selected + 1 < frenchLessons.length ? () => {
    setSelected(selected + 1);
    requestAnimationFrame(() => titleRef.current?.focus());
  } : null;

  return (
    <main className="app-shell french-lessons" id="home">
      <header className="lessons-intro">
        <h1>{content.h1}</h1>
        <p>{content.intro}</p>
      </header>
      <div className="lesson-levels" role="group" aria-label="選擇法語程度">
        {frenchLessons.map((lesson, index) => (
          <button
            key={lesson.id}
            type="button"
            aria-pressed={selected === index}
            onClick={() => setSelected(index)}
          >
            <strong>{lesson.level}</strong>
            <span>{lesson.title}</span>
          </button>
        ))}
      </div>
      <Lesson
        key={frenchLessons[selected].id}
        lesson={frenchLessons[selected]}
        onNext={nextLesson}
        titleRef={titleRef}
        onAudioPlayed={trackLessonAudio}
        onQuizCompleted={trackQuizCompletion}
      />
    </main>
  );
}
