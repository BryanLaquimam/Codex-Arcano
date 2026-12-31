import { contextBridge, ipcRenderer } from 'electron'
import type { Acervo, Categoria, Ficha, Livro } from '../shared/compendio'
import type { SrdId, SrdKind } from '../shared/importar'
import type { Mostra } from '../shared/mostrar'
import type { Paginas } from '../shared/livro'
import type { Achado, Andamento, Decisao } from '../shared/pasta'
import type { Folha } from '../shared/folha'
import type { Entity, Kind, World } from '../shared/modelo'

type Ligacao = { ligada: boolean; porta?: number; pareados: number; codigo?: string; vence?: number }
type Soma = { added: number; repeated: number }

const call = <T>(c: string, ...a: unknown[]): Promise<T> => ipcRenderer.invoke(c, ...a)
const api = {
  worlds: () => call<{ worlds: World[]; problems: string[] }>('mundos:listar'),
  createWorld: (w: Omit<World, 'id' | 'created'>) => call<World>('mundos:criar', w),
  saveWorld: (w: World) => call<void>('mundos:salvar', w),
  openWorld: (id: string) => call<{ entities: Entity[]; problems: string[] }>('mundos:abrir', id),
  trashWorld: (id: string) => call<void>('mundos:lixeira', id),
  showFolder: (id: string) => call<void>('mundos:pasta', id),
  save: (world: string, e: Entity, from?: Kind) => call<void>('item:salvar', world, e, from),
  trash: (world: string, kind: Kind, id: string) => call<void>('item:lixeira', world, kind, id),
  addImage: (world: string, name: string, data: Uint8Array) => call<string>('imagem:guardar', world, name, data),
  readImage: (world: string, name: string) => call<Uint8Array<ArrayBuffer>>('imagem:ler', world, name),
  saveThumb: (world: string, name: string, data: Uint8Array) => call<void>('imagem:mini', world, name, data),
  openCompendium: (w: string) => call<{ acervo: Acervo; fichas: Ficha[]; problems: string[] }>('compendio:abrir', w),
  setCats: (w: string, c: Categoria[]) => call<void>('compendio:categorias', w, c),
  saveFicha: (w: string, f: Ficha, from?: string) => call<Ficha>('ficha:salvar', w, f, from),
  dropFichas: (w: string, cat: string, ids: string[]) => call<void>('ficha:tirar', w, cat, ids),
  addFichas: (w: string, l: Ficha[]) => call<Soma>('ficha:varias', w, l),
  import5etools: (w: string, texts: string[]) => call<Soma & { missing: number; ignored: string[] }>('compendio:5etools', w, texts),
  importSrd: (w: string, id: SrdId, kinds: SrdKind[]) => call<Soma>('compendio:srd', w, id, kinds),
  copyCompendium: (w: string, other: string) => call<Soma>('compendio:copiar', w, other),
  addBook: (w: string, name: string, data: Uint8Array, pages: Paginas, count: number) => call<Livro>('livro:guardar', w, name, data, pages, count),
  readBook: (w: string, id: string) => call<Uint8Array<ArrayBuffer>>('livro:ler', w, id),
  bookText: (w: string, id: string) => call<Paginas>('livro:texto', w, id),
  setBook: (w: string, b: Livro) => call<void>('livro:mudar', w, b),
  dropBook: (w: string, id: string) => call<void>('livro:tirar', w, id),
  pdfData: (kind: string, name: string) => call<Uint8Array<ArrayBuffer>>('pdf:dado', kind, name),
  /** Devolvem false quando a pessoa desiste de escolher o lugar */
  saveText: (name: string, text: string) => call<boolean>('arquivo:texto', name, text),
  /** O papel que está para imprimir, já em PDF, do jeito que sai na folha */
  paperPdf: (f: Folha, deitada: boolean) => call<Uint8Array<ArrayBuffer>>('papel:pdf', f, deitada),
  /** Guarda o último PDF montado */
  savePaper: (name: string) => call<boolean>('papel:salvar', name),
  /** Abre a janela de impressão do sistema */
  printPaper: (f: Folha, deitada: boolean) => call<boolean>('papel:imprimir', f, deitada),
  /** Mapas escolhidos, com as imagens, num arquivo que o módulo do Foundry abre */
  saveMaps: (w: string, ids: string[]) => call<boolean>('mapas:arquivo', w, ids),
  /** Conexão com o Foundry deste computador. Desligada até a pessoa ligar. */
  connection: () => call<Ligacao>('conexao:estado'),
  setConnection: (on: boolean) => call<Ligacao>('conexao:ligar', on),
  newCode: () => call<Ligacao>('conexao:codigo'),
  forgetConnections: () => call<Ligacao>('conexao:esquecer'),
  onConnection: (cb: (e: Ligacao) => void) => { const f = (_: unknown, e: Ligacao) => cb(e); ipcRenderer.on('conexao:mudou', f); return () => { ipcRenderer.off('conexao:mudou', f) } },
  /** O Foundry pediu algo: a tela grava o que falta e responde com o mundo aberto */
  onFoundry: (cb: (o: 'mapas' | 'extras') => Promise<{ mundo: string; texto?: string; imagens?: string[] }>) => { const f = (_: unknown, id: number, o: 'mapas' | 'extras') => void cb(o).then((v) => ipcRenderer.send('conexao:resposta', id, v), () => ipcRenderer.send('conexao:resposta', id, null)); ipcRenderer.on('conexao:pedido', f); return () => { ipcRenderer.off('conexao:pedido', f) } },
  saveWorldFile: (w: string, o: { jogadores?: string[]; livros?: boolean }) => call<boolean>('mundos:arquivo', w, o),
  /** Pasta com textos e imagens comuns, para abrir em qualquer programa */
  savePlain: (w: string, livros: boolean) => call<boolean>('mundos:comum', w, livros),
  bringWorld: () => call<World | null>('mundos:trazer'),
  /** A pasta escolhida fica guardada do outro lado; daqui só saem números da lista */
  pickFolder: () => call<{ nome: string; achados: Achado[]; bytes: number } | null>('pasta:escolher'),
  folderImage: (i: number) => call<Uint8Array<ArrayBuffer>>('pasta:ver', i),
  folderBook: (i: number) => call<Uint8Array<ArrayBuffer>>('pasta:livro', i),
  bringFolder: (l: Decisao[], to: { id: string } | { novo: Omit<World, 'id' | 'created'> }) => call<{ world: World; count: number; faltou: string[] }>('pasta:trazer', l, to),
  copySummary: (t: string) => call<void>('pasta:resumo', t),
  stopFolder: () => call<void>('pasta:parar'),
  onFolder: (cb: (a: Andamento) => void) => { const f = (_: unknown, a: Andamento) => cb(a); ipcRenderer.on('pasta:andamento', f); return () => { ipcRenderer.off('pasta:andamento', f) } },
  dropFolder: () => call<void>('pasta:largar'),
  showPlayers: (m: Mostra) => call<void>('jogadores:abrir', m),
  closePlayers: () => call<void>('jogadores:fechar'),
  onPlayers: (cb: (open: boolean) => void) => { ipcRenderer.on('jogadores:aberta', (_, on: boolean) => cb(on)) },
  openUrl: (url: string) => call<void>('link:abrir', url),
  windowColors: (color: string, symbols: string) => call<void>('janela:cor', color, symbols),
  /** 1 é o tamanho normal */
  textSize: (n: number) => call<void>('janela:letra', n),
  version: () => call<string>('app:versao'),
  findUpdate: () => call<{ version: string; size: number } | null>('atualizacao:procurar'),
  installUpdate: () => call<void>('atualizacao:instalar'),
  onUpdate: (cb: (percent: number) => void) => { const f = (_: unknown, p: number) => cb(p); ipcRenderer.on('atualizacao:andamento', f); return () => { ipcRenderer.off('atualizacao:andamento', f) } },
  /** A tela decide: grava e chama close(), ou devolve falso para ficar aberta (rascunho sem salvar) */
  onClosing: (cb: () => Promise<false>) => { ipcRenderer.on('app:fechando', () => void cb().then(() => ipcRenderer.send('tela:ficou'), () => ipcRenderer.send('tela:gravou'))) },
  close: () => ipcRenderer.send('tela:gravou')
}
export type Api = typeof api
contextBridge.exposeInMainWorld('api', api)
