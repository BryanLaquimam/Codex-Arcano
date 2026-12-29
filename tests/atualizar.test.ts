import { createHash } from 'crypto'
import { existsSync, mkdtempSync, readFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { expect, test } from 'vitest'
import { download, look, newer } from '../src/main/atualizar'

const NAME = 'Instalar-Codex-Arcano.exe'
const data = Buffer.from('programa novo')
const sha = createHash('sha256').update(data).digest('hex')
const asset = { name: NAME, size: data.length, digest: `sha256:${sha}`, browser_download_url: `https://github.com/BryanLaquimam/Codex-Arcano/releases/download/v0.2.0/${NAME}` }
const reply = (body: unknown, status = 200) => (async () => Response.json(body, { status })) as typeof fetch
const up = { version: '0.2.0', url: asset.browser_download_url, size: data.length, sha256: sha }

test('compara versões por número, não por letra', () => {
  expect(newer('v0.10.0', '0.9.9')).toBe(true)
  expect(newer('v0.1.1', '0.1.1')).toBe(false)
  expect(newer('v0.1.0', '0.1.1')).toBe(false)
  expect(newer('qualquer', '0.1.1')).toBe(false)
})
test('acha a versão nova e ignora a que já tem', async () => {
  expect(await look('0.1.1', NAME, reply({ tag_name: 'v0.2.0', assets: [asset] }))).toEqual(up)
  expect(await look('0.2.0', NAME, reply({ tag_name: 'v0.2.0', assets: [asset] }))).toBeNull()
})
test('recusa arquivo de outro endereço, sem conferência ou faltando', async () => {
  for (const bad of [{ ...asset, browser_download_url: `https://github.com/outro/x/releases/download/v0.2.0/${NAME}` }, { ...asset, digest: null }, { ...asset, name: 'outro.exe' }])
    await expect(look('0.1.1', NAME, reply({ tag_name: 'v0.2.0', assets: [bad] }))).rejects.toThrow('incompleta')
  await expect(look('0.1.1', NAME, reply({}, 403))).rejects.toThrow('esperar')
  await expect(look('0.1.1', NAME, (async () => { throw new Error() }) as typeof fetch)).rejects.toThrow('internet')
})
test('só entrega o download inteiro e igual ao publicado', async () => {
  const to = join(mkdtempSync(join(tmpdir(), 'codex-')), 'sub', NAME)
  for (const wrong of ['programa ruim', 'curto', 'programa novo e mais um pouco']) {
    await expect(download(up, to, () => {}, (async () => new Response(wrong)) as typeof fetch)).rejects.toThrow('nada foi mudado')
    expect(existsSync(to) || existsSync(`${to}.parte`)).toBe(false)
  }
  const seen: number[] = []
  await download(up, to, (p) => seen.push(p), (async () => new Response(data)) as typeof fetch)
  expect(readFileSync(to)).toEqual(data)
  expect(seen.at(-1)).toBe(100)
})
