import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { blankFicha, TABELAS, type Ficha, type Livro as TLivro } from '@shared/compendio'
import { acharTitulo, campos, juntar, palavras, parecidas, procurarLivro, type Achado, type Linha, type Paginas } from '@shared/livro'
import { useComp } from '../acervo'
import { plain, useStore } from '../estado'
import { FichaForm } from '../pecas/Ficha'
import { Icone } from '../pecas/Icone'
import { Confirm, Modal, Pick } from '../pecas/pecas'
import type { Doc } from '../pecas/pdf'
import { Modelos } from './Compendio'

export function Livro({ id, page }: { id: string; page?: number }) {
  const c = useComp()
  useEffect(() => c.load(), [c])
  const b = c.acervo.books.find((x) => x.id === id)
  return b ? <Leitor key={id} b={b} start={page} /> : <p className="mute">{c.ready ? 'Esse livro não está mais aqui.' : 'Abrindo…'}</p>
}
function Leitor({ b, start }: { b: TLivro; start?: number }) {
  const s = useStore()
  const c = useComp()
  const [doc, setDoc] = useState<Doc>()
  const [text, setText] = useState<Paginas>([])
  const [n, setN] = useState(Math.min(Math.max(start ?? b.last ?? 1, 1), b.pages))
  const [zoom, setZoom] = useState(1)
  const [q, setQ] = useState('')
  const [sel, setSel] = useState('')
  const [ficha, setFicha] = useState<{ f: Ficha; line: number }>()
  const [cats, setCats] = useState<{ f: Ficha; line: number }>()
  const [outras, setOutras] = useState<{ found: Achado[]; model: Ficha }>()
  const [ask, setAsk] = useState(false)
  const [fail, setFail] = useState('')
  const latest = useRef({ b, n })
  latest.current = { b, n }
  useEffect(() => {
    let d: Doc | undefined
    let gone = false
    void (async () => {
      try {
        const [{ abrir }, data] = await Promise.all([import('../pecas/pdf'), window.api.readBook(s.world.id, b.id)])
        d = await abrir(data)
        if (gone) void d.loadingTask.destroy()
        else setDoc(d)
      } catch (e) { if (!gone) setFail(plain(e)) }
    })()
    void window.api.bookText(s.world.id, b.id).then((t) => !gone && setText(t)).catch(() => {})
    return () => { gone = true; if (d) void d.loadingTask.destroy() }
  }, [s.world.id, b.id])
  // Lembra a página ao sair
  const { setBook } = c
  useEffect(() => () => { const x = latest.current; if (x.b.last !== x.n) setBook({ ...x.b, last: x.n }) }, [setBook])
  const go = useCallback((k: number) => { setN(Math.min(Math.max(k, 1), b.pages)); setSel('') }, [b.pages])
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.target instanceof HTMLElement && e.target.closest('input,textarea,select,dialog')) return; if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); go(latest.current.n + 1) } if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(latest.current.n - 1) } }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [go])
  const dq = useDeferredValue(q)
  const hits = useMemo(() => procurarLivro(text, dq), [text, dq])
  const mark = b.marks.find((m) => m.page === n)
  const create = () => {
    const page = text[n - 1] ?? []
    const line = acharTitulo(page, sel)
    const rows = sel.split('\n').map((x) => x.trim()).filter(Boolean)
    const ls = rows.map((t): Linha => page.find((l) => l[0] === t) ?? [t, 0, '', 0])
    const r = campos(ls.slice(1))
    const f: Ficha = { ...blankFicha(c.filtro.current.cat || c.acervo.cats[0]?.id || '', '', rows[0].slice(0, 200)), fields: r.fields, text: juntar(r.rest, palavras([page])), source: b.name, book: b.id, page: n }
    if (c.acervo.cats.length) setFicha({ f, line })
    else setCats({ f, line })
  }
  const saved = (now: Ficha) => {
    const { f, line } = ficha!
    setFicha(undefined)
    s.say(`${now.name} entrou no compêndio`)
    if (line < 0) return
    // Aprende com o exemplo: a mesma letra no título, e os nomes de campo que a pessoa trocou
    const rename = new Map(f.fields.map((x) => [x.label, now.fields.find((y) => y.value === x.value)?.label ?? x.label]))
    const found = parecidas(text, n, line).filter((a) => a.name !== f.name && !c.fichas.some((x) => x.book === b.id && x.page === a.page && x.name === a.name)).map((a) => ({ ...a, fields: a.fields.map((x) => ({ ...x, label: rename.get(x.label) ?? x.label })) }))
    if (found.length) setOutras({ found, model: now })
  }
  return (
    <section className="livro">
      <header className="topo"><h1>{b.name}</h1></header>
      <div className="leitor">
        <aside>
          <input className="input" type="search" placeholder={b.scanned ? 'Páginas só com imagem' : 'Procurar no livro'} disabled={b.scanned} aria-label="Procurar no livro" value={q} onChange={(e) => setQ(e.target.value)} />
          {q.trim() ? <div className="trechos">{hits.map((h, i) => <button key={i} aria-current={h.page === n} onClick={() => go(h.page)}><small>Página {h.page}</small><span>…{h.before}<mark>{h.hit}</mark>{h.after}…</span></button>)}{!hits.length && <p className="mute">Nada encontrado.</p>}</div>
            : <><h2>Marcadores</h2><div className="trechos">{b.marks.map((m) => <button key={m.page} aria-current={m.page === n} onClick={() => go(m.page)}><small>Página {m.page}</small><span>{m.note || 'Sem anotação'}</span></button>)}{!b.marks.length && <p className="mute">Marque uma página para achar rápido.</p>}</div>
              <button className="btn small perigo" onClick={() => setAsk(true)}><Icone n="excluir" />Tirar livro</button></>}
        </aside>
        <div className="pagina">
          <div className="tools">
            <button className="btn small" disabled={n <= 1} aria-label="Página anterior" onClick={() => go(n - 1)}><Icone n="voltar" /></button><label>Página <input className="input mini" type="number" min={1} max={b.pages} value={n} onChange={(e) => e.target.value && go(Number(e.target.value))} /> de {b.pages}</label><button className="btn small" disabled={n >= b.pages} aria-label="Próxima página" onClick={() => go(n + 1)}><span className="vira"><Icone n="voltar" /></span></button>
            <button className="btn small" aria-label="Diminuir" onClick={() => setZoom((z) => Math.max(0.5, z / 1.2))}>−</button><button className="btn small" aria-label="Aumentar" onClick={() => setZoom((z) => Math.min(3, z * 1.2))}><Icone n="mais" /></button>
            <button className="btn small" aria-pressed={!!mark} onClick={() => c.setBook({ ...b, marks: mark ? b.marks.filter((m) => m !== mark) : [...b.marks, { page: n, note: (text[n - 1]?.[0]?.[0] ?? '').slice(0, 60) }].sort((x, y) => x.page - y.page) })}><Icone n="feito" />{mark ? 'Marcada' : 'Marcar'}</button>
            <Pick label="Ligar esta página" onPick={(e) => { const r = `livro:${b.id}:${n}`; if (!e.refs?.includes(r)) s.change(e.id, { refs: [...(e.refs ?? []), r] }); s.say(`Página ligada a ${e.name}`) }} />
            {sel ? <button className="btn small primary" onMouseDown={(e) => e.preventDefault()} onClick={create}><Icone n="mais" />Criar ficha com o texto</button> : !b.scanned && <span className="mute">Selecione um texto, do título ao fim, para criar uma ficha.</span>}
          </div>
          {mark && <input className="input" aria-label="Anotação do marcador" placeholder="Anotação" value={mark.note} onChange={(e) => c.setBook({ ...b, marks: b.marks.map((m) => (m === mark ? { ...m, note: e.target.value } : m)) })} />}
          {fail ? <p className="mute">{fail}</p> : doc ? <Folha doc={doc} n={n} zoom={zoom} onSelect={setSel} /> : <p className="mute">Abrindo o livro…</p>}
        </div>
      </div>
      {cats && <Modelos onClose={() => setCats(undefined)} onDone={() => { setFicha({ ...cats, f: { ...cats.f, cat: 'regras' } }); setCats(undefined) }} />}
      {ficha && <FichaForm title="Nova ficha do livro" start={ficha.f} onClose={() => setFicha(undefined)} onSaved={saved} />}
      {outras && <Outras {...outras} b={b} onClose={() => setOutras(undefined)} />}
      {ask && <Confirm title={`Tirar ${b.name}?`} text="O PDF vai para a Lixeira. As fichas que você criou dele continuam." ok="Tirar" onClose={() => setAsk(false)} onYes={() => { latest.current.b = { ...b, last: n }; void window.api.dropBook(s.world.id, b.id).then(c.reload).then(() => s.go({ view: 'compendio' })).catch((e) => s.say(plain(e), true)) }} />}
    </section>
  )
}
function Folha({ doc, n, zoom, onSelect }: { doc: Doc; n: number; zoom: number; onSelect: (t: string) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0)
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width))); if (box.current) o.observe(box.current); return () => o.disconnect() }, [])
  useEffect(() => {
    if (!w || !box.current) return
    const el = box.current
    let off = false
    let stop: (() => void) | undefined
    void (async () => {
      const { TextLayer } = await import('../pecas/pdf')
      const page = await doc.getPage(n)
      if (off) return
      const one = page.getViewport({ scale: 1 })
      const vp = page.getViewport({ scale: (Math.min(w, 1000) / one.width) * zoom })
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const cv = document.createElement('canvas')
      cv.width = Math.floor(vp.width * dpr)
      cv.height = Math.floor(vp.height * dpr)
      const task = page.render({ canvas: cv, viewport: vp, transform: dpr === 1 ? undefined : [dpr, 0, 0, dpr, 0, 0] })
      stop = () => task.cancel()
      await task.promise
      if (off) return
      const sheet = document.createElement('div')
      sheet.className = 'folhapdf'
      sheet.style.width = vp.width + 'px'
      sheet.style.height = vp.height + 'px'
      sheet.style.setProperty('--total-scale-factor', String(vp.scale))
      const layer = document.createElement('div')
      layer.className = 'textLayer'
      sheet.append(cv, layer)
      // Só troca quando a página nova está pronta: sem piscar
      el.replaceChildren(sheet)
      const tl = new TextLayer({ textContentSource: page.streamTextContent(), container: layer, viewport: vp })
      stop = () => tl.cancel()
      await tl.render()
      if (!off && n < doc.numPages) void doc.getPage(n + 1)
    })().catch((e: Error) => { if (!off && !/Cancel|Abort/.test(e.name)) el.textContent = 'Não consegui desenhar esta página.' })
    return () => { off = true; stop?.() }
  }, [doc, n, zoom, w])
  const pick = () => { const g = window.getSelection(); onSelect(g && !g.isCollapsed && box.current?.contains(g.anchorNode) ? g.toString().trim() : '') }
  return <div className="tela" ref={box} onPointerUp={() => setTimeout(pick)} onKeyUp={pick} />
}
function Outras({ found, model, b, onClose }: { found: Achado[]; model: Ficha; b: TLivro; onClose: () => void }) {
  const c = useComp()
  const s = useStore()
  const [from, setFrom] = useState(found[0].page)
  const [to, setTo] = useState(found.at(-1)!.page)
  const [off, setOff] = useState(new Set<number>())
  const [see, setSee] = useState<number>()
  const [busy, setBusy] = useState(false)
  const list = found.map((a, i) => ({ a, i })).filter(({ a }) => a.page >= from && a.page <= to)
  const on = list.filter(({ i }) => !off.has(i))
  const save = async () => {
    setBusy(true)
    try {
      const r = await window.api.addFichas(s.world.id, on.map(({ a }) => ({ ...model, id: '', name: a.name, page: a.page, fields: a.fields, text: a.text, book: b.id, source: b.name, updated: Date.now(), hasRaw: undefined, edited: undefined })))
      await c.reload()
      s.say(`${r.added} fichas entraram${r.repeated ? `, ${r.repeated} já existiam` : ''}`)
      onClose()
    } catch (e) { s.say(plain(e), true); setBusy(false) }
  }
  const cat = c.acervo.cats.find((x) => x.id === model.cat) ?? TABELAS
  return (
    <Modal title="Achei outras parecidas" wide onClose={onClose}>
      <p>Têm o título na mesma letra de {model.name}. Confira e desmarque o que não é {cat.one.toLowerCase()}.</p>
      <div className="chips"><label className="check">Da página <input className="input mini" type="number" value={from} onChange={(e) => setFrom(Number(e.target.value))} /></label><label className="check">até <input className="input mini" type="number" value={to} onChange={(e) => setTo(Number(e.target.value))} /></label><button className="btn small" onClick={() => setOff(on.length ? new Set(found.keys()) : new Set())}>{on.length ? 'Desmarcar tudo' : 'Marcar tudo'}</button></div>
      <div className="achados">{list.slice(0, 600).map(({ a, i }) => <div key={i}><label className="check"><input type="checkbox" checked={!off.has(i)} onChange={() => setOff((x) => { const y = new Set(x); if (!y.delete(i)) y.add(i); return y })} /> <b>{a.name}</b></label><small className="mute">p. {a.page}{a.fields.length ? ` · ${a.fields.length} campos` : ''}</small><button className="btn small" aria-expanded={see === i} onClick={() => setSee(see === i ? undefined : i)}>Ver</button>{see === i && <div className="ver">{a.fields.map((f, k) => <p key={k}><b>{f.label}:</b> {f.value}</p>)}<p>{a.text.slice(0, 1500)}</p></div>}</div>)}</div>
      <footer><button className="btn" onClick={onClose}>Agora não</button><button className="btn primary" disabled={!on.length || busy} onClick={() => void save()}><Icone n="feito" />Guardar {on.length} fichas</button></footer>
    </Modal>
  )
}
