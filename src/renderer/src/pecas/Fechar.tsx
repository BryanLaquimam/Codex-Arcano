import { useState } from 'react'
import type { Entity } from '@shared/modelo'
import { fechar, NOTAS, paraLer, proximaDe, queSobra } from '@shared/mesa'
import { playedMs } from '@shared/modelo'
import type { TipoNota } from '@shared/tempo'
import { plain, useStore } from '../estado'
import { Icone } from './Icone'
import { Modal, useSair } from './pecas'

const liga = (s: Set<string>, k: string) => { const n = new Set(s); if (!n.delete(k)) n.add(k); return n }
/** Confere o que aconteceu, leva o que ficou para a próxima e deixa o texto dos jogadores pronto */
export function Fechar({ e, onClose }: { e: Entity; onClose: () => void }) {
  const s = useStore()
  const nome = (id?: string) => s.get(id)?.name
  const { cenas, metas } = queSobra(e)
  const prox = proximaDe(s.ents, e)
  const novos = s.ents.filter((x) => x.improv === e.id)
  const [fora, setFora] = useState(new Set<string>())
  const [inicio] = useState(() => e.resumo ?? paraLer(e, nome))
  const [texto, setTexto] = useState(inicio)
  const [sair, pergunta] = useSair(texto !== inicio, onClose)
  const de = (t: TipoNota) => (e.log ?? []).filter((a) => a.tipo === t)
  const lista = (h: string, l: string[]) => l.length > 0 && <section><h3>{h}</h3><ul>{l.map((x, i) => <li key={i}>{x}</li>)}</ul></section>
  const marca = (k: string, t: string) => <label className="check" key={k}><input type="checkbox" checked={!fora.has(k)} onChange={() => setFora(liga(fora, k))} /> {t}</label>
  const numero = e.number === undefined ? undefined : e.number + 1
  const vai = { cenas: cenas.filter((c) => !fora.has('c:' + c.id)), metas: metas.filter((_, i) => !fora.has('m:' + i)) }
  const ok = async () => {
    const segue = prox ?? (numero !== undefined && (vai.cenas.length || vai.metas.length || texto.trim()) ? s.create('sessao', `Sessão ${numero}`, { number: numero }) : undefined)
    const r = fechar(e, segue, vai.cenas, vai.metas, texto)
    s.change(e.id, { ...r.de, ...(e.play ? { play: { ...e.play, elapsedMs: playedMs(e.play, Date.now()), since: undefined, scene: undefined } } : {}) })
    if (segue && r.para) s.change(segue.id, r.para)
    for (const x of novos) if (!fora.has('p:' + x.id)) s.change(x.id, { improv: undefined })
    onClose()
    s.open(segue?.id ?? e.id)
    s.say(`${e.name} foi fechada`)
    try { for (const x of novos) if (fora.has('p:' + x.id)) await s.remove(x.id) } catch (x) { s.say(plain(x), true) }
  }
  return (
    <Modal title={`Fechar ${e.name}`} wide onClose={sair}>
      <p>Confira o que ficou. Nada vai para os jogadores sem você mandar.</p>
      <div className="mm-fecha">
        {lista('Cenas que aconteceram', (e.scenes ?? []).filter((c) => c.done).map((c) => c.title || 'Sem nome'))}
        {(cenas.length > 0 || metas.length > 0) && <section><h3>{prox ? `Vão para ${prox.name}` : numero !== undefined ? `Vão para a Sessão ${numero}, que será criada` : 'Ficaram por fazer'}</h3>{numero === undefined ? <p className="mute">Esta sessão não tem número, então não sei qual é a próxima. Nada se perde: as cenas continuam aqui.</p> : <>{cenas.map((c) => marca('c:' + c.id, c.title || 'Cena sem nome'))}{metas.map((g, i) => marca('m:' + i, 'Objetivo: ' + g.text))}</>}</section>}
        {(['promessa', 'descoberta', 'marcou', 'item'] as const).map((t) => <div key={t}>{lista({ promessa: 'Promessas', descoberta: 'Descobertas', marcou: 'Momentos marcantes', item: 'Itens' }[t], de(t).map((a) => (a.pj ? `${nome(a.pj) ?? 'Alguém'}: ` : '') + a.text))}</div>)}
        {lista('Relações que mudaram', de('relacao').map((a) => `${nome(a.de) ?? 'Alguém'} com ${a.pj ? nome(a.pj) ?? 'alguém' : 'o grupo'}: ${a.text.toLowerCase()}`))}
        {novos.length > 0 && <section><h3>Pessoas improvisadas para guardar no mundo</h3>{novos.map((x) => marca('p:' + x.id, x.name))}{novos.some((x) => fora.has('p:' + x.id)) && <p className="mute">As desmarcadas vão para a Lixeira do computador.</p>}</section>}
        <section><h3>Texto para os jogadores</h3><p className="mute">{prox?.recap?.trim() ? `${prox.name} já tem um “Anteriormente…”, e ele não será trocado. Este texto fica guardado nesta sessão.` : 'Vai para o “Anteriormente…” da próxima sessão. Confira se não ficou nenhum segredo.'}</p><textarea className="input" rows={8} aria-label="Texto para os jogadores" placeholder={`Marque cenas como feitas e use ${NOTAS.descoberta} e ${NOTAS.promessa} nas anotações para este texto já vir começado.`} value={texto} onChange={(x) => setTexto(x.target.value)} /></section>
      </div>
      <footer><button className="btn" onClick={sair}>Continuar jogando</button><button className="btn primary" onClick={() => void ok()}><Icone n="feito" />Fechar sessão</button></footer>
      {pergunta}
    </Modal>
  )
}
