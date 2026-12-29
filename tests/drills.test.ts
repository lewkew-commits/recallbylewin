import { writeFileSync } from 'node:fs'
import { DRILLS } from '../src/lib/drills'
import { grade } from '../src/lib/grading'

// Every generator: many random tasks, each well-formed and solvable with its own answer.
const RUNS = 300
let fail = 0
const bad = (why: string, q: unknown) => { if (fail++ < 10) console.log('FAIL', why, JSON.stringify(q)) }
const all: unknown[] = []
for (const [station, gens] of Object.entries(DRILLS)) {
  gens.forEach((g, gi) => {
    for (let i = 0; i < RUNS; i++) {
      const q = g()
      if (i < 40) all.push({ station, gi, ...q })
      if (/NaN|undefined|Infinity|null|\[object/.test(JSON.stringify(q))) bad('broken text', q)
      if (q.options) {
        if (new Set(q.options).size !== q.options.length) bad('duplicate options', q)
        if (!grade(q, { kind: 'choice', index: q.answer as number }).correct) bad('answer rejected', q)
        if (grade(q, { kind: 'choice', index: ((q.answer as number) + 1) % q.options.length }).correct) bad('wrong accepted', q)
      } else if (q.type === 'kprim') {
        if (!grade(q, { kind: 'kprim', values: q.statements!.map((s) => s.correct) }).correct) bad('kprim', q)
      } else if (q.type === 'truefalse') {
        if (!grade(q, { kind: 'bool', value: Boolean(q.answer) }).correct) bad('bool', q)
      } else {
        if (!grade(q, { kind: 'text', value: q.accept?.[0] ?? String(q.answer) }).correct) bad('answer rejected', q)
        if (grade(q, { kind: 'text', value: '98765' }).correct) bad('wrong accepted', q)
      }
    }
  })
}
if (process.env.DUMP) writeFileSync(process.env.DUMP, JSON.stringify(all))
console.log(`${Object.values(DRILLS).flat().length} task generators × ${RUNS}, ${fail} failures`)
process.exit(fail ? 1 : 0)
