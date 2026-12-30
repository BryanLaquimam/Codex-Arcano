import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { blank, fold, freeId, pastaDoItem, playedMs, type Entity, type Kind, type Scene, type World } from '@shared/modelo'
import { emCada, semItem } from '@shared/montagem'
import { semDono } from '@shared/itens'
import { semPessoa } from '@shared/mesa'

export interface Route { view: 'inicio' | 'lista' | 'item' | 'mesa' | 'lore' | 'compendio' | 'ficha' | 'livro' | 'geradores' | 'relacoes' | 'calendario' | 'pistas' | 'entregas' | 'cena'; kind?: Kind; id?: string; page?: number; /** Pasta aberta nos mapas, nas notas ou na trilha, ou livro aberto na estante do compêndio, ou envelope aberto nos segredos */ pasta?: string; /** Nos itens: de quem são os que estão à vista. Vazio é sem dono. */ dono?: string }
export interface Store {
  world: World
  setWorld: (w: World) => void
  ents: Entity[]
  get: (id?: string) => Entity | undefined
  pjs: Entity[]
  route: Route
  go: (r: Route) => void
  open: (id: string) => void
  back?: () => void
  /** A pasta com cadeado que está aberta agora. Tranca de novo quando a pessoa sai dela. */
  livre?: string
  destrancar: (pasta: string) => void
  /** Muda na tela na hora e grava sozinho logo depois */
  change: (id: string, how: Partial<Entity> | ((e: Entity) => Partial<Entity>)) => void
  create: (kind: Kind, name: string, extra?: Partial<Entity>) => Entity
  /** Abre um item novo que só entra no mundo quando a pessoa salva */
  start: (kind: Kind, name: string, extra?: Partial<Entity>) => void
  draft?: string
  saveDraft: () => void
  /** Pergunta aberta sobre o rascunho; a tela desenha dentro do tema */
  asking?: { stay: () => void; drop: () => void; keep: () => void }
  move: (id: string, kind: Kind) => void
  remove: (id: string) => Promise<void>
  /** Muda as cenas de todas as sessões (a gaveta é do mundo: quem chama cuida dela) */
  mudarCenas: (f: (c: Scene) => Scene) => void
  addImage: (name: string, file: File) => Promise<string | undefined>
  say: (msg: string, bad?: boolean) => void
  status: 'salvo' | 'salvando' | 'erro'
  retry: () => void
  /** Espera tudo o que mudou chegar ao disco */
  flush: () => Promise<void>
}
const Ctx = createContext<Store>(null as unknown as Store)
export const useStore = () => useContext(Ctx)
export const img = (world: string, name: string) => `mundo://${world}/${encodeURIComponent(name)}`
/** Mensagem de erro do sistema sem o prefixo técnico */
/** O que o Windows e o Linux respondem quando não deixam gravar, em português */
const DISCO: [RegExp, string][] = [[/^(EPERM|EACCES|EBUSY|EROFS)\b/, 'o computador não deixou mexer no arquivo. Veja se ele está aberto em outro programa ou marcado como somente leitura'], [/^ENOSPC\b/, 'o disco está cheio'], [/^(ENOENT|EIO|ENODEV)\b/, 'não achei a pasta do mundo. Veja se ela foi movida ou se o disco foi desconectado']]
export const plain = (e: unknown) => {
  const t = String(e instanceof Error ? e.message : e).replace(/^Error invoking remote method '[^']*': (Error: )?/, '')
  return DISCO.find(([r]) => r.test(t))?.[1] ?? t
}

export function WorldStore({ world, setWorld, initial, say, children }: { world: World; setWorld: (w: World) => void; initial: Entity[]; say: Store['say']; children: ReactNode }) {
  // Se o computador desligou no meio, o relógio volta parado na última gravação
  const [ents, setEnts] = useState(() => initial.map((e) => (e.play?.since ? { ...e, play: { ...e.play, elapsedMs: playedMs(e.play, Math.max(e.play.since, e.updated)), since: undefined } } : e)))
  const live = useRef(new Map(ents.map((e) => [e.id, e])))
  const [trail, setTrail] = useState<Route[]>([{ view: 'inicio' }])
  const [status, setStatus] = useState<Store['status']>('salvo')
  const queue = useRef(new Map<string, Kind | undefined>())
  const timer = useRef<number>(0)
  const running = useRef<Promise<void>>(Promise.resolve())
  const draft = useRef<{ id: string; dirty: boolean } | null>(null)
  const [draftId, setDraftId] = useState<string>()
  // O que a pessoa ia fazer quando o rascunho perguntou
  const [asking, setAsking] = useState<(() => void) | null>(null)

  const flush = useCallback((): Promise<void> => {
    window.clearTimeout(timer.current)
    running.current = running.current.then(async () => {
      let failed = false
      for (const [id, from] of [...queue.current]) {
        const e = live.current.get(id)
        queue.current.delete(id)
        if (!e) continue
        try { await window.api.save(world.id, e, from) } catch (err) {
          failed = true
          if (!queue.current.has(id)) queue.current.set(id, from)
          say(`Não consegui salvar "${e.name}": ${plain(err)}`, true)
        }
      }
      setStatus(failed ? 'erro' : queue.current.size ? 'salvando' : 'salvo')
    })
    return running.current
  }, [world.id, say])
  const later = useCallback((id: string, from?: Kind) => {
    queue.current.set(id, queue.current.get(id) ?? from)
    setStatus('salvando')
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void flush(), 500)
  }, [flush])
  // Trocar de mundo ou fechar o app: pausa o relógio da sessão e grava o que falta antes
  const dropDraft = useCallback((keep: boolean) => {
    const d = draft.current
    if (!d) return
    draft.current = null
    setDraftId(undefined)
    if (keep) { queue.current.set(d.id, undefined); void flush() } else { live.current.delete(d.id); setEnts([...live.current.values()]); setTrail((t) => { const k = t.filter((r) => r.id !== d.id); return k.length ? k : [{ view: 'inicio' }] }) }
  }, [flush])
  /** Sair de um rascunho: vazio some sozinho; com alguma coisa escrita, pergunta */
  const guard = useCallback((act: () => void) => {
    if (draft.current?.dirty) { setAsking(() => act); return false }
    dropDraft(false)
    act()
    return true
  }, [dropDraft])
  const leave = useCallback(() => {
    for (const e of live.current.values()) if (e.play?.since) { live.current.set(e.id, { ...e, play: { ...e.play, elapsedMs: playedMs(e.play, Date.now()), since: undefined } }); queue.current.set(e.id, queue.current.get(e.id)) }
    return flush()
  }, [flush])
  useEffect(() => {
    flushNow.current = leave
    mayLeave.current = guard
    return () => { void flush(); flushNow.current = async () => {}; mayLeave.current = (act) => { act(); return true } }
  }, [flush, leave, guard])

  const put = useCallback((e: Entity) => { live.current.set(e.id, e); setEnts([...live.current.values()]) }, [])
  const change = useCallback<Store['change']>((id, how) => {
    const e = live.current.get(id)
    if (!e) return
    put({ ...e, ...(typeof how === 'function' ? how(e) : how), updated: Date.now() })
    if (draft.current?.id === id) draft.current.dirty = true
    else later(id)
  }, [put, later])
  const create = useCallback<Store['create']>((kind, name, extra) => {
    const e = { ...blank(kind, freeId(name, (id) => live.current.has(id)), name), ...extra }
    put(e)
    later(e.id)
    return e
  }, [put, later])
  const move = useCallback<Store['move']>((id, kind) => {
    const e = live.current.get(id)
    if (!e || e.kind === kind) return
    put({ ...blank(kind, id, e.name), ...e, kind, updated: Date.now() })
    if (draft.current?.id !== id) later(id, e.kind)
  }, [put, later])
  const jump = useCallback((r: Route) => { setTrail((t) => [...t.slice(-60), r]); document.querySelector('.main')?.scrollTo(0, 0) }, [])
  const go = useCallback((r: Route) => { guard(() => jump(r)) }, [guard, jump])
  const start = useCallback<Store['start']>((kind, name, extra) => {
    guard(() => {
      const e = { ...blank(kind, freeId(name, (id) => live.current.has(id)), name), ...extra }
      put(e)
      draft.current = { id: e.id, dirty: false }
      setDraftId(e.id)
      jump({ view: 'item', id: e.id })
    })
  }, [guard, jump, put])
  const saveDraft = useCallback(() => { const e = live.current.get(draft.current?.id ?? ''); dropDraft(true); if (e) say(`${e.name} foi salvo`) }, [dropDraft, say])
  const mudarCenas = useCallback<Store['mudarCenas']>((f) => { for (const e of [...live.current.values()]) { const scenes = emCada(e.scenes, f); if (scenes !== e.scenes) change(e.id, { scenes }) } }, [change])
  const mundo = useRef(world)
  mundo.current = world
  const remove = useCallback(async (id: string) => {
    if (draft.current?.id === id) return dropDraft(false)
    await flush()
    const e = live.current.get(id)
    if (!e) return
    await window.api.trash(world.id, e.kind, id)
    live.current.delete(id)
    // Quem apontava para ele deixa de apontar
    for (const o of live.current.values()) {
      const cut = (x: string[]) => x.filter((y) => y !== id)
      const next: Entity = {
        ...semDono(semPessoa(o, id), id, e.name), links: o.links.filter((l) => l.to !== id).map((l) => (l.who === 'mesa' ? l : { ...l, who: cut(l.who) })), facts: o.facts.map((f) => (f.who === 'mesa' ? f : { ...f, who: cut(f.who) })),
        ...(o.scenes ? { scenes: emCada(o.scenes, (c) => semItem(c, id)) } : {}), ...(o.pins ? { pins: o.pins.map((p) => (p.to === id ? { ...p, to: undefined } : p)) } : {}), ...(o.goals ? { goals: o.goals.map((g) => (g.pj === id || g.moved === id ? { ...g, pj: g.pj === id ? undefined : g.pj, moved: g.moved === id ? undefined : g.moved } : g)) } : {})
      }
      if (JSON.stringify(next) !== JSON.stringify(o)) { live.current.set(o.id, next); later(o.id) }
    }
    const drawer = emCada(mundo.current.drawer, (c) => semItem(c, id))
    if (drawer !== mundo.current.drawer) setWorld({ ...mundo.current, drawer })
    setEnts([...live.current.values()])
    setTrail((t) => { const k = t.filter((r) => r.id !== id); return k.length ? k : [{ view: 'inicio' }] })
  }, [flush, later, world.id, dropDraft, setWorld])
  const addImage = useCallback<Store['addImage']>(async (name, file) => {
    try { return await window.api.addImage(world.id, name, new Uint8Array(await file.arrayBuffer())) } catch (e) { say(plain(e), true); return undefined }
  }, [world.id, say])

  const [livre, destrancar] = useState<string>()
  const rota = trail[trail.length - 1]
  useEffect(() => {
    if (livre === undefined) return
    const e = rota.view === 'item' ? live.current.get(rota.id ?? '') : undefined
    if (!(rota.view === 'lista' && rota.kind === 'nota' && rota.pasta === livre) && !(e?.kind === 'nota' && fold(pastaDoItem(e)) === livre)) destrancar(undefined)
  }, [rota, livre])

  const store = useMemo<Store>(() => {
    const map = new Map(ents.map((e) => [e.id, e]))
    return {
      world, setWorld, ents, get: (id) => (id ? map.get(id) : undefined), pjs: ents.filter((e) => e.pj && e.kind === 'personagem'), route: trail[trail.length - 1], livre, destrancar, go, open: (id) => go({ view: 'item', id }),
      back: trail.length > 1 ? () => { const id = draft.current?.id; guard(() => setTrail((t) => (t.length > 1 && (!id || t[t.length - 1].id === id) ? t.slice(0, -1) : t))) } : undefined, flush: async () => { await saveWorldNow(); await flush(); if (queue.current.size) throw new Error('Ainda há mudanças que não consegui salvar') }, change, create, start, draft: draftId, saveDraft, asking: asking ? { stay: () => setAsking(null), drop: () => { setAsking(null); dropDraft(false); asking() }, keep: () => { setAsking(null); saveDraft(); asking() } } : undefined, move, remove, mudarCenas, addImage, say, status, retry: () => void flush()
    }
  }, [world, setWorld, ents, trail, livre, status, draftId, asking, dropDraft, guard, start, saveDraft, go, change, create, move, remove, mudarCenas, addImage, say, flush])
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}
/** Gravação pendente do mundo aberto (usada ao fechar a janela) */
export const flushNow = { current: async () => {} }
/** Uma janela com mudanças sem salvar segura o fechamento do aplicativo */
export const formAberto = { current: false }
/** Antes de sair do mundo ou fechar: devolve falso se ficou perguntando do rascunho */
export const mayLeave: { current: (act: () => void) => boolean } = { current: (act) => { act(); return true } }
/** O mundo em si (nome, tema, calendário...) grava meio segundo depois da última mudança */
let waiting: { w: World; bad: (e: unknown) => void } | null = null
let clock = 0
export function saveWorldNow(): Promise<void> {
  window.clearTimeout(clock)
  const p = waiting
  waiting = null
  return p ? window.api.saveWorld(p.w).then(() => { window.dispatchEvent(new Event('mundo-salvo')) }, p.bad) : Promise.resolve()
}
export function saveWorldSoon(w: World, bad: (e: unknown) => void): void {
  waiting = { w, bad }
  window.clearTimeout(clock)
  clock = window.setTimeout(() => void saveWorldNow(), 500)
}
