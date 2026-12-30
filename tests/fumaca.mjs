// Teste no programa pronto: abre de verdade, cria um mundo e confere no disco.
// Uso: node tests/fumaca.mjs <programa> <pasta esperada dos mundos> [mais opções do programa]
import { spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const [exe, folder, ...extra] = process.argv.slice(2)
// Fora do GitHub, nunca escreve na pasta de mundos de quem está testando
const env = process.env.CI ? process.env : { ...process.env, CODEX_MUNDOS: folder }
const app = spawn(exe, ['--remote-debugging-port=9377', ...extra], { env, stdio: ['ignore', 'pipe', 'pipe'] })
let out = ''
for (const s of [app.stdout, app.stderr]) s.on('data', (d) => (out += d))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const fail = (why) => { console.error(`FALHOU: ${why}\n${out.slice(-3000)}`); app.kill(); process.exit(1) }

let page
for (let i = 0; i < 60 && !page; i++) {
  await wait(500)
  try { page = (await (await fetch('http://127.0.0.1:9377/json')).json()).find((x) => x.type === 'page') } catch { /* ainda abrindo */ }
}
if (!page) fail('a janela não abriu')
const ws = new WebSocket(page.webSocketDebuggerUrl)
await new Promise((r) => (ws.onopen = r))
let n = 0
const run = (expression) => new Promise((resolve) => {
  const id = ++n
  ws.addEventListener('message', (m) => { const d = JSON.parse(m.data); if (d.id === id) resolve(d.result) })
  ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }))
})
await wait(1500)
const text = (await run('document.body.innerText')).result.value
if (!text.includes('Codex Arcano')) fail(`tela inesperada: ${text}`)
const made = await run("api.createWorld({ name: 'Teste', tagline: '', system: '', theme: 'livro', color: '#d9a441' }).then((w) => w.id)")
if (made.exceptionDetails) fail(made.exceptionDetails.exception?.description)
const file = join(folder, made.result.value, 'mundo.json')
if (!existsSync(file) || JSON.parse(readFileSync(file, 'utf8')).name !== 'Teste') fail(`não achei ${file}`)
const out2 = await run("api.openWorld('../').then(() => 'passou', () => 'barrado')")
if (out2.result.value !== 'barrado') fail('a trava de caminho não segurou')
// Passa por todas as telas do menu: nenhuma pode abrir vazia
await run('location.reload()')
await wait(1500)
const telas = await run(`(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const pronto = async (f) => { for (let i = 0; i < 40; i++) { const x = f(); if (x) return x; await wait(100) } }
  const porta = await pronto(() => [...document.querySelectorAll('.porta')].find((b) => b.textContent.includes('Teste')))
  if (!porta) return ['o mundo criado não apareceu']
  porta.click(); if (!(await pronto(() => document.querySelector('.nav .grupo')))) return ['o mundo não abriu']
  const ruins = []; let n = 0
  for (const g of document.querySelectorAll('.nav .grupo')) for (const b of g.querySelectorAll('.linhamenu > button:first-child')) {
    b.click(); n++; const nome = b.textContent
    if (!(await pronto(() => document.querySelector('.main h1')?.checkVisibility({ opacityProperty: true, visibilityProperty: true })))) ruins.push(nome)
  }
  return n < 10 ? ['só achei ' + n + ' telas no menu'] : ruins
})()`)
if (telas.exceptionDetails) fail(telas.exceptionDetails.exception?.description)
if (telas.result.value.length) fail(`telas vazias: ${telas.result.value.join(', ')}`)
console.log(`ok: abriu, criou o mundo em ${file} barrou caminho de fora e mostrou todas as telas`)
const closed = new Promise((r) => app.on('exit', r))
ws.send(JSON.stringify({ id: ++n, method: 'Browser.close' }))
await Promise.race([closed, wait(8000)])
app.kill()
process.exit(0)
