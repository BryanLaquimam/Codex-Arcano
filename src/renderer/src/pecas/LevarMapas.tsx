import { useMemo, useState } from 'react'
import { avisosDe, nomeDaCena, pastaDe, principais } from '@shared/cena'
import { plain, useStore } from '../estado'
import { ConexaoFoundry } from './Conexao'
import { Icone } from './Icone'
import { Face, Modal } from './pecas'

/** Escolher os mapas prontos, já vendo em que pasta do Foundry cada um vai ficar */
export function LevarMapas({ onClose }: { onClose: () => void }) {
  const s = useStore()
  const l = useMemo(() => principais(s.ents).map((e) => ({ e, nome: nomeDaCena(e), pasta: pastaDe(e, s.ents), avisos: avisosDe(e, s.ents), andares: s.ents.filter((o) => o.id !== e.id && o.cena?.andarDe === e.id && o.image).length })).sort((a, b) => a.pasta.join('/').localeCompare(b.pasta.join('/'), 'pt-BR') || a.nome.localeCompare(b.nome, 'pt-BR')), [s.ents])
  const [fora, setFora] = useState(new Set<string>())
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const falta = s.ents.filter((e) => e.kind === 'mapa' && e.image && !e.cena).length
  const vao = l.filter((x) => !fora.has(x.e.id))
  const grupos = new Map<string, typeof l>()
  for (const x of l.filter((x) => !q.trim() || (x.nome + ' ' + x.pasta.join(' ')).toLowerCase().includes(q.trim().toLowerCase()))) { const k = x.pasta.join(' › '); grupos.set(k, [...(grupos.get(k) ?? []), x]) }
  const pastas = [...grupos]
  const marca = (ids: string[], on: boolean) => { const n = new Set(fora); for (const i of ids) if (on) n.delete(i); else n.add(i); setFora(n) }
  const save = async () => {
    setBusy(true)
    try { await s.flush(); if (await window.api.saveMaps(s.world.id, vao.map((x) => x.e.id))) { s.say('Arquivo salvo. No Foundry, abra o Codex Arcano e use Importar arquivo.'); onClose() } else setBusy(false) } catch (e) { s.say(plain(e), true); setBusy(false) }
  }
  return (
    <Modal title="Levar mapas para o Foundry" wide onClose={() => !busy && onClose()}>
      {!l.length ? <p>Nenhum mapa está preparado. Abra um mapa e clique em <b>Preparar para o Foundry</b>.</p> : <>
        <ConexaoFoundry />
        <p>As cenas ficam na pasta Codex Arcano, separadas assim. Pela conexão, você escolhe quais no Foundry. No arquivo, vão as marcadas aqui.</p>
        {l.length > 8 && <input className="input" type="search" placeholder="Procurar por nome, lugar ou tipo" aria-label="Procurar" value={q} onChange={(e) => setQ(e.target.value)} />}
        <div className="arvore">{pastas.map(([p, itens]) => <div key={p}><label className="check"><input type="checkbox" checked={itens.every((x) => !fora.has(x.e.id))} onChange={(e) => marca(itens.map((x) => x.e.id), e.target.checked)} /> <Icone n="pasta" /> <b>{p}</b></label>
          <ul>{itens.map((x) => <li key={x.e.id}><label className="check"><input type="checkbox" checked={!fora.has(x.e.id)} onChange={(e) => marca([x.e.id], e.target.checked)} /> <Face e={x.e} /> {x.nome}{x.andares > 0 && <small className="mute"> {x.andares + 1} andares</small>}</label><button className="btn small" aria-pressed={!!x.e.cena.proxima} title="Os marcados aparecem na barra de cenas do Foundry" onClick={() => s.change(x.e.id, { cena: { ...x.e.cena, proxima: x.e.cena.proxima ? undefined : true } })}><Icone n="estrela" />Próxima sessão</button>{x.avisos.length > 0 && <details className="avisos"><summary><Icone n="aviso" /> {x.avisos.length === 1 ? '1 coisa para conferir' : `${x.avisos.length} coisas para conferir`}</summary><ul>{x.avisos.map((a) => <li key={a}>{a}</li>)}</ul></details>}</li>)}</ul></div>)}</div>
        {falta > 0 && <p className="mute">{falta === 1 ? '1 mapa ainda não foi preparado e não aparece' : `${falta} mapas ainda não foram preparados e não aparecem`} aqui.</p>}
        <details className="ajuda"><summary>Em que jogos funciona</summary><p>Em qualquer sistema do Foundry 14, porque parede, porta e luz são do próprio Foundry. Se o sistema não usar grade, ou se algo não servir, o Foundry avisa antes de criar as cenas.</p></details>
      </>}
      <footer><button className="btn" disabled={busy} onClick={onClose}>{l.length ? 'Cancelar' : 'Fechar'}</button>{l.length > 0 && <button className="btn primary" disabled={busy || !vao.length} onClick={() => void save()}><Icone n="feito" />{busy ? 'Salvando…' : vao.length === 1 ? 'Salvar arquivo com 1 mapa' : `Salvar arquivo com ${vao.length} mapas`}</button>}</footer>
    </Modal>
  )
}
