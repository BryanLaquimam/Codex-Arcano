import { promises as fs } from 'fs'
import { paraMapas } from '@shared/cena'
import type { Biblioteca } from './biblioteca'
import { escreverZip } from './zip'

/** Tudo que está preparado, para o Foundry escolher */
export async function verMapas(lib: Biblioteca, id: string) {
  const world = (await lib.worlds()).worlds.find((w) => w.id === id)
  if (!world) return null
  const ents = (await lib.open(id)).entities
  return { mundo: id, ...paraMapas(world, ents, new Set(ents.map((e) => e.id))) }
}
/** Um ZIP com a descrição das cenas e as imagens originais. O módulo do Foundry abre sem precisar de mais nada. */
export async function guardarMapas(lib: Biblioteca, id: string, ids: Set<string>, path: string): Promise<void> {
  const world = (await lib.worlds()).worlds.find((w) => w.id === id)
  if (!world) throw new Error('Não achei esse mundo')
  const { arquivo, imagens } = paraMapas(world, (await lib.open(id)).entities, ids)
  if (!arquivo.cenas.length) throw new Error('Nenhum mapa preparado foi escolhido')
  await escreverZip(path, (async function* () {
    yield { name: 'mapas.json', data: Buffer.from(JSON.stringify(arquivo)) }
    for (const n of imagens) {
      const data = await fs.readFile(lib.image(id, n)).catch(() => { throw new Error(`Não achei a imagem ${n}. Coloque a imagem do mapa de novo.`) })
      yield { name: 'imagens/' + n, data }
    }
  })())
}
