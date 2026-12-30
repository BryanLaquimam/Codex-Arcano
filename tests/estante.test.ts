import { describe, expect, it } from 'vitest'
import { blankFicha, type Categoria, type Ficha } from '@shared/compendio'
import { agrupar, eixoInicial, eixos, escreverOnde, exibir, facetas, filtrar, lerOnde, letreiro, naFicha } from '@shared/estante'

let n = 0
const ficha = (cat: string, campos: Record<string, string>): Ficha => ({ ...blankFicha(cat, `f${++n}`, `Ficha ${n}`), fields: Object.entries(campos).filter(([, v]) => v).map(([label, value]) => ({ label, value })) })
const varias = (q: number, cat: string, campos: (i: number) => Record<string, string>) => Array.from({ length: q }, (_, i) => ficha(cat, campos(i)))
const gira = (l: string[], i: number) => l[i % l.length]
const cat = (fields: string[]): Categoria => ({ id: 'x', label: 'X', one: 'X', fields })
const escolha = (l: Ficha[], c: Categoria) => eixoInicial(eixos(l, c))
const resumo = (l: Ficha[], label: string) => agrupar(l, label).map((g) => [g.nome, g.itens.length])

describe('famílias de itens', () => {
  const itens = [
    ...['Weapon, martial Longsword', 'Weapon, martial Longsword', 'Weapon, simple Club', 'Melee weapon, martial weapon', 'Armor, heavy armor (Plate)', 'Armor, light armor (Leather)', 'Shield', 'Heavy armor', 'Potion', 'Poção', 'Ring', 'Wand', 'Wondrous Item', 'Engenhoca'].map((Tipo, i) => ficha('itens', { Tipo, Raridade: gira(['Very Rare', 'Common', 'Uncommon'], i) })),
    ficha('itens', {})
  ]
  it('junta os tipos parecidos e deixa os desconhecidos como estão', () => {
    expect(resumo(itens, 'Tipo')).toEqual([['Anéis', 1], ['Armaduras e escudos', 4], ['Armas', 4], ['Engenhoca', 1], ['Itens maravilhosos', 1], ['Poções', 2], ['Varinhas', 1], ['Sem Tipo', 1]])
  })
  it('não mexe nas fichas', () => {
    const antes = JSON.stringify(itens)
    for (const g of agrupar(itens, 'Tipo')) facetas(g.itens, cat(['Tipo', 'Raridade']), { label: 'Tipo', grupo: g })
    expect(JSON.stringify(itens)).toBe(antes)
  })
  it('raridade segue a ordem dela, não a do alfabeto', () => {
    expect(agrupar(itens, 'Raridade').map((g) => g.nome)).toEqual(['Comum', 'Incomum', 'Muito raro', 'Sem Raridade'])
  })
  it('dentro de Armas dá para separar de novo pelo tipo', () => {
    const l = [...varias(6, 'itens', () => ({ Tipo: 'Weapon, martial Longsword', Raridade: 'Rare' })), ...varias(6, 'itens', () => ({ Tipo: 'Weapon, simple Club', Raridade: 'Common' })), ficha('itens', { Tipo: 'Potion' })]
    const grupo = agrupar(l, 'Tipo')[0]
    const f = facetas(grupo.itens, cat(['Tipo', 'Raridade']), { label: 'Tipo', grupo })
    expect(f.map((x) => [x.label, x.opcoes.map((o) => o.nome)])).toEqual([['Raridade', ['Comum', 'Raro']], ['Tipo', ['Martial Longsword', 'Simple Club']]])
    expect(filtrar(grupo.itens, { [f[1].id]: 'Weapon, simple Club' })).toHaveLength(6)
    expect(filtrar(grupo.itens, { Raridade: 'raro' })).toHaveLength(6)
    expect(filtrar(grupo.itens, { Raridade: 'raro', [f[1].id]: 'Weapon, simple Club' })).toEqual([])
  })
})

describe('escolha do agrupamento', () => {
  it('magias por nível, com os truques antes e os números em ordem', () => {
    const l = varias(110, 'magias', (i) => ({ Nível: gira(['10', '2', 'Truque', '1'], i), Escola: gira(['Evocation', 'Illusion', 'Necromancy'], i), Alcance: `${i} m` }))
    const e = escolha(l, cat(['Nível', 'Escola', 'Alcance']))!
    expect([e.label, e.grupos.map((g) => g.nome)]).toEqual(['Nível', ['Truques', 'Nível 1', 'Nível 2', 'Nível 10']])
    expect(eixos(l, cat(['Nível', 'Escola', 'Alcance'])).map((x) => x.label)).toEqual(['Nível', 'Escola'])
  })
  it('criaturas por tipo: respostas demais no ND não viram a primeira escolha, mas continuam disponíveis', () => {
    const l = varias(280, 'criaturas', (i) => ({ ND: String(i % 28), Tipo: gira(['Beast', 'dragon (red)', 'Dragon', 'Undead', 'Fey'], i) }))
    expect(escolha(l, cat(['ND', 'Tipo']))).toMatchObject({ label: 'Tipo', grupos: [{ nome: 'Dragões' }, { nome: 'Fadas' }, { nome: 'Feras' }, { nome: 'Mortos-vivos' }] })
    expect(eixos(l, cat(['ND', 'Tipo'])).map((x) => x.label)).toEqual(['ND', 'Tipo'])
  })
  it('lista separada por vírgula não é família: Mago, Clérigo não vira só Mago', () => {
    const l = varias(40, 'magias', (i) => ({ Classes: gira(['Mago, Clérigo', 'Clérigo, Mago', 'Mago', 'Clérigo'], i) }))
    expect(agrupar(l, 'Classes').map((g) => g.nome)).toEqual(['Clérigo', 'Clérigo, Mago', 'Mago', 'Mago, Clérigo'])
  })
  it('serve para um sistema que não é D&D', () => {
    const c = cat(['Custo', 'Alcance', 'Trilha', 'Círculo'])
    const poderes = varias(60, 'rituais', (i) => ({ Custo: `${i} de sangue`, Alcance: i % 9 ? '' : 'Toque', Trilha: gira(['Ossos', 'Marés', 'Cinzas', 'Espelhos'], i), Círculo: gira(['Externo', 'Interno'], i) }))
    const e = escolha(poderes, c)!
    expect([e.label, e.grupos.map((g) => g.nome)]).toEqual(['Trilha', ['Cinzas', 'Espelhos', 'Marés', 'Ossos']])
    expect(facetas(e.grupos[0].itens, c, { label: 'Trilha', grupo: e.grupos[0] })).toEqual([])
    // Só um campo serve, com duas respostas: ainda é melhor que uma lista corrida
    expect(escolha(poderes, cat(['Custo', 'Círculo']))?.label).toBe('Círculo')
  })
  it('categoria pequena, sem campos ou sem campo bom abre direto nas fichas', () => {
    const c = cat(['Trilha'])
    expect(escolha(varias(11, 'x', (i) => ({ Trilha: gira(['A', 'B'], i) })), c)).toBeUndefined()
    expect(escolha(varias(50, 'x', () => ({})), cat([]))).toBeUndefined()
    expect(escolha(varias(50, 'x', () => ({ Trilha: 'Única' })), c)).toBeUndefined()
    expect(escolha(varias(50, 'x', (i) => ({ Trilha: `Resposta ${i}` })), c)).toBeUndefined()
    expect(escolha(varias(50, 'x', (i) => ({ Trilha: i < 9 ? gira(['A', 'B'], i) : '' })), c)).toBeUndefined()
    expect(eixos(varias(50, 'x', () => ({})), undefined)).toEqual([])
  })
})
it('nenhuma ficha se perde nem se repete, em qualquer campo', () => {
  const l = varias(90, 'x', (i) => ({ A: gira(['1/4', '3', '', 'Weapon, x (y)', '(só isso)', 'ring'], i) }))
  const todos = agrupar(l, 'A').flatMap((g) => g.itens)
  expect([todos.length, new Set(todos).size]).toEqual([90, 90])
})
it('o nome quebra nas palavras e cabe na lombada', () => {
  expect([letreiro('Magias'), letreiro('Armaduras e escudos'), letreiro('Um livro de nome grande demais para a lombada')]).toEqual([['Magias'], ['Armaduras e', 'escudos'], ['Um livro de', 'nome grande', 'demais para a…']])
  expect(letreiro('dd-5e-livro-do-jogador-fundo-branco')).toEqual(['dd 5e livro', 'do jogador', 'fundo branco'])
  for (const x of ['a-b'.repeat(40), 'x'.repeat(90), 'livro ' + 'y'.repeat(60)]) expect(Math.max(...letreiro(x).map((y) => y.length))).toBeLessThanOrEqual(18)
})
it('o lugar na estante vai e volta, mesmo com barra e acento', () => {
  const o = { cat: 'criaturas', label: 'ND / nível', key: '1/4 é' }
  expect(lerOnde(escreverOnde(o))).toEqual(o)
  expect(lerOnde(escreverOnde({ cat: 'magias', label: 'Nível', key: '' }))).toEqual({ cat: 'magias', label: 'Nível', key: '' })
  expect([lerOnde(escreverOnde({ cat: 'magias' })), lerOnde()]).toEqual([{ cat: 'magias', label: undefined, key: undefined }, {}])
  expect([exibir('Rare'), exibir('Dragon'), exibir('Aço negro')]).toEqual(['Raro', 'Dragões', 'Aço negro'])
  expect([naFicha('Rare'), naFicha('Dragon')]).toEqual(['Raro', 'Dragon'])
})
