import { useEffect, useMemo, useState } from 'react'
import { sectionOf, type Entity, type Kind } from '@shared/modelo'
import { useStore } from '../estado'
import { TERRENOS } from '@shared/cena'
import { LevarMapas } from '../pecas/LevarMapas'
import { Icone } from '../pecas/Icone'
import { Face, search } from '../pecas/pecas'

/** Um mapa preparado também se acha por região, local, tipo e hora */
const marcas = (e: Entity): string[] => (e.cena ? [...new Set([...e.tags, e.cena.regiao, e.cena.local, e.cena.terreno && TERRENOS[e.cena.terreno], e.cena.hora === 'noite' ? 'De noite' : e.cena.hora === 'dia' ? 'De dia' : '', e.cena.proxima ? 'Próxima sessão' : ''].filter((x): x is string => !!x))] : e.tags)
export const brief = (e: Entity) => e.subtitle || e.fields.find((f) => /^(resumo|quem s[ãa]o|como [ée]|apar[êe]ncia|sobre)/i.test(f.label))?.value || ''
export function Card({ e, onHover }: { e: Entity; onHover?: () => void }) {
  const s = useStore()
  return <button className={'carta' + (e.image ? '' : ' sem')} onClick={() => s.open(e.id)} onPointerEnter={onHover} onFocus={onHover}><Face e={e} /><span className="info"><b>{e.name}</b><span>{brief(e)}</span></span></button>
}
export function Lista({ kind }: { kind: Kind }) {
  const s = useStore()
  const sec = sectionOf(kind)
  const [q, setQ] = useState('')
  const [tag, setTag] = useState('')
  const [hover, setHover] = useState<string>()
  const [levar, setLevar] = useState(false)
  useEffect(() => { setQ(''); setTag(''); setHover(undefined) }, [kind])
  const all = useMemo(() => s.ents.filter((e) => e.kind === kind), [s.ents, kind])
  const tags = useMemo(() => { const m = new Map<string, number>(); all.forEach((e) => marcas(e).forEach((t) => m.set(t, (m.get(t) ?? 0) + 1))); return [...m].sort((a, b) => b[1] - a[1]) }, [all])
  const shown = useMemo(() => {
    const base = all.filter((e) => !tag || (tag === '\0pj' ? e.pj : marcas(e).includes(tag)))
    return q.trim() ? search(base, q) : base.sort((a, b) => (kind === 'sessao' ? (b.number ?? 0) - (a.number ?? 0) : 0) || Number(!!b.pj) - Number(!!a.pj) || Number(!!b.image) - Number(!!a.image) || a.name.localeCompare(b.name, 'pt-BR'))
  }, [all, tag, q, kind])
  const star = shown.find((e) => e.id === hover) ?? shown[0]
  const add = () => { const n = Math.max(0, ...all.map((e) => e.number ?? 0)) + 1; s.start(kind, kind === 'sessao' ? `Sessão ${n}` : sec.add, kind === 'sessao' ? { number: n } : {}) }
  const rows = kind === 'nota' || kind === 'musica' || kind === 'sessao'
  return (
    <section className="lista">
      <header className="topo"><h1>{sec.label}</h1>{all.length > 0 && <input className="input" type="search" placeholder={`Procurar em ${sec.label.toLowerCase()}`} aria-label="Procurar" value={q} onChange={(e) => setQ(e.target.value)} />}{kind === 'mapa' && all.length > 0 && <button className="btn" onClick={() => setLevar(true)}><Icone n="tocha" />Levar para o Foundry</button>}<button className="btn primary" onClick={add}><Icone n="mais" />{sec.add}</button></header>
      {(tags.length > 0 || all.some((e) => e.pj)) && (
        <div className="filtros"><button aria-pressed={!tag} onClick={() => setTag('')}>Tudo</button>{all.some((e) => e.pj) && <button aria-pressed={tag === '\0pj'} onClick={() => setTag('\0pj')}>Dos jogadores</button>}{tags.slice(0, 14).map(([t]) => <button key={t} aria-pressed={tag === t} onClick={() => setTag(t)}>{t}</button>)}</div>
      )}
      {!all.length ? <div className="zero"><p>Nada em {sec.label} ainda.</p></div> : !shown.length ? <p className="mute">Nada encontrado. Tente outra palavra.</p> : rows ? (
        <div className="linhas">{shown.map((e) => (
          <div key={e.id} className="linha">
            {kind === 'musica' && <button className="btn round" aria-label={`Tocar ${e.name}`} disabled={!e.url} onClick={() => void window.api.openUrl(e.url!).catch(() => s.say('Não consegui abrir esse link.', true))}><Icone n="tocar" /></button>}
            <button className="corpo" onClick={() => s.open(e.id)}>{kind === 'sessao' && <span className="num">{e.number}</span>}<b>{e.name}</b><span className="mute">{kind === 'sessao' ? `${e.scenes?.length ?? 0} cenas${e.done ? ' · jogada' : ''}` : brief(e) || e.tags.join(', ')}</span></button>
            {kind === 'sessao' && <button className="btn" onClick={() => s.go({ view: 'mesa', id: e.id })}><Icone n="sessao" />Abrir na mesa</button>}
          </div>))}</div>
      ) : (
        <div className={'palco k-' + kind}><div className="grade">{shown.map((e) => <Card key={e.id} e={e} onHover={() => setHover(e.id)} />)}</div>{star && <aside className="vitrine" aria-hidden key={star.id}><Face e={star} full /><div><b>{star.name}</b><span>{brief(star)}</span></div></aside>}</div>
      )}
      {levar && <LevarMapas onClose={() => setLevar(false)} />}
    </section>
  )
}
