import { describe, expect, it } from 'vitest'
import { blank, comCadeado, eSessao, fromFile, levarCadeado, pastasDe, porCadeado, temCadeado, toFile, type ComPasta, type Entity } from '@shared/modelo'
import { paraJogadores } from '@shared/jogadores'
import { vEntity, vWorld } from '@shared/validar'

const mapa = (id: string, p: Partial<Entity> = {}) => ({ ...blank('mapa', id, id), ...p })
const item = (kind: ComPasta, id: string, p: Partial<Entity> = {}) => ({ ...blank(kind, id, id), ...p })
const nomes = (l: Entity[], kind: ComPasta = 'mapa') => pastasDe(l, kind).map((p) => [p.nome, p.itens.map((e) => e.id)])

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

describe('discos da trilha', () => {
  it('um disco por clima; sessão nunca vira disco, mesmo quando é a primeira etiqueta', () => {
    expect(nomes([
      item('musica', 'a', { tags: ['Calmo'] }), item('musica', 'b', { tags: ['Sessão 01', 'Batalha'] }), item('musica', 'c', { tags: ['Batalha', 'Sessão 02'] }),
      item('musica', 'd', { tags: ['Sessão 01'] }), item('musica', 'e'), item('nota', 'n', { tags: ['Calmo'] })
    ], 'musica')).toEqual([['Batalha', ['b', 'c']], ['Calmo', ['a']], ['Sem clima', ['d', 'e']]])
  })
  it('o clima escolhido vale mais que as etiquetas, e vazio é sem clima', () => {
    expect(nomes([item('musica', 'a', { tags: ['Calmo'], pasta: 'Tensão' }), item('musica', 'b', { tags: ['Calmo'], pasta: '' })], 'musica')).toEqual([['Tensão', ['a']], ['Sem clima', ['b']]])
  })
  it('reconhece a etiqueta de sessão escrita de vários jeitos', () => {
    for (const t of ['Sessão 01', 'sessao 2', ' Sessão', 'SESSÃO 10']) expect(eSessao(t)).toBe(true)
    for (const t of ['Calmo', 'Possessão', 'Sessões antigas', '']) expect(eSessao(t)).toBe(false)
  })
})

describe('pastas de notas', () => {
  it('nas notas a sessão continua sendo pasta', () => {
    expect(nomes([item('nota', 'a', { tags: ['Sessão 01', 'Regras'] }), item('nota', 'b', { tags: ['Regras'] })], 'nota')).toEqual([['Regras', ['b']], ['Sessão 01', ['a']]])
  })
  it('o cadeado vale para a pasta inteira, com qualquer acento, e só nas notas', () => {
    const w = { locks: ['misterios'] }
    expect(comCadeado(w, item('nota', 'a', { tags: ['Mistérios'] }))).toBe(true)
    expect(comCadeado(w, item('nota', 'b', { pasta: ' MISTERIOS ' }))).toBe(true)
    expect(comCadeado(w, item('nota', 'c', { tags: ['Mistérios'], pasta: 'Regras' }))).toBe(false)
    expect(comCadeado(w, item('mapa', 'd', { tags: ['Mistérios'] }))).toBe(false)
    expect(comCadeado({}, item('nota', 'e', { tags: ['Mistérios'] }))).toBe(false)
    expect(temCadeado({ locks: [''] }, '')).toBe(false)
  })
  it('põe, tira e leva o cadeado quando a pasta muda de nome', () => {
    expect(porCadeado(undefined, 'a', true)).toEqual(['a'])
    expect(porCadeado(['a'], 'a', true)).toEqual(['a'])
    expect(porCadeado(['a'], 'a', false)).toBeUndefined()
    expect(porCadeado(undefined, '', true)).toBeUndefined()
    expect(levarCadeado({ locks: ['a', 'b'] }, 'a', 'c')).toEqual(['b', 'c'])
    expect(levarCadeado({ locks: ['a', 'b'] }, 'a', 'b')).toEqual(['b'])
    expect(levarCadeado({ locks: ['b'] }, 'a', 'b')).toEqual(['b'])
    expect(levarCadeado({ locks: ['a'] }, 'a', 'a')).toEqual(['a'])
  })
  it('o cadeado passa pela trava e não vai para os jogadores', () => {
    const w = { id: 'm', name: 'M', tagline: '', system: '', theme: 'livro', color: '#ffffff', created: 1, locks: ['misterios'] }
    expect(vWorld(w)).toEqual(w)
    expect(vWorld({ ...w, locks: undefined })).not.toHaveProperty('locks')
    expect(() => vWorld({ ...w, locks: 'misterios' })).toThrow()
    expect(paraJogadores(w, [], new Set()).world).not.toHaveProperty('locks')
  })
})
