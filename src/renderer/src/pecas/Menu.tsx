import { useCallback, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { calmo } from './voar'

const KEY = 'menu-oculto'
const LADO = { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' }
interface Menu { oculto: boolean; trocar: () => void }

/**
 * Menu lateral à vista ou escondido. A escolha é deste computador, como a do fundo parado.
 * A tela muda de largura uma vez só; o resto do movimento é translate, sem refazer o layout a cada quadro.
 */
export function useMenu(): Menu {
  const [oculto, setOculto] = useState(() => localStorage.getItem(KEY) === '1')
  const trocar = useCallback(() => {
    const nav = document.getElementById('menu-lateral'), main = document.querySelector<HTMLElement>('.app > .main')
    const vai = !oculto
    localStorage.setItem(KEY, vai ? '1' : '0')
    // Em janela estreita o menu é uma faixa em cima, e só aparece ou some
    if (!nav || !main || calmo() || innerWidth <= 820) return setOculto(vai)
    for (const a of [...nav.getAnimations(), ...main.getAnimations()]) if (a.id === KEY) a.cancel()
    const antes = { width: nav.offsetWidth, height: nav.offsetHeight, left: nav.offsetLeft, top: nav.offsetTop }
    flushSync(() => setOculto(vai))
    const w = vai ? antes.width : nav.offsetWidth
    const fora = { translate: `${-w - 20}px 0` }, aqui = { translate: '0px 0' }
    main.animate([{ translate: `${vai ? w : -w}px 0` }, aqui], { ...LADO, id: KEY })
    if (!vai) { nav.animate([fora, aqui], { ...LADO, id: KEY }); return }
    // Some do layout na hora e desliza para fora por cima
    for (const [k, v] of Object.entries(antes)) nav.style.setProperty(k, v + 'px')
    nav.classList.add('saindo')
    const limpa = () => { nav.classList.remove('saindo'); nav.removeAttribute('style') }
    nav.animate([aqui, fora], { ...LADO, id: KEY }).finished.then(limpa, limpa)
  }, [oculto])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!e.ctrlKey || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'b' || document.querySelector('dialog[open]')) return
      e.preventDefault()
      // O foco não pode ficar preso num menu que sumiu
      if (document.activeElement?.closest('#menu-lateral')) document.getElementById('botao-do-menu')?.focus()
      if (!e.repeat) trocar()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [trocar])
  return { oculto, trocar }
}

/** Mora na barra da janela: fica no mesmo lugar com o menu aberto ou escondido */
export function BotaoDoMenu({ oculto, trocar }: Menu) {
  const nome = oculto ? 'Mostrar menu' : 'Ocultar menu'
  return (
    <button id="botao-do-menu" className="btn small domenu" aria-expanded={!oculto} aria-controls="menu-lateral" aria-label={nome} title={nome + ' (Ctrl B)'} onClick={trocar}>
      <svg viewBox="0 0 24 24" aria-hidden><rect x="3" y="4.500" width="18" height="15" rx="2" /><path d="M9.500 4.500v15" /><path className="lado" d="M4 5.500h5v13H4z" /></svg><span>{nome}</span>
    </button>
  )
}
