import type { Ficha } from './compendio'
import { fichaParaFoundry, type DocFoundry } from './foundry'
import { fold, type Entity, type Field, type Passo, type World } from './modelo'
import { porExtenso } from './tempo'

/** Itens do mundo: com quem cada um está, por onde passou e o que dele pode sair daqui. */

/** O dono pode ser o grupo todo, e não uma página */
export const GRUPO = '*'
export type TipoDono = 'jogador' | 'personagem' | 'lugar' | 'outro' | 'ninguem'
export interface Dono { id: string; tipo: TipoDono; nome: string; e?: Entity }
/** Sem dono, ou com um dono que não existe mais, é ninguém */
export function donoDe(com: string | undefined, get: (id?: string) => Entity | undefined): Dono {
  if (com === GRUPO) return { id: GRUPO, tipo: 'jogador', nome: 'O grupo' }
  const e = get(com)
  if (!e) return { id: '', tipo: 'ninguem', nome: 'Ninguém' }
  return { id: e.id, nome: e.name, e, tipo: e.kind === 'personagem' ? (e.pj ? 'jogador' : 'personagem') : e.kind === 'lugar' ? 'lugar' : 'outro' }
}
export interface ComItens { dono: Dono; itens: Entity[] }
/** Quem tem alguma coisa. Os jogadores vêm por nome, com o grupo na frente; os outros, por quantidade. */
export function porDono(ents: Entity[]): Record<TipoDono, ComItens[]> {
  const mapa = new Map(ents.map((e) => [e.id, e])), m = new Map<string, ComItens>()
  const out: Record<TipoDono, ComItens[]> = { jogador: [], personagem: [], lugar: [], outro: [], ninguem: [] }
  for (const e of ents) {
    if (e.kind !== 'item') continue
    const dono = donoDe(e.com, (id) => mapa.get(id ?? '')), tem = m.get(dono.id)
    if (tem) tem.itens.push(e)
    else { const novo = { dono, itens: [e] }; m.set(dono.id, novo); out[dono.tipo].push(novo) }
  }
  const nome = (a: ComItens, b: ComItens) => a.dono.nome.localeCompare(b.dono.nome, 'pt-BR')
  out.jogador.sort((a, b) => Number(b.dono.id === GRUPO) - Number(a.dono.id === GRUPO) || nome(a, b))
  for (const t of ['personagem', 'lugar', 'outro'] as const) out[t].sort((a, b) => b.itens.length - a.itens.length || nome(a, b))
  return out
}
/** Muda de mão e guarda o passo */
export const passar = (e: Entity, com: string | undefined, quando: string): Pick<Entity, 'com' | 'caminho'> => ({ com: com || undefined, caminho: [...(e.caminho ?? []), { ...(com ? { com } : {}), quando }] })
/** A data do calendário do mundo ou, sem ele, a de hoje. A pessoa troca se quiser. */
export const agora = (w: World) => (w.calendar ? porExtenso(w.calendar, w.calendar.today) : new Date().toLocaleDateString('pt-BR'))
/** A página do dono foi excluída: o item fica sem dono, e o caminho guarda o nome dele */
export function semDono(e: Entity, id: string, nome: string): Entity {
  if (e.com !== id && !e.caminho?.some((p) => p.com === id)) return e
  return { ...e, com: e.com === id ? undefined : e.com, ...(e.caminho ? { caminho: e.caminho.map((p): Passo => (p.com === id ? { nome, quando: p.quando } : p)) } : {}) }
}

/** O item que só existia numa anotação da mesa. O improviso escreve quatro frases; fora disso o texto fica inteiro nas anotações. */
export function daAnotacao(text: string): { nome: string; fields: Field[]; body: string } {
  const [nome, ...r] = text.trim().replace(/\.$/, '').split(/\.\s+/)
  const labels = ['Como é', 'O que faz', 'De onde veio']
  if (r.length === 3) return { nome, body: '', fields: labels.map((label, i) => ({ label, value: r[i] + '.' })) }
  return { nome: nome.slice(0, 200) || 'Item', fields: [], body: r.length || nome.length > 200 ? text.trim() : '' }
}

/** Os campos que dizem a regra do item. Qualquer outro campo criado pela pessoa pode ter segredo e não sai. */
const REGRAS = new Set(['tipo', 'raridade', 'sintonizacao', 'dano', 'ca', 'peso', 'valor', 'preco', 'cargas', 'propriedades', 'alcance', 'maestria'])
const campo = (e: Entity, label: string) => e.fields.find((f) => fold(f.label) === fold(label))?.value.trim() ?? ''
export interface OQueVai { textos: string[]; regras: Field[]; fatos: string[]; ficam: number }
/** O que sai para o Foundry: nunca o Segredo, e dos fatos só o que a mesa toda sabe */
export function oQueVai(e: Entity, origem: boolean): OQueVai {
  const cheios = e.fields.filter((f) => f.value.trim())
  const regras = cheios.filter((f) => REGRAS.has(fold(f.label.trim())))
  const livres = new Set(['como e', 'o que faz', 'de onde veio'])
  const fatos = e.facts.filter((f) => f.text.trim())
  const ficam = cheios.filter((f) => !regras.includes(f) && !livres.has(fold(f.label))).length + fatos.filter((f) => f.who !== 'mesa').length
  return { textos: [campo(e, 'Como é'), campo(e, 'O que faz'), origem ? campo(e, 'De onde veio') : ''].filter(Boolean), regras, fatos: fatos.filter((f) => f.who === 'mesa').map((f) => f.text.trim()), ficam }
}
/** Vai pelo mesmo caminho das fichas do compêndio, num grupo e com identificadores próprios */
export function itemParaFoundry(e: Entity, w: Pick<World, 'id' | 'name'>, dnd: boolean, html: (md: string) => string, origem = false): DocFoundry {
  const v = oQueVai(e, origem)
  const f: Ficha = { id: '*' + e.id, cat: 'itens', name: e.name, fields: v.regras, source: `Item de ${w.name}`, updated: e.updated, text: [e.subtitle.trim(), ...v.textos, v.fatos.map((t) => '- ' + t.replace(/\n+/g, ' ')).join('\n')].filter(Boolean).join('\n\n') }
  return { ...fichaParaFoundry(f, [{ id: 'itens', label: 'Itens do mundo', one: 'Item', fields: [] }], dnd, html, w.id), aba: true, ...(e.image ? { foto: { nome: e.image } } : {}) }
}
