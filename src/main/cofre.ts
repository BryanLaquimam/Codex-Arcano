import { existsSync, promises as fs } from 'fs'

/** Quem cifra é o sistema (no Windows, a conta de quem usa). Injetado para poder testar. */
export interface Cipher { ready: () => boolean; lock: (s: string) => Buffer; open: (b: Buffer) => string }

/** Chaves de API: cifradas no PC de cada pessoa. A tela pode guardar e apagar, nunca ler de volta. */
export class Cofre {
  constructor(private file: string, private cipher: Cipher) {}
  private async all(): Promise<Record<string, string>> {
    return existsSync(this.file) ? JSON.parse(await fs.readFile(this.file, 'utf8')) : {}
  }
  async set(service: string, key: string): Promise<void> {
    const d = await this.all()
    if (!key) delete d[service]
    else {
      if (!this.cipher.ready()) throw new Error('Este PC não oferece um lugar seguro para guardar a chave')
      d[service] = this.cipher.lock(key).toString('base64')
    }
    await fs.writeFile(this.file, JSON.stringify(d), { encoding: 'utf8', mode: 0o600 })
  }
  async has(service: string): Promise<boolean> { return Object.hasOwn(await this.all(), service) }
  async get(service: string): Promise<string | undefined> {
    const d = await this.all()
    return Object.hasOwn(d, service) ? this.cipher.open(Buffer.from(d[service], 'base64')) : undefined
  }
}

export interface Service { id: string; host: string; keyHeader?: string }
const MAX = 5 * 1024 * 1024

/**
 * Única porta de saída para APIs. O endereço é fixo no cadastro do serviço: um pedido não consegue
 * levar a chave para outro site, nem seguindo redirecionamento.
 */
export async function ask(s: Service, path: string, key?: string, get: typeof fetch = fetch): Promise<unknown> {
  const url = new URL(path, `https://${s.host}`)
  if (url.protocol !== 'https:' || url.host !== s.host || url.username || url.password) throw new Error('Endereço recusado')
  const r = await get(url, { redirect: 'error', signal: AbortSignal.timeout(15_000), headers: { accept: 'application/json', ...(s.keyHeader && key ? { [s.keyHeader]: key } : {}) } }).catch(() => { throw new Error(`Não consegui falar com ${s.host}`) })
  if (!r.ok) throw new Error(`${s.host} respondeu com erro ${r.status}`)
  if (Number(r.headers.get('content-length') ?? 0) > MAX) throw new Error('Resposta grande demais')
  const text = await r.text()
  if (text.length > MAX) throw new Error('Resposta grande demais')
  return JSON.parse(text)
}
