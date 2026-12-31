import { useMemo, type ReactNode } from 'react'
import { LUZES, PORTAS, type TipoParede } from '@shared/cena'
import type { Lugar, Planta } from '@shared/planta'
import { Icone } from './Icone'

/** A planta que acabou de chegar, solta por cima do mapa até a pessoa colocar */
export interface Chegando { nome: string; p: Planta; q: Lugar; trocar: boolean; grade: boolean }
const conta = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

/** Desenhada em quadrados da planta: arrastar só muda a transformação */
export function PlantaSolta({ c, traco, z, ate }: { c: Chegando; traco: number; z: number; /** Até onde dá para ver, em pixels da imagem: o canto nunca some */ ate: [number, number] }) {
  const { p, q } = c, [a, b] = p.quadrados, fx = q.w / a, fy = q.h / b, u = Math.min(fx, fy)
  const linhas = useMemo(() => {
    const m = new Map<TipoParede, string>()
    for (const l of p.paredes) m.set(l.t, `${m.get(l.t) ?? ''}M${l.a[0]} ${l.a[1]}L${l.a[2]} ${l.a[3]}`)
    return [...m]
  }, [p])
  return (
    <g className="pl-solta">
      <g data-planta="corpo" transform={`translate(${q.x} ${q.y}) scale(${fx} ${fy})`}>
        <rect className="pl-area" width={a} height={b} strokeWidth={(1.5 / z) / u} />
        {linhas.map(([t, d]) => <g key={t} className={`muro t-${t}`}><path className="borda" d={d} strokeWidth={(traco * 1.9) / u} /><path className="cor" d={d} strokeWidth={traco / u} /></g>)}
        {p.luzes.map((l, i) => <circle key={i} cx={l.x} cy={l.y} r={7 / z / u} fill={l.cor ?? LUZES[l.t].cor} stroke="#111" strokeWidth={1.5 / z / u} />)}
      </g>
      <circle className="canto pl-puxa" data-planta="canto" cx={Math.min(q.x + q.w, ate[0])} cy={Math.min(q.y + q.h, ate[1])} r={9 / z} strokeWidth={2 / z} />
    </g>
  )
}
export function PainelDaPlanta({ c, jaTem, muda, colocar, cancelar, Num }: { c: Chegando; jaTem: boolean; muda: (n: Partial<Chegando>) => void; colocar: () => void; cancelar: () => void; Num: (p: { nome: string; v: number; onV: (n: number) => void; min?: number }) => ReactNode }) {
  const { p, q } = c, portas = p.paredes.filter((x) => PORTAS.has(x.t)).length, janelas = p.paredes.filter((x) => x.t === 'janela').length
  const u = q.w / p.quadrados[0]
  return (
    <div className="escolhido">
      <header><b>Planta: {c.nome}</b></header>
      <p>{[conta(p.paredes.length - portas - janelas, 'parede', 'paredes'), conta(portas, 'porta', 'portas'), conta(janelas, 'janela', 'janelas'), conta(p.luzes.length, 'luz', 'luzes')].join(', ')}.</p>
      <p className="mute">Arraste para encaixar na pintura. O ponto do canto muda o tamanho.</p>
      {p.estranhos.length > 0 && <p className="mute"><Icone n="aviso" /> Não conheço: {p.estranhos.slice(0, 8).join(', ')}. Usei o tipo comum no lugar.</p>}
      <div className="tres"><Num nome="Quadrado (px)" v={u} min={2} onV={(n) => muda({ q: { ...q, w: p.quadrados[0] * n, h: q.h * (n / u) } })} /><Num nome="Começa em X" v={q.x} onV={(x) => muda({ q: { ...q, x } })} /><Num nome="Começa em Y" v={q.y} onV={(y) => muda({ q: { ...q, y } })} /></div>
      {jaTem && <label className="check"><input type="checkbox" checked={c.trocar} onChange={(x) => muda({ trocar: x.target.checked })} /> Trocar as paredes que já estão aqui{p.luzes.length ? ', e as luzes' : ''}</label>}
      <label className="check"><input type="checkbox" checked={c.grade} onChange={(x) => muda({ grade: x.target.checked })} /> A grade do mapa é a da planta</label>
      <div className="pl-botoes"><button className="btn small primary" onClick={colocar}><Icone n="feito" />Colocar no mapa</button><button className="btn small" onClick={cancelar}>Cancelar</button></div>
    </div>
  )
}
