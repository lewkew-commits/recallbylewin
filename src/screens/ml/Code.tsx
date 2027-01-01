import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CODE, FILES, STATIONS, daysUntil, type CodeTask, type Quiz } from '../../content'
import { draft, dueCode, fromMemory, isSolved, nextCode, useCode } from '../../lib/code'
import { preparePython, runPython, usePython, type OutBlock, type Rounds, type RunResult } from '../../lib/python'
import { reviewCode } from '../../lib/scheduler'
import { BackButton, Ticks } from '../../components/ui'
import { Rich, Table } from '../../components/Rich'
import { CodeEditor } from '../../components/CodeEditor'
import { Widget } from './widgets'

const Wait = ({ onBack, failed }: { onBack: () => void; failed: boolean }) => (
  <div className="screen">
    <div className="pad" style={{ paddingTop: 12 }}><BackButton onClick={onBack}>Zurück</BackButton></div>
    <p className="pad muted" role="status">{failed ? 'Die Aufgaben konnten nicht geladen werden. Prüfe deine Internetverbindung und öffne die Seite nochmals.' : 'Aufgaben werden geladen …'}</p>
  </div>
)

/* ---------- overview ---------- */
export function CodeHome({ onBack, onTask, onFree }: { onBack: () => void; onTask: (t: CodeTask, repeat: boolean) => void; onFree: () => void }) {
  const { ready, failed } = useCode()
  if (!ready) return <Wait onBack={onBack} failed={failed} />
  const done = CODE.filter(isSolved).length
  const due = dueCode()
  const next = nextCode()
  return (
    <div className="screen">
      <div className="pad" style={{ paddingTop: 12 }}><BackButton onClick={onBack}>Machine Learning</BackButton></div>
      <main className="pad grow ml-main">
        <section className="col rise">
          <span className="h2">Selber coden</span>
          <div className="row" style={{ alignItems: 'baseline', gap: 10, marginTop: 24 }}>
            <h1 className="hero ml-hero">{done}</h1>
            <span className="muted" style={{ fontSize: 20 }}>von {CODE.length} Aufgaben gelöst</span>
          </div>
          <div style={{ marginTop: 24 }}><Ticks count={CODE.length} filled={done} label={`${done} von ${CODE.length} Aufgaben`} /></div>
          <span className="small muted" style={{ margin: '12px 0 24px' }}>
            {due.length ? `${due.length === 1 ? 'Eine Aufgabe ist' : `${due.length} Aufgaben sind`} heute zum Wiederholen dran. Du schreibst sie nochmals aus dem Kopf.` : 'Die Aufgaben folgen den Arbeitspaketen, Notebook 2 bis 14. Fang oben an.'}
          </span>
          {due.length ? <button className="cta" onClick={() => onTask(due[0], true)}>Wiederholen: {due[0].title}</button>
            : next ? <button className="cta" onClick={() => onTask(next, false)}>Weiter: {next.title}</button>
              : <button className="cta" onClick={onFree}>Freies Notebook öffnen</button>}
          <button className="list-row" style={{ marginTop: 16 }} onClick={onFree}>
            <span className="col" style={{ gap: 2 }}><span style={{ fontWeight: 500 }}>Freies Notebook</span><span className="tiny muted">Eigenen Code ausprobieren, mit allen Daten aus dem Kurs</span></span>
            <span className="muted" aria-hidden="true">›</span>
          </button>
        </section>
        <section className="col" style={{ paddingBottom: 32 }}>
          {STATIONS.map((s) => <TaskList key={s.id} title={s.name} tasks={CODE.filter((t) => t.station === s.id)} onTask={onTask} />)}
        </section>
      </main>
    </div>
  )
}

function TaskList({ title, tasks, onTask }: { title: string; tasks: CodeTask[]; onTask: (t: CodeTask, repeat: boolean) => void }) {
  if (!tasks.length) return null
  return (
    <div className="col" style={{ marginTop: 28 }}>
      <span className="small muted" style={{ paddingBottom: 8 }}>{title}</span>
      <div className="col hair">
        {tasks.map((t) => (
          <button key={t.id} className="list-row" style={{ gap: 14 }} onClick={() => onTask(t, isSolved(t))}>
            <span className={'numdot' + (isSolved(t) ? ' on' : '')} style={{ transform: 'none' }}>{isSolved(t) ? '✓' : CODE.indexOf(t) + 1}</span>
            <span className="col grow" style={{ gap: 2 }}><span style={{ fontWeight: 500 }}>{t.title}</span><span className="tiny muted">{t.nb}</span></span>
            <span className="muted" aria-hidden="true">›</span>
          </button>
        ))}
      </div>
    </div>
  )
}

/** The exercises of one topic. */
export function CodeStation({ station, name, onBack, onTask }: { station: string; name: string; onBack: () => void; onTask: (t: CodeTask, repeat: boolean) => void }) {
  const { ready, failed } = useCode()
  if (!ready) return <Wait onBack={onBack} failed={failed} />
  const tasks = CODE.filter((t) => t.station === station)
  const next = tasks.find((t) => !isSolved(t))
  return (
    <div className="screen reader">
      <div className="pad" style={{ paddingTop: 12 }}><BackButton onClick={onBack}>{name}</BackButton></div>
      <main className="pad grow col" style={{ paddingTop: 16 }}>
        <h1 className="h1">Selber coden</h1>
        <TaskList title={`${tasks.filter(isSolved).length} von ${tasks.length} gelöst`} tasks={tasks} onTask={onTask} />
      </main>
      {next && <div className="pad" style={{ padding: '24px 20px calc(24px + env(safe-area-inset-bottom))' }}><button className="cta" onClick={() => onTask(next, false)}>{next.title}</button></div>}
    </div>
  )
}

/* ---------- output ---------- */
function Out({ b }: { b: OutBlock }) {
  if (b.k === 'img') return <img className="plot" src={b.src} alt="Diagramm aus deinem Code" />
  if (b.k === 'table') return <Table data={b} />
  return <pre className="result">{b.t}</pre>
}

function RoundTable({ r }: { r: Rounds }) {
  const calc = r.rows.some((x) => x.calc.length)
  return (
    <div className="tbl-wrap">
      <table className="tbl rounds">
        <thead><tr><th>Runde</th>{r.loop.map((c) => <th key={c} className="mono">{c}</th>)}{calc && <th>Rechnung</th>}{r.cols.map((c) => <th key={c} className="mono">{c} danach</th>)}</tr></thead>
        <tbody>
          {r.start.some(Boolean) && <tr><th scope="row">Start</th>{r.loop.map((c) => <td key={c} />)}{calc && <td />}{r.start.map((v, i) => <td key={i} className="mono">{v}</td>)}</tr>}
          {r.rows.map((x, i) => (
            <tr key={i}>
              <th scope="row">{i + 1}</th>
              {x.i.map((v, k) => <td key={k} className="mono">{v}</td>)}
              {calc && <td className="mono">{x.calc.map((c, k) => <div key={k}>{c}</div>)}</td>}
              {x.vals.map((v, k) => <td key={k} className="mono hot">{v}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {r.more > 0 && <span className="tiny muted">und {r.more} weitere Runden</span>}
    </div>
  )
}

/** What the code printed, what went wrong, and what happened inside. */
function Result({ res, code, open }: { res: RunResult; code: string; open: boolean }) {
  const rounds = res.trace?.rounds
  const frames = res.trace?.frames.filter((f) => Object.keys(f.vars).length) ?? []
  const steps = rounds && (rounds.cols.length > 0 || rounds.rows.some((r) => r.calc.length)) ? <RoundTable r={rounds} /> : frames.length > 1 && frames.length < 60 ? <Widget name="trace" data={{ code, frames }} /> : null
  return (
    <div className="col" style={{ gap: 14 }} aria-live="polite">
      {res.out.length > 0 && <div className="output"><span className="tiny muted">Output</span>{res.out.map((b, i) => <Out key={i} b={b} />)}</div>}
      {res.error && (
        <div className="oops" role="alert">
          <b>{res.error.title}{res.error.line ? ` (Zeile ${res.error.line})` : ''}</b>
          <span>{res.error.hint}</span>
          {res.error.raw && <span className="mono tiny muted">{res.error.raw}</span>}
        </div>
      )}
      {!res.error && !res.out.length && <span className="small muted">Der Code lief ohne Output. Schreib eine Variable allein in die letzte Zeile, um sie zu sehen.</span>}
      {steps && <details className="inside" open={open}><summary>{rounds ? 'Runde für Runde' : 'Zeile für Zeile'}</summary>{steps}</details>}
    </div>
  )
}

/** Editor state plus running: shared by example, exercise and free notebook. */
function useCell(initial: string, setup: string, checks: CodeTask['checks'] | null = null) {
  const [code, setCode] = useState(initial)
  const [ran, setRan] = useState<{ res: RunResult; code: string; n: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const run = async (): Promise<RunResult | null> => {
    if (busy) return null
    setBusy(true)
    const res = await runPython(code, setup, checks)
    if (!alive.current) return null
    setRan((r) => ({ res, code, n: (r?.n ?? 0) + 1 }))
    setBusy(false)
    return res
  }
  return { code, setCode, ran, run, busy, errorLine: ran?.res.error && ran.code === code ? ran.res.error.line : null }
}

function useBusyText(busy: boolean, idle: string) {
  const py = usePython()
  if (!busy) return idle
  return py === 'loading' || py === 'off' ? 'Python wird geladen …' : 'Läuft …'
}

function PyNote() {
  const py = usePython()
  if (py === 'loading') return <span className="tiny muted" role="status">Python wird geladen. Beim ersten Mal dauert das etwas, danach geht es schnell.</span>
  if (py === 'error') return <span className="tiny flare" role="alert">Python konnte nicht geladen werden. Prüfe deine Internetverbindung und tippe nochmals auf Ausführen.</span>
  return null
}

const Before = ({ code }: { code: string }) => code ? <details className="inside"><summary>Das lief vorher schon</summary><pre className="code">{code}</pre></details> : null

function Choice({ quiz, mono, pick, onPick }: { quiz: Quiz; mono: boolean; pick: number | null; onPick: (i: number) => void }) {
  const done = pick !== null
  return (
    <div className="check">
      <span style={{ fontWeight: 500 }}><Rich text={quiz.q} /></span>
      <div className="col" style={{ gap: 6 }}>
        {quiz.o.map((o, i) => (
          <button key={i} className={'option slim' + (done && i === quiz.a ? ' good' : done && i === pick ? ' wrong' : '')} disabled={done} onClick={() => onPick(i)}>
            <span className={mono ? 'mono' : undefined} style={mono ? { fontSize: 14 } : undefined}>{o}</span>
          </button>
        ))}
      </div>
      {done && <p className="says" aria-live="polite"><b className={pick === quiz.a ? 'signal' : 'flare'}>{pick === quiz.a ? 'Richtig.' : 'Nicht ganz.'}</b> <Rich text={quiz.why} /></p>}
    </div>
  )
}
/** Options that are Python output are set in monospace. */
const looksLikeCode = (q: Quiz) => q.o.some((o) => /^[[('\d-]|array|^\d/.test(o)) && !q.o.some((o) => /[a-zäöü]{3,} [a-zäöü]{2,}/i.test(o.replace(/array\(.*/, '')))

/* ---------- one exercise ---------- */
type Phase = 'look' | 'write' | 'keep'
const PHASES: Phase[] = ['look', 'write', 'keep']

export function CodeExercise({ task: t, repeat, onExit, onNext }: { task: CodeTask; repeat: boolean; onExit: () => void; onNext: (t: CodeTask | undefined, repeat: boolean) => void }) {
  const [phase, setPhase] = useState<Phase>(repeat ? 'write' : 'look')
  const [due, setDue] = useState<Date | null>(null)
  useEffect(() => { void preparePython(`${t.setup}\n${t.demoSetup}`) }, [t])
  useEffect(() => { window.scrollTo(0, 0) }, [phase])
  const phases = repeat ? PHASES.slice(1) : PHASES
  const at = phases.indexOf(phase) + 1

  const frame = (children: ReactNode, tray: ReactNode) => (
    <div className="screen reader">
      <div className="pad col" style={{ paddingTop: 12, gap: 12 }}>
        <div className="row between">
          <BackButton onClick={onExit}>Pause</BackButton>
          <span className="small muted">Schritt <span style={{ color: 'var(--paper)' }}>{at}</span> von {phases.length}</span>
        </div>
        <div className="progress"><div style={{ width: `${(at / phases.length) * 100}%` }} /></div>
      </div>
      <main className="pad grow col lesson" key={phase}>{children}</main>
      <div className="tray">{tray}</div>
    </div>
  )

  if (phase === 'look') return <Look t={t} frame={frame} onDone={() => setPhase('write')} />
  if (phase === 'write') return <Write t={t} repeat={repeat} frame={frame} onLook={() => setPhase('look')} onDone={(help) => { setDue(reviewCode(t.id, help)); draft.set(t.id, null); setPhase('keep') }} />
  return <Keep t={t} due={due} frame={frame} onNext={onNext} />
}

type FrameFn = (children: ReactNode, tray: ReactNode) => ReactNode

/** On a phone there is no room beside the code, so each comment moves above its line. */
const forWidth = (code: string) =>
  window.innerWidth >= 700 ? code : code.split('\n').map((l) => l.replace(/^(\s*)(\S.*?)\s{2,}# (.*)$/, '$1# $3\n$1$2')).join('\n')

function Look({ t, frame, onDone }: { t: CodeTask; frame: FrameFn; onDone: () => void }) {
  const cell = useCell(forWidth(t.demo), t.demoSetup)
  const [pick, setPick] = useState<number | null>(null)
  const label = useBusyText(cell.busy, 'Nochmals ausführen')
  return frame(
    <>
      <span className="tiny muted">{t.nb}</span>
      <h1 className="h1">{t.title}</h1>
      <p className="para"><Rich text={t.why} /></p>
      <Before code={t.demoSetup} />
      <CodeEditor label="Beispielcode" value={cell.code} onChange={cell.setCode} onRun={cell.run} errorLine={cell.errorLine} />
      <Choice quiz={t.guess} mono={looksLikeCode(t.guess)} pick={pick} onPick={(i) => { setPick(i); void cell.run() }} />
      <PyNote />
      {cell.ran && <Result key={cell.ran.n} res={cell.ran.res} code={cell.ran.code} open />}
      {pick !== null && (
        <div className="col" style={{ gap: 10 }}>
          <span className="small mist">Ändere oben etwas im Code. Was passiert mit dem Output?</span>
          <button className="pill" disabled={cell.busy} onClick={cell.run}>{label}</button>
        </div>
      )}
    </>,
    <button className="cta" disabled={pick === null} onClick={onDone}>{pick === null ? 'Tippe zuerst, was herauskommt' : 'Jetzt selber schreiben'}</button>,
  )
}

function Write({ t, repeat, frame, onLook, onDone }: { t: CodeTask; repeat: boolean; frame: FrameFn; onLook: () => void; onDone: (help: 'none' | 'hint' | 'solution') => void }) {
  const blank = repeat ? fromMemory(t) : t.start
  const key = repeat ? `${t.id}.mem` : t.id
  const cell = useCell(draft.get(key) ?? blank, t.setup, t.checks)
  // hints: first the template with gaps (repetitions only), then the tips, then the solution
  const hints = [...(repeat ? ['template'] : []), ...t.tips, 'solution']
  const [shown, setShown] = useState(0)
  const [solved, setSolved] = useState(false)
  const label = useBusyText(cell.busy, 'Code ausführen')
  const check = cell.ran?.res.check
  const edit = (c: string) => { cell.setCode(c); draft.set(key, c === blank ? null : c) }
  const run = async () => { if ((await cell.run())?.check?.ok) setSolved(true) }
  const sol = shown === hints.length
  const nextHint = hints[shown]
  const tipNo = shown - (repeat ? 1 : 0) + 1

  return frame(
    <>
      <span className="tiny muted">{repeat ? 'Wiederholung, aus dem Kopf' : t.nb}</span>
      <h1 className="h1">{t.title}</h1>
      <p className="para"><Rich text={t.task} /></p>
      {!repeat && t.start.includes('___') && <span className="small muted">Ersetze jede Lücke <code className="inl">___</code> durch deinen Code.</span>}
      <Before code={t.setup} />
      <CodeEditor label="Dein Code" value={cell.code} onChange={edit} onRun={run} errorLine={cell.errorLine} />
      <PyNote />
      {check && !solved && <p className="says" role="status"><b className="flare">Noch nicht ganz.</b> {check.msg}</p>}
      {solved && <p className="says" role="status"><b className="signal">Geschafft.</b> Dein Code macht genau, was verlangt ist.</p>}
      {cell.ran && <Result key={cell.ran.n} res={cell.ran.res} code={cell.ran.code} open={!!cell.ran.res.trace?.rounds} />}
      {shown > 0 && (
        <div className="check">
          {hints.slice(0, shown).map((h, i) => h === 'template' ? <div key={i} className="col" style={{ gap: 6 }}><span className="tiny muted">Vorlage</span><pre className="code">{t.start}</pre></div>
            : h === 'solution' ? <div key={i} className="col" style={{ gap: 6 }}><span className="tiny muted">Lösung. Schreib sie selber ab, so bleibt mehr hängen.</span><pre className="code">{t.sol}</pre></div>
              : <div key={i} className="col" style={{ gap: 2 }}><span className="tiny muted">Tipp {i - (repeat ? 1 : 0) + 1}</span><span><Rich text={h} /></span></div>)}
        </div>
      )}
      {!solved && (
        <div className="chips">
          {!sol && <button className="pill" onClick={() => setShown(shown + 1)}>{nextHint === 'template' ? 'Vorlage zeigen' : nextHint === 'solution' ? 'Lösung zeigen' : `Tipp ${tipNo} zeigen`}</button>}
          {!repeat && <button className="pill" onClick={onLook}>Beispiel ansehen</button>}
          {cell.code !== blank && <button className="pill" onClick={() => edit(blank)}>Von vorne</button>}
        </div>
      )}
    </>,
    solved
      ? <div className="row" style={{ gap: 10 }}><button className="round" aria-label="Nochmals ausführen" disabled={cell.busy} onClick={run}>↻</button><button className="cta" onClick={() => onDone(sol ? 'solution' : shown ? 'hint' : 'none')}>Weiter</button></div>
      : <button className="cta" disabled={cell.busy} onClick={run}>{label}</button>,
  )
}

function Keep({ t, due, frame, onNext }: { t: CodeTask; due: Date | null; frame: FrameFn; onNext: (t: CodeTask | undefined, repeat: boolean) => void }) {
  const [pick, setPick] = useState<number | null>(null)
  const days = due ? daysUntil(due) : 0
  const again = dueCode().find((x) => x.id !== t.id)
  const next = again ?? nextCode(t)
  return frame(
    <>
      <span className="tiny muted">{t.title}</span>
      <h1 className="h1">Das musst du behalten</h1>
      <p className="merk"><Rich text={t.keep} /></p>
      <span className="small muted">So kommt es an der Prüfung vor, ohne Computer:</span>
      <pre className="code">{t.exam.code}</pre>
      <Choice quiz={t.exam} mono={looksLikeCode(t.exam)} pick={pick} onPick={setPick} />
      {pick !== null && due && <span className="small muted">Diese Aufgabe kommt {days <= 1 ? 'morgen' : `in ${days} Tagen`} wieder. Dann schreibst du sie aus dem Kopf.</span>}
    </>,
    <button className="cta" disabled={pick === null} onClick={() => onNext(next, !!again)}>{pick === null ? 'Wähle eine Antwort' : next ? `${again ? 'Wiederholen' : 'Weiter'}: ${next.title}` : 'Fertig'}</button>,
  )
}

/* ---------- free notebook ---------- */
const FREE = "import pandas as pd\n\ndaten = pd.read_csv('iris.csv')\ndaten.head()"

export function FreeNotebook({ onBack }: { onBack: () => void }) {
  const cell = useCell(draft.get('frei') ?? FREE, '')
  const label = useBusyText(cell.busy, 'Code ausführen')
  const { ready } = useCode()
  useEffect(() => { void preparePython(FREE) }, [])
  const edit = (c: string) => { cell.setCode(c); draft.set('frei', c === FREE ? null : c) }
  return (
    <div className="screen reader">
      <div className="pad" style={{ paddingTop: 12 }}><BackButton onClick={onBack}>Zurück</BackButton></div>
      <main className="pad grow col lesson">
        <h1 className="h1">Freies Notebook</h1>
        <p className="para">Probier aus, was du willst. Die letzte Zeile wird wie im Jupyter Notebook angezeigt. Kaputt machen kannst du nichts.</p>
        {ready && <span className="small muted">Daten zum Einlesen: {Object.keys(FILES).join(', ')}</span>}
        <CodeEditor label="Dein Code" value={cell.code} onChange={edit} onRun={cell.run} errorLine={cell.errorLine} />
        <PyNote />
        {cell.ran && <Result key={cell.ran.n} res={cell.ran.res} code={cell.ran.code} open={!!cell.ran.res.trace?.rounds} />}
        {cell.code !== FREE && <div className="chips"><button className="pill" onClick={() => edit(FREE)}>Von vorne</button></div>}
      </main>
      <div className="tray"><button className="cta" disabled={cell.busy} onClick={cell.run}>{label}</button></div>
    </div>
  )
}
