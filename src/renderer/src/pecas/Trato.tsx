import { itensDe, NEUTRO, TRATOS } from '@shared/mesa'
import type { Entity, Gancho } from '@shared/modelo'
import { useStore } from '../estado'
import { Icone } from './Icone'
import { Area, Face } from './pecas'

/** Como alguém vê o grupo todo e, se for diferente, cada personagem */
export function Trato({ e, onMuda }: { e: Entity; onMuda: (pj: string | undefined, n: number | undefined) => void }) {
  const { pjs } = useStore()
  const grupo = e.trato?.grupo ?? NEUTRO
  return <>
    <div className="mm-esc" role="group" aria-label={`Como ${e.name} vê o grupo`}>{TRATOS.map((t, i) => <button key={t} aria-pressed={i === grupo} onClick={() => i !== grupo && onMuda(undefined, i)}>{t}</button>)}</div>
    {pjs.length > 0 && <details className="mm-cada" open={!!e.trato?.pj}><summary>Com cada personagem</summary>{pjs.map((p) => <label key={p.id}><Face e={p} /><span>{p.name}</span><EscolheTrato quem={e} pj={p} onMuda={onMuda} /></label>)}</details>}
  </>
}
export function EscolheTrato({ quem, pj, onMuda }: { quem: Entity; pj: Entity; onMuda: (pj: string, n: number | undefined) => void }) {
  return <select className="input" aria-label={`Como ${quem.name} vê ${pj.name}`} value={quem.trato?.pj?.[pj.id] ?? ''} onChange={(x) => onMuda(pj.id, x.target.value === '' ? undefined : Number(x.target.value))}><option value="">Como o grupo</option>{TRATOS.map((t, i) => <option key={t} value={i}>{t}</option>)}</select>
}
/** As pontas da história de um personagem de jogador */
export function Ganchos({ e, onUsa }: { e: Entity; onUsa?: (i: number, usado: boolean) => void }) {
  const s = useStore()
  const l = e.hooks ?? []
  const put = (h: Gancho[]) => s.change(e.id, { hooks: h.length ? h : undefined })
  const troca = (i: number, p: Partial<Gancho>) => put(l.map((h, k) => (k === i ? { ...h, ...p } : h)))
  return <div className="mm-gan">
    {l.map((h, i) => <div className={h.done ? 'mm-usado' : ''} key={i}><input type="checkbox" aria-label="Já usei" title="Já usei" checked={!!h.done} onChange={(x) => (onUsa ? onUsa(i, x.target.checked) : troca(i, { done: x.target.checked || undefined }))} /><Area label="Gancho" hint="Uma ponta da história para puxar em cena" value={h.text} onChange={(text) => troca(i, { text })} /><select className="input" aria-label="Quem pode puxar" value={h.com ?? ''} onChange={(x) => troca(i, { com: x.target.value || undefined })}><option value="">Qualquer um puxa</option>{s.ents.filter((x) => x.kind === 'personagem' && !x.pj).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select><button className="x" aria-label="Tirar gancho" onClick={() => put(l.filter((_, k) => k !== i))}><Icone n="fechar" /></button></div>)}
    <button className="btn small" onClick={() => put([...l, { text: '' }])}><Icone n="mais" />Gancho</button>
  </div>
}
export function Itens({ e }: { e: Entity }) {
  const s = useStore()
  const l = itensDe(s.ents, e.id)
  return l.length ? <ul className="mm-itens">{l.map((x, i) => <li key={i}>{x.text} <button className="link" onClick={() => s.open(x.sessao.id)}>{x.sessao.name}</button></li>)}</ul> : null
}
