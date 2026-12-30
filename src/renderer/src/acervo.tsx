import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Acervo, Categoria, Ficha, Livro } from '@shared/compendio'
import { plain, useStore } from './estado'

export interface Filtro { q: string; cat: string; by: Record<string, string>; n: number }
/** O que a tela lembra de cada lugar do compêndio: além do filtro, a rolagem, o que foi clicado e a altura em que estava */
export interface Lugar extends Filtro { top: number; foco?: string; dy?: number }
interface Comp {
  ready: boolean
  acervo: Acervo
  fichas: Ficha[]
  /** Lê do disco na primeira vez que alguém precisa */
  load: () => void
  reload: () => Promise<void>
  find: (ref: string) => Ficha | undefined
  save: (f: Ficha, from?: string) => Promise<Ficha | undefined>
  drop: (l: Ficha[]) => Promise<void>
  setCats: (c: Categoria[]) => Promise<boolean>
  setBook: (b: Livro) => void
  lugares: { current: Map<string, Lugar> }
  /** Categoria aberta na tela, para a ficha nova já nascer nela */
  catAtual: { current: string }
}
const Ctx = createContext<Comp>(null as unknown as Comp)
export const useComp = () => useContext(Ctx)
export const PAGINA = 200
export const semFiltro = (): Lugar => ({ q: '', cat: '', by: {}, n: PAGINA, top: 0 })
const VAZIO: Acervo = { cats: [], books: [], credits: [] }

export function CompStore({ children }: { children: ReactNode }) {
  const { world, say } = useStore()
  const [state, set] = useState<{ ready: boolean; acervo: Acervo; fichas: Ficha[] }>({ ready: false, acervo: VAZIO, fichas: [] })
  const asked = useRef(false)
  const lugares = useRef(new Map<string, Lugar>())
  const catAtual = useRef('')
  const reload = useCallback(async () => {
    try {
      const r = await window.api.openCompendium(world.id)
      set({ ready: true, acervo: r.acervo, fichas: r.fichas })
      r.problems.forEach((p) => say(p, true))
    } catch (e) { asked.current = false; say(`Não consegui abrir o compêndio: ${plain(e)}`, true) }
  }, [world.id, say])
  const load = useCallback(() => { if (!asked.current) { asked.current = true; void reload() } }, [reload])
  const byRef = useMemo(() => new Map(state.fichas.map((f) => [f.cat + '/' + f.id, f])), [state.fichas])
  const save = useCallback(async (f: Ficha, from?: string) => {
    try {
      const n = await window.api.saveFicha(world.id, f, from)
      set((x) => ({ ...x, fichas: [...x.fichas.filter((y) => !(y.id === f.id && y.cat === (from ?? f.cat))), n] }))
      return n
    } catch (e) { say(`Não consegui salvar a ficha: ${plain(e)}`, true) }
  }, [world.id, say])
  const drop = useCallback(async (l: Ficha[]) => {
    try {
      for (const c of new Set(l.map((f) => f.cat))) await window.api.dropFichas(world.id, c, l.filter((f) => f.cat === c).map((f) => f.id))
      const gone = new Set(l.map((f) => f.cat + '/' + f.id))
      set((x) => ({ ...x, fichas: x.fichas.filter((f) => !gone.has(f.cat + '/' + f.id)) }))
    } catch (e) { say(plain(e), true) }
  }, [world.id, say])
  const setCats = useCallback(async (cats: Categoria[]) => {
    try { await window.api.setCats(world.id, cats); set((x) => ({ ...x, acervo: { ...x.acervo, cats } })); return true } catch (e) { say(plain(e), true); return false }
  }, [world.id, say])
  const setBook = useCallback((b: Livro) => {
    set((x) => ({ ...x, acervo: { ...x.acervo, books: x.acervo.books.map((y) => (y.id === b.id ? b : y)) } }))
    void window.api.setBook(world.id, b).catch((e) => say(plain(e), true))
  }, [world.id, say])
  const value = useMemo<Comp>(() => ({ ...state, load, reload, find: (r) => byRef.get(r), save, drop, setCats, setBook, lugares, catAtual }), [state, load, reload, byRef, save, drop, setCats, setBook])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
