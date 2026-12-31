import { extrasDaPorta, LUZES, PORTAS, type Luz, type Parede, type TipoLuz } from './cena'
import { fold } from './modelo'

/**
 * Planta: as medidas de um mapa num arquivo de texto (JSON), feitas por quem desenhou.
 * Tudo em quadrados da planta. O arquivo pode vir de outra pessoa, então nada dele é usado sem conferir.
 */
export interface Planta {
  quadrados: [number, number]
  /** A planta é só um pedaço do mapa: onde ela começa e o tamanho do mapa inteiro */
  canto?: [number, number]; mapa?: [number, number]
  paredes: Parede[]; luzes: Luz[]
  /** O que estava escrito e não foi reconhecido */
  estranhos: string[]
}
export interface Lugar { x: number; y: number; w: number; h: number }
type Trecho = Parede['a']
const MAX = 4000

const PALAVRAS: Record<string, Partial<Parede>> = {
  parede: { t: 'parede' }, pedra: { t: 'pedra' }, estante: { t: 'pedra' }, coluna: { t: 'pedra' }, pilar: { t: 'pedra' }, janela: { t: 'janela' },
  mureta: { t: 'mureta' }, movel: { t: 'mureta' }, balcao: { t: 'mureta' }, mato: { t: 'mato' }, moita: { t: 'mato' }, nevoa: { t: 'mato' },
  porta: { t: 'porta' }, portao: { t: 'porta', dupla: true }, trancada: { t: 'trancada' }, secreta: { t: 'secreta' }, dupla: { dupla: true }, aberta: { aberta: true },
  madeira: { feita: 'madeira' }, ferro: { feita: 'metal' }, metal: { feita: 'metal' }, correr: { feita: 'correr' }, automatica: { feita: 'correr' }, pintada: { feita: undefined }
}
const LIGACAO = new Set(['de', 'do', 'da', 'com', 'e', 'em'])
const LUZ: Record<string, TipoLuz> = { ...Object.fromEntries(Object.keys(LUZES).map((k) => [k, k as TipoLuz])), fogo: 'fogueira', lareira: 'fogueira', lua: 'luar', dia: 'janela' }

const erro = (m: string): never => { throw new Error(m) }
const numero = (v: unknown, onde: string) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 2000 ? v : erro(`Em "${onde}" há uma medida que não é um número.`))
const par = (v: unknown, onde: string, min: number): [number, number] => {
  if (!Array.isArray(v) || v.length !== 2) return erro(`"${onde}" precisa de dois números, como [42, 28].`)
  const [a, b] = [numero(v[0], onde), numero(v[1], onde)]
  return a >= min && b >= min ? [a, b] : erro(`"${onde}" precisa de números maiores.`)
}

/** Tira da parede o pedaço em que há porta ou janela, mesmo que ele atravesse duas paredes seguidas */
export function abrirVao(l: Parede[], [x1, y1, x2, y2]: Trecho, folga: number): Parede[] {
  return l.flatMap((p) => {
    const [a, b, c, d] = p.a, n = Math.hypot(c - a, d - b)
    if (p.t !== 'parede' || n < 1e-9) return [p]
    const [ux, uy] = [(c - a) / n, (d - b) / n]
    const fora = (x: number, y: number) => Math.abs((x - a) * uy - (y - b) * ux), em = (x: number, y: number) => (x - a) * ux + (y - b) * uy
    if (fora(x1, y1) > folga || fora(x2, y2) > folga) return [p]
    const [t1, t2] = [em(x1, y1), em(x2, y2)].sort((m, o) => m - o)
    if (t2 <= 1e-6 || t1 >= n - 1e-6) return [p]
    const no = (t: number): [number, number] => [a + ux * t, b + uy * t]
    return [...(t1 > 1e-6 ? [{ ...p, a: [a, b, ...no(t1)] as Trecho }] : []), ...(t2 < n - 1e-6 ? [{ ...p, a: [...no(t2), c, d] as Trecho }] : [])]
  })
}

export function lerPlanta(texto: string): Planta {
  let o: Record<string, unknown>
  try { o = JSON.parse(texto.replace(/^\uFEFF/, '')) } catch { return erro('Este arquivo não é uma planta: o texto dele não está no formato JSON.') }
  if (!o || typeof o !== 'object' || Array.isArray(o) || !o.quadrados || !o.paredes) return erro('Este arquivo não é uma planta: faltam "quadrados" e "paredes". O guia mostra um exemplo.')
  if (typeof o.versao === 'number' && o.versao > 1) return erro('Esta planta é de uma versão mais nova. Atualize o aplicativo.')
  const estranhos = new Set<string>()
  const lista = (k: string): unknown[][] => {
    const v = o[k] ?? []
    if (!Array.isArray(v) || v.length > MAX || !v.every(Array.isArray)) return erro(`"${k}" precisa ser uma lista de medidas, como [[2, 2, 40, 2]].`)
    return v
  }
  const trecho = (l: unknown[], k: string): Trecho => (l.length < 4 ? erro(`Em "${k}", cada linha precisa de quatro números: onde começa e onde termina.`) : [numero(l[0], k), numero(l[1], k), numero(l[2], k), numero(l[3], k)])
  const tipo = (v: unknown, base: Omit<Parede, 'a'>): Omit<Parede, 'a'> => {
    let r = { ...base }
    for (const p of typeof v === 'string' ? fold(v).split(/[^a-z]+/).filter((x) => x && !LIGACAO.has(x)) : []) { if (Object.hasOwn(PALAVRAS, p)) r = { ...r, ...PALAVRAS[p] }; else estranhos.add(p.slice(0, 40)) }
    return { t: r.t, ...extrasDaPorta(r) }
  }
  const com = (k: string, base: Omit<Parede, 'a'>): Parede[] => lista(k).map((l) => ({ a: trecho(l, k), ...tipo(l[4], base) }))
  const caixas = (k: string, t: 'pedra' | 'mureta'): Parede[] => lista(k).flatMap((l) => { const [x, y, X, Y] = trecho(l, k), p = tipo(l[4], { t }); return ([[x, y, X, y], [X, y, X, Y], [X, Y, x, Y], [x, Y, x, y]] as Trecho[]).map((a) => ({ a, ...p })) })

  const tudo = [...com('paredes', { t: 'parede' }), ...com('portas', { t: 'porta', feita: 'madeira' }), ...com('janelas', { t: 'janela' })].filter((p) => Math.hypot(p.a[2] - p.a[0], p.a[3] - p.a[1]) > 1e-6)
  const vao = (p: Parede) => PORTAS.has(p.t) || p.t === 'janela'
  const vaos = tudo.filter(vao)
  const paredes = [...vaos.reduce((l, v) => abrirVao(l, v.a, 0.1), tudo.filter((p) => !vao(p))), ...vaos, ...caixas('estantes', 'pedra'), ...caixas('moveis', 'mureta')]
  if (!paredes.length) return erro('Esta planta não tem nenhuma parede.')
  if (paredes.length > MAX) return erro(`Esta planta tem paredes demais. O limite é ${MAX}.`)
  const luzes = lista('luzes').map((l): Luz => {
    const nome = typeof l[2] === 'string' ? fold(l[2]).trim() : 'tocha', t = Object.hasOwn(LUZ, nome) ? LUZ[nome] : undefined
    if (!t) estranhos.add(nome.slice(0, 40))
    const r = l[3] === undefined || l[3] === null ? LUZES[t ?? 'tocha'].r : Math.min(200, Math.max(0.5, numero(l[3], 'luzes')))
    return { x: numero(l[0], 'luzes'), y: numero(l[1], 'luzes'), t: t ?? 'tocha', r, ...(typeof l[4] === 'string' && /^#[0-9a-f]{6}$/i.test(l[4]) ? { cor: l[4].toLowerCase() } : {}) }
  })
  return { quadrados: par(o.quadrados, 'quadrados', 1), ...(o.canto ? { canto: par(o.canto, 'canto', 0) } : {}), ...(o.mapa ? { mapa: par(o.mapa, 'mapa', 1) } : {}), paredes, luzes, estranhos: [...estranhos] }
}

/** Primeiro encaixe: o mapa inteiro, o pedaço que a planta diz, ou o maior tamanho que cabe sem esticar */
export function lugarDa(p: Planta, w: number, h: number): Lugar {
  const [a, b] = p.quadrados
  if (p.mapa) { const x = w / p.mapa[0], y = h / p.mapa[1], c = p.canto ?? [0, 0]; return { x: c[0] * x, y: c[1] * y, w: a * x, h: b * y } }
  if (Math.abs(w / h / (a / b) - 1) < 0.02) return { x: 0, y: 0, w, h }
  const u = Math.min(w / a, h / b)
  return { x: (w - a * u) / 2, y: (h - b * u) / 2, w: a * u, h: b * u }
}
/** Da planta para pixels da imagem */
export function naImagem(p: Planta, q: Lugar): { paredes: Parede[]; luzes: Luz[] } {
  const fx = q.w / p.quadrados[0], fy = q.h / p.quadrados[1]
  const X = (n: number) => Math.round(q.x + n * fx), Y = (n: number) => Math.round(q.y + n * fy)
  return { paredes: p.paredes.map((l) => ({ ...l, a: [X(l.a[0]), Y(l.a[1]), X(l.a[2]), Y(l.a[3])] })), luzes: p.luzes.map((l) => ({ ...l, x: X(l.x), y: Y(l.y) })) }
}
