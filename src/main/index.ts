import { app, BrowserWindow, ipcMain, net, protocol, session, shell, type IpcMainInvokeEvent } from 'electron'
import { existsSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { pathToFileURL } from 'url'
import { Biblioteca } from './biblioteca'
import { imageExt, vEntity, vId, vImage, vKind, vUrl, vWorld, vWorldNew } from '@shared/validar'

// Sem servidor e sem porta aberta: a tela só fala com o sistema por estes canais, dentro deste processo.
protocol.registerSchemesAsPrivileged([{ scheme: 'mundo', privileges: { standard: true, secure: true } }])

const DEV = !app.isPackaged ? process.env.ELECTRON_RENDERER_URL : undefined
const PAGE = pathToFileURL(join(__dirname, '../renderer/index.html')).toString()
/** Quem mexe no código usa outra pasta e outro perfil, para nunca estragar os mundos de verdade */
const TEST = app.isPackaged ? '' : ' (dev)'
if (TEST && !app.commandLine.hasSwitch('user-data-dir')) app.setPath('userData', app.getPath('userData') + TEST)
const MAX_IMAGE = 60 * 1024 * 1024
let win: BrowserWindow | null = null
let lib: Biblioteca

/** Só a nossa página, na janela principal, pode pedir alguma coisa */
const trusted = (url: string) => (DEV ? new URL(url).origin === new URL(DEV).origin : url.split(/[?#]/)[0] === PAGE)
function handle(channel: string, run: (...args: unknown[]) => unknown): void {
  ipcMain.handle(channel, (e: IpcMainInvokeEvent, ...args: unknown[]) => {
    if (e.sender !== win?.webContents || e.senderFrame !== win.webContents.mainFrame || !trusted(e.senderFrame.url)) throw new Error('Pedido recusado')
    return run(...args)
  })
}

function routes(): void {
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
  handle('link:abrir', (u) => shell.openExternal(vUrl(u)))
}

const boundsFile = () => join(app.getPath('userData'), 'janela.json')
function createWindow(): void {
  let b: { width: number; height: number; x?: number; y?: number; max?: boolean } = { width: 1360, height: 860 }
  try { b = { ...b, ...JSON.parse(readFileSync(boundsFile(), 'utf8')) } } catch { /* primeira vez */ }
  win = new BrowserWindow({
    width: b.width, height: b.height, minWidth: 420, minHeight: 520, show: false, autoHideMenuBar: true, backgroundColor: '#111416', icon: join(__dirname, '../../build/icon.png'), title: 'Centralizador de Mundos',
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
  win.on('close', (e) => {
    if (closing || !win) return
    e.preventDefault()
    closing = true
    writeFileSync(boundsFile(), JSON.stringify({ ...win.getNormalBounds(), max: win.isMaximized() }))
    const end = () => win?.destroy()
    ipcMain.once('tela:gravou', (ev) => { if (ev.sender === win?.webContents) end() })
    win.webContents.send('app:fechando')
    setTimeout(end, 5000)
  })
  win.on('closed', () => (win = null))
  if (DEV) void win.loadURL(DEV)
  else void win.loadURL(PAGE)
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => { if (win?.isMinimized()) win.restore(); win?.focus() })
  void app.whenReady().then(() => {
    // A base nasce sozinha no PC de quem usa, na primeira vez que o aplicativo abre
    lib = new Biblioteca(process.env.CM_MUNDOS || join(app.getPath('documents'), 'Centralizador de Mundos' + TEST))
    session.defaultSession.setPermissionRequestHandler((_w, _p, done) => done(false))
    session.defaultSession.setPermissionCheckHandler(() => false)
    // mundo://<mundo>/<imagem>: só imagens, só de dentro da pasta imagens daquele mundo
    protocol.handle('mundo', async (req) => {
      try {
        const u = new URL(req.url)
        return await net.fetch(pathToFileURL(lib.image(vId(u.hostname), vImage(decodeURIComponent(u.pathname.slice(1))))).toString())
      } catch {
        return new Response(null, { status: 404 })
      }
    })
    routes()
    createWindow()
  })
  app.on('window-all-closed', () => app.quit())
}
