import { createEmptyCard, fsrs, generatorParameters, Rating, State, type Card, type Grade } from 'ts-fsrs'
import { MODULES, QUESTIONS, daysUntil, examDate, moduleById, type ModuleId, type Question } from '../content'
import type { Confidence, Result } from './grading'
import { store, type ReviewEntry } from './store'

/**
 * Spaced repetition with FSRS (Free Spaced Repetition Scheduler), plus two exam rules:
 * 1. The last repetition of a question is 2 to 7 days before the module's exam.
 * 2. New questions are dosed so that all material was seen 3 days before each exam.
 */
const f = fsrs(generatorParameters({ request_retention: 0.8, maximum_interval: 30, enable_fuzz: true }))

const DAY = 86400000

export function ratingFor(result: Result, conf: Confidence): Grade {
  if (result.score === 0) return Rating.Again
  if (result.score < 1) return Rating.Hard
  if (conf === 'Geraten') return Rating.Hard
  if (conf === 'Unsicher') return Rating.Good
  return Rating.Easy
}

/** Apply an answer (already in the history) and return the next due date. */
export function review(q: Question, result: Result, conf: Confidence, now = new Date()): Date {
  const card: Card = store.card(q.id) ?? createEmptyCard<Card>(now)
  const next = f.next(card, now, ratingFor(result, conf)).card
  // Answered well enough: the next repetition is tomorrow at the earliest (a wrong answer may return today).
  const tomorrow = startOfDay(now, 1)
  if (result.score > 0 && next.due < tomorrow) next.due = tomorrow
  const cap = lastReview(q)
  if (next.due > cap && cap.getTime() - now.getTime() > 2 * DAY) {
    // One last repetition shortly before the exam, unless the answer will still be there anyway.
    const exam = examDate(moduleById(q.module))
    const safe = evidence(q.id, next) === 1 && f.get_retrievability(next, exam, false) >= 0.85
    if (!safe) next.due = cap
  }
  store.putCard(q.id, next)
  return next.due
}

/** Schedule a coding exercise: solved alone, solved with hints, or only after seeing the solution. */
export function reviewCode(id: string, help: 'none' | 'hint' | 'solution', now = new Date()): Date {
  const card: Card = store.card(id) ?? createEmptyCard<Card>(now)
  const next = f.next(card, now, help === 'none' ? Rating.Good : help === 'hint' ? Rating.Hard : Rating.Again).card
  const tomorrow = startOfDay(now, 1)
  if (next.due < tomorrow) next.due = tomorrow
  const cap = lastReview({ id, module: 'ML' })
  if (next.due > cap && cap.getTime() - now.getTime() > 2 * DAY) next.due = cap
  store.putCard(id, next)
  return next.due
}

const startOfDay = (d: Date, plus = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + plus)

/** Latest repetition of a question: 2 to 7 days before the exam, spread so they don't all fall on one day. */
function lastReview(q: Pick<Question, 'id' | 'module'>): Date {
  let h = 0
  for (const c of q.id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return new Date(examDate(moduleById(q.module)).getTime() - (2 + (h % 6)) * DAY)
}

/** Probability (0..1) of recalling the question right now. Unseen questions count as 0. */
export function recall(qid: string, now = new Date()): number {
  const c = store.card(qid)
  if (!c || c.state === State.New) return 0
  return f.get_retrievability(c, now, false)
}

/** Answer history per question, oldest first. Rebuilt only when reviews were added or reloaded. */
let history: { src: ReviewEntry[]; n: number; by: Map<string, ReviewEntry[]> } | null = null
function answers(qid: string): ReviewEntry[] {
  const src = store.reviews()
  if (!history || history.src !== src || history.n !== src.length) {
    const by = new Map<string, ReviewEntry[]>()
    for (const r of src) {
      const list = by.get(r.qid)
      if (list) list.push(r)
      else by.set(r.qid, [r])
    }
    history = { src, n: src.length, by }
  }
  return history.by.get(qid) ?? []
}

/**
 * How well a question is proven to be known, 0..1. One correct answer can be luck or short-term memory,
 * so it counts half. Full credit needs correct answers on two different days since the last miss.
 */
export function evidence(qid: string, card = store.card(qid)): number {
  if (!card) return 0
  // only answers since the card was created (a reset of the learning plan starts over)
  const list = answers(qid).slice(-card.reps)
  const days = new Set<string>()
  let partial = 0
  for (let i = list.length - 1; i >= 0; i--) {
    const r = list[i]
    if (r.score === 0) break
    if (r.score === 1 && r.conf !== 'Geraten') days.add(new Date(r.at).toDateString())
    else partial = 0.25
  }
  return days.size >= 2 ? 1 : days.size === 1 ? 0.5 : partial
}

/** Expected share of this question's points on exam day if nothing more were studied. */
export function mastery(q: Question, now = new Date()): number {
  const e = evidence(q.id)
  if (!e) return 0
  const exam = examDate(moduleById(q.module))
  return e * recall(q.id, exam > now ? exam : now)
}

/**
 * How prepared the learner is for a module, 0..100: the mean over the WHOLE exam material.
 * Questions that were never seen, or were wrong last time, count as 0.
 */
export function readiness(m: ModuleId, now = new Date()): number {
  const qs = QUESTIONS.filter((q) => q.module === m)
  if (!qs.length) return 0
  return Math.floor((qs.reduce((s, q) => s + mastery(q, now), 0) / qs.length) * 100)
}

/** How much of a module's material was seen at all, and how much of it is proven. */
export function coverage(m: ModuleId): { total: number; seen: number; solid: number } {
  const qs = QUESTIONS.filter((q) => q.module === m)
  return {
    total: qs.length,
    seen: qs.filter((q) => store.card(q.id)).length,
    solid: qs.filter((q) => evidence(q.id) === 1).length,
  }
}

/** Readiness as text: a first small step should not read as nothing. */
export const percent = (r: number, seen: number) => (r === 0 && seen > 0 ? 'weniger als 1 %' : `${r} %`)

export function readinessAll(now = new Date()): number {
  const rs = MODULES.map((m) => readiness(m.id, now))
  return Math.round(rs.reduce((a, b) => a + b, 0) / rs.length)
}

function endOfToday(now: Date) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59)
}

/** All new material should be seen this many days before the exam, the rest is for repetition. */
const BUFFER_DAYS = 3
export const BLOCK = 20

/** Unseen questions in learning order: ML follows the path, the others rotate through their topics, past exams first. */
function unseen(m: ModuleId): Question[] {
  const qs = QUESTIONS.filter((q) => q.module === m && !store.card(q.id))
  if (m === 'ML') return qs
  const past = (q: Question) => (q.source.startsWith('Altprüfung') ? 0 : 1)
  return byTopic(qs.slice().sort((a, b) => past(a) - past(b)))
}

/** One question per topic in turn, keeping the order within each topic. */
function byTopic(qs: Question[]): Question[] {
  const by = new Map<string, Question[]>()
  for (const q of qs) by.set(q.topic, [...(by.get(q.topic) ?? []), q])
  const lists = [...by.values()]
  const out: Question[] = []
  for (let i = 0; out.length < qs.length; i++) for (const l of lists) if (l[i]) out.push(l[i])
  return out
}

/** Everything on today's plan: due repetitions (weakest first) and the new questions needed to finish in time. */
export function todayPlan(now = new Date()): { due: Question[]; fresh: Question[] } {
  const eod = endOfToday(now)
  const today = now.toDateString()
  const upcoming = MODULES.filter((m) => examDate(m).getTime() > now.getTime())
  const active = new Set<ModuleId>(upcoming.map((m) => m.id))
  const due = QUESTIONS.filter((q) => {
    const c = store.card(q.id)
    if (!c || c.state === State.New || c.due > eod || !active.has(q.module)) return false
    // plans saved by older versions can be due again on the day of a correct answer
    const last = answers(q.id).at(-1)
    return !(last && last.score > 0 && new Date(last.at).toDateString() === today)
  })
    .map((q) => ({ q, r: recall(q.id, now) }))
    .sort((a, b) => a.r - b.r)
    .map((x) => x.q)

  const lists = upcoming.map((m) => {
    const open = unseen(m.id)
    const startedToday = QUESTIONS.filter((q) => {
      if (q.module !== m.id || !store.card(q.id)) return false
      const first = answers(q.id)[0]
      return !!first && new Date(first.at).toDateString() === today
    }).length
    const days = Math.max(1, daysUntil(examDate(m), now) - BUFFER_DAYS)
    const target = Math.ceil((open.length + startedToday) / days)
    return open.slice(0, Math.max(0, target - startedToday))
  })
  return { due, fresh: lists.flat() }
}

/**
 * The next block of today's plan. Repetitions and new questions share it in proportion, so a backlog
 * never blocks new material, and modules are interleaved (interleaving beats blocked practice).
 */
export function dailyQueue(size = BLOCK, now = new Date()): Question[] {
  const { due, fresh } = todayPlan(now)
  const total = due.length + fresh.length
  if (total <= size) return interleave([...due, ...fresh])
  const nDue = Math.round((size * due.length) / total)
  return interleave([...due.slice(0, nDue), ...evenly(fresh, size - nDue)])
}

/** Up to n new questions, each module in proportion to what it still has planned today. */
function evenly(qs: Question[], n: number): Question[] {
  const by = new Map<ModuleId, Question[]>()
  for (const q of qs) by.set(q.module, [...(by.get(q.module) ?? []), q])
  return [...by.values()]
    .flatMap((l) => l.map((q, i) => ({ q, at: (i + 0.5) / l.length })))
    .sort((a, b) => a.at - b.at)
    .slice(0, n)
    .map((x) => x.q)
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

/** Mock exam in the format of the most recent real one, topics spread as widely as possible. */
export function examQueue(m: ModuleId): Question[] {
  const qs = shuffle(QUESTIONS.filter((q) => q.module === m))
  const of = (...t: Question['type'][]) => qs.filter((q) => t.includes(q.type))
  if (m === 'IB') {
    // January 2026: 40 multiple choice questions, then about 20 points of open, true/false and calculation tasks.
    const mc = byTopic(of('single').filter((q) => maxPoints(q) === 1)).slice(0, 40)
    const part2 = [...of('open').filter((q) => maxPoints(q) <= 4).slice(0, 2), ...of('truefalse').slice(0, 4)]
    let pts = part2.reduce((s, q) => s + maxPoints(q), 0)
    for (const q of byTopic(of('numeric'))) {
      if (pts + maxPoints(q) > 20) continue
      part2.push(q)
      pts += maxPoints(q)
    }
    return [...sameCase(mc), ...sameCase(part2)]
  }
  // January 2026: 37 tasks for 60 points, 23 K-prim and 14 single choice.
  if (m === 'LE') return sameCase(shuffle([...byTopic(of('kprim')).slice(0, 23), ...byTopic(of('single')).slice(0, 14)]))
  // 30 points in 30 minutes, 10 for code output, 10 for single tasks, 10 for K-prim.
  const other = qs.filter((q) => q.type !== 'code_output' && q.type !== 'kprim')
  return [...of('code_output').slice(0, 5), ...byTopic(other).slice(0, 5), ...byTopic(of('kprim')).slice(0, 5)]
}

export const maxPoints = (q: Question) => (q.type === 'kprim' ? 2 : (q.points ?? 1))

/** Moves questions about the same case next to each other. */
function sameCase(qs: Question[]): Question[] {
  const out: Question[] = []
  for (const q of qs) {
    const i = q.case ? out.findLastIndex((x) => x.case === q.case) : -1
    if (i < 0) out.push(q)
    else out.splice(i + 1, 0, q)
  }
  return out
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
