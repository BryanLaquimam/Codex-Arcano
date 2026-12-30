import { describe, expect, it } from 'vitest'
import { blank, fromFile, pastasDe, toFile, type Entity, type Kind, type Laco } from '@shared/modelo'
import { sessoesDe, sugerirAlbuns } from '@shared/albuns'

const faz = (kind: Kind, id: string, p: Partial<Entity> = {}): Entity => ({ ...blank(kind, id, id), ...p })
const gente = (id: string, p: Partial<Entity> = {}) => faz('personagem', id, p)
const liga = (...l: (string | [string, Laco])[]) => ({ links: l.map((x) => (typeof x === 'string' ? { to: x, why: '', who: [] } : { to: x[0], why: '', who: [], tipo: x[1] })) })
const ver = (l: Entity[]) => sugerirAlbuns(l).map((g) => [g.nome, g.itens.map((e) => e.id)])

describe('álbuns de personagens', () => {
  it('jogador não entra em álbum e sessão não vira álbum', () => {
    const l = [gente('a', { tags: ['Sessão 01', 'Corte'] }), gente('b', { tags: ['Sessão 02'] }), gente('c', { tags: ['Corte'], pj: true }), gente('d', { tags: ['Corte'], pasta: 'Porto' })]
    expect(pastasDe(l, 'personagem').map((p) => [p.nome, p.itens.map((e) => e.id)])).toEqual([['Corte', ['a']], ['Porto', ['d']], ['Sem álbum', ['b']]])
    expect(sessoesDe([...l, gente('e', { tags: ['Sessão 10', 'Sessão 9'] })])).toEqual(['Sessão 01', 'Sessão 02', 'Sessão 9', 'Sessão 10'])
  })
  it('desfazer volta o arquivo ao que era, sem o campo', () => {
    expect(fromFile(toFile({ ...gente('a', { pasta: 'Porto' }), pasta: undefined }))).not.toHaveProperty('pasta')
  })
})

describe('sugestão de álbuns', () => {
  it('usa a ligação de qualquer um dos dois lados', () => {
    expect(ver([faz('lugar', 'porto', liga('b')), gente('a', liga('porto')), gente('b')])).toEqual([['porto', ['a', 'b']]])
  })
  it('só entra quem está solto: nem jogador, nem quem tem álbum, nem quem ficou sem de propósito', () => {
    const p = liga('porto')
    expect(ver([faz('lugar', 'porto'), gente('a', p), gente('b', { ...p, tags: ['Sessão 01'] }), gente('c', { ...p, pj: true }), gente('d', { ...p, tags: ['Corte'] }), gente('e', { ...p, pasta: '' })])).toEqual([['porto', ['a', 'b']]])
  })
  it('cada um num álbum só: o que junta mais gente e, no empate, a facção', () => {
    expect(ver([faz('lugar', 'porto'), faz('faccao', 'guarda'), gente('a', liga('porto', 'guarda')), gente('b', liga('porto', 'guarda'))])).toEqual([['guarda', ['a', 'b']]])
    expect(ver([faz('lugar', 'porto'), faz('faccao', 'guarda'), gente('a', liga('porto', 'guarda')), gente('b', liga('porto', 'guarda')), gente('c', liga('porto'))])).toEqual([['porto', ['a', 'b', 'c']]])
  })
  it('inimigo e segredo não contam, mesmo com outra ligação do lado de lá', () => {
    expect(ver([faz('faccao', 'culto', liga('a', 'b')), gente('a', liga(['culto', 'segredo'])), gente('b', liga(['culto', 'inimigo'])), gente('c', liga(['culto', 'segredo']))])).toEqual([])
  })
  it('uma pessoa só não cria álbum, mas entra num que já existe, com o nome dele', () => {
    const l = [faz('lugar', 'porto', { name: 'Pôrto' }), gente('a', liga('porto'))]
    expect(ver(l)).toEqual([])
    expect(ver([...l, gente('b', { pasta: 'porto' })])).toEqual([['porto', ['a']]])
  })
  it('sem ligações, ou com ligações para história e gente, não inventa nada', () => {
    expect(ver([gente('a', liga('b', 'h', 'sumiu')), gente('b'), faz('historia', 'h', liga('a', 'b'))])).toEqual([])
    expect(ver([])).toEqual([])
  })
})
