import { useState } from 'react'
import { moduleById, type Question } from '../content'
import type { Confidence, Response } from '../lib/grading'
import { Illustration } from '../components/Illustration'
import { Check, Cross } from '../components/ui'
import { CurveChart, Table } from '../components/Rich'

const LETTERS = 'ABCDEFGH'
const CONF: Confidence[] = ['Geraten', 'Unsicher', 'Sicher']

interface Props {
  q: Question
  askConfidence: boolean
  submitLabel: string
  onSubmit: (r: Response, conf: Confidence) => void
  /** practice only: show the worked solution without answering */
  onSkip?: () => void
}

/** What is still missing before the answer can be checked (null = ready). */
function missing(q: Question, r: Response | null): string | null {
  if (q.type === 'kprim') {
    const open = r?.kind === 'kprim' ? r.values.filter((v) => v === null).length : (q.statements?.length ?? 4)
    if (open > 1) return `Noch ${open} Aussagen offen`
    if (open === 1) return 'Noch 1 Aussage offen'
    return null
  }
  if (q.type === 'open') return r?.kind === 'text' && r.value.trim() ? null : 'Schreib deine Antwort in Stichworten'
  if (!r) return q.type === 'numeric' || (q.type === 'code_output' && !q.options) ? 'Gib deine Antwort ein' : 'Wähle eine Antwort'
  if (r.kind === 'text' && !r.value.trim()) return 'Gib deine Antwort ein'
  return null
}

export function QuestionView({ q, askConfidence, submitLabel, onSubmit, onSkip }: Props) {
  const [r, setR] = useState<Response | null>(q.type === 'kprim' ? { kind: 'kprim', values: (q.statements ?? []).map(() => null) } : null)
  const [conf, setConf] = useState<Confidence | null>(null)
  const m = moduleById(q.module)
  // open answers are graded by the learner afterwards, so the confidence rating would ask the same thing twice
  const rate = askConfidence && q.type !== 'open'
  const miss = missing(q, r) ?? (rate && !conf ? 'Wähle, wie sicher du bist' : null)

  const heading =
    q.type === 'kprim' ? 'Stimmt die Aussage?' : q.type === 'truefalse' ? 'Richtig oder falsch?' : null

  const body = (
    <>
      {q.type === 'kprim' && r?.kind === 'kprim' && (
        <div className="col" style={{ gap: 16 }}>
          {q.statements!.map((s, i) => {
            const v = r.values[i]
            const set = (val: boolean) =>
              setR((prev) => {
                const values = prev?.kind === 'kprim' ? prev.values.slice() : []
                values[i] = val
                return { kind: 'kprim', values }
              })
            return (
              <div key={i} className="col" style={{ gap: 8 }}>
                <div className="row" style={{ gap: 10, alignItems: 'baseline' }}>
                  <span className={'numdot' + (v !== null ? ' on' : '')}>{i + 1}</span>
                  <span style={{ fontSize: 17, lineHeight: 1.3 }}>{s.text}</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, paddingLeft: 32 }}>
                  <button className="pill" aria-pressed={v === true} onClick={() => set(true)}><Check />Richtig</button>
                  <button className="pill" aria-pressed={v === false} onClick={() => set(false)}><Cross />Falsch</button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {q.type === 'truefalse' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
          <button className="pill" aria-pressed={r?.kind === 'bool' && r.value} onClick={() => setR({ kind: 'bool', value: true })}><Check />Richtig</button>
          <button className="pill" aria-pressed={r?.kind === 'bool' && !r.value} onClick={() => setR({ kind: 'bool', value: false })}><Cross />Falsch</button>
        </div>
      )}

      {q.options && (q.type === 'single' || q.type === 'code_output') && (
        <div className="col" role="radiogroup" aria-label="Antworten" style={{ gap: 8 }}>
          {q.options.map((o, i) => (
            <button key={i} className="option" aria-pressed={r?.kind === 'choice' && r.index === i} onClick={() => setR({ kind: 'choice', index: i })}>
              <span className="numdot" style={{ transform: 'none' }}>{LETTERS[i]}</span>
              <span className={q.code_options ? 'mono' : undefined} style={q.code_options ? { fontSize: 14, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' } : undefined}>{o}</span>
            </button>
          ))}
        </div>
      )}

      {q.type === 'open' && (
        <label className="col" style={{ gap: 8 }}>
          <span className="small muted">Deine Antwort in Stichworten{q.points ? ` (${q.points} Punkte)` : ''}</span>
          <textarea
            className="input"
            style={{ fontFamily: 'inherit', height: 190, padding: 14, fontSize: 17, lineHeight: 1.4, resize: 'vertical' }}
            value={r?.kind === 'text' ? r.value : ''}
            onChange={(e) => setR({ kind: 'text', value: e.target.value })}
          />
        </label>
      )}

      {(q.type === 'numeric' || (q.type === 'code_output' && !q.options)) && (
        <label className="col" style={{ gap: 8 }}>
          <span className="small muted">{q.type === 'numeric' ? `Deine Antwort${q.unit ? ` in ${q.unit}` : ''}` : 'Output'}</span>
          <input
            className={'input' + (q.type === 'code_output' ? ' mono' : '')}
            inputMode={q.type === 'numeric' && q.module !== 'ML' && !(Number(q.answer) < 0) ? 'decimal' : 'text'} /* iOS decimal keypad has no minus key */
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={r?.kind === 'text' ? r.value : ''}
            onChange={(e) => setR({ kind: 'text', value: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !miss) onSubmit(r!, conf ?? 'Unsicher')
            }}
          />
        </label>
      )}
    </>
  )

  return (
    <>
      <div className="pad grow desk-q" style={{ paddingTop: 20 }}>
        <div className="col">
          <div className="row" style={{ gap: 14 }}>
            <Illustration q={q} />
            <div className="col" style={{ gap: 3 }}>
              <span className="tiny muted">{m.name}</span>
              <span style={{ fontSize: 19, fontWeight: 500, letterSpacing: '-0.02em' }}>{q.topic}</span>
            </div>
          </div>
          {q.case && <p className="case">{q.case}</p>}
          {heading ? (
            <>
              <p className="case" style={{ color: 'var(--paper)', fontSize: 17 }}>{q.prompt}</p>
              <h1 className="h1" style={{ margin: '12px 0 16px' }}>{heading}</h1>
            </>
          ) : (
            <h1 className="h1" style={{ margin: '16px 0 0', whiteSpace: 'pre-line', fontSize: q.prompt.length > 120 ? 21 : 24 }}>{q.prompt}</h1>
          )}
          {q.table && <Table data={q.table} />}
          {q.chart && <CurveChart data={q.chart} />}
          {q.code && <pre className="code">{q.code}</pre>}
        </div>
        <div className="col" style={{ marginTop: heading ? 0 : 18 }}>{body}</div>
      </div>

      <div className="tray">
        {rate && (
          <>
            <div className="row between" style={{ alignItems: 'baseline' }}>
              <span className="small" style={{ fontWeight: 500 }}>Wie sicher bist du?</span>
              <span className="tiny muted">Nur für deinen Lernplan</span>
            </div>
            <div className="seg" role="radiogroup" aria-label="Wie sicher bist du?">
              {CONF.map((c, i) => (
                <button key={c} role="radio" aria-checked={conf === c} onClick={() => setConf(c)}>
                  <span className="bars" aria-hidden="true">
                    {[5, 8, 12].map((h, k) => <i key={k} className={k <= i ? 'on' : ''} style={{ height: h }} />)}
                  </span>
                  {c}
                </button>
              ))}
            </div>
          </>
        )}
        <button className="cta" disabled={!!miss} onClick={() => r && onSubmit(r, conf ?? 'Unsicher')}>
          {miss ?? submitLabel}
        </button>
        {onSkip && <button className="ghost" style={{ padding: 0 }} onClick={onSkip}>Weiss ich nicht, zeig mir den Weg</button>}
      </div>
    </>
  )
}
