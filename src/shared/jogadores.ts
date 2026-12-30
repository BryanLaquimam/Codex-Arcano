import { GRUPO } from './itens'
import type { Entity, World } from './modelo'
import type { Calendario } from './tempo'

/** Campos que descrevem o que qualquer um vê. Os outros podem ter segredo e ficam de fora. */
const A_VISTA = new Set(['Aparência', 'Como é', 'Quem são', 'Fala'])
const VAO = new Set(['personagem', 'lugar', 'faccao', 'item', 'mapa'])
/** O que dá para escolher na versão dos jogadores, e o que já parece conhecido por eles */
export const podeIr = (e: Entity) => VAO.has(e.kind)
export const conhecido = (e: Entity) => !!e.pj || e.facts.some((f) => f.who === 'mesa') || e.links.some((l) => l.who === 'mesa')

/** O clima fica: com ele daria para ver o tempo dos dias que ainda não chegaram */
const semClima = ({ weather: _, ...c }: Calendario): Calendario => c
/** Cópia do mundo só com o que a mesa sabe. Na dúvida, não vai: texto livre, notas, sessões, pistas, ameaças e cartas ficam. */
export function paraJogadores(w: World, ents: Entity[], ids: Set<string>): { world: World; ents: Entity[] } {
  const vai = ents.filter((e) => podeIr(e) && ids.has(e.id))
  const tem = new Set(vai.map((e) => e.id))
  // De um item, só diz com quem está quando é com quem joga: o resto entregaria onde ele está escondido
  const comQuemJoga = (id?: string) => id === GRUPO || vai.some((e) => e.id === id && e.pj)
  const world: World = { id: w.id, name: w.name, tagline: w.tagline, system: w.system, theme: w.theme, color: w.color, created: w.created, ...(w.cover ? { cover: w.cover } : {}), ...(w.calendar ? { calendar: semClima(w.calendar) } : {}), ...(w.events ? { events: w.events.filter((e) => e.known).map(({ id, date, title, yearly }) => ({ id, date, title, text: '', known: true, ...(yearly ? { yearly } : {}) })) } : {}) }
  return { world, ents: vai.map((e): Entity => ({
    id: e.id, kind: e.kind, name: e.name, subtitle: e.subtitle, tags: [], updated: e.updated, body: '',
    ...(e.image ? { image: e.image } : {}), ...(e.pj ? { pj: true } : {}), ...(comQuemJoga(e.com) ? { com: e.com } : {}),
    fields: e.fields.filter((f) => A_VISTA.has(f.label)),
    facts: e.facts.filter((f) => f.who === 'mesa'),
    links: e.links.filter((l) => l.who === 'mesa' && l.tipo !== 'segredo' && tem.has(l.to)),
    ...(e.kind === 'mapa' ? { pins: (e.pins ?? []).filter((p) => !p.secret && (!p.to || tem.has(p.to))) } : {})
  })) }
}
