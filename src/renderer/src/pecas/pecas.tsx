import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { comCadeado, fold, pastaDoItem, sectionOf, toggleWho, type Entity, type Kind, type Who } from '@shared/modelo'
import { formAberto, useStore } from '../estado'
import { Foto } from './Foto'
import { Icone } from './Icone'

export function Face({ e, className = '', full }: { e: Entity; className?: string; full?: boolean }) {
  const { world } = useStore()
  return e.image ? <Foto key={e.image} world={world.id} name={e.image} full={full} className={className} /> : <span className={'face vazio ' + className} aria-hidden><Icone n={sectionOf(e.kind).icon} /></span>
}
export function Chip({ e, why, onDrop, onOpen }: { e: Entity; why?: string; onDrop?: () => void; onOpen?: () => void }) {
  const s = useStore()
  return (
    <span className="chip">
      <button onClick={onOpen ?? (() => s.open(e.id))} title={why}><Face e={e} />{e.name}</button>
      {onDrop && <button className="x" aria-label={`Tirar ${e.name}`} onClick={onDrop}><Icone n="fechar" /></button>}
    </span>
  )
}
/** Texto que parece texto e se edita clicando */
export function Area({ value, onChange, hint, label, className = '' }: { value: string; onChange: (v: string) => void; hint?: string; label: string; className?: string }) {
  return <textarea className={'area ' + className} rows={1} aria-label={label} placeholder={hint} value={value} onChange={(e) => onChange(e.target.value)} />
}
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal(); (ref.current?.querySelector<HTMLElement>('[data-foco]') ?? ref.current?.querySelector<HTMLElement>('input, .btn:not(.quiet)'))?.focus() }, [])
  return (
    <dialog ref={ref} className={'modal' + (wide ? ' wide' : '')} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose() }}>
      <header><h2>{title}</h2><button className="btn quiet" aria-label="Fechar" onClick={onClose}><Icone n="fechar" /></button></header>
      {children}
    </dialog>
  )
}
/** Sair de um formulário com mudanças pergunta antes */
export function useSair(dirty: boolean, onClose: () => void): [() => void, ReactNode] {
  const [ask, setAsk] = useState(false)
  useEffect(() => { formAberto.current = dirty; return () => { formAberto.current = false } }, [dirty])
  return [() => (dirty ? setAsk(true) : onClose()), ask && <Confirm title="Sair sem salvar?" text="O que você mudou aqui se perde." ok="Não salvar" onYes={onClose} onClose={() => setAsk(false)} />]
}
export function Confirm({ title, text, ok, onYes, onClose }: { title: string; text: string; ok: string; onYes: () => void; onClose: () => void }) {
  return <Modal title={title} onClose={onClose}><p>{text}</p><footer><button className="btn" autoFocus onClick={onClose}>Cancelar</button><button className="btn danger" onClick={() => { onClose(); onYes() }}><Icone n="excluir" />{ok}</button></footer></Modal>
}
export const search = (all: Entity[], q: string) => {
  const f = fold(q.trim())
  if (!f) return all
  const rank = (e: Entity) => { const n = fold(e.name); return n.startsWith(f) ? 0 : n.includes(f) ? 1 : fold(e.subtitle + ' ' + e.tags.join(' ')).includes(f) ? 2 : fold(e.fields.map((x) => x.value).join(' ') + e.facts.map((x) => x.text).join(' ') + e.body + (e.scenes ?? []).map((x) => x.title + x.notes).join(' ')).includes(f) ? 3 : 9 }
  return all.map((e) => [rank(e), e] as const).filter(([r]) => r < 9).sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name, 'pt-BR')).map(([, e]) => e)
}
/** Tira da lista as notas de pasta trancada e devolve o aviso que diz quantas são. Só aparecem se a pessoa pedir. */
export function useTrancadas(l: Entity[]): [Entity[], ReactNode] {
  const s = useStore()
  const [ver, setVer] = useState(false)
  const presa = (e: Entity) => comCadeado(s.world, e) && fold(pastaDoItem(e)) !== s.livre
  const { locks } = s.world
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const soltas = useMemo(() => (locks?.length ? l.filter((e) => !presa(e)) : l), [l, locks, s.livre])
  const n = l.length - soltas.length
  // Limpou a busca: a próxima volta a avisar
  useEffect(() => { if (!n) setVer(false) }, [n])
  if (!n || ver) return [l, null]
  return [soltas, <p className="trancadas mute"><Icone n="segredo" /><span>{n === 1 ? '1 nota está' : `${n} notas estão`} em pasta com cadeado.</span><button className="link" onClick={() => setVer(true)}>Mostrar mesmo assim</button></p>]
}
/** Escolher alguma coisa do mundo pelo nome, ou criar na hora */
export function Pick({ label, kinds, skip = [], create, onPick }: { label: string; kinds?: Kind[]; skip?: string[]; create?: Kind; onPick: (e: Entity) => void }) {
  const s = useStore()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const out = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    window.addEventListener('pointerdown', out)
    return () => window.removeEventListener('pointerdown', out)
  }, [open])
  const [todos, aviso] = useTrancadas(useMemo(() => (open ? search(s.ents.filter((e) => (!kinds || kinds.includes(e.kind)) && !skip.includes(e.id)), q) : []), [open, q, s.ents, kinds, skip]))
  const found = todos.slice(0, 30)
  const done = (e: Entity) => { onPick(e); setOpen(false); setQ('') }
  const fresh = create && q.trim() && !found.some((e) => fold(e.name) === fold(q.trim()))
  return (
    <div className="pick" ref={box}>
      <button className="btn small" aria-expanded={open} onClick={() => setOpen(!open)}><Icone n="mais" />{label}</button>
      {open && (
        <div className="pop" onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false) } if (e.key === 'Enter' && found[0]) { e.preventDefault(); done(found[0]) } }}>
          <input className="input" autoFocus placeholder="Procurar…" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="opts">
            {(q.trim() || !found.length) && aviso}
            {found.map((e) => <button key={e.id} onClick={() => done(e)}><Face e={e} /><span>{e.name}<small>{sectionOf(e.kind).one}</small></span></button>)}
            {fresh && <button onClick={() => done(s.create(create, q.trim()))}><span>Criar "{q.trim()}"<small>{sectionOf(create).one}</small></span></button>}
            {!found.length && !fresh && !aviso && <p className="mute">Nada com esse nome.</p>}
          </div>
        </div>
      )}
    </div>
  )
}
export function WhoKnows({ who, onChange }: { who: Who; onChange: (w: Who) => void }) {
  const { pjs } = useStore()
  const ids = pjs.map((p) => p.id)
  return (
    <div className="who" role="group" aria-label="Quem sabe">
      <button aria-pressed={who === 'mesa'} onClick={() => onChange(who === 'mesa' ? [] : 'mesa')}>Mesa toda</button>
      {pjs.map((p) => <button key={p.id} aria-pressed={who === 'mesa' || who.includes(p.id)} onClick={() => onChange(toggleWho(who, p.id, ids))}>{p.name}</button>)}
      {who !== 'mesa' && !who.length && <span>Só você</span>}
    </div>
  )
}
/** Coberto até clicar, para ninguém ler por cima do ombro */
export function Secret({ children, what = 'Segredo' }: { children: ReactNode; what?: string }) {
  const [on, setOn] = useState(false)
  return on ? <div className="secret on">{children}<button className="btn small" onClick={() => setOn(false)}><Icone n="segredo" />Cobrir</button></div> : <button className="secret" onClick={() => setOn(true)}><Icone n="segredo" />{what}: clique para ver</button>
}
/** Com `solta`, só recebe imagem arrastada: o clique fica para o que está dentro */
export function ImageDrop({ name, onImage, children, className, solta, guardar, varias, dica }: { name: string; onImage: (file: string) => void; guardar?: (name: string, file: File) => Promise<string | undefined>; children: ReactNode; className?: string; solta?: boolean; /** Aceita vários arquivos de uma vez */ varias?: boolean; dica?: string }) {
  const s = useStore()
  const [over, setOver] = useState(false)
  const take = async (f?: File | null) => { if (f) { const n = await (guardar ?? s.addImage)(name, f); if (n) onImage(n) } }
  const todos = async (l: Iterable<File>) => { for (const f of varias ? [...l] : [...l].slice(0, 1)) await take(f) }
  const Tag = solta ? 'div' : 'label'
  return (
    <Tag className={`drop ${over ? 'over ' : ''}${className ?? ''}`} tabIndex={solta ? undefined : 0} title={solta ? undefined : dica ?? 'Clique, arraste ou cole uma imagem'}
      onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void todos(e.dataTransfer.files) }}
      onPaste={(e) => void todos(e.clipboardData.files)}>
      {children}
      {!solta && <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" multiple={varias} onChange={(e) => { void todos([...(e.target.files ?? [])]); e.target.value = '' }} />}
    </Tag>
  )
}
