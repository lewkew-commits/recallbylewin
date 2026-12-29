import { useState } from 'react'
import { MODULES, QUESTIONS, type ModuleId } from '../content'
import { BackButton } from '../components/ui'

const FORMAT: Record<ModuleId, string> = {
  IB: '40 Multiple-Choice-Fragen plus Rechen- und offene Aufgaben, 60 Punkte',
  LE: '37 Aufgaben für 60 Punkte',
  ML: '15 Aufgaben für 30 Punkte',
}

interface Props {
  onBack: () => void
  onQuiz: (m: ModuleId) => void
  onExam: (m: ModuleId) => void
}

export function Practice({ onBack, onQuiz, onExam }: Props) {
  const [m, setM] = useState<ModuleId | null>(null)
  const count = (id: ModuleId) => QUESTIONS.filter((q) => q.module === id).length
  const meta = MODULES.find((x) => x.id === m)

  return (
    <div className="screen">
      <div className="pad" style={{ paddingTop: 12 }}>
        <BackButton onClick={m ? () => setM(null) : onBack}>Zurück</BackButton>
      </div>
      <div className="pad grow col" style={{ paddingTop: 20 }}>
        {!m ? (
          <>
            <h1 className="h1">Welches Modul?</h1>
            <div className="col hair" style={{ marginTop: 24 }}>
              {MODULES.map((x) => (
                <button key={x.id} className="list-row" onClick={() => setM(x.id)}>
                  <span className="col" style={{ gap: 2 }}>
                    <span style={{ fontSize: 19, fontWeight: 500 }}>{x.name}</span>
                    <span className="tiny muted">Prüfung {x.examLabel} · {count(x.id)} Fragen</span>
                  </span>
                  <span className="muted" aria-hidden="true">›</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <span className="muted">{meta!.name}</span>
            <h1 className="h1" style={{ marginTop: 4 }}>Wie viel Zeit hast du?</h1>
            <div className="col" style={{ gap: 12, marginTop: 28 }}>
              <button className="option" style={{ flexDirection: 'column', gap: 4, padding: 18 }} onClick={() => onQuiz(m)}>
                <span style={{ fontSize: 19, fontWeight: 500 }}>Kurztest</span>
                <span className="small muted">10 Fragen, neue und wacklige zuerst. Ca. 8 Minuten, mit Feedback nach jeder Frage.</span>
              </button>
              <button className="option" style={{ flexDirection: 'column', gap: 4, padding: 18 }} onClick={() => onExam(m)}>
                <span style={{ fontSize: 19, fontWeight: 500 }}>Prüfungssimulation</span>
                <span className="small muted">{FORMAT[m]}, {meta!.simMinutes} Minuten wie an der echten Prüfung. Auswertung erst am Schluss.</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
