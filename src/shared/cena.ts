import { idFoundry } from './foundry'
import { fold, type Entity, type World } from './modelo'

/** Um mapa preparado para a mesa virtual. Tudo em pixels da imagem original; quem converte para o Foundry é o módulo. */
export type TipoParede = 'parede' | 'pedra' | 'porta' | 'trancada' | 'secreta' | 'janela' | 'mureta' | 'mato'
export const PAREDES: Record<TipoParede, { nome: string; sobre: string }> = {
  parede: { nome: 'Parede', sobre: 'Barra passagem, visão, luz e som' },
  pedra: { nome: 'Pedra, estante ou coluna', sobre: 'Barra a passagem e só atrapalha a visão' },
  porta: { nome: 'Porta', sobre: 'Abre e fecha na mesa' },
  trancada: { nome: 'Porta trancada', sobre: 'Só você abre' },
  secreta: { nome: 'Porta secreta', sobre: 'Os jogadores veem uma parede' },
  janela: { nome: 'Janela', sobre: 'Dá para ver através, não dá para passar nem ouvir' },
  mureta: { nome: 'Mureta ou móvel', sobre: 'Barra só a passagem' },
  mato: { nome: 'Mato ou névoa', sobre: 'Dá para passar, e atrapalha a visão' }
}
/** De que a porta é feita: decide o desenho, o som e o movimento. Sem isso, vale a porta que já está pintada no mapa. */
export type Feita = 'madeira' | 'metal' | 'pedra' | 'correr'
export const FEITAS: Record<Feita, string> = { madeira: 'Madeira', metal: 'Metal', pedra: 'Pedra', correr: 'De correr, automática' }
export const PORTAS = new Set<TipoParede>(['porta', 'trancada', 'secreta'])
export type TipoLuz = 'luar' | 'vela' | 'tocha' | 'lampiao' | 'fogueira' | 'lampada' | 'neon' | 'cristal' | 'magica' | 'janela'
/** r é o alcance em quadrados, para valer em qualquer sistema */
export const LUZES: Record<TipoLuz, { nome: string; r: number; cor: string }> = {
  vela: { nome: 'Vela', r: 4, cor: '#ffb45e' }, tocha: { nome: 'Tocha', r: 6, cor: '#ff9c45' }, lampiao: { nome: 'Lampião', r: 6, cor: '#ffc46b' }, fogueira: { nome: 'Fogueira', r: 8, cor: '#ff8534' },
  lampada: { nome: 'Lâmpada', r: 6, cor: '#fff1d6' }, neon: { nome: 'Neon', r: 5, cor: '#ff4fd8' }, cristal: { nome: 'Cristal', r: 5, cor: '#5fe0e6' }, magica: { nome: 'Luz mágica', r: 6, cor: '#9b8cff' }, janela: { nome: 'Luz do dia', r: 5, cor: '#dfeaff' }, luar: { nome: 'Luar', r: 12, cor: '#9db8e8' }
}
export const TERRENOS = { estrada: 'Estrada e floresta', neve: 'Neve', caverna: 'Cavernas e ruínas', acampamento: 'Acampamentos e vilas', construcao: 'Construções', agua: 'Água e barcos', cidade: 'Ruas e cidade', nave: 'Naves e estações', viagem: 'Mapas de viagem' } as const
export type Terreno = keyof typeof TERRENOS
export type TipoGrade = 'quadrada' | 'hexlinha' | 'hexcoluna' | 'livre'
export const GRADES: Record<TipoGrade, string> = { quadrada: 'Quadrada', hexlinha: 'Hexagonal, em linhas', hexcoluna: 'Hexagonal, em colunas', livre: 'Sem grade' }
/** px: tamanho do quadrado; x e y: onde a primeira linha cai. Sem medida, vale a do sistema aberto no Foundry. */
export interface Grade { tipo: TipoGrade; px: number; x: number; y: number; medida?: number; unidade?: string }
/** palpite: veio da sugestão e a pessoa ainda não confirmou. Não vai para o Foundry. */
export interface Parede { a: [number, number, number, number]; t: TipoParede; palpite?: boolean; /** Os três são só de porta */ feita?: Feita; dupla?: boolean; aberta?: boolean }
export interface Luz { x: number; y: number; t: TipoLuz; r: number; cor?: string; palpite?: boolean }
/** Retângulo que leva a outro mapa, ou que avisa quando alguém pisa */
export interface Zona { x: number; y: number; w: number; h: number; to?: string; texto?: string; todos?: boolean; pausa?: boolean; /** Abre as portas que encostam nela */ abre?: boolean }
export interface Cena {
  w: number; h: number; grade: Grade; paredes: Parede[]; luzes: Luz[]; zonas: Zona[]
  /** 0 é dia claro, 1 é breu */
  escuro: number
  regiao?: string; local?: string; terreno?: Terreno; hora?: 'dia' | 'noite'; proxima?: boolean
  /** Este mapa é outro andar daquele */
  andarDe?: string; andar?: number
  /** Imagem do mesmo tamanho, só com os telhados e o resto transparente */
  telhado?: string
}

const NOMES: [Terreno, RegExp][] = [
  ['viagem', /\b(mapa mundi|mundo|viagem|continente|regiao|world)\b/], ['neve', /\b(neve|gelo|glacial|nevasca|snow|ice)\b/], ['nave', /\b(nave|estacao|espacial|hangar|ship ?deck|starship)\b/],
  ['caverna', /\b(caverna|gruta|mina|galeria|toca|ruina|ruinas|cripta|tumba|masmorra|ossario|cave|dungeon|crypt|ruins?)\b/], ['agua', /\b(cais|porto|barco|navio|praia|farol|ilha|dock|harbor|boat)\b/],
  ['acampamento', /\b(acampamento|fazenda|vila|vilarejo|galinheiro|camp|farm|village)\b/], ['estrada', /\b(estrada|trilha|floresta|clareira|bosque|ponte|carroca|road|forest|bridge|clearing)\b/],
  ['cidade', /\b(rua|ruas|praca|beco|becos|portao|mercado|street|market|square)\b/], ['construcao', /\b(taverna|casa|pousada|quarto|quartos|salao|armazem|sede|porao|sotao|terreo|andar|templo|altar|torre|castelo|escritorio|predio|tavern|house|inn|temple)\b/]
]
export const terrenoDe = (name: string): Terreno | undefined => NOMES.find(([, r]) => r.test(fold(name)))?.[0]
/** Primeira preparação, com o que dá para saber pelo nome e pelas ligações */
export function novaCena(e: Entity, ents: Entity[], w: number, h: number): Cena {
  const ligados = [...e.links.map((l) => l.to), ...(e.pins ?? []).map((p) => p.to), ...ents.filter((o) => o.links.some((l) => l.to === e.id)).map((o) => o.id)]
  const lugar = ents.find((o) => o.kind === 'lugar' && fold(e.name).includes(fold(o.name))) ?? ents.find((o) => o.kind === 'lugar' && ligados.includes(o.id))
  const terreno = terrenoDe(e.name)
  const noite = /\bnoite\b/.test(fold(e.name)), dia = /\bdia\b/.test(fold(e.name))
  return {
    w, h, grade: { tipo: 'quadrada', px: Math.max(20, Math.round(Math.max(w, h) / 28)), x: 0, y: 0 }, paredes: [], luzes: [], zonas: [], escuro: noite ? 0.7 : terreno === 'caverna' ? 0.85 : 0,
    ...(lugar ? { local: lugar.name } : {}), ...(terreno ? { terreno } : {}), ...(noite ? { hora: 'noite' as const } : dia ? { hora: 'dia' as const } : {})
  }
}

/* ---------- Paredes ---------- */
/** Só porta tem material, folha dupla e jeito de começar. Secreta parece parede, então não ganha desenho; trancada não começa aberta. */
export const extrasDaPorta = (p: Omit<Parede, 'a'>): Pick<Parede, 'feita' | 'dupla' | 'aberta'> => PORTAS.has(p.t) ? { ...(p.feita && p.t !== 'secreta' ? { feita: p.feita } : {}), ...(p.dupla && p.t !== 'secreta' ? { dupla: true } : {}), ...(p.aberta && p.t !== 'trancada' ? { aberta: true } : {}) } : {}
const perto = (a: number, b: number, c: number, d: number, m: number) => Math.hypot(a - c, b - d) <= m
/** Porta ou janela desenhada em cima de uma parede abre espaço nela, em vez de ficar dobrada */
export function encaixar(l: Parede[], nova: Parede, folga: number): Parede[] {
  if (!PORTAS.has(nova.t) && nova.t !== 'janela') return [...l, nova]
  const [x1, y1, x2, y2] = nova.a
  for (let i = 0; i < l.length; i++) {
    const p = l[i]
    if (p.t !== 'parede') continue
    const [a, b, c, d] = p.a
    const len = Math.hypot(c - a, d - b)
    if (len < 1) continue
    const [ux, uy] = [(c - a) / len, (d - b) / len]
    const em = (x: number, y: number) => ({ t: (x - a) * ux + (y - b) * uy, fora: Math.abs((x - a) * uy - (y - b) * ux) })
    const [p1, p2] = [em(x1, y1), em(x2, y2)].sort((m, n) => m.t - n.t)
    if (p1.fora > folga || p2.fora > folga || p1.t < -folga || p2.t > len + folga || p2.t - p1.t < 1) continue
    const [t1, t2] = [Math.max(0, p1.t), Math.min(len, p2.t)]
    const no = (t: number): [number, number] => [Math.round(a + ux * t), Math.round(b + uy * t)]
    const out = l.filter((_, k) => k !== i)
    if (t1 > folga / 2) out.push({ ...p, a: [a, b, ...no(t1)] })
    out.push({ ...nova, a: [...(t1 > folga / 2 ? no(t1) : [a, b] as [number, number]), ...(len - t2 > folga / 2 ? no(t2) : [c, d] as [number, number])] })
    if (len - t2 > folga / 2) out.push({ ...p, a: [...no(t2), c, d] })
    return out
  }
  return [...l, nova]
}
/** Ponta mais próxima que já existe, para as paredes fecharem sem fresta */
export function ima(l: Parede[], x: number, y: number, folga: number): [number, number] | undefined {
  let best: [number, number] | undefined, d = folga
  for (const { a } of l) for (const [px, py] of [[a[0], a[1]], [a[2], a[3]]]) { const k = Math.hypot(px - x, py - y); if (k <= d) { d = k; best = [px, py] } }
  return best
}
/** Arrastar um canto leva junto todas as paredes que se encontram nele */
export const moverCanto = (l: Parede[], de: [number, number], para: [number, number]): Parede[] => l.map((p) => {
  const i = perto(p.a[0], p.a[1], ...de, 1), f = perto(p.a[2], p.a[3], ...de, 1)
  return i || f ? { ...p, a: [...(i ? para : [p.a[0], p.a[1]]), ...(f ? para : [p.a[2], p.a[3]])] as Parede['a'] } : p
})

/* ---------- Para o Foundry ---------- */
export interface Nivel { id: string; nome: string; imagem: string; /** 0 é o térreo, negativo é para baixo */ andar: number; telhado?: string }
export interface CenaFoundry {
  id: string; mapa: string; nome: string; pasta: string[]; proxima: boolean; w: number; h: number; grade: Grade; escuro: number; niveis: Nivel[]
  paredes: { id: string; nivel: number; a: Parede['a']; t: TipoParede; feita?: Feita; dupla?: boolean; aberta?: boolean }[]
  luzes: { id: string; nivel: number; x: number; y: number; r: number; t: TipoLuz; cor: string }[]
  zonas: { id: string; nivel: number; x: number; y: number; w: number; h: number; nome: string; nivelPara?: number; para?: { cena: string; zona: string }; texto?: string; todos?: boolean; pausa?: boolean; portas?: string[] }[]
}
export interface MapasFoundry { formato: 'codex-arcano-mapas'; /** 2 quando usa algo que o módulo antigo não conhece */ versao: 1 | 2; mundo: { id: string; nome: string }; cenas: CenaFoundry[]; /** Todas as da próxima sessão, até as que não estão neste arquivo */ proximas: string[] }
type Pronto = Entity & { cena: Cena; image: string }
const pronto = (e: Entity): e is Pronto => e.kind === 'mapa' && !!e.cena && !!e.image
/** Mapas que viram uma cena: os andares vão dentro do principal */
export const principais = (ents: Entity[]): Pronto[] => { const ids = new Set(ents.filter(pronto).map((e) => e.id)); return ents.filter(pronto).filter((e) => !e.cena.andarDe || !ids.has(e.cena.andarDe) || e.cena.andarDe === e.id) }
const andaresDe = (e: Pronto, ents: Entity[]): Pronto[] => [e, ...ents.filter(pronto).filter((o) => o.id !== e.id && o.cena.andarDe === e.id)].sort((a, b) => (a.id === e.id ? 0 : a.cena.andar ?? 1) - (b.id === e.id ? 0 : b.cena.andar ?? 1))
/** Por lugar primeiro. Um local só ganha pasta própria com dois mapas, para não virar um monte de pastas de um. */
export function pastaDe(e: Pronto, ents: Entity[]): string[] {
  const c = e.cena
  if (c.terreno === 'viagem') return [TERRENOS.viagem]
  // "Porto", "porto" e "Pôrto" são o mesmo lugar: vale a grafia do primeiro mapa, para nunca nascer pasta repetida
  const grafia = (k: 'regiao' | 'local') => { const v = c[k]?.trim(); return v && (ents.find((o) => fold(o.cena?.[k]?.trim() ?? '') === fold(v))?.cena?.[k]?.trim() ?? v) }
  const regiao = grafia('regiao'), local = grafia('local')
  if (regiao) {
    const irmaos = principais(ents).filter((o) => fold(o.cena.regiao?.trim() ?? '') === fold(regiao) && o.cena.terreno !== 'viagem' && local && fold(o.cena.local?.trim() ?? '') === fold(local)).length
    return ['Lugares', regiao, irmaos > 1 ? local! : 'Outros locais']
  }
  if (local) return ['Lugares', local]
  return ['Encontros prontos', c.terreno ? TERRENOS[c.terreno] : 'Sem tipo']
}
export function nomeDaCena(e: Pronto): string {
  const { local, hora } = e.cena
  const n = local && !fold(e.name).includes(fold(local)) ? `${local}: ${e.name}` : e.name
  return hora && !fold(n).includes(hora) ? `${n} (${hora})` : n
}
/** O que vale a pena conferir antes de levar */
export function avisosDe(e: Pronto, ents: Entity[]): string[] {
  const out: string[] = []
  for (const a of andaresDe(e, ents)) {
    const c = a.cena, em = a.id === e.id ? '' : ` em ${a.name}`
    if ([...c.paredes, ...c.luzes].some((x) => x.palpite)) out.push(`Há sugestões que você ainda não confirmou${em}. Elas não vão.`)
    if (!c.paredes.some((p) => !p.palpite) && c.terreno !== 'viagem') out.push(`Sem paredes${em}: os personagens vão ver o mapa inteiro.`)
    if (c.escuro > 0.5 && !c.luzes.some((l) => !l.palpite)) out.push(`Está escuro e sem nenhuma luz${em}.`)
    for (const z of c.zonas) if (z.abre && !z.to && !c.paredes.some((p) => !p.palpite && PORTAS.has(p.t) && encosta(p.a, z))) out.push(`Uma área deveria abrir uma porta${em}, mas nenhuma encosta nela.`)
    for (const z of c.zonas) if (z.to) {
      const o = ents.find((x) => x.id === z.to)
      if (!o || !pronto(o)) out.push(`A passagem para ${o?.name ?? 'um mapa que não existe mais'} não vai, porque ele não está preparado.`)
      else if (raiz(o, ents).id !== e.id && !o.cena.zonas.some((v) => v.to === a.id)) out.push(`Falta marcar a volta em ${o.name}. Sem ela, a passagem não vai.`)
    }
    if (a.id !== e.id && Math.abs(c.w / c.h - e.cena.w / e.cena.h) > 0.02) out.push(`${a.name} tem outro formato de imagem e pode ficar esticado.`)
  }
  return [...new Set(out)]
}
const raiz = (e: Pronto, ents: Entity[]): Pronto => (e.cena.andarDe ? principais(ents).find((o) => o.id === e.cena.andarDe) ?? e : e)
/** O Foundry quer quadrado de tamanho inteiro e pelo menos 100 px: a cena cresce o que for preciso */
const escala = (c: Cena) => { const px = c.grade.px; const alvo = px >= 100 ? Math.round(px) : 100; return { k: alvo / px, alvo } }

/** O trecho encosta no retângulo? Recorta o trecho nos quatro lados e vê se sobra alguma coisa. */
export function encosta([x1, y1, x2, y2]: Parede['a'], r: { x: number; y: number; w: number; h: number }): boolean {
  let a = 0, b = 1
  for (const [d, q] of [[x1 - x2, x1 - r.x], [x2 - x1, r.x + r.w - x1], [y1 - y2, y1 - r.y], [y2 - y1, r.y + r.h - y1]]) {
    if (d === 0) { if (q < 0) return false } else if (d < 0) a = Math.max(a, q / d)
    else b = Math.min(b, q / d)
  }
  return a <= b
}
export function paraMapas(w: World, ents: Entity[], ids: Set<string>): { arquivo: MapasFoundry; imagens: string[] } {
  const chave = (x: string) => idFoundry(`${w.id}/cena/${x}`)
  const imagens = new Set<string>()
  const lista = principais(ents)
  const cenas = lista.filter((e) => ids.has(e.id)).map((e): CenaFoundry => {
    const { k, alvo } = escala(e.cena)
    const W = Math.round(e.cena.w * k), H = Math.round(e.cena.h * k)
    const andares = andaresDe(e, ents)
    // Dois mapas não podem ficar na mesma altura: cada um ganha o seu degrau, na ordem escolhida
    const de = (a: Pronto) => (a.id === e.id ? 0 : a.cena.andar || 1)
    const alturas = new Map<string, number>([[e.id, 0]])
    andares.filter((a) => de(a) > 0).forEach((a, i) => alturas.set(a.id, i + 1))
    andares.filter((a) => de(a) < 0).reverse().forEach((a, i) => alturas.set(a.id, -i - 1))
    const out: CenaFoundry = {
      id: chave(e.id), mapa: e.id, nome: nomeDaCena(e), pasta: pastaDe(e, ents), proxima: !!e.cena.proxima, w: W, h: H, escuro: e.cena.escuro,
      grade: { ...e.cena.grade, px: alvo, x: Math.round(e.cena.grade.x * k), y: Math.round(e.cena.grade.y * k) }, niveis: andares.map((a) => ({ id: chave('nivel/' + a.id), nome: andares.length > 1 && a.id === e.id && a.name === e.name ? 'Térreo' : a.name, imagem: a.image, andar: alturas.get(a.id)!, ...(a.cena.telhado ? { telhado: a.cena.telhado } : {}) })), paredes: [], luzes: [], zonas: []
    }
    const escadas: { a: number; b: number; x: number; y: number; w: number; h: number }[] = []
    andares.forEach((a, nivel) => {
      imagens.add(a.image)
      if (a.cena.telhado) imagens.add(a.cena.telhado)
      const fx = W / a.cena.w, fy = H / a.cena.h
      const X = (v: number) => Math.round(v * fx), Y = (v: number) => Math.round(v * fy)
      a.cena.paredes.forEach((p, i) => { const c: Parede['a'] = [X(p.a[0]), Y(p.a[1]), X(p.a[2]), Y(p.a[3])]; if (!p.palpite && (c[0] !== c[2] || c[1] !== c[3])) out.paredes.push({ id: chave(`${a.id}/parede/${i}`), nivel, a: c, t: p.t, ...extrasDaPorta(p) }) })
      a.cena.luzes.forEach((l, i) => { if (!l.palpite) out.luzes.push({ id: chave(`${a.id}/luz/${i}`), nivel, x: X(l.x), y: Y(l.y), r: l.r, t: l.t, cor: l.cor ?? LUZES[l.t].cor }) })
      a.cena.zonas.forEach((z, i) => {
        const r = { x: X(z.x), y: Y(z.y), w: Math.max(1, X(z.w)), h: Math.max(1, Y(z.h)) }
        const base = { id: chave(`${a.id}/zona/${i}`), nivel, ...r }
        if (!z.to) { const portas = z.abre ? out.paredes.filter((p) => p.nivel === nivel && PORTAS.has(p.t) && encosta(p.a, r)).map((p) => p.id) : []; if (z.texto?.trim() || z.pausa || portas.length) out.zonas.push({ ...base, nome: z.texto?.trim().slice(0, 80) || (z.pausa ? 'Pausa' : 'Abre a porta'), ...(portas.length ? { portas } : {}), ...(z.texto?.trim() ? { texto: z.texto.trim() } : {}), ...(z.todos ? { todos: true } : {}), ...(z.pausa ? { pausa: true } : {}) }); return }
        const o = ents.find((x) => x.id === z.to)
        if (!o || !pronto(o)) return
        const para = andares.findIndex((x) => x.id === o.id)
        if (para === nivel) return
        if (para >= 0) {
          // Uma escada marcada nos dois andares é a mesma escada
          if (escadas.some((s) => Math.min(s.a, s.b) === Math.min(nivel, para) && Math.max(s.a, s.b) === Math.max(nivel, para) && r.x < s.x + s.w && s.x < r.x + r.w && r.y < s.y + s.h && s.y < r.y + r.h)) return
          escadas.push({ a: nivel, b: para, ...r }); out.zonas.push({ ...base, nome: `Escada para ${o.name}`, nivelPara: para }); return
        }
        const volta = o.cena.zonas.findIndex((v) => v.to === a.id)
        if (volta >= 0) out.zonas.push({ ...base, nome: `Ir para ${o.name}`, para: { cena: chave(raiz(o, ents).id), zona: chave(`${o.id}/zona/${volta}`) } })
      })
    })
    return out
  })
  return { arquivo: { formato: 'codex-arcano-mapas', versao: cenas.some((c) => c.paredes.some((p) => p.t === 'pedra' || p.feita || p.dupla || p.aberta)) ? 2 : 1, mundo: { id: w.id, nome: w.name }, cenas, proximas: lista.filter((e) => e.cena.proxima).map((e) => chave(e.id)) }, imagens: [...imagens] }
}
