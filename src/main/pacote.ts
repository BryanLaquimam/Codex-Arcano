import { existsSync, promises as fs } from 'fs'
import { join } from 'path'
import { paraJogadores } from '@shared/jogadores'
import { freeId, fromFile, SECTIONS, toFile, type World } from '@shared/modelo'
import { imageExt, vBook, vCats, vEntity, vFicha, vImage, vPages, vWorld } from '@shared/validar'
import type { Acervo } from '@shared/compendio'
import type { Biblioteca } from './biblioteca'
import { escreverZip, lerZip } from './zip'

const FORMATO = 'codex-arcano-mundo'
export interface Opcoes { jogadores?: string[]; livros?: boolean }
const buf = (v: unknown) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v, null, 1))

/** Um mundo inteiro, ou só o que os jogadores sabem, num arquivo .codex (um ZIP comum) */
export async function guardarMundo(lib: Biblioteca, id: string, path: string, o: Opcoes): Promise<{ problems: string[] }> {
  const dir = lib.dir(id)
  const world = (await lib.worlds()).worlds.find((w) => w.id === id)
  if (!world) throw new Error('Não achei esse mundo')
  const { entities, problems } = await lib.open(id)
  // Melhor não salvar do que salvar faltando sem avisar
  if (problems.length && !o.jogadores) throw new Error(problems[0] + ' Conserte ou tire esse arquivo antes de salvar o mundo inteiro.')
  const r = o.jogadores ? paraJogadores(world, entities, new Set(o.jogadores)) : { world, ents: entities }
  const usadas = new Set([r.world.cover, ...r.ents.map((e) => e.image)])
  async function* files() {
    yield { name: 'codex.json', data: buf({ formato: FORMATO, versao: 1, nome: world!.name, jogadores: !!o.jogadores }) }
    yield { name: 'mundo.json', data: buf(r.world) }
    for (const e of r.ents) yield { name: `${e.kind}/${e.id}.md`, data: buf(toFile(e)) }
    const pics = join(dir, 'imagens')
    if (existsSync(pics)) for (const n of await fs.readdir(pics)) if (/^[a-z0-9][a-z0-9-]*\.[a-z]+$/.test(n) && (!o.jogadores || usadas.has(n))) yield { name: 'imagens/' + n, data: await fs.readFile(join(pics, n)) }
    const c = join(dir, 'compendio')
    if (o.jogadores || !existsSync(c)) return
    const meta = existsSync(join(c, 'compendio.json')) ? JSON.parse(await fs.readFile(join(c, 'compendio.json'), 'utf8')) as Acervo : null
    if (!meta) return
    yield { name: 'compendio/compendio.json', data: buf({ ...meta, books: o.livros ? meta.books : [] }) }
    for (const k of meta.cats) if (existsSync(join(c, k.id + '.json'))) yield { name: `compendio/${k.id}.json`, data: await fs.readFile(join(c, k.id + '.json')) }
    if (o.livros) for (const b of meta.books) for (const x of ['json', 'pdf']) if (existsSync(join(c, 'livros', `${b.id}.${x}`))) yield { name: `compendio/livros/${b.id}.${x}`, data: await fs.readFile(join(c, 'livros', `${b.id}.${x}`)) }
  }
  await escreverZip(path, files())
  return { problems }
}

/** Entra sempre como um mundo novo. Só aparece na lista depois que tudo foi conferido e gravado. */
export async function trazerMundo(lib: Biblioteca, path: string): Promise<World> {
  const zip = await lerZip(path)
  const tmp = join(lib.root, `.chegando-${Date.now()}`)
  try {
    const by = new Map(zip.list.map((f) => [f.name, f]))
    const json = async (n: string, max = 40e6) => { const f = by.get(n); if (!f || f.size > max) throw new Error('Esse arquivo não é um mundo do Codex Arcano'); return JSON.parse((await f.read()).toString('utf8')) }
    const h = await json('codex.json', 1e5)
    if (h?.formato !== FORMATO) throw new Error('Esse arquivo não é um mundo do Codex Arcano')
    if (!(h.versao <= 1)) throw new Error('Esse mundo foi salvo numa versão mais nova do Codex Arcano. Atualize o aplicativo.')
    const world = vWorld(await json('mundo.json'))
    const put = async (name: string, data: string | Uint8Array) => { const p = join(tmp, ...name.split('/')); await fs.mkdir(join(p, '..'), { recursive: true }); await fs.writeFile(p, data) }
    const kinds = SECTIONS.map((s) => s.kind).join('|')
    for (const f of zip.list) {
      const m = f.name.match(new RegExp(`^(${kinds})/([a-z0-9][a-z0-9-]{0,79})\\.md$`))
      if (m && f.size < 10e6) { const e = fromFile((await f.read()).toString('utf8')); if (e.id !== m[2] || e.kind !== m[1]) throw new Error('Esse arquivo foi alterado e não abre com segurança'); await put(f.name, toFile(vEntity(e))) }
      else if (f.name.startsWith('imagens/') && f.size <= 60e6) { const n = vImage(f.name.slice(8)); const d = await f.read(); if (imageExt(d)) await put('imagens/' + n, d) }
    }
    if (by.has('compendio/compendio.json')) {
      const a = await json('compendio/compendio.json')
      const cats = vCats(a.cats)
      const books = (Array.isArray(a.books) ? a.books : []).map(vBook).filter((b: { id: string }) => by.has(`compendio/livros/${b.id}.pdf`))
      const credits = (Array.isArray(a.credits) ? a.credits : []).filter((x: unknown): x is string => typeof x === 'string' && x.length < 2000).slice(0, 50)
      await put('compendio/compendio.json', JSON.stringify({ cats, books, credits }, null, 1))
      for (const c of cats) if (by.has(`compendio/${c.id}.json`)) {
        const l = await json(`compendio/${c.id}.json`, 400e6)
        if (!Array.isArray(l)) throw new Error('Esse arquivo foi alterado e não abre com segurança')
        await put(`compendio/${c.id}.json`, JSON.stringify(l.map((x) => { const raw = x?.raw; const f = vFicha(x); return raw && typeof raw === 'object' && ['5etools', 'open5e'].includes(raw.src) && typeof raw.kind === 'string' && raw.data && typeof raw.data === 'object' ? { ...f, raw: { src: raw.src, kind: raw.kind, data: raw.data } } : f })))
      }
      for (const b of books) {
        const pdf = await by.get(`compendio/livros/${b.id}.pdf`)!.read()
        if (pdf.subarray(0, 1024).includes('%PDF-')) await put(`compendio/livros/${b.id}.pdf`, pdf)
        const t = `compendio/livros/${b.id}.json`
        if (by.has(t)) await put(t, JSON.stringify(vPages(await json(t, 400e6))))
      }
    }
    return await lib.turn(async () => {
      const id = freeId(world.name, (x) => existsSync(join(lib.root, x)))
      const novo = { ...world, id, created: Date.now() }
      await put('mundo.json', JSON.stringify(novo, null, 2))
      await fs.rename(tmp, join(lib.root, id))
      return novo
    })
  } finally { await zip.close(); await fs.rm(tmp, { recursive: true, force: true }) }
}
