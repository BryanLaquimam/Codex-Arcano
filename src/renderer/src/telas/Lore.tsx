import { useMemo, useState } from 'react'
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY } from 'd3-force'
import type { Entity } from '@shared/modelo'
import { img, useStore } from '../estado'
import { Relance } from './Mesa'
import { brief } from './Lista'

interface P { id: string; x: number; y: number; r: number; e: Entity }
/** Mapa da Lore: histórias e PJs ligados pelo motivo. A posição é sempre a mesma para as mesmas ligações. */
export function Lore() {
  const s = useStore()
  const [places, setPlaces] = useState(false)
  const [table, setTable] = useState(false)
  const [sel, setSel] = useState<string>()
  const [hov, setHov] = useState<string>()
  const shape = s.ents.map((e) => (e.kind === 'nota' ? '' : e.id + e.kind + !!e.pj + e.links.map((l) => l.to + (l.who === 'mesa')).join())).join('|')
  const { pts, links, box } = useMemo(() => {
    const seen = (e: Entity) => !table || e.pj || e.facts.some((f) => f.who === 'mesa')
    const nodes = s.ents.filter((e) => (e.kind === 'historia' || (e.kind === 'personagem' && e.pj) || (places && e.kind === 'lugar' && e.links.length > 0)) && seen(e))
    const pts: P[] = nodes.map((e, i) => { const a = i * 2.4; return { id: e.id, e, r: e.pj ? 38 : 26, x: Math.cos(a) * 30 * Math.sqrt(i) * 1.6, y: Math.sin(a) * 30 * Math.sqrt(i) } })
    const at = new Map(pts.map((p) => [p.id, p]))
    const pairs = new Map<string, { a: P; b: P; why: string[] }>()
    for (const p of pts) for (const l of p.e.links) { const q = at.get(l.to); if (!q || (table && l.who !== 'mesa')) continue; const k = [p.id, q.id].sort().join(' '); const o = pairs.get(k) ?? { a: p, b: q, why: [] }; if (l.why) o.why.push(l.why); pairs.set(k, o) }
    const links = [...pairs.values()]
    forceSimulation(pts).force('l', forceLink(links.map((l) => ({ source: l.a.id, target: l.b.id }))).id((n) => (n as P).id).distance(190).strength(0.25)).force('c', forceManyBody().strength(-1100)).force('x', forceX(0).strength(0.05)).force('y', forceY(0).strength(0.11)).force('k', forceCollide<P>((n) => n.r + 50)).stop().tick(320)
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y)
    const box = pts.length ? [Math.min(...xs) - 110, Math.min(...ys) - 70, Math.max(...xs) - Math.min(...xs) + 220, Math.max(...ys) - Math.min(...ys) + 150] : [0, 0, 100, 100]
    return { pts, links, box }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shape, places, table])
  const f = hov ?? sel
  const near = new Set(f ? links.flatMap((l) => (l.a.id === f ? [l.b.id] : l.b.id === f ? [l.a.id] : [])) : [])
  const h = s.get(f)
  const person = s.get(sel)
  const words = (n: string) => n.split(' ').reduce<string[]>((o, w) => { if (o.length && (o[o.length - 1] + ' ' + w).length <= 17) o[o.length - 1] += ' ' + w; else o.push(w); return o }, [])
  return (
    <section className={'lore' + (person ? ' com' : '')}>
      <header className="topo"><h1>Mapa da lore</h1><label className="check"><input type="checkbox" checked={table} onChange={(e) => setTable(e.target.checked)} /> Só o que a mesa sabe</label><label className="check"><input type="checkbox" checked={places} onChange={(e) => setPlaces(e.target.checked)} /> Mostrar lugares</label></header>
      {!pts.length ? <div className="zero"><p>Crie histórias e personagens dos jogadores, ligue uns aos outros, e o mapa se desenha aqui.</p></div> : (
        <div className="ceu">
          <svg viewBox={box.join(' ')} role="group" aria-label="Histórias e personagens ligados">
            <defs>{pts.map((p) => <clipPath id={'k-' + p.id} key={p.id}><circle r={p.r} /></clipPath>)}</defs>
            {links.map((l) => { const on = f && (l.a.id === f || l.b.id === f); return <line key={l.a.id + l.b.id} className={f ? (on ? 'on' : 'off') : ''} x1={l.a.x} y1={l.a.y} x2={l.b.x} y2={l.b.y} /> })}
            {pts.map((p) => (
              <g key={p.id} transform={`translate(${p.x} ${p.y})`} className={`no ${p.e.pj ? 'pj' : p.e.kind}${f && f !== p.id && !near.has(p.id) ? ' off' : ''}${sel === p.id ? ' on' : ''}`} role="button" tabIndex={0} aria-label={p.e.name} onPointerEnter={() => setHov(p.id)} onPointerLeave={() => setHov(undefined)} onClick={() => setSel(sel === p.id ? undefined : p.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(p.id) } }}>
                <circle r={p.r + 3} />{p.e.image && <image href={img(s.world.id, p.e.image) + '?mini'} onError={(x) => { const cheia = img(s.world.id, p.e.image!); if (x.currentTarget.getAttribute('href') !== cheia) x.currentTarget.setAttribute('href', cheia) }} x={-p.r} y={-p.r} width={p.r * 2} height={p.r * 2} preserveAspectRatio="xMidYMin slice" clipPath={`url(#k-${p.id})`} />}
                {p.e.pj && !p.e.image && <text className="inicial" y={9}>{p.e.name.slice(0, 1)}</text>}
                <text y={p.r + 20}>{words(p.e.name).map((w, i) => <tspan key={i} x={0} dy={i ? 16 : 0}>{w}</tspan>)}</text>
              </g>
            ))}
          </svg>
          {h && <div className="legenda"><b>{h.name}</b><p>{h.fields.find((x) => x.label === 'Resumo')?.value ?? brief(h)}</p><ul>{links.filter((l) => l.a.id === h.id || l.b.id === h.id).slice(0, 7).map((l) => <li key={l.a.id + l.b.id}><b>{(l.a.id === h.id ? l.b : l.a).e.name}</b> {l.why.join(' ')}</li>)}</ul></div>}
        </div>
      )}
      {person && <Relance key={person.id} e={person} onClose={() => setSel(undefined)} />}
    </section>
  )
}
