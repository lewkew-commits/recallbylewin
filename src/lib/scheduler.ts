import { createEmptyCard, fsrs, generatorParameters, Rating, State, type Card, type Grade } from 'ts-fsrs'
import { MODULES, QUESTIONS, daysUntil, examDate, moduleById, type ModuleId, type Question } from '../content'
import type { Confidence, Result } from './grading'
import { store } from './store'

/**
 * Spaced repetition with FSRS (Free Spaced Repetition Scheduler), plus two exam rules:
 * 1. No review is scheduled later than 2 days before the module's exam.
 * 2. New questions are spread across modules by how close each exam is.
 */
const f = fsrs(generatorParameters({ request_retention: 0.9, maximum_interval: 30, enable_fuzz: true }))

const DAY = 86400000

export function ratingFor(result: Result, conf: Confidence): Grade {
  if (result.score === 0) return Rating.Again
  if (result.score < 1) return Rating.Hard
  if (conf === 'Geraten') return Rating.Hard
  if (conf === 'Unsicher') return Rating.Good
  return Rating.Easy
}

/** Apply an answer and return the next due date. */
export function review(q: Question, result: Result, conf: Confidence, now = new Date()): Date {
  const card: Card = store.card(q.id) ?? createEmptyCard<Card>(now)
  const next = f.next(card, now, ratingFor(result, conf)).card
  const cap = new Date(examDate(moduleById(q.module)).getTime() - 2 * DAY)
  if (next.due > cap && cap > now) next.due = cap
  store.putCard(q.id, next)
  return next.due
}

/** Probability (0..1) of recalling the question right now. Unseen questions count as 0. */
export function recall(qid: string, now = new Date()): number {
  const c = store.card(qid)
  if (!c || c.state === State.New) return 0
  return f.get_retrievability(c, now, false)
}

/**
 * How prepared the learner is for a module, 0..100: the expected share of its questions
 * still recalled on exam day if nothing more were studied. Unseen questions count as 0.
 */
export function readiness(m: ModuleId, now = new Date()): number {
  const qs = QUESTIONS.filter((q) => q.module === m)
  if (!qs.length) return 0
  const exam = examDate(moduleById(m))
  const at = exam > now ? exam : now
  return Math.round((qs.reduce((s, q) => s + recall(q.id, at), 0) / qs.length) * 100)
}

export function readinessAll(now = new Date()): number {
  const rs = MODULES.map((m) => readiness(m.id, now))
  return Math.round(rs.reduce((a, b) => a + b, 0) / rs.length)
}

function endOfToday(now: Date) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59)
}

/**
 * Today's block: everything due, then new questions weighted toward the nearest exam,
 * interleaved across modules (interleaving beats blocked practice).
 */
export function dailyQueue(size = 18, now = new Date()): Question[] {
  const eod = endOfToday(now)
  const upcoming = MODULES.filter((m) => examDate(m).getTime() > now.getTime())
  const active = new Set<ModuleId>(upcoming.map((m) => m.id))

  const due = QUESTIONS.filter((q) => {
    const c = store.card(q.id)
    return c && c.state !== State.New && c.due <= eod && active.has(q.module)
  }).sort((a, b) => store.card(a.id)!.due.getTime() - store.card(b.id)!.due.getTime())

  const picked: Question[] = due.slice(0, size)
  let free = size - picked.length
  if (free > 0 && upcoming.length) {
    const weights = upcoming.map((m) => 1 / (daysUntil(examDate(m), now) + 3))
    const total = weights.reduce((a, b) => a + b, 0)
    const fresh = (m: ModuleId) => QUESTIONS.filter((q) => q.module === m && !store.card(q.id))
    const quota = upcoming.map((m, i) => ({ m: m.id, n: Math.round((free * weights[i]) / total), pool: fresh(m.id) }))
    for (const k of quota) picked.push(...k.pool.slice(0, k.n))
    free = size - picked.length
    // fill any rounding gap from whatever is left
    if (free > 0) {
      const rest = quota.flatMap((k) => k.pool.slice(k.n))
      picked.push(...rest.slice(0, free))
    }
  }
  return interleave(picked.slice(0, size))
}

export function interleave(qs: Question[]): Question[] {
  const by = new Map<ModuleId, Question[]>()
  for (const q of qs) by.set(q.module, [...(by.get(q.module) ?? []), q])
  const out: Question[] = []
  while (out.length < qs.length) {
    for (const list of by.values()) {
      const q = list.shift()
      if (q) out.push(q)
    }
  }
  return out
}

export function shuffle<T>(a: T[]): T[] {
  const b = a.slice()
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b
}

/** Short quiz: weakest questions of one module first. */
export function quizQueue(m: ModuleId, size = 10, now = new Date()): Question[] {
  const qs = QUESTIONS.filter((q) => q.module === m)
  return shuffle(qs)
    .sort((a, b) => recall(a.id, now) - recall(b.id, now))
    .slice(0, size)
}

export function examQueue(m: ModuleId): Question[] {
  const qs = shuffle(QUESTIONS.filter((q) => q.module === m))
  if (m !== 'ML') return qs
  // Same shape as the real ML exam: 30 points in 30 minutes, 10 for code output, 10 for single tasks, 10 for K-prim.
  const code = qs.filter((q) => q.type === 'code_output')
  const kprim = qs.filter((q) => q.type === 'kprim')
  const other = qs.filter((q) => q.type !== 'code_output' && q.type !== 'kprim')
  return [...code.slice(0, 5), ...spread(other, 5), ...spread(kprim, 5)]
}

/** Pick n questions from as many different stations as possible. */
function spread(qs: Question[], n: number): Question[] {
  const seen = new Set<string | undefined>()
  const first = qs.filter((q) => !seen.has(q.station) && seen.add(q.station))
  return [...first, ...qs.filter((q) => !first.includes(q))].slice(0, n)
}

/** Up to `size` questions of one ML station, the weakest first. */
export function stationQueue(station: string, size = 8, now = new Date()): Question[] {
  return shuffle(QUESTIONS.filter((q) => q.station === station))
    .sort((a, b) => recall(a.id, now) - recall(b.id, now))
    .slice(0, size)
}

export function describeDue(d: Date, now = new Date()): string {
  const days = daysUntil(d, now)
  if (days <= 0) return 'Diese Frage kommt heute nochmals.'
  if (days === 1) return 'Diese Frage kommt morgen wieder.'
  return `Diese Frage kommt in ${days} Tagen wieder.`
}

export function minutesFor(n: number) {
  return Math.max(1, Math.round(n * 0.8))
}
