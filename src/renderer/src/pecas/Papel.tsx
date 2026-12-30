import type { Entrega } from '@shared/tempo'
import './papel.css'

export function Papel({ e, src }: { e: Entrega; src?: string }) {
  return <article className={'papel p-' + e.paper}>{e.title && <h1>{e.title}</h1>}{src && <img src={src} alt="" />}<div className="corpopapel">{e.text}</div>{e.sign && <p className="assina">{e.sign}</p>}</article>
}
