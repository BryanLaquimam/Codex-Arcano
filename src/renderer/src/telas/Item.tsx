import { useMemo, useState } from 'react'
import { mudarTrato, NOTAS } from '@shared/mesa'
import { Ganchos, Trato } from '../pecas/Trato'
import { itensDe } from '@shared/mesa'
import { Fotos } from '../pecas/Fotos'
import { Caminho, Carrega, Posse, SoNaAnotacao } from '../pecas/Itens'
import '../pecas/mesa.css'
import { fmtMin, LACOS, pastaDoItem, pastasDe, relsOf, type Laco, sectionOf, SECTIONS, type Entity, type Kind, type Pin, type Scene, temPasta } from '@shared/modelo'
import { img, plain, useStore } from '../estado'
import { brief } from './Lista'
import { Ampliar } from '../pecas/Ampliar'
import { Area, Chip, Confirm, Face, ImageDrop, Modal, Pick, WhoKnows } from '../pecas/pecas'
import { anteriormente, trechos } from '@shared/mostrar'
import { minutosDe, NA_GAVETA } from '@shared/montagem'
import { Montagem } from './Montagem'
import { Mostrar } from '../mostrar'
import { Refs } from '../pecas/Ficha'
import { FALAS } from '../pecas/Organizar'
import { Icone } from '../pecas/Icone'
import { Sugere } from '../pecas/Sugere'
import { Texto } from '../pecas/Texto'

const swap = <T,>(l: T[], i: number, v: T) => l.map((x, k) => (k === i ? v : x))
const cut = <T,>(l: T[], i: number) => l.filter((_, k) => k !== i)

const FORMULARIO = 'sessao-em-formulario'
export function Item({ e }: { e: Entity }) {
  const s = useStore()
  const [formulario, setFormulario] = useState(() => localStorage.getItem(FORMULARIO) === '1')
  const mesa = e.kind === 'sessao' && !formulario
  const sec = sectionOf(e.kind)
  const set = (p: Partial<Entity>) => s.change(e.id, p)
  const [ask, setAsk] = useState(false)
  const [tag, setTag] = useState('')
  const [custom, setCustom] = useState('')
  const missing = sec.fields.filter((d) => !e.fields.some((f) => f.label === d.label))
  const fields = [...e.fields.map((f, i) => ({ ...f, i, hint: sec.fields.find((d) => d.label === f.label)?.hint })), ...missing.map((d) => ({ label: d.label, value: '', i: -1, hint: d.hint }))]
  const setField = (i: number, label: string, value: string) => s.change(e.id, (x) => { const k = i >= 0 ? i : x.fields.findIndex((f) => f.label === label); return { fields: k >= 0 ? swap(x.fields, k, { label, value }) : [...x.fields, { label, value }] } })
  const rels = relsOf(e, s.ents)
  const lacos = e.kind === 'personagem' || e.kind === 'faccao'
  const wide = e.kind === 'nota' || e.kind === 'musica' || e.kind === 'sessao'
  return (
    <article className={'item k-' + e.kind + (wide ? ' largo' : '') + (mesa ? ' montando' : '')}>
      {!wide && e.kind !== 'mapa' && (
        e.kind === 'item' || (e.fotos?.length ?? 0) > 1 ? <Fotos key={e.id} e={e} /> : <div className="retrato"><ImageDrop name={e.name} solta={!!e.image} onImage={(image) => set({ image })}>{e.image ? <Ampliar image={e.image} name={e.name}><Face e={e} full /></Ampliar> : <><Face e={e} full /><span className="troca">Colocar imagem</span></>}</ImageDrop>{e.image && <ImageDrop name={e.name} className="btn small" onImage={(image) => set({ image })}><Icone n="nota" />Trocar imagem</ImageDrop>}{e.image && <Mostrar small p={{ kind: 'imagem', image: e.image, title: e.name }} what={e.name} />}</div>
      )}
      <div className="dados">
        <header>
          <input className="titulo" aria-label="Nome" value={e.name} onChange={(x) => set({ name: x.target.value })} onFocus={(x) => x.target.value === sec.add && x.target.select()} />
          <input className="sub" aria-label="Quem ou o que é" placeholder={e.kind === 'personagem' ? 'Quem é, em poucas palavras' : 'Uma linha sobre isso'} value={e.subtitle} onChange={(x) => set({ subtitle: x.target.value })} />
          <div className="meta">
            {e.tags.map((t, i) => <span className="tag" key={t + i}>{t}<button aria-label={`Tirar ${t}`} onClick={() => set({ tags: cut(e.tags, i) })}><Icone n="fechar" /></button></span>)}
            <input className="novatag" placeholder="+ etiqueta" aria-label="Nova etiqueta" value={tag} onChange={(x) => setTag(x.target.value)} onKeyDown={(x) => { if (x.key === 'Enter' && tag.trim()) { if (!e.tags.includes(tag.trim())) set({ tags: [...e.tags, tag.trim()] }); setTag('') } }} />
            {temPasta(e.kind) && !e.pj && <label className="check napasta"><Icone n={e.kind === 'musica' ? 'disco' : 'pasta'} />{e.kind === 'musica' ? 'Clima' : e.kind === 'personagem' ? 'Álbum' : 'Pasta'} <Sugere placeholder={FALAS[e.kind].sem} options={pastasDe(s.ents, e.kind).filter((p) => p.key).map((p) => p.nome)} value={e.pasta ?? pastaDoItem(e)} onChange={(v) => set({ pasta: v.slice(0, 60) })} /></label>}
            {e.kind === 'personagem' && <label className="check"><input type="checkbox" checked={!!e.pj} onChange={(x) => set({ pj: x.target.checked || undefined })} /> De um jogador</label>}
            {e.kind === 'sessao' && <><label className="check">Número <input className="input mini" type="number" min={0} value={e.number ?? ''} onChange={(x) => set({ number: x.target.value === '' ? undefined : Number(x.target.value) })} /></label><label className="check"><input type="checkbox" checked={!!e.done} onChange={(x) => set({ done: x.target.checked || undefined })} /> Já jogada</label><button className="btn primary" onClick={() => s.go({ view: 'mesa', id: e.id })}><Icone n="sessao" />Abrir na mesa</button><button className="btn" onClick={() => { localStorage.setItem(FORMULARIO, formulario ? '0' : '1'); setFormulario(!formulario) }}><Icone n={formulario ? 'sessao' : 'lista'} />{formulario ? 'Ver em cartões' : 'Ver em formulário'}</button></>}
          </div>
        </header>
        {e.kind === 'item' && <Posse key={e.id} e={e} />}
        {e.kind === 'musica' && <div className="tocar"><input className="input" aria-label="Link da música" placeholder="Cole o link da música" value={e.url ?? ''} onChange={(x) => set({ url: x.target.value.trim() })} /><button className="btn primary" disabled={!e.url} onClick={() => void window.api.openUrl(e.url!).catch((x) => s.say(plain(x), true))}><Icone n="tocar" />Tocar</button></div>}
        {e.kind === 'mapa' && <Mapa e={e} />}
        {mesa && <Montagem key={e.id} e={e} />}
        {fields.length > 0 && (
          <div className="campos">
            {fields.map((f, k) => (
              <div className={'campo' + (/^segredo/i.test(f.label) ? ' segredo' : '')} key={f.label + k}><span className="rotulo">{f.label}{f.i >= 0 && !sec.fields.some((d) => d.label === f.label) && <button className="x" aria-label={`Tirar o campo ${f.label}`} title="Tirar campo" onClick={() => (f.value.trim() ? s.say('Apague o texto do campo antes de tirar.', true) : set({ fields: cut(e.fields, f.i) }))}><Icone n="fechar" /></button>}</span><Area label={f.label} hint={f.hint ?? 'Escreva aqui'} value={f.value} onChange={(v) => setField(f.i, f.label, v)} /></div>
            ))}
          </div>
        )}
        {e.kind !== 'mapa' && e.kind !== 'nota' && <form className="maiscampo" onSubmit={(x) => { x.preventDefault(); const n = custom.trim(); if (n && !e.fields.some((f) => f.label === n)) set({ fields: [...e.fields, { label: n, value: '' }] }); setCustom('') }}><input className="input" placeholder="Nome de outro campo" aria-label="Nome de outro campo" value={custom} onChange={(x) => setCustom(x.target.value)} /><button className="btn" disabled={!custom.trim()}>Adicionar campo</button></form>}
        {e.kind === 'sessao' && <Recap e={e} />}
        {e.kind === 'sessao' && formulario && <Cenas e={e} />}
        {e.kind === 'sessao' && <Objetivos e={e} />}
        {['personagem', 'lugar', 'faccao', 'item', 'historia'].includes(e.kind) && (
          <section><h2>O que há para descobrir</h2>
            {e.facts.map((f, i) => <div className="fato" key={i}><Area label="Fato" hint="Um fato sobre isso" value={f.text} onChange={(text) => set({ facts: swap(e.facts, i, { ...f, text }) })} /><button className="x" aria-label="Tirar fato" onClick={() => set({ facts: cut(e.facts, i) })}><Icone n="fechar" /></button><WhoKnows who={f.who} onChange={(who) => set({ facts: swap(e.facts, i, { ...f, who }) })} /></div>)}
            <button className="btn small" onClick={() => set({ facts: [...e.facts, { text: '', who: [] }] })}><Icone n="mais" />Fato</button>
          </section>
        )}
        {e.kind === 'personagem' && e.pj && <section><h2>Ganchos da história</h2><Ganchos e={e} /></section>}
        {e.kind === 'item' && <Caminho e={e} />}
        {(e.kind === 'personagem' || e.kind === 'lugar' || e.kind === 'faccao') && <Carrega e={e} />}
        {e.kind === 'personagem' && e.pj && itensDe(s.ents, e.id).length > 0 && <section><h2>Itens que só estão nas anotações</h2><SoNaAnotacao e={e} /></section>}
        {e.kind === 'personagem' && !e.pj && s.pjs.length > 0 && <section><h2>Como vê o grupo</h2><Trato e={e} onMuda={(pj, n) => set({ trato: mudarTrato(e, e, pj, n).trato })} /></section>}
        <section><h2>Ligações</h2>
          <div className={'ligas' + (lacos ? ' tipos' : '')}>
            {rels.map((r) => { const o = s.get(r.id); return o && (
              <div className="liga" key={(r.mine ? 'm' : 'o') + r.id + r.index}><button className="quem" onClick={() => s.open(o.id)}><Face e={o} /><b>{o.name}</b></button>
                {r.mine ? <>{lacos && <select className="input tipo" aria-label={`Tipo de ligação com ${o.name}`} value={r.tipo ?? ''} onChange={(x) => set({ links: swap(e.links, r.index, { ...e.links[r.index], tipo: (x.target.value || undefined) as Laco | undefined }) })}><option value="">Ligação</option>{Object.entries(LACOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}<Area label={`Por que se liga a ${o.name}`} hint="Qual é a ligação?" value={r.why} onChange={(why) => set({ links: swap(e.links, r.index, { ...e.links[r.index], why }) })} /><button className="x" aria-label={`Desligar de ${o.name}`} onClick={() => set({ links: cut(e.links, r.index) })}><Icone n="fechar" /></button></> : <span className="mute">{r.tipo && <b>{LACOS[r.tipo]}. </b>}{r.why}</span>}
              </div>) })}
          </div>
          <Pick label="Ligar a alguma coisa" skip={[e.id]} create="personagem" onPick={(o) => s.change(e.id, (x) => ({ links: [...x.links, { to: o.id, why: '', who: [] }] }))} />
        </section>
        <section><h2>Do compêndio</h2><Refs refs={e.refs ?? []} onChange={(refs) => set({ refs })} /></section>
        {e.kind === 'sessao' && e.resumo !== undefined && <section><h2>Texto para os jogadores</h2><Texto label="Texto para os jogadores" self={e.id} hint="O que a mesa pode ler" value={e.resumo} onChange={(resumo) => set({ resumo: resumo || undefined })} /><div className="chips mt-escolher"><Mostrar small p={{ kind: 'texto', title: e.name, text: e.resumo }} what="O texto" /></div></section>}
        {!!e.log?.length && <section><h2>Anotações da mesa</h2>{e.log.map((a, i) => <div className="anotada" key={a.at + '-' + i}><small className="mute">{new Date(a.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}{a.tipo && <b>{NOTAS[a.tipo]}{s.get(a.pj ?? a.de) && `, ${s.get(a.pj ?? a.de)!.name}`}</b>}</small><Area label="Anotação" value={a.text} onChange={(text) => set({ log: swap(e.log!, i, { ...a, text }) })} /><button className="x" aria-label="Tirar anotação" onClick={() => set({ log: cut(e.log!, i) })}><Icone n="fechar" /></button></div>)}<button className="btn small" onClick={() => set({ body: (e.body.trim() ? e.body.trimEnd() + '\n\n' : '') + e.log!.map((a) => '- ' + a.text.replace(/\n+/g, ' ')).join('\n'), log: undefined })}>Passar tudo para “Como foi”</button></section>}
        <section><h2>{e.kind === 'sessao' ? 'Como foi' : 'Anotações'}</h2><Texto label="Anotações" self={e.id} hint={e.kind === 'sessao' ? 'Escreva o que aconteceu na sessão' : 'Escreva à vontade'} value={e.body} onChange={(body) => set({ body })} /></section>
        <footer className="fim">
          <label>Seção <select className="input" value={e.kind} onChange={(x) => s.move(e.id, x.target.value as Kind)}>{SECTIONS.map((k) => <option key={k.kind} value={k.kind}>{k.label}</option>)}</select></label>
          <button className="btn perigo" onClick={() => setAsk(true)}><Icone n="excluir" />Excluir</button>
        </footer>
      </div>
      {ask && <Confirm title={`Excluir ${e.name}?`} text="Vai para a Lixeira do computador, e as ligações com isso são desfeitas." ok="Excluir" onClose={() => setAsk(false)} onYes={() => void s.remove(e.id).then(() => s.say(`${e.name} foi para a Lixeira`)).catch((x) => s.say(plain(x), true))} />}
    </article>
  )
}

function Recap({ e }: { e: Entity }) {
  const s = useStore()
  const last = s.ents.filter((x) => x.kind === 'sessao' && x.id !== e.id && (x.number ?? 0) < (e.number ?? 0)).sort((a, b) => (b.number ?? 0) - (a.number ?? 0))[0]
  const notes = last ? anteriormente(last) : ''
  const [escolhe, setEscolhe] = useState(false)
  // Só pergunta quando há o que deixar de fora ou o que substituir
  const usar = () => { const l = trechos(notes); if (e.recap?.trim() || l.some((t) => !t.vai)) setEscolhe(true); else s.change(e.id, { recap: notes }) }
  if (!last && !e.recap) return null
  return <section><h2>Anteriormente…</h2><Texto label="Anteriormente" self={e.id} hint={`Escreva o que aconteceu${last ? ` em ${last.name}` : ''}`} value={e.recap ?? ''} onChange={(recap) => s.change(e.id, { recap: recap || undefined })} /><div className="chips mt-escolher">{notes && <button className="btn small" onClick={usar}><Icone n="nota" />{e.recap?.trim() ? `Escolher de novo em ${last.name}` : `Usar minhas notas de ${last.name}`}</button>}{!!e.recap?.trim() && <><Mostrar small p={{ kind: 'texto', title: 'Anteriormente…', text: e.recap }} what="O resumo" /><span className="mute">Confira se não ficou nenhum segredo antes de mostrar.</span></>}</div>{escolhe && <Trechos md={notes} de={last.name} troca={!!e.recap?.trim()} onClose={() => setEscolhe(false)} onUsar={(recap) => s.change(e.id, { recap })} />}</section>
}
/** Escolher o que do "Como foi" entra no resumo. O que é para outro programa já vem desmarcado. */
function Trechos({ md, de, troca, onClose, onUsar }: { md: string; de: string; troca: boolean; onClose: () => void; onUsar: (t: string) => void }) {
  const l = useMemo(() => trechos(md), [md])
  const [vai, setVai] = useState(() => l.map((t) => t.vai))
  return <Modal title={`O que entra de ${de}`} wide onClose={onClose}><p>Desmarque o que não é para ler aos jogadores.{troca && <b> O texto que está no resumo agora será trocado.</b>}</p><div className="mt-trechos">{l.map((t, i) => <label className="check" key={i}><input type="checkbox" checked={vai[i]} onChange={() => setVai(swap(vai, i, !vai[i]))} /><span>{t.porque && <b>{t.porque}</b>}<p>{t.text.replace(/^#+\s*/gm, '').replace(/\*\*/g, '').replace(/^`{3}\S*\n?/gm, '').replace(/\n{2,}/g, '\n')}</p></span></label>)}</div><footer><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" disabled={!vai.includes(true)} onClick={() => { onUsar(l.filter((_, i) => vai[i]).map((t) => t.text).join('\n\n')); onClose() }}><Icone n="feito" />{troca ? 'Trocar o resumo' : 'Usar no resumo'}</button></footer></Modal>
}
function Cenas({ e }: { e: Entity }) {
  const s = useStore()
  const scenes = e.scenes ?? []
  const [open, setOpen] = useState<string>()
  const put = (id: string, p: Partial<Scene>) => s.change(e.id, (x) => ({ scenes: x.scenes?.map((c) => (c.id === id ? { ...c, ...p } : c)) }))
  const shift = (i: number, d: number) => { const l = [...scenes]; const [c] = l.splice(i, 1); l.splice(i + d, 0, c); s.change(e.id, { scenes: l }) }
  const total = minutosDe(scenes)
  return (
      <section><h2>Cenas {total > 0 && <small className="mute">{fmtMin(total)} no total</small>}</h2>
        {scenes.map((c, i) => (
          <div className={'cena' + (open === c.id ? ' on' : '')} key={c.id}>
            <div className="cab"><span className="num">{i + 1}</span><input className="input" aria-label={`Nome da cena ${i + 1}`} placeholder="Nome da cena" value={c.title} onChange={(x) => put(c.id, { title: x.target.value })} /><input className="input mini" type="number" min={0} aria-label="Minutos" placeholder="min" value={c.minutes ?? ''} onChange={(x) => put(c.id, { minutes: x.target.value === '' ? undefined : Number(x.target.value) })} />
              <button className="btn small" disabled={!i} aria-label="Subir cena" onClick={() => shift(i, -1)}><Icone n="cima" /></button><button className="btn small" disabled={i === scenes.length - 1} aria-label="Descer cena" onClick={() => shift(i, 1)}><Icone n="baixo" /></button><button className="btn small" aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? undefined : c.id)}>{open === c.id ? 'Fechar' : 'Abrir'}</button></div>
            {c.moved && <p className="mute">{c.moved === NA_GAVETA ? 'Foi para a gaveta' : `Foi para ${s.get(c.moved)?.name ?? 'outra sessão'}`}</p>}
            <div className="chips">{c.cast.map((id) => s.get(id)).filter((x) => !!x).map((x) => <Chip key={x.id} e={x} onDrop={() => put(c.id, { cast: c.cast.filter((y) => y !== x.id) })} />)}<Pick label="Quem aparece" kinds={['personagem', 'faccao', 'lugar']} skip={c.cast} create="personagem" onPick={(x) => put(c.id, { cast: [...c.cast, x.id] })} />
              {c.music.map((id) => s.get(id)).filter((x) => !!x).map((x) => <Chip key={x.id} e={x} onDrop={() => put(c.id, { music: c.music.filter((y) => y !== x.id) })} />)}<Pick label="Música" kinds={['musica']} skip={c.music} create="musica" onPick={(x) => put(c.id, { music: [...c.music, x.id] })} /></div>
            {open === c.id && <><Texto label="Roteiro da cena" hint="Escreva o que acontece nesta cena" value={c.notes} onChange={(notes) => put(c.id, { notes })} /><button className="btn small perigo" onClick={() => (c.notes.trim() ? s.say('Apague o texto da cena antes de tirar.', true) : s.change(e.id, { scenes: scenes.filter((x) => x.id !== c.id) }))}><Icone n="excluir" />Tirar cena</button></>}
          </div>
        ))}
        <button className="btn" onClick={() => { const id = `c${Math.max(0, ...scenes.map((c) => Number(c.id.slice(1)) || 0)) + 1}`; s.change(e.id, { scenes: [...scenes, { id, title: '', notes: '', cast: [], music: [] }] }); setOpen(id) }}><Icone n="mais" />Cena</button>
      </section>
  )
}
function Objetivos({ e }: { e: Entity }) {
  const s = useStore()
  const goals = e.goals ?? []
  return (
      <section><h2>Objetivos</h2>
        {goals.map((g, i) => <div className="objetivo" key={i}><input type="checkbox" aria-label="Cumprido" checked={!!g.done} onChange={(x) => s.change(e.id, { goals: swap(goals, i, { ...g, done: x.target.checked || undefined }) })} /><Area label="Objetivo" hint="O que os jogadores podem conquistar" value={g.text} onChange={(text) => s.change(e.id, { goals: swap(goals, i, { ...g, text }) })} /><select className="input" aria-label="De quem" value={g.pj ?? ''} onChange={(x) => s.change(e.id, { goals: swap(goals, i, { ...g, pj: x.target.value || undefined }) })}><option value="">Do grupo</option>{s.pjs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select><button className="x" aria-label="Tirar objetivo" onClick={() => s.change(e.id, { goals: cut(goals, i) })}><Icone n="fechar" /></button></div>)}
        <button className="btn small" onClick={() => s.change(e.id, { goals: [...goals, { text: '' }] })}><Icone n="mais" />Objetivo</button>
      </section>
  )
}

/** Marcadores levam a lugares, pessoas ou outros mapas. Os secretos somem quando você esconde os segredos. */
function Mapa({ e }: { e: Entity }) {
  const s = useStore()
  const [mark, setMark] = useState(false)
  const [hide, setHide] = useState(false)
  const [sel, setSel] = useState<number>()
  const pins = e.pins ?? []
  const p = sel === undefined ? undefined : pins[sel]
  const put = (n: Partial<Pin>) => s.change(e.id, { pins: swap(pins, sel!, { ...p!, ...n }) })
  const inside = s.ents.filter((m) => m.kind === 'mapa' && m.id !== e.id && m.pins?.some((x) => x.to === e.id))
  if (!e.image) return <ImageDrop name={e.name} className="mapavazio" onImage={(image) => s.change(e.id, { image })}>Coloque a imagem do mapa: clique, arraste ou cole</ImageDrop>
  return (
    <div className="mapa">
      <div className="tools"><button className="btn" aria-pressed={mark} onClick={() => setMark(!mark)}><Icone n="mapa" />{mark ? 'Clique no mapa para marcar' : 'Marcar um ponto'}</button>{pins.some((x) => x.secret) && <button className="btn" aria-pressed={hide} onClick={() => { setHide(!hide); setSel(undefined) }}><Icone n="segredo" />{hide ? 'Mostrar segredos' : 'Esconder segredos'}</button>}<ImageDrop name={e.name} className="btn" onImage={(image) => s.change(e.id, { image })}>Trocar imagem</ImageDrop><button className="btn" onClick={() => s.go({ view: 'cena', id: e.id })}><Icone n="tocha" />{e.cena ? 'Paredes e luzes' : 'Preparar para o Foundry'}</button><Mostrar p={{ kind: 'imagem', image: e.image, pins: pins.filter((x) => !x.secret).map((x) => ({ x: x.x, y: x.y, label: s.get(x.to)?.name ?? x.label })) }} what={e.name} />{inside.map((m) => <button key={m.id} className="btn" onClick={() => s.open(m.id)}><Icone n="cima" />Fica em {m.name}</button>)}</div>
      {p && sel !== undefined && <div className="pinform">{s.get(p.to) ? <><Chip e={s.get(p.to)!} onDrop={() => put({ to: undefined })} /><button className="btn small primary" onClick={() => s.open(p.to!)}>{s.get(p.to)!.kind === 'mapa' ? 'Entrar neste mapa' : 'Abrir página'}</button></> : <><input className="input" aria-label="Nome do marcador" value={p.label} onChange={(x) => put({ label: x.target.value })} /><Pick label="Ligar a um lugar" create="lugar" kinds={PONTOS} skip={[e.id]} onPick={(o) => put({ to: o.id, label: o.name })} /><Pick label="Abrir outro mapa" create="mapa" kinds={MAPAS} skip={[e.id]} onPick={(o) => put({ to: o.id, label: o.name })} /></>}<button className="btn small" aria-pressed={!!p.secret} onClick={() => put({ secret: p.secret ? undefined : true })}><Icone n="segredo" />{p.secret ? 'Só você vê' : 'Deixar secreto'}</button><button className="btn small perigo" onClick={() => { s.change(e.id, { pins: cut(pins, sel) }); setSel(undefined) }}><Icone n="excluir" />Tirar marcador</button></div>}
      <div className={'folha' + (mark ? ' mira' : '')} onClick={(x) => { if (!mark) return; const r = x.currentTarget.getBoundingClientRect(); s.change(e.id, { pins: [...pins, { x: ((x.clientX - r.left) / r.width) * 100, y: ((x.clientY - r.top) / r.height) * 100, label: 'Novo marcador' }] }); setSel(pins.length); setMark(false) }}>
        <img src={img(s.world.id, e.image)} alt={e.name} />
        {pins.map((q, i) => { const o = s.get(q.to); const side = (q.x > 60 ? ' esq' : '') + (q.y > 60 ? ' alto' : ''); return hide && q.secret ? null : (
          <button key={i} className={`pino${i === sel ? ' on' : ''}${q.secret ? ' oculto' : ''}${o?.kind === 'mapa' ? ' submapa' : ''}`} style={{ left: q.x + '%', top: q.y + '%' }} aria-label={o?.name ?? q.label} onClick={(x) => { x.stopPropagation(); setSel(i === sel ? undefined : i) }} onDoubleClick={() => o && s.open(o.id)}>
            <span className={'dica' + side}>{o?.image && <Face e={o} />}<b>{o?.name ?? q.label}</b>{o && brief(o) && <small>{brief(o)}</small>}{q.secret && <small><Icone n="segredo" /> Só você</small>}</span>
          </button>) })}
      </div>
    </div>
  )
}
const PONTOS: Kind[] = ['lugar', 'personagem', 'faccao', 'item', 'historia', 'sessao']
const MAPAS: Kind[] = ['mapa']
