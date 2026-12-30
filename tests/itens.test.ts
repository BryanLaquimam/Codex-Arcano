import { expect, it, vi } from 'vitest'
import { mkdtemp, rm } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { Biblioteca } from '../src/main/biblioteca'
import { emTextos } from '@shared/comum'
import { daAnotacao, donoDe, GRUPO, itemParaFoundry, oQueVai, passar, porDono, semDono } from '@shared/itens'
import { paraJogadores } from '@shared/jogadores'
import { itensDe, semPessoa } from '@shared/mesa'
import { blank, fromFile, pastasDe, toFile, type Entity, type World } from '@shared/modelo'
import { propor } from '@shared/pasta'
import { vEntity } from '@shared/validar'
// @ts-expect-error módulo do Foundry, em JavaScript puro
import { porFotos } from '../foundry/fotos.mjs'
// @ts-expect-error módulo do Foundry, em JavaScript puro
import { resumoDaImportacao } from '../foundry/fichas.mjs'
// @ts-expect-error módulo do Foundry, em JavaScript puro
import { guardarNaAba } from '../foundry/aba.mjs'

const faz = (kind: Entity['kind'], id: string, p: Partial<Entity> = {}): Entity => ({ ...blank(kind, id, id), ...p })
const item = (id: string, p: Partial<Entity> = {}) => faz('item', id, p)
const w: World = { id: 'vale', name: 'Vale', tagline: '', system: '', theme: 'livro', color: '#ffffff', created: 1 }
const busca = (l: Entity[]) => (id?: string) => l.find((e) => e.id === id)

it('o item vai e volta do arquivo com o dono e o caminho', async () => {
  const e = item('anel', { com: 'iris', caminho: [{ nome: 'Farol velho', quando: 'Antes: "da" história' }, { quando: '' }, { com: GRUPO, quando: 'Sessão 1' }, { com: 'iris', quando: 'Sessão 2' }], pasta: 'Relíquias' })
  expect(fromFile(toFile(vEntity(e)))).toEqual(e)
  expect(() => vEntity({ ...e, com: '../fora' })).toThrow()
  expect(() => vEntity({ ...e, caminho: [{ com: 'A B', quando: '' }] })).toThrow()
  const dir = await mkdtemp(join(tmpdir(), 'itens-'))
  try {
    const lib = new Biblioteca(dir), m = await lib.createWorld({ name: 'Vale', tagline: '', system: '', theme: 'livro', color: '#ffffff' })
    await lib.save(m.id, e)
    expect((await lib.open(m.id)).entities).toEqual([e])
  } finally { await rm(dir, { recursive: true }) }
})
it('separa por dono: o grupo na frente, os outros por quantidade, e dono que sumiu é ninguém', () => {
  const l = [faz('personagem', 'nara', { pj: true }), faz('personagem', 'ana', { pj: true }), faz('personagem', 'roque'), faz('personagem', 'bia'), faz('lugar', 'farol'), faz('faccao', 'guarda'),
    item('a', { com: 'nara' }), item('b', { com: 'ana' }), item('c', { com: GRUPO }), item('d', { com: 'bia' }), item('e', { com: 'roque' }), item('f', { com: 'roque' }), item('g', { com: 'farol' }), item('h', { com: 'guarda' }), item('i'), item('j', { com: 'sumiu' })]
  const g = porDono(l), nomes = (t: keyof typeof g) => g[t].map((x) => [x.dono.nome, x.itens.map((e) => e.id).join('')])
  expect(nomes('jogador')).toEqual([['O grupo', 'c'], ['ana', 'b'], ['nara', 'a']])
  expect(nomes('personagem')).toEqual([['roque', 'ef'], ['bia', 'd']])
  expect([nomes('lugar'), nomes('outro'), nomes('ninguem')]).toEqual([[['farol', 'g']], [['guarda', 'h']], [['Ninguém', 'ij']]])
})
it('passar guarda o passo, e excluir o dono não apaga a história', () => {
  const a = { ...item('a'), ...passar(item('a'), 'roque', 'Ontem') }, b = { ...a, ...passar(a, undefined, 'Hoje') }
  expect(b).toMatchObject({ com: undefined, caminho: [{ com: 'roque', quando: 'Ontem' }, { quando: 'Hoje' }] })
  expect(semDono(a, 'roque', 'Capitão')).toMatchObject({ com: undefined, caminho: [{ nome: 'Capitão', quando: 'Ontem' }] })
  expect(semDono(a, 'outro', 'x')).toBe(a)
  expect(donoDe('sumiu', busca([])).tipo).toBe('ninguem')
})
it('a anotação vira página sem perder texto', () => {
  expect(daAnotacao('Anel. Dourado. Avisa do perigo. Era do rei.')).toEqual({ nome: 'Anel', body: '', fields: [{ label: 'Como é', value: 'Dourado.' }, { label: 'O que faz', value: 'Avisa do perigo.' }, { label: 'De onde veio', value: 'Era do rei.' }] })
  expect(daAnotacao('Luva. Velha. Boa.')).toEqual({ nome: 'Luva', fields: [], body: 'Luva. Velha. Boa.' })
  expect(daAnotacao('Corda.')).toEqual({ nome: 'Corda', fields: [], body: '' })
  const s = faz('sessao', 's', { log: [{ at: 1, tipo: 'item', pj: 'nara', text: 'Anel.', item: 'anel' }, { at: 2, tipo: 'item', pj: 'nara', text: 'Luva.' }] })
  expect(itensDe([s], 'nara').map((x) => x.text)).toEqual(['Luva.'])
  expect(vEntity(s).log![0].item).toBe('anel')
  // A página foi excluída: o que o jogador ganhou volta a aparecer
  expect(itensDe([semPessoa(s, 'anel')], 'nara')).toHaveLength(2)
})
const cheio = item('espada', { subtitle: 'Velha', image: 'espada.png', body: 'ANOTACAO', tags: ['ETIQUETA'], com: 'nara', caminho: [{ com: 'nara', quando: 'CAMINHO' }],
  fields: [{ label: 'Como é', value: 'Larga' }, { label: 'O que faz', value: 'Corta' }, { label: 'De onde veio', value: 'ORIGEM' }, { label: 'Segredo', value: 'SEGREDO' }, { label: 'Plano meu', value: 'CAMPOMEU' }, { label: 'Tipo', value: 'Arma' }, { label: 'Dano', value: '1d8 cortante' }],
  facts: [{ text: 'Do primeiro vigia', who: 'mesa' }, { text: 'SODELA', who: ['nara'] }, { text: 'SOMEU', who: [] }], links: [{ to: 'x', why: 'LIGACAO', who: 'mesa' }] })
it('para o Foundry nunca vai segredo, e o D&D recebe a arma montada', () => {
  for (const dnd of [true, false]) {
    const t = JSON.stringify(itemParaFoundry(cheio, w, dnd, (x) => x))
    for (const x of ['ANOTACAO', 'ETIQUETA', 'CAMINHO', 'ORIGEM', 'SEGREDO', 'CAMPOMEU', 'SODELA', 'SOMEU', 'LIGACAO']) expect(t).not.toContain(x)
    for (const x of ['Velha', 'Larga', 'Corta', 'Do primeiro vigia']) expect(t).toContain(x)
  }
  expect(JSON.stringify(itemParaFoundry(cheio, w, true, (x) => x, true))).toContain('ORIGEM')
  expect(oQueVai(cheio, false).ficam).toBe(4)
  const d = itemParaFoundry(cheio, w, true, (x) => x)
  expect(d).toMatchObject({ tipo: 'Item', grupo: 'Itens do mundo', foto: { nome: 'espada.png' }, dados: { type: 'weapon', system: { damage: { base: { number: 1, denomination: 8, types: ['slashing'] } } } } })
  // Não se confunde com uma ficha do compêndio de mesmo nome, e é sempre o mesmo
  expect(d.dados._id).toBe(itemParaFoundry({ ...cheio, name: 'Outro nome' }, w, false, (x) => x).dados._id)
})
it('a versão dos jogadores só diz com quem está quando é com quem joga', () => {
  const l = [faz('personagem', 'nara', { pj: true }), faz('personagem', 'vilao'), cheio, item('mapa-velho', { com: 'vilao', caminho: [{ com: 'vilao', quando: 'x' }] }), item('corda', { com: GRUPO })]
  const { ents } = paraJogadores(w, l, new Set(l.map((e) => e.id)))
  expect(ents.filter((e) => e.kind === 'item').map((e) => [e.id, e.com])).toEqual([['espada', 'nara'], ['mapa-velho', undefined], ['corda', GRUPO]])
  const t = JSON.stringify(ents)
  for (const x of ['ANOTACAO', 'CAMINHO', 'ORIGEM', 'SEGREDO', 'CAMPOMEU', 'SODELA', 'SOMEU', 'caminho']) expect(t).not.toContain(x)
  expect(paraJogadores(w, l, new Set(['espada'])).ents[0].com).toBeUndefined()
})
it('pastas, pasta comum e importação reconhecem itens', () => {
  expect(pastasDe([item('a', { tags: ['Sessão 1', 'Armas'] }), item('b')], 'item').map((p) => p.nome)).toEqual(['Armas', 'Sem pasta'])
  const nara = faz('personagem', 'nara', { pj: true })
  const { textos } = emTextos(w, [nara, cheio], { cats: [], fichas: [] })
  expect(textos.find((x) => x.path === 'Itens/espada.md')!.text).toMatch(/Com quem está: \[\[nara\]\][\s\S]*Por onde passou[\s\S]*\[\[nara\]\]: CAMINHO/)
  expect(propor([{ rel: 'Itens/Anel.md', tipo: 'texto' }], 'x')[0].kind).toBe('item')
})
it('o módulo guarda a foto, e a falta dela não segura o item', async () => {
  const subiu: string[] = []
  vi.stubGlobal('game', { world: { id: 'mesa' }, user: { can: () => true } })
  vi.stubGlobal('foundry', { applications: { apps: { FilePicker: { implementation: { browse: async () => ({}), upload: async (_: string, dir: string, f: File) => { if (f.name === 'ruim.png') throw new Error('x'); subiu.push(f.name + ':' + await f.text()); return { path: `${dir}/${f.name}` } } } } } } })
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const doc = (nome: string, dados?: string, tipo = 'Item') => ({ tipo, foto: { nome, dados }, dados: tipo === 'Item' ? {} as any : { pages: [{ text: { content: 'oi' } }] } })
  const l = [doc('a.webp', btoa('foto')), doc('b.png'), doc('ruim.png'), doc('../c.png'), doc('d.webp', btoa('z'), 'JournalEntry'), { tipo: 'Item', dados: {} as any }]
  expect(await porFotos(l, 'vale', async (n: string) => new Blob(['de ' + n]))).toBe(2)
  expect(subiu).toEqual(['a.webp:foto', 'b.png:de b.png', 'd.webp:z'])
  expect(l[0].dados.img).toBe('worlds/mesa/codex-arcano/vale/itens/a.webp')
  expect(l[4].dados.pages[0].text.content).toMatch(/^<p><img src="worlds.*d\.webp" alt=""><\/p>oi$/)
  vi.unstubAllGlobals(); vi.restoreAllMocks()
})
it('o módulo diz onde cada coisa ficou', () => {
  expect(resumoDaImportacao(1, [], ['Itens'], 'Vale')).toBe('1 importado. Procure na aba Itens, pasta “Vale”.')
  expect(resumoDaImportacao(5, ['a', 'b'], ['Itens'], 'Vale')).toBe('5 importados. Procure na aba Itens, pasta “Vale” e na aba Compêndios, em 2 compêndios.')
  expect(resumoDaImportacao(0, ['Vale: Magias'])).toBe('Nada novo foi importado. Procure na aba Compêndios, em “Vale: Magias”.')
})
it('o item entra na aba Itens, e trocar respeita a pasta e quem pode ver', async () => {
  const itens = new Map<string, any>(), pastas: any[] = []
  class Item { static async createDocuments(l: any[], o: any) { expect(o).toEqual({ keepId: true, keepEmbeddedIds: true }); for (const x of l) itens.set(x._id, { ...x, folder: { id: x.folder } }); return l } static async deleteDocuments(ids: string[]) { for (const i of ids) itens.delete(i) } constructor(x: any) { if (x.name === 'ruim') throw new Error('x') } }
  vi.stubGlobal('game', { collections: new Map([['Item', itens]]), folders: pastas })
  vi.stubGlobal('foundry', { utils: { getDocumentClass: () => Item, deepClone: structuredClone }, documents: { Folder: { implementation: { create: async (d: any) => { const f = { id: 'p1', ...d, getFlag: (a: string, b: string) => d.flags[a][b] }; pastas.push(f); return f } } } } })
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const d = itemParaFoundry({ ...cheio, image: undefined }, w, true, (x) => x), m = { id: 'vale', nome: 'Vale' }
  const nunca = async () => { throw new Error('perguntou à toa') }
  expect(d.aba).toBe(true)
  expect(await guardarNaAba([d, { ...d, dados: { ...d.dados, _id: 'r', name: 'ruim' } }], m, undefined, nunca)).toEqual({ ok: 1, falhas: ['ruim'], semFoto: 0, abas: ['Item'] })
  const id = String(d.dados._id)
  expect([pastas.length, pastas[0].name, itens.get(id).folder.id]).toEqual([1, 'Vale', 'p1'])
  itens.set(id, { ...itens.get(id), name: 'Mudei', folder: { id: 'minha' }, sort: 7, ownership: { default: 2 } })
  expect((await guardarNaAba([d], m, undefined, async () => false)).ok).toBe(0)
  expect(itens.get(id).name).toBe('Mudei')
  expect((await guardarNaAba([d], m, undefined, async () => true)).ok).toBe(1)
  expect(itens.get(id)).toMatchObject({ name: 'espada', folder: { id: 'minha' }, sort: 7, ownership: { default: 2 } })
  expect(pastas).toHaveLength(1)
  vi.unstubAllGlobals(); vi.restoreAllMocks()
})
