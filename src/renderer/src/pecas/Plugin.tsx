import { useRef, useState } from 'react'
import { Icone } from './Icone'
import './plugin.css'

export const MODULO = 'https://github.com/BryanLaquimam/Codex-Arcano/releases/latest/download/module.json'
/** Avisa que o Foundry precisa do plugin e entrega o link. titulo: fica recolhido debaixo dele. */
export function Plugin({ titulo }: { titulo?: string }) {
  const campo = useRef<HTMLInputElement>(null)
  const [foi, setFoi] = useState<boolean>()
  // A área de transferência do navegador é bloqueada no aplicativo; copiar o que está selecionado não precisa dela
  const copia = () => { campo.current?.select(); setFoi(document.execCommand('copy')) }
  const corpo = <>
    <div className="pg-link"><input ref={campo} className="input" readOnly value={MODULO} aria-label="Link do plugin" onFocus={(e) => e.target.select()} /><button className="btn" onClick={copia}><Icone n={foi ? 'feito' : 'nota'} />{foi ? 'Link copiado' : 'Copiar link'}</button></div>
    <p className="mute" role="status">{foi === false ? 'Não deu para copiar. O link está selecionado: aperte Ctrl + C.' : 'No Foundry 14, abra Módulos, clique em Instalar Módulo e cole o link no campo do manifesto. Depois ative o Codex Arcano no seu mundo.'}</p>
  </>
  return titulo ? <details className="ajuda"><summary>{titulo}</summary>{corpo}</details>
    : <section className="pg-plugin"><b>Ainda não tem o plugin no Foundry?</b><p>O Codex Arcano tem um plugin próprio, gratuito. Instale uma vez só.</p>{corpo}</section>
}
