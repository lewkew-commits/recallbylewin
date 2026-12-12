import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { store } from '../lib/store'
import { Nav, type Tab } from '../components/ui'

export interface RankRow { name: string; points: number; me: boolean }

/** Weekly leaderboard from Supabase (opt-in nicknames only, resets Monday 00:00 Swiss time). */
export function Ranking({ onTab }: { onTab: (t: Tab) => void }) {
  const [rows, setRows] = useState<RankRow[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    supabase.rpc('weekly_leaderboard').then(({ data, error }) => {
      if (error || !data) return setFailed(true)
      setRows((data as RankRow[]).map((r) => ({ ...r, points: Number(r.points) })))
    })
  }, [])

  const list = rows ?? []
  const meIdx = list.findIndex((r) => r.me)
  const mine = meIdx >= 0 ? list[meIdx].points : 0
  const hasNick = !!store.nickname()

  return (
    <div className="screen">
      <header className="pad row between" style={{ paddingTop: 14, minHeight: 58 }}>
        <span className="h2">Rangliste diese Woche</span>
        <Nav tab="ranking" onTab={onTab} className="mob-hide" />
      </header>
      <main className="pad grow col" style={{ paddingTop: 20 }}>
        {rows === null && !failed && <span className="muted">Lädt …</span>}
        {failed && <span className="muted">Die Rangliste ist gerade nicht erreichbar. Versuche es später nochmals.</span>}
        {rows && (
          <>
            <div className="row rise" style={{ alignItems: 'baseline', gap: 10 }}>
              <h1 className="hero">{meIdx + 1}.</h1>
              <span className="muted" style={{ fontSize: 20 }}>Platz · <span className="num">{mine}</span> Punkte</span>
            </div>
            <div className="col hair" style={{ marginTop: 36 }}>
              {list.slice(0, 10).map((r, i) => (
                <div key={r.name + i} className="list-row">
                  <span className="row" style={{ gap: 14 }}>
                    <span className="mono tiny muted" style={{ width: 18 }}>{i + 1}</span>
                    <span className={r.me ? 'signal' : undefined} style={{ fontWeight: r.me ? 600 : 400 }}>{r.me ? `${r.name} (du)` : r.name}</span>
                  </span>
                  <span className="num">{r.points}</span>
                </div>
              ))}
            </div>
          </>
        )}
        <p className="small muted" style={{ marginTop: 20, lineHeight: 1.5 }}>
          10 Punkte pro richtige Antwort, 2 Bonus, wenn deine Einschätzung stimmt. Die Rangliste startet jeden Montag neu.
          {!hasNick && ' Die anderen sehen dich erst, wenn du im Profil einen Namen wählst.'}
        </p>
      </main>
      <Nav tab="ranking" onTab={onTab} className="desk-hide" />
    </div>
  )
}
