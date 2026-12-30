/* A lista de fichas para escolher. Pode ter milhares: as linhas só são desenhadas quando o grupo abre ou a busca encontra. */
const LIMITE = 300
const e = (t) => foundry.utils.escapeHTML(String(t ?? ''))
const norma = (x) => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

export const nomeDoPacote = (mundo, tipo, grupo) => `codex-${mundo}-${tipo}-${grupo.slugify({ strict: true })}`.toLowerCase().slice(0, 90)
/** Diz onde cada coisa ficou: os itens do mundo numa aba, as fichas em compêndios */
export function resumoDaImportacao(n, compendios, abas = [], mundo = '') {
  const onde = [...abas.map((t) => `na aba ${t}, pasta “${mundo}”`), ...(compendios.length === 1 ? [`na aba Compêndios, em “${compendios[0]}”`] : compendios.length ? [`na aba Compêndios, em ${compendios.length} compêndios`] : [])].join(' e ')
  return `${n === 0 ? 'Nada novo foi importado' : n === 1 ? '1 importado' : `${n} importados`}. Procure ${onde}.`
}
export function agrupar(docs) {
  const m = new Map()
  for (const d of docs) { const k = d.tipo + '/' + d.grupo + (d.aba ? '/aba' : ''); if (!m.has(k)) m.set(k, []); m.get(k).push(d) }
  return [...m.values()].sort((a, b) => a[0].grupo.localeCompare(b[0].grupo, 'pt-BR'))
}
/** Devolve o HTML, a função que liga os cliques e o conjunto do que está marcado */
export function escolherFichas(docs, mundo, marcadas = false) {
  const vai = new Set(marcadas ? docs.map((d) => d.dados._id) : [])
  const grupos = agrupar(docs).map((l) => {
    const pack = game.packs.get('world.' + nomeDoPacote(mundo, l[0].tipo, l[0].grupo)), aba = l[0].aba && game.collections.get(l[0].tipo)
    return { nome: l[0].grupo, l: l.sort((a, b) => a.dados.name.localeCompare(b.dados.name, 'pt-BR')), tem: (id) => (aba ? aba.has(id) : !!pack?.index?.has(id)) }
  })
  const linha = (d, g) => `<label class="codex-linha"><input type="checkbox" data-ficha="${e(d.dados._id)}"${vai.has(d.dados._id) ? ' checked' : ''}> <span>${e(d.dados.name)}${g.tem(d.dados._id) ? ' <small>já está no Foundry</small>' : ''}</span></label>`
  const html = `<div class="codex-fichas">${docs.length > 8 ? '<input type="search" data-procura placeholder="Procurar uma ficha" aria-label="Procurar uma ficha">' : ''}
    <div class="codex-mapas">${grupos.map((g, i) => `<details data-g="${i}"><summary><input type="checkbox" data-tudo aria-label="Todas de ${e(g.nome)}"> ${e(g.nome)} <small data-n></small></summary><div data-l></div></details>`).join('')}</div><p data-total aria-live="polite"></p></div>`
  const ligar = (raiz) => {
    const caixa = raiz.querySelector('.codex-fichas')
    if (!caixa) return
    const blocos = [...caixa.querySelectorAll('[data-g]')]
    let q = ''
    const achadas = (g) => (q ? g.l.filter((d) => norma(d.dados.name).includes(q)) : g.l)
    const contar = () => {
      blocos.forEach((b, i) => { const g = grupos[i]; const n = g.l.filter((d) => vai.has(d.dados._id)).length; const t = b.querySelector('[data-tudo]'); t.checked = n === g.l.length; t.indeterminate = n > 0 && n < g.l.length; b.querySelector('[data-n]').textContent = n ? `${n} de ${g.l.length}` : String(g.l.length) })
      caixa.querySelector('[data-total]').textContent = vai.size ? `${vai.size} ${vai.size === 1 ? 'ficha marcada' : 'fichas marcadas'}` : 'Nenhuma ficha marcada'
    }
    const desenhar = (b) => { const g = grupos[b.dataset.g]; const l = achadas(g); b.querySelector('[data-l]').innerHTML = b.open ? l.slice(0, LIMITE).map((d) => linha(d, g)).join('') + (l.length > LIMITE ? `<p><small>Mostrando ${LIMITE} de ${l.length}. Procure pelo nome para achar as outras.</small></p>` : '') : '' }
    for (const b of blocos) {
      b.addEventListener('toggle', () => desenhar(b))
      // Marcar o grupo com uma busca ativa vale só para o que a busca achou
      b.querySelector('[data-tudo]').addEventListener('click', (ev) => { ev.stopPropagation(); for (const d of achadas(grupos[b.dataset.g])) { if (ev.target.checked) vai.add(d.dados._id); else vai.delete(d.dados._id) } desenhar(b); contar() })
      b.addEventListener('change', (ev) => { const id = ev.target.dataset.ficha; if (!id) return; if (ev.target.checked) vai.add(id); else vai.delete(id); contar() })
    }
    caixa.querySelector('[data-procura]')?.addEventListener('input', (ev) => { q = norma(ev.target.value); for (const b of blocos) { const n = achadas(grupos[b.dataset.g]).length; b.hidden = !n; b.open = !!q && n > 0; desenhar(b) } })
    contar()
  }
  return { html, ligar, vai }
}
