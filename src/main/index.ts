import { app, BrowserWindow, clipboard, dialog, ipcMain, net, protocol, screen, session, shell, type IpcMainInvokeEvent } from 'electron'
import { spawn } from 'child_process'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { promises as fs } from 'fs'
import { dirname, join } from 'path'
import { pathToFileURL } from 'url'
import { download, look, type Update } from './atualizar'
import { Compendio } from './acervo'
import { Biblioteca } from './biblioteca'
import { guardarMundo, trazerMundo } from './pacote'
import { vFolha } from '@shared/folha'
import type { Mostra } from '@shared/mostrar'
import { SRD, SRD_KINDS, type SrdId, type SrdKind } from '@shared/importar'
import { imageExt, vBook, vCats, vEntity, vMostra, vFicha, vFichas, vIds, vPages, vId, vImage, vKind, vUrl, vWorld, vWorldNew, vDecisoes } from '@shared/validar'
import { Conexao } from './conexao'
import { guardarMapas, verMapas } from './mapas'
import { pastaComum } from './comum'
import { caminho, olharPasta, PAROU, trazerPasta, type Acompanha, type Pasta } from './pasta'

// Nenhuma porta aberta, a não ser a conexão com o Foundry, que a pessoa liga (conexao.ts). A tela só fala com o sistema por estes canais, dentro deste processo.
protocol.registerSchemesAsPrivileged([{ scheme: 'mundo', privileges: { standard: true, secure: true } }])

const DEV = !app.isPackaged ? process.env.ELECTRON_RENDERER_URL : undefined
const PAGE = pathToFileURL(join(__dirname, '../renderer/index.html')).toString()
/** Quem mexe no código usa outra pasta e outro perfil, para nunca estragar os mundos de verdade */
const TEST = app.isPackaged ? '' : ' (dev)'
if (TEST && !app.commandLine.hasSwitch('user-data-dir')) app.setPath('userData', app.getPath('userData') + TEST)
/** Altura da barra de cima, igual a --faixa em base.css */
const BAR = 36
/** Tamanho da letra: amplia a janela principal inteira. A tela dos jogadores fica como está. */
let letra = 1
const barra = () => Math.round(BAR * letra)
const MAX_IMAGE = 60 * 1024 * 1024
let win: BrowserWindow | null = null
let lib: Biblioteca
let comp: Compendio
const MAX_PDF = 400 * 1024 * 1024
let pasta: Pasta | null = null
let pararPasta = false
/** A tela não precisa saber de cada arquivo: dez avisos por segundo bastam */
function acompanha(): Acompanha {
  pararPasta = false
  let fase = '', quando = 0
  return { parou: () => pararPasta, passo: (a) => { const t = Date.now(); if (a.fase === fase && t - quando < 100) return; fase = a.fase; quando = t; win?.webContents.send('pasta:andamento', a) } }
}
const aberta = (): Pasta => { if (!pasta) throw new Error('Escolha a pasta de novo'); return pasta }

/** Só a nossa página, na janela principal, pode pedir alguma coisa */
const trusted = (url: string) => (DEV ? new URL(url).origin === new URL(DEV).origin : url.split(/[?#]/)[0] === PAGE)
function handle(channel: string, run: (...args: unknown[]) => unknown): void {
  ipcMain.handle(channel, (e: IpcMainInvokeEvent, ...args: unknown[]) => {
    if (e.sender !== win?.webContents || e.senderFrame !== win.webContents.mainFrame || !trusted(e.senderFrame.url)) throw new Error('Pedido recusado')
    return run(...args)
  })
}

/** Atualização: só quando a pessoa pede. A tela manda procurar e instalar, mas não escolhe o quê nem de onde. */
const get = ((u: string, o?: RequestInit) => net.fetch(u, o)) as typeof fetch
const updateDir = () => join(app.getPath('userData'), 'atualizacao')
let update: Update | null = null
let updating = false
async function install(): Promise<void> {
  if (!update || updating) throw new Error('Procure a atualização de novo')
  const image = process.env.APPIMAGE
  if (!app.isPackaged || (process.platform !== 'win32' && !image)) throw new Error('Este aplicativo não foi instalado pelo arquivo do GitHub, então não dá para atualizar por aqui')
  updating = true
  try {
    const to = image ?? join(updateDir(), 'Instalar-Codex-Arcano.exe')
    await download(update, to, (p) => win?.webContents.send('atualizacao:andamento', p), get)
    // Fecha como sempre, gravando tudo; só depois de fechado é que troca
    if (image) app.relaunch({ execPath: image, args: [] })
    else app.once('will-quit', () => spawn(to, ['--updated', '--force-run'], { detached: true, stdio: 'ignore' }).unref())
    setTimeout(() => win?.close(), 800)
  } catch (e) { updating = false; throw e }
}

/** Tela dos jogadores: outra janela, que só recebe o que o mestre manda. Não tem acesso aos canais do mundo. */
let jog: BrowserWindow | null = null
let showing: Mostra | null = null
function players(m: Mostra): void {
  showing = m
  if (jog) { jog.webContents.send('jogadores:mostrar', m); return }
  const mine = win && screen.getDisplayMatching(win.getBounds())
  const other = screen.getAllDisplays().find((d) => d.id !== mine?.id)
  const area = (other ?? mine ?? screen.getPrimaryDisplay()).workArea
  const [width, height] = [Math.round(area.width * 0.7), Math.round(area.height * 0.7)]
  const w = new BrowserWindow({ x: area.x + Math.round((area.width - width) / 2), y: area.y + Math.round((area.height - height) / 2), width, height, show: false, backgroundColor: '#07080a', autoHideMenuBar: true, title: 'Codex Arcano: tela dos jogadores', icon: join(__dirname, '../../build/icon.png'), webPreferences: { preload: join(__dirname, '../preload/jogadores.js'), sandbox: true, contextIsolation: true, nodeIntegration: false } })
  jog = w
  const home = DEV ? DEV.replace(/\/$/, '') + '/jogadores.html' : pathToFileURL(join(__dirname, '../renderer/jogadores.html')).toString()
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  w.webContents.on('will-navigate', (e) => e.preventDefault())
  w.webContents.on('before-input-event', (_, k) => { if (k.type !== 'keyDown') return; if (k.key === 'F11') w.setFullScreen(!w.isFullScreen()); if (k.key === 'Escape') w.setFullScreen(false) })
  w.once('ready-to-show', () => { if (other) w.maximize(); w.showInactive() })
  w.on('closed', () => { jog = null; showing = null; if (win && !win.isDestroyed()) win.webContents.send('jogadores:aberta', false) })
  void w.loadURL(home)
  win?.webContents.send('jogadores:aberta', true)
}
ipcMain.on('jogadores:pronta', (e) => { if (jog && e.sender === jog.webContents && showing) jog.webContents.send('jogadores:mostrar', showing) })

async function onde(name: string, label: string, ext: string): Promise<string | undefined> {
  const r = await dialog.showSaveDialog(win!, { defaultPath: join(app.getPath('documents'), name), filters: [{ name: label, extensions: [ext] }] })
  return r.canceled ? undefined : r.filePath
}
/** O Foundry pede pela conexão; quem sabe qual mundo está aberto é a tela. Sem mundo aberto, ninguém responde. */
let pedido = 0
const pedidos = new Map<number, (v: unknown) => void>()
function perguntar(o: 'mapas' | 'extras'): Promise<{ mundo: string; texto?: string; imagens: string[] } | null> {
  if (!win) return Promise.resolve(null)
  const id = ++pedido
  return new Promise((done) => {
    const t = setTimeout(() => { pedidos.delete(id); done(null) }, o === 'mapas' ? 4000 : 60_000)
    pedidos.set(id, (v) => {
      clearTimeout(t); pedidos.delete(id)
      const r = v as { mundo?: unknown; texto?: unknown; imagens?: unknown } | null
      try { done(r ? { mundo: vId(r.mundo), imagens: Array.isArray(r.imagens) ? r.imagens.map(vImage) : [], ...(typeof r.texto === 'string' ? { texto: r.texto } : {}) } : null) } catch { done(null) }
    })
    win!.webContents.send('conexao:pedido', id, o)
  })
}
let conexao: Conexao
function routes(): void {
  conexao = new Conexao(join(app.getPath('userData'), 'conexao.json'), {
    mapas: async () => { const r = await perguntar('mapas'); return r && verMapas(lib, r.mundo) },
    extras: async () => { const r = await perguntar('extras'); return r?.texto ? { mundo: r.mundo, texto: r.texto, imagens: r.imagens } : null },
    imagem: (w, n) => lib.image(vId(w), vImage(n))
  }, (e) => win?.webContents.send('conexao:mudou', e))
  void conexao.inicio().catch(() => { /* porta ocupada: a tela mostra desligada */ })
  ipcMain.on('conexao:resposta', (e, id, v) => { if (e.sender === win?.webContents) pedidos.get(Number(id))?.(v) })
  handle('conexao:estado', () => conexao.estado())
  handle('conexao:ligar', (on) => conexao.ligar(on === true))
  handle('conexao:codigo', () => conexao.novoCodigo())
  handle('conexao:esquecer', () => conexao.esquecer())
  handle('janela:cor', (color, symbolColor) => {
    if (![color, symbolColor].every((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/.test(c))) throw new Error('Cor inválida')
    win?.setTitleBarOverlay({ color: color as string, symbolColor: symbolColor as string, height: barra() })
  })
  handle('janela:letra', (n) => {
    if (typeof n !== 'number' || !(n >= 0.5 && n <= 3)) throw new Error('Tamanho inválido')
    letra = n
    win?.webContents.setZoomFactor(n)
    win?.setTitleBarOverlay({ height: barra() })
  })
  handle('app:versao', () => app.getVersion())
  handle('atualizacao:procurar', async () => {
    update = await look(app.getVersion(), process.platform === 'win32' ? 'Instalar-Codex-Arcano.exe' : 'Codex-Arcano.AppImage', get)
    return update && { version: update.version, size: update.size }
  })
  handle('atualizacao:instalar', () => install())
  handle('mundos:listar', () => lib.worlds())
  handle('mundos:criar', (w) => lib.createWorld(vWorldNew(w)))
  handle('mundos:salvar', (v) => {
    const w = vWorld(v)
    if (!existsSync(join(lib.dir(w.id), 'mundo.json'))) throw new Error('Esse mundo não existe mais')
    return lib.saveWorld(w)
  })
  handle('mundos:abrir', (id) => lib.open(vId(id)))
  handle('mundos:lixeira', (id) => shell.trashItem(lib.dir(vId(id))))
  handle('mundos:pasta', (id) => shell.showItemInFolder(join(lib.dir(vId(id)), 'mundo.json')))
  handle('item:salvar', (w, e, from) => lib.save(vId(w), vEntity(e), from === undefined ? undefined : vKind(from)))
  handle('item:lixeira', (w, k, id) => shell.trashItem(lib.pathOf(vId(w), vKind(k), vId(id))))
  handle('imagem:guardar', (w, name, data) => {
    if (!(data instanceof Uint8Array) || !data.length || data.length > MAX_IMAGE) throw new Error('Imagem grande demais (até 60 MB)')
    const ext = imageExt(data)
    if (!ext) throw new Error('Esse arquivo não é uma imagem que eu conheça (PNG, JPG, WEBP, GIF ou AVIF)')
    return lib.addImage(vId(w), typeof name === 'string' ? name.slice(0, 80) : 'imagem', ext, data)
  })
  // Miniaturas: cópias pequenas para as listas, feitas pela tela e guardadas fora do mundo. Apagar não perde nada.
  handle('imagem:ler', (w, name) => fs.readFile(lib.image(vId(w), vImage(name))))
  handle('imagem:mini', async (w, name, data) => {
    if (!(data instanceof Uint8Array) || data.length > 2 * 1024 * 1024 || imageExt(data) !== 'webp') throw new Error('Miniatura inválida')
    const to = mini(vId(w), vImage(name))
    await fs.mkdir(dirname(to), { recursive: true })
    await fs.writeFile(to, data)
  })
  handle('compendio:abrir', (w) => comp.open(vId(w)))
  handle('compendio:categorias', (w, c) => comp.setCats(vId(w), vCats(c)))
  handle('ficha:salvar', (w, f, from) => comp.save(vId(w), vFicha(f), from === undefined ? undefined : vId(from)))
  handle('ficha:tirar', (w, c, ids) => comp.drop(vId(w), vId(c), vIds(ids)))
  handle('ficha:varias', (w, l) => comp.addMany(vId(w), vFichas(l)))
  handle('compendio:5etools', (w, texts) => {
    if (!Array.isArray(texts) || texts.length > 200 || !texts.every((t) => typeof t === 'string') || texts.reduce((n, t) => n + t.length, 0) > 200_000_000) throw new Error('Arquivos demais de uma vez')
    return comp.from5etools(vId(w), texts)
  })
  handle('compendio:srd', (w, id, kinds) => {
    if (!Object.hasOwn(SRD, id as string) || !Array.isArray(kinds) || !kinds.length || !kinds.every((k) => Object.hasOwn(SRD_KINDS, k as string))) throw new Error('Pedido recusado')
    return comp.fromSrd(vId(w), id as SrdId, [...new Set(kinds)] as SrdKind[], get)
  })
  handle('compendio:copiar', (w, other) => comp.copy(vId(w), vId(other)))
  handle('livro:guardar', (w, name, data, pages, count) => {
    if (!(data instanceof Uint8Array) || data.length > MAX_PDF || !Buffer.from(data.subarray(0, 1024)).includes('%PDF')) throw new Error('Esse arquivo não é um PDF, ou passa de 400 MB')
    return comp.addBook(vId(w), String(name).slice(0, 200) || 'Livro', data, vPages(pages), Number(count) || 0)
  })
  handle('livro:ler', (w, id) => fs.readFile(comp.book(vId(w), vId(id))))
  handle('livro:texto', (w, id) => comp.text(vId(w), vId(id)))
  handle('livro:mudar', (w, b) => comp.setBook(vId(w), vBook(b)))
  handle('livro:tirar', (w, id) => comp.dropBook(vId(w), vId(id), (p) => shell.trashItem(p)))
  // Tabelas de letras que alguns PDFs pedem: só arquivos do próprio aplicativo
  handle('pdf:dado', (kind, name) => {
    const dir = kind === 'cMapUrl' ? 'cmaps' : kind === 'standardFontDataUrl' ? 'standard_fonts' : ''
    if (!dir || typeof name !== 'string' || !/^[\w-]+(\.\w+)*$/.test(name)) throw new Error('Pedido recusado')
    return fs.readFile(join(__dirname, '../renderer/pdf', dir, name))
  })
  // A tela diz o quê; quem escolhe o lugar é a pessoa, na janela do sistema
  handle('arquivo:texto', async (n, t) => {
    if (typeof t !== 'string' || t.length > 400e6 || typeof n !== 'string' || !/^[a-z0-9-]{1,90}\.json$/.test(n)) throw new Error('Arquivo inválido')
    const path = await onde(n, 'Arquivo do Foundry', 'json')
    if (path) await fs.writeFile(path, t)
    return !!path
  })
  // Cartas e cartazes: a tela já deixou só o papel visível na impressão. O PDF da prévia fica deste lado, para salvar o mesmo que a pessoa viu.
  let papel: Uint8Array | undefined
  handle('papel:pdf', async (f, deitada) => (papel = await win!.webContents.printToPDF({ pageSize: vFolha(f), landscape: deitada === true, printBackground: true })))
  handle('papel:salvar', async (n) => {
    if (!papel || typeof n !== 'string' || !/^[a-z0-9-]{1,90}\.pdf$/.test(n)) throw new Error('Arquivo inválido')
    const path = await onde(n, 'PDF', 'pdf')
    if (path) await fs.writeFile(path, papel)
    return !!path
  })
  handle('papel:imprimir', (f, deitada) => new Promise<boolean>((ok, no) => {
    win!.webContents.print({ silent: false, printBackground: true, pageSize: vFolha(f), landscape: deitada === true }, (foi, motivo) => {
      if (foi || /cancel/i.test(motivo)) ok(foi)
      else if (/enumerate|printer settings/i.test(motivo)) no(new Error('O computador não mostrou nenhuma impressora. O serviço de impressão pode estar desligado. Enquanto isso, use Salvar em PDF.'))
      else no(new Error('Não consegui imprimir. Veja se a impressora está ligada, ou use Salvar em PDF.'))
    })
  }))
  handle('mapas:arquivo', async (w, l) => {
    const id = vId(w)
    const ids = new Set(vIds(l))
    const path = await onde(`${id}-mapas.zip`, 'Mapas para o Foundry', 'zip')
    if (path) await guardarMapas(lib, id, ids, path)
    return !!path
  })
  handle('mundos:arquivo', async (w, o) => {
    const id = vId(w)
    const x = (o ?? {}) as { jogadores?: unknown; livros?: unknown }
    const jogadores = x.jogadores === undefined ? undefined : vIds(x.jogadores)
    const path = await onde(id + (jogadores ? '-jogadores' : '') + '.codex', 'Mundo do Codex Arcano', 'codex')
    if (path) await guardarMundo(lib, id, path, { jogadores, livros: x.livros === true })
    return !!path
  })
  handle('mundos:trazer', async () => {
    const r = await dialog.showOpenDialog(win!, { title: 'Trazer um mundo', properties: ['openFile'], filters: [{ name: 'Mundo do Codex Arcano', extensions: ['codex'] }] })
    return r.canceled || !r.filePaths[0] ? null : trazerMundo(lib, r.filePaths[0])
  })
  // Uma pasta qualquer: o caminho fica só deste lado, e a tela decide pela lista
  handle('pasta:escolher', async () => {
    const r = await dialog.showOpenDialog(win!, { title: 'Escolher a pasta da campanha', properties: ['openDirectory'] })
    if (r.canceled || !r.filePaths[0]) return null
    try { pasta = await olharPasta(r.filePaths[0], lib.root, MAX_IMAGE, MAX_PDF, acompanha()) } catch (e) { if (e instanceof Error && e.message === PAROU) return null; throw e }
    return { nome: pasta.nome, achados: pasta.achados, bytes: pasta.bytes }
  })
  handle('pasta:ver', (i) => fs.readFile(caminho(aberta(), i, 'imagem')))
  handle('pasta:livro', (i) => fs.readFile(caminho(aberta(), i, 'livro')))
  handle('pasta:trazer', (l, d) => {
    const o = (d ?? {}) as { id?: unknown; novo?: unknown }
    return trazerPasta(lib, aberta(), vDecisoes(l), o.id === undefined ? { novo: vWorldNew(o.novo) } : { id: vId(o.id) }, acompanha())
  })
  handle('pasta:resumo', (t) => { if (typeof t !== 'string' || t.length > 20_000) throw new Error('Pedido recusado: resumo'); clipboard.writeText(t) })
  handle('pasta:parar', () => { pararPasta = true })
  handle('pasta:largar', () => { pasta = null })
  handle('mundos:comum', async (w, livros) => {
    const id = vId(w)
    const r = await dialog.showOpenDialog(win!, { title: 'Onde criar a pasta', buttonLabel: 'Criar aqui', properties: ['openDirectory', 'createDirectory'] })
    if (r.canceled || !r.filePaths[0]) return false
    shell.showItemInFolder(await pastaComum(lib, comp, id, r.filePaths[0], livros === true))
    return true
  })
  handle('jogadores:abrir', (m) => players(vMostra(m)))
  handle('jogadores:fechar', () => jog?.close())
  handle('link:abrir', (u) => shell.openExternal(vUrl(u)))
}

const mini = (world: string, name: string) => join(app.getPath('userData'), 'miniaturas', world, name + '.webp')
const boundsFile = () => join(app.getPath('userData'), 'janela.json')
function createWindow(): void {
  let b: { width: number; height: number; x?: number; y?: number; max?: boolean } = { width: 1360, height: 860 }
  try { b = { ...b, ...JSON.parse(readFileSync(boundsFile(), 'utf8')) } } catch { /* primeira vez */ }
  win = new BrowserWindow({
    width: b.width, height: b.height, minWidth: 420, minHeight: 520, show: false, autoHideMenuBar: true, backgroundColor: '#111416', titleBarStyle: 'hidden', titleBarOverlay: { color: '#0f1214', symbolColor: '#eef0ec', height: BAR }, icon: join(__dirname, '../../build/icon.png'), title: 'Codex Arcano',
    webPreferences: { preload: join(__dirname, '../preload/index.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: false, spellcheck: true, devTools: !app.isPackaged }
  })
  if (b.max) win.maximize()
  win.once('ready-to-show', () => win?.show())
  // Nada abre janela nem leva o aplicativo para outro endereço
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e, url) => { if (!trusted(url)) e.preventDefault() })
  win.webContents.on('will-attach-webview', (e) => e.preventDefault())

  // Antes de fechar, espera a tela gravar o que falta
  let closing = false
  let late: NodeJS.Timeout | undefined
  const answer = (go: boolean) => (ev: Electron.IpcMainEvent) => {
    if (!win || ev.sender !== win.webContents) return
    clearTimeout(late)
    // Há um rascunho sem salvar: a janela fica, e a pessoa decide na tela
    if (go) win.destroy()
    else closing = false
  }
  for (const c of ['tela:gravou', 'tela:ficou']) ipcMain.removeAllListeners(c)
  ipcMain.on('tela:gravou', answer(true))
  ipcMain.on('tela:ficou', answer(false))
  win.on('close', (e) => {
    if (closing || !win) return
    e.preventDefault()
    closing = true
    writeFileSync(boundsFile(), JSON.stringify({ ...win.getNormalBounds(), max: win.isMaximized() }))
    late = setTimeout(() => win?.destroy(), 5000)
    win.webContents.send('app:fechando')
  })
  win.on('closed', () => { win = null; jog?.destroy() })
  if (DEV) void win.loadURL(DEV)
  else void win.loadURL(PAGE)
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => { if (win?.isMinimized()) win.restore(); win?.focus() })
  void app.whenReady().then(() => {
    // A base nasce sozinha no PC de quem usa, na primeira vez que o aplicativo abre
    lib = new Biblioteca(process.env.CODEX_MUNDOS || join(app.getPath('documents'), 'Codex Arcano' + TEST))
    comp = new Compendio(lib)
    session.defaultSession.setPermissionRequestHandler((_w, _p, done) => done(false))
    session.defaultSession.setPermissionCheckHandler(() => false)
    // mundo://<mundo>/<imagem>: só imagens, só de dentro da pasta imagens daquele mundo
    protocol.handle('mundo', async (req) => {
      try {
        const u = new URL(req.url)
        const [world, name] = [vId(u.hostname), vImage(decodeURIComponent(u.pathname.slice(1)))]
        let file = lib.image(world, name)
        if (u.searchParams.has('mini')) {
          const small = mini(world, name)
          // Imagem trocada por fora do aplicativo: a miniatura antiga não vale mais
          if ((await fs.stat(small)).mtimeMs < (await fs.stat(file)).mtimeMs) return new Response(null, { status: 404 })
          file = small
        }
        return await net.fetch(pathToFileURL(file).toString())
      } catch {
        return new Response(null, { status: 404 })
      }
    })
    try { rmSync(updateDir(), { recursive: true, force: true }) } catch { /* o instalador ainda está fechando; sai na próxima */ }
    routes()
    createWindow()
  })
  app.on('window-all-closed', () => app.quit())
}
