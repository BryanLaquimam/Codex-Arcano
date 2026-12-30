import { createHash, randomBytes, randomInt, timingSafeEqual } from 'crypto'
import { existsSync, promises as fs, readFileSync } from 'fs'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'http'
import type { MapasFoundry } from '@shared/cena'

/**
 * Conexão com o Foundry: só existe quando a pessoa liga, só escuta neste computador e só entrega leitura.
 * Quem pede precisa ter digitado o código que apareceu no aplicativo. Nada aqui grava no mundo.
 */
export const PORTAS = [30778, 30779, 30780]
const VALE = 5 * 60_000
const TENTATIVAS = 5
export interface Fonte {
  /** O mundo aberto na tela, já gravado. Sem mundo aberto, nada sai. */
  mapas: () => Promise<{ mundo: string; arquivo: MapasFoundry; imagens: string[] } | null>
  /** O calendário, as fichas e os itens. As imagens são só as dos itens que estão no texto. */
  extras: () => Promise<{ mundo: string; texto: string; imagens: string[] } | null>
  imagem: (mundo: string, nome: string) => string
}
export interface Estado { ligada: boolean; porta?: number; pareados: number; codigo?: string; vence?: number }
interface Guardado { ligada: boolean; chaves: { hash: string; origem: string }[] }
const soma = (t: string) => createHash('sha256').update(t).digest('hex')
const igual = (a: string, b: string) => { const [x, y] = [Buffer.from(soma(a)), Buffer.from(soma(b))]; return timingSafeEqual(x, y) }
/** O Foundry do próprio computador, aberto pelo nome local ou pelo endereço da rede de casa */
export function origemBoa(o: unknown): o is string {
  if (typeof o !== 'string' || o.length > 100) return false
  const m = /^https?:\/\/(localhost|\d{1,3}(?:\.\d{1,3}){3})(?::\d{1,5})?$/.exec(o)
  return !!m && (m[1] === 'localhost' || /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(m[1]))
}

export class Conexao {
  private server?: Server
  private dado: Guardado = { ligada: false, chaves: [] }
  private codigo?: { valor: string; vence: number; restam: number }
  private liberadas = { mapas: new Map<string, string>(), extras: new Map<string, string>() }
  constructor(private file: string, private fonte: Fonte, private mudou: (e: Estado) => void = () => {}, private portas = PORTAS) {
    if (existsSync(file)) try {
      const d = JSON.parse(readFileSync(file, 'utf8')) as Guardado
      this.dado = { ligada: d.ligada === true, chaves: (Array.isArray(d.chaves) ? d.chaves : []).filter((c) => /^[0-9a-f]{64}$/.test(c?.hash) && origemBoa(c?.origem)) }
    } catch { /* arquivo estragado: volta desligada, e a pessoa pareia de novo */ }
  }
  estado(): Estado {
    const c = this.codigo && this.codigo.vence > Date.now() ? this.codigo : undefined
    const a = this.server?.address()
    return { ligada: !!this.server, pareados: this.dado.chaves.length, ...(a && typeof a === 'object' ? { porta: a.port } : {}), ...(c ? { codigo: c.valor, vence: c.vence } : {}) }
  }
  private async guardar() { await fs.writeFile(this.file, JSON.stringify(this.dado)); this.mudou(this.estado()) }
  /** Ao abrir o aplicativo: só volta se a pessoa tinha deixado ligada */
  async inicio(): Promise<void> { if (this.dado.ligada) await this.abrir() }
  async ligar(on: boolean): Promise<Estado> {
    if (on) await this.abrir(); else this.fechar()
    this.dado.ligada = on
    await this.guardar()
    return this.estado()
  }
  fechar() { this.server?.closeAllConnections(); this.server?.close(); this.server = undefined; this.codigo = undefined; this.liberadas.mapas.clear(); this.liberadas.extras.clear() }
  novoCodigo(): Estado {
    if (!this.server) throw new Error('Ligue a conexão primeiro')
    this.codigo = { valor: String(randomInt(1_000_000)).padStart(6, '0'), vence: Date.now() + VALE, restam: TENTATIVAS }
    return this.estado()
  }
  async esquecer(): Promise<Estado> { this.dado.chaves = []; this.codigo = undefined; await this.guardar(); return this.estado() }

  private async abrir() {
    if (this.server) return
    for (const porta of this.portas) {
      const s = createServer((q, r) => void this.atender(q, r).catch(() => { if (!r.headersSent) r.writeHead(500); r.end() }))
      s.maxConnections = 30; s.requestTimeout = 15_000; s.headersTimeout = 10_000
      const ok = await new Promise<boolean>((done) => { s.once('error', () => done(false)); s.listen(porta, '127.0.0.1', () => done(true)) })
      if (ok) { this.server = s; s.on('error', () => this.fechar()); return }
    }
    throw new Error('Não consegui ligar a conexão: outro programa está usando as portas dela.')
  }
  private async atender(q: IncomingMessage, r: ServerResponse) {
    const manda = (n: number, o: unknown) => { r.writeHead(n, { 'Content-Type': 'application/json; charset=utf-8' }); r.end(typeof o === 'string' ? o : JSON.stringify(o)) }
    const a = this.server?.address()
    const porta = a && typeof a === 'object' ? a.port : 0
    r.setHeader('Cache-Control', 'no-store'); r.setHeader('X-Content-Type-Options', 'nosniff'); r.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'); r.setHeader('Vary', 'Origin')
    // Um site de fora pode apontar um nome para 127.0.0.1: o Host denuncia. E a origem precisa ser a de um Foundry local.
    if (q.headers.host !== `127.0.0.1:${porta}` && q.headers.host !== `localhost:${porta}`) return manda(403, {})
    const origem = q.headers.origin
    if (!origemBoa(origem)) return manda(403, {})
    r.setHeader('Access-Control-Allow-Origin', origem)
    if (q.method === 'OPTIONS') { r.writeHead(204, { 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Private-Network': 'true' }); return void r.end() }
    if (q.method === 'GET' && q.url === '/ola') return manda(200, { app: 'codex-arcano', versao: 1 })
    if (q.method === 'POST' && q.url === '/parear') return this.parear(q, origem, manda)
    const chave = /^Bearer ([0-9a-f]{64})$/.exec(q.headers.authorization ?? '')?.[1]
    if (!chave || !this.dado.chaves.some((c) => c.origem === origem && igual(c.hash, soma(chave)))) return manda(401, { erro: 'codigo' })
    if (q.method !== 'GET') return manda(405, {})
    if (q.url === '/mapas') {
      const m = await this.fonte.mapas()
      if (!m) return manda(409, { erro: 'mundo' })
      this.liberadas.mapas = new Map(m.imagens.map((n) => [n, m.mundo]))
      return manda(200, m.arquivo)
    }
    if (q.url === '/extras') {
      const x = await this.fonte.extras()
      if (!x) return manda(409, { erro: 'mundo' })
      this.liberadas.extras = new Map(x.imagens.map((n) => [n, x.mundo]))
      return manda(200, x.texto)
    }
    // Só as imagens da última lista entregue; o nome nunca vira caminho sem passar por ela
    const nome = /^\/imagem\/([a-z0-9][a-z0-9-]*\.[a-z]+)$/.exec(q.url ?? '')?.[1]
    const mundo = nome && (this.liberadas.mapas.get(nome) ?? this.liberadas.extras.get(nome))
    if (!nome || !mundo) return manda(404, {})
    const data = await fs.readFile(this.fonte.imagem(mundo, nome)).catch(() => null)
    if (!data) return manda(404, {})
    r.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': data.length }); r.end(data)
  }
  private async parear(q: IncomingMessage, origem: string, manda: (n: number, o: unknown) => void) {
    let t = ''
    for await (const c of q) { t += c; if (t.length > 200) return manda(413, {}) }
    let dado: unknown
    try { dado = (JSON.parse(t) as { codigo?: unknown }).codigo } catch { return manda(400, {}) }
    const c = this.codigo
    if (!c || c.vence < Date.now()) return manda(410, { erro: 'vencido' })
    if (typeof dado !== 'string' || !igual(dado, c.valor)) { if (--c.restam <= 0) { this.codigo = undefined; this.mudou(this.estado()); return manda(410, { erro: 'vencido' }) } return manda(403, { erro: 'errado' }) }
    // Um código serve uma vez só
    this.codigo = undefined
    const chave = randomBytes(32).toString('hex')
    this.dado.chaves = [...this.dado.chaves.slice(-9), { hash: soma(chave), origem }]
    await this.guardar()
    manda(200, { chave })
  }
}
