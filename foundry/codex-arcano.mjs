import { importarMapas, receberMapas } from './cenas.mjs'
import { escolherFichas, nomeDoPacote, resumoDaImportacao } from './fichas.mjs'
import { guardarNaAba, NOME_DA_ABA } from './aba.mjs'
import { porFotos } from './fotos.mjs'
import { conectar, SemConexao } from './conexao.mjs'
import { CLIMAS, climaDoDia } from './clima.mjs'
import { configurar, diasNoMes, estacoes, fase, fazerClasse, inicioDoMes, noDia, nomeDaFase, numeroDoDia, qualEstacao, semana } from './tempo.mjs'

const ID = 'codex-arcano'
const VALOR = 'codex-arcano'
const e = (t) => foundry.utils.escapeHTML(String(t ?? ''))
const mundo = () => { try { return game.settings.get(ID, 'mundo') } catch { return null } }
const temas = ['arte', 'livro', 'jogo', 'viajante']

/* ---- Ajustes ---- */
let feito = false
function registrar() {
  if (feito) return
  feito = true
  game.settings.register(ID, 'mundo', { scope: 'world', config: false, type: Object, default: {}, onChange: () => { ligar(); game.time.initializeCalendar(); janela?.voltar(); vestirBarra(globalThis.dnd5e?.ui?.calendar); acompanhar() } })
  game.settings.register(ID, 'chave', { scope: 'client', config: false, type: String, default: '' })
  game.settings.registerMenu(ID, 'abrir', { name: 'Calendário, fichas e mapas', label: 'Abrir', hint: 'Abra o calendário do mundo ou importe calendário, fichas e mapas do Codex Arcano.', icon: 'fa-solid fa-calendar-days', type: Janela, restricted: true })
  game.keybindings.register(ID, 'abrir', { name: 'Abrir o calendário', editable: [], onDown: () => { alternar(); return true } })
}
/** No dnd5e o calendário entra na lista do próprio sistema, e quem escolhe é o ajuste de lá. Nos outros, vale direto. */
function ligar() {
  const w = mundo()
  const c = w?.calendario?.cal
  if (!c) return
  const Base = CONFIG.DND5E ? (globalThis.dnd5e?.dataModels?.calendar?.CalendarData5e ?? CONFIG.time.worldCalendarClass) : foundry.data.CalendarData
  const config = configurar(c, w.mundo.nome)
  const classe = fazerClasse(Base, c)
  const lista = CONFIG.DND5E?.calendar?.calendars
  if (lista) {
    const item = { value: VALOR, label: `${w.mundo.nome} (Codex Arcano)`, config, class: classe }
    const i = lista.findIndex((x) => x.value === VALOR)
    if (i < 0) lista.push(item); else lista[i] = item
    if (game.settings.get('dnd5e', 'calendar') !== VALOR) return
  }
  CONFIG.time.worldCalendarConfig = config
  CONFIG.time.worldCalendarClass = classe
}
const valendo = () => !CONFIG.DND5E?.calendar || game.settings.get('dnd5e', 'calendar') === VALOR
Hooks.on('dnd5e.setupCalendar', () => { registrar(); ligar() })
Hooks.once('init', () => { registrar(); ligar() })
Hooks.on('updateWorldTime', () => { janela?.voltar(true); climaNaBarra(globalThis.dnd5e?.ui?.calendar?.element); acompanhar() })
Hooks.once('ready', () => acompanhar())
Hooks.on('getSceneControlButtons', (controls) => {
  const t = controls.tokens?.tools
  if (t && (game.user.isGM || mundo()?.calendario)) t[ID] = { name: ID, title: 'Calendário do mundo', icon: 'fa-solid fa-calendar-days', order: Object.keys(t).length, button: true, onChange: () => alternar() }
})

/* ---- Clima ---- */
const desenho = (k, px) => { const [area, traco] = CLIMAS[k].icone; return `<svg class="codex-icone" viewBox="0 0 24 24" width="${px}" height="${px}" role="img" aria-label="${CLIMAS[k].nome}">${area ? `<path class="area" d="${area}"/>` : ''}<path d="${traco}"/></svg>` }
function climaEm(d) {
  const c = mundo()?.calendario?.cal
  return c?.weather && valendo() ? climaDoDia(c.weather, numeroDoDia(c, d), d, estacoes(c)[qualEstacao(c, d.m, d.d)]) : undefined
}
const dataDeHoje = () => { const t = game.time.components; return { y: t.year, m: t.month, d: t.dayOfMonth + 1 } }
const climaDeHoje = () => climaEm(dataDeHoje())
/** O nome da animação do Foundry para o clima de hoje. Vazio é céu sem animação. */
const cenaDeHoje = () => { const k = climaDeHoje(); const a = k ? CLIMAS[k.kind].cena : ''; return a in CONFIG.weatherEffects ? a : '' }
/** Só mexe na cena em que o mestre ligou a animação, e guarda o que havia antes para devolver ao desligar */
async function animar(cena) {
  if (!cena || !game.user.isGM) return
  const f = cena.getFlag(ID, 'clima')
  if (f) { await cena.unsetFlag(ID, 'clima'); await cena.update({ weather: f.antes ?? '' }) }
  else await cena.update({ weather: cenaDeHoje(), [`flags.${ID}.clima`]: { antes: cena.weather ?? '' } })
}
let ultima
/** Nas cenas ligadas a animação muda junto com o clima. Só um mestre grava, e só quando o clima muda, para não desfazer uma troca feita à mão. */
async function acompanhar() {
  if (!game.ready || game.users.activeGM !== game.user || !climaDeHoje()) return
  const agora = cenaDeHoje()
  if (agora === ultima) return
  ultima = agora
  const l = game.scenes.filter((s) => s.getFlag(ID, 'clima') && s.weather !== agora)
  if (l.length) await Scene.updateDocuments(l.map((s) => ({ _id: s.id, weather: agora })))
}
/** Troca o clima de hoje. Vazio volta para o sorteio. */
async function trocarClima(kind) {
  const w = foundry.utils.deepClone(mundo())
  const d = dataDeHoje()
  const tempo = w.calendario.cal.weather
  tempo.fixed = (tempo.fixed ?? []).filter((f) => f.date.y !== d.y || f.date.m !== d.m || f.date.d !== d.d)
  if (kind) tempo.fixed.push({ date: d, kind })
  await game.settings.set(ID, 'mundo', w)
}

/* ---- Barra do dnd5e ---- */
function climaNaBarra(el) {
  const meio = el?.querySelector('.calendar-core')
  if (!meio) return
  meio.querySelector('.codex-clima')?.remove()
  const k = climaDeHoje()
  if (!k) return
  const x = document.createElement('div')
  x.className = 'codex-clima'
  x.dataset.tooltip = CLIMAS[k.kind].texto
  x.innerHTML = `${desenho(k.kind, 18)}<span>${CLIMAS[k.kind].nome}, ${k.graus} °C</span>`
  meio.append(x)
}
/** A barra de data no topo é do sistema. Com o calendário do Codex valendo, ela ganha o tema do mundo e o botão dela abre a nossa janela. */
function vestirBarra(app) {
  const el = app?.element
  if (!el) return
  const w = mundo()
  const nossa = !!w?.calendario && valendo()
  el.classList.toggle('codex-barra', nossa)
  if (nossa) vestir(el, w)
  if (nossa && app.rendered) app.renderCore?.()
  climaNaBarra(el)
}
Hooks.on('renderCalendarHUD', (app) => vestirBarra(app))
Hooks.on('canvasReady', () => janela?.rendered && janela.render())
Hooks.on('dnd5e.prepareCalendarButtons', (_, botoes) => {
  const b = botoes.find((x) => x.action === 'setDate')
  if (b && mundo()?.calendario && valendo()) Object.assign(b, { action: 'codexCalendario', tooltip: 'Calendário do mundo', visible: true, onClick: () => alternar() })
})
function vestir(el, w) {
  el.dataset.tema = temas.includes(w?.mundo?.tema) ? w.mundo.tema : 'arte'
  if (/^#[0-9a-f]{6}$/i.test(w?.mundo?.cor ?? '')) el.style.setProperty('--cor', w.mundo.cor); else el.style.removeProperty('--cor')
}

/* ---- Janela ---- */
let janela = null
function alternar() { if (janela?.rendered) janela.close(); else (janela = new Janela()).render({ force: true }) }

class Janela extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: ID, classes: [ID], window: { title: 'Calendário do mundo', icon: 'fa-solid fa-calendar-days', resizable: true }, position: { width: 660, height: 'auto' },
    actions: {
      mes(_, el) { this.mudarMes(Number(el.dataset.n)) }, hoje() { this.voltar() }, dia(_, el) { this.sel = Number(el.dataset.d); this.render() },
      passar(_, el) { if (game.user.isGM) return game.time.advance(Number(el.dataset.s)) },
      ir() { if (game.user.isGM) return this.irPara() }, async animar() { await animar(canvas.scene); this.render() }, importar() { if (game.user.isGM) importar() }, buscar() { if (game.user.isGM) return buscar() }
    }
  }
  constructor(...a) { super(...a); janela = this; this.zerar() }
  zerar() { const t = game.time.components; this.y = t.year; this.m = t.month; this.sel = t.dayOfMonth + 1 }
  voltar(suave) { if (!this.rendered) return; const t = this.ultimo; if (!suave || (t && t.y === this.y && t.m === this.m)) this.zerar(); this.render() }
  mudarMes(n) { const c = mundo().calendario.cal; this.m += n; while (this.m < 0) { this.y--; this.m += c.months.length } while (this.m >= c.months.length) { this.y++; this.m -= c.months.length } this.sel = 0; this.render() }
  async irPara() {
    const c = mundo().calendario.cal
    const t = game.time.components
    if (!this.sel) return
    await game.time.set(numeroDoDia(c, { y: this.y, m: this.m, d: this.sel }) * 86400 + (t.hour * 60 + t.minute) * 60 + t.second)
  }
  _replaceHTML(novo, onde) { onde.replaceChildren(novo) }
  async _renderHTML() {
    const w = mundo()
    const d = document.createElement('div')
    d.className = 'codex-corpo'
    vestir(d, w)
    const gm = game.user.isGM
    const trazer = gm ? '<button type="button" data-action="buscar"><i class="fa-solid fa-link"></i> Buscar no aplicativo</button><button type="button" data-action="importar"><i class="fa-solid fa-file-import"></i> Importar arquivo</button>' : ''
    if (!w?.calendario || !valendo()) {
      d.innerHTML = `<h2>Codex Arcano</h2><p>${w?.calendario ? 'O calendário já foi importado, mas o D&D está usando outro. Escolha o do seu mundo nas configurações de calendário do sistema.' : 'Traga calendário, fichas e mapas direto do aplicativo aberto neste computador, ou de um arquivo que você salvou nele.'}</p><footer>${trazer}</footer>`
      return d
    }
    const { cal: c, eventos } = w.calendario
    const t = game.time.components
    const hoje = { y: t.year, m: t.month, d: t.dayOfMonth + 1 }
    this.ultimo = hoje
    const n = numeroDoDia(c, hoje)
    const est = game.time.calendar.seasons.values[t.season]?.name
    const lua = (l, dia, px) => { const f = fase(l, dia); const x = Math.cos(f * 2 * Math.PI) * 9; const lit = /^#[0-9a-f]{6}$/i.test(l.color) ? l.color : '#dfe6f0'; const nome = `${e(l.name)}: ${nomeDaFase(f).toLowerCase()}`; return `<svg viewBox="0 0 20 20" width="${px}" height="${px}" role="img" aria-label="${nome}"><title>${nome}</title><circle cx="10" cy="10" r="9" class="sombra"/><path fill="${lit}" d="M10 1A9 9 0 0 ${f < 0.5 ? 1 : 0} 10 19A${Math.abs(x)} 9 0 0 ${(f < 0.5) === (x > 0) ? 0 : 1} 10 1"/></svg>` }
    const cols = c.weekdays.length || 7
    const dias = diasNoMes(c, this.y, this.m)
    const pula = c.weekdays.length ? semana(c, numeroDoDia(c, { y: this.y, m: this.m, d: 1 })) : 0
    let grade = ''
    for (let i = 1; i <= dias; i++) {
      const num = numeroDoDia(c, { y: this.y, m: this.m, d: i })
      const ev = noDia(eventos, this.y, this.m, i)
      const k = gm || num <= n ? climaEm({ y: this.y, m: this.m, d: i }) : undefined
      const marco = (k ? desenho(k.kind, 15) : '') + c.moons.map((l) => { const f = fase(l, num); const passo = 0.5 / l.cycle; return Math.abs(f - 0.5) < passo || f < passo || f >= 1 - passo ? lua(l, num, 13) : '' }).join('')
      grade += `<button type="button" data-action="dia" data-d="${i}" class="${num === n ? 'hj' : ''}" aria-pressed="${i === this.sel}"${i === 1 && pula ? ` style="grid-column-start:${pula + 1}"` : ''}><b>${i}</b><i>${marco}</i>${ev.map((x) => `<span>${e(x.title)}</span>`).join('')}</button>`
    }
    const doDia = this.sel ? noDia(eventos, this.y, this.m, this.sel) : []
    const kh = climaDeHoje()
    const ks = this.sel && (gm || numeroDoDia(c, { y: this.y, m: this.m, d: this.sel }) <= n) ? climaEm({ y: this.y, m: this.m, d: this.sel }) : undefined
    const ligada = canvas.scene?.getFlag(ID, 'clima')
    const hora = `${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}`
    d.innerHTML = `<header><div><small>${e(w.mundo.nome)}</small><h2>${c.weekdays.length ? e(c.weekdays[t.dayOfWeek]) + ', ' : ''}${hoje.d} de ${e(c.months[hoje.m].name)} de ${hoje.y} ${e(c.era)}</h2><p>${hora}${est && c.seasons.length ? ' · ' + e(est) : ''}</p></div><div class="luas">${kh ? `<span>${desenho(kh.kind, 34)}<small>${CLIMAS[kh.kind].nome}<br>${kh.graus} °C</small></span>` : ''}${c.moons.map((l) => `<span>${lua(l, n, 34)}<small>${e(l.name)}<br>${nomeDaFase(fase(l, n))}</small></span>`).join('')}</div></header>
    <nav><button type="button" data-action="mes" data-n="-1" aria-label="Mês anterior"><i class="fa-solid fa-chevron-left"></i></button><h3>${e(c.months[this.m].name)}, ${this.y}</h3><button type="button" data-action="mes" data-n="1" aria-label="Próximo mês"><i class="fa-solid fa-chevron-right"></i></button><button type="button" data-action="hoje">Hoje</button></nav>
    <div class="grade" style="grid-template-columns:repeat(${cols},minmax(0,1fr))">${c.weekdays.map((x) => `<small>${e(x)}</small>`).join('')}${grade}</div>
    ${ks ? `<p class="codex-dia">${desenho(ks.kind, 20)} <b>${this.sel} de ${e(c.months[this.m].name)}: ${CLIMAS[ks.kind].nome}, ${ks.graus} °C.</b> ${CLIMAS[ks.kind].texto}</p>` : ''}
    ${doDia.length ? `<ul>${doDia.map((x) => `<li>${e(x.title)}</li>`).join('')}</ul>` : ''}
    ${gm && kh ? `<footer><label>Clima de hoje <select name="clima"><option value="">Do sorteio: ${CLIMAS[kh.sorteado].nome}</option>${Object.entries(CLIMAS).filter(([k]) => k !== kh.sorteado).map(([k, x]) => `<option value="${k}"${k === kh.kind ? ' selected' : ''}>${x.nome}</option>`).join('')}</select></label><button type="button" data-action="animar" aria-pressed="${!!ligada}"${canvas.scene ? '' : ' disabled'} title="A animação acompanha o clima de cada dia nesta cena">${ligada ? 'Desligar a animação nesta cena' : 'Animar esta cena'}</button></footer>` : ''}
    ${gm ? `<footer><button type="button" data-action="passar" data-s="3600">+1 hora</button><button type="button" data-action="passar" data-s="28800">+8 horas</button><button type="button" data-action="passar" data-s="86400">+1 dia</button><button type="button" data-action="passar" data-s="${86400 * cols}">+1 semana</button><button type="button" data-action="passar" data-s="-86400">−1 dia</button><button type="button" data-action="ir"${this.sel && !(this.sel === hoje.d && this.m === hoje.m && this.y === hoje.y) ? '' : ' disabled'}>Ir para o dia marcado</button>${trazer}</footer>` : ''}`
    d.querySelector('[name=clima]')?.addEventListener('change', (ev) => trocarClima(ev.target.value))
    return d
  }
}

/* ---- Importar ---- */
let buscando = false
/** Direto do aplicativo aberto neste computador. Mapas, calendário e fichas são escolhas separadas, e só entra o que a pessoa marcar. */
async function buscar() {
  if (buscando) return
  buscando = true
  try {
    const D = foundry.applications.api.DialogV2
    const c = await conectar()
    if (!c) return
    let vazio = ''
    for (;;) {
      const oque = await D.wait({
        window: { title: 'Codex Arcano' }, position: { width: 460 }, rejectClose: false,
        content: `${vazio ? `<p class="notification warning">${vazio}</p>` : ''}<p>O que você quer trazer? Cada opção abre a própria lista, e nada entra antes de você confirmar.</p>`,
        buttons: [{ action: 'mapas', label: 'Mapas', icon: 'fa-solid fa-map', default: true }, { action: 'calendario', label: 'Calendário', icon: 'fa-solid fa-calendar-days' }, { action: 'fichas', label: 'Fichas', icon: 'fa-solid fa-address-card' }]
      })
      if (oque === 'mapas') { const a = await c.mapas(); if (a) await importarMapas(a, c.imagem); return }
      if (oque !== 'calendario' && oque !== 'fichas') return
      const { calendario, fichas, ...x } = (await c.extras()) ?? {}
      if (!x.mundo) return
      if (oque === 'calendario' && calendario) return await receber({ ...x, calendario })
      if (oque === 'fichas' && fichas) return await receber({ ...x, fichas }, false, c.imagem)
      // Sem o que foi pedido: diz o motivo e volta para a escolha
      vazio = oque === 'calendario' ? `O mundo ${e(x.mundo.nome)} ainda não tem calendário.` : `O mundo ${e(x.mundo.nome)} não tem fichas nem itens para trazer. Eles ficam em Itens e no Compêndio do aplicativo, e as do SRD público só vão por arquivo.`
    }
  } catch (err) {
    if (err instanceof SemConexao) await foundry.applications.api.DialogV2.prompt({ window: { title: 'Codex Arcano' }, content: `<p>${e(err.message)}</p>`, ok: { label: 'Entendi' }, rejectClose: false })
    else { console.error(ID, err); ui.notifications.error('A busca parou no meio. Confira se o Codex Arcano continua aberto e tente de novo.') }
  } finally { buscando = false }
}
// Atalho na aba de cenas, onde a pessoa procura um mapa
Hooks.on('renderSceneDirectory', (_, html) => {
  const raiz = html instanceof HTMLElement ? html : html?.[0]
  if (!game.user.isGM || !raiz || raiz.querySelector('.codex-buscar')) return
  const b = document.createElement('button')
  b.type = 'button'; b.className = 'codex-buscar'; b.innerHTML = '<i class="fa-solid fa-map"></i> Codex Arcano'; b.title = 'Buscar mapas, calendário ou fichas no aplicativo'
  b.addEventListener('click', () => void buscar())
  // Linha própria: junto de Criar Cena e Criar Pasta não cabe, e outros módulos também põem botões ali
  const linha = document.createElement('div')
  linha.className = 'action-buttons flexrow codex-linha-botao'
  linha.append(b)
  const topo = raiz.querySelector('.directory-header')
  const busca = topo?.querySelector(':scope > search')
  if (busca) busca.before(linha); else topo?.append(linha)
})
function importar() {
  const i = document.createElement('input')
  i.type = 'file'; i.accept = '.json,.zip,application/json,application/zip'
  i.addEventListener('change', async () => { const f = i.files?.[0]; if (!f) return; try { if (/\.zip$/i.test(f.name)) await receberMapas(f); else await receber(JSON.parse(await f.text())) } catch (err) { console.error(ID, err); ui.notifications.error('Não consegui ler esse arquivo. Salve de novo pelo Codex Arcano, no botão Levar para o Foundry.') } })
  i.click()
}
/** marcadas: num arquivo a pessoa já escolheu no aplicativo; pela conexão, as fichas começam desmarcadas */
async function receber(a, marcadas = true, abre) {
  if (a?.formato !== 'codex-arcano-foundry' || !a.mundo?.nome) throw new Error('formato')
  if (a.versao > 1) return ui.notifications.error('Este arquivo é de uma versão mais nova. Atualize o módulo Codex Arcano.')
  const docs = a.fichas?.docs ?? []
  const outro = docs.length && a.fichas.sistema && a.fichas.sistema !== game.system.id
  const D = foundry.applications.api.DialogV2
  const lista = docs.length && !outro ? escolherFichas(docs, a.mundo.id, marcadas) : undefined
  const partes = [
    a.calendario && `<label class="codex-linha"><input type="checkbox" name="cal" checked> Calendário: ${a.calendario.cal.months.length} meses e ${a.calendario.eventos.length} acontecimentos</label><label class="codex-linha"><input type="checkbox" name="hoje" checked> Mudar a data do Foundry para a do arquivo</label>`,
    docs.length && (outro ? '<p>As fichas foram montadas para D&D 5e, e este mundo usa outro sistema. Salve de novo como texto, no aplicativo.</p>' : `<p>Marque as fichas que quer. As fichas entram em compêndios, e os itens do seu mundo, na aba Itens.</p>${lista.html}`)
  ].filter(Boolean)
  const r = await D.prompt({ window: { title: `Importar ${a.mundo.nome}` }, content: partes.join(''), position: { width: 520 }, render: (_, d) => lista?.ligar(d.element), ok: { label: 'Importar', callback: (_, b) => new foundry.applications.ux.FormDataExtended(b.form).object }, rejectClose: false })
  if (!r) return
  const quer = docs.filter((d) => lista?.vai.has(d.dados._id))
  if (quer.length) await guardarFichas({ ...a, fichas: { ...a.fichas, docs: quer } }, D, abre)
  else if (lista && !r.cal) ui.notifications.info('Nenhuma ficha marcada. Nada mudou.')
  if (r.cal) {
    await game.settings.set(ID, 'mundo', { mundo: a.mundo, calendario: a.calendario })
    ligar()
    const trocou = CONFIG.DND5E?.calendar && !valendo()
    if (trocou) await game.settings.set('dnd5e', 'calendar', VALOR)
    ligar(); game.time.initializeCalendar()
    if (r.hoje) await game.time.set(numeroDoDia(a.calendario.cal, a.calendario.hoje) * 86400 + 8 * 3600)
    if (trocou) await foundry.applications.settings.SettingsConfig.reloadConfirm({ world: true })
    ui.controls?.render({ reset: true })
    janela?.voltar()
  }
}
async function guardarFichas(a, D, abre) {
  const daAba = a.fichas.docs.filter((d) => d.aba)
  const grupos = Map.groupBy(a.fichas.docs.filter((d) => !d.aba), (d) => d.tipo + '/' + d.grupo)
  const barra = ui.notifications.info('Importando fichas…', { progress: true })
  let ok = 0; let feitas = 0; const falhas = []; const onde = []; let trocar; let semFoto = 0
  // Quem mexeu numa ficha dentro do Foundry decide se ela é trocada
  const perguntar = async () => (trocar ??= await D.confirm({ window: { title: 'Fichas que já existem' }, content: '<p>Algumas fichas já estão no Foundry. Trocar pelas do aplicativo? O que você mudou nelas por aqui se perde.</p>', yes: { label: 'Trocar' }, no: { label: 'Deixar como estão', default: true }, rejectClose: false }) ?? false)
  const aba = await guardarNaAba(daAba, a.mundo, abre, perguntar)
  ok += aba.ok; semFoto += aba.semFoto; feitas += daAba.length; falhas.push(...aba.falhas)
  for (const [k, l] of grupos) {
    const [tipo, grupo] = [k.slice(0, k.indexOf('/')), k.slice(k.indexOf('/') + 1)]
    const name = nomeDoPacote(a.mundo.id, tipo, grupo)
    const pack = game.packs.get('world.' + name) ?? await foundry.documents.collections.CompendiumCollection.createCompendium({ name, type: tipo, label: `${a.mundo.nome}: ${grupo}` })
    onde.push(pack)
    if (pack.locked) await pack.configure({ locked: false })
    await pack.getIndex()
    const ja = l.filter((d) => pack.index.has(d.dados._id)).map((d) => d.dados._id)
    if (ja.length) await perguntar()
    const tem = new Set(ja)
    const vao = l.filter((d) => !tem.has(d.dados._id) || trocar)
    semFoto += await porFotos(vao, a.mundo.id, abre)
    const novas = vao.map((d) => d.dados)
    const cls = foundry.utils.getDocumentClass(tipo)
    const opt = { pack: pack.collection, keepId: true, keepEmbeddedIds: true }
    for (let i = 0; i < novas.length; i += 40) {
      for (const dados of [novas.slice(i, i + 40)]) {
        const lote = []
        // Cada ficha é conferida antes: uma com problema não derruba as outras nem apaga a que já existia
        for (const x of dados) { try { new cls(foundry.utils.deepClone(x), { strict: true, pack: pack.collection }); lote.push(x) } catch (err) { console.warn(ID, x.name, err); falhas.push(x.name) } }
        const sai = lote.filter((x) => tem.has(x._id)).map((x) => x._id)
        if (sai.length) await cls.deleteDocuments(sai, { pack: pack.collection })
        if (lote.length) ok += (await cls.createDocuments(lote, opt)).length
      }
      barra.update({ pct: Math.min(0.99, (feitas + i + 40) / a.fichas.docs.length) })
    }
    feitas += l.length
  }
  barra.update({ pct: 1, message: resumoDaImportacao(ok, onde.map((p) => p.title), aba.abas.map((t) => NOME_DA_ABA[t]), a.mundo.nome) })
  // Mostra onde ficou, para ninguém precisar procurar
  if (aba.abas.length) ui.sidebar?.changeTab(aba.abas[0] === 'Item' ? 'items' : 'journal', 'primary')
  if (onde.length <= 2) for (const p of onde) p.render(true)
  if (semFoto) ui.notifications.warn(`${semFoto === 1 ? '1 item entrou' : `${semFoto} itens entraram`} sem a foto.`)
  if (falhas.length) ui.notifications.warn(`${falhas.length} fichas não entraram: ${falhas.slice(0, 5).join(', ')}${falhas.length > 5 ? '…' : ''}`, { permanent: true })
}
