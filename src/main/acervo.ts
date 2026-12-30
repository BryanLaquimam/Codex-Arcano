import { existsSync, promises as fs } from 'fs'
import { join } from 'path'
import { encaixar, SRD_ALL, type Acervo, type Categoria, type Ficha, type Livro } from '@shared/compendio'
import { credito, de5etools, doOpen5e, SRD_KINDS, type SrdId, type SrdKind } from '@shared/importar'
import type { Paginas } from '@shared/livro'
import { freeId } from '@shared/modelo'
import type { Biblioteca } from './biblioteca'

const EVERY = 10 * 60_000
const COPIES = 5
/** O compêndio de cada mundo: <mundo>/compendio/compendio.json, um arquivo por categoria e livros/ */
export class Compendio {
  private last = new Map<string, number>()
  constructor(private lib: Biblioteca) {}
  dir(world: string) { return join(this.lib.dir(world), 'compendio') }
  book(world: string, id: string, ext: 'pdf' | 'json' = 'pdf') { return join(this.dir(world), 'livros', `${id}.${ext}`) }
  private cat(world: string, id: string) { return join(this.dir(world), `${id}.json`) }
  private async json<T>(path: string, none: T): Promise<T> { return existsSync(path) ? (JSON.parse(await fs.readFile(path, 'utf8')) as T) : none }
  private meta(world: string): Promise<Acervo> { return this.json<Acervo>(join(this.dir(world), 'compendio.json'), { cats: [], books: [], credits: [] }) }
  private saveMeta(world: string, a: Acervo) { return this.lib.put(join(this.dir(world), 'compendio.json'), JSON.stringify(a, null, 1)) }
  private async saveCat(world: string, id: string, l: Ficha[]) {
    const path = this.cat(world, id)
    // Guarda as últimas versões, como nos outros itens
    if (existsSync(path) && Date.now() - (this.last.get(path) ?? 0) > EVERY) {
      this.last.set(path, Date.now())
      const dir = join(this.lib.dir(world), '.historico', 'compendio-' + id)
      await fs.mkdir(dir, { recursive: true })
      await fs.copyFile(path, join(dir, new Date().toISOString().replace(/[:.]/g, '-') + '.json'))
      for (const old of (await fs.readdir(dir)).sort().slice(0, -COPIES)) await fs.unlink(join(dir, old))
    }
    await this.lib.put(path, JSON.stringify(l))
  }
  private list(world: string, id: string) { return this.json<Ficha[]>(this.cat(world, id), []) }

  async open(world: string): Promise<{ acervo: Acervo; fichas: Ficha[]; problems: string[] }> {
    const acervo = await this.meta(world)
    const problems: string[] = []
    const all = await Promise.all(acervo.cats.map(async (c) => { try { return await this.list(world, c.id) } catch { problems.push(`Não consegui ler "${c.label}" do compêndio. O arquivo continua lá.`); return [] } }))
    // Os dados originais ficam no disco: a tela não precisa carregar isso
    return { acervo, fichas: all.flat().map(({ raw, ...f }) => ({ ...f, hasRaw: !!raw || undefined })), problems }
  }
  private async withCats(world: string, cats: Categoria[]): Promise<Acervo> {
    const a = await this.meta(world)
    a.cats = [...a.cats, ...cats.filter((c) => !a.cats.some((x) => x.id === c.id))]
    return a
  }
  setCats(world: string, cats: Categoria[]): Promise<void> {
    return this.lib.turn(async () => {
      const a = await this.meta(world)
      for (const c of a.cats) if (!cats.some((x) => x.id === c.id) && (await this.list(world, c.id)).length) throw new Error(`"${c.label}" ainda tem fichas. Tire ou mude as fichas antes.`)
      await this.saveMeta(world, { ...a, cats })
    })
  }
  /** Grava uma ficha; devolve com o identificador que ficou */
  save(world: string, f: Ficha, from?: string): Promise<Ficha> {
    return this.lib.turn(async () => {
      if (!(await this.meta(world)).cats.some((c) => c.id === f.cat)) throw new Error('Essa categoria não existe mais')
      const l = await this.list(world, f.cat)
      const old = f.id ? (from && from !== f.cat ? await this.list(world, from) : l) : []
      const was = old.find((x) => x.id === f.id)
      const id = was && (!from || from === f.cat) ? f.id : freeId(f.name, (i) => l.some((x) => x.id === i))
      const raw = was?.raw
      const now: Ficha = { ...f, id, raw, edited: raw && (was.edited || was.text !== f.text || JSON.stringify(was.fields) !== JSON.stringify(f.fields)) || undefined }
      delete now.hasRaw
      const i = l.findIndex((x) => x.id === id)
      if (i >= 0) l[i] = now
      else l.push(now)
      await this.saveCat(world, f.cat, l)
      if (was && from && from !== f.cat) await this.saveCat(world, from, old.filter((x) => x.id !== f.id))
      const { raw: r, ...out } = now
      return { ...out, hasRaw: !!r || undefined }
    })
  }
  drop(world: string, cat: string, ids: string[]): Promise<void> {
    return this.lib.turn(async () => { this.last.delete(this.cat(world, cat)); const gone = new Set(ids); await this.saveCat(world, cat, (await this.list(world, cat)).filter((f) => !gone.has(f.id))) })
  }
  private async addAll(world: string, novas: Ficha[], cats: Categoria[], credit?: string): Promise<{ added: number; repeated: number }> {
    return this.lib.turn(async () => {
      const a = await this.withCats(world, cats)
      let [added, repeated] = [0, 0]
      for (const c of new Set(novas.map((f) => f.cat))) {
        if (!a.cats.some((x) => x.id === c)) throw new Error('Essa categoria não existe mais')
        const l = await this.list(world, c)
        const r = encaixar(novas.filter((f) => f.cat === c), l)
        added += r.novas.length
        repeated += r.repetidas
        if (r.novas.length) await this.saveCat(world, c, [...l, ...r.novas])
      }
      if (credit && !a.credits.includes(credit)) a.credits.push(credit)
      await this.saveMeta(world, a)
      return { added, repeated }
    })
  }
  addMany(world: string, l: Ficha[]) { return this.addAll(world, l, []) }
  async from5etools(world: string, texts: string[]) {
    const files = texts.map((t) => { try { return JSON.parse(t) as unknown } catch { throw new Error('Um dos arquivos não é um .json válido') } })
    const r = de5etools(files)
    if (!r.fichas.length && !r.falta) throw new Error('Não achei nada do 5etools nesses arquivos')
    const used = new Set(r.fichas.map((f) => f.cat))
    return { ...(await this.addAll(world, r.fichas, SRD_ALL.filter((c) => used.has(c.id)))), missing: r.falta, ignored: r.ignorado }
  }
  async fromSrd(world: string, id: SrdId, kinds: SrdKind[], get: typeof fetch) {
    const got = await Promise.all(kinds.map(async (k) => {
      const all: unknown[] = []
      let url: string | null = `https://api.open5e.com/v2/${k}/?document__key=${id}&limit=500`
      for (let i = 0; url && i < 10; i++) {
        const res = await get(url, { signal: AbortSignal.timeout(45_000) }).catch(() => { throw new Error('Não consegui falar com o Open5e. Confira a internet e tente de novo.') })
        if (!res.ok) throw new Error(`O Open5e não respondeu direito (${res.status}). Tente de novo mais tarde.`)
        const j = (await res.json()) as { results?: unknown[]; next?: string | null }
        all.push(...(j.results ?? []))
        url = j.next && new URL(j.next).host === 'api.open5e.com' ? j.next.replace(/^http:/, 'https:') : null
      }
      return doOpen5e(k, id, all)
    }))
    const used = new Set<string>(kinds.map((k) => SRD_KINDS[k]))
    return this.addAll(world, got.flat(), SRD_ALL.filter((c) => used.has(c.id)), credito(id))
  }
  /** Traz categorias e fichas de outro mundo. Os livros em PDF não vão junto. */
  async copy(world: string, other: string) {
    const a = await this.meta(other)
    const l = (await Promise.all(a.cats.map((c) => this.list(other, c.id)))).flat().map((f) => ({ ...f, book: undefined }))
    const r = await this.addAll(world, l, a.cats)
    await this.lib.turn(async () => { const m = await this.meta(world); m.credits = [...new Set([...m.credits, ...a.credits])]; await this.saveMeta(world, m) })
    return r
  }

  addBook(world: string, name: string, data: Uint8Array, pages: Paginas, count: number): Promise<Livro> {
    return this.lib.turn(async () => {
      const a = await this.meta(world)
      const id = freeId(name, (i) => existsSync(this.book(world, i)))
      await fs.mkdir(join(this.dir(world), 'livros'), { recursive: true })
      await fs.writeFile(this.book(world, id) + '.tmp', data)
      await fs.rename(this.book(world, id) + '.tmp', this.book(world, id))
      await this.lib.put(this.book(world, id, 'json'), JSON.stringify(pages))
      const letters = pages.reduce((n, p) => n + p.reduce((m, l) => m + l[0].length, 0), 0)
      const b: Livro = { id, name, pages: count, marks: [], scanned: letters < count * 40 || undefined }
      await this.saveMeta(world, { ...a, books: [...a.books, b] })
      return b
    })
  }
  setBook(world: string, b: Livro): Promise<void> {
    return this.lib.turn(async () => { const a = await this.meta(world); await this.saveMeta(world, { ...a, books: a.books.map((x) => (x.id === b.id ? { ...x, name: b.name, marks: b.marks, last: b.last } : x)) }) })
  }
  dropBook(world: string, id: string, trash: (p: string) => Promise<void>): Promise<void> {
    return this.lib.turn(async () => {
      if (existsSync(this.book(world, id))) await trash(this.book(world, id))
      await fs.rm(this.book(world, id, 'json'), { force: true })
      const a = await this.meta(world)
      await this.saveMeta(world, { ...a, books: a.books.filter((b) => b.id !== id) })
    })
  }
  text(world: string, id: string): Promise<Paginas> { return this.json<Paginas>(this.book(world, id, 'json'), []) }
}
