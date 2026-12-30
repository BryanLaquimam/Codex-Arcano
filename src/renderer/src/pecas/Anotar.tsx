import { useState } from 'react'
import { useStore } from '../estado'
import { Icone } from './Icone'
import { Modal } from './pecas'

/** Anotação rápida: escreve, aperta Enter e volta ao jogo */
export function Anotar({ onClose }: { onClose: () => void }) {
  const s = useStore()
  const [t, setT] = useState('')
  const all = s.ents.filter((e) => e.kind === 'sessao' && e.id !== s.draft).sort((a, b) => (b.number ?? 0) - (a.number ?? 0))
  const here = s.route.id && all.find((e) => e.id === s.route.id)
  const [to, setTo] = useState((here || all.find((e) => e.play?.since) || all.filter((e) => !e.done).at(-1) || all[0])?.id ?? '')
  const save = () => {
    const text = t.trim()
    if (!text) return
    if (to) s.change(to, (e) => ({ log: [...(e.log ?? []), { at: Date.now(), text, ...(e.play?.scene ? { scene: e.play.scene } : {}) }] }))
    else { const n = s.ents.find((e) => e.kind === 'nota' && e.name === 'Anotações rápidas'); if (n) s.change(n.id, { body: n.body.trimEnd() + '\n- ' + text }); else s.create('nota', 'Anotações rápidas', { body: '- ' + text }) }
    s.say('Anotado')
    onClose()
  }
  return <Modal title="Anotar" onClose={onClose}><textarea className="input" autoFocus rows={3} aria-label="Anotação" placeholder="O que acabou de acontecer?" value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); save() } }} /><footer>{all.length > 0 && <select className="input" aria-label="Guardar em" value={to} onChange={(e) => setTo(e.target.value)}>{all.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select>}<button className="btn primary" disabled={!t.trim()} onClick={save}><Icone n="feito" />Guardar</button></footer></Modal>
}
