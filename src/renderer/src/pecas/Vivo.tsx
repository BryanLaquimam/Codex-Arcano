import { memo, useState, type CSSProperties } from 'react'

/** Fundo animado: a mesma camada de pontinhos em todos os temas, e cada tema decide no CSS o que eles são. */
const POINTS = Array.from({ length: 30 }, (_, i) => {
  // Espalhado, mas sempre igual: nada muda de lugar ao trocar de tela
  const r = (n: number) => { const v = Math.sin((i + 1) * n) * 43758.5453; return v - Math.floor(v) }
  const time = 14 + r(12.9) * 18
  return { '--x': `${(((i * 0.618) % 1) * 100).toFixed(1)}%`, '--y': `${(r(4.7) * 100).toFixed(1)}%`, '--s': (0.5 + r(78.2) * 1).toFixed(2), '--t': `${time.toFixed(1)}s`, '--a': `${(-r(39.4) * time).toFixed(1)}s`, '--v': `${(r(93.9) * 120 - 60).toFixed(0)}px` } as CSSProperties
})
export const Vivo = memo(function Vivo({ on }: { on: boolean }) {
  return <div className="vivo" aria-hidden>{on && <>{POINTS.map((p, i) => <i key={i} style={p} />)}<b /></>}</div>
})

const KEY = 'fundo-parado'
/** Vale para este computador, não para o mundo: um PC fraco não muda o mundo de ninguém */
export function useVivo(): [boolean, (on: boolean) => void] {
  const [on, set] = useState(() => localStorage.getItem(KEY) !== '1')
  return [on, (v) => { localStorage.setItem(KEY, v ? '0' : '1'); set(v) }]
}
