import { createHash } from 'crypto'
import { promises as fs } from 'fs'
import { dirname } from 'path'

/**
 * De onde vêm as versões. Fixo aqui: nem a tela nem a resposta do GitHub conseguem trocar o endereço.
 * O versao.json vai junto em cada versão. Ler ele, e não a API do GitHub, evita o limite de 60 consultas por hora.
 */
const FILES = 'https://github.com/BryanLaquimam/Codex-Arcano/releases'
const MAX = 600 * 1024 * 1024
const STALL = 30_000

export interface Update { version: string; url: string; size: number; sha256: string }

const parts = (v: string): number[] | null => /^v?(\d+)\.(\d+)\.(\d+)$/.exec(v)?.slice(1).map(Number) ?? null
export function newer(a: string, b: string): boolean {
  const x = parts(a), y = parts(b)
  if (!x || !y) return false
  const i = x.findIndex((n, k) => n !== y[k])
  return i >= 0 && x[i] > y[i]
}

/** Pergunta ao GitHub qual é a última versão. Só acontece quando a pessoa clica. */
export async function look(current: string, file: string, get: typeof fetch): Promise<Update | null> {
  const r = await get(`${FILES}/latest/download/versao.json`, { cache: 'no-store', signal: AbortSignal.timeout(15_000) }).catch(() => { throw new Error('Não consegui falar com o GitHub. Confira a internet e tente de novo') })
  if (r.status === 403 || r.status === 429) throw new Error('O GitHub pediu para esperar um pouco. Tente de novo mais tarde')
  const bad = new Error('A versão nova está incompleta no GitHub. Tente de novo mais tarde')
  if (r.status === 404) throw bad
  if (!r.ok) throw new Error(`O GitHub respondeu com erro ${r.status}`)
  const d = (await r.json().catch(() => null)) as { version?: unknown; files?: Record<string, { size?: unknown; sha256?: unknown }> } | null
  const version = String(d?.version)
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw bad
  if (!newer(version, current)) return null
  const a = d?.files?.[file]
  if (!a || typeof a.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(a.sha256) || typeof a.size !== 'number' || a.size <= 0 || a.size > MAX) throw bad
  return { version, url: `${FILES}/download/v${version}/${file}`, size: a.size, sha256: a.sha256 }
}

/** Baixa para um arquivo à parte e só entrega se tamanho e conteúdo baterem com o que o GitHub publicou. */
export async function download(u: Update, to: string, progress: (percent: number) => void, get: typeof fetch): Promise<void> {
  const part = `${to}.parte`
  const stop = new AbortController()
  let timer = setTimeout(() => stop.abort(), STALL)
  let out: fs.FileHandle | undefined
  try {
    await fs.mkdir(dirname(to), { recursive: true })
    out = await fs.open(part, 'w', 0o700)
    const r = await get(u.url, { signal: stop.signal })
    if (!r.ok || !r.body) throw new Error()
    const hash = createHash('sha256')
    const from = r.body.getReader()
    let got = 0, shown = -1
    for (;;) {
      const { done, value } = await from.read()
      if (done) break
      clearTimeout(timer)
      timer = setTimeout(() => stop.abort(), STALL)
      got += value.length
      if (got > u.size) { stop.abort(); break }
      hash.update(value)
      await out.writeFile(value)
      const now = Math.floor((got / u.size) * 100)
      if (now !== shown) progress((shown = now))
    }
    if (got !== u.size || hash.digest('hex') !== u.sha256) throw new Error()
    await out.close()
    out = undefined
    await fs.rename(part, to)
  } catch (e) {
    await out?.close().catch(() => {})
    await fs.rm(part, { force: true }).catch(() => {})
    const code = (e as NodeJS.ErrnoException).code
    if (code === 'ENOSPC') throw new Error('Não tem espaço no disco para baixar a versão nova')
    if (code === 'EACCES' || code === 'EPERM' || code === 'EROFS') throw new Error('Não posso gravar nessa pasta. Baixe a versão nova pelo GitHub')
    throw new Error('O download não chegou inteiro, e nada foi mudado. Tente de novo')
  } finally { clearTimeout(timer) }
}
