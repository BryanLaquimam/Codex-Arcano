import { useEffect, useState } from 'react'
import { plain } from '../estado'
import { Icone } from './Icone'

type Step = { at: 'parado' | 'procurando' | 'emdia' } | { at: 'achou'; version: string; size: number } | { at: 'baixando'; percent: number } | { at: 'erro'; why: string }

/** Rodapé da tela inicial: versão instalada e o botão de atualizar por dentro do aplicativo */
export function Atualizar() {
  const [version, setVersion] = useState('')
  const [s, set] = useState<Step>({ at: 'parado' })
  useEffect(() => { void window.api.version().then(setVersion) }, [])
  useEffect(() => window.api.onUpdate((percent) => set({ at: 'baixando', percent })), [])
  const find = () => {
    set({ at: 'procurando' })
    window.api.findUpdate().then((u) => set(u ? { at: 'achou', ...u } : { at: 'emdia' })).catch((e) => set({ at: 'erro', why: plain(e) }))
  }
  const install = () => {
    set({ at: 'baixando', percent: 0 })
    window.api.installUpdate().catch((e) => set({ at: 'erro', why: plain(e) }))
  }
  return (
    <footer className="atualizar">
      <span>Codex Arcano {version}</span>
      <span role="status">
        {s.at === 'procurando' && 'Procurando…'}
        {s.at === 'emdia' && 'Você já tem a versão mais nova.'}
        {s.at === 'achou' && `Saiu a versão ${s.version} (${Math.round(s.size / 1048576)} MB). O aplicativo fecha, instala e abre de novo. Seus mundos não mudam.`}
        {s.at === 'erro' && s.why}
        {s.at === 'baixando' && (s.percent < 100 ? 'Baixando a versão nova…' : 'Pronto. Fechando para instalar…')}
      </span>
      {s.at === 'baixando' && <progress max={100} value={s.percent} aria-label="Download da versão nova" />}
      {s.at === 'achou' && <button className="btn primary" onClick={install}><Icone n="baixo" />Baixar e instalar</button>}
      {(s.at === 'parado' || s.at === 'emdia' || s.at === 'erro') && <button className="btn small" onClick={find}><Icone n="refazer" />{s.at === 'erro' ? 'Tentar de novo' : 'Procurar atualização'}</button>}
    </footer>
  )
}
