import { fold, isKind, SECTIONS, type Entity, type Kind, type Who } from './modelo'

/** Um fato que a mesa inteira ainda não sabe: de quem é e a posição dele na página */
export interface Segredo { e: Entity; i: number }
export interface Envelope { e: Entity; itens: Segredo[] }
export interface Maco { kind: Kind; envelopes: Envelope[]; n: number }

/** Com menos que isto, os segredos ficam abertos na tela, sem envelopes */
export const POUCOS = 12
export const segredosDe = (ents: Entity[]): Segredo[] => ents.flatMap((e) => e.facts.flatMap((f, i) => (f.who !== 'mesa' && f.text.trim() ? [{ e, i }] : [])))

/** Vazio mostra tudo; `ninguem`, `alguem` ou o id de um personagem dos jogadores */
export const sabe = (who: Who, quem: string): boolean => (!quem ? who !== 'mesa' : who === 'mesa' ? false : quem === 'ninguem' ? !who.length : quem === 'alguem' ? who.length > 0 : who.includes(quem))
export function acharSegredos(l: Segredo[], quem: string, q: string): Segredo[] {
  const palavras = fold(q).split(/\s+/).filter(Boolean)
  return l.filter(({ e, i }) => { if (!sabe(e.facts[i].who, quem)) return false; if (!palavras.length) return true; const t = fold(e.name + ' ' + e.facts[i].text); return palavras.every((p) => t.includes(p)) })
}

/** Um maço por tipo de página, na ordem do menu, e dentro dele um envelope por dono. Só entra quem tem segredo. */
export function macosDe(l: Segredo[]): Maco[] {
  const donos = new Map<string, Envelope>()
  for (const s of l) { const v = donos.get(s.e.id); if (v) v.itens.push(s); else donos.set(s.e.id, { e: s.e, itens: [s] }) }
  const todos = [...donos.values()].sort((a, b) => a.e.name.localeCompare(b.e.name, 'pt-BR', { numeric: true }))
  return SECTIONS.flatMap(({ kind }) => { const envelopes = todos.filter((v) => v.e.kind === kind); return envelopes.length ? [{ kind, envelopes, n: envelopes.reduce((n, v) => n + v.itens.length, 0) }] : [] })
}

/** Onde a pessoa está na aba dos segredos, no campo `pasta` da rota. Sem nada, é a aba dos mistérios. */
export interface Aonde { segredos: boolean; kind?: Kind; id?: string }
export const escreverAonde = (kind?: Kind, id?: string): string => ['segredos', ...(kind ? [kind, ...(id ? [id] : [])] : [])].join('/')
export function lerAonde(t?: string): Aonde {
  const [aba, kind, id] = (t ?? '').split('/')
  return aba !== 'segredos' ? { segredos: false } : isKind(kind) ? { segredos: true, kind, ...(id ? { id } : {}) } : { segredos: true }
}
