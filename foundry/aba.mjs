/* Os itens que a pessoa criou para o mundo entram na aba Itens (ou Diário, fora do D&D 5e), numa pasta com o nome do mundo. */
import { porFotos } from './fotos.mjs'

const ID = 'codex-arcano'
export const NOME_DA_ABA = { Item: 'Itens', JournalEntry: 'Diário', Actor: 'Atores' }
const pastaDe = async (tipo, mundo) => game.folders.find((f) => f.type === tipo && f.getFlag(ID, 'mundo') === mundo.id)
  ?? foundry.documents.Folder.implementation.create({ name: mundo.nome, type: tipo, sorting: 'a', flags: { [ID]: { mundo: mundo.id } } })

/** perguntar: o que já existe só é trocado se a pessoa quiser. A pasta, a ordem e quem pode ver ficam como estavam. */
export async function guardarNaAba(docs, mundo, abre, perguntar) {
  const r = { ok: 0, falhas: [], semFoto: 0, abas: [] }
  for (const [tipo, l] of Map.groupBy(docs, (d) => d.tipo)) {
    const col = game.collections.get(tipo)
    const trocar = l.some((d) => col.has(d.dados._id)) && await perguntar()
    const vao = l.filter((d) => trocar || !col.has(d.dados._id))
    r.abas.push(tipo)
    if (!vao.length) continue
    r.semFoto += await porFotos(vao, mundo.id, abre)
    const pasta = await pastaDe(tipo, mundo)
    const cls = foundry.utils.getDocumentClass(tipo)
    const lote = []
    for (const { dados } of vao) {
      const velho = col.get(dados._id)
      const x = { ...dados, ...(velho ? { folder: velho.folder?.id ?? null, sort: velho.sort, ownership: { ...velho.ownership } } : { folder: pasta?.id ?? null }) }
      // Conferido antes: um item com problema não derruba os outros nem apaga o que já existia
      try { new cls(foundry.utils.deepClone(x), { strict: true }); lote.push(x) } catch (err) { console.warn(ID, x.name, err); r.falhas.push(x.name) }
    }
    const sai = lote.filter((x) => col.has(x._id)).map((x) => x._id)
    if (sai.length) await cls.deleteDocuments(sai)
    for (let i = 0; i < lote.length; i += 40) r.ok += (await cls.createDocuments(lote.slice(i, i + 40), { keepId: true, keepEmbeddedIds: true })).length
  }
  return r
}
