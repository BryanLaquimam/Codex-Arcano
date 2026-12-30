/** Encolhe uma imagem fora da tela, para a rolagem não sentir */
self.onmessage = async (e: MessageEvent<Uint8Array<ArrayBuffer>>) => {
  try {
    // Já sai pequena do decodificador: a imagem inteira nunca passa pela placa de vídeo, que é quem desenha a rolagem
    const small = await createImageBitmap(new Blob([e.data]), { resizeHeight: 620, resizeQuality: 'medium' })
    const c = new OffscreenCanvas(small.width, small.height)
    c.getContext('bitmaprenderer')!.transferFromImageBitmap(small)
    const out = new Uint8Array(await (await c.convertToBlob({ type: 'image/webp', quality: 0.86 })).arrayBuffer())
    postMessage(out, { transfer: [out.buffer] })
  } catch { postMessage(null) }
}
