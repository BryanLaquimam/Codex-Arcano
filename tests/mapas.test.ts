import { describe, expect, it } from 'vitest'
import { blank, fromFile, pastasDeMapas, toFile, type Entity } from '@shared/modelo'
import { vEntity } from '@shared/validar'

const mapa = (id: string, p: Partial<Entity> = {}) => ({ ...blank('mapa', id, id), ...p })
const nomes = (l: Entity[]) => pastasDeMapas(l).map((p) => [p.nome, p.itens.map((e) => e.id)])

describe('pastas de mapas', () => {
  it('usa a primeira etiqueta até alguém escolher, e cada mapa fica numa pasta só', () => {
    expect(nomes([mapa('a', { tags: ['Batalha', 'Floresta'] }), mapa('b', { tags: ['Batalha'], pasta: 'Viagem' }), mapa('c'), mapa('d', { tags: ['Batalha'], pasta: '' }), blank('nota', 'n', 'n')]))
      .toEqual([['Batalha', ['a']], ['Viagem', ['b']], ['Sem pasta', ['c', 'd']]])
  })
  it('acento, maiúscula e espaço não criam outra pasta', () => {
    expect(nomes([mapa('a', { pasta: 'Exploração' }), mapa('b', { tags: ['exploracao'] }), mapa('c', { pasta: ' Exploração ' })])).toEqual([['Exploração', ['a', 'b', 'c']]])
  })
  it('a pasta passa pela trava e volta do arquivo, também quando é "Sem pasta"', () => {
    for (const pasta of ['Viagem', '']) expect(fromFile(toFile(vEntity(mapa('a', { pasta })))).pasta).toBe(pasta)
    expect(fromFile(toFile(mapa('a')))).not.toHaveProperty('pasta')
    expect(() => vEntity({ ...mapa('a'), pasta: 5 })).toThrow()
  })
})
