import { mkdtemp, readFile, rm, writeFile } from 'fs/promises'
import { request } from 'http'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Conexao, origemBoa } from '../src/main/conexao'

const F = 'http://localhost:30000'
let dir = '', c: Conexao, mundo: string | null = 'vale'
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'liga-')); mundo = 'vale'
  await writeFile(join(dir, 'sala.webp'), 'foto'); await writeFile(join(dir, 'segredo.webp'), 'segredo')
  c = novo()
})
const novo = () => new Conexao(join(dir, 'c.json'), { mapas: async () => (mundo ? { mundo, arquivo: { cenas: [] } as any, imagens: ['sala.webp'] } : null), extras: async () => (mundo ? { mundo, texto: '{"x":1}', imagens: ['anel.webp'] } : null), imagem: (_, n) => join(dir, n) }, undefined, [0])
afterEach(async () => { c.fechar(); vi.useRealTimers(); await rm(dir, { recursive: true }) })
const pede = (path: string, o: { chave?: string; origem?: string | null; host?: string; method?: string; body?: unknown } = {}) => new Promise<{ s: number; t: string; h: any }>((ok, no) => {
  const porta = c.estado().porta!
  const q = request({ host: '127.0.0.1', port: porta, path, method: o.method ?? (o.body ? 'POST' : 'GET'), headers: { Host: o.host ?? `127.0.0.1:${porta}`, ...(o.origem === null ? {} : { Origin: o.origem ?? F }), ...(o.chave ? { Authorization: `Bearer ${o.chave}` } : {}) } }, (r) => { let t = ''; r.on('data', (d) => (t += d)); r.on('end', () => ok({ s: r.statusCode!, t, h: r.headers })) })
  q.on('error', no); q.end(o.body ? JSON.stringify(o.body) : undefined)
})
const parear = async () => JSON.parse((await pede('/parear', { body: { codigo: c.novoCodigo().codigo } })).t).chave as string

it('começa desligada e não escuta nada', async () => {
  await c.inicio()
  expect(c.estado()).toEqual({ ligada: false, pareados: 0 })
  expect(() => c.novoCodigo()).toThrow()
})
it('só entrega com a chave, e a chave só guarda a soma', async () => {
  await c.ligar(true)
  expect((await pede('/mapas')).s).toBe(401)
  const chave = await parear()
  expect(chave).toMatch(/^[0-9a-f]{64}$/)
  expect(await readFile(join(dir, 'c.json'), 'utf8')).not.toContain(chave)
  expect((await pede('/mapas', { chave })).s).toBe(200)
  expect((await pede('/extras', { chave })).t).toBe('{"x":1}')
  expect((await pede('/mapas', { chave: '0'.repeat(64) })).s).toBe(401)
  // De outro endereço, a mesma chave não vale
  expect((await pede('/mapas', { chave, origem: 'http://127.0.0.1:30000' })).s).toBe(401)
  expect((await pede('/mapas', { chave, method: 'DELETE' })).s).toBe(405)
  await c.esquecer(); expect((await pede('/mapas', { chave })).s).toBe(401)
})
it('a foto de um item só sai depois da lista de itens, e uma lista não apaga a outra', async () => {
  await writeFile(join(dir, 'anel.webp'), 'anel')
  await c.ligar(true); const chave = await parear()
  expect((await pede('/imagem/anel.webp', { chave })).s).toBe(404)
  await pede('/extras', { chave }); await pede('/mapas', { chave })
  expect((await pede('/imagem/anel.webp', { chave })).t).toBe('anel')
  expect((await pede('/imagem/sala.webp', { chave })).t).toBe('foto')
  expect((await pede('/imagem/segredo.webp', { chave })).s).toBe(404)
  expect((await pede('/imagem/anel.webp')).s).toBe(401)
})
it('recusa site de fora, nome apontado para cá e pedido sem origem', async () => {
  await c.ligar(true)
  for (const origem of ['https://exemplo.com', 'null', 'http://localhost.exemplo.com', null]) { const r = await pede('/ola', { origem }); expect(r.s).toBe(403); expect(r.h['access-control-allow-origin']).toBeUndefined() }
  expect((await pede('/ola', { host: 'exemplo.com' })).s).toBe(403)
  expect((await pede('/ola')).s).toBe(200)
  expect(['http://192.168.0.5:30000', 'http://172.20.1.1', 'http://localhost:30000'].every(origemBoa)).toBe(true)
  expect(['http://8.8.8.8', 'http://172.40.1.1', 'http://localhost@x.com', 'file://'].some(origemBoa)).toBe(false)
})
it('código: uma vez, cinco tentativas, cinco minutos', async () => {
  await c.ligar(true)
  const codigo = c.novoCodigo().codigo!
  expect((await pede('/parear', { body: { codigo } })).s).toBe(200)
  expect((await pede('/parear', { body: { codigo } })).s).toBe(410)
  const outro = c.novoCodigo().codigo!, errado = outro === '000000' ? '111111' : '000000'
  expect((await pede('/parear', { body: { codigo: { x: 1 } } })).s).toBe(403)
  for (let i = 0; i < 3; i++) expect((await pede('/parear', { body: { codigo: errado } })).s).toBe(403)
  expect((await pede('/parear', { body: { codigo: errado } })).s).toBe(410)
  expect((await pede('/parear', { body: { codigo: outro } })).s).toBe(410)
  const velho = c.novoCodigo().codigo!
  vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 6 * 60_000)
  expect((await pede('/parear', { body: { codigo: velho } })).s).toBe(410); vi.restoreAllMocks()
  expect((await pede('/parear', { body: { codigo: 'x'.repeat(500) } })).s).toBe(413)
})
it('imagem: só as da lista, sem escapar da pasta', async () => {
  await c.ligar(true); const chave = await parear()
  expect((await pede('/imagem/sala.webp', { chave })).s).toBe(404)
  await pede('/mapas', { chave })
  expect((await pede('/imagem/sala.webp', { chave })).t).toBe('foto')
  for (const n of ['segredo.webp', '../c.json', '..%2fc.json', 'sala.webp?x']) expect((await pede('/imagem/' + n, { chave })).s).toBe(404)
  mundo = null; expect((await pede('/mapas', { chave })).s).toBe(409)
})
it('reabre ligada com o Foundry já conectado, e desligar corta', async () => {
  await c.ligar(true); const chave = await parear(); c.fechar()
  c = novo(); await c.inicio()
  expect(c.estado()).toMatchObject({ ligada: true, pareados: 1 })
  expect((await pede('/mapas', { chave })).s).toBe(200)
  await c.ligar(false); expect(c.estado().ligada).toBe(false)
  c.fechar(); c = novo(); await c.inicio(); expect(c.estado().ligada).toBe(false)
})
