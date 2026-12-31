import { afterEach, expect, it } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { Compendio } from '../src/main/acervo'
import { Biblioteca } from '../src/main/biblioteca'
import { pastaComum } from '../src/main/comum'
import { guardarMundo, trazerMundo } from '../src/main/pacote'
import { olharPasta, trazerPasta, type Pasta } from '../src/main/pasta'
import { lerZip } from '../src/main/zip'
import { itemParaFoundry } from '@shared/itens'
import { paraJogadores } from '@shared/jogadores'
import { blank, comFotos, fotosDe, fromFile, juntarFoto, nomearFoto, tirarFoto, toFile, trocarFoto, type Entity } from '@shared/modelo'
import { lugarDaFoto, nomeDaFoto, propor, type Decisao } from '@shared/pasta'
import { vEntity } from '@shared/validar'

const dirs: string[] = []
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })))
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
const novo = { name: 'Vale', tagline: '', system: '', theme: 'arte', color: '#ffffff' }
const MB = 1024 * 1024
const tudo = (p: Pasta): Decisao[] => p.achados.filter((a) => a.tipo === 'texto' || a.tipo === 'imagem').map((a) => ({ i: a.i, name: a.name, kind: a.kind, de: a.de }))
/** Cada foto com um conteúdo próprio depois do fim do PNG, para saber qual é qual */
const foto = (n: string) => Buffer.concat([PNG, Buffer.from(n)])
async function mundo() {
  const dir = mkdtempSync(join(tmpdir(), 'codex-')); dirs.push(dir)
  const lib = new Biblioteca(join(dir, 'mundos')), w = await lib.createWorld(novo)
  const [ferro, aco, luz, semNome] = [await lib.addImage(w.id, 'a', 'png', foto('ferro')), await lib.addImage(w.id, 'b', 'png', foto('aco')), await lib.addImage(w.id, 'c', 'png', foto('luz')), await lib.addImage(w.id, 'd', 'png', foto('quarta'))]
  const e: Entity = { ...blank('item', 'lamina', 'Lâmina'), image: aco, fotos: [{ image: ferro, nome: 'Ferro' }, { image: aco, nome: 'Aço' }, { image: luz, nome: 'Luz: final' }, { image: semNome }], facts: [{ text: 'Corta', who: 'mesa' }] }
  await lib.save(w.id, e)
  return { dir, lib, w, e, ferro, aco, luz, semNome }
}

it('com uma foto só, o item é guardado como sempre foi', () => {
  const e = blank('item', 'x', 'X')
  const um = { ...e, ...juntarFoto(e, 'a.png') }
  expect(um.image).toBe('a.png'); expect(toFile(vEntity(um))).not.toContain('fotos')
  expect(fotosDe(um)).toEqual([{ image: 'a.png' }]); expect(fotosDe(e)).toEqual([])
})
it('juntar, dar nome e trocar não mudam a atual; a atual não sai', () => {
  let e: Entity = { ...blank('item', 'x', 'X'), image: 'a.png' }
  const faz = (p: Partial<Entity>) => { e = { ...e, ...p } }
  faz(juntarFoto(e, 'b.png')); faz(juntarFoto(e, 'c.png')); faz(nomearFoto(e, 'b.png', 'Aço'))
  expect(e.image).toBe('a.png'); expect(e.fotos).toEqual([{ image: 'a.png' }, { image: 'b.png', nome: 'Aço' }, { image: 'c.png' }])
  faz(trocarFoto(e, 'b.png', 'n.png')); expect(e.image).toBe('a.png'); expect(e.fotos![1]).toEqual({ image: 'n.png', nome: 'Aço' })
  faz(trocarFoto(e, 'a.png', 'z.png')); expect(e.image).toBe('z.png')
  expect(tirarFoto(e, 'z.png').fotos).toHaveLength(3)
  faz(comFotos(fotosDe(e), 'n.png')); expect(e.image).toBe('n.png'); expect(e.fotos).toHaveLength(3)
  faz(nomearFoto(e, 'n.png', ' ')); expect(e.fotos![1]).toEqual({ image: 'n.png' })
  faz(tirarFoto(e, 'z.png')); faz(tirarFoto(e, 'c.png')); expect(e.image).toBe('n.png'); expect(e.fotos).toBeUndefined()
})
it('vai e volta do arquivo, conserta o que foi mudado à mão e recusa caminho estranho', () => {
  const e: Entity = { ...blank('item', 'x', 'X'), image: 'b.png', fotos: [{ image: 'a.png', nome: 'Ferro' }, { image: 'b.png' }] }
  expect(vEntity(fromFile(toFile(e)))).toEqual(e)
  const torto = fromFile(toFile(e).replace(/fotos:[\s\S]*?---/, 'fotos:\n  - image: a.png\n    nome: 7\n  - image: a.png\n  - solto\n  -\n---'))
  expect(torto.fotos).toEqual([{ image: 'a.png', nome: '7' }]); expect(fotosDe(torto).map((f) => f.image)).toEqual(['b.png', 'a.png'])
  expect(() => vEntity({ ...e, fotos: [{ image: '../../fora.png' }] })).toThrow('imagem'); expect(() => vEntity({ ...e, fotos: 'a.png' })).toThrow('fotos')
})
it('jogadores e Foundry recebem só a foto atual, sem pista das outras', async () => {
  const { dir, lib, w, e, aco } = await mundo()
  const j = paraJogadores(w, [e], new Set(['lamina'])).ents[0]
  expect(j.image).toBe(aco); expect(j).not.toHaveProperty('fotos')
  const f = JSON.stringify(itemParaFoundry(e, w, true, (t) => t))
  for (const x of e.fotos!) if (x.image !== aco) expect(f).not.toContain(x.image)
  expect(f).not.toMatch(/Ferro|Luz/)
  const file = join(dir, 'j.codex')
  await guardarMundo(lib, w.id, file, { jogadores: ['lamina'] })
  const zip = await lerZip(file)
  try {
    expect(zip.list.map((x) => x.name).filter((n) => n.startsWith('imagens/'))).toEqual(['imagens/' + aco])
    expect((await zip.list.find((x) => x.name === 'item/lamina.md')!.read()).toString('utf8')).not.toMatch(/fotos|Ferro|Luz/)
  } finally { await zip.close() }
})
it('o mundo inteiro num arquivo volta com todas as fotos', async () => {
  const { dir, lib, w, e } = await mundo()
  const file = join(dir, 'x.codex')
  await guardarMundo(lib, w.id, file, {})
  const n = await trazerMundo(lib, file), v = (await lib.open(n.id)).entities[0]
  expect(v.fotos).toEqual(e.fotos); expect(v.image).toBe(e.image)
  for (const f of v.fotos!) expect(existsSync(lib.image(n.id, f.image))).toBe(true)
})
it('exporta como pasta e traz de volta, com a atual e os nomes certos', async () => {
  const { dir, lib, w } = await mundo()
  const fora = join(dir, 'fora'); mkdirSync(fora)
  const to = await pastaComum(lib, new Compendio(lib), w.id, fora, false)
  expect(readdirSync(join(to, 'Itens')).sort()).toEqual(['Lâmina (Ferro).png', 'Lâmina (Luz final).png', 'Lâmina foto 4.png', 'Lâmina.md', 'Lâmina.png'].sort())
  expect(existsSync(join(to, 'Outras imagens'))).toBe(false)
  expect(readFileSync(join(to, 'Itens', 'Lâmina.md'), 'utf8')).toMatch(/!\[\[Lâmina\.png\]\]\n!\[\[Lâmina \(Ferro\)\.png\]\][\s\S]*Foto atual: Aço/)
  const p = await olharPasta(to, lib.root, 60 * MB, MB)
  const r = await trazerPasta(lib, p, tudo(p), { novo: { ...novo, name: 'Volta' } })
  const itens = (await lib.open(r.world.id)).entities.filter((x) => x.kind === 'item')
  expect(itens).toHaveLength(1)
  const v = itens[0], fim = (n: string) => readFileSync(lib.image(r.world.id, n)).subarray(PNG.length).toString()
  expect(fim(v.image!)).toBe('aco'); expect(v.fotos!.map((f) => [fim(f.image), f.nome])).toEqual([['aco', undefined], ['ferro', 'Ferro'], ['luz', 'Luz final'], ['quarta', undefined]])
  expect(v.body).not.toContain('imagem:')
})
it('numa pasta qualquer, só o texto de um item junta as outras fotos que mostra', async () => {
  const l = [{ rel: 'Itens/Anel (velho).png', tipo: 'imagem' as const }, { rel: 'Itens/Anel.md', tipo: 'texto' as const, mostra: ['novo.png', 'Anel (velho).png'] }, { rel: 'Itens/novo.png', tipo: 'imagem' as const }, { rel: 'NPCs/Ana.md', tipo: 'texto' as const, mostra: ['ana.png', 'casa.png'] }, { rel: 'NPCs/ana.png', tipo: 'imagem' as const }, { rel: 'NPCs/casa.png', tipo: 'imagem' as const }]
  expect(propor(l, 'Campanha').map((a) => a.de)).toEqual([1, undefined, 1, undefined, 3, undefined])
  expect(lugarDaFoto('Itens/novo.png', l[1])).toBeLessThan(lugarDaFoto(l[0].rel, l[1])); expect(lugarDaFoto('x/Anel.png', l[1])).toBe(-1)
  expect(nomeDaFoto(l[0].rel)).toBe('velho'); expect(nomeDaFoto('a/Anel.png')).toBeUndefined()
  // A pessoa mudou a seção na conferência: as fotos a mais viram páginas, e a principal continua a mesma
  const dir = mkdtempSync(join(tmpdir(), 'codex-')); dirs.push(dir)
  const raiz = join(dir, 'Campanha'), lib = new Biblioteca(join(dir, 'mundos')); mkdirSync(join(raiz, 'Itens'), { recursive: true })
  writeFileSync(join(raiz, 'Itens/Anel.md'), '![[novo.png]] ![[Anel (velho).png]]'); writeFileSync(join(raiz, 'Itens/novo.png'), foto('novo')); writeFileSync(join(raiz, 'Itens/Anel (velho).png'), foto('velho'))
  const p = await olharPasta(raiz, lib.root, 60 * MB, MB)
  const r = await trazerPasta(lib, p, tudo(p).map((d) => ({ ...d, kind: 'lugar' as const })), { novo })
  const anel = (await lib.open(r.world.id)).entities.find((x) => x.name === 'Anel')!
  expect(anel.fotos).toBeUndefined(); expect(readFileSync(lib.image(r.world.id, anel.image!)).toString()).toContain('novo'); expect(r.count).toBe(2)
})
