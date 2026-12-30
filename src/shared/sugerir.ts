import type { Luz, Parede, TipoLuz } from './cena'

/**
 * Palpite de paredes e luzes a partir da pintura. Só acha a parede quando o mapa tem um fundo escuro em volta,
 * como caverna e interior; num mapa claro devolve vazio, porque inventar daria mais trabalho do que desenhar.
 */
export interface Pintura { w: number; h: number; rgba: Uint8ClampedArray }
type Mapa = Float32Array
function borrar(m: Mapa, w: number, h: number, r: number): Mapa {
  let a = m
  for (const deitado of [true, false]) {
    const o = new Float32Array(a.length)
    for (let l = 0; l < (deitado ? h : w); l++) {
      const n = deitado ? w : h, at = (i: number) => (deitado ? l * w + i : i * w + l)
      let s = 0, c = 0
      for (let i = -r; i < n; i++) { if (i + r < n) { s += a[at(i + r)]; c++ } if (i - r - 1 >= 0) { s -= a[at(i - r - 1)]; c-- } if (i >= 0) o[at(i)] = s / c }
    }
    a = o
  }
  return a
}
function* manchas(ok: Uint8Array, w: number, h: number): Generator<number[]> {
  const visto = new Uint8Array(ok.length)
  for (let i = 0; i < ok.length; i++) {
    if (!ok[i] || visto[i]) continue
    const fila = [i]; visto[i] = 1
    for (let k = 0; k < fila.length; k++) { const p = fila[k], x = p % w; for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < w * h && ok[q] && !visto[q]) { visto[q] = 1; fila.push(q) } }
    yield fila
  }
}
const erodir = (m: Uint8Array, w: number, h: number, r: number, v: 0 | 1) => { let a = m; for (let n = 0; n < r; n++) { const o = a.slice(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (a[i] !== v && ((x > 0 && a[i - 1] === v) || (x < w - 1 && a[i + 1] === v) || (y > 0 && a[i - w] === v) || (y < h - 1 && a[i + w] === v))) o[i] = v } a = o } return a }

/** Contorno entre dentro (1) e fora (0), em linhas encadeadas. A borda da imagem não conta como parede. */
function contornos(m: Uint8Array, w: number, h: number): [number, number][][] {
  const sai = new Map<number, number[]>(), W = w + 1
  const liga = (a: number, b: number) => { const l = sai.get(a); if (l) l.push(b); else sai.set(a, [b]) }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!m[y * w + x]) continue
    if (y > 0 && !m[(y - 1) * w + x]) liga(y * W + x, y * W + x + 1)
    if (x < w - 1 && !m[y * w + x + 1]) liga(y * W + x + 1, (y + 1) * W + x + 1)
    if (y < h - 1 && !m[(y + 1) * w + x]) liga((y + 1) * W + x + 1, (y + 1) * W + x)
    if (x > 0 && !m[y * w + x - 1]) liga((y + 1) * W + x, y * W + x)
  }
  const chega = new Set([...sai.values()].flat())
  const out: [number, number][][] = []
  const segue = (a: number) => { const l: [number, number][] = [[a % W, Math.floor(a / W)]]; for (let p = a; ;) { const n = sai.get(p); const q = n?.pop(); if (n && !n.length) sai.delete(p); if (q === undefined) break; l.push([q % W, Math.floor(q / W)]); p = q } if (l.length > 1) out.push(l) }
  for (const a of [...sai.keys()]) if (!chega.has(a)) segue(a)
  while (sai.size) segue(sai.keys().next().value!)
  return out
}
export function simplificar(l: [number, number][], e: number): [number, number][] {
  if (l.length < 3) return l
  const fechado = l[0][0] === l[l.length - 1][0] && l[0][1] === l[l.length - 1][1]
  if (fechado) { let k = 0, d = -1; l.forEach((p, i) => { const q = Math.hypot(p[0] - l[0][0], p[1] - l[0][1]); if (q > d) { d = q; k = i } }); if (k > 0 && k < l.length - 1) return [...simplificar(l.slice(0, k + 1), e).slice(0, -1), ...simplificar(l.slice(k), e)] }
  const fica = new Set([0, l.length - 1]), pilha: [number, number][] = [[0, l.length - 1]]
  while (pilha.length) {
    const [a, b] = pilha.pop()!
    const [x1, y1] = l[a], [x2, y2] = l[b], n = Math.hypot(x2 - x1, y2 - y1) || 1
    let k = -1, d = e
    for (let i = a + 1; i < b; i++) { const q = Math.abs((l[i][0] - x1) * (y2 - y1) - (l[i][1] - y1) * (x2 - x1)) / n; if (q > d) { d = q; k = i } }
    if (k > 0) { fica.add(k); pilha.push([a, k], [k, b]) }
  }
  return [...fica].sort((a, b) => a - b).map((i) => l[i])
}

export function sugerir(p: Pintura, W: number, H: number): { paredes: Parede[]; luzes: Luz[] } {
  const { w, h, rgba } = p, n = w * h
  const luz: Mapa = new Float32Array(n), cor: Mapa = new Float32Array(n)
  for (let i = 0; i < n; i++) { const [r, g, b] = [rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]]; luz[i] = Math.max(r, g, b); cor[i] = luz[i] - Math.min(r, g, b) }
  const fx = W / w, fy = H / h
  const suave = borrar(borrar(luz, w, h, 2), w, h, 2)
  const beira: number[] = []
  for (let x = 0; x < w; x++) beira.push(suave[x], suave[(h - 1) * w + x])
  for (let y = 0; y < h; y++) beira.push(suave[y * w], suave[y * w + w - 1])
  beira.sort((a, b) => a - b)
  const fundo = beira[Math.floor(beira.length * 0.4)]
  const paredes: Parede[] = []
  if (fundo < 30) {
    const ok = new Uint8Array(n)
    for (let i = 0; i < n; i++) ok[i] = suave[i] < fundo + 13 ? 1 : 0
    let dentro = new Uint8Array(n).fill(1)
    for (const m of manchas(ok, w, h)) if (m.length > n * 0.01 && m.some((i) => i % w === 0 || i % w === w - 1 || i < w || i >= n - w)) for (const i of m) dentro[i] = 0
    // Tira fiapos e buracos pequenos, e fica só com áreas grandes
    dentro = erodir(erodir(dentro, w, h, 3, 0), w, h, 3, 1) as typeof dentro
    dentro = erodir(erodir(dentro, w, h, 3, 1), w, h, 3, 0) as typeof dentro
    for (const m of manchas(dentro, w, h)) if (m.length < n * 0.02) for (const i of m) dentro[i] = 0
    const cheio = dentro.reduce((a, b) => a + b, 0) / n
    if (cheio > 0.1 && cheio < 0.97) for (const c of contornos(dentro, w, h)) {
      if (c.length < (w + h) * 0.06) continue
      const s = simplificar(c, 2.6)
      for (let i = 1; i < s.length; i++) paredes.push({ a: [Math.round(s[i - 1][0] * fx), Math.round(s[i - 1][1] * fy), Math.round(s[i][0] * fx), Math.round(s[i][1] * fy)], t: 'parede', palpite: true })
    }
  }
  // Luz: um ponto bem mais claro e mais colorido do que o que está em volta dele
  const lz = borrar(luz, w, h, 3), cz = borrar(cor, w, h, 3), longe = borrar(borrar(luz, w, h, 34), w, h, 34)
  const ponto = new Uint8Array(n)
  for (let i = 0; i < n; i++) ponto[i] = lz[i] > 125 && lz[i] - longe[i] > 62 && cz[i] > 62 ? 1 : 0
  const luzes: Luz[] = []
  // De dia não dá para separar uma tocha de uma pedra ao sol
  const claro = [...luz].filter((_, i) => i % 7 === 0).sort((a, b) => a - b)
  if (claro[Math.floor(claro.length / 2)] > 100) return { paredes, luzes }
  for (const m of [...manchas(ponto, w, h)].filter((x) => x.length > 12 && x.length < n * 0.02).sort((a, b) => b.length - a.length)) {
    let x = 0, y = 0, s = 0, r = 0, g = 0, b = 0
    for (const i of m) { const k = lz[i]; x += (i % w) * k; y += Math.floor(i / w) * k; s += k; r += rgba[i * 4]; g += rgba[i * 4 + 1]; b += rgba[i * 4 + 2] }
    const t: TipoLuz = b > r ? 'cristal' : m.length > n * 0.002 ? 'fogueira' : 'tocha'
    const px = Math.round((x / s) * fx), py = Math.round((y / s) * fy)
    if (luzes.length >= 10 || luzes.some((l) => Math.hypot(l.x - px, l.y - py) < Math.max(W, H) * 0.07)) continue
    luzes.push({ x: px, y: py, t, r: t === 'fogueira' ? 8 : t === 'cristal' ? 5 : 6, palpite: true })
  }
  return { paredes, luzes }
}
