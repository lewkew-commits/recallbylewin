import { useEffect, useRef, useState } from 'react'
import { moduleById, type ModuleId, type Question } from '../content'
import { grade, leaderboardPoints, type Confidence, type Response, type Result } from '../lib/grading'
import { describeDue, maxPoints, review } from '../lib/scheduler'
import { store } from '../lib/store'
import { BackButton } from '../components/ui'
import { QuestionView } from './QuestionView'
import { FeedbackView } from './FeedbackView'
import { OpenReview } from './OpenReview'

export type Mode = 'daily' | 'quiz' | 'exam'

interface Props {
  mode: Mode
  queue: Question[]
  module?: ModuleId
  onExit: () => void
}

interface Answered { q: Question; response: Response; result: Result; points: number }

export function Session({ mode, queue: initial, module, onExit }: Props) {
  const [queue, setQueue] = useState(initial)
  const [i, setI] = useState(0)
  const [fb, setFb] = useState<{ response: Response; result: Result; due: Date } | null>(null)
  const [log, setLog] = useState<Answered[]>([])
  const [finished, setFinished] = useState(false)
  /** open answers waiting for self-grading: at once while practising, after the exam in a simulation */
  const [open, setOpen] = useState<{ q: Question; text: string }[]>([])
  const requeued = useRef(new Set<string>())
  const top = useRef<HTMLDivElement>(null)

  const limitMin = mode === 'exam' && module ? moduleById(module).simMinutes : 0
  const [left, setLeft] = useState(limitMin * 60)
  useEffect(() => {
    if (mode !== 'exam' || finished) return
    const id = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000)
    return () => clearInterval(id)
  }, [mode, finished])
  useEffect(() => {
    if (mode === 'exam' && left === 0 && !finished) setFinished(true)
  }, [left, mode, finished])

  useEffect(() => {
    top.current?.scrollIntoView({ block: 'start' })
    window.scrollTo(0, 0)
  }, [i, fb, finished, open.length])

  const q = queue[i]
  const total = queue.length

  function submit(response: Response, conf: Confidence) {
    if (q.type === 'open' && response.kind === 'text') {
      setOpen((o) => [...o, { q, text: response.value }])
      if (mode === 'exam') next()
      return
    }
    const result = record(q, response, conf)
    if (mode === 'exam') return next()
    setFb(result)
  }

  function gradeOpen(score: 0 | 0.5 | 1) {
    record(open[0].q, { kind: 'self', score }, 'Unsicher')
    setOpen((o) => o.slice(1))
    if (mode !== 'exam') next()
  }

  function record(q: Question, response: Response, conf: Confidence) {
    const result = grade(q, response)
    const points = leaderboardPoints(result, conf)
    store.addReview({ qid: q.id, at: new Date().toISOString(), score: result.score, conf, points, mode })
    const due = review(q, result, conf)
    setLog((l) => [...l, { q, response, result, points }])
    // Daily block: a wrong answer comes back once at the end of today's block.
    if (mode === 'daily' && result.score === 0 && !requeued.current.has(q.id)) {
      requeued.current.add(q.id)
      setQueue((qs) => [...qs, q])
    }
    return { response, result, due }
  }

  function next() {
    setFb(null)
    if (i + 1 >= queue.length) setFinished(true)
    else setI(i + 1)
  }

  if (!total) {
    return (
      <div className="screen pad col center" style={{ justifyContent: 'center', gap: 16 }}>
        <h1 className="h1">Keine Fragen gefunden.</h1>
        <button className="cta" onClick={onExit}>Zurück</button>
      </div>
    )
  }

  if (open.length > 0 && (finished || mode !== 'exam')) {
    return (
      <div className="screen" ref={top}>
        <OpenReview key={open[0].q.id} q={open[0].q} text={open[0].text} onGrade={gradeOpen} />
      </div>
    )
  }

  if (finished) return <Summary mode={mode} log={log} queue={initial} onExit={onExit} timeUp={mode === 'exam' && left === 0} />

  const mm = String(Math.floor(left / 60)).padStart(2, '0')
  const ss = String(left % 60).padStart(2, '0')
  const isRepeat = mode === 'daily' && i >= initial.length

  return (
    <div className="screen" ref={top}>
      <div className="pad col" style={{ paddingTop: 12, gap: 12 }}>
        <div className="row between">
          <BackButton onClick={onExit}>{mode === 'exam' ? 'Abbrechen' : 'Pause'}</BackButton>
          <span className="small muted">
            {mode === 'exam' && <span className="num" style={{ color: left < 300 ? 'var(--flare)' : 'var(--paper)', marginRight: 12 }}>{mm}:{ss}</span>}
            {isRepeat ? 'Wiederholung' : <>Frage <span style={{ color: 'var(--paper)' }}>{Math.min(i + 1, total)}</span> von {total}</>}
          </span>
        </div>
        <div className="progress"><div style={{ width: `${(i / total) * 100}%` }} /></div>
      </div>

      {fb ? (
        <FeedbackView
          key={'fb' + i}
          q={q}
          response={fb.response}
          result={fb.result}
          dueText={mode === 'daily' && fb.result.score === 0 && !isRepeat ? 'Diese Frage kommt am Ende des Blocks nochmals.' : describeDue(fb.due)}
          onNext={next}
          nextLabel={i + 1 >= queue.length ? 'Block abschliessen' : 'Weiter'}
        />
      ) : (
        <QuestionView
          key={'q' + i}
          q={q}
          askConfidence={mode !== 'exam'}
          submitLabel={mode === 'exam' ? (i + 1 >= total ? 'Prüfung abgeben' : 'Nächste Frage') : 'Antwort prüfen'}
          onSubmit={submit}
        />
      )}
    </div>
  )
}

function Summary({ mode, log, queue, onExit, timeUp }: { mode: Mode; log: Answered[]; queue: Question[]; onExit: () => void; timeUp: boolean }) {
  // Count each question once (first attempt), so repeats don't inflate the score.
  const firsts = new Map<string, Answered>()
  for (const a of log) if (!firsts.has(a.q.id)) firsts.set(a.q.id, a)
  const list = [...firsts.values()]
  const pts = list.reduce((s, a) => s + a.result.points, 0)
  // In an exam, tasks that were not reached cost points too.
  const max = mode === 'exam' ? queue.reduce((s, q) => s + maxPoints(q), 0) : list.reduce((s, a) => s + a.result.maxPoints, 0)
  const missed = mode === 'exam' ? queue.length - list.length : 0
  const pct = max ? Math.round((pts / max) * 100) : 0
  const lb = log.reduce((s, a) => s + a.points, 0)
  const wrong = list.filter((a) => !a.result.correct)

  return (
    <div className="screen">
      <div className="pad grow col" style={{ paddingTop: 48 }}>
        <span className="muted">{mode === 'exam' ? (timeUp ? 'Zeit abgelaufen' : 'Prüfungssimulation') : mode === 'quiz' ? 'Kurztest' : 'Tagesblock'} abgeschlossen</span>
        <div className="row rise" style={{ alignItems: 'baseline', gap: 10, marginTop: 12 }}>
          <h1 className="hero">{pct}</h1>
          <span className="muted" style={{ fontSize: 20 }}>% der Punkte</span>
        </div>
        <span className="muted" style={{ marginTop: 12 }}>
          {pts} von {max} Punkten{missed > 0 && `, ${missed} ${missed === 1 ? 'Aufgabe' : 'Aufgaben'} nicht erreicht`} · <span className="signal">+{lb}</span> für die Rangliste
        </span>

        {wrong.length > 0 && (
          <div className="col hair" style={{ marginTop: 32 }}>
            <span className="small muted" style={{ padding: '16px 0 4px' }}>Nochmals anschauen</span>
            {wrong.map((a) => (
              <div key={a.q.id} className="list-row" style={{ alignItems: 'flex-start', gap: 12 }}>
                <div className="col" style={{ gap: 4 }}>
                  <span className="tiny muted">{a.q.topic}</span>
                  <span className="small">{a.q.prompt.length > 110 ? a.q.prompt.slice(0, 110) + '…' : a.q.prompt}</span>
                  {mode === 'exam' && <span className="tiny mist">{a.q.explanation}</span>}
                </div>
                <span className="tiny flare num" style={{ whiteSpace: 'nowrap' }}>{a.result.points}/{a.result.maxPoints}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="pad" style={{ paddingBottom: 'calc(24px + env(safe-area-inset-bottom))', paddingTop: 24 }}>
        <button className="cta" onClick={onExit}>Fertig</button>
      </div>
    </div>
  )
}
