import { promises as fs } from 'fs'
import { basename, extname, join, relative, resolve, sep } from 'path'
import { blank, comFotos, fold, fotosDe, nomeador, type Entity, type World } from '@shared/modelo'
import { deTxt, deWord, emPastas, imagensDoTexto, lugarDaFoto, MAX_ARQUIVOS, montar, nomeDaFoto, propor, type Achado, type Andamento, type Arquivo, type Decisao, type FotoLida, type Lido } from '@shared/pasta'
import { imageExt, vEntity } from '@shared/validar'
import type { Biblioteca } from './biblioteca'
import { lerZip } from './zip'

/* A pasta da pessoa só é lida. A tela recebe a lista e devolve números: quem sabe os caminhos é este lado. */
const MAX_TEXTO = 1_500_000
const MAX_WORD = 100e6
const FOTOS = new Set(['.png', '.jpg', '.jpeg', '.jfif', '.webp', '.gif', '.avif'])
const TEXTOS = new Set(['.md', '.markdown', '.txt'])
const SOM = new Set(['.mp3', '.ogg', '.wav', '.flac', '.m4a', '.opus', '.aac', '.wma'])
const PULA = /^(\.|~\$|node_modules$|__MACOSX$|Thumbs\.db$|desktop\.ini$)/i
export interface Pasta { dir: string; nome: string; files: Arquivo[]; achados: Achado[]; bytes: number }
/** Como a pessoa acompanha e para. Parar é um erro como outro qualquer: o que já entrou sai. */
export interface Acompanha { passo?: (a: Andamento) => void; parou?: () => boolean }
export const PAROU = 'Você parou antes do fim. Nada foi trazido.'
const segue = (o: Acompanha, a: Andamento) => { if (o.parou?.()) throw new Error(PAROU); o.passo?.(a) }

const dentro = (a: string, b: string) => { const r = relative(b, a); return !r || (!r.startsWith('..') && resolve(b, r) === a) }
async function comeco(path: string, n: number): Promise<Buffer> {
  const h = await fs.open(path, 'r')
  try { const b = Buffer.alloc(n); const r = await h.read(b, 0, n, 0); return b.subarray(0, r.bytesRead) } finally { await h.close() }
}
/** Blocos de notas antigos não usam UTF-8 */
export function decodificar(b: Buffer): string {
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b)
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b)
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b) } catch { return new TextDecoder('windows-1252').decode(b) }
}
async function word(path: string): Promise<{ text: string; fotos: number }> {
  let zip: Awaited<ReturnType<typeof lerZip>>
  try { zip = await lerZip(path) } catch { throw new Error('não consegui abrir este Word') }
  try {
    const d = zip.list.find((f) => f.name === 'word/document.xml')
    if (!d || d.size > 60e6) throw new Error('não consegui abrir este Word')
    return { text: deWord((await d.read()).toString('utf8')), fotos: zip.list.filter((f) => f.name.startsWith('word/media/')).length }
  } finally { await zip.close() }
}
async function olhar(path: string, rel: string, maxFoto: number, maxPdf: number, soma: (n: number) => void): Promise<Arquivo> {
  const ext = extname(rel).toLowerCase()
  const fora = (nota: string): Arquivo => ({ rel, tipo: 'fora', nota })
  try {
    const { size } = await fs.stat(path)
    soma(size)
    if (TEXTOS.has(ext)) {
      if (size > MAX_TEXTO) return fora('texto grande demais (mais de 1,5 MB)')
      const mostra = ext === '.txt' ? [] : imagensDoTexto(decodificar(await fs.readFile(path)))
      return { rel, tipo: 'texto', ...(mostra.length ? { mostra } : {}) }
    }
    if (ext === '.docx') {
      if (size > MAX_WORD) return fora('Word grande demais (mais de 100 MB)')
      const w = await word(path)
      if (w.text.length > MAX_TEXTO) return fora('texto grande demais')
      return { rel, tipo: 'texto', ...(w.fotos ? { nota: w.fotos === 1 ? 'a imagem de dentro do Word não vem' : `as ${w.fotos} imagens de dentro do Word não vêm` } : {}) }
    }
    if (FOTOS.has(ext)) {
      if (size > maxFoto) return fora('imagem com mais de 60 MB')
      return imageExt(await comeco(path, 16)) ? { rel, tipo: 'imagem' } : fora('não é uma imagem que eu consiga abrir')
    }
    if (ext === '.pdf') return size > maxPdf ? fora('PDF com mais de 400 MB') : (await comeco(path, 1024)).includes('%PDF') ? { rel, tipo: 'livro' } : fora('não é um PDF de verdade')
    if (SOM.has(ext)) return fora('a trilha sonora usa links, não arquivos de som')
    if (['.doc', '.odt', '.rtf', '.pages'].includes(ext)) return fora('salve como .docx para trazer')
    if (/^\.g(doc|sheet|slides|draw|form|map)$/.test(ext)) return fora('é só um atalho do Google. No site do Drive, baixe a pasta: os textos vêm como Word')
    if (['.zip', '.rar', '.7z'].includes(ext)) return fora('está compactado. Extraia e escolha a pasta de novo')
    if (['.xls', '.xlsx', '.ods', '.csv', '.ppt', '.pptx', '.odp'].includes(ext)) return fora('planilhas e apresentações não entram. Salve como PDF para trazer')
    if (ext === '.codex') return fora('é um mundo pronto: use Trazer mundo')
    return fora('tipo de arquivo que não sei usar')
  } catch (e) { return fora(e instanceof Error && /Word/.test(e.message) ? e.message : 'não consegui ler este arquivo') }
}
export async function olharPasta(dir: string, raizDosMundos: string, maxFoto: number, maxPdf: number, o: Acompanha = {}): Promise<Pasta> {
  dir = resolve(dir)
  const mundos = resolve(raizDosMundos)
  if (dentro(dir, mundos)) throw new Error('Essa pasta já é do Codex Arcano. Escolha a pasta onde estão os seus arquivos da campanha.')
  const nomes: string[] = []
  const anda = async (d: string, fundo: number): Promise<void> => {
    if (d === mundos || fundo > 25) return
    segue(o, { fase: 'listar', n: nomes.length })
    let l
    try { l = await fs.readdir(d, { withFileTypes: true }) } catch (e) { if (d === dir) throw new Error(`Não consegui abrir essa pasta. Veja se ela foi movida ou se o disco foi desconectado (${(e as NodeJS.ErrnoException).code ?? 'sem código'}).`); nomes.push(d + sep); return }
    for (const x of l.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true }))) {
      if (PULA.test(x.name)) continue
      // Atalhos para outros lugares do computador não são seguidos
      if (x.isDirectory()) await anda(join(d, x.name), fundo + 1)
      else if (x.isFile()) nomes.push(join(d, x.name))
      if (nomes.length > MAX_ARQUIVOS) throw new Error(`Essa pasta tem mais de ${MAX_ARQUIVOS / 1000} mil arquivos. Traga por partes: escolha uma pasta de dentro dela e depois coloque as outras no mesmo mundo.`)
    }
  }
  await anda(dir, 0)
  const files: Arquivo[] = new Array(nomes.length)
  let k = 0, bytes = 0
  await Promise.all(Array.from({ length: 8 }, async () => { while (k < nomes.length) { const i = k++; segue(o, { fase: 'olhar', n: i, total: nomes.length }); const rel = relative(dir, nomes[i]).split(sep).join('/'); files[i] = nomes[i].endsWith(sep) ? { rel, tipo: 'fora', nota: 'não consegui abrir esta pasta' } : await olhar(nomes[i], rel, maxFoto, maxPdf, (n) => { bytes += n }) } }))
  const nome = basename(dir) || 'Minha campanha'
  return { dir, nome, files, achados: propor(files, nome), bytes }
}

export const caminho = (p: Pasta, i: unknown, tipo: Arquivo['tipo']): string => {
  const f = typeof i === 'number' && Number.isInteger(i) ? p.files[i] : undefined
  if (!f || f.tipo !== tipo) throw new Error('Pedido recusado: arquivo')
  return join(p.dir, ...f.rel.split('/'))
}
/** Copia o que a pessoa conferiu. Nome repetido ganha número; nada do que já existe é tocado. Se parar no meio, desfaz só o que pôs. */
export async function trazerPasta(lib: Biblioteca, p: Pasta, l: Decisao[], destino: { id: string } | { novo: Omit<World, 'id' | 'created'> }, o: Acompanha = {}): Promise<{ world: World; count: number; faltou: string[] }> {
  if (new Set(l.map((d) => d.i)).size !== l.length) throw new Error('Pedido recusado: arquivo repetido')
  for (const d of l) caminho(p, d.i, p.files[d.i]?.tipo === 'texto' ? 'texto' : 'imagem')
  const novo = 'novo' in destino
  const world = novo ? { ...destino.novo, id: await lib.reserve(destino.novo.name), created: Date.now() } : (await lib.worlds()).worlds.find((w) => w.id === destino.id)
  if (!world) throw new Error('Não achei esse mundo')
  const feitos: string[] = []
  const faltou: string[] = []
  try {
    const livre = nomeador(await lib.ids(world.id)), fotoLivre = nomeador(await lib.imageIds(world.id))
    const textos = l.filter((d) => p.files[d.i].tipo === 'texto')
    const lidos: Lido[] = []
    for (const [n, d] of textos.entries()) {
      segue(o, { fase: 'ler', n, total: textos.length })
      const path = caminho(p, d.i, 'texto'), ext = extname(path).toLowerCase()
      try {
        const text = ext === '.docx' ? (await word(path)).text : decodificar(await fs.readFile(path))
        lidos.push({ i: d.i, rel: p.files[d.i].rel, name: d.name, kind: d.kind ?? 'nota', id: livre(d.name), pasta: d.pasta, text: ext === '.txt' ? deTxt(text.replace(/^\uFEFF/, '')) : text, formato: ext === '.docx' || ext === '.txt' ? 'pronto' : 'md' })
      } catch { faltou.push(p.files[d.i].rel) }
    }
    const porTexto = new Map(lidos.map((x) => [x.i, x]))
    const fotos = new Map<string, FotoLida>()
    const soltas: Entity[] = []
    const deOnde = new Map(lidos.map((x) => [x.id, x.rel]))
    // A foto principal de cada texto antes das outras dele, seja qual for a ordem dos arquivos no disco
    const lugar = (d: Decisao) => (d.de === undefined || !p.files[d.de] ? -1 : lugarDaFoto(p.files[d.i].rel, p.files[d.de]))
    const imagens = l.filter((x) => p.files[x.i].tipo === 'imagem').map((d) => ({ d, n: lugar(d) })).sort((a, b) => (a.n === b.n ? 0 : a.n - b.n)).map((x) => x.d)
    for (const [n, d] of imagens.entries()) {
      segue(o, { fase: 'copiar', n, total: imagens.length })
      const rel = p.files[d.i].rel
      try {
        const path = caminho(p, d.i, 'imagem')
        const ext = imageExt(await comeco(path, 16))
        if (!ext) throw new Error('imagem')
        const image = `${fotoLivre(d.name)}.${ext}`
        await lib.bringImage(world.id, path, image)
        feitos.push(lib.image(world.id, image))
        const dono = d.de === undefined ? undefined : porTexto.get(d.de)
        if (dono && !dono.image) { dono.image = image; fotos.set(fold(basename(path)), { rel, name: image }) }
        else if (dono?.kind === 'item') { const nome = nomeDaFoto(rel); Object.assign(dono, comFotos([...fotosDe(dono), { image, ...(nome ? { nome } : {}) }], dono.image)); fotos.set(fold(basename(path)), { rel, name: image }) }
        else { const kind = d.kind ?? dono?.kind ?? 'nota'; soltas.push({ ...blank(kind, livre(d.name), d.name), image, ...(d.pasta && emPastas(kind) ? { pasta: d.pasta } : {}) }); deOnde.set(soltas.at(-1)!.id, rel) }
      } catch (e) { if (/^(ENOSPC|EROFS)$/.test((e as NodeJS.ErrnoException).code ?? '')) throw e; faltou.push(rel) }
    }
    // Uma página que não dá para montar fica de fora sozinha, com a foto dela, em vez de derrubar as outras
    const ents: Entity[] = [], ruins = new Set<string>()
    for (const e of [...montar(lidos, fotos), ...soltas]) {
      try { ents.push(vEntity(e)) } catch {
        ruins.add(e.id); faltou.push(deOnde.get(e.id) ?? e.name)
        for (const f of fotosDe(e)) await fs.rm(lib.image(world.id, f.image), { force: true })
      }
    }
    for (const [n, e] of ents.entries()) {
      segue(o, { fase: 'gravar', n, total: ents.length })
      if (ruins.size) e.links = e.links.filter((x) => !ruins.has(x.to))
      feitos.push(lib.pathOf(world.id, e.kind, e.id)); await lib.save(world.id, e)
    }
    if (novo) await lib.saveWorld(world)
    return { world, count: ents.length, faltou }
  } catch (e) {
    if (novo) await fs.rm(lib.dir(world.id), { recursive: true, force: true })
    else for (const f of feitos) await fs.rm(f, { force: true }).catch(() => {})
    throw e
  }
}
