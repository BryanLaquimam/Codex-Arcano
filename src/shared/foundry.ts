import type { Categoria, Ficha } from './compendio'
import type { World } from './modelo'
import { ajustar, type Calendario, type Data } from './tempo'

/* Monta o arquivo que o módulo Codex Arcano lê no Foundry. Nada aqui inventa regra: o que o texto não diz fica só no texto. */
type J = Record<string, unknown>
export interface ParaFoundry { formato: 'codex-arcano-foundry'; versao: 1; mundo: { id: string; nome: string; tema: string; cor: string }; calendario?: CalendarioFoundry; fichas?: { sistema: 'dnd5e' | ''; docs: DocFoundry[] }; creditos?: string[] }
export interface CalendarioFoundry { cal: Omit<Calendario, 'today'>; hoje: Data; eventos: { date: Data; title: string; yearly?: boolean }[] }
export interface DocFoundry { tipo: 'Item' | 'Actor' | 'JournalEntry'; grupo: string; dados: J; /** Vai para a aba do Foundry (Itens), e não para um compêndio */ aba?: true; /** Imagem do mundo. Num arquivo vai junto, em base64; pela conexão o módulo busca pelo nome. */ foto?: { nome: string; dados?: string } }

/** Só vai para o Foundry o que está marcado como "Os jogadores sabem". O texto dos acontecimentos não vai nunca. */
export function calendarioParaFoundry(w: World): CalendarioFoundry | undefined {
  if (!w.calendar) return
  const { today, ...cal } = w.calendar
  return { cal: { ...cal, moons: cal.moons.map((m) => ({ ...m })) }, hoje: ajustar(w.calendar, today), eventos: (w.events ?? []).filter((e) => e.known).map((e) => ({ date: e.date, title: e.title, ...(e.yearly ? { yearly: true } : {}) })) }
}

/** O mesmo texto dá sempre o mesmo identificador, para importar de novo sem duplicar */
export function idFoundry(t: string): string {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  let out = ''
  for (let r = 0; r < 4; r++) {
    let h = (2166136261 ^ (r * 0x9e3779b1)) >>> 0
    for (const c of t) h = Math.imul(h ^ c.codePointAt(0)!, 16777619) >>> 0
    h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; h ^= h >>> 13
    for (let i = 0; i < 4; i++) { out += A[(h >>> 0) % 62]; h = Math.floor((h >>> 0) / 62) }
  }
  return out
}
const n0 = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const dict = (o: Record<string, string>) => { const m = new Map<string, string>(); for (const [k, v] of Object.entries(o)) for (const w of v.split(' ')) m.set(w.replace(/_/g, ' '), k); return m }
const DANO = dict({ acid: 'acid acido', bludgeoning: 'bludgeoning concussao contundente esmagamento', cold: 'cold frio', fire: 'fire fogo igneo', force: 'force forca energia energetico', lightning: 'lightning eletrico eletricidade relampago', necrotic: 'necrotic necrotico', piercing: 'piercing perfurante perfuracao', poison: 'poison veneno venenoso', psychic: 'psychic psiquico', radiant: 'radiant radiante', slashing: 'slashing cortante corte', thunder: 'thunder trovejante trovao' })
const COND = dict({ blinded: 'blinded cego', charmed: 'charmed enfeiticado', deafened: 'deafened surdo ensurdecido', frightened: 'frightened amedrontado', grappled: 'grappled agarrado', incapacitated: 'incapacitated incapacitado', paralyzed: 'paralyzed paralisado', petrified: 'petrified petrificado', poisoned: 'poisoned envenenado', prone: 'prone caido', restrained: 'restrained contido impedido', stunned: 'stunned atordoado', unconscious: 'unconscious inconsciente', exhaustion: 'exhaustion exaustao', invisible: 'invisible invisivel' })
const ABIL = dict({ str: 'strength forca for str', dex: 'dexterity destreza des dex', con: 'constitution constituicao con', int: 'intelligence inteligencia int', wis: 'wisdom sabedoria sab wis', cha: 'charisma carisma car cha' })
const ESCOLA = dict({ abj: 'abjuration abjuracao', con: 'conjuration conjuracao', div: 'divination adivinhacao', enc: 'enchantment encantamento', evo: 'evocation evocacao', ill: 'illusion ilusao', nec: 'necromancy necromancia', trs: 'transmutation transmutacao' })
const TAM = dict({ tiny: 'tiny miudo minusculo', sm: 'small pequeno', med: 'medium medio', lg: 'large grande', huge: 'huge enorme', grg: 'gargantuan imenso colossal' })
const TIPO = dict({ aberration: 'aberration aberracao', beast: 'beast fera besta', celestial: 'celestial', construct: 'construct constructo construto', dragon: 'dragon dragao', elemental: 'elemental', fey: 'fey fada feerico', fiend: 'fiend infero corruptor', giant: 'giant gigante', humanoid: 'humanoid humanoide', monstrosity: 'monstrosity monstruosidade', ooze: 'ooze limo gosma', plant: 'plant planta', undead: 'undead morto-vivo' })
const PERICIA = dict({ acr: 'acrobatics acrobacia', ani: 'animal_handling adestrar_animais lidar_com_animais', arc: 'arcana arcanismo', ath: 'athletics atletismo', dec: 'deception enganacao', his: 'history historia', ins: 'insight intuicao', itm: 'intimidation intimidacao', inv: 'investigation investigacao', med: 'medicine medicina', nat: 'nature natureza', prc: 'perception percepcao', prf: 'performance atuacao', per: 'persuasion persuasao', rel: 'religion religiao', slt: 'sleight_of_hand prestidigitacao', ste: 'stealth furtividade', sur: 'survival sobrevivencia' })
const PER_ABIL: Record<string, string> = { acr: 'dex', ani: 'wis', arc: 'int', ath: 'str', dec: 'cha', his: 'int', ins: 'wis', itm: 'cha', inv: 'int', med: 'wis', nat: 'int', prc: 'wis', prf: 'cha', per: 'cha', rel: 'int', slt: 'dex', ste: 'dex', sur: 'wis' }
const alt = (m: Map<string, string>) => [...m.keys()].sort((a, b) => b.length - a.length).join('|')
const achar = (m: Map<string, string>, t: string) => { const r = n0(t).match(new RegExp(`\\b(${alt(m)})\\b`)); return r ? m.get(r[1]) : undefined }
const todos = (m: Map<string, string>, t: string) => [...new Set([...n0(t).matchAll(new RegExp(`\\b(${alt(m)})\\b`, 'g'))].map((r) => m.get(r[1])!))]
const num = (t: string) => { const m = t.replace(/−/g, '-').match(/-?\d+/); return m ? Number(m[0]) : undefined }
const campo = (f: Ficha, ...l: string[]) => { const k = l.map(n0); return f.fields.find((x) => k.includes(n0(x.label)))?.value.trim() ?? '' }

interface Parte { number: number | null; denomination: number | null; bonus: string; types: string[]; custom: { enabled: boolean; formula: string }; scaling: { mode: string; number: number | null; formula: string } }
const parte = (n: number | null, d: number | null, bonus = '', types: string[] = []): Parte => ({ number: n, denomination: d, bonus, types, custom: { enabled: false, formula: '' }, scaling: { mode: '', number: null, formula: '' } })
const RE_DANO = new RegExp(`(\\d+)d(\\d+)(?:\\s*([+-])\\s*(\\d+)|\\s*(?:\\+|plus|mais)\\s*(?:your|seu)\\s[a-z ]*?modif[a-z]*(?: de conjuracao)?)?\\)?(?:\\s+extra)?\\s+(?:de\\s+)?(?:(?:dano\\s+)?(?:de\\s+|por\\s+)?(${alt(DANO)})\\b(?:\\s+(?:damage|dano)\\b)?|(?:damage|dano)\\b)`, 'g')
const RE_FIXO = new RegExp(`\\b(\\d+) (${alt(DANO)}) damage\\b`)
interface Acao { type: string; ability?: string; dc?: number; half?: boolean; hit?: number; reach?: 'melee' | 'ranged'; spell?: boolean; parts: Parte[]; conds: string[]; name?: string; heal?: boolean }

const RE_ATK = /\b(melee|ranged)(?: or (?:melee|ranged))? (weapon |spell )?attack(?: roll)?\b|\bataque (?:com arma |com magia |magico )?(?:de |a )?(corpo a corpo|distancia)\b/
const RE_SAVE = new RegExp(`\\b(${alt(ABIL)}) (?:saving throw|save)\\b(?!s)|\\b(?:teste de resistencia|salvaguarda) de (${alt(ABIL)})\\b`)
const RE_COND = new RegExp(`\\b(?:has|have|is|are|be|becomes?|and|or|knocked|fall|falls|fica|ficar|esta|e|ou|condicao) (?:the )?(${alt(COND)})\\b`, 'g')
const DEPOIS = /at the (start|end) of|each time|whenever|\benters\b|later turn|subsequent|\bextra\b|no inicio d|no final d|ao fim d|sempre que|adicional/
/** Lê as frases em ordem: cada ataque ou teste abre uma ação, e o dano que vem depois é dela */
export function lerAcoes(md: string, precisaCd: boolean): Acao[] {
  const t = n0(md.replace(/[*_`]/g, '').replace(/[−–]/g, '-')).replace(/\bft\./g, 'ft').replace(/\bpes?\./g, 'pes')
  const out: Acao[] = []
  let now: Acao | undefined
  const extra: Parte[] = []
  for (const fr of t.split(/(?<=[.;:!?])\s+(?=[a-z0-9"“(-])|\n+/)) {
    let own = false
    const a = fr.match(RE_ATK)
    // O bônus vem na frase seguinte ("Melee Attack Roll: +4, reach 5 ft."), por isso é procurado no texto que continua
    if (a && (precisaCd || /spell|magi/.test(a[0])) && !/advantage|disadvantage|vantagem|against (you|the)|hit by|hits/.test(fr.slice(0, a.index)) && !/^s\b/.test(fr.slice(a.index! + a[0].length))) {
      const rest = t.slice(t.indexOf(fr) + a.index! + a[0].length, t.indexOf(fr) + a.index! + a[0].length + 40)
      const hit = rest.match(/^[^a-z]{0,4}([+-]\d+)/)
      if (!precisaCd || hit) { now = { type: 'attack', reach: a[1] === 'ranged' || a[3] === 'distancia' ? 'ranged' : 'melee', spell: /spell|magi/.test(a[0]), hit: hit ? Number(hit[1]) : undefined, parts: [], conds: [] }; out.push(now); own = true }
    }
    const s = fr.match(RE_SAVE)
    if (s && !/advantage on|vantagem em|bonus to|bonus em|proficien/.test(fr.slice(0, s.index))) {
      const at = t.indexOf(fr)
      const near = t.slice(Math.max(0, at + s.index! - 30), at + s.index! + s[0].length + 30)
      const dc = near.match(/\b(?:dc|cd) (\d+)/)
      if (!precisaCd || dc) {
        const ability = ABIL.get(s[1] ?? s[2])!
        // "repete o teste no fim do turno" é o mesmo teste
        if (!out.some((x) => x.type === 'save' && x.ability === ability)) { now = { type: 'save', ability, dc: dc ? Number(dc[1]) : undefined, parts: [], conds: [] }; out.push(now); own = true }
      }
    }
    if (now?.type === 'save' && /half (as much |the )?damage|half as much|metade/.test(fr)) now.half = true
    const heal = fr.match(/(?:regains?|recupera|gains?|ganha)\b(.*?)(\d+)d(\d+)(?:\s*\+\s*(\d+))?(.*)/)
    if (heal && /hit points?|pontos? de vida|\bpv\b/.test(fr) && !precisaCd) {
      const temp = /temporary|temporari/.test(fr)
      out.push({ type: 'heal', heal: true, parts: [parte(Number(heal[2]), Number(heal[3]), heal[4] ?? (/modif/.test(heal[5]) ? '@mod' : ''), [temp ? 'temphp' : 'healing'])], conds: [] })
      continue
    }
    const fixo = fr.match(/(?:regains?|restores?|recupera)\b[^.]*?\b(\d+) (?:hit points|pontos de vida|pv)\b/)
    if (fixo && !precisaCd) { out.push({ type: 'heal', heal: true, parts: [parte(null, null, fixo[1], ['healing'])], conds: [] }); continue }
    let found = false
    for (const d of fr.matchAll(RE_DANO)) {
      found = true
      const p = parte(Number(d[1]), Number(d[2]), d[4] ? (d[3] === '-' ? '-' : '') + d[4] : /modif/.test(d[0]) ? '@mod' : '', d[5] ? [DANO.get(d[5])!] : [])
      const after = fr.slice(d.index + d[0].length)
      const later = /^,?\s*(if|se|when|quando|on a critical)\b/.test(after) || (DEPOIS.test(fr) && !own)
      if (later) extra.push(p)
      else if (now) now.parts.push(p)
      else { now = { type: 'damage', parts: [p], conds: [] }; out.push(now) }
    }
    if (!found && now?.type === 'attack' && !now.parts.length) { const x = fr.match(RE_FIXO); if (x) now.parts.push(parte(null, null, x[1], [DANO.get(x[2])!])) }
    if (now && now.type !== 'damage') for (const c of fr.matchAll(RE_COND)) { const id = COND.get(c[1])!; if (id !== 'invisible' && id !== 'exhaustion' && !now.conds.includes(id)) now.conds.push(id) }
  }
  if (extra.length) out.push({ type: 'damage', parts: extra, conds: [], name: 'Dano extra' })
  return out
}
function area(md: string): J | undefined {
  const t = n0(md).replace(/[‑–]/g, '-')
  const U = '(?:feet|foot|ft\\.?|pes)'
  const line = t.match(new RegExp(`(\\d+)[- ]${U}[- ]long,?(?: and)? (\\d+)[- ]${U}[- ]wide line`)) ?? t.match(new RegExp(`line (?:that is )?(\\d+)[- ]${U}[- ]long and (\\d+)`))
  if (line) return { type: 'line', size: line[1], width: line[2], units: 'ft', contiguous: false, count: '', height: '' }
  const r = t.match(new RegExp(`(\\d+)[- ]${U}[- ]radius(?:,? \\d+[- ]${U}[- ](?:high|tall))? (sphere|cylinder|circle)?`)) ?? t.match(new RegExp(`(\\d+)[- ]${U} (cone|cube|emanation|sphere)`))
  if (!r) return
  const type = ({ emanation: 'radius', circle: 'circle', cone: 'cone', cube: 'cube', cylinder: 'cylinder', sphere: 'sphere' } as Record<string, string>)[r[2]] ?? 'sphere'
  return { type, size: r[1], width: '', height: '', units: 'ft', contiguous: false, count: '' }
}
const VAZIO = { units: 'ft', contiguous: false }
interface Ctx { key: string; effects: J[]; spell?: boolean; activation?: J; range?: J; uses?: boolean; half?: boolean }
/** Transforma o que foi lido em ações que o dnd5e entende */
function acoes(l: Acao[], ctx: Ctx, templ?: J): Record<string, J> {
  const out: Record<string, J> = {}
  l.forEach((a, i) => {
    const _id = idFoundry(ctx.key + '/acao' + i)
    const effects = a.conds.map((c) => {
      const id = idFoundry(ctx.key + '/' + c)
      if (!ctx.effects.some((e) => e._id === id)) ctx.effects.push({ _id: id, name: COND_PT[c], img: `systems/dnd5e/icons/svg/statuses/${c}.svg`, type: 'base', system: { changes: [] }, disabled: false, transfer: false, statuses: [c] })
      return { _id: id }
    })
    const base: J = { _id, type: a.type, name: a.name ?? '', activation: ctx.activation ?? { type: 'action', value: null, override: false }, consumption: { targets: ctx.uses && i === 0 ? [{ type: 'itemUses', target: '', value: '1', scaling: { mode: '', formula: '' } }] : [], scaling: { allowed: false, max: '' }, spellSlot: true }, description: { chatFlavor: '' }, duration: { units: 'inst', concentration: false, override: false }, effects, range: ctx.range ?? { override: false }, target: { prompt: true, template: a.type === 'save' && templ && !ctx.spell ? templ : VAZIO, affects: { choice: false }, override: !!(a.type === 'save' && templ && !ctx.spell) }, uses: { spent: 0, max: '', recovery: [] } }
    if (a.type === 'attack') out[_id] = { ...base, attack: { ability: a.hit === undefined ? (ctx.spell ? 'spellcasting' : '') : 'none', bonus: a.hit === undefined ? '' : String(a.hit), critical: { threshold: null }, flat: a.hit !== undefined, type: { value: a.reach, classification: a.spell || ctx.spell ? 'spell' : 'weapon' } }, damage: { critical: { bonus: '' }, includeBase: true, parts: a.parts } }
    else if (a.type === 'save') out[_id] = { ...base, damage: { onSave: a.half ? 'half' : 'none', parts: a.parts }, save: { ability: [a.ability], dc: a.dc === undefined ? { calculation: 'spellcasting', formula: '' } : { calculation: '', formula: String(a.dc) } } }
    else if (a.type === 'heal') out[_id] = { ...base, healing: a.parts[0] }
    else out[_id] = { ...base, damage: { critical: { allow: false, bonus: '' }, parts: a.parts } }
  })
  return out
}
const COND_PT: Record<string, string> = { blinded: 'Cego', charmed: 'Enfeitiçado', deafened: 'Surdo', frightened: 'Amedrontado', grappled: 'Agarrado', incapacitated: 'Incapacitado', paralyzed: 'Paralisado', petrified: 'Petrificado', poisoned: 'Envenenado', prone: 'Caído', restrained: 'Contido', stunned: 'Atordoado', unconscious: 'Inconsciente' }
const usar = (ctx: Ctx): Record<string, J> => { const x = acoes([{ type: 'damage', parts: [], conds: [] }], ctx); for (const v of Object.values(x)) { v.type = 'utility'; delete v.damage; v.roll = { formula: '', name: '', prompt: false, visible: false } } return x }

const fonte = (f: Ficha): J => { const srd = /^SRD 5/.test(f.source); return { custom: f.source, rules: /5\.1/.test(f.source) || (/^[A-Z][A-Za-z]{1,7}$/.test(f.source) && !/^X/.test(f.source)) ? '2014' : '2024', license: srd ? 'CC-BY-4.0' : '', book: '', page: f.page ? String(f.page) : '' } }
const TEMPO = (t: string): J => { const x = n0(t); const type = /bonus/.test(x) ? 'bonus' : /reac/.test(x) ? 'reaction' : /minut/.test(x) ? 'minute' : /hour|hora/.test(x) ? 'hour' : /action|acao/.test(x) ? 'action' : x ? 'special' : ''; return { type, value: ['minute', 'hour'].includes(type) ? num(x) ?? 1 : null, condition: type === 'reaction' ? t.replace(/^[^,]*,?\s*/, '') : '' } }
const ALCANCE = (t: string): J => {
  const x = n0(t); const n = x.replace(',', '.').match(/\d+(\.\d+)?/)?.[0] ?? ''
  if (/^(self|pessoal)/.test(x)) return { value: '', units: 'self', special: '' }
  if (/^(touch|toque)/.test(x)) return { value: '', units: 'touch', special: '' }
  if (!n) return { value: '', units: x ? 'spec' : '', special: t }
  return { value: n, units: /mile|milha/.test(x) ? 'mi' : /km|quilom/.test(x) ? 'km' : /\d\s*m\b|metro/.test(x) ? 'm' : 'ft', special: '' }
}
const DURA = (t: string): J => {
  const x = n0(t)
  const units = /inst/.test(x) || !x ? 'inst' : /round|rodada/.test(x) ? 'round' : /minut/.test(x) ? 'minute' : /hour|hora/.test(x) ? 'hour' : /day|dia/.test(x) ? 'day' : /dispel|dissip/.test(x) ? 'disp' : /perman|remov/.test(x) ? 'perm' : 'spec'
  return { value: ['inst', 'disp', 'perm', 'spec'].includes(units) ? '' : String(num(x) ?? 1), units }
}
const MAIS = /\n*\**(?:At Higher Levels|Using a Higher-Level Spell Slot|Cantrip Upgrade|Em N[ií]veis Superiores|Aprimoramento de Truque)[.:]?\**[.:]?\s*/i
type Html = (md: string) => string
function magia(f: Ficha, html: Html, key: string): J {
  const nv = campo(f, 'Nível', 'Level'); const level = /truque|cantrip/i.test(nv) ? 0 : Math.min(num(nv) ?? 0, 9)
  const comp = campo(f, 'Componentes', 'Components'); const dur = campo(f, 'Duração', 'Duration'); const tempo = campo(f, 'Tempo', 'Tempo de conjuração')
  const at = f.text.search(MAIS)
  const main = at < 0 ? f.text : f.text.slice(0, at)
  const more = at < 0 ? '' : n0(f.text.slice(at))
  const l = lerAcoes(main, false)
  const up = more.match(/(?:increases?|aumenta)[a-z ]*?(?:by|em) (\d+)d(\d+)/)
  if (up) for (const a of l) { const p = a.parts.find((x) => x.denomination === Number(up[2])); if (p) { p.scaling = { mode: 'whole', number: Number(up[1]), formula: '' }; break } }
  const effects: J[] = []
  const ctx: Ctx = { key, effects, spell: true }
  const act = acoes(l, ctx)
  const alc = campo(f, 'Alcance', 'Range')
  const mat = comp.match(/\((.+)\)/)?.[1] ?? ''
  const c = comp.replace(/\(.*\)/, '')
  const custo = mat.replace(/,/g, '').match(/(\d+)\+?\s*(?:gp|po)\b/i)
  return { name: f.name, type: 'spell', effects, system: { description: { value: html(f.text), chat: '' }, source: fonte(f), activation: TEMPO(tempo), duration: DURA(dur), target: { affects: { type: '', count: '', choice: false, special: '' }, template: area(main + ' ' + alc) ?? { type: '', size: '', width: '', height: '', units: 'ft', contiguous: false, count: '' } }, range: ALCANCE(alc), level, school: achar(ESCOLA, campo(f, 'Escola', 'School')) ?? '',
    properties: [/\bV\b/.test(c) && 'vocal', /\bS\b/.test(c) && 'somatic', /\bM\b/.test(c) && 'material', /concentra/i.test(dur) && 'concentration', /ritual/i.test(tempo) && 'ritual'].filter(Boolean), materials: { value: mat, consumed: /consum/i.test(mat), cost: custo ? Number(custo[1]) : 0, supply: 0 }, activities: Object.keys(act).length ? act : usar(ctx) } }
}

const ARMAS: Record<string, string> = { simpleM: 'club dagger greatclub handaxe javelin lighthammer mace quarterstaff sickle spear', simpleR: 'lightcrossbow dart shortbow sling', martialM: 'battleaxe flail glaive greataxe greatsword halberd lance longsword maul morningstar pike rapier scimitar shortsword trident warpick warhammer whip', martialR: 'blowgun handcrossbow heavycrossbow longbow musket pistol' }
const ARMA = new Map(Object.entries(ARMAS).flatMap(([t, l]) => l.split(' ').map((x) => [x, t] as const)))
const PROP = dict({ amm: 'ammunition municao', fin: 'finesse acuidade', hvy: 'heavy pesada', lgt: 'light leve', lod: 'loading recarga', rch: 'reach alcance', thr: 'thrown arremesso', two: 'two-handed duas_maos', ver: 'versatile versatil', rel: 'reload' })
function item(f: Ficha, html: Html, key: string): J {
  const tipo = n0(campo(f, 'Tipo', 'Type')); const rar = n0(campo(f, 'Raridade', 'Rarity')); const sint = campo(f, 'Sintonização', 'Attunement'); const dano = n0(campo(f, 'Dano', 'Damage')); const ca = campo(f, 'CA', 'AC'); const t = n0(f.text)
  const nome = n0(f.name)
  const arma = [...ARMA.keys()].filter((x) => nome.replace(/[^a-z]/g, '').includes(x)).sort((a, b) => b.length - a.length)[0]
  const magico = !!rar && !/^(none|mundane|comum|common)$/.test(rar) || /magic|magico/.test(t)
  const bonus = t.match(/\+(\d) (?:bonus )?(?:to|em|nas|de bonus (?:em|nas)) (?:the )?(?:jogadas de )?(?:attack|ataque)/)?.[1]
  const effects: J[] = []
  const muda: [string, string][] = []
  const mais = t.match(/\+(\d) (?:bonus )?(?:to|em|na|a) (?:ac\b|armor class|ca\b|classe de armadura)(.{0,30})/)
  const ehArmadura = /armor|armadura|shield|escudo/.test(tipo)
  if (mais && !ehArmadura) muda.push(['system.attributes.ac.bonus', mais[1]])
  if (mais && /saving throw|resistencia/.test(mais[2])) muda.push(['system.bonuses.abilities.save', mais[1]])
  if (!/potion|pocao|scroll|pergaminho/.test(tipo)) for (const r of t.matchAll(new RegExp(`(?:you have|have|voce tem|tem) (?:resistance to|resistencia a(?: dano)?(?: de)?) (${alt(DANO)})`, 'g'))) muda.push(['system.traits.dr.value', DANO.get(r[1])!])
  if (muda.length) effects.push({ _id: idFoundry(key + '/uso'), name: f.name, type: 'base', disabled: false, transfer: true, statuses: [], system: { changes: muda.map(([k, value]) => ({ key: k, value, priority: null, type: 'add', phase: 'initial' })) } })
  const peso = campo(f, 'Peso', 'Weight'); const valor = campo(f, 'Valor', 'Value', 'Preço'); const cargas = num(campo(f, 'Cargas', 'Charges') || (t.match(/(?:has|tem) (\d+) (?:charges|cargas)/)?.[1] ?? ''))
  const uses = cargas ? { max: String(cargas), spent: 0, recovery: /(?:regains?|recupera) all|todas as cargas/.test(t) ? [{ period: 'dawn', type: 'recoverAll' }] : (() => { const m = t.match(/(?:regains?|recupera) (\d+d\d+(?: ?\+ ?\d+)?)/); return m ? [{ period: 'dawn', type: 'formula', formula: m[1] }] : [] })() } : { max: '', spent: 0, recovery: [] }
  const base: J = { description: { value: html(f.text), chat: '' }, source: fonte(f), quantity: 1, weight: { value: Number(peso.replace(',', '.').match(/[\d.]+/)?.[0] ?? 0), units: /kg/i.test(peso) ? 'kg' : 'lb' }, price: { value: Number(valor.replace(/,(?=\d{3})/g, '').match(/[\d.]+/)?.[0] ?? 0), denomination: /\bsp\b|\bpp\b/i.test(valor) ? 'sp' : /\bcp\b|\bpc\b/i.test(valor) ? 'cp' : 'gp' }, rarity: /very|muito/.test(rar) ? 'veryRare' : /artif/.test(rar) ? 'artifact' : /legend/.test(rar) ? 'legendary' : /uncommon|incomum/.test(rar) ? 'uncommon' : /rare|raro/.test(rar) ? 'rare' : /common|comum/.test(rar) ? 'common' : '', attunement: sint ? 'required' : '', identified: true, uses }
  const ctx: Ctx = { key, effects, uses: !!cargas }
  const feitas = () => { const l = lerAcoes(f.text, true); return l.length || !cargas ? acoes(l, ctx, area(f.text)) : usar(ctx) }
  const d = [...dano.matchAll(/(\d+)d(\d+)/g)]
  if (!/ammunition|municao/.test(nome + ' ' + tipo) && (d.length || /\bweapon\b|\barma\b/.test(tipo))) {
    const props = todos(PROP, campo(f, 'Propriedades', 'Properties').replace(/two handed/i, 'two-handed'))
    const longe = /ranged|distancia/.test(tipo) || ['simpleR', 'martialR'].includes(ARMA.get(arma ?? '') ?? ''); const r = campo(f, 'Alcance', 'Range').match(/(\d+)\s*\/\s*(\d+)/)
    const b = d[0] ? parte(Number(d[0][1]), Number(d[0][2]), '', todos(DANO, dano).slice(0, 1)) : parte(null, null)
    const id = idFoundry(key + '/golpe')
    const golpe = Object.values(acoes([{ type: 'attack', reach: longe ? 'ranged' : 'melee', parts: [], conds: [] }], { key: key + '/golpe', effects: [] }))[0]
    return { name: f.name, type: 'weapon', effects, system: { ...base, type: { value: ARMA.get(arma ?? '') ?? (/martial|marcial/.test(tipo) ? 'martial' : 'simple') + (longe ? 'R' : 'M'), baseItem: arma ?? '' }, damage: { base: b, versatile: d[1] ? parte(Number(d[1][1]), Number(d[1][2])) : parte(null, null) }, range: { value: r ? Number(r[1]) : null, long: r ? Number(r[2]) : null, reach: null, units: 'ft' }, properties: [...props, ...(magico ? ['mgc'] : [])], mastery: n0(campo(f, 'Maestria', 'Mastery')).match(/[a-z]+/)?.[0] ?? '', magicalBonus: bonus ? Number(bonus) : null, activities: { [id]: { ...golpe, _id: id }, ...feitas() } } }
  }
  const props = magico ? ['mgc'] : []
  if (/potion|pocao|scroll|pergaminho|poison|food|comida|ammunition/.test(tipo) || /ammunition|^(dust|po) of|^bead|feather token|elemental gem|\b(oil|elixir|philter|candle|scroll|oleo)\b/.test(nome)) return { name: f.name, type: 'consumable', effects, system: { ...base, uses: cargas ? uses : { max: '1', spent: 0, recovery: [], autoDestroy: true }, type: { value: /scroll|pergaminho/.test(tipo) ? 'scroll' : /ammunition/.test(tipo + nome) ? 'ammo' : /food|comida/.test(tipo) ? 'food' : /^poison/.test(tipo) ? 'poison' : 'potion', subtype: '' }, properties: props, activities: (() => { const l = [...lerAcoes(f.text, false).filter((a) => a.heal), ...lerAcoes(f.text, true)]; const c = { ...ctx, uses: true }; return l.length ? acoes(l, c, area(f.text)) : usar(c) })() } }
  const eq = /shield|escudo/.test(tipo) ? 'shield' : /light armor|armadura leve/.test(tipo) ? 'light' : /medium armor|armadura media/.test(tipo) ? 'medium' : /heavy armor|armadura pesada/.test(tipo) ? 'heavy' : /ring|anel/.test(tipo) ? 'ring' : /wand|varinha/.test(tipo) ? 'wand' : /rod|bastao/.test(tipo) ? 'rod' : 'wondrous'
  if (magico || ehArmadura || eq !== 'wondrous') return { name: f.name, type: 'equipment', effects, system: { ...base, type: { value: eq, baseItem: '' }, armor: { value: ehArmadura ? num(ca) ?? (eq === 'shield' ? 2 : null) : null, magicalBonus: mais && ehArmadura ? Number(mais[1]) : null, dex: eq === 'medium' ? 2 : eq === 'heavy' ? 0 : null }, properties: props, activities: feitas() } }
  return { name: f.name, type: 'loot', effects, system: { ...base, type: { value: 'gear', subtype: '' }, properties: props } }
}

const SECAO: [RegExp, string][] = [[/^(bonus actions?|acoes bonus)/, 'bonus'], [/^(reactions?|reacoes|reacao)/, 'reaction'], [/^(legendary|acoes lendarias)/, 'legendary'], [/^(mythic|acoes miticas)/, 'mythic'], [/^(lair|covil|acoes de covil)/, 'lair'], [/^(actions?|acoes|acao)/, 'action']]
/** "**Nome.** texto" vira uma habilidade; o que vem antes do primeiro nome fica só na descrição */
export function habilidades(md: string): { name: string; text: string; when: string }[] {
  const out: { name: string; text: string; when: string }[] = []
  let when = ''
  for (const p of md.split(/\n{2,}/)) {
    const h = p.match(/^#{1,4}\s+(.+)/)
    if (h) { when = SECAO.find(([r]) => r.test(n0(h[1])))?.[1] ?? ''; const rest = p.slice(h[0].length).trim(); if (!rest) continue }
    const m = p.replace(/^#{1,4}\s+.+\n?/, '').match(/^\*\*(.+?)[.!:]?\*\*[.:]?\s*([\s\S]*)/)
    if (m && !/^\*\*[^*]+:\*\*/.test(p)) out.push({ name: m[1].trim(), text: m[2], when })
    else if (out.length && !h) out.at(-1)!.text += '\n\n' + p
  }
  return out
}
const CR: Record<string, number> = { '1/8': 0.125, '1/4': 0.25, '1/2': 0.5 }
function criatura(f: Ficha, html: Html, key: string): J {
  const nd = campo(f, 'ND', 'CR').match(/\d+(?:\/\d+)?/)?.[0] ?? ''
  const cr = nd ? CR[nd] ?? Number(nd) : null
  const prof = 2 + Math.floor((Math.max(cr ?? 0, 1) - 1) / 4)
  const abil: Record<string, number> = {}
  for (const m of n0(campo(f, 'Atributos', 'Abilities')).matchAll(new RegExp(`\\b(${alt(ABIL)})\\.? *:? *(\\d+)`, 'g'))) abil[ABIL.get(m[1])!] = Number(m[2])
  const mod = (a: string) => Math.floor(((abil[a] ?? 10) - 10) / 2)
  const pares = (t: string, m: Map<string, string>) => [...n0(t).replace(/−/g, '-').matchAll(new RegExp(`\\b(${alt(m)}) *([+-]?\\d+)`, 'g'))].map((x) => [m.get(x[1])!, Number(x[2])] as const)
  const saves = new Map(pares(campo(f, 'Salvaguardas', 'Saves'), ABIL))
  const abilities = Object.fromEntries(['str', 'dex', 'con', 'int', 'wis', 'cha'].map((a) => { const b = saves.get(a); const p = b !== undefined && b > mod(a) ? 1 : 0; const dif = b === undefined ? 0 : b - mod(a) - p * prof; return [a, { value: abil[a] ?? 10, proficient: p, bonuses: { check: '', save: p && dif ? String(dif) : '' } }] }))
  const skills = Object.fromEntries(pares(campo(f, 'Perícias', 'Skills'), PERICIA).map(([k, v]) => { const dif = v - mod(PER_ABIL[k]); const value = dif >= prof * 2 ? 2 : dif >= prof ? 1 : 0; const b = dif - value * prof; return [k, { ability: PER_ABIL[k], value, bonuses: { check: b ? String(b) : '', passive: '' } }] }))
  const hp = campo(f, 'PV', 'HP', 'Vida'); const n = num(hp) ?? 1
  const des = n0(campo(f, 'Deslocamento', 'Speed')); const metros = /\d\s*m\b|metro/.test(des)
  const mov = (r: string) => des.match(new RegExp(`(?:${r})[a-z ]*?(\\d+(?:[.,]\\d+)?)`))?.[1]?.replace(',', '.') ?? null
  const sent = n0(campo(f, 'Sentidos', 'Senses')); const ve = (r: string) => { const m = sent.match(new RegExp(`(?:${r})[a-z ]*?(\\d+)`)); return m ? Number(m[1]) : null }
  const danos = (...l: string[]) => { const t = campo(f, ...l); const value = todos(DANO, t); const fis = value.filter((x) => ['bludgeoning', 'piercing', 'slashing'].includes(x)); return /nonmagical|não mág|nao mag|from |de ataques/i.test(t) && fis.length ? { value: value.filter((x) => !fis.includes(x)), bypasses: [], custom: t } : { value, bypasses: [], custom: value.length || !t ? '' : t } }
  const items: J[] = []
  const l = habilidades(f.text)
  l.forEach((h, i) => {
    const k = key + '/' + i; const effects: J[] = []
    const lim = n0(h.name).replace(/[–−]/g, '-').match(/(?:recharge|recarga) (\d)|(\d+) ?\/ ?(day|dia|rest|descanso)/)
    const uses = lim ? { spent: 0, max: lim[1] ? '1' : lim[2], recovery: lim[1] ? [{ period: 'recharge', type: 'recoverAll', formula: lim[1] }] : [{ period: /rest|desc/.test(lim[3]) ? 'sr' : 'day', type: 'recoverAll' }] } : { spent: 0, max: '', recovery: [] }
    const custo = num(n0(h.name).match(/costs? (\d)|custa (\d)/)?.[0] ?? '') ?? 1
    const activation = { type: h.when || 'special', value: h.when ? (h.when === 'legendary' ? custo : 1) : null, condition: '', override: false }
    const ctx: Ctx = { key: k, effects, activation, uses: !!lim }
    const read = lerAcoes(h.text, true)
    const a = read[0]
    const t = n0(h.text)
    const alcance = t.match(/(?:reach|alcance) (\d+)/); const longe = t.match(/(?:range|distancia) (\d+)(?: ?\/ ?(\d+))?/)
    const range = { value: longe ? Number(longe[1]) : null, long: longe?.[2] ? Number(longe[2]) : null, reach: alcance ? Number(alcance[1]) : null, units: 'ft' }
    const sys = { description: { value: html(h.text), chat: '' }, source: fonte(f), uses }
    // Arma de verdade só quando a conta fecha com um atributo; senão os números do texto valem como estão
    const p0 = a?.parts[0]; const bate = a?.type === 'attack' && !a.spell && p0 ? (a.reach === 'ranged' ? ['dex', 'str'] : ['str', 'dex']).find((x) => mod(x) === Number(p0.bonus || 0) && mod(x) + prof === a.hit) : undefined
    if (a && bate && p0) {
      const act = acoes([{ ...a, hit: undefined, parts: a.parts.slice(1) }, ...read.slice(1)], ctx, area(h.text))
      const first = Object.values(act)[0]; (first.attack as J).ability = bate
      items.push({ _id: idFoundry(k), name: h.name, type: 'weapon', effects, system: { ...sys, quantity: 1, identified: true, equipped: true, proficient: 1, type: { value: 'natural', baseItem: '' }, properties: [], damage: { base: { ...p0, bonus: '' }, versatile: parte(null, null) }, range, activities: act } })
    } else {
      const act = read.length ? acoes(read, { ...ctx, range: a?.type === 'attack' ? { value: String(longe?.[1] ?? alcance?.[1] ?? ''), units: 'ft', special: '', override: true } : undefined }, area(h.text)) : h.when || lim ? usar(ctx) : {}
      items.push({ _id: idFoundry(k), name: h.name, type: 'feat', effects, system: { ...sys, type: { value: 'monster', subtype: '' }, properties: h.when ? [] : ['trait'], activities: act } })
    }
  })
  const leg = l.some((h) => h.when === 'legendary'); const res = l.map((h) => n0(h.name).match(/(?:legendary resistance|resistencia lendaria).*?(\d)/)?.[1]).find(Boolean)
  const magico = n0(f.text).match(new RegExp(`(?:using|usando|com) (${alt(ABIL)}) (?:as the spellcasting|como)`))?.[1] ?? n0(f.text).match(new RegExp(`spellcasting ability is (${alt(ABIL)})`))?.[1]
  const idi = campo(f, 'Idiomas', 'Languages'); const tipo = campo(f, 'Tipo', 'Type')
  const antes = f.text.split(/\n{2,}/).filter((p) => !p.startsWith('#'))[0] ?? ''
  const tam = achar(TAM, campo(f, 'Tamanho', 'Size')) ?? 'med'; const lado = ({ lg: 2, huge: 3, grg: 4 } as Record<string, number>)[tam] ?? 1
  return { name: f.name, type: 'npc', prototypeToken: { name: f.name, width: lado, height: lado, disposition: -1, actorLink: false }, items, system: {
    abilities, skills, attributes: { ac: { flat: num(campo(f, 'CA', 'AC', 'Defesa')) ?? 10, calc: 'flat' }, hp: { value: n, max: n, formula: hp.match(/\d+d\d+(?:\s*[+−-]\s*\d+)?/)?.[0].replace('−', '-') ?? '' }, movement: { walk: des.match(/^\D*?(\d+(?:[.,]\d+)?)/)?.[1]?.replace(',', '.') ?? null, fly: mov('fly|voo'), swim: mov('swim|natacao|nado'), climb: mov('climb|escalada'), burrow: mov('burrow|escavacao'), hover: /hover|pair/.test(des), units: metros ? 'm' : 'ft' }, senses: { ranges: { darkvision: ve('darkvision|visao no escuro'), blindsight: ve('blindsight|visao as cegas|percepcao as cegas'), tremorsense: ve('tremorsense|sentido sismico'), truesight: ve('truesight|visao verdadeira') }, units: 'ft', special: '' }, spellcasting: magico ? ABIL.get(magico) : '' },
    details: { cr, type: { value: achar(TIPO, tipo) ?? 'custom', custom: achar(TIPO, tipo) ? '' : tipo, subtype: tipo.match(/\((.+)\)/)?.[1] ?? '', swarm: '' }, alignment: campo(f, 'Alinhamento', 'Alignment'), biography: { value: l.length && /^\*\*/.test(antes) ? '' : html(l.length ? antes : f.text), public: '' } },
    traits: { size: tam, di: danos('Imunidades'), dr: danos('Resistências'), dv: danos('Vulnerabilidades'), ci: { value: todos(COND, campo(f, 'Não sofre', 'Imunidade a condições')), custom: '' }, languages: { value: [], custom: idi.replace(/^[—-]$/, '') } }, resources: { legact: { max: leg ? 3 : 0, spent: 0 }, legres: { max: res ? Number(res) : 0, spent: 0 } }, source: fonte(f) } }
}

const texto = (f: Ficha, html: Html): J => ({ name: f.name, pages: [{ _id: idFoundry(f.cat + '/' + f.id + '/pagina'), name: f.name, type: 'text', title: { show: false, level: 1 }, text: { format: 1, content: (f.fields.length ? html(f.fields.map((x) => `- **${x.label}:** ${x.value}`).join('\n')) : '') + html(f.text) + `<p><em>${f.source.replace(/[<&]/g, '')}</em></p>` } }] })
/** Fichas de D&D saem montadas; de qualquer outro sistema saem como texto, para consultar */
export function fichaParaFoundry(f: Ficha, cats: Categoria[], dnd: boolean, html: Html, mundo: string): DocFoundry {
  const key = `${mundo}/${f.cat}/${f.id}`
  const grupo = cats.find((c) => c.id === f.cat)?.label ?? 'Fichas'
  const fim = (tipo: DocFoundry['tipo'], dados: J): DocFoundry => ({ tipo, grupo, dados: { _id: idFoundry(key), ...dados, flags: { 'codex-arcano': { de: f.cat + '/' + f.id } } } })
  if (dnd) {
    if (f.cat === 'magias') return fim('Item', magia(f, html, key))
    if (f.cat === 'criaturas') return fim('Actor', criatura(f, html, key))
    if (f.cat === 'itens') return fim('Item', item(f, html, key))
    const type = ({ talentos: 'feat', habilidades: 'feat', origens: 'background', especies: 'race' } as Record<string, string>)[f.cat]
    if (type) return fim('Item', { name: f.name, type, effects: [], system: { description: { value: html(f.text), chat: '' }, source: fonte(f), ...(type === 'feat' ? { type: { value: f.cat === 'talentos' ? 'feat' : 'class', subtype: '' } } : {}) } })
  }
  return fim('JournalEntry', texto(f, html))
}
