import type { CurveData, TableData } from '../content'

/** Inline markup used in lessons: **bold** and `code`. */
export function Rich({ text }: { text: string }) {
  return (
    <>
      {text.replace(/(\d) %/g, '$1\u00a0%').split(/(\*\*.+?\*\*|`.+?`)/g).map((s, i) =>
        s.length > 4 && s.startsWith('**') && s.endsWith('**') ? <b key={i}>{s.slice(2, -2)}</b> : s.length > 2 && s.startsWith('`') ? <code key={i} className="inl">{s.slice(1, -1)}</code> : s,
      )}
    </>
  )
}

export function Table({ data }: { data: TableData }) {
  const numeric = data.rows.every((r) => r.slice(1).every((c) => c === '' || !Number.isNaN(Number(c))))
  return (
    <div className="tbl-wrap">
      <table className={'tbl' + (numeric ? ' numeric' : '')}>
        {data.cols.some(Boolean) && <thead><tr>{data.cols.map((c, i) => <th key={i}>{c}</th>)}</tr></thead>}
        <tbody>{data.rows.map((r, i) => <tr key={i}>{r.map((c, j) => (j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j}>{c}</td>))}</tr>)}</tbody>
      </table>
      {data.note && <span className="tiny muted">{data.note}</span>}
    </div>
  )
}

export function Steps({ steps }: { steps: string[] }) {
  return (
    <ol className="steps">
      {steps.map((s, i) => <li key={i}><span className="numdot">{i + 1}</span><span>{s}</span></li>)}
    </ol>
  )
}

/** In-sample (paper) and out-of-sample (lime) score over a hyperparameter. `at` marks one position. */
export function CurveChart({ data, at }: { data: CurveData; at?: number }) {
  const [W, H, L, R, T, B] = [340, 210, 40, 12, 12, 38]
  const all = [...(data.ins ?? []), ...data.out]
  const pad = (Math.max(...all) - Math.min(...all)) * 0.08
  const [lo, hi] = [Math.min(...all) - pad, Math.max(...all) + pad]
  const [x0, x1] = [data.x[0], data.x[data.x.length - 1]]
  const px = (v: number) => L + ((v - x0) / (x1 - x0)) * (W - L - R)
  const py = (v: number) => H - B - ((v - lo) / (hi - lo)) * (H - T - B)
  const path = (y: number[]) => y.map((v, i) => `${i ? 'L' : 'M'}${px(data.x[i]).toFixed(1)} ${py(v).toFixed(1)}`).join('')
  const step = [0.01, 0.02, 0.05, 0.1].find((s) => (hi - lo) / s <= 5) ?? 0.2
  const yt: number[] = []
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) yt.push(v)
  const xt = data.x.filter((_, i) => i % Math.ceil(data.x.length / 6) === 0).filter((v, i, a) => !i || px(v) - px(a[i - 1]) > 18)
  return (
    <figure className="fig">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Score in Abhängigkeit von ${data.xlabel}`}>
        {yt.map((v) => <g key={v}><line x1={L} x2={W - R} y1={py(v)} y2={py(v)} className="grid" /><text x={L - 6} y={py(v) + 3.5} textAnchor="end" className="ax">{v.toFixed(2)}</text></g>)}
        {xt.map((v) => <text key={v} x={px(v)} y={H - B + 15} textAnchor="middle" className="ax">{v}</text>)}
        <text x={(L + W - R) / 2} y={H - 5} textAnchor="middle" className="ax">{data.xlabel}</text>
        {data.ins && <path d={path(data.ins)} className="ln paper" />}
        <path d={path(data.out)} className="ln lime" />
        {at !== undefined && (
          <>
            <line x1={px(data.x[at])} x2={px(data.x[at])} y1={T} y2={H - B} className="cursor" />
            {data.ins && <circle cx={px(data.x[at])} cy={py(data.ins[at])} r="4.5" className="dot paper" />}
            <circle cx={px(data.x[at])} cy={py(data.out[at])} r="4.5" className="dot lime" />
          </>
        )}
      </svg>
      <figcaption className="legend">
        {data.ins && <span><i className="paper" />In-Sample</span>}
        <span><i className="lime" />Out-of-Sample</span>
      </figcaption>
    </figure>
  )
}
