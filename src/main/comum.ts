import { existsSync, promises as fs } from 'fs'
import { extname, join } from 'path'
import { emTextos, nomeDeArquivo } from '@shared/comum'
import { SECTIONS } from '@shared/modelo'
import type { Compendio } from './acervo'
import type { Biblioteca } from './biblioteca'

/** Cria uma pasta nova dentro da que a pessoa escolheu. Nunca escreve numa que já existe. */
export async function pastaComum(lib: Biblioteca, comp: Compendio, id: string, onde: string, livros: boolean): Promise<string> {
  const world = (await lib.worlds()).worlds.find((w) => w.id === id)
  if (!world) throw new Error('Não achei esse mundo')
  const { entities, problems } = await lib.open(id)
  if (problems.length) throw new Error(problems[0] + ' Conserte ou tire esse arquivo antes de exportar.')
  const c = await comp.open(id)
  if (c.problems.length) throw new Error(c.problems[0])
  const { textos, nomes, extras } = emTextos(world, entities, { cats: c.acervo.cats, fichas: c.fichas })
  const usados = new Set((await fs.readdir(onde)).map((n) => n.toLowerCase()))
  const dir = join(onde, nomeDeArquivo(world.name, usados))
  await fs.mkdir(dir)
  try {
    for (const t of textos) { const p = join(dir, ...t.path.split('/')); await fs.mkdir(join(p, '..'), { recursive: true }); await fs.writeFile(p, t.text, { flag: 'wx' }) }
    const usadas = new Set<string>()
    const secao = new Map(entities.map((e) => [e.id, SECTIONS.find((s) => s.kind === e.kind)!.label]))
    for (const x of extras) if (existsSync(lib.image(id, x.image))) { usadas.add(x.image); await fs.copyFile(lib.image(id, x.image), join(dir, secao.get(x.de)!, x.nome)) }
    for (const e of entities) if (e.image && existsSync(lib.image(id, e.image))) { usadas.add(e.image); await fs.copyFile(lib.image(id, e.image), join(dir, SECTIONS.find((s) => s.kind === e.kind)!.label, nomes.get(e.id)! + extname(e.image))) }
    // Capa, imagens de cartas e as que nenhum item usa também vão
    const pics = join(lib.dir(id), 'imagens')
    const resto = (await fs.readdir(pics).catch(() => [])).filter((n) => /^[a-z0-9][a-z0-9-]*\.[a-z]+$/.test(n) && !usadas.has(n))
    if (resto.length) { await fs.mkdir(join(dir, 'Outras imagens')); for (const n of resto) await fs.copyFile(join(pics, n), join(dir, 'Outras imagens', n)) }
    if (livros && c.acervo.books.length) {
      const to = join(dir, 'Compêndio', 'Livros'), nome = new Set<string>()
      await fs.mkdir(to, { recursive: true })
      for (const b of c.acervo.books) await fs.copyFile(comp.book(id, b.id), join(to, nomeDeArquivo(b.name, nome) + '.pdf'))
    }
    return dir
  } catch (e) { await fs.rm(dir, { recursive: true, force: true }); throw e }
}
