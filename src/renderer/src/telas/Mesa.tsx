import { useEffect, useState } from 'react'
import { fmtMin, playedMs, relsOf, type Entity } from '@shared/modelo'
import { useStore } from '../estado'
import { Face, Secret } from '../pecas/pecas'
import { Mostrar } from '../mostrar'
import { Refs } from '../pecas/Ficha'
import { Icone } from '../pecas/Icone'
import { Ampliar } from '../pecas/Ampliar'
import { Rich } from '../pecas/Texto'

/** Quem é, num relance: o que ajuda a interpretar primeiro, segredos cobertos */
export function Relance({ e, onClose }: { e: Entity; onClose: () => void }) {
  const s = useStore()
  const rels = relsOf(e, s.ents).filter((r) => { const o = s.get(r.id); return o && r.why.trim() && !['nota', 'sessao', 'mapa'].includes(o.kind) }).slice(0, 10)
  const known = (r: (typeof rels)[number]) => (r.mine ? e : s.get(r.id))?.links[r.index]?.who === 'mesa'
  const line = (r: (typeof rels)[number]) => <p className="par" key={(r.mine ? 'm' : 'o') + r.id + r.index}><button className="link" onClick={() => s.open(r.id)}>{s.get(r.id)?.name}</button> {r.why}</p>
  return (
    <aside className="relance" aria-label={e.name}>
      <button className="btn round fecha" aria-label="Fechar" onClick={onClose}><Icone n="fechar" /></button>{e.image ? <Ampliar image={e.image} name={e.name}><Face e={e} full /></Ampliar> : <Face e={e} full />}<h2>{e.name}</h2><p className="mute">{e.subtitle}</p>{e.image && <Mostrar small p={{ kind: 'imagem', image: e.image, title: e.name }} what={e.name} />}
      {e.fields.filter((f) => f.value.trim()).map((f, i) => (/^segredo/i.test(f.label) ? <Secret key={i} what={f.label}>{f.value}</Secret> : <div className="par" key={i}><b>{f.label}</b><p>{f.value}</p></div>))}
      {e.facts.filter((f) => f.text).map((f, i) => (f.who === 'mesa' ? <p key={'f' + i} className="par">{f.text}</p> : <Secret key={'f' + i} what={f.who.length ? `Só ${f.who.map((x) => s.get(x)?.name).filter(Boolean).join(', ')} sabe` : 'Segredo'}>{f.text}</Secret>))}
      {rels.filter(known).map(line)}
      {rels.some((r) => !known(r)) && <Secret what="Ligações que a mesa não sabe">{rels.filter((r) => !known(r)).map(line)}</Secret>}
      {e.body.trim() && <Secret what="Anotações"><Rich text={e.body} self={e.id} /></Secret>}
      {!!e.refs?.length && <Secret what="Do compêndio"><Refs refs={e.refs} /></Secret>}
      <button className="btn" onClick={() => s.open(e.id)}>Abrir página</button>
    </aside>
  )
}
export function Mesa({ e }: { e: Entity }) {
  const s = useStore()
  const [now, setNow] = useState(Date.now())
  const [who, setWho] = useState<string>()
  const [script, setScript] = useState(false)
  const play = e.play ?? { elapsedMs: 0, target: 210 }
  useEffect(() => { if (!play.since) return; const t = window.setInterval(() => setNow(Date.now()), 5000); return () => window.clearInterval(t) }, [play.since])
  const scenes = e.scenes ?? []
  const c = scenes.find((x) => x.id === play.scene) ?? scenes.find((x) => !x.done) ?? scenes[0]
  const ms = playedMs(play, Math.max(now, play.since ?? 0))
  const left = play.target - ms / 60000
  const plan = scenes.filter((x) => !x.done).reduce((a, x) => a + (x.minutes ?? 0), 0)
  const over = plan - left
  const run = () => { const t = Date.now(); setNow(t); s.change(e.id, { play: play.since ? { ...play, elapsedMs: playedMs(play, t), since: undefined } : { ...play, since: t } }) }
  const next = () => c && s.change(e.id, (x) => { const l = (x.scenes ?? []).map((q) => (q.id === c.id ? { ...q, done: true } : q)); const i = l.findIndex((q) => q.id === c.id); return { scenes: l, play: { ...play, scene: (l.slice(i + 1).find((q) => !q.done) ?? l.find((q) => !q.done))?.id } } })
  const always = (e.fields.find((f) => /qualquer jeito/i.test(f.label))?.value ?? '').split('\n').filter((x) => x.trim())
  const person = s.get(who)
  const cast = (c?.cast ?? []).map((id) => s.get(id)).filter((x) => !!x).sort((a, b) => Number(!!a.pj) - Number(!!b.pj))
  return (
    <section className={'mesa' + (person ? ' com' : '')}>
      <header><button className="btn" onClick={() => s.open(e.id)}><Icone n="voltar" />Sair da mesa</button><h1>{e.name}</h1>
        <div className="relogio"><button className="btn primary" onClick={run}><Icone n={play.since ? 'pausa' : 'tocar'} />{play.since ? 'Pausar' : ms ? 'Continuar' : 'Começar'}</button><strong>{fmtMin(ms / 60000)}</strong><label className="mute">de <input className="input mini" type="number" min={10} step={10} aria-label="Duração em minutos" value={play.target} onChange={(x) => s.change(e.id, { play: { ...play, target: Number(x.target.value) || 0 } })} /> min</label>{plan > 0 && over > 10 && <span className="alerta">Vai passar {fmtMin(over)}</span>}{ms > 0 && !play.since && <button className="btn small" onClick={() => s.change(e.id, { play: { ...play, elapsedMs: 0 } })}><Icone n="refazer" />Zerar</button>}</div></header>
      {e.recap?.trim() && ms < 30 * 60000 && <details className="recap"><summary>Anteriormente…</summary><Rich text={e.recap} /><Mostrar small p={{ kind: 'texto', title: 'Anteriormente…', text: e.recap }} what="O resumo" /></details>}
      <nav className="trilho" aria-label="Cenas">{scenes.map((x, i) => <button key={x.id} aria-current={x.id === c?.id} className={x.done ? 'feita' : ''} onClick={() => s.change(e.id, { play: { ...play, scene: x.id } })}><span className="num">{x.done ? <Icone n="feito" /> : i + 1}</span>{x.title || 'Sem nome'}</button>)}</nav>
      {!c ? <div className="zero"><p>Esta sessão ainda não tem cenas.</p><button className="btn primary" onClick={() => s.open(e.id)}>Montar as cenas</button></div> : (
        <div className="agora">
          <div className="titcena"><h2>{c.title || 'Sem nome'}</h2>{c.minutes ? <span className="mute">{fmtMin(c.minutes)}</span> : null}{c.done ? <button className="btn" onClick={() => s.change(e.id, { scenes: scenes.map((x) => (x.id === c.id ? { ...x, done: undefined } : x)) })}>Desmarcar</button> : <button className="btn primary" onClick={next}><Icone n="feito" />Cena feita</button>}</div>
          {c.music.length > 0 && <div className="chips">{c.music.map((id) => s.get(id)).filter((x) => !!x).map((x) => <button className="btn" key={x.id} disabled={!x.url} onClick={() => void window.api.openUrl(x.url!)}><Icone n="musica" />{x.name}</button>)}</div>}
          <div className="elenco">{cast.map((x) => <button key={x.id} className="carta" aria-pressed={who === x.id} onClick={() => setWho(who === x.id ? undefined : x.id)}><Face e={x} /><span className="info"><b>{x.name}</b></span></button>)}</div>
          <div className="colunas">
            {always.length > 0 && <div><h3>Acontece de qualquer jeito</h3><ol>{always.map((x, i) => <li key={i}>{x}</li>)}</ol></div>}
            {!!e.goals?.length && <div><h3>Objetivos</h3>{e.goals.map((g, i) => <label className="check" key={i} title={g.detail}><input type="checkbox" checked={!!g.done} onChange={(x) => s.change(e.id, { goals: e.goals!.map((q, k) => (k === i ? { ...q, done: x.target.checked || undefined } : q)) })} /><span>{g.pj && <b>{s.get(g.pj)?.name}: </b>}{g.text}</span></label>)}</div>}
          </div>
          {c.notes.trim() && <><button className="btn" aria-expanded={script} onClick={() => setScript(!script)}><Icone n="pergaminho" />{script ? 'Esconder roteiro' : 'Ver roteiro da cena'}</button>{script && <Rich text={c.notes} />}</>}
        </div>
      )}
      {person && <Relance key={person.id} e={person} onClose={() => setWho(undefined)} />}
    </section>
  )
}
