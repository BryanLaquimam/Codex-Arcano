import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { POUCOS, sessoesDe, sugerirAlbuns } from '@shared/albuns'
import { capaDe, eSessao, fold, pastaDoItem, pastasDe, porCadeado, sectionOf, temCadeado, type ComPasta, type Entity, type Pasta } from '@shared/modelo'
import { donoDe } from '@shared/itens'
import { useStore } from '../estado'
import { CapaDeAlbum, ConferirAlbuns, Turma } from '../pecas/Albuns'
import { CapaDeDisco, CapaDePasta, Disco, ordem } from '../pecas/Capas'
import { Icone } from '../pecas/Icone'
import { acharItens, comQuem, GradeDeItens } from '../pecas/Itens'
import { LevarMapas } from '../pecas/LevarMapas'
import { Foto } from '../pecas/Foto'
import { TrocarCapa } from '../pecas/TrocarCapa'
import { FALAS, Organizar, quantos, RenomearPasta } from '../pecas/Organizar'
import { search, useTrancadas } from '../pecas/pecas'
import { girar, voar } from '../pecas/voar'
import { brief, Card, Galeria, Linha, Lista, marcas } from './Lista'

const NINGUEM: Entity[] = []
const VER = { nota: ['pasta', 'Ver em pastas'], musica: ['disco', 'Ver em discos'], personagem: ['personagem', 'Ver em álbuns'], lugar: ['pasta', 'Ver em pastas'], faccao: ['pasta', 'Ver em pastas'] } as const
/** Notas, trilha, personagens, lugares e facções: pastas ou lista simples, como a pessoa deixou da última vez. Sem nenhuma pasta, é a lista de sempre. */
export function PastasOuLista({ kind, pasta }: { kind: keyof typeof VER; pasta?: string }) {
  const s = useStore()
  const chave = 'ver-em-lista-' + kind
  const [lista, setLista] = useState(() => localStorage.getItem(chave) === '1')
  const tem = useMemo(() => {
    const l = s.ents.filter((e) => e.kind === kind && !(kind === 'personagem' && e.pj))
    // Muita gente e nenhum álbum: a tela abre assim mesmo, para oferecer a sugestão
    return l.some(pastaDoItem) || (kind === 'personagem' && l.length >= POUCOS && sugerirAlbuns(s.ents).length > 0)
  }, [s.ents, kind])
  const [organiza, setOrganiza] = useState(false)
  const primeira = (kind === 'lugar' || kind === 'faccao') && s.ents.some((e) => e.kind === kind)
  if (!tem) return <><Lista kind={kind} troca={primeira && <button className="btn" onClick={() => setOrganiza(true)}><Icone n="pasta" />Organizar</button>} />{organiza && <Organizar kind={kind} onClose={() => setOrganiza(false)} />}</>
  const troca = <button className="btn" onClick={() => { localStorage.setItem(chave, lista ? '0' : '1'); setLista(!lista) }}><Icone n={lista ? VER[kind][0] : 'lista'} />{lista ? VER[kind][1] : 'Ver em lista'}</button>
  return lista ? <Lista kind={kind} troca={troca} /> : <Pastas kind={kind} pasta={pasta} troca={troca} />
}

/** antes: o que vem acima das pastas; acoes: botões a mais no topo */
export function Pastas({ kind, pasta, troca, antes: acima, acoes }: { kind: ComPasta; pasta?: string; troca?: ReactNode; antes?: ReactNode; acoes?: ReactNode }) {
  const s = useStore()
  const f = FALAS[kind], sec = sectionOf(kind)
  const [q, setQ] = useState('')
  const [tag, setTag] = useState('')
  const [janela, setJanela] = useState<'levar' | 'mover' | 'nome' | 'albuns' | 'capa'>()
  const tela = useRef<HTMLElement>(null)
  const grade = useRef<HTMLDivElement>(null)
  const toca = useRef<HTMLDivElement>(null)
  const voltar = useRef<HTMLButtonElement>(null)
  const origem = useRef<DOMRect>(undefined)
  const abrindo = useRef(false)
  const saindo = useRef(false)
  const pastas = useMemo(() => pastasDe(s.ents, kind), [s.ents, kind])
  const total = pastas.reduce((n, p) => n + p.itens.length, 0)
  const gente = kind === 'personagem'
  const pjs = gente ? s.pjs : NINGUEM
  const sugere = useMemo(() => (gente ? sugerirAlbuns(s.ents) : []), [s.ents, gente])
  const acha = sugere.reduce((n, g) => n + g.itens.length, 0)
  // Quem disse "Agora não" só vê a sugestão de novo se aparecer mais gente
  const chave = 'albuns-agora-nao-' + s.world.id
  const [dispensa, setDispensa] = useState(() => Number(localStorage.getItem(chave)) || 0)
  const [feito, setFeito] = useState<{ id: string; pasta: string }[]>()
  useEffect(() => { if (!feito) return; const t = window.setTimeout(() => setFeito(undefined), 12000); return () => window.clearTimeout(t) }, [feito])
  // Sem nenhuma pasta criada, os itens ficam direto na tela
  const soltos = pastas.length === 1 && !pastas[0].key
  const nada = () => {}
  const capa = (key: string) => { const n = capaDe(s.world, kind, key); return n && <Foto key={n} world={s.world.id} name={n} /> }
  const fechada = (p: Pasta, c: ReactNode, vai?: true) => {
    const x = { p, capa: c, fechando: !!vai && fechando === p.key, onOpen: vai ? (r: DOMRect) => abrir(p.key, r) : nada }
    return kind === 'musica' ? <CapaDeDisco key={p.key} {...x} /> : gente ? <CapaDeAlbum key={p.key} {...x} /> : <CapaDePasta key={p.key} kind={kind} trancada={!!vai && trancada(p.key)} {...x} />
  }
  const cadeado = (key: string) => kind === 'nota' && temCadeado(s.world, key)
  const trancada = (key: string) => cadeado(key) && s.livre !== key
  // Chegou numa pasta trancada pelo Voltar: mostra as pastas, e ela continua fechada
  const atual = soltos ? pastas[0] : pastas.find((p) => p.key === pasta && !trancada(p.key))
  const dentro = !soltos && !!atual
  const aqui = dentro ? atual.key : undefined
  const antes = useRef(aqui)
  const [fechando, setFechando] = useState<string>()

  const anima = (volta: boolean) => (!origem.current ? Promise.resolve() : kind === 'musica' ? girar(toca.current, grade.current, origem.current, volta) : voar(grade.current, origem.current, volta))
  useLayoutEffect(() => {
    const veio = antes.current
    antes.current = aqui
    if (veio === aqui) return
    // A sessão escolhida continua valendo ao entrar e sair dos discos
    setQ(''); setTag((t) => ((kind === 'musica' || gente) && eSessao(t) ? t : ''))
    saindo.current = false
    if (aqui !== undefined) { setFechando(undefined); voltar.current?.focus({ preventScroll: true }) }
    else if (veio !== undefined) setFechando(veio)
    if (abrindo.current) void anima(false)
    abrindo.current = false
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aqui])
  useEffect(() => { if (fechando !== undefined) document.querySelector<HTMLElement>(`[data-pasta="${CSS.escape(fechando)}"]`)?.focus({ preventScroll: true }) }, [fechando])

  const ir = (key?: string) => s.go({ view: 'lista', kind, ...(key === undefined ? {} : { pasta: key }) })
  const abrir = (key: string, r: DOMRect) => { origem.current = r; abrindo.current = true; if (cadeado(key)) s.destrancar(key); ir(key) }
  const fechar = async () => {
    if (saindo.current) return
    saindo.current = true
    await anima(true)
    // Se a pessoa já foi para outra tela no meio da animação, não puxa de volta
    if (saindo.current && tela.current) ir()
    saindo.current = false
  }
  const trancar = (key: string, on: boolean) => {
    if (on) s.destrancar(key)
    s.setWorld({ ...s.world, locks: porCadeado(s.world.locks, key, on) })
    s.say(on ? 'Cadeado colocado. Ao sair, a pasta tranca sozinha' : 'Cadeado tirado')
  }

  const tags = useMemo(() => {
    const m = new Map<string, number>()
    if (atual) for (const e of atual.itens) for (const t of marcas(e)) { if (fold(t) !== atual.key) m.set(t, (m.get(t) ?? 0) + 1) }
    // Fora dos discos e dos álbuns só a sessão filtra: as outras etiquetas já são as capas
    if (!atual && (kind === 'musica' || gente)) return sessoesDe(pastas.flatMap((p) => p.itens))
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([t]) => t)
  }, [atual, pastas, kind, gente])
  const filtro = tags.includes(tag) ? tag : ''
  const capas = useMemo(() => (!filtro ? pastas : pastas.map((p) => ({ ...p, itens: p.itens.filter((e) => e.tags.includes(filtro)) })).filter((p) => p.itens.length)), [pastas, filtro])
  const procura = q.trim()
  const [achados, aviso] = useTrancadas(useMemo(() => (!procura ? [] : kind === 'item' ? acharItens(pastas.flatMap((p) => p.itens), procura, s.get) : search([...pjs, ...pastas.flatMap((p) => p.itens)], procura)), [pastas, pjs, procura, kind, s.get]))
  const daqui = useMemo(() => (atual?.itens ?? []).filter((e) => !filtro || marcas(e).includes(filtro)).sort(ordem), [atual, filtro])
  const mostra = procura ? achados : daqui
  const guardar = (l: { id: string; pasta: string }[]) => { for (const x of l) s.change(x.id, { pasta: x.pasta }); setJanela(undefined); setFeito(l) }
  // Só volta quem ainda está onde a sugestão pôs
  const desfazer = () => { for (const x of feito ?? []) if (s.get(x.id)?.pasta === x.pasta) s.change(x.id, { pasta: undefined }); setFeito(undefined) }
  const linhas = () => <div className="linhas" ref={grade}>{mostra.map((e) => <Linha key={e.id} e={e} onde={procura ? pastaDoItem(e) || f.sem : brief(e) || e.tags.filter((t) => fold(t) !== atual?.key).join(', ')} />)}</div>

  return (
    <section className={'lista empastas p-' + kind} ref={tela}>
      <header className="topo">
        {dentro ? <div className="ondeestou"><button ref={voltar} className="btn small" onClick={() => void fechar()}><Icone n="voltar" />{sec.label}</button><h1>{atual.nome}</h1><small className="mute">{quantos(kind, atual.itens.length)}</small>{atual.key && <button className="btn small" onClick={() => setJanela('nome')}><Icone n="nota" />Renomear</button>}{atual.key && <button className="btn small" onClick={() => setJanela('capa')}><Icone n="mapa" />Trocar capa</button>}{kind === 'nota' && atual.key && <button className="btn small" onClick={() => trancar(atual.key, !cadeado(atual.key))}><Icone n="segredo" />{cadeado(atual.key) ? 'Tirar cadeado' : 'Colocar cadeado'}</button>}</div> : <h1>{sec.label}</h1>}
        {total + pjs.length > 0 && <input className="input" type="search" placeholder={f.procurar} aria-label="Procurar" value={q} onChange={(e) => setQ(e.target.value)} />}
        {!dentro && troca}
        {total > 0 && <button className="btn" onClick={() => setJanela('mover')}><Icone n="pasta" />Organizar</button>}
        {kind === 'mapa' && total > 0 && !dentro && <button className="btn" onClick={() => setJanela('levar')}><Icone n="tocha" />Levar para o Foundry</button>}
        {acoes}
        <button className="btn primary" onClick={() => s.start(kind, sec.add, dentro && atual.key ? { pasta: atual.nome } : {})}><Icone n="mais" />{sec.add}</button>
      </header>
      {dentro && !procura && cadeado(atual.key) && <p className="trancadas mute"><Icone n="segredo" />Esta pasta tem cadeado: ela só abre no segundo clique. É para ninguém ver sem querer, não é uma senha.</p>}
      {procura && aviso}
      {!dentro && !procura && acima}
      {gente && !dentro && !procura && <>
        {pjs.length > 0 && <Turma l={pjs} resumo={brief} />}
        {total > 0 && <h2 className="a-titulo">{soltos ? 'Outros personagens' : 'Álbuns'}</h2>}
        {acha > dispensa && <div className="a-dica"><p><b>{quantos(kind, pastas.find((p) => !p.key)?.itens.length ?? 0)} sem álbum.</b> Achei um lugar para {acha}, pelas ligações que você já fez.</p><button className="btn" onClick={() => { localStorage.setItem(chave, String(acha)); setDispensa(acha) }}>Agora não</button><button className="btn" onClick={() => setJanela('albuns')}>Conferir sugestão</button></div>}
      </>}
      {!procura && tags.length > 0 && <div className="filtros"><button aria-pressed={!filtro} onClick={() => setTag('')}>Tudo</button>{tags.map((t) => <button key={t} aria-pressed={filtro === t} onClick={() => setTag(t)}>{t}</button>)}</div>}
      {!total && !(procura && pjs.length) ? !pjs.length && <div className="zero"><p>Nada em {sec.label} ainda.</p></div>
        : !procura && !atual ? <div className={kind === 'musica' ? 'discos' : gente ? 'albuns' : 'pastas'}>{(kind === 'musica' || gente ? capas : pastas).map((p) => fechada(p, capa(p.key), true))}</div>
        : !mostra.length ? !aviso && <p className="mute">Nada encontrado. Tente outra palavra.</p>
        : kind === 'mapa' ? <div className="palco k-mapa"><div className="grade" ref={grade}>{mostra.map((e) => <Card key={e.id} e={e} onde={procura && !soltos ? pastaDoItem(e) || f.sem : undefined} />)}</div></div>
        : kind === 'item' ? <GradeDeItens key={procura + '/' + filtro} l={mostra} grade={grade} onde={(e) => comQuem(donoDe(e.com, s.get))} />
        : gente || kind === 'lugar' || kind === 'faccao' ? <Galeria kind={kind} l={mostra} grade={grade} onde={procura ? (e) => (e.pj ? 'De um jogador' : pastaDoItem(e) || f.sem) : undefined} />
        : kind === 'musica' && atual && !procura ? <div className="tocando"><div className="toca" ref={toca} aria-hidden><Disco p={atual} capa={capa(atual.key)} /></div>{linhas()}</div>
        : linhas()}
      {janela === 'albuns' && <ConferirAlbuns grupos={sugere} soltos={pastas.find((p) => !p.key)?.itens.length ?? 0} onClose={() => setJanela(undefined)} onDone={guardar} />}
      {feito && <div className="desfaz" role="status"><span>{quantos(kind, feito.length)} em álbuns</span><button className="btn small" onClick={desfazer}><Icone n="refazer" />Desfazer</button><button className="x" aria-label="Fechar aviso" onClick={() => setFeito(undefined)}><Icone n="fechar" /></button></div>}
      {janela === 'levar' && <LevarMapas onClose={() => setJanela(undefined)} />}
      {janela === 'mover' && <Organizar kind={kind} de={dentro ? atual.key : undefined} onClose={() => setJanela(undefined)} />}
      {janela === 'capa' && atual && <TrocarCapa kind={kind} p={atual} amostra={(c) => fechada(atual, c)} onClose={() => setJanela(undefined)} />}
      {janela === 'nome' && atual && <RenomearPasta kind={kind} p={atual} onClose={() => setJanela(undefined)} onDone={(key) => { setJanela(undefined); if (key !== atual.key) ir(key) }} />}
    </section>
  )
}
