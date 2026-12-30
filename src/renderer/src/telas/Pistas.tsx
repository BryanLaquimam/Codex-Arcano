import { useMemo, useState } from 'react'
import { freeId, sectionOf, type Entity } from '@shared/modelo'
import { alerta, type Misterio, type Pista } from '@shared/tempo'
import { useStore } from '../estado'
import { Icone } from '../pecas/Icone'
import { Area, Chip, Confirm, Face, Pick, WhoKnows } from '../pecas/pecas'

const ONDE = ['personagem', 'lugar', 'faccao', 'historia', 'sessao'] as const
export function Pistas() {
  const s = useStore()
  const l = s.world.mysteries ?? []
  const [tab, setTab] = useState<'pistas' | 'segredos'>('pistas')
  const [ask, setAsk] = useState<string>()
  const set = (mysteries: Misterio[]) => s.setWorld({ ...s.world, mysteries })
  const put = (id: string, p: Partial<Misterio>) => set(l.map((m) => (m.id === id ? { ...m, ...p } : m)))
  const gone = l.find((m) => m.id === ask)
  return (
    <section className="pistas">
      <header className="topo"><h1>Pistas e segredos</h1>{tab === 'pistas' && <button className="btn primary" onClick={() => set([...l, { id: freeId('misterio', (id) => l.some((x) => x.id === id)), title: '', truth: '', clues: [] }])}><Icone n="mais" />Novo mistério</button>}</header>
      <div className="filtros"><button aria-pressed={tab === 'pistas'} onClick={() => setTab('pistas')}>Mistérios</button><button aria-pressed={tab === 'segredos'} onClick={() => setTab('segredos')}>O que a mesa não sabe</button></div>
      {tab === 'segredos' ? <Segredos /> : <>
        {!l.length && <div className="zero"><p>Um mistério é uma pergunta que os jogadores vão tentar responder. Dê a cada um pelo menos três pistas, em lugares diferentes. O aplicativo avisa quando só há uma.</p></div>}
        {[...l].sort((a, b) => Number(!!a.done) - Number(!!b.done)).map((m) => { const w = alerta(m); const clue = (i: number, p: Partial<Pista>) => put(m.id, { clues: m.clues.map((c, k) => (k === i ? { ...c, ...p } : c)) }); return (
          <article className={'misterio' + (m.done ? ' feito' : '')} key={m.id}>
            <header><Icone n={m.done ? 'feito' : 'duvida'} /><input className="input" aria-label="A pergunta" placeholder="Quem fez isso? O que há lá dentro?" value={m.title} onChange={(e) => put(m.id, { title: e.target.value })} />{w && <span className="alerta">{w}</span>}</header>
            <Area label="A verdade" hint="A verdade, que só você sabe" value={m.truth} onChange={(truth) => put(m.id, { truth })} />
            {m.clues.map((c, i) => <div className="pista" key={c.id}><input type="checkbox" aria-label="Já acharam" title="Já acharam" checked={!!c.found} onChange={(e) => clue(i, { found: e.target.checked || undefined })} /><Area label="Pista" hint="O que eles podem descobrir" value={c.text} onChange={(text) => clue(i, { text })} />{s.get(c.to) ? <Chip e={s.get(c.to)!} onDrop={() => clue(i, { to: undefined })} /> : <Pick label="Onde está" kinds={[...ONDE]} create="lugar" onPick={(o) => clue(i, { to: o.id })} />}<button className="x" aria-label="Tirar pista" onClick={() => put(m.id, { clues: m.clues.filter((_, k) => k !== i) })}><Icone n="fechar" /></button></div>)}
            <footer className="chips"><button className="btn small" onClick={() => put(m.id, { clues: [...m.clues, { id: freeId('pista', (id) => m.clues.some((x) => x.id === id)), text: '' }] })}><Icone n="mais" />Pista</button><button className="btn small" aria-pressed={!!m.done} onClick={() => put(m.id, { done: m.done ? undefined : true })}><Icone n="feito" />{m.done ? 'Resolvido' : 'Marcar como resolvido'}</button><button className="btn small perigo" aria-label="Excluir mistério" onClick={() => setAsk(m.id)}><Icone n="excluir" /></button></footer>
          </article>) })}</>}
      {gone && <Confirm title={`Excluir ${gone.title || 'este mistério'}?`} text="As pistas dele também saem. Isso não vai para a Lixeira." ok="Excluir" onClose={() => setAsk(undefined)} onYes={() => set(l.filter((x) => x.id !== gone.id))} />}
    </section>
  )
}
/** Todos os fatos que a mesa inteira ainda não sabe, num lugar só */
function Segredos() {
  const s = useStore()
  const l = useMemo(() => s.ents.flatMap((e): { e: Entity; i: number }[] => e.facts.flatMap((f, i) => (f.who !== 'mesa' && f.text.trim() ? [{ e, i }] : []))), [s.ents])
  if (!l.length) return <div className="zero"><p>Os fatos que você escreve em <b>O que há para descobrir</b>, na página de cada coisa, aparecem aqui enquanto a mesa não sabe.</p></div>
  return <div className="segredos">{l.map(({ e, i }) => <div key={e.id + i}><button className="quem" onClick={() => s.open(e.id)}><Face e={e} /><span><b>{e.name}</b><small className="mute">{sectionOf(e.kind).one}</small></span></button><p>{e.facts[i].text}</p><WhoKnows who={e.facts[i].who} onChange={(who) => s.change(e.id, (x) => ({ facts: x.facts.map((f, k) => (k === i ? { ...f, who } : f)) }))} /></div>)}</div>
}
