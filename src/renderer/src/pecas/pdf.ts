import * as pdfjs from 'pdfjs-dist'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { linhas, type Paginas } from '@shared/livro'

pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
const base = new URL('./pdf/', document.baseURI).toString()
/** As tabelas de letras vêm pelo canal do sistema: a tela não lê arquivos sozinha */
class Dados { fetch({ kind, filename }: { kind: string; filename: string }) { return window.api.pdfData(kind, filename) } }
export type Doc = PDFDocumentProxy
export const abrir = (data: Uint8Array<ArrayBuffer>): Promise<Doc> => pdfjs.getDocument({ data, useWasm: false, useWorkerFetch: false, BinaryDataFactory: Dados, cMapUrl: base + 'cmaps/', standardFontDataUrl: base + 'standard_fonts/', wasmUrl: base + 'wasm/', enableXfa: false }).promise.catch((e: Error) => { throw new Error(e.name === 'PasswordException' ? 'Esse PDF tem senha. Tire a senha antes de trazer.' : 'Não consegui abrir esse PDF') })
export const { TextLayer } = pdfjs

export async function lerTudo(data: Uint8Array<ArrayBuffer>, step: (n: number, all: number) => void): Promise<{ pages: Paginas; count: number }> {
  const doc = await abrir(data)
  try {
    const pages: Paginas = []
    for (let n = 1; n <= doc.numPages; n++) {
      if (n % 5 === 1) step(n, doc.numPages)
      const p = await doc.getPage(n)
      const t = await p.getTextContent()
      pages.push(linhas(t.items.filter((i) => 'str' in i), (id) => id.replace(/^g_d\d+_/, '')))
      p.cleanup()
    }
    return { pages, count: doc.numPages }
  } finally { void doc.loadingTask.destroy() }
}
