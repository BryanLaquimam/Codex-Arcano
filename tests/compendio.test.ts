import { afterAll, describe, expect, it } from 'vitest'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { Compendio } from '../src/main/acervo'
import { Biblioteca } from '../src/main/biblioteca'
import { acharFichas, blankFicha, encaixar, MODELOS, numero, val } from '@shared/compendio'
import { de5etools, doOpen5e, limpar, texto } from '@shared/importar'
import { acharTitulo, campos, juntar, linhas, parecidas, procurarLivro, type Linha } from '@shared/livro'
import { vCats, vFicha } from '@shared/validar'

const root = mkdtempSync(join(tmpdir(), 'comp-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))
const magia = { name: 'Fagulha', source: 'X', page: 7, level: 3, school: 'V', time: [{ number: 1, unit: 'action' }], range: { type: 'point', distance: { type: 'feet', amount: 90 } }, components: { v: true, m: 'a {@item torch|phb}' }, duration: [{ type: 'timed', duration: { type: 'minute', amount: 1 }, concentration: true }], entries: ['Takes {@damage 8d6} fire, {@dc 15}.', { type: 'list', items: ['a', 'b'] }] }
const bicho = { name: 'Lobo', source: 'X', size: ['M'], type: { type: 'beast', tags: ['wolf'] }, ac: [{ ac: 13, from: ['{@item hide armor|phb}'] }], hp: { average: 11, formula: '2d8 + 2' }, speed: { walk: 40 }, str: 12, dex: 15, con: 12, int: 3, wis: 12, cha: 6, cr: '1/4', action: [{ name: 'Bite {@recharge 5}', entries: ['{@atk mw} {@hit 4} to hit. {@h}7 ({@damage 2d4 + 2}) piercing.'] }] }

describe('5etools', () => {
  it('magia e criatura', () => {
    const r = de5etools([{ spell: [magia], monster: [bicho], _meta: {} }])
    const [m, b] = r.fichas
    expect(m).toMatchObject({ cat: 'magias', page: 7, source: 'X' })
    expect(['Nível', 'Escola', 'Tempo', 'Alcance', 'Componentes', 'Duração'].map((k) => val(m, k))).toEqual(['3', 'Evocation', '1 action', '90 feet', 'V, M (a torch)', 'Concentration, up to 1 minute'])
    expect(m.text).toBe('Takes 8d6 fire, DC 15.\n\n- a\n- b')
    expect([val(b, 'CA'), val(b, 'ND'), val(b, 'Tipo')]).toEqual(['13 (hide armor)', '1/4', 'beast (wolf)'])
    expect(b.text).toContain('**Bite (Recharge 5–6).** *Melee Weapon Attack:* +4 to hit. *Hit:* 7 (2d4 + 2) piercing')
  })
  it('cópia simples entra, cópia com mudança fica de fora e é contada', () => {
    const r = de5etools([{ monster: [bicho, { name: 'Lobo Velho', source: 'X', _copy: { name: 'Lobo', source: 'X' }, cr: '1/2' }, { name: 'Z', source: 'X', _copy: { name: 'Lobo', source: 'X', _mod: {} } }, { name: 'W', source: 'X', _copy: { name: 'Falta', source: 'Q' } }], spellFluff: [], coisa: [{ name: 'a' }] }])
    expect(r.fichas.map((f) => f.name)).toEqual(['Lobo', 'Lobo Velho'])
    expect(val(r.fichas[1], 'ND')).toBe('1/2')
    expect([r.falta, r.ignorado]).toEqual([2, ['coisa']])
  })
  it('marcas aninhadas, tabela e lixo não quebram', () => {
    expect(limpar('{@note see {@spell fireball|phb|the ball}} {@b x}')).toBe('see the ball **x**')
    expect(texto({ type: 'table', colLabels: ['d6', 'X'], rows: [[{ type: 'cell', roll: { min: 1, max: 2 } }, 'a|b']] })).toBe('| d6 | X |\n| --- | --- |\n| 1–2 | a\\|b |')
    expect(de5etools([null, 3, { spell: 'x', monster: [null, { name: 'Só nome' }] }]).fichas).toHaveLength(1)
  })
})
it('open5e vira ficha', () => {
  const [f] = doOpen5e('creatures', 'srd-2014', [{ name: 'Goblin', challenge_rating: 0.25, type: { name: 'Humanoid' }, size: { name: 'Small' }, ability_scores: { strength: 8 }, actions: [{ name: 'Scimitar', desc: 'x', action_type: 'ACTION' }], speed: { walk: 30, unit: 'feet' } }])
  expect([val(f, 'ND'), val(f, 'Atributos'), f.text]).toEqual(['1/4', 'FOR 8 (-1)', '## Actions\n\n**Scimitar.** x'])
})
describe('livro', () => {
  const L = (t: string, size = 9, font = 'f1', p: 0 | 1 = 0): Linha => [t, size, font, p]
  const pagina = (n: number, ...l: Linha[]) => [L('MANUAL DO JOGO', 7), L('Capítulo', 7), ...l, L(String(n), 7), L('rodapé', 7)]
  const book = [
    pagina(1, L('Raio de Gelo', 12, 'f2'), L('Custo: 3 pontos'), L('Alcance: 9 metros'), L('Um raio con-', 9, 'f1', 1), L('gelante atinge o alvo.')),
    pagina(2, L('Muralha', 12, 'f2'), L('Custo: 5 pontos'), L('Ergue uma parede congelante.', 9, 'f1', 1), L('Passo do', 12, 'f2', 1), L('Vento', 12, 'f2'), L('Você anda no ar.')),
    pagina(3, L('CAPÍTULO 2', 20, 'f3'), L('Outro assunto.')), pagina(4, L('Mais texto.'))
  ]
  it('acha o título marcado e as outras partes iguais', () => {
    const i = acharTitulo(book[0], 'Raio  de gelo\nCusto: 3 pontos')
    expect(i).toBe(2)
    const r = parecidas(book, 1, i)
    expect(r.map((x) => [x.name, x.page])).toEqual([['Raio de Gelo', 1], ['Muralha', 2], ['Passo do Vento', 2]])
    expect(r[0].fields).toEqual([{ label: 'Custo', value: '3 pontos' }, { label: 'Alcance', value: '9 metros' }])
    expect(r[0].text).toBe('Um raio congelante atinge o alvo.')
    expect(r[2].text).toBe('Você anda no ar.')
  })
  it('título numerado no alto da página não é cabeçalho', () => {
    const p = [1, 2, 3, 4, 5].map((n) => [L('CABEÇALHO', 12, 'f2'), L(`Poder ${n}`, 12, 'f2', 1), L('Texto.'), L('Mais.'), L('Fim.')])
    expect(parecidas(p, 1, 1).map((x) => x.name)).toEqual(['Poder 1', 'Poder 2', 'Poder 3', 'Poder 4', 'Poder 5'])
  })
  it('procura sem ligar para acento, junta linhas e separa colunas', () => {
    expect(procurarLivro(book, 'capitulo 2').map((x) => x.page)).toEqual([3])
    expect(juntar([L('guarda-'), L('chuva azul')])).toBe('guarda-chuva azul')
    expect(campos([L('Texto corrido, sem campo nenhum.')]).fields).toEqual([])
    const it = (str: string, x: number, y: number, hasEOL = false) => ({ str, hasEOL, fontName: 'a', height: 10, width: str.length * 5, transform: [10, 0, 0, 10, x, y] })
    expect(linhas([it('Olá', 10, 100), it('mundo', 30, 100, true), it('segunda', 10, 88), it('coluna', 300, 100)], (x) => x).map((l) => l[0])).toEqual(['Olá mundo', 'segunda', 'coluna'])
  })
})
describe('no disco', () => {
  it('grava, muda de categoria, não duplica e copia entre mundos', async () => {
    const lib = new Biblioteca(root)
    const c = new Compendio(lib)
    const w = { name: 'A', tagline: '', system: '', theme: 'arte', color: '#ffffff' }
    const [a, b] = [(await lib.createWorld(w)).id, (await lib.createWorld(w)).id]
    await c.setCats(a, MODELOS[0].cats)
    const f = await c.save(a, blankFicha('magias', '', 'Luz'))
    expect(f.id).toBe('luz')
    const g = await c.save(a, { ...f, cat: 'itens' }, 'magias')
    expect((await c.open(a)).fichas.map((x) => x.cat + '/' + x.id)).toEqual(['itens/' + g.id])
    const r = await c.from5etools(a, [JSON.stringify({ spell: [magia] })])
    expect([r.added, (await c.from5etools(a, [JSON.stringify({ spell: [magia] })])).repeated]).toEqual([1, 1])
    const m = (await c.open(a)).fichas.find((x) => x.name === 'Fagulha')!
    expect([m.raw, m.hasRaw]).toEqual([undefined, true])
    // Editar não perde os dados originais, e marca que foi mexida
    const { hasRaw, ...clean } = m
    expect((await c.save(a, { ...clean, text: 'outro' }, 'magias')).edited).toBe(true)
    expect(JSON.parse(readFileSync(join(root, a, 'compendio', 'magias.json'), 'utf8'))[0].raw.kind).toBe('spell')
    await expect(c.setCats(a, [])).rejects.toThrow('ainda tem fichas')
    expect((await c.copy(b, a)).added).toBe(2)
    await expect(c.from5etools(a, ['{'])).rejects.toThrow('.json')
    const bk = await c.addBook(a, 'Meu Livro', new Uint8Array([1]), [[['oi', 9, 'f', 0]]], 1)
    expect([bk.scanned, existsSync(c.book(a, bk.id))]).toEqual([true, true])
    await c.dropBook(a, bk.id, async (p) => rmSync(p))
    expect((await c.open(a)).acervo.books).toEqual([])
  })
  it('recusa caminhos e nomes estranhos', () => {
    expect(() => vFicha({ ...blankFicha('../x', '', 'a') })).toThrow()
    expect(() => vFicha(blankFicha('magias', '', ' '))).toThrow()
    expect(() => vCats([{ id: 'compendio', label: 'a', one: 'a', fields: [] }])).toThrow()
    expect(encaixar([blankFicha('a', '', 'X'), blankFicha('a', '', 'x')], []).repetidas).toBe(1)
    expect([numero('1/4'), numero('Truque'), acharFichas([blankFicha('a', 'x', 'Bola de Fogo')], 'fogo').length]).toEqual([0.25, 0, 1])
  })
})

import { nomes, opcoes, parecidos, rolar, sortear } from '@shared/gerar'
describe('geradores', () => {
  const l = ['1/4', '1', '5'].map((v, i) => ({ ...blankFicha('criaturas', 'c' + i, 'C' + i), fields: [{ label: 'ND', value: v }] }))
  it('sorteia só o que cabe no pedido, com ou sem repetir', () => {
    const p = { cat: 'criaturas', by: {}, range: { field: 'ND', max: 1 }, n: 5, repeat: false }
    expect(sortear(l, p).map((x) => x.f.id).sort()).toEqual(['c0', 'c1'])
    expect(sortear(l, { ...p, repeat: true }).reduce((n, x) => n + x.n, 0)).toBe(5)
    expect(sortear(l, { ...p, cat: 'itens' })).toEqual([])
  })
  it('tabelas com faixas e nomes', () => {
    expect(opcoes('1-3 Chuva\n4: Sol\n- Neve\n00 Nada')).toEqual([{ t: 'Chuva', w: 3 }, { t: 'Sol', w: 1 }, { t: 'Neve', w: 1 }, { t: 'Nada', w: 1 }])
    expect([rolar('1-3 a\n4 b', () => 0.7), rolar('1-3 a\n4 b', () => 0.99), rolar('')]).toEqual(['a', 'b', ''])
    expect(nomes('duro', 8)).toHaveLength(8)
    expect(parecidos(['Ana'], 5)).toEqual([])
    const s = 'Mariela Corano Belmira Tormeno Liandra Sorrelo Marenia Corvane Belano Tormira Liano Sorana Marcela'.split(' ')
    const r = parecidos(s, 5)
    expect(r.length > 0 && r.every((x) => !s.includes(x))).toBe(true)
  })
})
