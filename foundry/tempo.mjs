// As mesmas contas de datas do aplicativo (src/shared/tempo.ts). Um teste confere que as duas dão sempre o mesmo resultado.
const mod = (a, b) => ((a % b) + b) % b
export const bissexto = (c, y) => !!c.leap && mod(y, c.leap.every) === 0
export const diasNoMes = (c, y, m) => (c.months[m]?.days ?? 0) + (c.leap?.m === m && bissexto(c, y) ? 1 : 0)
export const diasNoAno = (c) => c.months.reduce((n, m) => n + m.days, 0)
export const bissextosAntes = (c, y) => (c.leap ? Math.floor((y - 1) / c.leap.every) + 1 : 0)
export const antes = (c, y) => y * diasNoAno(c) + bissextosAntes(c, y)
export const inicioDoMes = (c, y, m) => { let n = 0; for (let i = 0; i < m; i++) n += diasNoMes(c, y, i); return n }
export const numeroDoDia = (c, d) => antes(c, d.y) + inicioDoMes(c, d.y, d.m) + d.d - 1
export function anoDoNumero(c, n) {
  let y = Math.floor(n / (diasNoAno(c) || 1))
  while (antes(c, y) > n) y--
  while (antes(c, y + 1) <= n) y++
  return y
}
export const semana = (c, n) => mod(n + c.first, c.weekdays.length || 1)
export const fase = (l, n) => mod(n - l.shift, l.cycle) / l.cycle
export const nomeDaFase = (f) => ['Nova', 'Crescente', 'Quarto crescente', 'Quase cheia', 'Cheia', 'Começa a minguar', 'Quarto minguante', 'Minguante'][Math.round(f * 8) % 8]
export const estacoes = (c) => [...c.seasons].sort((a, b) => a.m - b.m || a.d - b.d)
export function qualEstacao(c, m, d) {
  const l = estacoes(c)
  const i = l.findLastIndex((s) => s.m < m || (s.m === m && s.d <= d))
  return l.length ? (i < 0 ? l.length - 1 : i) : 0
}
export const noDia = (l, y, m, d) => l.filter((e) => e.date.m === m && e.date.d === d && (e.date.y === y || (e.yearly && y > e.date.y)))

/** Calendário no formato do Foundry. O ano de dentro é o mesmo ano que aparece. */
export function configurar(c, nome) {
  const ano = diasNoAno(c)
  const est = estacoes(c).map((s) => ({ name: s.name || 'Estação', dayStart: inicioDoMes({ ...c, leap: undefined }, 0, s.m) + s.d }))
  return {
    name: nome, description: '',
    years: { yearZero: 0, firstWeekday: mod(c.first, c.weekdays.length || 1), leapYear: null },
    months: { values: c.months.map((m, i) => ({ name: m.name || `Mês ${i + 1}`, abbreviation: (m.name || `M${i + 1}`).slice(0, 3), ordinal: i + 1, days: m.days, ...(c.leap?.m === i ? { leapDays: m.days + 1 } : {}) })) },
    days: { values: (c.weekdays.length ? c.weekdays : ['Dia']).map((n, i) => ({ name: n || `Dia ${i + 1}`, abbreviation: (n || `D${i + 1}`).slice(0, 3), ordinal: i + 1 })), daysPerYear: ano, hoursPerDay: 24, minutesPerHour: 60, secondsPerMinute: 60 },
    seasons: { values: est.length ? est.map((s, i) => { const fim = est[(i + 1) % est.length].dayStart - 1; return { ...s, monthStart: null, monthEnd: null, dayEnd: est.length === 1 ? (fim || ano) : fim || ano } }) : [{ name: 'Ano', monthStart: null, monthEnd: null, dayStart: 1, dayEnd: ano }] }
  }
}
/** Conserta o que a classe do Foundry não cobre: anos negativos e anos bissextos antes do ano 1 */
export const fazerClasse = (Base, c) => class CalendarioCodex extends Base {
  static formatMonthDay(_, t) { return `${t.dayOfMonth + 1} de ${c.months[t.month].name}` }
  static formatMonthDayYear(_, t) { return `${t.dayOfMonth + 1} de ${c.months[t.month].name} de ${t.year}` }
  isLeapYear(y) { return bissexto(c, y) }
  countLeapYears(y) { return bissextosAntes(c, y) }
  componentsToTime(t) {
    const dias = antes(c, t.year ?? 0) + (t.day ?? 0)
    return ((dias * 24 + (t.hour ?? 0)) * 60 + (t.minute ?? 0)) * 60 + (t.second ?? 0)
  }
  _decomposeTimeYears(time) {
    const year = anoDoNumero(c, Math.floor(time / 86400))
    return { year, second: time - antes(c, year) * 86400, leapYear: bissexto(c, year) }
  }
  timeToComponents(time = 0) {
    const t = super.timeToComponents(time)
    t.dayOfWeek = semana(c, Math.floor(time / 86400))
    t.season = qualEstacao(c, t.month, t.dayOfMonth + 1)
    return t
  }
}
