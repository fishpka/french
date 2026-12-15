import test from 'node:test';
import assert from 'node:assert/strict';
import { getFsrsReviewCounts, prepareFsrsReviewRound, rateFsrsCard } from '../src/lib/fsrsReview.js';
import { normalizeSavedWord } from '../src/lib/savedWords.js';

const now = new Date('2026-12-15T09:00:00.000Z');

function savedWord(word, day = 1, extra = {}) {
  return normalizeSavedWord({
    word,
    lemma: word,
    cefr: 'A1',
    savedAt: new Date(`2026-12-${String(day).padStart(2, '0')}T09:00:00.000Z`).toISOString(),
    ...extra,
  });
}

test('existing saved words enter review without losing their saved content', async () => {
  const legacyWord = savedWord('bonjour', 1, {
    translation: '你好',
    sourceSentence: 'Bonjour, comment allez-vous ?',
  });
  const { words, updates } = await prepareFsrsReviewRound([legacyWord], now);

  assert.equal(words.length, 1);
  assert.equal(updates.length, 1);
  assert.equal(words[0].word, 'bonjour');
  assert.equal(words[0].translation, '你好');
  assert.equal(words[0].sourceSentence, 'Bonjour, comment allez-vous ?');
  assert.equal(words[0].fsrs.version, 'FSRS-7');
  assert.equal(getFsrsReviewCounts(words, now).unseen, 1);
});

test('rounds put due cards first and fill remaining slots with oldest unseen words', async () => {
  const oldCards = await Promise.all(['déjà', 'parfois'].map(async (word, index) => {
    const fresh = savedWord(word, index + 1);
    const prepared = await prepareFsrsReviewRound([fresh], now);
    const reviewed = await rateFsrsCard(prepared.words[0], 'Good', now);
    return normalizeSavedWord({
      ...reviewed,
      fsrs: { ...reviewed.fsrs, card: { ...reviewed.fsrs.card, dueAt: '2026-12-14T09:00:00.000Z' } },
    });
  }));
  const unseen = Array.from({ length: 6 }, (_, index) => savedWord(`mot${index}`, index + 1));
  const { words } = await prepareFsrsReviewRound([...unseen, ...oldCards], now);

  assert.equal(words.length, 5);
  assert.deepEqual(words.slice(0, 2).map(({ word }) => word), ['déjà', 'parfois']);
  assert.deepEqual(words.slice(2).map(({ word }) => word), ['mot0', 'mot1', 'mot2']);
});

test('all four ratings schedule the card and survive a JSON storage round trip', async () => {
  for (const grade of ['Again', 'Hard', 'Good', 'Easy']) {
    const fresh = savedWord(`mot-${grade}`);
    const { words } = await prepareFsrsReviewRound([fresh], now);
    const updated = await rateFsrsCard(words[0], grade, now);
    const restored = normalizeSavedWord(JSON.parse(JSON.stringify(updated)));

    assert.equal(restored.fsrs.card.reps, 1, `${grade} should record one review`);
    assert.ok(new Date(restored.fsrs.card.dueAt).getTime() > now.getTime(), `${grade} should set a future due time`);
    assert.equal(restored.translation, fresh.translation);

    const reviewedAgain = await rateFsrsCard(restored, 'Good', new Date(restored.fsrs.card.dueAt));
    assert.equal(reviewedAgain.fsrs.card.reps, 2, `${grade} card should continue after reload`);
  }
});
