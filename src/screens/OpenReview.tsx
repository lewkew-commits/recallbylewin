import type { Question } from '../content'
import type { Response } from '../lib/grading'

type Score = Extract<Response, { kind: 'self' }>['score']

const GRADES: { score: Score; label: string }[] = [
  { score: 0, label: 'Nicht gewusst' },
  { score: 0.5, label: 'Teilweise' },
  { score: 1, label: 'Vollständig' },
]

/** Open question: own answer next to the model answer, the learner grades it. */
export function OpenReview({ q, text, onGrade }: { q: Question; text: string; onGrade: (score: Score) => void }) {
  return (
    <>
      <div className="pad grow col desk-q" style={{ paddingTop: 24 }}>
        <div className="col">
          <span className="tiny muted">{q.topic}</span>
          <h1 className="h1" style={{ marginTop: 4 }}>Vergleiche deine Antwort</h1>
          {q.case && <p className="case">{q.case}</p>}
          <p className="case" style={{ color: 'var(--paper)' }}>{q.prompt}</p>
        </div>
        <div className="col hair" style={{ marginTop: 20, paddingTop: 18, gap: 10 }}>
          <span className="small muted">Deine Antwort</span>
          <p style={{ margin: 0, whiteSpace: 'pre-line', lineHeight: 1.45, overflowWrap: 'anywhere' }}>{text}</p>
          <span className="small muted" style={{ marginTop: 14 }}>Musterantwort{q.points ? ` (${q.points} Punkte)` : ''}</span>
          <ul style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8, lineHeight: 1.45 }}>
            {q.model?.map((m) => <li key={m}>{m}</li>)}
          </ul>
          <p style={{ margin: '6px 0 0', lineHeight: 1.45, color: 'var(--mist)' }}>{q.explanation}</p>
          <span className="tiny muted">Quelle: {q.source}. Zum Nachlesen: {q.ref}</span>
        </div>
      </div>
      <div className="tray">
        <span className="small" style={{ fontWeight: 500 }}>Wie viel davon hattest du? Sei streng mit dir.</span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          {GRADES.map((g) => (
            <button key={g.score} className="option" style={{ justifyContent: 'center', textAlign: 'center', padding: '14px 4px', fontSize: 14, fontWeight: 500 }} onClick={() => onGrade(g.score)}>
              {g.label}
            </button>
          ))}
        </div>
      </div>
    </>
  )
}
