/** Os tamanhos de papel que a impressão das cartas aceita */
export const FOLHAS = { A4: 'A4', Letter: 'Carta', A5: 'A5' } as const
export type Folha = keyof typeof FOLHAS
export const vFolha = (v: unknown): Folha => { if (typeof v !== 'string' || !Object.hasOwn(FOLHAS, v)) throw new Error('Tamanho de papel desconhecido'); return v as Folha }
