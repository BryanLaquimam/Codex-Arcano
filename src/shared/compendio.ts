import { fold, freeId, slug, type Field } from './modelo'

/** Uma ficha do compêndio: magia, criatura, item, poder... O sistema de regras decide os campos. */
export interface Ficha {
  id: string
  cat: string
  name: string
  fields: Field[]
  text: string
  /** De onde veio: livro, site ou a própria pessoa */
  source: string
  page?: number
  /** Livro em PDF deste mundo */
  book?: string
  updated: number
  /** Dados originais de onde veio, para montar no Foundry. Ficam no disco; a tela só sabe se existem. */
  raw?: Origem
  hasRaw?: boolean
  /** Mexeram no texto depois de importar: os dados originais podem não bater mais */
  edited?: boolean
}
export interface Origem { src: '5etools' | 'open5e'; kind: string; data: Record<string, unknown> }
export interface Categoria { id: string; label: string; one: string; fields: string[] }
export interface Marca { page: number; note: string }
export interface Livro { id: string; name: string; pages: number; scanned?: boolean; marks: Marca[]; last?: number }
export interface Acervo { cats: Categoria[]; books: Livro[]; credits: string[] }

const c = (id: string, label: string, one: string, fields: string[]): Categoria => ({ id, label, one, fields })
export const MODELOS: { id: string; name: string; about: string; cats: Categoria[] }[] = [
  { id: 'dnd5e', name: 'D&D 5e e parecidos', about: 'Magias, criaturas, itens, talentos, origens e classes', cats: [
    c('magias', 'Magias', 'Magia', ['Nível', 'Escola', 'Tempo', 'Alcance', 'Componentes', 'Duração']),
    c('criaturas', 'Criaturas', 'Criatura', ['ND', 'Tipo', 'Tamanho', 'CA', 'PV', 'Deslocamento', 'Atributos', 'Sentidos', 'Idiomas']),
    c('itens', 'Itens', 'Item', ['Tipo', 'Raridade', 'Sintonização', 'Dano', 'CA', 'Propriedades', 'Peso', 'Valor']),
    c('talentos', 'Talentos', 'Talento', ['Requisito']), c('origens', 'Origens', 'Origem', []), c('especies', 'Espécies', 'Espécie', ['Tamanho', 'Deslocamento']),
    c('classes', 'Classes', 'Classe', ['Dado de vida']), c('habilidades', 'Habilidades de classe', 'Habilidade', ['Classe', 'Nível']), c('regras', 'Regras', 'Regra', ['Tipo']) ] },
  { id: 'livre', name: 'Outro sistema', about: 'Poderes, criaturas, itens e regras. Você muda os nomes e os campos', cats: [
    c('poderes', 'Poderes', 'Poder', ['Custo', 'Alcance', 'Duração']), c('criaturas', 'Criaturas', 'Criatura', ['Tipo', 'Vida', 'Defesa', 'Ataque']),
    c('itens', 'Itens', 'Item', ['Tipo', 'Preço']), c('regras', 'Regras', 'Regra', []) ] }
]
export const SRD_ALL = MODELOS[0].cats
/** Listas para sortear: cada linha do texto é uma opção */
export const TABELAS = c('tabelas', 'Tabelas para sortear', 'Tabela', [])

export const val = (f: Ficha, label: string) => f.fields.find((x) => x.label === label)?.value ?? ''
export const blankFicha = (cat: string, id: string, name: string): Ficha => ({ id, cat, name, fields: [], text: '', source: 'Feita por você', updated: Date.now() })

/** Procura por nome primeiro, depois por qualquer palavra */
export function acharFichas(all: Ficha[], q: string): Ficha[] {
  const f = fold(q.trim())
  if (!f) return all
  const words = f.split(/\s+/)
  const out: [number, Ficha][] = []
  for (const x of all) {
    const n = fold(x.name)
    if (n.startsWith(f)) out.push([0, x])
    else if (n.includes(f)) out.push([1, x])
    else { const t = fold(x.name + ' ' + x.source + ' ' + x.fields.map((y) => y.value).join(' ') + ' ' + x.text); if (words.every((w) => t.includes(w))) out.push([2, x]) }
  }
  return out.sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name, 'pt-BR')).map(([, x]) => x)
}
/** Dá identificadores novos sem repetir; o mesmo nome e a mesma fonte contam como a mesma ficha */
export function encaixar(novas: Ficha[], tem: Ficha[]): { novas: Ficha[]; repetidas: number } {
  const ids = new Set(tem.map((x) => x.cat + '/' + x.id))
  const same = new Set(tem.map((x) => `${x.cat}/${fold(x.name)}/${x.source}`))
  const out: Ficha[] = []
  let repetidas = 0
  for (const f of novas) {
    const k = `${f.cat}/${fold(f.name)}/${f.source}`
    if (same.has(k)) { repetidas++; continue }
    same.add(k)
    const id = freeId(f.name, (i) => ids.has(f.cat + '/' + i))
    ids.add(f.cat + '/' + id)
    out.push({ ...f, id })
  }
  return { novas: out, repetidas }
}
/** Número que ordena: "1/4" vale 0,25 e "Truque" vale 0 */
export function numero(v: string): number {
  const m = v.match(/^\s*(\d+)\s*\/\s*(\d+)/)
  if (m) return Number(m[1]) / Number(m[2])
  const n = parseFloat(v.replace(',', '.'))
  return Number.isNaN(n) ? (/^truque/i.test(v) ? 0 : NaN) : n
}
export { slug }
