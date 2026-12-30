import { ICONES, type Nome } from '../icones'

/** Ícone do pacote do aplicativo. Sozinho ele é enfeite; o botão em volta é que diz o nome para leitores de tela. */
export function Icone({ n, cor, dica }: { n: Nome; cor?: string; dica?: string }) {
  const [area, traco] = ICONES[n]
  return (
    <svg className={'icone' + (area ? '' : ' so') + (cor ? ` cor-${cor}` : '')} viewBox="0 0 24 24" aria-hidden={dica ? undefined : true} role={dica ? 'img' : undefined} aria-label={dica}>
      {dica && <title>{dica}</title>}
      {/* O traço que passa por fora da área tem cor própria no tema de silhueta cheia */}
      {area && <><clipPath id={'ic-' + n}><path d={area} /></clipPath><path className="fora" d={traco} /><path className="ar" d={area} /><path className="tr dentro" d={traco} clipPath={`url(#ic-${n})`} /></>}
      <path className="tr todo" d={traco} />
    </svg>
  )
}
