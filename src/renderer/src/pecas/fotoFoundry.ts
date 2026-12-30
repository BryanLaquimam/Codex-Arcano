import type { DocFoundry } from '@shared/foundry'

const MAIOR = 512
const em64 = (b: Uint8Array) => { let t = ''; for (let i = 0; i < b.length; i += 32768) t += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(t) }
/** Põe a foto do item dentro do arquivo, encolhida. Se não der para ler, o item vai sem foto. */
export async function comFoto(world: string, d: DocFoundry): Promise<DocFoundry> {
  const { foto, ...sem } = d
  if (!foto) return d
  try {
    const inteira = await createImageBitmap(new Blob([await window.api.readImage(world, foto.nome)]))
    const k = Math.min(1, MAIOR / Math.max(inteira.width, inteira.height))
    const c = new OffscreenCanvas(Math.max(1, Math.round(inteira.width * k)), Math.max(1, Math.round(inteira.height * k)))
    c.getContext('2d')!.drawImage(inteira, 0, 0, c.width, c.height)
    inteira.close()
    const b = new Uint8Array(await (await c.convertToBlob({ type: 'image/webp', quality: 0.86 })).arrayBuffer())
    return { ...sem, foto: { nome: foto.nome.replace(/\.[a-z]+$/, '.webp'), dados: em64(b) } }
  } catch { return sem }
}
