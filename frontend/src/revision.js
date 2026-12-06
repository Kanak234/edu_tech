// revision.js — SPACED REPETITION ("Aaj revise karo") using the Leitner box method.
// WHY: students forget ~half of a lecture within days. Every question answered WRONG or
// by GUESS (tukka) goes into a deck and comes back after 1, 3, 7, 14, then 21 days (3-week retest).
// Right answer -> next box (longer gap). Wrong -> back to box 0 (tomorrow).
// FLOW: QuizView.submit -> addToDeck() ; ProgressPage -> dueCards() -> RevisionQuiz -> review()
const KEY = 'vidya.revision.v1'
const GAPS_DAYS = [1, 3, 7, 14, 21] // last box = 3-week retest before a card is 'mastered'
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
