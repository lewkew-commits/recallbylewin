import { STATIONS, daysUntil, examDate, moduleById, type Station } from '../../content'
import { examCount, examsWith, nextStation, stationState } from '../../lib/ml'
import { BackButton, Ticks } from '../../components/ui'
import { Illustration } from '../../components/Illustration'

function label(s: Station): string {
  const st = stationState(s)
  if (st.mastered) return 'Sitzt'
  if (st.seen) return `${st.right} von ${st.seen} richtig`
  if (st.lessonDone) return 'Gelesen, jetzt üben'
  if (st.pages) return `Seite ${st.pages + 1} von ${s.steps.length}`
  return 'Noch offen'
}

export function MlHome({ onBack, onOpen, onQuiz, onExam }: { onBack: () => void; onOpen: (s: Station) => void; onQuiz: () => void; onExam: () => void }) {
  const done = STATIONS.filter((s) => stationState(s).mastered).length
  const next = nextStation()
  const days = daysUntil(examDate(moduleById('ML')))
  return (
    <div className="screen">
      <div className="pad" style={{ paddingTop: 12 }}><BackButton onClick={onBack}>Zurück</BackButton></div>
      <main className="pad grow ml-main">
        <section className="col rise">
          <span className="h2">Machine Learning</span>
          <div className="row" style={{ alignItems: 'baseline', gap: 10, marginTop: 24 }}>
            <h1 className="hero ml-hero">{done}</h1>
            <span className="muted" style={{ fontSize: 20 }}>von {STATIONS.length} Themen sitzen</span>
          </div>
          <div style={{ marginTop: 24 }}><Ticks count={STATIONS.length * 3} filled={done * 3} label={`${done} von ${STATIONS.length} Themen`} /></div>
          <span className="small muted" style={{ margin: '12px 0 24px' }}>Noch {days} {days === 1 ? 'Tag' : 'Tage'} bis zur Prüfung. Die Themen bauen aufeinander auf, fang oben an.</span>
          {next ? <button className="cta" onClick={() => onOpen(next)}>Weiter: {next.name}</button> : <button className="cta" onClick={onExam}>Probeprüfung starten</button>}
        </section>
        <section className="col" style={{ paddingBottom: 32 }}>
          <div className="col hair" style={{ marginTop: 28 }}>
            {STATIONS.map((s, i) => {
              const st = stationState(s)
              return (
                <button key={s.id} className="list-row" style={{ gap: 14 }} onClick={() => onOpen(s)}>
                  <span className={'numdot' + (st.mastered ? ' on' : '')} style={{ transform: 'none' }}>{st.mastered ? '✓' : i + 1}</span>
                  <span className="col grow" style={{ gap: 2 }}>
                    <span style={{ fontWeight: 500 }}>{s.name}</span>
                    <span className="tiny muted">{label(s)}</span>
                  </span>
                  <span className="muted" aria-hidden="true">›</span>
                </button>
              )
            })}
          </div>
          <span className="small muted" style={{ marginTop: 28 }}>Alles gemischt</span>
          <button className="list-row" onClick={onQuiz}><span className="col" style={{ gap: 2 }}><span style={{ fontWeight: 500 }}>Kurztest</span><span className="tiny muted">10 Fragen, deine schwächsten zuerst</span></span><span className="muted" aria-hidden="true">›</span></button>
          <button className="list-row" onClick={onExam}><span className="col" style={{ gap: 2 }}><span style={{ fontWeight: 500 }}>Probeprüfung</span><span className="tiny muted">15 Aufgaben, 30 Punkte, 30 Minuten wie an der echten Prüfung</span></span><span className="muted" aria-hidden="true">›</span></button>
        </section>
      </main>
    </div>
  )
}

export function StationView({ station: s, onBack, onLesson, onDrill, onTest }: { station: Station; onBack: () => void; onLesson: () => void; onDrill: () => void; onTest: () => void }) {
  const st = stationState(s)
  const n = Math.min(8, st.total)
  const rows = [
    { name: 'Verstehen', text: st.lessonDone ? 'Gelesen. Du kannst jederzeit nachschauen.' : `${s.steps.length} kurze Seiten mit Beispielen zum Ausprobieren`, go: onLesson, done: st.lessonDone },
    { name: 'Üben', text: 'Immer neue Aufgaben, mit Lösungsweg Schritt für Schritt', go: onDrill, done: false },
    { name: 'Prüfungsfragen', text: st.seen ? `${st.right} von ${st.seen} beantworteten richtig, ${st.total} insgesamt` : `${n} Fragen pro Runde, ${st.total} insgesamt`, go: onTest, done: st.mastered },
  ]
  const cta = !st.lessonDone ? 0 : !st.seen ? 1 : 2
  const words = [st.pages ? 'Weiterlesen' : 'Verstehen', 'Üben', 'Prüfungsfragen lösen']
  return (
    <div className="screen reader">
      <div className="pad" style={{ paddingTop: 12 }}><BackButton onClick={onBack}>Alle Themen</BackButton></div>
      <main className="pad grow col" style={{ paddingTop: 16 }}>
        <Illustration q={{ topic: s.name, module: 'ML' }} />
        <h1 className="h1" style={{ marginTop: 18 }}>{s.name}</h1>
        <span className="muted" style={{ marginTop: 6 }}>Kam in {examsWith(s.id)} von {examCount()} Altprüfungen vor</span>
        <span className="small muted" style={{ marginTop: 2 }}>Unterlagen: {s.ref}</span>
        <div className="col hair" style={{ marginTop: 28 }}>
          {rows.map((r, i) => (
            <button key={r.name} className="list-row" style={{ gap: 14 }} onClick={r.go}>
              <span className={'numdot' + (r.done ? ' on' : '')} style={{ transform: 'none' }}>{r.done ? '✓' : i + 1}</span>
              <span className="col grow" style={{ gap: 2 }}><span style={{ fontSize: 19, fontWeight: 500 }}>{r.name}</span><span className="small muted">{r.text}</span></span>
              <span className="muted" aria-hidden="true">›</span>
            </button>
          ))}
        </div>
      </main>
      <div className="pad" style={{ padding: '24px 20px calc(24px + env(safe-area-inset-bottom))' }}>
        <button className="cta" onClick={rows[cta].go}>{words[cta]}</button>
      </div>
    </div>
  )
}
