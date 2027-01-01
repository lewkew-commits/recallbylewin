import { useEffect, useRef } from 'react'
import { EditorState, StateEffect, StateField } from '@codemirror/state'
import { Decoration, EditorView, highlightActiveLine, keymap, lineNumbers, type DecorationSet } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, indentLess, indentMore } from '@codemirror/commands'
import { bracketMatching, HighlightStyle, indentUnit, syntaxHighlighting } from '@codemirror/language'
import { python } from '@codemirror/lang-python'
import { tags as t } from '@lezer/highlight'

const colors = HighlightStyle.define([
  { tag: t.comment, color: 'var(--ash)' },
  { tag: [t.keyword, t.controlKeyword, t.operatorKeyword], color: 'var(--signal)' },
  { tag: [t.string, t.number, t.bool], color: '#9ad7ff' },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: '#ffd28a' },
])

const theme = EditorView.theme(
  {
    '&': { fontSize: '16px', backgroundColor: 'transparent' },
    '&.cm-focused': { outline: 'none' },
    '.cm-scroller': { fontFamily: 'var(--mono)', lineHeight: '1.6' },
    '.cm-content': { padding: '12px 0', caretColor: 'var(--signal)' },
    '.cm-cursor': { borderLeftColor: 'var(--signal)', borderLeftWidth: '2px' },
    '.cm-gutters': { backgroundColor: 'transparent', border: 'none', color: '#6f6f6a' },
    '.cm-lineNumbers .cm-gutterElement': { padding: '0 10px 0 12px', minWidth: '28px' },
    '.cm-activeLine': { backgroundColor: 'transparent' },
    '&.cm-focused .cm-activeLine': { backgroundColor: 'rgba(255,255,255,0.04)' },
    '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, ::selection': { backgroundColor: '#3a4416' },
    '&.cm-focused .cm-matchingBracket': { backgroundColor: '#3a4416', color: 'inherit' },
    '.cm-wrong': { backgroundColor: 'rgba(255,90,54,0.18)' },
  },
  { dark: true },
)

const markLine = StateEffect.define<number | null>()
const wrongLine = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(deco, tr) {
    for (const e of tr.effects) {
      if (!e.is(markLine)) continue
      const ok = e.value !== null && e.value >= 1 && e.value <= tr.state.doc.lines
      return ok ? Decoration.set([Decoration.line({ class: 'cm-wrong' }).range(tr.state.doc.line(e.value!).from)]) : Decoration.none
    }
    return tr.docChanged ? Decoration.none : deco
  },
  provide: (f) => EditorView.decorations.from(f),
})

const KEYS = [':', '=', '(', ')', '[', ']', "'", ',', '.', '_', '*', '<', '>', '#']

export function CodeEditor({ value, onChange, onRun, errorLine = null, label }: { value: string; onChange: (v: string) => void; onRun: () => void; errorLine?: number | null; label: string }) {
  const host = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView | null>(null)
  const cb = useRef({ onChange, onRun })
  useEffect(() => { cb.current = { onChange, onRun } })

  useEffect(() => {
    const run = () => { cb.current.onRun(); return true }
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(), history(), highlightActiveLine(), bracketMatching(), indentUnit.of('    '), EditorState.tabSize.of(4),
          python(), syntaxHighlighting(colors), theme, wrongLine, EditorView.lineWrapping,
          keymap.of([
            { key: 'Shift-Enter', run }, { key: 'Mod-Enter', run },
            { key: 'Tab', run: (ed) => { if (ed.state.selection.main.empty) ed.dispatch(ed.state.replaceSelection('    ')); else indentMore(ed); return true }, shift: indentLess },
            ...defaultKeymap, ...historyKeymap,
          ]),
          EditorView.contentAttributes.of({ 'aria-label': label, autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' }),
          EditorView.updateListener.of((u) => { if (u.docChanged) cb.current.onChange(u.state.doc.toString()) }),
        ],
      }),
    })
    view.current = v
    return () => v.destroy()
    // the editor owns its text, later changes from outside are applied below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const v = view.current
    if (v && v.state.doc.toString() !== value) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } })
  }, [value])

  useEffect(() => { view.current?.dispatch({ effects: markLine.of(errorLine) }) }, [errorLine])

  const type = (s: string) => {
    const v = view.current
    if (!v) return
    v.dispatch(v.state.replaceSelection(s), { scrollIntoView: true })
    v.focus()
  }

  return (
    <div className="editor">
      <div ref={host} />
      <div className="keys" role="group" aria-label="Zeichen einfügen">
        <button onPointerDown={(e) => e.preventDefault()} onClick={() => type('    ')}>Einrücken</button>
        {KEYS.map((k) => <button key={k} className="mono" onPointerDown={(e) => e.preventDefault()} onClick={() => type(k)}>{k}</button>)}
      </div>
    </div>
  )
}
