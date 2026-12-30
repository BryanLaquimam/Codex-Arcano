import { promises as fs } from 'fs'
import { promisify } from 'util'
import { crc32, deflateRaw, inflateRaw } from 'zlib'

/* ZIP comum, para a pessoa poder abrir e conferir. Um arquivo por vez na memória, sem o formato gigante (até 4 GB). */
const pack = promisify(deflateRaw)
const unpack = promisify(inflateRaw) as (b: Buffer, o: { maxOutputLength: number }) => Promise<Buffer>
const LIMITE = 0xfff00000
export async function escreverZip(path: string, files: AsyncIterable<{ name: string; data: Uint8Array }>): Promise<void> {
  const h = await fs.open(path + '.tmp', 'w')
  try {
    let at = 0
    const dir: Buffer[] = []
    const put = async (b: Uint8Array) => { await h.write(b); at += b.length; if (at > LIMITE) throw new Error('Esse mundo passa de 4 GB. Salve sem os livros em PDF.') }
    for await (const f of files) {
      const name = Buffer.from(f.name)
      const small = /\.(md|json)$/.test(f.name)
      const body = small ? await pack(f.data) : f.data
      const mid = Buffer.alloc(26)
      mid.writeUInt16LE(20, 0); mid.writeUInt16LE(0x800, 2); mid.writeUInt16LE(small ? 8 : 0, 4); mid.writeUInt32LE(0x210000, 6)
      mid.writeUInt32LE(crc32(f.data), 10); mid.writeUInt32LE(body.length, 14); mid.writeUInt32LE(f.data.length, 18); mid.writeUInt16LE(name.length, 22)
      const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); mid.copy(c, 6); c.writeUInt32LE(at, 42)
      dir.push(c, name)
      await put(Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4]), mid, name])); await put(body)
    }
    const start = at
    const all = Buffer.concat(dir)
    await put(all)
    const n = dir.length / 2
    if (n > 65_000) throw new Error('Arquivos demais neste mundo')
    const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(n, 8); end.writeUInt16LE(n, 10); end.writeUInt32LE(all.length, 12); end.writeUInt32LE(start, 16)
    await put(end); await h.sync(); await h.close()
    await fs.rename(path + '.tmp', path)
  } catch (e) { await h.close().catch(() => {}); await fs.rm(path + '.tmp', { force: true }); throw e }
}
export interface Entrada { name: string; size: number; read: () => Promise<Buffer> }
/** Abre sem confiar em nada: tamanhos são conferidos e o conteúdo tem que bater com a soma guardada */
export async function lerZip(path: string): Promise<{ list: Entrada[]; close: () => Promise<void> }> {
  const h = await fs.open(path, 'r')
  const ruim = () => new Error('Esse arquivo está incompleto ou não é um mundo do Codex Arcano')
  try {
    const total = (await h.stat()).size
    const get = async (at: number, len: number) => { if (at < 0 || len < 0 || at + len > total) throw ruim(); const b = Buffer.alloc(len); const r = await h.read(b, 0, len, at); if (r.bytesRead !== len) throw ruim(); return b }
    const tail = await get(Math.max(0, total - 65_557), Math.min(total, 65_557))
    const e = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]))
    if (e < 0 || e + 22 > tail.length) throw ruim()
    const n = tail.readUInt16LE(e + 10)
    const dir = await get(tail.readUInt32LE(e + 16), tail.readUInt32LE(e + 12))
    const list: Entrada[] = []
    let p = 0
    for (let i = 0; i < n; i++) {
      if (p + 46 > dir.length || dir.readUInt32LE(p) !== 0x02014b50) throw ruim()
      const [how, sum, zipped, size, nl] = [dir.readUInt16LE(p + 10), dir.readUInt32LE(p + 16), dir.readUInt32LE(p + 20), dir.readUInt32LE(p + 24), dir.readUInt16LE(p + 28)]
      const at = dir.readUInt32LE(p + 42)
      const name = dir.toString('utf8', p + 46, p + 46 + nl)
      p += 46 + nl + dir.readUInt16LE(p + 30) + dir.readUInt16LE(p + 32)
      list.push({ name, size, read: async () => {
        const head = await get(at, 30)
        if (head.readUInt32LE(0) !== 0x04034b50 || (how !== 0 && how !== 8)) throw ruim()
        const body = await get(at + 30 + head.readUInt16LE(26) + head.readUInt16LE(28), zipped)
        const data = how === 8 ? await unpack(body, { maxOutputLength: Math.max(size, 1) }).catch(() => { throw ruim() }) : body
        if (data.length !== size || crc32(data) !== sum) throw ruim()
        return data
      } })
    }
    return { list, close: () => h.close() }
  } catch (e) { await h.close(); throw e instanceof RangeError ? ruim() : e }
}
