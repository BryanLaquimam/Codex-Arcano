import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Icone } from './Icone'
import logo from '../logo.svg?no-inline'

const hex = (rgb: string) => '#' + (rgb.match(/\d+/g) ?? []).slice(0, 3).map((n) => Number(n).toString(16).padStart(2, '0')).join('')

/** Barra de cima da janela na cor do tema. Os botões continuam sendo do sistema, só recebem as cores. */
export function Janela({ theme, style, tools, children }: { theme: string; style: CSSProperties; tools?: ReactNode; children: ReactNode }) {
  const bar = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!bar.current) return
    const c = getComputedStyle(bar.current)
    void window.api.windowColors(hex(c.backgroundColor), hex(c.color)).catch(() => {})
  }, [theme])
  return <div className="janela" data-theme={theme} style={style}><div className="faixa" ref={bar}><img src={logo} alt="" /><span>Codex Arcano</span>{tools}</div>{children}</div>
}

/** Aparece um instante depois que a pessoa para de mexer e tudo já foi para o disco */
export function Salvo({ status }: { status: string }) {
  const [on, setOn] = useState(false)
  const before = useRef(status)
  const clock = useRef(0)
  useEffect(() => {
    const show = () => {
      window.clearTimeout(clock.current)
      clock.current = window.setTimeout(() => { setOn(true); clock.current = window.setTimeout(() => setOn(false), 1600) }, 700)
    }
    if (status === 'salvo' && before.current !== 'salvo') show()
    if (status !== 'salvo') { window.clearTimeout(clock.current); setOn(false) }
    before.current = status
    window.addEventListener('mundo-salvo', show)
    return () => window.removeEventListener('mundo-salvo', show)
  }, [status])
  useEffect(() => () => window.clearTimeout(clock.current), [])
  return <div className="salvo" role="status">{on && <span><Icone n="feito" />Salvo</span>}</div>
}
