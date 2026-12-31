import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import type { World } from '@shared/modelo'
import { img, useStore } from '../estado'
import { themeOf, THEMES } from '../temas'
import { colorVars } from '../temas/cor'
import { Icone } from './Icone'
import { ImageDrop, Modal } from './pecas'

export function ThemePick({ value, onChange }: { value: string; onChange: (t: string) => void }) {
  return (
    <div className="themes" role="radiogroup" aria-label="Tema">
      {THEMES.map((t) => (
        <button key={t.id} role="radio" aria-checked={value === t.id} onClick={() => onChange(t.id)}>
          <span className="amostra" data-theme={t.id}><i /><b>Aa</b><em /><em /></span><strong>{t.name}</strong><small>{t.about}</small>
        </button>
      ))}
    </div>
  )
}

type Cara = Pick<World, 'name' | 'system' | 'tagline' | 'color' | 'theme' | 'cover'>
const cara = ({ name, system, tagline, color, theme, cover }: World): Cara => ({ name, system, tagline, color, theme, cover })
const NADA = 'Guarda sozinho enquanto você muda.'

/** Tudo o que é do mundo em si. Cada mudança já vai para `onChange`: fechar de qualquer jeito não perde nada. */
export function EditarMundo({ title, world, onChange, guardar, onClose, topo, children }: { title: string; world: World; onChange: (w: World) => void; guardar: (name: string, file: File) => Promise<string | undefined>; onClose: () => void; topo?: ReactNode; children?: ReactNode }) {
  const [antes] = useState(() => cara(world))
  const [nome, setNome] = useState<string | null>(null)
  // A imagem demora a chegar: ela entra no mundo como ele estiver na hora, e a janela espera por ela
  const agora = useRef(world)
  agora.current = world
  const vindo = useRef<Promise<unknown>>(Promise.resolve())
  const muda = (p: Partial<Cara>) => { agora.current = { ...agora.current, ...p }; onChange(agora.current) }
  const fechar = () => void vindo.current.then(onClose)
  const trazer = (name: string, file: File) => { const p = guardar(name, file).then((cover) => { if (cover) muda({ cover }); return undefined }); vindo.current = p; return p }
  const mudou = (Object.keys(antes) as (keyof Cara)[]).some((k) => (antes[k] || '') !== (world[k] || ''))
  const vazio = nome !== null && !nome.trim()
  const enter = (e: KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); fechar() } }
  return (
    <Modal title={title} wide onClose={fechar}>
      <div className="corpo-mundo">
        {topo}
        <div className="foto-mundo">
          {world.cover ? <img src={img(world.id, world.cover)} alt="" /> : <span style={colorVars(world.color)}>{world.name.slice(0, 1)}</span>}
          <div className="chips"><ImageDrop name="capa" className="btn small" guardar={trazer} onImage={() => {}}><Icone n="mapa" />{world.cover ? 'Trocar capa' : 'Escolher capa'}</ImageDrop>{world.cover && <button className="btn small" onClick={() => muda({ cover: undefined })}><Icone n="fechar" />Tirar capa</button>}</div>
        </div>
        <div className="duo">
          <label>Nome do mundo<input className="input" data-foco maxLength={200} value={nome ?? world.name} aria-invalid={vazio || undefined} onKeyDown={enter} onBlur={() => setNome(null)} onChange={(e) => { setNome(e.target.value); muda({ name: e.target.value.trim() || antes.name }) }} /></label>
          <label>Sistema de regras<input className="input" maxLength={200} placeholder="D&D 5e, Ordem Paranormal…" value={world.system} onKeyDown={enter} onChange={(e) => muda({ system: e.target.value })} /></label>
        </div>
        <div className="duo">
          <label>Em uma frase<input className="input" maxLength={500} value={world.tagline} onKeyDown={enter} onChange={(e) => muda({ tagline: e.target.value })} /></label>
          <label>Cor do mundo<input className="input cor" type="color" value={world.color} onChange={(e) => muda({ color: e.target.value })} /></label>
        </div>
        <div className="rotulo">Tema</div><ThemePick value={themeOf(world.theme)} onChange={(theme) => muda({ theme })} />
        {children}
      </div>
      <footer><span className="mute" role="status">{vazio ? `O mundo precisa de um nome. Continua como ${antes.name}.` : mudou ? 'Guardado.' : NADA}</span><button className="btn" disabled={!mudou} onClick={() => { setNome(null); muda(antes) }}><Icone n="refazer" />Desfazer mudanças</button><button className="btn primary" onClick={fechar}><Icone n="feito" />Pronto</button></footer>
    </Modal>
  )
}

/** O nome grande do Início: clicar e escrever por cima */
export function NomeDoMundo() {
  const { world, setWorld, say } = useStore()
  const [texto, setTexto] = useState<string | null>(null)
  const era = useRef<string | null>(null)
  const sair = () => {
    const antes = era.current
    era.current = null
    setTexto(null)
    if (antes === null) return
    if (!texto?.trim()) say(`O mundo precisa de um nome. Voltou para ${antes}`, true)
    else if (world.name !== antes) say(`Agora se chama ${world.name}`)
  }
  return (
    <>
      <h1><textarea className="nome-mundo" rows={1} maxLength={200} aria-label="Nome do mundo" aria-describedby="dica-nome" spellCheck={false} value={texto ?? world.name}
        onFocus={() => { era.current = world.name; setTexto(world.name) }} onBlur={sair}
        onChange={(e) => { const t = e.target.value.replace(/\s*\n\s*/g, ' '); setTexto(t); setWorld({ ...world, name: t.trim() || era.current || world.name }) }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() }
          if (e.key === 'Escape') { if (era.current !== null && era.current !== world.name) setWorld({ ...world, name: era.current }); era.current = null; e.currentTarget.blur() }
        }} /></h1>
      <p className="dica-nome" id="dica-nome"><Icone n="nota" />{texto === null ? 'Clique no nome para mudar' : 'Enter para terminar, Esc para desfazer'}</p>
    </>
  )
}
