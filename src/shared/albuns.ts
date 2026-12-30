import { eSessao, fold, pastaDoItem, type Entity } from './modelo'

/** Com menos personagens que isto e nenhum álbum, a tela continua sendo a lista de sempre */
export const POUCOS = 12
export interface Sugestao { key: string; nome: string; de: Entity; itens: Entity[] }

/** Quem ainda não tem álbum. Quem foi deixado sem álbum de propósito (pasta vazia) não entra. */
const solto = (e: Entity) => e.kind === 'personagem' && !e.pj && e.pasta === undefined && !pastaDoItem(e)
/** Ser inimigo de um lugar não é fazer parte dele, e um laço secreto não pode virar nome de capa */
const conta = (tipo?: string) => tipo !== 'inimigo' && tipo !== 'segredo'

/**
 * Álbuns sugeridos pelas ligações com lugares e facções, dos dois lados. Cada personagem entra num só: o que
 * juntaria mais gente e, no empate, a facção. Álbum novo de uma pessoa só não vale a pena; num que já existe, sim.
 */
export function sugerirAlbuns(ents: Entity[]): Sugestao[] {
  const donos = new Map(ents.filter((e) => e.kind === 'lugar' || e.kind === 'faccao').map((e) => [e.id, e]))
  const soltos = new Map(ents.filter(solto).map((e) => [e.id, new Set<string>()]))
  if (!donos.size || !soltos.size) return []
  for (const e of ents) for (const l of e.links) if (conta(l.tipo)) {
    if (donos.has(l.to)) soltos.get(e.id)?.add(l.to)
    else if (donos.has(e.id)) soltos.get(l.to)?.add(e.id)
  }
  // Basta uma ligação de inimigo ou de segredo para aquele par ficar de fora
  for (const e of ents) for (const l of e.links) if (!conta(l.tipo)) { soltos.get(e.id)?.delete(l.to); soltos.get(l.to)?.delete(e.id) }
  const gente = new Map<string, number>()
  for (const s of soltos.values()) for (const d of s) gente.set(d, (gente.get(d) ?? 0) + 1)
  const melhor = (a: Entity, b: Entity) => gente.get(b.id)! - gente.get(a.id)! || Number(b.kind === 'faccao') - Number(a.kind === 'faccao') || a.name.localeCompare(b.name, 'pt-BR')
  const existe = new Map(ents.filter((e) => e.kind === 'personagem' && !e.pj && pastaDoItem(e)).map((e) => [fold(pastaDoItem(e)), pastaDoItem(e)]))
  const m = new Map<string, Sugestao>()
  for (const e of ents) {
    const de = [...(soltos.get(e.id) ?? [])].map((id) => donos.get(id)!).sort(melhor)[0]
    if (!de) continue
    const nome = de.name.slice(0, 60).trim(), key = fold(nome), g = m.get(key)
    if (!key) continue
    if (g) g.itens.push(e)
    else m.set(key, { key, nome: existe.get(key) ?? nome, de, itens: [e] })
  }
  return [...m.values()].filter((g) => g.itens.length > 1 || existe.has(g.key)).sort((a, b) => b.itens.length - a.itens.length || a.nome.localeCompare(b.nome, 'pt-BR'))
}

/** As sessões que aparecem nas etiquetas, em ordem */
export const sessoesDe = (l: Entity[]) => [...new Set(l.flatMap((e) => e.tags.filter(eSessao)))].sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }))
