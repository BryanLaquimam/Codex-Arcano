import { expect, it } from 'vitest'
import { blank, fromFile, toFile, type Entity, type Scene, type World } from '@shared/modelo'
import { arredonda, emAberto, emCada, guardar, minutosDe, mover, NA_GAVETA, semCarta, semItem, semUso, sobrasDe, tirarDaGaveta, trazer } from '@shared/montagem'
import { trechos } from '@shared/mostrar'
import { paraJogadores } from '@shared/jogadores'
import { vEntity, vWorld } from '@shared/validar'
import { emTextos } from '@shared/comum'

const cena = (id: string, title: string, mais: Partial<Scene> = {}): Scene => ({ id, title, notes: '', cast: [], music: [], ...mais })
const sessao = (id: string, number: number, mais: Partial<Entity> = {}): Entity => ({ ...blank('sessao', id, id), number, ...mais })
const nomes = (l?: Scene[]) => (l ?? []).map((c) => c.title)

it('acha o que sobrou só na sessão logo antes, e só se ela já começou', () => {
  const s1 = sessao('s1', 1, { done: true, scenes: [cena('c1', 'velha')] })
  const s2 = sessao('s2', 2, { done: true, scenes: [cena('c1', 'feita', { done: true }), cena('c2', 'ponte'), cena('c3', ''), cena('c4', 'foi', { moved: 's9' })], goals: [{ text: 'cumprido', done: true }, { text: 'aberto' }, { text: ' ' }] })
  const s3 = sessao('s3', 3)
  const x = sobrasDe([s1, s2, s3], s3)!
  expect([x.de.id, nomes(x.cenas), x.metas.map((g) => g.text)]).toEqual(['s2', ['ponte'], ['aberto']])
  expect(sobrasDe([s1, { ...s2, done: undefined, scenes: [cena('c2', 'ponte')] }, s3], s3)).toBeUndefined()
  expect([sobrasDe([s1, s2, s3], { ...s3, done: true }), sobrasDe([s1, s2], s1), sobrasDe([s2], { ...s3, number: undefined })]).toEqual([undefined, undefined, undefined])
})
it('trazer copia com id novo, marca a de origem e não oferece de novo', () => {
  const s2 = sessao('s2', 2, { done: true, scenes: [cena('c1', 'ponte', { minutes: 50, cast: ['ana'], notes: 'roteiro' }), cena('c2', 'casa')], goals: [{ text: 'achar', pj: 'ana' }] })
  const s3 = sessao('s3', 3, { scenes: [cena('c1', 'farol')] })
  const x = sobrasDe([s2, s3], s3)!
  const r = trazer(s3, x, x.cenas, x.metas, undefined, false)
  expect(r.para.scenes.map((c) => [c.id, c.title, c.from])).toEqual([['c2', 'ponte', 's2'], ['c3', 'casa', 's2'], ['c1', 'farol', undefined]])
  expect(r.para.scenes[0]).toMatchObject({ minutes: 50, cast: ['ana'], notes: 'roteiro' })
  expect(r.de.scenes.map((c) => [c.title, c.moved])).toEqual([['ponte', 's3'], ['casa', 's3']])
  const de = { ...s2, ...r.de }, para = { ...s3, ...r.para }
  expect(sobrasDe([de, para], para)).toBeUndefined()
  // Se a sessão nova for excluída, as cenas voltam a estar por fazer na antiga
  expect(nomes(sobrasDe([{ ...de, scenes: emCada(de.scenes, (c) => semItem(c, 's3')) }, sessao('s4', 4)], sessao('s4', 4))!.cenas)).toEqual(['ponte', 'casa'])
  const g = trazer(s3, x, [x.cenas[1]], [], [cena('g1', 'antes')], true)
  expect([g.drawer!.map((c) => [c.id, c.title]), g.para.scenes, g.de.scenes.map((c) => c.moved)]).toEqual([[['g2', 'casa'], ['g1', 'antes']], s3.scenes, [undefined, NA_GAVETA]])
})
it('a gaveta guarda, devolve no lugar pedido e não aceita cena feita', () => {
  const m = { scenes: [cena('c1', 'a'), cena('c2', 'b', { done: true }), cena('c3', 'c')] }
  const g = guardar(m, 'c1')
  expect([nomes(g.scenes), g.drawer!.map((c) => [c.id, c.title])]).toEqual([['b', 'c'], [['g1', 'a']]])
  const v = tirarDaGaveta(g, 'g1', 1)
  expect([nomes(v.scenes), v.drawer, new Set(v.scenes.map((c) => c.id)).size]).toEqual([['b', 'a', 'c'], undefined, 3])
  expect(guardar(m, 'c2').scenes).toBe(m.scenes)
  expect([nomes(mover(m.scenes, 'c3', 0)), nomes(mover(m.scenes, 'nada', 0))]).toEqual([['c', 'a', 'b'], ['a', 'b', 'c']])
})
it('o tempo pula o que foi para outra sessão e anda de cinco em cinco', () => {
  expect(minutosDe([cena('c1', 'a', { minutes: 30 }), cena('c2', 'b', { minutes: 40, moved: 's3' }), cena('c3', 'c')])).toBe(30)
  expect([arredonda(-9), arredonda(47), arredonda(999), arredonda(999, 300)]).toEqual([5, 45, 240, 300])
})
it('em aberto junta pistas, ameaças e segredos do elenco, sem repetir o que já está em cena', () => {
  const w = { mysteries: [{ id: 'm1', title: 'Quem?', truth: '', clues: [{ id: 'a', text: 'cera azul' }, { id: 'b', text: 'achada', found: true }, { id: 'c', text: ' ' }] }, { id: 'm2', title: 'Resolvido', truth: '', done: true, clues: [{ id: 'a', text: 'x' }] }], threats: [{ id: 't', name: 'Noite', steps: ['um', 'dois'], done: 1 }, { id: 'u', name: 'Fim', steps: ['x'], done: 1 }] }
  const ana = { ...blank('personagem', 'ana', 'Ana'), facts: [{ text: 'mente', who: [] }, { text: 'sabido', who: 'mesa' as const }] }, bia = { ...blank('personagem', 'bia', 'Bia'), facts: [{ text: 'fora de cena', who: [] }] }
  const l = [cena('c1', 'x', { cast: ['ana'] })]
  expect(emAberto(w, [ana, bia], l).map((x) => x.text)).toEqual(['cera azul', 'dois', 'mente'])
  expect(emAberto(w, [ana, bia], [{ ...l[0], uses: [{ tipo: 'pista', de: 'm1', id: 'a', text: 'texto antigo' }, { tipo: 'segredo', de: 'ana', text: 'mente' }] }]).map((x) => x.text)).toEqual(['dois'])
  expect(emAberto({}, [], [])).toEqual([])
})
it('o que sai do mundo sai das cenas, e o resto fica igual', () => {
  const c = cena('c1', 'x', { cast: ['ana', 'bia'], map: 'praia', papers: ['carta'], uses: [{ tipo: 'segredo', de: 'ana', text: 's' }, { tipo: 'pista', de: 'm', id: 'a', text: 'p' }] })
  expect(semItem(c, 'ana')).toMatchObject({ cast: ['bia'], uses: [{ tipo: 'pista' }] })
  expect('map' in semItem(c, 'praia')).toBe(false)
  expect([semItem(c, 'zeca') === c, semCarta(c, 'outra') === c, semUso(c, 'pista', 'm', 'b') === c, 'papers' in semCarta(c, 'carta'), semUso(c, 'pista', 'm').uses!.length]).toEqual([true, true, true, false, 1])
  const l = [c]
  expect([emCada(l, (x) => x) === l, emCada(undefined, (x) => x)]).toEqual([true, undefined])
})
it('os campos novos vão ao disco e voltam, e o que é estranho é recusado', () => {
  const c = cena('c1', 'x', { map: 'praia', papers: ['carta-2'], from: 's1', moved: NA_GAVETA, uses: [{ tipo: 'pista', de: 'm', id: 'a', text: 'p' }] })
  const e = sessao('s2', 2, { scenes: [c], goals: [{ text: 'g', moved: 's3' }] })
  expect(fromFile(toFile(vEntity(e)))).toMatchObject({ scenes: [c], goals: e.goals })
  const w: World = { id: 'w', name: 'W', tagline: '', system: '', theme: 'arte', color: '#d9a441', created: 1, drawer: [c] }
  expect(vWorld(w).drawer).toEqual([c])
  for (const ruim of [{ map: '../x' }, { moved: '**' }, { uses: [{ tipo: 'nada', de: 'm', text: '' }] }, { papers: ['a/b'] }]) expect(() => vEntity({ ...e, scenes: [{ ...c, ...ruim }] })).toThrow()
  // A gaveta é do mestre
  expect('drawer' in paraJogadores(w, [], new Set()).world).toBe(false)
  expect(emTextos(w, [], { cats: [], fichas: [] }).textos.find((t) => t.path === 'Gaveta de cenas.md')?.text).toContain('Pista: p')
})
it('separa o resumo do que não é para ler em voz alta', () => {
  const l = trechos('> Pode mostrar.\n> Imagem: x\n\n## A carta\n\nEles **subiram**.\n\nDepois desceram.\n\n---\n\n## Para colar\n\n```html\n<p>## não é título</p>\n```\n\n| A | B |\n| - | - |\n| 1 | 2 |\n\nFim.')
  expect(l.map((t) => [t.vai, t.porque])).toEqual([[false, 'Aviso no topo'], [true, undefined], [false, 'Código para colar'], [false, 'Tabela'], [true, undefined]])
  expect(l[1].text).toBe('## A carta\n\nEles **subiram**.\n\nDepois desceram.')
  expect(l[2].text).toBe('## Para colar\n\n```html\n<p>## não é título</p>\n```')
  expect(trechos('Só texto.\n\n> fala no meio')).toEqual([{ text: 'Só texto.\n\n> fala no meio', vai: true }])
  expect(trechos('texto\n```\nsem fim').map((t) => t.text)).toEqual(['texto', '```\nsem fim\n```'])
  expect(trechos('  \n')).toEqual([])
})
