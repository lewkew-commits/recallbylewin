// Encrypts content/<name>.json into src/content/<name>.enc.json (AES-256-GCM) for questions, ML lessons and coding exercises.
// `npm run content ml-code` encrypts only that file.
// The key (CONTENT_KEY, base64, 32 bytes) lives in Vercel env and in Supabase (app_secrets),
// so the published bundle holds only ciphertext and invited users decrypt after login.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { webcrypto as crypto } from 'node:crypto'

function envKey() {
  if (process.env.CONTENT_KEY) return process.env.CONTENT_KEY
  if (existsSync('.env.local')) {
    const m = readFileSync('.env.local', 'utf8').match(/^CONTENT_KEY=(.+)$/m)
    if (m) return m[1].trim()
  }
  throw new Error('CONTENT_KEY missing (set it in .env.local or the build environment)')
}

const raw = Buffer.from(envKey(), 'base64')
if (raw.length !== 32) throw new Error('CONTENT_KEY must be 32 bytes, base64')
const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt'])
for (const name of process.argv.length > 2 ? process.argv.slice(2) : ['questions', 'ml-lessons', 'ml-code']) {
  // JSON.parse validates, stringify drops the indentation
  const plain = Buffer.from(JSON.stringify(JSON.parse(readFileSync(`content/${name}.json`, 'utf8'))))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain))
  writeFileSync(
    `src/content/${name}.enc.json`,
    JSON.stringify({ v: 1, iv: Buffer.from(iv).toString('base64'), data: Buffer.from(data).toString('base64') }),
  )
  console.log(`encrypted ${plain.length} bytes of ${name}`)
}
