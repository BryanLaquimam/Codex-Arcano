import { useMemo, useState } from 'react'
import { fold, pastaDoMapa, pastasDeMapas, type PastaDeMapas } from '@shared/modelo'
import { useStore } from '../estado'
import { Icone } from './Icone'
import { Face, Modal, search } from './pecas'

const NOVA = '*nova'
const mapas = (n: number) => (n === 1 ? '1 mapa' : `${n} mapas`)

/** Marcar vários mapas e mandar todos para uma pasta, que pode nascer aqui */
export function MoverMapas({ de, onClose }: { de?: string; onClose: () => void }) {
  const s = useStore()
  const pastas = useMemo(() => pastasDeMapas(s.ents), [s.ents])
  const [para, setPara] = useState(NOVA)
  const [nome, setNome] = useState('')
  const [ver, setVer] = useState(de ?? '*')
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(new Set<string>())
  const lista = useMemo(() => search(pastas.filter((p) => ver === '*' || p.key === ver).flatMap((p) => p.itens), q), [pastas, ver, q])
  const destino = para === NOVA ? nome.trim() : para === '' ? '' : pastas.find((p) => p.key === para)?.nome ?? ''
  const pode = sel.size > 0 && (para !== NOVA || !!destino)
  const marca = (ids: string[], on: boolean) => { const n = new Set(sel); for (const i of ids) if (on) n.add(i); else n.delete(i); setSel(n) }
  const move = () => {
    for (const id of sel) s.change(id, { pasta: destino })
    s.say(destino ? `${mapas(sel.size)} em ${destino}` : `${mapas(sel.size)} sem pasta`)
    onClose()
  }
  return (
    <Modal title="Organizar em pastas" wide onClose={onClose}>
      <div className="duo destino">
        <label>Colocar em<select className="input" value={para} onChange={(e) => setPara(e.target.value)}><option value={NOVA}>Uma pasta nova</option>{pastas.filter((p) => p.key).map((p) => <option key={p.key} value={p.key}>{p.nome}</option>)}<option value="">Sem pasta</option></select></label>
        {para === NOVA && <label>Nome da pasta<input className="input" value={nome} maxLength={60} placeholder="Batalha, viagem, cidades…" onChange={(e) => setNome(e.target.value)} /></label>}
      </div>
      <div className="duo destino">
        <label>Mostrar mapas de<select className="input" value={ver} onChange={(e) => setVer(e.target.value)}><option value="*">Todas as pastas</option>{pastas.map((p) => <option key={p.key} value={p.key}>{p.nome}</option>)}</select></label>
        <label>Procurar<input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      </div>
      {!lista.length ? <p className="mute">Nenhum mapa aqui.</p> : <div className="arvore"><div>
        <label className="check"><input type="checkbox" checked={lista.every((e) => sel.has(e.id))} onChange={(e) => marca(lista.map((x) => x.id), e.target.checked)} /> <b>Marcar todos</b></label>
        <ul>{lista.map((e) => <li key={e.id}><label className="check"><input type="checkbox" checked={sel.has(e.id)} onChange={(x) => marca([e.id], x.target.checked)} /> <Face e={e} /> {e.name}</label><small className="mute">{pastaDoMapa(e) || 'Sem pasta'}</small></li>)}</ul>
      </div></div>}
      <footer><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" disabled={!pode} onClick={move}><Icone n="feito" />{sel.size ? `Mover ${mapas(sel.size)}` : 'Mover'}</button></footer>
    </Modal>
  )
}

export function RenomearPasta({ p, onClose, onDone }: { p: PastaDeMapas; onClose: () => void; onDone: (key: string) => void }) {
  const s = useStore()
  const [nome, setNome] = useState(p.nome)
  const novo = nome.trim()
  const outra = fold(novo) !== p.key && pastasDeMapas(s.ents).find((x) => x.key && x.key === fold(novo))
  const save = () => { for (const e of p.itens) s.change(e.id, { pasta: outra ? outra.nome : novo }); onDone(fold(novo)) }
  return (
    <Modal title="Renomear pasta" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (novo) save() }}>
        <label>Nome da pasta<input className="input" value={nome} maxLength={60} onChange={(e) => setNome(e.target.value)} /></label>
        {outra && <p className="mute">{outra.nome} já existe. Os mapas das duas vão ficar juntos.</p>}
        <footer><button type="button" className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" disabled={!novo}><Icone n="feito" />{outra ? 'Juntar' : 'Salvar'}</button></footer>
      </form>
    </Modal>
  )
}
