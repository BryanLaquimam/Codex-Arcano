import { mkdtemp, readFile, rm } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { expect, it } from 'vitest'
import { avisosDe, encaixar, encosta, moverCanto, nomeDaCena, novaCena, paraMapas, pastaDe, type Cena, type Parede } from '@shared/cena'
import type { Entity, World } from '@shared/modelo'
import { paraJogadores } from '@shared/jogadores'
import { sugerir } from '@shared/sugerir'
import { vEntity } from '@shared/validar'
import { fromFile, toFile } from '@shared/modelo'
import { escreverZip } from '../src/main/zip'
// @ts-expect-error módulo do Foundry, sem tipos
import * as mod from '../foundry/cenas.mjs'

const w: World = { id: 'vale', name: 'Vale', tagline: '', system: '', theme: 'arte', color: '#d9a441', created: 1 } as World
const cena = (o: Partial<Cena> = {}): Cena => ({ w: 1000, h: 500, grade: { tipo: 'quadrada', px: 50, x: 10, y: 0 }, paredes: [], luzes: [], zonas: [], escuro: 0, ...o })
const mapa = (id: string, c?: Cena, o: Partial<Entity> = {}): Entity => ({ id, kind: 'mapa', name: id, subtitle: '', tags: [], updated: 1, body: '', fields: [], facts: [], links: [], image: id + '.webp', ...(c ? { cena: c } : {}), ...o }) as Entity
const pr = (e: Entity) => e as Entity & { cena: Cena; image: string }

it('porta desenhada em cima da parede abre espaço nela', () => {
  const p: Parede = { a: [0, 0, 100, 0], t: 'parede' }
  expect(encaixar([p], { a: [70, 2, 40, -1], t: 'porta' }, 6).map((x) => [x.t, ...x.a])).toEqual([['parede', 0, 0, 40, 0], ['porta', 40, 0, 70, 0], ['parede', 70, 0, 100, 0]])
  expect(encaixar([p], { a: [40, 60, 70, 60], t: 'porta' }, 6)).toHaveLength(2)
  expect(encaixar([p], { a: [0, 0, 100, 0], t: 'janela' }, 6).map((x) => x.t)).toEqual(['janela'])
  expect(moverCanto([p, { a: [100, 0, 100, 50], t: 'parede' }], [100, 0], [120, 5]).map((x) => x.a)).toEqual([[0, 0, 120, 5], [120, 5, 100, 50]])
  expect(encosta([0, 0, 100, 100], { x: 40, y: 40, w: 10, h: 10 })).toBe(true)
  expect(encosta([0, 0, 100, 100], { x: 60, y: 0, w: 10, h: 10 })).toBe(false)
})
it('pastas: por lugar, com pasta própria só a partir de dois mapas', () => {
  const l = [mapa('salao', cena({ regiao: 'Vila', local: 'Pavio', hora: 'noite' })), mapa('quartos', cena({ regiao: 'vila', local: 'pavio' })), mapa('farol', cena({ regiao: 'Vila', local: 'Farol' })), mapa('emboscada', cena({ terreno: 'estrada' })), mapa('reino', cena({ terreno: 'viagem', regiao: 'Vila' }))]
  expect(l.map((e) => pastaDe(pr(e), l).join('/'))).toEqual(['Lugares/Vila/Pavio', 'Lugares/Vila/Pavio', 'Lugares/Vila/Outros locais', 'Encontros prontos/Estrada e floresta', 'Mapas de viagem'])
  expect(nomeDaCena(pr(l[0]))).toBe('Pavio: salao (noite)')
})
it('primeira preparação aproveita o nome e o lugar ligado', () => {
  const lugar = mapa('x', undefined, { id: 'pavio', kind: 'lugar', name: 'Taverna do Pavio' })
  expect(novaCena(mapa('m', undefined, { name: 'Taverna do Pavio, porão (noite)' }), [lugar], 2800, 1400)).toMatchObject({ local: 'Taverna do Pavio', hora: 'noite', escuro: 0.7, terreno: 'construcao', grade: { px: 100 } })
})
it('escada, passagem, porta que abre e sugestão não confirmada', () => {
  const l = [
    mapa('terreo', cena({ telhado: 'telha.webp', paredes: [{ a: [100, 0, 100, 200], t: 'secreta' }, { a: [0, 0, 9, 9], t: 'parede', palpite: true }], luzes: [{ x: 50, y: 50, t: 'vela', r: 2 }], zonas: [{ x: 90, y: 50, w: 20, h: 20, abre: true }, { x: 0, y: 0, w: 50, h: 50, to: 'sotao' }, { x: 500, y: 0, w: 50, h: 50, to: 'rua' }] })),
    mapa('sotao', cena({ andarDe: 'terreo', andar: 1, zonas: [{ x: 10, y: 10, w: 50, h: 50, to: 'terreo' }] })), mapa('porao', cena({ andarDe: 'terreo', andar: -1 })), mapa('outro', cena({ andarDe: 'terreo', andar: 1 })),
    mapa('rua', cena({ zonas: [{ x: 0, y: 0, w: 5, h: 5, to: 'terreo' }] }))
  ]
  const { arquivo, imagens } = paraMapas(w, l, new Set(['terreo', 'rua']))
  const [a, b] = arquivo.cenas
  expect(arquivo.cenas).toHaveLength(2)
  expect(a.niveis.map((n) => n.andar)).toEqual([-1, 0, 1, 2])
  expect(a.w).toBe(2000)
  expect(a.grade).toMatchObject({ px: 100, x: 20 })
  expect(a.paredes).toHaveLength(1)
  expect(a.zonas.map((z) => [z.portas?.length, z.nivelPara, z.para?.cena])).toEqual([[1, undefined, undefined], [undefined, a.niveis.findIndex((n) => n.andar === 1), undefined], [undefined, undefined, b.id]])
  expect(a.zonas[2].para!.zona).toBe(b.zonas[0].id)
  expect(b.zonas[0].para!.zona).toBe(a.zonas[2].id)
  expect(imagens).toContain('telha.webp')
  expect(avisosDe(pr(l[0]), l).join()).toMatch(/sugestões/)
  expect(() => mod.conferir(JSON.parse(JSON.stringify(arquivo)))).not.toThrow()
  expect(() => mod.conferir({ ...arquivo, cenas: [{ ...a, niveis: [{ ...a.niveis[0], imagem: '../x.webp' }] }] })).toThrow()
  expect(() => mod.conferir({ ...arquivo, cenas: [{ ...a, zonas: [{ ...a.zonas[0], portas: ['");alert(1)//'] }] }] })).toThrow()
})
it('avisos antes de criar', () => {
  const a = { versao: 1, cenas: [{ grade: { tipo: 'quadrada' } }] }
  expect(mod.avisos(a, { geracao: 13, sistema: { type: 1, distance: 5 }, titulo: 'X' }).para).toMatch(/precisam do Foundry 14, e o seu é o 13/)
  expect(mod.avisos(a, { geracao: 14, sistema: { type: 0, distance: 0 }, titulo: 'X' }).lista).toHaveLength(2)
  expect(mod.avisos(a, { geracao: 14, sistema: { type: 1, distance: 5 }, titulo: 'X' })).toEqual({ lista: [] })
})
it('o módulo abre o ZIP que o aplicativo escreve', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'mapas-'))
  try {
    const p = join(dir, 'a.zip'), foto = new Uint8Array([1, 2, 3, 0, 255])
    await escreverZip(p, (async function* () { yield { name: 'mapas.json', data: Buffer.from('{"a":"é"}'.repeat(50)) }; yield { name: 'imagens/m.webp', data: foto } })())
    const z = await mod.abrirZip(new Blob([await readFile(p)]))
    expect(await (await z.get('mapas.json')!()).text()).toBe('{"a":"é"}'.repeat(50))
    expect(new Uint8Array(await (await z.get('imagens/m.webp')!()).arrayBuffer())).toEqual(foto)
    await expect(mod.abrirZip(new Blob(['nada']))).rejects.toThrow()
  } finally { await rm(dir, { recursive: true }) }
})
it('guarda no arquivo, volta igual, e não vai para os jogadores', () => {
  const e = mapa('m', cena({ telhado: 't.png', luzes: [{ x: 1, y: 2, t: 'neon', r: 3.5, cor: '#ff00ff' }], zonas: [{ x: 1, y: 1, w: 4, h: 4, texto: 'Fosso', pausa: true }] }))
  expect(fromFile(toFile(e)).cena).toEqual(e.cena)
  expect(vEntity(JSON.parse(JSON.stringify(e))).cena).toEqual(e.cena)
  expect(() => vEntity({ ...e, cena: { ...e.cena, telhado: '../../x.png' } })).toThrow()
  expect(JSON.stringify(paraJogadores(w, [e], new Set(['m'])))).not.toMatch(/Fosso|cena/)
})
it('sugestão acha a sala num fundo escuro e fica quieta num mapa claro', () => {
  const pinta = (f: (x: number, y: number) => number) => { const d = new Uint8ClampedArray(400 * 200 * 4); for (let i = 0; i < 80000; i++) d.set([0, 0, 0].map(() => f(i % 400, Math.floor(i / 400))).concat(255), i * 4); return { w: 400, h: 200, rgba: d } }
  const r = sugerir(pinta((x, y) => (x > 80 && x < 320 && y > 40 && y < 160 ? 110 : 8)), 4000, 2000)
  expect(r.paredes.length).toBeGreaterThanOrEqual(4)
  expect(r.paredes.length).toBeLessThan(16)
  for (const p of r.paredes) for (const x of [p.a[0], p.a[2]]) expect(Math.min(Math.abs(x - 800), Math.abs(x - 3200))).toBeLessThan(170)
  expect(sugerir(pinta(() => 180), 4000, 2000)).toEqual({ paredes: [], luzes: [] })
})
it('importar de novo não duplica pastas nem mexe no que a pessoa fez', async () => {
  const g = globalThis as any
  const l = [mapa('sala', cena({ regiao: 'Vila', proxima: true, paredes: [{ a: [0, 0, 50, 0], t: 'parede' }] })), mapa('rua', cena({ regiao: 'Vila' }))]
  const { arquivo } = paraMapas(w, l, new Set(['sala', 'rua']))
  const dir = await mkdtemp(join(tmpdir(), 'mapas-')), p = join(dir, 'vale-mapas.zip')
  await escreverZip(p, (async function* () { yield { name: 'mapas.json', data: Buffer.from(JSON.stringify(arquivo)) }; for (const n of ['sala.webp', 'rua.webp']) yield { name: 'imagens/' + n, data: new Uint8Array([1]) } })())
  const zip = new Blob([await readFile(p)]); await rm(dir, { recursive: true })
  class Lista extends Map { filter(f: any) { return [...this.values()].filter(f) } map(f: any) { return [...this.values()].map(f) } }
  const doc = (d: any) => ({ ...d, id: d._id, getFlag: (a: string, k: string) => d.flags?.[a]?.[k] })
  const folders = new Lista(), scenes = new Lista(), notas: string[] = []
  const marca = (...l: any[]) => Object.fromEntries(l.map((c) => [`cena_${c.id}`, true]))
  let resposta: any = { barra: true, ...marca(...arquivo.cenas) }, falha = '', conteudo = ''
  class Scene {
    [k: string]: any
    constructor(d: any) { Object.assign(this, doc(d)); for (const k of ['walls', 'lights', 'regions', 'tiles', 'levels']) this[k] = new (Lista as any)((d[k] ?? []).map((x: any) => [x._id, doc(x)])) }
    getDimensions() { return { sceneX: 100 - this.shiftX, sceneY: 100 } }
    async update(d: any) { Object.assign(this, d) }
    de(t: string) { return this[({ Wall: 'walls', AmbientLight: 'lights', Region: 'regions', Tile: 'tiles', Level: 'levels' } as any)[t]] }
    async deleteEmbeddedDocuments(t: string, ids: string[]) { ids.forEach((i) => this.de(t).delete(i)) }
    async createEmbeddedDocuments(t: string, ds: any[]) { ds.forEach((d) => this.de(t).set(d._id, doc(d))) }
    async updateEmbeddedDocuments() { /* níveis */ }
    static async create(d: any) { scenes.set(d._id, new Scene(d)) }
    static async updateDocuments(ds: any[]) { ds.forEach((d) => Object.assign(scenes.get(d._id), d)) }
  }
  g.game = { release: { generation: 14 }, system: { title: 'X', grid: { type: 1, distance: 1, units: 'm' } }, user: { can: () => true }, world: { id: 'mesa' }, actors: new Lista(), folders, scenes }
  g.ui = { notifications: { info: () => ({ update: (x: any) => x.message && notas.push(x.message) }), error: (x: string) => { falha = x } } }
  const pastas = new Set(['worlds/mesa'])
  g.foundry = { utils: { escapeHTML: (x: string) => x, deepClone: structuredClone }, applications: { api: { DialogV2: { prompt: async (o: any) => { conteudo = o.content; return resposta } } }, apps: { FilePicker: { implementation: { browse: async (_: string, d: string) => { if (!pastas.has(d)) throw new Error() }, createDirectory: async (_: string, d: string) => { pastas.add(d) }, upload: async (_: string, d: string, f: File) => ({ path: `${d}/${f.name}` }) } } } }, documents: { Scene: { implementation: Scene }, Folder: { implementation: { create: async (d: any) => { const x = { ...doc(d), id: 'f' + folders.size, folder: d.folder ? folders.get(d.folder) : null }; folders.set(x.id, x); return x } } } } }
  try {
    await mod.receberMapas(zip)
    expect(falha).toBe('')
    expect(folders.map((f: any) => f.name)).toEqual(['Codex Arcano', 'Lugares', 'Vila', 'Outros locais'])
    expect([...pastas]).toEqual(['worlds/mesa', 'worlds/mesa/codex-arcano', 'worlds/mesa/codex-arcano/vale'])
    const s = scenes.get(arquivo.cenas[0].id)
    expect([s.navigation, scenes.get(arquivo.cenas[1].id).navigation]).toEqual([true, false])
    expect(s.walls.map((x: any) => x.c)).toEqual([[80, 100, 180, 100]])
    expect(s.levels.map((x: any) => x.background.src)).toEqual(['worlds/mesa/codex-arcano/vale/sala.webp'])
    s.name = 'Meu nome'; s.walls.set('minha', doc({ _id: 'minha' })); s.walls.delete(arquivo.cenas[0].paredes[0].id); folders.get('f2').name = 'Outro nome'
    resposta = { barra: true }
    await mod.receberMapas(zip)
    expect(conteudo).toMatch(/já existe, marque para atualizar/)
    expect(conteudo).not.toMatch(/ checked>\s*<span>/)
    expect([...s.walls.keys()]).toEqual(['minha'])
    resposta = marca(arquivo.cenas[0])
    await mod.receberMapas(zip)
    expect([...s.walls.keys()].sort()).toEqual([arquivo.cenas[0].paredes[0].id, 'minha'].sort())
    expect(s.name).toBe('Meu nome')
    expect([scenes.size, folders.size, falha]).toEqual([2, 4, ''])
    // O local ganhou o segundo mapa: a cena que já estava em "Outros locais" passa para a pasta dele, sem criar outra região
    const de = (id: string) => folders.get(scenes.get(id).folder?.id ?? scenes.get(id).folder)
    for (const x of scenes.values()) x.folder = folders.get(x.folder)
    const junto = structuredClone(arquivo); junto.cenas.forEach((c: any) => { c.pasta = ['Lugares', 'VÍLA', 'Pavio'] })
    resposta = {}
    scenes.get(arquivo.cenas[1].id).folder = { id: 'minha pasta', getFlag: () => undefined }
    await mod.importarMapas(junto, async () => new Blob(['x']))
    expect(folders.map((f: any) => f.name)).toEqual(['Codex Arcano', 'Lugares', 'Outro nome', 'Outros locais', 'Pavio'])
    expect(de(arquivo.cenas[0].id).name).toBe('Pavio')
    expect(scenes.get(arquivo.cenas[1].id).folder.id).toBe('minha pasta')
    resposta = null
    scenes.clear(); await mod.receberMapas(zip); expect(scenes.size).toBe(0)
  } finally { delete g.game; delete g.ui; delete g.foundry }
})
