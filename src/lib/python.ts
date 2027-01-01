import { useSyncExternalStore } from 'react'
import { FILES, loadCode } from '../content'

/** Python in the browser. Versions are pinned, so results stay the same until the exam. */
const BASE = (import.meta.env.VITE_PYODIDE_URL as string | undefined) || 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/'
const SEABORN = 'py/seaborn-0.13.2-py3-none-any.whl'
/** Longest time a cell may run, endless loops are normally caught much earlier by the runner. */
const LIMIT = 30_000

export type OutBlock =
  | { k: 'text'; t: string }
  | { k: 'table'; cols: string[]; rows: string[][]; note?: string | null }
  | { k: 'img'; src: string }

export interface RunError { title: string; hint: string; line: number | null; raw: string }
export interface Rounds { loop: string[]; cols: string[]; start: string[]; rows: { i: string[]; calc: string[]; vals: string[] }[]; more: number }
export interface Frame { line: number; vars: Record<string, string>; calc: string | null }
export interface RunResult {
  out: OutBlock[]
  error: RunError | null
  check: { ok: boolean; msg: string } | null
  trace: { frames: Frame[]; rounds: Rounds | null } | null
}

export type PyState = 'off' | 'loading' | 'ready' | 'running' | 'error'

let state: PyState = 'off'
const listeners = new Set<() => void>()
const set = (s: PyState) => {
  state = s
  listeners.forEach((l) => l())
}
export const usePython = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )

interface Waiting { done: (r: RunResult) => void; timer?: ReturnType<typeof setTimeout> }
let worker: Worker | null = null
let seq = 0
let pending = 0
const waiting = new Map<number, Waiting>()

const failed = (title: string, hint: string, raw = ''): RunResult => ({ out: [], error: { title, hint, line: null, raw }, check: null, trace: null })

function stop(result: RunResult, next: PyState) {
  worker?.terminate()
  worker = null
  pending = 0
  for (const w of waiting.values()) {
    clearTimeout(w.timer)
    w.done(result)
  }
  waiting.clear()
  set(next)
}

const OFFLINE = failed('Python konnte nicht geladen werden', 'Prüfe deine Internetverbindung und versuche es nochmals.')

function onMessage({ data: m }: MessageEvent) {
  if (m.t === 'start') {
    const w = waiting.get(m.id)
    if (w) w.timer = setTimeout(() => stop(failed('Das dauert zu lange', 'Nach 30 Sekunden wurde abgebrochen. Prüfe, ob eine Schleife endlos läuft.'), 'off'), LIMIT)
    return
  }
  if (m.t === 'fail') return stop({ ...OFFLINE, error: { ...OFFLINE.error!, raw: m.message.slice(0, 200) } }, 'error')
  if (m.t === 'result') {
    const w = waiting.get(m.id)
    waiting.delete(m.id)
    clearTimeout(w?.timer)
    w?.done(m.result)
  }
  pending--
  set(waiting.size ? 'running' : pending > 0 ? 'loading' : 'ready')
}

/** Starts Python and loads the packages `code` imports, so the first run is quick. */
export async function preparePython(code = '') {
  try {
    await loadCode()
  } catch {
    return stop(OFFLINE, 'error')
  }
  const fresh = !worker
  if (!worker) {
    worker = new Worker(new URL('./py.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = onMessage
    worker.onerror = () => stop(OFFLINE, 'error')
  }
  pending++
  if (!waiting.size) set('loading')
  worker.postMessage(fresh ? { t: 'init', id: ++seq, base: BASE, seaborn: new URL(SEABORN, document.baseURI).href, files: FILES, code } : { t: 'prepare', id: ++seq, code })
}

export async function runPython(code: string, setup = '', checks: [string, string][] | null = null): Promise<RunResult> {
  if (!worker) await preparePython(setup)
  if (!worker) return OFFLINE
  return new Promise((done) => {
    const id = ++seq
    pending++
    waiting.set(id, { done })
    set(state === 'loading' ? 'loading' : 'running')
    worker!.postMessage({ t: 'run', id, code, setup, checks })
  })
}
