import { useEffect, useSyncExternalStore } from 'react'
import { Icone } from './Icone'

const KEY = 'tamanho-da-letra'
export const TAMANHOS = [90, 100, 110, 125, 140, 160, 180]
const ler = () => { const n = Number(localStorage.getItem(KEY)); return TAMANHOS.includes(n) ? n : 100 }
let atual = ler()
const ouvem = new Set<() => void>()
const ouvir = (f: () => void) => { ouvem.add(f); return () => { ouvem.delete(f) } }

function mudar(n: number) {
  if (n === atual) return
  atual = n
  localStorage.setItem(KEY, String(n))
  void window.api.textSize(n / 100).catch(() => {})
  ouvem.forEach((f) => f())
}
const passo = (d: number) => mudar(TAMANHOS[Math.min(TAMANHOS.length - 1, Math.max(0, TAMANHOS.indexOf(atual) + d))])

/** Aplica o tamanho guardado e os atalhos Ctrl +, Ctrl - e Ctrl 0, em qualquer tela */
export function useLetra() {
  useEffect(() => {
    void window.api.textSize(atual / 100).catch(() => {})
    const k = (e: KeyboardEvent) => {
      if (!e.ctrlKey || e.altKey) return
      const d = e.key === '+' || e.key === '=' ? 1 : e.key === '-' || e.key === '_' ? -1 : e.key === '0' ? 0 : undefined
      if (d === undefined) return
      e.preventDefault()
      if (d) passo(d); else mudar(100)
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])
}
export function TamanhoDaLetra() {
  const n = useSyncExternalStore(ouvir, () => atual)
  return (
    <div className="letra" role="group" aria-label="Tamanho da letra">
      <span className="rotulo">Tamanho da letra neste computador</span>
      <div><button type="button" className="btn" aria-label="Diminuir a letra" title="Ctrl -" disabled={n === TAMANHOS[0]} onClick={() => passo(-1)}>A<small>menor</small></button><strong role="status">{n}%</strong><button type="button" className="btn" aria-label="Aumentar a letra" title="Ctrl +" disabled={n === TAMANHOS.at(-1)} onClick={() => passo(1)}>A<small>maior</small></button>{n !== 100 && <button type="button" className="btn small" title="Ctrl 0" onClick={() => mudar(100)}><Icone n="refazer" />Voltar ao normal</button>}</div>
    </div>
  )
}
