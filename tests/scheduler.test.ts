import { readFileSync } from 'node:fs'
import { MODULES, QUESTIONS, daysUntil, examDate, moduleById, setQuestions, type Question } from '../src/content'
import type { Confidence, Result } from '../src/lib/grading'
import { coverage, dailyQueue, evidence, examQueue, maxPoints, readiness, review, todayPlan } from '../src/lib/scheduler'
import { store } from '../src/lib/store'

setQuestions(JSON.parse(readFileSync(new URL('../content/questions.json', import.meta.url), 'utf8')) as Question[])

let fail = 0
const ok = (cond: boolean, what: string) => { if (!cond) { fail++; console.log('FAIL', what) } }
const day = (n: number, h = 18) => new Date(2026, 11, 30 + n, h)
const early = (n: number, h = 18) => new Date(2026, 11, 1 + n, h)

function answer(q: Question, score: number, now: Date, conf: Confidence = 'Sicher') {
  const result: Result = { score, points: score, maxPoints: 1, correct: score === 1, wrongStatements: [] }
  store.addReview({ qid: q.id, at: now.toISOString(), score, conf, points: 0, mode: 'daily' })
  return review(q, result, conf, now)
}

// --- readiness ---
const [a, b, c, d] = QUESTIONS.filter((q) => q.module === 'LE')
ok(readiness('LE', early(0)) === 0, 'nothing learned is 0 %')
answer(a, 1, early(0)); ok(evidence(a.id) === 0.5, 'one correct answer counts half')
answer(a, 1, early(0, 19)); ok(evidence(a.id) === 0.5, 'twice on the same day still counts half')
answer(a, 1, early(1)); ok(evidence(a.id) === 1, 'two days count fully')
answer(a, 0, early(2)); ok(evidence(a.id) === 0, 'a miss resets')
answer(b, 1, early(0), 'Geraten'); ok(evidence(b.id) === 0.25, 'a lucky guess counts a quarter')
answer(c, 0.5, early(0)); ok(evidence(c.id) === 0.25, 'partly right counts a quarter')
ok(answer(d, 1, early(0), 'Unsicher') >= new Date(2026, 11, 2), 'a correct answer is not repeated the same day')
ok(coverage('LE').seen === 4 && coverage('LE').total > 200, 'coverage')
ok(readiness('LE', early(2)) < 2, 'four questions are not half an exam')

// --- mock exams ---
for (let i = 0; i < 20; i++) for (const m of MODULES) {
  const qs = examQueue(m.id)
  const pts = qs.reduce((s, q) => s + maxPoints(q), 0)
  ok(new Set(qs).size === qs.length, `${m.id} exam has no duplicates`)
  if (m.id === 'LE') ok(qs.length === 37 && pts === 60, `LE exam 37 tasks, 60 points (${qs.length}, ${pts})`)
  if (m.id === 'IB') ok(qs.filter((q) => q.type === 'single').length === 40 && pts >= 57 && pts <= 60, `IB exam 40 MC, about 60 points (${pts})`)
  if (m.id === 'ML') ok(qs.length === 15, 'ML exam 15 tasks')
}

// --- a learner who does the whole plan every day, right 60 % at first and 85 % on repetition, sees all material in time ---
let seed = 1
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const perDay: number[] = []
for (let n = 0; day(n) < examDate(moduleById('ML')); n++) {
  let count = 0
  for (let block = 0; block < 30; block++) {
    const now = new Date(day(n, 8).getTime() + block * 20 * 60000)
    const plan = todayPlan(now)
    if (n < 13 && block === 0) ok(plan.fresh.length > 0, 'new material every day')
    const qs = dailyQueue(20, now)
    ok(qs.length === Math.min(20, plan.due.length + plan.fresh.length), 'blocks are full')
    if (!qs.length) break
    for (const q of qs) { answer(q, rnd() < (store.card(q.id) ? 0.85 : 0.6) ? 1 : 0, now, 'Unsicher'); count++ }
  }
  perDay.push(count)
  for (const m of MODULES) if (daysUntil(examDate(m), day(n)) === 2) {
    const v = coverage(m.id)
    ok(v.seen === v.total, `${m.id} fully seen two days before the exam (${v.seen}/${v.total})`)
    console.log(`${m.id} two days before the exam: ${readiness(m.id, day(n))} % ready, ${v.solid}/${v.total} solid`)
  }
}
console.log('questions per day', perDay.join(' '))
console.log(`scheduler checked, ${fail} failures`)
process.exit(fail ? 1 : 0)
