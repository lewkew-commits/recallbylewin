import { useState } from 'react'
import type { ModuleId, Question } from './content'
import { dailyQueue, examQueue, quizQueue } from './lib/scheduler'
import { store } from './lib/store'
import type { Tab } from './components/ui'
import { Home } from './screens/Home'
import { Session, type Mode } from './screens/Session'
import { Practice } from './screens/Practice'
import { Progress } from './screens/Progress'
import { Ranking } from './screens/Ranking'
import { Profile } from './screens/Profile'

type View =
  | { name: Tab }
  | { name: 'practice' }
  | { name: 'profile' }
  | { name: 'session'; mode: Mode; queue: Question[]; module?: ModuleId; key: number }

export default function App({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  const [view, setView] = useState<View>({ name: 'home' })
  const go = (v: View) => {
    setView(v)
    window.scrollTo(0, 0)
  }
  const start = (mode: Mode, queue: Question[], module?: ModuleId) => go({ name: 'session', mode, queue, module, key: Date.now() })
  const tab = (t: Tab) => go({ name: t })
  const initial = (store.nickname() || email || '?').slice(0, 1).toUpperCase()

  switch (view.name) {
    case 'home':
      return <Home onStart={() => start('daily', dailyQueue())} onPractice={() => go({ name: 'practice' })} onTab={tab} onProfile={() => go({ name: 'profile' })} initial={initial} />
    case 'progress':
      return <Progress onTab={tab} />
    case 'ranking':
      return <Ranking onTab={tab} />
    case 'profile':
      return <Profile email={email} onSignOut={onSignOut} onBack={() => go({ name: 'home' })} />
    case 'practice':
      return <Practice onBack={() => go({ name: 'home' })} onQuiz={(m) => start('quiz', quizQueue(m), m)} onExam={(m) => start('exam', examQueue(m), m)} />
    case 'session':
      return <Session key={view.key} mode={view.mode} queue={view.queue} module={view.module} onExit={() => go({ name: 'home' })} />
  }
}
