import { useEffect, useMemo, useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { calendarioParaFoundry, fichaParaFoundry, type ParaFoundry } from '@shared/foundry'
import { conhecido, podeIr } from '@shared/jogadores'
import { sectionOf } from '@shared/modelo'
import { curta } from '@shared/tempo'
import { themeOf } from '../temas'
import { useComp } from '../acervo'
import { plain, useStore } from '../estado'
import { Icone } from './Icone'
import { Modal } from './pecas'

const html = (md: string) => (md.trim() ? renderToStaticMarkup(<ReactMarkdown remarkPlugins={[remarkGfm]} disallowedElements={['img']}>{md}</ReactMarkdown>) : '')
const MODULO = 'https://github.com/BryanLaquimam/Codex-Arcano/releases/latest/download/module.json'

/** Calendário e fichas num arquivo que o módulo do Foundry lê */
export function LevarFoundry({ cal: startCal, only, onClose }: { cal?: boolean; only?: string; onClose: () => void }) {
  const s = useStore()
  const c = useComp()
  useEffect(() => c.load(), [c])
  const cf = useMemo(() => calendarioParaFoundry(s.world), [s.world])
  const [cal, setCal] = useState(!!startCal)
  const [dnd, setDnd] = useState(/d\s*&\s*d|dungeons|5e|dnd/i.test(s.world.system) || c.acervo.cats.some((x) => x.id === 'magias'))
  const srd = (x: string) => /^SRD 5/.test(x)
  const [comSrd, setComSrd] = useState(false)
  const [cats, setCats] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const base = only ? c.fichas.filter((f) => f.cat + '/' + f.id === only) : c.fichas.filter((f) => comSrd || !srd(f.source))
  const vao = only ? base : base.filter((f) => cats.includes(f.cat))
  const save = async () => {
    setBusy(true)
    try {
      await new Promise((r) => setTimeout(r, 30))
      const docs: NonNullable<ParaFoundry['fichas']>['docs'] = []
      for (const [i, f] of vao.entries()) { docs.push(fichaParaFoundry(f, c.acervo.cats, dnd, html, s.world.id)); if (i % 40 === 39) await new Promise((r) => setTimeout(r)) }
      const a: ParaFoundry = { formato: 'codex-arcano-foundry', versao: 1, mundo: { id: s.world.id, nome: s.world.name, tema: themeOf(s.world.theme), cor: s.world.color }, ...(cal && cf ? { calendario: cf } : {}), ...(docs.length ? { fichas: { sistema: dnd ? 'dnd5e' : '', docs } } : {}), ...(docs.length && c.acervo.credits.length ? { creditos: c.acervo.credits } : {}) }
      if (await window.api.saveText(`${s.world.id}-foundry.json`, JSON.stringify(a))) { s.say('Arquivo salvo. No Foundry, abra o Codex Arcano e use Importar arquivo.'); onClose() } else setBusy(false)
    } catch (e) { s.say(plain(e), true); setBusy(false) }
  }
  return (
    <Modal title="Levar para o Foundry" wide onClose={() => !busy && onClose()}>
      {!only && cf && <section><label className="check"><input type="checkbox" checked={cal} onChange={(e) => setCal(e.target.checked)} /> <b>Calendário</b></label>{cal && <div className="vai"><p>Vão os meses, as luas, as estações, a data de hoje e {cf.eventos.length ? 'só estes acontecimentos, que você marcou como conhecidos:' : 'nenhum acontecimento, porque você não marcou nenhum como conhecido.'}</p>{cf.eventos.length > 0 && <ul>{cf.eventos.map((e, i) => <li key={i}>{e.title} <span className="mute">{curta(s.world.calendar!, e.date)}</span></li>)}</ul>}<p className="mute">Vai só o título deles. Ameaças, pistas e o resto ficam aqui.</p></div>}</section>}
      {!only && c.fichas.length > 0 && <section><h3>Fichas</h3><div className="chips">{c.acervo.cats.map((x) => { const n = base.filter((f) => f.cat === x.id).length; return n > 0 && <label className="check" key={x.id}><input type="checkbox" checked={cats.includes(x.id)} onChange={(e) => setCats(e.target.checked ? [...cats, x.id] : cats.filter((y) => y !== x.id))} /> {x.label} <small className="mute">{n}</small></label> })}</div>
        {c.fichas.some((f) => srd(f.source)) && <label className="check"><input type="checkbox" checked={comSrd} onChange={(e) => setComSrd(e.target.checked)} /> Levar também as do SRD público <small className="mute">(o D&D do Foundry já traz essas prontas)</small></label>}</section>}
      {(only || cats.length > 0) && <section><label className="check"><input type="checkbox" checked={dnd} onChange={(e) => setDnd(e.target.checked)} /> <b>Montar para D&D 5e</b></label><p className="mute">{dnd ? 'Ataques, danos, testes e condições que o texto deixa claros já vão prontos para usar. Confira antes de levar à mesa: o que o texto não diz fica só escrito.' : 'Vão como texto para consultar, em qualquer sistema.'}</p></section>}
      <details className="ajuda"><summary>Como instalar no Foundry</summary><p>No Foundry 14, em Módulos, escolha Instalar Módulo e cole este endereço no campo do manifesto. Depois ative o Codex Arcano no seu mundo.</p><p><input className="input" readOnly value={MODULO} aria-label="Endereço do módulo" onFocus={(e) => e.target.select()} /></p></details>
      <footer><button className="btn" disabled={busy} onClick={onClose}>Cancelar</button><button className="btn primary" disabled={busy || !(cal && cf) && !vao.length} onClick={() => void save()}><Icone n="feito" />{busy ? 'Montando…' : 'Salvar arquivo'}</button></footer>
    </Modal>
  )
}
/** O mundo inteiro, ou a versão dos jogadores */
export function SalvarMundo({ onClose }: { onClose: () => void }) {
  const s = useStore()
  const c = useComp()
  useEffect(() => c.load(), [c])
  const [who, setWho] = useState<'tudo' | 'jogadores' | 'comum'>('tudo')
  const [pdf, setPdf] = useState(false)
  const l = useMemo(() => s.ents.filter((e) => podeIr(e) && e.id !== s.draft), [s.ents, s.draft])
  const [ids, setIds] = useState(() => new Set(l.filter(conhecido).map((e) => e.id)))
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true)
    try { await s.flush(); if (who === 'comum') { if (await window.api.savePlain(s.world.id, pdf)) { s.say('Pasta criada'); onClose() } else setBusy(false) } else if (await window.api.saveWorldFile(s.world.id, who === 'tudo' ? { livros: pdf } : { jogadores: [...ids] })) { s.say('Mundo salvo em um arquivo'); onClose() } else setBusy(false) } catch (e) { s.say(plain(e), true); setBusy(false) }
  }
  return (
    <Modal title="Levar o mundo" wide onClose={() => !busy && onClose()}>
      <div className="filtros"><button aria-pressed={who === 'tudo'} onClick={() => setWho('tudo')}>Tudo, com segredos</button><button aria-pressed={who === 'jogadores'} onClick={() => setWho('jogadores')}>Só o que os jogadores sabem</button><button aria-pressed={who === 'comum'} onClick={() => setWho('comum')}>Pasta comum</button></div>
      {who !== 'jogadores' ? <><p>{who === 'tudo' ? 'Um arquivo só, para guardar uma cópia ou abrir em outro computador com o Codex Arcano. Leva tudo: segredos, sessões, imagens e o compêndio.' : 'Uma pasta com os textos e as imagens separados por seção, para abrir no Obsidian, no Bloco de Notas ou onde quiser. Vai tudo, com segredos. Para guardar uma cópia fiel do mundo, use a primeira opção.'}</p>{c.acervo.books.length > 0 && <label className="check"><input type="checkbox" checked={pdf} onChange={(e) => setPdf(e.target.checked)} /> Levar os livros em PDF <small className="mute">(só para você, não passe adiante)</small></label>}</>
        : <><p>Escolha quem e o que os jogadores já conhecem. De cada um vão o nome, a imagem, a aparência e o que está marcado como <b>A mesa sabe</b>. Textos livres, notas, sessões, pistas, ameaças e cartas não vão.</p><div className="escolhe">{l.map((e) => <label className="check" key={e.id}><input type="checkbox" checked={ids.has(e.id)} onChange={(x) => { const n = new Set(ids); if (x.target.checked) n.add(e.id); else n.delete(e.id); setIds(n) }} /> {e.name} <small className="mute">{sectionOf(e.kind).one}</small></label>)}</div></>}
      <footer><button className="btn" disabled={busy} onClick={onClose}>Cancelar</button><button className="btn primary" disabled={busy} onClick={() => void save()}><Icone n="feito" />{busy ? 'Salvando…' : who === 'comum' ? 'Escolher onde criar' : 'Salvar arquivo'}</button></footer>
    </Modal>
  )
}
