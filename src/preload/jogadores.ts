import { contextBridge, ipcRenderer } from 'electron'
import type { Mostra } from '../shared/mostrar'

// A tela dos jogadores só recebe. Não consegue ler nem pedir nada do mundo.
const mesa = { onShow: (cb: (m: Mostra) => void) => { ipcRenderer.on('jogadores:mostrar', (_, m: Mostra) => cb(m)); ipcRenderer.send('jogadores:pronta') } }
export type MesaApi = typeof mesa
contextBridge.exposeInMainWorld('mesa', mesa)
