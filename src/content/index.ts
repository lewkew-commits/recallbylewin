import enc from './questions.enc.json'

export type ModuleId = 'IB' | 'LE' | 'ML'
export type QType = 'single' | 'kprim' | 'truefalse' | 'numeric' | 'code_output' | 'open'

export interface Statement { text: string; correct: boolean }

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

export const questionById = (id: string) => QUESTIONS.find((q) => q.id === id)

const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

/** Decrypts the bundled question set with the key invited users receive from the server. */
export async function unlockContent(keyB64: string): Promise<void> {
  const key = await crypto.subtle.importKey('raw', b64(keyB64), 'AES-GCM', false, ['decrypt'])
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(enc.iv) }, key, b64(enc.data))
  QUESTIONS = JSON.parse(new TextDecoder().decode(plain)) as Question[]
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
