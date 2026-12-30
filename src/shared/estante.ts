import { numero, val, type Categoria, type Ficha } from './compendio'
import { fold } from './modelo'

/** Um livro da estante: as fichas que têm a mesma resposta num campo */
export interface Grupo {
  key: string
  nome: string
  itens: Ficha[]
  /** As respostas como estão nas fichas, sem tradução nem família */
  crus: string[]
}
/** Um jeito de arrumar a categoria: o campo e os livros que ele dá */
export interface Eixo { label: string; grupos: Grupo[] }

/** Categoria menor que isso não precisa de prateleira: abre direto nas fichas */
export const POUCAS = 12
const MAX = 40

/**
 * Nomes para mostrar as palavras mais comuns do material público, que vem em inglês. É só na tela: o arquivo não muda.
 * Palavras na mesma linha ficam no mesmo livro. O que não está aqui aparece como foi escrito, então serve para qualquer sistema.
 */
const NOMES: [string, string][] = [
  ['Armas', 'weapon|melee weapon|ranged weapon|simple weapon|martial weapon|arma'], ['Armaduras e escudos', 'armor|light armor|medium armor|heavy armor|shield'], ['Itens maravilhosos', 'wondrous item|item maravilhoso'],
  ['Poções', 'potion|pocao'], ['Anéis', 'ring|anel'], ['Varinhas', 'wand|varinha'], ['Cajados', 'staff|cajado'], ['Bastões', 'rod|bastao'], ['Pergaminhos', 'scroll|pergaminho'], ['Munição', 'ammunition'], ['Ferramentas', "tools|artisan's tools"], ['Instrumentos', 'instrument'], ['Equipamento de aventura', 'adventuring gear'], ['Veículos', 'vehicle'], ['Tesouros', 'treasure|art object|gemstone|coinage'],
  ['Aberrações', 'aberration|aberracao'], ['Feras', 'beast|fera'], ['Celestiais', 'celestial'], ['Constructos', 'construct|constructo'], ['Dragões', 'dragon|dragao'], ['Elementais', 'elemental'], ['Fadas', 'fey|fada'], ['Demônios e diabos', 'fiend'], ['Gigantes', 'giant|gigante'], ['Humanoides', 'humanoid|humanoide'], ['Monstruosidades', 'monstrosity|monstruosidade'], ['Limos', 'ooze|limo'], ['Plantas', 'plant|planta'], ['Mortos-vivos', 'undead|morto-vivo'], ['Truques', 'cantrip|truque']
]
/** Estas servem para o livro e para a linha de uma ficha só */
const PALAVRAS: [string, string][] = [
  ['Abjuração', 'abjuration'], ['Adivinhação', 'divination'], ['Conjuração', 'conjuration'], ['Encantamento', 'enchantment'], ['Evocação', 'evocation'], ['Ilusão', 'illusion'], ['Necromancia', 'necromancy'], ['Transmutação', 'transmutation']
]
/** Estas têm ordem própria, que não é a do alfabeto */
const ORDEM: [string, string][] = [
  ['Comum', 'common'], ['Incomum', 'uncommon'], ['Raro', 'rare'], ['Muito raro', 'very rare'], ['Lendário', 'legendary'], ['Artefato', 'artifact'],
  ['Miúdo', 'tiny'], ['Pequeno', 'small'], ['Médio', 'medium'], ['Grande', 'large'], ['Enorme', 'huge'], ['Imenso', 'gargantuan']
]
const troca = (l: [string, string][]) => new Map(l.flatMap(([nome, de]) => de.split('|').map((x) => [x, nome] as const)))
const UMA = troca([...PALAVRAS, ...ORDEM]), TROCA = new Map([...troca(NOMES), ...UMA])
const LUGAR = new Map(ORDEM.map(([nome], i) => [fold(nome), i]))

/** A resposta como nome de livro ou de filtro */
export const exibir = (v: string) => TROCA.get(fold(v.trim())) ?? v
/** A resposta na linha de uma ficha: "Raro" serve, "Dragões" não */
export const naFicha = (v: string) => UMA.get(fold(v.trim())) ?? v
const maiuscula = (v: string) => v.charAt(0).toUpperCase() + v.slice(1)
const semParenteses = (v: string) => v.replace(/\s*\([^)]*\)/g, '').trim()
const partes = (v: string) => semParenteses(v).split(',').map((x) => x.trim()).filter(Boolean)

/** "Weapon, martial Longsword" é uma família e um detalhe. "Mago, Clérigo" é uma lista, e cortar mentiria: o que vem depois também aparece na frente */
function temFamilia(valores: string[]): boolean {
  const frente = new Set(valores.map((v) => fold(partes(v)[0] ?? '')))
  const compostos = valores.filter((v) => partes(v).length > 1)
  return compostos.length > 0 && compostos.filter((v) => partes(v).slice(1).some((x) => frente.has(fold(x)))).length < compostos.length / 4
}
function compara(a: Grupo, b: Grupo): number {
  // Primeiro os números, depois o que tem ordem própria, depois o alfabeto. Sem resposta fica no fim.
  const peso = (g: Grupo): [number, number] => {
    if (!g.key) return [3, 0]
    const n = g.key === 'truques' ? 0 : numero(g.key)
    if (!Number.isNaN(n)) return [0, n]
    const o = LUGAR.get(g.key)
    return o === undefined ? [2, 0] : [1, o]
  }
  const [x, y] = [peso(a), peso(b)]
  return x[0] - y[0] || x[1] - y[1] || a.nome.localeCompare(b.nome, 'pt-BR')
}
/** Junta as fichas pela resposta de um campo. Quem não tem resposta vai para um livro só, no fim */
export function agrupar(l: Ficha[], label: string): Grupo[] {
  const familia = temFamilia(l.map((f) => val(f, label)).filter(Boolean))
  const m = new Map<string, Grupo>()
  for (const f of l) {
    const cru = val(f, label).trim()
    const base = (familia ? partes(cru)[0] : semParenteses(cru)) || cru
    const visto = maiuscula(exibir(base)), key = fold(visto)
    let g = m.get(key)
    if (!g) m.set(key, (g = { key, nome: !cru ? `Sem ${label}` : /^\d/.test(visto) ? `${label} ${visto}` : visto, itens: [], crus: [] }))
    g.itens.push(f)
    if (cru && !g.crus.includes(cru)) g.crus.push(cru)
  }
  return [...m.values()].sort(compara)
}
const respondidos = (g: Grupo[]) => g.filter((x) => x.key)
const quantas = (g: Grupo[]) => respondidos(g).reduce((n, x) => n + x.itens.length, 0)

/** Os campos que dão livros de verdade: poucas respostas diferentes, e pelo menos metade das fichas responde */
export function eixos(l: Ficha[], cat?: Categoria): Eixo[] {
  if (!cat || l.length < POUCAS) return []
  return cat.fields.map((label) => ({ label, grupos: agrupar(l, label) })).filter(({ grupos }) => {
    const n = respondidos(grupos).length
    return n > 1 && n <= MAX && n < l.length * 0.7 && quantas(grupos) >= l.length / 2
  })
}
/** O primeiro campo que enche uma prateleira sem virar um monte de livros finos nem um livro com quase tudo */
export function eixoInicial(l: Eixo[]): Eixo | undefined {
  return l.find(({ grupos }) => {
    const g = respondidos(grupos), n = quantas(grupos)
    return g.length >= 3 && g.length <= 20 && n / g.length >= 4 && g.every((x) => x.itens.length <= n * 0.85)
  }) ?? [...l].sort((a, b) => a.grupos.length - b.grupos.length)[0]
}

/** Um filtro do livro aberto. Em detalhe, separa o que a família juntou: as espadas dentro de Armas */
export interface Faceta { id: string; label: string; opcoes: { key: string; nome: string; n: number }[] }
const DETALHE = 'detalhe:'
const detalhe = (cru: string) => maiuscula(cru.includes(',') ? cru.slice(cru.indexOf(',') + 1).trim() : exibir(cru))

export function facetas(l: Ficha[], cat: Categoria, aberto?: { label: string; grupo: Grupo }): Faceta[] {
  if (l.length < 8) return []
  const out: Faceta[] = []
  for (const label of cat.fields) {
    if (label === aberto?.label) continue
    const g = respondidos(agrupar(l, label))
    if (g.length > 1 && g.length <= MAX && g.length < l.length * 0.7) out.push({ id: label, label, opcoes: g.map((x) => ({ key: x.key, nome: x.nome, n: x.itens.length })) })
  }
  const crus = aberto?.grupo.crus ?? []
  if (crus.length > 1 && crus.length <= MAX) {
    const n = new Map<string, number>()
    for (const f of l) { const v = val(f, aberto!.label).trim(); n.set(v, (n.get(v) ?? 0) + 1) }
    out.splice(1, 0, { id: DETALHE + aberto!.label, label: aberto!.label, opcoes: crus.map((key) => ({ key, nome: detalhe(key), n: n.get(key) ?? 0 })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')) })
  }
  return out.slice(0, aberto ? 3 : 4)
}
export function filtrar(l: Ficha[], by: Record<string, string>): Ficha[] {
  let out = l
  for (const [id, key] of Object.entries(by)) {
    if (!key) continue
    if (id.startsWith(DETALHE)) { const label = id.slice(DETALHE.length); out = out.filter((f) => val(f, label).trim() === key) } else { const dentro = new Set(agrupar(l, id).find((g) => g.key === key)?.itens); out = out.filter((f) => dentro.has(f)) }
  }
  return out
}

/** O nome da lombada em até três linhas, cortado nas palavras. O que não couber termina em reticências */
export function letreiro(nome: string, cabem = 13): string[] {
  // Nome de arquivo, todo ligado por traços, também quebra; e palavra comprida demais é dividida
  nome = (/\s/.test(nome.trim()) ? nome : nome.replace(/[-_.]+/g, ' ')).split(/\s+/).flatMap((p) => (p.length > cabem + 5 ? p.match(new RegExp(`.{1,${cabem}}`, 'gu'))! : [p])).join(' ')
  const out: string[] = []
  for (const p of nome.split(/\s+/).filter(Boolean)) {
    const ultima = out[out.length - 1]
    if (ultima !== undefined && (ultima + ' ' + p).length <= cabem) out[out.length - 1] = ultima + ' ' + p
    else out.push(p)
  }
  return out.length > 3 ? [out[0], out[1], out[2] + '…'] : out
}

/** Onde a pessoa está na estante, num texto só: a categoria e, com um livro aberto, o campo e o grupo */
export interface Onde { cat?: string; label?: string; key?: string }
export const escreverOnde = (o: Onde): string => [o.cat, ...(o.label === undefined ? [] : [o.label, o.key])].map((x) => encodeURIComponent(x ?? '')).join('/')
export function lerOnde(t?: string): Onde {
  if (!t) return {}
  const [cat, label, key] = t.split('/').map(decodeURIComponent)
  return { cat, label, key }
}
