import type { Entity } from './modelo'
import type { Entrega } from './tempo'
import { soNome } from './mesa'

/** Só isto chega à tela dos jogadores: nada do resto do mundo passa por ela */
export type Mostra =
  | { kind: 'nada'; theme: string; color: string }
  | { kind: 'imagem'; theme: string; color: string; world: string; image: string; title?: string; pins?: { x: number; y: number; label: string }[] }
  | { kind: 'papel'; theme: string; color: string; world: string; paper: Entrega }
  | { kind: 'texto'; theme: string; color: string; title: string; text: string }

/** Começo do "Anteriormente...", só com o que a pessoa escreveu e marcou na última sessão */
export function anteriormente(e: Entity): string {
  if (e.resumo?.trim()) return e.resumo.trim()
  const body = e.body.trim()
  if (body) return body
  const out: string[] = []
  const scenes = (e.scenes ?? []).filter((s) => s.done && s.title.trim())
  if (scenes.length) out.push('**O que aconteceu**\n\n' + scenes.map((s) => '- ' + s.title.trim()).join('\n'))
  const goals = (e.goals ?? []).filter((g) => g.done && g.text.trim())
  if (goals.length) out.push('**O que o grupo conseguiu**\n\n' + goals.map((g) => '- ' + g.text.trim()).join('\n'))
  const log = (e.log ?? []).filter((l) => l.tipo !== 'relacao' && l.text.trim())
  if (log.length) out.push('**Anotações da mesa**\n\n' + log.map((l) => '- ' + (l.tipo === 'item' ? soNome(l.text) : l.text).trim().replace(/\n+/g, ' ')).join('\n'))
  return out.join('\n\n')
}

export interface Trecho { text: string; vai: boolean; porque?: string }
/**
 * Separa o "Como foi" em partes, para escolher o que entra no "Anteriormente...".
 * Um aviso no topo, código para colar em outro programa e tabelas começam de fora: não são texto de ler em voz alta.
 */
export function trechos(md: string): Trecho[] {
  const out: Trecho[] = []
  const linhas = md.replace(/\r\n/g, '\n').split('\n')
  let cur: string[] = [], sotitulo = true
  const fecha = (vai = true, porque?: string) => { const text = cur.join('\n').trim(); if (text) out.push({ text, vai, ...(porque ? { porque } : {}) }); cur = []; sotitulo = true }
  // O título logo acima do código ou da tabela vai junto com ele
  const aParte = (l: string[], porque: string) => { if (!sotitulo) fecha(); cur.push(...l); fecha(false, porque) }
  for (let i = 0; i < linhas.length; i++) {
    const l = linhas[i], cerca = l.match(/^ {0,3}(`{3,}|~{3,})/)?.[1]
    const ate = (segue: (x: string) => boolean) => { let f = i + 1; while (f < linhas.length && segue(linhas[f])) f++; const b = linhas.slice(i, f); i = f - 1; return b }
    if (cerca) { const b = ate((x) => !(x.trim().startsWith(cerca) && !x.trim().replaceAll(cerca[0], ''))); i++; aParte([...b, linhas[i] ?? cerca], 'Código para colar') }
    else if (/^\s*\|/.test(l) && /^\s*\|?[\s:|-]*-[\s:|-]*$/.test(linhas[i + 1] ?? '')) aParte(ate((x) => /^\s*\|/.test(x)), 'Tabela')
    else if (/^>/.test(l) && !out.length && !cur.join('').trim()) aParte(ate((x) => /^>/.test(x)), 'Aviso no topo')
    else if (/^ {0,3}(-{3,}|\*{3,}|_{3,})\s*$/.test(l) && !(linhas[i - 1] ?? '').trim()) fecha()
    else if (/^#{1,6}\s/.test(l)) { if (!sotitulo) fecha(); cur.push(l) }
    else { cur.push(l); if (l.trim()) sotitulo = false }
  }
  fecha()
  return out
}
