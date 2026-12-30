import { useEffect, useState, type ReactNode } from 'react'
import { fmtMin, playedMs, relsOf, type Entity, type Scene } from '@shared/modelo'
import { cenaNova, minutosDe, pendente, pistaDe } from '@shared/montagem'
import { anotar, apagados, itensDe, LUZES, maisLuz, mudarTrato, NOTAS, seguinte, tratoCom, TRATOS } from '@shared/mesa'
import { GRUPO } from '@shared/itens'
import type { Coisa, Pessoa } from '@shared/improviso'
import { PAPEIS, type Anotada, type TipoNota } from '@shared/tempo'
import { useStore } from '../estado'
import { ICONE_DO_USO } from './Montagem'
import { Face, Pick, Secret } from '../pecas/pecas'
import { Mostrar } from '../mostrar'
import { Refs } from '../pecas/Ficha'
import { Icone } from '../pecas/Icone'
import { Ampliar } from '../pecas/Ampliar'
import { Rich } from '../pecas/Texto'
import { ImprovisarItem, ImprovisarPessoa } from '../pecas/Improvisar'
import { Carrega } from '../pecas/Itens'
import { EscolheTrato, Ganchos, Itens, Trato } from '../pecas/Trato'
import { Fechar } from '../pecas/Fechar'
import '../pecas/mesa.css'

const eFala = (l: string) => /^fala$/i.test(l.trim()), eSegredo = (l: string) => /^segredo/i.test(l)
/** Tudo o que se sabe de alguém, com os segredos cobertos. Na mesa, cada segredo pode ser contado. */
function Sobre({ e, semFala, onConta }: { e: Entity; semFala?: boolean; onConta?: (text: string, fato?: number) => void }) {
  const s = useStore()
  const rels = relsOf(e, s.ents).filter((r) => { const o = s.get(r.id); return o && r.why.trim() && !['nota', 'sessao', 'mapa'].includes(o.kind) }).slice(0, 10)
  const known = (r: (typeof rels)[number]) => (r.mine ? e : s.get(r.id))?.links[r.index]?.who === 'mesa'
  const line = (r: (typeof rels)[number]) => <p className="par" key={(r.mine ? 'm' : 'o') + r.id + r.index}><button className="link" onClick={() => s.open(r.id)}>{s.get(r.id)?.name}</button> {r.why}</p>
  const conta = (text: string, fato?: number) => onConta && <button className="btn small" onClick={() => onConta(text, fato)}><Icone n="feito" />Contei ao grupo</button>
  return <>
    {e.fields.filter((f) => f.value.trim() && !(semFala && eFala(f.label))).map((f, i) => (eSegredo(f.label) ? <Secret key={i} what={f.label}>{f.value}{conta(f.value)}</Secret> : <div className="par" key={i}><b>{f.label}</b><p>{f.value}</p></div>))}
    {e.facts.map((f, i) => f.text && (f.who === 'mesa' ? <p key={'f' + i} className="par">{f.text}</p> : <Secret key={'f' + i} what={f.who.length ? `Só ${f.who.map((x) => s.get(x)?.name).filter(Boolean).join(', ')} sabe` : 'Segredo'}>{f.text}{conta(f.text, i)}</Secret>))}
    {rels.filter(known).map(line)}
    {rels.some((r) => !known(r)) && <Secret what="Ligações que a mesa não sabe">{rels.filter((r) => !known(r)).map(line)}</Secret>}
    {e.body.trim() && <Secret what="Anotações"><Rich text={e.body} self={e.id} /></Secret>}
    {!!e.refs?.length && <Secret what="Do compêndio"><Refs refs={e.refs} /></Secret>}
  </>
}
/** Quem é, num relance: o que ajuda a interpretar primeiro, segredos cobertos */
export function Relance({ e, onClose }: { e: Entity; onClose: () => void }) {
  const s = useStore()
  return (
    <aside className="relance" aria-label={e.name}>
      <button className="btn round fecha" aria-label="Fechar" onClick={onClose}><Icone n="fechar" /></button>{e.image ? <Ampliar image={e.image} name={e.name}><Face e={e} full /></Ampliar> : <Face e={e} full />}<h2>{e.name}</h2><p className="mute">{e.subtitle}</p>{e.image && <Mostrar small p={{ kind: 'imagem', image: e.image, title: e.name }} what={e.name} />}
      <Sobre e={e} />
      <button className="btn" onClick={() => s.open(e.id)}>Abrir página</button>
    </aside>
  )
}
const TIPOS_DE_NOTA: { t?: TipoNota; nome: string; icone: 'alianca' | 'procurar' | 'estrela' | 'nota' }[] = [{ t: 'promessa', nome: NOTAS.promessa, icone: 'alianca' }, { t: 'descoberta', nome: NOTAS.descoberta, icone: 'procurar' }, { t: 'marcou', nome: NOTAS.marcou, icone: 'estrela' }, { nome: 'Nota', icone: 'nota' }]
type Muda = [string, (e: Entity) => Partial<Entity>]
interface Feito { diz: string; l: { id: string; antes: Partial<Entity>; depois: Partial<Entity> }[]; cria?: string }
type Vista = { t: 'cena' } | { t: 'rel' } | { t: 'quem'; id: string }

/** A mesa do mestre: quem está em cena, o que cada jogador tem para viver e o que não pode ser esquecido */
export function Mesa({ e }: { e: Entity }) {
  const s = useStore()
  const [now, setNow] = useState(Date.now())
  const [vista, setVista] = useState<Vista>({ t: 'cena' })
  const [abre, setAbre] = useState<'pessoa' | 'item' | 'fechar'>()
  const [feito, setFeito] = useState<Feito>()
  const [batizar, setBatizar] = useState<string>()
  const play = e.play ?? { elapsedMs: 0, target: 210 }
  const [relogio, setRelogio] = useState(!!play.since)
  useEffect(() => { if (!play.since) return; const t = window.setInterval(() => setNow(Date.now()), 5000); return () => window.clearInterval(t) }, [play.since])
  useEffect(() => { if (!feito) return; const t = window.setTimeout(() => setFeito(undefined), 9000); return () => window.clearTimeout(t) }, [feito])
  const scenes = e.scenes ?? []
  const c = scenes.find((x) => x.id === play.scene) ?? scenes.find((x) => pendente(x) && !x.later) ?? scenes[0]
  const ms = playedMs(play, Math.max(now, play.since ?? 0))
  const pjIds = s.pjs.map((p) => p.id), poucos = apagados(e.luz, pjIds)
  const quem = vista.t === 'quem' ? s.get(vista.id) : undefined
  const emCena = (c?.cast ?? []).map((id) => s.get(id)).filter((x) => !!x && !x.pj) as Entity[]
  // A nota guarda a cena em que se está mesmo quando ninguém clicou nela ainda
  const nota = (x: Entity, n: Omit<Anotada, 'at' | 'scene'>) => anotar(x.play?.scene || !c ? x : { ...x, play: { ...play, scene: c.id } }, n)

  /** Faz mudanças em uma ou mais páginas, uma por página, e oferece desfazer */
  const faz = (diz: string | undefined, mudas: Muda[], cria?: string) => {
    const l = mudas.flatMap(([id, f]) => { const x = s.get(id); if (!x) return []; const depois = f(x); s.change(id, depois); return [{ id, depois, antes: Object.fromEntries(Object.keys(depois).map((k) => [k, x[k as keyof Entity]])) as Partial<Entity> }] })
    setFeito(diz ? { diz, l, cria } : undefined)
  }
  // Se a mesma parte mudou de novo depois, desfazer apagaria isso: o aviso some
  const vale = feito?.l.every((x) => { const a = s.get(x.id); return a && (Object.keys(x.depois) as (keyof Entity)[]).every((k) => a[k] === x.depois[k]) })
  const desfaz = () => { for (const x of feito!.l) s.change(x.id, x.antes); if (feito!.cria) { setVista({ t: 'cena' }); void s.remove(feito!.cria) } setFeito(undefined) }

  const vaiPara = (id?: string) => { s.change(e.id, { play: { ...play, scene: id } }); setVista({ t: 'cena' }) }
  const naCena = (p: Partial<Scene>, pula?: boolean) => (x: Entity): Partial<Entity> => { const l = (x.scenes ?? []).map((q) => (q.id === c!.id ? { ...q, ...p } : q)); return { scenes: l, ...(pula ? { play: { ...play, scene: seguinte(l, c!.id) ?? c!.id } } : {}) } }
  const livre = () => { const nova = { ...cenaNova(scenes), title: 'Cena livre' }, i = scenes.findIndex((x) => x.id === c?.id); faz('Cena livre criada, sem mexer no que estava planejado', [[e.id, () => ({ scenes: [...scenes.slice(0, i + 1), nova, ...scenes.slice(i + 1)], play: { ...play, scene: nova.id } })]]); setBatizar(nova.id); setVista({ t: 'cena' }) }
  const chama = (x: Entity) => { if (!c) return; faz(`${x.name} entrou em cena`, [[e.id, naCena({ cast: [...c.cast, x.id] })]]); setVista({ t: 'quem', id: x.id }) }
  const muda = (x: Entity) => (pj: string | undefined, n: number | undefined) => { const r = mudarTrato(x, e.play?.scene || !c ? e : { ...e, play: { ...play, scene: c.id } }, pj, n); faz(undefined, [[x.id, () => ({ trato: r.trato })], [e.id, () => ({ log: r.log })]]) }
  const usa = (p: Entity) => (i: number, on: boolean) => { const h: Muda = [p.id, (x) => ({ hooks: x.hooks?.map((g, k) => (k === i ? { ...g, done: on || undefined } : g)) })]; if (on) faz(`Gancho usado. ${p.name} teve um momento`, [h, [e.id, (x) => ({ luz: maisLuz(x, p.id) })]]); else faz(undefined, [h]) }
  const conta = (x: Entity) => (text: string, fato?: number) => faz('Contado, e foi para as anotações', [[e.id, (y) => ({ log: nota(y, { tipo: 'descoberta', text, de: x.id }) })], ...(fato === undefined ? [] : [[x.id, (y: Entity) => ({ facts: y.facts.map((f, k) => (k === fato ? { ...f, who: 'mesa' as const } : f)) })] as Muda])])
  const poePessoa = (g: Pessoa) => {
    const campos = [['Personalidade', g.jeito], ['Fala', g.fala], ['Quer', g.quer], ['Segredo', g.segredo]].filter(([, v]) => v).map(([label, value]) => ({ label, value }))
    const n = s.create('personagem', g.nome, { subtitle: g.quem, fields: campos, improv: e.id })
    if (c) faz(`${g.nome} entrou em cena`, [[e.id, naCena({ cast: [...c.cast, n.id] })]], n.id)
    setVista({ t: 'quem', id: n.id })
  }
  const poeItem = (g: Coisa, pj: string | undefined, guarda: boolean) => {
    const com = pj ?? GRUPO, fields = [['Como é', g.aparencia], ['O que faz', g.efeito], ['De onde veio', g.origem]].filter(([, v]) => v).map(([label, value]) => ({ label, value }))
    const n = guarda ? s.create('item', g.nome, { fields, com, caminho: [{ com, quando: e.name }] }) : undefined
    faz(pj ? `${s.get(pj)?.name} recebeu: ${g.nome}` : n ? `${g.nome} foi para os itens do mundo` : `${g.nome} foi para as anotações`, [[e.id, (x) => ({ log: nota(x, { tipo: 'item', pj, item: n?.id, text: [g.nome, g.aparencia, g.efeito, g.origem].filter(Boolean).map((t) => t.replace(/[.\s]+$/, '')).join('. ') + '.' }) })]], n?.id)
  }
  const relacoes = [...new Set([...emCena.map((x) => x.id), ...scenes.flatMap((x) => x.cast), ...s.ents.filter((x) => x.kind === 'personagem' && x.trato).map((x) => x.id)])].map((id) => s.get(id)).filter((x) => x?.kind === 'personagem' && !x.pj) as Entity[]

  let meio: ReactNode
  if (vista.t === 'rel') meio = <><div className="mm-tit"><h2>Relações</h2><button className="btn" onClick={() => setVista({ t: 'cena' })}><Icone n="voltar" />Ver a cena</button></div>{relacoes.length ? <div className="mm-rola"><table className="mm-tab"><thead><tr><th>Quem</th><th>O grupo</th>{s.pjs.map((p) => <th key={p.id}><Face e={p} />{p.name}</th>)}</tr></thead><tbody>{relacoes.map((x) => <tr key={x.id}><th scope="row"><button className="link" onClick={() => setVista({ t: 'quem', id: x.id })}>{x.name}</button></th><td><select className="input" aria-label={`Como ${x.name} vê o grupo`} value={tratoCom(x)} onChange={(k) => muda(x)(undefined, Number(k.target.value))}>{TRATOS.map((t, i) => <option key={t} value={i}>{t}</option>)}</select></td>{s.pjs.map((p) => <td key={p.id}><EscolheTrato quem={x} pj={p} onMuda={muda(x)} /></td>)}</tr>)}</tbody></table></div> : <p className="mute">Quem entrar em cena aparece aqui.</p>}</>
  else if (quem) meio = <Alguem key={quem.id} e={quem} sessao={e} onVoltar={() => setVista({ t: 'cena' })} onTrato={muda(quem)} onUsa={usa} onConta={conta(quem)} onTira={c?.cast.includes(quem.id) ? () => { faz(`${quem.name} saiu de cena`, [[e.id, naCena({ cast: c.cast.filter((y) => y !== quem.id) })]]); setVista({ t: 'cena' }) } : undefined} />
  else if (!c) meio = <div className="zero"><p>Esta sessão ainda não tem cenas. Dá para montar antes ou começar uma cena livre agora.</p><div className="mm-tit"><button className="btn primary" onClick={livre}><Icone n="mais" />Cena livre</button><button className="btn" onClick={() => s.open(e.id)}>Montar as cenas</button></div></div>
  else meio = <Cena e={e} c={c} batizar={batizar === c.id} onNome={(title) => s.change(e.id, naCena({ title }))} onFeita={() => faz(`${c.title || 'Cena'}: feita`, [[e.id, naCena({ done: true, later: undefined }, true)]])} onFica={() => faz(`${c.title || 'A cena'} fica para a próxima sessão`, [[e.id, naCena({ later: true }, true)]])} onVolta={() => s.change(e.id, naCena({ done: undefined, later: undefined }))} onAcharam={(text) => faz(undefined, [[e.id, (x) => ({ log: nota(x, { tipo: 'descoberta', text }) })]])} />

  return (
    <section className="mesa mm">
      <header className="mm-topo"><button className="btn" onClick={() => s.open(e.id)}><Icone n="voltar" />Sair da mesa</button><h1>{e.name}</h1>
        <button className="btn" aria-pressed={relogio} onClick={() => setRelogio(!relogio)}><Icone n="tempo" />Relógio</button><button className="btn" aria-pressed={vista.t === 'rel'} onClick={() => setVista(vista.t === 'rel' ? { t: 'cena' } : { t: 'rel' })}><Icone n="relacoes" />Relações</button><button className="btn" onClick={() => setAbre('fechar')}><Icone n="pergaminho" />Fechar sessão</button></header>
      {relogio && <Relogio e={e} ms={ms} setNow={setNow} />}
      {e.recap?.trim() && !scenes.some((x) => x.done) && <details className="recap"><summary>Anteriormente…</summary><Rich text={e.recap} /><Mostrar small p={{ kind: 'texto', title: 'Anteriormente…', text: e.recap }} what="O resumo" /></details>}
      {s.pjs.length ? <div className="mm-pjs">{s.pjs.map((p) => { const n = Math.min(LUZES, e.luz?.[p.id] ?? 0), h = p.hooks?.find((x) => !x.done && x.text.trim()); return (
        <article className={'mm-pj' + (quem?.id === p.id ? ' mm-on' : '')} key={p.id}><Face e={p} /><div><h3><button aria-pressed={quem?.id === p.id} onClick={() => setVista(quem?.id === p.id ? { t: 'cena' } : { t: 'quem', id: p.id })}>{p.name}</button></h3>
          <div className="mm-luz"><span className="mm-pts" role="img" aria-label={`Teve ${n} de ${LUZES} momentos`} title="Quanto cada um já apareceu nesta sessão. Quem marca é você.">{Array.from({ length: LUZES }, (_, i) => <i key={i} className={i < n ? 'mm-on' : ''} />)}</span><button className="btn small mm-mais" disabled={n >= LUZES} aria-label={`${p.name} teve um momento`} onClick={() => faz(`${p.name} teve um momento`, [[e.id, (x) => ({ luz: maisLuz(x, p.id) })]])}>+1</button></div>
          <small className="mute">{poucos.has(p.id) && <b>Apareceu pouco até agora. </b>}{h ? <>Gancho: {h.text}</> : null}</small></div></article>) })}</div> : <p className="mute mm-sem">Marque um personagem como <b>De um jogador</b> na página dele, e ele aparece aqui com os ganchos e o espaço que teve na sessão.</p>}
      {scenes.length > 0 && <nav className="trilho" aria-label="Cenas">{scenes.map((x, i) => <button key={x.id} aria-current={x.id === c?.id} className={x.done || x.moved || x.later ? 'feita' : ''} onClick={() => vaiPara(x.id)}><span className="num">{x.done ? <Icone n="feito" /> : i + 1}</span>{x.title || 'Sem nome'}{x.later && <small>para a próxima</small>}</button>)}<button onClick={livre}><Icone n="mais" />Cena livre</button></nav>}
      <div className={'mm-corpo' + (vista.t === 'rel' ? ' mm-larga' : '')}>
        <aside className="mm-lado" aria-label="Quem está em cena">
          <div className="mm-improv"><button className="btn primary" onClick={() => setAbre('pessoa')}><Icone n="mascara" />Improvisar pessoa</button><button className="btn" onClick={() => setAbre('item')}><Icone n="gema" />Improvisar item</button></div>
          <h2>Em cena</h2>
          <div className="mm-gente">{emCena.map((x) => <button className="mm-npc" key={x.id} aria-pressed={quem?.id === x.id} onClick={() => setVista(quem?.id === x.id ? { t: 'cena' } : { t: 'quem', id: x.id })}><Face e={x} /><span><b>{x.name}</b><small className="mute">{x.kind === 'personagem' ? TRATOS[tratoCom(x)] : x.subtitle}</small></span></button>)}{!emCena.length && <p className="mute">Ninguém ainda.</p>}</div>
          {c && <Pick label="Chamar alguém" kinds={['personagem', 'faccao', 'lugar']} skip={[...c.cast, ...pjIds]} create="personagem" onPick={chama} />}
        </aside>
        <div className="mm-meio">{meio}</div>
        {vista.t !== 'rel' && <Notas e={e} onNota={(n) => { const de = quem && !quem.pj ? quem.id : undefined; faz(undefined, [[e.id, (x) => ({ log: nota(x, { ...n, de }), ...(n.tipo === 'marcou' && n.pj ? { luz: maisLuz(x, n.pj) } : {}) })]]) }} onTira={(a) => faz('Anotação tirada', [[e.id, (x) => ({ log: x.log?.filter((y) => y !== a) })]])} />}
      </div>
      {feito && vale && <div className="desfaz" role="status"><span>{feito.diz}</span><button className="btn small" onClick={desfaz}><Icone n="refazer" />Desfazer</button><button className="x" aria-label="Fechar aviso" onClick={() => setFeito(undefined)}><Icone n="fechar" /></button></div>}
      {abre === 'pessoa' && <ImprovisarPessoa onClose={() => setAbre(undefined)} onUsar={poePessoa} />}
      {abre === 'item' && <ImprovisarItem pjs={s.pjs} onClose={() => setAbre(undefined)} onUsar={poeItem} />}
      {abre === 'fechar' && <Fechar e={e} onClose={() => setAbre(undefined)} />}
    </section>
  )
}

function Relogio({ e, ms, setNow }: { e: Entity; ms: number; setNow: (n: number) => void }) {
  const s = useStore()
  const play = e.play ?? { elapsedMs: 0, target: 210 }
  const plan = minutosDe((e.scenes ?? []).filter((x) => pendente(x) && !x.later)), over = plan - (play.target - ms / 60000)
  const run = () => { const t = Date.now(); setNow(t); s.change(e.id, { play: play.since ? { ...play, elapsedMs: playedMs(play, t), since: undefined } : { ...play, since: t } }) }
  return <div className="relogio mm-relogio"><button className="btn" onClick={run}><Icone n={play.since ? 'pausa' : 'tocar'} />{play.since ? 'Pausar' : ms ? 'Continuar' : 'Começar'}</button><strong>{fmtMin(ms / 60000)}</strong><label className="mute">de <input className="input mini" type="number" min={10} step={10} aria-label="Duração em minutos" value={play.target} onChange={(x) => s.change(e.id, { play: { ...play, target: Number(x.target.value) || 0 } })} /> min</label>{plan > 0 && over > 10 && <span className="alerta">Vai passar {fmtMin(over)}</span>}{ms > 0 && !play.since && <button className="btn small" onClick={() => s.change(e.id, { play: { ...play, elapsedMs: 0 } })}><Icone n="refazer" />Zerar</button>}</div>
}

function Cena({ e, c, batizar, onNome, onFeita, onFica, onVolta, onAcharam }: { e: Entity; c: Scene; batizar: boolean; onNome: (t: string) => void; onFeita: () => void; onFica: () => void; onVolta: () => void; onAcharam: (t: string) => void }) {
  const s = useStore()
  const always = (e.fields.find((f) => /qualquer jeito/i.test(f.label))?.value ?? '').split('\n').filter((x) => x.trim())
  const mapa = s.get(c.map), cartas = (c.papers ?? []).flatMap((x) => s.world.handouts?.find((h) => h.id === x) ?? [])
  return (
    <div className="agora">
      <div className="mm-tit">{batizar ? <input className="input mm-batiza" aria-label="Nome da cena" value={c.title} onFocus={(x) => x.target.select()} onChange={(x) => onNome(x.target.value)} /> : <h2>{c.title || 'Sem nome'}</h2>}{c.done || c.later ? <button className="btn" onClick={onVolta}><Icone n="refazer" />{c.done ? 'Desmarcar' : 'Jogar hoje'}</button> : <div className="mm-pe"><button className="btn" onClick={onFica}>Fica para a próxima</button><button className="btn primary" onClick={onFeita}><Icone n="feito" />Cena feita</button></div>}</div>
      {c.music.length > 0 && <div className="chips">{c.music.map((id) => s.get(id)).filter((x) => !!x).map((x) => <button className="btn" key={x.id} disabled={!x.url} onClick={() => void window.api.openUrl(x.url!)}><Icone n="musica" />{x.name}</button>)}</div>}
      {c.notes.trim() && <div className="mm-bloco"><Rich text={c.notes} /></div>}
      {(mapa?.image || cartas.length > 0) && <div className="mt-mostra">{mapa?.image && <figure><Ampliar image={mapa.image} name={mapa.name}><Face e={mapa} /></Ampliar><b>{mapa.name}</b><Mostrar small p={{ kind: 'imagem', image: mapa.image, pins: (mapa.pins ?? []).filter((x) => !x.secret).map((x) => ({ x: x.x, y: x.y, label: s.get(x.to)?.name ?? x.label })) }} what={mapa.name} /></figure>}{cartas.map((h) => <figure key={h.id}><b><Icone n="pergaminho" /> {h.title || PAPEIS[h.paper]}</b><Mostrar small p={{ kind: 'papel', paper: h }} what={h.title || PAPEIS[h.paper]} /></figure>)}</div>}
      {!!c.uses?.length && <Secret key={c.id} what={`Para revelar nesta cena (${c.uses.length})`}><div className="mt-revela">{c.uses.map((u, i) => { const p = pistaDe(s.world, u), texto = p?.text ?? u.text, dito = e.log?.some((a) => a.tipo === 'descoberta' && a.text === texto); return <p key={i}><Icone n={ICONE_DO_USO[u.tipo]} /><span>{texto}</span>{p ? <label className="check"><input type="checkbox" checked={!!p.found} onChange={(x) => { s.setWorld({ ...s.world, mysteries: s.world.mysteries?.map((m) => (m.id === u.de ? { ...m, clues: m.clues.map((q) => (q.id === u.id ? { ...q, found: x.target.checked || undefined } : q)) } : m)) }); if (x.target.checked && !dito) onAcharam(texto) }} /> Já acharam</label> : u.tipo === 'segredo' && <button className="btn small" disabled={dito} onClick={() => onAcharam(texto)}>{dito ? 'Anotado' : 'Descobriram'}</button>}</p> })}</div></Secret>}
      <div className="colunas">
        {always.length > 0 && <div><h3>Acontece de qualquer jeito</h3><ol>{always.map((x, i) => <li key={i}>{x}</li>)}</ol></div>}
        {!!e.goals?.length && <div><h3>Objetivos</h3>{e.goals.map((g, i) => <label className="check" key={i} title={g.detail}><input type="checkbox" checked={!!g.done} onChange={(x) => s.change(e.id, { goals: e.goals!.map((q, k) => (k === i ? { ...q, done: x.target.checked || undefined } : q)) })} /><span>{g.pj && <b>{s.get(g.pj)?.name}: </b>}{g.text}</span></label>)}</div>}
      </div>
    </div>
  )
}

/** Alguém da cena ou um personagem de jogador, no lugar da cena */
function Alguem({ e, sessao, onVoltar, onTrato, onUsa, onConta, onTira }: { e: Entity; sessao: Entity; onVoltar: () => void; onTrato: (pj: string | undefined, n: number | undefined) => void; onUsa: (p: Entity) => (i: number, on: boolean) => void; onConta: (t: string, fato?: number) => void; onTira?: () => void }) {
  const s = useStore()
  const fala = e.fields.find((f) => eFala(f.label) && f.value.trim())
  const puxa = s.pjs.flatMap((p) => (p.hooks ?? []).flatMap((h, i) => (h.com === e.id && h.text.trim() ? [{ p, h, i }] : [])))
  const metas = (sessao.goals ?? []).filter((g) => g.pj === e.id)
  return <>
    <div className="mm-tit"><h2>{e.name}</h2><button className="btn" onClick={onVoltar}><Icone n="voltar" />Ver a cena</button></div>
    <div className="mm-quem">{e.image ? <Ampliar image={e.image} name={e.name}><Face e={e} full /></Ampliar> : <Face e={e} full />}<div>{fala && <p className="mm-fala">{fala.value}</p>}{e.subtitle && <p className="mute">{e.subtitle}</p>}<Sobre e={e} semFala onConta={onConta} /></div></div>
    {e.pj && <><div className="mm-bloco"><h3>Ganchos da história</h3><Ganchos e={e} onUsa={onUsa(e)} /></div>{metas.length > 0 && <div className="mm-bloco"><h3>Objetivos na sessão</h3><ul className="mm-itens">{metas.map((g, i) => <li key={i} className={g.done ? 'mm-usado' : ''}>{g.text}</li>)}</ul></div>}<Ganhou e={e} /></>}
    {e.kind === 'personagem' && !e.pj && <div className="mm-bloco"><h3>Como vê o grupo</h3><Trato e={e} onMuda={onTrato} /></div>}
    {puxa.length > 0 && <div className="mm-bloco"><h3>Ganchos para puxar</h3><div className="mm-puxa">{puxa.map(({ p, h, i }) => <label className={'check' + (h.done ? ' mm-usado' : '')} key={p.id + i}><input type="checkbox" checked={!!h.done} onChange={(x) => onUsa(p)(i, x.target.checked)} /><span><b>{p.name}: </b>{h.text}</span></label>)}</div></div>}
    <div className="mm-pe">{e.image && <Mostrar p={{ kind: 'imagem', image: e.image, title: e.name }} what={e.name} />}<button className="btn" onClick={() => s.open(e.id)}>Abrir página</button>{onTira && <button className="btn" onClick={onTira}>Sai de cena</button>}</div>
  </>
}
function Ganhou({ e }: { e: Entity }) {
  const s = useStore()
  return <>{s.ents.some((x) => x.kind === 'item' && x.com === e.id) && <div className="mm-bloco"><Carrega e={e} titulo="h3" /></div>}{itensDe(s.ents, e.id).length > 0 && <div className="mm-bloco"><h3>Itens que ganhou</h3><Itens e={e} /></div>}</>
}

function Notas({ e, onNota, onTira }: { e: Entity; onNota: (n: Omit<Anotada, 'at' | 'scene'>) => void; onTira: (a: Anotada) => void }) {
  const s = useStore()
  const [tipo, setTipo] = useState<TipoNota>()
  const [t, setT] = useState('')
  const [pj, setPj] = useState('')
  const guarda = () => { const text = t.trim(); if (!text) return; onNota({ tipo, text, pj: pj || undefined }); setT(''); setPj('') }
  const l = [...(e.log ?? [])].reverse()
  return (
    <aside className="mm-lado mm-dasnotas" aria-label="Anotações">
      <h2>Anotações</h2>
      <form className="mm-anota" onSubmit={(x) => { x.preventDefault(); guarda() }}>
        <div className="mm-tipos" role="group" aria-label="Tipo de anotação">{TIPOS_DE_NOTA.map((x) => <button type="button" className="btn small" key={x.nome} aria-pressed={tipo === x.t} onClick={() => setTipo(x.t)}><Icone n={x.icone} />{x.nome}</button>)}</div>
        <textarea className="input" rows={2} aria-label="Anotação" placeholder={tipo === 'promessa' ? 'O que foi prometido?' : tipo === 'descoberta' ? 'O que descobriram?' : tipo === 'marcou' ? 'Que momento foi esse?' : 'O que aconteceu?'} value={t} onChange={(x) => setT(x.target.value)} onKeyDown={(x) => { if (x.key === 'Enter' && !x.shiftKey) { x.preventDefault(); guarda() } }} />
        {s.pjs.length > 0 && <select className="input" aria-label="De quem" value={pj} onChange={(x) => setPj(x.target.value)}><option value="">O grupo todo</option>{s.pjs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}
        <button className="btn" disabled={!t.trim()}><Icone n="mais" />Anotar</button>
      </form>
      <div className="mm-notas">{l.map((a) => <div className="mm-nota" key={a.at + a.text}><b>{[a.tipo ? NOTAS[a.tipo] : 'Nota', s.get(a.pj)?.name, a.de && s.get(a.de) && (a.tipo === 'relacao' ? s.get(a.de)!.name : 'com ' + s.get(a.de)!.name)].filter(Boolean).join(', ')}</b><p>{a.text}</p><button className="x" aria-label="Tirar anotação" onClick={() => onTira(a)}><Icone n="fechar" /></button></div>)}{!l.length && <p className="mute">O que você anotar aqui aparece ao fechar a sessão.</p>}</div>
    </aside>
  )
}
