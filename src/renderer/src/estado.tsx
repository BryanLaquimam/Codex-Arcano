import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { blank, freeId, playedMs, type Entity, type Kind, type World } from '@shared/modelo'

export interface Route { view: 'inicio' | 'lista' | 'item' | 'mesa' | 'lore'; kind?: Kind; id?: string }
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
  /** Muda na tela na hora e grava sozinho logo depois */
  change: (id: string, how: Partial<Entity> | ((e: Entity) => Partial<Entity>)) => void
  create: (kind: Kind, name: string, extra?: Partial<Entity>) => Entity
  move: (id: string, kind: Kind) => void
  remove: (id: string) => Promise<void>
  addImage: (name: string, file: File) => Promise<string | undefined>
  say: (msg: string, bad?: boolean) => void
  status: 'salvo' | 'salvando' | 'erro'
  retry: () => void
}
const Ctx = createContext<Store>(null as unknown as Store)
export const useStore = () => useContext(Ctx)
export const img = (world: string, name: string) => `mundo://${world}/${encodeURIComponent(name)}`
/** Mensagem de erro do sistema sem o prefixo técnico */
export const plain = (e: unknown) => String(e instanceof Error ? e.message : e).replace(/^Error invoking remote method '[^']*': (Error: )?/, '')

export function WorldStore({ world, setWorld, initial, say, children }: { world: World; setWorld: (w: World) => void; initial: Entity[]; say: Store['say']; children: ReactNode }) {
  // Se o computador desligou no meio, o relógio volta parado na última gravação
  const [ents, setEnts] = useState(() => initial.map((e) => (e.play?.since ? { ...e, play: { ...e.play, elapsedMs: playedMs(e.play, Math.max(e.play.since, e.updated)), since: undefined } } : e)))
  const live = useRef(new Map(ents.map((e) => [e.id, e])))
  const [trail, setTrail] = useState<Route[]>([{ view: 'inicio' }])
  const [status, setStatus] = useState<Store['status']>('salvo')
  const queue = useRef(new Map<string, Kind | undefined>())
  const timer = useRef<number>(0)
  const running = useRef<Promise<void>>(Promise.resolve())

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
  const leave = useCallback(() => {
    for (const e of live.current.values()) if (e.play?.since) { live.current.set(e.id, { ...e, play: { ...e.play, elapsedMs: playedMs(e.play, Date.now()), since: undefined } }); queue.current.set(e.id, queue.current.get(e.id)) }
    return flush()
  }, [flush])
  useEffect(() => { flushNow.current = leave; return () => { void flush(); flushNow.current = async () => {} } }, [flush, leave])

  const put = useCallback((e: Entity) => { live.current.set(e.id, e); setEnts([...live.current.values()]) }, [])
  const change = useCallback<Store['change']>((id, how) => {
    const e = live.current.get(id)
    if (!e) return
    put({ ...e, ...(typeof how === 'function' ? how(e) : how), updated: Date.now() })
    later(id)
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
    later(id, e.kind)
  }, [put, later])
  const go = useCallback((r: Route) => { setTrail((t) => [...t.slice(-60), r]); document.querySelector('.main')?.scrollTo(0, 0) }, [])
  const remove = useCallback(async (id: string) => {
    await flush()
    const e = live.current.get(id)
    if (!e) return
    await window.api.trash(world.id, e.kind, id)
    live.current.delete(id)
    // Quem apontava para ele deixa de apontar
    for (const o of live.current.values()) {
      const cut = (x: string[]) => x.filter((y) => y !== id)
      const next: Entity = {
        ...o, links: o.links.filter((l) => l.to !== id).map((l) => (l.who === 'mesa' ? l : { ...l, who: cut(l.who) })), facts: o.facts.map((f) => (f.who === 'mesa' ? f : { ...f, who: cut(f.who) })),
        ...(o.scenes ? { scenes: o.scenes.map((s) => ({ ...s, cast: cut(s.cast), music: cut(s.music) })) } : {}), ...(o.pins ? { pins: o.pins.map((p) => (p.to === id ? { ...p, to: undefined } : p)) } : {}), ...(o.goals ? { goals: o.goals.map((g) => (g.pj === id ? { ...g, pj: undefined } : g)) } : {})
      }
      if (JSON.stringify(next) !== JSON.stringify(o)) { live.current.set(o.id, next); later(o.id) }
    }
    setEnts([...live.current.values()])
    setTrail((t) => { const k = t.filter((r) => r.id !== id); return k.length ? k : [{ view: 'inicio' }] })
  }, [flush, later, world.id])
  const addImage = useCallback<Store['addImage']>(async (name, file) => {
    try { return await window.api.addImage(world.id, name, new Uint8Array(await file.arrayBuffer())) } catch (e) { say(plain(e), true); return undefined }
  }, [world.id, say])

  const store = useMemo<Store>(() => {
    const map = new Map(ents.map((e) => [e.id, e]))
    return {
      world, setWorld, ents, get: (id) => (id ? map.get(id) : undefined), pjs: ents.filter((e) => e.pj && e.kind === 'personagem'), route: trail[trail.length - 1], go, open: (id) => go({ view: 'item', id }),
      back: trail.length > 1 ? () => setTrail((t) => t.slice(0, -1)) : undefined, change, create, move, remove, addImage, say, status, retry: () => void flush()
    }
  }, [world, setWorld, ents, trail, status, go, change, create, move, remove, addImage, say, flush])
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}
/** Gravação pendente do mundo aberto (usada ao fechar a janela) */
export const flushNow = { current: async () => {} }
