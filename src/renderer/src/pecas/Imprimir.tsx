import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { slug } from '@shared/modelo'
import { FOLHAS, type Folha } from '@shared/folha'
import { PAPEIS, type Entrega } from '@shared/tempo'
import { Icone } from './Icone'
import { Papel } from './Papel'
import { Modal } from './pecas'
import type { Doc } from './pdf'

const MAX = 20
const texto = (e: unknown) => (e instanceof Error ? e.message.replace(/^Error invoking.*?: (Error: )?/, '') : String(e))

/** A prévia é o próprio PDF que sai da impressão, e não uma imitação: o que aparece aqui é o que vai para o papel. */
export function Imprimir({ e, src, onClose }: { e: Entrega; src?: string; onClose: () => void }) {
  const nome = e.title || PAPEIS[e.paper]
  const [folha, setFolha] = useState<Folha>('A4')
  const [deitada, setDeitada] = useState(false)
  const [doc, setDoc] = useState<Doc>()
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [vez, setVez] = useState(0)
  const papel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let vale = true
    setDoc(undefined); setErro(''); setAviso('')
    const monta = async () => {
      // Letra ou foto que ainda não chegou sairia em branco
      await Promise.all([document.fonts.ready, papel.current?.querySelector('img')?.decode().catch(() => {})])
      if (!vale) return
      const [{ abrir }, data] = await Promise.all([import('./pdf'), window.api.paperPdf(folha, deitada)])
      const d = await abrir(data)
      if (vale) setDoc(d); else void d.loadingTask.destroy()
    }
    monta().catch((x) => { if (vale) setErro(texto(x)) })
    return () => { vale = false }
  }, [folha, deitada, vez])
  useEffect(() => () => { void doc?.loadingTask.destroy() }, [doc])

  const faz = async (f: () => Promise<string>) => {
    setOcupado(true); setAviso('')
    try { setAviso(await f()) } catch (x) { setAviso(texto(x)) } finally { setOcupado(false) }
  }
  const n = doc?.numPages ?? 0
  return <>
    <Modal wide title={`Imprimir: ${nome}`} onClose={onClose}>
      <div className="im-opcoes">
        <label>Papel<select className="input" value={folha} onChange={(x) => setFolha(x.target.value as Folha)}>{Object.entries(FOLHAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <div className="filtros" role="group" aria-label="Posição da folha"><button aria-pressed={!deitada} onClick={() => setDeitada(false)}>Em pé</button><button aria-pressed={deitada} onClick={() => setDeitada(true)}>Deitada</button></div>
        <span className="mute" role="status">{doc ? (n === 1 ? '1 folha' : `${n} folhas`) : erro ? '' : 'Montando a prévia…'}</span>
      </div>
      <div className={'im-folhas' + (deitada ? ' deitada' : '')} tabIndex={0} role="region" aria-label="Prévia da impressão">
        {erro ? <div className="zero"><p>Não deu para montar a prévia. {erro}</p><button className="btn" onClick={() => setVez((v) => v + 1)}>Tentar de novo</button></div>
          : doc ? Array.from({ length: Math.min(n, MAX) }, (_, i) => <Pagina key={i} doc={doc} n={i + 1} de={n} />)
          : <div className="im-folha im-vazia" style={{ aspectRatio: deitada ? '297/210' : '210/297' }} />}
        {n > MAX && <p className="mute">E mais {n - MAX} folhas.</p>}
      </div>
      <footer>
        <span className="mute im-aviso" role="status">{aviso}</span>
        <button className="btn" disabled={!doc || ocupado} onClick={() => void faz(async () => ((await window.api.savePaper((slug(nome) || e.paper).slice(0, 80) + '.pdf')) ? 'PDF salvo.' : ''))}><Icone n="pasta" />Salvar em PDF</button>
        <button className="btn primary" data-foco disabled={!doc || ocupado} onClick={() => void faz(async () => ((await window.api.printPaper(folha, deitada)) ? 'Enviado para a impressora.' : ''))}><Icone n="pergaminho" />Imprimir</button>
      </footer>
    </Modal>
    {createPortal(<div className="imprimir" ref={papel}><Papel e={e} src={src} /></div>, document.body)}
  </>
}

function Pagina({ doc, n, de }: { doc: Doc; n: number; de: number }) {
  const tela = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = tela.current
    if (!canvas) return
    let para = () => {}
    let vale = true
    void doc.getPage(n).then((p) => {
      if (!vale) return
      const um = p.getViewport({ scale: 1 })
      // Pelo menos o dobro do tamanho na tela: linhas finas, como as do bilhete, sumiriam
      const viewport = p.getViewport({ scale: Math.min(2.5, ((canvas.clientWidth || 520) * Math.max(2, devicePixelRatio)) / um.width) })
      canvas.width = Math.round(viewport.width); canvas.height = Math.round(viewport.height)
      const t = p.render({ canvas, viewport })
      para = () => t.cancel()
      return t.promise
    }).catch(() => { /* fechou ou trocou de papel no meio */ })
    return () => { vale = false; para() }
  }, [doc, n])
  return <canvas className="im-folha" ref={tela} role="img" aria-label={`Folha ${n} de ${de}`} />
}
