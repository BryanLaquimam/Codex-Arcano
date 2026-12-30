import type { CSSProperties } from 'react'

/** A cor de destaque precisa de texto legível em cima */
export const colorVars = (c: string): CSSProperties => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.04 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
  return { '--c': c, '--on-c': 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.2 ? '#14110c' : '#ffffff' } as CSSProperties
}
