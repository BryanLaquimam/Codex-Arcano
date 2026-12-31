import { expect, it } from 'vitest'
import { FOLHAS, vFolha } from '@shared/folha'

it('só aceita os tamanhos de papel da lista', () => {
  for (const f of Object.keys(FOLHAS)) expect(vFolha(f)).toBe(f)
  for (const f of ['a4', 'toString', '', undefined, { width: 1 }]) expect(() => vFolha(f)).toThrow('papel')
})
