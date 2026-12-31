import YAML from 'yaml'
import { blank, fold, temPasta, type Entity, type FotoDoItem, type Kind } from './modelo'

export const MAX_ARQUIVOS = 30_000
/** Em que pé está: o total só existe depois que a lista de arquivos ficou pronta */
export interface Andamento { fase: 'listar' | 'olhar' | 'ler' | 'copiar' | 'gravar'; n: number; total?: number }

/** Uma pasta qualquer, de qualquer jeito: o que é cada arquivo e em que seção ele parece caber. Aqui nada lê nem grava. */
export type Tipo = 'texto' | 'imagem' | 'livro' | 'fora'
/** O que foi achado no disco */
export interface Arquivo { rel: string; tipo: Tipo; /** Por que não entra, ou o que se perde */ nota?: string; /** Imagens que o texto mostra */ mostra?: string[] }
/** O palpite que a pessoa confere. "de" é o texto de quem a imagem vira a foto. */
export interface Achado { i: number; rel: string; tipo: Tipo; name: string; kind?: Kind; de?: number; nota?: string; /** A pasta de onde veio, quando o nome dela diz algo além da seção */ pasta?: string }
export interface Decisao { i: number; name: string; kind?: Kind; de?: number; pasta?: string }

const PALAVRAS: [Kind, string][] = [
  ['mapa', 'mapa mapas map maps battlemap battlemaps'],
  ['sessao', 'sessao sessoes session sessions'],
  ['personagem', 'npc npcs pnj pnjs pj pjs pc pcs personagem personagens character characters heroi herois vilao viloes jogador jogadores player players pessoa pessoas gente retrato retratos portrait portraits token tokens monstro monstros criatura criaturas'],
  ['lugar', 'lugar lugares local locais localidades cidade cidades vila vilas city cities location locations place places regiao regioes reino reinos masmorra masmorras dungeon dungeons taverna tavernas'],
  ['faccao', 'faccao faccoes faction factions guilda guildas povo povos raca racas organizacao organizacoes ordem ordens familia familias cla clas culto cultos'],
  ['historia', 'historia historias story stories lore missao missoes quest quests aventura aventuras arco arcos trama tramas enredo'],
  ['musica', 'trilha trilhas musica musicas music'],
  ['nota', 'nota notas note notes anotacao anotacoes regra regras handout handouts'],
  ['item', 'item itens items objeto objetos arma armas armadura armaduras weapon weapons armor reliquia reliquias relic relics artefato artefatos artifact artifacts tesouro tesouros treasure loot equipamento equipamentos equipment']
]
const QUAL = new Map(PALAVRAS.flatMap(([k, l]) => l.split(' ').map((p) => [p, k] as const)))
const palpite = (s: string): Kind | undefined => { for (const p of fold(s).split(/[^a-z0-9]+/)) { const k = QUAL.get(p); if (k) return k } return undefined }
const partes = (rel: string) => { const p = rel.split('/'); const file = p.pop()!; return { dirs: p, stem: file.replace(/\.[^.]+$/, ''), file } }
export const nomeLimpo = (stem: string): string => {
  const s = (/\s/.test(stem) ? stem : stem.replace(/[-_]+/g, ' ')).replace(/_+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200)
  return s ? s[0].toUpperCase() + s.slice(1) : 'Sem nome'
}
function secao(rel: string, tipo: Tipo, raiz: string): Kind | undefined {
  const { dirs, stem } = partes(rel)
  const dele = palpite(stem)
  // "Mapa do vale.png" na pasta Cidades é um mapa, e "Sessão 3.md" é sessão onde estiver
  if ((tipo === 'imagem' && dele === 'mapa') || (tipo === 'texto' && dele === 'sessao')) return dele
  for (const d of [...dirs].reverse()) { const k = palpite(d); if (k) return k }
  return dele ?? palpite(raiz)
}
const COMUNS = new Set('retrato retratos portrait portraits token tokens imagem imagens image images img imgs foto fotos arte artes art arts anexo anexos attachments assets arquivo arquivos files texto textos docs documentos de da do das dos e the of and'.split(' '))
/** A pasta mais próxima que diz algo novo: em "NPCs/Porto Alto/Fotos" é "Porto Alto", e em "NPCs" não há nenhuma. Dentro da própria seção, o tipo conta: "Itens/Armas" é "Armas". */
function origem(rel: string): string | undefined {
  const { dirs } = partes(rel)
  for (let i = dirs.length - 1; i >= 0; i--) {
    const uteis = fold(dirs[i]).split(/[^\p{L}\p{N}]+/u).filter((p) => p && !/^\d+$/.test(p) && !COMUNS.has(p)), k = palpite(dirs[i])
    if (uteis.some((p) => !QUAL.has(p)) || (uteis.length && k && dirs.slice(0, i).some((d) => palpite(d) === k))) return nomeLimpo(dirs[i])
  }
  return undefined
}
/** raiz é o nome da pasta escolhida, que também pode dizer alguma coisa ("NPCs") */
export function propor(l: Arquivo[], raiz: string): Achado[] {
  const out = l.map((a, i): Achado => {
    const base = { i, rel: a.rel, tipo: a.tipo, name: nomeLimpo(partes(a.rel).stem), ...(a.nota ? { nota: a.nota } : {}) }
    const kind = a.tipo === 'texto' || a.tipo === 'imagem' ? secao(a.rel, a.tipo, raiz) : undefined
    const pasta = a.tipo === 'texto' || a.tipo === 'imagem' ? origem(a.rel) : undefined
    return { ...base, ...(kind ? { kind } : {}), ...(pasta ? { pasta } : {}) }
  })
  const info = l.map((a) => { const p = partes(a.rel); return { dir: fold(p.dirs.join('/')), stem: fold(p.stem), file: fold(p.file) } })
  const fotos = new Map<string, number[]>(), porArquivo = new Map<string, number[]>()
  const junta = (m: Map<string, number[]>, k: string, i: number) => { const x = m.get(k); if (x) x.push(i); else m.set(k, [i]) }
  l.forEach((a, i) => { if (a.tipo === 'imagem') { junta(fotos, info[i].stem, i); junta(porArquivo, info[i].file, i) } })
  const textosCom = new Map<string, number>()
  l.forEach((a, i) => { if (a.tipo === 'texto') textosCom.set(info[i].stem, (textosCom.get(info[i].stem) ?? 0) + 1) })
  const livre = (i: number) => out[i].de === undefined
  const tem = new Set<number>()
  const usar = (img: number | undefined, i: number) => { if (img === undefined || tem.has(i)) return; out[img].de = i; tem.add(i) }
  // Mesmo nome na mesma pasta; depois mesmo nome em outra, se só existir um texto assim; depois a primeira que o texto mostra
  l.forEach((a, i) => { if (a.tipo === 'texto') usar(fotos.get(info[i].stem)?.find((x) => livre(x) && info[x].dir === info[i].dir), i) })
  l.forEach((a, i) => { if (a.tipo === 'texto' && textosCom.get(info[i].stem) === 1) usar(fotos.get(info[i].stem)?.find(livre), i) })
  l.forEach((a, i) => {
    if (a.tipo !== 'texto') return
    for (const m of a.mostra ?? []) { const c = (porArquivo.get(fold(m.split('/').pop()!)) ?? []).filter(livre); if (c.length) { usar(c.find((x) => info[x].dir === info[i].dir) ?? c[0], i); break } }
  })
  // Um item pode ter várias fotos: as outras que o texto dele mostra também são dele
  l.forEach((a, i) => {
    if (a.tipo !== 'texto' || out[i].kind !== 'item') return
    for (const m of a.mostra ?? []) { const c = (porArquivo.get(fold(m.split('/').pop()!)) ?? []).filter(livre); if (c.length) out[c.find((x) => info[x].dir === info[i].dir) ?? c[0]].de = i }
  })
  return out
}
/** Em que lugar a foto vem na página do texto: a de mesmo nome antes, depois na ordem em que aparecem */
export function lugarDaFoto(foto: string, texto: Pick<Arquivo, 'rel' | 'mostra'>): number {
  const f = partes(foto)
  if (fold(f.stem) === fold(partes(texto.rel).stem)) return -1
  const n = (texto.mostra ?? []).findIndex((m) => fold(m.split('/').pop()!) === fold(f.file))
  return n < 0 ? Infinity : n
}
/** "Lâmina (Aço).png" → "Aço" */
export const nomeDaFoto = (rel: string): string | undefined => partes(rel).stem.match(/\(([^()]+)\)(?: \d+)?$/)?.[1].trim().slice(0, 40) || undefined

/* ---------- Textos ---------- */
const semAcento = (s: string) => { try { return decodeURIComponent(s) } catch { return s } }
const FOTO = /\.(png|jpe?g|webp|gif|avif|bmp|svg)$/i
/** Imagens que um texto do Obsidian (ou Markdown comum) mostra */
export function imagensDoTexto(t: string): string[] {
  return [...t.matchAll(/!\[\[([^\]|#]+)[^\]]*\]\]|!\[[^\]]*\]\(<?([^)>\n]+?)>?(?:\s+"[^"]*")?\)/g)].map((m) => semAcento((m[1] ?? m[2]).trim())).filter((x) => FOTO.test(x) && !/^[a-z]+:/i.test(x)).slice(0, 200)
}
/** Texto comum: cada linha continua sendo uma linha, e < não some como se fosse HTML */
export const deTxt = (t: string) => t.replace(/\r\n?/g, '\n').replace(/</g, '\\<').replace(/([^\s])[ \t]*\n(?=[^\n])/g, '$1  \n').trim()

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const xml = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) => { if (e[0] !== '#') return ENT[e] ?? m; const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1)); return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '' })
/** word/document.xml → texto com títulos e listas. Cores, tabelas desenhadas e imagens ficam no Word. */
export function deWord(doc: string): string {
  const out: string[] = []
  // Caixas de texto vêm em dobro no arquivo; o que foi apagado com revisão ligada não volta
  const limpo = doc.replace(/<mc:Fallback>[\s\S]*?<\/mc:Fallback>/g, '').replace(/<w:pPrChange[\s\S]*?<\/w:pPrChange>/g, '')
  for (const [p] of limpo.matchAll(/<w:p(?: [^>]*[^/>])?>[\s\S]*?<\/w:p>/g)) {
    let t = ''
    for (const m of p.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>|<w:(tab|br|cr)(?: [^>]*)?\/>/g)) t += m[2] ? (m[2] === 'tab' ? ' ' : '\n') : xml(m[1])
    t = deTxt(t)
    if (!t) continue
    const h = p.match(/<w:pStyle w:val="(?:Heading|T[^"\d]{0,3}tulo|Title)(\d?)"/i)
    if (h) out.push('#'.repeat(Math.min(6, Number(h[1] || 0) + 1)) + ' ' + t.replace(/\s*\n/g, ' '))
    else if (/<w:numPr\b/.test(p)) out.push('- ' + t)
    else out.push(t)
  }
  return out.reduce((a, x, i) => a + (i ? (x.startsWith('- ') && out[i - 1].startsWith('- ') ? '\n' : '\n\n') : '') + x, '')
}

const solto = (v: unknown): string => (Array.isArray(v) ? v.map(solto).filter(Boolean).join(', ') : v instanceof Date ? v.toISOString().slice(0, 10) : v && typeof v === 'object' ? Object.entries(v).map(([k, x]) => `${k}: ${solto(x)}`).join(', ') : v === null || v === undefined ? '' : String(v))
/** O cabeçalho do Obsidian vira etiquetas e campos. Se não der para entender, fica no texto como estava. */
function cabecalho(t: string): { tags: string[]; fields: Entity['fields']; body: string } {
  const m = t.match(/^---\n([\s\S]*?)\n---(?:\n|$)/)
  const nada = { tags: [], fields: [], body: t }
  if (!m) return nada
  let d: unknown
  try { d = YAML.parse(m[1], { maxAliasCount: 20 }) } catch { return nada }
  if (!d || typeof d !== 'object' || Array.isArray(d)) return nada
  const o = d as Record<string, unknown>
  const lista = (v: unknown) => (Array.isArray(v) ? v.map(solto) : solto(v).split(/[,\s]+/)).map((x) => x.replace(/^#/, '').trim().slice(0, 200)).filter(Boolean)
  return {
    tags: [...new Set([...lista(o.tags), ...lista(o.tag)])].slice(0, 100),
    fields: Object.entries(o).filter(([k, v]) => !/^(tags?|cssclass(es)?|publish)$/i.test(k) && solto(v).trim()).slice(0, 100).map(([k, v]) => ({ label: k.slice(0, 200), value: solto(v) })),
    body: t.slice(m[0].length)
  }
}

/** As seções que guardam a pasta de origem. A trilha fica de fora: lá a pasta é o clima, que a pasta do disco não diz. */
export const emPastas = (k: Kind) => temPasta(k) && k !== 'musica'

/* ---------- Resumo para pedir ajuda ---------- */
const TIPOS = new Set('md markdown txt docx doc odt rtf pages pdf png jpg jpeg jfif webp gif avif bmp svg heic tif tiff psd mp3 ogg wav flac m4a opus aac wma mp4 mov mkv webm zip rar 7z gdoc gsheet gslides gdraw gform gmap xls xlsx csv ods ppt pptx odp json html htm xml url lnk codex db'.split(' '))
/** Só números e tipos: quem recebe não descobre nenhum nome da campanha. Extensão desconhecida pode ser pedaço de um nome, então vira "outro". */
export function resumo(l: Pick<Achado, 'rel' | 'tipo' | 'kind' | 'de' | 'nota'>[], x: { versao: string; bytes?: number; erro?: string; andamento?: Andamento; faltou?: number }): string {
  const conta = (f: (a: (typeof l)[number]) => string | undefined) => { const m = new Map<string, number>(); for (const a of l) { const k = f(a); if (k) m.set(k, (m.get(k) ?? 0) + 1) } return [...m].sort((a, b) => b[1] - a[1]).map(([k, n]) => `  ${k}: ${n}`) }
  const pastas = new Set(l.map((a) => partes(a.rel).dirs.join('/')))
  const e = x.erro && semNomes(x.erro)
  return [
    `Codex Arcano ${x.versao}: resumo de uma pasta, sem nomes nem textos`,
    ...(e ? [`Erro: ${e}`] : []),
    ...(x.andamento ? [`Parou em: ${x.andamento.fase}, ${x.andamento.n}${x.andamento.total ? ` de ${x.andamento.total}` : ''}`] : []),
    ...(l.length ? [
      `Arquivos: ${l.length}${x.bytes === undefined ? '' : ` (${Math.round(x.bytes / 1e6)} MB)`}`,
      `Pastas: ${pastas.size}, com até ${Math.max(...[...pastas].map((p) => (p ? p.split('/').length : 0)))} níveis`,
      `Caminho mais longo: ${l.reduce((n, a) => Math.max(n, a.rel.length), 0)} letras`,
      'Tipos:', ...conta((a) => { const t = a.rel.match(/\.([^./]+)$/)?.[1].toLowerCase(); return t && TIPOS.has(t) ? t : 'outro' }),
      'Palpites:', ...conta((a) => (a.tipo === 'fora' ? 'fica de fora' : a.tipo === 'livro' ? 'livro' : a.de !== undefined ? 'foto de uma página' : a.kind ?? 'sem pista'))
    ] : []),
    ...(l.some((a) => a.nota) ? ['Avisos:', ...conta((a) => a.nota?.replace(/^as \d+ imagens/, 'imagens'))] : []),
    ...(x.faltou ? [`Não entraram: ${x.faltou}`] : [])
  ].join('\n')
}
/** Mensagens do sistema trazem o caminho do arquivo: fica só o código. Nas outras, sai o que está entre aspas. */
const semNomes = (e: string) => e.match(/\bE[A-Z]{3,}\b/)?.[0] ?? (/[\\/]/.test(e) ? 'erro com o caminho de um arquivo' : e.replace(/["'“‘].*["'”’]/s, '(nome)'))

export interface Lido { pasta?: string; i: number; rel: string; name: string; kind: Kind; id: string; text: string; formato: 'md' | 'pronto'; image?: string; fotos?: FotoDoItem[] }
export interface FotoLida { rel: string; name?: string }
/** Textos já lidos → páginas prontas, com as ligações entre eles. Tudo entra como segredo do mestre. */
export function montar(l: Lido[], fotos: Map<string, FotoLida>): Entity[] {
  const porNome = new Map<string, Lido[]>()
  for (const x of l) for (const n of new Set([fold(partes(x.rel).stem), fold(x.name)])) { const a = porNome.get(n); if (a) a.push(x); else porNome.set(n, [x]) }
  const achar = (alvo: string, de: Lido): Lido | undefined => {
    const limpo = fold(semAcento(alvo).replace(/\\/g, '/').replace(/^(\.{1,2}\/)+/, '').replace(/\.(md|txt|docx)$/i, '').trim())
    const c = porNome.get(limpo.split('/').pop()!) ?? []
    const dir = partes(de.rel).dirs.join('/')
    return c.find((x) => limpo.includes('/') && fold(x.rel).replace(/\.[^.]+$/, '').endsWith(limpo)) ?? c.find((x) => partes(x.rel).dirs.join('/') === dir) ?? c[0]
  }
  const jaLigados = new Set<string>()
  return l.map((x) => {
    const e = blank(x.kind, x.id, x.name)
    if (x.image) e.image = x.image
    if (x.fotos) e.fotos = x.fotos
    if (x.pasta && emPastas(x.kind)) e.pasta = x.pasta
    if (x.kind === 'sessao') { const n = x.name.match(/\d{1,4}/); if (n) e.number = Number(n[0]) }
    if (x.formato !== 'md') return { ...e, body: x.text }
    const h = cabecalho(x.text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'))
    const liga = new Set<string>()
    const anota = (alvo: string) => { const o = achar(alvo, x); if (o && o.id !== x.id) liga.add(o.id); return o }
    const foto = (alvo: string) => { const f = fotos.get(fold(semAcento(alvo).split('/').pop()!)); return f?.name && (f.name === x.image || x.fotos?.some((o) => o.image === f.name)) ? '' : `(imagem: ${semAcento(alvo).split('/').pop()})` }
    for (const f of h.fields) for (const m of f.value.matchAll(/\[\[([^\]|#]+)[^\]]*\]\]/g)) anota(m[1])
    const body = h.body
      .replace(/!\[\[([^\]|#]+)([^\]]*)\]\]/g, (_, a: string, resto: string) => (FOTO.test(a.trim()) ? foto(a.trim()) : `[[${a}${resto}]]`))
      .replace(/!\[[^\]]*\]\(<?([^)>\n]+?)>?(?:\s+"[^"]*")?\)/g, (tudo, a: string) => (FOTO.test(a) && !/^[a-z]+:/i.test(a) ? foto(a) : tudo))
      .replace(/(?<!!)\[([^\]\n]+)\]\(<?([^)>\n]+\.md)(?:#[^)>]*)?>?\)/gi, (tudo, t: string, a: string) => { const o = /^[a-z]+:/i.test(a) ? undefined : anota(a); return o ? `[[${o.name}|${t}]]` : tudo })
    for (const m of body.matchAll(/\[\[([^\]|#]+)[^\]]*\]\]/g)) anota(m[1])
    // Quem já separava por etiquetas continua com elas
    if (h.tags.length) delete e.pasta
    return { ...e, tags: h.tags, fields: h.fields.map((f) => ({ ...f, value: f.value.replace(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/g, (_, a: string, b?: string) => b ?? a) })), body: body.trim(), links: [...liga].filter((to) => { if (jaLigados.has(`${to} ${x.id}`)) return false; jaLigados.add(`${x.id} ${to}`); return true }).map((to) => ({ to, why: 'Citado nas anotações', who: [] })) }
  })
}
