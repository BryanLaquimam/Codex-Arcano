import { useMemo, useState } from 'react'
import { fold, levarCadeado, levarCapa, pastaDoItem, pastasDe, type ComPasta, type Pasta } from '@shared/modelo'
import { useStore } from '../estado'
import { Icone } from './Icone'
import { Face, Modal, search, useTrancadas } from './pecas'

const NOVA = '*nova'
interface Falas { um: string; muitos: string; procurar: string; organizar: string; nova: string; sem: string; nome: string; exemplo: string; de: string; todas: string; nada: string; renomear: string; juntas: string }
/** Na trilha a pasta se chama clima e nos personagens, álbum: mesma peça, outras palavras */
export const FALAS: Record<ComPasta, Falas> = {
  mapa: { um: 'mapa', muitos: 'mapas', procurar: 'Procurar nos mapas', organizar: 'Organizar em pastas', nova: 'Uma pasta nova', sem: 'Sem pasta', nome: 'Nome da pasta', exemplo: 'Batalha, viagem, cidades…', de: 'Mostrar mapas de', todas: 'Todas as pastas', nada: 'Nenhum mapa aqui.', renomear: 'Renomear pasta', juntas: 'Os mapas das duas vão ficar juntos.' },
  nota: { um: 'nota', muitos: 'notas', procurar: 'Procurar nas notas', organizar: 'Organizar em pastas', nova: 'Uma pasta nova', sem: 'Sem pasta', nome: 'Nome da pasta', exemplo: 'Regras, ideias, segredos…', de: 'Mostrar notas de', todas: 'Todas as pastas', nada: 'Nenhuma nota aqui.', renomear: 'Renomear pasta', juntas: 'As notas das duas vão ficar juntas.' },
  musica: { um: 'música', muitos: 'músicas', procurar: 'Procurar na trilha', organizar: 'Organizar por clima', nova: 'Um clima novo', sem: 'Sem clima', nome: 'Nome do clima', exemplo: 'Calmo, tensão, batalha…', de: 'Mostrar músicas de', todas: 'Todos os climas', nada: 'Nenhuma música aqui.', renomear: 'Renomear clima', juntas: 'As músicas dos dois vão ficar juntas.' },
  personagem: { um: 'personagem', muitos: 'personagens', procurar: 'Procurar em personagens', organizar: 'Organizar em álbuns', nova: 'Um álbum novo', sem: 'Sem álbum', nome: 'Nome do álbum', exemplo: 'Uma cidade, uma facção, vilões…', de: 'Mostrar personagens de', todas: 'Todos os álbuns', nada: 'Nenhum personagem aqui.', renomear: 'Renomear álbum', juntas: 'Os personagens dos dois vão ficar juntos.' },
  item: { um: 'item', muitos: 'itens', procurar: 'Procurar em itens', organizar: 'Organizar em pastas', nova: 'Uma pasta nova', sem: 'Sem pasta', nome: 'Nome da pasta', exemplo: 'Armas, relíquias, pistas…', de: 'Mostrar itens de', todas: 'Todas as pastas', nada: 'Nenhum item aqui.', renomear: 'Renomear pasta', juntas: 'Os itens das duas vão ficar juntos.' },
  lugar: { um: 'lugar', muitos: 'lugares', procurar: 'Procurar em lugares', organizar: 'Organizar em pastas', nova: 'Uma pasta nova', sem: 'Sem pasta', nome: 'Nome da pasta', exemplo: 'Uma região, cidades, ruínas…', de: 'Mostrar lugares de', todas: 'Todas as pastas', nada: 'Nenhum lugar aqui.', renomear: 'Renomear pasta', juntas: 'Os lugares das duas vão ficar juntos.' },
  faccao: { um: 'facção', muitos: 'facções', procurar: 'Procurar em facções', organizar: 'Organizar em pastas', nova: 'Uma pasta nova', sem: 'Sem pasta', nome: 'Nome da pasta', exemplo: 'Aliados, inimigos, guildas…', de: 'Mostrar facções de', todas: 'Todas as pastas', nada: 'Nenhuma facção aqui.', renomear: 'Renomear pasta', juntas: 'As facções das duas vão ficar juntas.' }
}
export const quantos = (kind: ComPasta, n: number) => (n === 1 ? `1 ${FALAS[kind].um}` : `${n} ${FALAS[kind].muitos}`)

/** Marcar vários itens e mandar todos para uma pasta, que pode nascer aqui */
export function Organizar({ kind, de, onClose }: { kind: ComPasta; de?: string; onClose: () => void }) {
  const s = useStore()
  const f = FALAS[kind]
  const pastas = useMemo(() => pastasDe(s.ents, kind), [s.ents, kind])
  const [para, setPara] = useState(NOVA)
  const [nome, setNome] = useState('')
  const [ver, setVer] = useState(de ?? '*')
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(new Set<string>())
  const [lista, aviso] = useTrancadas(useMemo(() => search(pastas.filter((p) => ver === '*' || p.key === ver).flatMap((p) => p.itens), q), [pastas, ver, q]))
  const destino = para === NOVA ? nome.trim() : para === '' ? '' : pastas.find((p) => p.key === para)?.nome ?? ''
  const pode = sel.size > 0 && (para !== NOVA || !!destino)
  const marca = (ids: string[], on: boolean) => { const n = new Set(sel); for (const i of ids) if (on) n.add(i); else n.delete(i); setSel(n) }
  const move = () => {
    for (const id of sel) s.change(id, { pasta: destino })
    s.say(destino ? `${quantos(kind, sel.size)} em ${destino}` : `${quantos(kind, sel.size)} ${f.sem.toLowerCase()}`)
    onClose()
  }
  return (
    <Modal title={f.organizar} wide onClose={onClose}>
      <div className="duo destino">
        <label>Colocar em<select className="input" value={para} onChange={(e) => setPara(e.target.value)}><option value={NOVA}>{f.nova}</option>{pastas.filter((p) => p.key).map((p) => <option key={p.key} value={p.key}>{p.nome}</option>)}<option value="">{f.sem}</option></select></label>
        {para === NOVA && <label>{f.nome}<input className="input" value={nome} maxLength={60} placeholder={f.exemplo} onChange={(e) => setNome(e.target.value)} /></label>}
      </div>
      <div className="duo destino">
        <label>{f.de}<select className="input" value={ver} onChange={(e) => setVer(e.target.value)}><option value="*">{f.todas}</option>{pastas.map((p) => <option key={p.key} value={p.key}>{p.nome}</option>)}</select></label>
        <label>Procurar<input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      </div>
      {aviso}
      {!lista.length ? !aviso && <p className="mute">{f.nada}</p> : <div className="arvore"><div>
        <label className="check"><input type="checkbox" checked={lista.every((e) => sel.has(e.id))} onChange={(e) => marca(lista.map((x) => x.id), e.target.checked)} /> <b>Marcar {kind === 'nota' || kind === 'musica' || kind === 'faccao' ? 'todas' : 'todos'}</b></label>
        <ul>{lista.map((e) => <li key={e.id}><label className="check"><input type="checkbox" checked={sel.has(e.id)} onChange={(x) => marca([e.id], x.target.checked)} /> <Face e={e} /> {e.name}</label><small className="mute">{pastaDoItem(e) || f.sem}</small></li>)}</ul>
      </div></div>}
      <footer><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" disabled={!pode} onClick={move}><Icone n="feito" />{sel.size ? `Mover ${quantos(kind, sel.size)}` : 'Mover'}</button></footer>
    </Modal>
  )
}

export function RenomearPasta({ kind, p, onClose, onDone }: { kind: ComPasta; p: Pasta; onClose: () => void; onDone: (key: string) => void }) {
  const s = useStore()
  const f = FALAS[kind]
  const [nome, setNome] = useState(p.nome)
  const novo = nome.trim()
  const outra = fold(novo) !== p.key && pastasDe(s.ents, kind).find((x) => x.key && x.key === fold(novo))
  const save = () => {
    for (const e of p.itens) s.change(e.id, { pasta: outra ? outra.nome : novo })
    const locks = kind === 'nota' ? levarCadeado(s.world, p.key, fold(novo)) : s.world.locks, capas = levarCapa(s.world, kind, p.key, fold(novo))
    if (locks !== s.world.locks || capas !== s.world.capas) s.setWorld({ ...s.world, locks, capas })
    if (locks !== s.world.locks) s.destrancar(fold(novo))
    onDone(fold(novo))
  }
  return (
    <Modal title={f.renomear} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (novo) save() }}>
        <label>{f.nome}<input className="input" value={nome} maxLength={60} onChange={(e) => setNome(e.target.value)} /></label>
        {outra && <p className="mute">{outra.nome} já existe. {f.juntas}</p>}
        <footer><button type="button" className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" disabled={!novo}><Icone n="feito" />{outra ? 'Juntar' : 'Salvar'}</button></footer>
      </form>
    </Modal>
  )
}
