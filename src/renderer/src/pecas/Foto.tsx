import { useState } from 'react'
import { img } from '../estado'

let helper: Worker | undefined
const making = new Map<string, Promise<boolean>>()
let line: Promise<unknown> = Promise.resolve()
/** Espera a mão parar: nada disputa com quem está rolando a lista */
let moved = 0
window.addEventListener('scroll', () => { moved = performance.now() }, { capture: true, passive: true })
const still = async () => { while (performance.now() - moved < 350) await new Promise((r) => setTimeout(r, 120)) }
/** Faz a cópia pequena uma vez só, uma imagem por vez, sem prender a tela */
function make(world: string, name: string): Promise<boolean> {
  const key = `${world}/${name}`
  const old = making.get(key)
  if (old) return old
  const p = line.then(async () => {
    try {
      await still()
      const data = await window.api.readImage(world, name)
      const small = await new Promise<Uint8Array | null>((done) => {
        helper ??= new Worker(new URL('./mini.worker.ts', import.meta.url), { type: 'module' })
        helper.onmessage = (e) => done(e.data)
        helper.onerror = () => done(null)
        helper.postMessage(data, [data.buffer])
      })
      if (!small) return false
      await window.api.saveThumb(world, name, small)
      return true
    } catch { return false }
  })
  line = p
  making.set(key, p)
  return p
}
/** Imagem do mundo. Nas listas usa a cópia pequena: abrir retratos de 4000 pixels num quadrinho trava a rolagem. */
export function Foto({ world, name, full, className = '' }: { world: string; name: string; full?: boolean; className?: string }) {
  const [at, setAt] = useState<'mini' | 'fazendo' | 'pronta' | 'inteira'>(full ? 'inteira' : 'mini')
  const src = img(world, name)
  // Enquanto a cópia não existe, fica o quadro vazio; se não der para fazer, mostra a original
  if (at === 'fazendo') return <span className={'face vazio ' + className} aria-hidden />
  return <img className={'face ' + className} src={at === 'inteira' ? src : `${src}?mini${at === 'pronta' ? '=2' : ''}`} alt="" loading="lazy" decoding="async" draggable={false}
    onError={() => { if (at === 'mini') { setAt('fazendo'); void make(world, name).then((ok) => setAt(ok ? 'pronta' : 'inteira')) } else if (at === 'pronta') setAt('inteira') }} />
}
