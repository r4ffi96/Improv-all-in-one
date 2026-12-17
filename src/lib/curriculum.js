/**
 * Pure helpers for "Topics to Fail At". State shape:
 *
 *   curriculum: { topics: { [topicId]: Session[] } }
 *   Session:    { id, done, date ('YYYY-MM-DD' or ''), trainer, focus }
 *
 * A topic with no stored sessions shows one blank row; that row is only
 * saved once something is typed or ticked (see PLACEHOLDER_ID).
 */

import { CURRICULUM } from '../data/curriculum.js';
import { uid } from './storage.js';

export const PLACEHOLDER_ID = 'new';

export function defaultCurriculum() {
  return { topics: {} };
}

export function emptySession() {
  return { id: uid('cs'), done: false, date: '', trainer: '', focus: '' };
}

function cleanSession(s) {
  if (!s || typeof s !== 'object') return null;
  const date = typeof s.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.date) ? s.date : '';
  const done = Boolean(s.done);
  return {
    id: typeof s.id === 'string' && s.id ? s.id : uid('cs'),
    done,
    date: done ? date : '',
    trainer: typeof s.trainer === 'string' ? s.trainer : '',
    focus: typeof s.focus === 'string' ? s.focus : '',
  };
}

/** Accept anything from storage, an import or the sync server. */
export function normalizeCurriculum(input) {
  const out = defaultCurriculum();
  const topics = input && typeof input === 'object' ? input.topics : null;
  if (!topics || typeof topics !== 'object') return out;
  Object.entries(topics).forEach(([id, list]) => {
    if (!Array.isArray(list)) return;
    const clean = list.map(cleanSession).filter(Boolean);
    if (clean.length) out.topics[id] = clean;
  });
  return out;
}

export function sessionsOf(curriculum, topicId) {
  return (curriculum && curriculum.topics && curriculum.topics[topicId]) || [];
}

/** What the UI renders: stored sessions, or one blank placeholder row. */
export function visibleSessions(curriculum, topicId) {
  const list = sessionsOf(curriculum, topicId);
  return list.length ? list : [{ ...emptySession(), id: PLACEHOLDER_ID }];
}

function withTopic(curriculum, topicId, list) {
  const topics = { ...(curriculum.topics || {}) };
  if (list.length) topics[topicId] = list;
  else delete topics[topicId];
  return { ...curriculum, topics };
}

/**
 * Change one session. Ticking stamps `today`; unticking clears the date.
 * Editing the placeholder row turns it into a real saved session.
 */
export function updateSession(curriculum, topicId, sessionId, change, today) {
  const list = sessionsOf(curriculum, topicId);
  const isNew = sessionId === PLACEHOLDER_ID && !list.length;
  const current = isNew ? emptySession() : list.find((s) => s.id === sessionId);
  if (!current) return curriculum;

  let next = { ...current, ...change };
  if ('done' in change) {
    next = change.done
      ? { ...next, done: true, date: change.date || today }
      : { ...next, done: false, date: '' };
  }
  const nextList = isNew ? [next] : list.map((s) => (s.id === sessionId ? next : s));
  return withTopic(curriculum, topicId, nextList);
}

/** "Play again": a new blank session under the same topic. */
export function addSession(curriculum, topicId) {
  const list = sessionsOf(curriculum, topicId);
  // With nothing stored the placeholder is on screen; keep it and add one more.
  const base = list.length ? list : [emptySession()];
  return withTopic(curriculum, topicId, [...base, emptySession()]);
}

export function removeSession(curriculum, topicId, sessionId) {
  const list = sessionsOf(curriculum, topicId).filter((s) => s.id !== sessionId);
  return withTopic(curriculum, topicId, list);
}

const hasPlan = (s) => !s.done && (s.trainer.trim() || s.focus.trim());

/** 'played' if any session is done, else 'planned' if a trainer or focus is set, else 'open'. */
export function topicStatus(sessions) {
  if (sessions.some((s) => s.done)) return 'played';
  if (sessions.some(hasPlan)) return 'planned';
  return 'open';
}

export function curriculumStats(curriculum) {
  const perCategory = {};
  let total = 0;
  let played = 0;
  CURRICULUM.forEach((c) => {
    let catPlayed = 0;
    c.topics.forEach((t) => {
      total += 1;
      if (topicStatus(sessionsOf(curriculum, t.id)) === 'played') {
        played += 1;
        catPlayed += 1;
      }
    });
    perCategory[c.id] = { played: catPlayed, total: c.topics.length };
  });
  return { total, played, perCategory };
}

/** Sessions with a trainer or focus but not yet played, in curriculum order. */
export function plannedSessions(curriculum) {
  const out = [];
  CURRICULUM.forEach((c) => c.topics.forEach((t) => {
    sessionsOf(curriculum, t.id).filter(hasPlan).forEach((s) => {
      out.push({ category: c.name, topic: t.name, ...s });
    });
  }));
  return out;
}

/** 'YYYY-MM-DD' -> '16.12.2026' (Swiss style). */
export function swissDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  return m ? `${m[3]}.${m[2]}.${m[1]}` : '';
}
