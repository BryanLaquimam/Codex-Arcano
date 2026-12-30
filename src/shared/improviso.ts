import { fold, type Entity, type World } from './modelo'
import { nomes, parecidos, type Sorte } from './gerar'

/**
 * Gente e objetos inventados na hora, sem internet. As frases servem para qualquer jogo de mesa:
 * a base não tem época, e cada ambiente soma as suas. Nenhuma fala de regra, raça, classe ou dado.
 */
export type Ambiente = 'fantasia' | 'atual' | 'futuro'
export const AMBIENTES: Record<Ambiente, string> = { fantasia: 'Fantasia e passado', atual: 'Dias de hoje', futuro: 'Futuro e espaço' }
/** As listas que a pessoa pode completar ou trocar pelas suas */
export const LISTAS = { quem: 'Quem é', jeito: 'Jeito', fala: 'Fala', quer: 'Quer', segredo: 'Segredo', item: 'Nome do item', aparencia: 'Como é o item', efeito: 'O que o item faz', origem: 'De onde o item veio' } as const
export type Lista = keyof typeof LISTAS
export interface Improviso { ambiente?: Ambiente; listas?: Partial<Record<Lista, string[]>>; /** Listas em que só valem as frases da pessoa */ so?: Lista[] }

type Porta = Partial<Record<Ambiente, string[]>> & { base: string[] }
// {alguem}, {lugar} e {pj} viram nomes do mundo; sem nome para pôr, a frase fica de fora
const FRASES: Record<'quem' | 'jeito' | 'fala' | 'quer' | 'segredo' | 'aparencia' | 'origem', Porta> = {
  quem: {
    base: ['Faz entregas e conhece todos os atalhos', 'Trabalha à noite e dorme mal', 'Conserta o que os outros jogam fora', 'Chegou faz pouco e já sabe demais', 'Cuida de alguém doente em casa', 'Vende de tudo, sem dizer de onde vem', 'Guarda a chave de um lugar fechado', 'Já mandou em muita gente, hoje em ninguém', 'Traduz conversas que não deveria ouvir', 'Ia só passar por aqui e ficou', 'Junta histórias de quem passa', 'Faz comida para um lugar cheio', 'Vigia uma porta que ninguém usa', 'Aprende um ofício com gente impaciente', 'Vive de pequenas apostas', 'Leva recados e cobra pelo silêncio', 'Limpa o lugar depois que todos saem', 'Procura alguém da família há anos'],
    fantasia: ['Afia lâminas na beira da estrada', 'Cria aves mensageiras', 'Copia livros para um templo', 'Guia caravanas pelo caminho ruim', 'Canta por um prato de comida', 'Prepara unguentos e não promete nada', 'Cuida dos cavalos da guarda', 'Cobra pedágio numa ponte velha', 'Cava poços e acha outras coisas', 'Vende velas de porta em porta'],
    atual: ['Dirige de madrugada para quem chamar', 'Trabalha na portaria de um prédio antigo', 'Escreve para um jornal pequeno', 'Faz plantão num hospital cheio', 'Dá aula e corrige provas no ônibus', 'Conserta celulares numa galeria', 'Cuida de um estacionamento vazio', 'Trabalha no arquivo da prefeitura', 'Instala câmeras e às vezes assiste', 'Tem uma loja que nunca vende nada'],
    futuro: ['Remenda cascos de nave', 'Recicla peças de máquinas proibidas', 'Pilota carga sem perguntar o que é', 'Cuida da horta de uma estação', 'Negocia ar limpo e favores', 'Cataloga sinais que ninguém respondeu', 'Faz implantes sem licença', 'Trabalha na alfândega de um porto orbital', 'Ensina máquinas a mentir melhor', 'Acordou do sono frio no ano errado']
  },
  jeito: { base: ['Ri antes de terminar a frase.', 'Desvia o olhar quando o assunto é dinheiro.', 'Oferece comida para mudar de assunto.', 'Fala baixo, como se alguém escutasse.', 'Conta tudo em ordem errada.', 'Repete a última palavra dos outros.', 'Mexe sem parar num anel.', 'Trata todo mundo como parente.', 'Responde pergunta com pergunta.', 'Arruma as coisas da mesa enquanto ouve.', 'Fica de costas para a parede.', 'Dá apelido para todo mundo.', 'Faz pausas longas demais.', 'Pede desculpa por tudo.', 'Conta as pessoas da sala em voz baixa.', 'Discorda primeiro e pensa depois.', 'Anota o que os outros dizem.', 'Fala de si como se fosse outra pessoa.', 'Toca no ombro de quem conversa.', 'Fica em silêncio quando sente medo.', 'Elogia de um jeito que incomoda.', 'Come enquanto fala.', 'Sempre está de saída, e nunca sai.', 'Sorri só com a boca.'] },
  fala: { base: ['“Isso eu não disse. Mas se dissesse, seria verdade.”', '“Vocês têm cara de quem ainda não comeu.”', '“Mais baixo. Aqui tudo se escuta.”', '“Já vi gente assim. Não voltou.”', '“Por um favor eu lembro. Por dois, eu conto.”', '“Ah, pronto. Mais problema.”', '“Eu avisei, e ninguém anotou.”', '“Depende. Quem está perguntando?”', '“Não fui eu, mas entendo a dúvida.”', '“Se der errado, a gente nunca se viu.”', '“Tenho cinco minutos. Quatro, agora.”', '“Todo mundo mente. Eu cobro para não mentir.”', '“Você me lembra alguém. Isso não é bom.”', '“Primeiro senta. Depois a gente briga.”', '“Eu só cuido da porta.”', '“Pode confiar. Quer dizer, pode tentar.”', '“Já foi pior. Já foi muito melhor também.”', '“Isso custa caro, e não é em dinheiro.”', '“Não olha agora.”', '“A resposta é não. Qual era a pergunta?”'] },
  quer: { base: ['Uma carona para bem longe, ainda hoje.', 'Que alguém leia uma carta em voz alta.', 'Pagar uma dívida antes do amanhecer.', 'Um pedido de desculpas que nunca veio.', 'Companhia até em casa, só isso.', 'Recuperar um objeto que vendeu num dia ruim.', 'Provar que não teve culpa.', 'Que parem de fazer perguntas.', 'Entrar num lugar onde não tem permissão.', 'Um nome. Só um nome.', 'Trabalho, qualquer um, sem perguntas.', 'Mandar um recado sem que saibam de quem é.', 'Descobrir quem anda deixando presentes na porta.', 'Um lugar seguro para dormir esta noite.', 'Que alguém finja ser da família por uma hora.', 'Ver uma pessoa pela última vez.', 'Saber o que {alguem} anda dizendo.', 'Ajuda para chegar perto de {alguem}.', 'Voltar a {lugar} sem que ninguém perceba.', 'Que {pj} cumpra uma promessa antiga.', 'Entregar uma coisa em {lugar}.', 'Avisar {pj} de alguma coisa, longe dos outros.'] },
  segredo: { base: ['Viu tudo e tem vergonha de ter fugido.', 'Usa um nome que não é seu.', 'Alguém vem no seu rastro há dias.', 'Recebe para contar quem entra e quem sai.', 'Não mora aqui. Ninguém nunca perguntou.', 'Escondeu uma coisa e esqueceu onde.', 'Já morreu uma vez, segundo os registros.', 'Escreve as cartas anônimas de que todos falam.', 'Deve um favor à pessoa errada.', 'Perdoou alguém que não merecia.', 'Está de luto e não contou.', 'Sabe abrir a porta que todos dizem emperrada.', 'Trocou duas encomendas de propósito.', 'Tem a metade que faltava.', 'Guarda algo que {alguem} deixou cair.', 'Conhece {alguem} por outro nome.', 'Recebe dinheiro de {alguem}.', 'Mentiu sobre a noite em {lugar}.', 'Sabe quem esteve em {lugar} antes de todos.', 'Reconheceu {pj} e preferiu não dizer.', 'Tem uma foto ou um retrato antigo de {pj}.', 'Levou para {lugar} o que todos procuram.'] },
  aparencia: { base: ['Não tem um grão de poeira, mesmo no lugar onde apareceu.', 'Tem um nome marcado, raspado pela metade.', 'Cheira a fumaça, por mais que se limpe.', 'Alguém já consertou muitas vezes, com carinho.', 'Pesa mais do que deveria.', 'Ainda guarda calor de mão.', 'Falta um pedaço, e o corte é limpo.', 'Está bem embrulhado, como um presente.', 'Tem uma data que ainda não chegou.', 'É bonito de longe e estranho de perto.', 'Alguém riscou sete traços na parte de baixo.', 'Parece novo, mas o modelo é antigo.', 'Faz um barulhinho quando se mexe.', 'Tem manchas que ninguém quer explicar.', 'É menor do que contavam.', 'Veio com um bilhete em branco.'] },
  origem: { base: ['Ninguém sabe de quem era.', 'Veio de longe, dentro de outra coisa.', 'Alguém ganhou numa aposta.', 'Passou por muitas mãos em pouco tempo.', 'Foi um presente que nunca chegou.', 'Ficou anos num depósito, sem etiqueta.', 'Foi trocado por outro, quase igual.', 'Estava no bolso de quem não devia ter.', 'Era de alguém que sumiu.', 'Foi feito por encomenda, e a encomenda foi cancelada.', 'Era de {alguem}.', '{alguem} reconhece e finge que não.', '{alguem} procura por isso há dias.', 'Saiu de {lugar} sem ninguém notar.', 'Só existe outro igual, em {lugar}.', 'Alguém deixou para {pj}, com nome e tudo.'] }
}
export const TIPOS = ['Arma', 'Adorno', 'Documento', 'Bugiganga', 'Ferramenta', 'Comida e remédio'] as const
export type Tipo = (typeof TIPOS)[number]
const ITENS: Record<Tipo, Porta> = {
  Arma: { base: ['Faca de cabo remendado', 'Bengala com ponta de ferro', 'Bastão com marcas de dente', 'Lâmina fina escondida num cinto'], fantasia: ['Arpão curto de cabo novo', 'Funda trançada com cabelo', 'Machadinha de cozinha', 'Flecha de ponta preta'], atual: ['Canivete com iniciais', 'Spray de defesa vencido', 'Taco com fita no punho', 'Revólver sem numeração'], futuro: ['Pistola de pulso sem trava', 'Faca de cerâmica de estação', 'Bastão elétrico remendado', 'Carga magnética do tamanho de uma moeda'] },
  Adorno: { base: ['Anel apertado demais', 'Broche em forma de mariposa', 'Medalha com o rosto riscado', 'Brinco sem par', 'Pulseira com um nome por dentro'], fantasia: ['Fecho de capa em forma de nó', 'Colar de contas de osso', 'Coroa pequena, de criança'], atual: ['Relógio parado às 3h07', 'Óculos com uma lente trocada', 'Crachá de uma empresa que fechou'], futuro: ['Insígnia de uma frota extinta', 'Lente que muda a cor dos olhos', 'Anel de identidade com dois donos'] },
  Documento: { base: ['Carta sem o último parágrafo', 'Mapa desenhado por criança', 'Caderno com páginas coladas', 'Lista de nomes, metade riscada', 'Recibo de uma coisa que não existe'], fantasia: ['Contrato com lacre partido', 'Salvo-conduto no nome de outra pessoa', 'Partitura com notas a mais'], atual: ['Passagem de ônibus para amanhã', 'Pen drive com uma foto só', 'Laudo com a data trocada'], futuro: ['Cartão de dados pela metade', 'Registro de bordo sem o último dia', 'Licença de pouso falsificada'] },
  Bugiganga: { base: ['Caixinha de música muda', 'Chave que não abre nada', 'Boneco de pano com botão no peito', 'Vidro azul do tamanho da mão', 'Dado com um lado liso'], fantasia: ['Lanterna de vidro escuro', 'Sino pequeno sem badalo', 'Moeda de um reino que não existe'], atual: ['Celular antigo que ainda recebe mensagens', 'Fita cassete sem nome', 'Controle de um portão desconhecido'], futuro: ['Robô de brinquedo que aprendeu a esperar', 'Esfera que projeta um céu errado', 'Núcleo de memória morno'] },
  Ferramenta: { base: ['Martelo leve demais', 'Corda com nós marcados', 'Tesoura que só corta para a esquerda', 'Lupa com o aro torto'], fantasia: ['Pena que não gasta a ponta', 'Compasso de navegação sem agulha', 'Jogo de gazuas num estojo bordado'], atual: ['Lanterna com pilha dentro há anos', 'Rádio que só pega uma estação', 'Chave de fenda com um mapa no cabo'], futuro: ['Leitor que traduz errado de propósito', 'Selante para casco, quase vazio', 'Drone do tamanho de um besouro'] },
  'Comida e remédio': { base: ['Pão embrulhado em pano bordado', 'Frasco de xarope amargo', 'Saquinho de sal cinzento', 'Bala de mel numa lata velha', 'Chá que ninguém sabe o nome'], fantasia: ['Raiz que muda de cor', 'Vinho sem rótulo, com três marcas na rolha'], atual: ['Cartela sem um comprimido', 'Marmita com nome de outra pessoa'], futuro: ['Ração de emergência com data futura', 'Ampola com selo de quarentena'] }
}
export const NIVEIS = ['Comum', 'Curioso', 'Extraordinário'] as const
export type Nivel = (typeof NIVEIS)[number]
const EFEITOS: Record<Nivel, string[]> = {
  Comum: ['Vale uma refeição e uma boa história.', 'Serve para o que parece servir, e serve bem.', 'Alguém pagaria o dobro só para ter de volta.', 'Abre conversa com a pessoa certa.', 'Não vale nada, mas todo mundo pergunta.', 'Quebra no terceiro uso.', 'Prova que alguém esteve onde disse que não esteve.', 'É útil uma vez, na hora certa.'],
  Curioso: ['Esfria quando alguém mente por perto.', 'Aponta sempre para o mesmo lado, que não é o norte.', 'Faz os animais ficarem quietos.', 'De manhã, está sempre em outro lugar.', 'Deixa marcas que somem em um minuto.', 'Só algumas pessoas conseguem ver a cor certa.', 'Quem dorme perto sonha com o mesmo corredor.', 'Fica mais pesado perto de quem é dono.'],
  Extraordinário: ['Guarda a última frase dita por perto e repete quando pedem.', 'Quem segura passa sem ser notado enquanto ficar em silêncio.', 'Mostra, por um instante, onde o antigo dono está.', 'Abre uma porta por dia, qualquer uma.', 'Acende uma luz que só quem carrega vê.', 'Desfaz o último minuto, uma única vez.', 'Faz alguém esquecer que viu você.', 'Responde uma pergunta com sim ou não, e cobra depois.']
}

export interface Pessoa { nome: string; quem: string; jeito: string; fala: string; quer: string; segredo: string }
export interface Coisa { nome: string; aparencia: string; efeito: string; origem: string }
export interface Pedido { ambiente?: Ambiente; liga: boolean; tipo?: Tipo; nivel: Nivel }
export interface Nomes { alguem: string[]; lugar: string[]; pj: string[] }
export const nomesDo = (ents: Entity[]): Nomes => ({ alguem: ents.filter((e) => e.kind === 'personagem' && !e.pj).map((e) => e.name), lugar: ents.filter((e) => e.kind === 'lugar').map((e) => e.name), pj: ents.filter((e) => e.kind === 'personagem' && e.pj).map((e) => e.name) })

const um = <T,>(l: T[], r: Sorte): T => l[Math.min(l.length - 1, Math.floor(r() * l.length))]
const doMundo = (t: string) => /\{(alguem|lugar|pj)\}/.test(t)
/** As frases que valem agora: a base, o ambiente e as que a pessoa escreveu */
export function opcoesDe(k: Lista, p: Pedido, w: Pick<World, 'improviso'>, n: Nomes): string[] {
  const minhas = (w.improviso?.listas?.[k] ?? []).filter((t) => t.trim())
  const de = (x: Porta) => [...x.base, ...(p.ambiente ? x[p.ambiente] ?? [] : [])]
  const prontas = minhas.length && w.improviso?.so?.includes(k) ? [] : k === 'item' ? (p.tipo ? [p.tipo] : TIPOS).flatMap((t) => de(ITENS[t])) : k === 'efeito' ? EFEITOS[p.nivel] : de(FRASES[k])
  return [...prontas, ...minhas].filter((t) => (['alguem', 'lugar', 'pj'] as const).every((x) => !t.includes(`{${x}}`) || (p.liga && n[x].length)))
}
/** Sorteia sem repetir: uma frase só volta quando as outras já saíram. `ditas` lembra o que saiu. */
export function frase(k: Lista, p: Pedido, w: Pick<World, 'improviso'>, n: Nomes, ditas: Set<string>, r: Sorte = Math.random): string {
  const todas = opcoesDe(k, p, w, n)
  if (!todas.length) return ''
  let l = todas.filter((t) => !ditas.has(t))
  if (!l.length) { for (const t of todas) ditas.delete(t); l = todas }
  // Com a história ligada, metade das vezes a frase fala de alguém ou de algum lugar do mundo
  const ligadas = l.filter(doMundo)
  const t = um(ligadas.length && r() < 0.5 ? ligadas : l, r)
  ditas.add(t)
  return t.replace(/\{(alguem|lugar|pj)\}/g, (_, x: keyof Nomes) => um(n[x], r)).replace(/^\p{Ll}/u, (c) => c.toUpperCase())
}
/** O som que combina com o ambiente, quando o mundo ainda não tem nomes para imitar */
export const somDe = (a: Ambiente | undefined, imita: boolean) => (imita ? 'mundo' : a === 'atual' ? 'hoje' : a === 'futuro' ? 'futuro' : a === 'fantasia' ? 'suave' : 'comum')
/** Um nome que ainda não existe no mundo nem saiu nesta conversa. Às vezes vem com sobrenome no mesmo som. */
export function nomeNovo(som: string, ents: Entity[], ditos: Set<string>, r: Sorte = Math.random): string {
  const seed = ents.filter((e) => e.kind === 'personagem').map((e) => e.name)
  const fora = new Set([...seed.flatMap((x) => [x, ...x.split(/\s+/)]).map(fold), ...ditos])
  const novo = () => {
    for (let i = 0; i < 40; i++) {
      const x = (som === 'mundo' ? parecidos(seed, 1, r)[0] : undefined) ?? nomes(som === 'mundo' ? 'comum' : som, 1, r)[0]
      if (x && (!fora.has(fold(x)) || i === 39)) { ditos.add(fold(x)); fora.add(fold(x)); return x }
    }
    return ''
  }
  const a = novo()
  if (a.includes(' ') || r() < 0.45) return a
  let b = novo()
  // Nome e sobrenome que começam igual soam como engano
  for (let i = 0; i < 6 && fold(b).slice(0, 2) === fold(a).slice(0, 2); i++) b = novo()
  return `${a} ${b}`
}
export const CAMPOS_PESSOA = ['quem', 'jeito', 'fala', 'quer', 'segredo'] as const
export const CAMPOS_COISA = ['aparencia', 'efeito', 'origem'] as const
