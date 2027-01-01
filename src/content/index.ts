import enc from './questions.enc.json'
import lessonsEnc from './ml-lessons.enc.json'

export type ModuleId = 'IB' | 'LE' | 'ML'
export type QType = 'single' | 'kprim' | 'truefalse' | 'numeric' | 'code_output' | 'open'

export interface Statement { text: string; correct: boolean }

export interface TableData { cols: string[]; rows: string[][]; note?: string | null }

/** Score curves over a hyperparameter: in-sample (optional) and out-of-sample. */
export interface CurveData { x: number[]; xlabel: string; ins?: number[]; out: number[]; left?: string; right?: string }

export interface Question {
  id: string
  module: ModuleId
  topic: string
  type: QType
  source: string
  case?: string
  prompt: string
  code?: string
  options?: string[]
  /** index for single/code_output with options, boolean for truefalse, number/string otherwise */
  answer?: number | string | boolean
  statements?: Statement[]
  tolerance?: number
  unit?: string
  accept?: string[]
  /** render options in monospace */
  code_options?: boolean
  /** ML learning path: which station the question belongs to */
  station?: string
  table?: TableData
  chart?: CurveData
  /** worked solution, one line per step */
  steps?: string[]
  /** open questions: points of the model answer, the learner grades their own text against them */
  model?: string[]
  /** exam points for a full answer (default 1, K-prim 2) */
  points?: number
  explanation: string
  ref: string
}

export interface ModuleMeta {
  id: ModuleId
  name: string
  short: string
  exam: string // ISO date, local
  examLabel: string
  simMinutes: number
}

export const MODULES: ModuleMeta[] = [
  { id: 'IB', name: 'International Business', short: 'Int. Business', exam: '2027-01-18', examLabel: '18. Jan.', simMinutes: 60 },
  { id: 'LE', name: 'Leadership & Ethik', short: 'Leadership', exam: '2027-01-25', examLabel: '25. Jan.', simMinutes: 60 },
  { id: 'ML', name: 'Machine Learning', short: 'Machine Learning', exam: '2027-01-26', examLabel: '26. Jan.', simMinutes: 30 },
]

export const moduleById = (id: ModuleId) => MODULES.find((m) => m.id === id)!

/** Filled by unlockContent() after login. */
export let QUESTIONS: Question[] = []

/** One page of a lesson is a list of blocks, see src/screens/ml/Lesson.tsx. */
export type Block =
  | { k: 'p' | 'note'; t: string }
  | { k: 'code'; code: string; out: string | null }
  | { k: 'table'; cols: string[]; rows: string[][]; note?: string | null }
  | { k: 'check'; q: string; o: string[]; a: number; why: string; mono?: boolean }
  | { k: 'w'; w: string; d: Record<string, unknown> }

export interface Station { id: string; name: string; ref: string; steps: { title: string; blocks: Block[] }[] }

/** Machine Learning learning path, in study order. Filled by unlockContent(). */
export let STATIONS: Station[] = []

export const questionById = (id: string) => QUESTIONS.find((q) => q.id === id)

export interface Quiz { q: string; o: string[]; a: number; why: string }

/** A coding exercise: look at an example, write it yourself, remember it. */
export interface CodeTask {
  id: string
  station: string
  title: string
  /** where it comes from in the course material */
  nb: string
  why: string
  demo: string
  demoSetup: string
  guess: Quiz
  task: string
  /** code that already ran before the learner's cell */
  setup: string
  start: string
  sol: string
  /** [Python expression that must be true, message if it is not] */
  checks: [string, string][]
  tips: string[]
  keep: string
  exam: Quiz & { code: string }
}

/** Filled by loadCode(), only needed in the coding area. */
export let CODE: CodeTask[] = []
/** Course data sets by file name. */
export let FILES: Record<string, string> = {}

const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

let key: CryptoKey | null = null
const open = async (e: { iv: string; data: string }) =>
  JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(e.iv) }, key!, b64(e.data))))

/** Decrypts the bundled question set with the key invited users receive from the server. */
export async function unlockContent(keyB64: string): Promise<void> {
  key = await crypto.subtle.importKey('raw', b64(keyB64), 'AES-GCM', false, ['decrypt'])
  QUESTIONS = (await open(enc)) as Question[]
  STATIONS = (await open(lessonsEnc)) as Station[]
}

let codeLoad: Promise<void> | null = null
/** Loads the coding exercises and data sets on first use, they are not part of the start bundle. */
export function loadCode(): Promise<void> {
  codeLoad ??= import('./ml-code.enc.json')
    .then((m) => open(m.default))
    .then((c: { tasks: CodeTask[]; files: Record<string, string> }) => {
      CODE = c.tasks
      FILES = c.files
    })
    .catch((e) => {
      codeLoad = null
      throw e
    })
  return codeLoad
}

/** For tests and tooling that read the plaintext file directly. */
export function setQuestions(qs: Question[]) {
  QUESTIONS = qs
}

export function examDate(m: ModuleMeta): Date {
  const [y, mo, d] = m.exam.split('-').map(Number)
  return new Date(y, mo - 1, d, 8, 0, 0)
}

export function daysUntil(d: Date, now = new Date()): number {
  const a = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const b = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  return Math.max(0, Math.round((b.getTime() - a.getTime()) / 86400000))
}

/** The next exam that has not happened yet (falls back to the last one). */
export function nextExam(now = new Date()): ModuleMeta {
  return MODULES.find((m) => examDate(m).getTime() > now.getTime()) ?? MODULES[MODULES.length - 1]
}
