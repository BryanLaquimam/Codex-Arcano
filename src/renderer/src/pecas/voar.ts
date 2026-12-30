export const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const SOLTA = 'cubic-bezier(.2,.8,.2,1)'
const visiveis = (grade: Element | null) => (grade ? [...grade.children].map((el) => ({ el, r: el.getBoundingClientRect() })).filter(({ r }) => r.top < innerHeight && r.bottom > 0).slice(0, 30) : [])
const fim = (l: Animation[]): Promise<unknown> => Promise.all(l.map((a) => a.finished)).catch(() => {})

/**
 * Os itens saem da pasta ou voltam para ela. Só mexe nos que estão à vista, e só com
 * translate, scale e opacity: não refaz o layout e não briga com o transform dos temas.
 */
export function voar(grade: Element | null, pasta: DOMRect, volta: boolean): Promise<unknown> {
  if (!grade || calmo()) return Promise.resolve()
  const x = pasta.left + pasta.width / 2, y = pasta.top + pasta.height / 2
  return fim(visiveis(grade).map(({ el, r }, i) => {
    const passos = [{ translate: `${x - r.left - r.width / 2}px ${y - r.top - r.height / 2}px`, scale: '.25', opacity: 0 }, { translate: '0px 0px', scale: '1', opacity: 1 }]
    return el.animate(volta ? passos.reverse() : passos, { duration: volta ? 170 : 300, delay: volta ? 0 : Math.min(i * 18, 200), easing: volta ? 'ease-in' : SOLTA, fill: volta ? 'forwards' : 'backwards' })
  }))
}

/** A capa vem do lugar em que foi clicada, o disco sai dela girando e as músicas entram ao lado. Na volta, ao contrário e mais rápido. */
export function girar(toca: Element | null, linhas: Element | null, capa: DOMRect, volta: boolean): Promise<unknown> {
  const peca = toca?.querySelector('.d-peca'), vinil = toca?.querySelector('.d-vinil'), sulcos = toca?.querySelector('.d-sulcos')
  if (!peca || !vinil || !sulcos || calmo()) return Promise.resolve()
  const r = peca.getBoundingClientRect()
  const la = { translate: `${capa.left - r.left}px ${capa.top - r.top}px`, scale: String(capa.width / r.width) }, aqui = { translate: '0px 0px', scale: '1' }
  const dentro = { translate: '0%' }, fora = { translate: getComputedStyle(vinil).translate }
  const l = visiveis(linhas)
  if (volta) return fim([
    vinil.animate([fora, dentro], { duration: 150, easing: 'ease-in', fill: 'forwards' }),
    peca.animate([aqui, la], { duration: 190, delay: 90, easing: 'ease-in-out', fill: 'forwards' }),
    ...l.map(({ el }) => el.animate([{ translate: '0px 0px', opacity: 1 }, { translate: '-24px 0px', opacity: 0 }], { duration: 130, easing: 'ease-in', fill: 'forwards' }))
  ])
  return fim([
    peca.animate([la, aqui], { duration: 300, easing: SOLTA, fill: 'backwards' }),
    vinil.animate([dentro, fora], { duration: 380, delay: 200, easing: SOLTA, fill: 'backwards' }),
    sulcos.animate([{ transform: 'rotate(-540deg)' }, { transform: 'rotate(0deg)' }], { duration: 1300, delay: 200, easing: 'cubic-bezier(.15,.6,.3,1)', fill: 'backwards' }),
    ...l.map(({ el }, i) => el.animate([{ translate: '-34px 0px', opacity: 0 }, { translate: '0px 0px', opacity: 1 }], { duration: 240, delay: 200 + Math.min(i * 22, 260), easing: SOLTA, fill: 'backwards' }))
  ])
}
