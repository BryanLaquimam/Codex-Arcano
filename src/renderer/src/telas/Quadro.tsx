import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as PE } from 'react'
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY } from 'd3-force'
import { LACOS, type Entity, type Laco, type Link } from '@shared/modelo'
import { img, useStore } from '../estado'
import { Icone } from '../pecas/Icone'
import { Area, Face, Pick, WhoKnows } from '../pecas/pecas'

type Pt = [number, number]
interface Fio { a: string; b: string; own: string; i: number; l: Link }
const GENTE = ['personagem', 'faccao'] as const
const R = 34
/** Pessoas e facções ligadas por laços. Cada um fica onde a pessoa deixou. */
export function Quadro() {
  const s = useStore()
  const [table, setTable] = useState(false)
  const [alone, setAlone] = useState(false)
  const [off, setOff] = useState<string[]>([])
  const [sel, setSel] = useState<string>()
  const [hov, setHov] = useState<string>()
  const people = useMemo(() => s.ents.filter((e) => (GENTE as readonly string[]).includes(e.kind)), [s.ents])
  const { all, nodes } = useMemo(() => {
    const is = new Set(people.map((e) => e.id))
    const all: Fio[] = people.flatMap((e) => e.links.flatMap((l, i) => (is.has(l.to) && (!table || l.who === 'mesa') ? [{ a: e.id, b: l.to, own: e.id, i, l }] : [])))
    const linked = new Set(all.flatMap((f) => [f.a, f.b]))
    return { all, nodes: people.filter((e) => linked.has(e.id) || (alone && !table) || e.id === sel) }
  }, [people, table, alone, sel])
  const fios = all.filter((f) => !off.includes(f.l.tipo ?? ''))
  // Quem ainda não tem lugar no quadro é encaixado perto de quem conhece; os outros não se mexem
  const board = s.world.board
  const key = nodes.map((e) => e.id + (board?.[e.id] ? 1 : 0)).join()
  const base = useMemo(() => {
    const pts = nodes.map((e, k) => { const p = board?.[e.id]; const t = k * 2.4; return { id: e.id, x: p?.[0] ?? Math.cos(t) * 70 * Math.sqrt(k + 1), y: p?.[1] ?? Math.sin(t) * 55 * Math.sqrt(k + 1), fx: p?.[0], fy: p?.[1] } })
    if (pts.some((p) => p.fx === undefined)) forceSimulation(pts).force('l', forceLink(all.map((f) => ({ source: f.a, target: f.b }))).id((n) => (n as { id: string }).id).distance(170).strength(0.3)).force('c', forceManyBody().strength(-900)).force('x', forceX(0).strength(0.05)).force('y', forceY(0).strength(0.09)).force('k', forceCollide(R + 34)).stop().tick(260)
    return Object.fromEntries(pts.map((p) => [p.id, [Math.round(p.x), Math.round(p.y)] as Pt]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const [move, setMove] = useState<{ id: string; p: Pt }>()
  const at = useCallback((id: string): Pt => (move?.id === id ? move.p : base[id] ?? [0, 0]), [move, base])
  const fit = useCallback((): [number, number, number, number] => { const v = Object.values(base); if (!v.length) return [-300, -200, 600, 400]; const [x, y] = [v.map((p) => p[0]), v.map((p) => p[1])]; const [x0, y0] = [Math.min(...x) - 90, Math.min(...y) - 70]; return [x0, y0, Math.max(...x) - x0 + 90, Math.max(...y) - y0 + 90] }, [base])
  const [box, setBox] = useState(fit)
  const first = useRef(true)
  useEffect(() => { if (first.current) { first.current = false; setBox(fit()) } }, [fit])
  const svg = useRef<SVGSVGElement>(null)
  const drag = useRef<{ id?: string; x: number; y: number; from: Pt; moved: boolean }>(null)
  const unit = () => { const r = svg.current!.getBoundingClientRect(); return Math.max(box[2] / r.width, box[3] / r.height) }
  const down = (e: PE, id?: string) => { if (e.button) return; e.stopPropagation(); svg.current!.setPointerCapture(e.pointerId); drag.current = { id, x: e.clientX, y: e.clientY, from: id ? at(id) : [box[0], box[1]], moved: false } }
  const moveIt = (e: PE) => {
    const d = drag.current
    if (!d) return
    const k = unit()
    const [dx, dy] = [(e.clientX - d.x) * k, (e.clientY - d.y) * k]
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return
    d.moved = true
    if (d.id) setMove({ id: d.id, p: [Math.round(d.from[0] + dx), Math.round(d.from[1] + dy)] })
    else setBox([d.from[0] - dx, d.from[1] - dy, box[2], box[3]])
  }
  const up = () => {
    const d = drag.current
    drag.current = null
    if (!d) return
    if (!d.moved) return setSel(d.id && d.id !== sel ? d.id : undefined)
    // Soltou: fixa todo mundo onde está, para o quadro não se rearrumar sozinho
    if (d.id && move) { s.setWorld({ ...s.world, board: { ...s.world.board, ...base, [d.id]: move.p } }); base[d.id] = move.p; setMove(undefined) }
  }
  const zoom = useCallback((k: number, cx?: number, cy?: number) => setBox((b) => { const [w, h] = [Math.min(6000, Math.max(250, b[2] * k)), Math.min(6000, Math.max(180, b[3] * k))]; const [fx, fy] = [cx ?? 0.5, cy ?? 0.5]; return [b[0] + (b[2] - w) * fx, b[1] + (b[3] - h) * fy, w, h] }), [])
  useEffect(() => {
    const el = svg.current
    if (!el) return
    const w = (e: WheelEvent) => { e.preventDefault(); const r = el.getBoundingClientRect(); zoom(e.deltaY > 0 ? 1.12 : 1 / 1.12, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height) }
    el.addEventListener('wheel', w, { passive: false })
    return () => el.removeEventListener('wheel', w)
  }, [zoom, nodes.length > 0])
  const f = hov ?? sel
  const near = new Set(f ? fios.flatMap((x) => (x.a === f ? [x.b] : x.b === f ? [x.a] : [])) : [])
  const e = s.get(sel)
  const used = [...new Set(all.map((x) => x.l.tipo ?? ''))]
  return (
    <section className={'quadro lore' + (e ? ' com' : '')}>
      <header className="topo"><h1>Relações</h1><label className="check"><input type="checkbox" checked={table} onChange={(x) => setTable(x.target.checked)} /> Só o que a mesa sabe</label><label className="check"><input type="checkbox" checked={alone} disabled={table} onChange={(x) => setAlone(x.target.checked)} /> Mostrar quem não tem ligação</label></header>
      <div className="filtros">{used.map((k) => <button key={k} className={'l-' + (k || 'outro')} aria-pressed={!off.includes(k)} onClick={() => setOff(off.includes(k) ? off.filter((x) => x !== k) : [...off, k])}>{k ? LACOS[k as Laco] : 'Outras'}</button>)}{nodes.length > 0 && <><button onClick={() => zoom(1 / 1.3)} aria-label="Aproximar"><Icone n="mais" /></button><button onClick={() => setBox(fit())}>Ver tudo</button></>}<Pick label="Pôr alguém no quadro" kinds={[...GENTE]} create="personagem" onPick={(o) => { setTable(false); setSel(o.id) }} /></div>
      {!nodes.length ? <div className="zero"><p>Ligue personagens e facções uns aos outros, ou ponha alguém no quadro e ligue daqui.</p></div> : (
        <svg ref={svg} viewBox={box.join(' ')} role="group" aria-label="Quadro de relações" onPointerDown={(x) => down(x)} onPointerMove={moveIt} onPointerUp={up} onPointerCancel={up}>
          <defs><clipPath id="q-r"><circle r={R} /></clipPath></defs>
          {fios.map((x) => { const [p, q] = [at(x.a), at(x.b)]; const on = f && (x.a === f || x.b === f); const twin = fios.some((y) => y.a === x.b && y.b === x.a); const bend = twin ? 22 : 0; const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; const m: Pt = [(p[0] + q[0]) / 2 + ((q[1] - p[1]) / d) * bend, (p[1] + q[1]) / 2 - ((q[0] - p[0]) / d) * bend]; return (
            <g key={x.own + x.i} className={`fio l-${x.l.tipo ?? 'outro'}${f ? (on ? ' on' : ' off') : ''}${x.l.who === 'mesa' ? '' : ' oculto'}`}><path d={`M${p[0]} ${p[1]}Q${m[0] + (m[0] - (p[0] + q[0]) / 2)} ${m[1] + (m[1] - (p[1] + q[1]) / 2)} ${q[0]} ${q[1]}`} />{on && x.l.tipo && <text x={m[0]} y={m[1] - 6}>{LACOS[x.l.tipo]}</text>}</g>) })}
          {nodes.map((o) => { const p = at(o.id); return (
            <g key={o.id} transform={`translate(${p[0]} ${p[1]})`} className={`no ${o.kind}${f && f !== o.id && !near.has(o.id) ? ' off' : ''}${sel === o.id ? ' on' : ''}`} role="button" tabIndex={0} aria-label={o.name} onPointerEnter={() => !drag.current && setHov(o.id)} onPointerLeave={() => setHov(undefined)} onPointerDown={(x) => down(x, o.id)} onKeyDown={(x) => { if (x.key === 'Enter' || x.key === ' ') { x.preventDefault(); setSel(o.id) } }}>
              <circle r={R + 3} />{o.image ? <image href={img(s.world.id, o.image) + '?mini'} onError={(x) => { const cheia = img(s.world.id, o.image!); if (x.currentTarget.getAttribute('href') !== cheia) x.currentTarget.setAttribute('href', cheia) }} x={-R} y={-R} width={R * 2} height={R * 2} preserveAspectRatio="xMidYMin slice" clipPath="url(#q-r)" /> : <text className="inicial" y={9}>{o.name.replace(/^(a|o|as|os) /i, '').slice(0, 1)}</text>}
              <text y={R + 20}>{o.name.length > 24 ? o.name.slice(0, 23) + '…' : o.name}</text>
            </g>) })}
        </svg>)}
      {e && <Lados key={e.id} e={e} onClose={() => setSel(undefined)} go={setSel} />}
    </section>
  )
}
function Lados({ e, onClose, go }: { e: Entity; onClose: () => void; go: (id: string) => void }) {
  const s = useStore()
  const mine = e.links.map((l, i) => ({ l, i, own: e, o: s.get(l.to) }))
  const theirs = s.ents.flatMap((o) => (o.id === e.id ? [] : o.links.flatMap((l, i) => (l.to === e.id ? [{ l, i, own: o, o }] : []))))
  const l = [...mine, ...theirs].filter((x) => x.o && (GENTE as readonly string[]).includes(x.o.kind))
  const put = (own: Entity, i: number, p: Partial<Link>) => s.change(own.id, (x) => ({ links: x.links.map((y, k) => (k === i ? { ...y, ...p } : y)) }))
  return (
    <aside className="relance" aria-label={e.name}>
      <button className="btn round fecha" aria-label="Fechar" onClick={onClose}><Icone n="fechar" /></button><h2>{e.name}</h2><p className="mute">{e.subtitle}</p>
      {l.map(({ l: k, i, own, o }) => (
        <div className="laco" key={own.id + i}><button className="quem" onClick={() => go(o!.id)}><Face e={o!} /><b>{o!.name}</b></button>
          <div className="duas"><select className="input" aria-label={`Tipo de ligação com ${o!.name}`} value={k.tipo ?? ''} onChange={(x) => put(own, i, { tipo: (x.target.value || undefined) as Laco | undefined })}><option value="">Ligação</option>{Object.entries(LACOS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select><button className="x" aria-label={`Desligar de ${o!.name}`} onClick={() => s.change(own.id, (x) => ({ links: x.links.filter((_, n) => n !== i) }))}><Icone n="fechar" /></button></div>
          {k.tipo === 'serve' && <small className="mute">{own.id === e.id ? `${e.name} trabalha para ${o!.name}` : `${o!.name} trabalha para ${e.name}`}</small>}
          <Area label="Por quê" hint="Qual é a história?" value={k.why} onChange={(why) => put(own, i, { why })} /><WhoKnows who={k.who} onChange={(who) => put(own, i, { who })} /></div>))}
      <Pick label="Ligar a alguém" kinds={[...GENTE]} skip={[e.id, ...l.map((x) => x.o!.id)]} create="personagem" onPick={(o) => s.change(e.id, (x) => ({ links: [...x.links, { to: o.id, why: '', who: [] }] }))} />
      <button className="btn" onClick={() => s.open(e.id)}>Abrir página</button>
    </aside>
  )
}
