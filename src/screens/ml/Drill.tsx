import { useEffect, useState } from 'react'
import type { Station } from '../../content'
import { nextTask } from '../../lib/drills'
import { grade, type Response, type Result } from '../../lib/grading'
import { BackButton } from '../../components/ui'
import { QuestionView } from '../QuestionView'
import { FeedbackView } from '../FeedbackView'

const GOAL = 3

/** Endless random tasks with worked solutions. Does not touch the learning plan or the ranking. */
export function Drill({ station, onExit, onTest }: { station: Station; onExit: () => void; onTest: () => void }) {
  const [cur, setCur] = useState(() => nextTask(station.id))
  const [fb, setFb] = useState<{ response: Response; result: Result; skipped: boolean } | null>(null)
  const [streak, setStreak] = useState(0)
  useEffect(() => { window.scrollTo(0, 0) }, [cur, fb])

  const answer = (response: Response, skipped = false) => {
    const result = grade(cur.task, response)
    setStreak(result.correct ? streak + 1 : 0)
    setFb({ response, result, skipped })
  }
  const next = () => {
    setCur(nextTask(station.id, cur.kind))
    setFb(null)
  }
  const reached = streak >= GOAL

  return (
    <div className="screen">
      <div className="pad col" style={{ paddingTop: 12, gap: 12 }}>
        <div className="row between">
          <BackButton onClick={onExit}>Pause</BackButton>
          <span className="small muted"><span style={{ color: 'var(--paper)' }}>{streak}</span> {reached ? 'in Folge richtig' : `von ${GOAL} in Folge richtig`}</span>
        </div>
        <div className="progress"><div style={{ width: `${Math.min(1, streak / GOAL) * 100}%` }} /></div>
      </div>
      {fb ? (
        <FeedbackView
          key={'f' + cur.task.id}
          q={cur.task}
          response={fb.response}
          result={fb.result}
          title={fb.skipped ? 'So geht es' : undefined}
          practice
          dueText={reached ? `${streak} in Folge richtig. Du bist bereit für echte Prüfungsfragen.` : null}
          onNext={reached ? onTest : next}
          nextLabel={reached ? 'Zu den Prüfungsfragen' : 'Nächste Aufgabe'}
          onMore={reached ? next : undefined}
        />
      ) : (
        <QuestionView
          key={'q' + cur.task.id}
          q={{ ...cur.task, topic: station.name }}
          askConfidence={false}
          submitLabel="Antwort prüfen"
          onSubmit={(r) => answer(r)}
          onSkip={() => answer({ kind: 'text', value: '' }, true)}
        />
      )}
    </div>
  )
}
