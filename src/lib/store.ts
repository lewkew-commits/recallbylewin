import type { Card } from 'ts-fsrs'
import type { Confidence } from './grading'
import { supabase } from './supabase'

/**
 * Learning state. Screens read and write synchronously against a local cache;
 * every write is also sent to Supabase (cards, reviews, reports, profiles).
 * Writes that fail (offline) wait in an outbox and are retried on the next start.
 */

export interface StoredCard extends Omit<Card, 'due' | 'last_review'> {
  due: string
  last_review?: string
}

export interface ReviewEntry {
  qid: string
  at: string
  score: number
  conf: Confidence
  points: number
  mode: 'daily' | 'quiz' | 'exam'
}

export interface Report { qid: string; at: string; note: string }

type Op =
  | { t: 'card'; qid: string; card: StoredCard }
  | { t: 'review'; r: ReviewEntry }
  | { t: 'report'; r: Report }
  | { t: 'nick'; nickname: string }

interface State {
  user: string | null
  cards: Record<string, StoredCard>
  reviews: ReviewEntry[]
  nickname: string
  outbox: Op[]
  /** ML lessons: furthest page reached per station (this device only) */
  lessons: Record<string, number>
}

const KEY = 'recall.v2'
const fresh = (): State => ({ user: null, cards: {}, reviews: [], nickname: '', outbox: [], lessons: {} })

let cache: State | null = null

function load(): State {
  if (cache) return cache
  try {
    const raw = localStorage.getItem(KEY)
    cache = raw ? { ...fresh(), ...JSON.parse(raw) } : fresh()
  } catch {
    cache = fresh()
  }
  return cache!
}

function save() {
  try {
    if (cache) localStorage.setItem(KEY, JSON.stringify(cache))
  } catch {
    /* storage unavailable: keep in memory */
  }
}

async function send(op: Op): Promise<boolean> {
  const user = load().user
  if (!user) return false
  let error: unknown = null
  switch (op.t) {
    case 'card':
      ;({ error } = await supabase.from('cards').upsert({ user_id: user, qid: op.qid, card: op.card, due: op.card.due, updated_at: new Date().toISOString() }))
      break
    case 'review':
      ;({ error } = await supabase.from('reviews').insert({ user_id: user, ...op.r }))
      break
    case 'report':
      ;({ error } = await supabase.from('reports').insert({ user_id: user, ...op.r }))
      break
    case 'nick':
      ;({ error } = await supabase.from('profiles').update({ nickname: op.nickname || null, show_in_ranking: !!op.nickname }).eq('id', user))
      break
  }
  return !error
}

function queue(op: Op) {
  load().outbox.push(op)
  save()
}

function push(op: Op) {
  send(op)
    .then((ok) => {
      if (!ok) queue(op)
    })
    .catch(() => queue(op))
}

async function flush() {
  const s = load()
  const pending = s.outbox
  s.outbox = []
  save()
  for (const op of pending) if (!(await send(op))) queue(op)
}

/** The server returns at most 1000 rows per request, so read page by page. null = failed, keep the local copy. */
async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[] | null> {
  const size = 1000
  const rows: T[] = []
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + size - 1)
    if (error || !data) return null
    rows.push(...(data as T[]))
    if ((data as T[]).length < size) return rows
  }
}

export const store = {
  /** Load this user's state from the server (server wins), then send anything still queued. */
  async connect(userId: string) {
    if (load().user && load().user !== userId) cache = fresh()
    const st = load()
    st.user = userId
    await flush()
    const [cards, reviews, profile] = await Promise.all([
      allRows<{ qid: string; card: StoredCard }>((a, b) => supabase.from('cards').select('qid, card').eq('user_id', userId).order('qid').range(a, b)),
      allRows<ReviewEntry>((a, b) => supabase.from('reviews').select('qid, at, score, conf, points, mode').eq('user_id', userId).order('at').order('qid').range(a, b)),
      supabase.from('profiles').select('nickname').eq('id', userId).maybeSingle(),
    ])
    if (cards) st.cards = Object.fromEntries(cards.map((c) => [c.qid, c.card]))
    if (reviews) st.reviews = reviews
    if (!profile.error && profile.data) st.nickname = profile.data.nickname ?? ''
    save()
  },
  card(qid: string): Card | undefined {
    const c = load().cards[qid]
    if (!c) return undefined
    return { ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined }
  },
  putCard(qid: string, c: Card) {
    const stored: StoredCard = {
      ...c,
      due: c.due.toISOString(),
      last_review: c.last_review ? new Date(c.last_review).toISOString() : undefined,
    }
    load().cards[qid] = stored
    save()
    push({ t: 'card', qid, card: stored })
  },
  addReview(r: ReviewEntry) {
    load().reviews.push(r)
    save()
    push({ t: 'review', r })
  },
  reviews(): ReviewEntry[] {
    return load().reviews
  },
  /** Pages of an ML lesson already read, 0 = not started. */
  lesson(station: string): number {
    return load().lessons[station] ?? 0
  },
  setLesson(station: string, pages: number) {
    const s = load()
    s.lessons[station] = Math.max(s.lessons[station] ?? 0, pages)
    save()
  },
  addReport(r: Report) {
    push({ t: 'report', r })
  },
  nickname(): string {
    return load().nickname
  },
  setNickname(n: string) {
    load().nickname = n
    save()
    push({ t: 'nick', nickname: n })
  },
  /** Deletes this user's learning plan here and on the server (answer history stays for the ranking). */
  async reset() {
    const s = load()
    if (s.user) await supabase.from('cards').delete().eq('user_id', s.user)
    s.cards = {}
    s.lessons = {}
    s.outbox = s.outbox.filter((o) => o.t !== 'card')
    save()
  },
  signOutLocal() {
    cache = fresh()
    save()
  },
}
