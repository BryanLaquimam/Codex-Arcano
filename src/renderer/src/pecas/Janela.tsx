import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import logo from '../logo.svg?no-inline'

const hex = (rgb: string) => '#' + (rgb.match(/\d+/g) ?? []).slice(0, 3).map((n) => Number(n).toString(16).padStart(2, '0')).join('')

/** Barra de cima da janela na cor do tema. Os botões continuam sendo do sistema, só recebem as cores. */
export function Janela({ theme, style, children }: { theme: string; style: CSSProperties; children: ReactNode }) {
  const bar = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!bar.current) return
    const c = getComputedStyle(bar.current)
    void window.api.windowColors(hex(c.backgroundColor), hex(c.color)).catch(() => {})
  }, [theme])
  return <div className="janela" data-theme={theme} style={style}><div className="faixa" ref={bar}><img src={logo} alt="" />Codex Arcano</div>{children}</div>
}
