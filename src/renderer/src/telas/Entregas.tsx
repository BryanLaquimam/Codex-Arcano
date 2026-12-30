import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { freeId, type Scene } from '@shared/modelo'
import { emCada, semCarta } from '@shared/montagem'
import { PAPEIS, type Entrega, type Papel as Tipo } from '@shared/tempo'
import { img, useStore } from '../estado'
import { Mostrar } from '../mostrar'
import { Icone } from '../pecas/Icone'
import { Papel } from '../pecas/Papel'
import { Confirm, ImageDrop } from '../pecas/pecas'

export function Entregas() {
  const s = useStore()
  const l = s.world.handouts ?? []
  const [id, setId] = useState(l[0]?.id)
  const [ask, setAsk] = useState(false)
  const [print, setPrint] = useState(false)
  const e = l.find((x) => x.id === id)
  const set = (handouts: Entrega[]) => s.setWorld({ ...s.world, handouts })
  const put = (p: Partial<Entrega>) => set(l.map((x) => (x.id === id ? { ...x, ...p } : x)))
  const add = (paper: Tipo) => { const n: Entrega = { id: freeId(paper, (k) => l.some((x) => x.id === k)), paper, title: '', text: '', sign: '' }; set([...l, n]); setId(n.id) }
  const src = e?.image && img(s.world.id, e.image)
  useEffect(() => {
    if (!print) return
    const pic = document.querySelector<HTMLImageElement>('.imprimir img')
    void Promise.all([document.fonts.ready, pic?.decode().catch(() => {})]).then(() => { window.print(); setPrint(false) })
  }, [print])
  return (
    <section className="entregas">
      <header className="topo"><h1>Cartas e cartazes</h1></header>
      <div className="filtros">{l.map((x) => <button key={x.id} aria-pressed={x.id === id} onClick={() => setId(x.id)}>{x.title || PAPEIS[x.paper]}</button>)}</div>
      <div className="chips">{(Object.keys(PAPEIS) as Tipo[]).map((k) => <button key={k} className="btn small" onClick={() => add(k)}><Icone n="mais" />{PAPEIS[k]}</button>)}</div>
      {!e ? <div className="zero"><p>Escreva o que os jogadores vão ter nas mãos: a carta do rei, o bilhete no bolso do morto, o cartaz de procurado. Depois mostre na tela ou imprima.</p></div> : (
        <div className="bancada">
          <div className="fichaform"><label>Tipo<select className="input" value={e.paper} onChange={(x) => put({ paper: x.target.value as Tipo })}>{Object.entries(PAPEIS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label><label>Título<input className="input" value={e.title} onChange={(x) => put({ title: x.target.value })} /></label><label>Texto<textarea className="input long" value={e.text} onChange={(x) => put({ text: x.target.value })} /></label><label>Assinatura<input className="input" value={e.sign} onChange={(x) => put({ sign: x.target.value })} /></label>
            <div className="chips"><ImageDrop name={e.title || e.paper} className="btn small" onImage={(image) => put({ image })}>{e.image ? 'Trocar imagem' : 'Colocar imagem'}</ImageDrop>{e.image && <button className="btn small" onClick={() => put({ image: undefined })}>Tirar imagem</button>}</div>
            <div className="chips acoes"><Mostrar p={{ kind: 'papel', paper: e }} what={e.title || PAPEIS[e.paper]} /><button className="btn" onClick={() => setPrint(true)}><Icone n="pergaminho" />Imprimir</button><button className="btn perigo" onClick={() => setAsk(true)}><Icone n="excluir" />Excluir</button></div></div>
          <div className="mostruario"><Papel e={e} src={src || undefined} /></div>
        </div>)}
      {print && e && createPortal(<div className="imprimir"><Papel e={e} src={src || undefined} /></div>, document.body)}
      {ask && e && <Confirm title={`Excluir ${e.title || PAPEIS[e.paper]}?`} text="Isso não vai para a Lixeira." ok="Excluir" onClose={() => setAsk(false)} onYes={() => { const k = l.filter((x) => x.id !== e.id), tira = (c: Scene) => semCarta(c, e.id); s.mudarCenas(tira); s.setWorld({ ...s.world, handouts: k, drawer: emCada(s.world.drawer, tira) }); setId(k[0]?.id) }} />}
    </section>
  )
}
