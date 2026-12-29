import type { Question, TableData } from '../content'

/** Endless practice tasks per ML station. Numbers are random, every task carries its worked solution. */
export type Task = Question

const int = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1))
const pick = <T,>(a: readonly T[]): T => a[int(0, a.length - 1)]
const ints = (n: number, a: number, b: number) => Array.from({ length: n }, () => int(a, b))
const distinct = (n: number, a: number, b: number) => {
  const s = new Set<number>()
  while (s.size < n) s.add(int(a, b))
  return [...s]
}
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)
export const round = (x: number, d = 2) => Number(x.toFixed(d))
const list = (a: (number | string)[]) => `[${a.map((v) => (typeof v === 'string' ? `'${v}'` : v)).join(', ')}]`
/** "3 + (-2) + 5" */
const plus = (a: number[]) => a.map((v, i) => (v < 0 && i ? `(${v})` : v)).join(' + ')

let n = 0
type Body = Pick<Question, 'type' | 'prompt' | 'explanation' | 'steps'> & Partial<Question>
const task = (b: Body): Task => ({ id: `drill-${n++}`, module: 'ML', topic: 'Übung', source: '', ref: '', ...b })

const numeric = (prompt: string, answer: number, explanation: string, steps: string[], more: Partial<Question> = {}): Task => {
  const exact = Number.isInteger(answer)
  return task({ type: 'numeric', prompt: exact ? prompt : `${prompt} (auf 2 Stellen gerundet)`, answer: exact ? answer : round(answer), tolerance: exact ? 0 : 0.0101, explanation, steps, ...more })
}
const output = (code: string, answer: number, explanation: string, steps: string[], more: Partial<Question> = {}) =>
  numeric('Was ist der Output?', answer, explanation, steps, { code, ...more })
const choice = (prompt: string, options: string[], answer: number, explanation: string, steps: string[] = [], more: Partial<Question> = {}): Task =>
  task({ type: 'single', prompt, options, answer, explanation, steps, ...more })

const cmTable = (m: number[][]): TableData => ({ cols: ['wahr \\ vorhergesagt', '0', '1'], rows: m.map((r, i) => [String(i), ...r.map(String)]) })
const randomCm = () => [[int(8, 45) * 2, int(1, 12) * 2], [int(1, 12) * 2, int(8, 45) * 2]]

/* ---------- Python ---------- */
function loopIf(): Task {
  const a = ints(4, 1, 9)
  const t = int(3, 6)
  const [f, g] = pick([['i*2', 'i'], ['i', '1'], [`i - ${t}`, 'i'], ['10', 'i']] as const)
  const ev = (e: string, i: number) => (e === 'i*2' ? i * 2 : e === 'i' ? i : e === '1' ? 1 : e === '10' ? 10 : i - t)
  let s = 0
  const steps = a.map((i) => {
    const yes = i > t
    const add = ev(yes ? f : g, i)
    const old = s
    s += add
    return `i = ${i}: ${i} > ${t} ist ${yes ? 'True' : 'False'}, also s = ${old} + ${add} = ${s}`
  })
  return output(`s = 0\nfor i in ${list(a)}:\n    if i > ${t}:\n        s = s + ${f}\n    else:\n        s = s + ${g}\ns`, s, 'Schreib pro Durchgang eine Zeile auf: Wert von i, welcher Zweig, neues s.', steps)
}
function loopRange(): Task {
  const from = int(0, 3)
  const to = from + int(3, 4)
  const mul = Math.random() < 0.4
  const start = mul ? 1 : 0
  let e = start
  const body = mul ? 'e = e * (i+1)' : pick(['e = e + i', 'e = e + i**2'])
  const steps = [`range(${from}, ${to}) liefert ${Array.from({ length: to - from }, (_, k) => from + k).join(', ')}`]
  for (let i = from; i < to; i++) {
    const old = e
    const v = mul ? i + 1 : body.includes('**') ? i * i : i
    e = mul ? e * v : e + v
    steps.push(`i = ${i}: ${old} ${mul ? '·' : '+'} ${v} = ${e}`)
  }
  return output(`e = ${start}\nfor i in range(${from}, ${to}):\n    ${body}\ne`, e, 'Das Ende von range zählt nicht mit.', steps)
}
function loopMax(): Task {
  const a = distinct(5, -9, 20)
  const min = Math.random() < 0.5
  let w = a[0]
  const steps = [`Start: w = ${w}`]
  for (const z of a) {
    const hit = min ? z < w : z > w
    if (hit) { w = z; steps.push(`z = ${z} ist ${min ? 'kleiner' : 'grösser'}: w = ${w}`) }
  }
  steps.push('Kein weiterer Wert ändert w.')
  return output(`a = ${list(a)}\nw = a[0]\nfor z in a:\n    if z ${min ? '<' : '>'} w:\n        w = z\nw`, w, `Die Schleife sucht den ${min ? 'kleinsten' : 'grössten'} Wert der Liste.`, steps)
}
function appendSum(): Task {
  const a = ints(4, 1, 6)
  const sq = Math.random() < 0.5
  const c = int(1, 4)
  const b = a.map((i) => (sq ? i * i : i + c))
  return output(`b = []\nfor i in ${list(a)}:\n    b.append(${sq ? 'i**2' : `i + ${c}`})\nsum(b)`, sum(b), 'Zuerst die Liste b aufschreiben, dann summieren.', [`b = ${list(b)}`, `${plus(b)} = ${sum(b)}`])
}
function slices(): Task {
  const a = ints(6, 1, 9)
  const from = int(0, 2)
  const to = int(from + 2, 6)
  const s = a.slice(from, to)
  return output(`a = ${list(a)}\nsum(a[${from}:${to}])`, sum(s), 'a[von:bis] nimmt «von» mit, «bis» nicht. Gezählt wird ab 0.', [`a[${from}:${to}] = ${list(s)}`, `${plus(s)} = ${sum(s)}`])
}

/* ---------- numpy ---------- */
function eqMean(): Task {
  const len = pick([4, 5, 8, 10])
  const a = ints(len, 0, 1)
  const b = a.map((v) => (Math.random() < 0.65 ? v : 1 - v))
  const hits = a.filter((v, i) => v === b[i]).length
  return output(`yt = np.array(${list(a)})\nyp = np.array(${list(b)})\n(yt == yp).mean()`, hits / len, 'Anteil gleicher Positionen. Das ist die Accuracy.', [`Gleich an ${hits} von ${len} Positionen`, `${hits} / ${len} = ${round(hits / len, 3)}`], { tolerance: 0.0051 })
}
function argmaxPick(): Task {
  const k = [1, 3, 5, 7, 9]
  const s = distinct(5, 50, 98).map((v) => v / 100)
  const min = Math.random() < 0.3
  const best = min ? Math.min(...s) : Math.max(...s)
  const pos = s.indexOf(best)
  return output(`k = np.array(${list(k)})\ns = np.array(${list(s)})\nk[s.${min ? 'argmin' : 'argmax'}()]`, k[pos], `${min ? 'argmin' : 'argmax'}() liefert die Position, nicht den Wert.`, [`${min ? 'Kleinster' : 'Grösster'} Wert in s: ${best}, an Position ${pos}`, `k[${pos}] = ${k[pos]}`])
}
function maskMean(): Task {
  const len = pick([4, 5])
  const a = ints(len, 1, 9)
  const t = int(2, 6)
  const m = a.map((v) => (v > t ? v : 0))
  return output(`a = np.array(${list(a)})\n((a > ${t})*a).mean()`, sum(m) / len, 'True zählt 1, False zählt 0. Geteilt wird durch alle Elemente.', [`(a > ${t})*a = ${list(m)}`, `Summe ${sum(m)}`, `${sum(m)} / ${len} = ${round(sum(m) / len, 3)}`])
}
function elementwise(): Task {
  const a = ints(4, 0, 6)
  const c = int(1, 3)
  const b = a.map((v) => v - c)
  const p = a.map((v, i) => v * b[i])
  return output(`a = np.array(${list(a)})\nb = a - ${c}\n(a*b).sum()`, sum(p), 'Position für Position rechnen.', [`b = ${list(b)}`, `a*b = ${list(p)}`, `${plus(p)} = ${sum(p)}`])
}
function matrix(): Task {
  const X = [ints(3, 1, 9), ints(3, 1, 9), ints(3, 1, 9)]
  const i = int(0, 2)
  const row = Math.random() < 0.5
  const v = row ? X[i] : X.map((r) => r[i])
  const sel = row ? `X[${i}]` : `X[:,${i}]`
  return output(`X = np.array([${X.map(list).join(',\n              ')}])\n${sel}.sum()`, sum(v), `${sel} ist ${row ? 'die Zeile' : 'die Spalte'} mit Index ${i}, also die ${['erste', 'zweite', 'dritte'][i]}.`, [`${sel} = ${list(v)}`, `${plus(v)} = ${sum(v)}`])
}

/* ---------- pandas ---------- */
function locTask(): Task {
  const names = ['temp', 'wind', 'cnt'] as const
  for (;;) {
    const rows = Array.from({ length: 5 }, () => [int(5, 30), int(5, 40), int(8, 40) * 10])
    const c = int(0, 1)
    const t = pick([10, 15, 20, 25])
    const gt = Math.random() < 0.6
    const target = pick([2, 2, 1 - c])
    const hit = rows.map((_, i) => i).filter((i) => (gt ? rows[i][c] > t : rows[i][c] < t))
    if (hit.length < 2 || hit.length > 4) continue
    const v = hit.map((i) => rows[i][target])
    const f = pick(['sum', 'mean', 'max'] as const)
    const res = f === 'sum' ? sum(v) : f === 'mean' ? sum(v) / v.length : Math.max(...v)
    const calc = f === 'sum' ? plus(v) : f === 'mean' ? `(${plus(v)}) / ${v.length}` : `grösster Wert aus ${v.join(', ')}`
    return numeric('Das ist der ganze DataFrame d. Was ist der Output?', res, 'Erst die Zeilen suchen, dann die Spalte, dann rechnen.', [`${names[c]} ${gt ? '>' : '<'} ${t} gilt für die Zeilen ${hit.join(', ')}`, `${names[target]} dort: ${v.join(', ')}`, `${calc} = ${round(res)}`], {
      code: `d.loc[d['${names[c]}'] ${gt ? '>' : '<'} ${t}, '${names[target]}'].${f}()`,
      table: { cols: ['', ...names], rows: rows.map((r, i) => [String(i), ...r.map(String)]) },
    })
  }
}
function selectTask(): Task {
  const [a, b, c] = pick([['temp', 'hum', 'cnt'], ['ratio1', 'ratio4', 'status'], ['Petal_length', 'Petal_width', 'class']])
  if (Math.random() < 0.4) {
    const right = `y = d['${c}'].values`
    const opts = shuffled([right, `y = d[${c}].values`, `y = d.values['${c}']`, `y = d['${c}']`])
    return choice(`Welche Anweisung liest die Spalte ${c} als numpy ndarray aus dem DataFrame d?`, opts, opts.indexOf(right), 'Eine Spalte: einfache Klammern, Anführungszeichen, .values am Schluss.', [], { code_options: true })
  }
  const right = `X = d[['${a}', '${b}']].values`
  const opts = shuffled([right, `X = d['${a}', '${b}'].values`, `X = d[['${a}', '${b}']]`, `X = d[[${a}, ${b}]].values`])
  return choice(`Welche Anweisung liest ${a} und ${b} als numpy ndarray aus dem DataFrame d?`, opts, opts.indexOf(right), 'Mehrere Spalten: doppelte Klammern, Anführungszeichen, .values am Schluss.', [], { code_options: true })
}
const shuffled = <T,>(a: T[]): T[] => a.map((v) => [Math.random(), v] as const).sort((x, y) => x[0] - y[0]).map((x) => x[1])

/* ---------- Grundlagen ---------- */
const KIND = ['Klassifikation', 'Regression', 'Unsupervised Learning', 'Reinforcement Learning']
const CASES: [string, number, string][] = [
  ['Vorhersagen, ob eine Mail Spam ist', 0, 'Zwei Klassen: Spam oder kein Spam.'],
  ['Die Spezies einer Blume aus den Blattlängen bestimmen', 0, 'Die Spezies ist eine Klasse.'],
  ['Vorhersagen, ob eine Firma zahlungsunfähig wird', 0, 'Ausfall ja oder nein: zwei Klassen.'],
  ['Erkennen, welche Ziffer auf einem Bild steht', 0, 'Zehn Klassen, 0 bis 9. Es wird nicht gemessen, wie gross etwas ist.'],
  ['Vorhersagen, ob ein Kunde sein Abo kündigt', 0, 'Kündigt oder kündigt nicht.'],
  ['Den Preis einer Wohnung schätzen', 1, 'Ein Preis ist eine Zahl.'],
  ['Den Umsatz von morgen vorhersagen', 1, 'Umsatz ist eine Zahl.'],
  ['Die Anzahl ausgeliehener Velos aus der Temperatur vorhersagen', 1, 'Eine Anzahl ist eine Zahl.'],
  ['Den Aktienkurs in einer Woche prognostizieren', 1, 'Ein Kurs ist eine Zahl. «Steigt oder fällt» wäre Klassifikation.'],
  ['Die Niederschlagsmenge in Litern vorhersagen', 1, 'Eine Menge ist eine Zahl.'],
  ['Kunden ohne Vorgabe in ähnliche Gruppen einteilen', 2, 'Keine bekannten Antworten, also Clustering.'],
  ['In Einkaufsdaten Muster suchen, ohne ein Label zu haben', 2, 'Kein Label heisst unsupervised.'],
  ['Nachrichtenartikel nach Ähnlichkeit gruppieren, Themen sind unbekannt', 2, 'Die Gruppen sind vorher nicht bekannt.'],
  ['Einem Computer Schach beibringen, indem er gegen sich selbst spielt', 3, 'Lernen durch Ausprobieren und Belohnung.'],
  ['Einen Roboter laufen lassen und gute Schritte belohnen', 3, 'Belohnung ist das Merkmal von Reinforcement Learning.'],
]
let lastCase = -1
function kindTask(): Task {
  let i = int(0, CASES.length - 1)
  if (i === lastCase) i = (i + 1) % CASES.length
  lastCase = i
  const [text, k, why] = CASES[i]
  return choice(`${text}. Was ist das?`, KIND, k, why)
}
function featureTask(): Task {
  const [x, y, ziel] = pick([['Fläche, Anzahl Zimmer', 'Preis', 'den Preis einer Wohnung'], ['Temperatur, Wind', 'Anzahl Velos', 'die Anzahl Velos'], ['Schulden, Umsatz', 'Ausfall', 'den Ausfall einer Firma']])
  const askY = Math.random() < 0.5
  const opts = [x, y]
  return choice(`Du willst ${ziel} vorhersagen und kennst dazu: ${x}. Was ist ${askY ? 'das Label y' : 'die Feature-Matrix X'}?`, opts, askY ? 1 : 0, 'Features X sind die Hinweise, das Label y ist die gesuchte Antwort.')
}

/* ---------- kNN ---------- */
function neighbours(): Task {
  const k = pick([1, 3, 5])
  const d = distinct(6, 5, 60).map((v) => v / 10)
  const c = d.map(() => pick(['A', 'B']))
  const order = d.map((_, i) => i).sort((x, y) => d[x] - d[y]).slice(0, k)
  const a = order.filter((i) => c[i] === 'A').length
  return choice(`Die Tabelle zeigt die Abstände eines neuen Punkts zu allen bekannten Punkten. Was prognostiziert kNN mit k = ${k}?`, ['A', 'B'], a > k / 2 ? 0 : 1, 'Nur die k kleinsten Abstände zählen, dann entscheidet die Mehrheit.',
    [`Die ${k === 1 ? 'kleinste Distanz' : `${k} kleinsten Distanzen`}: ${order.map((i) => `${d[i]} (${c[i]})`).join(', ')}`, `${a} mal A, ${k - a} mal B`], { table: { cols: ['Abstand', 'Klasse'], rows: d.map((v, i) => [String(v), c[i]]) } })
}
function distance(): Task {
  const [dx, dy, h] = pick([[3, 4, 5], [6, 8, 10], [4, 3, 5], [5, 12, 13], [8, 6, 10]])
  const [x, y] = [int(0, 5), int(0, 5)]
  const man = Math.random() < 0.5
  return numeric(`Wie gross ist die ${man ? 'Manhattan-Distanz (p = 1)' : 'euklidische Distanz (p = 2)'} zwischen (${x}, ${y}) und (${x + dx}, ${y + dy})?`, man ? dx + dy : h, man ? 'Waagrecht plus senkrecht.' : 'Wurzel aus der Summe der Quadrate.',
    [`Unterschied waagrecht ${dx}, senkrecht ${dy}`, man ? `${dx} + ${dy} = ${dx + dy}` : `√(${dx * dx} + ${dy * dy}) = √${h * h} = ${h}`])
}

/* ---------- Messen ---------- */
function accuracy(): Task {
  const m = randomCm()
  const total = sum(m.flat())
  return numeric('Berechne die Accuracy.', (m[0][0] + m[1][1]) / total, 'Diagonale durch alle.', [`Diagonale: ${m[0][0]} + ${m[1][1]} = ${m[0][0] + m[1][1]}`, `Alle: ${total}`, `${m[0][0] + m[1][1]} / ${total} = ${round((m[0][0] + m[1][1]) / total)}`], { table: cmTable(m) })
}
function counting(): Task {
  const m = randomCm()
  const [q, v, why] = pick([
    ['Wie viele Elemente gehören in Wahrheit zur Klasse 1?', [m[1][0], m[1][1]], 'In Wahrheit = Zeile.'],
    ['Für wie viele Elemente wurde Klasse 1 prognostiziert?', [m[0][1], m[1][1]], 'Prognostiziert = Spalte.'],
    ['Wie viele Prognosen waren falsch?', [m[0][1], m[1][0]], 'Falsch ist alles neben der Diagonale.'],
    ['Wie viele Elemente gehören in Wahrheit zur Klasse 0?', [m[0][0], m[0][1]], 'In Wahrheit = Zeile.'],
  ] as [string, number[], string][])
  return numeric(q, sum(v), why, [`${plus(v)} = ${sum(v)}`], { table: cmTable(m) })
}
function splitDim(): Task {
  const rows = pick([50, 100, 150, 200, 400, 1000])
  const f = int(1, 5)
  const t = pick([0.1, 0.2, 0.3, 0.4])
  const test = Math.round(rows * t)
  const train = Math.random() < 0.6
  return numeric(`X hat ${rows} Zeilen und ${f} ${f === 1 ? 'Spalte' : 'Spalten'}. Wie viele Zeilen hat ${train ? 'X_t (Training)' : 'X_v (Test)'}?`, train ? rows - test : test, 'test_size ist der Anteil im Testset. Der Rest geht ins Training.', [`Test: ${t} · ${rows} = ${test}`, `Training: ${rows} - ${test} = ${rows - test}`], { code: `X_t, X_v, y_t, y_v = train_test_split(\n    X, y, test_size = ${t})` })
}

/* ---------- Tuning ---------- */
function tuning(): Task {
  const kind = pick(['knn', 'tree', 'poly'] as const)
  const names = kind === 'knn' ? ['k = 1', 'k = 9', 'k = 25', 'k = 75', 'k = 151'] : kind === 'tree' ? ['Tiefe 1', 'Tiefe 3', 'Tiefe 6', 'Tiefe 10', 'Tiefe 20'] : ['p = 1', 'p = 2', 'p = 3', 'p = 6', 'p = 10']
  // index 0 = simplest model
  const ins = [int(60, 66), int(72, 76), int(80, 84), int(87, 91), int(95, 99)]
  const best = int(1, 3)
  const peak = ins[best] - int(2, 4)
  const outs = ins.map((v, i) => (i === best ? peak : i < best ? Math.min(v - int(1, 2), peak - 2) : peak - (i - best) * int(4, 6)))
  let rows = ins.map((v, i) => [v, outs[i]])
  let simplest = 0
  let complex = 4
  let bestRow = best
  if (kind === 'knn') { rows = rows.reverse(); simplest = 4; complex = 0; bestRow = 4 - best }
  const table: TableData = { cols: ['Modell', 'In-Sample', 'Out-of-Sample'], rows: rows.map((r, i) => [names[i], (r[0] / 100).toFixed(2), (r[1] / 100).toFixed(2)]) }
  const [q, a, why] = pick([
    ['Welches Modell wählst du?', bestRow, 'Das mit dem höchsten Out-of-Sample-Score.'],
    ['Welches Modell zeigt das grösste Overfitting?', complex, 'Das mit der grössten Lücke zwischen in-sample und out-of-sample.'],
    ['Welches Modell zeigt den grössten Bias?', simplest, 'Das einfachste Modell. Es ist schon auf den Trainingsdaten schwach.'],
    ['Welches Modell zeigt die grösste Varianz?', complex, 'Das komplexeste Modell mit der grössten Lücke.'],
  ] as [string, number, string][])
  const gap = rows.map((r) => r[0] - r[1])
  return choice(q, names, a, why, [kind === 'knn' ? 'Bei kNN gilt: kleines k = komplex.' : kind === 'tree' ? 'Tiefer Baum = komplex.' : 'Mehr Potenzen = komplex.', `In-Sample minus Out-of-Sample: ${names.map((m, i) => `${m}: ${(gap[i] / 100).toFixed(2)}`).join(', ')}`], { table })
}

/* ---------- Cross-Validation ---------- */
function cvMean(): Task {
  const k = pick([4, 5])
  const test = distinct(k, 70, 90).map((v) => v / 100)
  const train = distinct(k, 88, 99).map((v) => v / 100)
  const ins = Math.random() < 0.4
  const v = ins ? train : test
  return numeric(`Wie gross ist der ${k}-fach cross-validierte ${ins ? 'In-Sample' : 'Out-of-Sample'} Score?`, round(sum(v) / k, 4), `${ins ? 'In-sample = train_score' : 'Out-of-sample = test_score'}, dann der Mittelwert.`, [`(${v.join(' + ')}) / ${k}`, `${round(sum(v), 2)} / ${k} = ${round(sum(v) / k, 3)}`], { code: `{'test_score':  array(${list(test)}),\n 'train_score': array(${list(train)})}` })
}
function cvCount(): Task {
  const cv = pick([3, 4, 5, 10])
  if (Math.random() < 0.5) {
    const rows = cv * pick([20, 30, 50, 60])
    const tr = Math.random() < 0.5
    return numeric(`${rows} Zeilen, cv = ${cv}. Wie viele Zeilen sind pro Run im ${tr ? 'Training' : 'Validationset'}?`, tr ? rows - rows / cv : rows / cv, `${cv} gleich grosse Teile, einer davon ist jeweils zum Messen da.`, [`Ein Teil: ${rows} / ${cv} = ${rows / cv}`, `Training: ${rows} - ${rows / cv} = ${rows - rows / cv}`])
  }
  const ks = [1, 3, 5, 7, 9, 11, 13].slice(0, int(3, 7))
  return numeric('Wie viele Modelle werden insgesamt trainiert?', ks.length * cv, 'Anzahl ausprobierte Werte mal Anzahl Runs.', [`${ks.length} Werte für k`, `${ks.length} · ${cv} = ${ks.length * cv}`], { code: `for k in ${list(ks)}:\n    model = KNeighborsClassifier(n_neighbors = k)\n    s = cross_validate(model, X, y, cv = ${cv})` })
}

/* ---------- Logistische Regression ---------- */
function rates(): Task {
  const m = randomCm()
  const tpr = Math.random() < 0.5
  const row = tpr ? m[1] : m[0]
  const total = sum(row)
  return numeric(`Berechne die ${tpr ? 'True Positive Rate' : 'False Positive Rate'}.`, row[1] / total, tpr ? 'Zeile der wahren 1: Anteil, der erkannt wurde.' : 'Zeile der wahren 0: Anteil, der fälschlich als 1 gilt.', [`Zeile wahr ${tpr ? 1 : 0}: ${row[0]} + ${row[1]} = ${total}`, `${row[1]} / ${total} = ${round(row[1] / total)}`], { table: cmTable(m) })
}
function thresholdTask(): Task {
  const p = distinct(8, 4, 96).map((v) => v / 100)
  const t = pick([0.3, 0.5, 0.7])
  const y = p.map((v) => (Math.random() < v ? 1 : 0))
  const hit = p.filter((v) => v > t).length
  if (Math.random() < 0.5 || !y.includes(1)) return numeric('Wie viele Firmen werden als 1 (Ausfall) eingestuft?', hit, `Gezählt wird jede Wahrscheinlichkeit über ${t}.`, [`Über ${t}: ${p.filter((v) => v > t).join(', ') || 'keine'}`, `Das sind ${hit}`], { code: `p = np.array(${list(p)})\ny_pred = (p > ${t})*1` })
  const pos = p.filter((_, i) => y[i] === 1)
  const tp = pos.filter((v) => v > t).length
  return numeric(`Wie gross ist die True Positive Rate bei Threshold ${t}?`, tp / pos.length, 'Nur die Firmen mit wahrem Label 1 zählen.', [`Wahres Label 1: ${pos.length} Firmen mit p = ${pos.join(', ')}`, `Davon über ${t}: ${tp}`, `${tp} / ${pos.length} = ${round(tp / pos.length)}`], { table: { cols: ['Wahrscheinlichkeit', 'wahr'], rows: p.map((v, i) => [String(v), String(y[i])]) } })
}

/* ---------- Entscheidungsbaum ---------- */
export const entropy = (p: number) => (p <= 0 || p >= 1 ? 0 : -p * Math.log2(p) - (1 - p) * Math.log2(1 - p))
function entropyTask(): Task {
  const total = pick([4, 5, 8, 10])
  const ones = int(0, total)
  const p = ones / total
  const e = entropy(p)
  const steps = p === 0 || p === 1 ? ['Nur eine Klasse im Blatt: völlig rein, Entropie 0'] : p === 0.5 ? ['Halb-halb: maximale Unordnung, Entropie 1'] : [`p = ${ones} / ${total} = ${p}`, `-${p} · log2(${p}) = ${round(-p * Math.log2(p), 3)}`, `-${round(1 - p, 3)} · log2(${round(1 - p, 3)}) = ${round(-(1 - p) * Math.log2(1 - p), 3)}`, `Zusammen: ${round(e, 3)}`]
  return numeric(`Ein Blatt enthält ${total - ones} mal Klasse 0 und ${ones} mal Klasse 1. Wie gross ist die Entropie?`, round(e, 4), 'E = -p · log2(p) - (1-p) · log2(1-p). log2(x) = ln(x) / ln(2).', steps)
}
function leafTask(): Task {
  const v = Array.from({ length: 3 }, () => distinct(2, 1, 60))
  const e = v.map(([a, b]) => entropy(b / (a + b)))
  const ask = pick(['vote', 'pure'] as const)
  if (ask === 'vote') {
    const [a, b] = v[0]
    return choice(`Ein Punkt landet im Blatt mit value = [${a}, ${b}]. Welche Klasse wird vorhergesagt?`, ['Klasse 0', 'Klasse 1'], b > a ? 1 : 0, 'value zählt die Trainingselemente der Klasse 0 und der Klasse 1. Die Mehrheit gewinnt.', [`${a} mal Klasse 0, ${b} mal Klasse 1`])
  }
  const best = e.indexOf(Math.min(...e))
  if (e.filter((x) => Math.abs(x - e[best]) < 0.05).length > 1) return leafTask()
  return choice('Welches Blatt hat die kleinste Entropie?', v.map(([a, b]) => `value = [${a}, ${b}]`), best, 'Am reinsten ist das Blatt, in dem eine Klasse am stärksten überwiegt.', v.map(([a, b]) => `[${a}, ${b}]: grössere Klasse ${Math.round((Math.max(a, b) / (a + b)) * 100)} %`), { code_options: true })
}
function gainTask(): Task {
  const [l, r] = [int(2, 6), int(2, 6)]
  const before = pick([0.9, 0.95, 1])
  const el = pick([0, 0.3, 0.5])
  const er = pick([0, 0.4, 0.6])
  const after = (l * el + r * er) / (l + r)
  return numeric(`Entropie vor dem Split: ${before}. Links ${l} Elemente mit Entropie ${el}, rechts ${r} Elemente mit Entropie ${er}. Wie gross ist der Information Gain?`, round(before - after, 4), 'Vorher minus gewichteter Durchschnitt nachher.', [`Nachher: ${l}/${l + r} · ${el} + ${r}/${l + r} · ${er} = ${round(after, 3)}`, `${before} - ${round(after, 3)} = ${round(before - after, 3)}`])
}

/* ---------- Regression ---------- */
function errorTask(): Task {
  const y = ints(4, 5, 30)
  const e = ints(4, -4, 4)
  const p = y.map((v, i) => v + e[i])
  const kind = pick(['MSE', 'MAE', 'RMSE'] as const)
  const sq = e.map((v) => v * v)
  const mse = sum(sq) / 4
  const mae = sum(e.map(Math.abs)) / 4
  const code = kind === 'MAE' ? 'abs(yp - yt).mean()' : kind === 'MSE' ? '((yp - yt)**2).mean()' : '(((yp - yt)**2).mean())**0.5'
  const steps = [`Fehler: ${e.join(', ')}`, kind === 'MAE' ? `Beträge: ${e.map(Math.abs).join(', ')}, Summe ${sum(e.map(Math.abs))}` : `Quadriert: ${sq.join(', ')}, Summe ${sum(sq)}`, kind === 'MAE' ? `${sum(e.map(Math.abs))} / 4 = ${mae}` : `${sum(sq)} / 4 = ${mse}`]
  if (kind === 'RMSE') steps.push(`√${mse} = ${round(Math.sqrt(mse))}`)
  return output(`yt = np.array(${list(y)})\nyp = np.array(${list(p)})\n${code}`, kind === 'MSE' ? mse : kind === 'MAE' ? mae : round(Math.sqrt(mse), 4), `Das ist der ${kind}.`, steps)
}
function predictTask(): Task {
  const b0 = int(-5, 20)
  const b1 = int(-4, 6) || 2
  const x = int(2, 12)
  return numeric(`Ein trainiertes Modell hat β₀ = ${b0} und β₁ = ${b1}. Was prognostiziert es für x = ${x}?`, b0 + b1 * x, 'Prognose = β₀ + β₁ · x', [`${b0} + ${b1 < 0 ? `(${b1})` : b1} · ${x} = ${b0 + b1 * x}`])
}
function r2Task(): Task {
  const v = pick([10, 20, 40, 50])
  const m = pick([0.1, 0.2, 0.3, 0.5, 0.6]) * v
  return numeric(`Der MSE ist ${round(m)}, die Varianz von y ist ${v}. Wie gross ist R²?`, round(1 - m / v, 4), 'R² = 1 - MSE / Var(y)', [`${round(m)} / ${v} = ${round(m / v)}`, `1 - ${round(m / v)} = ${round(1 - m / v)}`])
}

export const DRILLS: Record<string, (() => Task)[]> = {
  python: [loopIf, loopRange, loopMax, appendSum, slices, loopIf],
  numpy: [eqMean, argmaxPick, maskMean, elementwise, matrix],
  pandas: [locTask, locTask, selectTask],
  grundlagen: [kindTask, kindTask, kindTask, featureTask],
  knn: [neighbours, distance, neighbours],
  messen: [accuracy, counting, splitDim],
  tuning: [tuning],
  cv: [cvMean, cvCount],
  logreg: [rates, thresholdTask],
  baum: [entropyTask, leafTask, gainTask],
  regression: [errorTask, predictTask, r2Task],
}

/** Next random task of a station, avoiding the same kind twice in a row where possible. */
export function nextTask(station: string, last?: number): { task: Task; kind: number } {
  const gens = DRILLS[station]
  let kind = int(0, gens.length - 1)
  if (kind === last && gens.length > 1) kind = (kind + 1) % gens.length
  return { task: gens[kind](), kind }
}
