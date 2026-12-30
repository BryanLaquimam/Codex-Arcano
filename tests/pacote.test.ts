import { afterEach, expect, it } from 'vitest'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { Biblioteca } from '../src/main/biblioteca'
import { Compendio } from '../src/main/acervo'
import { guardarMundo, trazerMundo } from '../src/main/pacote'
import { escreverZip, lerZip } from '../src/main/zip'
import { blankFicha } from '@shared/compendio'
import { blank } from '@shared/modelo'

const dirs: string[] = []
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })))
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
async function mundo() {
  const dir = mkdtempSync(join(tmpdir(), 'codex-')); dirs.push(dir)
  const lib = new Biblioteca(join(dir, 'mundos'))
  const w = await lib.createWorld({ name: 'Vale', tagline: '', system: '', theme: 'arte', color: '#ffffff', mysteries: [{ id: 'm', title: 'MISTERIO', truth: 'VERDADE', clues: [] }], events: [{ id: 'e', date: { y: 1, m: 0, d: 1 }, title: 'OCULTO', text: '' }], handouts: [{ id: 'h', paper: 'carta', title: 'CARTA', text: '', sign: '' }] })
  const vis = await lib.addImage(w.id, 'ana', 'png', PNG); const sec = await lib.addImage(w.id, 'vilao', 'png', PNG)
  await lib.save(w.id, { ...blank('personagem', 'ana', 'Ana'), image: vis, tags: ['ETIQUETA'], body: 'TEXTOLIVRE', fields: [{ label: 'Aparência', value: 'Alta' }, { label: 'Segredo', value: 'SEGREDO' }], facts: [{ text: 'Sabida', who: 'mesa' }, { text: 'FATO', who: [] }], links: [{ to: 'vilao', why: 'LIGACAO', who: 'mesa' }] })
  await lib.save(w.id, { ...blank('personagem', 'vilao', 'VILAO'), image: sec })
  await lib.save(w.id, { ...blank('mapa', 'mapa', 'Mapa'), pins: [{ x: 1, y: 1, label: 'Praça' }, { x: 2, y: 2, label: 'COVIL', secret: true }, { x: 3, y: 3, label: 'CASA', to: 'vilao' }] })
  await lib.save(w.id, { ...blank('sessao', 's', 'SESSAO'), log: [{ at: 1, text: 'nota' }] })
  const c = new Compendio(lib)
  await c.setCats(w.id, [{ id: 'poderes', label: 'P', one: 'P', fields: [] }])
  await c.save(w.id, blankFicha('poderes', '', 'Eco'))
  return { dir, lib, w, file: join(dir, 'x.codex') }
}
it('vai e volta inteiro, como mundo novo', async () => {
  const { lib, w, file } = await mundo()
  await guardarMundo(lib, w.id, file, {})
  const n = await trazerMundo(lib, file)
  expect(n.id).toBe('vale-2')
  expect((await lib.open(n.id)).entities).toEqual((await lib.open(w.id)).entities)
  expect(n).toEqual({ ...w, id: n.id, created: n.created })
  expect(readFileSync(lib.image(n.id, 'ana.png'))).toEqual(PNG)
  expect((await new Compendio(lib).open(n.id)).fichas.map((f) => f.name)).toEqual(['Eco'])
  expect(readdirSync(lib.root).sort()).toEqual(['vale', 'vale-2'])
})
it('a versão dos jogadores não leva nenhum segredo', async () => {
  const { lib, w, file } = await mundo()
  await guardarMundo(lib, w.id, file, { jogadores: ['ana', 'mapa', 's'] })
  const z = await lerZip(file)
  const all = (await Promise.all(z.list.map(async (f) => f.name + (f.name.endsWith('.png') ? '' : await f.read())))).join('\n')
  await z.close()
  for (const s of ['MISTERIO', 'VERDADE', 'OCULTO', 'CARTA', 'ETIQUETA', 'TEXTOLIVRE', 'SEGREDO', 'FATO', 'LIGACAO', 'VILAO', 'vilao', 'COVIL', 'CASA', 'SESSAO', 'Eco']) expect(all).not.toContain(s)
  for (const s of ['Ana', 'Alta', 'Sabida', 'Praça', 'ana.png']) expect(all).toContain(s)
  expect((await trazerMundo(lib, file)).name).toBe('Vale')
})
it('arquivo cortado, trocado ou malicioso é recusado sem deixar rastro', async () => {
  const { dir, lib, w, file } = await mundo()
  await guardarMundo(lib, w.id, file, {})
  const b = readFileSync(file)
  writeFileSync(join(dir, 'a'), b.subarray(0, b.length / 2)); writeFileSync(join(dir, 'b'), 'oi')
  const c = Buffer.from(b); c[b.indexOf(PNG) + 40] ^= 255; writeFileSync(join(dir, 'c'), c)
  for (const x of ['a', 'b', 'c']) await expect(trazerMundo(lib, join(dir, x))).rejects.toThrow()
  const base = [{ name: 'codex.json', data: Buffer.from('{"formato":"codex-arcano-mundo","versao":1}') }, { name: 'mundo.json', data: Buffer.from(JSON.stringify(w)) }]
  const zip = async (extra: { name: string; data: Buffer }) => { const p = join(dir, 'z'); await escreverZip(p, (async function* () { yield* base; yield extra })()); return p }
  const fora = await trazerMundo(lib, await zip({ name: '../../fora.md', data: Buffer.from('x') }))
  expect(readdirSync(lib.dir(fora.id))).toEqual(['mundo.json'])
  expect(existsSync(join(dir, 'fora.md'))).toBe(false)
  await expect(trazerMundo(lib, await zip({ name: 'imagens/..\\..\\x.png', data: PNG }))).rejects.toThrow()
  expect(readdirSync(lib.root).filter((n) => n.startsWith('.'))).toEqual([])
})
