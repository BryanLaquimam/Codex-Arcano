// O clima de cada dia. O aplicativo e o módulo do Foundry usam este mesmo arquivo, então o mesmo dia dá sempre o mesmo clima nos dois.
/** icone: a área cheia e o traço, em 24 × 24, desenhados para o aplicativo. cena é a animação do próprio Foundry; vazio quer dizer céu sem animação */
export const CLIMAS = {
  limpo: { nome: 'Céu limpo', texto: 'Sol aberto e boa visão ao longe.', icone: ['M7.300 12a4.700 4.700 0 1 0 9.400 0a4.700 4.700 0 1 0-9.400 0z', 'M12 1.500v3M12 19.500v3M1.500 12h3M19.500 12h3M4.600 4.600l2.100 2.100M17.300 17.300l2.100 2.100M19.400 4.600l-2.100 2.100M6.700 17.300l-2.100 2.100'], cena: '' },
  nuvens: { nome: 'Sol entre nuvens', texto: 'Nuvens soltas passam e o sol vai e volta.', icone: ['M8.500 20.500a4 4 0 0 1-.4-7.980A5.500 5.500 0 0 1 18.800 12a4.300 4.300 0 0 1-.1 8.500z', 'M4.800 11.500a4.500 4.500 0 1 1 7.600-4.600M8 1.500v1.300M1.500 8h1.300M3.400 3.400l1 1M12.600 3.400l-1 1'], cena: '' },
  nublado: { nome: 'Nublado', texto: 'Céu fechado e luz cinzenta o dia todo.', icone: ['M7 20a4.500 4.500 0 0 1-.5-8.970A6 6 0 0 1 18 10a5 5 0 0 1 .5 10z', 'M9.500 5.200a4.500 4.500 0 0 1 8-.2 3.800 3.800 0 0 1 4.300 3.500'], cena: '' },
  neblina: { nome: 'Neblina', texto: 'A névoa cobre tudo. Vultos só aparecem de perto.', icone: ['', 'M4 6.500c2.500-1.500 4.500 1.500 7 0s4.500 1.500 7 0M2.500 11h12M18 11h3.500M2.500 15.500h4M10 15.500h11.500M6 20h11'], cena: 'fog' },
  vento: { nome: 'Vento forte', texto: 'Rajadas arrancam folhas e apagam chamas descuidadas.', icone: ['M18.500 14.500c.3-2.500 1.800-3.800 4-4 0 2.500-1.500 4-4 4z', 'M2 8h11.500a3 3 0 1 0-3-3M2 12.500h13M2 17h9.500a2.500 2.500 0 1 1-2.500 2.500M16.500 16.500l2-2'], cena: 'leaves' },
  chuva: { nome: 'Chuva', texto: 'Chove sem parar. A estrada vira lama.', icone: ['M7 14.500a4 4 0 0 1-.4-7.980A5.500 5.500 0 0 1 17.300 6a4.300 4.300 0 0 1 .4 8.500z', 'M8 17.500l-1.200 3.500M12.600 17.500l-1.200 3.500M17.200 17.500L16 21'], cena: 'rain' },
  tempestade: { nome: 'Tempestade', texto: 'Trovões, água pesada e vento. Melhor achar abrigo.', icone: ['M7 14.500a4 4 0 0 1-.4-7.980A5.500 5.500 0 0 1 17.300 6a4.300 4.300 0 0 1 .4 8.500z', 'M12.800 12L9.500 17h4.300L10.800 22M6.500 17.500L5.500 20.500M18.300 17.500l-1 3'], cena: 'rainStorm' },
  calor: { nome: 'Calor forte', texto: 'O ar treme de tão quente. A água acaba mais rápido.', icone: ['M10 13.800V5a2.500 2.500 0 0 1 5 0v8.800a4.500 4.500 0 1 1-5 0z', 'M12.500 8v9M12.500 17.500v.2M3 7c1.500 1.300-1.500 2.700 0 4s-1.500 2.700 0 4M19.500 5h2.500M19.500 9h2.500'], cena: '' },
  neve: { nome: 'Neve', texto: 'Flocos caem devagar e cobrem os rastros.', icone: ['', 'M12 2v20M3.300 7l17.400 10M20.700 7L3.300 17M9.500 3.500L12 6l2.500-2.500M9.500 20.500L12 18l2.500 2.500M3.500 10.500L7 9.200 6.200 5.500M20.500 13.500L17 14.800l.8 3.700M3.500 13.500L7 14.800l-.8 3.700M20.500 10.500L17 9.200l.8-3.700'], cena: 'snow' },
  nevasca: { nome: 'Nevasca', texto: 'Neve e vento cortante. Mal se enxerga a própria mão.', icone: ['', 'M2 7.500h9.500a2.700 2.700 0 1 0-2.700-2.700M2 12h6M2 16.500h4M15.500 10v12M10.300 13l10.400 6M20.700 13l-10.400 6'], cena: 'blizzard' }
}
/** Como é o tempo numa estação: a chance de cada clima e a faixa de temperatura */
export const ARES = {
  ameno: { nome: 'Ameno', graus: [13, 25], pesos: { limpo: 32, nuvens: 25, nublado: 15, neblina: 6, vento: 7, chuva: 12, tempestade: 3 } },
  quente: { nome: 'Quente', graus: [23, 34], pesos: { limpo: 34, nuvens: 20, nublado: 7, vento: 4, chuva: 11, tempestade: 10, calor: 14 } },
  frio: { nome: 'Frio', graus: [-5, 9], pesos: { limpo: 17, nuvens: 15, nublado: 20, neblina: 9, vento: 9, chuva: 6, neve: 19, nevasca: 5 } },
  chuvoso: { nome: 'Chuvoso', graus: [17, 27], pesos: { limpo: 8, nuvens: 14, nublado: 20, neblina: 8, vento: 4, chuva: 32, tempestade: 14 } },
  seco: { nome: 'Seco', graus: [19, 35], pesos: { limpo: 45, nuvens: 16, nublado: 5, vento: 16, chuva: 2, calor: 16 } }
}
const PALPITE = [[/chuv|mon[cç]|[aá]gua/, 'chuvoso'], [/sec[ao]|estiagem|poeira/, 'seco'], [/ver[aã]o|quente|calor|sol/, 'quente'], [/inverno|fri[ao]|gelo|neve/, 'frio']]
/** O que a pessoa escolheu ou, sem escolha, o que o nome da estação sugere */
export const arDe = (s) => (s?.ar && Object.hasOwn(ARES, s.ar) ? s.ar : PALPITE.find(([re]) => re.test((s?.name ?? '').toLowerCase()))?.[1] ?? 'ameno')
/** De 0 a 1, sempre igual para a mesma semente, o mesmo dia e o mesmo assunto */
function dado(seed, n, assunto) {
  let h = Math.imul(seed ^ 0x9e3779b9, 2654435761) ^ Math.imul(n | 0, 1597334677) ^ Math.imul(assunto, 3812015801)
  h = Math.imul(h ^ (h >>> 16), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
/** r vai de 0 a 1 */
export function escolher(ar, r, fora) {
  const l = Object.entries(ARES[ar].pesos).filter(([k]) => k !== fora)
  let x = r * l.reduce((t, [, p]) => t + p, 0)
  for (const [k, p] of l) if ((x -= p) < 0) return k
  return l[0][0]
}
/** weather: { seed, fixed }. n: número corrido do dia. d: a data. est: a estação do dia */
export function climaDoDia(weather, n, d, est) {
  const ar = arDe(est)
  // Um dia em cada três continua o clima da véspera, para a chuva durar mais de um dia
  let de = n
  while (n - de < 4 && dado(weather.seed, de, 1) < 0.34) de--
  const sorteado = escolher(ar, dado(weather.seed, de, 2))
  const kind = weather.fixed?.find((f) => f.date.y === d.y && f.date.m === d.m && f.date.d === d.d && Object.hasOwn(CLIMAS, f.kind))?.kind ?? sorteado
  const [a, b] = ARES[ar].graus
  let graus = Math.round(a + dado(weather.seed, n, 3) * (b - a))
  if (kind === 'neve') graus = Math.min(graus, 1)
  if (kind === 'nevasca') graus = Math.min(graus, 0) - 5
  if (kind === 'chuva' || kind === 'tempestade') graus = Math.max(graus - 3, 3)
  if (kind === 'calor') graus = Math.max(graus, b) + 3
  return { kind, sorteado, graus, ar }
}
