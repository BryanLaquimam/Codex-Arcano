import { expect, it } from 'vitest'
import { blank, fromFile, toFile, type Entity, type Scene, type World } from '@shared/modelo'
import { anotar, apagados, fechar, itensDe, maisLuz, mudarTrato, paraLer, proximaDe, queSobra, seguinte, semPessoa, tratoCom } from '@shared/mesa'
import { AMBIENTES, frase, LISTAS, nomeNovo, nomesDo, NIVEIS, opcoesDe, somDe, TIPOS, type Ambiente, type Lista, type Pedido } from '@shared/improviso'
import { nomes, SONS } from '@shared/gerar'
import { anteriormente } from '@shared/mostrar'
import { paraJogadores } from '@shared/jogadores'
import { vEntity, vWorld } from '@shared/validar'
import { emTextos } from '@shared/comum'
import { sobrasDe } from '@shared/montagem'

const cena = (id: string, title: string, mais: Partial<Scene> = {}): Scene => ({ id, title, notes: '', cast: [], music: [], ...mais })
const sessao = (id: string, number: number | undefined, mais: Partial<Entity> = {}): Entity => ({ ...blank('sessao', id, id), number, ...mais })
const gente = (id: string, name: string, mais: Partial<Entity> = {}): Entity => ({ ...blank('personagem', id, name), ...mais })
const mundo: World = { id: 'm', name: 'M', tagline: '', system: '', theme: 'arte', color: '#112233', created: 1 }
let semente = 7
const sorte = () => (semente = (semente * 16807) % 2147483647) / 2147483647

it('a relação fica no personagem, e a sessão guarda uma linha com o começo e o fim', () => {
  const s = sessao('s1', 1, { play: { scene: 'c2', elapsedMs: 0, target: 100 } })
  const a = mudarTrato(gente('ana', 'Ana'), s, undefined, 3, 10)
  expect(a).toEqual({ trato: { grupo: 3 }, log: [{ at: 10, scene: 'c2', tipo: 'relacao', de: 'ana', era: 2, text: 'De Neutro para Simpatia' }] })
  const ana = gente('ana', 'Ana', { trato: a.trato })
  const b = mudarTrato(ana, { ...s, log: a.log }, undefined, 4, 11)
  expect(b.log?.map((x) => [x.era, x.text])).toEqual([[2, 'De Neutro para Confiança']])
  expect(mudarTrato(ana, { ...s, log: a.log }, undefined, 2).log).toBeUndefined()
  // Com um personagem só: vale por cima da do grupo, e voltar ao grupo apaga
  const c = mudarTrato(ana, s, 'pj', 0, 12)
  expect([tratoCom({ ...ana, trato: c.trato }, 'pj'), tratoCom({ ...ana, trato: c.trato }, 'outro'), c.log?.[0].pj]).toEqual([0, 3, 'pj'])
  expect(mudarTrato({ ...ana, trato: c.trato }, { ...s, log: c.log }, 'pj', undefined)).toEqual({ trato: { grupo: 3 }, log: undefined })
})
it('mostra quem apareceu pouco só quando a diferença é clara', () => {
  let s = sessao('s', 1)
  expect(apagados(s.luz, ['a', 'b']).size).toBe(0)
  for (let i = 0; i < 9; i++) s = { ...s, luz: maisLuz(s, 'a') }
  expect([s.luz, [...apagados(s.luz, ['a', 'b'])]]).toEqual([{ a: 5 }, ['b']])
})
it('pula as cenas feitas, as que foram embora e as que ficaram para depois', () => {
  const l = [cena('c1', 'a'), cena('c2', 'b'), cena('c3', 'c', { later: true }), cena('c4', 'd', { done: true })]
  expect([seguinte(l, 'c2'), seguinte(l, 'c1'), seguinte([l[1], l[2]], 'c2')]).toEqual(['c1', 'c2', undefined])
})
it('fechar leva o escolhido para a próxima, sem trocar o que já estava escrito', () => {
  const e = sessao('s2', 2, { scenes: [cena('c1', 'feita', { done: true }), cena('c2', 'ponte', { later: true }), cena('c3', 'fora'), cena('c4', '')], goals: [{ text: 'achar' }, { text: 'ok', done: true }] })
  const p = sessao('s3', 3, { scenes: [cena('c1', 'pronta')] })
  const { cenas, metas } = queSobra(e)
  expect([cenas.map((c) => c.title), metas.length, proximaDe([e, p, sessao('s4', 4), sessao('s1', 1)], e)?.id]).toEqual([['ponte', 'fora'], 1, 's3'])
  const r = fechar(e, p, [cenas[0]], metas, ' Foi assim ')
  expect([r.para!.scenes!.map((c) => [c.id, c.title, c.later, c.from]), r.para!.recap, r.para!.goals]).toEqual([[['c2', 'ponte', undefined, 's2'], ['c1', 'pronta', undefined, undefined]], 'Foi assim', [{ text: 'achar' }]])
  expect([r.de.done, r.de.resumo, r.de.scenes!.map((c) => c.moved)]).toEqual([true, 'Foi assim', [undefined, 's3', undefined, undefined]])
  expect(fechar(e, { ...p, recap: 'meu' }, [], [], 'x').para!.recap).toBe('meu')
  expect(fechar(sessao('x', undefined), undefined, [], [], '')).toEqual({ de: { done: true, resumo: undefined } })
  // O que ficou de fora ainda pode ser trazido depois
  expect(sobrasDe([{ ...e, ...r.de }, { ...p, ...r.para }], { ...p, ...r.para })?.cenas.map((c) => c.title)).toEqual(['fora'])
})
it('o texto dos jogadores não leva relação, nota solta nem o que ficou por fazer', () => {
  let e = sessao('s', 1, { scenes: [cena('c1', 'A festa', { done: true }), cena('c2', 'A emboscada')] })
  for (const n of [{ text: 'nota do mestre' }, { tipo: 'relacao' as const, text: 'De X para Y' }, { tipo: 'marcou' as const, text: 'chorou', pj: 'p' }, { tipo: 'descoberta' as const, text: 'o porão\nexiste', pj: 'p' }, { tipo: 'item' as const, text: 'Anel. Era do vilão.', pj: 'p' }]) e = { ...e, log: anotar(e, n) }
  const t = paraLer(e, (id) => (id === 'p' ? 'Pia' : undefined))
  expect(t).toBe('**O que aconteceu**\n\n- A festa\n\n**O que o grupo descobriu**\n\n- Pia: o porão existe\n\n**Itens**\n\n- Pia: Anel')
  expect([anteriormente(e).includes('De X para Y'), anteriormente({ ...e, resumo: t })]).toEqual([false, t])
  expect(itensDe([e, sessao('z', 2)], 'p').map((x) => x.text)).toEqual(['Anel. Era do vilão.'])
})
it('grava, lê, confere e não deixa nada disso ir para os jogadores', () => {
  const pj = gente('pj', 'Pia', { pj: true, hooks: [{ text: 'segredo do irmão', com: 'ana', done: true }], facts: [{ text: 'x', who: 'mesa' }] })
  const ana = gente('ana', 'Ana', { trato: { grupo: 1, pj: { pj: 4 } }, improv: 's' })
  const s = sessao('s', 1, { luz: { pj: 2 }, resumo: 'r', log: [{ at: 1, text: 't', tipo: 'relacao', pj: 'pj', de: 'ana', era: 2 }], scenes: [cena('c1', 'a', { later: true })] })
  for (const e of [pj, ana, s]) expect(vEntity(fromFile(toFile(e)))).toEqual({ ...e, body: '' })
  const w: World = { ...mundo, improviso: { ambiente: 'futuro', listas: { fala: ['Oi'] }, so: ['fala'] } }
  expect(vWorld(w)).toEqual(w)
  for (const ruim of [{ trato: { grupo: 9 } }, { trato: { pj: { '../x': 1 } } }, { log: [{ at: 1, text: '', tipo: 'constructor' }] }, { hooks: [{}] }, { luz: { a: 'x' } }]) expect(() => vEntity({ ...ana, ...ruim })).toThrow()
  for (const ruim of [{ ambiente: 'toString' }, { listas: { nada: [] } }, { so: ['x'] }]) expect(() => vWorld({ ...mundo, improviso: ruim })).toThrow()
  const copia = JSON.stringify(paraJogadores(w, [pj, ana, s], new Set(['pj', 'ana', 's'])))
  for (const x of ['trato', 'hooks', 'segredo do irmão', 'improv', 'luz', 'Oi']) expect(copia).not.toContain(x)
  const t = emTextos(w, [pj, ana, s], { cats: [], fichas: [] } as never).textos.map((x) => x.text).join('\n')
  for (const x of ['[[Pia]]: Confiança', '[x] segredo do irmão ([[Ana]])', 'Relação: t']) expect(t).toContain(x)
  expect(semPessoa(ana, 'pj').trato).toEqual({ grupo: 1 })
  expect(semPessoa(pj, 'ana').hooks).toEqual([{ text: 'segredo do irmão', done: true }])
  expect(semPessoa(s, 'pj')).toMatchObject({ log: [{ at: 1, text: 't', tipo: 'relacao', de: 'ana', era: 2 }] })
  expect(semPessoa(s, 'pj').luz).toBeUndefined()
})
it('improvisa sem repetir, em qualquer ambiente, e só usa nomes que existem', () => {
  const ents = [gente('a', 'Beta Um'), gente('p', 'Pia', { pj: true }), { ...blank('lugar', 'l', 'Doca Sete') }]
  const n = nomesDo(ents)
  for (const ambiente of [undefined, ...(Object.keys(AMBIENTES) as Ambiente[])]) for (const liga of [true, false]) for (const nivel of NIVEIS) for (const tipo of [undefined, ...TIPOS]) for (const k of Object.keys(LISTAS) as Lista[]) {
    const p: Pedido = { ambiente, liga, nivel, tipo }, ditas = new Set<string>(), todas = opcoesDe(k, p, mundo, n)
    const saiu = todas.map(() => frase(k, p, mundo, n, ditas, sorte))
    expect(new Set(todas).size).toBe(todas.length)
    expect(ditas.size).toBe(todas.length)
    expect(saiu.join()).not.toMatch(/[{}]|undefined/)
    if (!liga) expect(saiu.join()).not.toMatch(/Beta|Pia|Doca/)
    expect(frase(k, p, mundo, n, ditas, sorte)).toBeTruthy()
  }
  expect(opcoesDe('origem', { liga: true, nivel: 'Comum' }, mundo, { alguem: [], lugar: [], pj: [] }).join()).not.toContain('{')
  const meu = { improviso: { listas: { fala: ['Só esta', ' '] }, so: ['fala' as const] } }
  expect(opcoesDe('fala', { liga: false, nivel: 'Comum' }, meu, n)).toEqual(['Só esta'])
})
it('nomes não repetem nem copiam os do mundo', () => {
  const seed = ['Dona Cândida', 'Capitão Roque', 'Odete', 'Alma', 'Benta', 'Dália', 'Ercília', 'Marfa', 'Noêmia', 'Selma', 'Abel', 'Baltasar', 'Cosme', 'Dário', 'Eusébio', 'Lauro', 'Olavo', 'Quirino', 'Tadeu'].map((x, i) => gente('g' + i, x))
  for (const som of ['mundo', ...Object.keys(SONS)]) {
    const ditos = new Set<string>(), l = Array.from({ length: 150 }, () => nomeNovo(som, seed, ditos, sorte))
    expect(new Set(l).size, som).toBe(150)
    for (const e of seed) expect(l).not.toContain(e.name)
    expect(l.every((x) => /^\p{Lu}/u.test(x) && x.length <= 26), l.join()).toBe(true)
  }
  expect(nomes('hoje', 8)).toHaveLength(8)
  expect([somDe(undefined, true), somDe('atual', false), somDe(undefined, false)]).toEqual(['mundo', 'hoje', 'comum'])
})
