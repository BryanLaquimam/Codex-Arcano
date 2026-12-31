/* Mapas preparados no Codex Arcano viram cenas prontas. Só usa o que é do próprio Foundry: nenhum outro módulo é preciso. */
const ID = 'codex-arcano'
const FORMATO = 'codex-arcano-mapas'
const LIMITE = 400e6

/* ---- Arquivo ZIP ---- */
/** Lê só o índice; cada arquivo é aberto na hora de usar */
export async function abrirZip(blob) {
  const ruim = () => new Error('zip')
  const ver = async (a, b) => new DataView(await blob.slice(a, b).arrayBuffer())
  const de = Math.max(0, blob.size - 65557)
  const fim = await ver(de, blob.size)
  let p = fim.byteLength - 22
  while (p >= 0 && fim.getUint32(p, true) !== 0x06054b50) p--
  if (p < 0) throw ruim()
  const n = fim.getUint16(p + 10, true), ini = fim.getUint32(p + 16, true)
  const dir = await ver(ini, ini + fim.getUint32(p + 12, true))
  const out = new Map()
  let q = 0
  for (let i = 0; i < n; i++) {
    if (q + 46 > dir.byteLength || dir.getUint32(q, true) !== 0x02014b50) throw ruim()
    const como = dir.getUint16(q + 10, true), curto = dir.getUint32(q + 20, true), size = dir.getUint32(q + 24, true), nl = dir.getUint16(q + 28, true), at = dir.getUint32(q + 42, true)
    const nome = new TextDecoder().decode(new Uint8Array(dir.buffer, dir.byteOffset + q + 46, nl))
    q += 46 + nl + dir.getUint16(q + 30, true) + dir.getUint16(q + 32, true)
    out.set(nome, async () => {
      if ((como !== 0 && como !== 8) || size > LIMITE) throw ruim()
      const h = await ver(at, at + 30)
      if (h.getUint32(0, true) !== 0x04034b50) throw ruim()
      const a = at + 30 + h.getUint16(26, true) + h.getUint16(28, true)
      const corpo = blob.slice(a, a + curto)
      const b = como === 8 ? await new Response(corpo.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob() : corpo
      if (b.size !== size) throw ruim()
      return b
    })
  }
  return out
}

/* ---- Conferência: o arquivo pode ter vindo de outra pessoa ---- */
const IMAGEM = /^[a-z0-9][a-z0-9-]*\.(png|jpe?g|webp|gif|avif)$/
const idOk = (x) => typeof x === 'string' && /^[A-Za-z0-9]{16}$/.test(x)
const num = (x) => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) < 1e6
const lista = (x, f) => Array.isArray(x) && x.every(f)
const texto = (x) => typeof x === 'string' && x.trim().length > 0 && x.length <= 600
export function conferir(a) {
  const boa = (c) => c && idOk(c.id) && texto(c.nome) && num(c.w) && num(c.h) && c.w > 0 && c.h > 0 && num(c.escuro) && num(c.grade?.px) && num(c.grade.x) && num(c.grade.y) &&
    lista(c.pasta, texto) && c.pasta.length > 0 && c.pasta.length <= 3 && c.niveis?.length > 0 && lista(c.niveis, (n) => idOk(n.id) && texto(n.nome) && IMAGEM.test(n.imagem) && num(n.andar) && (n.telhado === undefined || IMAGEM.test(n.telhado))) &&
    lista(c.paredes, (p) => idOk(p.id) && c.niveis[p.nivel] && p.a?.length === 4 && p.a.every(num) && Object.hasOwn(PAREDES, p.t) && (p.feita === undefined || Object.hasOwn(FEITAS, p.feita))) && lista(c.luzes, (l) => idOk(l.id) && c.niveis[l.nivel] && num(l.x) && num(l.y) && num(l.r) && l.r > 0 && /^#[0-9a-f]{6}$/i.test(l.cor)) &&
    lista(c.zonas, (z) => idOk(z.id) && c.niveis[z.nivel] && texto(z.nome) && [z.x, z.y, z.w, z.h].every(num) && (z.nivelPara === undefined || c.niveis[z.nivelPara]) && (z.para === undefined || (idOk(z.para.cena) && idOk(z.para.zona))) && (z.portas === undefined || lista(z.portas, idOk)))
  if (a?.formato !== FORMATO || !texto(a.mundo?.nome) || !/^[a-z0-9-]{1,80}$/.test(a.mundo.id) || !lista(a.cenas, boa) || !lista(a.proximas, idOk)) throw new Error('formato')
  return a
}

/* ---- Montagem ---- */
const N = 20, L = 10
const PAREDES = {
  parede: {}, pedra: { move: N, sight: L, light: L, sound: 0 }, porta: { door: 1 }, trancada: { door: 1, ds: 2 }, secreta: { door: 2 },
  janela: { move: N, sight: 0, light: 0, sound: N }, mureta: { move: N, sight: 0, light: 0, sound: 0 }, mato: { move: 0, sight: L, light: L, sound: 0 }
}
// Desenhos e sons que já vêm com o Foundry
const desenho = (n) => `canvas/doors/small/${n}_1x1.webp`
const FEITAS = {
  madeira: { som: ['woodBasic', 'woodHeavy'], type: 'swing', texture: desenho('Door_Wood_Walnut_F') }, metal: { som: ['metal', 'metal'], type: 'swing', texture: desenho('Door_Metal_Gray_E1') },
  pedra: { som: ['stoneBasic', 'stoneBasic'], type: 'swing', texture: desenho('Door_Stone_Volcanic_A') }, correr: { som: ['futuristicFast', 'futuristicFast'], type: 'slide', texture: desenho('Door_Metal_Gray_E1') }
}
export function porta({ t, feita, dupla, aberta }) {
  if (t !== 'porta' && t !== 'trancada' && t !== 'secreta') return {}
  const f = t !== 'secreta' && FEITAS[feita]
  return { ...(aberta && t !== 'trancada' ? { ds: 1 } : {}), ...(f ? { doorSound: f.som[dupla ? 1 : 0], animation: { type: f.type, texture: f.texture, double: !!dupla, direction: 1, duration: 750, flip: false, strength: 1 } } : {}) }
}
const CHAMA = { type: 'torch', speed: 2, intensity: 2 }
const LUZES = { vela: CHAMA, tocha: CHAMA, lampiao: { type: 'torch', speed: 1, intensity: 1 }, fogueira: { type: 'torch', speed: 3, intensity: 3 }, neon: { type: 'pulse', speed: 1, intensity: 1 }, cristal: { type: 'pulse', speed: 1, intensity: 2 }, magica: { type: 'pulse', speed: 2, intensity: 3 } }
// Quanto do alcance é luz forte, e o peso da cor por cima da pintura
const BRILHO = { vela: [0.4, 0.22], tocha: [0.5, 0.3], lampiao: [0.5, 0.25], fogueira: [0.5, 0.35], janela: [0.3, 0.2], luar: [0, 0.15] }
// Os hexagonais "pares" são os que começam com um hexágono inteiro no canto, como a tela do aplicativo desenha
const GRADES = { livre: 0, quadrada: 1, hexlinha: 3, hexcoluna: 5 }
const marca = { flags: { [ID]: { mapa: true } } }
const caixa = (z, dx, dy) => [{ type: 'rectangle', x: z.x + dx, y: z.y + dy, width: z.w, height: z.h, anchorX: 0, anchorY: 0, rotation: 0, gridBased: false, hole: false }]

/** sistema: { type, distance, units } do sistema aberto. Num sistema sem quadrados, o mapa também entra sem. */
export function dadosDaCena(c, sistema) {
  const type = sistema.type === 0 ? 0 : GRADES[c.grade.tipo] ?? 1
  const desloca = type !== 0 && (c.grade.x !== 0 || c.grade.y !== 0)
  return {
    _id: c.id, name: c.nome, active: false, navigation: false, width: c.w, height: c.h,
    // A folga só existe quando a grade não começa no canto, para nada cair fora da área
    padding: desloca ? 0.05 : 0, shiftX: desloca ? c.grade.x : 0, shiftY: desloca ? c.grade.y : 0,
    grid: { type, size: c.grade.px, distance: c.grade.medida ?? (sistema.distance || 1), units: c.grade.unidade ?? sistema.units ?? '' },
    tokenVision: true, environment: { darknessLevel: c.escuro, globalLight: { enabled: c.escuro < 0.5 } }
  }
}
/** Tudo que fica dentro da cena. x e y: onde a imagem começa, segundo o próprio Foundry. */
export function conteudo(c, { x, y, distancia, imagem }) {
  const alto = distancia * 2
  const chao = c.niveis.map((n) => n.andar * alto)
  const nivel = (i) => ({ levels: [c.niveis[i].id] })
  return {
    levels: c.niveis.map((n, i) => ({ _id: n.id, name: n.nome, sort: n.andar * 1000, elevation: { bottom: chao[i], top: chao[i] + alto }, background: { src: imagem(n.imagem) }, ...marca })),
    walls: c.paredes.map((p) => ({ _id: p.id, c: [p.a[0] + x, p.a[1] + y, p.a[2] + x, p.a[3] + y].map(Math.round), ...PAREDES[p.t], ...porta(p), ...nivel(p.nivel), ...marca })),
    lights: c.luzes.map((l) => ({ l, b: BRILHO[l.t] ?? [0.5, 0.4] })).map(({ l, b }) => ({ _id: l.id, x: Math.round(l.x + x), y: Math.round(l.y + y), elevation: chao[l.nivel], ...nivel(l.nivel), config: { dim: l.r * distancia, bright: Math.round(l.r * distancia * b[0] * 100) / 100, color: l.cor, alpha: b[1], ...(l.t === 'luar' ? { luminosity: 0.3 } : {}), ...(LUZES[l.t] ? { animation: LUZES[l.t] } : {}) }, ...marca })),
    tiles: c.niveis.flatMap((n, i) => (n.telhado ? [{ _id: n.id, name: `Telhado: ${n.nome}`.slice(0, 100), texture: { src: imagem(n.telhado), anchorX: 0.5, anchorY: 0.5 }, width: c.w, height: c.h, x: Math.round(x + c.w / 2), y: Math.round(y + c.h / 2), elevation: chao[i] + alto, locked: true, occlusion: { modes: [8], alpha: 0 }, ...nivel(i), ...marca }] : [])),
    regions: c.zonas.map((z) => {
      const para = z.nivelPara
      const alturas = para === undefined ? [chao[z.nivel]] : [chao[z.nivel], chao[para]]
      const behaviors = []
      if (para !== undefined) behaviors.push({ name: 'Mudar de andar', type: 'changeLevel', system: { movementActions: [] } })
      else if (z.para) behaviors.push({ name: 'Ir para outro mapa', type: 'teleportToken', system: { destinations: [`Scene.${z.para.cena}.Region.${z.para.zona}`], placement: 'random', snap: true, choice: true, revealed: true } })
      else {
        if (z.texto) behaviors.push({ name: 'Aviso', type: 'displayScrollingText', system: { events: ['tokenAnimateIn'], text: z.texto, color: '#ffd27a', visibility: z.todos ? 2 : 0, once: false } })
        if (z.pausa) behaviors.push({ name: 'Pausa', type: 'pauseGame', system: { once: false } })
        if (z.portas?.length) behaviors.push({ name: 'Abrir a porta', type: 'executeScript', system: { events: ['tokenMoveIn'], source: `if (!game.user.isActiveGM || !event.data.token.hasPlayerOwner) return;\nconst portas = ${JSON.stringify(z.portas)}.filter((id) => scene.walls.get(id)?.ds !== 1 && scene.walls.has(id));\nif (portas.length) await scene.updateEmbeddedDocuments("Wall", portas.map((_id) => ({ _id, ds: 1 })));` } })
      }
      return { _id: z.id, name: z.nome, color: para !== undefined || z.para ? '#5fb0e6' : '#e6a15f', visibility: 0, elevation: { bottom: Math.min(...alturas), top: Math.max(...alturas) + alto }, levels: para === undefined ? [c.niveis[z.nivel].id] : [c.niveis[z.nivel].id, c.niveis[para].id], shapes: caixa(z, x, y), behaviors, ...marca }
    })
  }
}
/** O que contar antes de criar qualquer coisa. `para` impede; os outros só avisam. */
export function avisos(a, { geracao, sistema, titulo }) {
  if (geracao < 14) return { para: `Esta função não é compatível com o seu jogo. Os mapas prontos precisam do Foundry 14, e o seu é o ${geracao}. Nada foi criado.`, lista: [] }
  if (a.versao > 2) return { para: 'Este arquivo é de uma versão mais nova. Atualize o módulo Codex Arcano. Nada foi criado.', lista: [] }
  const l = []
  if (sistema.type === 0 && a.cenas.some((c) => c.grade.tipo !== 'livre')) l.push(`O sistema ${titulo} não usa grade. Os mapas entram com paredes e luzes, mas sem quadrados.`)
  if (a.cenas.some((c) => c.grade.medida === undefined) && !(sistema.distance > 0)) l.push(`O sistema ${titulo} não diz quanto vale um quadrado. Cada um vai valer 1.`)
  return { lista: l }
}

/* ---- Dentro do Foundry ---- */
const e = (t) => foundry.utils.escapeHTML(String(t ?? ''))
const NOSSOS = { walls: 'Wall', lights: 'AmbientLight', regions: 'Region', tiles: 'Tile' }
const norma = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
const chaveDe = (caminho) => caminho.map(norma).join('/')
/**
 * As pastas são fixas: a mesma região e o mesmo local caem sempre no mesmo lugar, em qualquer importação.
 * A marca vem primeiro, então renomear ou mudar uma pasta de lugar dentro do Foundry não cria outra.
 */
async function pasta(caminho) {
  let pai = null
  for (let i = 0; i < caminho.length; i++) {
    const chave = chaveDe(caminho.slice(0, i + 1))
    const l = game.folders.filter((f) => f.type === 'Scene')
    pai = l.find((f) => f.getFlag(ID, 'caminho') === chave) ?? l.find((f) => norma(f.name) === norma(caminho[i]) && (f.folder?.id ?? null) === (pai?.id ?? null)) ?? await foundry.documents.Folder.implementation.create({ name: caminho[i], type: 'Scene', folder: pai?.id ?? null, sorting: 'a', flags: { [ID]: { caminho: chave } } })
  }
  return pai.id
}
/** Um local que ganhou o segundo mapa passa a ter pasta: o primeiro vai junto, se ainda estiver onde o módulo o deixou */
async function realocar(a) {
  for (const c of a.cenas) {
    const s = game.scenes.get(c.id)
    const era = s?.getFlag(ID, 'pasta'), vai = chaveDe(['Codex Arcano', ...c.pasta])
    if (!era || era === vai || s.folder?.getFlag(ID, 'caminho') !== era) continue
    await s.update({ folder: await pasta(['Codex Arcano', ...c.pasta]), [`flags.${ID}.pasta`]: vai })
  }
}
/** Arquivo salvo pelo aplicativo */
export async function receberMapas(arquivo) {
  const zip = await abrirZip(arquivo)
  const a = JSON.parse(await (await zip.get('mapas.json')()).text())
  await importarMapas(a, (nome) => { const abre = zip.get('imagens/' + nome); if (!abre) throw new Error(`Falta a imagem ${nome}`); return abre() })
}
/** A lista por pasta, com o que já existe desmarcado. Nada é criado antes de a pessoa confirmar. */
function listar(a, av, cegos) {
  const pastas = new Map()
  for (const c of a.cenas) { const k = c.pasta.join(' › '); pastas.set(k, [...(pastas.get(k) ?? []), c]) }
  const linhas = [...pastas].sort(([x], [y]) => x.localeCompare(y, 'pt-BR')).map(([k, l]) => `<fieldset data-pasta><legend><label><input type="checkbox" data-tudo> ${e(k)}</label></legend>${l.sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR')).map((c) => { const ja = game.scenes.has(c.id); return `<label class="codex-linha" data-nome="${e(norma(`${c.nome} ${k}`))}"><input type="checkbox" name="cena_${c.id}"${ja ? '' : ' checked'}> <span>${e(c.nome)}${c.niveis.length > 1 ? ` <small>${c.niveis.length} andares</small>` : ''}${ja ? ' <small>já existe, marque para atualizar</small>' : ''}</span></label>` }).join('')}</fieldset>`).join('')
  const temJa = a.cenas.some((c) => game.scenes.has(c.id))
  return `${a.cenas.length > 8 ? '<input type="search" data-procura placeholder="Procurar por nome, região ou local" aria-label="Procurar">' : ''}
    ${a.cenas.length ? `<div class="codex-mapas">${linhas}</div>` : '<p>Nenhum mapa está preparado neste mundo. No aplicativo, abra um mapa e clique em Preparar para o Foundry.</p>'}
    ${temJa ? '<p><small>Atualizar refaz as paredes, luzes e áreas que vieram do Codex Arcano. Tokens e o que você acrescentou ficam.</small></p>' : ''}
    ${av.lista.map((x) => `<p class="notification warning">${e(x)}</p>`).join('')}
    ${a.cenas.length && cegos.length ? `<p class="notification warning">Estes personagens estão com a visão desligada e vão enxergar o mapa inteiro: ${e(cegos.slice(0, 6).map((x) => x.name).join(', '))}${cegos.length > 6 ? '…' : ''}. Você liga em cada um, no token do personagem.</p>` : ''}
    ${a.cenas.length ? `<label class="codex-linha"><input type="checkbox" name="barra" checked> Na barra de cenas, deixar só as do Codex marcadas para a próxima sessão (${a.proximas.length})</label>` : ''}`
}
function ligarLista(raiz) {
  const grupos = [...raiz.querySelectorAll('[data-pasta]')].map((g) => ({ g, tudo: g.querySelector('[data-tudo]'), l: [...g.querySelectorAll('[name^="cena_"]')] }))
  const ver = () => grupos.forEach(({ tudo, l }) => { const n = l.filter((x) => x.checked).length; tudo.checked = n === l.length; tudo.indeterminate = n > 0 && n < l.length })
  grupos.forEach(({ g, tudo, l }) => { tudo.addEventListener('change', () => { l.forEach((x) => { if (!x.closest('label').hidden) x.checked = tudo.checked }); ver() }); g.addEventListener('change', ver) })
  raiz.querySelector('[data-procura]')?.addEventListener('input', (ev) => { const q = norma(ev.target.value); grupos.forEach(({ g, l }) => { l.forEach((x) => { const r = x.closest('label'); r.hidden = !r.dataset.nome.includes(q) }); g.hidden = l.every((x) => x.closest('label').hidden) }) })
  ver()
}
/** abre(nome) devolve a imagem, venha ela do arquivo ou do aplicativo. */
export async function importarMapas(a, abre) {
  const D = foundry.applications.api.DialogV2
  const sistema = game.system.grid
  const av = avisos({ ...a, cenas: Array.isArray(a.cenas) ? a.cenas : [] }, { geracao: game.release.generation, sistema, titulo: game.system.title })
  if (av.para) return void await D.prompt({ window: { title: 'Mapas do Codex Arcano' }, content: `<p>${e(av.para)}</p>`, ok: { label: 'Entendi' }, rejectClose: false })
  conferir(a)
  const FP = foundry.applications.apps.FilePicker.implementation
  if (!game.user.can('FILES_UPLOAD')) return void ui.notifications.error('Seu usuário não pode enviar arquivos neste Foundry. Nada foi criado.')
  const cegos = game.actors.filter((x) => x.hasPlayerOwner && x.prototypeToken?.sight?.enabled === false)
  const r = await D.prompt({
    window: { title: `Mapas de ${a.mundo.nome}` }, position: { width: 560 }, content: listar(a, av, cegos), render: (_, d) => ligarLista(d.element),
    ok: { label: av.lista.length ? 'Importar assim mesmo' : 'Importar', callback: (_, b) => new foundry.applications.ux.FormDataExtended(b.form).object }, rejectClose: false
  })
  if (!r) return
  const cenas = a.cenas.filter((c) => r[`cena_${c.id}`])
  if (cenas.length) await criar(a, cenas, abre, sistema, FP)
  await realocar(a)
  if (r.barra && a.cenas.length) {
    const quer = new Set(a.proximas)
    const muda = game.scenes.filter((s) => s.getFlag(ID, 'mundo') === a.mundo.id && s.navigation !== quer.has(s.id)).map((s) => ({ _id: s.id, navigation: quer.has(s.id) }))
    if (muda.length) await foundry.documents.Scene.implementation.updateDocuments(muda)
  }
}
async function criar(a, cenas, abre, sistema, FP) {
  const barra = ui.notifications.info('Preparando os mapas…', { progress: true })
  const dir = `worlds/${game.world.id}/${ID}/${a.mundo.id}`
  for (let i = 3; i <= dir.split('/').length; i++) { const d = dir.split('/').slice(0, i).join('/'); await FP.browse('data', d).catch(() => FP.createDirectory('data', d)) }
  const enviadas = new Map()
  const enviar = async (nome) => {
    if (enviadas.has(nome)) return
    const tipo = nome.split('.').pop()
    const s = await FP.upload('data', dir, new File([await abre(nome)], nome, { type: `image/${tipo === 'jpg' ? 'jpeg' : tipo}` }), {}, { notify: false })
    if (!s?.path) throw new Error(`O Foundry não aceitou a imagem ${nome}`)
    enviadas.set(nome, s.path)
  }
  const Cena = foundry.documents.Scene.implementation
  const falhas = []; let novas = 0; let refeitas = 0
  for (const [i, c] of cenas.entries()) {
    barra.update({ pct: i / cenas.length, message: `Mapa ${i + 1} de ${cenas.length}: ${c.nome}` })
    const velha = game.scenes.get(c.id)
    try {
      for (const n of c.niveis) { await enviar(n.imagem); if (n.telhado) await enviar(n.telhado) }
      const dados = dadosDaCena(c, sistema)
      const d = new Cena(foundry.utils.deepClone(dados)).getDimensions()
      const dentro = conteudo(c, { x: Math.round(d.sceneX), y: Math.round(d.sceneY), distancia: dados.grid.distance, imagem: (n) => enviadas.get(n) })
      const caminho = ['Codex Arcano', ...c.pasta]
      const cheia = { ...dados, ...dentro, initialLevel: c.niveis.find((n) => n.andar === 0)?.id ?? c.niveis[0].id, flags: { [ID]: { mapa: c.mapa, mundo: a.mundo.id, pasta: chaveDe(caminho) } } }
      // Conferida inteira antes: ou entra tudo, ou a cena nem é tocada
      new Cena(foundry.utils.deepClone(cheia), { strict: true })
      if (velha) { await refazer(velha, dados, dentro); refeitas++ }
      else { await Cena.create({ ...cheia, folder: await pasta(caminho) }, { keepId: true, keepEmbeddedIds: true }); novas++ }
    } catch (err) { console.error(ID, c.nome, err); falhas.push(c.nome) }
  }
  barra.update({ pct: 1, message: [novas && `${novas} ${novas === 1 ? 'cena criada' : 'cenas criadas'}`, refeitas && `${refeitas} ${refeitas === 1 ? 'atualizada' : 'atualizadas'}`].filter(Boolean).join(', ') || 'Nenhuma cena mudou' })
  if (falhas.length) ui.notifications.error(`Não entraram: ${falhas.slice(0, 6).join(', ')}${falhas.length > 6 ? '…' : ''}. O motivo está no console (F12).`, { permanent: true })
}
/** Nome, pasta, tokens e tudo que a pessoa pôs continuam. Só o que veio daqui é refeito. */
async function refazer(cena, dados, dentro) {
  const { _id, name, active, navigation, ...resto } = dados
  await cena.update(resto)
  const tem = (n) => cena.levels.has(n._id)
  const mudam = dentro.levels.filter(tem), faltam = dentro.levels.filter((n) => !tem(n))
  if (faltam.length) await cena.createEmbeddedDocuments('Level', faltam, { keepId: true })
  if (mudam.length) await cena.updateEmbeddedDocuments('Level', mudam)
  for (const [k, tipo] of Object.entries(NOSSOS)) {
    // Quem trocou a marca de lugar ou copiou uma parede nossa fica com um id diferente; a cópia também sai, porque a original volta
    const velhos = cena[k].filter((d) => d.getFlag(ID, 'mapa')).map((d) => d.id)
    if (velhos.length) await cena.deleteEmbeddedDocuments(tipo, velhos)
    if (dentro[k].length) await cena.createEmbeddedDocuments(tipo, dentro[k], { keepId: true, keepEmbeddedIds: true })
  }
}
