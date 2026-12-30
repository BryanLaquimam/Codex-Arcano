import { useEffect, useMemo, useState, type Ref } from 'react'
import { agora, daAnotacao, donoDe, GRUPO, itemParaFoundry, oQueVai, passar, type Dono, type TipoDono } from '@shared/itens'
import { itensDe } from '@shared/mesa'
import { fold, type Entity, type Passo } from '@shared/modelo'
import { useComp } from '../acervo'
import { plain, useStore } from '../estado'
import { Card } from '../telas/Lista'
import { ordem } from './Capas'
import { ehDnd, montarParaFoundry } from './Conexao'
import { comFoto } from './fotoFoundry'
import { Icone } from './Icone'
import { html } from './Levar'
import { quantos } from './Organizar'
import { Area, Face, Modal, Pick, search } from './pecas'
import { Plugin } from './Plugin'
import './itens.css'

export const TIPOS_DE_DONO: Record<TipoDono, { um: string; muitos: string }> = {
  jogador: { um: 'Jogador', muitos: 'Jogadores' }, personagem: { um: 'Personagem', muitos: 'Personagens' }, lugar: { um: 'Lugar', muitos: 'Lugares' }, outro: { um: 'Outra página', muitos: 'Outros' }, ninguem: { um: 'Perdido, ou sem dono', muitos: 'Sem dono' }
}
export const RostoDoDono = ({ d }: { d: Dono }) => (d.e ? <Face e={d.e} /> : <span className="face vazio" aria-hidden><Icone n={d.id === GRUPO ? 'jogadores' : 'duvida'} /></span>)
export const comQuem = (d: Dono) => (d.tipo === 'ninguem' ? 'Sem dono' : 'Com ' + (d.id === GRUPO ? 'o grupo' : d.nome))
/** Procura no item e também no nome de quem está com ele */
export function acharItens(l: Entity[], q: string, get: (id?: string) => Entity | undefined): Entity[] {
  const f = fold(q.trim()), direto = search(l, q), tem = new Set(direto)
  return !f ? l : [...direto, ...l.filter((e) => !tem.has(e) && fold(donoDe(e.com, get).nome).includes(f))]
}
const LOTE = 60
/** Cartões em lotes: a tela nunca recebe centenas de uma vez */
export function GradeDeItens({ l, onde, grade }: { l: Entity[]; onde?: (e: Entity) => string | undefined; grade?: Ref<HTMLDivElement> }) {
  const [ate, setAte] = useState(LOTE)
  return <><div className="grade" ref={grade}>{l.slice(0, ate).map((e) => <Card key={e.id} e={e} onde={onde?.(e)} />)}</div>{l.length > ate && <button className="btn small it-mais" onClick={() => setAte(ate + LOTE)}><Icone n="mais" />Mostrar mais {Math.min(LOTE, l.length - ate)} de {l.length - ate}</button>}</>
}

/** Com quem o item está, na página dele */
export function Posse({ e }: { e: Entity }) {
  const s = useStore()
  const [janela, setJanela] = useState<'passar' | 'foundry'>()
  const [feito, setFeito] = useState<{ antes: Pick<Entity, 'com' | 'caminho'>; caminho?: Passo[] }>()
  useEffect(() => { if (!feito) return; const t = window.setTimeout(() => setFeito(undefined), 9000); return () => window.clearTimeout(t) }, [feito])
  const d = donoDe(e.com, s.get)
  const da = (com?: string) => { const n = passar(e, com, agora(s.world)); setFeito({ antes: { com: e.com, caminho: e.caminho }, caminho: n.caminho }); s.change(e.id, n); setJanela(undefined) }
  return <>
    <div className="it-posse"><RostoDoDono d={d} /><div><small>Com quem está</small>{d.e ? <button className="link" onClick={() => s.open(d.id)}><b>{d.nome}</b></button> : <b>{d.nome}</b>}<small>{d.id === GRUPO ? 'Todos os jogadores' : TIPOS_DE_DONO[d.tipo].um}</small></div>
      <span className="it-acoes"><button className="btn" onClick={() => setJanela('passar')}><Icone n="refazer" />Passar para…</button><button className="btn" onClick={() => setJanela('foundry')}><Icone n="conexao" />Levar para o Foundry</button></span></div>
    {feito && e.caminho === feito.caminho && <div className="desfaz" role="status"><span>{e.name}: {comQuem(d).toLowerCase() === 'sem dono' ? 'sem dono' : 'agora c' + comQuem(d).slice(1)}</span><button className="btn small" onClick={() => { s.change(e.id, feito.antes); setFeito(undefined) }}><Icone n="refazer" />Desfazer</button><button className="x" aria-label="Fechar aviso" onClick={() => setFeito(undefined)}><Icone n="fechar" /></button></div>}
    {janela === 'passar' && <Passar e={e} onClose={() => setJanela(undefined)} onDar={da} />}
    {janela === 'foundry' && <LevarItens so={e.id} onClose={() => setJanela(undefined)} />}
  </>
}
const CABEM = 30
function Passar({ e, onClose, onDar }: { e: Entity; onClose: () => void; onDar: (com?: string) => void }) {
  const s = useStore()
  const [q, setQ] = useState('')
  const f = fold(q.trim()), atual = donoDe(e.com, s.get)
  const grupos = useMemo(() => {
    const out: Record<'jogador' | 'personagem' | 'lugar', Dono[]> = { jogador: [donoDe(GRUPO, s.get)], personagem: [], lugar: [] }
    for (const x of [...s.ents].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))) { if (x.kind !== 'personagem' && x.kind !== 'lugar') continue; const d = donoDe(x.id, s.get); out[d.tipo as 'jogador'].push(d) }
    return out
  }, [s.ents, s.get])
  const botao = (d: Dono, sub?: string) => <button key={d.id} onClick={() => onDar(d.id || undefined)}><RostoDoDono d={d} /><span><b>{d.nome}</b>{sub && <small>{sub}</small>}</span></button>
  const vistos = (['jogador', 'personagem', 'lugar'] as const).map((t) => ({ t, l: grupos[t].filter((d) => d.id !== atual.id && (!f || fold(d.nome).includes(f))) })).filter((g) => g.l.length)
  const ninguem = atual.id !== '' && (!f || 'ninguem perdido'.includes(f))
  return (
    <Modal title="Passar para…" wide onClose={onClose}>
      <input className="input it-busca" type="search" placeholder="Procurar" aria-label="Procurar quem recebe" value={q} onChange={(x) => setQ(x.target.value)} />
      <div className="it-rola">
        {vistos.map(({ t, l }) => <section key={t}><h3 className="it-g">{TIPOS_DE_DONO[t].muitos}</h3><div className="it-escolha">{l.slice(0, CABEM).map((d) => botao(d))}</div>{l.length > CABEM && <p className="mute">Mostrando {CABEM} de {l.length}. Procure pelo nome para achar os outros.</p>}</section>)}
        {ninguem && <section><h3 className="it-g">Ninguém</h3><div className="it-escolha">{botao(donoDe(undefined, s.get), `Sai de ${atual.nome}: perdido, ou sem dono`)}</div></section>}
        {!vistos.length && !ninguem && <p className="mute">Ninguém com esse nome.</p>}
      </div>
    </Modal>
  )
}
/** Por onde o item passou. O texto de cada passo é livre. */
export function Caminho({ e }: { e: Entity }) {
  const s = useStore()
  const l = e.caminho ?? []
  const put = (c: Passo[]) => s.change(e.id, { caminho: c.length ? c : undefined })
  return <section><h2>Por onde passou</h2>
    {l.length ? <ul className="it-trilha">{l.map((p, i) => { const d = donoDe(p.com, s.get), nome = d.id ? d.nome : p.nome ?? 'Ninguém'; return <li key={i}><RostoDoDono d={d} /><b>{nome}</b><Area label={`Quando ou como, com ${nome}`} hint="Quando ou como" value={p.quando} onChange={(quando) => put(l.map((x, k) => (k === i ? { ...x, quando } : x)))} /><button className="x" aria-label={`Tirar ${nome} do caminho`} onClick={() => put(l.filter((_, k) => k !== i))}><Icone n="fechar" /></button></li> })}</ul> : <p className="mute">Quando o item mudar de mão, o caminho dele aparece aqui.</p>}
    <Pick label="Quem teve antes" kinds={['personagem', 'lugar', 'faccao']} onPick={(o) => put([{ com: o.id, quando: '' }, ...l])} />
  </section>
}

const NA_PAGINA = 12
/** Na página de um personagem ou lugar: os itens que estão com ele e, dos jogadores, o que só existe em anotação */
export function Carrega({ e, titulo: H = 'h2' }: { e: Entity; titulo?: 'h2' | 'h3' }) {
  const s = useStore()
  const l = useMemo(() => s.ents.filter((x) => x.kind === 'item' && x.com === e.id).sort(ordem), [s.ents, e.id])
  if (!l.length && !e.pj) return null
  return <section><H>{e.kind === 'personagem' ? 'O que carrega' : 'Itens que estão aqui'}</H>{l.length ? <div className="it-fila">{l.slice(0, NA_PAGINA).map((x) => <button className="it-mini" key={x.id} onClick={() => s.open(x.id)}><Face e={x} /><span>{x.name}</span></button>)}{l.length > NA_PAGINA && <button className="btn" onClick={() => s.go({ view: 'lista', kind: 'item', dono: e.id })}>Ver os {l.length}</button>}</div> : <p className="mute">Nenhum item do mundo por enquanto.</p>}</section>
}
/** O que o personagem ganhou na mesa e ainda não tem página */
export function SoNaAnotacao({ e }: { e: Entity }) {
  const s = useStore()
  const l = itensDe(s.ents, e.id)
  const cria = (x: (typeof l)[number]) => {
    const { nome, ...r } = daAnotacao(x.text)
    const n = s.create('item', nome, { ...r, com: e.id, caminho: [{ com: e.id, quando: x.sessao.name }] })
    s.change(x.sessao.id, (y) => ({ log: y.log?.map((a) => (a === x.nota ? { ...a, item: n.id } : a)) }))
    s.say(`${nome} ganhou página própria`)
  }
  return <>{l.map((x) => <div className="it-anot" key={x.sessao.id + x.nota.at}><span>{x.text} <button className="link" onClick={() => s.open(x.sessao.id)}>{x.sessao.name}</button></span><button className="btn small" onClick={() => cria(x)}><Icone n="gema" />Criar página</button></div>)}</>
}

/** Escolher os itens, já vendo o que chega ao Foundry e o que fica */
export function LevarItens({ so, onClose }: { so?: string; onClose: () => void }) {
  const s = useStore()
  const c = useComp()
  useEffect(() => c.load(), [c])
  const todos = useMemo(() => s.ents.filter((e) => e.kind === 'item' && (so ? e.id === so : e.id !== s.draft)), [s.ents, so, s.draft])
  // Os marcados ao abrir ficam na frente, e a lista não pula enquanto a pessoa escolhe
  const [ids, setIds] = useState(() => new Set(so ? [so] : todos.filter((e) => donoDe(e.com, s.get).tipo === 'jogador').map((e) => e.id)))
  const [frente] = useState(ids)
  const [q, setQ] = useState('')
  const [origem, setOrigem] = useState(false)
  const [dndEscolhido, setDnd] = useState<boolean>()
  const [busy, setBusy] = useState(false)
  const dnd = dndEscolhido ?? ehDnd(s.world, c.acervo)
  const lista = useMemo(() => acharItens([...todos].sort((a, b) => Number(frente.has(b.id)) - Number(frente.has(a.id)) || ordem(a, b)), q, s.get), [todos, q, frente, s.get])
  const vao = todos.filter((e) => ids.has(e.id)), x = vao[0], v = x && oQueVai(x, origem)
  const ficam = vao.reduce((n, e) => n + oQueVai(e, origem).ficam, 0)
  const save = async () => {
    setBusy(true)
    try {
      await new Promise((r) => setTimeout(r, 30))
      const docs = []
      for (const e of vao) docs.push(await comFoto(s.world.id, itemParaFoundry(e, s.world, dnd, html, origem)))
      const a = await montarParaFoundry(s.world, c.acervo, [], false, dnd, docs)
      if (await window.api.saveText(`${s.world.id}-itens-foundry.json`.slice(-90).replace(/^-+/, ''), JSON.stringify(a))) { s.say('Arquivo salvo. No Foundry, abra o Codex Arcano e use Importar arquivo. O item fica na aba Itens.'); onClose() } else setBusy(false)
    } catch (e) { s.say(plain(e), true); setBusy(false) }
  }
  return (
    <Modal title="Levar para o Foundry" wide onClose={() => !busy && onClose()}>
      {!so && <><p>Escolha os itens. Os que estão com os jogadores já vêm marcados.</p>
        {todos.length > 12 && <input className="input it-busca" type="search" placeholder="Procurar por item, pasta ou dono" aria-label="Procurar itens" value={q} onChange={(e) => setQ(e.target.value)} />}
        <div className="it-leva">{lista.slice(0, LOTE).map((e) => <label className="check" key={e.id}><input type="checkbox" checked={ids.has(e.id)} onChange={(k) => { const n = new Set(ids); if (k.target.checked) n.add(e.id); else n.delete(e.id); setIds(n) }} /> <Face e={e} /> <span>{e.name}</span></label>)}</div>
        {lista.length > LOTE && <p className="mute">Mostrando {LOTE} de {lista.length}. Procure para achar os outros.</p>}{!lista.length && <p className="mute">Nada encontrado.</p>}</>}
      <div className="it-op"><label className="check"><input type="checkbox" checked={origem} onChange={(e) => setOrigem(e.target.checked)} /> Levar também “De onde veio”</label><label className="check"><input type="checkbox" checked={dnd} onChange={(e) => setDnd(e.target.checked)} /> <b>Montar para D&D 5e</b></label></div>
      <p className="mute">{dnd ? 'O dano, os testes e as cargas que o texto deixar claros vão prontos para usar. O resto fica escrito.' : 'Vai como texto para consultar, em qualquer sistema.'}</p>
      {v && <><h3 className="it-g">{vao.length === 1 ? 'Como chega' : 'Como chega o primeiro'}</h3><div className="it-vai"><p><b>{x.name}</b> <small>{x.subtitle}</small></p>{v.regras.length > 0 && <p>{v.regras.map((f) => `${f.label}: ${f.value}`).join(' · ')}</p>}{[...v.textos, ...v.fatos].map((t, i) => <p key={i}>{t}</p>)}</div></>}
      <p><Icone n="segredo" /> {ficam > 0 && <b>{ficam === 1 ? '1 coisa fica' : `${ficam} coisas ficam`} só aqui. </b>}O campo Segredo, as anotações e outros campos seus não vão nunca. Dos fatos, só vai o que a mesa toda sabe.</p>
      <Plugin titulo="Ainda não tem o plugin no Foundry? Copie o link aqui" />
      <footer><button className="btn" disabled={busy} onClick={onClose}>Cancelar</button><button className="btn primary" disabled={busy || !vao.length} onClick={() => void save()}><Icone n="feito" />{busy ? 'Montando…' : vao.length ? `Salvar arquivo com ${quantos('item', vao.length)}` : 'Escolha um item'}</button></footer>
    </Modal>
  )
}
