import { useEffect } from 'react'

const LADO = new Set([3, 4])

/**
 * O botão lateral do mouse volta, como no navegador. Com uma janela aberta ele faz o mesmo que Esc:
 * fecha a de cima, e um formulário com mudanças ainda pergunta antes.
 */
export function useVoltarPeloMouse(voltar?: () => void) {
  useEffect(() => {
    // Os botões do lado não podem desenhar no mapa nem arrastar o quadro
    const segura = (e: MouseEvent) => { if (LADO.has(e.button)) { e.preventDefault(); e.stopPropagation() } }
    const solta = (e: MouseEvent) => {
      segura(e)
      if (e.button !== 3) return
      const janela = [...document.querySelectorAll('dialog[open]')].at(-1)
      if (janela) janela.dispatchEvent(new Event('cancel', { cancelable: true }))
      else voltar?.()
    }
    window.addEventListener('pointerdown', segura, true)
    window.addEventListener('mousedown', segura, true)
    // Segurar o pointerdown cancela o mouseup que viria depois: quem avisa é o pointerup
    window.addEventListener('pointerup', solta, true)
    return () => { window.removeEventListener('pointerdown', segura, true); window.removeEventListener('mousedown', segura, true); window.removeEventListener('pointerup', solta, true) }
  }, [voltar])
}
