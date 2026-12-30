import { useId, useLayoutEffect, useRef, useState } from 'react'
import { fold } from '@shared/modelo'

/** Campo de escrever que sugere o que já foi usado, com a mesma cara das listas do tema */
export function Sugere({ value, options, placeholder, onChange }: { value: string; options: string[]; placeholder?: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState(-1)
  // Enquanto a pessoa não digita, mostra tudo: assim ela vê o que existe mesmo com o campo preenchido
  const [typed, setTyped] = useState(false)
  const id = useId()
  const ul = useRef<HTMLUListElement>(null)
  const l = options.filter((o) => !typed || (fold(o).includes(fold(value.trim())) && o !== value))
  const show = open && l.length > 0
  // Na camada de cima da janela, como as outras listas: nenhuma caixa com rolagem corta
  useLayoutEffect(() => { ul.current?.togglePopover(show) }, [show])
  const anchor = '--' + id.replace(/\W/g, '')
  const pick = (o: string) => { onChange(o); setOpen(false); setAt(-1); setTyped(false) }
  const move = (n: number) => { const i = !show ? 0 : (at + n + l.length) % l.length; setOpen(true); setAt(i); (ul.current?.children[i] as HTMLElement | undefined)?.scrollIntoView({ block: 'nearest' }) }
  return (
    <span className="sugere" style={{ anchorName: anchor }}>
      <input className="input" role="combobox" aria-expanded={show} aria-controls={id} aria-autocomplete="list" aria-activedescendant={show && at >= 0 ? `${id}-${at}` : undefined} autoComplete="off" value={value} placeholder={placeholder}
        onClick={() => setOpen(true)} onBlur={() => { setOpen(false); setAt(-1); setTyped(false) }} onChange={(e) => { onChange(e.target.value); setTyped(true); setOpen(true); setAt(-1) }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!l.length) return; e.preventDefault(); move(e.key === 'ArrowDown' ? 1 : -1) }
          else if (e.key === 'Enter' && show && at >= 0) { e.preventDefault(); pick(l[at]) }
          else if (e.key === 'Escape' && show) { e.preventDefault(); e.stopPropagation(); setOpen(false) }
        }} />
      <ul ref={ul} id={id} role="listbox" className="sugestoes" popover="manual" style={{ positionAnchor: anchor }}>{l.map((o, i) => <li key={o} id={`${id}-${i}`} role="option" aria-selected={o === value} data-at={i === at || undefined} onMouseDown={(e) => { e.preventDefault(); pick(o) }}>{o}</li>)}</ul>
    </span>
  )
}
