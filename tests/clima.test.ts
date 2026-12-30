import { expect, it } from 'vitest'
import { ARES, arDe, clima, CLIMAS, escolher, fixar, type Ar, type Tempo } from '@shared/clima'
import { calendarioParaFoundry } from '@shared/foundry'
import { paraJogadores } from '@shared/jogadores'
import type { World } from '@shared/modelo'
import { CALENDARIOS, dataDoNumero, estacao, somar, type Calendario } from '@shared/tempo'
import { vCalendar } from '@shared/validar'

const c: Calendario = { ...CALENDARIOS[1].make(), weather: { seed: 1234 } }
const dias = (k: Calendario, n = 4000) => Array.from({ length: n }, (_, i) => { const d = dataDoNumero(k, i - 500); return { d, k: clima(k, d)! } })
it('o mesmo dia dá sempre o mesmo clima, e outra semente muda', () => {
  expect(dias(c)).toEqual(dias(c))
  expect(dias({ ...c, weather: { seed: 99 } }).map((x) => x.k.kind)).not.toEqual(dias(c).map((x) => x.k.kind))
  expect(clima(CALENDARIOS[1].make(), c.today)).toBeUndefined()
})
it('segue a estação', () => {
  for (const { d, k } of dias(c)) {
    const e = estacao(c, d)
    if (e === 'Verão') expect(['neve', 'nevasca']).not.toContain(k.kind)
    if (e === 'Inverno') expect(k.kind).not.toBe('calor')
    if (k.kind === 'neve' || k.kind === 'nevasca') expect(k.graus).toBeLessThan(2)
    if (k.kind === 'chuva') expect(k.graus).toBeGreaterThan(0)
  }
  expect(new Set(dias(c).map((x) => x.k.kind)).size).toBe(Object.keys(CLIMAS).length)
  expect(['Verão', 'Inverno', 'Estação das Chuvas', 'Estiagem', 'Outono'].map((name) => arDe({ name, m: 0, d: 1 }))).toEqual(['quente', 'frio', 'chuvoso', 'seco', 'ameno'])
  expect(arDe({ name: 'Inverno', m: 0, d: 1, ar: 'ameno' })).toBe('ameno')
})
it('a chance de cada clima sai perto do combinado, e o clima dura mais de um dia às vezes', () => {
  const k = { ...c, seasons: [] }
  const l = dias(k, 20000).map((x) => x.k.kind)
  const pesos = (ARES.ameno as unknown as { pesos: Record<string, number> }).pesos
  for (const [n, p] of Object.entries(pesos)) expect(Math.abs((l.filter((x) => x === n).length / l.length) * 100 - p)).toBeLessThan(3)
  const seguidos = l.filter((x, i) => x === l[i - 1]).length / l.length
  expect(seguidos).toBeGreaterThan(0.4)
  for (const ar of Object.keys(ARES) as Ar[]) for (const fora of Object.keys(CLIMAS) as Tempo[]) for (const r of [0, 0.5, 0.999999]) expect(escolher(ar, r, fora)).not.toBe(fora)
})
it('dá para escolher o clima de um dia e voltar ao sorteio', () => {
  const d = c.today
  const f = fixar(c, d, 'nevasca')
  expect(clima(f, d)!.kind).toBe('nevasca')
  expect(clima(f, somar(c, d, 1))).toEqual(clima(c, somar(c, d, 1)))
  expect(fixar(f, d)).toEqual(c)
})
it('o clima passa na conferência, vai para o Foundry e não vai na versão dos jogadores', () => {
  const f = { ...fixar(c, c.today, 'neve'), seasons: [{ name: 'X', m: 0, d: 1, ar: 'seco' as const }] }
  expect(vCalendar(f)).toEqual(f)
  expect(() => vCalendar({ ...f, weather: { seed: 1, fixed: [{ date: c.today, kind: 'toString' }] } })).toThrow()
  const w = { id: 'm', name: 'M', tagline: '', system: '', theme: 'arte', color: '#ffffff', created: 1, calendar: f } as World
  expect(calendarioParaFoundry(w)!.cal.weather).toEqual(f.weather)
  expect(paraJogadores(w, [], new Set()).world.calendar).not.toHaveProperty('weather')
})
