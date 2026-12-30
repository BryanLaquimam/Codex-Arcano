import type { Entity, Goal, Scene, Uso, World } from './modelo'

/** Marca de uma cena que foi para a gaveta, no lugar do id da sessão */
export const NA_GAVETA = '*'
/** Quanto a borda anda por vez na fita do tempo, e até onde ela vai */
export const PASSO = 5, MAIOR = 240
/** Ainda vai acontecer nesta sessão */
export const pendente = (c: Scene) => !c.done && !c.moved
export const minutosDe = (l: Scene[]) => l.reduce((n, c) => n + (c.moved ? 0 : c.minutes ?? 0), 0)
export const vazia = (c: Scene) => !c.title.trim() && !c.notes.trim() && !c.cast.length && !c.music.length && !c.map && !c.papers?.length && !c.uses?.length
export const arredonda = (m: number, teto = MAIOR) => Math.min(Math.max(teto, MAIOR), Math.max(PASSO, Math.round(m / PASSO) * PASSO))

const limpa = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T
/** Cada lista tem os próprios números: c1, c2... nas sessões e g1, g2... na gaveta */
export const novoId = (l: Scene[], letra = 'c') => letra + (Math.max(0, ...l.map((c) => Number(c.id.slice(1)) || 0)) + 1)
export const cenaNova = (l: Scene[]): Scene => ({ id: novoId(l), title: '', notes: '', cast: [], music: [] })
/** A mesma cena em outra lista: ganha identificador novo e volta a estar por fazer */
const levar = (c: Scene, l: Scene[], letra: string, from = c.from): Scene => limpa({ ...c, id: novoId(l, letra), from, done: undefined, moved: undefined, later: undefined })

export function mover(l: Scene[], id: string, para: number): Scene[] {
  const c = l.find((x) => x.id === id)
  if (!c) return l
  const resto = l.filter((x) => x !== c)
  return [...resto.slice(0, para), c, ...resto.slice(para)]
}
export interface Mesa { scenes: Scene[]; drawer?: Scene[] }
const gaveta = (l: Scene[]) => (l.length ? l : undefined)
export function guardar({ scenes, drawer = [] }: Mesa, id: string): Mesa {
  const c = scenes.find((x) => x.id === id)
  return c && pendente(c) ? { scenes: scenes.filter((x) => x !== c), drawer: [levar(c, drawer, 'g'), ...drawer] } : { scenes, drawer: gaveta(drawer) }
}
export function tirarDaGaveta({ scenes, drawer = [] }: Mesa, id: string, em = scenes.length): Mesa {
  const c = drawer.find((x) => x.id === id)
  return c ? { scenes: [...scenes.slice(0, em), levar(c, scenes, 'c'), ...scenes.slice(em)], drawer: gaveta(drawer.filter((x) => x !== c)) } : { scenes, drawer: gaveta(drawer) }
}

export interface Sobras { de: Entity; cenas: Scene[]; metas: Goal[] }
/** O que ficou por fazer na sessão logo antes desta. Se aquela ainda nem começou, não é sobra: é plano. */
export function sobrasDe(ents: Entity[], e: Entity): Sobras | undefined {
  if (e.number === undefined || e.done) return undefined
  const de = ents.filter((x) => x.kind === 'sessao' && x.id !== e.id && x.number !== undefined && x.number < e.number!).sort((a, b) => b.number! - a.number!)[0]
  if (!de || !(de.done || de.scenes?.some((c) => c.done) || de.play?.elapsedMs)) return undefined
  const cenas = (de.scenes ?? []).filter((c) => pendente(c) && !vazia(c))
  const metas = (de.goals ?? []).filter((g) => !g.done && !g.moved && g.text.trim())
  return cenas.length || metas.length ? { de, cenas, metas } : undefined
}
/** Copia as escolhidas e marca, na sessão de onde vieram, para onde foram. Lá nada é apagado. */
export function trazer(e: Entity, { de }: Sobras, cenas: Scene[], metas: Goal[], drawer: Scene[] | undefined, naGaveta: boolean) {
  const novas: Scene[] = [], base = naGaveta ? drawer ?? [] : e.scenes ?? []
  for (const c of cenas) novas.push(levar(c, [...base, ...novas], naGaveta ? 'g' : 'c', de.id))
  const foi = naGaveta ? NA_GAVETA : e.id
  return {
    de: { scenes: (de.scenes ?? []).map((c) => (cenas.includes(c) ? { ...c, moved: foi } : c)), goals: (de.goals ?? []).map((g) => (metas.includes(g) ? { ...g, moved: e.id } : g)) },
    para: { scenes: naGaveta ? e.scenes ?? [] : [...novas, ...(e.scenes ?? [])], goals: [...(e.goals ?? []), ...metas.map((g) => ({ ...g }))] },
    drawer: naGaveta ? [...novas, ...(drawer ?? [])] : drawer
  }
}

export interface Solto extends Uso { nome: string }
export const mesmoUso = (a: Uso, b: Uso) => a.tipo === b.tipo && a.de === b.de && (a.tipo === 'pista' ? a.id === b.id : a.text === b.text)
/** O que o mundo tem por resolver e ainda não está em nenhuma destas cenas */
export function emAberto(w: Pick<World, 'mysteries' | 'threats'>, ents: Entity[], scenes: Scene[]): Solto[] {
  const usados = scenes.flatMap((c) => c.uses ?? [])
  const elenco = new Set(scenes.filter(pendente).flatMap((c) => c.cast))
  const l: Solto[] = [
    ...(w.mysteries ?? []).filter((m) => !m.done).flatMap((m) => m.clues.filter((p) => !p.found && p.text.trim()).map((p): Solto => ({ tipo: 'pista', de: m.id, id: p.id, text: p.text, nome: m.title || 'Mistério sem pergunta' }))),
    ...(w.threats ?? []).filter((t) => t.steps[t.done]?.trim()).map((t): Solto => ({ tipo: 'ameaca', de: t.id, text: t.steps[t.done], nome: `${t.name}: ${t.done} de ${t.steps.length}` })),
    ...ents.filter((x) => elenco.has(x.id)).flatMap((x) => x.facts.filter((f) => f.who !== 'mesa' && f.text.trim()).map((f): Solto => ({ tipo: 'segredo', de: x.id, text: f.text, nome: x.name })))
  ]
  return l.filter((x) => !usados.some((u) => mesmoUso(u, x)))
}
/** A pista como está agora: o texto pode ter mudado e ela pode já ter sido achada */
export function pistaDe(w: Pick<World, 'mysteries'>, u: Uso) {
  return u.tipo === 'pista' ? w.mysteries?.find((m) => m.id === u.de)?.clues.find((p) => p.id === u.id) : undefined
}

/** Quando algo sai do mundo, as cenas deixam de apontar para ele. Devolve a mesma cena se nada mudou. */
export function semItem(c: Scene, id: string): Scene {
  if (!c.cast.includes(id) && !c.music.includes(id) && c.map !== id && c.from !== id && c.moved !== id && !c.uses?.some((u) => u.tipo === 'segredo' && u.de === id)) return c
  const uses = c.uses?.filter((u) => u.tipo !== 'segredo' || u.de !== id)
  return limpa({ ...c, cast: c.cast.filter((x) => x !== id), music: c.music.filter((x) => x !== id), map: c.map === id ? undefined : c.map, from: c.from === id ? undefined : c.from, moved: c.moved === id ? undefined : c.moved, uses: uses?.length ? uses : undefined })
}
export function semCarta(c: Scene, id: string): Scene {
  if (!c.papers?.includes(id)) return c
  const papers = c.papers.filter((x) => x !== id)
  return limpa({ ...c, papers: papers.length ? papers : undefined })
}
/** Tira pistas de um mistério (uma só ou todas) ou uma ameaça */
export function semUso(c: Scene, tipo: Uso['tipo'], de: string, id?: string): Scene {
  const uses = c.uses?.filter((u) => !(u.tipo === tipo && u.de === de && (id === undefined || u.id === id)))
  return !c.uses || uses!.length === c.uses.length ? c : limpa({ ...c, uses: uses!.length ? uses : undefined })
}
/** Aplica em todas e devolve a mesma lista se nenhuma mudou */
export function emCada<T extends Scene[] | undefined>(l: T, f: (c: Scene) => Scene): T {
  const n = l?.map(f)
  return n?.some((c, i) => c !== l![i]) ? (n as T) : l
}
