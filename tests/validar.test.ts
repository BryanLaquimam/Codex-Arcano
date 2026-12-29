import { describe, expect, it } from 'vitest'
import { imageExt, vEntity, vId, vImage, vUrl, vWorldNew } from '@shared/validar'
import { blank } from '@shared/modelo'

describe('pedidos da tela', () => {
  it('barra caminhos, endereços e imagens suspeitas', () => {
    for (const x of ['..', '../a', 'a/b', 'a\\b', 'C:', '', 'A', '.historico', 5, null]) expect(() => vId(x)).toThrow()
    for (const x of ['../a.png', 'a.svg', 'a.html', 'a.png/..', 'a.png:x', '.png']) expect(() => vImage(x)).toThrow()
    for (const x of ['file:///c:/x', 'javascript:alert(1)', 'http://a.com', 'https://u:p@a.com', 'ms-settings:', 'x']) expect(() => vUrl(x)).toThrow()
    expect(vUrl('https://youtu.be/abc')).toBe('https://youtu.be/abc')
  })
  it('aceita item bom e recusa item torto', () => {
    const e = { ...blank('sessao', 's', 'S'), play: { elapsedMs: 0, target: 210 } }
    expect(vEntity(e)).toEqual(e)
    expect(vEntity({ ...e, invasor: 1 })).not.toHaveProperty('invasor')
    expect(() => vEntity({ ...e, kind: '../x' })).toThrow()
    expect(() => vEntity({ ...e, links: [{ to: '../../x', why: '', who: [] }] })).toThrow()
    expect(() => vEntity({ ...e, body: 5 })).toThrow()
    expect(() => vWorldNew({ name: ' ', tagline: '', system: '', theme: 'livro', color: '#ffffff' })).toThrow()
    expect(() => vWorldNew({ name: 'a', tagline: '', system: '', theme: 'livro', color: 'red;}' })).toThrow()
  })
  it('reconhece imagem pelo conteúdo, não pelo nome', () => {
    expect(imageExt(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe('png')
    expect(imageExt(new TextEncoder().encode('<svg onload=alert(1)>'))).toBeNull()
    expect(imageExt(new TextEncoder().encode('MZ programa'))).toBeNull()
  })
})
