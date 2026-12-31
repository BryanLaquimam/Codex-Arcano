# Página técnica

[← Voltar](../README.md)

TypeScript, Electron, React e CSS puro. Não há banco de dados: cada mundo é uma pasta de arquivos. Também não há servidor, a não ser a [conexão com o Foundry](#conexão-com-o-foundry), que é opcional e só atende este computador.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm install` | Instala as dependências |
| `npm run dev` | Abre o aplicativo com recarga automática |
| `npm test` | Roda os testes |
| `npm run typecheck` | Confere os tipos |
| `npm run dist` | Gera o instalador do Windows em `dist/` |
| `npm run dist:linux` | Gera o AppImage em `dist/` (precisa rodar num Linux) |

Precisa do Node.js 22.12 ou mais novo. Na primeira vez, `npm run dev` baixa o Electron.

O modo de desenvolvimento usa a pasta `Codex Arcano (dev)`, também em `Documentos`, para não mexer nos mundos de verdade. A variável `CODEX_MUNDOS` troca a pasta.

## Estrutura

```
src/
  shared/modelo.ts      o que é um mundo e um item; leitura e escrita do formato
  shared/validar.ts     confere todo pedido que vem da tela
  main/index.ts         janela, canais internos e travas de segurança
  main/biblioteca.ts    grava e lê os mundos no disco
  shared/tempo.ts       datas do calendário inventado, ameaças e pistas
  shared/compendio.ts   fichas, categorias e busca
  shared/estante.ts     como as fichas viram livros: agrupamento, famílias e filtros
  shared/montagem.ts    a mesa de montagem: sobras, gaveta, tempo e o que está em aberto
  shared/mesa.ts        a mesa do mestre: relações, espaço de cada jogador e fechar a sessão
  shared/improviso.ts   as listas e o sorteio de pessoas e itens improvisados
  shared/segredos.ts    o que a mesa não sabe: maços por tipo, envelopes por dono e filtros
  shared/albuns.ts      sugestão de álbuns para os personagens, pelas ligações
  shared/itens.ts       itens do mundo: dono, caminho e o que pode ir para o Foundry
  shared/foundry.ts     monta o arquivo que o módulo do Foundry lê
  shared/cena.ts        o mapa preparado: grade, paredes, luzes, pastas e o que vai no arquivo
  shared/sugerir.ts     palpite de paredes e luzes a partir da pintura
  shared/planta.ts      lê o arquivo de planta e o encaixa na imagem
  main/mapas.ts         grava o ZIP com as cenas e as imagens
  main/conexao.ts       a conexão opcional com o Foundry deste computador
  shared/jogadores.ts   a cópia do mundo sem segredos
  main/acervo.ts        grava e lê o compêndio
  main/pacote.ts        o mundo em um arquivo (zip.ts faz o ZIP)
  shared/pasta.ts       palpites e conversão dos textos de uma pasta qualquer
  main/pasta.ts         lê a pasta escolhida e copia o que foi conferido
  shared/comum.ts       o mundo em textos comuns (main/comum.ts grava a pasta)
  main/atualizar.ts     procura, baixa e confere a versão nova
  main/cofre.ts         chaves de API (ainda sem uso)
  preload/index.ts      a única ponte entre a tela e o sistema
  preload/jogadores.ts  a da tela dos jogadores, que só recebe
  renderer/src/
    estado.tsx          mundo aberto, gravação automática, navegação
    telas/              uma tela por arquivo
    pecas/              partes usadas em várias telas
    temas/              um CSS por tema
foundry/                o módulo do Foundry, em JavaScript puro
build/                  logo e ícones (logo-pequeno.svg é o desenho até 48 px)
tests/
  fumaca.mjs            abre o programa pronto, confere se ele grava e se todas as telas aparecem
.github/workflows/      testa e gera as versões no GitHub
```

## Como os mundos são guardados

```
Codex Arcano/
  vale-das-lanternas/
    mundo.json
    personagem/dona-candida.md
    sessao/a-primeira-noite.md
    imagens/candida.webp
    .historico/
```

Cada item é um `.md` com cabeçalho YAML e texto livre embaixo:

```yaml
---
id: dona-candida
kind: personagem
name: Dona Cândida
subtitle: Dona da Taverna do Pavio
tags: [Vila]
fields:
  - label: Quer
    value: Manter a vila junta até o fim do inverno.
facts:
  - text: Guarda a chave do Farol de Dentro.
    who: [iris]
links:
  - to: capitao-roque
    why: Devem um favor um ao outro
    who: mesa
updated: 1798577111402
---

Anotações livres.
```

- `who` é `mesa` (todos sabem) ou uma lista de personagens dos jogadores. Lista vazia quer dizer que só o mestre sabe.
- `com`, num item, é o `id` de quem está com ele, ou `*` para o grupo todo. Sem o campo, ou com um `id` que não existe mais, está sem dono. `caminho` são os passos, do mais antigo ao mais novo: `com`, `quando` (texto livre) e `nome`, usado quando a página do dono foi excluída (`semDono`).
- `fotos`, num item com mais de uma foto, são todas elas, na ordem em que entraram: `image` e `nome`, curto e opcional. `image`, na entidade, continua dizendo qual é a atual, e é só ela que listas, capas, modo mesa e Foundry leem. Leia com `fotosDe` e mude com `juntarFoto`, `trocarFoto`, `nomearFoto`, `tirarFoto` e `comFotos` (`shared/modelo.ts`): com uma foto só, sem nome, o campo não existe. `fotos` não vai na versão dos jogadores, porque as próximas fases são segredo. A pasta comum leva as outras como `Nome (Aço).png`, e **Trazer uma pasta** as junta de novo pelas imagens que o texto do item mostra (`propor`, `lugarDaFoto`). A tela é `pecas/Fotos.tsx`, com classes `ft-`.
- `pasta`, nas seções de `COM_PASTA` (mapas, notas, músicas, personagens, itens, lugares e facções), é o nome da pasta; na trilha, do clima; nos personagens, do álbum. Sem o campo, vale a primeira etiqueta (fora dos mapas e das notas, a primeira que não é de sessão, ver `eSessao`); vazio quer dizer sem pasta. As pastas não são guardadas em lugar nenhum: `pastasDe`, em `shared/modelo.ts`, monta a lista a partir dos itens.
- `telas/Pastas.tsx` serve às sete seções. As palavras de cada uma ficam em `FALAS` (`pecas/Organizar.tsx`), as capas em `pecas/Capas.tsx` e as animações em `pecas/voar.ts`, que mexe só no que está à vista, com `translate`, `scale`, `transform` e `opacity`. A escolha entre pastas e lista fica no `localStorage` (`ver-em-lista-` e o nome da seção).
- As capas escolhidas ficam em `capas`, no `mundo.json`: `de` (a seção), `pasta` (o nome sem acento nem maiúscula) e `image`. Sem uma ali, a capa sai das imagens de dentro. Use `capaDe`, `porCapa` e `levarCapa` (`shared/modelo.ts`). `pecas/TrocarCapa.tsx` só copia a imagem do computador ao salvar. `capas` não vai na versão dos jogadores, porque uma imagem escolhida pode entregar um segredo.
- O cadeado das pastas de notas fica em `locks`, no `mundo.json`: uma lista com os nomes sem acento nem maiúscula. É só discrição, nada é cifrado. A pasta aberta agora fica só na memória (`livre`, em `estado.tsx`) e tranca quando a rota sai dela. Toda lista nova que mostre notas deve passar por `useTrancadas` (`pecas/pecas.tsx`), que esconde as trancadas e devolve o aviso. `locks` não vai na versão dos jogadores.
- As ligações usam o `id`, então mudar o nome não quebra nada.
- Item novo é um rascunho (`start`, em `estado.tsx`): fica só na memória até a pessoa salvar. Quem troca de tela, sai do mundo ou fecha a janela passa por `mayLeave`, que pergunta antes. `create` grava na hora e serve para importações.
- As gravações entram numa fila. Cada arquivo é escrito ao lado e trocado no fim, para nunca ficar pela metade.
- Um arquivo que o aplicativo não entende gera um aviso e nunca é apagado.

## Compêndio

Fica em `<mundo>/compendio/`: `compendio.json` (categorias, livros e créditos), um `.json` por categoria e `livros/` com cada PDF e o texto dele.

- `shared/importar.ts` converte 5etools e Open5e em fichas. O original fica em `raw`, só no disco, e a tela recebe apenas `hasRaw`.
- Cópias do 5etools com mudanças (`_copy` com `_mod`) ficam de fora e são contadas, porque montar pela metade seria infiel ao livro.
- `shared/livro.ts` junta o texto do PDF em linhas com tamanho e letra. `parecidas` usa a linha do título de um exemplo para achar as outras.
- O PDF é desenhado pelo `pdfjs-dist`. As tabelas de letras vão para `out/renderer/pdf` na montagem e chegam pelo canal `pdf:dado`. O WebAssembly fica desligado por causa da CSP.
- A tela só lê o compêndio quando alguém abre uma página que precisa dele.

### A estante

`shared/estante.ts` decide os livros e não conhece nenhum sistema de regras; `telas/Compendio.tsx` junta as partes e `pecas/Estante.tsx` desenha. Nada disso é gravado nas fichas.

- **Campo:** `eixos` aceita os campos da categoria com 2 a 40 respostas diferentes, respondidos por pelo menos metade das fichas. `eixoInicial` pega o primeiro que dá de 3 a 20 livros com 4 fichas ou mais em média. Sem campo bom, ou com menos de 12 fichas (`POUCAS`), a categoria abre direto.
- **Famílias:** em `Weapon, martial Longsword`, o que vem antes da vírgula é a família. Se as partes de trás também aparecem na frente, como em `Cleric, Druid`, é uma lista e fica inteira. O que está entre parênteses sai.
- **Nomes em português:** as tabelas do começo do arquivo traduzem palavras comuns do material público, só na tela, e juntam as que são a mesma coisa, como `Light armor` e `Shield`. Palavra desconhecida aparece como foi escrita.
- **Lugar:** o campo `pasta` da rota guarda categoria, campo e grupo (`escreverOnde` e `lerOnde`), por isso Voltar funciona sem nada especial. `lugares`, em `acervo.tsx`, lembra a busca, os filtros, a rolagem e a ficha clicada de cada lugar, até trocar de mundo.
- **Rolagem:** as linhas usam `content-visibility`, então as de fora da tela têm altura estimada. Ao voltar, a tela acerta a posição por alguns quadros.
- **Preferências:** `compendio-modo` e `compendio-agrupar` ficam no `localStorage`, neste computador.
- **Visual:** `pecas/estante.css` tem tudo, com as cores dos quatro temas no fim. As animações usam só `translate`, `scale`, `transform` e `opacity`.

## Tela dos jogadores

É outra janela (`jogadores.html`), com um preload próprio que só recebe. Ela não alcança os canais do mundo. `vMostra` monta de novo cada pedido, campo por campo, então nada além do que é mostrado chega lá.

## Tempo, pistas e cartas

O calendário, os acontecimentos, as ameaças, os mistérios, as cartas e as posições do quadro de relações ficam em `mundo.json`. As contas de datas estão em `shared/tempo.ts` e usam um número corrido de dias, que vale também para anos negativos.

**Imprimir uma carta** (`pecas/Imprimir.tsx`): o papel é desenhado fora da tela, em `.imprimir`, e o CSS de impressão esconde todo o resto. `papel:pdf` transforma isso em PDF e a prévia mostra esse PDF com o pdf.js, então ela é o resultado, e não uma imitação. **Salvar em PDF** grava o mesmo arquivo, que fica guardado no processo principal. A página tem margem zero e o respiro fica no `.imprimir`: numa margem de verdade, o Electron pinta a cor de fundo da janela, que é escura. Os tamanhos de papel ficam em `shared/folha.ts`.

## Envelopes de segredos

`telas/Segredos.tsx` mostra os fatos com `who` diferente de `mesa`. Nada novo é gravado: os maços e envelopes saem de `shared/segredos.ts`, pelos tipos de página de `SECTIONS`.

- **Lugar:** o campo `pasta` da rota guarda `segredos`, `segredos/tipo` ou `segredos/tipo/id` (`escreverAonde` e `lerAonde`). Vazio é a aba dos mistérios.
- **Tamanhos:** abaixo de `POUCOS` tudo fica aberto. Com um tipo só, os maços são pulados. A tela desenha 100 por vez.
- **Desfazer** confere se o texto do fato naquela posição ainda é o mesmo antes de devolver quem sabia.
- O tamanho da letra (`pecas/Letra.tsx`) é o zoom da janela principal, pelo canal `janela:letra`. Os `@media` respondem a ele, e a altura dos botões do sistema acompanha `--faixa`.
- As animações usam `voar`, de `pecas/voar.ts`.

## Mesa de montagem

`telas/Montagem.tsx` desenha a sessão em cartões, e as contas ficam em `shared/montagem.ts`, sem tela nem disco.

- **Cenas:** além do que já tinham, guardam `map` (id do mapa), `papers` (ids das cartas), `uses` (pistas, ameaças e segredos, com o texto de quando entraram), `from` (a sessão de onde veio) e `moved` (para onde foi: o id da sessão, ou `*` para a gaveta). Objetivos também têm `moved`. Todos são opcionais, então sessões antigas abrem iguais.
- **Gaveta:** a lista `drawer`, no `mundo.json`. As cenas dela usam ids `gN`, e as das sessões, `cN`.
- **Sobras:** `sobrasDe` olha a sessão de número anterior, se ela já começou a ser jogada. Quem tem `done` ou `moved` não entra, e o modo mesa e a soma dos minutos pulam o que tem `moved`.
- **Arrastar:** `pecas/arrastar.ts` move uma cópia do cartão com `translate`, e a lista só é gravada ao soltar. No toque fica desligado, e as setas e os botões fazem o mesmo.
- **Desfazer:** vale enquanto as cenas forem as mesmas que a mudança deixou. Se a pessoa editar algo depois, o aviso some.
- **Ao excluir** uma página, carta, pista ou ameaça, ela sai também das cenas e da gaveta (`emCada`, `semItem`, `semCarta`, `semUso`).
- **Anteriormente:** `trechos`, em `shared/mostrar.ts`, separa o "Como foi" em partes. Aviso no topo, código e tabela começam desmarcados.

## Mesa do mestre

`telas/Mesa.tsx` é o modo mesa. As contas ficam em `shared/mesa.ts`, e o improviso, em `shared/improviso.ts`. Todos os campos são opcionais.

- **No personagem:** `trato` (`grupo` e `pj`, de 0 a 4, o lugar em `TRATOS`), `hooks` (ganchos do personagem de jogador: `text`, `com`, `done`) e `improv` (a sessão em que foi improvisado, até ela ser fechada).
- **Na sessão:** `luz` (momentos por personagem), `resumo` (texto para os jogadores) e, em cada item de `log`, `tipo`, `pj`, `de`, `era` e `item` (a página do item, quando ele tem uma). Uma relação que muda várias vezes ocupa uma linha só, com o começo e o fim. Os itens que só existem em anotação são lidos do `log` das sessões (`itensDe`), sem cópia na página do personagem.
- **Na cena:** `later` é "Fica para a próxima". A cena continua por fazer e entra nas sobras.
- **Fechar:** `fechar` usa o mesmo `trazer` da mesa de montagem. O "Anteriormente..." que já existe nunca é trocado.
- **Desfazer:** guarda só os campos mudados e some se eles mudarem de novo ou depois de 9 segundos.
- **Improviso:** cada lista tem uma base sem época e, nas que precisam, frases por ambiente. Não use nada de um sistema só. `{alguem}`, `{lugar}` e `{pj}` viram nomes do mundo, e a frase fica de fora quando não há nome para pôr. As frases da pessoa ficam em `improviso`, no `mundo.json`.
- **Jogadores:** nada disso entra na versão sem segredos.

## Álbuns de personagens

A tela é a de `telas/Pastas.tsx`, com a capa, a fila dos jogadores e a conferência em `pecas/Albuns.tsx`. `pastasDe` deixa de fora quem é de um jogador.

- **Sugestão:** `sugerirAlbuns`, em `shared/albuns.ts`, olha as ligações com lugares e facções dos dois lados. Só entra quem não tem álbum: `pasta` vazia quer dizer que a pessoa quis assim. Laços `inimigo` e `segredo` tiram aquele par, para um segredo não virar nome de capa.
- **Quando aparece:** sem nenhum álbum, a tela de álbuns só abre a partir de `POUCOS` personagens e com algo a sugerir. **Agora não** guarda no `localStorage` quantos eram (`albuns-agora-nao-<mundo>`).
- **Desfazer** tira o campo `pasta` só de quem ainda está onde a sugestão pôs.

## Menu lateral

`pecas/Menu.tsx` esconde e mostra o menu. A classe `semmenu`, no `.app`, muda a grade uma vez só, e o movimento é `translate` no menu e na tela. A escolha fica no `localStorage` (`menu-oculto`).

## Voltar pelo mouse

`pecas/voltar.ts` escuta o botão 3 do mouse. Com um `dialog` aberto ele dispara `cancel`, o mesmo caminho do Esc; sem janela, chama `back`, de `estado.tsx`. Os botões laterais são barrados antes de chegar às telas, para não desenharem no mapa nem arrastarem o quadro.

## O mundo em um arquivo

`main/pacote.ts` cria um ZIP com `codex.json` (formato e versão), `mundo.json`, os `.md`, as imagens e o compêndio. Na volta, cada nome precisa bater com uma lista fechada, cada conteúdo passa pelo `validar.ts` e a soma de verificação é conferida. Tudo é montado numa pasta à parte e só vira mundo no fim, com identificador novo.

`shared/jogadores.ts` monta a versão sem segredos copiando só campos permitidos. Um campo novo no modelo fica de fora até alguém incluir ali.

## Uma pasta qualquer

`main/pasta.ts` lê a pasta e guarda os caminhos do lado do sistema. A tela recebe uma lista e devolve só números, nomes e seções, então não consegue pedir um arquivo de fora dela. Atalhos para outras pastas não são seguidos, e a pasta dos próprios mundos é recusada. O limite é de 30 mil arquivos (`MAX_ARQUIVOS`), e a mesma conta vale para a lista que volta da tela.

O andamento vai para a tela pelo canal `pasta:andamento`, no máximo dez vezes por segundo em cada fase. `pasta:parar` levanta uma marca que é conferida a cada arquivo, e parar segue o mesmo caminho de um erro: desfaz tudo. Os nomes livres saem de `nomeador`, em memória, porque perguntar ao disco nome por nome fica lento quando há milhares de `image.png`. Uma página que o `validar.ts` recusa fica de fora sozinha.

`shared/pasta.ts` não toca no disco: `propor` dá os palpites, inclusive a pasta de origem, e `montar` converte os textos e as ligações. `resumo` monta o texto para pedir ajuda, e nada nele pode vir de um nome: extensão desconhecida vira "outro" e o erro perde o que está entre aspas e os caminhos. Para reconhecer outro nome de pasta, acrescente em `PALAVRAS`.

A cópia nunca escreve por cima. Um mundo novo só ganha o `mundo.json` no fim. Se algo falhar no meio, sai apenas o que esta importação criou.

`shared/comum.ts` faz o caminho contrário. Ele serve para ler em outro programa, e não guarda tudo o que o `.codex` guarda, como a posição dos marcadores.

## Foundry

O módulo em `foundry/` importa um arquivo salvo pelo aplicativo ou busca os mesmos dados pela conexão local.

- **Calendário:** `foundry/tempo.mjs` repete as contas de `shared/tempo.ts`, e um teste confere que dão o mesmo resultado. A classe estende a `CalendarData` do Foundry (ou a do dnd5e) para aceitar anos negativos. No dnd5e, `vestirBarra` põe o tema do mundo na barra de data do sistema (`CalendarHUD`), e o gancho `dnd5e.prepareCalendarButtons` faz o botão dela abrir a nossa janela.
- **Clima:** as contas, os textos e os ícones ficam só em `foundry/clima.mjs`, e `shared/clima.ts` usa o mesmo arquivo, então o mesmo dia dá o mesmo clima nos dois. O mundo guarda uma semente e os dias que a pessoa trocou (`calendar.weather`), nunca o ano inteiro. A animação usa o campo `weather` da cena; a marca `codex-arcano.clima` guarda o que havia antes. A versão dos jogadores (`shared/jogadores.ts`) sai sem o clima. No Foundry a janela esconde os dias futuros dos jogadores, mas a semente fica nos ajustes do mundo e alguém com conhecimento técnico consegue ler.
- **Fichas:** `shared/foundry.ts` lê o texto, frase por frase, em inglês ou português. Cada ataque ou teste abre uma ação e o dano seguinte é dela. Os campos seguem o dnd5e 6.1. Uma arma de criatura só usa o atributo quando a conta fecha com o texto. Senão, valem os números escritos.
- **Itens do mundo:** `itemParaFoundry`, em `shared/itens.ts`, transforma a página numa ficha e usa o mesmo caminho. `oQueVai` é a única lista do que pode sair: campo novo criado pela pessoa não vai, a não ser que esteja em `REGRAS`. O identificador leva um `*`, que o compêndio não aceita, para nunca coincidir com uma ficha. A marca `aba` faz `foundry/aba.mjs` criar o documento no próprio mundo do Foundry, e não num compêndio. A pasta é reencontrada por `flags.codex-arcano.mundo`.
- **Fotos dos itens:** vão em `foto`, ao lado de `dados`, porque o Foundry não aceita imagem embutida em `img`. No arquivo ela vai reduzida a 512 px, em base64 (`pecas/fotoFoundry.ts`). Pela conexão vai só o nome. `foundry/fotos.mjs` envia para `worlds/<mundo>/codex-arcano/<id>/itens`. Se a foto falhar, o item entra sem ela.
- **Identificadores:** saem do nome do mundo e da ficha, então importar de novo encontra as mesmas.

- **Mapas:** vão num `.zip` com `mapas.json` e as imagens. `foundry/cenas.mjs` lê o ZIP no navegador, confere cada campo, envia as imagens para `worlds/<mundo>/codex-arcano/` e cria pastas e cenas.

O módulo não usa Midi-QOL nem Plutonium.

### Mapas preparados

Ficam no campo `cena` do mapa, em pixels da imagem original. O que veio da sugestão tem `palpite: true` até a pessoa aceitar, e não é exportado. A `cena` nunca entra na versão dos jogadores.

- **Escala:** o Foundry quer quadrado de tamanho inteiro. A cena cresce até ele ter pelo menos 100 px, e paredes e luzes acompanham.
- **Grade fora do canto:** usa `shiftX` e `shiftY`, com a menor folga possível em volta. As grades hexagonais são as "even" do Foundry, que começam com um hexágono inteiro no canto.
- **Andares, escadas, passagens, avisos e telhados** usam níveis, regiões e tiles do próprio Foundry 14.
- **Porta que abre ao pisar:** é um script fixo numa região. Do arquivo entram só identificadores conferidos.
- **Pastas:** cada uma leva em `flags.codex-arcano.caminho` o caminho sem acento nem maiúscula, e é por ele que o módulo a reencontra. A cena guarda a pasta em que nasceu: só muda de lugar se ainda estiver nela.
- **Reimportar:** tudo que o módulo cria leva a marca `flags.codex-arcano`, e só isso é refeito.
- **Portas:** `feita`, `dupla` e `aberta` só valem em porta, e `extrasDaPorta` tira o que não combina. O desenho e o som de cada material ficam em `FEITAS`, em `foundry/cenas.mjs`, e já vêm com o Foundry. Sem `feita`, a porta vai sem desenho, para não cobrir a que está pintada.
- **Luzes:** `BRILHO`, no mesmo arquivo, diz quanto do alcance é luz forte e quanto a cor pesa. Tipo fora da lista usa metade e 0,4.
- **Versão do arquivo:** `mapas.json` só sai como versão 2 quando usa o tipo `pedra` ou algum dos campos de porta. Assim, um módulo antigo continua abrindo os outros mapas e, nesses, pede para atualizar.
- **Planta:** `lerPlanta` confere e limita tudo o que vem do arquivo, e guarda as medidas em quadrados. `abrirVao` corta a parede onde há porta ou janela. `lugarDa` dá o primeiro encaixe e `naImagem` passa para pixels. Enquanto está solta, a planta vive só na tela (`pecas/Planta.tsx`): nada é gravado até **Colocar no mapa**. Palavra nova entra em `PALAVRAS`. O formato está explicado no guia; se ele mudar, suba `versao`.
- **Sugestão:** separa o fundo escuro ligado às bordas, segue o contorno e simplifica. Luz é um ponto bem mais claro e colorido que a volta. Num mapa claro, devolve vazio.

### Conexão com o Foundry

`main/conexao.ts` é um servidor HTTP que só existe com a opção ligada. `foundry/conexao.mjs` é quem pede.

| Pedido | Resposta |
| --- | --- |
| `GET /ola` | Diz que é o Codex Arcano, e mais nada |
| `POST /parear` | Troca o código da tela por uma chave |
| `GET /mapas` | Os mapas preparados do mundo aberto |
| `GET /extras` | Calendário, fichas e itens do mundo, no mesmo formato do arquivo |
| `GET /imagem/<nome>` | Uma imagem da última lista de mapas ou de itens entregue |

- **Só neste computador:** escuta em `127.0.0.1`, na primeira livre entre as portas 30778, 30779 e 30780.
- **Origem e Host conferidos:** só responde a uma página aberta por `localhost` ou por um endereço da rede de casa. Um site de fora recebe 403, mesmo que aponte um nome para `127.0.0.1`.
- **Código:** seis números sorteados, cinco minutos, cinco tentativas, um uso.
- **Chave:** 256 bits, presa à origem que pareou. O aplicativo guarda só o SHA-256 dela, em `conexao.json`, na pasta de dados do programa. No Foundry ela fica no navegador de quem pareou (`scope: 'client'`), então os jogadores não a recebem.
- **Só leitura:** nenhum pedido grava no mundo. A tela responde qual mundo está aberto; sem mundo aberto, nada sai.

O módulo trata mapas, calendário e fichas como escolhas separadas. `foundry/fichas.mjs` desenha as linhas só do grupo aberto, até 300 por vez, para aguentar milhares de fichas.

## Proteções

O aplicativo não usa login. Sem a conexão com o Foundry, que vem desligada, nenhuma porta fica aberta. O risco do dia a dia é um conteúdo estranho, como uma imagem ou um texto colado, tentar sair da tela. As travas são estas:

- **Canais internos:** só a janela do próprio aplicativo pode fazer pedidos.
- **Conexão com o Foundry:** desligada até a pessoa ligar, presa a este computador e com código. Veja [acima](#conexão-com-o-foundry).
- **Validação:** `validar.ts` confere cada pedido antes de qualquer gravação e recusa caminhos fora do mundo.
- **Tela isolada:** `contextIsolation` e `sandbox` ligados, `nodeIntegration` desligado.
- **Sem internet na tela:** a CSP bloqueia pedidos externos e scripts embutidos. Só o `npm run dev` afrouxa isso, para a recarga automática.
- **Atualização:** só quando a pessoa clica. `atualizar.ts` tem o endereço fixo, lê o `versao.json` da última versão e confere tamanho e SHA-256 do que baixou. Como o instalador não tem assinatura digital, a confiança está na conta do GitHub que publica.
- **Navegação:** nenhuma janela nova, nenhuma permissão, e só links `https` abrem no navegador.
- **Imagens:** são reconhecidas pelo conteúdo, não pelo nome. SVG é recusado, porque pode conter código.
- **Exclusão:** passa pela Lixeira do sistema.

Os mundos não são criptografados. Quem tem acesso à conta do computador consegue ler os arquivos.

## Ligar uma API

Nenhuma API está ligada hoje. `cofre.ts` traz as duas peças para isso, com testes:

- **`Cofre`** guarda a chave cifrada. Ele recebe quem faz a cifra, que deve ser o `safeStorage` do Electron. A tela pode gravar ou apagar uma chave, mas não deve existir um canal que a devolva.
- **`ask`** faz o pedido. O endereço do serviço é fixo, só `https`, sem seguir redirecionamento, com limite de tempo e de tamanho.

Regras para quem for integrar:

1. Cada pessoa usa a própria chave. Nunca coloque uma no código.
2. O pedido sai de `main/`, nunca da tela.
3. Trate a resposta como não confiável e confira antes de gravar.
4. Veja se os termos do serviço permitem o uso.

O `.gitignore` já deixa de fora `.env`, chaves, o cofre e as pastas de mundos.

## Criar um tema

1. Copie um arquivo de `src/renderer/src/temas/`, por exemplo `arte.css`, com outro nome.
2. Troque o `[data-theme='arte']` pelo id novo.
3. Em `temas/index.ts`, importe o arquivo e acrescente uma linha em `THEMES`.

O fundo animado é opcional: `pecas/Vivo.tsx` desenha 30 pontos (`.vivo i`) e um extra (`.vivo b`), e o CSS do tema decide o que eles viram. Anime só `transform` e `opacity`, que não pesam. O `Vivo.tsx` adianta essas animações a 30 quadros por segundo: soltas, elas acompanham a tela (144, 170 Hz) e fazem a janela inteira ser redesenhada o tempo todo.

As listas de escolher são `<select>` comuns com `appearance: base-select`, então teclado, foco e posição continuam por conta do navegador. O visual vem das variáveis `--l-*`, em `base.css`: sem mudar nada, um tema novo já ganha listas com as cores dele. `--l-sinal` é o desenho ao lado do item escolhido. Para um campo de escrever com sugestões, use `pecas/Sugere.tsx`, que segue o mesmo estilo.

O nome, a capa, a cor e o tema do mundo mudam em `pecas/Mundo.tsx`. `EditarMundo` serve ao **Editar** da tela dos mundos e à **Aparência**, e `NomeDoMundo` é o nome do Início. Cada mudança vai para `saveWorldSoon`; a tela dos mundos só fecha a janela depois de gravar e reler a lista. Mudar o nome não muda o `id` nem a pasta.

A tela dos mundos (`telas/Mundos.tsx`) usa as mesmas classes, com `.lobby` no lugar do menu. Para um acabamento próprio nela, estilize `.porta` (a capa) e `.nome`.

A barra de cima (`pecas/Janela.tsx`) é desenhada pelo aplicativo, com as cores `--faixa-bg` e `--faixa-tx` do tema. Os botões de minimizar, maximizar e fechar são do sistema e recebem as mesmas cores, por isso elas precisam ser sólidas.

As letras (`--hf` nos títulos, `--bf` no texto) são livres, com licença OFL, e vão dentro do aplicativo. Para usar outra, instale o pacote `@fontsource/...`, acrescente em `temas/fontes.css` e junte a licença em `public/licencas-das-fontes.txt`.

O começo de `base.css` lista as cores e fontes que todo tema precisa definir. Só com elas o tema já funciona. O resto é acabamento. As pastas aceitam `--p-tras`, `--p-frente`, `--p-tx`, `--p-r` e `--p-b`; use cores sólidas. Os álbuns usam as três primeiras e `--p-fio`, a moldura do retrato, no fim de `pecas/albuns.css`. Os discos aceitam `--d-l` (claridade), `--d-c` (força da cor) e `--d-r` (cantos); a cor de cada capa sai do nome do clima. A estante do compêndio usa as cores `--e-*`, no fim de `pecas/estante.css`; sem um bloco próprio, o tema novo fica com as do Arte. Os envelopes dos segredos aceitam `--v-papel`, `--v-aba`, `--v-borda`, `--v-tx`, `--v-selo` e `--v-carta`.

## Ícones

`src/renderer/src/icones.ts` tem o pacote próprio, em 24 × 24. Cada ícone tem duas camadas, a área cheia e o traço, e o tema pinta as duas com as variáveis `--i-*`, explicadas no fim de `base.css`. Use `<Icone n="mapa" />`.

Emojis escritos nos textos viram ícones só na hora de mostrar (`doEmoji`). O arquivo da pessoa não muda, e o emoji original aparece ao parar o mouse em cima.

## Miniaturas

Nas listas, `Face` mostra uma cópia pequena da imagem (`mundo://<mundo>/<imagem>?mini`). `pecas/Foto.tsx` pede a cópia e, se ela não existe, faz uma por vez em `mini.worker.ts`, esperando a rolagem parar. Elas ficam em `miniaturas/`, na pasta de dados do aplicativo, fora dos mundos. Pode apagar: são refeitas. Para mostrar a imagem inteira, use `<Face full />`.

## Publicar uma versão

1. Aumente `version` no `package.json` e no `foundry/module.json`. Um teste confere se são iguais.
2. Envie a mudança para o GitHub.
3. Crie e envie uma etiqueta com o mesmo número: `git tag v0.3.0` e `git push origin v0.3.0`.

O GitHub testa, gera o instalador do Windows e o AppImage do Linux e publica os dois em **Releases**, junto com o módulo do Foundry (`module.json` e `codex-arcano-foundry.zip`). No Windows ele também instala, abre e desinstala o programa, para conferir se os mundos continuam lá.

Quem já tem o aplicativo recebe a versão pelo botão **Procurar atualização**. Ele lê o `versao.json`, que o GitHub cria junto, e procura estes nomes exatos: `Instalar-Codex-Arcano.exe` e `Codex-Arcano.AppImage`. A versão 0.2.0 ainda usa a API do GitHub, com os mesmos nomes. Se mudar um deles ou publicar sem o `versao.json`, os aplicativos antigos param de achar a atualização.

O instalador não é assinado, por isso o Windows mostra um aviso na primeira vez.
