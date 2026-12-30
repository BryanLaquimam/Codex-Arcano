import type { Entity } from './modelo'
import type { Entrega } from './tempo'

/** Só isto chega à tela dos jogadores: nada do resto do mundo passa por ela */
export type Mostra =
  | { kind: 'nada'; theme: string; color: string }
  | { kind: 'imagem'; theme: string; color: string; world: string; image: string; title?: string; pins?: { x: number; y: number; label: string }[] }
  | { kind: 'papel'; theme: string; color: string; world: string; paper: Entrega }
  | { kind: 'texto'; theme: string; color: string; title: string; text: string }

/** Começo do "Anteriormente...", só com o que a pessoa escreveu e marcou na última sessão */
export function anteriormente(e: Entity): string {
  const body = e.body.trim()
  if (body) return body
  const out: string[] = []
  const scenes = (e.scenes ?? []).filter((s) => s.done && s.title.trim())
  if (scenes.length) out.push('**O que aconteceu**\n\n' + scenes.map((s) => '- ' + s.title.trim()).join('\n'))
  const goals = (e.goals ?? []).filter((g) => g.done && g.text.trim())
  if (goals.length) out.push('**O que o grupo conseguiu**\n\n' + goals.map((g) => '- ' + g.text.trim()).join('\n'))
  const log = (e.log ?? []).filter((l) => l.text.trim())
  if (log.length) out.push('**Anotações da mesa**\n\n' + log.map((l) => '- ' + l.text.trim().replace(/\n+/g, ' ')).join('\n'))
  return out.join('\n\n')
}
