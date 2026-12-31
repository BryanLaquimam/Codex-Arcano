import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { avisosDe, encaixar, extrasDaPorta, FEITAS, GRADES, ima, LUZES, moverCanto, nomeDaCena, novaCena, PAREDES, pastaDe, PORTAS, TERRENOS, type Cena as TCena, type Feita, type Grade, type Luz, type Parede, type Terreno, type TipoGrade, type TipoLuz, type TipoParede, type Zona } from '@shared/cena'
import type { Entity } from '@shared/modelo'
import { lerPlanta, lugarDa, naImagem as plantaNaImagem } from '@shared/planta'
import { sugerir } from '@shared/sugerir'
import { img, plain, useStore } from '../estado'
import { Icone } from '../pecas/Icone'
import { Sugere } from '../pecas/Sugere'
import { ImageDrop, Pick } from '../pecas/pecas'
import { PainelDaPlanta, PlantaSolta, type Chegando } from '../pecas/Planta'

type Modo = 'mover' | 'parede' | 'caixa' | 'luz' | 'zona' | 'grade'
type Alvo = { de: 'paredes' | 'luzes' | 'zonas'; i: number }
type Ponto = [number, number]
const MODOS: [Modo, string, string][] = [['mover', 'Escolher', 'Clique para escolher, arraste para mudar de lugar'], ['parede', 'Linha', 'Clique de ponto em ponto. Esc ou botão direito termina. Shift deixa reto'], ['caixa', 'Caixa', 'Arraste para fazer as quatro paredes de uma sala'], ['luz', 'Luz', 'Clique onde a luz está'], ['zona', 'Área', 'Arraste em cima da escada, da saída ou da armadilha'], ['grade', 'Medir grade', 'Arraste um canto ao outro de alguns quadrados do mapa']]
const caixa = (a: Ponto, b: Ponto) => ({ x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]), h: Math.abs(a[1] - b[1]) })

export function Cena({ id }: { id: string }) {
  const s = useStore()
  const e = s.get(id)
  const [medidas, setMedidas] = useState<[number, number]>()
  if (!e?.image) return <section><p className="mute">Este mapa ainda não tem imagem.</p>{e && <button className="btn" onClick={() => s.open(e.id)}>Abrir o mapa</button>}</section>
  return (
    <section className="cena">
      {!medidas && <img hidden src={img(s.world.id, e.image)} alt="" onLoad={(x) => setMedidas([x.currentTarget.naturalWidth, x.currentTarget.naturalHeight])} onError={() => s.say('Não consegui abrir a imagem deste mapa.', true)} />}
      {medidas && <Editor key={e.id + e.image} e={e} w={medidas[0]} h={medidas[1]} />}
    </section>
  )
}
/** Imagem trocada por outra de tamanho diferente: tudo acompanha */
function ajustada(c: TCena, w: number, h: number): TCena {
  if (c.w === w && c.h === h) return c
  const x = w / c.w, y = h / c.h
  return { ...c, w, h, grade: { ...c.grade, px: c.grade.px * x, x: c.grade.x * x, y: c.grade.y * y }, paredes: c.paredes.map((p) => ({ ...p, a: [p.a[0] * x, p.a[1] * y, p.a[2] * x, p.a[3] * y] })), luzes: c.luzes.map((l) => ({ ...l, x: l.x * x, y: l.y * y })), zonas: c.zonas.map((z) => ({ ...z, x: z.x * x, y: z.y * y, w: z.w * x, h: z.h * y })) }
}
function Editor({ e, w, h }: { e: Entity; w: number; h: number }) {
  const s = useStore()
  const inicial = useRef<TCena>(undefined)
  inicial.current ??= e.cena ? ajustada(e.cena, w, h) : novaCena(e, s.ents, w, h)
  const c = e.cena ? ajustada(e.cena, w, h) : inicial.current
  const antes = useRef<TCena[]>([]), depois = useRef<TCena[]>([])
  const agora = useRef(c); agora.current = c
  const put = useCallback((n: Partial<TCena>, guarda = true) => { if (guarda) { antes.current = [...antes.current.slice(-80), agora.current]; depois.current = [] } const novo = { ...agora.current, ...n }; agora.current = novo; s.change(e.id, { cena: novo }) }, [s, e.id])
  const [modo, setModo] = useState<Modo>('mover')
  const [tipo, setTipo] = useState<TipoParede>('parede')
  const [luz, setLuz] = useState<TipoLuz>('tocha')
  const [sel, setSel] = useState<Alvo>()
  const [linhas, setLinhas] = useState(true)
  const [telha, setTelha] = useState(false)
  const [conta, setConta] = useState(5)
  const [busy, setBusy] = useState(false)
  const [planta, setPlanta] = useState<Chegando>()
  // Vista: a imagem é desenhada no tamanho original e só a transformação muda
  const caixaRef = useRef<HTMLDivElement>(null)
  const [v, setV] = useState({ z: 0.2, x: 0, y: 0 })
  const vista = useRef(v); vista.current = v
  const inteiro = useCallback(() => { const r = caixaRef.current!.getBoundingClientRect(); const z = Math.min(r.width / w, r.height / h) * 0.97; setV({ z, x: (r.width - w * z) / 2, y: (r.height - h * z) / 2 }) }, [w, h])
  useEffect(() => {
    inteiro()
    const el = caixaRef.current!
    const roda = (x: WheelEvent) => { x.preventDefault(); const r = el.getBoundingClientRect(), px = x.clientX - r.left, py = x.clientY - r.top; setV((o) => { const z = Math.min(6, Math.max(0.03, o.z * Math.exp(-x.deltaY / 500))); const k = z / o.z; return { z, x: px - (px - o.x) * k, y: py - (py - o.y) * k } }) }
    el.addEventListener('wheel', roda, { passive: false })
    return () => el.removeEventListener('wheel', roda)
  }, [inteiro])

  const [ponta, setPonta] = useState<Ponto>()
  const [mouse, setMouse] = useState<Ponto>()
  const [quadro, setQuadro] = useState<[Ponto, Ponto]>()
  const drag = useRef<{ tipo: 'vista' | 'canto' | 'luz' | 'zona' | 'quadro' | 'linha' | 'planta' | 'puxa'; x: number; y: number; de?: Ponto; mexeu?: boolean; base?: TCena; q?: Chegando['q'] } | null>(null)
  const naImagem = (x: { clientX: number; clientY: number }): Ponto => { const r = caixaRef.current!.getBoundingClientRect(); return [Math.round((x.clientX - r.left - v.x) / v.z), Math.round((x.clientY - r.top - v.y) / v.z)] }
  const folga = 11 / v.z
  const firme = (p: Ponto, shift: boolean): Ponto => {
    const m = ima(c.paredes, p[0], p[1], folga)
    if (m) return m
    if (shift && ponta) { const a = Math.round(Math.atan2(p[1] - ponta[1], p[0] - ponta[0]) / (Math.PI / 4)) * (Math.PI / 4), d = Math.hypot(p[0] - ponta[0], p[1] - ponta[1]); return [Math.round(ponta[0] + Math.cos(a) * d), Math.round(ponta[1] + Math.sin(a) * d)] }
    return [Math.min(w, Math.max(0, p[0])), Math.min(h, Math.max(0, p[1]))]
  }
  const trocaModo = (m: Modo) => { setModo(m); setPonta(undefined); setQuadro(undefined); if (m !== 'mover') setSel(undefined) }
  const down = (x: PointerEvent) => {
    if (x.button === 2) { setPonta(undefined); return }
    x.currentTarget.setPointerCapture(x.pointerId)
    const base = { x: x.clientX, y: x.clientY }
    if (x.button === 1) { x.preventDefault(); drag.current = { tipo: 'vista', ...base }; return }
    const p = naImagem(x), alvo = (x.target as Element).closest<SVGElement>('[data-de]')
    if (planta) { const pega = (x.target as Element).closest<SVGElement>('[data-planta]')?.dataset.planta; drag.current = pega ? { tipo: pega === 'canto' ? 'puxa' : 'planta', ...base, de: p, q: planta.q } : { tipo: 'vista', ...base }; return }
    if (modo === 'parede') { const q = firme(p, x.shiftKey); if (ponta && (ponta[0] !== q[0] || ponta[1] !== q[1])) put({ paredes: encaixar(c.paredes, { a: [...ponta, ...q], t: tipo }, folga) }); setPonta(q); return }
    if (modo === 'luz' && !alvo) { put({ luzes: [...c.luzes, { x: p[0], y: p[1], t: luz, r: LUZES[luz].r }] }); setSel({ de: 'luzes', i: c.luzes.length }); return }
    if (modo === 'caixa' || modo === 'zona' || modo === 'grade') { drag.current = { tipo: 'quadro', ...base }; const q = modo === 'caixa' ? firme(p, false) : p; setQuadro([q, q]); return }
    if (alvo) {
      const a: Alvo = { de: alvo.dataset.de as Alvo['de'], i: Number(alvo.dataset.i) }
      setSel(a)
      const canto = alvo.dataset.canto
      const de: Ponto = a.de === 'paredes' ? (canto === undefined ? p : canto === '0' ? [c.paredes[a.i].a[0], c.paredes[a.i].a[1]] : [c.paredes[a.i].a[2], c.paredes[a.i].a[3]]) : p
      drag.current = { tipo: a.de === 'luzes' ? 'luz' : a.de === 'zonas' ? 'zona' : canto === undefined ? 'linha' : 'canto', ...base, de, base: c }
      return
    }
    setSel(undefined)
    drag.current = { tipo: 'vista', ...base }
  }
  const move = (x: PointerEvent) => {
    const d = drag.current
    if (!d) { if (modo === 'parede') setMouse(firme(naImagem(x), x.shiftKey)); return }
    if (!d.mexeu && Math.hypot(x.clientX - d.x, x.clientY - d.y) < 4) return
    const primeira = !d.mexeu
    d.mexeu = true
    if (d.tipo === 'vista') { const [dx, dy] = [x.clientX - d.x, x.clientY - d.y]; d.x = x.clientX; d.y = x.clientY; setV((o) => ({ ...o, x: o.x + dx, y: o.y + dy })); return }
    const p = naImagem(x)
    if (d.tipo === 'quadro') { setQuadro((q) => q && [q[0], modo === 'caixa' ? firme(p, false) : p]); return }
    if (d.tipo === 'planta') { const q = { ...d.q!, x: d.q!.x + p[0] - d.de![0], y: d.q!.y + p[1] - d.de![1] }; setPlanta((o) => o && { ...o, q }); return }
    if (d.tipo === 'puxa') { const k = Math.max(0.05, (d.q!.w + p[0] - d.de![0]) / d.q!.w, (d.q!.h + p[1] - d.de![1]) / d.q!.h), q = { ...d.q!, w: d.q!.w * k, h: d.q!.h * k }; setPlanta((o) => o && { ...o, q }); return }
    const b = d.base!, i = sel?.i ?? 0, [dx, dy] = [p[0] - d.de![0], p[1] - d.de![1]]
    if (d.tipo === 'luz') put({ luzes: b.luzes.map((l, k) => (k === i ? { ...l, x: l.x + dx, y: l.y + dy, palpite: undefined } : l)) }, primeira)
    else if (d.tipo === 'zona') put({ zonas: b.zonas.map((z, k) => (k === i ? { ...z, x: z.x + dx, y: z.y + dy } : z)) }, primeira)
    else if (d.tipo === 'linha') put({ paredes: b.paredes.map((q, k) => (k === i ? { ...q, a: [q.a[0] + dx, q.a[1] + dy, q.a[2] + dx, q.a[3] + dy], palpite: undefined } : q)) }, primeira)
    else { const q = b.paredes.filter((r) => !(r.a[0] === d.de![0] && r.a[1] === d.de![1]) && !(r.a[2] === d.de![0] && r.a[3] === d.de![1])); put({ paredes: moverCanto(b.paredes, d.de!, ima(q, p[0], p[1], folga) ?? p) }, primeira) }
  }
  const up = (x: PointerEvent) => {
    const d = drag.current
    drag.current = null
    if (d?.tipo !== 'quadro' || !quadro) return
    // O último movimento pode ainda não ter sido desenhado: vale onde o botão foi solto
    const fim = naImagem(x)
    const q = caixa(quadro[0], modo === 'caixa' ? firme(fim, false) : fim)
    if (modo === 'grade') { if (q.w > 8) { const px = Math.max(q.w, q.h) / conta; const resto = (n: number) => { const r = n % px; return Math.min(r, px - r) < 2 / v.z ? 0 : Math.round(r * 10) / 10 }; put({ grade: { ...c.grade, px: Math.round(px * 100) / 100, x: resto(q.x), y: resto(q.y) } }) } }
    else if (q.w > 4 && q.h > 4) {
      if (modo === 'caixa') { const [x, y, X, Y] = [q.x, q.y, q.x + q.w, q.y + q.h]; put({ paredes: [...c.paredes, ...([[x, y, X, y], [X, y, X, Y], [X, Y, x, Y], [x, Y, x, y]] as Parede['a'][]).map((a): Parede => ({ a, t: 'parede' }))] }) }
      else { put({ zonas: [...c.zonas, q] }); setSel({ de: 'zonas', i: c.zonas.length }); setModo('mover') }
    }
    setQuadro(undefined)
  }
  const apagar = () => { if (!sel) return; put({ [sel.de]: (c[sel.de] as unknown[]).filter((_, k) => k !== sel.i) }); setSel(undefined) }
  const desfazer = (de: typeof antes, para: typeof antes) => { const x = de.current.pop(); if (!x) return; para.current.push(agora.current); setSel(undefined); setPonta(undefined); put(x, false) }
  const teclas = useRef<(k: KeyboardEvent) => void>(undefined)
  teclas.current = (k) => {
    if ((k.target as HTMLElement).closest?.('input,textarea,select,dialog')) return
    if (k.key === 'Escape' && planta) setPlanta(undefined)
    else if (planta) return
    else if (k.key === 'Escape') { if (ponta) setPonta(undefined); else trocaModo('mover') }
    else if (k.key === 'Delete' || k.key === 'Backspace') { k.preventDefault(); apagar() }
    else if ((k.ctrlKey || k.metaKey) && k.key.toLowerCase() === 'z') { k.preventDefault(); if (k.shiftKey) desfazer(depois, antes); else desfazer(antes, depois) }
    else if ((k.ctrlKey || k.metaKey) && k.key.toLowerCase() === 'y') { k.preventDefault(); desfazer(depois, antes) }
  }
  useEffect(() => { const f = (k: KeyboardEvent) => teclas.current?.(k); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f) }, [])

  const palpites = c.paredes.filter((p) => p.palpite).length + c.luzes.filter((l) => l.palpite).length
  const sugere = async () => {
    setBusy(true)
    try {
      const b = await createImageBitmap(new Blob([await window.api.readImage(s.world.id, e.image!)]), { resizeWidth: Math.round(w * Math.min(1, 480 / Math.max(w, h))), resizeQuality: 'high' })
      const k = new OffscreenCanvas(b.width, b.height), g = k.getContext('2d')!
      g.drawImage(b, 0, 0); b.close()
      const r = sugerir({ w: k.width, h: k.height, rgba: g.getImageData(0, 0, k.width, k.height).data }, w, h)
      const a = agora.current
      if (!r.paredes.length && !r.luzes.length) s.say('Neste mapa não dá para adivinhar as paredes. Desenhe com Linha e Caixa.')
      else { put({ paredes: [...a.paredes.filter((p) => !p.palpite), ...r.paredes], luzes: [...a.luzes.filter((l) => !l.palpite), ...r.luzes] }); s.say(r.paredes.length ? 'Sugestões em laranja. Confira antes de ficar com elas.' : 'Só achei luzes. As paredes você desenha com Linha e Caixa.') }
    } catch (x) { s.say(plain(x), true) } finally { setBusy(false) }
  }
  const trazer = async (f?: File) => {
    if (!f) return
    try {
      if (f.size > 5e6) throw new Error('Este arquivo é grande demais para ser uma planta.')
      const p = lerPlanta(await f.text())
      trocaModo('mover'); setSel(undefined)
      setPlanta({ nome: f.name.replace(/\.[^.]+$/, ''), p, q: lugarDa(p, w, h), trocar: true, grade: !agora.current.paredes.length })
    } catch (x) { s.say(plain(x), true) }
  }
  const colocar = () => {
    if (!planta) return
    const { p, q, trocar } = planta, a = agora.current, n = plantaNaImagem(p, q), dentro = (x: number, y: number) => x >= -1 && y >= -1 && x <= w + 1 && y <= h + 1
    // O que cai fora da imagem não serve para nada no Foundry
    const novas = n.paredes.filter((l) => dentro(l.a[0], l.a[1]) || dentro(l.a[2], l.a[3])), luzes = n.luzes.filter((l) => dentro(l.x, l.y))
    const paredes = [...(trocar ? [] : a.paredes), ...novas]
    if (paredes.length > 5000) { s.say('Ficariam paredes demais neste mapa. O limite é 5.000.', true); return }
    const px = q.w / p.quadrados[0], resto = (x: number) => { const r = ((x % px) + px) % px; return Math.min(r, px - r) < 1 ? 0 : Math.round(r * 10) / 10 }
    put({ paredes, luzes: [...(trocar && luzes.length ? [] : a.luzes), ...luzes], ...(planta.grade ? { grade: { ...a.grade, tipo: a.grade.tipo === 'livre' ? 'quadrada' : a.grade.tipo, px: Math.max(5, Math.round(px * 100) / 100), x: resto(q.x), y: resto(q.y) } } : {}) })
    setPlanta(undefined)
    const fora = n.paredes.length - novas.length
    s.say(`Planta colocada: ${novas.length} trechos.${fora ? ` ${fora} ficaram de fora por cair fora da imagem.` : ''} Desfazer volta como estava.`)
  }
  const ficar = (sim: boolean) => { put(sim ? { paredes: c.paredes.map(({ palpite: _, ...p }) => p), luzes: c.luzes.map(({ palpite: _, ...l }) => l) } : { paredes: c.paredes.filter((p) => !p.palpite), luzes: c.luzes.filter((l) => !l.palpite) }); setSel(undefined) }
  const g = c.grade
  const grade = (n: Partial<Grade>) => put({ grade: { ...g, ...n } })
  const dado = useMemo(() => ({ ...e, cena: c, image: e.image! }), [e, c])
  const ents = useMemo(() => s.ents.map((x) => (x.id === e.id ? dado : x)), [s.ents, e.id, dado])
  const avisos = useMemo(() => avisosDe(dado, ents), [dado, ents])
  const traco = 3 / v.z
  const marcada = <T,>(de: Alvo['de'], l: T[]): T | undefined => (sel?.de === de ? l[sel.i] : undefined)
  const pa = marcada('paredes', c.paredes), lu = marcada('luzes', c.luzes), zo = marcada('zonas', c.zonas)
  const mudaP = (n: Partial<Parede>) => put({ paredes: c.paredes.map((p, i) => (i === sel!.i ? { ...p, ...n, palpite: undefined } : p)) })
  const mudaL = (n: Partial<Luz>) => put({ luzes: c.luzes.map((p, i) => (i === sel!.i ? { ...p, ...n, palpite: undefined } : p)) })
  const mudaZ = (n: Partial<Zona>) => put({ zonas: c.zonas.map((p, i) => (i === sel!.i ? { ...p, ...n } : p)) })
  const usados = (k: 'regiao' | 'local') => [...new Set(s.ents.flatMap((x) => (x.cena?.[k] ? [x.cena[k]] : k === 'local' && x.kind === 'lugar' ? [x.name] : [])))]
  // Centenas de linhas: só refaz quando elas mudam, e não a cada passo de quem arrasta outra coisa
  const desenhoLuzes = useMemo(() => c.luzes.map((l, i) => <g key={'l' + i} data-de="luzes" data-i={i} className={'luz' + (lu === l ? ' on' : '') + (l.palpite ? ' palpite' : '')}><circle cx={l.x} cy={l.y} r={l.r * g.px} fill={l.cor ?? LUZES[l.t].cor} fillOpacity=".13" stroke={l.cor ?? LUZES[l.t].cor} strokeOpacity=".5" strokeWidth={1 / v.z} pointerEvents="none" /><circle className="miolo" cx={l.x} cy={l.y} r={9 / v.z} fill={l.cor ?? LUZES[l.t].cor} strokeWidth={traco * 0.8} /></g>), [c.luzes, lu, g.px, v.z, traco])
  const desenhoParedes = useMemo(() => c.paredes.map((p, i) => <g key={'p' + i} data-de="paredes" data-i={i} className={`muro t-${p.t}${pa === p ? ' on' : ''}${p.palpite ? ' palpite' : ''}`}><line className="pega" x1={p.a[0]} y1={p.a[1]} x2={p.a[2]} y2={p.a[3]} strokeWidth={14 / v.z} /><line className="borda" x1={p.a[0]} y1={p.a[1]} x2={p.a[2]} y2={p.a[3]} strokeWidth={traco * 1.9} /><line className="cor" x1={p.a[0]} y1={p.a[1]} x2={p.a[2]} y2={p.a[3]} strokeWidth={traco} strokeDasharray={p.t === 'mato' || p.t === 'mureta' ? `${8 / v.z} ${5 / v.z}` : undefined} /></g>), [c.paredes, pa, v.z, traco])
  return (
    <>
      <header className="topo"><h1>{e.name}</h1><button className="btn" onClick={() => s.open(e.id)}><Icone n="mapa" />Página do mapa</button></header>
      <div className="tools">
        <div className="filtros" role="toolbar" aria-label="Ferramentas">{MODOS.map(([m, n, d]) => <button key={m} aria-pressed={modo === m} title={d} disabled={!!planta} onClick={() => trocaModo(m)}>{n}</button>)}</div>
        {modo === 'parede' && <select className="input curto" aria-label="O que desenhar" value={tipo} onChange={(x) => { setTipo(x.target.value as TipoParede); setPonta(undefined) }}>{Object.entries(PAREDES).map(([k, p]) => <option key={k} value={k}>{p.nome}</option>)}</select>}
        {modo === 'luz' && <select className="input curto" aria-label="Tipo de luz" value={luz} onChange={(x) => setLuz(x.target.value as TipoLuz)}>{Object.entries(LUZES).map(([k, p]) => <option key={k} value={k}>{p.nome}</option>)}</select>}
        {modo === 'grade' && <label className="check">Vou marcar <input className="input mini" type="number" min={1} max={60} value={conta} onChange={(x) => setConta(Math.max(1, Number(x.target.value) || 1))} /> quadrados</label>}
        <button className="btn small" disabled={!antes.current.length || !!planta} onClick={() => desfazer(antes, depois)} title="Ctrl Z"><Icone n="voltar" />Desfazer</button>
        <button className="btn small" onClick={inteiro}>Ver inteiro</button>
        {palpites ? <><button className="btn small primary" onClick={() => ficar(true)}><Icone n="feito" />Ficar com {palpites} sugestões</button><button className="btn small" onClick={() => ficar(false)}>Tirar sugestões</button></> : <button className="btn small" disabled={busy || !!planta} onClick={() => void sugere()}><Icone n="ideia" />{busy ? 'Olhando o mapa…' : 'Sugerir paredes e luzes'}</button>}
        <label className="btn small pl-trazer" title="Um arquivo .json com as medidas das paredes, portas, janelas e luzes. O guia mostra como fazer."><Icone n="mapa" />Trazer planta<input type="file" accept=".json,application/json" onChange={(x) => { void trazer(x.target.files?.[0]); x.target.value = '' }} /></label>
      </div>
      <p className="mute">{planta ? 'Encaixe a planta na pintura e clique em Colocar no mapa. Esc cancela. Role para aproximar.' : <>{modo === 'parede' ? `${PAREDES[tipo].sobre}. ` : ''}{MODOS.find(([m]) => m === modo)![2]}. Role para aproximar.</>}</p>
      <div className="mesadecena">
        <div className="vista" data-modo={modo} ref={caixaRef} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; setQuadro(undefined) }} onContextMenu={(x) => x.preventDefault()} onDoubleClick={() => setPonta(undefined)}>
          <div className="plano" style={{ width: w, height: h, transform: `translate(${v.x}px,${v.y}px) scale(${v.z})` }}>
            <img src={img(s.world.id, e.image!)} alt={e.name} draggable={false} />
            {c.escuro > 0 && <div className="noite" style={{ opacity: c.escuro * 0.45 }} />}
            {c.telhado && telha && <img src={img(s.world.id, c.telhado)} alt="" draggable={false} />}
            <svg className={planta?.trocar ? 'pl-saindo' : undefined} viewBox={`0 0 ${w} ${h}`} width={w} height={h}>
              <defs><pattern id="grade" width={g.px} height={g.px} x={g.x} y={g.y} patternUnits="userSpaceOnUse"><path d={`M${g.px} 0H0V${g.px}`} fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth={1 / v.z} /></pattern></defs>
              {linhas && g.tipo !== 'livre' && (g.tipo === 'quadrada' ? <rect width={w} height={h} fill="url(#grade)" pointerEvents="none" /> : <Hex g={g} w={w} h={h} t={1 / v.z} />)}
              {c.zonas.map((z, i) => <g key={'z' + i} data-de="zonas" data-i={i} className={'zona' + (zo === z ? ' on' : '')}><title>{z.to ? `Vai para ${s.get(z.to)?.name ?? '?'}` : z.texto || 'Área'}</title><rect x={z.x} y={z.y} width={z.w} height={z.h} strokeWidth={traco * 0.7} /><text x={z.x + 8 / v.z} y={z.y + 18 / v.z} fontSize={13 / v.z}>{z.to ? s.get(z.to)?.name ?? 'Mapa que saiu' : z.texto || (z.pausa ? 'Pausa' : z.abre ? 'Abre a porta' : 'Diga o que é')}</text></g>)}
              <g className="pl-velhas">{desenhoLuzes}{desenhoParedes}</g>
              {pa && [0, 1].map((k) => <circle key={k} className="canto" data-de="paredes" data-i={sel!.i} data-canto={k} cx={pa.a[k * 2]} cy={pa.a[k * 2 + 1]} r={7 / v.z} strokeWidth={2 / v.z} />)}
              {modo === 'parede' && ponta && mouse && <line className="previa" x1={ponta[0]} y1={ponta[1]} x2={mouse[0]} y2={mouse[1]} strokeWidth={traco} />}
              {modo === 'parede' && mouse && <circle className="previa" cx={mouse[0]} cy={mouse[1]} r={5 / v.z} strokeWidth={2 / v.z} />}
              {planta && <PlantaSolta c={planta} traco={traco} z={v.z} ate={[((caixaRef.current?.clientWidth ?? 1e6) - 14 - v.x) / v.z, ((caixaRef.current?.clientHeight ?? 1e6) - 14 - v.y) / v.z]} />}
              {quadro && (() => { const q = caixa(...quadro); return <rect className="previa" x={q.x} y={q.y} width={q.w} height={q.h} strokeWidth={traco} /> })()}
            </svg>
          </div>
        </div>
        <aside className="ajustes">
          {planta ? <PainelDaPlanta c={planta} jaTem={c.paredes.length > 0} muda={(n) => setPlanta((o) => o && { ...o, ...n })} colocar={colocar} cancelar={() => setPlanta(undefined)} Num={Num} />
            : pa ? <Bloco titulo={PAREDES[pa.t].nome} apagar={apagar}><label>O que é<select className="input" value={pa.t} onChange={(x) => { const t = x.target.value as TipoParede; mudaP({ feita: undefined, dupla: undefined, aberta: undefined, ...extrasDaPorta({ ...pa, t }), t }) }}>{Object.entries(PAREDES).map(([k, p]) => <option key={k} value={k}>{p.nome}</option>)}</select></label><p className="mute">{PAREDES[pa.t].sobre}.</p>{PORTAS.has(pa.t) && pa.t !== 'secreta' && <><label>Desenho da porta<select className="input" value={pa.feita ?? ''} onChange={(x) => mudaP({ feita: (x.target.value || undefined) as Feita | undefined })}><option value="">Já está pintada no mapa</option>{Object.entries(FEITAS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label><label className="check"><input type="checkbox" checked={!!pa.dupla} onChange={(x) => mudaP({ dupla: x.target.checked || undefined })} /> Duas folhas</label></>}{(pa.t === 'porta' || pa.t === 'secreta') && <label className="check"><input type="checkbox" checked={!!pa.aberta} onChange={(x) => mudaP({ aberta: x.target.checked || undefined })} /> Começa aberta</label>}</Bloco>
            : lu ? <Bloco titulo={LUZES[lu.t].nome} apagar={apagar}><label>Tipo<select className="input" value={lu.t} onChange={(x) => { const t = x.target.value as TipoLuz; mudaL({ t, r: LUZES[t].r, cor: undefined }) }}>{Object.entries(LUZES).map(([k, p]) => <option key={k} value={k}>{p.nome}</option>)}</select></label><label>Alcance em quadrados{g.medida ? ` (${(lu.r * g.medida).toLocaleString('pt-BR')} ${g.unidade ?? ''})` : ''}<input className="input" type="number" min={0.5} max={200} step={0.5} value={lu.r} onChange={(x) => { const r = Number(x.target.value); if (r > 0) mudaL({ r }) }} /></label><label>Cor<input className="input cor" type="color" value={lu.cor ?? LUZES[lu.t].cor} onChange={(x) => mudaL({ cor: x.target.value })} /></label></Bloco>
              : zo ? <Bloco titulo="Área" apagar={apagar}>{zo.to ? <><p>Leva para <b>{s.get(zo.to)?.name ?? 'um mapa que saiu'}</b>.</p><button className="btn small" onClick={() => mudaZ({ to: undefined })}>Desligar</button><p className="mute">Se for outro andar deste lugar, vira escada. Se for outro mapa, marque também a volta lá.</p></> : <><Pick label="Escada ou saída para outro mapa" kinds={['mapa']} skip={[e.id]} onPick={(o) => mudaZ({ to: o.id, texto: undefined, todos: undefined, pausa: undefined, abre: undefined })} /><label>Ou um aviso quando alguém pisar<input className="input" maxLength={200} placeholder="Placa solta: a armadilha dispara" value={zo.texto ?? ''} onChange={(x) => mudaZ({ texto: x.target.value || undefined })} /></label><label className="check"><input type="checkbox" checked={!!zo.abre} onChange={(x) => mudaZ({ abre: x.target.checked || undefined })} /> Abrir as portas que encostam nela</label><label className="check"><input type="checkbox" checked={!!zo.pausa} onChange={(x) => mudaZ({ pausa: x.target.checked || undefined })} /> Pausar o jogo</label><label className="check"><input type="checkbox" checked={!!zo.todos} onChange={(x) => mudaZ({ todos: x.target.checked || undefined })} /> Os jogadores também veem o aviso</label></>}</Bloco> : null}
          <details open><summary>Grade</summary>
            <label>Tipo<select className="input" value={g.tipo} onChange={(x) => grade({ tipo: x.target.value as TipoGrade })}>{Object.entries(GRADES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
            <div className="tres"><Num nome="Quadrado (px)" v={g.px} min={5} onV={(px) => grade({ px })} /><Num nome="Começa em X" v={g.x} onV={(x) => grade({ x })} /><Num nome="Começa em Y" v={g.y} onV={(y) => grade({ y })} /></div>
            <div className="duo"><label>Cada quadrado vale<input className="input" type="number" min={0} step="any" placeholder="Do sistema" value={g.medida ?? ''} onChange={(x) => { const n = Number(x.target.value); grade({ medida: n > 0 ? n : undefined }) }} /></label><label>Unidade<input className="input" maxLength={20} placeholder="Do sistema" value={g.unidade ?? ''} onChange={(x) => grade({ unidade: x.target.value.trim() || undefined })} /></label></div>
            <label className="check"><input type="checkbox" checked={linhas} onChange={(x) => setLinhas(x.target.checked)} /> Mostrar a grade aqui</label>
          </details>
          <details open><summary>Onde fica</summary>
            <label>Região<Sugere placeholder="Cidade, reino, planeta…" options={usados('regiao')} value={c.regiao ?? ''} onChange={(v) => put({ regiao: v.slice(0, 100) || undefined })} /></label>
            <label>Local<Sugere placeholder="Taverna, castelo, nave…" options={usados('local')} value={c.local ?? ''} onChange={(v) => put({ local: v.slice(0, 100) || undefined })} /></label>
            <label>Tipo<select className="input" value={c.terreno ?? ''} onChange={(x) => put({ terreno: (x.target.value || undefined) as Terreno | undefined })}><option value="">Não dizer</option>{Object.entries(TERRENOS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
            <label className="check"><input type="checkbox" checked={!!c.proxima} onChange={(x) => put({ proxima: x.target.checked || undefined })} /> Usar na próxima sessão</label>
            <div>Outro andar de {c.andarDe && s.get(c.andarDe) ? <><b>{s.get(c.andarDe)!.name}</b> <button className="btn small" onClick={() => put({ andarDe: undefined, andar: undefined })}>Desligar</button><Num nome="Andar (1 é o de cima, -1 o porão)" v={c.andar ?? 1} onV={(andar) => put({ andar: Math.round(andar) })} /></> : <Pick label="Escolher o térreo" kinds={['mapa']} skip={[e.id, ...s.ents.filter((x) => x.cena?.andarDe).map((x) => x.id)]} onPick={(o) => put({ andarDe: o.id, andar: 1 })} />}</div>
            <p className="mute">{c.andarDe && s.get(c.andarDe)?.cena ? 'Vai como andar da cena do térreo.' : <>Pasta: Codex Arcano, {pastaDe(dado, ents).join(', ')}<br />Nome: {nomeDaCena(dado)}</>}</p>
          </details>
          <details open={!!c.telhado}><summary>Telhados</summary>
            {c.telhado ? <><p>O telhado some para quem está dentro.</p><label className="check"><input type="checkbox" checked={telha} onChange={(x) => setTelha(x.target.checked)} /> Mostrar aqui</label><button className="btn small" onClick={() => put({ telhado: undefined })}>Tirar o telhado</button></> : <><p className="mute">Se você tem uma imagem do mesmo tamanho só com os telhados, o resto transparente, ela cobre as casas até alguém entrar.</p><ImageDrop name={e.name + ' telhado'} className="btn small" onImage={(telhado) => put({ telhado })}>Colocar telhado</ImageDrop></>}
          </details>
          <details open><summary>Escuridão</summary>
            <div className="chips">{([['Dia claro', 0, 'dia'], ['Fim de tarde', 0.4, undefined], ['Noite', 0.7, 'noite'], ['Breu', 1, undefined]] as const).map(([n, x, hora]) => <button key={n} className="btn small" aria-pressed={c.escuro === x} onClick={() => put({ escuro: x, hora })}>{n}</button>)}</div>
            <input type="range" min={0} max={1} step={0.05} aria-label="Escuridão" value={c.escuro} onChange={(x) => put({ escuro: Number(x.target.value) })} />
          </details>
          {avisos.length > 0 && <div className="avisos"><b><Icone n="aviso" /> Antes de levar</b><ul>{avisos.map((x) => <li key={x}>{x}</li>)}</ul></div>}
        </aside>
      </div>
    </>
  )
}
function Bloco({ titulo, apagar, children }: { titulo: string; apagar: () => void; children: ReactNode }) {
  return <div className="escolhido"><header><b>{titulo}</b><button className="btn small perigo" onClick={apagar} title="Delete"><Icone n="excluir" />Apagar</button></header>{children}</div>
}
/** Número que dá para apagar e digitar de novo sem ele pular */
function Num({ nome, v, onV, min }: { nome: string; v: number; onV: (n: number) => void; min?: number }) {
  const [t, setT] = useState<string>()
  return <label>{nome}<input className="input" type="number" step="any" value={t ?? String(Math.round(v * 100) / 100)} onChange={(x) => { setT(x.target.value); const n = Number(x.target.value); if (x.target.value.trim() && Number.isFinite(n) && n >= (min ?? -1e5)) onV(n) }} onBlur={() => setT(undefined)} /></label>
}
function Hex({ g, w, h, t }: { g: Grade; w: number; h: number; t: number }) {
  // Nas grades hexagonais do Foundry, o tamanho é a menor largura do hexágono
  const d = useMemo(() => {
    const r = g.px / Math.sqrt(3), linha = g.tipo === 'hexlinha'
    const [A, B] = linha ? [w, h] : [h, w]
    let out = ''
    for (let j = -1; j * r * 1.5 < B + r; j++) for (let i = -1; i * g.px < A + g.px; i++) {
      const ca = (i + 0.5) * g.px + (Math.abs(j) % 2 ? g.px / 2 : 0), cb = r + j * r * 1.5
      const pts = [0, 1, 2, 3].map((k) => { const a = (Math.PI / 3) * k - Math.PI / 2; return [ca + Math.cos(a) * r, cb + Math.sin(a) * r] })
      out += 'M' + pts.map(([a, b]) => (linha ? [a + g.x, b + g.y] : [b + g.x, a + g.y]).map((n) => n.toFixed(1)).join(' ')).join('L')
      if (out.length > 3e6) return out
    }
    return out
  }, [g, w, h])
  return <path d={d} fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth={t} pointerEvents="none" />
}
