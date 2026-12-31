import { NOTAS, TRATOS } from './mesa'
import { clima, resumo } from './clima'
import { donoDe } from './itens'
import { fotosDe, LACOS, SECTIONS, type Entity, type Scene, type Who, type World } from './modelo'
import { porExtenso } from './tempo'
import type { Categoria, Ficha } from './compendio'

/** O mundo em arquivos que qualquer programa abre: um texto por coisa, nas pastas de cada seção */
export function nomeDeArquivo(name: string, usados: Set<string>): string {
  // eslint-disable-next-line no-control-regex
  let b = name.replace(/[<>:"/\\|?*\u0000-\u001f#^[\]]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90).replace(/[. ]+$/, '').replace(/^\.+/, '') || 'Sem nome'
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(b)) b = '_' + b
  let n = b
  for (let i = 2; usados.has(n.toLowerCase()); i++) n = `${b} ${i}`
  usados.add(n.toLowerCase())
  return n
}
const bloco = (l: (string | false | undefined)[]) => l.filter(Boolean).join('\n\n') + '\n'
export interface Solto { path: string; text: string }
/** nomes: o nome de arquivo de cada item, para as ligações [[assim]] baterem. extras: as fotos que não são a atual, com o nome que o texto mostra. */
export function emTextos(w: World, ents: Entity[], fichas: { cats: Categoria[]; fichas: Ficha[] }): { textos: Solto[]; nomes: Map<string, string>; extras: { de: string; image: string; nome: string }[] } {
  const usados = new Set<string>()
  const nomes = new Map(ents.map((e) => [e.id, nomeDeArquivo(e.name, usados)]))
  const extras = ents.flatMap((e) => fotosDe(e).flatMap((f, i) => (f.image === e.image ? [] : [{ de: e.id, image: f.image, nome: nomeDeArquivo(`${nomes.get(e.id)!.slice(0, 50)} ${f.nome?.trim() ? `(${f.nome.trim().slice(0, 36)})` : `foto ${i + 1}`}`, usados) + '.' + f.image.split('.').pop() }])))
  const liga = (id?: string) => (id && nomes.has(id) ? `[[${nomes.get(id)}]]` : '')
  const sabe = (x: Who) => (x === 'mesa' ? 'a mesa sabe' : x.length ? 'sabe só: ' + (x.map((i) => ents.find((e) => e.id === i)?.name).filter(Boolean).join(', ') || 'alguém') : 'segredo')
  const lista = (h: string, l: string[]) => l.length > 0 && `## ${h}\n\n${l.map((x) => '- ' + x.trim().replace(/\n/g, '\n  ')).join('\n')}`
  const carta = (id: string) => w.handouts?.find((h) => h.id === id)?.title
  const cena = (c: Scene, i?: number) => bloco([`## ${i === undefined ? '' : `Cena ${i + 1}: `}${c.title || 'sem nome'}${c.minutes ? ` (${c.minutes} min)` : ''}`, c.notes.trim(), c.cast.some(liga) && 'Quem aparece: ' + c.cast.map(liga).filter(Boolean).join(', '), liga(c.map) && 'Mapa: ' + liga(c.map), c.music.some(liga) && 'Música: ' + c.music.map(liga).filter(Boolean).join(', '), c.papers?.some(carta) && 'Cartas: ' + c.papers.map(carta).filter(Boolean).join(', '), !!c.uses?.length && c.uses.map((u) => `- ${u.tipo === 'pista' ? 'Pista' : u.tipo === 'ameaca' ? 'Ameaça' : 'Segredo'}: ${u.text.trim()}`).join('\n')]).trim()
  const textos: Solto[] = ents.map((e) => ({
    path: `${SECTIONS.find((s) => s.kind === e.kind)!.label}/${nomes.get(e.id)}.md`,
    text: bloco([
      e.tags.length > 0 && `---\ntags:\n${e.tags.map((t) => '  - ' + JSON.stringify(t)).join('\n')}\n---`,
      e.subtitle && `*${e.subtitle.trim()}*`,
      [...(e.image ? [`${nomes.get(e.id)}.${e.image.split('.').pop()}`] : []), ...extras.filter((x) => x.de === e.id).map((x) => x.nome)].map((n) => `![[${n}]]`).join('\n'),
      e.fotos && fotosDe(e).some((f) => f.image === e.image && f.nome?.trim()) && `Foto atual: ${fotosDe(e).find((f) => f.image === e.image)!.nome!.trim()}`,
      e.kind === 'item' && e.com && `Com quem está: ${liga(e.com) || donoDe(e.com, () => undefined).nome}`,
      e.pj && 'Personagem de um jogador.', e.url && e.url,
      ...e.fields.filter((f) => f.value.trim()).map((f) => `**${f.label}:** ${f.value.trim()}`),
      e.recap?.trim() && `## Anteriormente\n\n${e.recap.trim()}`,
      lista('O que há para descobrir', e.facts.filter((f) => f.text.trim()).map((f) => `${f.text} (${sabe(f.who)})`)),
      lista('Por onde passou', (e.caminho ?? []).map((p) => `${liga(p.com) || p.nome || donoDe(p.com, () => undefined).nome}${p.quando.trim() ? ': ' + p.quando.trim() : ''}`)),
      e.resumo?.trim() && `## Texto para os jogadores\n\n${e.resumo.trim()}`,
      e.trato && lista('Como vê o grupo', [...(e.trato.grupo === undefined ? [] : [`O grupo: ${TRATOS[e.trato.grupo]}`]), ...Object.entries(e.trato.pj ?? {}).filter(([k]) => liga(k)).map(([k, n]) => `${liga(k)}: ${TRATOS[n]}`)]),
      lista('Ganchos', (e.hooks ?? []).filter((h) => h.text.trim()).map((h) => `[${h.done ? 'x' : ' '}] ${h.text}${liga(h.com) ? ` (${liga(h.com)})` : ''}`)),
      lista('Objetivos', (e.goals ?? []).filter((g) => g.text.trim()).map((g) => `${g.done ? '[x]' : '[ ]'} ${g.text}${g.pj && liga(g.pj) ? ` (${liga(g.pj)})` : ''}${g.detail ? `\n${g.detail}` : ''}`)),
      ...(e.scenes ?? []).map(cena),
      lista('Marcadores do mapa', (e.pins ?? []).map((p) => `${p.label || 'Sem nome'}${liga(p.to) ? ': ' + liga(p.to) : ''}${p.secret ? ' (segredo)' : ''}`)),
      lista('Ligações', e.links.filter((l) => liga(l.to)).map((l) => `${liga(l.to)}${l.tipo ? `, ${LACOS[l.tipo].toLowerCase()}` : ''}${l.why.trim() ? ': ' + l.why.trim() : ''} (${sabe(l.who)})`)),
      lista('Anotado durante o jogo', (e.log ?? []).map((a) => `${a.tipo ? NOTAS[a.tipo] + ': ' : ''}${a.text}${[a.pj, a.de].some(liga) ? ` (${[a.pj, a.de].map(liga).filter(Boolean).join(', ')})` : ''}`)),
      e.body.trim() && `## ${e.kind === 'sessao' ? 'Como foi' : 'Anotações'}\n\n${e.body.trim()}`
    ])
  }))
  const solto = (path: string, l: (string | false | undefined)[]) => { if (l.some(Boolean)) textos.push({ path, text: bloco(l) }) }
  solto('Sobre o mundo.md', [`# ${w.name}`, w.tagline, w.system && `Sistema: ${w.system}`])
  const c = w.calendar
  if (c) solto('Calendário.md', [`Hoje: ${porExtenso(c, c.today)}`, c.weather && `Clima de hoje: ${resumo(clima(c, c.today)!)}`, lista('Meses', c.months.map((m) => `${m.name} (${m.days} dias)`)), lista('Luas', c.moons.map((m) => `${m.name}, a cada ${m.cycle} dias`)), lista('Acontecimentos', (w.events ?? []).map((e) => `${porExtenso(c, e.date)}: ${e.title}${e.yearly ? ', todo ano' : ''} (${e.known ? 'a mesa sabe' : 'segredo'})${e.text ? `\n${e.text}` : ''}`))])
  solto('Pistas e mistérios.md', (w.mysteries ?? []).map((m) => bloco([`## ${m.title}${m.done ? ' (resolvido)' : ''}`, m.truth && `A verdade: ${m.truth}`, m.clues.map((x) => `- [${x.found ? 'x' : ' '}] ${x.text}${liga(x.to) ? ` (${liga(x.to)})` : ''}`).join('\n')]).trim()))
  solto('Ameaças.md', (w.threats ?? []).map((t) => bloco([`## ${t.name}`, t.steps.map((x, i) => `- [${i < t.done ? 'x' : ' '}] ${x}`).join('\n')]).trim()))
  solto('Gaveta de cenas.md', (w.drawer ?? []).map((c) => cena(c)))
  const cartas = new Set<string>()
  for (const h of w.handouts ?? []) solto(`Cartas/${nomeDeArquivo(h.title || 'Carta', cartas)}.md`, [h.title && `# ${h.title}`, h.text, h.sign && `*${h.sign}*`])
  for (const k of fichas.cats) solto(`Compêndio/${nomeDeArquivo(k.label, usados)}.md`, fichas.fichas.filter((f) => f.cat === k.id).map((f) => bloco([`## ${f.name}`, f.fields.filter((x) => x.value.trim()).map((x) => `**${x.label}:** ${x.value}`).join('  \n'), f.text.trim(), f.source && `*${f.source}*`]).trim()))
  return { textos, nomes, extras }
}
