import type { Entity, Goal, Scene } from './modelo'
import type { Anotada, TipoNota } from './tempo'
import { pendente, trazer, vazia } from './montagem'

/** Como alguém vê o grupo, do pior ao melhor. Guarda o lugar na lista; sem nada marcado é Neutro. */
export const TRATOS = ['Inimizade', 'Desconfiança', 'Neutro', 'Simpatia', 'Confiança'] as const
export const NEUTRO = 2, LUZES = 5
export const NOTAS: Record<TipoNota, string> = { promessa: 'Prometeu', descoberta: 'Descobriu', marcou: 'Marcou', item: 'Item', relacao: 'Relação' }

export const tratoCom = (e: Entity, pj?: string) => (pj === undefined ? undefined : e.trato?.pj?.[pj]) ?? e.trato?.grupo ?? NEUTRO
export const anotar = (e: Entity, n: Omit<Anotada, 'at' | 'scene'>, at = Date.now()): Anotada[] => [...(e.log ?? []), { at, ...limpo(n), ...(e.play?.scene ? { scene: e.play.scene } : {}) }]
const limpo = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T

/** Muda a relação e deixa uma linha só por par na sessão, com o começo e o fim. Voltou ao começo, a linha some. */
export function mudarTrato(quem: Entity, sessao: Entity, pj: string | undefined, para: number | undefined, at = Date.now()): { trato: Entity['trato']; log: Anotada[] | undefined } {
  const antes = tratoCom(quem, pj)
  const pjs = { ...quem.trato?.pj }
  if (pj !== undefined) { if (para === undefined) delete pjs[pj]; else pjs[pj] = para }
  const trato = limpo({ grupo: pj === undefined ? para : quem.trato?.grupo, pj: Object.keys(pjs).length ? pjs : undefined })
  const depois = tratoCom({ ...quem, trato }, pj)
  const minha = (a: Anotada) => a.tipo === 'relacao' && a.de === quem.id && a.pj === pj
  const era = sessao.log?.find(minha)?.era ?? antes
  const resto = (sessao.log ?? []).filter((a) => !minha(a))
  const log = era === depois ? resto : anotar({ ...sessao, log: resto }, { tipo: 'relacao', de: quem.id, pj, era, text: `De ${TRATOS[era]} para ${TRATOS[depois]}` }, at)
  return { trato: Object.keys(trato).length ? trato : undefined, log: log.length ? log : undefined }
}
export const maisLuz = (e: Entity, pj: string) => ({ ...e.luz, [pj]: Math.min(LUZES, (e.luz?.[pj] ?? 0) + 1) })
/** Quem está dois passos atrás de quem mais apareceu */
export function apagados(luz: Entity['luz'], pjs: string[]): Set<string> {
  const n = pjs.map((p) => luz?.[p] ?? 0), topo = Math.max(0, ...n)
  return new Set(pjs.filter((_, i) => topo - n[i] >= 2))
}
/** A próxima cena: a seguinte por fazer, depois as de antes. As que ficaram para depois não voltam sozinhas. */
export function seguinte(l: Scene[], id: string): string | undefined {
  const i = l.findIndex((c) => c.id === id), vai = (c: Scene) => pendente(c) && !c.later && c.id !== id
  return (l.slice(i + 1).find(vai) ?? l.find(vai))?.id
}
/** O que um personagem ganhou e ainda só existe nas anotações, da sessão mais nova para a mais velha */
export const itensDe = (ents: Entity[], pj: string) => ents.filter((e) => e.kind === 'sessao').sort((a, b) => (b.number ?? 0) - (a.number ?? 0)).flatMap((e) => (e.log ?? []).filter((a) => a.tipo === 'item' && a.pj === pj && !a.item).map((nota) => ({ nota, text: nota.text, sessao: e })))

/** Do item, só o nome: como ele funciona e de onde veio pode ser segredo */
export const soNome = (t: string) => t.split(/\.\s/)[0].replace(/\.$/, '')
/** Começo do texto para os jogadores: só cenas feitas, descobertas, promessas e itens. Relações, notas soltas e o que ficou marcado são do mestre. */
export function paraLer(e: Entity, nome: (id?: string) => string | undefined): string {
  const de = (t: TipoNota) => (e.log ?? []).filter((a) => a.tipo === t && a.text.trim()).map((a) => `- ${a.pj && nome(a.pj) ? nome(a.pj) + ': ' : ''}${(t === 'item' ? soNome(a.text) : a.text).trim().replace(/\s*\n+\s*/g, ' ')}`)
  const parte = (h: string, l: string[]) => (l.length ? `**${h}**\n\n${l.join('\n')}` : '')
  return [parte('O que aconteceu', (e.scenes ?? []).filter((c) => c.done && c.title.trim()).map((c) => '- ' + c.title.trim())), parte('O que o grupo descobriu', de('descoberta')), parte('Promessas', de('promessa')), parte('Itens', de('item'))].filter(Boolean).join('\n\n')
}
export const queSobra = (e: Entity): { cenas: Scene[]; metas: Goal[] } => ({ cenas: (e.scenes ?? []).filter((c) => pendente(c) && !vazia(c)), metas: (e.goals ?? []).filter((g) => !g.done && !g.moved && g.text.trim()) })
/** A sessão que vem depois desta e ainda não foi jogada */
export const proximaDe = (ents: Entity[], e: Entity) => (e.number === undefined ? undefined : ents.filter((x) => x.kind === 'sessao' && x.id !== e.id && !x.done && x.number !== undefined && x.number > e.number!).sort((a, b) => a.number! - b.number!)[0])
/** Encerra a sessão. O que foi escolhido segue para a próxima, e nada do que foi escrito é apagado ou trocado. */
export function fechar(e: Entity, prox: Entity | undefined, cenas: Scene[], metas: Goal[], resumo: string): { de: Partial<Entity>; para?: Partial<Entity> } {
  const texto = resumo.trim() || undefined
  const base: Partial<Entity> = { done: true, resumo: texto }
  if (!prox) return { de: base }
  const r = trazer(prox, { de: e, cenas, metas }, cenas, metas, undefined, false)
  return { de: { ...r.de, ...base }, para: { ...r.para, recap: prox.recap?.trim() ? prox.recap : texto } }
}

/** Quando alguém sai do mundo, ninguém mais guarda relação, gancho ou espaço dessa pessoa */
export function semPessoa(e: Entity, id: string): Entity {
  const some = <T extends Record<string, unknown> | undefined>(o: T): T | undefined => { if (!o || !(id in o)) return o; const { [id]: _, ...r } = o; return Object.keys(r).length ? (r as T) : undefined }
  const trato = e.trato && (e.trato.pj && id in e.trato.pj ? limpo({ ...e.trato, pj: some(e.trato.pj) }) : e.trato)
  return limpo({
    ...e, trato: trato && Object.keys(trato).length ? trato : undefined, luz: some(e.luz), improv: e.improv === id ? undefined : e.improv,
    hooks: e.hooks?.map((h) => (h.com === id ? limpo({ ...h, com: undefined }) : h)), log: e.log?.map((a) => (a.pj === id || a.de === id || a.item === id ? limpo({ ...a, item: a.item === id ? undefined : a.item, pj: a.pj === id ? undefined : a.pj, de: a.de === id ? undefined : a.de }) : a))
  })
}
