import { MODULES, QUESTIONS, daysUntil, examDate } from '../content'
import { coverage, mastery, percent, readiness, readinessAll } from '../lib/scheduler'
import { store } from '../lib/store'
import { Nav, Ticks, type Tab } from '../components/ui'

function streak(): number {
  const days = new Set(store.reviews().map((r) => new Date(r.at).toDateString()))
  let n = 0
  const d = new Date()
  if (!days.has(d.toDateString())) d.setDate(d.getDate() - 1)
  while (days.has(d.toDateString())) {
    n++
    d.setDate(d.getDate() - 1)
  }
  return n
}

export function Progress({ onTab }: { onTab: (t: Tab) => void }) {
  const all = readinessAll()
  const s = streak()
  const byTopic = new Map<string, number[]>()
  for (const q of QUESTIONS) if (store.card(q.id)) byTopic.set(q.topic, [...(byTopic.get(q.topic) ?? []), mastery(q)])
  const weak = [...byTopic.entries()]
    .map(([topic, rs]) => ({ topic, r: rs.reduce((a, b) => a + b, 0) / rs.length }))
    .sort((a, b) => a.r - b.r)
    .slice(0, 3)

  return (
    <div className="screen">
      <header className="pad row between" style={{ paddingTop: 14, minHeight: 58 }}>
        <span className="h2">Fortschritt</span>
        <Nav tab="progress" onTab={onTab} className="mob-hide" />
      </header>
      <main className="pad grow col" style={{ paddingTop: 20 }}>
        <div className="row rise" style={{ alignItems: 'baseline', gap: 10 }}>
          <h1 className="hero">{all}</h1>
          <span className="muted" style={{ fontSize: 20 }}>% vorbereitet</span>
        </div>
        <span className="muted" style={{ marginTop: 10 }}>
          {s > 0 ? <>Du lernst seit <span style={{ color: 'var(--paper)' }}>{s} {s === 1 ? 'Tag' : 'Tagen'}</span> am Stück.</> : 'Starte heute deine Serie.'}
        </span>

        <div className="col" style={{ marginTop: 36 }}>
          {MODULES.map((m) => {
            const r = readiness(m.id)
            const d = daysUntil(examDate(m))
            const c = coverage(m.id)
            return (
              <div key={m.id} className="col hair" style={{ gap: 10, padding: '18px 0' }}>
                <div className="row between" style={{ alignItems: 'baseline' }}>
                  <span style={{ fontSize: 19, fontWeight: 500 }}>{m.name}</span>
                  <span className="num" style={{ fontSize: 19 }}>{percent(r, c.seen)}</span>
                </div>
                <Ticks count={40} filled={Math.round((r / 100) * 40)} animate={false} label={`${r} Prozent`} />
                <span className="tiny muted">{c.seen} von {c.total} Fragen gesehen · {c.solid} davon sicher</span>
                <span className="tiny muted">Prüfung in {d} {d === 1 ? 'Tag' : 'Tagen'} · {m.examLabel}</span>
              </div>
            )
          })}
        </div>

        <p className="small muted hair" style={{ margin: 0, padding: '16px 0', lineHeight: 1.45 }}>
          Die Prozentzahl misst den ganzen Prüfungsstoff. Neue und zuletzt falsche Fragen zählen 0, voll zählt eine Frage erst, wenn du sie an zwei verschiedenen Tagen richtig hattest.
        </p>

        {weak.length > 0 && (
          <div className="col hair" style={{ marginTop: 12, paddingTop: 18, gap: 4, paddingBottom: 24 }}>
            <span className="small muted">Deine wackligsten Themen</span>
            {weak.map(({ topic }) => (
              <span key={topic} style={{ padding: '6px 0' }}>{topic}</span>
            ))}
          </div>
        )}
      </main>
      <Nav tab="progress" onTab={onTab} className="desk-hide" />
    </div>
  )
}
