import { useState } from 'react'
import { store } from '../lib/store'
import { BackButton } from '../components/ui'

export function Profile({ onBack, email, onSignOut }: { onBack: () => void; email: string; onSignOut: () => void }) {
  const [nick, setNick] = useState(store.nickname())
  const [saved, setSaved] = useState(false)
  const [confirm, setConfirm] = useState(false)

  return (
    <div className="screen">
      <div className="pad" style={{ paddingTop: 12 }}>
        <BackButton onClick={onBack}>Zurück</BackButton>
      </div>
      <main className="pad grow col" style={{ paddingTop: 20, gap: 28 }}>
        <h1 className="h1">Profil</h1>

        <label className="col" style={{ gap: 8 }}>
          <span className="small muted">Name in der Rangliste</span>
          <input
            className="input"
            maxLength={20}
            placeholder="z.B. Lewin"
            value={nick}
            onChange={(e) => {
              setNick(e.target.value)
              setSaved(false)
            }}
          />
          <span className="tiny muted">Leer lassen, wenn du nicht in der Rangliste erscheinen willst.</span>
        </label>
        <button
          className="cta"
          onClick={() => {
            store.setNickname(nick.trim())
            setSaved(true)
          }}
        >
          {saved ? 'Gespeichert' : 'Speichern'}
        </button>

        <div className="col hair" style={{ paddingTop: 20, gap: 4 }}>
          <span className="small muted">Angemeldet als</span>
          <span>{email}</span>
          <button className="ghost" style={{ alignSelf: 'flex-start', paddingLeft: 0 }} onClick={onSignOut}>Abmelden</button>
        </div>

        <div className="col hair" style={{ paddingTop: 20, gap: 8 }}>
          <span className="small muted">Lernstand</span>
          {!confirm ? (
            <button className="ghost" style={{ alignSelf: 'flex-start', paddingLeft: 0 }} onClick={() => setConfirm(true)}>
              Lernstand zurücksetzen
            </button>
          ) : (
            <div className="col" style={{ gap: 8 }}>
              <span className="small">Dein Lernplan startet von vorne. Deine Punkte in der Rangliste bleiben. Sicher?</span>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button className="pill" onClick={() => setConfirm(false)}>Abbrechen</button>
                <button
                  className="pill"
                  style={{ borderColor: 'var(--flare)', color: 'var(--flare)' }}
                  onClick={async () => {
                    await store.reset()
                    setConfirm(false)
                    onBack()
                  }}
                >
                  Ja, zurücksetzen
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
