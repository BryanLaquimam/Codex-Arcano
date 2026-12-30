import type { Ficha } from './compendio'
import { numero, val } from './compendio'

export type Sorte = () => number
const pick = <T,>(l: T[], r: Sorte): T => l[Math.min(l.length - 1, Math.floor(r() * l.length))]

/** Pedaços de nomes inventados, por som. Não vêm de nenhum livro. */
/** `inteiro`: nome e sobrenome prontos, combinados, em vez de sílabas */
export const SONS: Record<string, { name: string; a: string[]; b: string[]; c: string[]; inteiro?: boolean }> = {
  suave: { name: 'Suaves', a: 'Ael Lia Nae Syl Eli Ila Mae Ori Thae Cael Vei Ama'.split(' '), b: ['', 'li', 'ra', 'the', 'na', 'lo', 'ri'], c: 'riel wen dra nor lis ne thas mir ra lian'.split(' ') },
  duro: { name: 'Duros', a: 'Gor Brak Thur Dur Kra Bor Grum Harg Vor Rag Dro Ulf'.split(' '), b: ['', 'ga', 'ru', 'da', 'o'], c: 'dak grim nar rik mund gar tok din bek rok'.split(' ') },
  comum: { name: 'Do povo', a: 'Ber Mar Tel Jo Hen Rosa Cla Al Ger Lu Is Bel'.split(' '), b: ['', 'ti', 'ma', 'ri', 'de'], c: 'to na lda rdo ta ro nda bel mo ca'.split(' ') },
  sombrio: { name: 'Sombrios', a: 'Mal Vex Nyr Zar Mor Xan Sev Ash Ner Ul'.split(' '), b: ['', 'a', 'ze', 'vi', 'o'], c: 'thos zira kar veth ghul rath xis mora dris'.split(' ') },
  hoje: { name: 'De hoje', inteiro: true, a: 'Ana Bruno Camila Davi Elisa Fábio Gabi Heitor Inês Jorge Karen Leandro Marina Nelson Olívia Paulo Raquel Samuel Teresa Ulisses Vera Wagner Yara Zeca Alice Beto Clara Diego Ester Felipe Gil Helena Igor Júlia Kátia Lucas Míriam Noel Otávio Priscila Renato Sônia Tiago Valéria'.split(' '), b: [''], c: 'Alves Barros Campos Dantas Esteves Farias Guedes Horta Ibáñez Jardim Klein Lacerda Macedo Nakamura Otero Paiva Queiroz Rangel Sampaio Tavares Uchoa Vidal Weber Xavier Yamada Zanetti Moura Brandão Cardoso Duarte Fontes Leal Prado Rossi Salem Teles Vargas'.split(' ') },
  futuro: { name: 'Do futuro', a: 'Kai Nyx Zek Rho Jax Vee Tal Ory Ix Sol Dex Lyr Qua Ren'.split(' '), b: ['', 'a', 'o', 'i', 'en'], c: 'ra ton lix vek dar mio sha nex rin tro va kos'.split(' ') }
}
const nome = (t: string) => t.slice(0, 1).toUpperCase() + t.slice(1)
const liso = (t: string) => t.toLowerCase().replace(/(.)\1\1+/g, '$1$1')
/** Aprende os sons dos nomes que o mundo já tem. Com poucos nomes, não dá para aprender. */
/** Dá para falar em voz alta? Sem três vogais ou quatro consoantes seguidas, nem fim travado */
export const soa = (w: string) => { const t = w.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return /[aeiouy]/.test(t) && !/[aeiouy]{4}|[^aeiouy]{4}|(.)\1\1|^([^aeiouy])\2|q(?!u)/.test(t) && !FEIO.test(t) }
const FEIO = /put[ao]|merd|bost|caga|caral|foda|porra|^cu|cu$|rola$|penis|vagin|xota|xana|bunda|viad|pinto|pica$|peid|mij|hitl|nazi/
/** Tratamento não é nome: não ensina som */
const TITULO = new Set('dona dom seu sua senhor senhora capitao capitã capitão rei rainha padre madre irmao irmã irmão mestre mestra doutor doutora professor professora velho velha tio tia lorde lady barão barao baronesa sargento agente'.split(' '))
export function parecidos(seed: string[], n: number, r: Sorte = Math.random): string[] {
  const words = [...new Set(seed.flatMap((s) => s.split(/[\s'’-]+/)).filter((w) => /^\p{Lu}\p{Ll}{2,}$/u.test(w)).map((w) => w.toLowerCase()).filter((w) => !TITULO.has(w)))]
  if (words.length < 12) return []
  const next = new Map<string, string[]>()
  // Do par de letras e, quando ele só tem um caminho, às vezes da última letra: assim o nome não sai igual a um que existe
  for (const w of words) { const s = '^^' + w + '$'; for (let i = 0; i + 2 < s.length; i++) for (const k of [s.slice(i, i + 2), s[i + 1]]) { const l = next.get(k); if (l) l.push(s[i + 2]); else next.set(k, [s[i + 2]]) } }
  const out = new Set<string>()
  for (let k = 0; k < n * 80 && out.size < n; k++) {
    let s = '^^'
    while (s.length < 14) { const par = next.get(s.slice(-2)), c = pick((par && (new Set(par).size > 1 || r() < 0.4) ? par : next.get(s.slice(-1))) ?? ['$'], r); if (c === '$') break; s += c }
    const w = s.slice(2)
    if (w.length >= 3 && w.length <= 9 && soa(w) && !words.includes(w)) out.add(nome(w))
  }
  return [...out]
}
export function nomes(som: string, n: number, r: Sorte = Math.random): string[] {
  const s = SONS[som] ?? SONS.comum
  const out = new Set<string>()
  for (let k = 0; k < n * 20 && out.size < n; k++) { const x = s.inteiro ? `${pick(s.a, r)} ${pick(s.c, r)}` : nome(liso(pick(s.a, r) + pick(s.b, r) + pick(s.c, r))); if (soa(x) || k > n * 15) out.add(x) }
  return [...out]
}
export interface Pedido { cat: string; by: Record<string, string>; range?: { field: string; min?: number; max?: number }; n: number; repeat: boolean }
export function caberiam(l: Ficha[], p: Omit<Pedido, 'n' | 'repeat'>): Ficha[] {
  return l.filter((f) => f.cat === p.cat && Object.entries(p.by).every(([k, v]) => !v || val(f, k) === v) && (!p.range || (p.range.min === undefined && p.range.max === undefined) || ((x) => !Number.isNaN(x) && x >= (p.range!.min ?? -Infinity) && x <= (p.range!.max ?? Infinity))(numero(val(f, p.range.field)))))
}
/** Sorteia fichas que já existem no compêndio; agrupa quando a mesma sai mais de uma vez */
export function sortear(l: Ficha[], p: Pedido, r: Sorte = Math.random): { f: Ficha; n: number }[] {
  const pool = [...caberiam(l, p)]
  const out = new Map<Ficha, number>()
  for (let i = 0; i < p.n && pool.length; i++) { const f = pick(pool, r); out.set(f, (out.get(f) ?? 0) + 1); if (!p.repeat) pool.splice(pool.indexOf(f), 1) }
  return [...out].map(([f, n]) => ({ f, n }))
}
/** Uma tabela: cada linha é uma opção. "1-3 texto" ou "1–3: texto" vale por três. */
export function opcoes(text: string): { t: string; w: number }[] {
  return text.split('\n').map((l) => l.replace(/^\s*[-*•]\s+/, '').trim()).filter(Boolean).map((l) => {
    const m = l.match(/^(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?\s*[:.)]?\s+(.+)$/)
    if (!m) return { t: l, w: 1 }
    const [a, b] = [Number(m[1]), m[2] === undefined ? Number(m[1]) : Number(m[2]) || 100]
    return b >= a ? { t: m[3], w: b - a + 1 } : { t: l, w: 1 }
  })
}
export function rolar(text: string, r: Sorte = Math.random): string {
  const l = opcoes(text)
  let at = r() * l.reduce((n, x) => n + x.w, 0)
  for (const x of l) if ((at -= x.w) < 0) return x.t
  return l.at(-1)?.t ?? ''
}
