import { useState } from 'react'
import type { Question } from '../content'
import type { Response, Result } from '../lib/grading'
import { store } from '../lib/store'
import { Steps, Table } from '../components/Rich'

const LETTERS = 'ABCDEFGH'

function shown(q: Question, r: Response): string {
  if (r.kind === 'choice') return q.options ? `${LETTERS[r.index]}) ${q.options[r.index]}` : String(r.index)
  if (r.kind === 'bool') return r.value ? 'Richtig' : 'Falsch'
  if (r.kind === 'text') return r.value + (q.type === 'numeric' && q.unit ? ` ${q.unit}` : '')
  return ''
}

function correctText(q: Question): string {
  if (q.type === 'truefalse') return q.answer ? 'Richtig' : 'Falsch'
  if (q.options && typeof q.answer === 'number') return `${LETTERS[q.answer]}) ${q.options[q.answer]}`
  return String(q.answer) + (q.type === 'numeric' && q.unit ? ` ${q.unit}` : '')
}

interface Props {
  q: Question
  response: Response
  result: Result
  dueText: string | null
  onNext: () => void
  nextLabel: string
  /** replaces the verdict, e.g. when the solution was requested */
  title?: string
  /** random practice task: no source, no error report */
  practice?: boolean
  onMore?: () => void
}

export function FeedbackView({ q, response, result, dueText, onNext, nextLabel, title: heading, practice, onMore }: Props) {
  const [reporting, setReporting] = useState(false)
  const [note, setNote] = useState('')
  const [sent, setSent] = useState(false)

  const title = heading ? heading : result.correct ? 'Richtig' : result.score > 0 ? 'Fast richtig' : 'Leider falsch'
  const color = result.correct || heading ? 'var(--signal)' : 'var(--flare)'
  const sub =
    q.type === 'kprim'
      ? `${(q.statements?.length ?? 4) - result.wrongStatements.length} von ${q.statements?.length ?? 4} Aussagen stimmen · ${result.points} von ${result.maxPoints} Punkten`
      : heading
        ? 'Geh die Schritte in Ruhe durch.'
      : result.correct
        ? 'Gut abgerufen.'
        : 'Schau dir kurz an, warum.'
  const mono = q.code_options || q.type === 'code_output'

  return (
    <>
      <div className="pad grow col desk-q" style={{ paddingTop: 32 }}>
        <div className="col">
          <div className="row" style={{ gap: 10 }}>
            <span className="badge" style={{ background: color }} aria-hidden="true">{result.correct ? '✓' : heading ? '→' : '!'}</span>
            <h1 className="h1">{title}</h1>
          </div>
          <span className="muted" style={{ marginTop: 6 }}>{sub}</span>
        </div>

        <div className="col hair" style={{ marginTop: 28, paddingTop: 20, gap: 10 }}>
          {q.type === 'kprim' && response.kind === 'kprim' &&
            result.wrongStatements.map((i) => (
              <div key={i} className="col" style={{ gap: 10, marginBottom: 10 }}>
                <span className="small muted">Aussage {i + 1}</span>
                <span style={{ fontSize: 20, fontWeight: 500, lineHeight: 1.3 }}>{q.statements![i].text}</span>
                <div className="cmp">
                  <div><span className="tiny muted">Deine Antwort</span><span className="flare" style={{ fontWeight: 500 }}>{response.values[i] ? 'Richtig' : 'Falsch'}</span></div>
                  <div className="ok"><span className="tiny muted">Korrekt</span><span className="signal" style={{ fontWeight: 500 }}>{q.statements![i].correct ? 'Richtig' : 'Falsch'}</span></div>
                </div>
              </div>
            ))}

          {q.type !== 'kprim' && !result.correct && !heading && (
            <div className="cmp">
              <div><span className="tiny muted">Deine Antwort</span><span className={'flare' + (mono ? ' mono' : '')} style={{ fontWeight: 500, fontSize: mono ? 14 : 17 }}>{shown(q, response)}</span></div>
              <div className="ok"><span className="tiny muted">Korrekt</span><span className={'signal' + (mono ? ' mono' : '')} style={{ fontWeight: 500, fontSize: mono ? 14 : 17 }}>{correctText(q)}</span></div>
            </div>
          )}
          {q.type !== 'kprim' && (result.correct || heading) && (
            <span style={{ fontSize: 20, fontWeight: 500, lineHeight: 1.3 }} className={mono ? 'mono' : undefined}>{correctText(q)}</span>
          )}

          {q.steps && q.steps.length > 0 && (
            <>
              {q.table && <Table data={q.table} />}
              {q.code && <pre className="code" style={{ marginTop: 0 }}>{q.code}</pre>}
              <Steps steps={q.steps} />
            </>
          )}
          <p style={{ margin: '6px 0 0', lineHeight: 1.45, color: 'var(--mist)' }}>{q.explanation}</p>
          {!practice && <span className="tiny muted">Quelle: {q.source}. Zum Nachlesen: {q.ref}</span>}
        </div>
      </div>

      <div className="pad col" style={{ gap: 6, paddingBottom: 'calc(24px + env(safe-area-inset-bottom))', paddingTop: 24 }}>
        {dueText && <span className="small muted" style={{ textAlign: 'center', paddingBottom: 8 }}>{dueText}</span>}
        <button className="cta" onClick={onNext}>{nextLabel}</button>
        {onMore && <button className="ghost" onClick={onMore}>Weiter üben</button>}
        {!practice && !reporting && !sent && (
          <button className="ghost" onClick={() => setReporting(true)}>Fehler in der Lösung melden</button>
        )}
        {reporting && !sent && (
          <div className="col" style={{ gap: 8, marginTop: 8 }}>
            <textarea
              className="input"
              style={{ height: 96, padding: 14, fontSize: 16, resize: 'none' }}
              placeholder="Was stimmt nicht? (optional)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <button
              className="pill"
              onClick={() => {
                store.addReport({ qid: q.id, at: new Date().toISOString(), note })
                setSent(true)
              }}
            >
              Meldung senden
            </button>
          </div>
        )}
        {sent && <span className="small muted" style={{ textAlign: 'center', padding: 12 }}>Danke, ist gemeldet. Ich prüfe die Frage.</span>}
      </div>
    </>
  )
}
