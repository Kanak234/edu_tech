// revision.js — SPACED REPETITION ("Aaj revise karo") using the Leitner box method.
// WHY: students forget ~half of a lecture within days. Every question answered WRONG or
// by GUESS (tukka) goes into a deck and comes back after 1, 3, 7, 14, then 21 days (3-week retest).
// Right answer -> next box (longer gap). Wrong -> back to box 0 (tomorrow).
// FLOW: QuizView.submit -> addToDeck() ; ProgressPage -> dueCards() -> RevisionQuiz -> review()
const KEY = 'vidya.revision.v1'
export const GAPS_DAYS = [1, 3, 7, 14, 21] // last box = 3-week retest before a card is 'mastered'
const DAY = 24 * 60 * 60 * 1000

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(d) ? d : []
  } catch {
    return []
  }
}

function save(deck) {
  try {
    localStorage.setItem(KEY, JSON.stringify(deck.slice(0, 500)))
  } catch {
    /* ignore */
  }
}

// Same question from the same lesson = same card (no duplicates).
const cardId = (lessonId, q) => `${lessonId}::${q.question}`.slice(0, 300)

export function addToDeck(lessonId, title, questions) {
  const deck = load()
  const now = Date.now()
  for (const q of questions) {
    const id = cardId(lessonId, q)
    const existing = deck.find((c) => c.id === id)
    if (existing) {
      existing.box = 0
      existing.due = now + GAPS_DAYS[0] * DAY
    } else {
      deck.push({ id, lessonId, title, q, box: 0, due: now + GAPS_DAYS[0] * DAY })
    }
  }
  save(deck)
}

export function dueCards(now = Date.now()) {
  return load().filter((c) => c.due <= now)
}

export function deckSize() {
  return load().length
}

export function nextDue() {
  const deck = load()
  return deck.length ? Math.min(...deck.map((c) => c.due)) : null
}

export function review(id, correct) {
  const deck = load()
  const card = deck.find((c) => c.id === id)
  if (!card) return
  if (correct && card.box >= GAPS_DAYS.length - 1) {
    save(deck.filter((c) => c.id !== id)) // mastered -> leaves the deck
    return
  }
  card.box = correct ? card.box + 1 : 0
  card.due = Date.now() + GAPS_DAYS[card.box] * DAY
  save(deck)
}

// ---- v1.6: everything the improved Revise page needs -----------------------------------
export function allCards() {
  return load().sort((a, b) => a.due - b.due)
}

// Where to study the card's topic again: 3D-lab cards go back to that lab, others to the lesson.
export function sourceLink(card) {
  return card.lessonId.startsWith('lab-') ? `/lab?sim=${encodeURIComponent(card.lessonId.slice(4))}` : `/lesson/${encodeURIComponent(card.lessonId)}`
}

// How many cards come up today / tomorrow / this week (the "plan" strip).
export function schedule(now = Date.now()) {
  const deck = load()
  const end = (d) => { const t = new Date(now); t.setHours(23, 59, 59, 999); return t.getTime() + d * DAY }
  return {
    today: deck.filter((c) => c.due <= end(0)).length,
    tomorrow: deck.filter((c) => c.due > end(0) && c.due <= end(1)).length,
    week: deck.filter((c) => c.due > end(1) && c.due <= end(7)).length,
  }
}

// Practice ANY time: a correct answer here does not move the card forward early (the spacing
// is what makes memory stick), but a wrong answer still sends it back to "tomorrow".
export function practiceReview(id, correct) {
  if (correct) return
  const deck = load()
  const card = deck.find((c) => c.id === id)
  if (!card) return
  card.box = 0
  card.due = Date.now() + GAPS_DAYS[0] * DAY
  save(deck)
}

// Daily streak: a day counts when the student answers at least one revision card.
const STREAK_KEY = 'vidya.streak.v1'
const dayStr = (t = Date.now()) => new Date(t).toISOString().slice(0, 10)
export function markRevisedToday() {
  try {
    const s = JSON.parse(localStorage.getItem(STREAK_KEY) || '{}')
    const today = dayStr()
    if (s.last === today) return
    const yesterday = dayStr(Date.now() - DAY)
    const next = { last: today, count: s.last === yesterday ? (s.count || 0) + 1 : 1, best: 0 }
    next.best = Math.max(s.best || 0, next.count)
    localStorage.setItem(STREAK_KEY, JSON.stringify(next))
  } catch { /* ignore */ }
}
export function streak() {
  try {
    const s = JSON.parse(localStorage.getItem(STREAK_KEY) || '{}')
    const alive = s.last === dayStr() || s.last === dayStr(Date.now() - DAY)
    return { count: alive ? s.count || 0 : 0, best: s.best || 0, doneToday: s.last === dayStr() }
  } catch { return { count: 0, best: 0, doneToday: false } }
}
