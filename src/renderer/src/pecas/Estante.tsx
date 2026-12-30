import { memo, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import type { Ficha } from '@shared/compendio'
import { letreiro, naFicha, type Faceta, type Grupo } from '@shared/estante'
import { Icone } from './Icone'
import './estante.css'

export const fichas = (n: number) => (n === 1 ? '1 ficha' : `${n} fichas`)
export const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Um livro em pé. A grossura acompanha a quantidade, e a altura varia para não parecer uma régua */
export interface Tomo { key: string; nome: string; n: number; diz: string }
const ALTURAS = [1, 0.92, 0.97, 0.88, 0.95, 0.9, 0.99, 0.86]
export const cor = (i: number) => `var(--e-${i % 8})`

export function Prateleira({ nome, tomos, aberto, onOpen, principal }: { nome: string; tomos: Tomo[]; aberto?: string; onOpen: (key: string, el: HTMLElement) => void; /** Livros maiores, para a primeira tela */ principal?: boolean }) {
  // Setas andam entre os livros; Tab continua funcionando
  const tecla = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const l = [...e.currentTarget.querySelectorAll<HTMLElement>('.tomo')], i = l.indexOf(document.activeElement as HTMLElement)
    const para = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? l.length - 1 : undefined
    if (i < 0 || para === undefined) return
    e.preventDefault()
    l[Math.max(0, Math.min(para, l.length - 1))].focus()
  }
  return (
    <div className={'prateleira' + (principal ? ' principal' : '')} role="group" aria-label={nome} onKeyDown={tecla}>
      {tomos.map((t, i) => {
        const linhas = letreiro(t.nome), maior = Math.max(...linhas.map((x) => x.length))
        return (
          <div className="vaga" key={t.key}>
            <button className="tomo" data-ref={'livro:' + t.key} title={t.nome} aria-label={`${t.nome}, ${t.diz}`} aria-expanded={aberto === undefined ? undefined : aberto === t.key} onClick={(e) => onOpen(t.key, e.currentTarget)}
              style={{ '--e': cor(i), '--a': ALTURAS[i % ALTURAS.length], '--f': Math.max(0.6, Math.min(1, 10.5 / maior)), width: (principal ? 44 + linhas.length * 24 : 30 + linhas.length * 21) + Math.min(26, Math.round(Math.sqrt(t.n) * 1.5)) } as CSSProperties}>
              <span className="letreiro" aria-hidden><span>{linhas.map((x) => <span key={x}>{x}</span>)}</span></span><small aria-hidden>{t.n}</small>
            </button>
          </div>
        )
      })}
    </div>
  )
}

/** Uma ficha numa linha. `de` diz a categoria, quando as fichas de várias estão juntas; `sem` tira o campo que já é o título do livro */
export const Linha = memo(function Linha({ f, de, sem, onOpen }: { f: Ficha; de?: string; sem?: string; onOpen: (f: Ficha, el: HTMLElement) => void }) {
  return (
    <div className="linha"><button className="corpo" data-ref={f.cat + '/' + f.id} onClick={(e) => onOpen(f, e.currentTarget)}>
      <b>{f.name}</b>{de && <span className="decat">{de}</span>}
      <span className="mute">{f.fields.filter((y) => y.label !== sem).slice(0, 3).map((y) => `${y.label} ${naFicha(y.value)}`).join(' · ')}</span><small className="mute">{f.source}</small>
    </button></div>
  )
})

/** O livro aberto: sumário na página da esquerda, fichas na da direita */
export function Codice({ titulo, total, cor: capa, filtros, by, onBy, onClose, fecha, children }: { titulo: string; total: number; cor: string; filtros: Faceta[]; by: Record<string, string>; onBy: (id: string, key: string) => void; onClose?: () => void; fecha?: string; children: ReactNode }) {
  const [sumario, ...resto] = filtros
  return (
    <article className="codice" style={{ '--e': capa } as CSSProperties} aria-label={titulo}>
      <div className="rosto"><div>
        {onClose && <button className="btn small guardar" onClick={onClose}><Icone n="voltar" />{fecha}</button>}
        <h2>{titulo}</h2><p className="mute">{fichas(total)}</p>
        {sumario && <div className="sumario" role="group" aria-label={sumario.label}><b className="mute">{sumario.label}</b>
          <button aria-pressed={!by[sumario.id]} onClick={() => onBy(sumario.id, '')}><span>Tudo</span><i aria-hidden /><small>{total}</small></button>
          {sumario.opcoes.map((o) => <button key={o.key} aria-pressed={by[sumario.id] === o.key} onClick={() => onBy(sumario.id, by[sumario.id] === o.key ? '' : o.key)}><span>{o.nome}</span><i aria-hidden /><small>{o.n}</small></button>)}</div>}
        {resto.map((f) => <Escolha key={f.id} f={f} value={by[f.id] ?? ''} onChange={(k) => onBy(f.id, k)} />)}
      </div></div>
      <div className="fichas">{children}</div>
    </article>
  )
}
export const Escolha = ({ f, value, onChange }: { f: Faceta; value: string; onChange: (k: string) => void }) => <label>{f.label}<select className="input" value={value} onChange={(e) => onChange(e.target.value)}><option value="">Todos</option>{f.opcoes.map((o) => <option key={o.key} value={o.key}>{o.nome}</option>)}</select></label>

export const tomoDe = (g: Grupo): Tomo => ({ key: g.key, nome: g.nome, n: g.itens.length, diz: fichas(g.itens.length) })

/* Animações: só translate, scale, transform e opacity, e só no que está à vista */
const SAI = 'cubic-bezier(.2,.8,.2,1)'
export function encher(caixa: HTMLElement | null): void {
  if (!caixa || calmo()) return
  const l = [...caixa.querySelectorAll('.vaga')].filter((el) => el.getBoundingClientRect().top < innerHeight).slice(0, 40)
  l.forEach((el, i) => el.animate([{ translate: '0 26px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 240, delay: Math.min(i * 16, 220), easing: SAI, fill: 'backwards' }))
}
/** O livro sai da vaga e abre, ou fecha e volta para ela */
export function abrirLivro(caixa: HTMLElement | null, vaga: DOMRect | undefined, volta = false): Promise<unknown> {
  const livro = caixa?.querySelector<HTMLElement>('.codice')
  if (!livro || !vaga || calmo()) return Promise.resolve()
  const r = livro.getBoundingClientRect()
  const passos = (fora: Keyframe, dentro: Keyframe) => (volta ? [dentro, fora] : [fora, dentro])
  const tempo = (duration: number, delay = 0): KeyframeAnimationOptions => ({ duration, delay, easing: volta ? 'ease-in' : SAI, fill: volta ? 'forwards' : 'backwards' })
  const l = [livro.animate(passos({ translate: `${vaga.left + vaga.width / 2 - r.left - r.width / 2}px ${vaga.top - r.top}px`, scale: '.16', opacity: 0 }, { translate: '0px 0px', scale: '1', opacity: 1 }), tempo(volta ? 190 : 340))]
  const rosto = livro.querySelector('.rosto>div')
  if (rosto) l.push(rosto.animate(passos({ transform: 'perspective(1400px) rotateY(82deg)', opacity: 0 }, { transform: 'perspective(1400px) rotateY(0deg)', opacity: 1 }), tempo(volta ? 150 : 320, volta ? 0 : 110)))
  return Promise.all(l.map((a) => a.finished)).catch(() => {})
}
