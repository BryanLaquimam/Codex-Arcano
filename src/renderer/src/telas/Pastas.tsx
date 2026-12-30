import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { eSessao, fold, pastaDoItem, pastasDe, porCadeado, sectionOf, temCadeado, type ComPasta } from '@shared/modelo'
import { useStore } from '../estado'
import { CapaDeDisco, CapaDePasta, Disco, ordem } from '../pecas/Capas'
import { Icone } from '../pecas/Icone'
import { LevarMapas } from '../pecas/LevarMapas'
import { FALAS, Organizar, quantos, RenomearPasta } from '../pecas/Organizar'
import { search, useTrancadas } from '../pecas/pecas'
import { girar, voar } from '../pecas/voar'
import { brief, Card, Linha, Lista, marcas } from './Lista'

/** Notas e trilha: pastas ou lista simples, como a pessoa deixou da última vez. Sem nenhuma pasta, é a lista de sempre. */
export function PastasOuLista({ kind, pasta }: { kind: 'nota' | 'musica'; pasta?: string }) {
  const s = useStore()
  const chave = 'ver-em-lista-' + kind
  const [lista, setLista] = useState(() => localStorage.getItem(chave) === '1')
  const tem = useMemo(() => s.ents.some((e) => e.kind === kind && pastaDoItem(e)), [s.ents, kind])
  if (!tem) return <Lista kind={kind} />
  const troca = <button className="btn" onClick={() => { localStorage.setItem(chave, lista ? '0' : '1'); setLista(!lista) }}><Icone n={!lista ? 'lista' : kind === 'nota' ? 'pasta' : 'disco'} />{!lista ? 'Ver em lista' : kind === 'nota' ? 'Ver em pastas' : 'Ver em discos'}</button>
  return lista ? <Lista kind={kind} troca={troca} /> : <Pastas kind={kind} pasta={pasta} troca={troca} />
}

export function Pastas({ kind, pasta, troca }: { kind: ComPasta; pasta?: string; troca?: ReactNode }) {
  const s = useStore()
  const f = FALAS[kind], sec = sectionOf(kind)
  const [q, setQ] = useState('')
  const [tag, setTag] = useState('')
  const [janela, setJanela] = useState<'levar' | 'mover' | 'nome'>()
  const tela = useRef<HTMLElement>(null)
  const grade = useRef<HTMLDivElement>(null)
  const toca = useRef<HTMLDivElement>(null)
  const voltar = useRef<HTMLButtonElement>(null)
  const origem = useRef<DOMRect>(undefined)
  const abrindo = useRef(false)
  const saindo = useRef(false)
  const pastas = useMemo(() => pastasDe(s.ents, kind), [s.ents, kind])
  const total = pastas.reduce((n, p) => n + p.itens.length, 0)
  // Sem nenhuma pasta criada, os itens ficam direto na tela
  const soltos = pastas.length === 1 && !pastas[0].key
  const cadeado = (key: string) => kind === 'nota' && temCadeado(s.world, key)
  const trancada = (key: string) => cadeado(key) && s.livre !== key
  // Chegou numa pasta trancada pelo Voltar: mostra as pastas, e ela continua fechada
  const atual = soltos ? pastas[0] : pastas.find((p) => p.key === pasta && !trancada(p.key))
  const dentro = !soltos && !!atual
  const aqui = dentro ? atual.key : undefined
  const antes = useRef(aqui)
  const [fechando, setFechando] = useState<string>()

  const anima = (volta: boolean) => (!origem.current ? Promise.resolve() : kind === 'musica' ? girar(toca.current, grade.current, origem.current, volta) : voar(grade.current, origem.current, volta))
  useLayoutEffect(() => {
    const veio = antes.current
    antes.current = aqui
    if (veio === aqui) return
    // A sessão escolhida continua valendo ao entrar e sair dos discos
    setQ(''); setTag((t) => (kind === 'musica' && eSessao(t) ? t : ''))
    saindo.current = false
    if (aqui !== undefined) { setFechando(undefined); voltar.current?.focus({ preventScroll: true }) }
    else if (veio !== undefined) setFechando(veio)
    if (abrindo.current) void anima(false)
    abrindo.current = false
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aqui])
  useEffect(() => { if (fechando !== undefined) document.querySelector<HTMLElement>(`[data-pasta="${CSS.escape(fechando)}"]`)?.focus({ preventScroll: true }) }, [fechando])

  const ir = (key?: string) => s.go({ view: 'lista', kind, ...(key === undefined ? {} : { pasta: key }) })
  const abrir = (key: string, r: DOMRect) => { origem.current = r; abrindo.current = true; if (cadeado(key)) s.destrancar(key); ir(key) }
  const fechar = async () => {
    if (saindo.current) return
    saindo.current = true
    await anima(true)
    // Se a pessoa já foi para outra tela no meio da animação, não puxa de volta
    if (saindo.current && tela.current) ir()
    saindo.current = false
  }
  const trancar = (key: string, on: boolean) => {
    if (on) s.destrancar(key)
    s.setWorld({ ...s.world, locks: porCadeado(s.world.locks, key, on) })
    s.say(on ? 'Cadeado colocado. Ao sair, a pasta tranca sozinha' : 'Cadeado tirado')
  }

  const tags = useMemo(() => {
    const m = new Map<string, number>()
    if (atual) for (const e of atual.itens) for (const t of marcas(e)) { if (fold(t) !== atual.key) m.set(t, (m.get(t) ?? 0) + 1) }
    // Fora dos discos só a sessão filtra: as outras etiquetas já são os discos
    if (!atual && kind === 'musica') { for (const p of pastas) for (const e of p.itens) for (const t of e.tags) if (eSessao(t)) m.set(t, 1); return [...m.keys()].sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true })) }
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([t]) => t)
  }, [atual, pastas, kind])
  const filtro = tags.includes(tag) ? tag : ''
  const capas = useMemo(() => (!filtro ? pastas : pastas.map((p) => ({ ...p, itens: p.itens.filter((e) => e.tags.includes(filtro)) })).filter((p) => p.itens.length)), [pastas, filtro])
  const procura = q.trim()
  const [achados, aviso] = useTrancadas(useMemo(() => (procura ? search(pastas.flatMap((p) => p.itens), procura) : []), [pastas, procura]))
  const daqui = useMemo(() => (atual?.itens ?? []).filter((e) => !filtro || marcas(e).includes(filtro)).sort(ordem), [atual, filtro])
  const mostra = procura ? achados : daqui
  const linhas = () => <div className="linhas" ref={grade}>{mostra.map((e) => <Linha key={e.id} e={e} onde={procura ? pastaDoItem(e) || f.sem : brief(e) || e.tags.filter((t) => fold(t) !== atual?.key).join(', ')} />)}</div>

  return (
    <section className={'lista empastas p-' + kind} ref={tela}>
      <header className="topo">
        {dentro ? <div className="ondeestou"><button ref={voltar} className="btn small" onClick={() => void fechar()}><Icone n="voltar" />{sec.label}</button><h1>{atual.nome}</h1><small className="mute">{quantos(kind, atual.itens.length)}</small>{atual.key && <button className="btn small" onClick={() => setJanela('nome')}><Icone n="nota" />Renomear</button>}{kind === 'nota' && atual.key && <button className="btn small" onClick={() => trancar(atual.key, !cadeado(atual.key))}><Icone n="segredo" />{cadeado(atual.key) ? 'Tirar cadeado' : 'Colocar cadeado'}</button>}</div> : <h1>{sec.label}</h1>}
        {total > 0 && <input className="input" type="search" placeholder={f.procurar} aria-label="Procurar" value={q} onChange={(e) => setQ(e.target.value)} />}
        {!dentro && troca}
        {total > 0 && <button className="btn" onClick={() => setJanela('mover')}><Icone n="pasta" />Organizar</button>}
        {kind === 'mapa' && total > 0 && !dentro && <button className="btn" onClick={() => setJanela('levar')}><Icone n="tocha" />Levar para o Foundry</button>}
        <button className="btn primary" onClick={() => s.start(kind, sec.add, dentro && atual.key ? { pasta: atual.nome } : {})}><Icone n="mais" />{sec.add}</button>
      </header>
      {dentro && !procura && cadeado(atual.key) && <p className="trancadas mute"><Icone n="segredo" />Esta pasta tem cadeado: ela só abre no segundo clique. É para ninguém ver sem querer, não é uma senha.</p>}
      {procura && aviso}
      {!procura && tags.length > 0 && <div className="filtros"><button aria-pressed={!filtro} onClick={() => setTag('')}>Tudo</button>{tags.map((t) => <button key={t} aria-pressed={filtro === t} onClick={() => setTag(t)}>{t}</button>)}</div>}
      {!total ? <div className="zero"><p>Nada em {sec.label} ainda.</p></div>
        : !procura && !atual ? (kind === 'musica' ? <div className="discos">{capas.map((p) => <CapaDeDisco key={p.key} p={p} fechando={fechando === p.key} onOpen={(r) => abrir(p.key, r)} />)}</div> : <div className="pastas">{pastas.map((p) => <CapaDePasta key={p.key} kind={kind} p={p} trancada={trancada(p.key)} fechando={fechando === p.key} onOpen={(r) => abrir(p.key, r)} />)}</div>)
        : !mostra.length ? !aviso && <p className="mute">Nada encontrado. Tente outra palavra.</p>
        : kind === 'mapa' ? <div className="palco k-mapa"><div className="grade" ref={grade}>{mostra.map((e) => <Card key={e.id} e={e} onde={procura && !soltos ? pastaDoItem(e) || f.sem : undefined} />)}</div></div>
        : kind === 'musica' && atual && !procura ? <div className="tocando"><div className="toca" ref={toca} aria-hidden><Disco p={atual} /></div>{linhas()}</div>
        : linhas()}
      {janela === 'levar' && <LevarMapas onClose={() => setJanela(undefined)} />}
      {janela === 'mover' && <Organizar kind={kind} de={dentro ? atual.key : undefined} onClose={() => setJanela(undefined)} />}
      {janela === 'nome' && atual && <RenomearPasta kind={kind} p={atual} onClose={() => setJanela(undefined)} onDone={(key) => { setJanela(undefined); if (key !== atual.key) ir(key) }} />}
    </section>
  )
}
