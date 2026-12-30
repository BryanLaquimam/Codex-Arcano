import { useEffect, useState } from 'react'
import { calendarioParaFoundry, fichaParaFoundry, type DocFoundry, type ParaFoundry } from '@shared/foundry'
import type { Acervo, Ficha } from '@shared/compendio'
import { itemParaFoundry } from '@shared/itens'
import type { World } from '@shared/modelo'
import { themeOf } from '../temas'
import { plain, useStore } from '../estado'
import { Icone } from './Icone'
import { html } from './Levar'
import { Modal } from './pecas'
import { Plugin } from './Plugin'

export const ehDnd = (w: World, a: Acervo) => /d\s*&\s*d|dungeons|5e|dnd/i.test(w.system) || a.cats.some((x) => x.id === 'magias')
export async function montarParaFoundry(w: World, a: Acervo, fichas: Ficha[], cal: boolean, dnd: boolean, itens: DocFoundry[] = []): Promise<ParaFoundry> {
  const cf = cal ? calendarioParaFoundry(w) : undefined
  const docs: NonNullable<ParaFoundry['fichas']>['docs'] = []
  for (const [i, f] of fichas.entries()) { docs.push(fichaParaFoundry(f, a.cats, dnd, html, w.id)); if (i % 40 === 39) await new Promise((r) => setTimeout(r)) }
  docs.push(...itens)
  return { formato: 'codex-arcano-foundry', versao: 1, mundo: { id: w.id, nome: w.name, tema: themeOf(w.theme), cor: w.color }, ...(cf ? { calendario: cf } : {}), ...(docs.length ? { fichas: { sistema: dnd ? 'dnd5e' : '', docs } } : {}), ...(fichas.length && a.credits.length ? { creditos: a.credits } : {}) }
}
/** Enquanto um mundo está aberto, atende o que o Foundry pedir: grava o que falta e devolve o mundo da tela */
export function useAtende(): void {
  const s = useStore()
  useEffect(() => window.api.onFoundry(async (o) => {
    await s.flush()
    if (o === 'mapas') return { mundo: s.world.id }
    const c = await window.api.openCompendium(s.world.id)
    const dnd = ehDnd(s.world, c.acervo), itens = s.ents.filter((e) => e.kind === 'item' && e.id !== s.draft).map((e) => itemParaFoundry(e, s.world, dnd, html))
    return { mundo: s.world.id, imagens: itens.flatMap((d) => d.foto?.nome ?? []), texto: JSON.stringify(await montarParaFoundry(s.world, c.acervo, c.fichas.filter((f) => !/^SRD 5/.test(f.source)), true, dnd, itens)) }
  }), [s])
}
type Estado = Awaited<ReturnType<typeof window.api.connection>>
export function ConexaoFoundry() {
  const s = useStore()
  const [e, setE] = useState<Estado>()
  const [busy, setBusy] = useState(false)
  const [, tic] = useState(0)
  useEffect(() => { void window.api.connection().then(setE); return window.api.onConnection((n) => { setE((v) => { if (v && n.pareados > v.pareados) s.say('Foundry conectado'); return n }) }) }, [s])
  useEffect(() => { if (!e?.vence) return; const t = setInterval(() => tic((n) => n + 1), 1000); return () => clearInterval(t) }, [e?.vence])
  if (!e) return null
  const faz = async (f: () => Promise<Estado>) => { setBusy(true); try { setE(await f()) } catch (x) { s.say(plain(x), true) } finally { setBusy(false) } }
  const falta = Math.max(0, Math.ceil(((e.vence ?? 0) - Date.now()) / 1000))
  const codigo = falta > 0 ? e.codigo : undefined
  return (
    <section className="conexao">
      <label className="check"><input type="checkbox" checked={e.ligada} disabled={busy} onChange={(x) => { const on = x.target.checked; void faz(async () => { const n = await window.api.setConnection(on); return on && !n.pareados ? window.api.newCode() : n }) }} /> <b>Conexão com o Foundry</b> <small className="mute">{e.ligada ? (e.pareados ? 'ligada' : 'esperando o código') : 'desligada'}</small></label>
      {!e.ligada ? <p className="mute">O Foundry deste computador busca os mapas, o calendário, as fichas e os itens direto daqui, sem arquivo.</p> : codigo ? <>
        <p>No Foundry, na aba de cenas, clique em <b>Codex Arcano</b> e digite este código:</p>
        <p className="codigo" aria-label={`Código ${[...codigo].join(' ')}`}>{codigo.slice(0, 3)} {codigo.slice(3)}</p>
        <p className="mute">Vale por {Math.floor(falta / 60)}:{String(falta % 60).padStart(2, '0')} e uma vez só.</p>
      </> : <p>{e.pareados ? <>No Foundry, na aba de cenas, clique em <b>Codex Arcano</b>. Deixe este mundo aberto aqui.</> : 'O código venceu. Peça outro.'}</p>}
      {e.ligada && <div className="chips">{!codigo && <button className="btn small" disabled={busy} onClick={() => void faz(() => window.api.newCode())}><Icone n="chave" />{e.pareados ? 'Conectar outro Foundry' : 'Novo código'}</button>}{e.pareados > 0 && <button className="btn small" disabled={busy} onClick={() => void faz(() => window.api.forgetConnections())}>Esquecer {e.pareados === 1 ? 'o Foundry conectado' : `os ${e.pareados} conectados`}</button>}</div>}
      <Plugin titulo={e.pareados > 0 ? 'Instalar o plugin em outro Foundry' : undefined} />
      <details className="ajuda"><summary>É seguro?</summary><p>A conexão só escuta neste computador e só aceita quem digitou o código. O Foundry lê os mapas preparados, o calendário que os jogadores conhecem, as fichas e os itens do mundo. Ele não muda nada aqui. De um item vão o nome, a foto, Como é, O que faz e o que a mesa toda sabe. Segredos, notas e sessões não passam por ela.</p></details>
    </section>
  )
}
export function JanelaConexao({ onClose }: { onClose: () => void }) { return <Modal title="Conexão com o Foundry" onClose={onClose}><ConexaoFoundry /></Modal> }
