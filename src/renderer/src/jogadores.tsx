import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import ReactMarkdown from 'react-markdown'
import type { Mostra } from '@shared/mostrar'
import type { MesaApi } from '../../preload/jogadores'
import { themeOf } from './temas'
import { colorVars } from './temas/cor'
import { Papel } from './pecas/Papel'
import './base.css'
import './jogadores.css'

const mesa = (window as unknown as { mesa: MesaApi }).mesa
function Tela() {
  const [m, setM] = useState<Mostra>({ kind: 'nada', theme: 'arte', color: '#d9a441' })
  const [n, setN] = useState(0)
  useEffect(() => mesa.onShow((x) => { setM(x); setN((k) => k + 1) }), [])
  const src = (w: string, i: string) => `mundo://${w}/${encodeURIComponent(i)}`
  return (
    <main className="palcomesa" data-theme={themeOf(m.theme)} style={colorVars(m.color)}>
      <div className="surge" key={n}>
        {m.kind === 'imagem' && <figure><div><img src={src(m.world, m.image)} alt={m.title ?? ''} />{m.pins?.map((p, i) => <span className="ponto" key={i} style={{ left: p.x + '%', top: p.y + '%' }}><b>{p.label}</b></span>)}</div>{m.title && <figcaption>{m.title}</figcaption>}</figure>}
        {m.kind === 'papel' && <Papel e={m.paper} src={m.paper.image && src(m.world, m.paper.image)} />}
        {m.kind === 'texto' && <article><h1>{m.title}</h1><ReactMarkdown disallowedElements={['img', 'a']} unwrapDisallowed>{m.text}</ReactMarkdown></article>}
      </div>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<Tela />)
