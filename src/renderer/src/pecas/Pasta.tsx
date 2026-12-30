import { useEffect, useMemo, useRef, useState } from 'react'
import { fold, SECTIONS, type Kind, type World } from '@shared/modelo'
import type { Achado, Decisao } from '@shared/pasta'
import { plain } from '../estado'
import type { Nome } from '../icones'
import { THEMES } from '../temas'
import { Icone } from './Icone'
import { Modal } from './pecas'

/** Miniatura de um arquivo que ainda não entrou. Uma por vez, e só do que está à vista. */
let fila: Promise<unknown> = Promise.resolve()
function Mini({ i }: { i: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [src, setSrc] = useState<string>()
  useEffect(() => {
    let vivo = true, url = ''
    const o = new IntersectionObserver((l) => {
      if (!l.some((x) => x.isIntersecting)) return
      o.disconnect()
      fila = fila.then(async () => {
        if (!vivo) return
        const b = await createImageBitmap(new Blob([await window.api.folderImage(i)]), { resizeWidth: 96, resizeQuality: 'medium' })
        const c = new OffscreenCanvas(b.width, b.height); c.getContext('2d')!.drawImage(b, 0, 0); b.close()
        const blob = await c.convertToBlob({ type: 'image/webp', quality: 0.8 })
        if (vivo) { url = URL.createObjectURL(blob); setSrc(url) }
      }).catch(() => {})
    })
    o.observe(ref.current!)
    return () => { vivo = false; o.disconnect(); if (url) URL.revokeObjectURL(url) }
  }, [i])
  return <span className="mini" ref={ref}>{src ? <img src={src} alt="" /> : <Icone n="mapa" />}</span>
}
type Muda = { name?: string; kind?: Kind; on?: boolean }
const NOVO = '*novo'
const PASSO = 150

export function TrazerPasta({ here, worlds, say, onClose, onDone }: { here?: World; worlds: World[]; say: (m: string, bad?: boolean) => void; onClose: () => void; onDone: (w: World) => void }) {
  const [p, setP] = useState<{ nome: string; achados: Achado[] }>()
  const [busy, setBusy] = useState('')
  const [to, setTo] = useState(here?.id ?? NOVO)
  const [nome, setNome] = useState('')
  const [tem, setTem] = useState(new Set<string>())
  const [muda, setMuda] = useState<Record<number, Muda>>({})
  const [aba, setAba] = useState('')
  const [sel, setSel] = useState(new Set<number>())
  const [ate, setAte] = useState(PASSO)
  const [fim, setFim] = useState<{ world: World; texto: string; faltou: string[] }>()
  useEffect(() => () => { void window.api.dropFolder() }, [])
  // O que já existe no destino não entra de novo sem a pessoa pedir
  useEffect(() => {
    let vivo = true
    setTem(new Set())
    if (to !== NOVO) void Promise.all([window.api.openWorld(to), window.api.openCompendium(to)]).then(([w, c]) => { if (vivo) setTem(new Set([...w.entities.flatMap((e) => [`${e.kind}/${fold(e.name)}`, `/${fold(e.name)}`]), ...c.acervo.books.map((b) => 'livro/' + fold(b.name))])) }).catch((e) => say(plain(e), true))
    return () => { vivo = false }
  }, [to, say])

  const l = useMemo(() => {
    const um = (a: Achado) => {
      const m = muda[a.i] ?? {}
      const name = m.name ?? a.name, kind = m.kind ?? a.kind
      // Escolher uma seção para a foto faz dela uma página própria
      const de = m.kind ? undefined : a.de
      const ja = de === undefined && a.tipo !== 'fora' && tem.has(`${a.tipo === 'livro' ? 'livro' : kind ?? ''}/${fold(name)}`)
      return { ...a, name, kind, de, ja, on: a.tipo !== 'fora' && (m.on ?? !ja) }
    }
    const r = (p?.achados ?? []).map(um)
    // A foto acompanha o texto dela
    return r.map((x) => (x.de !== undefined && !r[x.de].on ? { ...x, on: false } : x))
  }, [p, muda, tem])
  type Linha = (typeof l)[number]
  const onde = (x: Linha) => (!x.on ? 'fora' : x.tipo === 'livro' ? 'livro' : x.de !== undefined ? 'foto' : x.kind ?? 'duvida')
  const abas = useMemo(() => {
    const n = new Map<string, Linha[]>()
    for (const x of l) { const k = onde(x); const a = n.get(k); if (a) a.push(x); else n.set(k, [x]) }
    const todas: [string, string, Nome][] = [['duvida', 'Sem pista', 'duvida'], ...SECTIONS.map((s): [string, string, Nome] => [s.kind, s.label, s.icon]), ['foto', 'Fotos das páginas', 'personagem'], ['livro', 'Livros em PDF', 'historia'], ['fora', 'Ficam de fora', 'fechar']]
    return todas.filter(([k]) => n.has(k)).map(([id, label, icon]) => ({ id, label, icon, itens: n.get(id)! }))
  }, [l])
  const atual = abas.find((a) => a.id === aba) ?? abas[0]
  const vai = l.filter((x) => x.on)
  const paginas = vai.filter((x) => x.tipo !== 'livro' && x.de === undefined).length

  const pick = async () => {
    setBusy('Olhando a pasta…')
    try { const r = await window.api.pickFolder(); if (r) { setP(r); setNome(r.nome); setMuda({}); setSel(new Set()); setAba('') } } catch (e) { say(plain(e), true) } finally { setBusy('') }
  }
  const por = (ids: number[], v: string) => { setMuda((m) => { const n = { ...m }; for (const i of ids) { const a = p!.achados[i]; if (a.tipo === 'fora' || (a.tipo === 'livro' && v !== 'nao' && v !== 'sim')) continue; const { kind: _, ...resto } = n[i] ?? {}; n[i] = v === 'nao' ? { ...n[i], on: false } : v === 'sim' ? { ...resto, on: true } : { ...resto, on: true, kind: v as Kind } } return n }); setSel(new Set()) }
  const bring = async () => {
    setBusy('Copiando…')
    try {
      const lista: Decisao[] = vai.filter((x) => x.tipo !== 'livro').map((x) => ({ i: x.i, name: x.name, ...(x.kind ? { kind: x.kind } : {}), ...(x.de !== undefined ? { de: x.de } : {}) }))
      const r = await window.api.bringFolder(lista, to === NOVO ? { novo: { name: nome.trim(), tagline: '', system: '', theme: THEMES[0].id, color: '#d9a441' } } : { id: to })
      const faltou = r.faltou
      const livros = vai.filter((x) => x.tipo === 'livro')
      let n = 0
      for (const x of livros) {
        try {
          setBusy(`Abrindo ${x.name}…`)
          const { lerTudo } = await import('./pdf')
          const data = await window.api.folderBook(x.i)
          const t = await lerTudo(data.slice(), (a, b) => setBusy(`${x.name}: página ${a} de ${b}`))
          await window.api.addBook(r.world.id, x.name, data, t.pages, t.count)
          n++
        } catch { faltou.push(x.rel) }
      }
      setFim({ world: r.world, faltou, texto: [r.count && (r.count === 1 ? '1 página' : `${r.count} páginas`), n && (n === 1 ? '1 livro' : `${n} livros`)].filter(Boolean).join(' e ') || 'Nada' })
    } catch (e) { say(plain(e), true) } finally { setBusy('') }
  }
  const opcoes = SECTIONS.map((s) => <option key={s.kind} value={s.kind}>{s.label}</option>)
  const linha = (x: Linha) => (
    <li key={x.i} data-fora={!x.on || undefined}>
      {x.tipo === 'fora' ? <span /> : <input type="checkbox" aria-label={`Marcar ${x.name}`} checked={sel.has(x.i)} onChange={(e) => { const n = new Set(sel); if (e.target.checked) n.add(x.i); else n.delete(x.i); setSel(n) }} />}
      {x.tipo === 'imagem' ? <Mini i={x.i} /> : <span className="mini"><Icone n={x.tipo === 'livro' ? 'historia' : x.tipo === 'texto' ? 'nota' : 'fechar'} /></span>}
      <span className="qual">{x.tipo === 'fora' ? <b>{x.rel.split('/').filter(Boolean).pop()}</b> : <input className="input" aria-label="Nome" value={x.name} maxLength={200} onChange={(e) => setMuda({ ...muda, [x.i]: { ...muda[x.i], name: e.target.value } })} />}<small className="mute" title={x.rel}>{x.nota ? x.nota[0].toUpperCase() + x.nota.slice(1) + '. ' : ''}{x.ja ? 'Já existe com esse nome no mundo. ' : ''}{x.rel}</small></span>
      {x.tipo !== 'fora' && <select className="input" aria-label={`Onde ${x.name} entra`} value={!x.on ? 'nao' : x.tipo === 'livro' || x.de !== undefined ? 'sim' : x.kind ?? ''} onChange={(e) => por([x.i], e.target.value)}>
        {x.on && x.tipo !== 'livro' && x.de === undefined && !x.kind && <option value="">Notas, por enquanto</option>}
        {x.tipo === 'livro' ? <option value="sim">Compêndio</option> : p!.achados[x.i].de !== undefined && <option value="sim">Foto de {l[p!.achados[x.i].de!].name}</option>}
        {x.tipo !== 'livro' && opcoes}<option value="nao">Não trazer</option>
      </select>}
    </li>
  )
  const sair = () => { if (!busy) { if (fim) onDone(fim.world); else onClose() } }
  return (
    <Modal title="Trazer uma pasta" wide onClose={sair}>
      {busy ? <p role="status" className="espera">{busy}</p> : fim ? <>
        <p>{fim.texto} em <b>{fim.world.name}</b>. Entrou tudo como segredo seu: a mesa só sabe o que você marcar.</p>
        {fim.faltou.length > 0 && <><p>Não consegui trazer estes, que continuam na sua pasta:</p><ul className="achados">{fim.faltou.map((x) => <li key={x}><span /><span className="mini"><Icone n="fechar" /></span><span className="qual">{x}</span></li>)}</ul></>}
        <footer><button className="btn primary" onClick={sair}><Icone n="feito" />Abrir o mundo</button></footer>
      </> : !p ? <>
        <p>Escolha a pasta onde está a sua campanha: textos, Word, imagens, mapas, notas do Obsidian e livros em PDF. Você confere tudo antes, e nada entra sem o seu clique.</p>
        <p className="mute">O aplicativo só lê e copia. Os seus arquivos continuam onde estão, do mesmo jeito.</p>
        <footer><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" onClick={() => void pick()}><Icone n="pasta" />Escolher a pasta</button></footer>
      </> : <>
        <div className="duo destino"><label>Colocar em<select className="input" value={to} disabled={!!here} onChange={(e) => setTo(e.target.value)}>{!here && <option value={NOVO}>Um mundo novo</option>}{(here ? [here] : worlds).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>{to === NOVO && <label>Nome do mundo<input className="input" value={nome} maxLength={200} onChange={(e) => setNome(e.target.value)} /></label>}</div>
        {!l.length ? <p>Essa pasta está vazia.</p> : <>
          <p className="mute">Separei pelo nome das pastas e dos arquivos. Confira e mude o que estiver errado.</p>
          <div className="filtros">{abas.map((a) => <button key={a.id} aria-pressed={a === atual} onClick={() => { setAba(a.id); setSel(new Set()); setAte(PASSO) }}><Icone n={a.icon} />{a.label} {a.itens.length}</button>)}</div>
          {atual.id === 'duvida' && <p>O nome destes não diz o que são. Diga a seção, ou eles entram em Notas.</p>}
          {atual.itens.some((x) => x.tipo !== 'fora') && <div className="chips"><label className="check"><input type="checkbox" checked={sel.size > 0 && atual.itens.every((x) => x.tipo === 'fora' || sel.has(x.i))} onChange={(e) => setSel(new Set(e.target.checked ? atual.itens.filter((x) => x.tipo !== 'fora').map((x) => x.i) : []))} /> Marcar todos</label>
            <select className="input curto" aria-label="O que são os marcados" disabled={!sel.size} value="" onChange={(e) => por([...sel], e.target.value)}><option value="">{sel.size ? `${sel.size} ${sel.size === 1 ? 'marcado vai' : 'marcados vão'} para…` : 'Marque para mudar vários'}</option>{atual.id !== 'livro' && opcoes}{atual.id === 'fora' && <option value="sim">Trazer assim mesmo</option>}{atual.id !== 'fora' && <option value="nao">Não trazer</option>}</select></div>}
          <ul className="achados">{atual.itens.slice(0, ate).map(linha)}</ul>
          {atual.itens.length > ate && <button className="btn small" onClick={() => setAte(ate + PASSO)}>Mostrar mais {Math.min(PASSO, atual.itens.length - ate)}</button>}
        </>}
        <footer><button className="btn" onClick={() => void pick()}>Escolher outra pasta</button><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" disabled={!vai.length || (to === NOVO && !nome.trim())} onClick={() => void bring()}><Icone n="feito" />Trazer {paginas === 1 ? '1 página' : `${paginas} páginas`}{vai.some((x) => x.tipo === 'livro') ? ' e os livros' : ''}</button></footer>
      </>}
    </Modal>
  )
}
