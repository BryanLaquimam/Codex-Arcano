import { describe, expect, it } from 'vitest'
import { alerta, ajustar, CALENDARIOS, dataDoNumero, estacao, fase, noDia, nomeDaFase, numeroDoDia, porExtenso, semana, somar, type Calendario } from '@shared/tempo'
import { anteriormente } from '@shared/mostrar'
import { blank, fromFile, toFile } from '@shared/modelo'
import { vCalendar, vEntity, vMostra, vWorld } from '@shared/validar'

const nosso = CALENDARIOS[1].make()
const estranho: Calendario = { ...nosso, months: [{ name: 'A', days: 1 }, { name: 'B', days: 13 }, { name: 'C', days: 400 }], weekdays: ['x', 'y', 'z'], first: 1, seasons: [{ name: 'E', m: 2, d: 5 }], leap: { every: 3, m: 0 } }
describe('calendário', () => {
  it('conta os dias nos dois sentidos, com anos negativos e bissextos', () => {
    for (const c of [nosso, estranho]) for (let n = -3000; n < 3000; n++) expect(numeroDoDia(c, dataDoNumero(c, n))).toBe(n)
  })
  it('bate com o calendário de verdade', () => {
    // 1/1/2001 foi segunda; a conta de quatro em quatro anos vale entre 1901 e 2099
    const c = { ...nosso, first: 0 }
    c.first = (((1 - semana(c, { y: 2001, m: 0, d: 1 })) % 7) + 7) % 7
    for (const [y, m, d] of [[2026, 11, 29], [2024, 1, 29], [1999, 6, 4]]) expect(semana(c, { y, m, d })).toBe(new Date(y, m, d).getDay())
    expect(somar(c, { y: 2024, m: 1, d: 28 }, 2)).toEqual({ y: 2024, m: 2, d: 1 })
    expect(porExtenso(c, { y: 2026, m: 11, d: 29 })).toBe('Terça, 29 de Dezembro de 2026')
  })
  it('luas, estações, datas repetidas e datas que sobraram', () => {
    const l = { name: 'L', cycle: 30, shift: 10, color: '#ffffff' }
    expect([fase(nosso, l, dataDoNumero(nosso, 10)), nomeDaFase(fase(nosso, l, dataDoNumero(nosso, 25)))]).toEqual([0, 'Cheia'])
    expect([estacao(nosso, { y: 1, m: 0, d: 1 }), estacao(nosso, { y: 1, m: 5, d: 21 })]).toEqual(['Verão', 'Inverno'])
    expect(noDia([{ id: 'a', title: 'a', text: '', yearly: true, date: { y: 5, m: 1, d: 2 } }], { y: 9, m: 1, d: 2 })).toHaveLength(1)
    expect(noDia([{ id: 'a', title: 'a', text: '', yearly: true, date: { y: 5, m: 1, d: 2 } }], { y: 4, m: 1, d: 2 })).toHaveLength(0)
    expect(ajustar(nosso, { y: 2023, m: 40, d: 99 })).toEqual({ y: 2023, m: 11, d: 31 })
  })
})
it('avisa quando o mistério só tem uma pista', () => {
  const p = (id: string, found?: boolean) => ({ id, text: '', found })
  expect(alerta({ id: 'a', title: '', truth: '', clues: [p('1')] })).toContain('Só uma')
  expect(alerta({ id: 'a', title: '', truth: '', clues: [p('1'), p('2')] })).toBeUndefined()
  expect(alerta({ id: 'a', title: '', truth: '', clues: [p('1', true), p('2', true)] })).toContain('todas')
  expect(alerta({ id: 'a', title: '', truth: '', clues: [], done: true })).toBeUndefined()
})
it('o resumo só usa o que a pessoa escreveu ou marcou', () => {
  const e = { ...blank('sessao', 's', 'S'), scenes: [{ id: 'c1', title: 'Feita', notes: 'SEGREDO', cast: [], music: [], done: true }, { id: 'c2', title: 'Não', notes: '', cast: [], music: [] }], goals: [{ text: 'Meta', done: true }], log: [{ at: 1, text: 'nota' }] }
  const t = anteriormente(e)
  expect(['Feita', 'Meta', 'nota'].every((x) => t.includes(x)) && !t.includes('SEGREDO') && !t.includes('Não')).toBe(true)
  expect(anteriormente({ ...e, body: 'Meu texto' })).toBe('Meu texto')
  expect(fromFile(toFile(vEntity({ ...e, recap: 'r', refs: ['magias/luz', 'livro:x:3'] })))).toMatchObject({ log: e.log, recap: 'r', refs: ['magias/luz', 'livro:x:3'] })
})
it('o mundo volta inteiro da conferência, e o estranho é recusado', () => {
  const w = { id: 'a', name: 'A', tagline: '', system: '', theme: 'arte', color: '#ffffff', created: 1, calendar: estranho, board: { x: [1, 2] }, events: [{ id: 'e', date: { y: -5, m: 0, d: 1 }, title: 't', text: '' }], threats: [{ id: 't', name: 'n', steps: ['a'], done: 1 }], mysteries: [{ id: 'm', title: '', truth: '', clues: [{ id: 'p', text: '', found: true }] }], handouts: [{ id: 'h', paper: 'carta', title: '', text: '', sign: '' }] }
  expect(vWorld(w)).toEqual(w)
  expect(() => vCalendar({ ...estranho, months: [] })).toThrow()
  expect(() => vCalendar({ ...estranho, moons: [{ name: '', cycle: 0, shift: 0, color: '#ffffff' }] })).toThrow()
  expect(() => vMostra({ kind: 'imagem', theme: 'arte', color: '#ffffff', world: 'a', image: '../x.png' })).toThrow()
  expect(Object.keys(vMostra({ kind: 'texto', theme: 'arte', color: '#ffffff', title: 'a', text: 'b', segredo: 'x' }))).not.toContain('segredo')
})
