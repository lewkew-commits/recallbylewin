import { useEffect, useMemo, useState } from 'react'
import { MODULES, daysUntil, examDate, nextExam } from '../content'
import { BLOCK, coverage, minutesFor, percent, readiness, todayPlan } from '../lib/scheduler'
import { Nav, Ticks, Wordmark, type Tab } from '../components/ui'
import { QUOTES } from '../content/quotes'

interface Props {
  onStart: () => void
  onPractice: () => void
  onMl: () => void
  onTab: (t: Tab) => void
  onProfile: () => void
  initial: string
}

function useCountUp(target: number, ms = 1100) {
  const [v, setV] = useState(0)
  useEffect(() => {
    const t0 = performance.now()
    let raf = 0
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms)
      setV(Math.round(target * (1 - Math.pow(1 - k, 3))))
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return v
}

function useQuote() {
  const [i, setI] = useState(() => Math.floor(Math.random() * QUOTES.length))
  const [show, setShow] = useState(true)
  useEffect(() => {
    let swap: number
    const id = window.setInterval(() => {
      setShow(false)
      swap = window.setTimeout(() => {
        setI((x) => x + 1)
        setShow(true)
      }, 800)
    }, 12000)
    return () => {
      clearInterval(id)
      clearTimeout(swap)
    }
  }, [])
  return { quote: QUOTES[i % QUOTES.length], show }
}

export function Home({ onStart, onPractice, onMl, onTab, onProfile, initial }: Props) {
  const exam = nextExam()
  const days = daysUntil(examDate(exam))
  const pct = readiness(exam.id)
  const cov = coverage(exam.id)
  const today = useMemo(() => { const p = todayPlan(); return p.due.length + p.fresh.length }, [])
  const dDays = useCountUp(days)
  const dPct = useCountUp(pct)
  const { quote, show } = useQuote()
  const done = today === 0

  const quoteBlock = (
    <div className="row" style={{ gap: 10, alignItems: 'flex-start', minHeight: 44 }}>
      <span className="signal" style={{ fontSize: 28, lineHeight: 0.9, fontWeight: 600 }} aria-hidden="true">“</span>
      <p className="small" style={{ margin: 0, color: 'var(--mist)', transition: 'opacity .8s ease', opacity: show ? 1 : 0 }} aria-live="polite">
        {quote}
      </p>
    </div>
  )

  return (
    <div className="screen">
      <header className="pad row between" style={{ paddingTop: 14 }}>
        <Wordmark />
        <div className="row" style={{ gap: 24 }}>
          <Nav tab="home" onTab={onTab} className="mob-hide" />
          <button aria-label="Profil und Einstellungen" onClick={onProfile} style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
            <span className="avatar">{initial}</span>
          </button>
        </div>
      </header>

      <div className="pad desk-hide" style={{ paddingTop: 14 }}>{quoteBlock}</div>

      <main className="pad grow home-main">
        <section className="col rise">
          <span className="muted">Nächste Prüfung</span>
          <span style={{ fontSize: 28, fontWeight: 500, letterSpacing: '-0.03em', marginTop: 2 }}>{exam.name}</span>
          <div className="row" style={{ alignItems: 'baseline', gap: 10, marginTop: 18 }}>
            <h1 className="hero" aria-label={`${days} Tage`}>{dDays}</h1>
            <span className="muted" style={{ fontSize: 20 }}>{days === 1 ? 'Tag' : 'Tage'} · {exam.examLabel}</span>
          </div>
          <div style={{ marginTop: 32 }}>
            <Ticks filled={Math.round((pct / 100) * 40)} label={`${pct} Prozent vorbereitet`} />
          </div>
          <span className="small muted" style={{ marginTop: 10 }}>
            Du bist zu <span className="num" style={{ color: 'var(--paper)' }}>{percent(dPct, cov.seen)}</span> vorbereitet
          </span>
          <span className="tiny muted" style={{ marginTop: 4 }}>{cov.seen} von {cov.total} Fragen gesehen</span>
        </section>

        <section className="col mob-hide" style={{ gap: 28 }}>
          {quoteBlock}
          <ReadyBlock done={done} n={today} onStart={onStart} onPractice={onPractice} onMl={onMl} big />
        </section>
      </main>

      <div className="pad desk-hide" style={{ paddingBottom: 12 }}>
        <ReadyBlock done={done} n={today} onStart={onStart} onPractice={onPractice} onMl={onMl} />
      </div>

      <footer className="pad mob-hide" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 32, padding: '28px 0 32px', borderTop: '1px solid var(--line)', marginTop: 32 }}>
        {MODULES.map((m) => {
          const r = readiness(m.id)
          return (
            <div key={m.id} className="col" style={{ gap: 8 }}>
              <span className="row between small"><span>{m.name}</span><span className="muted">{m.examLabel}</span></span>
              <Ticks count={30} filled={Math.round((r / 100) * 30)} animate={false} label={`${r} Prozent`} />
              <span className="tiny muted">{percent(r, coverage(m.id).seen)} vorbereitet · {coverage(m.id).seen} von {coverage(m.id).total} gesehen</span>
            </div>
          )
        })}
      </footer>

      <Nav tab="home" onTab={onTab} className="desk-hide" />
    </div>
  )
}

function ReadyBlock({ done, n, onStart, onPractice, onMl, big }: { done: boolean; n: number; onStart: () => void; onPractice: () => void; onMl: () => void; big?: boolean }) {
  return (
    <div className="col" style={{ gap: 6, alignItems: big ? 'flex-start' : 'stretch' }}>
      <div className="col" style={{ alignItems: big ? 'flex-start' : 'center', gap: 4, paddingBottom: 14 }}>
        <span style={{ fontSize: big ? 56 : 30, fontWeight: 500, letterSpacing: '-0.04em', lineHeight: 1.05 }}>
          {done ? 'Alles erledigt' : 'Ready to recall'}
          <span className="signal" style={{ animation: 'blink 1.1s steps(1) infinite' }}>{done ? '.' : '?'}</span>
        </span>
        <span className="small muted">
          {done ? 'Für heute ist nichts mehr fällig. Morgen geht es weiter.' : `Heute noch ${n} ${n === 1 ? 'Frage' : 'Fragen'}, ca. ${minutesFor(n)} Min.${n > BLOCK ? `, ${Math.ceil(n / BLOCK)} Blöcke` : ''}`}
        </span>
      </div>
      {done ? (
        <button className="cta" onClick={onPractice} style={big ? { width: 320 } : undefined}>Freiwillig weiterüben</button>
      ) : (
        <button className="cta" onClick={onStart} style={big ? { width: 320 } : undefined}>{n > BLOCK ? 'Nächsten Block starten' : 'Tagesblock starten'}</button>
      )}
      <button className="pill" onClick={onMl} style={{ height: 52, borderRadius: 26, marginTop: 6, color: 'var(--paper)', ...(big ? { width: 320 } : {}) }}>Machine Learning verstehen</button>
      <button className="ghost" onClick={onPractice} style={big ? { alignSelf: 'flex-start', paddingLeft: 0 } : undefined}>
        Kurztest oder Prüfungssimulation
      </button>
    </div>
  )
}
