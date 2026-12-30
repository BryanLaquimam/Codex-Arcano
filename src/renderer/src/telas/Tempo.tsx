import { useState } from 'react'
import { ARES, arDe, clima, CLIMAS, escolher, fixar, novaSemente, resumo, type Ar, type Tempo } from '@shared/clima'
import { freeId, type Scene } from '@shared/modelo'
import { emCada, semUso } from '@shared/montagem'
import { ajustar, CALENDARIOS, compara, curta, diasNoMes, estacao, fase, noDia, nomeDaFase, numeroDoDia, porExtenso, semana, somar, type Ameaca, type Calendario, type Data, type Evento } from '@shared/tempo'
import { useStore } from '../estado'
import { LevarFoundry } from '../pecas/Levar'
import { Mostrar } from '../mostrar'
import { Icone, IconeClima } from '../pecas/Icone'
import { Area, Chip, Confirm, Modal, Pick, useSair } from '../pecas/pecas'

const swap = <T,>(l: T[], i: number, v: T) => l.map((x, k) => (k === i ? v : x))
const cut = <T,>(l: T[], i: number) => l.filter((_, k) => k !== i)
const ONDE = ['personagem', 'lugar', 'faccao', 'item', 'historia', 'sessao'] as const
export function Luazinha({ f, color, name }: { f: number; color: string; name: string }) {
  const k = Math.cos(f * 2 * Math.PI)
  const right = f < 0.5
  // Metade iluminada mais a barriga da sombra
  const d = `M12 2A10 10 0 0 ${right ? 1 : 0} 12 22A${Math.abs(k) * 10} 10 0 0 ${k > 0 === right ? 0 : 1} 12 2`
  return <svg className="luazinha" viewBox="0 0 24 24" role="img" aria-label={`${name}: ${nomeDaFase(f)}`}><title>{`${name}: ${nomeDaFase(f)}`}</title><circle cx="12" cy="12" r="10" />{f > 0.02 && f < 0.98 && <path d={d} fill={color} />}</svg>
}
export function Calendar() {
  const s = useStore()
  const c = s.world.calendar
  const [tab, setTab] = useState<'mes' | 'linha' | 'ameacas'>('mes')
  const [edit, setEdit] = useState<Calendario>()
  const [levar, setLevar] = useState(false)
  if (!c) return <section><header className="topo"><h1>Calendário</h1></header><div className="zero"><h2>Como o tempo passa neste mundo?</h2><p>Escolha por onde começar. Meses, semanas, luas e estações mudam como você quiser.</p><div className="opcoes">{CALENDARIOS.map((k) => <button className="btn" key={k.name} onClick={() => setEdit(k.make())}><b>{k.name}</b><small>{k.about}</small></button>)}</div></div>{edit && <Montar start={edit} onClose={() => setEdit(undefined)} />}</section>
  return (
    <section className="tempo">
      <header className="topo"><h1>Calendário</h1><button className="btn" onClick={() => setEdit(c)}><Icone n="nota" />Mudar o calendário</button><button className="btn" onClick={() => setLevar(true)}><Icone n="mapa" />Levar para o Foundry</button></header>{levar && <LevarFoundry cal onClose={() => setLevar(false)} />}
      <div className="filtros"><button aria-pressed={tab === 'mes'} onClick={() => setTab('mes')}>Mês</button><button aria-pressed={tab === 'linha'} onClick={() => setTab('linha')}>Linha do tempo</button><button aria-pressed={tab === 'ameacas'} onClick={() => setTab('ameacas')}>Ameaças</button></div>
      {tab === 'mes' && <Mes c={c} />}{tab === 'linha' && <Linha c={c} />}{tab === 'ameacas' && <Ameacas />}
      {edit && <Montar start={edit} onClose={() => setEdit(undefined)} />}
    </section>
  )
}
function Mes({ c }: { c: Calendario }) {
  const s = useStore()
  const [at, setAt] = useState({ y: c.today.y, m: Math.min(c.today.m, c.months.length - 1) })
  const [sel, setSel] = useState<Data>(c.today)
  const [form, setForm] = useState<Evento>()
  const events = s.world.events ?? []
  const w = c.weekdays.length || 7
  const n = diasNoMes(c, at.y, at.m)
  const lead = c.weekdays.length ? semana(c, { ...at, d: 1 }) : 0
  const step = (k: number) => setAt((a) => { const m = a.m + k; return m < 0 ? { y: a.y - 1, m: c.months.length - 1 } : m >= c.months.length ? { y: a.y + 1, m: 0 } : { y: a.y, m } })
  const today = (d: Data) => { s.setWorld({ ...s.world, calendar: { ...c, today: d } }); setSel(d); setAt({ y: d.y, m: d.m }) }
  const list = noDia(events, sel)
  const muda = (k: Calendario) => s.setWorld({ ...s.world, calendar: k })
  const [agora, dia] = [clima(c, c.today), clima(c, sel)]
  return (
    <>
      <div className="hoje"><div><small className="mute">Hoje no mundo</small><b>{porExtenso(c, c.today)}</b><span className="mute">{estacao(c, c.today)}</span></div>{agora && <span className="fase climahoje" title={CLIMAS[agora.kind].texto}><IconeClima k={agora.kind} /><small>{CLIMAS[agora.kind].nome}<br />{agora.graus} °C</small></span>}{c.moons.map((l, i) => <span className="fase" key={i}><Luazinha f={fase(c, l, c.today)} color={l.color} name={l.name} /><small>{l.name}<br />{nomeDaFase(fase(c, l, c.today))}</small></span>)}<div className="chips"><button className="btn small" onClick={() => today(somar(c, c.today, -1))}>Voltar um dia</button><button className="btn small primary" onClick={() => today(somar(c, c.today, 1))}>Passar um dia</button><button className="btn small" onClick={() => today(somar(c, c.today, w))}>Passar uma semana</button><Mostrar small p={{ kind: 'texto', title: porExtenso(c, c.today), text: [estacao(c, c.today), agora && `${resumo(agora)}. ${CLIMAS[agora.kind].texto}`, ...c.moons.map((l) => `${l.name}: ${nomeDaFase(fase(c, l, c.today)).toLowerCase()}`)].filter(Boolean).join('\n\n') }} what="A data" /></div></div>
      <div className="mescab"><button className="btn small" aria-label="Mês anterior" onClick={() => step(-1)}><Icone n="voltar" /></button><h2>{c.months[at.m]?.name}</h2><label>Ano <input className="input mini" type="number" value={at.y} onChange={(e) => setAt({ ...at, y: Math.trunc(Number(e.target.value)) || 0 })} /> {c.era}</label><button className="btn small" aria-label="Próximo mês" onClick={() => step(1)}><span className="vira"><Icone n="voltar" /></span></button>{(at.y !== c.today.y || at.m !== c.today.m) && <button className="btn small" onClick={() => { setAt(c.today); setSel(c.today) }}>Ir para hoje</button>}{!c.weather && <button className="btn small" title="Cada dia ganha um clima, conforme a estação" onClick={() => muda({ ...c, weather: { seed: novaSemente() } })}><Icone n="brilho" />Gerar clima</button>}</div>
      <div className="mes" style={{ gridTemplateColumns: `repeat(${w},minmax(0,1fr))` }}>
        {c.weekdays.map((d, i) => <small className="mute" key={i}>{d}</small>)}
        {Array.from({ length: lead }, (_, i) => <span key={'v' + i} />)}
        {Array.from({ length: n }, (_, i) => { const d = { ...at, d: i + 1 }; const ev = noDia(events, d); const k = clima(c, d); const full = c.moons.filter((l) => { const [a, b] = [fase(c, l, d), fase(c, l, somar(c, d, -1))]; return a >= 0.5 && b < 0.5 }); return <button key={i} className={compara(d, c.today) === 0 ? 'hj' : ''} aria-pressed={compara(d, sel) === 0} onClick={() => setSel(d)}><b>{i + 1}{k && <IconeClima k={k.kind} />}</b>{full.map((l, k) => <Luazinha key={k} f={0.5} color={l.color} name={l.name} />)}{ev.slice(0, 2).map((e) => <span key={e.id} className={e.known ? '' : 'so'}>{e.title}</span>)}{ev.length > 2 && <span>+{ev.length - 2}</span>}</button> })}
      </div>
      <section><h2>{curta(c, sel)}</h2>{dia && <div className="acontecimento climadia"><IconeClima k={dia.kind} /><b>{resumo(dia)}<small className="mute">{CLIMAS[dia.kind].texto}</small></b><select className="input" aria-label="Clima do dia" value={dia.kind === dia.sorteado ? '' : dia.kind} onChange={(e) => muda(fixar(c, sel, (e.target.value || undefined) as Tempo | undefined))}><option value="">Do sorteio: {CLIMAS[dia.sorteado].nome}</option>{(Object.keys(CLIMAS) as Tempo[]).filter((k) => k !== dia.sorteado).map((k) => <option key={k} value={k}>{CLIMAS[k].nome}</option>)}</select><button className="btn small" onClick={() => muda(fixar(c, sel, escolher(dia.ar, Math.random(), dia.kind)))}><Icone n="brilho" />Sortear outro</button></div>}{list.map((e) => <Fato key={e.id} e={e} onEdit={() => setForm(e)} />)}<div className="chips"><button className="btn" onClick={() => setForm({ id: '', date: sel, title: '', text: '' })}><Icone n="mais" />Acontecimento</button>{compara(sel, c.today) !== 0 && <button className="btn" onClick={() => today(sel)}><Icone n="calendario" />Hoje é este dia</button>}</div></section>
      {form && <EventoForm c={c} start={form} onClose={() => setForm(undefined)} />}
    </>
  )
}
function Fato({ e, onEdit }: { e: Evento; onEdit: () => void }) {
  const s = useStore()
  const o = s.get(e.to)
  return <div className="acontecimento"><b>{e.title}</b>{!e.known && <small className="mute"><Icone n="segredo" /> Só você</small>}{e.yearly && <small className="mute">Todo ano</small>}<button className="btn small" onClick={onEdit}>Editar</button>{e.text && <p>{e.text}</p>}{o && <Chip e={o} />}</div>
}
function EventoForm({ c, start, onClose }: { c: Calendario; start: Evento; onClose: () => void }) {
  const s = useStore()
  const [e, setE] = useState(start)
  const [leave, asking] = useSair(JSON.stringify(e) !== JSON.stringify(start), onClose)
  const l = s.world.events ?? []
  const set = (p: Partial<Evento>) => setE({ ...e, ...p })
  const save = () => { const n = { ...e, title: e.title.trim(), date: ajustar(c, e.date) }; s.setWorld({ ...s.world, events: n.id ? l.map((x) => (x.id === n.id ? n : x)) : [...l, { ...n, id: freeId(n.title, (id) => l.some((x) => x.id === id)) }] }); onClose() }
  return (
    <Modal title={start.id ? 'Mudar acontecimento' : 'Novo acontecimento'} onClose={leave}><form onSubmit={(x) => { x.preventDefault(); if (e.title.trim()) save() }}>
      <label>O que aconteceu<input className="input" value={e.title} onChange={(x) => set({ title: x.target.value })} /></label>
      <div className="chips dataform"><label>Dia<input className="input mini" type="number" min={1} max={diasNoMes(c, e.date.y, e.date.m)} value={e.date.d} onChange={(x) => set({ date: { ...e.date, d: Number(x.target.value) || 1 } })} /></label><label>Mês<select className="input" value={e.date.m} onChange={(x) => set({ date: { ...e.date, m: Number(x.target.value) } })}>{c.months.map((m, i) => <option key={i} value={i}>{m.name}</option>)}</select></label><label>Ano<input className="input mini" type="number" value={e.date.y} onChange={(x) => set({ date: { ...e.date, y: Math.trunc(Number(x.target.value)) || 0 } })} /></label></div>
      <label>Detalhes<textarea className="input" rows={4} value={e.text} onChange={(x) => set({ text: x.target.value })} /></label>
      <label className="check"><input type="checkbox" checked={!!e.known} onChange={(x) => set({ known: x.target.checked || undefined })} /> Os jogadores sabem</label><label className="check"><input type="checkbox" checked={!!e.yearly} onChange={(x) => set({ yearly: x.target.checked || undefined })} /> Repete todo ano</label>
      {s.get(e.to) ? <Chip e={s.get(e.to)!} onDrop={() => set({ to: undefined })} /> : <Pick label="Ligar a alguma coisa" kinds={[...ONDE]} onPick={(o) => set({ to: o.id })} />}
      <footer>{start.id && <button type="button" className="btn perigo" onClick={() => { s.setWorld({ ...s.world, events: l.filter((x) => x.id !== start.id) }); onClose() }}><Icone n="excluir" />Excluir</button>}<button type="button" className="btn" onClick={leave}>Cancelar</button><button className="btn primary" disabled={!e.title.trim()}><Icone n="feito" />Salvar</button></footer></form>{asking}</Modal>
  )
}
function Linha({ c }: { c: Calendario }) {
  const s = useStore()
  const [form, setForm] = useState<Evento>()
  const [table, setTable] = useState(false)
  const l = [...(s.world.events ?? [])].filter((e) => !table || e.known).sort((a, b) => compara(a.date, b.date))
  const now = l.findIndex((e) => compara(e.date, c.today) > 0)
  const mark = <li className="marcahoje" key="agora"><b>Hoje</b><span>{curta(c, c.today)}</span></li>
  return (
    <><div className="chips"><button className="btn primary" onClick={() => setForm({ id: '', date: c.today, title: '', text: '' })}><Icone n="mais" />Acontecimento</button><label className="check"><input type="checkbox" checked={table} onChange={(e) => setTable(e.target.checked)} /> Só o que a mesa sabe</label></div>
      {!l.length ? <div className="zero"><p>O que já aconteceu neste mundo, antes e durante a campanha, aparece aqui em ordem.</p></div> : <ol className="linhadotempo">{l.flatMap((e, i) => [i === now ? mark : null, <li key={e.id}>{(i === 0 || l[i - 1].date.y !== e.date.y) && <h2>Ano {e.date.y}</h2>}<small className="mute">{e.date.d} de {c.months[e.date.m]?.name}</small><Fato e={e} onEdit={() => setForm(e)} /></li>])}{now < 0 && mark}</ol>}
      {form && <EventoForm c={c} start={form} onClose={() => setForm(undefined)} />}</>
  )
}
export function Relogio({ t, onClick }: { t: Ameaca; onClick?: (n: number) => void }) {
  const n = Math.max(1, t.steps.length)
  const pt = (i: number) => { const a = (i / n) * 2 * Math.PI - Math.PI / 2; return `${50 + 46 * Math.cos(a)} ${50 + 46 * Math.sin(a)}` }
  return <svg className="roda" viewBox="0 0 100 100" role="img" aria-label={`${t.name}: ${t.done} de ${t.steps.length}`}>{n === 1 ? <circle cx="50" cy="50" r="46" className={t.done ? 'on' : ''} onClick={() => onClick?.(t.done ? 0 : 1)} /> : t.steps.map((_, i) => <path key={i} className={i < t.done ? 'on' : ''} d={`M50 50L${pt(i)}A46 46 0 ${n === 1 ? 1 : 0} 1 ${pt(i + 1)}Z`} onClick={() => onClick?.(i + 1 === t.done ? i : i + 1)}><title>{t.steps[i] || `Passo ${i + 1}`}</title></path>)}</svg>
}
function Ameacas() {
  const s = useStore()
  const l = s.world.threats ?? []
  const [ask, setAsk] = useState<number>()
  const put = (i: number, p: Partial<Ameaca>) => s.setWorld({ ...s.world, threats: swap(l, i, { ...l[i], ...p }) })
  return (
    <><p className="mute">O que o vilão faz se ninguém impedir. Avance um passo quando o tempo passar ou o grupo falhar.</p>
      <div className="ameacas">{l.map((t, i) => (
        <article key={t.id} className={t.steps.length > 0 && t.done >= t.steps.length ? 'cheia' : ''}><Relogio t={t} onClick={(done) => put(i, { done })} />
          <div><input className="input" aria-label="Nome da ameaça" value={t.name} onChange={(e) => put(i, { name: e.target.value })} />
            <ol>{t.steps.map((x, k) => <li key={k} className={k < t.done ? 'feito' : k === t.done ? 'proximo' : ''}><Area label={`Passo ${k + 1}`} hint="O que acontece" value={x} onChange={(v) => put(i, { steps: swap(t.steps, k, v) })} /><button className="x" aria-label={`Tirar passo ${k + 1}`} onClick={() => put(i, { steps: cut(t.steps, k), done: Math.min(t.done - (k < t.done ? 1 : 0), t.steps.length - 1) })}><Icone n="fechar" /></button></li>)}</ol>
            <div className="chips"><button className="btn small primary" disabled={t.done >= t.steps.length} onClick={() => put(i, { done: t.done + 1 })}><Icone n="alvo" />Avançar</button><button className="btn small" disabled={!t.done} onClick={() => put(i, { done: t.done - 1 })}>Recuar</button><button className="btn small" disabled={t.steps.length >= 24} onClick={() => put(i, { steps: [...t.steps, ''] })}><Icone n="mais" />Passo</button>{s.get(t.to) ? <Chip e={s.get(t.to)!} onDrop={() => put(i, { to: undefined })} /> : <Pick label="De quem é" kinds={['personagem', 'faccao']} onPick={(o) => put(i, { to: o.id })} />}<button className="btn small perigo" aria-label={`Excluir ${t.name}`} onClick={() => setAsk(i)}><Icone n="excluir" /></button></div></div></article>))}</div>
      <button className="btn" onClick={() => s.setWorld({ ...s.world, threats: [...l, { id: freeId('ameaca', (id) => l.some((x) => x.id === id)), name: 'Nova ameaça', steps: ['', '', '', ''], done: 0 }] })}><Icone n="mais" />Ameaça</button>
      {ask !== undefined && l[ask] && <Confirm title={`Excluir ${l[ask].name}?`} text="Os passos dela também saem. Isso não vai para a Lixeira." ok="Excluir" onClose={() => setAsk(undefined)} onYes={() => { const f = (c: Scene) => semUso(c, 'ameaca', l[ask].id); s.mudarCenas(f); s.setWorld({ ...s.world, threats: cut(l, ask), drawer: emCada(s.world.drawer, f) }) }} />}</>
  )
}
function Montar({ start, onClose }: { start: Calendario; onClose: () => void }) {
  const s = useStore()
  const [c, setC] = useState(start)
  const [leave, asking] = useSair(JSON.stringify(c) !== JSON.stringify(start), onClose)
  const set = (p: Partial<Calendario>) => setC({ ...c, ...p })
  const total = c.months.reduce((n, m) => n + m.days, 0)
  const num = (v: string, min: number, max: number) => Math.min(max, Math.max(min, Math.trunc(Number(v)) || min))
  const save = () => {
    const last = c.months.length - 1
    const ok: Calendario = { ...c, first: c.weekdays.length ? c.first % c.weekdays.length : 0, seasons: c.seasons.map((x) => ({ ...x, m: Math.min(x.m, last) })), weather: c.weather?.fixed ? { ...c.weather, fixed: c.weather.fixed.map((f) => ({ ...f, date: ajustar(c, f.date) })) } : c.weather, leap: c.leap && { ...c.leap, m: Math.min(c.leap.m, last) } }
    ok.today = ajustar(ok, ok.today)
    s.setWorld({ ...s.world, calendar: ok, events: s.world.events?.map((e) => ({ ...e, date: ajustar(ok, e.date) })) })
    onClose()
  }
  const shiftOf = (cycle: number) => { const n = numeroDoDia(c, ajustar(c, c.today)); return ((n % cycle) + cycle) % cycle }
  return (
    <Modal title="O calendário do mundo" wide onClose={leave}><div className="montar">
      <section><h3>Meses <small className="mute">{total} dias no ano</small></h3>{c.months.map((m, i) => <div key={i}><input className="input" aria-label={`Mês ${i + 1}`} value={m.name} onChange={(e) => set({ months: swap(c.months, i, { ...m, name: e.target.value }) })} /><input className="input mini" type="number" aria-label="Dias" min={1} max={400} value={m.days} onChange={(e) => set({ months: swap(c.months, i, { ...m, days: num(e.target.value, 1, 400) }) })} /><button className="x" disabled={c.months.length < 2} aria-label={`Tirar ${m.name}`} onClick={() => set({ months: cut(c.months, i) })}><Icone n="fechar" /></button></div>)}<button className="btn small" disabled={c.months.length >= 60} onClick={() => set({ months: [...c.months, { name: `Mês ${c.months.length + 1}`, days: 30 }] })}><Icone n="mais" />Mês</button></section>
      <section><h3>Dias da semana</h3>{c.weekdays.map((d, i) => <div key={i}><input className="input" aria-label={`Dia ${i + 1}`} value={d} onChange={(e) => set({ weekdays: swap(c.weekdays, i, e.target.value) })} /><button className="x" aria-label={`Tirar ${d}`} onClick={() => set({ weekdays: cut(c.weekdays, i) })}><Icone n="fechar" /></button></div>)}<button className="btn small" disabled={c.weekdays.length >= 30} onClick={() => set({ weekdays: [...c.weekdays, `Dia ${c.weekdays.length + 1}`] })}><Icone n="mais" />Dia</button></section>
      <section><h3>Luas</h3>{c.moons.map((l, i) => <div key={i}><input className="input" aria-label="Nome da lua" value={l.name} onChange={(e) => set({ moons: swap(c.moons, i, { ...l, name: e.target.value }) })} /><input className="input mini" type="number" step="0.5" min={1} title="Dias de uma lua nova até a outra" aria-label="Dias do ciclo" value={l.cycle} onChange={(e) => set({ moons: swap(c.moons, i, { ...l, cycle: Math.min(5000, Math.max(1, Number(e.target.value) || 1)) }) })} /><input className="input cor" type="color" aria-label="Cor" value={l.color} onChange={(e) => set({ moons: swap(c.moons, i, { ...l, color: e.target.value }) })} /><button className="btn small" title="Acerta a lua para nova na data de hoje do mundo" onClick={() => set({ moons: swap(c.moons, i, { ...l, shift: shiftOf(l.cycle) }) })}>Nova hoje</button><button className="x" aria-label={`Tirar ${l.name}`} onClick={() => set({ moons: cut(c.moons, i) })}><Icone n="fechar" /></button></div>)}<button className="btn small" onClick={() => set({ moons: [...c.moons, { name: 'Lua', cycle: 30, shift: 0, color: '#dfe6f0' }] })}><Icone n="mais" />Lua</button>
        <h3>Estações</h3>{c.seasons.map((x, i) => <div key={i}><input className="input" aria-label="Nome da estação" value={x.name} onChange={(e) => set({ seasons: swap(c.seasons, i, { ...x, name: e.target.value }) })} /><select className="input" aria-label="Começa no mês" value={Math.min(x.m, c.months.length - 1)} onChange={(e) => set({ seasons: swap(c.seasons, i, { ...x, m: Number(e.target.value) }) })}>{c.months.map((m, k) => <option key={k} value={k}>{m.name}</option>)}</select><input className="input mini" type="number" min={1} aria-label="No dia" value={x.d} onChange={(e) => set({ seasons: swap(c.seasons, i, { ...x, d: num(e.target.value, 1, 400) }) })} /><button className="x" aria-label={`Tirar ${x.name}`} onClick={() => set({ seasons: cut(c.seasons, i) })}><Icone n="fechar" /></button></div>)}<button className="btn small" onClick={() => set({ seasons: [...c.seasons, { name: 'Estação', m: 0, d: 1 }] })}><Icone n="mais" />Estação</button>
        <h3>Clima</h3><label className="check"><input type="checkbox" checked={!!c.weather} onChange={(e) => set({ weather: e.target.checked ? start.weather ?? { seed: novaSemente() } : undefined })} /> Cada dia tem um clima, conforme a estação</label>{c.weather && c.seasons.map((x, i) => <div key={i}><span className="nomedaestacao">{x.name}</span><select className="input" aria-label={`Clima de ${x.name}`} value={arDe(x)} onChange={(e) => set({ seasons: swap(c.seasons, i, { ...x, ar: e.target.value as Ar }) })}>{(Object.keys(ARES) as Ar[]).map((k) => <option key={k} value={k}>{ARES[k].nome}</option>)}</select></div>)}{c.weather && <button className="btn small" title="Muda o clima de todos os dias, menos os que você escolheu" onClick={() => set({ weather: { ...c.weather, seed: novaSemente() } })}><Icone n="brilho" />Sortear todos de novo</button>}</section>
      <section><h3>Hoje</h3><div><input className="input mini" type="number" min={1} aria-label="Dia" value={c.today.d} onChange={(e) => set({ today: { ...c.today, d: num(e.target.value, 1, 400) } })} /><select className="input" aria-label="Mês" value={Math.min(c.today.m, c.months.length - 1)} onChange={(e) => set({ today: { ...c.today, m: Number(e.target.value) } })}>{c.months.map((m, k) => <option key={k} value={k}>{m.name}</option>)}</select><input className="input mini" type="number" aria-label="Ano" value={c.today.y} onChange={(e) => set({ today: { ...c.today, y: num(e.target.value, -100000, 100000) } })} /></div>
        <label>Nome da era<input className="input" placeholder="depois da queda" value={c.era} onChange={(e) => set({ era: e.target.value })} /></label>
        {c.weekdays.length > 0 && <label>Hoje é<select className="input" value={semana(c, ajustar(c, c.today))} onChange={(e) => set({ first: (((Number(e.target.value) - semana(c, ajustar(c, c.today)) + c.first) % c.weekdays.length) + c.weekdays.length) % c.weekdays.length })}>{c.weekdays.map((d, i) => <option key={i} value={i}>{d}</option>)}</select></label>}
        <label className="check"><input type="checkbox" checked={!!c.leap} onChange={(e) => set({ leap: e.target.checked ? { every: 4, m: 0 } : undefined })} /> Um mês ganha um dia de vez em quando</label>{c.leap && <div><span>A cada</span><input className="input mini" type="number" min={2} max={1000} aria-label="Anos" value={c.leap.every} onChange={(e) => set({ leap: { ...c.leap!, every: num(e.target.value, 2, 1000) } })} /><span>anos, em</span><select className="input" aria-label="Mês que ganha o dia" value={c.leap.m} onChange={(e) => set({ leap: { ...c.leap!, m: Number(e.target.value) } })}>{c.months.map((m, k) => <option key={k} value={k}>{m.name}</option>)}</select></div>}</section>
    </div><footer><button className="btn" onClick={leave}>Cancelar</button><button className="btn primary" onClick={save}><Icone n="feito" />Salvar</button></footer>{asking}</Modal>
  )
}
