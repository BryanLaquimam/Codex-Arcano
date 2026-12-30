import { memo, useMemo, useRef, useState, type ReactNode } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { SKIP, visit } from 'unist-util-visit'
import YAML from 'yaml'
import type { Entity } from '@shared/modelo'
import { useStore } from '../estado'
import { doEmoji, FORA, RE_EMOJI } from '../icones'
import { Icone } from './Icone'

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** Nomes do mundo viram links sozinhos dentro dos textos */
function linker(ents: Entity[], self?: string) {
  const map = new Map<string, string>()
  for (const e of ents) if (['personagem', 'lugar', 'faccao', 'item', 'historia'].includes(e.kind) && e.id !== self && e.name.length > 3 && !map.has(e.name)) map.set(e.name, e.id)
  if (!map.size) return () => () => {}
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(${[...map.keys()].sort((a, b) => b.length - a.length).map(esc).join('|')})(?![\\p{L}\\p{N}])`, 'gu')
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return () => (tree: any) => visit(tree, 'text', (node: any, i: number | undefined, parent: any) => {
    if (!parent || i === undefined || parent.type === 'link') return
    const text: string = node.value.replace(/\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|([^\]]+))?\]\]/g, (_: string, a: string, b?: string) => b ?? a)
    const out: unknown[] = []
    let at = 0
    for (const m of text.matchAll(re)) {
      if (m.index > at) out.push({ type: 'text', value: text.slice(at, m.index) })
      out.push({ type: 'link', url: '#' + map.get(m[1]), children: [{ type: 'text', value: m[1] }] })
      at = m.index + m[1].length
    }
    if (!out.length && text === node.value) return
    if (at < text.length) out.push({ type: 'text', value: text.slice(at) })
    parent.children.splice(i, 1, ...out)
    return [SKIP, i + out.length]
  })
}
/** Emoji vira ícone do tema só na hora de mostrar: o texto guardado não muda */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const icons = () => (tree: any) => visit(tree, 'text', (node: any, i: number | undefined, parent: any) => {
  if (!parent || i === undefined) return
  const out: unknown[] = []
  let at = 0
  for (const m of String(node.value).matchAll(RE_EMOJI)) {
    if (FORA.test(m[0])) continue
    if (m.index > at) out.push({ type: 'text', value: node.value.slice(at, m.index) })
    out.push({ type: 'emoji', data: { hName: 'span', hProperties: { dataEmoji: m[0] } }, children: [] })
    at = m.index + m[0].length
  }
  if (!out.length) return
  if (at < node.value.length) out.push({ type: 'text', value: node.value.slice(at) })
  parent.children.splice(i, 1, ...out)
  return [SKIP, i + out.length]
})
const flat = (v: unknown): string => (Array.isArray(v) ? v.map(flat).join('; ') : v && typeof v === 'object' ? Object.entries(v).map(([k, x]) => `${k}: ${flat(x)}`).join(', ') : String(v ?? ''))
function Stats({ src }: { src: string }) {
  let d: unknown
  try { d = YAML.parse(src) } catch { /* mostra o texto */ }
  if (!d || typeof d !== 'object') return <pre>{src}</pre>
  return <dl className="stats">{Object.entries(d).filter(([, v]) => flat(v)).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{flat(v)}</dd></div>)}</dl>
}
export const Rich = memo(function Rich({ text, self }: { text: string; self?: string }) {
  const { ents, open } = useStore()
  const names = ents.map((e) => e.id + e.name).join()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const plugins = useMemo(() => [remarkGfm, linker(ents, self), icons], [names, self])
  return (
    <div className="rich">
      <ReactMarkdown remarkPlugins={plugins} disallowedElements={['img']} components={{
        a: ({ href, children }) => (href?.startsWith('#') ? <button className="link" onClick={() => open(href.slice(1))}>{children}</button> : <button className="link" onClick={() => href && void window.api.openUrl(href).catch(() => {})}>{children}</button>),
        span: ({ node, children }) => { const e = String(node?.properties.dataEmoji ?? ''); if (!e) return <span>{children}</span>; const d = doEmoji(e); return <Icone n={d.nome} cor={d.cor} dica={e} /> },
        pre: ({ children }) => <>{children}</>,
        code: ({ className, children }) => (className === 'language-ficha' ? <Stats src={String(children)} /> : className || String(children).includes('\n') ? <pre>{children}</pre> : <code>{children}</code>)
      }}>{text}</ReactMarkdown>
    </div>
  )
})
/** Texto livre: lido bonito, editado com um clique, com botões de formatação */
export function Texto({ value, onChange, self, hint, label }: { value: string; onChange: (v: string) => void; self?: string; hint: string; label: string }) {
  const [edit, setEdit] = useState(false)
  const ref = useRef<HTMLTextAreaElement>(null)
  const wrap = (a: string, b = a) => { const t = ref.current!; const [i, j] = [t.selectionStart, t.selectionEnd]; onChange(value.slice(0, i) + a + value.slice(i, j) + b + value.slice(j)); requestAnimationFrame(() => { t.focus(); t.setSelectionRange(i + a.length, j + a.length) }) }
  const line = (p: string) => { const t = ref.current!; const i = value.lastIndexOf('\n', t.selectionStart - 1) + 1; onChange(value.slice(0, i) + p + value.slice(i)); requestAnimationFrame(() => t.focus()) }
  const B = ({ on, children }: { on: () => void; children: ReactNode }) => <button className="btn small" onMouseDown={(e) => e.preventDefault()} onClick={on}>{children}</button>
  if (!edit) return value.trim() ? <div className="texto"><button className="btn small edit" onClick={() => setEdit(true)}><Icone n="nota" />Editar texto</button><Rich text={value} self={self} /></div> : <button className="empty" onClick={() => setEdit(true)}>{hint}</button>
  return (
    <div className="texto">
      <div className="tools"><B on={() => wrap('**')}><b>Negrito</b></B><B on={() => wrap('*')}><i>Itálico</i></B><B on={() => line('## ')}>Título</B><B on={() => line('- ')}>Lista</B><B on={() => line('> ')}>Citação</B><button className="btn small primary" onClick={() => setEdit(false)}><Icone n="feito" />Pronto</button></div>
      <textarea ref={ref} className="input long" autoFocus aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}
