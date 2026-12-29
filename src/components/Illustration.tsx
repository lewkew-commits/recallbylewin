import type { ReactNode } from 'react'
import type { Question } from '../content'

/**
 * Line illustrations per topic: paper strokes, one animated signal-lime accent.
 * Picked by topic keyword, with a fallback per module.
 */
const P = '#F2F1EC'
const A = '#6E6E6A'
const S = '#C8FF2E'

const pulse = (cx: number, cy: number, children: ReactNode) => (
  <g style={{ animation: 'glow 2.8s ease-in-out infinite', transformOrigin: `${cx}px ${cy}px`, transformBox: 'view-box' }} stroke={S} strokeWidth={1.6}>
    {children}
  </g>
)

const ART: Record<string, { label: string; svg: ReactNode }> = {
  leader: {
    label: 'Führungsperson mit Vision vor ihrem Team',
    svg: (
      <>
        {pulse(24, 10, <><path d="M24 4v3M24 13v3M18 10h3M27 10h3M19.8 5.8l1.8 1.8M26.4 12.4l1.8 1.8M19.8 14.2l1.8-1.8M26.4 7.6l1.8-1.8" /><circle cx="24" cy="10" r="1.6" fill={S} /></>)}
        <g stroke={P} strokeWidth={1.6}><circle cx="24" cy="25" r="4" /><path d="M16 40c1.5-5 4.5-7.5 8-7.5s6.5 2.5 8 7.5" /></g>
        <g stroke={A} strokeWidth={1.4}><circle cx="9" cy="32" r="2.8" /><path d="M4 43c1-3.2 2.8-4.8 5-4.8s4 1.6 5 4.8" /><circle cx="39" cy="32" r="2.8" /><path d="M34 43c1-3.2 2.8-4.8 5-4.8s4 1.6 5 4.8" /></g>
      </>
    ),
  },
  traits: {
    label: 'Person mit Persönlichkeitsprofil',
    svg: (
      <>
        <g stroke={P} strokeWidth={1.6}><circle cx="17" cy="18" r="6" /><path d="M6 40c2-7 6-10.5 11-10.5S26 33 28 40" /></g>
        <g stroke={A} strokeWidth={1.4}><path d="M32 14h12M32 22h12M32 30h12M32 38h12" /></g>
        {pulse(39, 22, <><circle cx="40" cy="14" r="1.8" fill={S} /><circle cx="36" cy="22" r="1.8" fill={S} /><circle cx="42" cy="30" r="1.8" fill={S} /><circle cx="35" cy="38" r="1.8" fill={S} /></>)}
      </>
    ),
  },
  team: {
    label: 'Team im Kreis',
    svg: (
      <>
        <g stroke={A} strokeWidth={1.4}><circle cx="24" cy="24" r="15" strokeDasharray="2 4" /></g>
        <g stroke={P} strokeWidth={1.6}><circle cx="24" cy="9" r="3.5" /><circle cx="10" cy="30" r="3.5" /><circle cx="38" cy="30" r="3.5" /></g>
        {pulse(24, 26, <circle cx="24" cy="26" r="3" fill={S} />)}
      </>
    ),
  },
  risk: {
    label: 'Schutzschild mit Warnsignal',
    svg: (
      <>
        <g stroke={P} strokeWidth={1.6}><path d="M24 5l15 5v11c0 10-6.5 17-15 21C15.5 38 9 31 9 21V10z" /></g>
        {pulse(24, 22, <><path d="M24 15v9" /><circle cx="24" cy="29.5" r="1.4" fill={S} /></>)}
      </>
    ),
  },
  globe: {
    label: 'Globus mit Handelsroute',
    svg: (
      <>
        <g stroke={P} strokeWidth={1.6}><circle cx="24" cy="24" r="16" /><path d="M8 24h32M24 8c5 4.5 7 10 7 16s-2 11.5-7 16c-5-4.5-7-10-7-16s2-11.5 7-16z" /></g>
        {pulse(24, 24, <><path d="M10 15c8-4 20-4 28 4" strokeDasharray="2 3" /><circle cx="38" cy="19" r="2" fill={S} /></>)}
      </>
    ),
  },
  csr: {
    label: 'Blatt in einer Hand',
    svg: (
      <>
        <g stroke={P} strokeWidth={1.6}><path d="M6 36h10l8 4 14-6c2-1 1-4-1.5-3.5L26 33M6 36v6M16 36l6-4h8" /></g>
        {pulse(28, 16, <><path d="M20 24c0-9 7-14 16-14 0 9-5 16-16 14z" /><path d="M20 24l9-8" /></>)}
      </>
    ),
  },
  finance: {
    label: 'Münzen und Wechselkurspfeil',
    svg: (
      <>
        <g stroke={P} strokeWidth={1.6}><ellipse cx="17" cy="32" rx="10" ry="4" /><path d="M7 32v5c0 2.2 4.5 4 10 4s10-1.8 10-4v-5M7 26.5c0-2.2 4.5-4 10-4s10 1.8 10 4V32" /></g>
        {pulse(36, 14, <><path d="M28 18c2-6 8-9 14-7" /><path d="M38 8l4 3-3 4" /></>)}
      </>
    ),
  },
  scale: {
    label: 'Waage der Ethik',
    svg: (
      <>
        <g stroke={P} strokeWidth={1.6}><path d="M24 8v32M16 40h16M10 14h28" /><path d="M10 14l-5 12h10zM38 14l-5 12h10z" /></g>
        {pulse(24, 8, <circle cx="24" cy="8" r="2.4" fill={S} />)}
      </>
    ),
  },
  code: {
    label: 'Code-Fenster mit Cursor',
    svg: (
      <>
        <g stroke={P} strokeWidth={1.6}><rect x="5" y="9" width="38" height="30" rx="5" /><path d="M5 16h38" /><path d="M13 25l4 3-4 3" /></g>
        {pulse(27, 31, <path d="M21 31h10" />)}
      </>
    ),
  },
  data: {
    label: 'Datentabelle mit Histogramm',
    svg: (
      <>
        <g stroke={A} strokeWidth={1.4}><path d="M6 40h36" /></g>
        <g stroke={P} strokeWidth={1.6}><path d="M10 40V30M17 40V20M24 40V12M31 40V22M38 40V32" /></g>
        {pulse(24, 12, <circle cx="24" cy="10" r="2" fill={S} />)}
      </>
    ),
  },
  split: {
    label: 'Daten werden in Training und Test geteilt',
    svg: (
      <>
        <g stroke={P} strokeWidth={1.6}><rect x="5" y="14" width="26" height="20" rx="3" /></g>
        {pulse(39, 24, <rect x="35" y="14" width="8" height="20" rx="3" />)}
        <g stroke={A} strokeWidth={1.4}><path d="M11 20h14M11 24h14M11 28h14" /></g>
      </>
    ),
  },
  matrix: {
    label: 'Konfusionsmatrix',
    svg: (
      <>
        <g stroke={P} strokeWidth={1.6}><rect x="8" y="8" width="32" height="32" rx="4" /><path d="M24 8v32M8 24h32" /></g>
        {pulse(16, 16, <><rect x="12" y="12" width="8" height="8" rx="2" fill={S} /><rect x="28" y="28" width="8" height="8" rx="2" fill={S} /></>)}
      </>
    ),
  },
  knn: {
    label: 'Punkt mit seinen nächsten Nachbarn',
    svg: (
      <>
        <g stroke={A} strokeWidth={1.4}><path d="M24 25L13 17M24 25l12-7M24 25l-4 13" strokeDasharray="2 3" /><circle cx="42" cy="38" r="2.4" /><circle cx="7" cy="36" r="2.4" /></g>
        <g stroke={P} strokeWidth={1.6}><circle cx="11" cy="15" r="3.2" /><circle cx="38" cy="16" r="3.2" /><circle cx="19" cy="41" r="3.2" /></g>
        {pulse(24, 25, <circle cx="24" cy="25" r="3.4" fill={S} />)}
      </>
    ),
  },
  sigmoid: {
    label: 'S-Kurve mit Schwelle',
    svg: (
      <>
        <g stroke={A} strokeWidth={1.4}><path d="M6 24h36" strokeDasharray="2 3" /></g>
        <g stroke={P} strokeWidth={1.6}><path d="M5 40c12 0 14-3 19-16S33 8 43 8" /></g>
        {pulse(24, 24, <circle cx="24" cy="24" r="3" fill={S} />)}
      </>
    ),
  },
  line: {
    label: 'Gerade durch eine Punktwolke',
    svg: (
      <>
        <g stroke={A} strokeWidth={1.4}><circle cx="11" cy="31" r="2" /><circle cx="17" cy="37" r="2" /><circle cx="22" cy="22" r="2" /><circle cx="31" cy="25" r="2" /><circle cx="36" cy="11" r="2" /></g>
        <g stroke={P} strokeWidth={1.6}><path d="M6 6v36h36" /></g>
        {pulse(25, 24, <path d="M9 39L41 10" />)}
      </>
    ),
  },
  fit: {
    label: 'Zu einfache und zu bewegliche Kurve',
    svg: (
      <>
        <g stroke={A} strokeWidth={1.4}><path d="M6 34L42 16" strokeDasharray="2 3" /></g>
        <g stroke={P} strokeWidth={1.6}><path d="M5 38c4-22 7 8 11-10s7 10 11-8 6 12 10-4 4-4 6-6" /></g>
        {pulse(27, 20, <circle cx="27" cy="20" r="2.6" fill={S} />)}
      </>
    ),
  },
  tree: {
    label: 'Entscheidungsbaum',
    svg: (
      <>
        <g stroke={P} strokeWidth={1.6}><circle cx="24" cy="9" r="4" /><path d="M21 12l-9 12M27 12l9 12" /><circle cx="12" cy="27" r="3.5" /><path d="M10 30l-4 8M14 30l4 8" /></g>
        {pulse(36, 27, <circle cx="36" cy="27" r="3.5" fill={S} />)}
      </>
    ),
  },
}

const RULES: [RegExp, string][] = [
  [/^knn/i, 'knn'],
  [/logistische/i, 'sigmoid'],
  [/lineare regression/i, 'line'],
  [/overfitting/i, 'fit'],
  [/modelle messen/i, 'matrix'],
  [/risk/i, 'risk'],
  [/responsib|csr|esg/i, 'csr'],
  [/trade|politic|wto|culture|negotiat/i, 'globe'],
  [/finance|accounting|transfer/i, 'finance'],
  [/transformation|new leadership|führung/i, 'leader'],
  [/eigenschaft|trait|persön/i, 'traits'],
  [/ethik|compliance|utilitar|deontolog|tugend/i, 'scale'],
  [/einführung|team|selbst/i, 'team'],
  [/python|numpy/i, 'code'],
  [/pandas|seaborn|daten/i, 'data'],
  [/split|valid|cross/i, 'split'],
  [/konfusion|confusion|performance|roc/i, 'matrix'],
  [/baum|tree/i, 'tree'],
]
const FALLBACK = { IB: 'globe', LE: 'leader', ML: 'code' } as const

export function illustrationKey(q: Pick<Question, 'topic' | 'module'>): string {
  return RULES.find(([re]) => re.test(q.topic))?.[1] ?? FALLBACK[q.module]
}

export function Illustration({ q }: { q: Pick<Question, 'topic' | 'module'> }) {
  const art = ART[illustrationKey(q)]
  return (
    <div className="illu" role="img" aria-label={'Illustration: ' + art.label}>
      <svg width="48" height="48" viewBox="0 0 48 48" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {art.svg}
      </svg>
    </div>
  )
}
