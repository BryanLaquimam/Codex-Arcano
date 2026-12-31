import { useEffect, useMemo, useRef, useState } from 'react'
import { fold, SECTIONS, type Kind, type World } from '@shared/modelo'
import { emPastas, resumo, type Achado, type Andamento, type Decisao } from '@shared/pasta'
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
const FASES: Record<Andamento['fase'], string> = { listar: 'Procurando arquivos', olhar: 'Olhando os arquivos', ler: 'Lendo os textos', copiar: 'Copiando as imagens', gravar: 'Montando as páginas' }
const conta = (n: number) => n.toLocaleString('pt-BR')

/** O que dá para mandar a quem for ajudar, sem contar nada da campanha. A pessoa lê antes de copiar. */
function Resumo({ texto, say }: { texto: string; say: (m: string, bad?: boolean) => void }) {
  const copiar = () => void window.api.copySummary(texto).then(() => say('Resumo copiado'), () => say('Não consegui copiar. Selecione o texto e use Ctrl+C', true))
  return (
    <details className="tp-resumo"><summary>Precisa de ajuda com esta pasta?</summary>
      <p className="mute">Este resumo só tem números e tipos de arquivo. Não tem nomes nem textos seus, então dá para mandar a qualquer pessoa.</p>
      <textarea className="input" readOnly rows={9} aria-label="Resumo da pasta" value={texto} />
      <button className="btn small" onClick={copiar}>Copiar o resumo</button>
    </details>
  )
}

export function TrazerPasta({ here, worlds, say, onClose, onDone }: { here?: World; worlds: World[]; say: (m: string, bad?: boolean) => void; onClose: () => void; onDone: (w: World) => void }) {
  const [p, setP] = useState<{ nome: string; achados: Achado[]; bytes: number }>()
  const [busy, setBusy] = useState('')
  const [passo, setPasso] = useState<Andamento>()
  const ultimo = useRef<Andamento>(undefined)
  const parou = useRef(false)
  const [parando, setParando] = useState(false)
  const [erro, setErro] = useState<{ texto: string; andamento?: Andamento }>()
  const [versao, setVersao] = useState('')
  const [dir, setDir] = useState('')
  const [busca, setBusca] = useState('')
  const [guarda, setGuarda] = useState(true)
  const [to, setTo] = useState(here?.id ?? NOVO)
  const [nome, setNome] = useState('')
  const [tem, setTem] = useState(new Set<string>())
  const [muda, setMuda] = useState<Record<number, Muda>>({})
  const [aba, setAba] = useState('')
  const [sel, setSel] = useState(new Set<number>())
  const [ate, setAte] = useState(PASSO)
  const [fim, setFim] = useState<{ world: World; texto: string; faltou: string[] }>()
  useEffect(() => () => { void window.api.dropFolder() }, [])
  useEffect(() => { void window.api.version().then(setVersao) }, [])
  useEffect(() => window.api.onFolder((a) => { ultimo.current = a; setPasso(a) }), [])
  const comeca = (t: string) => { ultimo.current = undefined; parou.current = false; setParando(false); setPasso(undefined); setErro(undefined); setBusy(t) }
  const parar = () => { parou.current = true; setParando(true); void window.api.stopFolder() }
  const falhou = (e: unknown) => { if (!parou.current) setErro({ texto: plain(e), andamento: ultimo.current }); else say(plain(e)) }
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
  // Numa pasta grande, o jeito rápido é dizer o que é uma pasta inteira
  const dirs = useMemo(() => {
    const n = new Map<string, number>()
    for (const x of atual?.itens ?? []) { const p = x.rel.split('/').slice(0, -1); for (let i = 1; i <= p.length; i++) { const d = p.slice(0, i).join('/'); n.set(d, (n.get(d) ?? 0) + 1) } }
    const todas = [...n].sort((a, b) => a[0].localeCompare(b[0], 'pt-BR', { numeric: true }))
    return todas.length > 400 ? todas.filter(([d]) => d.split('/').length <= 2).slice(0, 1000) : todas
  }, [atual])
  const daqui = dirs.some(([d]) => d === dir) ? dir : ''
  const vistos = useMemo(() => { const q = fold(busca.trim()); return (atual?.itens ?? []).filter((x) => (!daqui || x.rel.startsWith(daqui + '/')) && (!q || fold(`${x.name} ${x.rel}`).includes(q))) }, [atual, daqui, busca])
  const marcaveis = vistos.filter((x) => x.tipo !== 'fora')
  const recorta = () => { setSel(new Set()); setAte(PASSO) }
  const comPasta = l.some((x) => x.on && x.pasta && x.de === undefined && emPastas(x.kind ?? 'nota'))
  const vai = l.filter((x) => x.on)
  const paginas = vai.filter((x) => x.tipo !== 'livro' && x.de === undefined).length

  const pick = async () => {
    comeca('Olhando a pasta')
    try { const r = await window.api.pickFolder(); if (r) { setP(r); setNome(r.nome); setMuda({}); recorta(); setAba(''); setDir(''); setBusca('') } } catch (e) { setP(undefined); falhou(e) } finally { setBusy('') }
  }
  const por = (ids: number[], v: string) => { setMuda((m) => { const n = { ...m }; for (const i of ids) { const a = p!.achados[i]; if (a.tipo === 'fora' || (a.tipo === 'livro' && v !== 'nao' && v !== 'sim')) continue; const { kind: _, ...resto } = n[i] ?? {}; n[i] = v === 'nao' ? { ...n[i], on: false } : v === 'sim' ? { ...resto, on: true } : { ...resto, on: true, kind: v as Kind } } return n }); setSel(new Set()) }
  const bring = async () => {
    comeca('Copiando')
    try {
      const lista: Decisao[] = vai.filter((x) => x.tipo !== 'livro').map((x) => ({ i: x.i, name: x.name, ...(x.kind ? { kind: x.kind } : {}), ...(x.de !== undefined ? { de: x.de } : {}), ...(guarda && x.pasta ? { pasta: x.pasta } : {}) }))
      const r = await window.api.bringFolder(lista, to === NOVO ? { novo: { name: nome.trim(), tagline: '', system: '', theme: THEMES[0].id, color: '#d9a441' } } : { id: to })
      const faltou = r.faltou
      const livros = vai.filter((x) => x.tipo === 'livro')
      let n = 0
      setPasso(undefined)
      for (const x of livros) {
        // O mundo já está pronto: parar aqui só deixa os livros que faltam para depois
        if (parou.current) { faltou.push(x.rel); continue }
        try {
          setBusy(`Abrindo ${x.name}…`)
          const { lerTudo } = await import('./pdf')
          const data = await window.api.folderBook(x.i)
          const t = await lerTudo(data.slice(), (a, b) => { if (parou.current) throw new Error('parou'); setBusy(`${x.name}: página ${conta(a)} de ${conta(b)}`) })
          await window.api.addBook(r.world.id, x.name, data, t.pages, t.count)
          n++
        } catch { faltou.push(x.rel) }
      }
      setFim({ world: r.world, faltou, texto: [r.count && (r.count === 1 ? '1 página' : `${conta(r.count)} páginas`), n && (n === 1 ? '1 livro' : `${n} livros`)].filter(Boolean).join(' e ') || 'Nada' })
    } catch (e) { falhou(e) } finally { setBusy('') }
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
  const fatos = { versao, bytes: p?.bytes }
  const feitos = passo ? `${FASES[passo.fase]}: ${passo.total ? `${conta(passo.n)} de ${conta(passo.total)}` : conta(passo.n)}` : busy
  const sair = () => { if (!busy) { if (fim) onDone(fim.world); else onClose() } }
  return (
    <Modal title="Trazer uma pasta" wide onClose={sair}>
      {busy ? <div className="tp-anda">
        <p role="status">{parando ? 'Parando…' : feitos}</p>
        <progress aria-label={busy} {...(passo?.total ? { max: passo.total, value: passo.n } : {})} />
        <p className="mute">Os seus arquivos continuam onde estão. Pasta grande pode levar alguns minutos.</p>
        <footer><button className="btn" disabled={parando} onClick={parar}>Parar</button></footer>
      </div> : fim ? <>
        <p>{fim.texto} em <b>{fim.world.name}</b>. Entrou tudo como segredo seu: a mesa só sabe o que você marcar.</p>
        {fim.faltou.length > 0 && <><p>{fim.faltou.length === 1 ? 'Este não entrou e continua na sua pasta:' : `Estes ${conta(fim.faltou.length)} não entraram e continuam na sua pasta:`}</p><ul className="achados">{fim.faltou.slice(0, 500).map((x) => <li key={x}><span /><span className="mini"><Icone n="fechar" /></span><span className="qual">{x}</span></li>)}</ul><Resumo say={say} texto={resumo(p?.achados ?? [], { ...fatos, faltou: fim.faltou.length })} /></>}
        <footer><button className="btn primary" onClick={sair}><Icone n="feito" />Abrir o mundo</button></footer>
      </> : erro ? <>
        <p role="alert"><b>Não deu para terminar.</b> {erro.texto[0]?.toUpperCase() + erro.texto.slice(1)}</p>
        <p className="mute">Os seus arquivos continuam onde estão, do mesmo jeito.</p>
        <Resumo say={say} texto={resumo(p?.achados ?? [], { ...fatos, erro: erro.texto, andamento: erro.andamento })} />
        <footer>{p && <button className="btn" onClick={() => setErro(undefined)}>Voltar para a lista</button>}<button className="btn primary" onClick={() => void pick()}><Icone n="pasta" />Escolher outra pasta</button></footer>
      </> : !p ? <>
        <p>Escolha a pasta onde está a sua campanha: textos, Word, imagens, mapas, notas do Obsidian e livros em PDF. Você confere tudo antes, e nada entra sem o seu clique.</p>
        <p className="mute">O aplicativo só lê e copia. Os seus arquivos continuam onde estão, do mesmo jeito.</p>
        <footer><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" onClick={() => void pick()}><Icone n="pasta" />Escolher a pasta</button></footer>
      </> : <>
        <div className="duo destino"><label>Colocar em<select className="input" value={to} disabled={!!here} onChange={(e) => setTo(e.target.value)}>{!here && <option value={NOVO}>Um mundo novo</option>}{(here ? [here] : worlds).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>{to === NOVO && <label>Nome do mundo<input className="input" value={nome} maxLength={200} onChange={(e) => setNome(e.target.value)} /></label>}</div>
        {!l.length ? <p>Essa pasta está vazia.</p> : <>
          <p className="mute">Separei pelo nome das pastas e dos arquivos. Confira e mude o que estiver errado.</p>
          <div className="filtros">{abas.map((a) => <button key={a.id} aria-pressed={a === atual} onClick={() => { setAba(a.id); recorta() }}><Icone n={a.icon} />{a.label} {conta(a.itens.length)}</button>)}</div>
          {atual.id === 'duvida' && <p>O nome destes não diz o que são. Diga a seção, ou eles entram em Notas.</p>}
          {(atual.itens.length > 12 || busca) && <div className="tp-recorte">
            {dirs.length > 0 && <select className="input" aria-label="Só os da pasta" value={daqui} onChange={(e) => { setDir(e.target.value); recorta() }}><option value="">Todas as pastas</option>{dirs.map(([d, n]) => <option key={d} value={d}>{d} ({conta(n)})</option>)}</select>}
            <input className="input" type="search" placeholder="Procurar por nome ou pasta" aria-label="Procurar por nome ou pasta" value={busca} onChange={(e) => { setBusca(e.target.value); recorta() }} />
          </div>}
          {marcaveis.length > 0 && <div className="chips"><label className="check"><input type="checkbox" checked={sel.size > 0 && marcaveis.every((x) => sel.has(x.i))} onChange={(e) => setSel(new Set(e.target.checked ? marcaveis.map((x) => x.i) : []))} /> {vistos.length < atual.itens.length ? `Marcar estes ${conta(marcaveis.length)}` : 'Marcar todos'}</label>
            <select className="input curto" aria-label="O que são os marcados" disabled={!sel.size} value="" onChange={(e) => por([...sel], e.target.value)}><option value="">{sel.size ? `${sel.size} ${sel.size === 1 ? 'marcado vai' : 'marcados vão'} para…` : 'Marque para mudar vários'}</option>{atual.id !== 'livro' && opcoes}{atual.id === 'fora' && <option value="sim">Trazer assim mesmo</option>}{atual.id !== 'fora' && <option value="nao">Não trazer</option>}</select></div>}
          {vistos.length ? <ul className="achados">{vistos.slice(0, ate).map(linha)}</ul> : <p>Nada com esse nome aqui.</p>}
          {vistos.length > ate && <button className="btn small" onClick={() => setAte(ate + PASSO)}>Mostrar mais {Math.min(PASSO, vistos.length - ate)}</button>}
          {comPasta && <label className="check"><input type="checkbox" checked={guarda} onChange={(e) => setGuarda(e.target.checked)} /> Manter as minhas pastas dentro de cada seção</label>}
          <Resumo say={say} texto={resumo(p.achados, fatos)} />
        </>}
        <footer><button className="btn" onClick={() => void pick()}>Escolher outra pasta</button><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" disabled={!vai.length || (to === NOVO && !nome.trim())} onClick={() => void bring()}><Icone n="feito" />Trazer {paginas === 1 ? '1 página' : `${conta(paginas)} páginas`}{vai.some((x) => x.tipo === 'livro') ? ' e os livros' : ''}</button></footer>
      </>}
    </Modal>
  )
}
