import { expect, it } from 'vitest'
import { blank, type Entity, type Fact, type Kind } from '@shared/modelo'
import { acharSegredos, escreverAonde, lerAonde, macosDe, sabe, segredosDe } from '@shared/segredos'

const com = (kind: Kind, id: string, facts: Fact[]): Entity => ({ ...blank(kind, id, id), facts })
const f = (text: string, who: Fact['who'] = []): Fact => ({ text, who })
const mundo = [com('nota', 'Regra', [f('vale em dobro')]), com('personagem', 'Zeca', [f('é espião', ['ana']), f('já contado', 'mesa'), f('  ')]), com('personagem', 'Água', [f('tem dívida'), f('mentiu')]), com('lugar', 'Doca 7', [f('já contado', 'mesa')])]

it('só entra o que a mesa inteira não sabe e tem texto', () => {
  expect(segredosDe(mundo).map((x) => [x.e.id, x.i])).toEqual([['Regra', 0], ['Zeca', 0], ['Água', 0], ['Água', 1]])
  expect([segredosDe([]), macosDe([])]).toEqual([[], []])
})
it('os maços seguem os tipos do aplicativo e pulam os vazios', () => {
  expect(macosDe(segredosDe(mundo)).map((m) => [m.kind, m.n, m.envelopes.map((v) => v.e.id)])).toEqual([['personagem', 3, ['Água', 'Zeca']], ['nota', 1, ['Regra']]])
})
it('filtra por quem sabe e procura no texto e no dono, sem ligar para acento', () => {
  const l = segredosDe(mundo), ids = (quem: string, q = '') => acharSegredos(l, quem, q).map((x) => x.e.facts[x.i].text)
  expect([ids('ninguem'), ids('alguem'), ids('ana'), ids('bia')]).toEqual([['vale em dobro', 'tem dívida', 'mentiu'], ['é espião'], ['é espião'], []])
  expect([ids('', 'agua divida'), ids('', 'ESPIAO'), ids('ninguem', 'espiao')]).toEqual([['tem dívida'], ['é espião'], []])
  expect([sabe('mesa', ''), sabe('mesa', 'alguem'), sabe([], '')]).toEqual([false, false, true])
})
it('o lugar vai e volta na rota, e rota estranha cai num lugar seguro', () => {
  expect(lerAonde(escreverAonde('lugar', 'doca-7'))).toEqual({ segredos: true, kind: 'lugar', id: 'doca-7' })
  expect([lerAonde(), lerAonde(escreverAonde()), lerAonde('segredos/nada/x')]).toEqual([{ segredos: false }, { segredos: true }, { segredos: true }])
})
