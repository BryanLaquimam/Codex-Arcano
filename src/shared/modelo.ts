import YAML from 'yaml'
import type { Cena } from './cena'
import type { Improviso } from './improviso'
import type { Ameaca, Anotada, Calendario, Entrega, Evento, Misterio } from './tempo'

/** O que existe num mundo. Cada coisa é um arquivo próprio, escrito só pelo aplicativo. */
export type Kind = 'personagem' | 'lugar' | 'faccao' | 'item' | 'historia' | 'sessao' | 'mapa' | 'musica' | 'nota'

/** Quem sabe: a mesa toda, alguns PJs (ids) ou ninguém (lista vazia = segredo do mestre) */
export type Who = 'mesa' | string[]

export interface Field { label: string; value: string }
export interface Fact { text: string; who: Who }
export interface Link { to: string; why: string; who: Who; tipo?: Laco }
/** Que tipo de ligação é, para o quadro de relações */
export type Laco = 'aliado' | 'inimigo' | 'familia' | 'amor' | 'divida' | 'serve' | 'segredo'
export const LACOS: Record<Laco, string> = { aliado: 'Aliados', inimigo: 'Inimigos', familia: 'Família', amor: 'Amor', divida: 'Dívida', serve: 'Trabalha para', segredo: 'Segredo' }
export interface Scene {
  id: string; title: string; minutes?: number; notes: string; cast: string[]; music: string[]; done?: boolean
  /** O mapa onde ela acontece e as cartas que podem aparecer (ids) */
  map?: string; papers?: string[]
  /** Pistas, ameaças e segredos que a pessoa pôs nela */
  uses?: Uso[]
  /** De que sessão veio */
  from?: string
  /** Ficou por fazer e continua em outra sessão (id) ou na gaveta ("*") */
  moved?: string
  /** Na mesa, ficou para a próxima sessão */
  later?: boolean
}
/** Como a pessoa vê o grupo e cada personagem de jogador: o lugar em TRATOS, de 0 a 4 */
export interface Trato { grupo?: number; pj?: Record<string, number> }
/** Uma ponta da história de um personagem de jogador, para puxar em cena. com: quem pode puxar */
export interface Gancho { text: string; com?: string; done?: boolean }
/** de: o mistério, a ameaça ou o dono do segredo; id: a pista. O texto fica como estava quando entrou. */
export interface Uso { tipo: 'pista' | 'ameaca' | 'segredo'; de: string; id?: string; text: string }
/** Um passo do caminho de um item. nome: o dono cuja página foi excluída; sem com e sem nome, ficou sem dono. */
export interface Passo { com?: string; nome?: string; quando: string }
/** Uma foto do item. nome é curto e opcional, como "Aço" */
export interface FotoDoItem { image: string; nome?: string }
export interface Goal { text: string; detail?: string; pj?: string; done?: boolean; moved?: string }
export interface Pin { x: number; y: number; to?: string; label: string; secret?: boolean }
export interface Play { scene?: string; elapsedMs: number; since?: number; target: number }

export interface Entity {
  id: string
  kind: Kind
  name: string
  subtitle: string
  image?: string
  tags: string[]
  pj?: boolean
  fields: Field[]
  facts: Fact[]
  links: Link[]
  /** Do compêndio: "categoria/ficha" ou "livro:id:página" */
  refs?: string[]
  body: string
  updated: number
  /** Sessão */
  number?: number
  done?: boolean
  scenes?: Scene[]
  goals?: Goal[]
  play?: Play
  /** Anotações rápidas feitas durante o jogo */
  log?: Anotada[]
  /** "Anteriormente...", para ler no começo da sessão */
  recap?: string
  /** O texto para os jogadores, feito ao fechar a sessão */
  resumo?: string
  /** Quantas vezes cada personagem de jogador teve a cena para si, marcado pelo mestre */
  luz?: Record<string, number>
  /** Personagem: como vê os outros, as pontas da própria história e a sessão em que foi improvisado */
  trato?: Trato
  hooks?: Gancho[]
  improv?: string
  /** Mapa */
  pins?: Pin[]
  /** Item: com quem está (o id da página, ou "*" para o grupo) e por onde passou, do mais antigo ao mais novo */
  com?: string
  caminho?: Passo[]
  /** Item com mais de uma foto: todas, na ordem em que entraram. image continua dizendo qual é a atual. As outras podem ser segredo. */
  fotos?: FotoDoItem[]
  /** Mapa, nota, música, personagem ou item: em que pasta (ou clima, ou álbum) fica. Sem isso vale a primeira etiqueta; vazio é "Sem pasta" */
  pasta?: string
  /** Mapa preparado para o Foundry: grade, paredes e luzes */
  cena?: Cena
  /** Música */
  url?: string
}

export interface World {
  id: string
  name: string
  tagline: string
  system: string
  theme: string
  color: string
  cover?: string
  created: number
  /** Onde cada um ficou no quadro de relações */
  board?: Record<string, [number, number]>
  calendar?: Calendario
  events?: Evento[]
  threats?: Ameaca[]
  mysteries?: Misterio[]
  handouts?: Entrega[]
  /** Cenas guardadas que ainda não são de nenhuma sessão */
  drawer?: Scene[]
  /** Pastas de notas com cadeado, pelo nome sem acento nem maiúscula */
  locks?: string[]
  /** Capas que a pessoa escolheu. Sem uma aqui, a pasta usa as imagens do que tem dentro. */
  capas?: CapaEscolhida[]
  /** Ambiente e frases da pessoa para improvisar gente e itens */
  improviso?: Improviso
}

export interface Section { kind: Kind; label: string; one: string; add: string; icon: Exclude<Kind, 'item'> | 'gema'; fields: { label: string; hint: string }[] }

export const SECTIONS: Section[] = [
  { kind: 'personagem', label: 'Personagens', one: 'Personagem', add: 'Novo personagem', icon: 'personagem', fields: [
    { label: 'Aparência', hint: 'O que os jogadores veem' }, { label: 'Personalidade', hint: 'Como age e trata os outros' }, { label: 'Fala', hint: 'Uma frase com a voz dessa pessoa' },
    { label: 'Quer', hint: 'O que está tentando conseguir' }, { label: 'Onde', hint: 'Onde o grupo encontra essa pessoa' }, { label: 'Segredo', hint: 'O que só você sabe' } ] },
  { kind: 'lugar', label: 'Lugares', one: 'Lugar', add: 'Novo lugar', icon: 'lugar', fields: [
    { label: 'Como é', hint: 'O que se vê, ouve e cheira ao chegar' }, { label: 'Quem manda', hint: 'Quem decide as coisas aqui' }, { label: 'O que acontece aqui', hint: 'O problema ou a rotina do lugar' }, { label: 'Segredo', hint: 'O que só você sabe' } ] },
  { kind: 'faccao', label: 'Facções e povos', one: 'Facção ou povo', add: 'Nova facção ou povo', icon: 'faccao', fields: [
    { label: 'Quem são', hint: 'Como se apresentam ao mundo' }, { label: 'Querem', hint: 'O objetivo do grupo' }, { label: 'Como agem', hint: 'Do que são capazes para conseguir' }, { label: 'Segredo', hint: 'O que só você sabe' } ] },
  { kind: 'item', label: 'Itens', one: 'Item', add: 'Novo item', icon: 'gema', fields: [
    { label: 'Como é', hint: 'O que se vê ao pegar' }, { label: 'O que faz', hint: 'Para que serve, no seu sistema' }, { label: 'De onde veio', hint: 'Quem fez ou de quem foi' }, { label: 'Segredo', hint: 'O que só você sabe' } ] },
  { kind: 'historia', label: 'Histórias', one: 'História', add: 'Nova história', icon: 'historia', fields: [
    { label: 'Resumo', hint: 'O que aconteceu, em poucas frases' }, { label: 'Quando', hint: 'A época ou a data' }, { label: 'Falta decidir', hint: 'O que ainda está em aberto' } ] },
  { kind: 'sessao', label: 'Sessões', one: 'Sessão', add: 'Nova sessão', icon: 'sessao', fields: [
    { label: 'Sobre o que é', hint: 'A sessão em uma frase' }, { label: 'Acontece de qualquer jeito', hint: 'Um por linha' } ] },
  { kind: 'mapa', label: 'Mapas', one: 'Mapa', add: 'Novo mapa', icon: 'mapa', fields: [] },
  { kind: 'musica', label: 'Trilha sonora', one: 'Música', add: 'Nova música', icon: 'musica', fields: [{ label: 'Quando tocar', hint: 'O momento ou o clima' }] },
  { kind: 'nota', label: 'Notas', one: 'Nota', add: 'Nova nota', icon: 'nota', fields: [] }
]
export const sectionOf = (k: Kind): Section => SECTIONS.find((s) => s.kind === k)!
export const isKind = (k: unknown): k is Kind => SECTIONS.some((s) => s.kind === k)

export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Nome → identificador que também serve de nome de arquivo no Windows */
export function slug(name: string): string {
  const s = fold(name).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '')
  return !s || /^(con|prn|aux|nul|com\d|lpt\d)$/.test(s) ? `item-${s || 'novo'}` : s
}
export function freeId(name: string, taken: (id: string) => boolean): string {
  const base = slug(name)
  let id = base
  for (let i = 2; taken(id); i++) id = `${base}-${i}`
  return id
}

/** O mesmo que freeId, para muitos de uma vez: lembra onde parou em cada nome, em vez de contar tudo de novo */
export function nomeador(usados: Set<string>): (name: string) => string {
  const prox = new Map<string, number>()
  return (name) => {
    const base = slug(name)
    let i = prox.get(base) ?? 1, id: string
    do { id = i === 1 ? base : `${base}-${i}`; i++ } while (usados.has(id))
    prox.set(base, i); usados.add(id)
    return id
  }
}

export const blank = (kind: Kind, id: string, name: string): Entity => ({
  id, kind, name, subtitle: '', tags: [], fields: [], facts: [], links: [], body: '', updated: Date.now(),
  ...(kind === 'sessao' ? { scenes: [], goals: [] } : {}), ...(kind === 'mapa' ? { pins: [] } : {})
})

export function toFile(e: Entity): string {
  const { body, ...rest } = e
  return `---\n${YAML.stringify(rest, { lineWidth: 0 })}---\n\n${body}`
}

const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? v : [])
const str = (v: unknown) => (typeof v === 'string' ? v : v === undefined || v === null ? '' : String(v))
const who = (v: unknown): Who => (v === 'mesa' ? 'mesa' : arr<string>(v))

/** Lê o arquivo; joga erro se não for um arquivo do aplicativo (quem chama avisa, nunca apaga) */
export function fromFile(text: string): Entity {
  const m = text.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?\n)---\n(?:\n)?([\s\S]*)$/)
  if (!m) throw new Error('sem cabeçalho')
  const d = YAML.parse(m[1]) as Partial<Entity>
  if (!d || typeof d !== 'object' || !d.id || !isKind(d.kind)) throw new Error('cabeçalho incompleto')
  return {
    ...d,
    id: str(d.id),
    kind: d.kind,
    name: str(d.name) || 'Sem nome',
    subtitle: str(d.subtitle),
    tags: arr<string>(d.tags).map(str),
    fields: arr<Field>(d.fields).map((f) => ({ label: str(f.label), value: str(f.value) })),
    facts: arr<Fact>(d.facts).map((f) => ({ text: str(f.text), who: who(f.who) })),
    links: arr<Link>(d.links).map((l) => ({ to: str(l.to), why: str(l.why), who: who(l.who), ...(l.tipo && Object.hasOwn(LACOS, l.tipo) ? { tipo: l.tipo } : {}) })),
    body: m[2],
    updated: Number(d.updated) || 0,
    ...(d.kind === 'sessao' ? { goals: arr<Goal>(d.goals), scenes: arr<Scene>(d.scenes).map((s) => ({ ...s, notes: str(s.notes), cast: arr<string>(s.cast), music: arr<string>(s.music) })) } : {}),
    ...(d.kind === 'mapa' ? { pins: arr<Pin>(d.pins) } : {}),
    ...(d.caminho === undefined ? {} : { caminho: arr<Passo>(d.caminho).map((p) => ({ ...(p.com ? { com: str(p.com) } : {}), ...(p.nome ? { nome: str(p.nome) } : {}), quando: str(p.quando) })) }),
    ...(d.fotos === undefined ? {} : { fotos: arr<FotoDoItem | null>(d.fotos).map((f) => ({ image: str(f?.image), ...(f?.nome ? { nome: str(f.nome) } : {}) })).filter((f, i, l) => f.image && l.findIndex((x) => x.image === f.image) === i) }),
    ...(d.pasta === undefined ? {} : { pasta: str(d.pasta) })
  }
}

/** Todas as fotos, com a atual sempre entre elas, mesmo se o arquivo foi mudado à mão */
export function fotosDe(e: Pick<Entity, 'image' | 'fotos'>): FotoDoItem[] {
  const l = e.fotos ?? []
  return e.image && !l.some((f) => f.image === e.image) ? [{ image: e.image }, ...l] : l
}
/** O que guardar: uma foto só, sem nome, fica como sempre foi, apenas em image */
export const comFotos = (l: FotoDoItem[], image: string | undefined): Pick<Entity, 'image' | 'fotos'> => ({ image, fotos: l.length > 1 || l[0]?.nome ? l : undefined })
/** A primeira vira a atual; as seguintes só se juntam, porque podem ser fases que ninguém viu */
export const juntarFoto = (e: Entity, image: string) => comFotos([...fotosDe(e), { image }], e.image ?? image)
export const trocarFoto = (e: Entity, velha: string, image: string) => comFotos(fotosDe(e).map((f) => (f.image === velha ? { ...f, image } : f)), e.image === velha ? image : e.image)
export const nomearFoto = (e: Entity, image: string, nome: string) => comFotos(fotosDe(e).map((f) => (f.image !== image ? f : { image, ...(nome.trim() ? { nome } : {}) })), e.image)
/** A atual não sai: antes a pessoa escolhe outra, para nenhuma fase aparecer sozinha. O arquivo continua na pasta. */
export const tirarFoto = (e: Entity, image: string) => comFotos(fotosDe(e).filter((f) => f.image !== image || image === e.image), e.image)

/** As seções que se organizam em pastas. Na trilha, a pasta é o clima e aparece como disco. */
const COM_PASTA = ['mapa', 'musica', 'nota', 'personagem', 'item', 'lugar', 'faccao'] as const
export type ComPasta = (typeof COM_PASTA)[number]
export const temPasta = (k: unknown): k is ComPasta => COM_PASTA.some((x) => x === k)
export const eSessao = (etiqueta: string) => /^sessao\b/.test(fold(etiqueta.trim()))
/** A escolhida pela pessoa ou, sem escolha, a primeira etiqueta. Só nos mapas e nas notas "Sessão 01" vira pasta: nas outras seções ela diz quando aparece e não o que é. */
export const pastaDoItem = (e: Entity) => (e.pasta ?? (e.kind === 'mapa' || e.kind === 'nota' ? e.tags[0] : e.tags.find((t) => !eSessao(t))) ?? '').trim()
export interface Pasta { key: string; nome: string; itens: Entity[] }
/** Os itens de uma seção separados em pastas, em ordem. Acento e maiúscula não criam pasta nova, e os sem pasta (key vazia) ficam no fim. Personagem de jogador não entra em álbum: fica sempre à vista. */
export function pastasDe(ents: Entity[], kind: ComPasta): Pasta[] {
  const m = new Map<string, Pasta>()
  for (const e of ents) {
    if (e.kind !== kind || (kind === 'personagem' && e.pj)) continue
    const nome = pastaDoItem(e), key = fold(nome), p = m.get(key)
    if (p) p.itens.push(e)
    else m.set(key, { key, nome: nome || (kind === 'musica' ? 'Sem clima' : kind === 'personagem' ? 'Sem álbum' : 'Sem pasta'), itens: [e] })
  }
  return [...m.values()].sort((a, b) => Number(!a.key) - Number(!b.key) || a.nome.localeCompare(b.nome, 'pt-BR'))
}

/** Cadeado nas pastas de notas: só discrição, para nada aparecer sem querer. O arquivo continua legível. */
export const temCadeado = (w: Pick<World, 'locks'>, key: string) => !!key && !!w.locks?.includes(key)
export const comCadeado = (w: Pick<World, 'locks'>, e: Entity) => e.kind === 'nota' && temCadeado(w, fold(pastaDoItem(e)))
export function porCadeado(locks: string[] | undefined, key: string, on: boolean): string[] | undefined {
  const l = (locks ?? []).filter((x) => x !== key)
  if (on && key) l.push(key)
  return l.length ? l : undefined
}
/** Ao mudar o nome da pasta, o cadeado vai junto. Se ela se junta a outra, basta uma das duas ter. */
export const levarCadeado = (w: Pick<World, 'locks'>, de: string, para: string) => (de !== para && temCadeado(w, de) ? porCadeado(porCadeado(w.locks, de, false), para, true) : w.locks)

/** de: a seção; pasta: o nome sem acento nem maiúscula */
export interface CapaEscolhida { de: ComPasta; pasta: string; image: string }
export const capaDe = (w: Pick<World, 'capas'>, de: ComPasta, pasta: string) => w.capas?.find((c) => c.de === de && c.pasta === pasta)?.image
export function porCapa(capas: CapaEscolhida[] | undefined, de: ComPasta, pasta: string, image?: string): CapaEscolhida[] | undefined {
  const l = (capas ?? []).filter((c) => c.de !== de || c.pasta !== pasta)
  if (image && pasta) l.push({ de, pasta, image })
  return l.length ? l : undefined
}
/** Ao mudar o nome da pasta, a capa vai junto. Se ela se junta a outra que já tem capa, vale a da outra. */
export function levarCapa(w: Pick<World, 'capas'>, de: ComPasta, antes: string, depois: string): CapaEscolhida[] | undefined {
  const image = capaDe(w, de, antes)
  if (!image || antes === depois) return w.capas
  const l = porCapa(w.capas, de, antes)
  return capaDe(w, de, depois) ? l : porCapa(l, de, depois, image)
}

/** Troca de quem sabe: liga ou desliga um PJ; com todos ligados vira "mesa toda" */
export function toggleWho(w: Who, pj: string, all: string[]): Who {
  const now = w === 'mesa' ? all : w
  const next = now.includes(pj) ? now.filter((x) => x !== pj) : [...now, pj]
  return all.length > 1 && all.every((x) => next.includes(x)) ? 'mesa' : next
}

export interface Rel { id: string; why: string; who: Who; mine: boolean; index: number; tipo?: Laco }
/** Ligações dos dois lados: as que ele aponta e as que apontam para ele */
export function relsOf(e: Entity, all: Entity[]): Rel[] {
  const out = e.links.map((l, index): Rel => ({ id: l.to, why: l.why, who: l.who, mine: true, index, tipo: l.tipo }))
  for (const o of all) if (o.id !== e.id) o.links.forEach((l, index) => l.to === e.id && out.push({ id: o.id, why: l.why, who: l.who, mine: false, index, tipo: l.tipo }))
  return out
}

/** Minutos de jogo já corridos (relógio esquecido ligado por mais de 12 h não conta) */
export function playedMs(p: Play | undefined, now: number): number {
  if (!p) return 0
  const run = p.since ? now - p.since : 0
  return p.elapsedMs + (run > 0 && run < 12 * 3600_000 ? run : 0)
}
export const fmtMin = (m: number) => { const n = Math.max(0, Math.round(m)); return n >= 60 ? `${Math.floor(n / 60)}h${String(n % 60).padStart(2, '0')}` : `${n} min` }
