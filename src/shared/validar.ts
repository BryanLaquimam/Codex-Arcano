import { GRUPO } from './itens'
import type { Categoria, Ficha, Livro } from './compendio'
import type { Linha, Paginas } from './livro'
import type { Mostra } from './mostrar'
import { PAPEIS, type Ameaca, type Calendario, type Data, type Entrega, type Evento, type Misterio, type Papel, type TipoNota } from './tempo'
import { ARES, CLIMAS, type Ar, type Tempo } from './clima'
import { FEITAS, GRADES, LUZES, PAREDES, TERRENOS, type Cena } from './cena'
import { MAX_ARQUIVOS, type Decisao } from './pasta'
import { AMBIENTES, LISTAS, type Ambiente, type Improviso, type Lista } from './improviso'
import { NOTAS, TRATOS } from './mesa'
import { NA_GAVETA } from './montagem'
import { isKind, LACOS, SECTIONS, temPasta, type CapaEscolhida, type Laco, type Entity, type Scene, type Uso, type World } from './modelo'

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
const list = <T>(v: unknown, w: string, f: (v: unknown) => T, max = 5000): T[] => (Array.isArray(v) && v.length <= max ? v.map(f) : bad(w))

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

const int = (v: unknown, w: string, min: number, max: number): number => { const n = num(v, w); return Number.isInteger(n) && n >= min && n <= max ? n : bad(w) }
const date = (v: unknown): Data => { const o = obj(v, 'data'); return { y: int(o.y, 'ano', -100_000, 100_000), m: int(o.m, 'mês', 0, 59), d: int(o.d, 'dia', 1, 500) } }
const cor = (v: unknown) => (/^#[0-9a-f]{6}$/i.test(String(v)) ? String(v) : bad('cor'))
export function vCalendar(v: unknown): Calendario {
  const o = obj(v, 'calendário')
  const months = list(o.months, 'meses', (m) => { const x = obj(m, 'mês'); return { name: name(x.name), days: int(x.days, 'dias do mês', 1, 400) } })
  if (!months.length || months.length > 60) bad('meses')
  return drop<Calendario>({
    era: name(o.era), months, weekdays: list(o.weekdays, 'dias da semana', name).slice(0, 30), first: int(o.first, 'dia da semana', 0, 30),
    moons: list(o.moons, 'luas', (l) => { const x = obj(l, 'lua'); const cycle = num(x.cycle, 'ciclo da lua'); return { name: name(x.name), cycle: cycle >= 1 && cycle <= 5000 ? cycle : bad('ciclo da lua'), shift: num(x.shift, 'lua'), color: cor(x.color) } }),
    seasons: list(o.seasons, 'estações', (s) => { const x = obj(s, 'estação'); return drop({ name: name(x.name), m: int(x.m, 'estação', 0, months.length - 1), d: int(x.d, 'estação', 1, 401), ar: opt(x.ar, (a) => (Object.hasOwn(ARES, String(a)) ? (a as Ar) : bad('clima da estação'))) }) }),
    leap: opt(o.leap, (l) => { const x = obj(l, 'ano bissexto'); return { every: int(x.every, 'ano bissexto', 2, 1000), m: int(x.m, 'ano bissexto', 0, months.length - 1) } }), today: date(o.today),
    weather: opt(o.weather, (w) => { const x = obj(w, 'clima'); return drop({ seed: int(x.seed, 'clima', 0, 2 ** 31), fixed: opt(x.fixed, (l) => list(l, 'clima', (f) => { const y = obj(f, 'clima'); return { date: date(y.date), kind: Object.hasOwn(CLIMAS, String(y.kind)) ? (y.kind as Tempo) : bad('clima') } })) }) })
  })
}
const evento = (v: unknown): Evento => { const o = obj(v, 'acontecimento'); return drop({ id: vId(o.id), date: date(o.date), title: name(o.title), text: text(o.text, 'acontecimento'), known: opt(o.known, bool), yearly: opt(o.yearly, bool), to: opt(o.to, vId) }) }
const ameaca = (v: unknown): Ameaca => { const o = obj(v, 'ameaça'); const steps = list(o.steps, 'passos', (x) => text(x, 'passo', 5000)); return drop({ id: vId(o.id), name: name(o.name), steps, done: int(o.done, 'passo', 0, steps.length), to: opt(o.to, vId) }) }
const misterio = (v: unknown): Misterio => { const o = obj(v, 'mistério'); return drop({ id: vId(o.id), title: name(o.title), truth: text(o.truth, 'mistério'), done: opt(o.done, bool), clues: list(o.clues, 'pistas', (c) => { const x = obj(c, 'pista'); return drop({ id: vId(x.id), text: text(x.text, 'pista', 20_000), to: opt(x.to, vId), found: opt(x.found, bool) }) }) }) }
const entrega = (v: unknown): Entrega => { const o = obj(v, 'carta'); return drop({ id: vId(o.id), paper: Object.hasOwn(PAPEIS, String(o.paper)) ? (o.paper as Papel) : bad('papel'), title: name(o.title), text: text(o.text, 'carta'), sign: name(o.sign), image: opt(o.image, vImage) }) }

const degrau = (v: unknown) => int(v, 'relação', 0, TRATOS.length - 1)
const porId = (v: unknown, w: string, f: (v: unknown) => number) => Object.fromEntries(list(Object.entries(obj(v, w)), w, (e) => { const [k, n] = e as [string, unknown]; return [vId(k), f(n)] as [string, number] }))
const vLista = (v: unknown): Lista => (Object.hasOwn(LISTAS, String(v)) ? (v as Lista) : bad('lista'))
function vImproviso(v: unknown): Improviso {
  const o = obj(v, 'improviso')
  return drop<Improviso>({
    ambiente: opt(o.ambiente, (a) => (Object.hasOwn(AMBIENTES, String(a)) ? (a as Ambiente) : bad('ambiente'))), so: opt(o.so, (l) => list(l, 'listas', vLista)),
    listas: opt(o.listas, (l) => Object.fromEntries(list(Object.entries(obj(l, 'listas')), 'listas', (e) => { const [k, t] = e as [string, unknown]; return [vLista(k), list(t, 'lista', (x) => text(x, 'frase', 1000))] as [Lista, string[]] })))
  })
}

const USOS: Record<Uso['tipo'], 1> = { pista: 1, ameaca: 1, segredo: 1 }
const cenaDaSessao = (v: unknown): Scene => {
  const x = obj(v, 'cena')
  return drop<Scene>({
    id: vId(x.id), title: name(x.title), minutes: opt(x.minutes, (n) => num(n, 'minutos')), notes: text(x.notes, 'cena'), cast: list(x.cast, 'elenco', vId), music: list(x.music, 'músicas', vId), done: opt(x.done, bool),
    map: opt(x.map, vId), papers: opt(x.papers, (l) => list(l, 'cartas da cena', vId)), from: opt(x.from, vId), moved: opt(x.moved, (m) => (m === NA_GAVETA ? NA_GAVETA : vId(m))), later: opt(x.later, bool),
    uses: opt(x.uses, (l) => list(l, 'pistas da cena', (u) => { const y = obj(u, 'pista da cena'); return drop<Uso>({ tipo: Object.hasOwn(USOS, String(y.tipo)) ? (y.tipo as Uso['tipo']) : bad('pista da cena'), de: vId(y.de), id: opt(y.id, vId), text: text(y.text, 'pista da cena') }) }))
  })
}

export function vWorldNew(v: unknown): Omit<World, 'id' | 'created'> {
  const o = obj(v, 'mundo')
  if (!name(o.name).trim()) bad('o mundo precisa de um nome')
  return drop({ name: name(o.name).trim(), tagline: text(o.tagline, 'descrição', 500), system: name(o.system), theme: vId(o.theme), color: /^#[0-9a-f]{6}$/i.test(String(o.color)) ? String(o.color) : bad('cor'), cover: opt(o.cover, vImage) })
}
const capaEscolhida = (v: unknown): CapaEscolhida => { const o = obj(v, 'capa'); return { de: temPasta(o.de) ? o.de : bad('capa'), pasta: name(o.pasta), image: vImage(o.image) } }
export function vWorld(v: unknown): World {
  const o = obj(v, 'mundo')
  return drop({
    ...vWorldNew(o), id: vId(o.id), created: num(o.created, 'data'),
    calendar: opt(o.calendar, vCalendar), events: opt(o.events, (l) => list(l, 'acontecimentos', evento)), threats: opt(o.threats, (l) => list(l, 'ameaças', ameaca)),
    mysteries: opt(o.mysteries, (l) => list(l, 'mistérios', misterio)), handouts: opt(o.handouts, (l) => list(l, 'cartas', entrega)), locks: opt(o.locks, (l) => list(l, 'cadeados', name)), capas: opt(o.capas, (l) => list(l, 'capas', capaEscolhida)), drawer: opt(o.drawer, (l) => list(l, 'gaveta', cenaDaSessao)),
    improviso: opt(o.improviso, vImproviso),
    board: opt(o.board, (b) => Object.fromEntries(list(Object.entries(obj(b, 'quadro')), 'quadro', (e) => { const [k, p] = e as [string, unknown]; return [vId(k), Array.isArray(p) && p.length === 2 ? [num(p[0], 'quadro'), num(p[1], 'quadro')] : bad('quadro')] as [string, [number, number]] })))
  })
}

const medida = (v: unknown) => { const n = num(v, 'medida do mapa'); return Math.abs(n) <= 100_000 ? n : bad('medida do mapa') }
const chave = <T extends string>(o: Record<T, unknown>, v: unknown, w: string): T => (Object.hasOwn(o, String(v)) ? (v as T) : bad(w))
function vCena(v: unknown): Cena {
  const o = obj(v, 'cena'), g = obj(o.grade, 'grade')
  const lado = (x: unknown) => { const n = medida(x); return n >= 1 ? Math.round(n) : bad('tamanho do mapa') }
  return drop<Cena>({
    w: lado(o.w), h: lado(o.h), escuro: Math.min(1, Math.max(0, medida(o.escuro))),
    grade: drop({ tipo: chave(GRADES, g.tipo, 'grade'), px: Math.max(5, medida(g.px)), x: medida(g.x), y: medida(g.y), medida: opt(g.medida, (n) => { const k = medida(n); return k > 0 ? k : bad('grade') }), unidade: opt(g.unidade, (t) => text(t, 'grade', 20)) }),
    paredes: list(o.paredes, 'paredes', (p) => { const x = obj(p, 'parede'); const a = list(x.a, 'parede', medida); return drop({ a: a.length === 4 ? (a as [number, number, number, number]) : bad('parede'), t: chave(PAREDES, x.t, 'parede'), palpite: x.palpite === true || undefined, feita: opt(x.feita, (f) => chave(FEITAS, f, 'porta')), dupla: x.dupla === true || undefined, aberta: x.aberta === true || undefined }) }),
    luzes: list(o.luzes, 'luzes', (l) => { const x = obj(l, 'luz'); return drop({ x: medida(x.x), y: medida(x.y), t: chave(LUZES, x.t, 'luz'), r: Math.min(200, Math.max(0.5, medida(x.r))), cor: opt(x.cor, cor), palpite: x.palpite === true || undefined }) }),
    zonas: list(o.zonas, 'zonas', (z) => { const x = obj(z, 'zona'); return drop({ x: medida(x.x), y: medida(x.y), w: Math.max(1, medida(x.w)), h: Math.max(1, medida(x.h)), to: opt(x.to, vId), texto: opt(x.texto, (t) => text(t, 'zona', 500)), todos: x.todos === true || undefined, pausa: x.pausa === true || undefined, abre: x.abre === true || undefined }) }),
    regiao: opt(o.regiao, name), local: opt(o.local, name), terreno: opt(o.terreno, (t) => chave(TERRENOS, t, 'terreno')), hora: opt(o.hora, (t) => (t === 'dia' || t === 'noite' ? t : bad('hora'))), proxima: o.proxima === true || undefined,
    andarDe: opt(o.andarDe, vId), andar: opt(o.andar, (n) => int(n, 'andar', -50, 200)), telhado: opt(o.telhado, vImage)
  })
}
const dono = (v: unknown) => (v === GRUPO ? GRUPO : vId(v))
export function vEntity(v: unknown): Entity {
  const o = obj(v, 'item')
  return drop<Entity>({
    id: vId(o.id), kind: vKind(o.kind), name: name(o.name), subtitle: text(o.subtitle, 'subtítulo', 1000), image: opt(o.image, vImage),
    tags: list(o.tags, 'etiquetas', name), pj: opt(o.pj, bool),
    fields: list(o.fields, 'campos', (f) => { const x = obj(f, 'campo'); return { label: name(x.label), value: text(x.value, 'campo') } }),
    facts: list(o.facts, 'fatos', (f) => { const x = obj(f, 'fato'); return { text: text(x.text, 'fato'), who: who(x.who) } }),
    links: list(o.links, 'ligações', (l) => { const x = obj(l, 'ligação'); return drop({ to: vId(x.to), why: text(x.why, 'ligação', 5000), who: who(x.who), tipo: opt(x.tipo, (t) => (Object.hasOwn(LACOS, String(t)) ? (t as Laco) : bad('ligação'))) }) }),
    refs: opt(o.refs, (r) => list(r, 'compêndio', (x) => { const s = text(x, 'compêndio', 200); return /^([a-z0-9-]+\/[a-z0-9-]+|livro:[a-z0-9-]+:\d+)$/.test(s) ? s : bad('compêndio') })),
    body: text(o.body, 'texto'), updated: num(o.updated, 'data'), number: opt(o.number, (n) => num(n, 'número')), done: opt(o.done, bool),
    scenes: opt(o.scenes, (s) => list(s, 'cenas', cenaDaSessao)),
    goals: opt(o.goals, (s) => list(s, 'objetivos', (g) => { const x = obj(g, 'objetivo'); return drop({ text: text(x.text, 'objetivo', 2000), detail: opt(x.detail, (d) => text(d, 'objetivo')), pj: opt(x.pj, vId), done: opt(x.done, bool), moved: opt(x.moved, vId) }) })),
    play: opt(o.play, (p) => { const x = obj(p, 'relógio'); return drop({ scene: opt(x.scene, vId), elapsedMs: num(x.elapsedMs, 'relógio'), since: opt(x.since, (n) => num(n, 'relógio')), target: num(x.target, 'relógio') }) }),
    pins: opt(o.pins, (s) => list(s, 'marcadores', (p) => { const x = obj(p, 'marcador'); return drop({ x: num(x.x, 'posição'), y: num(x.y, 'posição'), to: opt(x.to, vId), label: name(x.label), secret: opt(x.secret, bool) }) })),
    com: opt(o.com, dono), caminho: opt(o.caminho, (l) => list(l, 'caminho do item', (p) => { const x = obj(p, 'caminho do item'); return drop({ com: opt(x.com, dono), nome: opt(x.nome, name), quando: text(x.quando, 'caminho do item', 1000) }) })),
    fotos: opt(o.fotos, (l) => list(l, 'fotos', (f) => { const x = obj(f, 'foto'); return drop({ image: vImage(x.image), nome: opt(x.nome, name) }) }, 500)),
    pasta: opt(o.pasta, name), cena: opt(o.cena, vCena),
    recap: opt(o.recap, (r) => text(r, 'resumo')), resumo: opt(o.resumo, (r) => text(r, 'resumo')), improv: opt(o.improv, vId),
    luz: opt(o.luz, (l) => porId(l, 'espaço na sessão', (n) => int(n, 'espaço na sessão', 0, 1000))),
    trato: opt(o.trato, (t) => { const x = obj(t, 'relação'); return drop({ grupo: opt(x.grupo, degrau), pj: opt(x.pj, (l) => porId(l, 'relação', degrau)) }) }),
    hooks: opt(o.hooks, (l) => list(l, 'ganchos', (h) => { const x = obj(h, 'gancho'); return drop({ text: text(x.text, 'gancho', 20_000), com: opt(x.com, vId), done: opt(x.done, bool) }) })),
    log: opt(o.log, (l) => list(l, 'anotações', (a) => { const x = obj(a, 'anotação'); return drop({ at: num(x.at, 'hora'), text: text(x.text, 'anotação', 20_000), scene: opt(x.scene, vId), tipo: opt(x.tipo, (t) => (Object.hasOwn(NOTAS, String(t)) ? (t as TipoNota) : bad('anotação'))), pj: opt(x.pj, vId), de: opt(x.de, vId), era: opt(x.era, degrau), item: opt(x.item, vId) }) })),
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
export function vMostra(v: unknown): Mostra {
  const o = obj(v, 'tela dos jogadores')
  const base = { theme: vId(o.theme), color: cor(o.color) }
  if (o.kind === 'imagem') return drop({ ...base, kind: 'imagem' as const, world: vId(o.world), image: vImage(o.image), title: opt(o.title, name), pins: opt(o.pins, (l) => list(l, 'marcadores', (p) => { const x = obj(p, 'marcador'); return { x: num(x.x, 'posição'), y: num(x.y, 'posição'), label: name(x.label) } })) })
  if (o.kind === 'papel') return { ...base, kind: 'papel', world: vId(o.world), paper: entrega(o.paper) }
  if (o.kind === 'texto') return { ...base, kind: 'texto', title: name(o.title), text: text(o.text, 'texto', 200_000) }
  return { ...base, kind: 'nada' }
}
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
/** O que a pessoa conferiu da pasta: só números da lista que o sistema mesmo fez */
export const vDecisoes = (v: unknown): Decisao[] => list(v, 'lista', (x) => { const o = obj(x, 'arquivo'); return drop({ i: int(o.i, 'arquivo', 0, MAX_ARQUIVOS), name: name(o.name).trim() || 'Sem nome', kind: opt(o.kind, vKind), de: opt(o.de, (d) => int(d, 'arquivo', 0, MAX_ARQUIVOS)), pasta: opt(o.pasta, name) }) }, MAX_ARQUIVOS)
export const ALL_KINDS = SECTIONS.map((s) => s.kind)
