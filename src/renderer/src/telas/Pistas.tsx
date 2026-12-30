import { useState } from 'react'
import { freeId, type Scene } from '@shared/modelo'
import { emCada, semUso } from '@shared/montagem'
import { escreverAonde, lerAonde } from '@shared/segredos'
import { alerta, type Misterio, type Pista } from '@shared/tempo'
import { useStore } from '../estado'
import { Icone } from '../pecas/Icone'
import { Area, Chip, Confirm, Pick } from '../pecas/pecas'
import { Segredos } from './Segredos'

const ONDE = ['personagem', 'lugar', 'faccao', 'item', 'historia', 'sessao'] as const
export function Pistas({ onde }: { onde?: string }) {
  const s = useStore()
  const l = s.world.mysteries ?? []
  const lugar = lerAonde(onde)
  const tab = lugar.segredos ? 'segredos' : 'pistas'
  const ir = (pasta?: string) => { if (pasta !== onde) s.go({ view: 'pistas', ...(pasta ? { pasta } : {}) }) }
  // Os mistérios chegam fechados; o que é novo já nasce aberto
  const [abertos, setAbertos] = useState<string[]>([])
  const [ask, setAsk] = useState<string>()
  const set = (mysteries: Misterio[]) => s.setWorld({ ...s.world, mysteries })
  const put = (id: string, p: Partial<Misterio>) => set(l.map((m) => (m.id === id ? { ...m, ...p } : m)))
  /** O que saiu daqui também sai das cenas que usavam */
  const tirar = (mysteries: Misterio[], de: string, id?: string) => { const f = (c: Scene) => semUso(c, 'pista', de, id); s.mudarCenas(f); s.setWorld({ ...s.world, mysteries, drawer: emCada(s.world.drawer, f) }) }
  const gone = l.find((m) => m.id === ask)
  return (
    <section className="pistas">
      <header className="topo"><h1>Pistas e segredos</h1>{tab === 'pistas' && <button className="btn primary" onClick={() => { const id = freeId('misterio', (x) => l.some((m) => m.id === x)); set([...l, { id, title: '', truth: '', clues: [] }]); setAbertos((a) => [...a, id]) }}><Icone n="mais" />Novo mistério</button>}</header>
      <div className="filtros"><button aria-pressed={tab === 'pistas'} onClick={() => ir()}>Mistérios</button><button aria-pressed={tab === 'segredos'} onClick={() => ir(escreverAonde())}>O que a mesa não sabe</button></div>
      {tab === 'segredos' ? <Segredos kind={lugar.kind} id={lugar.id} /> : <>
        {!l.length && <div className="zero"><p>Um mistério é uma pergunta que os jogadores vão tentar responder. Dê a cada um pelo menos três pistas, em lugares diferentes. O aplicativo avisa quando só há uma.</p></div>}
        {[...l].sort((a, b) => Number(!!a.done) - Number(!!b.done)).map((m) => { const w = alerta(m); const on = abertos.includes(m.id); const achadas = m.clues.filter((c) => c.found).length; const clue = (i: number, p: Partial<Pista>) => put(m.id, { clues: m.clues.map((c, k) => (k === i ? { ...c, ...p } : c)) }); return (
          <article className={'misterio' + (m.done ? ' feito' : '') + (on ? '' : ' fechado')} key={m.id}>
            <header><Icone n={m.done ? 'feito' : 'duvida'} />{on ? <input className="input" aria-label="A pergunta" placeholder="Quem fez isso? O que há lá dentro?" value={m.title} onChange={(e) => put(m.id, { title: e.target.value })} /> : <button className="pergunta" aria-expanded={false} onClick={() => setAbertos([...abertos, m.id])}><b>{m.title || 'Mistério sem pergunta'}</b><small className="mute">{m.done ? 'Resolvido' : m.clues.length > 0 && `${achadas} de ${m.clues.length} ${m.clues.length === 1 ? 'pista achada' : 'pistas achadas'}`}</small></button>}{w && <span className="alerta">{w}</span>}<button className="btn small" aria-expanded={on} aria-label={`${on ? 'Fechar' : 'Abrir'} ${m.title || 'mistério'}`} onClick={() => setAbertos(on ? abertos.filter((x) => x !== m.id) : [...abertos, m.id])}><Icone n={on ? 'cima' : 'baixo'} /></button></header>
            {on && <><Area label="A verdade" hint="A verdade, que só você sabe" value={m.truth} onChange={(truth) => put(m.id, { truth })} />
            {m.clues.map((c, i) => <div className="pista" key={c.id}><input type="checkbox" aria-label="Já acharam" title="Já acharam" checked={!!c.found} onChange={(e) => clue(i, { found: e.target.checked || undefined })} /><Area label="Pista" hint="O que eles podem descobrir" value={c.text} onChange={(text) => clue(i, { text })} />{s.get(c.to) ? <Chip e={s.get(c.to)!} onDrop={() => clue(i, { to: undefined })} /> : <Pick label="Onde está" kinds={[...ONDE]} create="lugar" onPick={(o) => clue(i, { to: o.id })} />}<button className="x" aria-label="Tirar pista" onClick={() => tirar(l.map((x) => (x.id === m.id ? { ...x, clues: x.clues.filter((_, k) => k !== i) } : x)), m.id, c.id)}><Icone n="fechar" /></button></div>)}
            <footer className="chips"><button className="btn small" onClick={() => put(m.id, { clues: [...m.clues, { id: freeId('pista', (id) => m.clues.some((x) => x.id === id)), text: '' }] })}><Icone n="mais" />Pista</button><button className="btn small" aria-pressed={!!m.done} onClick={() => put(m.id, { done: m.done ? undefined : true })}><Icone n="feito" />{m.done ? 'Resolvido' : 'Marcar como resolvido'}</button><button className="btn small perigo" aria-label="Excluir mistério" onClick={() => setAsk(m.id)}><Icone n="excluir" /></button></footer></>}
          </article>) })}</>}
      {gone && <Confirm title={`Excluir ${gone.title || 'este mistério'}?`} text="As pistas dele também saem. Isso não vai para a Lixeira." ok="Excluir" onClose={() => setAsk(undefined)} onYes={() => tirar(l.filter((x) => x.id !== gone.id), gone.id)} />}
    </section>
  )
}
