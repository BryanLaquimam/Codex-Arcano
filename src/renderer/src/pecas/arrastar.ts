import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { calmo } from './voar'

/** O que está na mão: uma cena da mesa ou da gaveta, ou uma pista para pôr numa cena */
export interface Mao { tipo: 'cena' | 'guardada' | 'uso'; id: string }
/** Onde ela cairia agora. `em` é a posição na mesa, contada sem ela. */
export interface Pouso { em?: number; gaveta?: boolean; cena?: string }
interface Ouve { ids: () => string[]; muda: (m: Mao, p: Pouso) => void; solta: (m: Mao, p: Pouso) => void; cancela: () => void }

const SOLTA = 'cubic-bezier(.2,.8,.2,1)'
/**
 * Arrastar os cartões com o mouse. Uma cópia segue a mão; o cartão de verdade só muda de lugar na lista,
 * e a gravação acontece uma vez, ao soltar. No toque fica desligado, para não brigar com a rolagem.
 */
export function useArrastar(raiz: RefObject<HTMLElement | null>, ouve: Ouve) {
  const o = useRef(ouve)
  o.current = ouve
  useEffect(() => {
    const r = raiz.current
    if (!r) return
    let pega: { el: HTMLElement; m: Mao; x: number; y: number } | undefined
    let d: { m: Mao; copia: HTMLElement; dx: number; dy: number; x: number; y: number; pouso: Pouso; espera: number; quadro: number } | undefined
    let calado = 0
    const mira = (agora: boolean) => {
      if (!d) return
      const grade = r.querySelector<HTMLElement>('.mt-cartas'), lado = r.querySelector<HTMLElement>('.mt-lado')
      const em = document.elementFromPoint(d.x, d.y), alvo = em?.closest<HTMLElement>('[data-cena]'), l = lado?.getBoundingClientRect()
      // Ao lado da mesa, a coluna inteira vale como gaveta
      const gaveta = !!em?.closest('.mt-lado') || (!!l && !!grade && l.left > grade.getBoundingClientRect().right && d.x >= l.left && !!em?.closest('.main'))
      let p = d.pouso
      if (d.m.tipo === 'uso') p = { cena: alvo?.dataset.cena }
      else if (gaveta) p = { gaveta: true }
      else if (agora || performance.now() > d.espera) {
        const ids = o.current.ids().filter((x) => x !== d!.m.id)
        if (alvo && alvo.dataset.cena !== d.m.id) {
          const a = alvo.getBoundingClientRect(), i = ids.indexOf(alvo.dataset.cena!)
          const coluna = grade!.clientWidth < a.width * 1.5
          if (i >= 0) p = { em: i + ((coluna ? d.y > a.top + a.height / 2 : d.x > a.left + a.width / 2) ? 1 : 0) }
        } else if (em?.closest('.mt-nova') || (!alvo && em?.closest('.mt-cartas') && d.pouso.em === undefined)) p = { em: ids.length }
        else if (d.pouso.gaveta) p = {}
      }
      if (p.em === d.pouso.em && !!p.gaveta === !!d.pouso.gaveta && p.cena === d.pouso.cena) return
      d.pouso = p
      d.espera = performance.now() + 230
      o.current.muda(d.m, p)
    }
    const quadro = () => {
      if (!d) return
      d.copia.style.transform = `translate(${d.x - d.dx}px,${d.y - d.dy}px)`
      const m = r.closest('.main')
      if (m) { const b = m.getBoundingClientRect(); if (d.y < b.top + 50) m.scrollTop -= 9; else if (d.y > b.bottom - 50) m.scrollTop += 9 }
      mira(false)
      d.quadro = requestAnimationFrame(quadro)
    }
    const fim = (vale: boolean) => {
      pega = undefined
      if (!d) return
      if (vale) { r.querySelectorAll('[data-cena]').forEach((x) => x.getAnimations().forEach((a) => a.finish())); mira(true) }
      const { m, pouso, copia } = d
      cancelAnimationFrame(d.quadro)
      copia.remove()
      d = undefined
      calado = performance.now() + 60
      document.body.style.cursor = ''
      if (vale) o.current.solta(m, pouso); else o.current.cancela()
    }
    const desce = (e: PointerEvent) => {
      const t = e.target as HTMLElement
      if (e.button || e.pointerType === 'touch' || t.closest('select,input,textarea,.btn,.mt-puxa,dialog')) return
      const el = t.closest<HTMLElement>('[data-pega]')
      if (el) pega = { el, m: { tipo: el.dataset.pega as Mao['tipo'], id: el.dataset.cena ?? el.dataset.id! }, x: e.clientX, y: e.clientY }
    }
    const anda = (e: PointerEvent) => {
      if (pega && !d && Math.hypot(e.clientX - pega.x, e.clientY - pega.y) > 6) {
        const { el, m, x, y } = pega, b = el.getBoundingClientRect(), copia = el.cloneNode(true) as HTMLElement
        copia.classList.add('mt-voa')
        copia.removeAttribute('data-cena')
        copia.setAttribute('aria-hidden', 'true')
        copia.style.width = b.width + 'px'
        r.closest('.app')!.append(copia)
        d = { m, copia, dx: x - b.left, dy: y - b.top, x: e.clientX, y: e.clientY, pouso: {}, espera: 0, quadro: 0 }
        document.body.style.cursor = 'grabbing'
        getSelection()?.removeAllRanges()
        o.current.muda(m, {})
        d.quadro = requestAnimationFrame(quadro)
      }
      if (d) { d.x = e.clientX; d.y = e.clientY }
    }
    const sobe = () => fim(true), larga = () => fim(false)
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape' && d) { e.preventDefault(); e.stopPropagation(); larga() } }
    // Soltar em cima de um botão não pode clicar nele
    const clique = (e: MouseEvent) => { if (performance.now() < calado) { e.preventDefault(); e.stopPropagation() } }
    r.addEventListener('pointerdown', desce)
    window.addEventListener('pointermove', anda)
    window.addEventListener('pointerup', sobe)
    window.addEventListener('pointercancel', larga)
    window.addEventListener('blur', larga)
    window.addEventListener('keydown', tecla, true)
    window.addEventListener('click', clique, true)
    return () => {
      if (d) { cancelAnimationFrame(d.quadro); d.copia.remove(); document.body.style.cursor = '' }
      r.removeEventListener('pointerdown', desce)
      window.removeEventListener('pointermove', anda)
      window.removeEventListener('pointerup', sobe)
      window.removeEventListener('pointercancel', larga)
      window.removeEventListener('blur', larga)
      window.removeEventListener('keydown', tecla, true)
      window.removeEventListener('click', clique, true)
    }
  }, [raiz])
}

/** Quem mudou de lugar desliza até o novo. Mede pelo layout, então uma animação no meio não atrapalha. */
export function useDeslizar(grade: RefObject<HTMLElement | null>, ordem: string) {
  const antes = useRef<Map<string, [number, number]>>(undefined)
  useLayoutEffect(() => {
    const agora = new Map<string, [number, number]>()
    for (const el of grade.current?.querySelectorAll<HTMLElement>(':scope > [data-cena]') ?? []) {
      const k = el.dataset.cena!, p: [number, number] = [el.offsetLeft, el.offsetTop], v = antes.current?.get(k)
      agora.set(k, p)
      if (!antes.current || calmo()) continue
      if (!v) el.animate([{ opacity: 0, scale: '.92' }, { opacity: 1, scale: '1' }], { duration: 220, easing: SOLTA })
      else if (v[0] !== p[0] || v[1] !== p[1]) el.animate([{ translate: `${v[0] - p[0]}px ${v[1] - p[1]}px` }, { translate: '0px 0px' }], { duration: 220, easing: SOLTA })
    }
    antes.current = agora
  }, [grade, ordem])
}
