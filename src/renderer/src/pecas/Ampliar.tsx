import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { img, useStore } from '../estado'
import { Icone } from './Icone'

type Vista = { z: number; x: number; y: number }
const INTEIRA: Vista = { z: 1, x: 0, y: 0 }
/** Aproxima mantendo parado o ponto que está embaixo do mouse. px e py contam do meio da tela. */
export function aproximar(v: Vista, vezes: number, px: number, py: number): Vista {
  const z = Math.min(8, Math.max(1, v.z * vezes))
  if (z === 1) return INTEIRA
  const k = z / v.z
  return { z, x: px - (px - v.x) * k, y: py - (py - v.y) * k }
}

/** A imagem que, clicada, abre grande */
export function Ampliar({ image, name, children }: { image: string; name: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return <><button className="ampliar" title="Clique para aumentar" aria-label={`Aumentar a imagem de ${name}`} onClick={() => setOpen(true)}>{children}</button>{open && <Grande image={image} name={name} onClose={() => setOpen(false)} />}</>
}
function Grande({ image, name, onClose }: { image: string; name: string; onClose: () => void }) {
  const s = useStore()
  const ref = useRef<HTMLDialogElement>(null)
  const [v, setV] = useState(INTEIRA)
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const wheel = (e: WheelEvent) => { e.preventDefault(); const r = el.getBoundingClientRect(); const px = e.clientX - r.left - r.width / 2; const py = e.clientY - r.top - r.height / 2; setV((o) => aproximar(o, Math.exp(-e.deltaY / 400), px, py)) }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [])
  const down = (e: PointerEvent) => { if (e.button === 0) { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, moved: false } } }
  const move = (e: PointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x, dy = e.clientY - d.y
    if (!d.moved && Math.hypot(dx, dy) < 4) return
    drag.current = { x: e.clientX, y: e.clientY, moved: true }
    setV((o) => (o.z === 1 ? o : { ...o, x: o.x + dx, y: o.y + dy }))
  }
  // Um clique sem arrastar fecha quando a imagem está inteira e desfaz a aproximação quando não está
  const up = () => { const d = drag.current; drag.current = null; if (d && !d.moved) { if (v.z === 1) onClose(); else setV(INTEIRA) } }
  return (
    <dialog ref={ref} className="grande" aria-label={name} onCancel={(e) => { e.preventDefault(); onClose() }}>
      <div className="foto" data-perto={v.z > 1 || undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null }}><img src={img(s.world.id, image)} alt={name} draggable={false} style={{ transform: `translate(${v.x}px,${v.y}px) scale(${v.z})` }} /></div>
      <button className="btn" autoFocus onClick={onClose}><Icone n="fechar" />Fechar</button><small>Role para aproximar e arraste para andar</small>
    </dialog>
  )
}
