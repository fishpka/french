import { getWordId } from './savedWords.js';

export const FSRS_ROUND_LIMIT = 5;

let schedulerPromise;

async function getScheduler() {
  if (!schedulerPromise) {
    schedulerPromise = import('ts-fsrs').then(({ DefaultScheduler }) => (
      DefaultScheduler({ enableFuzz: false })
    )).catch((error) => {
      schedulerPromise = undefined;
      throw error;
    });
  }

  return schedulerPromise;
}

function readCard(word) {
  return word?.fsrs?.version === 'FSRS-7' && word.fsrs.card
    ? word.fsrs.card
    : null;
}

function isUnseen(word) {
  const card = readCard(word);
  return !card || (
    Number(card.state) === 0
    && Number(card.reps) === 0
    && !card.lastReviewAt
  );
}

function dateValue(value) {
  if (value === null || value === undefined || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function serializeCard(card) {
  return {
    cardId: String(card.cardId),
    stability: Number(card.stability) || 0,
    stabilityFast: Number(card.stabilityFast) || 0,
    difficulty: Number(card.difficulty) || 0,
    state: Number(card.state) || 0,
    scheduleStatus: String(card.scheduleStatus || 'new'),
    dueAt: dateValue(card.dueAt)?.toISOString(),
    lastReviewAt: dateValue(card.lastReviewAt)?.toISOString() || null,
    reps: Number(card.reps) || 0,
    lapses: Number(card.lapses) || 0,
    scheduledDays: Number(card.scheduledDays) || 0,
    learningStep: Number(card.learningStep) || 0,
  };
}

function dueTime(word) {
  return dateValue(readCard(word)?.dueAt)?.getTime() ?? Number.POSITIVE_INFINITY;
}

function savedTime(word) {
  return dateValue(word.savedAt)?.getTime() ?? 0;
}

export function getFsrsReviewCounts(savedWords, now = new Date()) {
  const nowTime = now.getTime();
  let due = 0;
  let unseen = 0;

  savedWords.forEach((word) => {
    if (isUnseen(word)) {
      unseen += 1;
      return;
    }

    if (dueTime(word) <= nowTime) due += 1;
  });

  return { due, unseen };
}

export function getNextFsrsDueAt(savedWords, now = new Date()) {
  return savedWords
    .filter((word) => !isUnseen(word))
    .map(dueTime)
    .filter((dueAt) => dueAt > now.getTime())
    .sort((a, b) => a - b)[0] || null;
}

export async function prepareFsrsReviewRound(savedWords, now = new Date()) {
  const dueWords = savedWords
    .filter((word) => !isUnseen(word) && dueTime(word) <= now.getTime())
    .slice()
    .sort((a, b) => dueTime(a) - dueTime(b) || savedTime(a) - savedTime(b))
    .slice(0, FSRS_ROUND_LIMIT);
  const slots = Math.max(0, FSRS_ROUND_LIMIT - dueWords.length);
  const unseenWords = savedWords
    .filter(isUnseen)
    .slice()
    .sort((a, b) => savedTime(a) - savedTime(b))
    .slice(0, slots);

  if (!dueWords.length && !unseenWords.length) return { words: [], updates: [] };

  const scheduler = await getScheduler();
  const updates = unseenWords.map((word) => ({
    ...word,
    fsrs: {
      version: 'FSRS-7',
      card: serializeCard(scheduler.newCard({ cardId: getWordId(word), now })),
    },
  }));

  return { words: [...dueWords, ...updates], updates };
}

export async function rateFsrsCard(word, gradeName, now = new Date()) {
  const storedCard = readCard(word);
  if (!storedCard) throw new Error('這個單字尚未建立複習排程。');

  const fsrs = await import('ts-fsrs');
  const grade = fsrs.Rating[gradeName];
  if (![fsrs.Rating.Again, fsrs.Rating.Hard, fsrs.Rating.Good, fsrs.Rating.Easy].includes(grade)) {
    throw new Error('無效的複習評分。');
  }

  const scheduler = await getScheduler();
  const card = {
    ...storedCard,
    cardId: getWordId(word),
    dueAt: dateValue(storedCard.dueAt),
    lastReviewAt: dateValue(storedCard.lastReviewAt),
  };
  const result = scheduler.review({ card, grade, now });

  return {
    ...word,
    fsrs: {
      version: 'FSRS-7',
      card: serializeCard(result.card),
    },
  };
}
