import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Entity, Pasta } from '@shared/modelo'
import type { Sugestao } from '@shared/albuns'
import { useStore } from '../estado'
import { ordem } from './Capas'
import { Icone } from './Icone'
import { quantos } from './Organizar'
import { Face, Modal } from './pecas'
import { calmo } from './voar'
import './albuns.css'

/** Um álbum fechado. No clique a capa vira, e só então a tela troca e os retratos saem de dentro. */
export function CapaDeAlbum({ p, capa, fechando, onOpen }: { p: Pasta; capa?: ReactNode; fechando: boolean; onOpen: (r: DOMRect) => void }) {
  const fotos = useMemo(() => [...p.itens].sort(ordem).slice(0, 4), [p])
  const [abre, setAbre] = useState(false)
  const hora = useRef(0)
  useEffect(() => () => window.clearTimeout(hora.current), [])
  return (
    <button className={'album' + (p.key ? '' : ' solta') + (fechando ? ' fechando' : '') + (abre ? ' abre' : '')} data-pasta={p.key}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        if (calmo()) return onOpen(r)
        if (abre) return
        setAbre(true)
        hora.current = window.setTimeout(() => { setAbre(false); onOpen(r) }, 190)
      }}>
      <span className="a-dentro" aria-hidden>{fotos.map((e) => <Face key={e.id} e={e} />)}</span>
      <span className="a-capa"><span className="a-janela" aria-hidden>{capa || <Face e={fotos[0]} />}</span><b>{p.nome}</b><small>{quantos('personagem', p.itens.length)}</small></span>
    </button>
  )
}

/** Os personagens dos jogadores ficam sempre à vista, fora dos álbuns */
export function Turma({ l, resumo }: { l: Entity[]; resumo: (e: Entity) => string }) {
  const s = useStore()
  return <><h2 className="a-titulo">Jogadores</h2><div className="turma">{l.map((e) => <button key={e.id} onClick={() => s.open(e.id)}><Face e={e} /><span><b>{e.name}</b><small>{resumo(e)}</small></span></button>)}</div></>
}

/** Os álbuns que o aplicativo sugere. Nada muda até a pessoa confirmar. */
export function ConferirAlbuns({ grupos, soltos, onClose, onDone }: { grupos: Sugestao[]; soltos: number; onClose: () => void; onDone: (l: { id: string; pasta: string }[]) => void }) {
  const [fora, setFora] = useState(new Set<string>())
  const marca = (l: Entity[], on: boolean) => { const n = new Set(fora); for (const e of l) if (on) n.delete(e.id); else n.add(e.id); setFora(n) }
  const vao = grupos.map((g) => ({ nome: g.nome, l: g.itens.filter((e) => !fora.has(e.id)) })).filter((g) => g.l.length)
  const n = vao.reduce((t, g) => t + g.l.length, 0)
  const sobra = soltos - grupos.reduce((t, g) => t + g.itens.length, 0)
  return (
    <Modal title="Conferir álbuns sugeridos" wide onClose={onClose}>
      <p>Separei pelas ligações com lugares e facções. Desmarque o que não quiser. Nada muda até você confirmar.</p>
      <div className="a-grupos">{grupos.map((g) => {
        const dentro = g.itens.filter((e) => !fora.has(e.id)).length
        return (
          <section key={g.key}>
            <div className="a-cab"><label className="check"><input type="checkbox" checked={dentro === g.itens.length} ref={(x) => { if (x) x.indeterminate = dentro > 0 && dentro < g.itens.length }} onChange={(x) => marca(g.itens, x.target.checked)} /> <b>{g.nome}</b></label><small>{g.de.kind === 'faccao' ? 'Facção' : 'Lugar'} · {quantos('personagem', g.itens.length)}</small></div>
            <details><summary>Ver quem entra</summary><ul>{g.itens.map((e) => <li key={e.id}><label className="check"><input type="checkbox" checked={!fora.has(e.id)} onChange={(x) => marca([e], x.target.checked)} /> <Face e={e} /> {e.name}</label><small>{e.subtitle}</small></li>)}</ul></details>
          </section>
        )
      })}</div>
      {sobra > 0 && <p className="mute">{quantos('personagem', sobra)} sem uma ligação que ajude {sobra === 1 ? 'continua' : 'continuam'} em “Sem álbum”.</p>}
      <footer><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" disabled={!n} onClick={() => onDone(vao.flatMap((g) => g.l.map((e) => ({ id: e.id, pasta: g.nome }))))}><Icone n="feito" />{n ? `Guardar ${quantos('personagem', n)} em ${vao.length} ${vao.length === 1 ? 'álbum' : 'álbuns'}` : 'Guardar'}</button></footer>
    </Modal>
  )
}
