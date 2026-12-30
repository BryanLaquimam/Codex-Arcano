import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { acharFichas, blankFicha, MODELOS, numero, TABELAS, val, type Categoria, type Ficha } from '@shared/compendio'
import { SRD, SRD_KINDS, type SrdId, type SrdKind } from '@shared/importar'
import { freeId, type World } from '@shared/modelo'
import { useComp, type Filtro } from '../acervo'
import { plain, useStore } from '../estado'
import { FichaCorpo, FichaForm, UsadaEm } from '../pecas/Ficha'
import { LevarFoundry } from '../pecas/Levar'
import { Icone } from '../pecas/Icone'
import { Confirm, Modal } from '../pecas/pecas'

const soma = (r: { added: number; repeated: number }) => `${r.added} ${r.added === 1 ? 'ficha entrou' : 'fichas entraram'}${r.repeated ? `, ${r.repeated} já existiam` : ''}`
/** Campos com poucas respostas diferentes viram filtro */
function filtros(l: Ficha[], cat?: Categoria): [string, string[]][] {
  if (!cat || l.length < 8) return []
  const out: [string, string[]][] = []
  for (const label of cat.fields) {
    const m = new Set<string>()
    for (const f of l) { const v = val(f, label); if (v) m.add(v); if (m.size > 40) break }
    if (m.size > 1 && m.size <= 40 && m.size < l.length * 0.7) out.push([label, [...m].sort((a, b) => { const [x, y] = [numero(a), numero(b)]; return Number.isNaN(x) || Number.isNaN(y) ? a.localeCompare(b, 'pt-BR') : x - y })])
  }
  return out.slice(0, 4)
}
export function Compendio() {
  const c = useComp()
  const s = useStore()
  useEffect(() => c.load(), [c])
  const [f, setF] = useState<Filtro>(c.filtro.current)
  const [modal, setModal] = useState<'trazer' | 'cats' | 'nova' | 'modelos' | 'levar'>()
  const box = useRef<HTMLElement>(null)
  const put = (p: Partial<Filtro>) => setF((x) => ({ ...x, n: 200, top: 0, ...p }))
  // Volta para onde estava na lista
  useEffect(() => { c.filtro.current = { ...f, top: c.filtro.current.top } }, [f, c])
  useEffect(() => {
    const main = box.current?.closest('.main')
    if (!main || !c.ready) return
    main.scrollTop = c.filtro.current.top
    const keep = () => { c.filtro.current.top = main.scrollTop }
    main.addEventListener('scroll', keep, { passive: true })
    return () => main.removeEventListener('scroll', keep)
  }, [c.ready, c.filtro])
  const q = useDeferredValue(f.q)
  const count = useMemo(() => { const m: Record<string, number> = {}; c.fichas.forEach((x) => (m[x.cat] = (m[x.cat] ?? 0) + 1)); return m }, [c.fichas])
  const inCat = useMemo(() => c.fichas.filter((x) => !f.cat || x.cat === f.cat).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')), [c.fichas, f.cat])
  const cat = c.acervo.cats.find((x) => x.id === f.cat)
  const facets = useMemo(() => filtros(inCat, cat), [inCat, cat])
  const shown = useMemo(() => acharFichas(inCat.filter((x) => Object.entries(f.by).every(([k, v]) => !v || val(x, k) === v)), q), [inCat, f.by, q])
  const none = !c.fichas.length && !c.acervo.books.length
  const add = () => (c.acervo.cats.length ? setModal('nova') : setModal('modelos'))
  return (
    <section className="lista compendio" ref={box}>
      <header className="topo"><h1>Compêndio</h1>{c.fichas.length > 0 && <input className="input" type="search" placeholder="Procurar no compêndio" aria-label="Procurar no compêndio" value={f.q} onChange={(e) => put({ q: e.target.value })} />}<button className="btn" onClick={() => setModal('trazer')}><Icone n="pasta" />Trazer material</button>{c.fichas.length > 0 && <button className="btn" onClick={() => setModal('levar')}><Icone n="mapa" />Levar para o Foundry</button>}<button className="btn primary" onClick={add}><Icone n="mais" />Nova ficha</button></header>
      {!c.ready ? <p className="mute">Abrindo…</p> : <>
        {c.acervo.books.length > 0 && <div className="livros">{c.acervo.books.map((b) => <button key={b.id} className="btn" onClick={() => s.go({ view: 'livro', id: b.id, page: b.last })}><Icone n="historia" />{b.name}<small className="mute">{b.pages} páginas</small></button>)}</div>}
        {c.acervo.cats.length > 0 && <div className="filtros"><button aria-pressed={!f.cat} onClick={() => put({ cat: '', by: {} })}>Tudo</button>{c.acervo.cats.map((x) => <button key={x.id} aria-pressed={f.cat === x.id} onClick={() => put({ cat: x.id, by: {} })}>{x.label} <small>{count[x.id] ?? 0}</small></button>)}<button onClick={() => setModal('cats')}><Icone n="nota" />Categorias</button></div>}
        {facets.length > 0 && <div className="facetas">{facets.map(([k, l]) => <label key={k}>{k}<select className="input" value={f.by[k] ?? ''} onChange={(e) => put({ by: { ...f.by, [k]: e.target.value } })}><option value="">Todos</option>{l.map((v) => <option key={v}>{v}</option>)}</select></label>)}</div>}
        {none ? <div className="zero"><h2>O que os seus jogos usam, num lugar só</h2><p>Magias, criaturas, itens e regras de qualquer sistema. Traga de um PDF, de arquivos do 5etools, do SRD público de D&D, ou escreva você.</p><div className="chips"><button className="btn primary" onClick={() => setModal('trazer')}><Icone n="pasta" />Trazer material</button><button className="btn" onClick={add}><Icone n="mais" />Escrever uma ficha</button></div></div>
          : !shown.length ? <p className="mute">Nada encontrado.</p>
          : <div className="linhas">{shown.slice(0, f.n).map((x) => <div className="linha" key={x.cat + x.id}><button className="corpo" onClick={() => s.go({ view: 'ficha', id: x.cat + '/' + x.id })}><b>{x.name}</b><span className="mute">{[!f.cat && c.acervo.cats.find((y) => y.id === x.cat)?.one, ...x.fields.slice(0, 3).map((y) => `${y.label} ${y.value}`)].filter(Boolean).join(' · ')}</span><small className="mute">{x.source}</small></button></div>)}
            {shown.length > f.n && <button className="btn" onClick={() => setF((x) => ({ ...x, n: x.n + 200 }))}>Mostrar mais ({shown.length - f.n})</button>}</div>}
        {c.acervo.credits.length > 0 && <footer className="creditos mute">{c.acervo.credits.map((t) => <p key={t}>{t}</p>)}</footer>}
      </>}
      {modal === 'trazer' && <Trazer onClose={() => setModal(undefined)} />}
      {modal === 'levar' && <LevarFoundry onClose={() => setModal(undefined)} />}
      {modal === 'cats' && <Categorias onClose={() => setModal(undefined)} />}
      {modal === 'modelos' && <Modelos onClose={() => setModal(undefined)} onDone={() => setModal('nova')} />}
      {modal === 'nova' && <FichaForm title="Nova ficha" start={blankFicha(f.cat || c.acervo.cats[0].id, '', '')} onClose={() => setModal(undefined)} onSaved={(n) => { setModal(undefined); s.go({ view: 'ficha', id: n.cat + '/' + n.id }) }} />}
    </section>
  )
}
export function Modelos({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const c = useComp()
  return <Modal title="Como é o seu jogo?" onClose={onClose}><p>Escolha por onde começar. Dá para mudar tudo depois.</p><div className="opcoes">{MODELOS.map((m) => <button key={m.id} className="btn" onClick={() => void c.setCats([...m.cats, TABELAS]).then((ok) => ok && onDone())}><b>{m.name}</b><small>{m.about}</small></button>)}</div></Modal>
}
function Categorias({ onClose }: { onClose: () => void }) {
  const c = useComp()
  const [l, setL] = useState(() => c.acervo.cats.map((x) => ({ ...x, txt: x.fields.join(', ') })))
  const put = (i: number, p: Partial<(typeof l)[number]>) => setL(l.map((x, k) => (k === i ? { ...x, ...p } : x)))
  const has = (id: string) => c.fichas.some((f) => f.cat === id)
  const save = async () => { if (await c.setCats(l.filter((x) => x.label.trim()).map(({ txt, ...x }) => ({ ...x, label: x.label.trim(), one: x.one.trim() || x.label.trim(), fields: [...new Set(txt.split(',').map((t) => t.trim()).filter(Boolean))] })))) onClose() }
  return (
    <Modal title="Categorias" wide onClose={onClose}><p>Cada categoria tem os campos que você quiser, separados por vírgula.</p>
      <div className="cats">{l.map((x, i) => <div key={x.id}><input className="input" aria-label="Nome da categoria" placeholder="Magias" value={x.label} onChange={(e) => put(i, { label: e.target.value })} /><input className="input" aria-label="Nome de uma só" placeholder="Magia" value={x.one} onChange={(e) => put(i, { one: e.target.value })} /><input className="input" aria-label="Campos" placeholder="Nível, Alcance" value={x.txt} onChange={(e) => put(i, { txt: e.target.value })} /><button className="btn small perigo" disabled={has(x.id)} title={has(x.id) ? 'Ainda tem fichas' : ''} aria-label={`Tirar ${x.label}`} onClick={() => setL(l.filter((_, k) => k !== i))}><Icone n="excluir" /></button></div>)}</div>
      <button className="btn small" onClick={() => setL([...l, { id: freeId('categoria', (id) => l.some((x) => x.id === id)), label: '', one: '', fields: [], txt: '' }])}><Icone n="mais" />Categoria</button>
      <footer><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" onClick={() => void save()}><Icone n="feito" />Salvar</button></footer></Modal>
  )
}
const KINDS: Record<SrdKind, string> = { spells: 'Magias', creatures: 'Criaturas', magicitems: 'Itens mágicos' }
function Trazer({ onClose }: { onClose: () => void }) {
  const c = useComp()
  const s = useStore()
  const [busy, setBusy] = useState('')
  const [srd, setSrd] = useState<SrdId>('srd-2024')
  const [kinds, setKinds] = useState(Object.keys(SRD_KINDS) as SrdKind[])
  const [worlds, setWorlds] = useState<World[]>([])
  const [other, setOther] = useState('')
  useEffect(() => { void window.api.worlds().then((r) => setWorlds(r.worlds.filter((w) => w.id !== s.world.id))) }, [s.world.id])
  const run = async (msg: string, act: () => Promise<string>) => { setBusy(msg); try { const t = await act(); await c.reload(); s.say(t); onClose() } catch (e) { s.say(plain(e), true); setBusy('') } }
  const pdf = (file: File) => run('Abrindo o livro…', async () => {
    const { lerTudo } = await import('../pecas/pdf')
    const data = new Uint8Array(await file.arrayBuffer())
    const r = await lerTudo(data.slice(), (n, all) => setBusy(`Lendo página ${n} de ${all}`))
    setBusy('Guardando…')
    const b = await window.api.addBook(s.world.id, file.name.replace(/\.pdf$/i, ''), data, r.pages, r.count)
    if (b.scanned) return 'Livro guardado. As páginas são só imagem, então dá para folhear, mas não para procurar.'
    return 'Livro guardado. Abra e selecione um texto para virar ficha.'
  })
  return (
    <Modal title="Trazer material" wide onClose={() => !busy && onClose()}>
      {busy ? <p role="status" className="espera">{busy}</p> : <div className="fontes">
        <section><h3>Livro em PDF</h3><p>De qualquer sistema. Dá para ler, procurar e transformar trechos em fichas.</p><label className="btn"><Icone n="historia" />Escolher PDF<input type="file" accept="application/pdf" onChange={(e) => { const f = e.target.files?.[0]; if (f) void pdf(f) }} /></label></section>
        <section><h3>Arquivos do 5etools</h3><p>Os <code>.json</code> que você já tem no computador. Pode escolher vários.</p><label className="btn"><Icone n="pasta" />Escolher arquivos<input type="file" accept=".json,application/json" multiple onChange={(e) => { const l = [...(e.target.files ?? [])]; if (l.length) void run('Lendo os arquivos…', async () => { const r = await window.api.import5etools(s.world.id, await Promise.all(l.map((f) => f.text()))); return soma(r) + (r.missing ? `. ${r.missing} dependem de outro arquivo ou de uma montagem que não faço, e ficaram de fora` : '') }) }} /></label></section>
        <section><h3>SRD público de D&D</h3><p>Baixado agora do Open5e, em inglês. É a parte gratuita das regras.</p><div className="chips"><select className="input" aria-label="Edição" value={srd} onChange={(e) => setSrd(e.target.value as SrdId)}>{(Object.keys(SRD) as SrdId[]).map((k) => <option key={k} value={k}>{k === 'srd-2014' ? 'Regras de 2014' : 'Regras de 2024'}</option>)}</select>{(Object.keys(KINDS) as SrdKind[]).map((k) => <label className="check" key={k}><input type="checkbox" checked={kinds.includes(k)} onChange={(e) => setKinds(e.target.checked ? [...kinds, k] : kinds.filter((x) => x !== k))} /> {KINDS[k]}</label>)}</div><button className="btn" disabled={!kinds.length} onClick={() => void run('Baixando do Open5e…', async () => soma(await window.api.importSrd(s.world.id, srd, kinds)))}><Icone n="baixo" />Baixar</button></section>
        {worlds.length > 0 && <section><h3>De outro mundo seu</h3><p>Copia as categorias e as fichas. Os PDFs não vão junto.</p><div className="chips"><select className="input" aria-label="Mundo" value={other} onChange={(e) => setOther(e.target.value)}><option value="">Escolha</option>{worlds.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select><button className="btn" disabled={!other} onClick={() => void run('Copiando…', async () => soma(await window.api.copyCompendium(s.world.id, other)))}><Icone n="mundo" />Copiar</button></div></section>}
      </div>}
    </Modal>
  )
}
export function PaginaFicha({ id }: { id: string }) {
  const c = useComp()
  const s = useStore()
  const [edit, setEdit] = useState(false)
  const [levar, setLevar] = useState(false)
  const [ask, setAsk] = useState(false)
  useEffect(() => c.load(), [c])
  const f = c.find(id)
  if (!f) return <p className="mute">{c.ready ? 'Essa ficha não existe mais.' : 'Abrindo…'}</p>
  return (
    <article className="item largo pagficha"><div className="dados">
      <header><h1>{f.name}</h1><p className="mute">{c.acervo.cats.find((x) => x.id === f.cat)?.one}</p></header>
      <FichaCorpo f={f} /><UsadaEm r={id} />
      <footer className="fim"><button className="btn" onClick={() => setEdit(true)}><Icone n="nota" />Editar</button><button className="btn" onClick={() => setLevar(true)}><Icone n="mapa" />Levar para o Foundry</button><button className="btn perigo" onClick={() => setAsk(true)}><Icone n="excluir" />Excluir</button></footer></div>
      {levar && <LevarFoundry only={id} onClose={() => setLevar(false)} />}
      {edit && <FichaForm title={`Editar ${f.name}`} start={f} onClose={() => setEdit(false)} onSaved={(n) => { setEdit(false); const r = n.cat + '/' + n.id; if (r !== id) { s.ents.filter((e) => e.refs?.includes(id)).forEach((e) => s.change(e.id, { refs: e.refs!.map((x) => (x === id ? r : x)) })); s.go({ view: 'ficha', id: r }) } }} />}
      {ask && <Confirm title={`Excluir ${f.name}?`} text="Sai do compêndio deste mundo. A versão anterior fica guardada na pasta .historico." ok="Excluir" onClose={() => setAsk(false)} onYes={() => { s.go({ view: 'compendio' }); void c.drop([f]) }} />}
    </article>
  )
}
