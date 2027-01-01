import { lazy, Suspense, useState } from 'react'
import type { CodeTask, ModuleId, Question, Station } from './content'
import { dailyQueue, examQueue, quizQueue, stationQueue } from './lib/scheduler'
import { store } from './lib/store'
import type { Tab } from './components/ui'
import { Home } from './screens/Home'
import { Session, type Mode } from './screens/Session'
import { Practice } from './screens/Practice'
import { Progress } from './screens/Progress'
import { Ranking } from './screens/Ranking'
import { Profile } from './screens/Profile'
import { MlHome, StationView } from './screens/ml/MlHome'
import { Lesson } from './screens/ml/Lesson'
import { Drill } from './screens/ml/Drill'

// The editor is only loaded when the coding area is opened.
const code = () => import('./screens/ml/Code')
const CodeHome = lazy(() => code().then((m) => ({ default: m.CodeHome })))
const CodeStation = lazy(() => code().then((m) => ({ default: m.CodeStation })))
const CodeExercise = lazy(() => code().then((m) => ({ default: m.CodeExercise })))
const FreeNotebook = lazy(() => code().then((m) => ({ default: m.FreeNotebook })))

type View =
  | { name: Tab }
  | { name: 'practice' }
  | { name: 'profile' }
  | { name: 'ml' }
  | { name: 'station' | 'lesson' | 'drill' | 'codestation'; station: Station }
  | { name: 'code' | 'notebook' }
  | { name: 'exercise'; task: CodeTask; repeat: boolean; back: View }
  | { name: 'session'; mode: Mode; queue: Question[]; module?: ModuleId; key: number; back?: View }

export default function App({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  const [view, setView] = useState<View>({ name: 'home' })
  const go = (v: View) => {
    setView(v)
    window.scrollTo(0, 0)
  }
  const start = (mode: Mode, queue: Question[], module?: ModuleId, back?: View) => go({ name: 'session', mode, queue, module, key: Date.now(), back })
  const tab = (t: Tab) => go({ name: t })
  const initial = (store.nickname() || email || '?').slice(0, 1).toUpperCase()

  const exercise = (back: View) => (task: CodeTask, repeat: boolean) => go({ name: 'exercise', task, repeat, back })

  switch (view.name) {
    case 'code':
      return <Suspense><CodeHome onBack={() => go({ name: 'ml' })} onTask={exercise(view)} onFree={() => go({ name: 'notebook' })} /></Suspense>
    case 'notebook':
      return <Suspense><FreeNotebook onBack={() => go({ name: 'code' })} /></Suspense>
    case 'codestation':
      return <Suspense><CodeStation station={view.station.id} name={view.station.name} onBack={() => go({ name: 'station', station: view.station })} onTask={exercise(view)} /></Suspense>
    case 'exercise': {
      const { task, repeat, back } = view
      return <Suspense><CodeExercise key={`${task.id}${repeat}`} task={task} repeat={repeat} onExit={() => go(back)} onNext={(t, r) => (t ? go({ name: 'exercise', task: t, repeat: r, back }) : go({ name: 'code' }))} /></Suspense>
    }
    case 'home':
      return <Home onStart={() => start('daily', dailyQueue())} onPractice={() => go({ name: 'practice' })} onMl={() => go({ name: 'ml' })} onTab={tab} onProfile={() => go({ name: 'profile' })} initial={initial} />
    case 'progress':
      return <Progress onTab={tab} />
    case 'ranking':
      return <Ranking onTab={tab} />
    case 'profile':
      return <Profile email={email} onSignOut={onSignOut} onBack={() => go({ name: 'home' })} />
    case 'practice':
      return <Practice onBack={() => go({ name: 'home' })} onQuiz={(m) => start('quiz', quizQueue(m), m)} onExam={(m) => start('exam', examQueue(m), m)} />
    case 'ml':
      return <MlHome onBack={() => go({ name: 'home' })} onCode={() => go({ name: 'code' })} onOpen={(station) => go({ name: 'station', station })} onQuiz={() => start('quiz', quizQueue('ML'), 'ML', view)} onExam={() => start('exam', examQueue('ML'), 'ML', view)} />
    case 'station':
    case 'lesson':
    case 'drill': {
      const { station } = view
      const overview: View = { name: 'station', station }
      const test = () => start('quiz', stationQueue(station.id), 'ML', overview)
      const drill = () => go({ name: 'drill', station })
      if (view.name === 'lesson') return <Lesson station={station} onExit={() => go(overview)} onPractice={drill} />
      if (view.name === 'drill') return <Drill station={station} onExit={() => go(overview)} onTest={test} />
      return <StationView station={station} onBack={() => go({ name: 'ml' })} onLesson={() => go({ name: 'lesson', station })} onCode={() => go({ name: 'codestation', station })} onDrill={drill} onTest={test} />
    }
    case 'session':
      return <Session key={view.key} mode={view.mode} queue={view.queue} module={view.module} onExit={() => go(view.back ?? { name: 'home' })} />
  }
}
