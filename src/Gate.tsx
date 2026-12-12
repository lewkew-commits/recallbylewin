import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { store } from './lib/store'
import { unlockContent } from './content'
import { Loading, Login, NoAccess } from './screens/Login'
import App from './App'

type Phase = 'checking' | 'out' | 'loading' | 'denied' | 'ready' | 'error'

/** Login → invite check → decrypt content → sync learning state → app. */
export default function Gate() {
  const [session, setSession] = useState<Session | null>(null)
  const [phase, setPhase] = useState<Phase>('checking')

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      if (!data.session) setPhase('out')
    })
    const { data } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s)
      if (!s) setPhase('out')
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const uid = session?.user.id
  useEffect(() => {
    if (!uid) return
    let cancelled = false
    ;(async () => {
      setPhase('loading')
      const { data: invited, error } = await supabase.rpc('is_invited')
      if (cancelled) return
      if (error) return setPhase('error')
      if (!invited) return setPhase('denied')
      const { data: secret } = await supabase.from('app_secrets').select('value').eq('name', 'content_key').single()
      if (!secret) return setPhase('error')
      await unlockContent(secret.value)
      await store.connect(uid)
      if (!cancelled) setPhase('ready')
    })().catch(() => !cancelled && setPhase('error'))
    return () => {
      cancelled = true
    }
  }, [uid])

  const signOut = async () => {
    await supabase.auth.signOut()
    store.signOutLocal()
  }

  switch (phase) {
    case 'checking':
    case 'loading':
      return <Loading />
    case 'out':
      return <Login />
    case 'denied':
      return <NoAccess email={session?.user.email ?? ''} onSignOut={signOut} />
    case 'error':
      return (
        <div className="screen pad col" style={{ justifyContent: 'center', gap: 16 }}>
          <h1 className="h1">Verbindung fehlgeschlagen.</h1>
          <span className="muted">Prüfe deine Internetverbindung und lade die Seite neu.</span>
          <button className="cta" onClick={() => window.location.reload()}>Neu laden</button>
        </div>
      )
    case 'ready':
      return <App email={session?.user.email ?? ''} onSignOut={signOut} />
  }
}
