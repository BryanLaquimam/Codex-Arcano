import { useEffect, useState } from 'react'
import type { Mostra } from '@shared/mostrar'
import { themeOf } from './temas'
import { plain, useStore } from './estado'
import { Icone } from './pecas/Icone'
import { Modal } from './pecas/pecas'

type Sem<T> = T extends unknown ? Omit<T, 'theme' | 'color' | 'world'> : never
export type Pedido = Sem<Mostra>
let aberta = false
const ouvem = new Set<() => void>()
window.api.onPlayers((on) => { aberta = on; ouvem.forEach((f) => f()) })
export function useAberta(): boolean {
  const [, tick] = useState(0)
  useEffect(() => { const f = () => tick((n) => n + 1); ouvem.add(f); return () => { ouvem.delete(f) } }, [])
  return aberta
}
export function useMostrar() {
  const s = useStore()
  return (p: Pedido, what: string) => {
    const base = { theme: themeOf(s.world.theme), color: s.world.color, world: s.world.id }
    void window.api.showPlayers({ ...base, ...p } as Mostra).then(() => s.say(p.kind === 'nada' ? 'Tela dos jogadores vazia' : `${what} está na tela dos jogadores`)).catch((e) => s.say(plain(e), true))
  }
}
export function Mostrar({ p, what, small }: { p: Pedido; what: string; small?: boolean }) {
  const show = useMostrar()
  return <button className={'btn' + (small ? ' small' : '')} onClick={() => show(p, what)}><Icone n="jogadores" />Mostrar aos jogadores</button>
}
export function TelaDosJogadores({ onClose }: { onClose: () => void }) {
  const on = useAberta()
  const show = useMostrar()
  return <Modal title="Tela dos jogadores" onClose={onClose}><p>Uma segunda janela para a TV, o monitor da mesa ou a transmissão. Ela só mostra o que você mandar, com o botão <b>Mostrar aos jogadores</b>.</p><p className="mute">{on ? 'Está aberta. Clique nela e aperte F11 para ocupar a tela toda.' : 'Está fechada.'}</p><footer>{on && <button className="btn perigo" onClick={() => void window.api.closePlayers()}><Icone n="fechar" />Fechar a tela</button>}<button className="btn primary" onClick={() => show({ kind: 'nada' }, '')}><Icone n="jogadores" />{on ? 'Esconder tudo' : 'Abrir a tela'}</button></footer></Modal>
}
