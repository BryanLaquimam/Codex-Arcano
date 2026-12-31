import { expect, it } from 'vitest'
import { paraMapas, type Cena } from '@shared/cena'
import type { Entity, World } from '@shared/modelo'
import { abrirVao, lerPlanta, lugarDa, naImagem } from '@shared/planta'
import { vEntity } from '@shared/validar'
// @ts-expect-error módulo do Foundry, sem tipos
import * as mod from '../foundry/cenas.mjs'

const base = { quadrados: [20, 10], paredes: [[2, 2, 18, 2], [2, 2, 2, 8], [2, 8, 18, 8], [18, 2, 18, 8]] }
const ler = (o: object = {}) => lerPlanta(JSON.stringify({ ...base, ...o }))
const w = { id: 'vale', name: 'Vale' } as World
const mapa = (c: Partial<Cena>): Entity => ({ id: 'm', kind: 'mapa', name: 'm', subtitle: '', tags: [], updated: 1, body: '', fields: [], facts: [], links: [], image: 'm.webp', cena: { w: 2000, h: 1000, grade: { tipo: 'quadrada', px: 100, x: 0, y: 0 }, paredes: [], luzes: [], zonas: [], escuro: 0, ...c } }) as Entity

it('porta e janela abrem o vão na parede, até quando pegam duas paredes seguidas', () => {
  const p = ler({ portas: [[8, 2, 10, 2, 'portão de ferro']], janelas: [[2, 6, 2, 5]] })
  expect(p.paredes.filter((x) => x.t === 'parede').map((x) => x.a)).toEqual([[2, 2, 8, 2], [10, 2, 18, 2], [2, 2, 2, 5], [2, 6, 2, 8], [2, 8, 18, 8], [18, 2, 18, 8]])
  expect(p.estranhos).toEqual([])
  expect(p.paredes.find((x) => x.t === 'porta')).toEqual({ a: [8, 2, 10, 2], t: 'porta', feita: 'metal', dupla: true })
  expect(abrirVao([{ a: [0, 0, 5, 0], t: 'parede' }, { a: [5, 0, 9, 0], t: 'parede' }], [4, 0, 6, 0], 0.1).map((x) => x.a)).toEqual([[0, 0, 4, 0], [6, 0, 9, 0]])
  expect(abrirVao([{ a: [0, 1, 9, 1], t: 'parede' }], [4, 0, 6, 0], 0.1)).toHaveLength(1)
})
it('tipos, estantes, móveis e luzes; o que não conhece vira o comum e é avisado', () => {
  const p = ler({ paredes: [[0, 0, 5, 0, 'moita']], portas: [[0, 5, 1, 5, 'secreta aberta'], [3, 5, 4, 5, 'trancada aberta'], [6, 5, 7, 5, 'pintada'], [8, 5, 9, 5, 'porta giratória']], estantes: [[1, 1, 2, 3]], moveis: [[4, 4, 6, 5]], luzes: [[3, 3, 'vela'], [4, 4, 'fogo', 9, '#FF0000'], [5, 5, 'holofote'], [6, 6]] })
  expect(p.paredes.map((x) => x.t).join(' ')).toBe('mato secreta trancada porta porta pedra pedra pedra pedra mureta mureta mureta mureta')
  expect(p.paredes.slice(1, 5).map(({ a: _, ...x }) => x)).toEqual([{ t: 'secreta', aberta: true }, { t: 'trancada', feita: 'madeira' }, { t: 'porta' }, { t: 'porta', feita: 'madeira' }])
  expect(p.luzes).toEqual([{ x: 3, y: 3, t: 'vela', r: 4 }, { x: 4, y: 4, t: 'fogueira', r: 9, cor: '#ff0000' }, { x: 5, y: 5, t: 'tocha', r: 6 }, { x: 6, y: 6, t: 'tocha', r: 6 }])
  expect(p.estranhos).toEqual(['giratoria', 'holofote'])
})
it('encaixe: mapa inteiro, um pedaço dele, ou sem esticar', () => {
  expect(lugarDa(ler(), 2000, 1000)).toEqual({ x: 0, y: 0, w: 2000, h: 1000 })
  expect(lugarDa(ler({ canto: [20, 10], mapa: [40, 20] }), 4000, 2000)).toEqual({ x: 2000, y: 1000, w: 2000, h: 1000 })
  expect(lugarDa(ler(), 1000, 1000)).toEqual({ x: 0, y: 250, w: 1000, h: 500 })
  expect(naImagem(ler({ luzes: [[1, 1]] }), { x: 100, y: 50, w: 400, h: 200 })).toMatchObject({ paredes: [{ a: [140, 90, 460, 90] }, {}, {}, {}], luzes: [{ x: 120, y: 70 }] })
})
it('arquivo errado é recusado com uma explicação', () => {
  expect(() => lerPlanta('oi')).toThrow(/não é uma planta/)
  expect(() => lerPlanta('[]')).toThrow(/não é uma planta/)
  expect(() => ler({ paredes: [] })).toThrow(/nenhuma parede/)
  expect(() => ler({ paredes: [[1, 2, 3]] })).toThrow(/quatro números/)
  expect(() => ler({ paredes: [[1, 2, 'x', 4]] })).toThrow(/não é um número/)
  expect(() => ler({ paredes: [[1, 2, 1e9, 4]] })).toThrow()
  expect(() => ler({ quadrados: [0, 5] })).toThrow(/quadrados/)
  expect(() => ler({ versao: 2 })).toThrow(/mais nova/)
  expect(() => ler({ paredes: Array.from({ length: 4001 }, () => [0, 0, 1, 1]) })).toThrow()
  expect(lerPlanta('\uFEFF' + JSON.stringify(base)).paredes).toHaveLength(4)
})
it('chega ao Foundry com porta, pedra e luz do jeito certo', () => {
  const n = naImagem(ler({ portas: [[8, 2, 10, 2, 'dupla aberta'], [2, 4, 2, 5, 'ferro trancada'], [5, 8, 6, 8, 'pintada']], janelas: [[12, 2, 14, 2]], estantes: [[4, 4, 5, 6]], luzes: [[3, 3, 'luar'], [4, 4, 'vela']] }), { x: 0, y: 0, w: 2000, h: 1000 })
  const e = mapa(n)
  expect(vEntity(JSON.parse(JSON.stringify(e))).cena).toEqual(e.cena)
  expect(() => vEntity({ ...e, cena: { ...e.cena!, paredes: [{ a: [0, 0, 1, 1], t: 'porta', feita: '../x' as never }] } })).toThrow()
  const { arquivo } = paraMapas(w, [e], new Set(['m']))
  expect(arquivo.versao).toBe(2)
  expect(paraMapas(w, [mapa({ paredes: [{ a: [0, 0, 9, 9], t: 'porta' }] })], new Set(['m'])).arquivo.versao).toBe(1)
  expect(() => mod.conferir(JSON.parse(JSON.stringify(arquivo)))).not.toThrow()
  const ruim = structuredClone(arquivo) as any; ruim.cenas[0].paredes[0].feita = 'constructor'
  expect(() => mod.conferir(ruim)).toThrow()
  expect(mod.avisos({ versao: 3, cenas: [] }, { geracao: 14, sistema: { type: 1, distance: 5 }, titulo: 'X' }).para).toMatch(/Atualize/)
  const c = mod.conteudo(arquivo.cenas[0], { x: 0, y: 0, distancia: 1.5, imagem: (i: string) => i })
  const de = (x: number, y: number) => c.walls.find((p: any) => p.c[0] === x && p.c[1] === y && p.door)
  expect(de(800, 200)).toMatchObject({ door: 1, ds: 1, doorSound: 'woodHeavy', animation: { type: 'swing', double: true } })
  expect(de(200, 400)).toMatchObject({ door: 1, ds: 2, doorSound: 'metal', animation: { double: false } })
  expect(de(500, 800)).not.toHaveProperty('animation')
  expect(c.walls.find((p: any) => p.c[0] === 1200 && !p.door && p.sight === 0)).toMatchObject({ move: 20, light: 0, sound: 20 })
  expect(c.walls.filter((p: any) => p.sight === 10 && p.move === 20)).toHaveLength(4)
  expect(c.lights.map((l: any) => [l.config.dim, l.config.bright, l.config.alpha])).toEqual([[18, 0, 0.15], [6, 2.4, 0.22]])
})
it('o exemplo do guia funciona e não tem palavra desconhecida', async () => {
  const { readFile } = await import('node:fs/promises')
  const bloco = /```json\r?\n([\s\S]*?)```/.exec((await readFile('docs/guia.md', 'utf8')).split('### Trazer a planta')[1])![1]
  const p = lerPlanta(bloco)
  expect(p.estranhos).toEqual([])
  expect(p.paredes.filter((x) => x.t === 'trancada')).toEqual([{ a: [6, 14, 8, 14], t: 'trancada', feita: 'metal', dupla: true }])
  expect(p.luzes.map((l) => l.t)).toEqual(['lampiao', 'vela', 'luar'])
})
