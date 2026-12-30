/* A foto dos itens: vem dentro do arquivo ou é buscada no aplicativo, e fica guardada na pasta deste mundo do Foundry. */
const NOME = /^[a-z0-9][a-z0-9-]*\.(png|jpe?g|webp|gif|avif)$/
const bytes = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0))
const escapa = (t) => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/** Põe o endereço da foto em cada documento. Devolve quantos ficaram sem: a falta de uma foto nunca segura o item. */
export async function porFotos(docs, mundo, abre) {
  const com = docs.filter((d) => d.foto && NOME.test(d.foto.nome) && (d.foto.dados || abre))
  let faltam = docs.filter((d) => d.foto).length - com.length
  if (!com.length) return faltam
  if (!game.user.can('FILES_UPLOAD')) return faltam + com.length
  const FP = foundry.applications.apps.FilePicker.implementation
  const dir = `worlds/${game.world.id}/codex-arcano/${mundo}/itens`
  for (let i = 3; i <= dir.split('/').length; i++) { const d = dir.split('/').slice(0, i).join('/'); await FP.browse('data', d).catch(() => FP.createDirectory('data', d)).catch(() => {}) }
  for (const d of com) {
    try {
      const { nome, dados } = d.foto
      const tipo = nome.split('.').pop()
      const s = await FP.upload('data', dir, new File([dados ? bytes(dados) : await abre(nome)], nome, { type: `image/${tipo === 'jpg' ? 'jpeg' : tipo}` }), {}, { notify: false })
      if (!s?.path) throw new Error(nome)
      if (d.tipo === 'JournalEntry') { const p = d.dados.pages?.[0]; if (p?.text) p.text.content = `<p><img src="${escapa(s.path)}" alt=""></p>${p.text.content}` }
      else d.dados.img = s.path
    } catch (err) { console.warn('codex-arcano', d.foto.nome, err); faltam++ }
  }
  return faltam
}
