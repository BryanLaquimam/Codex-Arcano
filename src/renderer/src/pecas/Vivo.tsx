import { memo, useEffect, useRef, useState, type CSSProperties } from 'react'

/** Fundo animado: a mesma camada de pontinhos em todos os temas, e cada tema decide no CSS o que eles são. */
const POINTS = Array.from({ length: 30 }, (_, i) => {
  // Espalhado, mas sempre igual: nada muda de lugar ao trocar de tela
  const r = (n: number) => { const v = Math.sin((i + 1) * n) * 43758.5453; return v - Math.floor(v) }
  const time = 14 + r(12.9) * 18
  return { '--x': `${(((i * 0.618) % 1) * 100).toFixed(1)}%`, '--y': `${(r(4.7) * 100).toFixed(1)}%`, '--s': (0.5 + r(78.2) * 1).toFixed(2), '--t': `${time.toFixed(1)}s`, '--a': `${(-r(39.4) * time).toFixed(1)}s`, '--v': `${(r(93.9) * 120 - 60).toFixed(0)}px` } as CSSProperties
})
/**
 * O fundo é lento, então anda a 30 quadros por segundo. Solto, ele acompanharia a tela (144, 170...)
 * e faria a janela inteira ser redesenhada o tempo todo, gastando um núcleo quase inteiro com o aplicativo parado.
 */
const STEP = 1000 / 30
export const Vivo = memo(function Vivo({ on }: { on: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!on) return
    let list: Animation[] = []
    let n = 0
    let last = performance.now()
    const t = window.setInterval(() => {
      const box = ref.current
      const app = box?.closest('.app')
      if (!box || !app) return
      // Trocar de tema troca as animações: confere de novo a cada segundo
      if (n++ % 30 === 0) {
        list = [...box.getAnimations({ subtree: true }), ...app.getAnimations({ subtree: true }).filter((a) => a.effect instanceof KeyframeEffect && a.effect.target === app && a.effect.pseudoElement === '::before')]
        list.forEach((a) => a.pause())
      }
      const now = performance.now()
      const gone = Math.min(now - last, 200)
      last = now
      for (const a of list) a.currentTime = Number(a.currentTime ?? 0) + gone
    }, STEP)
    return () => { window.clearInterval(t); list.forEach((a) => a.play()) }
  }, [on])
  return <div className="vivo" aria-hidden ref={ref}>{on && <>{POINTS.map((p, i) => <i key={i} style={p} />)}<b /></>}</div>
})

const KEY = 'fundo-parado'
/** Vale para este computador, não para o mundo: um PC fraco não muda o mundo de ninguém */
export function useVivo(): [boolean, (on: boolean) => void] {
  const [on, set] = useState(() => localStorage.getItem(KEY) !== '1')
  return [on, (v) => { localStorage.setItem(KEY, v ? '0' : '1'); set(v) }]
}
