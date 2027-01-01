import { useEffect, useState } from 'react'
import { CODE, loadCode, type CodeTask } from '../content'
import { store } from './store'

export const isSolved = (t: CodeTask) => !!store.card(t.id)

export function dueCode(now = new Date()): CodeTask[] {
  const eod = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59)
  return CODE.filter((t) => {
    const c = store.card(t.id)
    return c && c.due <= eod
  })
}

export const nextCode = (after?: CodeTask): CodeTask | undefined => {
  const open = CODE.filter((t) => !isSolved(t) && t.id !== after?.id)
  return open.find((t) => t.station === after?.station) ?? open[0]
}

/** For a repetition only the given data stays, everything with a gap has to come from memory. */
export function fromMemory(t: CodeTask): string {
  const lines = t.start.split('\n')
  const given = lines.slice(0, lines.findIndex((l) => l.includes('___')))
  return given.length ? given.join('\n') + '\n' : ''
}

/** True as soon as the exercises are decrypted. */
export function useCode(): { ready: boolean; failed: boolean } {
  const [s, setS] = useState(CODE.length ? 'ready' : 'wait')
  useEffect(() => {
    let on = true
    loadCode().then(() => on && setS('ready'), () => on && setS('failed'))
    return () => { on = false }
  }, [])
  return { ready: s === 'ready', failed: s === 'failed' }
}

const KEY = 'recall.code.'
/** Code in progress, on this device only. */
export const draft = {
  get(id: string): string | null {
    try { return localStorage.getItem(KEY + id) } catch { return null }
  },
  set(id: string, code: string | null) {
    try {
      if (code === null) localStorage.removeItem(KEY + id)
      else localStorage.setItem(KEY + id, code)
    } catch { /* storage unavailable */ }
  },
}
