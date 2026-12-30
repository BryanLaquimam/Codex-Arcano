import { readFileSync } from 'fs'
import { expect, it } from 'vitest'
import { calendarioParaFoundry, fichaParaFoundry, idFoundry, lerAcoes } from '@shared/foundry'
import { blankFicha, type Ficha } from '@shared/compendio'
import { CALENDARIOS, dataDoNumero, numeroDoDia, semana, estacao } from '@shared/tempo'
import type { World } from '@shared/modelo'
// @ts-expect-error módulo do Foundry, em JavaScript puro
import * as mod from '../foundry/tempo.mjs'

const f = (cat: string, name: string, fields: Record<string, string>, text: string): Ficha => ({ ...blankFicha(cat, name.toLowerCase().replace(/ /g, '-'), name), fields: Object.entries(fields).map(([label, value]) => ({ label, value })), text })
const sair = (x: Ficha, dnd = true) => fichaParaFoundry(x, [], dnd, (t) => t, 'm').dados as any
const acoes = (d: any): any[] => Object.values(d.system.activities)

it('o módulo tem a mesma versão do aplicativo', () => { expect(JSON.parse(readFileSync('foundry/module.json', 'utf8')).version).toBe(JSON.parse(readFileSync('package.json', 'utf8')).version) })
it('magia com teste, área e nível maior', () => {
  const d = sair(f('magias', 'Estouro', { Nível: '3', Escola: 'Evocation', Tempo: 'action', Alcance: '150 feet', Componentes: 'V, S, M (a pearl worth 100+ GP)', Duração: 'instantaneous' }, 'Each creature in a 20-foot-radius Sphere makes a Dexterity saving throw, taking 8d6 Fire damage on a failed save or half as much damage on a successful one.\n\n**At Higher Levels.** The damage increases by 1d6 for each spell slot level above 3.'))
  const [a] = acoes(d)
  expect(a).toMatchObject({ type: 'save', save: { ability: ['dex'], dc: { calculation: 'spellcasting' } }, damage: { onSave: 'half', parts: [{ number: 8, denomination: 6, types: ['fire'], scaling: { mode: 'whole', number: 1 } }] } })
  expect(d.system).toMatchObject({ level: 3, school: 'evo', range: { value: '150', units: 'ft' }, target: { template: { type: 'sphere', size: '20' } }, properties: ['vocal', 'somatic', 'material'], materials: { cost: 100 } })
})
it('magia escrita em português', () => {
  const d = sair(f('magias', 'Sopro Gélido', { Nível: 'Truque', Escola: 'Evocação', Tempo: '1 ação', Alcance: '18 metros', Duração: 'Instantânea' }, 'Faça um ataque mágico à distância. Se acertar, o alvo sofre 1d8 de dano de frio.'))
  expect(d.system).toMatchObject({ level: 0, school: 'evo', range: { value: '18', units: 'm' }, duration: { units: 'inst' }, activation: { type: 'action' } })
  expect(acoes(d)[0]).toMatchObject({ type: 'attack', attack: { type: { value: 'ranged', classification: 'spell' } }, damage: { parts: [{ number: 1, denomination: 8, types: ['cold'] }] } })
})
it('criatura: a arma usa o atributo quando a conta fecha, e o número do texto quando não fecha', () => {
  const campos = { ND: '1/4', Tipo: 'Fey (goblinoid)', Tamanho: 'Small', CA: '15 (leather)', PV: '10 (3d6)', Deslocamento: '30 ft., climb 20 ft.', Atributos: 'FOR 8 (-1) · DES 15 (+2) · CON 10 (+0) · INT 10 (+0) · SAB 8 (-1) · CAR 8 (-1)', Perícias: 'Stealth +6', Imunidades: 'fire', 'Não sofre': 'poisoned' }
  const d = sair(f('criaturas', 'Duende', campos, '**Escorregadio.** Sai de qualquer lugar.\n\n## Actions\n\n**Scimitar.** *Melee Attack Roll:* +4, reach 5 ft. *Hit:* 5 (1d6 + 2) Slashing damage, plus 2 (1d4) Slashing damage if the attack roll had Advantage.\n\n**Garra.** *Melee Weapon Attack:* +9 to hit, reach 10 ft., one target. *Hit:* 12 (2d6 + 5) piercing damage.\n\n**Baforada (Recharge 5–6).** *Dexterity Saving Throw:* DC 13, each creature in a 30-foot Cone. *Failure:* 14 (4d6) Fire damage and the target has the Prone condition. *Success:* Half damage.\n\n## Legendary Actions\n\n**Pulo (Costs 2 Actions).** Anda.'))
  expect(d.system).toMatchObject({ details: { cr: 0.25, type: { value: 'fey', subtype: 'goblinoid' } }, traits: { size: 'sm', di: { value: ['fire'] }, ci: { value: ['poisoned'] } }, attributes: { ac: { flat: 15 }, hp: { max: 10, formula: '3d6' }, movement: { walk: '30', climb: '20' } }, skills: { ste: { value: 2 } }, resources: { legact: { max: 3 } } })
  const [traco, cimitarra, garra, bafo, pulo] = d.items
  expect([traco.type, acoes(traco).length]).toEqual(['feat', 0])
  expect(cimitarra).toMatchObject({ type: 'weapon', system: { damage: { base: { number: 1, denomination: 6, bonus: '', types: ['slashing'] } } } })
  expect(acoes(cimitarra)[0]).toMatchObject({ attack: { ability: 'dex', flat: false }, damage: { parts: [] } })
  expect(acoes(cimitarra)[1]).toMatchObject({ type: 'damage', damage: { parts: [{ number: 1, denomination: 4 }] } })
  expect(garra.type).toBe('feat')
  expect(acoes(garra)[0]).toMatchObject({ attack: { flat: true, bonus: '9' }, damage: { parts: [{ number: 2, denomination: 6, bonus: '5' }] } })
  expect(bafo.system.uses).toMatchObject({ max: '1', recovery: [{ period: 'recharge', formula: '5' }] })
  expect(acoes(bafo)[0]).toMatchObject({ type: 'save', save: { ability: ['dex'], dc: { formula: '13' } }, damage: { onSave: 'half' }, target: { template: { type: 'cone', size: '30' } } })
  expect(bafo.effects[0]).toMatchObject({ name: 'Caído', statuses: ['prone'] })
  expect(acoes(bafo)[0].effects[0]._id).toBe(bafo.effects[0]._id)
  expect(acoes(pulo)[0]).toMatchObject({ type: 'utility', activation: { type: 'legendary', value: 2 } })
})
it('itens: arma, anel e poção', () => {
  expect(sair(f('itens', 'Espada', { Tipo: 'Weapon, martial Longsword', Dano: '1d8 slashing (1d10 two-handed)', Propriedades: 'versatile', Maestria: 'Sap', Raridade: 'Rare' }, 'You have a +1 bonus to attack and damage rolls made with this magic weapon.'))).toMatchObject({ type: 'weapon', system: { damage: { base: { denomination: 8 }, versatile: { denomination: 10 } }, magicalBonus: 1, properties: ['ver', 'mgc'], mastery: 'sap' } })
  expect(sair(f('itens', 'Anel', { Tipo: 'Ring', Raridade: 'Rare', Sintonização: 'Sim' }, 'You gain a +1 bonus to Armor Class and saving throws while wearing this ring.')).effects[0].system.changes.map((c: any) => c.key)).toEqual(['system.attributes.ac.bonus', 'system.bonuses.abilities.save'])
  expect(acoes(sair(f('itens', 'Poção', { Tipo: 'Potion' }, 'You regain 2d4 + 2 hit points when you drink this potion.')))[0]).toMatchObject({ type: 'heal', healing: { number: 2, denomination: 4, bonus: '2' } })
})
it('não inventa ataque nem teste onde o texto só fala deles', () => {
  expect(lerAcoes('The creature has Advantage on Wisdom saving throws. Attack rolls against you have Disadvantage.', true)).toEqual([])
  expect(lerAcoes('Up to three creatures add 1d4 to the attack roll or save.', false)).toEqual([])
})
it('outro sistema vira texto, com o mesmo identificador toda vez', () => {
  const x = f('poderes', 'Eco', { Custo: '2 PE' }, 'Repete.')
  expect(fichaParaFoundry(x, [], false, (t) => t, 'm')).toMatchObject({ tipo: 'JournalEntry', dados: { _id: idFoundry('m/poderes/eco'), pages: [{ type: 'text' }] } })
  expect(new Set(Array.from({ length: 20_000 }, (_, i) => idFoundry('m/x/' + i))).size).toBe(20_000)
  expect(idFoundry('a')).toMatch(/^[A-Za-z0-9]{16}$/)
})
it('o arquivo do calendário só leva o que os jogadores sabem', () => {
  const w = { id: 'm', name: 'M', tagline: '', system: '', theme: 'arte', color: '#ffffff', created: 1, calendar: CALENDARIOS[0].make(), threats: [{ id: 't', name: 'AMEACA', steps: [], done: 0 }], mysteries: [{ id: 'x', title: 'MISTERIO', truth: '', clues: [] }], events: [{ id: 'a', date: { y: 1, m: 0, d: 1 }, title: 'Festa', text: 'BASTIDOR', known: true, to: 'vilao' }, { id: 'b', date: { y: 1, m: 0, d: 2 }, title: 'TRAICAO', text: '' }] } as World
  const t = JSON.stringify(calendarioParaFoundry(w))
  expect(t).toContain('Festa')
  for (const s of ['AMEACA', 'MISTERIO', 'BASTIDOR', 'TRAICAO', 'vilao']) expect(t).not.toContain(s)
})
it('a data sai em português na barra do D&D', () => {
  const c = { ...CALENDARIOS[0].make(), months: [{ name: 'Janeiro', days: 31 }] }
  const K = mod.fazerClasse(class {}, c) as any
  const t = { year: 1000, month: 0, dayOfMonth: 0 }
  expect(K.formatMonthDayYear(null, t)).toBe('1 de Janeiro de 1000')
  expect(K.formatMonthDay(null, t)).toBe('1 de Janeiro')
})
it('as contas do módulo são iguais às do aplicativo', () => {
  const estranho = { ...CALENDARIOS[1].make(), months: [{ name: 'A', days: 1 }, { name: 'B', days: 13 }, { name: 'C', days: 400 }], weekdays: ['x', 'y', 'z'], first: 1, leap: { every: 3, m: 0 }, seasons: [{ name: 'E', m: 1, d: 5 }, { name: 'F', m: 2, d: 90 }] }
  for (const c of [CALENDARIOS[0].make(), CALENDARIOS[1].make(), estranho]) {
    class Base { days = { hoursPerDay: 24 }; timeToComponents(time: number): any { const { year, second, leapYear } = (this as any)._decomposeTimeYears(time); let d = Math.floor(second / 86400); const day = d; let month = 0; while (d >= mod.diasNoMes(c, year, month)) d -= mod.diasNoMes(c, year, month++); return { year, leapYear, day, month, dayOfMonth: d } } }
    const k = new (mod.fazerClasse(Base, c))()
    for (let n = -2500; n < 2500; n += 1) {
      const d = dataDoNumero(c, n)
      const t = k.timeToComponents(n * 86400 + 3600)
      expect([t.year, t.month, t.dayOfMonth + 1, t.dayOfWeek]).toEqual([d.y, d.m, d.d, semana(c, d)])
      expect(k.componentsToTime({ ...t, hour: 1 })).toBe(n * 86400 + 3600)
      expect(mod.numeroDoDia(c, d)).toBe(numeroDoDia(c, d))
      expect(mod.estacoes(c)[t.season].name).toBe(estacao(c, d))
    }
  }
})
