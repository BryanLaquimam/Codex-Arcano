import type { Field } from './modelo'
import type { Ficha, Origem } from './compendio'

/* Converte arquivos do 5etools e o SRD do Open5e em fichas. O texto fica no idioma original, sem resumir nem completar nada. */
type J = Record<string, unknown>
const isObj = (v: unknown): v is J => !!v && typeof v === 'object' && !Array.isArray(v)
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v])
const s = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')
const ABI: Record<string, string> = { str: 'FOR', dex: 'DES', con: 'CON', int: 'INT', wis: 'SAB', cha: 'CAR' }
const ABI_EN: Record<string, string> = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' }
const mod = (n: number) => { const m = Math.floor((n - 10) / 2); return m < 0 ? `${m}` : `+${m}` }
const cap = (x: string) => x.slice(0, 1).toUpperCase() + x.slice(1)

const ATK: Record<string, string> = { mw: 'Melee Weapon Attack', rw: 'Ranged Weapon Attack', 'mw,rw': 'Melee or Ranged Weapon Attack', ms: 'Melee Spell Attack', rs: 'Ranged Spell Attack', 'ms,rs': 'Melee or Ranged Spell Attack', m: 'Melee Attack Roll', r: 'Ranged Attack Roll', 'm,r': 'Melee or Ranged Attack Roll' }
function tag(name: string, body: string): string {
  const p = body.split('|')
  switch (name) {
    case 'h': return '*Hit:* '
    case 'm': return '*Miss:* '
    case 'hom': return '*Hit or Miss:* '
    case 'atk': case 'atkr': return `*${ATK[p[0].replace(/\s/g, '')] ?? 'Attack'}:*`
    case 'hit': return p[1] || (/^[-+]/.test(p[0]) ? p[0] : `+${p[0]}`)
    case 'dc': return `DC ${p[1] || p[0]}`
    case 'recharge': return p[0] && p[0] !== '6' ? `(Recharge ${p[0]}–6)` : '(Recharge 6)'
    case 'chance': return p[1] || `${p[0]} percent`
    case 'b': case 'bold': return `**${p[0]}**`
    case 'i': case 'italic': return `*${p[0]}*`
    case 'actSave': return `*${ABI_EN[p[0]] ?? p[0]} Saving Throw:*`
    case 'actSaveFail': return p[0] ? `*Failure ${p[0]}:*` : '*Failure:*'
    case 'actSaveSuccess': return '*Success:*'
    case 'actSaveSuccessOrFail': return '*Failure or Success:*'
    case 'actTrigger': return '*Trigger:*'
    case 'actResponse': return '*Response:*'
    case 'hitYourSpellAttack': return p[0] || 'your spell attack modifier'
    case 'ability': { const n = Number(p[0].split(' ')[1]); return p[1] || (Number.isNaN(n) ? p[0] : `${n} (${mod(n)})`) }
    case 'scaledamage': case 'scaledice': return p[2] || p[0]
    case 'dice': case 'damage': case 'd20': case 'filter': case 'link': case '5etools': case 'book': case 'adventure': case 'area': case 'note': case 'color': case 'highlight': case 'u': case 's': case 'sup': case 'sub': case 'code': case 'kbd': case 'coinflip': case 'autodice': case 'skill': case 'sense': case 'savingThrow': case 'skillCheck': case 'initiative': case 'footnote': case 'comic': case 'tip': case 'unit': case 'style': case 'font': case 'help':
      return (['dice', 'damage', 'd20', 'autodice', 'coinflip', 'skillCheck', 'savingThrow', 'initiative'].includes(name) && p[1]) || p[0]
    case 'class': return p[2] || p[0]
    case 'classFeature': return p[5] || p[0]
    case 'subclassFeature': return p[7] || p[0]
    case 'quickref': return p[4] || p[0]
    case 'deity': return p[3] || p[0]
    default: return p[2] || p[0]
  }
}
/** {@damage 8d6} → 8d6, também quando uma marca está dentro da outra */
export function limpar(t: string): string {
  let out = t
  for (let i = 0; i < 12 && out.includes('{@'); i++) {
    const next = out.replace(/\{@(\w+)(?:\s+([^{}]*))?\}/g, (_, n: string, b?: string) => tag(n, b ?? ''))
    if (next === out) break
    out = next
  }
  return out
}
const cell = (v: unknown): string => {
  if (isObj(v) && isObj(v.roll)) { const r = v.roll; return r.exact !== undefined ? s(r.exact) : `${s(r.min)}–${s(r.max)}` }
  return texto(v).replace(/\n+/g, ' ').replace(/\|/g, '\\|')
}
/** Blocos de texto do 5etools em Markdown */
export function texto(v: unknown): string {
  if (v === undefined || v === null) return ''
  if (typeof v === 'string' || typeof v === 'number') return limpar(String(v))
  if (Array.isArray(v)) return v.map(texto).filter(Boolean).join('\n\n')
  if (!isObj(v)) return ''
  const name = v.name ? limpar(s(v.name)).replace(/[.:]$/, '') : ''
  const inner = () => texto(v.entries ?? v.entry ?? v.items ?? '')
  const head = (body: string) => (name ? `**${name}.** ${body}` : body)
  switch (v.type) {
    case 'list': return (name ? `**${name}**\n\n` : '') + arr(v.items).map((i) => '- ' + texto(i).replace(/\n+/g, '\n  ')).join('\n')
    case 'table': {
      const rows = arr(v.rows).map((r) => arr(isObj(r) ? r.row : r).map(cell))
      const n = Math.max(arr(v.colLabels).length, ...rows.map((r) => r.length), 1)
      const line = (l: string[]) => '| ' + Array.from({ length: n }, (_, i) => l[i] ?? '').join(' | ') + ' |'
      return (v.caption ? `**${limpar(s(v.caption))}**\n\n` : '') + [line(arr(v.colLabels).map(cell)), line(Array(n).fill('---')), ...rows.map(line)].join('\n')
    }
    case 'quote': return texto(v.entries).split('\n').map((l) => '> ' + l).join('\n') + (v.by ? `\n>\n> ${limpar(arr(v.by).map(s).join(', '))}` : '')
    case 'inset': case 'insetReadaloud': case 'variant': case 'variantInner': return head(inner()).split('\n').map((l) => '> ' + l).join('\n')
    case 'abilityDc': return `**${name} save DC** = 8 + your proficiency bonus + your ${arr(v.attributes).map((a) => ABI_EN[s(a)] ?? s(a)).join(' or ')} modifier`
    case 'abilityAttackMod': return `**${name} attack modifier** = your proficiency bonus + your ${arr(v.attributes).map((a) => ABI_EN[s(a)] ?? s(a)).join(' or ')} modifier`
    case 'abilityGeneric': return `${name ? `**${name}** = ` : ''}${limpar(s(v.text))}`
    case 'hr': return '---'
    case 'image': case 'gallery': return ''
    case 'bonus': return Number(v.value) < 0 ? s(v.value) : `+${s(v.value)}`
    case 'bonusSpeed': return `${s(v.value)} ft.`
    case 'dice': return arr(v.toRoll).map((d) => (isObj(d) ? `${s(d.number)}d${s(d.faces)}${d.modifier ? `+${s(d.modifier)}` : ''}` : '')).join(' + ')
    case 'link': return limpar(s(v.text))
    case 'refClassFeature': case 'refSubclassFeature': case 'refOptionalfeature': return `*${(s(v.classFeature) || s(v.subclassFeature) || s(v.optionalfeature)).split('|')[0]}*`
    case 'statblock': return `*${name}*`
    case 'spellcasting': return magiaDeCriatura(v)
    case 'inline': case 'inlineBlock': return arr(v.entries).map(texto).join('')
    default: { const b = inner(); return b ? head(b) : name ? `**${name}**` : '' }
  }
}
function magiaDeCriatura(v: J): string {
  const out = [texto(v.headerEntries)]
  const row = (k: string, l: unknown) => arr(l).length && out.push(`**${k}:** ${arr(l).map((x) => limpar(isObj(x) ? s(x.entry) : s(x))).join(', ')}`)
  row('Constant', v.constant); row('At will', v.will); row('Ritual', v.ritual)
  for (const [k, per] of [['daily', 'day'], ['rest', 'rest'], ['weekly', 'week'], ['recharge', 'recharge']] as const) if (isObj(v[k])) for (const [n, l] of Object.entries(v[k] as J)) row(`${n.replace('e', '')}/${per}${n.endsWith('e') ? ' each' : ''}`, l)
  if (isObj(v.spells)) for (const [n, l] of Object.entries(v.spells as J)) if (isObj(l)) row(n === '0' ? 'Cantrips' : `Level ${n}${l.slots ? ` (${s(l.slots)} slots)` : ''}`, l.spells)
  out.push(texto(v.footerEntries))
  return `**${limpar(s(v.name) || 'Spellcasting')}.** ${out.filter(Boolean).join('\n\n')}`
}

const F = (o: Record<string, string | undefined>): Field[] => Object.entries(o).filter(([, v]) => v).map(([label, value]) => ({ label, value: value! }))
const parts = (blocks: [string, unknown][]) => blocks.map(([t, v]) => { const b = arr(v).map(texto).filter(Boolean).join('\n\n'); return b && (t ? `## ${t}\n\n${b}` : b) }).filter(Boolean).join('\n\n')

const SCHOOL: Record<string, string> = { A: 'Abjuration', C: 'Conjuration', D: 'Divination', E: 'Enchantment', V: 'Evocation', I: 'Illusion', N: 'Necromancy', T: 'Transmutation', P: 'Psionic' }
const SIZE: Record<string, string> = { F: 'Fine', D: 'Diminutive', T: 'Tiny', S: 'Small', M: 'Medium', L: 'Large', H: 'Huge', G: 'Gargantuan', C: 'Colossal', V: 'Varies' }
const ALIGN: Record<string, string> = { L: 'lawful', N: 'neutral', C: 'chaotic', G: 'good', E: 'evil', U: 'unaligned', A: 'any alignment', NX: 'neutral', NY: 'neutral' }
const DMG: Record<string, string> = { A: 'acid', B: 'bludgeoning', C: 'cold', F: 'fire', O: 'force', L: 'lightning', N: 'necrotic', P: 'piercing', I: 'poison', Y: 'psychic', R: 'radiant', S: 'slashing', T: 'thunder' }
const TYPE: Record<string, string> = { A: 'Ammunition', AF: 'Ammunition', AT: "Artisan's tools", EM: 'Eldritch machine', EXP: 'Explosive', FD: 'Food and drink', G: 'Adventuring gear', GS: 'Gaming set', GV: 'Generic variant', HA: 'Heavy armor', INS: 'Instrument', LA: 'Light armor', M: 'Melee weapon', MA: 'Medium armor', MNT: 'Mount', P: 'Potion', R: 'Ranged weapon', RD: 'Rod', RG: 'Ring', S: 'Shield', SC: 'Scroll', SCF: 'Spellcasting focus', T: 'Tools', TAH: 'Tack and harness', TG: 'Trade good', VEH: 'Vehicle', WD: 'Wand', $: 'Treasure', $A: 'Art object', $G: 'Gemstone', $C: 'Coinage', OTH: 'Other' }
const PROP: Record<string, string> = { '2H': 'two-handed', A: 'ammunition', AF: 'ammunition', F: 'finesse', H: 'heavy', L: 'light', LD: 'loading', R: 'reach', RLD: 'reload', S: 'special', T: 'thrown', V: 'versatile', BF: 'burst fire' }
const code = (v: unknown) => (isObj(v) ? s(v.uid) : s(v)).split('|')[0]

const dist = (r: unknown): string => {
  if (!isObj(r)) return ''
  const d = isObj(r.distance) ? r.distance : {}
  const n = d.amount !== undefined ? `${s(d.amount)} ${s(d.type)}` : cap(s(d.type))
  return r.type === 'point' ? n : r.type === 'special' ? 'Special' : `Self (${s(d.amount)}-${s(d.type).replace(/s$/, '').replace('feet', 'foot').replace('fee', 'foot')} ${s(r.type)})`
}
const dura = (l: unknown) => arr(l).map((d) => {
  if (!isObj(d)) return ''
  const t = isObj(d.duration) ? d.duration : {}
  if (d.type === 'instant') return 'Instantaneous'
  if (d.type === 'permanent') return 'Until ' + (arr(d.ends).map((e) => (s(e) === 'dispel' ? 'dispelled' : 'triggered')).join(' or ') || 'removed')
  if (d.type === 'special') return 'Special'
  return `${d.concentration ? 'Concentration, up to ' : ''}${s(t.amount)} ${s(t.type)}${Number(t.amount) > 1 ? 's' : ''}`
}).join(' or ')
const comps = (o: unknown) => (isObj(o) ? [o.v && 'V', o.s && 'S', o.m && `M (${limpar(isObj(o.m) ? s(o.m.text) : s(o.m) || '—')})`, o.r && 'R'].filter(Boolean).join(', ') : '')
const dmgList = (l: unknown, k: string): string => arr(l).map((x) => (isObj(x) ? (x.special ? s(x.special) : [s(x.preNote), dmgList(x[k], k), s(x.note)].filter(Boolean).join(' ')) : s(x))).join(', ')
const speed = (v: unknown): string => (isObj(v) ? Object.entries(v).filter(([k, x]) => k !== 'canHover' && k !== 'choose' && k !== 'alternate' && x !== false).map(([k, x]) => { const n = isObj(x) ? `${s(x.number)} ft. ${limpar(s(x.condition))}`.trim() : x === true ? 'equal to walking' : `${s(x)} ft.`; return k === 'walk' ? n : `${k} ${n}` }).join(', ') : v ? `${s(v)} ft.` : '')
const sizes = (v: unknown) => arr(v).map((x) => SIZE[s(x)] ?? s(x)).join(' or ')
const kindOf = (t: unknown): string => {
  if (!isObj(t)) return s(t)
  const base = isObj(t.type) ? arr((t.type as J).choose).map(s).join(' or ') : s(t.type)
  const tags = arr(t.tags).map((x) => (isObj(x) ? `${s(x.prefix)} ${s(x.tag)}`.trim() : s(x)))
  return (t.swarmSize ? `swarm of ${SIZE[s(t.swarmSize)] ?? ''} ${base}s` : base) + (tags.length ? ` (${tags.join(', ')})` : '')
}
const ac = (v: unknown) => arr(v).map((x) => (isObj(x) ? (x.special ? s(x.special) : `${s(x.ac)}${arr(x.from).length ? ` (${arr(x.from).map((f) => limpar(s(f))).join(', ')})` : ''}${x.condition ? ` ${limpar(s(x.condition))}` : ''}`) : s(x))).join(', ')
const cp = (v: unknown) => { const n = Number(v); return !n ? '' : n % 100 === 0 ? `${(n / 100).toLocaleString('en-US')} gp` : n % 10 === 0 ? `${n / 10} sp` : `${n} cp` }

type Conv = { cat: string; fields: Field[]; text: string }
function magia(o: J): Conv {
  return { cat: 'magias', fields: F({ Nível: Number(o.level) === 0 ? 'Truque' : s(o.level), Escola: SCHOOL[s(o.school)] ?? s(o.school), Tempo: arr(o.time).map((t) => (isObj(t) ? `${s(t.number)} ${s(t.unit) === 'bonus' ? 'bonus action' : s(t.unit)}${Number(t.number) > 1 ? 's' : ''}${t.condition ? `, ${limpar(s(t.condition))}` : ''}` : '')).join(' or ') + (isObj(o.meta) && o.meta.ritual ? ' (ritual)' : ''), Alcance: dist(o.range), Componentes: comps(o.components), Duração: dura(o.duration) }), text: parts([['', o.entries], ['', o.entriesHigherLevel]]) }
}
function criatura(o: J): Conv {
  const hp = isObj(o.hp) ? (o.hp.special ? s(o.hp.special) : `${s(o.hp.average)} (${s(o.hp.formula)})`) : ''
  const cr = isObj(o.cr) ? [s(o.cr.cr), o.cr.lair && `${s(o.cr.lair)} no covil`].filter(Boolean).join(', ') : s(o.cr)
  const obj = (v: unknown) => (isObj(v) ? Object.entries(v).filter(([, x]) => typeof x === 'string').map(([k, x]) => `${ABI[k] ?? cap(k)} ${s(x)}`).join(', ') : '')
  const align = o.alignmentPrefix ? s(o.alignmentPrefix) : ''
  return { cat: 'criaturas', fields: F({ ND: cr, Tipo: kindOf(o.type), Tamanho: sizes(o.size), Alinhamento: align + arr(o.alignment).map((a) => (isObj(a) ? arr(a.alignment).map((x) => ALIGN[s(x)] ?? s(x)).join(' ') : ALIGN[s(a)] ?? s(a))).join(' '), CA: ac(o.ac), PV: hp, Deslocamento: speed(o.speed),
    Atributos: ['str', 'dex', 'con', 'int', 'wis', 'cha'].filter((k) => typeof o[k] === 'number').map((k) => `${ABI[k]} ${s(o[k])} (${mod(Number(o[k]))})`).join(' · '), Salvaguardas: obj(o.save), Perícias: obj(o.skill), Vulnerabilidades: dmgList(o.vulnerable, 'vulnerable'), Resistências: dmgList(o.resist, 'resist'), Imunidades: dmgList(o.immune, 'immune'), 'Não sofre': dmgList(o.conditionImmune, 'conditionImmune'),
    Sentidos: [arr(o.senses).map(s).join(', '), o.passive !== undefined && `passive Perception ${s(o.passive)}`].filter(Boolean).join(', '), Idiomas: arr(o.languages).map(s).join(', ') }),
    text: parts([['', o.trait], ['', arr(o.spellcasting).map((x) => ({ ...(x as J), type: 'spellcasting' }))], ['Actions', o.action], ['Bonus Actions', o.bonus], ['Reactions', o.reaction], ['Legendary Actions', [...arr(o.legendaryHeader), ...arr(o.legendary)]], ['Mythic Actions', [...arr(o.mythicHeader), ...arr(o.mythic)]]]) }
}
function item(o: J): Conv {
  const dmg = o.dmg1 ? `${s(o.dmg1)} ${DMG[s(o.dmgType)] ?? ''}${o.dmg2 ? ` (${s(o.dmg2)} two-handed)` : ''}`.trim() : ''
  return { cat: 'itens', fields: F({ Tipo: [TYPE[code(o.type)] ?? code(o.type), o.wondrous && 'Wondrous item', o.staff && 'Staff', o.weaponCategory && `${s(o.weaponCategory)} weapon`].filter(Boolean).join(', '), Raridade: ['none', 'unknown'].includes(s(o.rarity)) ? '' : s(o.rarity), Sintonização: o.reqAttune === true ? 'Sim' : o.reqAttune ? limpar(s(o.reqAttune)) : '', Dano: dmg, CA: s(o.ac), Alcance: s(o.range) && `${s(o.range)} ft.`, Propriedades: arr(o.property).map((p) => PROP[code(p)] ?? code(p)).join(', '), Cargas: s(o.charges), Peso: o.weight ? `${s(o.weight)} lb.` : '', Valor: cp(o.value) }), text: parts([['', o.entries], ['', o.additionalEntries]]) }
}
const pre = (v: unknown) => arr(v).map((p) => (isObj(p) ? Object.entries(p).map(([k, x]) => (k === 'level' ? `level ${isObj(x) ? s(x.level) : s(x)}` : k === 'ability' ? arr(x).map((a) => (isObj(a) ? Object.entries(a).map(([q, n]) => `${ABI_EN[q] ?? q} ${s(n)}`).join(', ') : '')).join(' or ') : k === 'other' ? limpar(s(x)) : k === 'spellcasting' ? 'spellcasting' : arr(x).map((y) => (isObj(y) ? s(y.name) || Object.keys(y).join(' ') : s(y).split('|')[0])).join(' or '))).join(', ') : '')).filter(Boolean).join('; or ')
const simples = (cat: string, tipo?: string) => (o: J): Conv => ({ cat, fields: F({ Tipo: tipo }), text: parts([['', o.entries ?? o.entry], ['', o.effect], ['', o.trigger]]) })

const CONV: Record<string, (o: J) => Conv> = {
  spell: magia, monster: criatura, item, baseitem: item, magicvariant: (o) => item({ ...o, ...(isObj(o.inherits) ? o.inherits : {}), type: 'GV' }),
  feat: (o) => ({ cat: 'talentos', fields: F({ Requisito: pre(o.prerequisite) }), text: parts([['', o.entries]]) }),
  background: simples('origens'), race: (o) => ({ cat: 'especies', fields: F({ Tamanho: sizes(o.size), Deslocamento: speed(o.speed) }), text: parts([['', o.entries]]) }),
  class: (o) => ({ cat: 'classes', fields: F({ 'Dado de vida': isObj(o.hd) ? `${s(o.hd.number) || '1'}d${s(o.hd.faces)}` : '' }), text: arr(o.classFeatures).map((f) => (isObj(f) ? s(f.classFeature) : s(f)).split('|')).map((p) => `- Nível ${p[3] ?? '?'}: ${p[0]}`).join('\n') }),
  subclass: (o) => ({ cat: 'classes', fields: F({ 'Subclasse de': s(o.className) }), text: arr(o.subclassFeatures).map((f) => s(f).split('|')).map((p) => `- Nível ${p[5] ?? '?'}: ${p[0]}`).join('\n') }),
  classFeature: (o) => ({ cat: 'habilidades', fields: F({ Classe: s(o.className), Nível: s(o.level) }), text: parts([['', o.entries]]) }),
  subclassFeature: (o) => ({ cat: 'habilidades', fields: F({ Classe: `${s(o.className)} (${s(o.subclassShortName)})`, Nível: s(o.level) }), text: parts([['', o.entries]]) }),
  optionalfeature: (o) => ({ cat: 'habilidades', fields: F({ Requisito: pre(o.prerequisite) }), text: parts([['', o.entries]]) }),
  condition: simples('regras', 'Condição'), disease: simples('regras', 'Doença'), status: simples('regras', 'Estado'), variantrule: simples('regras', 'Regra'), action: simples('regras', 'Ação'), trap: simples('regras', 'Armadilha'), hazard: simples('regras', 'Perigo'), reward: simples('regras', 'Recompensa'), object: simples('regras', 'Objeto'), vehicle: simples('regras', 'Veículo'), deity: simples('regras', 'Divindade'), psionic: simples('regras', 'Psiônico'), cult: simples('regras', 'Culto'), boon: simples('regras', 'Bênção'), language: simples('regras', 'Idioma'), charoption: simples('regras', 'Opção de personagem'), table: (o) => ({ cat: 'regras', fields: F({ Tipo: 'Tabela' }), text: texto({ ...o, type: 'table', name: undefined }) })
}

export interface Lido { fichas: Ficha[]; falta: number; ignorado: string[] }
/** Um ou mais arquivos .json do 5etools (ou homebrew no mesmo formato). O que depende de outro arquivo é contado, não inventado. */
export function de5etools(files: unknown[]): Lido {
  const all = new Map<string, J>()
  const list: [string, J][] = []
  const ignorado = new Set<string>()
  for (const f of files) {
    if (!isObj(f)) continue
    for (const [kind, v] of Object.entries(f)) {
      if (kind.startsWith('_') || !Array.isArray(v)) continue
      if (!CONV[kind]) { if (!/fluff/i.test(kind)) ignorado.add(kind); continue }
      for (const o of v) if (isObj(o) && o.name) { list.push([kind, o]); all.set(`${kind}/${s(o.name).toLowerCase()}/${s(o.source).toLowerCase()}`, o) }
    }
  }
  const full = (kind: string, o: J, deep = 0): J | null => {
    if (!isObj(o._copy)) return o
    const k = o._copy
    // Cópias com mudanças têm regras próprias de montagem: trazer pela metade seria infiel ao livro
    if (k._mod || k._templates || k._trait || deep > 5) return null
    const b = all.get(`${kind}/${s(k.name).toLowerCase()}/${s(k.source).toLowerCase()}`)
    const base = b && full(kind, b, deep + 1)
    if (!base) return null
    const { _copy, ...own } = o
    return { ...base, page: undefined, ...own }
  }
  let falta = 0
  const fichas: Ficha[] = []
  for (const [kind, o] of list) {
    const d = full(kind, o)
    if (!d) { falta++; continue }
    const x = CONV[kind](d)
    const raw: Origem = { src: '5etools', kind, data: d }
    fichas.push({ id: '', cat: x.cat, name: limpar(s(d.name)), fields: x.fields, text: x.text, source: s(d.source) || (isObj(d.inherits) ? s(d.inherits.source) : '') || '5etools', page: Number(d.page) || undefined, updated: Date.now(), raw })
  }
  return { fichas, falta, ignorado: [...ignorado] }
}

/* ---- SRD público, pelo Open5e ---- */
export const SRD = { 'srd-2014': 'SRD 5.1', 'srd-2024': 'SRD 5.2' } as const
export type SrdId = keyof typeof SRD
export const SRD_KINDS = { spells: 'magias', creatures: 'criaturas', magicitems: 'itens' } as const
export type SrdKind = keyof typeof SRD_KINDS
/** Texto de crédito que a licença CC-BY 4.0 pede */
export const credito = (id: SrdId) => `Este compêndio inclui material do System Reference Document ${id === 'srd-2014' ? '5.1' : '5.2'} (“SRD ${id === 'srd-2014' ? '5.1' : '5.2'}”), da Wizards of the Coast LLC, sob a licença Creative Commons Attribution 4.0 (https://creativecommons.org/licenses/by/4.0/legalcode), obtido pelo Open5e (https://open5e.com).`
const nm = (v: unknown) => (isObj(v) ? s(v.name) : s(v))
const disp = (v: unknown, k: string) => (isObj(v) ? s(v[`${k}_display`]) || arr(v[k]).map(nm).join(', ') : '')
const FRAC: Record<string, string> = { '0.125': '1/8', '0.25': '1/4', '0.5': '1/2' }
export function doOpen5e(kind: SrdKind, id: SrdId, results: unknown[]): Ficha[] {
  return results.filter(isObj).map((o) => {
    let fields: Field[] = []
    let text = s(o.desc)
    if (kind === 'spells') {
      fields = F({ Nível: Number(o.level) === 0 ? 'Truque' : s(o.level), Escola: nm(o.school), Tempo: s(o.casting_time) + (o.ritual ? ' (ritual)' : ''), Alcance: s(o.range_text), Componentes: [o.verbal && 'V', o.somatic && 'S', o.material && `M${o.material_specified ? ` (${s(o.material_specified)})` : ''}`].filter(Boolean).join(', '), Duração: (o.concentration ? 'Concentration, ' : '') + s(o.duration), Classes: arr(o.classes).map(nm).join(', ') })
      if (o.higher_level) text += `\n\n**At Higher Levels.** ${s(o.higher_level)}`
    } else if (kind === 'creatures') {
      const ab = isObj(o.ability_scores) ? o.ability_scores : {}
      const obj = (v: unknown) => (isObj(v) ? Object.entries(v).map(([k, x]) => `${cap(k.replace(/_/g, ' '))} ${Number(x) < 0 ? '' : '+'}${s(x)}`).join(', ') : '')
      const r = o.resistances_and_immunities
      const act = (t: string) => arr(o.actions).filter((a): a is J => isObj(a) && a.action_type === t).sort((a, b) => Number(a.order_in_statblock) - Number(b.order_in_statblock)).map((a) => { const u = isObj(a.usage_limits) ? a.usage_limits : null; const lim = !u ? '' : u.type === 'PER_DAY' ? ` (${s(u.param)}/Day)` : u.type === 'RECHARGE_ON_ROLL' ? ` (Recharge ${s(u.param)}${Number(u.param) < 6 ? '–6' : ''})` : ''; const cost = Number(a.legendary_action_cost) > 1 ? ` (Costs ${s(a.legendary_action_cost)} Actions)` : ''; return `**${s(a.name)}${lim}${cost}.** ${s(a.desc)}` })
      fields = F({ ND: FRAC[s(o.challenge_rating)] ?? s(o.challenge_rating), Tipo: nm(o.type), Tamanho: nm(o.size), Alinhamento: s(o.alignment), CA: `${s(o.armor_class)}${o.armor_detail ? ` (${s(o.armor_detail)})` : ''}`, PV: `${s(o.hit_points)}${o.hit_dice ? ` (${s(o.hit_dice)})` : ''}`, Deslocamento: isObj(o.speed) ? Object.entries(o.speed).filter(([k, x]) => k !== 'unit' && typeof x === 'number').map(([k, x]) => (k === 'walk' ? `${s(x)} ft.` : `${k} ${s(x)} ft.`)).join(', ') : '',
        Atributos: Object.entries({ strength: 'FOR', dexterity: 'DES', constitution: 'CON', intelligence: 'INT', wisdom: 'SAB', charisma: 'CAR' }).filter(([k]) => ab[k] !== undefined).map(([k, l]) => `${l} ${s(ab[k])} (${mod(Number(ab[k]))})`).join(' · '), Salvaguardas: obj(o.saving_throws), Perícias: obj(o.skill_bonuses), Vulnerabilidades: disp(r, 'damage_vulnerabilities'), Resistências: disp(r, 'damage_resistances'), Imunidades: disp(r, 'damage_immunities'), 'Não sofre': disp(r, 'condition_immunities'),
        Sentidos: [['darkvision_range', 'darkvision'], ['blindsight_range', 'blindsight'], ['tremorsense_range', 'tremorsense'], ['truesight_range', 'truesight']].filter(([k]) => o[k]).map(([k, l]) => `${l} ${s(o[k])} ft.`).concat(o.passive_perception ? [`passive Perception ${s(o.passive_perception)}`] : []).join(', '), Idiomas: isObj(o.languages) ? s(o.languages.as_string) : '' })
      const block = (t: string, l: string[]) => (l.length ? [(t ? `## ${t}\n\n` : '') + l.join('\n\n')] : [])
      text = [...block('', arr(o.traits).filter(isObj).map((t) => `**${s(t.name)}.** ${s(t.desc)}`)), ...block('Actions', act('ACTION')), ...block('Bonus Actions', act('BONUS_ACTION')), ...block('Reactions', act('REACTION')), ...block('Legendary Actions', act('LEGENDARY_ACTION'))].join('\n\n')
    } else {
      const w = isObj(o.weapon) ? o.weapon : null
      const a = isObj(o.armor) ? o.armor : null
      const ps = arr(w?.properties).filter(isObj).map((p) => ({ n: nm(p.property), d: s(p.detail), m: isObj(p.property) && p.property.type === 'Mastery' }))
      const two = ps.find((p) => p.n === 'Versatile')?.d
      fields = F({ Tipo: nm(o.category) + (w ? `, ${w.is_simple ? 'simple' : 'martial'} ${nm(w)}` : a ? `, ${s(a.category)} ${a.category === 'shield' ? '' : 'armor '}(${nm(a)})` : ''),
        Dano: w && s(w.damage_dice) ? `${s(w.damage_dice)} ${nm(w.damage_type).toLowerCase()}${two ? ` (${two} two-handed)` : ''}` : '', CA: a ? s(a.ac_display) || s(a.ac_base) : '', Alcance: ps.map((p) => p.d.match(/\d+\/\d+/)?.[0]).find(Boolean) ?? '', Propriedades: ps.filter((p) => !p.m).map((p) => p.n.toLowerCase()).join(', '), Maestria: ps.filter((p) => p.m).map((p) => p.n).join(', '), Raridade: nm(o.rarity), Sintonização: o.requires_attunement ? s(o.attunement_detail) || 'Sim' : '', Peso: Number(o.weight) ? `${Number(o.weight)} ${s(o.weight_unit)}.` : '', Valor: Number(o.cost) ? `${Number(o.cost)} gp` : '' })
    }
    return { id: '', cat: SRD_KINDS[kind], name: s(o.name), fields, text, source: SRD[id], updated: Date.now(), raw: { src: 'open5e' as const, kind, data: o } }
  }).filter((f) => f.name)
}
