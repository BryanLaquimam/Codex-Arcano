import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { sectionOf, type Kind, type Who } from '@shared/modelo'
import { acharSegredos, escreverAonde, macosDe, POUCOS, sabe, segredosDe, type Segredo } from '@shared/segredos'
import { useStore } from '../estado'
import type { Nome } from '../icones'
import { Icone } from '../pecas/Icone'
import { Face, WhoKnows } from '../pecas/pecas'
import { voar } from '../pecas/voar'

const MODO = 'ver-em-lista-segredos', PAGINA = 100
const segredos = (n: number) => `${n} ${n === 1 ? 'segredo' : 'segredos'}`

function Lacrado({ id, nome, sub, icon, maco, fechando, onOpen }: { id: string; nome: string; sub: string; icon: Nome; maco?: boolean; fechando: boolean; onOpen: (r: DOMRect) => void }) {
  return (
    <button className={'envelope' + (maco ? ' maco' : '') + (fechando ? ' fechando' : '')} data-envelope={id} onClick={(ev) => onOpen(ev.currentTarget.getBoundingClientRect())}>
      <span className="v-corpo" aria-hidden><span className="v-aba" /><span className="v-selo"><Icone n={icon} /></span></span>
      <span className="v-nome"><b>{nome}</b><small>{sub}</small></span>
    </button>
  )
}

/** Todos os fatos que a mesa inteira ainda não sabe: maços por tipo, envelopes por dono e a carta com os segredos */
export function Segredos({ kind, id }: { kind?: Kind; id?: string }) {
  const s = useStore()
  const [lista, setLista] = useState(() => localStorage.getItem(MODO) === '1')
  const [q, setQ] = useState('')
  const [quem, setQuem] = useState('')
  const [n, setN] = useState(PAGINA)
  const [feito, setFeito] = useState<{ id: string; i: number; text: string; who: Who; diz: string }>()
  const grade = useRef<HTMLDivElement>(null)
  const voltar = useRef<HTMLButtonElement>(null)
  const origem = useRef<Record<number, DOMRect>>({})
  const abrindo = useRef(false)
  const saindo = useRef(false)

  const todos = useMemo(() => segredosDe(s.ents), [s.ents])
  const macosTodos = useMemo(() => macosDe(todos), [todos])
  const procura = q.trim()
  const vale = useMemo(() => acharSegredos(todos, quem, procura), [todos, quem, procura])
  const macos = useMemo(() => macosDe(vale), [vale])

  const poucos = todos.length < POUCOS
  const dono = !lista && id ? s.get(id) : undefined
  // Tudo de um tipo só: pula os maços e já mostra os envelopes
  const unico = macosTodos.length === 1 ? macosTodos[0].kind : undefined
  const aberto = lista || dono || poucos ? undefined : kind ?? unico
  const nivel = dono ? 2 : aberto && !unico ? 1 : 0
  const aqui = dono ? 'e:' + dono.id : aberto && !unico ? 'm:' + aberto : ''
  const antes = useRef(aqui)
  const [fechando, setFechando] = useState('')
  useLayoutEffect(() => {
    const veio = antes.current
    antes.current = aqui
    if (veio === aqui) return
    setQ(''); setN(PAGINA)
    saindo.current = false
    if (abrindo.current) { setFechando(''); void voar(grade.current, origem.current[nivel], false) }
    else setFechando(veio)
    abrindo.current = false
    if (nivel) voltar.current?.focus({ preventScroll: true })
  }, [aqui, nivel])
  // Na volta, o foco cai no envelope de onde a pessoa saiu
  useEffect(() => { if (fechando) document.querySelector<HTMLElement>(`[data-envelope="${CSS.escape(fechando)}"]`)?.focus({ preventScroll: true }) }, [fechando])

  const ir = (k?: Kind, e?: string) => s.go({ view: 'pistas', pasta: escreverAonde(k, e) })
  const abrir = (para: number, r: DOMRect, k: Kind, e?: string) => { origem.current[para] = r; abrindo.current = true; ir(k, e) }
  const fechar = async () => {
    if (saindo.current) return
    saindo.current = true
    if (origem.current[nivel]) await voar(grade.current, origem.current[nivel], true)
    // Se a pessoa já foi para outro lugar no meio da animação, não puxa de volta
    if (saindo.current && voltar.current) ir(dono && !unico && !poucos ? dono.kind : undefined)
    saindo.current = false
  }

  const troca = (alvo: string, i: number, who: Who) => s.change(alvo, (x) => ({ facts: x.facts.map((f, k) => (k === i ? { ...f, who } : f)) }))
  const mudar = ({ e, i }: Segredo, who: Who) => {
    const f = e.facts[i]
    troca(e.id, i, who)
    // Só oferece desfazer quando o segredo some da vista
    setFeito(sabe(who, quem) ? undefined : { id: e.id, i, text: f.text, who: f.who, diz: who === 'mesa' ? 'A mesa agora sabe' : 'Saiu deste filtro' })
  }
  const desfazer = () => {
    if (feito && s.get(feito.id)?.facts[feito.i]?.text === feito.text) troca(feito.id, feito.i, feito.who)
    else s.say('Esse fato mudou depois disso. Abra a página dele para acertar.', true)
    setFeito(undefined)
  }
  const linha = (x: Segredo, comDono = true) => (
    <div key={x.e.id + '/' + x.i} className={comDono ? '' : 'semdono'}>
      {comDono && <button className="quem" onClick={() => s.open(x.e.id)}><Face e={x.e} /><span><b>{x.e.name}</b><small className="mute">{sectionOf(x.e.kind).one}</small></span></button>}
      <p>{x.e.facts[x.i].text}</p><WhoKnows who={x.e.facts[x.i].who} onChange={(who) => mudar(x, who)} />
    </div>
  )

  const quens = useMemo(() => {
    const ha = (k: string) => todos.some(({ e, i }) => sabe(e.facts[i].who, k))
    if (!ha('alguem')) return []
    return [['ninguem', 'Ninguém sabe'], ['alguem', 'Alguém sabe'], ...s.pjs.map((p) => [p.id, `${p.name} sabe`])].filter(([k]) => k === quem || ha(k))
  }, [todos, s.pjs, quem])

  const aviso = feito && <div className="desfaz" role="status"><span>{feito.diz}</span><button className="btn small" onClick={desfazer}><Icone n="refazer" />Desfazer</button><button className="x" aria-label="Fechar aviso" onClick={() => setFeito(undefined)}><Icone n="fechar" /></button></div>
  if (!todos.length && !dono) return <><div className="zero"><p>{feito ? 'A mesa já sabe de tudo.' : <>Os fatos que você escreve em <b>O que há para descobrir</b>, na página de cada coisa, aparecem aqui enquanto a mesa não sabe.</>}</p></div>{aviso}</>

  const corrida = lista || poucos || !!procura
  const envelopes = aberto ? macos.find((m) => m.kind === aberto)?.envelopes ?? [] : []
  const daCarta = dono ? vale.filter((x) => x.e.id === dono.id) : []
  const total = corrida ? vale.length : dono ? 0 : envelopes.length
  const nada = <p className="mute">{procura ? 'Nada encontrado. Tente outra palavra.' : 'Nenhum segredo com este filtro.'}</p>
  return (
    <>
      <div className="barrasegredos">
        {nivel > 0 && <div className="ondeestou"><button ref={voltar} className="btn small" onClick={() => void fechar()}><Icone n="voltar" />{dono && !unico && !poucos ? sectionOf(dono.kind).label : 'Todos'}</button><h2>{dono ? dono.name : sectionOf(aberto!).label}</h2>{dono && <button className="btn small" onClick={() => s.open(dono.id)}><Icone n={sectionOf(dono.kind).icon} />Abrir página</button>}</div>}
        {!poucos && <input className="input" type="search" placeholder="Procurar nos segredos" aria-label="Procurar nos segredos" value={q} onChange={(e) => { setQ(e.target.value); setN(PAGINA) }} />}
        {!nivel && !poucos && <button className="btn" onClick={() => { localStorage.setItem(MODO, lista ? '0' : '1'); setLista(!lista); setN(PAGINA); if (kind) ir() }}><Icone n={lista ? 'segredo' : 'lista'} />{lista ? 'Ver em envelopes' : 'Ver em lista'}</button>}
      </div>
      {quens.length > 0 && <div className="filtros" role="group" aria-label="Quem sabe">{[['', 'Tudo'], ...quens].map(([k, nome]) => <button key={k} aria-pressed={quem === k} onClick={() => { setQuem(k); setN(PAGINA); setFeito(undefined) }}>{nome}</button>)}</div>}
      {dono && !procura ? <div ref={grade}><article className="v-carta">{daCarta.length ? <div className="segredos">{daCarta.map((x) => linha(x, false))}</div> : <p>{todos.some((x) => x.e.id === dono.id) ? 'Nenhum segredo daqui com este filtro.' : 'A mesa já sabe tudo daqui.'}</p>}</article></div>
        : corrida ? (vale.length ? <div className="segredos">{vale.slice(0, n).map((x) => linha(x))}</div> : nada)
        : aberto ? (envelopes.length ? <div className="envelopes" ref={grade}>{envelopes.slice(0, n).map((v) => <Lacrado key={v.e.id} id={'e:' + v.e.id} nome={v.e.name} sub={segredos(v.itens.length)} icon={sectionOf(aberto).icon} fechando={fechando === 'e:' + v.e.id} onOpen={(r) => abrir(2, r, aberto, v.e.id)} />)}</div> : nada)
        : macos.length ? <div className="envelopes macos" ref={grade}>{macos.map((m) => <Lacrado key={m.kind} maco id={'m:' + m.kind} nome={sectionOf(m.kind).label} sub={`${m.envelopes.length} ${m.envelopes.length === 1 ? 'envelope' : 'envelopes'} · ${segredos(m.n)}`} icon={sectionOf(m.kind).icon} fechando={fechando === 'm:' + m.kind} onOpen={(r) => abrir(1, r, m.kind)} />)}</div> : nada}
      {total > n && <button className="btn maisitens" onClick={() => setN(n + PAGINA)}>Mostrar mais {Math.min(PAGINA, total - n)}</button>}
      {aviso}
    </>
  )
}
