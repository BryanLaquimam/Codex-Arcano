import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { agora, donoDe, porDono, type ComItens, type TipoDono } from '@shared/itens'
import { pastasDe, sectionOf, type Entity } from '@shared/modelo'
import { useStore } from '../estado'
import { ordem } from '../pecas/Capas'
import { Icone } from '../pecas/Icone'
import { acharItens, comQuem, GradeDeItens, LevarItens, RostoDoDono, TIPOS_DE_DONO } from '../pecas/Itens'
import { FALAS, quantos } from '../pecas/Organizar'
import { Face } from '../pecas/pecas'
import { Pastas } from './Pastas'

const VER = 'itens-por-dono', POUCOS = 8
/** Os itens do mundo, em pastas ou por quem está com eles, como a pessoa deixou da última vez */
export function Itens({ pasta, dono }: { pasta?: string; dono?: string }) {
  const s = useStore()
  const [por, setPor] = useState(() => localStorage.getItem(VER) === '1')
  const [levar, setLevar] = useState(false)
  const tem = useMemo(() => s.ents.some((e) => e.kind === 'item'), [s.ents])
  const muda = (on: boolean) => { localStorage.setItem(VER, on ? '1' : '0'); setPor(on) }
  const antes = tem && <div className="filtros"><button aria-pressed={!por} onClick={() => muda(false)}>Em pastas</button><button aria-pressed={por} onClick={() => muda(true)}>Com quem está</button></div>
  const acoes = tem && <button className="btn" onClick={() => setLevar(true)}><Icone n="conexao" />Levar para o Foundry</button>
  return <>
    {dono !== undefined || (por && tem && pasta === undefined) ? <PorDono dono={dono} antes={antes} acoes={acoes} /> : <Pastas kind="item" pasta={pasta} antes={antes} acoes={acoes} />}
    {levar && <LevarItens onClose={() => setLevar(false)} />}
  </>
}

function PorDono({ dono, antes, acoes }: { dono?: string; antes: ReactNode; acoes: ReactNode }) {
  const s = useStore()
  const sec = sectionOf('item')
  const [q, setQ] = useState('')
  const [so, setSo] = useState<string>()
  const [todos, setTodos] = useState(new Set<TipoDono>())
  const grupos = useMemo(() => porDono(s.ents), [s.ents])
  const itens = useMemo(() => s.ents.filter((e) => e.kind === 'item').sort(ordem), [s.ents])
  const aberto = dono === undefined ? undefined : donoDe(dono, s.get)
  const dele = useMemo(() => (dono === undefined ? [] : itens.filter((e) => donoDe(e.com, s.get).id === dono)), [itens, dono, s.get])
  const pastas = useMemo(() => pastasDe(dele, 'item'), [dele])
  const filtro = pastas.some((p) => p.key === so) ? so : undefined
  const procura = q.trim()
  const achados = useMemo(() => (procura ? acharItens(itens, procura, s.get) : []), [itens, procura, s.get])
  const voltar = useRef<HTMLButtonElement>(null)
  const veio = useRef(dono)
  useEffect(() => {
    const de = veio.current
    veio.current = dono
    if (de === dono) return
    setQ(''); setSo(undefined)
    // Quem usa o teclado continua de onde estava
    if (dono !== undefined) voltar.current?.focus({ preventScroll: true })
    else document.querySelector<HTMLElement>(`[data-dono="${CSS.escape(de!)}"]`)?.focus({ preventScroll: true })
  }, [dono])
  const nova = () => s.start('item', sec.add, dono ? { com: dono, caminho: [{ com: dono, quando: agora(s.world) }] } : {})
  const mostra = pastas.find((p) => p.key === filtro)?.itens ?? dele
  return (
    <section className="lista empastas p-item">
      <header className="topo">
        {aberto ? <div className="ondeestou"><button ref={voltar} className="btn small" onClick={() => s.go({ view: 'lista', kind: 'item' })}><Icone n="voltar" />Com quem está</button><h1>{aberto.id ? aberto.nome : 'Sem dono'}</h1><small className="mute">{quantos('item', dele.length)}</small></div> : <h1>{sec.label}</h1>}
        <input className="input" type="search" placeholder={FALAS.item.procurar} aria-label="Procurar" value={q} onChange={(e) => setQ(e.target.value)} />
        {acoes}<button className="btn primary" onClick={nova}><Icone n="mais" />{sec.add}</button>
      </header>
      {procura ? (achados.length ? <GradeDeItens key={procura} l={achados} onde={(e) => comQuem(donoDe(e.com, s.get))} /> : <p className="mute">Nada encontrado. Tente outra palavra, ou o nome de quem está com o item.</p>)
        : aberto ? <>
          {pastas.length > 1 && dele.length > 12 && <div className="filtros"><button aria-pressed={filtro === undefined} onClick={() => setSo(undefined)}>Tudo {dele.length}</button>{pastas.map((p) => <button key={p.key} aria-pressed={filtro === p.key} onClick={() => setSo(p.key)}>{p.nome} {p.itens.length}</button>)}</div>}
          {dele.length ? <GradeDeItens key={dono + '/' + filtro} l={mostra} /> : <p className="mute">Nenhum item aqui agora.</p>}
        </> : <>{antes}{(['jogador', 'personagem', 'lugar', 'outro', 'ninguem'] as const).map((t) => {
          const l = grupos[t], corta = t !== 'jogador' && l.length > POUCOS, tudo = todos.has(t)
          return l.length > 0 && <section key={t}><h2 className="it-sec">{TIPOS_DE_DONO[t].muitos}{t !== 'ninguem' && <small>{l.length}</small>}</h2><div className="it-donos">{(corta && !tudo ? l.slice(0, POUCOS) : l).map((x) => <CartaoDoDono key={x.dono.id} x={x} />)}</div>
            {corta && <button className="btn small it-mais" onClick={() => { const n = new Set(todos); if (!n.delete(t)) n.add(t); setTodos(n) }}>{tudo ? 'Mostrar menos' : `Mostrar os outros ${l.length - POUCOS}`}</button>}</section>
        })}</>}
    </section>
  )
}
function CartaoDoDono({ x }: { x: ComItens }) {
  const s = useStore()
  const capa: Entity[] = useMemo(() => [...x.itens].sort(ordem).slice(0, 4), [x])
  return <button className="it-dono" data-dono={x.dono.id} onClick={() => s.go({ view: 'lista', kind: 'item', dono: x.dono.id })}><RostoDoDono d={x.dono} /><b>{x.dono.id ? x.dono.nome : 'Ninguém'}</b><span className="it-pilha" aria-hidden>{capa.map((e) => <Face key={e.id} e={e} />)}</span><span className="it-n" aria-label={quantos('item', x.itens.length)}>{x.itens.length}</span></button>
}
