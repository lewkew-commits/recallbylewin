/// <reference lib="webworker" />
// Runs Python (Pyodide) away from the page, so a long calculation never freezes the app.
import runner from '../python/runner.py?raw'

interface Py {
  FS: { writeFile(path: string, data: string): void }
  loadPackage(names: string | string[], o?: object): Promise<unknown>
  loadPackagesFromImports(code: string, o?: object): Promise<unknown>
  pyimport(name: string): { run_json(code: string, setup: string, checks: string, trace: boolean): string }
}

const post = (m: object) => self.postMessage(m)
let py: Py | null = null
let mod: ReturnType<Py['pyimport']> | null = null
let seaborn = ''
let seabornLoaded = false

async function init(base: string, seabornUrl: string, files: Record<string, string>) {
  const { loadPyodide } = (await import(/* @vite-ignore */ `${base}pyodide.mjs`)) as { loadPyodide(o: object): Promise<Py> }
  py = await loadPyodide({ indexURL: base })
  seaborn = seabornUrl
  for (const [name, text] of Object.entries(files)) py.FS.writeFile(name, text)
  py.FS.writeFile('recall_runner.py', runner)
  mod = py.pyimport('recall_runner')
}

async function packages(code: string) {
  const quiet = { messageCallback: () => {}, errorCallback: () => {} }
  await py!.loadPackagesFromImports(code, quiet)
  if (/\bseaborn\b/.test(code) && !seabornLoaded) {
    await py!.loadPackage(['pandas', 'matplotlib'], quiet)
    await py!.loadPackage(seaborn, quiet)
    seabornLoaded = true
  }
}

let chain: Promise<void> = Promise.resolve()
self.onmessage = ({ data: m }) => {
  chain = chain.then(async () => {
    try {
      if (m.t === 'init') await init(m.base, m.seaborn, m.files)
      if (m.t === 'init' || m.t === 'prepare') {
        await packages(m.code)
        post({ t: 'ready', id: m.id })
      }
      if (m.t === 'run') {
        await packages(`${m.setup}\n${m.code}`)
        post({ t: 'start', id: m.id })
        post({ t: 'result', id: m.id, result: JSON.parse(mod!.run_json(m.code, m.setup, JSON.stringify(m.checks), true)) })
      }
    } catch (e) {
      post({ t: 'fail', id: m.id, message: String(e) })
    }
  })
}
