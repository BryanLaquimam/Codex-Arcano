import type { Field } from './modelo'

/* Texto de um PDF em linhas, guardado ao lado do livro. Serve para procurar e para montar fichas a partir de um exemplo. */
/** [texto, tamanho da letra, letra, começa parágrafo (1) ou continua (0)] */
export type Linha = [string, number, string, 0 | 1]
export type Paginas = Linha[][]
interface Pedaco { str: string; hasEOL: boolean; fontName: string; height: number; width: number; transform: number[] }

const clean = (t: string) => t.replace(/\u00ad/g, '').replace(/[ \t\u00a0]+/g, ' ')
/** Junta os pedaços que o PDF entrega em linhas, na ordem em que o livro foi escrito (respeita as colunas) */
export function linhas(items: Pedaco[], font: (id: string) => string): Linha[] {
  const out: (Linha & { x?: number; y?: number })[] = []
  let cur: { t: string; w: Map<string, number>; size: number; x: number; y: number; end: number } | null = null
  let prev: { x: number; y: number; size: number } | null = null
  const close = () => {
    if (cur && clean(cur.t).trim()) {
      const key = [...cur.w].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''
      const gap = !prev || prev.y - cur.y > Math.max(prev.size, cur.size) * 1.75 || cur.y > prev.y + 2 || cur.x - prev.x > cur.size * 0.7 && Math.abs(cur.x - prev.x) < cur.size * 4
      out.push([clean(cur.t).trim(), Math.round(cur.size * 2) / 2, font(key), gap ? 1 : 0])
      prev = { x: cur.x, y: cur.y, size: cur.size }
    }
    cur = null
  }
  for (const it of items) {
    const [x, y] = [it.transform[4], it.transform[5]]
    const size = Math.hypot(it.transform[2], it.transform[3]) || it.height
    if (cur && it.str.trim() && (Math.abs(y - cur.y) > Math.max(size, cur.size) * 0.6 || x < cur.end - size * 3)) close()
    if (it.str) {
      cur ??= { t: '', w: new Map(), size, x, y, end: x }
      if (cur.t && it.str.trim() && x - cur.end > size * 0.18 && !/\s$/.test(cur.t) && !/^\s/.test(it.str)) cur.t += ' '
      cur.t += it.str
      if (it.str.trim()) { cur.w.set(it.fontName, (cur.w.get(it.fontName) ?? 0) + it.str.length); cur.size = Math.max(cur.size, size); cur.end = x + it.width }
    }
    if (it.hasEOL) close()
  }
  close()
  return out.map((l) => [l[0], l[1], l[2], l[3]])
}
/** Palavras inteiras do livro, para saber quando o hífen no fim da linha é só quebra */
export function palavras(p: Paginas): Set<string> {
  const s = new Set<string>()
  for (const pg of p) for (const l of pg) for (const w of l[0].toLowerCase().match(/[\p{L}]{4,}/gu) ?? []) s.add(w)
  return s
}
export function juntar(ls: Linha[], words?: Set<string>): string {
  let out = ''
  for (const [i, l] of ls.entries()) {
    if (!i) { out = l[0]; continue }
    const cut = out.match(/([\p{L}]+)-$/u)
    const next = l[0].match(/^[\p{Ll}]+/u)
    if (cut && next) out = words?.has((cut[1] + next[0]).toLowerCase()) ? out.slice(0, -1) + l[0] : out + l[0]
    else out += (l[3] || /^[•▪◦*]/.test(l[0]) ? '\n\n' : ' ') + l[0]
  }
  return out.replace(/^[•▪◦]\s*/gm, '- ')
}
/** "Alcance: 9 m" vira campo. Só linhas curtas logo no começo, antes do texto corrido */
export function campos(ls: Linha[]): { fields: Field[]; rest: Linha[] } {
  const fields: Field[] = []
  let i = 0
  let skipped = 0
  const start: Linha[] = []
  for (; i < ls.length; i++) {
    const m = ls[i][0].match(/^([\p{Lu}][\p{L} ./'’-]{1,28}):\s*(.*)$/u)
    if (m) { fields.push({ label: m[1].trim(), value: m[2].trim() }); continue }
    // Valor que continua na linha de baixo
    const last = fields.at(-1)
    if (last && !ls[i][3] && (!last.value || /[,(;]$/.test(last.value) || /^[\p{Ll}(]/u.test(ls[i][0]) && !/[.!?)]$/.test(last.value) && last.value.length > 24)) { last.value = (last.value + ' ' + ls[i][0]).trim(); continue }
    if (fields.length || ++skipped > 2) break
    start.push(ls[i])
  }
  return fields.length ? { fields: fields.filter((f) => f.value), rest: [...start, ...ls.slice(i)] } : { fields: [], rest: ls }
}
export interface Achado { name: string; page: number; fields: Field[]; text: string }
const norm = (t: string) => t.normalize('NFKD').replace(/[\u0300-\u036f\s\u00ad-]/g, '').toLowerCase()
/** Onde, na página, está a linha do título que a pessoa marcou */
export function acharTitulo(page: Linha[], picked: string): number {
  const first = norm(picked.trim().split('\n')[0]).slice(0, 60)
  if (first.length < 2) return -1
  const exact = page.findIndex((l) => norm(l[0]) === first)
  return exact >= 0 ? exact : page.findIndex((l) => { const n = norm(l[0]); return n.startsWith(first) || (n.length > 2 && first.startsWith(n)) })
}
/** Todas as partes do livro com o título na mesma letra do exemplo. A pessoa revisa antes de guardar. */
export function parecidas(p: Paginas, page: number, line: number, from = 1, to = p.length): Achado[] {
  const ex = p[page - 1]?.[line]
  if (!ex) return []
  const same = (l: Linha) => l[1] === ex[1] && l[2] === ex[2] && /\p{L}/u.test(l[0])
  const words = palavras(p)
  const flat: { l: Linha; page: number }[] = []
  // Cabeçalho e rodapé se repetem em muitas páginas: não fazem parte das fichas
  const seen = new Map<string, number>()
  const edge = (pg: Linha[], i: number) => i < 2 || i >= pg.length - 2
  const key = (t: string) => t.replace(/\d+/g, '#').toLowerCase()
  for (const pg of p) for (const k of new Set(pg.filter((_, i) => edge(pg, i)).map((l) => key(l[0])))) seen.set(k, (seen.get(k) ?? 0) + 1)
  // Um título no alto da página pode parecer cabeçalho ("Poder 12", "Poder 13"): esse só sai se for idêntico
  const exact = new Map<string, number>()
  for (const pg of p) for (const l of pg) if (same(l)) exact.set(l[0], (exact.get(l[0]) ?? 0) + 1)
  for (let n = from; n <= Math.min(to, p.length); n++) p[n - 1].forEach((l, i) => { if (!(edge(p[n - 1], i) && (/^\d+$/.test(l[0]) || (seen.get(key(l[0])) ?? 0) >= 4 && (!same(l) || (exact.get(l[0]) ?? 0) >= 4)))) flat.push({ l, page: n }) })
  const out: Achado[] = []
  for (let i = 0; i < flat.length; i++) {
    if (!same(flat[i].l)) continue
    let name = flat[i].l[0]
    const at = flat[i].page
    let j = i + 1
    // Título que ocupa duas linhas
    while (j < flat.length && same(flat[j].l) && !flat[j].l[3] && flat[j].page === at && name.length + flat[j].l[0].length < 80) name += ' ' + flat[j++].l[0]
    const body: Linha[] = []
    for (; j < flat.length && !same(flat[j].l) && flat[j].l[1] <= ex[1] && body.length < 400; j++) body.push(flat[j].l)
    i = j - 1
    if (!body.length) continue
    const c = campos(body)
    out.push({ name: name.slice(0, 200), page: at, fields: c.fields.map((f) => ({ label: f.label, value: f.value.slice(0, 2000) })), text: juntar(c.rest, words) })
  }
  return out
}
export interface Trecho { page: number; before: string; hit: string; after: string }
export function procurarLivro(p: Paginas, q: string, max = 200): Trecho[] {
  const f = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const k = f(q.trim())
  const out: Trecho[] = []
  if (k.length < 2) return out
  for (const [i, pg] of p.entries()) {
    const t = pg.map((l) => l[0]).join(' ').normalize('NFC')
    const low = f(t)
    // Sem acentos o texto pode encolher; aí mostra só a página
    const even = low.length === t.length
    for (let at = low.indexOf(k), n = 0; at >= 0 && n < 3; at = low.indexOf(k, at + k.length), n++) {
      const src = even ? t : low
      out.push({ page: i + 1, before: src.slice(Math.max(0, at - 45), at), hit: src.slice(at, at + k.length), after: src.slice(at + k.length, at + k.length + 70) })
      if (out.length >= max) return out
    }
  }
  return out
}
