import { QUESTIONS, STATIONS, type Station } from '../content'
import { store } from './store'

/** Number of past exams in the bank that contain at least one question of this station. */
const examOf = (source: string) => source.match(/Altprüfung (HS|FS) ?(\d\d)/)?.slice(1).join('')
export const examCount = () => new Set(QUESTIONS.filter((q) => q.module === 'ML').map((q) => examOf(q.source)).filter(Boolean)).size
export const examsWith = (station: string) => new Set(QUESTIONS.filter((q) => q.station === station).map((q) => examOf(q.source)).filter(Boolean)).size

export interface StationState { total: number; seen: number; right: number; mastered: boolean; pages: number; lessonDone: boolean }

/** A station counts as mastered with at least 8 answered questions, 80 % of them right on the latest try. */
export function stationState(s: Station): StationState {
  const ids = new Set(QUESTIONS.filter((q) => q.station === s.id).map((q) => q.id))
  const latest = new Map<string, number>()
  for (const r of store.reviews()) if (ids.has(r.qid)) latest.set(r.qid, r.score)
  const right = [...latest.values()].filter((v) => v === 1).length
  const pages = store.lesson(s.id)
  return { total: ids.size, seen: latest.size, right, mastered: latest.size >= Math.min(8, ids.size) && right / latest.size >= 0.8, pages, lessonDone: pages >= s.steps.length }
}

/** The first station that is not mastered yet. */
export const nextStation = () => STATIONS.find((s) => !stationState(s).mastered)

/** Least-squares polynomial of the given degree through (x, y). Returns the prediction function. */
export function polyfit(x: number[], y: number[], degree: number): (v: number) => number {
  const lo = Math.min(...x)
  const hi = Math.max(...x)
  const u = (v: number) => (2 * (v - lo)) / (hi - lo) - 1
  const m = degree + 1
  const row = (v: number) => Array.from({ length: m }, (_, k) => u(v) ** k)
  const A = Array.from({ length: m }, () => new Array<number>(m + 1).fill(0))
  x.forEach((v, i) => {
    const r = row(v)
    for (let a = 0; a < m; a++) {
      for (let b = 0; b < m; b++) A[a][b] += r[a] * r[b]
      A[a][m] += r[a] * y[i]
    }
  })
  for (let c = 0; c < m; c++) {
    let p = c
    for (let r = c + 1; r < m; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r
    ;[A[c], A[p]] = [A[p], A[c]]
    for (let r = 0; r < m; r++) {
      if (r === c) continue
      const f = A[r][c] / A[c][c]
      for (let k = c; k <= m; k++) A[r][k] -= f * A[c][k]
    }
  }
  const beta = A.map((r, i) => r[m] / r[i])
  return (v) => row(v).reduce((s, t, k) => s + t * beta[k], 0)
}

export const mse = (f: (v: number) => number, x: number[], y: number[]) => x.reduce((s, v, i) => s + (f(v) - y[i]) ** 2, 0) / x.length
