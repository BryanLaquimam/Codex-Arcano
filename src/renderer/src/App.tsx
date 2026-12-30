import { useCallback, useEffect, useMemo, useState } from 'react'
import { isKind, sectionOf, type Entity, type Kind, type World } from '@shared/modelo'
import { acharFichas } from '@shared/compendio'
import { CompStore, useComp } from './acervo'
import { Compendio, PaginaFicha } from './telas/Compendio'
import { Itens } from './telas/Itens'
import { Geradores } from './telas/Geradores'
import { Quadro } from './telas/Quadro'
import { JanelaConexao, useAtende } from './pecas/Conexao'
import { Cena } from './telas/Cena'
import { Calendar } from './telas/Tempo'
import { Entregas } from './telas/Entregas'
import { Pistas } from './telas/Pistas'
import { SalvarMundo } from './pecas/Levar'
import { TrazerPasta } from './pecas/Pasta'
import { Anotar } from './pecas/Anotar'
import { TelaDosJogadores } from './mostrar'
import { Livro } from './telas/Livro'
import { flushNow, formAberto, img, mayLeave, plain, saveWorldNow, saveWorldSoon, useStore, WorldStore } from './estado'
import { Area, Face, ImageDrop, Modal, search, useTrancadas } from './pecas/pecas'
import { Icone } from './pecas/Icone'
import type { Nome } from './icones'
import { Janela, Salvo } from './pecas/Janela'
import { BotaoDoMenu, useMenu } from './pecas/Menu'
import { useVoltarPeloMouse } from './pecas/voltar'
import { useVivo, Vivo } from './pecas/Vivo'
import { Mundos, remember, ThemePick } from './telas/Mundos'
import { colorVars } from './temas/cor'
import { Card, Lista } from './telas/Lista'
import { Pastas, PastasOuLista } from './telas/Pastas'
import { Item } from './telas/Item'
import { Mesa } from './telas/Mesa'
import { Lore } from './telas/Lore'
import { themeOf } from './temas'
import { TamanhoDaLetra, useLetra } from './pecas/Letra'

export function App() {
  useLetra()
  const [worlds, setWorlds] = useState<World[] | null>(null)
  const [cur, setCur] = useState<{ world: World; ents: Entity[]; vez: number } | null>(null)
  const [toasts, setToasts] = useState<{ id: number; msg: string; bad?: boolean }[]>([])
  const say = useCallback((msg: string, bad?: boolean) => { const id = Math.random(); setToasts((t) => [...t.slice(-3), { id, msg, bad }]); window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), bad ? 7000 : 2500) }, [])
  const reload = useCallback(async () => { try { const r = await window.api.worlds(); setWorlds(r.worlds); r.problems.forEach((p) => say(p, true)) } catch (e) { setWorlds([]); say(plain(e), true) } }, [say])
  useEffect(() => { void reload(); window.api.onClosing(() => new Promise((done) => { if (formAberto.current) { say('Salve ou cancele a ficha aberta antes de fechar.', true); done(false) } else if (!mayLeave.current(() => { void flushNow.current().then(() => saveWorldNow()).then(() => window.api.close()) })) done(false) })) }, [reload, say])
  const open = async (w: World) => { try { const r = await window.api.openWorld(w.id); r.problems.forEach((p) => say(p, true)); remember(w); setCur({ world: w, ents: r.entities, vez: Date.now() }) } catch (e) { say(plain(e), true) } }
  const setWorld = useCallback((w: World) => { setCur((c) => (c ? { ...c, world: w } : c)); saveWorldSoon(w, (e) => say(`Não consegui salvar o mundo: ${plain(e)}`, true)) }, [say])
  return (
    <>
      {cur ? <WorldStore key={cur.world.id + cur.vez} world={cur.world} setWorld={setWorld} initial={cur.ents} say={say}><CompStore><Shell onReload={(w) => void open(w)} onLeave={async () => { mayLeave.current(() => { void flushNow.current().then(() => saveWorldNow()).then(reload).then(() => setCur(null)) }) }} /></CompStore></WorldStore> : worlds && <Mundos worlds={worlds} reload={reload} onOpen={(w) => void open(w)} say={say} />}
      <div className="toasts" role="status">{toasts.map((t) => <div key={t.id} className={t.bad ? 'bad' : ''}>{t.msg}</div>)}</div>
    </>
  )
}

function Rascunho({ name, stay, drop, keep }: { name: string; stay: () => void; drop: () => void; keep: () => void }) {
  return <Modal title={`Salvar ${name}?`} onClose={stay}><p>Você ainda não salvou. Se sair sem salvar, o que escreveu aqui se perde.</p><footer><button className="btn" onClick={stay}>Continuar editando</button><button className="btn perigo" onClick={drop}><Icone n="excluir" />Não salvar</button><button className="btn primary" autoFocus onClick={keep}><Icone n="feito" />Salvar</button></footer></Modal>
}
type Tela = 'relacoes' | 'lore' | 'pistas' | 'calendario' | 'entregas' | 'compendio' | 'geradores'
const TELAS: Record<Tela, { label: string; icon: Nome }> = { relacoes: { label: 'Relações', icon: 'alianca' }, lore: { label: 'Mapa da lore', icon: 'lore' }, pistas: { label: 'Pistas', icon: 'duvida' }, calendario: { label: 'Calendário', icon: 'calendario' }, entregas: { label: 'Cartas', icon: 'pergaminho' }, compendio: { label: 'Compêndio', icon: 'compendio' }, geradores: { label: 'Geradores', icon: 'brilho' } }
type Secao = Kind | Tela
const FAVORITOS = 'menu-favoritos'
const lerFavoritos = (): Secao[] => { try { const l: unknown = JSON.parse(localStorage.getItem(FAVORITOS) ?? '[]'); return Array.isArray(l) ? l.filter((x): x is Secao => isKind(x) || (typeof x === 'string' && Object.hasOwn(TELAS, x))) : [] } catch { return [] } }
/** O menu mostra um grupo aberto por vez, para não encher a tela */
const MENU: { id: string; label: string; icon: Nome; items: Secao[] }[] = [
  { id: 'mundo', label: 'Mundo', icon: 'mundo', items: ['personagem', 'lugar', 'faccao', 'item', 'mapa'] },
  { id: 'trama', label: 'Trama', icon: 'fio', items: ['historia', 'relacoes', 'lore', 'pistas', 'calendario'] },
  { id: 'mesa', label: 'Mesa', icon: 'espadas', items: ['sessao', 'nota', 'entregas', 'musica'] },
  { id: 'consulta', label: 'Consulta', icon: 'procurar', items: ['compendio', 'geradores'] }
]
function Shell({ onLeave, onReload }: { onLeave: () => Promise<void>; onReload: (w: World) => void }) {
  const s = useStore()
  const { route: r, world } = s
  const [find, setFind] = useState(false)
  const [note, setNote] = useState(false)
  const [tv, setTv] = useState(false)
  const [pack, setPack] = useState(false)
  const [folder, setFolder] = useState(false)
  const [look, setLook] = useState(false)
  const [alive, setAlive] = useVivo()
  const menu = useMenu()
  useVoltarPeloMouse(s.back)
  const [liga, setLiga] = useState(false)
  useAtende()
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.ctrlKey && e.key.toLowerCase() === 'k') { e.preventDefault(); setFind(true) } if (e.ctrlKey && e.key.toLowerCase() === 'j') { e.preventDefault(); if (!document.querySelector('dialog[open]')) setNote(true) } if (e.ctrlKey && e.key.toLowerCase() === 's') { e.preventDefault(); if (s.draft) s.saveDraft() } if (e.altKey && e.key === 'ArrowLeft') s.back?.() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [s])
  const e = s.get(r.id)
  const kind = r.view === 'lista' ? r.kind : r.view === 'item' ? e?.kind : r.view === 'mesa' ? 'sessao' : undefined
  const count = useMemo(() => { const m: Record<string, number> = {}; s.ents.forEach((x) => (m[x.kind] = (m[x.kind] ?? 0) + 1)); return m }, [s.ents])
  const at = kind ?? (r.view === 'ficha' || r.view === 'livro' ? 'compendio' : r.view === 'cena' ? 'mapa' : r.view)
  const here = MENU.find((g) => (g.items as string[]).includes(at))?.id
  const [open, setOpen] = useState(here ?? '')
  const [favs, setFavs] = useState(lerFavoritos)
  const fixar = (x: Secao) => { const l = favs.includes(x) ? favs.filter((y) => y !== x) : [...favs, x]; localStorage.setItem(FAVORITOS, JSON.stringify(l)); setFavs(l) }
  const item = (x: Secao, on: boolean) => {
    const [label, icon] = isKind(x) ? [sectionOf(x).label, sectionOf(x).icon] : [TELAS[x].label, TELAS[x].icon]
    const fav = favs.includes(x)
    return <div className="linhamenu" key={x}>{nav(label, icon, on, () => s.go(isKind(x) ? { view: 'lista', kind: x } : { view: x }), isKind(x) ? count[x] ?? 0 : undefined)}<button className="fixar" aria-pressed={fav} aria-label={fav ? `Tirar ${label} dos favoritos` : `Deixar ${label} sempre no menu`} title={fav ? 'Tirar dos favoritos' : 'Deixar sempre no menu'} onClick={() => fixar(x)}><Icone n="estrela" /></button></div>
  }
  // Chegou numa seção por outro caminho (busca, ligação, Voltar): o grupo dela abre junto
  const fixo = favs.some((x) => x === at)
  useEffect(() => { if (here && !fixo) setOpen(here) }, [here, at, fixo])
  const cover = world.cover ? `url("${img(world.id, world.cover)}")` : 'none'
  const nav = (label: string, icon: Nome, on: boolean, act: () => void, n?: number) => <button key={label} aria-current={on ? 'page' : undefined} onClick={act}><span className="ico" aria-hidden><Icone n={icon} /></span><span className="txt">{label}</span><i aria-hidden /><small>{n ?? ''}</small></button>
  return (
    <Janela theme={themeOf(world.theme)} style={colorVars(world.color)} tools={<><BotaoDoMenu {...menu} />{s.draft && s.draft === r.id ? <span className="rascunho"><span>Ainda não salvo</span><button className="btn small" onClick={() => void s.remove(s.draft!)}><Icone n="fechar" />Descartar</button><button className="btn small primary" onClick={s.saveDraft}><Icone n="feito" />Salvar</button></span> : s.status === 'erro' ? <span className="rascunho"><button className="btn small danger" onClick={s.retry}>Não salvou. Tentar de novo</button></span> : null}</>}>
    <div className={`app v-${r.view}${world.cover ? '' : ' semfoto'}${alive ? '' : ' parado'}${menu.oculto ? ' semmenu' : ''}`} data-theme={themeOf(world.theme)} style={{ ...colorVars(world.color), '--capa': cover } as React.CSSProperties}>
      <aside className="nav" id="menu-lateral">
        <button className="marca" onClick={() => s.go({ view: 'inicio' })}>{world.name}</button>
        <nav aria-label="Seções">
          {nav('Início', 'inicio', r.view === 'inicio', () => s.go({ view: 'inicio' }))}
          {favs.map((x) => item(x, at === x))}
          {MENU.map((g) => (
            <div className="grupo" key={g.id} data-aberto={open === g.id || undefined}>
              <button aria-expanded={open === g.id} data-aqui={here === g.id || undefined} onClick={() => setOpen(open === g.id ? '' : g.id)}><span className="ico" aria-hidden><Icone n={g.icon} /></span><span className="txt">{g.label}</span><i aria-hidden /><b aria-hidden /></button>
              <div>{g.items.map((x) => item(x, at === x && !favs.includes(x)))}</div>
            </div>
          ))}
        </nav>
        <div className="pe"><button title="Anotar" onClick={() => setNote(true)}><span><Icone n="nota" /><em>Anotar</em></span> <kbd>Ctrl J</kbd></button><button title="Tela dos jogadores" onClick={() => setTv(true)}><span><Icone n="jogadores" /><em>Tela dos jogadores</em></span></button><button title="Procurar" onClick={() => setFind(true)}><span><Icone n="procurar" /><em>Procurar</em></span> <kbd>Ctrl K</kbd></button><button title="Conexão com o Foundry" onClick={() => setLiga(true)}><span><Icone n="conexao" /><em>Conexão com o Foundry</em></span></button><button title="Aparência" onClick={() => setLook(true)}><span><Icone n="aparencia" /><em>Aparência</em></span></button><button title="Trocar de mundo" onClick={() => void onLeave()}><span><Icone n="mundo" /><em>Trocar de mundo</em></span></button></div>
      </aside>
      <Vivo on={alive} />
      <main className="main">
        <div className="folhas" key={r.view + (r.kind ?? '') + (r.id ?? '')}>
          {r.view === 'inicio' && <Inicio />}{r.view === 'lista' && r.kind && (r.kind === 'mapa' ? <Pastas kind="mapa" pasta={r.pasta} /> : r.kind === 'item' ? <Itens pasta={r.pasta} dono={r.dono} /> : r.kind === 'nota' || r.kind === 'musica' || r.kind === 'personagem' ? <PastasOuLista key={r.kind} kind={r.kind} pasta={r.pasta} /> : <Lista kind={r.kind} />)}{r.view === 'lore' && <Lore />}{r.view === 'compendio' && <Compendio onde={r.pasta} />}{r.view === 'relacoes' && <Quadro />}{r.view === 'calendario' && <Calendar />}{r.view === 'pistas' && <Pistas onde={r.pasta} />}{r.view === 'entregas' && <Entregas />}{r.view === 'cena' && r.id && <Cena key={r.id} id={r.id} />}{r.view === 'geradores' && <Geradores />}{r.view === 'ficha' && r.id && <PaginaFicha id={r.id} />}{r.view === 'livro' && r.id && <Livro id={r.id} page={r.page} />}
          {r.view === 'item' && (e ? <Item e={e} /> : <p className="mute">Isso não existe mais.</p>)}{r.view === 'mesa' && e && <Mesa e={e} />}
        </div>
      </main>
      <Salvo status={s.status} />
      {s.asking && <Rascunho name={s.get(s.draft ?? '')?.name ?? ''} {...s.asking} />}
      {note && <Anotar onClose={() => setNote(false)} />}
      {folder && <TrazerPasta here={world} worlds={[]} say={s.say} onClose={() => setFolder(false)} onDone={onReload} />}
      {pack && <SalvarMundo onClose={() => setPack(false)} />}
      {tv && <TelaDosJogadores onClose={() => setTv(false)} />}
      {find && <Busca onClose={() => setFind(false)} />}
      {liga && <JanelaConexao onClose={() => setLiga(false)} />}
      {look && <Modal title="Aparência do mundo" wide onClose={() => setLook(false)}><div className="chips"><button className="btn" onClick={() => { setLook(false); setPack(true) }}><Icone n="feito" />Levar o mundo</button><button className="btn" onClick={() => { setLook(false); mayLeave.current(() => { void s.flush().then(() => setFolder(true)).catch((e) => s.say(plain(e), true)) }) }}><Icone n="pasta" />Trazer uma pasta</button></div><ThemePick value={themeOf(world.theme)} onChange={(theme) => s.setWorld({ ...world, theme })} /><div className="duo"><label>Nome do mundo<input className="input" defaultValue={world.name} onBlur={(x) => x.target.value.trim() && s.setWorld({ ...world, name: x.target.value.trim() })} /></label><label>Sistema de regras<input className="input" defaultValue={world.system} onBlur={(x) => s.setWorld({ ...world, system: x.target.value })} /></label></div><div className="duo"><label>Cor do mundo<input className="input cor" type="color" value={world.color} onChange={(x) => s.setWorld({ ...world, color: x.target.value })} /></label><div><span className="rotulo">Capa</span><ImageDrop name="capa" className="btn" onImage={(c) => s.setWorld({ ...world, cover: c })}>Trocar capa</ImageDrop></div></div><label className="check"><input type="checkbox" checked={alive} onChange={(x) => setAlive(x.target.checked)} /> Fundo animado neste computador</label><TamanhoDaLetra /></Modal>}
    </div>
    </Janela>
  )
}
function Busca({ onClose }: { onClose: () => void }) {
  const s = useStore()
  const [q, setQ] = useState('')
  const [todos, aviso] = useTrancadas(useMemo(() => (q.trim() ? search(s.ents, q) : []), [q, s.ents]))
  const found = todos.slice(0, 40)
  const c = useComp()
  useEffect(() => c.load(), [c])
  const fichas = useMemo(() => (q.trim().length > 1 ? acharFichas(c.fichas, q).slice(0, 25) : []), [q, c.fichas])
  const go = (e: Entity) => { onClose(); s.open(e.id) }
  return <Modal title="Procurar no mundo" onClose={onClose}><input className="input" autoFocus placeholder="Nome ou qualquer palavra" aria-label="Procurar" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && found[0] && go(found[0])} /><div className="opts">{aviso}{found.map((e) => <button key={e.id} onClick={() => go(e)}><Face e={e} /><span>{e.name}<small>{sectionOf(e.kind).one}</small></span></button>)}{fichas.map((f) => <button key={f.cat + '/' + f.id} onClick={() => { onClose(); s.go({ view: 'ficha', id: f.cat + '/' + f.id }) }}><span className="face vazio" aria-hidden><Icone n="compendio" /></span><span>{f.name}<small>{c.acervo.cats.find((x) => x.id === f.cat)?.one} · {f.source}</small></span></button>)}{q.trim() && !found.length && !fichas.length && !aviso && <p className="mute">Nada encontrado.</p>}</div></Modal>
}
function Inicio() {
  const s = useStore()
  const w = s.world
  const sess = s.ents.filter((e) => e.kind === 'sessao').sort((a, b) => (b.number ?? 0) - (a.number ?? 0))
  const next = sess.filter((e) => !e.done).at(-1)
  const recent = s.ents.filter((e) => ['personagem', 'lugar', 'faccao', 'item', 'historia'].includes(e.kind) && !e.pj).sort((a, b) => Number(!!b.image) - Number(!!a.image) || b.updated - a.updated).slice(0, 8)
  const newSession = () => { const n = (sess[0]?.number ?? 0) + 1; s.start('sessao', `Sessão ${n}`, { number: n }) }
  return (
    <section className="inicio">
      <div className="capa"><h1>{w.name}</h1><Area label="O mundo em uma frase" hint="O mundo em uma frase" value={w.tagline} onChange={(tagline) => s.setWorld({ ...w, tagline: tagline.slice(0, 500) })} /><div className="chips">{next ? <button className="btn primary big" onClick={() => s.open(next.id)}><Icone n="sessao" />Preparar {next.name}</button> : <button className="btn primary big" onClick={newSession}><Icone n="sessao" />Preparar a próxima sessão</button>}<button className="btn big" onClick={() => s.go({ view: 'lore' })}><Icone n="lore" />Ver o mapa da lore</button></div></div>
      {s.pjs.length > 0 && <><h2>Quem joga</h2><div className="grade pjs">{s.pjs.map((e) => <Card key={e.id} e={e} />)}</div></>}
      {recent.length > 0 ? <><h2>Do mundo</h2><div className="grade">{recent.map((e) => <Card key={e.id} e={e} />)}</div></> : <div className="zero"><h2>Por onde começar?</h2><p>Crie alguém ou algum lugar. O resto se liga a partir daí.</p><div className="chips"><button className="btn primary" onClick={() => s.start('personagem', 'Novo personagem')}><Icone n="personagem" />Novo personagem</button><button className="btn" onClick={() => s.start('lugar', 'Novo lugar')}><Icone n="lugar" />Novo lugar</button></div></div>}
    </section>
  )
}
