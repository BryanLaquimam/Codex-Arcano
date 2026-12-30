import { useEffect, useMemo, useState } from 'react'
import { numero, val, type Ficha } from '@shared/compendio'
import { caberiam, nomes, parecidos, rolar, SONS, sortear } from '@shared/gerar'
import { useComp } from '../acervo'
import { useStore } from '../estado'
import { Icone } from '../pecas/Icone'
import { ListasDeImproviso } from '../pecas/Improvisar'
import '../pecas/mesa.css'
import { Pick } from '../pecas/pecas'

export function Geradores() {
  const c = useComp()
  useEffect(() => c.load(), [c])
  return <section className="geradores"><header className="topo"><h1>Geradores</h1></header><div className="fontes gers"><Nomes /><Tabelas /><Sorteio /><ListasDeImproviso /></div></section>
}
function Nomes() {
  const s = useStore()
  const seed = useMemo(() => s.ents.filter((e) => e.kind === 'personagem').map((e) => e.name), [s.ents])
  const like = useMemo(() => parecidos(seed, 1).length > 0, [seed])
  const [som, setSom] = useState(like ? 'mundo' : 'suave')
  const [out, setOut] = useState<string[]>([])
  return (
    <section><h3>Nomes</h3><p>{like ? 'Inventados na hora, inclusive com o som dos nomes que este mundo já tem.' : 'Inventados na hora. Com mais nomes no mundo, dá para imitar o som deles.'}</p>
      <div className="chips"><select className="input" aria-label="Jeito dos nomes" value={som} onChange={(e) => setSom(e.target.value)}>{like && <option value="mundo">Como os deste mundo</option>}{Object.entries(SONS).map(([k, x]) => <option key={k} value={k}>{x.name}</option>)}</select><button className="btn primary" onClick={() => setOut(som === 'mundo' ? parecidos(seed, 8) : nomes(som, 8))}><Icone n="refazer" />Gerar nomes</button></div>
      {out.length > 0 && <div className="sorteados dois">{out.map((n) => <div key={n}><b>{n}</b><button className="btn small" onClick={() => s.start('personagem', n)}><Icone n="personagem" />Personagem</button><button className="btn small" onClick={() => s.start('lugar', n)}><Icone n="lugar" />Lugar</button></div>)}</div>}
    </section>
  )
}
function Tabelas() {
  const c = useComp()
  const s = useStore()
  const l = c.fichas.filter((f) => f.cat === 'tabelas' && f.text.trim())
  const [id, setId] = useState('')
  const [out, setOut] = useState<string[]>([])
  const f = l.find((x) => x.id === id) ?? l[0]
  return (
    <section><h3>Suas tabelas</h3><p>Rumores, clima, o que há no bolso: crie uma ficha em <b>Tabelas para sortear</b>, com uma opção por linha.</p>
      {f ? <><div className="chips"><select className="input" aria-label="Tabela" value={f.id} onChange={(e) => { setId(e.target.value); setOut([]) }}>{l.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select><button className="btn primary" onClick={() => setOut((o) => [rolar(f.text), ...o].slice(0, 6))}><Icone n="refazer" />Sortear</button></div>{out.length > 0 && <div className="sorteados">{out.map((t, i) => <div key={out.length - i} className={i ? 'mute' : ''}>{i ? t : <b>{t}</b>}</div>)}</div>}</>
        : <button className="btn" onClick={() => s.go({ view: 'compendio' })}><Icone n="compendio" />Ir ao compêndio</button>}
    </section>
  )
}
function Sorteio() {
  const c = useComp()
  const s = useStore()
  const cats = c.acervo.cats.filter((x) => x.id !== 'tabelas' && c.fichas.some((f) => f.cat === x.id))
  const [id, setId] = useState('')
  const cat = cats.find((x) => x.id === id) ?? cats.find((x) => x.id === 'criaturas') ?? cats[0]
  const [by, setBy] = useState<Record<string, string>>({})
  const [min, setMin] = useState('')
  const [max, setMax] = useState('')
  const [n, setN] = useState(3)
  const [repeat, setRepeat] = useState(true)
  const [out, setOut] = useState<{ f: Ficha; n: number }[]>()
  const { num, sel } = useMemo(() => {
    const l = c.fichas.filter((f) => f.cat === cat?.id)
    const vals = (k: string) => [...new Set(l.map((f) => val(f, k)).filter(Boolean))]
    const all = (cat?.fields ?? []).map((k) => [k, vals(k)] as const).filter(([, v]) => v.length > 1)
    return { num: all.find(([, v]) => v.filter((x) => !Number.isNaN(numero(x))).length > v.length * 0.8)?.[0], sel: all.filter(([, v]) => v.length <= 40 && v.some((x) => Number.isNaN(numero(x)))).slice(0, 3).map(([k, v]) => [k, v.sort((a, b) => a.localeCompare(b, 'pt-BR'))] as const) }
  }, [c.fichas, cat])
  if (!cat) return <section><h3>Encontros e tesouros</h3><p>Sorteia criaturas e itens do compêndio deste mundo, que ainda está vazio.</p><button className="btn" onClick={() => s.go({ view: 'compendio' })}><Icone n="compendio" />Ir ao compêndio</button></section>
  const lim = (v: string) => (v.trim() === '' || Number.isNaN(numero(v)) ? undefined : numero(v))
  const ask = { cat: cat.id, by, range: num ? { field: num, min: lim(min), max: lim(max) } : undefined }
  const fit = caberiam(c.fichas, ask).length
  const keep = (add: (r: string[], text: string) => void) => { add(out!.map((x) => x.f.cat + '/' + x.f.id), out!.map((x) => `- ${x.n > 1 ? x.n + '× ' : ''}${x.f.name}`).join('\n')) }
  return (
    <section className="cheio"><h3>Encontros e tesouros</h3><p>Sorteia entre as fichas do compêndio. O equilíbrio do combate continua com você.</p>
      <div className="facetas"><label>Sortear<select className="input" value={cat.id} onChange={(e) => { setId(e.target.value); setBy({}); setMin(''); setMax(''); setOut(undefined) }}>{cats.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
        {num && <label>{num} de<input className="input mini" value={min} onChange={(e) => setMin(e.target.value)} />até<input className="input mini" value={max} onChange={(e) => setMax(e.target.value)} /></label>}
        {sel.map(([k, v]) => <label key={k}>{k}<select className="input" value={by[k] ?? ''} onChange={(e) => setBy({ ...by, [k]: e.target.value })}><option value="">Todos</option>{v.map((x) => <option key={x}>{x}</option>)}</select></label>)}
        <label>Quantos<input className="input mini" type="number" min={1} max={30} value={n} onChange={(e) => setN(Math.min(30, Math.max(1, Number(e.target.value) || 1)))} /></label><label className="check"><input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} /> Pode repetir</label></div>
      <div className="chips"><button className="btn primary" disabled={!fit} onClick={() => setOut(sortear(c.fichas, { ...ask, n, repeat }))}><Icone n="refazer" />Sortear</button><span className="mute">{fit} servem</span></div>
      {out && <><div className="sorteados">{out.map(({ f, n: k }) => <div key={f.id}><b>{k > 1 && `${k}× `}{f.name}</b><span className="mute">{f.fields.slice(0, 3).map((x) => `${x.label} ${x.value}`).join(' · ')}</span><button className="btn small" onClick={() => s.go({ view: 'ficha', id: f.cat + '/' + f.id })}>Abrir</button></div>)}</div>
        <Pick label="Guardar em" kinds={['sessao', 'lugar', 'nota']} onPick={(e) => keep((r, text) => { s.change(e.id, (x) => ({ refs: [...new Set([...(x.refs ?? []), ...r])], body: (x.body.trim() ? x.body.trimEnd() + '\n\n' : '') + `**Sorteado (${cat.label.toLowerCase()})**\n\n${text}\n` })); s.say(`Guardado em ${e.name}`) })} /></>}
    </section>
  )
}
