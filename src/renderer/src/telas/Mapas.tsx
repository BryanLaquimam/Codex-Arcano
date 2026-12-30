import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { fold, pastaDoMapa, pastasDeMapas, type Entity, type PastaDeMapas } from '@shared/modelo'
import { useStore } from '../estado'
import { Icone } from '../pecas/Icone'
import { LevarMapas } from '../pecas/LevarMapas'
import { MoverMapas, RenomearPasta } from '../pecas/PastasDeMapas'
import { Face, search } from '../pecas/pecas'
import { Card, marcas } from './Lista'

const ordem = (a: Entity, b: Entity) => Number(!!b.image) - Number(!!a.image) || a.name.localeCompare(b.name, 'pt-BR')
const quantos = (n: number) => (n === 1 ? '1 mapa' : `${n} mapas`)
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Os mapas saem da pasta ou voltam para ela. Só mexe nos que estão à vista, e só com
 * translate, scale e opacity: não refaz o layout e não briga com o transform dos temas.
 */
function voar(grade: HTMLElement | null, pasta: DOMRect, volta: boolean): Promise<unknown> {
  if (!grade || calmo()) return Promise.resolve()
  const vistos = [...grade.children].map((el) => ({ el, r: el.getBoundingClientRect() })).filter(({ r }) => r.top < innerHeight && r.bottom > 0).slice(0, 30)
  const x = pasta.left + pasta.width / 2, y = pasta.top + pasta.height / 2
  return Promise.all(vistos.map(({ el, r }, i) => {
    const passos = [{ translate: `${x - r.left - r.width / 2}px ${y - r.top - r.height / 2}px`, scale: '.25', opacity: 0 }, { translate: '0px 0px', scale: '1', opacity: 1 }]
    return el.animate(volta ? passos.reverse() : passos, { duration: volta ? 170 : 300, delay: volta ? 0 : Math.min(i * 18, 200), easing: volta ? 'ease-in' : 'cubic-bezier(.2,.8,.2,1)', fill: volta ? 'forwards' : 'backwards' }).finished
  })).catch(() => {})
}

function Pasta({ p, fechando, onOpen }: { p: PastaDeMapas; fechando: boolean; onOpen: (r: DOMRect) => void }) {
  const capa = useMemo(() => [...p.itens].sort(ordem).slice(0, 3), [p])
  return (
    <button className={'pasta' + (p.key ? '' : ' solta') + (fechando ? ' fechando' : '')} data-pasta={p.key} onClick={(e) => onOpen(e.currentTarget.getBoundingClientRect())}>
      <span className="miolo" aria-hidden>{capa.map((e) => <Face key={e.id} e={e} />)}</span>
      <span className="frente"><b>{p.nome}</b><small>{quantos(p.itens.length)}</small></span>
    </button>
  )
}

export function Mapas({ pasta }: { pasta?: string }) {
  const s = useStore()
  const [q, setQ] = useState('')
  const [tag, setTag] = useState('')
  const [janela, setJanela] = useState<'levar' | 'mover' | 'nome'>()
  const grade = useRef<HTMLDivElement>(null)
  const voltar = useRef<HTMLButtonElement>(null)
  const origem = useRef<DOMRect>(undefined)
  const abrindo = useRef(false)
  const saindo = useRef(false)
  const antes = useRef(pasta)
  const pastas = useMemo(() => pastasDeMapas(s.ents), [s.ents])
  const total = pastas.reduce((n, p) => n + p.itens.length, 0)
  // Sem nenhuma pasta criada, os mapas ficam direto na tela
  const soltos = pastas.length === 1 && !pastas[0].key
  const atual = soltos ? pastas[0] : pastas.find((p) => p.key === pasta)
  const dentro = !soltos && !!atual
  const [fechando, setFechando] = useState<string>()

  useLayoutEffect(() => {
    const veio = antes.current
    antes.current = pasta
    if (veio === pasta) return
    setQ(''); setTag('')
    saindo.current = false
    if (pasta !== undefined) { setFechando(undefined); voltar.current?.focus({ preventScroll: true }) }
    else if (veio !== undefined) setFechando(veio)
    if (abrindo.current && origem.current) void voar(grade.current, origem.current, false)
    abrindo.current = false
  }, [pasta])
  useEffect(() => { if (fechando !== undefined) document.querySelector<HTMLElement>(`[data-pasta="${CSS.escape(fechando)}"]`)?.focus({ preventScroll: true }) }, [fechando])

  const ir = (key?: string) => s.go({ view: 'lista', kind: 'mapa', ...(key === undefined ? {} : { pasta: key }) })
  const abrir = (key: string, r: DOMRect) => { origem.current = r; abrindo.current = true; ir(key) }
  const fechar = async () => {
    if (saindo.current) return
    saindo.current = true
    if (origem.current) await voar(grade.current, origem.current, true)
    // Se a pessoa já foi para outra tela no meio da animação, não puxa de volta
    if (saindo.current && grade.current) ir()
    saindo.current = false
  }

  const tags = useMemo(() => {
    const m = new Map<string, number>()
    for (const e of atual?.itens ?? []) for (const t of marcas(e)) if (fold(t) !== atual?.key) m.set(t, (m.get(t) ?? 0) + 1)
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([t]) => t)
  }, [atual])
  const filtro = tags.includes(tag) ? tag : ''
  const procura = q.trim()
  const mostra = useMemo(() => (procura ? search(pastas.flatMap((p) => p.itens), procura) : (atual?.itens ?? []).filter((e) => !filtro || marcas(e).includes(filtro)).sort(ordem)), [pastas, atual, procura, filtro])

  return (
    <section className="lista mapas">
      <header className="topo">
        {dentro ? <div className="ondeestou"><button ref={voltar} className="btn small" onClick={() => void fechar()}><Icone n="voltar" />Mapas</button><h1>{atual.nome}</h1><small className="mute">{quantos(atual.itens.length)}</small>{atual.key && <button className="btn small" onClick={() => setJanela('nome')}><Icone n="nota" />Renomear</button>}</div> : <h1>Mapas</h1>}
        {total > 0 && <input className="input" type="search" placeholder="Procurar nos mapas" aria-label="Procurar" value={q} onChange={(e) => setQ(e.target.value)} />}
        {total > 0 && <button className="btn" onClick={() => setJanela('mover')}><Icone n="pasta" />Organizar</button>}
        {total > 0 && !dentro && <button className="btn" onClick={() => setJanela('levar')}><Icone n="tocha" />Levar para o Foundry</button>}
        <button className="btn primary" onClick={() => s.start('mapa', 'Novo mapa', dentro && atual.key ? { pasta: atual.nome } : {})}><Icone n="mais" />Novo mapa</button>
      </header>
      {!procura && atual && tags.length > 0 && <div className="filtros"><button aria-pressed={!filtro} onClick={() => setTag('')}>Tudo</button>{tags.map((t) => <button key={t} aria-pressed={filtro === t} onClick={() => setTag(t)}>{t}</button>)}</div>}
      {!total ? <div className="zero"><p>Nada em Mapas ainda.</p></div>
        : !procura && !atual ? <div className="pastas">{pastas.map((p) => <Pasta key={p.key} p={p} fechando={fechando === p.key} onOpen={(r) => abrir(p.key, r)} />)}</div>
        : !mostra.length ? <p className="mute">Nada encontrado. Tente outra palavra.</p>
        : <div className="palco k-mapa"><div className="grade" ref={grade}>{mostra.map((e) => <Card key={e.id} e={e} onde={procura && !soltos ? pastaDoMapa(e) || 'Sem pasta' : undefined} />)}</div></div>}
      {janela === 'levar' && <LevarMapas onClose={() => setJanela(undefined)} />}
      {janela === 'mover' && <MoverMapas de={dentro ? atual.key : undefined} onClose={() => setJanela(undefined)} />}
      {janela === 'nome' && atual && <RenomearPasta p={atual} onClose={() => setJanela(undefined)} onDone={(key) => { setJanela(undefined); if (key !== atual.key) ir(key) }} />}
    </section>
  )
}
