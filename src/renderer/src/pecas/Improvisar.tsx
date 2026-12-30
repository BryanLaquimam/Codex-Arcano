import { useState } from 'react'
import type { Entity } from '@shared/modelo'
import { SONS, parecidos } from '@shared/gerar'
import { AMBIENTES, CAMPOS_COISA, CAMPOS_PESSOA, frase, LISTAS, NIVEIS, nomeNovo, nomesDo, somDe, TIPOS, type Ambiente, type Coisa, type Lista, type Nivel, type Pedido, type Pessoa, type Tipo } from '@shared/improviso'
import { useStore } from '../estado'
import { Icone } from './Icone'
import { Modal } from './pecas'
import './itens.css'

/** O que já saiu enquanto o aplicativo está aberto, para nada se repetir de uma vez para outra */
const ditas = new Set<string>(), ditos = new Set<string>()

function useImproviso() {
  const s = useStore()
  const ambiente = s.world.improviso?.ambiente
  const nomes = nomesDo(s.ents)
  const imita = parecidos(s.ents.filter((e) => e.kind === 'personagem').map((e) => e.name), 1).length > 0
  return { s, ambiente, nomes, imita, muda: (a: string) => s.setWorld({ ...s.world, improviso: { ...s.world.improviso, ambiente: (a || undefined) as Ambiente | undefined } }) }
}
function Onde({ value, onChange }: { value?: Ambiente; onChange: (a: string) => void }) {
  return <label>Ambiente<select className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value)}><option value="">Qualquer época</option>{Object.entries(AMBIENTES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
}
function Linha({ rotulo, texto, onTroca, nome }: { rotulo: string; texto: string; onTroca: () => void; nome?: boolean }) {
  return <div className={'mm-lin' + (nome ? ' mm-nome' : '')}><b>{rotulo}</b><p>{texto || 'Nada nesta lista'}</p><button className="btn small" aria-label={`Trocar ${rotulo.toLowerCase()}`} title="Trocar só esta linha" onClick={onTroca}><Icone n="refazer" /></button></div>
}

export function ImprovisarPessoa({ onClose, onUsar }: { onClose: () => void; onUsar: (p: Pessoa) => void }) {
  const { s, ambiente, nomes, imita, muda } = useImproviso()
  const [som, setSom] = useState(() => somDe(ambiente, imita))
  const [liga, setLiga] = useState(true)
  const pedido = (a = ambiente, l = liga): Pedido => ({ ambiente: a, liga: l, nivel: 'Comum' })
  const novoNome = (x = som) => nomeNovo(x, s.ents, ditos)
  const quatro = (x = som) => Array.from({ length: 4 }, () => novoNome(x))
  const tudo = (p = pedido(), x = som): Pessoa => ({ nome: novoNome(x), ...(Object.fromEntries(CAMPOS_PESSOA.map((k) => [k, frase(k, p, s.world, nomes, ditas)])) as Omit<Pessoa, 'nome'>) })
  const [g, setG] = useState(() => tudo())
  const [outros, setOutros] = useState(() => quatro())
  return (
    <Modal title="Improvisar pessoa" wide onClose={onClose}>
      <div className="mm-op">
        <label>Som do nome<select className="input" value={som} onChange={(e) => { const x = e.target.value; setSom(x); setG({ ...g, nome: novoNome(x) }); setOutros(quatro(x)) }}>{imita && <option value="mundo">Como os deste mundo</option>}{Object.entries(SONS).map(([k, x]) => <option key={k} value={k}>{x.name}</option>)}</select></label>
        <Onde value={ambiente} onChange={(a) => { const x = somDe((a || undefined) as Ambiente | undefined, imita); muda(a); setSom(x); setG(tudo(pedido((a || undefined) as Ambiente | undefined), x)); setOutros(quatro(x)) }} />
        <label className="check"><input type="checkbox" checked={liga} onChange={(e) => { setLiga(e.target.checked); setG({ ...tudo(pedido(ambiente, e.target.checked)), nome: g.nome }) }} /> Ligar à história</label>
      </div>
      <div className="mm-ger">
        <Linha nome rotulo="Nome" texto={g.nome} onTroca={() => { setG({ ...g, nome: novoNome() }); setOutros(quatro()) }} />
        <div className="mm-nomes" role="group" aria-label="Outros nomes">{outros.map((n, i) => <button className="btn small" key={n} onClick={() => { setOutros(outros.map((x, k) => (k === i ? g.nome : x))); setG({ ...g, nome: n }) }}>{n}</button>)}</div>
        {CAMPOS_PESSOA.map((k) => <Linha key={k} rotulo={LISTAS[k]} texto={g[k]} onTroca={() => setG({ ...g, [k]: frase(k, pedido(), s.world, nomes, ditas) })} />)}
      </div>
      <footer><button className="btn" onClick={onClose}>Cancelar</button><button className="btn" onClick={() => { setG(tudo()); setOutros(quatro()) }}><Icone n="refazer" />Outra pessoa</button><button className="btn primary" data-foco onClick={() => { onUsar(g); onClose() }}><Icone n="feito" />Pôr em cena</button></footer>
    </Modal>
  )
}

const GUARDA = 'improviso-guarda-item'
export function ImprovisarItem({ pjs, onClose, onUsar }: { pjs: Entity[]; onClose: () => void; onUsar: (c: Coisa, pj: string | undefined, guarda: boolean) => void }) {
  const { s, ambiente, nomes, muda } = useImproviso()
  const [p, setP] = useState<Pedido>({ ambiente, liga: true, nivel: 'Curioso' })
  const uma = (k: Lista, x = p) => frase(k, x, s.world, nomes, ditas)
  const tudo = (x = p): Coisa => ({ nome: uma('item', x), aparencia: uma('aparencia', x), efeito: uma('efeito', x), origem: uma('origem', x) })
  const [g, setG] = useState(() => tudo())
  const [quem, setQuem] = useState('')
  const [guarda, setGuarda] = useState(() => localStorage.getItem(GUARDA) !== '0')
  const pede = (n: Partial<Pedido>, so?: Partial<Record<keyof Coisa, Lista>>) => { const x = { ...p, ...n }; setP(x); setG(so ? { ...g, ...Object.fromEntries(Object.entries(so).map(([c, k]) => [c, uma(k, x)])) } : tudo(x)) }
  return (
    <Modal title="Improvisar item" wide onClose={onClose}>
      <div className="mm-op">
        <label>Tipo<select className="input" value={p.tipo ?? ''} onChange={(e) => pede({ tipo: (e.target.value || undefined) as Tipo | undefined }, { nome: 'item' })}><option value="">Qualquer</option>{TIPOS.map((t) => <option key={t}>{t}</option>)}</select></label>
        <label>Quão estranho<select className="input" value={p.nivel} onChange={(e) => pede({ nivel: e.target.value as Nivel }, { efeito: 'efeito' })}>{NIVEIS.map((t) => <option key={t}>{t}</option>)}</select></label>
        <Onde value={ambiente} onChange={(a) => { muda(a); pede({ ambiente: (a || undefined) as Ambiente | undefined }) }} />
        <label className="check"><input type="checkbox" checked={p.liga} onChange={(e) => pede({ liga: e.target.checked }, { origem: 'origem' })} /> Ligar à história</label>
      </div>
      <div className="mm-ger">
        <Linha nome rotulo="Item" texto={g.nome} onTroca={() => setG({ ...g, nome: uma('item') })} />
        {CAMPOS_COISA.map((k) => <Linha key={k} rotulo={LISTAS[k].replace('o item ', '').replace('é o item', 'é')} texto={g[k]} onTroca={() => setG({ ...g, [k]: uma(k) })} />)}
      </div>
      <div className="it-guarda"><label className="check"><input type="checkbox" checked={guarda} onChange={(e) => { localStorage.setItem(GUARDA, e.target.checked ? '1' : '0'); setGuarda(e.target.checked) }} /> <b>Guardar nos itens do mundo</b></label><p>{guarda ? 'Ganha página própria. Desmarcado, fica só na anotação da sessão.' : 'Fica só na anotação da sessão. O que for entregue a um jogador pode ganhar página depois.'}</p></div>
      <footer><button className="btn" onClick={onClose}>Cancelar</button><button className="btn" onClick={() => setG(tudo())}><Icone n="refazer" />Outro item</button>{pjs.length > 0 && <select className="input" aria-label="Quem recebe" value={quem} onChange={(e) => setQuem(e.target.value)}><option value="">Fica com o grupo</option>{pjs.map((x) => <option key={x.id} value={x.id}>Entregar para {x.name}</option>)}</select>}<button className="btn primary" data-foco disabled={!g.nome} onClick={() => { onUsar(g, quem || undefined, guarda); onClose() }}><Icone n="feito" />Usar</button></footer>
    </Modal>
  )
}

/** Na página dos geradores: o ambiente e as frases da pessoa, somadas às do aplicativo ou no lugar delas */
export function ListasDeImproviso() {
  const { s, ambiente, muda } = useImproviso()
  const [k, setK] = useState<Lista>('quem')
  const im = s.world.improviso, so = !!im?.so?.includes(k)
  const [texto, setTexto] = useState((im?.listas?.[k] ?? []).join('\n'))
  const grava = (t: string) => { setTexto(t); const l = t.split('\n').map((x) => x.trim()).filter(Boolean); const { [k]: _, ...resto } = im?.listas ?? {}; const listas = l.length ? { ...resto, [k]: l } : resto; s.setWorld({ ...s.world, improviso: { ...im, listas: Object.keys(listas).length ? listas : undefined } }) }
  return (
    <section className="cheio"><h3>Improvisar na mesa</h3><p>Durante a sessão, <b>Improvisar pessoa</b> e <b>Improvisar item</b> usam estas listas. Escreva uma frase por linha. Se quiser, use <b>{'{alguem}'}</b>, <b>{'{lugar}'}</b> e <b>{'{pj}'}</b> para sortear um nome do mundo.</p>
      <div className="mm-op"><Onde value={ambiente} onChange={muda} /><label>Lista<select className="input" value={k} onChange={(e) => { const n = e.target.value as Lista; setK(n); setTexto((im?.listas?.[n] ?? []).join('\n')) }}>{Object.entries(LISTAS).map(([x, n]) => <option key={x} value={x}>{n}{im?.listas?.[x as Lista]?.length ? ` (${im.listas[x as Lista]!.length})` : ''}</option>)}</select></label>
        <label className="check"><input type="checkbox" checked={so} onChange={(e) => { const l = (im?.so ?? []).filter((x) => x !== k); if (e.target.checked) l.push(k); s.setWorld({ ...s.world, improviso: { ...im, so: l.length ? l : undefined } }) }} /> Usar só as minhas</label></div>
      <textarea className="input mm-minhas" rows={5} aria-label={`Suas frases: ${LISTAS[k]}`} placeholder="Uma por linha" value={texto} onChange={(e) => grava(e.target.value)} />
    </section>
  )
}
