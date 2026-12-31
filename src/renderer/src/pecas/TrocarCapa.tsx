import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { capaDe, porCapa, type ComPasta, type Pasta } from '@shared/modelo'
import { useStore } from '../estado'
import { ordem } from './Capas'
import { Foto } from './Foto'
import { Icone } from './Icone'
import { ImageDrop, Modal } from './pecas'
import './capas.css'

/** Escolher a capa de uma pasta: uma imagem de dentro, uma do computador ou a automática. Nada muda até salvar. */
export function TrocarCapa({ kind, p, amostra, onClose }: { kind: ComPasta; p: Pasta; amostra: (capa: ReactNode) => ReactNode; onClose: () => void }) {
  const s = useStore()
  const atual = capaDe(s.world, kind, p.key)
  const [sel, setSel] = useState(atual ?? '')
  // A imagem do computador só entra no mundo ao salvar: cancelar não deixa sobra na pasta
  const [meu, setMeu] = useState<File | null>(null)
  const [url, setUrl] = useState('')
  useEffect(() => { if (!meu) return; const u = URL.createObjectURL(meu); setUrl(u); return () => URL.revokeObjectURL(u) }, [meu])
  const [indo, setIndo] = useState(false)
  const agora = useRef(s)
  agora.current = s
  const de = useMemo(() => { const m = new Map<string, string>(); for (const e of [...p.itens].sort(ordem)) if (e.image && !m.has(e.image)) m.set(e.image, e.name); return m }, [p])
  const foto = (name: string) => <Foto key={name} world={s.world.id} name={name} />
  const minha = url && <img className="face" src={url} alt="" />
  const opcoes: { id: string; nome: string; ver: ReactNode }[] = [
    { id: '', nome: 'Automática', ver: <span className="auto"><Icone n="refazer" /></span> },
    ...(minha ? [{ id: MEU, nome: 'Do computador', ver: minha }] : []),
    ...(atual && !de.has(atual) ? [{ id: atual, nome: 'Capa de agora', ver: foto(atual) }] : []),
    ...[...de].map(([id, nome]) => ({ id, nome, ver: foto(id) }))
  ]
  const grupo = useRef<HTMLDivElement>(null)
  const setas = (e: KeyboardEvent) => {
    const v = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!v) return
    e.preventDefault()
    const i = (opcoes.findIndex((o) => o.id === sel) + v + opcoes.length) % opcoes.length
    setSel(opcoes[i].id)
    ;(grupo.current?.children[i] as HTMLElement).focus()
  }
  const arquivo = async (_: string, f: File) => {
    if (!/^image\//.test(f.type)) s.say('Esse arquivo não é uma imagem.', true)
    else { setMeu(f); setSel(MEU) }
    return undefined
  }
  const salvar = async () => {
    setIndo(true)
    const nova = sel === MEU && meu ? await s.addImage('capa', meu) : sel
    if (nova === undefined) return setIndo(false)
    const w = agora.current.world
    if (nova !== (atual ?? '')) {
      s.setWorld({ ...w, capas: porCapa(w.capas, kind, p.key, nova || undefined) })
      s.say(nova ? `Capa trocada em ${p.nome}` : `${p.nome} voltou para a capa automática`)
    }
    onClose()
  }
  return (
    <Modal title="Trocar capa" wide onClose={onClose}>
      <div className="tc">
        <div className="tc-ve"><div inert>{amostra(sel === MEU ? minha : sel ? foto(sel) : undefined)}</div><small>{sel ? 'Fica assim até você trocar.' : de.size ? 'Usa as imagens do que tem dentro.' : 'Nada aqui dentro tem imagem ainda.'}</small></div>
        <div>
          <p className="rotulo">{de.size ? 'Imagens que já estão aqui' : 'Capa'}</p>
          <div className="tc-op" role="radiogroup" aria-label="Capa" ref={grupo} onKeyDown={setas}>{opcoes.map((o) => <button type="button" key={o.id} role="radio" aria-checked={sel === o.id} tabIndex={sel === o.id ? 0 : -1} data-foco={sel === o.id || undefined} onClick={() => setSel(o.id)}>{o.ver}<span>{o.nome}</span></button>)}</div>
          <ImageDrop name="capa" solta className="tc-sol" guardar={arquivo} onImage={() => {}}><ImageDrop name="capa" className="btn" guardar={arquivo} onImage={() => {}}><Icone n="mais" />Escolher do computador</ImageDrop><small className="mute">Também dá para arrastar uma imagem para cá.</small></ImageDrop>
        </div>
      </div>
      <footer><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" disabled={indo} onClick={() => void salvar()}><Icone n="feito" />Salvar</button></footer>
    </Modal>
  )
}
const MEU = '*meu'
