import { afterAll, describe, expect, it } from 'vitest'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { Biblioteca } from '../src/main/biblioteca'
import { vWorld } from '@shared/validar'
import { blank, freeId, fromFile, playedMs, relsOf, slug, toFile, toggleWho, type Entity } from '@shared/modelo'

const root = mkdtempSync(join(tmpdir(), 'mundos-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))
const w = { name: 'Terra Média', tagline: '', system: '', theme: 'arte', color: '#fff' }

describe('arquivo', () => {
  it('volta igual, com texto complicado', () => {
    const e: Entity = { ...blank('personagem', 'ana', 'Ana: "a #1"'), body: '---\ntexto\n---\n\n# oi\n', fields: [{ label: 'Fala', value: 'linha\n- outra: x\n  # y' }], facts: [{ text: 'f', who: 'mesa' }, { text: 'g', who: ['b'] }], links: [{ to: 'b', why: '', who: [] }] }
    expect(fromFile(toFile(e))).toEqual(e)
    expect(fromFile(toFile(e).replace(/\n/g, '\r\n'))).toEqual(e)
    for (const k of ['sessao', 'mapa', 'musica'] as const) expect(fromFile(toFile(blank(k, 'x', 'X')))).toMatchObject({ kind: k })
    expect(() => fromFile('qualquer coisa')).toThrow()
  })
  it('identificadores seguros', () => {
    expect(slug('Ação & Reação!')).toBe('acao-reacao')
    expect(slug('CON')).toBe('item-con')
    expect(slug('東京')).toBe('item-novo')
    expect(freeId('Ana', (x) => ['ana', 'ana-2'].includes(x))).toBe('ana-3')
  })
  it('quem sabe, ligações e relógio', () => {
    expect(toggleWho(['a'], 'b', ['a', 'b'])).toBe('mesa')
    expect(toggleWho('mesa', 'a', ['a', 'b'])).toEqual(['b'])
    const a = { ...blank('lugar', 'a', 'A'), links: [{ to: 'b', why: 'x', who: [] }] }, b = blank('lugar', 'b', 'B')
    expect(relsOf(b, [a, b])).toMatchObject([{ id: 'a', why: 'x', mine: false }])
    expect(playedMs({ elapsedMs: 5, since: 100, target: 1 }, 110)).toBe(15)
    expect(playedMs({ elapsedMs: 5, since: 1, target: 1 }, 1e9)).toBe(5)
  })
})

describe('biblioteca', () => {
  it('mundos separados, com o mesmo nome e os mesmos itens', async () => {
    const lib = new Biblioteca(join(root, 'a'))
    const [x, y] = [await lib.createWorld(w), await lib.createWorld(w)]
    expect([x.id, y.id]).toEqual(['terra-media', 'terra-media-2'])
    await lib.save(x.id, blank('lugar', 'vila', 'Vila X'))
    await lib.save(y.id, blank('lugar', 'vila', 'Vila Y'))
    expect((await lib.open(x.id)).entities.map((e) => e.name)).toEqual(['Vila X'])
    expect((await lib.worlds()).worlds.length).toBe(2)
  })
  it('muda o nome e tira a capa sem mudar a pasta nem o conteúdo', async () => {
    const lib = new Biblioteca(join(root, 'nome'))
    const m = await lib.createWorld({ ...w, color: '#ffffff', cover: 'capa.png' })
    await lib.save(m.id, blank('lugar', 'vila', 'Vila'))
    await lib.saveWorld(vWorld({ ...m, name: '  Vale Aceso ', cover: undefined }))
    const { worlds } = await lib.worlds()
    expect(worlds).toHaveLength(1)
    expect(worlds[0]).toMatchObject({ id: m.id, name: 'Vale Aceso' })
    expect(worlds[0].cover).toBeUndefined()
    expect((await lib.open(m.id)).entities.map((e) => e.name)).toEqual(['Vila'])
    expect(() => vWorld({ ...m, name: '  ' })).toThrow('nome')
  })
  it('guarda a versão anterior, muda de seção e não perde gravações seguidas', async () => {
    const lib = new Biblioteca(join(root, 'b'))
    const x = await lib.createWorld(w)
    const e = blank('lugar', 'vila', 'Um')
    await lib.save(x.id, e)
    await Promise.all(['Dois', 'Três', 'Quatro'].map((name) => lib.save(x.id, { ...e, name })))
    expect((await lib.open(x.id)).entities[0].name).toBe('Quatro')
    expect(readdirSync(join(lib.dir(x.id), '.historico', 'vila')).length).toBeGreaterThan(0)
    await lib.save(x.id, { ...e, kind: 'faccao', name: 'Cinco' }, 'lugar')
    expect((await lib.open(x.id)).entities.map((q) => [q.kind, q.name])).toEqual([['faccao', 'Cinco']])
  })
  it('arquivo estragado vira aviso e continua no disco', async () => {
    const lib = new Biblioteca(join(root, 'c'))
    const x = await lib.createWorld(w)
    await lib.save(x.id, blank('nota', 'boa', 'Boa'))
    const bad = join(lib.dir(x.id), 'nota', 'ruim.md')
    writeFileSync(bad, 'oi')
    const r = await lib.open(x.id)
    expect(r.entities.length).toBe(1)
    expect(r.problems.length).toBe(1)
    expect(readFileSync(bad, 'utf8')).toBe('oi')
  })
  it('recusa caminhos para fora do mundo', async () => {
    const lib = new Biblioteca(join(root, 'd'))
    expect(() => lib.dir('..')).toThrow()
    expect(() => lib.image('x', '../a.png')).toThrow()
    expect(() => lib.image('x', '..\\a.png')).toThrow()
    await expect(lib.save('x', blank('nota', '../../a', 'x'))).rejects.toThrow()
    const x = await lib.createWorld(w)
    const n = await lib.addImage(x.id, 'Foto', 'PNG', new Uint8Array([1]))
    expect(await lib.addImage(x.id, 'Foto', 'png', new Uint8Array([2]))).not.toBe(n)
    expect(existsSync(lib.image(x.id, n))).toBe(true)
  })
})
