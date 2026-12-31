import { afterEach, expect, it } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join } from 'path'
import { Compendio } from '../src/main/acervo'
import { Biblioteca } from '../src/main/biblioteca'
import { pastaComum } from '../src/main/comum'
import { caminho, olharPasta, PAROU, trazerPasta, type Pasta } from '../src/main/pasta'
import { escreverZip } from '../src/main/zip'
import { nomeDeArquivo } from '@shared/comum'
import { blank, nomeador, SECTIONS } from '@shared/modelo'
import { deTxt, deWord, emPastas, propor, resumo, type Decisao } from '@shared/pasta'
import { vDecisoes } from '@shared/validar'

const dirs: string[] = []
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })))
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
const novo = { name: 'Campanha', tagline: '', system: '', theme: 'arte', color: '#ffffff' }
const MB = 1024 * 1024
async function bagunca() {
  const dir = mkdtempSync(join(tmpdir(), 'codex-')); dirs.push(dir)
  const raiz = join(dir, 'Minha campanha')
  const put = (n: string, d: string | Buffer) => { const p = join(raiz, n); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, d) }
  put('NPCs/Kael.md', '---\ntags: [vilão, corte]\nidade: 40\naliado: "[[Dona Cândida]]"\n---\nMora em [[Porto Alto|no porto]] e odeia [[Dona Cândida]].\n![[kael.png]]\nVer [o porto](../Cidades/Porto%20Alto.md). ![[cena.png]]')
  put('NPCs/kael.png', PNG)
  put('NPCs/Dona Cândida.txt', Buffer.from('Dona da taverna.\nFala <baixo>.\n\nTem um irm\xe3o.', 'latin1'))
  put('Imagens/dona-candida.png', PNG); put('Imagens/Dona Cândida.png', PNG)
  put('Cidades/Porto Alto.md', '# Porto Alto\nCidade. [[NPCs/Kael]]'); put('Cidades/Mapa do porto.png', PNG); put('Cidades/Kael.md', 'Outro Kael.')
  put('solta.png', PNG); put('cena.png', PNG); put('falsa.png', 'nao sou imagem'); put('Sessão 3.md', 'Foi bom.')
  put('tema.mp3', 'x'); put('velho.doc', 'x'); put('Regras.pdf', '%PDF-1.4 x'); put('.obsidian/app.json', '{}'); put('~$tranca.docx', 'x')
  await escreverZip(join(raiz, 'Aventura do lago.docx'), (async function* () { yield { name: 'word/document.xml', data: Buffer.from('<w:document><w:body><w:p><w:pPr><w:pStyle w:val="Ttulo1"/></w:pPr><w:r><w:t>O lago</w:t></w:r></w:p><w:p><w:r><w:t xml:space="preserve">Um &amp; </w:t></w:r><w:r><w:t>dois</w:t></w:r></w:p><w:p><w:pPr><w:numPr/></w:pPr><w:r><w:t>item</w:t></w:r></w:p></w:body></w:document>') }; yield { name: 'word/media/image1.png', data: PNG } })())
  const lib = new Biblioteca(join(dir, 'mundos'))
  const p = await olharPasta(raiz, lib.root, 60 * MB, 400 * MB)
  return { dir, raiz, lib, p, comp: new Compendio(lib) }
}
const tudo = (p: Pasta): Decisao[] => p.achados.filter((a) => a.tipo === 'texto' || a.tipo === 'imagem').map(({ i, name, kind, de, pasta }) => ({ i, name, kind, de, pasta }))
const retrato = (d: string): string[] => readdirSync(d, { recursive: true, withFileTypes: true }).filter((x) => x.isFile()).map((x) => { const f = join(x.parentPath, x.name); return `${f} ${statSync(f).mtimeMs} ${readFileSync(f).toString('base64')}` }).sort()
const acha = (p: Pasta, rel: string) => p.achados.find((a) => a.rel === rel)!

it('adivinha a seção pelas pastas e pelos nomes', async () => {
  const { p } = await bagunca()
  const k = (r: string) => acha(p, r).kind
  expect([k('NPCs/Kael.md'), k('Cidades/Porto Alto.md'), k('Cidades/Mapa do porto.png'), k('Sessão 3.md'), k('Aventura do lago.docx'), k('solta.png')]).toEqual(['personagem', 'lugar', 'mapa', 'sessao', 'historia', undefined])
  expect(acha(p, 'NPCs/kael.png').de).toBe(acha(p, 'NPCs/Kael.md').i)
  expect(acha(p, 'Imagens/Dona Cândida.png').de).toBe(acha(p, 'NPCs/Dona Cândida.txt').i)
  expect(acha(p, 'Regras.pdf').tipo).toBe('livro')
  for (const r of ['tema.mp3', 'velho.doc', 'falsa.png']) expect(acha(p, r)).toMatchObject({ tipo: 'fora', nota: expect.any(String) })
  expect(acha(p, 'Aventura do lago.docx').nota).toContain('imagem')
  expect(p.achados.some((a) => /obsidian|~\$/.test(a.rel))).toBe(false)
  expect(propor([{ rel: 'a.md', tipo: 'texto' }], 'NPCs')[0].kind).toBe('personagem')
})
it('traz como mundo novo, liga as páginas e não toca nos originais', async () => {
  const { raiz, lib, p } = await bagunca()
  const antes = retrato(raiz)
  const r = await trazerPasta(lib, p, tudo(p), { novo })
  expect(retrato(raiz)).toEqual(antes)
  expect(r.faltou).toEqual([])
  const { entities, problems } = await lib.open(r.world.id)
  expect(problems).toEqual([])
  expect(entities.length).toBe(r.count)
  const kael = entities.find((e) => e.name === 'Kael' && e.kind === 'personagem')!
  const dona = entities.find((e) => e.name === 'Dona Cândida')!, porto = entities.find((e) => e.name === 'Porto Alto')!
  expect(porto.links).toEqual([{ to: kael.id, why: 'Citado nas anotações', who: [] }])
  expect(kael.tags).toEqual(['vilão', 'corte'])
  expect(kael.fields).toEqual([{ label: 'idade', value: '40' }, { label: 'aliado', value: 'Dona Cândida' }])
  expect(kael.links.map((l) => [l.to, l.who]).sort()).toEqual([[dona.id, []]])
  // Um cita o outro: basta uma ligação, que já aparece dos dois lados
  expect(entities.flatMap((e) => e.links.map((x) => [e.id, x.to].sort().join())).length).toBe(new Set(entities.flatMap((e) => e.links.map((x) => [e.id, x.to].sort().join()))).size)
  expect(kael.body).toContain('[[Porto Alto|o porto]]'); expect(kael.body).not.toContain('kael.png'); expect(kael.body).toContain('(imagem: cena.png)')
  expect(existsSync(lib.image(r.world.id, kael.image!))).toBe(true)
  expect(dona.body).toBe('Dona da taverna.  \nFala \\<baixo>.\n\nTem um irmão.')
  expect(entities.find((e) => e.name === 'Aventura do lago')!.body).toBe('## O lago\n\nUm & dois\n\n- item')
  expect(entities.find((e) => e.kind === 'sessao')!.number).toBe(3)
  expect(entities.every((e) => e.facts.length === 0 && !e.pj)).toBe(true)
})
it('num mundo que já existe, nada é trocado; repetido ganha outro nome', async () => {
  const { lib, p } = await bagunca()
  const w = await lib.createWorld(novo)
  await lib.save(w.id, { ...blank('personagem', 'kael', 'Kael'), body: 'MEU', image: await lib.addImage(w.id, 'Kael', 'png', PNG) })
  const antes = retrato(lib.dir(w.id))
  await trazerPasta(lib, p, tudo(p), { id: w.id })
  await trazerPasta(lib, p, tudo(p), { id: w.id })
  const depois = new Set(retrato(lib.dir(w.id)))
  for (const x of antes) expect(depois.has(x)).toBe(true)
  const { entities, problems } = await lib.open(w.id)
  expect(problems).toEqual([]); expect(new Set(entities.map((e) => e.id)).size).toBe(entities.length)
})
it('se der errado no meio, desfaz só o que pôs', async () => {
  const { lib, p } = await bagunca()
  const w = await lib.createWorld(novo)
  await lib.save(w.id, { ...blank('nota', 'minha', 'Minha'), body: 'MEU' })
  const antes = retrato(lib.dir(w.id))
  let n = 0
  const save = lib.save.bind(lib)
  lib.save = async (a, b, c) => { if (++n > 3) throw new Error('disco'); return save(a, b, c) }
  await expect(trazerPasta(lib, p, tudo(p), { id: w.id })).rejects.toThrow('disco')
  expect(retrato(lib.dir(w.id))).toEqual(antes)
  n = 0
  await expect(trazerPasta(lib, p, tudo(p), { novo })).rejects.toThrow('disco')
  expect(readdirSync(lib.root)).toEqual([w.id])
})
it('arquivo que sumiu depois da conferência é avisado e o resto entra', async () => {
  const { raiz, lib, p } = await bagunca()
  rmSync(join(raiz, 'NPCs/Kael.md')); rmSync(join(raiz, 'solta.png'))
  const r = await trazerPasta(lib, p, tudo(p), { novo })
  expect(r.faltou.sort()).toEqual(['NPCs/Kael.md', 'solta.png'])
  expect((await lib.open(r.world.id)).entities.some((e) => e.name === 'Porto Alto')).toBe(true)
})
it('a tela não escolhe caminhos, e a pasta do próprio aplicativo é recusada', async () => {
  const { dir, lib, p } = await bagunca()
  for (const i of [-1, 1.5, 9999, '0', '../x', null]) expect(() => caminho(p, i, 'imagem')).toThrow()
  expect(() => caminho(p, acha(p, 'velho.doc').i, 'imagem')).toThrow()
  expect(() => vDecisoes([{ i: 0, name: 'x', kind: '../..' }])).toThrow()
  await expect(trazerPasta(lib, p, [{ i: 0, name: 'a' }, { i: 0, name: 'b' }], { novo })).rejects.toThrow()
  await lib.createWorld(novo)
  await expect(olharPasta(join(lib.root, 'campanha'), lib.root, MB, MB)).rejects.toThrow('Codex Arcano')
  expect((await olharPasta(dir, lib.root, 60 * MB, MB)).files.some((f) => f.rel.startsWith('mundos'))).toBe(false)
})
it('atalho para outra pasta do computador não é seguido', async () => {
  const { dir, raiz, lib } = await bagunca()
  mkdirSync(join(dir, 'particular')); writeFileSync(join(dir, 'particular', 'segredo.md'), 'x')
  symlinkSync(join(dir, 'particular'), join(raiz, 'atalho'), 'junction')
  expect((await olharPasta(raiz, lib.root, MB, MB)).files.some((f) => f.rel.includes('segredo'))).toBe(false)
})
it('exporta como pasta comum, sem escrever por cima, e a pasta volta', async () => {
  const { dir, lib, comp, p } = await bagunca()
  const { world } = await trazerPasta(lib, p, tudo(p), { novo })
  await comp.addBook(world.id, 'Regras', Buffer.from('%PDF-1.4'), [], 1)
  const fora = join(dir, 'fora'); mkdirSync(join(fora, 'Campanha'), { recursive: true }); writeFileSync(join(fora, 'Campanha', 'minha.txt'), 'MEU')
  const to = await pastaComum(lib, comp, world.id, fora, true)
  expect(to).toBe(join(fora, 'Campanha 2')); expect(readdirSync(join(fora, 'Campanha'))).toEqual(['minha.txt'])
  const kael = readFileSync(join(to, 'Personagens', 'Kael.md'), 'utf8')
  expect(kael).toContain('![[Kael.png]]'); expect(kael).toContain('**idade:** 40'); expect(kael).toMatch(/- \[\[Dona Cândida\]\]: .*\(segredo\)/)
  expect(existsSync(join(to, 'Personagens', 'Kael.png'))).toBe(true); expect(existsSync(join(to, 'Compêndio', 'Livros', 'Regras.pdf'))).toBe(true)
  const q = await olharPasta(to, lib.root, 60 * MB, MB)
  const v = await trazerPasta(lib, q, tudo(q), { novo: { ...novo, name: 'Volta' } })
  const a = (await lib.open(world.id)).entities, b = (await lib.open(v.world.id)).entities
  for (const e of a) { const x = b.find((y) => y.kind === e.kind && y.name.startsWith(e.name)); expect(x, e.name).toBeTruthy(); expect(!!x!.image).toBe(!!e.image) }
})
it('nomes de arquivo valem no Windows; texto simples mantém as linhas', () => {
  const u = new Set<string>()
  expect(['Ana: a "bruxa"', 'CON', 'ana a bruxa', '...', 'x. '].map((n) => nomeDeArquivo(n, u))).toEqual(['Ana a bruxa', '_CON', 'ana a bruxa 2', 'Sem nome', 'x'])
  expect(deTxt('a\r\nb\r\n\r\nc')).toBe('a  \nb\n\nc')
  expect(deWord('<w:p><w:r><w:delText>apagado</w:delText><w:t>a&#233;</w:t></w:r></w:p><w:p w:a="1"/><w:p w:a="2"><w:r><w:t>b</w:t></w:r></w:p>')).toBe('aé\n\nb')
})
it('muitos com o mesmo nome entram depressa, cada um com o seu', async () => {
  const usados = new Set(['image', 'image-3'])
  const nome = nomeador(usados)
  expect([nome('Image'), nome('image'), nome('Outra'), nome('IMAGE')]).toEqual(['image-2', 'image-4', 'outra', 'image-5'])
  const t = performance.now(), muitos = nomeador(new Set())
  const l = Array.from({ length: 30_000 }, () => muitos('image'))
  expect(new Set(l).size).toBe(30_000); expect(performance.now() - t).toBeLessThan(2000)
})
it('parar no meio não deixa nada para trás, e o andamento aparece', async () => {
  const { raiz, lib, p } = await bagunca()
  await expect(olharPasta(raiz, lib.root, MB, MB, { parou: () => true })).rejects.toThrow(PAROU)
  const w = await lib.createWorld(novo)
  await lib.save(w.id, { ...blank('nota', 'minha', 'Minha'), body: 'MEU' })
  const antes = retrato(lib.dir(w.id))
  for (const alvo of ['ler', 'copiar', 'gravar']) {
    let fase = '', n = 0
    const o = { passo: (a: { fase: string; n: number }) => { fase = a.fase; n = a.n }, parou: () => fase === alvo && n >= 1 }
    await expect(trazerPasta(lib, p, tudo(p), { id: w.id }, o)).rejects.toThrow(PAROU)
    expect(fase).toBe(alvo); expect(retrato(lib.dir(w.id))).toEqual(antes)
    await expect(trazerPasta(lib, p, tudo(p), { novo }, o)).rejects.toThrow(PAROU)
    fase = ''; n = 0
    expect(readdirSync(lib.root)).toEqual([w.id])
  }
})
it('uma página que não dá para montar fica de fora sozinha', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'codex-')); dirs.push(dir)
  const raiz = join(dir, 'r'); mkdirSync(raiz)
  writeFileSync(join(raiz, 'Bom.md'), 'Ver [[Ruim]].'); writeFileSync(join(raiz, 'Ruim.md'), 'x'); writeFileSync(join(raiz, 'Ruim.png'), PNG)
  const lib = new Biblioteca(join(dir, 'mundos'))
  const p = await olharPasta(raiz, lib.root, MB, MB)
  const r = await trazerPasta(lib, p, tudo(p).map((d) => (d.name === 'Ruim' ? { ...d, name: 'x'.repeat(400) } : d)), { novo })
  expect(r).toMatchObject({ count: 1, faltou: ['Ruim.md'] })
  const { entities, problems } = await lib.open(r.world.id)
  expect(problems).toEqual([]); expect(entities.map((e) => [e.name, e.links])).toEqual([['Bom', []]])
  expect(readdirSync(join(lib.dir(r.world.id), 'imagens'))).toEqual([])
})
it('a pasta de origem vira pasta no mundo, sem repetir o nome da seção', () => {
  const pasta = (rel: string) => propor([{ rel, tipo: 'texto' }], 'Campanha')[0].pasta
  expect(['NPCs/Porto Alto/Fotos/Ana.md', 'NPCs/Ana.md', 'Sessão 3/Ana.md', 'Ana.md', 'Notas/antigas_2020/x.md', 'Itens/Armas/x.md', 'Cidades/Vale/Tavernas/x.md', 'NPCs/Retratos/x.md', 'NPCs/Mapas/x.md'].map(pasta)).toEqual(['Porto Alto', undefined, undefined, undefined, 'Antigas 2020', 'Armas', 'Tavernas', undefined, undefined])
})
it('a pasta de origem fica em toda seção que tem pastas, menos na trilha', () => {
  expect(SECTIONS.map((s) => s.kind).filter(emPastas).sort()).toEqual(['faccao', 'item', 'lugar', 'mapa', 'nota', 'personagem'])
})
it('o resumo para pedir ajuda não conta nenhum nome', () => {
  const l = propor([{ rel: 'Reino de Zyx/Rei Kael.md', tipo: 'texto' }, { rel: 'Zyx/Dr.Kael', tipo: 'fora', nota: 'tipo de arquivo que não sei usar' }, { rel: 'a.gdoc', tipo: 'fora', nota: 'x' }], 'Zyx')
  for (const erro of ["ENOENT: no such file or directory, open 'C:\\Zyx\\Kael.md'", 'Falhou em C:\\Zyx\\Kael', 'Não consegui montar a página "Kael de Zyx".']) {
    const t = resumo(l, { versao: '1.0.0', bytes: 5e6, erro, andamento: { fase: 'ler', n: 3, total: 9 } })
    expect(t).not.toMatch(/kael|zyx|reino/i)
    expect(t).toContain('Arquivos: 3 (5 MB)'); expect(t).toContain('  outro: 1'); expect(t).toContain('ler, 3 de 9')
  }
  expect(resumo(l, { versao: '1', erro: 'EPERM: x' })).toContain('Erro: EPERM')
})
