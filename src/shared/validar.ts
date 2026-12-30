import type { Categoria, Ficha, Livro } from './compendio'
import type { Linha, Paginas } from './livro'
import { isKind, SECTIONS, type Entity, type World } from './modelo'

/**
 * Confere tudo o que a tela manda para o sistema. A tela é tratada como não confiável:
 * um texto colado ou uma imagem estranha nunca pode virar gravação fora do mundo.
 */
const MAX_TEXT = 2_000_000
const bad = (what: string): never => { throw new Error(`Pedido recusado: ${what}`) }
type Obj = Record<string, unknown>
const obj = (v: unknown, w: string): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : bad(w))
const text = (v: unknown, w: string, max = MAX_TEXT): string => (typeof v === 'string' && v.length <= max ? v : bad(w))
const opt = <T>(v: unknown, f: (v: unknown) => T): T | undefined => (v === undefined || v === null ? undefined : f(v))
const num = (v: unknown, w: string): number => (typeof v === 'number' && Number.isFinite(v) ? v : bad(w))
const bool = (v: unknown) => v === true
const list = <T>(v: unknown, w: string, f: (v: unknown) => T): T[] => (Array.isArray(v) && v.length <= 5000 ? v.map(f) : bad(w))

export const vId = (v: unknown): string => { const s = text(v, 'identificador', 80); return /^[a-z0-9][a-z0-9-]*$/.test(s) ? s : bad('identificador') }
export const vKind = (v: unknown) => (isKind(v) ? v : bad('seção'))
export const vImage = (v: unknown): string => { const s = text(v, 'imagem', 120); return /^[a-z0-9][a-z0-9-]*\.(png|jpe?g|webp|gif|avif|bmp)$/.test(s) ? s : bad('imagem') }
export const vUrl = (v: unknown): string => {
  const s = text(v, 'endereço', 2000)
  let u: URL
  try { u = new URL(s) } catch { return bad('endereço') }
  return u.protocol === 'https:' && !u.username && !u.password ? u.toString() : bad('só abro endereços https')
}
const who = (v: unknown) => (v === 'mesa' ? ('mesa' as const) : list(v, 'quem sabe', vId))
const name = (v: unknown) => text(v, 'nome', 300)
const drop = <T extends object>(o: T): T => { for (const k of Object.keys(o) as (keyof T)[]) if (o[k] === undefined) delete o[k]; return o }

export function vWorldNew(v: unknown): Omit<World, 'id' | 'created'> {
  const o = obj(v, 'mundo')
  if (!name(o.name).trim()) bad('o mundo precisa de um nome')
  return drop({ name: name(o.name).trim(), tagline: text(o.tagline, 'descrição', 500), system: name(o.system), theme: vId(o.theme), color: /^#[0-9a-f]{6}$/i.test(String(o.color)) ? String(o.color) : bad('cor'), cover: opt(o.cover, vImage) })
}
export function vWorld(v: unknown): World {
  const o = obj(v, 'mundo')
  return { ...vWorldNew(o), id: vId(o.id), created: num(o.created, 'data') }
}

export function vEntity(v: unknown): Entity {
  const o = obj(v, 'item')
  return drop<Entity>({
    id: vId(o.id), kind: vKind(o.kind), name: name(o.name), subtitle: text(o.subtitle, 'subtítulo', 1000), image: opt(o.image, vImage),
    tags: list(o.tags, 'etiquetas', name), pj: opt(o.pj, bool),
    fields: list(o.fields, 'campos', (f) => { const x = obj(f, 'campo'); return { label: name(x.label), value: text(x.value, 'campo') } }),
    facts: list(o.facts, 'fatos', (f) => { const x = obj(f, 'fato'); return { text: text(x.text, 'fato'), who: who(x.who) } }),
    links: list(o.links, 'ligações', (l) => { const x = obj(l, 'ligação'); return { to: vId(x.to), why: text(x.why, 'ligação', 5000), who: who(x.who) } }),
    refs: opt(o.refs, (r) => list(r, 'compêndio', (x) => { const s = text(x, 'compêndio', 200); return /^([a-z0-9-]+\/[a-z0-9-]+|livro:[a-z0-9-]+:\d+)$/.test(s) ? s : bad('compêndio') })),
    body: text(o.body, 'texto'), updated: num(o.updated, 'data'), number: opt(o.number, (n) => num(n, 'número')), done: opt(o.done, bool),
    scenes: opt(o.scenes, (s) => list(s, 'cenas', (c) => { const x = obj(c, 'cena'); return drop({ id: vId(x.id), title: name(x.title), minutes: opt(x.minutes, (n) => num(n, 'minutos')), notes: text(x.notes, 'cena'), cast: list(x.cast, 'elenco', vId), music: list(x.music, 'músicas', vId), done: opt(x.done, bool) }) })),
    goals: opt(o.goals, (s) => list(s, 'objetivos', (g) => { const x = obj(g, 'objetivo'); return drop({ text: text(x.text, 'objetivo', 2000), detail: opt(x.detail, (d) => text(d, 'objetivo')), pj: opt(x.pj, vId), done: opt(x.done, bool) }) })),
    play: opt(o.play, (p) => { const x = obj(p, 'relógio'); return drop({ scene: opt(x.scene, vId), elapsedMs: num(x.elapsedMs, 'relógio'), since: opt(x.since, (n) => num(n, 'relógio')), target: num(x.target, 'relógio') }) }),
    pins: opt(o.pins, (s) => list(s, 'marcadores', (p) => { const x = obj(p, 'marcador'); return drop({ x: num(x.x, 'posição'), y: num(x.y, 'posição'), to: opt(x.to, vId), label: name(x.label) }) })),
    url: opt(o.url, (u) => (u === '' ? '' : text(u, 'endereço', 2000)))
  })
}

export function vFicha(v: unknown): Ficha {
  const o = obj(v, 'ficha')
  return drop<Ficha>({
    id: o.id === '' ? '' : vId(o.id), cat: vId(o.cat), name: name(o.name).trim() || bad('a ficha precisa de um nome'),
    fields: list(o.fields, 'campos', (f) => { const x = obj(f, 'campo'); return { label: name(x.label), value: text(x.value, 'campo') } }),
    text: text(o.text, 'texto'), source: name(o.source), page: opt(o.page, (n) => num(n, 'página')), book: opt(o.book, vId), updated: num(o.updated, 'data')
  })
}
export const vFichas = (v: unknown) => list(v, 'fichas', vFicha)
export const vIds = (v: unknown) => list(v, 'fichas', vId)
export const vCats = (v: unknown): Categoria[] => {
  const l = list(v, 'categorias', (c) => { const o = obj(c, 'categoria'); const id = vId(o.id); return { id: id === 'compendio' ? bad('categoria') : id, label: name(o.label), one: name(o.one), fields: list(o.fields, 'campos', name) } })
  return new Set(l.map((c) => c.id)).size === l.length ? l : bad('categoria repetida')
}
export function vBook(v: unknown): Livro {
  const o = obj(v, 'livro')
  return drop<Livro>({ id: vId(o.id), name: name(o.name), pages: num(o.pages, 'páginas'), last: opt(o.last, (n) => num(n, 'página')), marks: list(o.marks, 'marcadores', (m) => { const x = obj(m, 'marcador'); return { page: num(x.page, 'página'), note: name(x.note) } }) })
}
export const vPages = (v: unknown): Paginas => list(v, 'páginas', (p) => list(p, 'linhas', (l) => (Array.isArray(l) && l.length === 4 ? ([text(l[0], 'linha', 20_000), num(l[1], 'linha'), text(l[2], 'linha', 200), l[3] ? 1 : 0] as Linha) : bad('linha'))))
/** Confere o começo do arquivo: só passa imagem de verdade (nada de SVG, que pode ter código) */
export function imageExt(b: Uint8Array): string | null {
  const s = (from: number, n: number) => String.fromCharCode(...b.slice(from, from + n))
  if (b[0] === 0x89 && s(1, 3) === 'PNG') return 'png'
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg'
  if (s(0, 4) === 'RIFF' && s(8, 4) === 'WEBP') return 'webp'
  if (s(0, 4) === 'GIF8') return 'gif'
  if (s(4, 4) === 'ftyp' && /avi[fs]/.test(s(8, 4))) return 'avif'
  return null
}
export const ALL_KINDS = SECTIONS.map((s) => s.kind)
