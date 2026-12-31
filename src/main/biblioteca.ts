import { constants, promises as fs, existsSync } from 'fs'
import { basename, extname, join } from 'path'
import { freeId, fromFile, isKind, SECTIONS, toFile, type Entity, type Kind, type World } from '@shared/modelo'

export const IMAGES = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'bmp']
const SAFE = /^[a-z0-9][a-z0-9-]*$/
const HISTORY_EVERY = 5 * 60_000

/** Antivírus e backup do Windows seguram o arquivo por instantes: tenta de novo antes de desistir */
async function patient<T>(run: () => Promise<T>): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await run()
    } catch (e) {
      if (i >= 8 || !/^(EBUSY|EPERM|EACCES)$/.test((e as NodeJS.ErrnoException).code ?? '')) throw e
      await new Promise((r) => setTimeout(r, 20 * 2 ** Math.min(i, 5)))
    }
  }
}

/** Pasta com todos os mundos: <mundo>/mundo.json, <seção>/<id>.md e imagens/ */
export class Biblioteca {
  private queue: Promise<unknown> = Promise.resolve()
  private lastCopy = new Map<string, number>()
  constructor(public readonly root: string) {}

  dir(world: string): string {
    if (!SAFE.test(world)) throw new Error('Mundo inválido')
    return join(this.root, world)
  }
  private file(world: string, kind: Kind, id: string): string {
    if (!isKind(kind) || !SAFE.test(id)) throw new Error('Item inválido')
    return join(this.dir(world), kind, `${id}.md`)
  }
  image(world: string, name: string): string {
    if (!name || basename(name) !== name || name.includes('\\') || !IMAGES.includes(extname(name).slice(1).toLowerCase())) throw new Error('Imagem inválida')
    return join(this.dir(world), 'imagens', name)
  }

  /** Uma mudança por vez, na ordem em que foram pedidas */
  turn<T>(run: () => Promise<T>): Promise<T> {
    const p = this.queue.then(run, run)
    this.queue = p.catch(() => {})
    return p
  }
  /** Escreve ao lado e troca, para nunca ficar arquivo pela metade */
  async put(path: string, text: string): Promise<void> {
    await fs.mkdir(join(path, '..'), { recursive: true })
    await fs.writeFile(path + '.tmp', text, 'utf8')
    await patient(() => fs.rename(path + '.tmp', path))
  }

  async worlds(): Promise<{ worlds: World[]; problems: string[] }> {
    await fs.mkdir(this.root, { recursive: true })
    const worlds: World[] = []
    const problems: string[] = []
    for (const d of await fs.readdir(this.root, { withFileTypes: true })) {
      const f = join(this.root, d.name, 'mundo.json')
      if (!d.isDirectory() || !SAFE.test(d.name) || !existsSync(f)) continue
      try {
        worlds.push({ tagline: '', system: '', theme: 'arte', color: '#e2a35b', created: 0, ...JSON.parse(await fs.readFile(f, 'utf8')), id: d.name })
      } catch {
        problems.push(`Não consegui abrir o mundo da pasta "${d.name}". O arquivo continua lá.`)
      }
    }
    return { worlds: worlds.sort((a, b) => b.created - a.created), problems }
  }

  async createWorld(w: Omit<World, 'id' | 'created'>): Promise<World> {
    const world: World = { ...w, id: freeId(w.name, (id) => existsSync(join(this.root, id))), created: Date.now() }
    await this.saveWorld(world)
    return world
  }
  /** Guarda o lugar de um mundo que ainda está sendo montado: sem mundo.json ele não aparece na lista */
  reserve(name: string): Promise<string> {
    return this.turn(async () => { const id = freeId(name, (x) => existsSync(join(this.root, x))); await fs.mkdir(join(this.root, id), { recursive: true }); return id })
  }
  /** Todos os nomes de arquivo já usados no mundo, até os que não abrem */
  async ids(world: string): Promise<Set<string>> {
    const out = new Set<string>()
    for (const { kind } of SECTIONS) for (const n of await fs.readdir(join(this.dir(world), kind)).catch(() => [])) out.add(n.replace(/\.md$/, ''))
    return out
  }
  saveWorld(w: World): Promise<void> {
    const path = join(this.dir(w.id), 'mundo.json')
    return this.turn(() => this.put(path, JSON.stringify(w, null, 2)))
  }

  async open(world: string): Promise<{ entities: Entity[]; problems: string[] }> {
    const entities: Entity[] = []
    const problems: string[] = []
    const seen = new Set<string>()
    for (const { kind } of SECTIONS) {
      const dir = join(this.dir(world), kind)
      if (!existsSync(dir)) continue
      const files = (await fs.readdir(dir)).filter((n) => n.endsWith('.md'))
      // Aos poucos: abrir milhares de arquivos ao mesmo tempo esbarra no limite do sistema
      const read: { n: string; e: Entity | null }[] = new Array(files.length)
      let k = 0
      await Promise.all(Array.from({ length: 64 }, async () => {
        while (k < files.length) { const i = k++, n = files[i]; try { read[i] = { n, e: fromFile(await fs.readFile(join(dir, n), 'utf8')) } } catch { read[i] = { n, e: null } } }
      }))
      for (const { n, e } of read) {
        const id = n.slice(0, -3)
        if (!e || !SAFE.test(id) || seen.has(id)) { problems.push(`Não consegui ler "${kind}/${n}". O arquivo continua lá.`); continue }
        seen.add(id)
        entities.push({ ...e, id, kind })
      }
    }
    return { entities, problems }
  }

  /** Grava e guarda a versão anterior em .historico (no máximo uma cópia a cada 5 minutos por item) */
  async save(world: string, e: Entity, from?: Kind): Promise<void> {
    const path = this.file(world, e.kind, e.id)
    const old = this.file(world, from ?? e.kind, e.id)
    const key = `${world}/${e.id}`
    return this.turn(async () => {
    if (existsSync(old) && (from || Date.now() - (this.lastCopy.get(key) ?? 0) > HISTORY_EVERY)) {
      await this.keep(world, old, e.id)
      this.lastCopy.set(key, Date.now())
    }
    await this.put(path, toFile(e))
    if (from && from !== e.kind && existsSync(old)) await patient(() => fs.unlink(old))
    })
  }
  private async keep(world: string, path: string, id: string): Promise<void> {
    const dir = join(this.dir(world), '.historico', id)
    await fs.mkdir(dir, { recursive: true })
    await patient(() => fs.copyFile(path, join(dir, `${new Date().toISOString().replace(/[:.]/g, '-')}.md`)))
  }
  pathOf(world: string, kind: Kind, id: string): string { return this.file(world, kind, id) }

  private async freeImage(world: string, name: string, ext: string): Promise<string> {
    await fs.mkdir(join(this.dir(world), 'imagens'), { recursive: true })
    return freeId(name, (id) => existsSync(this.image(world, `${id}.${ext}`))) + '.' + ext
  }
  async addImage(world: string, name: string, ext: string, data: Uint8Array): Promise<string> {
    const n = await this.freeImage(world, name, ext.toLowerCase())
    await fs.writeFile(this.image(world, n), data, { flag: 'wx' })
    return n
  }
  /** Nomes de imagem já usados, sem a extensão. Também garante que a pasta existe. */
  async imageIds(world: string): Promise<Set<string>> {
    const d = join(this.dir(world), 'imagens')
    await fs.mkdir(d, { recursive: true })
    return new Set((await fs.readdir(d)).map((n) => n.toLowerCase().replace(/\.[^.]+$/, '')))
  }
  /** Cópia de uma imagem de fora, com o nome que quem chama já escolheu. Nunca por cima de outra. */
  async bringImage(world: string, from: string, file: string): Promise<void> {
    await fs.copyFile(from, this.image(world, file), constants.COPYFILE_EXCL)
  }
  async copyImage(world: string, from: string, name: string): Promise<string> {
    const n = await this.freeImage(world, name, extname(from).slice(1).toLowerCase())
    await fs.copyFile(from, this.image(world, n))
    return n
  }
}
