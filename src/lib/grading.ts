import type { Question } from '../content'

export type Confidence = 'Geraten' | 'Unsicher' | 'Sicher'

/** What the learner entered, per question type. */
export type Response =
  | { kind: 'choice'; index: number }
  | { kind: 'kprim'; values: (boolean | null)[] }
  | { kind: 'bool'; value: boolean }
  | { kind: 'text'; value: string }
  | { kind: 'self'; score: 0 | 0.5 | 1 }

export interface Result {
  /** 0..1 share of the exam points */
  score: number
  /** exam-style points, e.g. 1 of 2 for K-prim */
  points: number
  maxPoints: number
  correct: boolean
  /** statement indices that were wrong (K-prim) */
  wrongStatements: number[]
}

const norm = (s: string) =>
  s.trim().toLowerCase().replace(/\s+/g, '').replace(/^['"]|['"]$/g, '').replace(',', '.')

export function grade(q: Question, r: Response): Result {
  const max = q.points ?? 1
  switch (q.type) {
    case 'single': {
      const ok = r.kind === 'choice' && r.index === q.answer
      return res(ok ? 1 : 0, max)
    }
    case 'truefalse': {
      const ok = r.kind === 'bool' && r.value === Boolean(q.answer)
      return res(ok ? 1 : 0, max)
    }
    case 'kprim': {
      const st = q.statements ?? []
      const vals = r.kind === 'kprim' ? r.values : []
      const wrong = st.map((s, i) => (vals[i] === s.correct ? -1 : i)).filter((i) => i >= 0)
      // ZHAW K-prim scoring: 4 right = 2 points, 3 right = 1 point, else 0
      const pts = wrong.length === 0 ? 2 : wrong.length === 1 ? 1 : 0
      return { score: pts / 2, points: pts, maxPoints: 2, correct: pts === 2, wrongStatements: wrong }
    }
    case 'numeric': {
      if (r.kind !== 'text') return res(0, max)
      const v = Number(r.value.replace(/['’\s]/g, '').replace(',', '.'))
      const target = Number(q.answer)
      const ok = Number.isFinite(v) && Math.abs(v - target) <= (q.tolerance ?? 0) + 1e-9
      return res(ok ? 1 : 0, max)
    }
    case 'code_output': {
      if (q.options && r.kind === 'choice') return res(r.index === q.answer ? 1 : 0, max)
      if (r.kind !== 'text') return res(0, max)
      const accept = (q.accept ?? [String(q.answer)]).map(norm)
      const given = norm(r.value)
      // 0.5, .5 and 0.50 are the same output
      const same = (a: string) => a === given || (given !== '' && Number.isFinite(Number(given)) && Math.abs(Number(a) - Number(given)) < 1e-9)
      return res(accept.some(same) ? 1 : 0, max)
    }
    case 'open': {
      const s = r.kind === 'self' ? r.score : 0
      return { score: s, points: s, maxPoints: 1, correct: s === 1, wrongStatements: [] }
    }
  }
}

function res(score: number, max: number): Result {
  return { score, points: score * max, maxPoints: max, correct: score === 1, wrongStatements: [] }
}

/** Points for the weekly leaderboard: 10 per full answer, bonus for honest confidence. */
export function leaderboardPoints(result: Result, conf: Confidence): number {
  const base = Math.round(result.score * 10)
  const calibrated = (result.correct && conf === 'Sicher') || (!result.correct && conf !== 'Sicher')
  return base + (calibrated ? 2 : 0)
}
