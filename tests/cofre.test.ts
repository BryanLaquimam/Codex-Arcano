import { describe, expect, it } from 'vitest'
import { mkdtempSync, readFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { ask, Cofre } from '../src/main/cofre'

const flip = (b: Buffer) => Buffer.from(b.map((x) => x ^ 90))
const cipher = { ready: () => true, lock: (s: string) => flip(Buffer.from(s)), open: (b: Buffer) => flip(b).toString() }
describe('chaves de API', () => {
  it('nunca ficam em texto aberto no disco', async () => {
    const f = join(mkdtempSync(join(tmpdir(), 'cofre-')), 'cofre.json')
    const c = new Cofre(f, cipher)
    await c.set('api', 'chave-secreta')
    expect(readFileSync(f, 'utf8')).not.toContain('chave-secreta')
    expect([await c.has('api'), await c.get('api'), await c.has('toString')]).toEqual([true, 'chave-secreta', false])
    await c.set('api', '')
    expect(await c.has('api')).toBe(false)
    await expect(new Cofre(f, { ...cipher, ready: () => false }).set('api', 'x')).rejects.toThrow()
  })
  it('a chave só vai para o endereço cadastrado', async () => {
    const seen: { url: string; init: RequestInit }[] = []
    const get = (async (u: URL, init: RequestInit) => { seen.push({ url: String(u), init }); return new Response('{"ok":1}') }) as unknown as typeof fetch
    const s = { id: 'x', host: 'api.exemplo.com', keyHeader: 'x-key' }
    expect(await ask(s, '/v1/a', 'k', get)).toEqual({ ok: 1 })
    expect(seen[0]).toMatchObject({ url: 'https://api.exemplo.com/v1/a', init: { redirect: 'error', headers: { 'x-key': 'k' } } })
    for (const p of ['https://mal.com/', '//mal.com/x', 'http://api.exemplo.com/', 'https://a:b@api.exemplo.com/']) await expect(ask(s, p, 'k', get)).rejects.toThrow()
    expect(seen.length).toBe(1)
  })
})
