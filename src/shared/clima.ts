// @ts-expect-error o módulo do Foundry é JavaScript puro, e as contas ficam só nele
import * as base from '../../foundry/clima.mjs'
import type { Calendario, Data, Estacao } from './tempo'
import { numeroDoDia, qualEstacao } from './tempo'

export type Tempo = 'limpo' | 'nuvens' | 'nublado' | 'neblina' | 'vento' | 'chuva' | 'tempestade' | 'calor' | 'neve' | 'nevasca'
export type Ar = 'ameno' | 'quente' | 'frio' | 'chuvoso' | 'seco'
export interface ClimaDoDia { kind: Tempo; sorteado: Tempo; graus: number; ar: Ar }
export const CLIMAS = base.CLIMAS as Record<Tempo, { nome: string; texto: string; icone: [string, string]; cena: string }>
export const ARES = base.ARES as Record<Ar, { nome: string }>
export const arDe = base.arDe as (s?: Estacao) => Ar
export const escolher = base.escolher as (ar: Ar, r: number, fora?: Tempo) => Tempo
export const novaSemente = () => Math.floor(Math.random() * 2 ** 31)
/** O clima de um dia, ou nada se este mundo não usa clima */
export const clima = (c: Calendario, d: Data): ClimaDoDia | undefined => (c.weather ? base.climaDoDia(c.weather, numeroDoDia(c, d), d, qualEstacao(c, d)) : undefined)
/** Prende um dia num clima. Sem clima, o dia volta para o sorteio. */
export function fixar(c: Calendario, d: Data, kind?: Tempo): Calendario {
  if (!c.weather) return c
  const resto = (c.weather.fixed ?? []).filter((f) => f.date.y !== d.y || f.date.m !== d.m || f.date.d !== d.d)
  const fixed = kind ? [...resto, { date: { y: d.y, m: d.m, d: d.d }, kind }] : resto
  return { ...c, weather: { seed: c.weather.seed, ...(fixed.length ? { fixed } : {}) } }
}
export const resumo = (k: ClimaDoDia) => `${CLIMAS[k.kind].nome}, ${k.graus} °C`
