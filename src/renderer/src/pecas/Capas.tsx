import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { type ComPasta, type Entity, type Pasta } from '@shared/modelo'
import { quantos } from './Organizar'
import { Face } from './pecas'
import './capas.css'

export const ordem = (a: Entity, b: Entity) => Number(!!b.image) - Number(!!a.image) || a.name.localeCompare(b.name, 'pt-BR')

/** Pasta fechada. A capa escolhida (`capa`) entra no lugar do leque. Com cadeado, o primeiro clique só avisa e nada de dentro aparece na capa. */
export function CapaDePasta({ kind, p, capa: escolhida, trancada, fechando, onOpen }: { kind: ComPasta; p: Pasta; capa?: ReactNode; trancada?: boolean; fechando: boolean; onOpen: (r: DOMRect) => void }) {
  const capa = useMemo(() => [...p.itens].sort(ordem).slice(0, 3), [p])
  const [quase, setQuase] = useState(false)
  useEffect(() => { if (!quase) return; const t = window.setTimeout(() => setQuase(false), 5000); return () => window.clearTimeout(t) }, [quase])
  return (
    <button className={'pasta' + (p.key ? '' : ' solta') + (fechando ? ' fechando' : '') + (trancada ? ' trancada' : escolhida ? ' escolhida' : '')} data-pasta={p.key} data-quase={quase || undefined} onBlur={() => setQuase(false)}
      onClick={(e) => { if (trancada && !quase) setQuase(true); else onOpen(e.currentTarget.getBoundingClientRect()) }}>
      <span className="miolo" aria-hidden>{(!trancada && escolhida) || capa.map((e) => (kind === 'nota' && (trancada || !e.image) ? <span key={e.id} className="face papelzinho" /> : <Face key={e.id} e={e} />))}</span>
      <span className="frente"><b>{p.nome}</b><small aria-live={trancada ? 'polite' : undefined}>{!trancada ? quantos(kind, p.itens.length) : quase ? 'Clique de novo para destrancar' : `Trancada · ${quantos(kind, p.itens.length)}`}</small>{trancada && <Cadeado />}</span>
    </button>
  )
}
const Cadeado = () => <svg className="cadeado" viewBox="0 0 24 24" aria-hidden><path className="alca" d="M7.500 12V7.500a4.500 4.500 0 0 1 9 0V12" /><rect x="4.500" y="11" width="15" height="11" rx="2" /><path className="furo" d="M12 15v3.200" /></svg>

/** Cada clima tem sempre a mesma cor e o mesmo desenho de capa, tirados do nome */
const jeito = (key: string) => { let h = 2166136261; for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; h ^= h >>> 15; return { h: (h >>> 4) % 360, d: h & 3 } }
/** Sem capa escolhida nem música com imagem, fica o desenho */
export function Disco({ p, capa }: { p: Pasta; capa?: ReactNode }) {
  const { h, d } = jeito(p.key)
  const e = capa ? undefined : p.itens.find((x) => x.image)
  const foto = capa || (e && <Face e={e} />)
  return (
    <span className={'d-peca' + (p.key ? '' : ' solta') + (foto ? ' comfoto' : '')} style={{ '--h': h } as CSSProperties} data-desenho={d}>
      <span className="d-vinil" aria-hidden><span className="d-sulcos" /></span>
      <span className="d-capa">{foto}<b>{p.nome}</b><small>{quantos('musica', p.itens.length)}</small></span>
    </span>
  )
}
export function CapaDeDisco({ p, capa, fechando, onOpen }: { p: Pasta; capa?: ReactNode; fechando: boolean; onOpen: (r: DOMRect) => void }) {
  return <button className={'disco' + (fechando ? ' fechando' : '')} data-pasta={p.key} onClick={(e) => onOpen(e.currentTarget.firstElementChild!.getBoundingClientRect())}><Disco p={p} capa={capa} /></button>
}
