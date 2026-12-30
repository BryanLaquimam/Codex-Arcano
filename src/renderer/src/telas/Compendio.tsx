import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { acharFichas, blankFicha, MODELOS, TABELAS, type Ficha } from '@shared/compendio'
import { eixoInicial, eixos, escreverOnde, facetas, filtrar, lerOnde, type Onde } from '@shared/estante'
import { SRD, SRD_KINDS, type SrdId, type SrdKind } from '@shared/importar'
import { freeId, type World } from '@shared/modelo'
import { PAGINA, semFiltro, useComp, type Filtro, type Lugar } from '../acervo'
import { plain, useStore } from '../estado'
import { abrirLivro, Codice, cor, encher, Escolha, fichas, Linha, Prateleira, tomoDe } from '../pecas/Estante'
import { FichaCorpo, FichaForm, UsadaEm } from '../pecas/Ficha'
import { LevarFoundry } from '../pecas/Levar'
import { Icone } from '../pecas/Icone'
import { Confirm, Modal } from '../pecas/pecas'

const soma = (r: { added: number; repeated: number }) => `${r.added} ${r.added === 1 ? 'ficha entrou' : 'fichas entraram'}${r.repeated ? `, ${r.repeated} já existiam` : ''}`
const SO_LISTA = '*lista'
const MODO = 'compendio-modo', AGRUPAR = 'compendio-agrupar'
const lerModo = () => (localStorage.getItem(MODO) === 'lista' ? 'lista' : 'estante')
/** Que campo a pessoa escolheu para arrumar cada categoria de cada mundo */
const lerAgrupar = (): Record<string, string> => { try { const x: unknown = JSON.parse(localStorage.getItem(AGRUPAR) ?? '{}'); return x && typeof x === 'object' ? (x as Record<string, string>) : {} } catch { return {} } }
/** Distância até o topo do que rola, sem contar a animação de entrada do tema */
const altura = (el: HTMLElement, main: HTMLElement) => { let y = 0; for (let x: Element | null = el; x instanceof HTMLElement && x !== main && main.contains(x); x = x.offsetParent) y += x.offsetTop; return y }
const porNome = (a: Ficha, b: Ficha) => a.name.localeCompare(b.name, 'pt-BR')

export function Compendio({ onde: rota }: { onde?: string }) {
  const c = useComp()
  const s = useStore()
  useEffect(() => c.load(), [c])
  const [modo, setModo] = useState<'estante' | 'lista'>(lerModo)
  const [agrupa, setAgrupa] = useState(lerAgrupar)
  const [modal, setModal] = useState<'trazer' | 'cats' | 'nova' | 'modelos' | 'levar'>()
  const box = useRef<HTMLElement>(null)
  const { cats, books, credits } = c.acervo

  // Cada lugar (a estante, uma categoria, um livro aberto, a lista) lembra a própria busca, filtros e rolagem
  const chave = rota ?? (modo === 'lista' ? SO_LISTA : '')
  const lugar = useCallback((k: string): Lugar => { let l = c.lugares.current.get(k); if (!l) c.lugares.current.set(k, (l = semFiltro())); return l }, [c.lugares])
  const [estado, setEstado] = useState<{ chave: string; f: Filtro }>(() => ({ chave, f: { ...lugar(chave) } }))
  const f: Filtro = estado.chave === chave ? estado.f : { ...lugar(chave) }
  if (estado.chave !== chave) setEstado({ chave, f })
  const put = (p: Partial<Filtro>) => { const n = { q: f.q, cat: f.cat, by: f.by, n: PAGINA, ...p }; Object.assign(lugar(chave), n); setEstado({ chave, f: n }) }

  const onde = useMemo(() => lerOnde(rota), [rota])
  const cat = cats.find((x) => x.id === onde.cat)
  const lista = !cat && modo === 'lista'
  useEffect(() => { c.catAtual.current = cat?.id ?? (lista ? f.cat : '') }, [c.catAtual, cat, lista, f.cat])

  const ordenadas = useMemo(() => [...c.fichas].sort(porNome), [c.fichas])
  const porCat = useMemo(() => { const m = new Map<string, Ficha[]>(); for (const x of ordenadas) { const l = m.get(x.cat); if (l) l.push(x); else m.set(x.cat, [x]) } return m }, [ordenadas])
  const daCat = useMemo(() => (cat && porCat.get(cat.id)) ?? [], [porCat, cat])
  const jeitos = useMemo(() => eixos(daCat, cat), [daCat, cat])
  const prefere = cat && agrupa[s.world.id + '/' + cat.id]
  const eixo = jeitos.find((x) => x.label === (onde.label ?? prefere)) ?? eixoInicial(jeitos)
  const iGrupo = eixo && onde.label === eixo.label ? eixo.grupos.findIndex((g) => g.key === onde.key) : -1
  const grupo = eixo?.grupos[iGrupo]

  const q = useDeferredValue(f.q)
  const procura = q.trim()
  // Na estante a busca vale para tudo; na lista ela respeita a categoria escolhida
  const naLista = useMemo(() => (lista ? (f.cat ? porCat.get(f.cat) ?? [] : ordenadas) : []), [lista, f.cat, porCat, ordenadas])
  const itens = lista ? naLista : grupo?.itens ?? (cat && !eixo ? daCat : [])
  const daLista = lista ? cats.find((x) => x.id === f.cat) : cat
  const filtros = useMemo(() => (daLista ? facetas(itens, daLista, eixo && grupo && { label: eixo.label, grupo }) : []), [itens, daLista, eixo, grupo])
  const mostra = useMemo(() => {
    const l = lista ? filtrar(itens, f.by) : procura ? ordenadas : filtrar(itens, f.by)
    return acharFichas(l, procura)
  }, [lista, itens, f.by, procura, ordenadas])

  // Volta para o mesmo lugar da rolagem e para o que estava escolhido
  const origem = useRef<DOMRect>(undefined)
  const abrindo = useRef<'categoria' | 'livro'>(undefined)
  const saindo = useRef(false)
  const antes = useRef(chave)
  useLayoutEffect(() => {
    const main = box.current?.closest<HTMLElement>('.main')
    if (!main || !c.ready) return
    let quadro = 0
    const veio = antes.current, novo = abrindo.current, l = lugar(chave)
    antes.current = chave
    abrindo.current = undefined
    saindo.current = false
    main.scrollTop = novo ? 0 : l.top
    if (novo) {
      const livro = box.current!.querySelector('.codice')
      const y = livro ? livro.getBoundingClientRect().top - main.getBoundingClientRect().top : 0
      // Com muitas prateleiras em cima, desce até o livro aparecer
      if (y > main.clientHeight * 0.62) main.scrollTop = y - main.clientHeight * 0.3
      box.current!.querySelector<HTMLElement>('.guardar,.ondeestou .btn')?.focus({ preventScroll: true })
      if (novo === 'livro') void abrirLivro(box.current, origem.current); else encher(box.current)
    } else {
      const el = l.foco && box.current!.querySelector<HTMLElement>(`[data-ref="${CSS.escape(l.foco)}"]`)
      if (el) {
        el.focus({ preventScroll: true })
        // As linhas longe da tela têm altura estimada; quando aparecem de verdade, a conta muda. Acerta por alguns quadros, até a pessoa mexer
        const { dy } = l
        const acerta = (vezes: number) => { main.scrollTop = altura(el, main) - dy!; if (vezes) quadro = requestAnimationFrame(() => acerta(vezes - 1)) }
        if (dy !== undefined) acerta(12)
      }
      if (veio !== chave && !lerOnde(veio).label) encher(box.current)
    }
    const keep = () => { l.top = main.scrollTop }
    const solta = () => cancelAnimationFrame(quadro)
    const gestos = ['wheel', 'pointerdown', 'keydown'] as const
    keep()
    for (const g of gestos) window.addEventListener(g, solta, { passive: true })
    main.addEventListener('scroll', keep, { passive: true })
    return () => { solta(); for (const g of gestos) window.removeEventListener(g, solta); main.removeEventListener('scroll', keep) }
  }, [c.ready, chave, lugar])

  /** Guarda onde a pessoa clicou, para cair ali de novo quando voltar */
  const marcar = useCallback((el: HTMLElement) => { const main = el.closest<HTMLElement>('.main')!; Object.assign(lugar(chave), { foco: el.dataset.ref, dy: altura(el, main) - main.scrollTop }) }, [lugar, chave])
  const { go } = s
  const verFicha = useCallback((x: Ficha, el: HTMLElement) => { marcar(el); go({ view: 'ficha', id: x.cat + '/' + x.id }) }, [marcar, go])
  const ir = (o: Onde, como: 'categoria' | 'livro') => { const k = escreverOnde(o); c.lugares.current.delete(k); abrindo.current = como; go({ view: 'compendio', pasta: k }) }
  const abrirCat = (id: string, el: HTMLElement) => { marcar(el); origem.current = el.getBoundingClientRect(); ir({ cat: id }, porCat.get(id) && eixos(porCat.get(id)!, cats.find((x) => x.id === id)).length ? 'categoria' : 'livro') }
  const guardar = async () => {
    if (saindo.current) return
    saindo.current = true
    const vaga = box.current?.querySelector('.tomo[aria-expanded=true]')?.getBoundingClientRect()
    await abrirLivro(box.current, vaga, true)
    // Se a pessoa já foi para outro lugar no meio da animação, não volta de novo
    if (saindo.current && box.current) s.back?.()
    saindo.current = false
  }
  const abrirGrupo = (key: string, el: HTMLElement) => {
    if (!cat || !eixo) return
    if (grupo?.key === key) return void guardar()
    const pai = lugar(escreverOnde({ cat: cat.id }))
    Object.assign(pai, { foco: el.dataset.ref, dy: undefined })
    origem.current = el.getBoundingClientRect()
    // Troca um livro pelo outro: Voltar continua saindo para a prateleira, sem passar por cada um que foi aberto
    if (onde.label !== undefined) s.back?.()
    ir({ cat: cat.id, label: eixo.label, key }, 'livro')
  }
  // As categorias só se abrem a partir da estante, e os livros a partir da categoria: voltar passo a passo chega nela
  const sair = () => { if (onde.label !== undefined) s.back?.(); s.back?.() }
  const arrumar = (label: string) => {
    const n = { ...agrupa, [s.world.id + '/' + cat!.id]: label }
    localStorage.setItem(AGRUPAR, JSON.stringify(n))
    setAgrupa(n)
    if (onde.label !== undefined) s.back?.(); else encher(box.current)
  }
  const trocarModo = () => { const m = lista ? 'estante' : 'lista'; localStorage.setItem(MODO, m); setModo(m) }

  const vazio = !c.fichas.length && !books.length
  const nova = () => (cats.length ? setModal('nova') : setModal('modelos'))
  const comeco = () => {
    const x = blankFicha(cat?.id || f.cat || cats[0].id, '', ''), valor = grupo?.crus.length === 1 ? grupo.crus[0] : ''
    return valor && cat ? { ...x, fields: cat.fields.map((label) => ({ label, value: label === eixo?.label ? valor : '' })) } : x
  }
  const nomeCat = (id: string) => cats.find((x) => x.id === id)?.one
  const linhas = <>{mostra.slice(0, f.n).map((x) => <Linha key={x.cat + '/' + x.id} f={x} de={(lista ? !f.cat : !!procura) ? nomeCat(x.cat) : undefined} sem={procura ? undefined : grupo && eixo?.label} onOpen={verFicha} />)}
    {mostra.length > f.n && <button className="btn" onClick={() => put({ n: f.n + PAGINA })}>Mostrar mais ({mostra.length - f.n})</button>}</>
  const nada = <p className="mute">Nada encontrado.</p>
  const livro = (titulo: string, total: number, i: number) => <Codice titulo={titulo} total={total} cor={cor(i)} filtros={filtros} by={f.by} onBy={(id, key) => put({ by: { ...f.by, [id]: key } })} {...(grupo ? { onClose: () => void guardar(), fecha: 'Guardar livro' } : {})}>{mostra.length ? <div className="linhas">{linhas}</div> : total ? nada : <p className="mute">Nenhuma ficha aqui ainda.</p>}</Codice>

  return (
    <section className="lista compendio" ref={box}>
      <header className="topo">
        {cat ? <div className="ondeestou"><button className="btn small" onClick={sair}><Icone n="voltar" />Compêndio</button><h1>{cat.label}</h1><small className="mute">{fichas(daCat.length)}</small></div> : <h1>Compêndio</h1>}
        {c.fichas.length > 0 && <input className="input" type="search" placeholder="Procurar" aria-label="Procurar no compêndio" value={f.q} onChange={(e) => put({ q: e.target.value })} />}
        {!cat && <button className="btn" onClick={() => setModal('trazer')}><Icone n="pasta" />Trazer material</button>}
        {!cat && c.fichas.length > 0 && <button className="btn" onClick={() => setModal('levar')}><Icone n="mapa" />Levar para o Foundry</button>}
        <button className="btn primary" onClick={nova}><Icone n="mais" />Nova ficha</button>
      </header>
      {!c.ready ? <p className="mute">Abrindo…</p> : <>
        {vazio && <div className="zero"><h2>O que os seus jogos usam, num lugar só</h2><p>Magias, criaturas, itens e regras de qualquer sistema. Traga de um PDF, de arquivos do 5etools, do SRD público de D&D, ou escreva você.</p><div className="chips"><button className="btn primary" onClick={() => setModal('trazer')}><Icone n="pasta" />Trazer material</button><button className="btn" onClick={nova}><Icone n="mais" />Escrever uma ficha</button></div></div>}
        {!cat && (!procura || lista) && (cats.length > 0 || books.length > 0) && <div className="estantebarra">{cats.length > 0 && <button className="btn small" onClick={() => setModal('cats')}><Icone n="nota" />Categorias</button>}<button className="btn small" onClick={trocarModo}><Icone n={lista ? 'compendio' : 'pergaminho'} />{lista ? 'Ver na estante' : 'Ver em lista'}</button></div>}
        {lista ? <>
          {books.length > 0 && <div className="livros">{books.map((b) => <button key={b.id} className="btn" onClick={() => go({ view: 'livro', id: b.id, page: b.last })}><Icone n="historia" />{b.name}<small className="mute">{b.pages} páginas</small></button>)}</div>}
          {cats.length > 0 && <div className="filtros"><button aria-pressed={!f.cat} onClick={() => put({ cat: '', by: {} })}>Tudo</button>{cats.map((x) => <button key={x.id} aria-pressed={f.cat === x.id} onClick={() => put({ cat: x.id, by: {} })}>{x.label} <small>{porCat.get(x.id)?.length ?? 0}</small></button>)}</div>}
          {filtros.length > 0 && <div className="facetas">{filtros.map((x) => <Escolha key={x.id} f={x} value={f.by[x.id] ?? ''} onChange={(k) => put({ by: { ...f.by, [x.id]: k } })} />)}</div>}
          {!vazio && (mostra.length ? <div className="linhas">{linhas}</div> : nada)}
        </> : procura ? <><p className="mute achou" role="status">{mostra.length ? `${fichas(mostra.length)} em todo o compêndio` : 'Nada encontrado em todo o compêndio.'}</p><div className="linhas">{linhas}</div></>
          : cat ? <>
            {eixo && <><div className="estantebarra"><label>Agrupar por<select className="input" value={eixo.label} onChange={(e) => arrumar(e.target.value)}>{jeitos.map((x) => <option key={x.label}>{x.label}</option>)}</select></label></div>
              <Prateleira nome={`${cat.label} por ${eixo.label}`} tomos={eixo.grupos.map(tomoDe)} aberto={grupo ? grupo.key : '*'} onOpen={abrirGrupo} /></>}
            {grupo ? livro(grupo.nome, grupo.itens.length, iGrupo) : !eixo && livro(cat.label, daCat.length, cats.indexOf(cat))}
          </> : <>
            {cats.length > 0 && <Prateleira principal nome="Categorias" tomos={cats.map((x) => { const n = porCat.get(x.id)?.length ?? 0; return { key: x.id, nome: x.label, n, diz: fichas(n) } })} onOpen={abrirCat} />}
            {books.length > 0 && <><h2>Livros em PDF</h2><Prateleira nome="Livros em PDF" tomos={books.map((b) => ({ key: '*' + b.id, nome: b.name, n: b.pages, diz: b.pages === 1 ? '1 página' : `${b.pages} páginas` }))} onOpen={(k, el) => { marcar(el); const b = books.find((x) => '*' + x.id === k)!; go({ view: 'livro', id: b.id, page: b.last }) }} /></>}
          </>}
        {credits.length > 0 && <footer className="creditos mute">{credits.map((t) => <p key={t}>{t}</p>)}</footer>}
      </>}
      {modal === 'trazer' && <Trazer onClose={() => setModal(undefined)} />}
      {modal === 'levar' && <LevarFoundry onClose={() => setModal(undefined)} />}
      {modal === 'cats' && <Categorias onClose={() => setModal(undefined)} />}
      {modal === 'modelos' && <Modelos onClose={() => setModal(undefined)} onDone={() => setModal('nova')} />}
      {modal === 'nova' && <Nova start={comeco} onClose={() => setModal(undefined)} />}
    </section>
  )
}
/** O começo da ficha é calculado uma vez só: o formulário recomeçaria a cada mudança dele */
function Nova({ start, onClose }: { start: () => Ficha; onClose: () => void }) {
  const s = useStore()
  const [f] = useState(start)
  return <FichaForm title="Nova ficha" start={f} onClose={onClose} onSaved={(n) => { onClose(); s.go({ view: 'ficha', id: n.cat + '/' + n.id }) }} />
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
