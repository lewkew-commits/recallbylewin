import type { ReactNode } from 'react'

export function Wordmark() {
  return (
    <span className="wordmark" aria-label="recall. by lewin">
      <b>recall<i>.</i></b>
      <span>by lewin</span>
    </span>
  )
}

/** Animated tick ruler: `count` ticks, `filled` of them in signal colour. */
export function Ticks({ count = 40, filled, animate = true, label }: { count?: number; filled: number; animate?: boolean; label?: string }) {
  return (
    <div className="ticks" role="img" aria-label={label}>
      {Array.from({ length: count }, (_, i) => {
        const on = i < filled
        const d = (i * 0.025).toFixed(3)
        const intro = `tickIn .5s ${d}s cubic-bezier(.2,.8,.2,1) both`
        const anim = !animate
          ? undefined
          : on && i === filled - 1
            ? `${intro}, here 1.8s 1.4s ease-in-out infinite`
            : on
              ? `${intro}, wave 2.6s ${(1.4 + i * 0.06).toFixed(2)}s ease-in-out infinite`
              : intro
        return <span key={i} className={(i % 5 === 0 ? 'major ' : '') + (on ? 'on' : '')} style={{ animation: anim }} />
      })}
    </div>
  )
}

export function BackButton({ onClick, children = 'Pause' }: { onClick: () => void; children?: ReactNode }) {
  return (
    <button className="back" onClick={onClick}>
      <svg width="10" height="16" viewBox="0 0 10 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="M8 2L2 8l6 6" />
      </svg>
      {children}
    </button>
  )
}

export const Check = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2.5 7.5l3 3 6-7" />
  </svg>
)
export const Cross = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M2 2l8 8M10 2l-8 8" />
  </svg>
)

export type Tab = 'home' | 'progress' | 'ranking'

const ICONS: Record<Tab, string> = {
  home: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z',
  progress: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  ranking: 'M8 21h8M12 17v4M6 4h12v5a6 6 0 0 1-12 0V4z',
}
const LABELS: Record<Tab, string> = { home: 'Heute', progress: 'Fortschritt', ranking: 'Rangliste' }

export function Nav({ tab, onTab, className = '' }: { tab: Tab; onTab: (t: Tab) => void; className?: string }) {
  return (
    <nav className={'nav ' + className} aria-label="Hauptnavigation">
      {(Object.keys(LABELS) as Tab[]).map((t) => (
        <button key={t} aria-current={t === tab ? 'page' : undefined} onClick={() => onTab(t)}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={ICONS[t]} />
          </svg>
          <span>{LABELS[t]}</span>
        </button>
      ))}
    </nav>
  )
}
