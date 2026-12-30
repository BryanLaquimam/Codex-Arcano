import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { fmtMin, type Entity, type Scene, type Uso } from '@shared/modelo'
import { arredonda, cenaNova, emAberto, guardar, mesmoUso, minutosDe, mover, NA_GAVETA, PASSO, pendente, pistaDe, sobrasDe, tirarDaGaveta, trazer, vazia, type Sobras, type Solto } from '@shared/montagem'
import { PAPEIS } from '@shared/tempo'
import { useStore } from '../estado'
import type { Nome } from '../icones'
import { useArrastar, useDeslizar, type Mao, type Pouso } from '../pecas/arrastar'
import { Icone } from '../pecas/Icone'
import { Chip, Confirm, Face, Modal, Pick } from '../pecas/pecas'
import { Texto } from '../pecas/Texto'
import { calmo } from '../pecas/voar'
import '../pecas/montagem.css'

export const ICONE_DO_USO: Record<Uso['tipo'], Nome> = { pista: 'procurar', ameaca: 'fogo', segredo: 'segredo' }
const GRUPOS: [Uso['tipo'], string][] = [['pista', 'Pistas não achadas'], ['ameaca', 'Ameaças andando'], ['segredo', 'Segredos de quem está em cena']]
const nomeDa = (c: Scene) => c.title.trim() || 'Sem nome'
const conta = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`
const PAGINA = 30
const chave = (u: Uso) => [u.tipo, u.de, u.id ?? '', u.text].join('/')

/** Fita do tempo: cada cena ocupa o tamanho do tempo dela, e a borda se puxa */
function Fita({ e, scenes, aceso, onIr }: { e: Entity; scenes: Scene[]; aceso?: string; onIr: (id: string) => void }) {
  const s = useStore()
  const fita = useRef<HTMLDivElement>(null)
  const [puxa, setPuxa] = useState<{ id: string; m: number }>()
  const alvo = e.play?.target ?? 210
  const l = scenes.filter((c) => !c.moved).map((c) => (c.id === puxa?.id ? { ...c, minutes: puxa.m } : c))
  const total = minutosDe(l), max = Math.max(total, alvo, 1), sobra = alvo - total
  const grava = (id: string, minutes: number) => s.change(e.id, (x) => ({ scenes: x.scenes?.map((c) => (c.id === id ? { ...c, minutes } : c)) }))
  const pega = (ev: PointerEvent<HTMLElement>, c: Scene) => {
    if (ev.button) return
    ev.preventDefault()
    const el = ev.currentTarget, x0 = ev.clientX, ini = c.minutes ?? 0, passo = max / (fita.current?.clientWidth || 1)
    let m = ini
    el.focus()
    el.setPointerCapture(ev.pointerId)
    const anda = (v: globalThis.PointerEvent) => { m = arredonda(ini + (v.clientX - x0) * passo, ini); setPuxa({ id: c.id, m }) }
    const fim = (vale: boolean) => () => { el.removeEventListener('pointermove', anda); el.removeEventListener('pointerup', sobe); el.removeEventListener('pointercancel', larga); setPuxa(undefined); if (vale && m !== ini) grava(c.id, m) }
    const sobe = fim(true), larga = fim(false)
    el.addEventListener('pointermove', anda)
    el.addEventListener('pointerup', sobe)
    el.addEventListener('pointercancel', larga)
  }
  const tecla = (ev: KeyboardEvent, c: Scene) => { const d = ev.key === 'ArrowRight' || ev.key === 'ArrowUp' ? PASSO : ev.key === 'ArrowLeft' || ev.key === 'ArrowDown' ? -PASSO : 0; if (d) { ev.preventDefault(); grava(c.id, arredonda((c.minutes ?? 0) + d, c.minutes)) } }
  return (
    <div className="mt-tempo">
      <div className="mt-diz"><strong>{fmtMin(total)}</strong><label className="mute">de <input className="input mini" type="number" min={10} step={10} aria-label="Duração da sessão em minutos" value={alvo} onChange={(x) => s.change(e.id, { play: { elapsedMs: 0, ...e.play, target: Number(x.target.value) || 0 } })} /> min</label>
        {sobra < 0 ? <span className="mt-passa" role="status"><Icone n="aviso" />Passa {fmtMin(-sobra)}. Encolha uma cena ou guarde na gaveta.</span> : l.length > 0 && <span className="mute">{sobra ? `Sobram ${fmtMin(sobra)}` : 'Tempo certinho'}</span>}</div>
      <div className="mt-fita" ref={fita}>
        {l.map((c, i) => (
          <div key={c.id} className={'mt-seg' + (aceso === c.id ? ' mt-aceso' : '') + (c.done ? ' mt-feita' : '')} style={{ width: `${((c.minutes ?? 0) / max) * 100}%` }}>
            <button onClick={() => onIr(c.id)} title={`${nomeDa(c)}, ${c.minutes ? fmtMin(c.minutes) : 'sem tempo'}`}><b>{i + 1}. {nomeDa(c)}</b><small>{c.minutes ? fmtMin(c.minutes) : 'sem tempo'}</small></button>
            <span className="mt-puxa" role="slider" tabIndex={0} aria-label={`Minutos de ${nomeDa(c)}`} aria-valuemin={PASSO} aria-valuemax={arredonda(Infinity, c.minutes)} aria-valuenow={c.minutes ?? 0} aria-valuetext={c.minutes ? fmtMin(c.minutes) : 'sem tempo'} onPointerDown={(x) => pega(x, c)} onKeyDown={(x) => tecla(x, c)} />
          </div>
        ))}
        {sobra > 0 && <div className="mt-folga">{!l.length ? 'As cenas aparecem aqui, no tamanho do tempo de cada uma' : sobra / max > 0.14 ? `${fmtMin(sobra)} livres` : ''}</div>}
        {sobra < 0 && <span className="mt-fim" style={{ left: `${(alvo / max) * 100}%` }} aria-hidden />}
      </div>
    </div>
  )
}

function Carta({ c, n, i, ultimo, vaga, recebe, onAbrir, onMover, onGuardar, onOlhar }: { c: Scene; n: number; i: number; ultimo: boolean; vaga: boolean; recebe: boolean; onAbrir: () => void; onMover: (d: number) => void; onGuardar: () => void; onOlhar: (on: boolean) => void }) {
  const s = useStore()
  const mapa = s.get(c.map), elenco = c.cast.map((x) => s.get(x)).filter((x) => !!x), musicas = c.music.map((x) => s.get(x)).filter((x) => !!x)
  const cartas = (c.papers ?? []).flatMap((x) => s.world.handouts?.find((h) => h.id === x) ?? [])
  const veio = s.get(c.from), foi = c.moved && (c.moved === NA_GAVETA ? 'a gaveta' : s.get(c.moved)?.name)
  return (
    <article className={'mt-carta' + (vaga ? ' mt-vaga' : '') + (recebe ? ' mt-recebe' : '') + (c.done || c.moved ? ' mt-passou' : '')} data-cena={c.id} data-pega={c.moved ? undefined : 'cena'} aria-label={`Cena ${n}: ${nomeDa(c)}`} onPointerEnter={() => onOlhar(true)} onPointerLeave={() => onOlhar(false)}>
      <div className="mt-mapa">{mapa?.image ? <Face e={mapa} /> : <span>{mapa ? mapa.name : 'Sem mapa'}</span>}<span className="mt-n">{c.done ? <Icone n="feito" /> : n}</span>{foi ? <span className="mt-selo">Foi para {foi}</span> : c.done ? <span className="mt-selo">Já aconteceu</span> : veio && <span className="mt-selo">De {veio.name}</span>}</div>
      <div className="mt-dentro">
        <div className="mt-titulo"><h3><button onClick={onAbrir}>{nomeDa(c)}</button></h3><span className="mute">{c.minutes ? fmtMin(c.minutes) : 'sem tempo'}</span></div>
        <div className="mt-gente">{elenco.slice(0, 5).map((x) => <Face key={x.id} e={x} />)}<small>{!elenco.length ? 'Ninguém em cena' : elenco.length === 1 ? elenco[0].name : `${elenco.length} em cena`}</small></div>
        {(musicas.length > 0 || cartas.length > 0 || !!c.uses?.length) && <div className="mt-tem">{musicas.map((x) => <span key={x.id}><Icone n="musica" />{x.name}</span>)}{cartas.map((h) => <span key={h.id}><Icone n="pergaminho" />{h.title || PAPEIS[h.paper]}</span>)}{c.uses?.map((u) => { const p = pistaDe(s.world, u); return <span key={chave(u)}><Icone n={p?.found ? 'feito' : ICONE_DO_USO[u.tipo]} />{p?.text ?? u.text}</span> })}</div>}
        <div className="mt-pe"><button className="btn small" data-mover="-1" aria-label={`Mover ${nomeDa(c)} para antes`} title="Mover para antes" disabled={!i} onClick={() => onMover(-1)}><Icone n="voltar" /></button><button className="btn small mt-vira" data-mover="1" aria-label={`Mover ${nomeDa(c)} para depois`} title="Mover para depois" disabled={ultimo} onClick={() => onMover(1)}><Icone n="voltar" /></button>{pendente(c) && <button className="btn small mt-guarda" onClick={onGuardar}><Icone n="pasta" />Guardar</button>}</div>
      </div>
    </article>
  )
}

/** Tudo de uma cena, da mesa ou da gaveta. Grava enquanto a pessoa escreve. */
function FichaDaCena({ c, sessao, put, onExcluir, onClose }: { c: Scene; sessao?: Entity; put: (p: Partial<Scene>) => void; onExcluir: () => void; onClose: () => void }) {
  const s = useStore()
  const [ask, setAsk] = useState(false)
  const lista = <T,>(l: T[]) => (l.length ? l : undefined)
  const mapa = s.get(c.map), foi = c.moved && c.moved !== NA_GAVETA ? s.get(c.moved) : undefined
  const cartas = s.world.handouts ?? []
  const papers = c.papers ?? [], uses = c.uses ?? []
  const livres = cartas.filter((h) => !papers.includes(h.id))
  return (
    <Modal title={sessao ? 'Cena' : 'Cena na gaveta'} wide onClose={onClose}>
      <div className="mt-ficha">
        {c.moved && <p className="mt-foi"><span>{foi ? `Ficou por fazer e continua em ${foi.name}.` : c.moved === NA_GAVETA ? 'Ficou por fazer e foi para a gaveta.' : 'Ficou por fazer e continua em outra sessão.'}</span>{foi && <button className="btn small" onClick={() => { onClose(); s.open(foi.id) }}>Abrir {foi.name}</button>}<button className="btn small" onClick={() => put({ moved: undefined })}>Trazer de volta para cá</button></p>}
        <div className="mt-dupla"><label>Nome<input className="input" placeholder="Nome da cena" value={c.title} onChange={(x) => put({ title: x.target.value.slice(0, 300) })} /></label><label>Minutos<input className="input" type="number" min={0} step={5} placeholder="Sem tempo" value={c.minutes ?? ''} onChange={(x) => put({ minutes: x.target.value === '' ? undefined : Math.max(0, Number(x.target.value)) })} /></label></div>
        <div><span className="rotulo">Roteiro</span><Texto label="Roteiro da cena" hint="Escreva o que acontece nesta cena" value={c.notes} onChange={(notes) => put({ notes })} /></div>
        <div><span className="rotulo">Quem aparece</span><div className="chips">{c.cast.map((x) => s.get(x)).filter((x) => !!x).map((x) => <Chip key={x.id} e={x} onOpen={() => { onClose(); s.open(x.id) }} onDrop={() => put({ cast: c.cast.filter((y) => y !== x.id) })} />)}<Pick label="Quem aparece" kinds={GENTE} skip={c.cast} create="personagem" onPick={(x) => put({ cast: [...c.cast, x.id] })} /></div></div>
        <div className="mt-tres">
          <div><span className="rotulo">Mapa</span><div className="chips">{mapa ? <Chip e={mapa} onOpen={() => { onClose(); s.open(mapa.id) }} onDrop={() => put({ map: undefined })} /> : <Pick label="Mapa" kinds={MAPAS} onPick={(x) => put({ map: x.id })} />}</div></div>
          <div><span className="rotulo">Música</span><div className="chips">{c.music.map((x) => s.get(x)).filter((x) => !!x).map((x) => <Chip key={x.id} e={x} onOpen={() => { onClose(); s.open(x.id) }} onDrop={() => put({ music: c.music.filter((y) => y !== x.id) })} />)}<Pick label="Música" kinds={MUSICAS} skip={c.music} create="musica" onPick={(x) => put({ music: [...c.music, x.id] })} /></div></div>
          <div><span className="rotulo">Cartas e cartazes</span><div className="chips">{papers.flatMap((x) => cartas.find((h) => h.id === x) ?? []).map((h) => <span className="tag" key={h.id}>{h.title || PAPEIS[h.paper]}<button aria-label={`Tirar ${h.title || PAPEIS[h.paper]}`} onClick={() => put({ papers: lista(papers.filter((x) => x !== h.id)) })}><Icone n="fechar" /></button></span>)}{livres.length > 0 ? <select className="input" aria-label="Pôr carta" value="" onChange={(x) => x.target.value && put({ papers: [...papers, x.target.value] })}><option value="">Pôr carta</option>{livres.map((h) => <option key={h.id} value={h.id}>{h.title || PAPEIS[h.paper]}</option>)}</select> : !papers.length && <span className="mute">Escreva em Mesa &gt; Cartas.</span>}</div></div>
        </div>
        {uses.length > 0 && <div><span className="rotulo">Pistas, ameaças e segredos</span><ul className="mt-usos">{uses.map((u) => <li key={chave(u)}><Icone n={ICONE_DO_USO[u.tipo]} /><span>{pistaDe(s.world, u)?.text ?? u.text}</span><button className="x" aria-label="Tirar da cena" title="Tirar da cena" onClick={() => put({ uses: lista(uses.filter((x) => !mesmoUso(x, u))) })}><Icone n="fechar" /></button></li>)}</ul></div>}
      </div>
      <footer><button className="btn perigo mt-sai" onClick={() => (vazia(c) ? onExcluir() : setAsk(true))}><Icone n="excluir" />Excluir cena</button><button className="btn primary" onClick={onClose}><Icone n="feito" />Pronto</button></footer>
      {ask && <Confirm title={`Excluir ${nomeDa(c)}?`} text="O roteiro dela também sai. Se quiser usar depois, guarde na gaveta." ok="Excluir" onClose={() => setAsk(false)} onYes={onExcluir} />}
    </Modal>
  )
}
const GENTE: Entity['kind'][] = ['personagem', 'faccao', 'lugar'], MAPAS: Entity['kind'][] = ['mapa'], MUSICAS: Entity['kind'][] = ['musica']

function Trazer({ x, onClose, onTrazer }: { x: Sobras; onClose: () => void; onTrazer: (cenas: Scene[], metas: Sobras['metas'], naGaveta: boolean) => void }) {
  const s = useStore()
  const [sem, setSem] = useState<(Scene | Sobras['metas'][number])[]>([])
  const troca = (v: (typeof sem)[number]) => setSem(sem.includes(v) ? sem.filter((y) => y !== v) : [...sem, v])
  const cenas = x.cenas.filter((c) => !sem.includes(c)), metas = x.metas.filter((g) => !sem.includes(g))
  const vai = (naGaveta: boolean) => { onTrazer(cenas, metas, naGaveta); onClose() }
  return (
    <Modal title={`Trazer de ${x.de.name}`} onClose={onClose}>
      <p>Desmarque o que não quiser. As cenas vêm com roteiro, elenco, mapa e música. Em {x.de.name} nada é apagado: elas ficam marcadas com o lugar para onde foram.</p>
      <div className="mt-escolhe">
        {x.cenas.length > 0 && <h3>Cenas que não aconteceram</h3>}
        {x.cenas.map((c) => <label className="check" key={c.id}><input type="checkbox" checked={!sem.includes(c)} onChange={() => troca(c)} /><span><b>{nomeDa(c)}</b> <small>{[c.minutes && fmtMin(c.minutes), ...c.cast.slice(0, 3).map((y) => s.get(y)?.name)].filter(Boolean).join(', ')}</small></span></label>)}
        {x.metas.length > 0 && <h3>Objetivos em aberto</h3>}
        {x.metas.map((g, i) => <label className="check" key={i}><input type="checkbox" checked={!sem.includes(g)} onChange={() => troca(g)} /><span>{g.text} <small>{g.pj ? s.get(g.pj)?.name : 'Do grupo'}</small></span></label>)}
      </div>
      <footer>{x.cenas.length > 0 && <button className="btn" disabled={!cenas.length} onClick={() => vai(true)}><Icone n="pasta" />Guardar na gaveta</button>}<button className="btn primary" disabled={!cenas.length && !metas.length} onClick={() => vai(false)}><Icone n="feito" />{x.cenas.length ? 'Pôr na mesa' : 'Trazer'}</button></footer>
    </Modal>
  )
}

interface Mudanca { ents: [string, Partial<Entity>][]; drawer?: Scene[]; gaveta?: boolean }
interface Feito { diz: string; antes: Mudanca; depois: Mudanca }

/** A mesa de montagem: as cenas em cartões, a fita do tempo e, ao lado, a gaveta e o que está em aberto */
export function Montagem({ e }: { e: Entity }) {
  const s = useStore()
  const scenes = useMemo(() => e.scenes ?? [], [e.scenes])
  const drawer = useMemo(() => s.world.drawer ?? [], [s.world.drawer])
  const [aba, setAba] = useState<'gaveta' | 'aberto'>('gaveta')
  const [ficha, setFicha] = useState<{ id: string; gaveta?: boolean }>()
  const [aceso, setAceso] = useState<string>()
  const [mao, setMao] = useState<Mao & Pouso>()
  const [feito, setFeito] = useState<Feito>()
  const [trazendo, setTrazendo] = useState(false)
  const [mais, setMais] = useState<Record<string, number>>({})
  const raiz = useRef<HTMLDivElement>(null), grade = useRef<HTMLDivElement>(null)
  const naoAgora = `sobras-agora-nao-${s.world.id}-${e.id}`
  const [calada, setCalada] = useState(() => localStorage.getItem(naoAgora) === '1')

  const sobras = useMemo(() => sobrasDe(s.ents, e), [s.ents, e])
  const abertos = useMemo(() => emAberto(s.world, s.ents, scenes), [s.world, s.ents, scenes])

  // Enquanto a mão anda, a mesa mostra como ficaria. Nada é gravado até soltar.
  const vista = useMemo(() => {
    if (!mao || mao.tipo === 'uso' || mao.em === undefined) return scenes
    const c = (mao.tipo === 'cena' ? scenes : drawer).find((x) => x.id === mao.id)
    return !c ? scenes : mao.tipo === 'cena' ? mover(scenes, c.id, mao.em) : [...scenes.slice(0, mao.em), c, ...scenes.slice(mao.em)]
  }, [mao, scenes, drawer])
  useDeslizar(grade, vista.map((c) => c.id).join())

  const aplica = (m: Mudanca) => {
    m.ents.forEach(([id, p]) => s.change(id, p))
    if (m.gaveta) s.setWorld({ ...s.world, drawer: m.drawer })
  }
  const faz = (diz: string, depois: Mudanca) => {
    // O que mexe em outra sessão ou na gaveta não pode ficar preso num rascunho que talvez seja descartado
    if (s.draft === e.id && (depois.gaveta || depois.ents.some(([id]) => id !== e.id))) s.saveDraft()
    const antes: Mudanca = { ents: depois.ents.map(([id, p]) => { const x = s.get(id)!; return [id, Object.fromEntries(Object.keys(p).map((k) => [k, x[k as keyof Entity]]))] }), gaveta: depois.gaveta, drawer: s.world.drawer }
    aplica(depois)
    setFeito({ diz, antes, depois })
  }
  // Se a pessoa mexeu nas mesmas cenas depois, desfazer apagaria isso: o aviso some
  const vale = feito && feito.depois.ents.every(([id, p]) => Object.entries(p).every(([k, v]) => s.get(id)?.[k as keyof Entity] === v)) && (!feito.depois.gaveta || s.world.drawer === feito.depois.drawer)
  useEffect(() => { if (!feito) return; const t = window.setTimeout(() => setFeito(undefined), 9000); return () => window.clearTimeout(t) }, [feito])

  const guarda = (id: string) => { const c = scenes.find((x) => x.id === id); if (!c || !pendente(c)) return; const r = guardar({ scenes, drawer }, id); setAba('gaveta'); faz(`${nomeDa(c)} foi para a gaveta`, { ents: [[e.id, { scenes: r.scenes }]], drawer: r.drawer, gaveta: true }) }
  const poeNaMesa = (id: string, em?: number) => { const c = drawer.find((x) => x.id === id); if (!c) return; const r = tirarDaGaveta({ scenes, drawer }, id, em); faz(`${nomeDa(c)} está na mesa`, { ents: [[e.id, { scenes: r.scenes }]], drawer: r.drawer, gaveta: true }) }
  const usa = (k: string, cena: string) => {
    const u = abertos.find((x) => chave(x) === k), c = scenes.find((x) => x.id === cena)
    if (!u || !c) return
    const { nome: _, ...uso } = u
    faz(`Entrou em ${nomeDa(c)}`, { ents: [[e.id, { scenes: scenes.map((x) => (x === c ? { ...x, uses: [...(x.uses ?? []), uso] } : x)) }]] })
  }
  const muda = (id: string, para: number) => faz('Ordem das cenas mudada', { ents: [[e.id, { scenes: mover(scenes, id, para) }]] })
  const passo = (id: string, d: number) => {
    muda(id, scenes.findIndex((x) => x.id === id) + d)
    requestAnimationFrame(() => { const l = [...(grade.current?.querySelectorAll<HTMLButtonElement>(`[data-cena="${CSS.escape(id)}"] [data-mover]`) ?? [])]; (l.find((b) => b.dataset.mover === String(d) && !b.disabled) ?? l.find((b) => !b.disabled))?.focus({ preventScroll: true }) })
  }
  useArrastar(raiz, {
    ids: () => vista.map((c) => c.id),
    muda: (m, p) => setMao({ ...m, ...p }),
    cancela: () => setMao(undefined),
    solta: (m, p) => {
      setMao(undefined)
      if (m.tipo === 'uso') { if (p.cena) usa(m.id, p.cena) }
      else if (p.gaveta) { if (m.tipo === 'cena') guarda(m.id) }
      else if (p.em !== undefined) { if (m.tipo === 'guardada') poeNaMesa(m.id, p.em); else if (scenes.findIndex((x) => x.id === m.id) !== p.em) muda(m.id, p.em) }
    }
  })

  const nova = () => { const c = cenaNova(scenes); s.change(e.id, { scenes: [...scenes, c] }); setFicha({ id: c.id }) }
  const naFicha = ficha && (ficha.gaveta ? drawer : scenes).find((c) => c.id === ficha.id)
  const troca = (l: Scene[], id: string, p: Partial<Scene>) => l.map((c) => (c.id === id ? { ...c, ...p } : c))
  const tira = (id: string, gaveta?: boolean) => { if (gaveta) { const l = drawer.filter((c) => c.id !== id); s.setWorld({ ...s.world, drawer: l.length ? l : undefined }) } else s.change(e.id, (x) => ({ scenes: x.scenes?.filter((c) => c.id !== id) })) }
  const ir = (id: string) => grade.current?.querySelector(`[data-cena="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'center', behavior: calmo() ? 'auto' : 'smooth' })
  const alvos = scenes.filter(pendente)
  const quanto = sobras && [sobras.cenas.length && conta(sobras.cenas.length, 'cena', 'cenas'), sobras.metas.length && conta(sobras.metas.length, 'objetivo', 'objetivos')].filter(Boolean).join(' e ')
  const sobrou = (n: Sobras) => (n.cenas.length + n.metas.length === 1 ? 'Sobrou' : 'Sobraram')

  const item = (u: Solto) => <div className={'mt-item' + (mao?.tipo === 'uso' && mao.id === chave(u) ? ' mt-vaga' : '')} key={chave(u)} data-pega="uso" data-id={chave(u)}><p>{u.text}<small className="mute">{u.nome}</small></p>{alvos.length ? <select className="input" aria-label={`Pôr numa cena: ${u.text}`} value="" onChange={(x) => x.target.value && usa(chave(u), x.target.value)}><option value="">Pôr numa cena</option>{alvos.map((c) => <option key={c.id} value={c.id}>{scenes.indexOf(c) + 1}. {nomeDa(c)}</option>)}</select> : <small className="mute">Crie uma cena para usar isto.</small>}</div>
  return (
    <div className="mt" ref={raiz}>
      {sobras && !calada && <div className="mt-aviso"><p><b>{sobrou(sobras)} {quanto} de {sobras.de.name}.</b> As cenas vêm com roteiro, elenco, mapa e música.</p><button className="btn primary" onClick={() => setTrazendo(true)}><Icone n="pasta" />Trazer da sessão passada</button><button className="btn" onClick={() => { localStorage.setItem(naoAgora, '1'); setCalada(true) }}>Agora não</button></div>}
      <Fita e={e} scenes={scenes} aceso={aceso} onIr={ir} />
      <div className="mt-corpo">
        <div className="mt-cartas" ref={grade}>
          {vista.map((c, i) => <Carta key={(mao?.tipo === 'guardada' && c.id === mao.id ? 'g:' : '') + c.id} c={c} n={i + 1} i={i} ultimo={i === vista.length - 1} vaga={!!mao && mao.tipo !== 'uso' && mao.id === c.id} recebe={mao?.tipo === 'uso' && mao.cena === c.id} onAbrir={() => setFicha({ id: c.id })} onMover={(d) => passo(c.id, d)} onGuardar={() => guarda(c.id)} onOlhar={(on) => setAceso(on ? c.id : undefined)} />)}
          <button className="mt-nova" onClick={nova}><Icone n="mais" /><b>Nova cena</b>{!scenes.length && <span>Comece por como a sessão abre.</span>}</button>
        </div>
        <aside className={'mt-lado' + (mao?.tipo === 'cena' && mao.gaveta ? ' mt-recebe' : '')} aria-label="Gaveta e o que está em aberto">
          <div className="mt-abas"><button className="btn" aria-pressed={aba === 'gaveta'} onClick={() => setAba('gaveta')}>Gaveta ({drawer.length})</button><button className="btn" aria-pressed={aba === 'aberto'} onClick={() => setAba('aberto')}>Em aberto ({abertos.length})</button></div>
          {sobras && calada && <button className="btn small mt-calada" onClick={() => setTrazendo(true)}><Icone n="pasta" />Trazer {quanto} de {sobras.de.name}</button>}
          {aba === 'gaveta' ? <>
            <p className="mute">{drawer.length ? 'Cenas sem sessão. Arraste para a mesa, ou da mesa para cá.' : 'A gaveta está vazia. Guarde aqui as ideias e as cenas que não couberem.'}</p>
            {drawer.map((c) => <div className={'mt-item' + (mao?.tipo === 'guardada' && mao.id === c.id ? ' mt-vaga' : '')} key={c.id} data-pega="guardada" data-id={c.id}><p><b>{nomeDa(c)}</b><small className="mute">{[c.minutes ? fmtMin(c.minutes) : 'sem tempo', c.cast.map((x) => s.get(x)?.name).filter(Boolean).slice(0, 3).join(', '), c.map && 'com mapa'].filter(Boolean).join(' · ')}</small></p><div className="chips"><button className="btn small" onClick={() => poeNaMesa(c.id)}>Pôr na mesa</button><button className="btn small" onClick={() => setFicha({ id: c.id, gaveta: true })}>Abrir</button></div></div>)}
          </> : !abertos.length ? <p className="mute">Nada em aberto. Aqui aparecem as pistas que ninguém achou, as ameaças que estão andando e os segredos de quem estiver em cena.</p>
            : GRUPOS.map(([tipo, titulo]) => { const l = abertos.filter((u) => u.tipo === tipo), n = mais[tipo] ?? PAGINA; return l.length > 0 && <section key={tipo}><h3><Icone n={ICONE_DO_USO[tipo]} />{titulo}</h3>{l.slice(0, n).map(item)}{l.length > n && <button className="btn small" onClick={() => setMais({ ...mais, [tipo]: n + PAGINA })}>Mostrar mais {Math.min(PAGINA, l.length - n)}</button>}</section> })}
        </aside>
      </div>
      {trazendo && sobras && <Trazer x={sobras} onClose={() => setTrazendo(false)} onTrazer={(cenas, metas, naGaveta) => { const r = trazer(e, sobras, cenas, metas, s.world.drawer, naGaveta); if (naGaveta) setAba('gaveta'); faz([cenas.length && conta(cenas.length, 'cena', 'cenas'), metas.length && conta(metas.length, 'objetivo', 'objetivos')].filter(Boolean).join(' e ') + ` de ${sobras.de.name}`, { ents: [[sobras.de.id, r.de], [e.id, r.para]], ...(naGaveta ? { drawer: r.drawer, gaveta: true } : {}) }) }} />}
      {ficha && naFicha && <FichaDaCena key={ficha.id} c={naFicha} sessao={ficha.gaveta ? undefined : e} put={(p) => (ficha.gaveta ? s.setWorld({ ...s.world, drawer: troca(drawer, ficha.id, p) }) : s.change(e.id, (x) => ({ scenes: troca(x.scenes ?? [], ficha.id, p) })))} onExcluir={() => { setFicha(undefined); tira(ficha.id, ficha.gaveta) }} onClose={() => { setFicha(undefined); if (vazia(naFicha)) tira(ficha.id, ficha.gaveta) }} />}
      {feito && vale && <div className="desfaz" role="status"><span>{feito.diz}</span><button className="btn small" onClick={() => { aplica(feito.antes); setFeito(undefined) }}><Icone n="refazer" />Desfazer</button><button className="x" aria-label="Fechar aviso" onClick={() => setFeito(undefined)}><Icone n="fechar" /></button></div>}
    </div>
  )
}
