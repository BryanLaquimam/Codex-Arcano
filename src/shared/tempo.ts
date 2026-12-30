import type { Who } from './modelo'
import type { Ar, Tempo } from './clima'

/** Calendário inventado: meses, dias da semana, luas e estações do mundo */
export interface Data { y: number; m: number; d: number }
export interface Lua { name: string; cycle: number; shift: number; color: string }
/** ar: como é o tempo nela. Sem isso, o nome da estação decide. */
export interface Estacao { name: string; m: number; d: number; ar?: Ar }
export interface Calendario {
  era: string
  months: { name: string; days: number }[]
  weekdays: string[]
  /** Dia da semana do primeiro dia do ano 0 */
  first: number
  moons: Lua[]
  seasons: Estacao[]
  /** De quantos em quantos anos um mês ganha um dia */
  leap?: { every: number; m: number }
  /** Clima de cada dia: sai da semente, menos nos dias que a pessoa escolheu */
  weather?: { seed: number; fixed?: { date: Data; kind: Tempo }[] }
  today: Data
}
export interface Evento { id: string; date: Data; title: string; text: string; known?: boolean; yearly?: boolean; to?: string }
/** Relógio de ameaça: o que o vilão faz se ninguém impedir, passo a passo */
export interface Ameaca { id: string; name: string; steps: string[]; done: number; to?: string }
export interface Pista { id: string; text: string; to?: string; found?: boolean }
export interface Misterio { id: string; title: string; truth: string; clues: Pista[]; done?: boolean }
export type Papel = 'carta' | 'bilhete' | 'cartaz' | 'jornal'
export const PAPEIS: Record<Papel, string> = { carta: 'Carta', bilhete: 'Bilhete', cartaz: 'Cartaz', jornal: 'Jornal' }
export interface Entrega { id: string; paper: Papel; title: string; text: string; sign: string; image?: string }
export type TipoNota = 'promessa' | 'descoberta' | 'marcou' | 'item' | 'relacao'
/** pj: de qual personagem de jogador; de: com quem era a conversa; era: como a relação estava no começo da sessão */
export interface Anotada { at: number; text: string; scene?: string; tipo?: TipoNota; pj?: string; de?: string; era?: number; /** A página do item, quando ele tem uma */ item?: string }
export type { Who }

const mod = (a: number, b: number) => ((a % b) + b) % b
export const diasNoMes = (c: Calendario, y: number, m: number) => (c.months[m]?.days ?? 0) + (c.leap && c.leap.m === m && mod(y, c.leap.every) === 0 ? 1 : 0)
const ano = (c: Calendario) => c.months.reduce((n, m) => n + m.days, 0)
const antes = (c: Calendario, y: number) => y * ano(c) + (c.leap ? Math.floor((y - 1) / c.leap.every) + 1 : 0)
/** Dias corridos desde o primeiro dia do ano 0 */
export function numeroDoDia(c: Calendario, d: Data): number {
  let n = antes(c, d.y)
  for (let i = 0; i < d.m; i++) n += diasNoMes(c, d.y, i)
  return n + d.d - 1
}
export function dataDoNumero(c: Calendario, n: number): Data {
  let y = Math.floor(n / (ano(c) || 1))
  while (antes(c, y) > n) y--
  while (antes(c, y + 1) <= n) y++
  let r = n - antes(c, y)
  let m = 0
  while (m < c.months.length - 1 && r >= diasNoMes(c, y, m)) r -= diasNoMes(c, y, m++)
  return { y, m, d: r + 1 }
}
export const somar = (c: Calendario, d: Data, days: number) => dataDoNumero(c, numeroDoDia(c, d) + days)
/** Traz para dentro do calendário uma data que ficou de fora depois de mudar os meses */
export function ajustar(c: Calendario, d: Data): Data {
  const m = Math.min(Math.max(d.m, 0), c.months.length - 1)
  return { y: d.y, m, d: Math.min(Math.max(d.d, 1), diasNoMes(c, d.y, m)) }
}
export const semana = (c: Calendario, d: Data) => mod(numeroDoDia(c, d) + c.first, c.weekdays.length || 1)
export const compara = (a: Data, b: Data) => a.y - b.y || a.m - b.m || a.d - b.d
/** 0 é lua nova, 0,5 é cheia */
export const fase = (c: Calendario, l: Lua, d: Data) => mod(numeroDoDia(c, d) - l.shift, l.cycle) / l.cycle
export const nomeDaFase = (f: number) => ['Nova', 'Crescente', 'Quarto crescente', 'Quase cheia', 'Cheia', 'Começa a minguar', 'Quarto minguante', 'Minguante'][Math.round(f * 8) % 8]
export const estacao = (c: Calendario, d: Data): string | undefined => qualEstacao(c, d)?.name
export function qualEstacao(c: Calendario, d: Data): Estacao | undefined {
  const l = [...c.seasons].sort((a, b) => a.m - b.m || a.d - b.d)
  return (l.filter((s) => s.m < d.m || (s.m === d.m && s.d <= d.d)).at(-1) ?? l.at(-1))
}
export const porExtenso = (c: Calendario, d: Data) => `${c.weekdays.length ? c.weekdays[semana(c, d)] + ', ' : ''}${d.d} de ${c.months[d.m]?.name ?? '?'} de ${d.y}${c.era ? ' ' + c.era : ''}`
export const curta = (c: Calendario, d: Data) => `${d.d} de ${c.months[d.m]?.name ?? '?'}, ${d.y}`
export const noDia = (l: Evento[], d: Data) => l.filter((e) => e.date.m === d.m && e.date.d === d.d && (e.date.y === d.y || (e.yearly && d.y > e.date.y)))

const lua = (name: string, cycle: number): Lua => ({ name, cycle, shift: 0, color: '#dfe6f0' })
const mk = (months: [string, number][], weekdays: string[], seasons: Estacao[], moons: Lua[], leap?: Calendario['leap']): Calendario => ({ era: '', months: months.map(([name, days]) => ({ name, days })), weekdays, first: 0, moons, seasons, today: { y: 1, m: 0, d: 1 }, ...(leap ? { leap } : {}) })
export const CALENDARIOS: { name: string; about: string; make: () => Calendario }[] = [
  { name: 'Simples', about: 'Doze meses de 30 dias para você batizar, semana de sete dias e uma lua', make: () => mk(Array.from({ length: 12 }, (_, i) => [`Mês ${i + 1}`, 30]), Array.from({ length: 7 }, (_, i) => `Dia ${i + 1}`), [{ name: 'Primavera', m: 2, d: 1 }, { name: 'Verão', m: 5, d: 1 }, { name: 'Outono', m: 8, d: 1 }, { name: 'Inverno', m: 11, d: 1 }], [lua('Lua', 30)]) },
  { name: 'Como o nosso', about: 'Janeiro a dezembro, de domingo a sábado', make: () => mk([['Janeiro', 31], ['Fevereiro', 28], ['Março', 31], ['Abril', 30], ['Maio', 31], ['Junho', 30], ['Julho', 31], ['Agosto', 31], ['Setembro', 30], ['Outubro', 31], ['Novembro', 30], ['Dezembro', 31]], ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'], [{ name: 'Outono', m: 2, d: 20 }, { name: 'Inverno', m: 5, d: 21 }, { name: 'Primavera', m: 8, d: 22 }, { name: 'Verão', m: 11, d: 21 }], [lua('Lua', 29.5)], { every: 4, m: 1 }) }
]
/** O que preocupa num mistério ainda aberto */
export function alerta(m: Misterio): string | undefined {
  if (m.done) return
  if (!m.clues.length) return 'Ainda sem pistas'
  if (m.clues.length === 1) return 'Só uma pista: se eles perderem essa, o mistério trava'
  if (m.clues.filter((p) => !p.found).length === 0) return 'Já acharam todas as pistas e ainda não resolveram'
}
