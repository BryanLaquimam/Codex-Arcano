import { useEffect, useMemo, useRef, useState } from 'react'
import { acharFichas, type Ficha } from '@shared/compendio'
import { sectionOf } from '@shared/modelo'
import { useComp } from '../acervo'
import { formAberto, useStore } from '../estado'
import { Icone } from './Icone'
import { Confirm, Face, Modal } from './pecas'
import { Rich } from './Texto'

const swap = <T,>(l: T[], i: number, v: T) => l.map((x, k) => (k === i ? v : x))
export function FichaCorpo({ f }: { f: Ficha }) {
  const c = useComp()
  const s = useStore()
  const book = c.acervo.books.find((b) => b.id === f.book)
  return (
    <div className="ficha">
      {f.fields.length > 0 && <dl className="stats">{f.fields.map((x, i) => <div key={i}><dt>{x.label}</dt><dd>{x.value}</dd></div>)}</dl>}
      {f.text ? <Rich text={f.text} /> : !f.fields.length && <p className="mute">Sem texto.</p>}
      <p className="fonte mute">{f.source}{f.page ? `, página ${f.page}` : ''}{book && f.page && <button className="btn small" onClick={() => s.go({ view: 'livro', id: book.id, page: f.page })}><Icone n="historia" />Abrir no livro</button>}</p>
    </div>
  )
}
/** Criar ou editar: só grava em Salvar, e pergunta se sair com mudanças */
export function FichaForm({ start, title, onClose, onSaved }: { start: Ficha; title: string; onClose: () => void; onSaved: (f: Ficha) => void }) {
  const c = useComp()
  const seed = useMemo(() => { const want = start.fields.length ? [] : c.acervo.cats.find((x) => x.id === start.cat)?.fields ?? []; return { ...start, fields: [...start.fields, ...want.filter((l) => !start.fields.some((f) => f.label === l)).map((label) => ({ label, value: '' }))] } }, [start, c.acervo.cats])
  const [f, setF] = useState(seed)
  const [ask, setAsk] = useState(false)
  const [busy, setBusy] = useState(false)
  const [extra, setExtra] = useState('')
  const set = (p: Partial<Ficha>) => setF((x) => ({ ...x, ...p }))
  const dirty = JSON.stringify(f) !== JSON.stringify(seed)
  useEffect(() => { formAberto.current = dirty; return () => { formAberto.current = false } }, [dirty])
  const leave = () => (dirty ? setAsk(true) : onClose())
  const setCat = (cat: string) => { const want = start.fields.length ? [] : c.acervo.cats.find((x) => x.id === cat)?.fields ?? []; set({ cat, fields: [...f.fields.filter((x) => x.value.trim()), ...want.filter((l) => !f.fields.some((x) => x.label === l && x.value.trim())).map((label) => ({ label, value: '' }))] }) }
  const save = async () => {
    if (!f.name.trim() || busy) return
    setBusy(true)
    const n = await c.save({ ...f, name: f.name.trim(), fields: f.fields.filter((x) => x.value.trim()), updated: Date.now() }, start.id ? start.cat : undefined)
    setBusy(false)
    if (n) onSaved(n)
  }
  return (
    <Modal title={title} wide onClose={leave}>
      <form className="fichaform" onSubmit={(e) => { e.preventDefault(); void save() }}>
        <div className="duo"><label>Nome<input className="input" value={f.name} onChange={(e) => set({ name: e.target.value })} /></label><label>Categoria<select className="input" value={f.cat} onChange={(e) => setCat(e.target.value)}>{c.acervo.cats.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label></div>
        <div className="campos">{f.fields.map((x, i) => <label key={i}>{x.label}<input className="input" value={x.value} onChange={(e) => set({ fields: swap(f.fields, i, { ...x, value: e.target.value }) })} /></label>)}</div>
        <div className="maiscampo"><input className="input" placeholder="Nome de outro campo" aria-label="Nome de outro campo" value={extra} onChange={(e) => setExtra(e.target.value)} /><button type="button" className="btn" disabled={!extra.trim() || f.fields.some((x) => x.label === extra.trim())} onClick={() => { set({ fields: [...f.fields, { label: extra.trim(), value: '' }] }); setExtra('') }}>Adicionar campo</button></div>
        <label>{f.cat === 'tabelas' ? 'Opções, uma por linha' : 'Texto'}<textarea className="input long" value={f.text} onChange={(e) => set({ text: e.target.value })} /></label>
        <div className="duo"><label>De onde veio<input className="input" value={f.source} onChange={(e) => set({ source: e.target.value })} /></label><label>Página<input className="input" type="number" min={1} value={f.page ?? ''} onChange={(e) => set({ page: Number(e.target.value) || undefined })} /></label></div>
        <footer><button type="button" className="btn" onClick={leave}>Cancelar</button><button className="btn primary" disabled={!f.name.trim() || busy}><Icone n="feito" />Salvar</button></footer>
      </form>
      {ask && <Confirm title="Sair sem salvar?" text="O que você mudou nesta ficha se perde." ok="Não salvar" onYes={onClose} onClose={() => setAsk(false)} />}
    </Modal>
  )
}
const LIVRO = /^livro:([a-z0-9-]+):(\d+)$/
/** Fichas e páginas de livro ligadas a alguma coisa do mundo */
export function Refs({ refs, onChange }: { refs: string[]; onChange?: (r: string[]) => void }) {
  const c = useComp()
  const s = useStore()
  const [see, setSee] = useState<Ficha>()
  useEffect(() => { if (refs.length) c.load() }, [refs.length, c])
  return (
    <>
      <div className="chips">
        {refs.map((r) => {
          const m = r.match(LIVRO)
          const f = m ? undefined : c.find(r)
          const b = m && c.acervo.books.find((x) => x.id === m[1])
          const label = f?.name ?? (b ? `${b.name}, p. ${m[2]}` : c.ready ? 'Não está mais no compêndio' : '…')
          return <span className="chip" key={r}><button disabled={!f && !b} onClick={() => (f ? setSee(f) : b && s.go({ view: 'livro', id: b.id, page: Number(m![2]) }))}><span className="face vazio" aria-hidden><Icone n={f ? 'nota' : 'historia'} /></span>{label}</button>{onChange && <button className="x" aria-label={`Tirar ${label}`} onClick={() => onChange(refs.filter((x) => x !== r))}><Icone n="fechar" /></button>}</span>
        })}
        {onChange && <PickFicha skip={refs} onPick={(f) => onChange([...refs, f.cat + '/' + f.id])} />}
      </div>
      {see && <Modal title={see.name} wide onClose={() => setSee(undefined)}><FichaCorpo f={see} /><footer><button className="btn" onClick={() => { setSee(undefined); s.go({ view: 'ficha', id: see.cat + '/' + see.id }) }}>Abrir página</button></footer></Modal>}
    </>
  )
}
export function PickFicha({ skip, onPick, cat }: { skip: string[]; onPick: (f: Ficha) => void; cat?: string }) {
  const c = useComp()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { if (!open) return; const out = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false); window.addEventListener('pointerdown', out); return () => window.removeEventListener('pointerdown', out) }, [open])
  const found = useMemo(() => (open ? acharFichas(c.fichas, q).filter((f) => (!cat || f.cat === cat) && !skip.includes(f.cat + '/' + f.id)).slice(0, 30) : []), [open, q, c.fichas, skip, cat])
  const done = (f: Ficha) => { onPick(f); setOpen(false); setQ('') }
  return (
    <div className="pick" ref={box}><button className="btn small" aria-expanded={open} onClick={() => { c.load(); setOpen(!open) }}><Icone n="mais" />Do compêndio</button>
      {open && <div className="pop" onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false) } if (e.key === 'Enter' && found[0]) { e.preventDefault(); done(found[0]) } }}><input className="input" autoFocus placeholder="Procurar…" value={q} onChange={(e) => setQ(e.target.value)} /><div className="opts">{found.map((f) => <button key={f.cat + f.id} onClick={() => done(f)}><span>{f.name}<small>{c.acervo.cats.find((x) => x.id === f.cat)?.one} · {f.source}</small></span></button>)}{!found.length && <p className="mute">{!c.ready ? 'Abrindo…' : c.fichas.length ? 'Nada com esse nome.' : 'O compêndio deste mundo está vazio.'}</p>}</div></div>}
    </div>
  )
}
export function UsadaEm({ r }: { r: string }) {
  const s = useStore()
  const l = s.ents.filter((e) => e.refs?.some((x) => x === r))
  return l.length ? <section><h2>Usada em</h2><div className="ligas">{l.map((e) => <div className="liga" key={e.id}><button className="quem" onClick={() => s.open(e.id)}><Face e={e} /><b>{e.name}</b></button><span className="mute">{sectionOf(e.kind).one}</span></div>)}</div></section> : null
}
