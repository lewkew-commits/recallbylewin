import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { Wordmark } from '../components/ui'

const redirect = () => window.location.origin + window.location.pathname

export function Login() {
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [msg, setMsg] = useState('')
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())

  async function google() {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirect() } })
    if (error) {
      setState('error')
      setMsg('Google-Login ist noch nicht eingerichtet. Nutze vorerst den Link per Mail.')
    }
  }

  async function magic(e: React.FormEvent) {
    e.preventDefault()
    if (!valid) return
    setState('sending')
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { emailRedirectTo: redirect() } })
    if (error) {
      setState('error')
      setMsg(error.status === 429 ? 'Zu viele Versuche. Warte ein paar Minuten.' : 'Das hat nicht geklappt. Prüfe die Adresse und versuche es nochmals.')
    } else setState('sent')
  }

  return (
    <div className="screen">
      <header className="pad" style={{ paddingTop: 14 }}><Wordmark /></header>
      <main className="pad grow col" style={{ justifyContent: 'center', gap: 28, maxWidth: 440, width: '100%', margin: '0 auto' }}>
        <div className="col rise" style={{ gap: 8 }}>
          <h1 style={{ margin: 0, fontSize: 44, fontWeight: 500, letterSpacing: '-0.04em', lineHeight: 1.05 }}>
            Ready to recall<span className="signal">?</span>
          </h1>
          <span className="muted">Melde dich an, um deinen Lernplan zu starten.</span>
        </div>

        {state === 'sent' ? (
          <div className="col hair" style={{ paddingTop: 20, gap: 8 }}>
            <span style={{ fontSize: 20, fontWeight: 500 }}>Schau in dein Postfach.</span>
            <span className="muted">Wir haben dir einen Link an {email.trim()} geschickt. Tippe darauf, dann bist du drin.</span>
            <button className="ghost" style={{ alignSelf: 'flex-start', paddingLeft: 0 }} onClick={() => setState('idle')}>Andere Adresse verwenden</button>
          </div>
        ) : (
          <div className="col" style={{ gap: 12 }}>
            <button className="cta" onClick={google}>
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" style={{ marginRight: 10 }}>
                <path fill="#0A0A0A" d="M44.5 20H24v8.5h11.8C34.7 33.9 30.1 37 24 37c-7.2 0-13-5.8-13-13s5.8-13 13-13c3.1 0 5.9 1.1 8.1 2.9l6.4-6.4C34.6 4.1 29.6 2 24 2 11.8 2 2 11.8 2 24s9.8 22 22 22c11 0 21-8 21-22 0-1.3-.2-2.7-.5-4z" />
              </svg>
              Mit Google anmelden
            </button>
            <div className="row" style={{ gap: 12, margin: '8px 0' }}>
              <span className="hair grow" /><span className="tiny muted">oder</span><span className="hair grow" />
            </div>
            <form className="col" style={{ gap: 8 }} onSubmit={magic}>
              <label className="col" style={{ gap: 8 }}>
                <span className="small muted">E-Mail-Adresse</span>
                <input className="input" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="du@beispiel.ch" />
              </label>
              <button className="pill" type="submit" disabled={!valid || state === 'sending'} style={{ opacity: valid ? 1 : 0.5 }}>
                {state === 'sending' ? 'Wird gesendet …' : 'Login-Link per Mail senden'}
              </button>
            </form>
            {state === 'error' && <span className="small flare">{msg}</span>}
          </div>
        )}
        <span className="tiny muted">Nur für eingeladene Personen. Deine Antworten sieht niemand ausser dir. In der Rangliste erscheinst du nur, wenn du einen Namen wählst. <a href="/datenschutz.html" style={{ textDecoration: 'underline' }}>Datenschutz</a> · <a href="/nutzungsbedingungen.html" style={{ textDecoration: 'underline' }}>Nutzungsbedingungen</a></span>
      </main>
    </div>
  )
}

export function NoAccess({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  return (
    <div className="screen">
      <header className="pad" style={{ paddingTop: 14 }}><Wordmark /></header>
      <main className="pad grow col" style={{ justifyContent: 'center', gap: 16, maxWidth: 440, width: '100%', margin: '0 auto' }}>
        <h1 className="h1">Du bist noch nicht eingeladen.</h1>
        <span className="muted">Angemeldet als {email}. Schick diese Adresse an Lewin, dann schaltet er dich frei.</span>
        <button className="pill" onClick={onSignOut} style={{ marginTop: 12 }}>Mit anderer Adresse anmelden</button>
      </main>
    </div>
  )
}

export function Loading({ text = 'Lädt …' }: { text?: string }) {
  return (
    <div className="screen pad col" style={{ justifyContent: 'center', alignItems: 'center', gap: 16 }}>
      <Wordmark />
      <span className="small muted">{text}</span>
    </div>
  )
}
