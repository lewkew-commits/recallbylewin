import { useEffect, useState } from 'react'
import type { Block, Station } from '../../content'
import { store } from '../../lib/store'
import { BackButton } from '../../components/ui'
import { Rich, Table } from '../../components/Rich'
import { Widget } from './widgets'

function Check({ b, onDone }: { b: Extract<Block, { k: 'check' }>; onDone: () => void }) {
  const [pick, setPick] = useState<number | null>(null)
  const done = pick !== null
  return (
    <div className="check">
      <span className="tiny muted">Kurz prüfen</span>
      <span style={{ fontWeight: 500 }}><Rich text={b.q} /></span>
      <div className="col" style={{ gap: 6 }}>
        {b.o.map((o, i) => (
          <button key={i} className={'option slim' + (done && i === b.a ? ' good' : done && i === pick ? ' wrong' : '')} disabled={done} onClick={() => { setPick(i); onDone() }}>
            <span className={b.mono ? 'mono' : undefined} style={b.mono ? { fontSize: 14 } : undefined}>{o}</span>
          </button>
        ))}
      </div>
      {done && <p className="says" aria-live="polite"><b className={pick === b.a ? 'signal' : 'flare'}>{pick === b.a ? 'Richtig.' : 'Nicht ganz.'}</b> <Rich text={b.why} /></p>}
    </div>
  )
}

function View({ b, onDone }: { b: Block; onDone: () => void }) {
  switch (b.k) {
    case 'p': return <p className="para"><Rich text={b.t} /></p>
    case 'note': return <p className="merk"><Rich text={b.t} /></p>
    case 'code': return (
      <div className="cell">
        <pre className="code">{b.code}</pre>
        {b.out !== null && <pre className="out"><span className="muted">Output </span>{b.out}</pre>}
      </div>
    )
    case 'table': return <Table data={b} />
    case 'check': return <Check b={b} onDone={onDone} />
    case 'w': return <Widget name={b.w} data={b.d} />
  }
}

export function Lesson({ station, onExit, onPractice }: { station: Station; onExit: () => void; onPractice: () => void }) {
  const n = station.steps.length
  const [i, setI] = useState(() => { const p = store.lesson(station.id); return p >= n ? 0 : p })
  const [answered, setAnswered] = useState<Set<string>>(new Set())
  const step = station.steps[i]
  const open = step.blocks.filter((b, k) => b.k === 'check' && !answered.has(`${i}-${k}`)).length
  const last = i === n - 1
  useEffect(() => { window.scrollTo(0, 0) }, [i])

  function next() {
    store.setLesson(station.id, i + 1)
    if (last) onPractice()
    else setI(i + 1)
  }

  return (
    <div className="screen reader">
      <div className="pad col" style={{ paddingTop: 12, gap: 12 }}>
        <div className="row between">
          <BackButton onClick={onExit}>Pause</BackButton>
          <span className="small muted">Seite <span style={{ color: 'var(--paper)' }}>{i + 1}</span> von {n}</span>
        </div>
        <div className="progress"><div style={{ width: `${((i + 1) / n) * 100}%` }} /></div>
      </div>
      <main className="pad grow col lesson" key={i}>
        <span className="tiny muted">{station.name}</span>
        <h1 className="h1">{step.title}</h1>
        {step.blocks.map((b, k) => <View key={k} b={b} onDone={() => setAnswered((s) => new Set(s).add(`${i}-${k}`))} />)}
        <span className="tiny muted">Grundlage: {station.ref}</span>
      </main>
      <div className="tray">
        <div className="row" style={{ gap: 10 }}>
          {i > 0 && <button className="round" aria-label="Vorherige Seite" onClick={() => setI(i - 1)}>‹</button>}
          <button className="cta" disabled={open > 0} onClick={next}>
            {open > 0 ? `Noch ${open} ${open === 1 ? 'Frage' : 'Fragen'} offen` : last ? 'Fertig, jetzt üben' : 'Weiter'}
          </button>
        </div>
      </div>
    </div>
  )
}
