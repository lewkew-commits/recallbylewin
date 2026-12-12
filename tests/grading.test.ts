import { readFileSync } from 'node:fs'
import { QUESTIONS, setQuestions, type Question } from '../src/content'
import { grade, type Response } from '../src/lib/grading'

setQuestions(JSON.parse(readFileSync(new URL('../content/questions.json', import.meta.url), 'utf8')) as Question[])

function correct(q: (typeof QUESTIONS)[number]): Response {
  switch (q.type) {
    case 'kprim': return { kind: 'kprim', values: q.statements!.map((s) => s.correct) }
    case 'truefalse': return { kind: 'bool', value: Boolean(q.answer) }
    case 'numeric': return { kind: 'text', value: String(q.answer) }
    case 'code_output': return q.options ? { kind: 'choice', index: q.answer as number } : { kind: 'text', value: q.accept?.[0] ?? String(q.answer) }
    case 'open': return { kind: 'self', score: 1 }
    default: return { kind: 'choice', index: q.answer as number }
  }
}
let fail = 0
for (const q of QUESTIONS) {
  const r = grade(q, correct(q))
  if (!r.correct) { fail++; console.log('FAIL correct answer not accepted', q.id) }
  if (q.type === 'kprim') {
    const v = q.statements!.map((s) => s.correct); v[0] = !v[0]
    const g = grade(q, { kind: 'kprim', values: v })
    if (g.points !== 1) { fail++; console.log('FAIL kprim 3/4', q.id, g.points) }
  }
}
const ml = QUESTIONS.find((q) => q.id === 'ml-hs25-1b')!
for (const v of ['2', '2.0', ' 2.0 ', 'np.float64(2.0)']) if (!grade(ml, { kind: 'text', value: v }).correct) { fail++; console.log('FAIL accept', v) }
if (grade(ml, { kind: 'text', value: '3' }).correct) { fail++; console.log('FAIL wrong accepted') }
console.log(`${QUESTIONS.length} questions checked, ${fail} failures`)
process.exit(fail ? 1 : 0)
