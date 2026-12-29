import { useMemo, useState, type ComponentType, type PointerEvent, type ReactNode } from 'react'
import type { CurveData } from '../../content'
import { CurveChart } from '../../components/Rich'
import { entropy } from '../../lib/drills'
import { mse, polyfit } from '../../lib/ml'

const f2 = (v: number) => v.toFixed(2)

function Slider({ label, value, min, max, step = 1, onChange, show }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; show?: string }) {
  return (
    <label className="slider">
      <span className="row between small"><span className="muted">{label}</span><b className="num">{show ?? value}</b></span>
      <input type="range" min={min} max={max} step={step} value={value} aria-valuetext={show} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  )
}
const Stats = ({ items }: { items: [string, string, boolean?][] }) => (
  <div className="stats" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
    {items.map(([l, v, hot]) => <div key={l}><span className="tiny muted">{l}</span><b className={'num' + (hot ? ' signal' : '')}>{v}</b></div>)}
  </div>
)
const Says = ({ children }: { children: ReactNode }) => <p className="says" aria-live="polite">{children}</p>

/* ---------- step through code ---------- */
function Trace({ d }: { d: { code: string; frames: { line: number; vars: Record<string, string> }[] } }) {
  const [i, setI] = useState(-1)
  const f = d.frames[i]
  const before = d.frames[i - 1]?.vars ?? {}
  const last = i === d.frames.length - 1
  return (
    <div className="lab">
      <pre className="code trace">{d.code.split('\n').map((l, k) => <span key={k} className={f?.line === k + 1 ? 'on' : ''}>{l || ' '}</span>)}</pre>
      <div className="vars" aria-live="polite">
        {!f && <span className="small muted">Noch ist nichts gespeichert.</span>}
        {f && Object.entries(f.vars).map(([k, v]) => <span key={k} className={'var' + (before[k] !== v ? ' new' : '')}><i>{k}</i>{v}</span>)}
      </div>
      <div className="two">
        <button className="pill" disabled={i < 0} onClick={() => setI(i - 1)}>Zurück</button>
        <button className="pill hot" onClick={() => setI(last ? -1 : i + 1)}>{last ? 'Nochmals' : i < 0 ? 'Starten' : 'Nächster Schritt'}</button>
      </div>
      <span className="tiny muted">{last ? 'Fertig. Das sind die Endwerte.' : `Schritt ${i + 1} von ${d.frames.length}`}</span>
    </div>
  )
}

/* ---------- which cells does a command select ---------- */
function Select({ d }: { d: { grid: { cols: string[]; rows: string[][]; index?: string[] }; head: string; opts: { cmd: string; cells: number[][]; says: string }[] } }) {
  const [i, setI] = useState(0)
  const on = new Set(d.opts[i].cells.map(([r, c]) => `${r},${c}`))
  return (
    <div className="lab">
      <div className="tbl-wrap">
        <table className="tbl numeric pickgrid">
          <thead><tr>{(d.grid.index || d.head) && <th>{d.head}</th>}{d.grid.cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
          <tbody>{d.grid.rows.map((r, ri) => <tr key={ri}>{(d.grid.index || d.head) && <th>{d.grid.index?.[ri] ?? 'Wert'}</th>}{r.map((c, ci) => <td key={ci} className={on.has(`${ri},${ci}`) ? 'hit' : ''}>{c}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <div className="col" style={{ gap: 6 }}>
        {d.opts.map((o, k) => <button key={k} className="cmd" aria-pressed={k === i} onClick={() => setI(k)}>{o.cmd}</button>)}
      </div>
      <Says>{d.opts[i].says}</Says>
    </div>
  )
}

/* ---------- kNN ---------- */
// Two overlapping groups in a 100 × 72 field, with a few outliers on purpose.
const PTS: [number, number, 0 | 1][] = [
  [12, 14, 0], [20, 24, 0], [9, 32, 0], [27, 12, 0], [31, 27, 0], [17, 42, 0], [38, 18, 0], [24, 36, 0], [41, 33, 0], [12, 54, 0], [30, 48, 0], [46, 10, 0], [36, 41, 0], [51, 24, 0], [22, 60, 0], [48, 44, 0], [78, 50, 0], [66, 22, 0],
  [88, 58, 1], [80, 40, 1], [92, 44, 1], [72, 60, 1], [84, 28, 1], [69, 47, 1], [60, 62, 1], [94, 18, 1], [74, 34, 1], [57, 52, 1], [63, 38, 1], [90, 66, 1], [77, 12, 1], [50, 64, 1], [66, 55, 1], [55, 34, 1], [26, 20, 1], [40, 56, 1],
]
const KS = [1, 3, 5, 9, 15, 25]
const near = (x: number, y: number, k: number) => PTS.map((p, i) => [Math.hypot(p[0] - x, p[1] - y), i] as const).sort((a, b) => a[0] - b[0]).slice(0, k).map((v) => PTS[v[1]])
const vote = (n: typeof PTS) => (n.filter((p) => p[2] === 1).length > n.length / 2 ? 1 : 0)

function Knn({ d }: { d: { border?: boolean } }) {
  const [ki, setKi] = useState(d.border ? 0 : 1)
  const [at, setAt] = useState<[number, number]>([54, 40])
  const [border, setBorder] = useState(false)
  const k = KS[ki]
  const n = near(at[0], at[1], k)
  const cls = vote(n)
  const ones = n.filter((p) => p[2] === 1).length
  const cells = useMemo(() => {
    if (!border) return []
    const out: [number, number, number][] = []
    for (let x = 0; x < 100; x += 2.5) for (let y = 0; y < 72; y += 2.4) out.push([x, y, vote(near(x + 1.25, y + 1.2, k))])
    return out
  }, [border, k])
  const place = (e: PointerEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect()
    setAt([Math.min(97, Math.max(3, ((e.clientX - b.left) / b.width) * 100)), Math.min(69, Math.max(3, ((e.clientY - b.top) / b.height) * 72))])
  }
  return (
    <div className="lab">
      <svg viewBox="0 0 100 72" className="field" onPointerDown={place} role="img" aria-label={`Neuer Punkt mit ${k} nächsten Nachbarn, Prognose ${cls ? 'orange' : 'hell'}`}>
        {cells.map(([x, y, c]) => <rect key={`${x},${y}`} x={x} y={y} width="2.6" height="2.5" className={c ? 'zone1' : 'zone0'} />)}
        {!border && n.map((p, i) => <line key={i} x1={at[0]} y1={at[1]} x2={p[0]} y2={p[1]} className="link" />)}
        {PTS.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="1.7" className={p[2] ? 'c1' : 'c0'} />)}
        {!border && <g className="you"><circle cx={at[0]} cy={at[1]} r="2.8" /><text x={at[0]} y={at[1] + 1.4} textAnchor="middle">?</text></g>}
      </svg>
      <Slider label="Anzahl Nachbarn k" min={0} max={KS.length - 1} value={ki} onChange={setKi} show={String(k)} />
      {d.border && <button className="pill" aria-pressed={border} onClick={() => setBorder(!border)}>{border ? 'Punkt zeigen' : 'Grenze zeigen'}</button>}
      <Says>
        {border
          ? k <= 3 ? 'Zackige Grenze mit Inseln: Das Modell glaubt jedem Ausreisser. Overfitting.' : k >= 25 ? 'Sehr glatte Grenze: Feine Strukturen gehen verloren. Tendenz zu Underfitting.' : 'Ruhige Grenze: Einzelne Ausreisser stören kaum noch.'
          : <>Von {k} {k === 1 ? 'Nachbar' : 'Nachbarn'}: {k - ones} hell, {ones} orange. Prognose: <b className={cls ? 'flare' : ''}>{cls ? 'orange' : 'hell'}</b>.</>}
      </Says>
    </div>
  )
}

/* ---------- confusion matrix ---------- */
const CM: Record<string, { name: string; top: number[][]; all: number[][]; says: string }> = {
  total: { name: 'Alle', top: [[0, 0], [0, 1], [1, 0], [1, 1]], all: [], says: 'Alle vier Felder zusammen: so viele Elemente hat der Datensatz.' },
  acc: { name: 'Accuracy', top: [[0, 0], [1, 1]], all: [[0, 0], [0, 1], [1, 0], [1, 1]], says: 'Diagonale durch alle: der Anteil richtiger Prognosen.' },
  wahr1: { name: 'Wahr 1', top: [[1, 0], [1, 1]], all: [], says: 'Die ganze Zeile 1: Elemente, die in Wahrheit zur Klasse 1 gehören.' },
  prog1: { name: 'Prognose 1', top: [[0, 1], [1, 1]], all: [], says: 'Die ganze Spalte 1: Elemente, für die das Modell 1 gesagt hat.' },
  tpr: { name: 'TPR', top: [[1, 1]], all: [[1, 0], [1, 1]], says: 'Nur die Zeile der wahren 1: Welcher Anteil wurde erkannt?' },
  fpr: { name: 'FPR', top: [[0, 1]], all: [[0, 0], [0, 1]], says: 'Nur die Zeile der wahren 0: Welcher Anteil wurde fälschlich als 1 eingestuft?' },
}
function Matrix({ d }: { d: { m: number[][]; show: string[] } }) {
  const [id, setId] = useState(d.show[0])
  const s = CM[id]
  const has = (a: number[][], r: number, c: number) => a.some((v) => v[0] === r && v[1] === c)
  const val = (a: number[][]) => a.map(([r, c]) => d.m[r][c])
  const tot = (a: number[]) => a.reduce((x, y) => x + y, 0)
  const top = val(s.top)
  const all = val(s.all)
  return (
    <div className="lab">
      <table className="cm">
        <thead><tr><th /><th>Prognose 0</th><th>Prognose 1</th></tr></thead>
        <tbody>{d.m.map((r, ri) => <tr key={ri}><th scope="row">Wahr {ri}</th>{r.map((v, ci) => <td key={ci} className={has(s.top, ri, ci) ? 'top' : has(s.all, ri, ci) ? 'all' : ''}>{v}</td>)}</tr>)}</tbody>
      </table>
      <div className="chips">{d.show.map((k) => <button key={k} className="pill" aria-pressed={k === id} onClick={() => setId(k)}>{CM[k].name}</button>)}</div>
      <Says>{s.says}</Says>
      <span className="calc num">{all.length ? `${top.length > 1 ? `(${top.join(' + ')})` : top[0]} / (${all.join(' + ')}) = ${f2(tot(top) / tot(all))}` : `${top.join(' + ')} = ${tot(top)}`}</span>
    </div>
  )
}

/* ---------- real tuning curves ---------- */
function Curve({ d }: { d: CurveData }) {
  const [i, setI] = useState(0)
  const best = d.out.indexOf(Math.max(...d.out))
  const top = d.out[best]
  const ins = d.ins ?? d.out
  const complexSide = d.left === 'komplex' ? i < best : i > best
  return (
    <div className="lab">
      <CurveChart data={d} at={i} />
      <Slider label={d.xlabel} min={0} max={d.x.length - 1} value={i} onChange={setI} show={String(d.x[i])} />
      <div className="row between tiny muted"><span>{d.left}</span><span>{d.right}</span></div>
      <Stats items={[['In-Sample', ins[i].toFixed(3)], ['Out-of-Sample', d.out[i].toFixed(3), true], ['Lücke', (ins[i] - d.out[i]).toFixed(3)]]} />
      <Says>{i === best ? 'Hier ist der Out-of-Sample-Score am höchsten. Das ist deine Wahl.' : top - d.out[i] < 0.004 ? 'Fast gleich gut wie das Optimum. So kleine Unterschiede können Zufall sein.' : complexSide ? 'Zu komplex: in-sample gut, out-of-sample schlechter. Richtung Overfitting.' : 'Zu einfach: Das Modell sieht nicht alle Strukturen. Richtung Underfitting.'}</Says>
    </div>
  )
}

/* ---------- polynomial fit ---------- */
const FX = [0.4, 1.2, 2.1, 2.9, 3.8, 4.7, 5.5, 6.4, 7.3, 8.3, 9.4]
const FY = [2.3, 2.6, 4.7, 4.6, 6.8, 6.6, 8.1, 7.1, 7.5, 5.6, 5.2]
const GX = [0.8, 1.7, 2.5, 3.4, 4.3, 5.1, 6.0, 6.9, 7.8, 8.9]
const GY = [1.7, 3.9, 4.0, 6.2, 6.1, 7.7, 7.2, 7.9, 6.4, 6.1]
function Fit() {
  const [deg, setDeg] = useState(1)
  const f = useMemo(() => polyfit(FX, FY, deg), [deg])
  const errs = useMemo(() => Array.from({ length: 9 }, (_, i) => mse(polyfit(FX, FY, i + 1), GX, GY)), [])
  const best = errs.indexOf(Math.min(...errs)) + 1
  const X = (v: number) => 4 + v * 9.4
  const Y = (v: number) => 68 - v * 6.6
  const line = Array.from({ length: 181 }, (_, i) => 0.4 + (i / 180) * 9).map((v, i) => `${i ? 'L' : 'M'}${X(v).toFixed(2)} ${Math.min(90, Math.max(-20, Y(f(v)))).toFixed(2)}`).join('')
  return (
    <div className="lab">
      <svg viewBox="0 0 100 72" className="field still" role="img" aria-label={`Kurve mit ${deg} Potenzen durch die Trainingspunkte`}>
        <path d={line} className="fitline" />
        {FX.map((v, i) => <circle key={i} cx={X(v)} cy={Y(FY[i])} r="1.7" className="c0" />)}
        {GX.map((v, i) => <circle key={i} cx={X(v)} cy={Y(GY[i])} r="1.7" className="c1" />)}
      </svg>
      <Slider label="Beweglichkeit (Anzahl Potenzen)" min={1} max={9} value={deg} onChange={setDeg} />
      <Stats items={[['Fehler Training', f2(mse(f, FX, FY))], ['Fehler neue Daten', f2(errs[deg - 1]), true]]} />
      <Says>{deg === best ? 'Auf neuen Daten ist der Fehler hier am kleinsten. Gute Mitte.' : deg < best ? 'Zu steif: Die Linie kann den Bogen nicht abbilden. Underfitting.' : deg - best <= 2 ? 'Der Trainingsfehler sinkt noch, auf neuen Daten wird es aber nicht besser.' : 'Die Kurve jagt einzelnen Trainingspunkten nach. Overfitting.'}</Says>
    </div>
  )
}

/* ---------- cross-validation ---------- */
function Cv({ d }: { d: { scores: number[] } }) {
  const n = d.scores.length
  const [run, setRun] = useState(0)
  const shown = d.scores.slice(0, run + 1)
  return (
    <div className="lab">
      <div className="folds" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }} role="img" aria-label={`Run ${run + 1}: Teil ${run + 1} ist das Validationset`}>
        {d.scores.map((_, i) => <div key={i} className={i === run ? 'val' : ''}><b>{i + 1}</b><span>{i === run ? 'messen' : 'lernen'}</span></div>)}
      </div>
      <div className="chips">{d.scores.map((_, i) => <button key={i} className="pill" aria-pressed={i === run} onClick={() => setRun(i)}>Run {i + 1}</button>)}</div>
      <Says>Run {run + 1}: Das Modell lernt auf {n - 1} Teilen und wird auf Teil {run + 1} gemessen. Score: <b>{f2(d.scores[run])}</b></Says>
      <span className="calc num">{run === n - 1 ? `(${d.scores.join(' + ')}) / ${n} = ${f2(d.scores.reduce((a, b) => a + b, 0) / n)}` : `Bisher: ${shown.map(f2).join(', ')}`}</span>
    </div>
  )
}

/* ---------- logistic regression ---------- */
function Sigmoid() {
  const [b0, setB0] = useState(0)
  const [b1, setB1] = useState(1)
  const p = (x: number) => 1 / (1 + Math.exp(-(b0 + b1 * x)))
  const X = (v: number) => 8 + ((v + 10) / 20) * 88
  const Y = (v: number) => 62 - v * 54
  const line = Array.from({ length: 161 }, (_, i) => -10 + i / 8).map((v, i) => `${i ? 'L' : 'M'}${X(v).toFixed(2)} ${Y(p(v)).toFixed(2)}`).join('')
  const mid = -b0 / b1
  return (
    <div className="lab">
      <svg viewBox="0 0 100 72" className="field still" role="img" aria-label="S-Kurve der logistischen Funktion">
        {[0, 0.5, 1].map((v) => <g key={v}><line x1="8" x2="96" y1={Y(v)} y2={Y(v)} className="grid" /><text x="6.5" y={Y(v) + 1.2} textAnchor="end" className="axs">{v}</text></g>)}
        <path d={line} className="fitline" />
        {Math.abs(mid) <= 10 && <circle cx={X(mid)} cy={Y(0.5)} r="2" className="c1" />}
        <text x="52" y="70" textAnchor="middle" className="axs">Feature x, z.B. Schuldenquote</text>
      </svg>
      <Slider label="β₀ (Position)" min={-6} max={6} step={0.5} value={b0} onChange={setB0} />
      <Slider label="β₁ (Steilheit)" min={0.5} max={4} step={0.5} value={b1} onChange={setB1} />
      <Says>Bei x = {round1(mid)} ist die Wahrscheinlichkeit genau 0.5. Rechts davon ist ein Ausfall wahrscheinlicher.</Says>
    </div>
  )
}
const round1 = (v: number) => (Object.is(Math.round(v * 10) / 10, -0) ? 0 : Math.round(v * 10) / 10)

// 24 firms: predicted default probability and what really happened.
const FIRMS: [number, 0 | 1][] = [[0.03, 0], [0.06, 0], [0.09, 0], [0.12, 0], [0.16, 1], [0.19, 0], [0.22, 0], [0.26, 0], [0.31, 0], [0.34, 1], [0.38, 0], [0.42, 0], [0.46, 1], [0.48, 0], [0.54, 0], [0.57, 1], [0.62, 1], [0.66, 0], [0.71, 1], [0.76, 1], [0.82, 1], [0.86, 0], [0.91, 1], [0.96, 1]]
const POS = FIRMS.filter((x) => x[1]).length
const NEG = FIRMS.length - POS
const at = (t: number) => ({ tp: FIRMS.filter((x) => x[1] && x[0] > t).length, fp: FIRMS.filter((x) => !x[1] && x[0] > t).length })

function Threshold() {
  const [t, setT] = useState(0.5)
  const { tp, fp } = at(t)
  return (
    <div className="lab">
      <svg viewBox="0 0 100 34" className="field still" role="img" aria-label={`Threshold ${f2(t)}`}>
        <rect x={2 + t * 96} y="0" width={98 - t * 96} height="34" className="zone1" />
        <line x1="2" x2="98" y1="20" y2="20" className="grid" />
        {FIRMS.map(([p, y], i) => <circle key={i} cx={2 + p * 96} cy={i % 2 ? 14 : 20} r="1.8" className={y ? 'c1' : 'c0'} />)}
        <line x1={2 + t * 96} x2={2 + t * 96} y1="0" y2="34" className="cutline" />
        <text x="2" y="31" className="axs">0 %</text><text x="98" y="31" textAnchor="end" className="axs">100 % Ausfall</text>
      </svg>
      <Slider label="Threshold" min={0} max={1} step={0.05} value={t} onChange={setT} show={f2(t)} />
      <table className="cm small">
        <thead><tr><th /><th>Prognose 0</th><th>Prognose 1</th></tr></thead>
        <tbody>
          <tr><th scope="row">Wahr 0</th><td>{NEG - fp}</td><td className={fp ? 'bad' : ''}>{fp}</td></tr>
          <tr><th scope="row">Wahr 1</th><td className={POS - tp ? 'bad' : ''}>{POS - tp}</td><td className="top">{tp}</td></tr>
        </tbody>
      </table>
      <Stats items={[['TPR', f2(tp / POS), true], ['FPR', f2(fp / NEG)], ['Accuracy', f2((tp + NEG - fp) / FIRMS.length)]]} />
      <Says>{POS - tp} Ausfälle übersehen, {fp} gute Kunden abgelehnt.</Says>
    </div>
  )
}

function Roc() {
  const [t, setT] = useState(0.5)
  const cuts = [1, ...FIRMS.map((x) => x[0] - 0.001).reverse(), 0]
  const X = (v: number) => 14 + v * 60
  const Y = (v: number) => 62 - v * 56
  const { tp, fp } = at(t)
  return (
    <div className="lab">
      <svg viewBox="0 0 88 74" className="field still" role="img" aria-label={`ROC-Kurve, Punkt bei Threshold ${f2(t)}`}>
        {[0, 0.5, 1].map((v) => <g key={v}><line x1="14" x2="74" y1={Y(v)} y2={Y(v)} className="grid" /><text x="12" y={Y(v) + 1.2} textAnchor="end" className="axs">{v}</text><text x={X(v)} y="66.5" textAnchor="middle" className="axs">{v}</text></g>)}
        <line x1={X(0)} y1={Y(0)} x2={X(1)} y2={Y(1)} className="link" />
        <path d={cuts.map((c, i) => `${i ? 'L' : 'M'}${X(at(c).fp / NEG).toFixed(2)} ${Y(at(c).tp / POS).toFixed(2)}`).join('')} className="fitline" />
        <circle cx={X(fp / NEG)} cy={Y(tp / POS)} r="2.4" className="c1" />
        <text x="44" y="72" textAnchor="middle" className="axs">False Positive Rate</text>
        <text x="4" y="34" textAnchor="middle" transform="rotate(-90 4 34)" className="axs">True Positive Rate</text>
      </svg>
      <Slider label="Threshold" min={0} max={1} step={0.05} value={t} onChange={setT} show={f2(t)} />
      <Stats items={[['TPR', f2(tp / POS), true], ['FPR', f2(fp / NEG)]]} />
      <Says>{t === 0 ? 'Alle werden als Ausfall eingestuft: beide Raten 1.' : t === 1 ? 'Niemand wird als Ausfall eingestuft: beide Raten 0.' : 'Die gestrichelte Linie wäre reines Raten.'}</Says>
    </div>
  )
}

/* ---------- decision tree ---------- */
const NODES: Record<string, { q: string; hint: string; yes: string; no: string }> = {
  start: { q: 'Macht die Firma Verlust?', hint: '200 Firmen, davon 40 Ausfälle', yes: 'debt', no: 'L3' },
  debt: { q: 'Hat sie hohe Schulden?', hint: '60 Firmen, davon 36 Ausfälle', yes: 'L1', no: 'L2' },
}
const LEAF: Record<string, [number, number]> = { L1: [4, 30], L2: [20, 6], L3: [136, 4] }
function Tree() {
  const [path, setPath] = useState<string[]>(['start'])
  const cur = path[path.length - 1]
  const node = NODES[cur]
  const leaf = LEAF[cur]
  return (
    <div className="lab">
      <div className="tree" aria-live="polite">
        {path.slice(0, -1).map((p, i) => <span key={p} className="small muted">{NODES[p].q} <b className="mist">{path[i + 1] === NODES[p].yes ? 'Ja' : 'Nein'}</b></span>)}
        {node && <><b className="h2">{node.q}</b><span className="tiny muted">{node.hint}</span></>}
        {leaf && <><b className="h2">Prognose: {leaf[1] > leaf[0] ? <span className="flare">Ausfall</span> : 'kein Ausfall'}</b><span className="tiny muted">Im Blatt: {leaf[0]} ohne Ausfall, {leaf[1]} mit Ausfall. Die Mehrheit entscheidet.</span></>}
      </div>
      {node ? (
        <div className="two">
          <button className="pill" onClick={() => setPath([...path, node.yes])}>Ja</button>
          <button className="pill" onClick={() => setPath([...path, node.no])}>Nein</button>
        </div>
      ) : <button className="pill" onClick={() => setPath(['start'])}>Andere Firma prüfen</button>}
    </div>
  )
}

function Split({ d }: { d: { x: number[]; y: number[] } }) {
  const [i, setI] = useState(1)
  const cut = (d.x[i - 1] + d.x[i]) / 2
  const share = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length
  const gain = (k: number) => {
    const [l, r] = [d.y.slice(0, k), d.y.slice(k)]
    const after = (l.length * entropy(share(l)) + r.length * entropy(share(r))) / d.y.length
    return { l: entropy(share(l)), r: entropy(share(r)), after, ig: entropy(share(d.y)) - after }
  }
  const g = gain(i)
  const best = Math.max(...d.x.slice(1).map((_, k) => gain(k + 1).ig))
  const X = (v: number) => 6 + ((v - d.x[0]) / (d.x[d.x.length - 1] - d.x[0])) * 88
  return (
    <div className="lab">
      <svg viewBox="0 0 100 26" className="field still" role="img" aria-label={`Split bei x kleiner als ${f2(cut)}`}>
        {d.x.map((v, k) => <g key={k}><circle cx={X(v)} cy="10" r="3" className={d.y[k] ? 'c1' : 'c0'} /><text x={X(v)} y="21" textAnchor="middle" className="axs">{v}</text></g>)}
        <line x1={X(cut)} x2={X(cut)} y1="0" y2="26" className="cutline" />
      </svg>
      <Slider label="Regel: x kleiner als" min={1} max={d.x.length - 1} value={i} onChange={setI} show={f2(cut)} />
      <Stats items={[['Entropie links', f2(g.l)], ['Entropie rechts', f2(g.r)], ['Information Gain', f2(g.ig), true]]} />
      <Says>{g.ig >= best - 1e-9 ? 'Das ist der beste Split. Genau den würde der Baum wählen.' : 'Es gibt einen Split mit mehr Information Gain. Such weiter.'}</Says>
    </div>
  )
}

/* ---------- linear regression ---------- */
const LX = [3, 7, 11, 14, 18, 22, 26, 30]
const LY = [14, 31, 32, 47, 48, 66, 64, 83]
function Line() {
  const [b0, setB0] = useState(50)
  const [b1, setB1] = useState(0)
  const err = mse((x) => b0 + b1 * x, LX, LY)
  const best = useMemo(() => {
    const [mx, my] = [LX, LY].map((a) => a.reduce((s, v) => s + v, 0) / a.length)
    const s = LX.reduce((a, x, i) => a + (x - mx) * (LY[i] - my), 0) / LX.reduce((a, x) => a + (x - mx) ** 2, 0)
    return { b0: my - s * mx, b1: s, e: mse((x) => my - s * mx + s * x, LX, LY) }
  }, [])
  const X = (v: number) => 4 + v * 2.9
  const Y = (v: number) => 68 - v * 0.66
  return (
    <div className="lab">
      <svg viewBox="0 0 100 72" className="field still" role="img" aria-label="Gerade durch acht Punkte, Fehler als senkrechte Linien">
        {LX.map((x, i) => <line key={i} x1={X(x)} x2={X(x)} y1={Y(LY[i])} y2={Y(b0 + b1 * x)} className="err" />)}
        <line x1={X(0)} x2={X(33)} y1={Y(b0)} y2={Y(b0 + b1 * 33)} className="fitline" />
        {LX.map((x, i) => <circle key={i} cx={X(x)} cy={Y(LY[i])} r="1.8" className="c0" />)}
      </svg>
      <Slider label="β₀ (Startwert)" min={0} max={80} value={Math.round(b0)} onChange={setB0} />
      <Slider label="β₁ (Steigung)" min={-1} max={4} step={0.1} value={b1} onChange={setB1} show={b1.toFixed(1)} />
      <Stats items={[['MSE', err.toFixed(1), true], ['Bestmöglich', best.e.toFixed(1)]]} />
      <button className="pill" onClick={() => { setB0(best.b0); setB1(best.b1) }}>Beste Linie zeigen</button>
      <Says>{err <= best.e * 1.02 ? 'Kleiner geht es mit einer Geraden nicht. Genau das macht fit().' : 'Die orangen Striche sind die Fehler. Mach sie kleiner.'}</Says>
    </div>
  )
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ALL: Record<string, ComponentType<{ d: any }>> = { trace: Trace, select: Select, knn: Knn, cm: Matrix, curve: Curve, fit: Fit, cv: Cv, sigmoid: Sigmoid, threshold: Threshold, roc: Roc, tree: Tree, split: Split, line: Line }

export function Widget({ name, data }: { name: string; data: unknown }) {
  const W = ALL[name]
  return W ? <W d={data} /> : null
}
