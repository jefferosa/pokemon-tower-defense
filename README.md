# Pokémon Tower Defense

Jogo web de tower defense, para uso próprio.
Site: https://pkroyale.github.io/pokemon-tower-defense/

## Estrutura do projeto

```
index.html            Página (login, tela inicial, menu, batalha, modais) — só marcação
css/
  styles.css          Todos os estilos
js/
  config.js           Configuração pública (Supabase, chaves do autosave)
  data.js             Dados: tipos, espécies, heróis, inimigos, fases
  utils.js            Utilidades (caminho, DOM, imagens)
  state.js            Estado global (META), regras de nível, toast
  settings.js         Configurações do aparelho (⚙️): som, música/volume, vibração, efeitos
  music.js            Música de fundo gerada (WebAudio): loop do menu e loop de batalha
  sfx.js              Efeitos sonoros gerados (WebAudio): ataques por tipo, fusão, chefe, crítico, recompensas
  arenas.js           Arenas/troféus do PvP e desbloqueio de cartas por arena
  menu.js             Abas, campanha, coleção/deck, heróis
  talents.js          Talentos: fileiras 9/11/13 com escolha + talento único no Nv. 15, só lendários + alguns épicos
  hero-skills.js      Habilidades dos heróis: 4 investíveis + Segundo Vento, motor compartilhado jogador/bot/coop
  progression.js      Equipamentos, missões, Passe mensal, prêmios e modal de prêmio
  trophy-road.js      Trilha de Troféus subindo de baixo pra cima, marcos e baú lendário
  career.js           Missões de Carreira: capítulos de 10 missões em ordem
  card-detail.js      Detalhe da carta: abas Carta/Atributos/Talentos/Info, Atualizar
  phase-modal.js      Modal da fase/Cooperativo/PvP: capítulos, salas de andar com Jogar, deck, Iniciar sempre visível
  admin.js            Conta ADM separada (testes): infinita/desbloqueada, sem botão e sem gravar no save
  home.js             Tela inicial (hub): modos de jogo e atalhos
  shop-chests.js      Baús e loja
  attack-fx.js        Visual dos ataques: gesto ao disparar, projéteis/impactos por tipo
  battle.js           Batalha: invocação, ondas, combate, habilidade
  coop-enemies.js     Monstros/chefes/mini-chefes do Cooperativo + motor das 14 habilidades dos chefes
  pvp-bosses.js       Chefes do PvP: agenda de 1 min, absorção do campo, habilidades
  pvp.js              PvP ranqueado online (Realtime) + bot por arena + PvP amistoso entre amigos
  coop.js             Cooperativo em mapa único (lotes, ajuda mútua, 3 corações da dupla, mana dividida) + bot aliado
  friends.js          Amigos: busca por nome, pedidos, presença online, convite p/ Cooperativo e desafio amistoso
  anim-sprites.js     Visual de batalha: sprites chibi top-down (assets/sprites-chibi/), imóvel parado, giro só no ataque/caminhada, forma geométrica de fusão na cor do Pokémon, sem número
  render.js           Desenho da arena (canvas)
  hud.js              HUD, interação, loop principal e botões
  save.js             Serialização interna do progresso + autosave local
  auth.js             Login obrigatório (usuário ou e-mail), perfil/nome da conta, progresso na nuvem
  main.js             Ponto de entrada
supabase/
  setup.sql           game_saves + profiles + friendships, RLS e funções (usuário, busca de amigos)
```

Os scripts são clássicos (sem build) e carregam na ordem do `index.html`;
cada arquivo cuida de uma responsabilidade e usa as funções globais dos
anteriores. Para rodar local: `python3 -m http.server` nesta pasta e abrir
http://localhost:8000.

## Interface e modos de jogo

- **Tela cheia vertical, espaçosa e sem caixas empilhadas:** barra de
  recursos (gemas, moedas, núcleos e setinha verde de inventário) no topo, perfil
  discreto, Arena em destaque com respiro, herói visível em linha própria, acima do deck de
  5 cartas, botões grandes de modo e navegação inferior fixa (Baús,
  Cartas, Batalha, Heróis e Loja), tudo sobre fundo limpo com textura
  discreta — sem cards grandes atrás de cada bloco. **Scroll só na
  Coleção e nos Heróis** (cartas maiores, grade rolável por dentro);
  tela inicial, baús, loja, campanha, batalha, resultado, ajuda e
  detalhe da carta cabem inteiros na tela do celular sem rolar a página
  (layout em flex/grid com altura `dvh`). O layout foi inspirado nos
  sem copiar arte ou assets de outros jogos.
- **Detalhe da carta:** tocar numa carta
  da coleção (ou num herói, ou numa carta do deck) abre o detalhe com
  imagem grande, nome e raridade (lendário com moldura dourada e 👑),
  nível de coleção e barra de cópias, atributos em caixas com o ganho
  do próximo nível em verde, botão **Atualizar** com custo (cópias +
  moedas), montar deck/ativar herói, setas anterior/próxima e abas
  **Carta · Atributos · Talentos · Info**. A aba **Info** (sobre a
  unidade) mostra prévia no tabuleiro, como ataca, prioridade de alvo,
  habilidade completa (só as seções especiais da própria carta:
  Harmonia/Incremento só no Mewtwo, Fúria só no Moltres, Bênção só no Celebi,
  Teletransporte só no Abra), suporte e fusão. A **Coleção** tem
  deck no topo (5 cartas com nome/nível), abas de deck 1–5, filtros
  por categoria/lendários e grade rolando por dentro.
- **Descrições sem corte:** habilidade, suporte, categoria, mira e
  talentos aparecem inteiros — corpo das abas rolando por dentro,
  caixas expansíveis (toque para abrir/fechar) no detalhe, nas
  sinergias do deck (Coleção e modal da fase), no herói do hub/modal e
  na ajuda. Nada de ellipsis escondendo regra do jogo.
- **Talentos: fileiras 9/11/13 com escolha + 15 único:** nesta fase só têm árvore os
  **lendários** (Articuno, Zapdos, Moltres, Celebi, Mewtwo, Mew e o
  **Charizard Lendário**) e alguns **épicos** (Gastly/Gengar,
  Dratini/Dragonite, Lapras, Snorlax e Aerodactyl; Abra/Alakazam ficou sem talentos na 1.59).
  Todas as outras cartas ficam sem talentos por enquanto, com aviso
  limpo no detalhe; **heróis** têm sistema próprio de habilidades
  investíveis (ver 1.71). Cada árvore tem **quatro fileiras**:
  nos **níveis de coleção 9, 11 e 13** o jogador escolhe entre
  dois talentos (esquerda/direita; 2/3/5 fragmentos) e no **Nv. 15
  é um talento só**, no centro da árvore (8 fragmentos) — 18
  fragmentos para liberar as quatro, sempre exigindo a fileira
  anterior. Nas fileiras de escolha dá para **alternar tocando
  direto no talento do outro lado**, sem confirmar; a **linha
  verde-limão** mostra o lado ativo e só ele vale na batalha. A
  tela é **"Info / Talentos"** igual à referência: descrição
  **inteira** do talento selecionado no topo (números em azul,
  sem cortar), setas ‹ › para navegar, ícones com nome embaixo
  (branco com contorno), **nível só no marco do meio** (9/11/13)
  e o 15 no meio do nó final, sem ícone de quebra-cabeça
  (custo/saldo em "fragmentos" por extenso). Liberar fileira nova
  continua pelo botão. O **talento do Nv. 15 muda a aparência**
  (imagem, nome, tipo, habilidade e aura) no detalhe, coleção,
  deck e batalha — ex.: Charizard Lendário vira Mega Charizard X.
  Quem já tinha liberado um dos dois lados antigos do Nv. 15
  mantém a fileira paga e a forma/sprite que tinha; os efeitos
  dos dois lados foram unificados no talento único.
  Efeitos são reais (dano, crítico, habilidade, controle, suporte,
  fusão, troca do Abra, Sincronia do Mewtwo). **Resetar** devolve os
  Fragmentos das fileiras liberadas. **Nível de coleção até 15** para
  cartas e heróis, com tabelas próprias de cópias e ouro por
  raridade (`CARD_COPIES_TO_NEXT`/`HERO_COPIES_TO_NEXT`/
  `UPGRADE_GOLD_COST` em `js/state.js`): começo barato (até o
  Nv. 6, no máximo 1.000 de ouro) e depois o ouro sobe forte —
  do Nv. 11 para o 12 são 25.000 (comum), 30.000 (rara) e
  40.000 (épica), seguindo até 70.000/85.000/110.000 no 14→15.
  Cópias na mesma escala (Nv. 11→12: comum 2.000, rara 600,
  épica 80), com baús/recompensas entregando cópias em quantidade
  compatível e todas as fontes de ouro (campanha, PvP, Onda
  Infinita, missões, passe, Trilha, Carreira, baús e loja)
  pagando na nova escala. **Lendária nasce no Nv. 7 e sobe com
  1 cópia para o Nv. 8, 2 para o 9, 3 para o 10, 4/5/6/7/8 até
  o 15** (36 cópias do 7 ao 15; ouro de 5.000 a 130.000 por
  nível, acima da épica).
  **Cada lendária repetida entrega exatamente 1 cópia**, de qualquer
  fonte (baús, Baú Lendário, loja, passe, Trilha, Carreira):
  `grantCard` trava a quantidade em 1 e a compra direta também. **Migração:** talento antigo de carta que
  ficou sem árvore (e de herói) devolve todos os Fragmentos; carta
  que mantém árvore converte o gasto antigo em fileiras equivalentes
  quando o nível permite e devolve o resto, com aviso na aba de
  talentos — cartas, troféus e recorde nunca somem. **Fragmentos são
  raros**: fontes principais são subir de arena, missões difíceis e
  Passe (níveis altos); baú comum quase nunca traz e a loja vende 1,
  caro.
- **Batalha limpa em tela cheia:** a arena enche a tela do celular (a altura
  lógica do canvas se ajusta à tela, sem distorcer; o espaço extra vira
  cenário acima/abaixo do tabuleiro). O HUD fica em **faixas próprias fora
  do tabuleiro** — nenhum selo cobre casas: acima, sair, onda, **corações
  (3, em todos os modos, sempre visíveis)**, próximo chefe e
  velocidade/pausa/som; abaixo do tabuleiro, mana e o botão **Invocar**; e
  as **5 cartas do deck** embaixo, ao lado do botão circular do herói com
  anel de recarga. O banner de contagem entre ondas é uma faixa fina
  própria, também fora do tabuleiro. No **PvP dividido**, o tabuleiro do
  oponente é um pouco menor que o do jogador, mas os dois mantêm a
  **mesma proporção de casa** e são desenhados na **resolução real do
  aparelho**, sem achatar Pokémon, formas de fusão ou selos.
- **Nível de mana da carta na partida (máx. 5):** tocar numa carta embaixo
  da arena sobe o nível dela na partida pagando mana (50/80/120/175), do
  nível 1 ao **5** (botão mostra "Nv. 5 MÁX"). Cada nível dá +38% de dano e
  +12% de velocidade de ataque (nível 5: dano ×3,63, velocidade ×1,57; raio
  maior nas cartas de curto alcance), valendo para as unidades em campo e as
  próximas invocações; ao fim da partida volta ao nível 1. É separado do
  **nível de coleção** (cópias, bônus permanente de +12% de dano por nível,
  até 15) e do **nível de fusão** da unidade em campo (abaixo).
- **7 níveis de fusão com forma ao redor:** a unidade invocada nasce no
  **nível de fusão 1, com um círculo** ao redor. Fundir duas unidades do
  mesmo nível gera uma do nível seguinte e **muda a forma da moldura**:
  círculo (1) → triângulo (2) → quadrado (3) → pentágono (4) → hexágono
  (5) → estrela (6) → **coroa dourada (7, máximo, não funde mais)**, com
  cor/brilho crescendo e o número do nível num selo no canto da unidade
  (vale no tabuleiro do jogador, no arrasto e no espelho do oponente).
  Força por nível: **dano ×1 / ×2,2 / ×4,6 / ×9,2 / ×17,5 / ×32 / ×56**,
  **velocidade de ataque +7% por nível** (até +42%) e **habilidade/efeito
  +18% por nível** (até ×2,08: queimadura, lentidão, controle, empurrão,
  área, cadeia e suporte crescem; suporte até ×3,1). Chegar ao 7 consome
  64 invocações fundidas — raro e forte. A **espécie evolui nos marcos**:
  fusão 1–2 forma base, 3–5 forma intermediária, 6–7 forma final (linhas
  de 1–2 estágios usam nome Alfa/Supremo na arte repetida).
- **Fundir só arrastando, só cartas iguais + exceções de habilidade:**
  na batalha, fusão normal acontece **apenas arrastando uma carta para
  cima de outra IGUAL (mesma carta e mesmo nível de fusão/forma)** e
  soltando — o resultado é uma **carta aleatória do deck** no nível
  seguinte, na casa do alvo; alvo válido em dourado ("SOLTE P/
  FUNDIR"), +5 de mana. **Carta diferente ou nível diferente não
  funde** (aviso "só funde com a mesma carta"). **Clique/toque não
  funde** (só seleciona, com destaque visual e **sem faixa de
  texto** sobre o tabuleiro; texto de alvo só aparece arrastando) e
  **carta em campo
  não se move livremente**: casa vazia, carta/forma diferente, coroa
  (nível 7) ou soltar fora cancela e a unidade volta. Exceções só por
  habilidade: **Celebi** (lendário de suporte, Arena 7) tem a
  **Bênção do Tempo** — arrastar o Celebi sobre outra carta
  **com exatamente o mesmo nível de fusão dele** (correção 1.81:
  acima ou abaixo recusa sem consumir; vale jogador, bot e
  cooperativo) faz **ela subir +1 nível de fusão** e **consome o
  Celebi** (alvo verde "+1 NÍVEL",
  +5 de mana; Celebi sobre Celebi idem; outra carta sobre o Celebi
  segue a fusão normal; talentos dão chance de +2 níveis, mana extra
  e de não ser consumido; aura de +6% de dano do time enquanto em
  campo, silêncio do Snorlax apaga a aura mas não bloqueia a fusão);
  e a carta épica **Abra/Kadabra/Alakazam** tem **Teletransporte** —
  arrastar ela sobre outra carta **diferente** com o mesmo nível de
  fusão/forma (inclusive coroa) faz as duas **trocarem de lugar**
  (alvo roxo "SOLTE P/ TROCAR"), **sem custo de mana** e com **recarga de
  7s**, purificando a carta trocada; depois o Abra dorme 2,5s protegido, sem atacar/trocar/fundir. Abra sobre Abra igual funde normalmente. O bot segue as
  mesmas regras (só funde iguais com resultado aleatório do deck
  dele; funde o Celebi só numa carta do mesmo nível de fusão; só troca o
  Abra se melhorar a Sincronia dele; tabuleiro cheio sem par não
  trava — ele sobe cartas de mana e segue atacando) e o espelho do
  PvP recebe só o resultado. Missões de fusão contam fusões válidas,
  incluindo a do Celebi. O arrasto é local/visual — o tabuleiro só
  muda ao soltar.
- **Caminho e chefe:** os monstros **nascem embaixo à esquerda**, sobem
  pela esquerda, atravessam o topo, descem pela direita e terminam
  **embaixo à direita**, no cristal/limite que tira coração (o herói
  guarda o cristal). Mesmo sentido em todos os modos e nos dois
  tabuleiros do PvP. A barra de HP do mini-chefe/chefão vai **sobre o
  próprio chefe** (larga, com números), sem barra na frente do mapa.
- **Mira e alcance :** o alcance **não limita** o
  ataque — a carta acerta em qualquer ponto do caminho, seguindo a
  **prioridade de alvo** dela: 🎯 primeiro da fila (6 cartas), 🧲 mais
  perto dela (4), 💪 mais forte (4), 👑 caçador de chefes (5), 💥 grupo
  maior (7), 🩸 finalizador (3). Só as cartas de **curto alcance 👻**
  (Gastly/Gengar, Machop/Machamp, Scyther, Snorlax — de curto alcance)
  só acertam monstros próximos (círculo ao selecionar; raio cresce com
  fusão e nível da carta), em troca de dano maior nos dados. O dano
  mostrado na carta é o dano do acerto, sem penalidade oculta de
  alcance. **Herói não ataca constantemente** (ver abaixo).
  Bônus antigos de "+alcance" dos talentos viraram dano.
- **Categorias, suporte e alinhamento (sinergias de deck):** cada carta
  e herói tem categoria — ⚔️ Dano (11), ✨ Suporte (9), 🌀 Controle (9),
  🛡️ Tanque (4) — visível na coleção, no detalhe e nas dicas de
  sinergia ao montar os 5 decks. **Suporte em campo buffa as outras
  **unidades** (vale o maior nível de fusão de cada espécie; suportes diferentes
  acumulam com teto de +60% dano/+40% velocidade; quem recebe ganha um
  ✨ discreto): Ponyta +12% dano de Fogo, Oddish +12% de Planta,
  Tentacool +12% de Água, Magnemite +12% de Aço/Elétrico, Pichu +12%
  de velocidade de Elétrico, Caterpie +8% de velocidade de todos,
  Eevee +7% de dano de todos, Mew +10% dano e +5% velocidade de todos,
  Zubat gera +1 de mana a cada 5s. O buff cresce com o nível de fusão (até ×3,1 no nível 7). **Sincronia Mental (alinhamento de UMA lendária):** só o **Mewtwo**
  ganha bônus por alinhar — nenhuma outra carta ganha nada em linha.
  Mewtwo consecutivos na **horizontal** ganham **+200% de dano**;
  **coluna vertical** de 3 ganha **+100% de velocidade de ataque**.
  A **✦ Harmonia** só ativa no cruzamento da **linha cheia
  (5 Mewtwo) com a coluna cheia (3 Mewtwo)** (regra da 2.04):
  esse Mewtwo recebe os dois bônus, **+150% de dano adicional**
  e ataques **em área**
  (raio 96, vizinhos com 25% do dano), com anel
  e selo próprios; linhas horizontal (rosa) e vertical (violeta) são
  desenhadas no tabuleiro e no espelho. Talentos do Mewtwo ampliam os
  bônus. Vale em PvP, bot, campanha e cooperativo; o bot só busca
  alinhar se tiver Mewtwo (e o Abra dele só troca para melhorar a
  Sincronia/Harmonia). Chefe Snorlax silencia suporte e Sincronia.
  **Moltres — Sacrifício Ígneo, almas e Fúria (1.29):** o Moltres
  (lendário de dano, Arena 6, alvo Primeiro) **não tem nível de mana
  na partida**: não sobe com mana nem recebe esse bônus (as outras
  cartas continuam até o nível 5; o chefe Mewtwo também não mexe
  nele). Com Moltres no deck, os **quatro cantos do tabuleiro**
  (0,0), (4,0), (0,2) e (4,2) ficam marcados com chamas. O botão
  **🔥 Sacrifício** (recarga 15s, ao lado de Invocar, com contador de
  almas) absorve os Moltres dos cantos: devolve **100% do custo
  atual de Invocar por Moltres sacrificado**, os restantes ganham
  **+20% de dano por 10s** e cada **2 sacrificados** invocam um
  **Guardião Ígneo** — no PvP ele nasce no campo do oponente (bot ou
  online, por broadcast); em campanha/cooperativo luta
  **ao lado do dono por 12s**. Sem Moltres nos cantos, o botão avisa
  e não consome recarga. Fundir ou sacrificar Moltres gera **almas**
  (contador no botão e sobre o tabuleiro): cada alma **+2,5% de dano**
  de todos os Moltres, teto de 40; com **20 almas**, a forma cercada
  vira **forma superior** (maior, dourada, selo próprio, +30% de dano
  e +30% de velocidade além da Fúria). Cada Moltres ganha **+1 alvo**
  por Moltres adjacente em cruz; cercado pelos **quatro lados** muda
  de forma (asas/crista/cauda de chama, corpo dourado, transição
  animada) e entra em **🔥 Fúria: +350% de dano**, área (raio 88,
  45% nos vizinhos) e **+15 pontos de crítico** para os adjacentes.
  Talentos do Moltres refeitos nos dois caminhos (fileiras já pagas
  são mantidas, sem cobrar de novo): esquerda = Fúria com 3
  vizinhos/velocidade com 5 em campo/almas por fusão, recarga −5s,
  +7% de dano da Fúria por Moltres em campo e forma Chama Eterna com
  pulso de fogo em área que reduz defesa; direita = almas mais
  fortes/forma superior com 15, sacrifício que acorda e buffa +30%,
  guardião que ao morrer reduz fusão e chance de guardião veloz ao
  abater, e forma Fênix Solar com guardião mais forte/veloz.
  **Símbolo de talento (1.40, redesenhado na 1.42, pequeno no
  canto desde a 1.45 — sem estrela de forma, só a marca):** UMA
  marca pequena (~18px) no canto superior direito da carta,
  substituída a cada fileira
  liberada, nos formatos dos marcos da árvore — Nv. 9 triângulo
  cinza-azulado, Nv. 11 quadrado, Nv. 13 hexágono, Nv. 15
  emblema com asas e coroa (`talentSymbolSVG`/`talentStonesHTML`
  em `js/talents.js`; os marcos centrais da aba Talentos usam o
  mesmo desenho com o número do nível). Sem nenhuma fileira
  liberada não há marca; carta sem árvore nunca tem. Vale só
  fora da batalha: detalhe, coleção/deck, hub e modal de
  preparação — em campo (unidade no tabuleiro, dock e faixa do
  oponente/parceiro) não aparece. A aba **Talentos** é uma árvore
  vertical clara **numa tela só, sem rolagem** (1.43, após o layout
  quebrar no aparelho por falta dos estilos-base da grade):
  descrição compacta do talento selecionado no topo do painel
  claro, nós dos dois caminhos ligados por linhas a um eixo
  central com os marcos 9/11/13/15 no meio, cadeado nos
  bloqueados, caminho ativo aceso em verde, formas finais (15)
  em destaque na última fileira e rodapé curto com a próxima
  fileira/reset — regras, custos (🧩 2/3/5/8 na época; 5/10/18/30 desde a 1.82) e alternância
  grátis iguais.
  **Rebalanceamento 1.29:** dano/intervalo/crítico/dano bônus contra
  chefes/recarga do herói de todas as cartas na nova escala (comum
  de referência ~195 de dano; Moltres 522 de dano e 0,8s no nível de
  coleção 7 em que a lendária nasce), com variação acima/abaixo por
  função, velocidade e alcance; HP de monstros/chefes, habilidade
  dos heróis, bot por arena, poder recomendado da campanha e dos
  andares do cooperativo recalibrados na mesma ordem (×26).
  **Articuno — Tempestade de Neve, Sinal e Rei do Gelo (1.31):**
  lendário de **controle** da Arena 2, de dano baixo e **alvo
  Primeiro**, com escala própria de coleção: nível 7 = **160 de
  dano**, nível 8 = **192 (+38 para o 9)**, intervalo de ataque
  **1,2s**, **intervalo de ativação 7s**, **desaceleração do alvo
  4,5% no nível 8 (+0,5% por nível)**, **dano de geladura 12 no
  nível 8 (+3 por nível)** e **recarga do herói 4,5% (+0,5%)**;
  detalhe mostra dano/ganho, intervalo, alvo, ativação,
  desaceleração, geladura e recarga sem corte. Cada Articuno em
  campo conjura a **Tempestade de Neve a cada 7s em todos os
  monstros do tabuleiro do dono** (neve/gelo translúcido sobre
  caminho e tabuleiro, sem tampar o campo), aplicando **1 acúmulo
  de Congelamento**; aplicações de vários Articuno **acumulam**
  (teto 12, duração 6s): dano a cada **0,4s**, cada acúmulo
  adicional **+100%** desse dano, **armadura destruída** (+4% de
  dano recebido por acúmulo, teto 50% comum/45% rápido/40%
  tanque e mini-chefe/30% chefão) e **lentidão acumulável até
  50% conforme a fusão** (teto 12% na fusão 1 até 50% na fusão
  7), com resistência de tanque/mini-chefe/chefão — o chefão não
  passa de cerca de −20% só pela nevasca. O acerto básico aplica
  a desaceleração da coleção ao primeiro alvo. **Talentos
  refeitos** nos dois caminhos 9/11/13/15 (fileiras já pagas
  mantidas, alternar grátis, símbolo de talento continua): os dois lados
  dão **50% de chance de surgir com o Sinal de Gelo ❄️** (marca
  visual na unidade, no arrastar e no espelho); fundir Articuno
  com Sinal com outro Articuno igual — ou Celebi sobre Articuno
  com Sinal — dispara os efeitos ativos. Esquerda: ganho de mana
  do oponente **−60% por 4s** no PvP (campanha/cooperativo:
  **seu ganho +60%**); Sinal em fusão 4+ tem **15%** de disparar
  os efeitos de fusão quando a nevasca aparece; caminho do
  oponente coberto de gelo por 5s com monstros **+35% de
  velocidade** no PvP (sem armadilhas neste jogo; fora do PvP o
  gelo cobre o seu caminho e os monstros andam até 35% mais
  devagar, com resistência). Direita: congela todos os monstros
  do caminho por **3s** e aplica **8 acúmulos** (controle duro
  com as resistências/imunidade atuais; enquanto o Congelamento
  dura, chefe/mini-chefe **não usa habilidade nem aura**);
  **+33% de duração** dos efeitos de fusão; monstros do caminho
  do oponente **protegidos de 40% do dano por 5s** e −15% contra
  Fantasma no PvP (campanha/cooperativo: **armadura dos monstros
  do seu caminho −40% por 5s**, com teto de chefes). Fileira 4
  dos dois lados: **👑 Rei do Gelo** — após **10s** um Articuno
  recebe a Marca de Gelo (coroa/anel/selo, maior no tabuleiro) e
  pulsa a cada **10s**, com alvos = fusão+1 (2 na fusão 1 até 8
  na fusão 7): no PvP congela até esse número de unidades
  inimigas por 5s, destrói monstros comuns/invocados do próprio
  caminho (sem recompensa), causa **30% da vida máxima** a um
  mini-chefe uma vez e congela chefe/mini-chefe uma vez por 1s
  nominal (resistências reduzem); em campanha/cooperativo
  congela monstros do caminho, exceto o chefão. Bot usa a carta
  (prioriza fusão com Sinal e Celebi sobre Articuno com Sinal),
  efeitos cruzados do PvP vão por broadcast e o espelho online/
  cooperativo mostra Sinal, nevasca, acúmulos e Rei do Gelo.
- **Ondas automáticas:** na Campanha e no Cooperativo, a primeira onda e
  todas as seguintes começam sozinhas após uma contagem curta. Os selos no
  topo da arena mostram o tempo estimado até o próximo mini-chefe e chefão.
- **Campanha:** 8 fases com chefão na última onda; **3 corações** como nos
  outros modos (monstro que passa tira 1, chefão tira 2; estrelas =
  corações restantes), sempre visíveis na faixa acima do tabuleiro.
  Tocar numa fase abre o **modal da fase** em tela cheia e sem scroll:
  tema, ondas, tipos de inimigos, **chefão final** (imagem e nome),
  recompensas, estrelas já conquistadas, escolha do time e botão grande
  de **Iniciar batalha** sempre visível. Fase bloqueada mostra o
  requisito (vencer a fase anterior) e não tem botão de iniciar.
- **5 decks:** o jogador monta e salva **5 decks** (slots 1–5), cada um com 5 Pokémon; o **herói é global** (aba
  Heróis) e aparece junto do time. As abas 1–5 ficam na Coleção (onde
  cada deck é montado tocando nas cartas; o selo da carta mostra em
  quais decks ela está) e no modal da fase/Cooperativo (onde se
  escolhe qual deck usar naquela batalha). Batalha exige deck válido de
  5; deck incompleto aparece com ⚠️ e o botão de iniciar fica
  desabilitado. Os decks persistem no save da conta; save antigo (um
  deck só) vira o **Deck 1** e os demais começam como cópia dele,
  prontos para editar — nada do progresso é apagado.
- **Cooperativo 🤝🏰 — Masmorras em mapa único (1.39):** a tela do
  modo abre direto nas Masmorras: cabeçalho de temporada com
  tempo restante, faixa do modificador e **capítulos em faixas
  coloridas fechadas** (um aberto por vez). Capítulo aberto
  mostra cada andar como **sala** com os chefes fixos do
  andar (imagem, nome e onda; 👑 no chefão final), baú à
  direita (✓ verde quando já ganho), poder recomendado e botão
  **▶ Jogar** grande em todo andar liberado — concluído vira
  **▶ Jogar de novo** para repetir/farmar; bloqueado mostra
  cadeado e requisito. Só depois do Jogar vem a tela de deck +
  **🔎 Buscar aleatório**/**👥 Convidar amigo** daquele andar
  exato, com **◀ Voltar aos andares** restaurando capítulo e
  rolagem. (Correção da 1.35: antes a lista ficava abaixo de
  cabeçalho/chips/deck/time e as salas só tinham Buscar/
  Convidar direto, sem Jogar — ele não achava como escolher
  nem repetir andar.)
  Progressão preservada: **5 capítulos** (100 andares) e depois
  o **♾️ Andar Infinito**; baú lendário no Andar 6 e múltiplos
  de 6 uma vez por marco (**1.50:** exatamente **1 carta
  lendária garantida**, sorteada entre **todas as lendárias do
  jogo, sem filtro de arena** — inclusive Charizard Lendário e
  na Arena 1 — e mais nada: sem equipamento, herói, outras
  cartas ou ouro; repetida = 1 cópia, nova entra no Nv. 7),
  ouro de farm e save antigo legível.
  **Ondas por andar (1.37): Andar 1 = 15 ondas, Andares 2–4 =
  20 ondas, Andar 5 em diante = 25 ondas** (Infinito: base de
  25 e continua sem fim, chefe a cada 5 ondas, rotacionando).
  **Chefes fixos por andar (1.39, correção do print dele:
  todos os andares mostravam 2 chefes e monstros comuns na
  sala): Andar 1 = 2 chefes, Andar 2 = 3, Andar 3 = 4,
  Andar 4 em diante = 5** — conjunto fixo e determinístico
  de cada andar (`coopFixedBosses`, elenco de 13 em
  `coop-enemies.js`, sem repetir no andar e diferente do
  vizinho), distribuídos ao longo das ondas (mini-chefes +
  chefão final na última onda, nunca na primeira). A sala
  mostra **só as imagens/nomes/ondas desses chefes** (chip
  👑 N chefes = imagens = partida); a tela de preparação
  lista os mesmos; a faixa da batalha mostra **Onda X/Y** com o
  novo total. Ouro de farm é proporcional às ondas do andar
  (base 15 ondas; 20 = 4/3, 25 = 5/3 do valor-base do
  capítulo) e a derrota paga parcial pelas ondas vencidas.
  **Dificuldade reforçada (1.38, pedido dele: estava fácil):**
  pressão combinada de HP (+30% no começo do Cap. 1 até +100%
  no fim do Cap. 5), contagem (+1 monstro/onda por capítulo,
  teto 32), velocidade (+4% a +12%) e chefes com HP extra
  (chefão +15% a +43% além do HP geral; mini-chefe +10% a
  +30%) — pressão total ≈ +55% nos andares iniciais e ≈ 2,5×
  nos capítulos altos, sem exigir lendária no Andar 1. Ouro de
  farm acompanha (+27% no Cap. 1 até +46% no Cap. 5; Infinito
  900 → 1.300 de ouro/onda e HP/onda 7% → 8,5%); poder
  recomendado das salas recalculado. Ajuda só no meio e
  controle fraco contra chefes continuam valendo.
  **Bem mais difícil + chefes com habilidades (1.81):** ver seção
  própria no fim — curva de HP mais inclinada, chefes com muito
  mais HP e 10 habilidades (filhotes, pedras de gelo que
  congelam, embaralhar,
  meteorito, julgamento, lição, fios, golpe furtivo, selo e
  divisão/baba), segunda habilidade nos andares altos, ouro e
  poder recomendado recalculados.
  A batalha é **um só mapa vertical**: lote 5×3 do parceiro em
  cima, lote 5×3 do jogador embaixo e faixa do meio com o
  **🚪 portão**. Monstros do parceiro nascem em cima e **descem**;
  os do jogador nascem embaixo e **sobem**; no meio os fluxos se
  encontram e seguem ao mesmo portão. **Ajuda mútua só no meio
  (1.36):** unidade de um lado só mira/atinge monstro do outro
  fluxo depois que ele entra na faixa do meio
  (`dist >= COOP_MERGE_DIST`, bordas douradas no mapa); antes
  disso cada um defende só o próprio fluxo. Vale para mira
  livre e curto alcance, área/cadeia/maldição/splash, controle,
  habilidade do herói, guardiões, pulso do Moltres e Articuno
  (nevasca, Sinal, Rei do Gelo e caminho de gelo), dos dois
  lados (jogador, bot aliado e parceiro online). Sem rótulos
  sobre os lotes. Monstros do parceiro têm anel roxo e 🤝. A dupla tem
  **❤️❤️❤️ juntos, não cada um**: vazamento de qualquer fluxo
  tira do mesmo total, chefão tira 2 e, zerando, **os dois
  perdem juntos**. A faixa mostra **Onda X/Y** e **quantas ondas
  faltam até o chefe**, sem bolha preta; ondas nascem dos dois
  lados e a próxima começa quando o mapa limpa. **Mana dividida**
  continua sem duplicar. Em cada andar dá para **🔎 Buscar
  aleatório** (mesmo andar → ±1 → **bot aliado** no lote de cima
  aos ~18s) ou **👥 Convidar amigo** da lista para aquele andar
  (convite em tempo real, vale 30s; recusar/expirar volta para a
  tela de andares sem travar; andar bloqueado para o convidado
  mostra o requisito). **Repetir andar vencido paga ouro de
  farm, mas o baú de marco (incl. o lendário do Andar 6 e
  múltiplos de 6) só vem na primeira vitória que completa o
  marco** — depois a sala mostra o baú com ✓ e o resultado avisa
  que já foi ganho. O bot aliado entra invocando/fundindo/subindo
  cartas e ajudando no meio; online sincroniza o mapa único por
  broadcast (anfitrião simula, convidado comanda o lote dele e vê
  o próprio lote embaixo). Se o parceiro cair, um
  bot assume o lote dele. Resultado da dupla: vitória/derrota
  juntos, ouro, baú, dano dos dois e próximo andar; missões,
  passe e carreira continuam contando. **Nenhum troféu**: subir
  de arena é só no PvP Ranqueado.

## Visual dos ataques

Cada Pokémon reage ao disparar (avanço/recuo na direção do alvo, pulso e
brilho; suporte e Celebi têm gesto próprio) e cada tipo tem projétil,
rastro e impacto com forma própria — chama com línguas de fogo, raio em
ziguezague, gota/jato, folha cortante girando, esfera psíquica com anéis,
estilhaço de gelo, pedra girando, bolha de veneno, chama espectral,
engrenagem de aço, rajada de vento e golpe de impacto no curto alcance.
Lendárias têm assinatura própria (Moltres, Celebi com anel relógio,
Mewtwo, Articuno, Zapdos, Mew e Charizard Lendário dourado) e a habilidade
de cada herói tem efeito próprio no alvo. Vale no tabuleiro do jogador,
no do bot e no espelho online (projéteis em voo vão no snapshot). É só
visual: nenhuma regra de batalha muda. Há teto de partículas por
tabuleiro e a configuração de efeitos visuais reduz as partículas.

## Correção de sprites (1.58)

Auditoria dos 141 sprites chibi sobre fundo colorido: bolsões
brancos de fundo que sobraram dentro do contorno foram removidos
(Charmeleon, Charizard, Mew e Mega Charizard Y) e o Articuno foi
refeito de frente, com os dois olhos visíveis, crista de três
pontas e cauda longa fluida, sem mancha branca. Brancos legítimos
(barrigas, asas, olhos, espécies brancas) foram preservados.
Folhas `assets/sprites-chibi/sheet-0/1.webp` reempacotadas nas
mesmas coordenadas do `CHIBI_MAP`; nenhuma regra muda.

## Visual de batalha (1.57)

Correção da 1.56: as funções de fundo do tabuleiro
(`boardBackground`/`BOARD_BG_CACHE`), portal (`drawPortalOn`),
cantos do Sacrifício (`drawMoltresCornersOn`), nevasca do
Articuno (`drawArticunoOverlayOn`) e transição da Fúria
(`furyFormAnim`/`pruneFuryFormAnim`/`drawFuryForm`/`drawFuryBurst`)
haviam sumido de `js/anim-sprites.js`, então `drawBoard` lançava
exceção no primeiro desenho e os dois tabuleiros ficavam só no
fundo verde. Restauradas em `js/anim-sprites.js` (fundo em cache
com grama, caminho de areia, casas, cristal/portão e decoração;
portal roxo pulsante; cantos de fogo do Moltres; nevasca/gelo;
transição e explosão da Fúria), sem mudar regra nenhuma.


A batalha é no estilo cartoon de cima: os Pokémon são
**personagens chibi top-down** — cabeça enorme vista de
cima-frente, corpinho curto embaixo, contorno escuro grosso e
sombreamento brilhante — grandes na casa (70–100%), plantados
como torres sobre uma **placa geométrica preenchida do nível de
fusão** (círculo → triângulo → quadrado de topo reto →
pentágono → hexágono → estrela → losango com coroa), **colorida
pela raridade** (comum verde-azulado, raro azul, épico roxo,
lendário/herói dourado), com borda brilhante, espessura embaixo
e selo com o número do nível; herói e guardião usam placa
circular sem selo. São **141 sprites** empacotados em **3
folhas** `assets/sprites-chibi/sheet-0.webp`, `sheet-1.webp` e
`sheet-2.webp` (grade de células 256x256, com transparência,
~1,87 MB no total; mapa `CHIBI_MAP` em `js/utils.js`, folha
baixada sob demanda e espécie recortada para canvas em cache):
os 115 dex de batalha (cartas com evoluções, heróis, monstros e
chefes), as 24 formas de talento (Mega/Gigantamax/Alola, pelo
dex da forma), o Charizard Lendário dourado (chave
`6-legendary`) e o **Moltres de Fúria** (chave `146-fury`,
sprite separada maior e mais imponente, usada quando o Moltres
cercado entra em Fúria/forma superior e no guardião; o Moltres
normal foi refeito, reconhecível pelo bico longo, crista e asas
de chamas). **Parado no tabuleiro, o Pokémon fica imóvel** na
placa: sem idle, sem balanço, sem virada. A **animação acontece
só no ataque** (unidade) ou na habilidade (herói): **giro rápido
do corpo plantado na casa** — preparo para um lado, golpe para o
outro girando em torno da base, avanço curto, squash-and-stretch
e flash no golpe, assentando de volta à pose parada. Ao tomar
dano, flash branco, recuo e amassada; ao morrer, cai de lado e
some. Os **mesmos sprites chibi aparecem em todas as telas**
(coleção, deck do hub e montagem, detalhe da carta/herói,
preparação/modal, loja/baús, dock da batalha, deck do
oponente/parceiro, resultado, avatar/orbe e login): o recorte da
folha substitui a arte oficial preservando caixa, classes,
filtros de bloqueado/cinza e a marca de talento; enquanto a
folha baixa ou se ela falhar, fica a arte oficial. O tabuleiro é
**grama verde-amarelada** com casas quadradas de cantos
arredondados e **caminho largo de areia bege-alaranjada**
emoldurando a grade, com **portal brilhante** na entrada e
cristal legível na saída. Monstros comuns são **menores que a
casa**, em fila pelo perímetro com balanço de caminhada preso à
distância percorrida (parou/congelou, fica imóvel); chefões são
bem maiores. Se um sprite chibi faltar ou falhar no canvas, o
desenho cai para o ciclo animado oficial (GIF decodificado no
próprio jogo) e depois para a arte oficial parada. É só visual:
nenhuma regra de batalha muda.

## Heróis, equipamentos, missões e Passe de Batalha

- **Herói só por habilidade:** o herói guarda o
  cristal (embaixo à direita) e **não ataca constantemente** — só age
  ao ativar a **habilidade única** no botão circular, com recarga
  visível (começa parcialmente carregada). Habilidades fortes para
  compensar: **Pikachu** Descarga em Cadeia (21s, dano em todos +
  atordoa até 1s) · **Venusaur** Raízes Ancestrais (27s, prende todos
  até 1s + veneno + time +25% de dano por 6s + cura o cristal) ·
  **Blastoise** Hidro Escorregão (23s, monstros **escorregam** para
  trás no caminho + dano + lentidão até −35% por ~2s) · **Charizard**
  Explosão Ígnea (25s, área em todos + queimadura) · **Gengar**
  Pesadelo (29s, todos dormem até 1s + empurrão + maldição) ·
  **Dragonite** Vendaval de Meteoros (31s, dano pesado + empurrão +
  lentidão). **Controle com retorno decrescente para TODOS os
  monstros** (`CONTROL_RESISTANCE`/`applyHardControl`/`applySlow`/
  `addDotAt` em `js/battle.js`, usados pelo jogador e pelo bot):
  controle duro — atordoar, dormir, congelar, prender, confusão do
  Abra, encantar, paralisar de talento e controle de herói — dura
  menos em todo mundo (comum ×0,55 com teto de 0,45s por carta e
  1,0s por herói; rápido ×0,50; tanque ×0,40; mini-chefe ×0,35 com
  teto 0,45s; chefão ×0,25 com teto 0,32s) e depois o monstro fica
  **imune a controle duro** (comum 2,6s, rápido 2,8s, tanque 3,2s,
  mini-chefe 3s, chefão 4s) — nenhum tabuleiro, nem só de cartas
  comuns de controle, trava o caminho ou mantém o chefe parado; a
  confusão vira só uma breve pausa. Chances de proc das cartas
  também caíram (prender/dormir 9%, congelar 11%, confusão 15%,
  encantar 16%). Lentidão tem piso de velocidade (comum 65%,
  rápido 68%, tanque 72%, mini-chefe 70%, chefão 80%) e duração
  reduzida; reaplicar em alvo já lento rende metade. Nos chefes,
  dano contínuo é reduzido (×0,65/×0,50), veneno acumula no máximo
  4/3 pilhas, a parte percentual da maldição tem teto de
  0,8%/0,5% da vida máxima por segundo, o bônus de defesa
  enfraquecida (aço) tem teto de +40%/+30% e roubo de mana ao
  acertar rende no máximo +1 a cada 1,5s/2s do mesmo chefe. Dano
  direto, crítico, área, suporte e sinergias valem normalmente.
  **Resistência a empurrão:** comum recebe 35% do empurrão, rápido
  45%, tanque 25%, mini-chefe 8% e chefão 5%, com limite de recuo
  que se recupera aos poucos (retornos decrescentes), então
  empurrões repetidos — de cartas como o Pidgey, talentos ou
  heróis — não travam o caminho nem o chefe no lugar. Vale em
  campanha, cooperativo, PvP online e contra bot (o bot usa a
  habilidade do herói dele com recarga e o mesmo efeito, e os
  mesmos procs de controle das cartas; o espelho mostra
  ativação/recarga).
- **Raridade dos heróis:** ⭐ **comum** Pikachu (inicial) · 💠
  **raro** Venusaur/Blastoise · 🔮 **épico** Charizard/Gengar · 👑
  **lendário** Dragonite. A raridade aparece com moldura/selo no hub,
  na tela de Heróis, no detalhe, no modal da fase, no PvP/bot e em
  baús/loja/passe. A habilidade escala com a raridade (multiplicador
  de dano 1× / 1,18× / 1,38× / 1,65×, controle e utilidade maiores;
  poder comum < raro < épico < lendário) e a obtenção fica mais
  difícil: raro em baús, loja por gemas, Passe Nv. 7 e Arena 3;
  épico com chance pequena no Grande Baú, maior no Mestre, oferta
  rara e cara na loja, Passe Nv. 14 e Arena 6; lendário só com
  chance baixíssima no Baú Mestre, Passe Nv. 30 ou Arena 10, sem
  venda direta. Cópias seguem a mesma escassez (épico/lendário
  pedem menos cópias por nível, mas cada uma é rara; atualizar custa
  mais moedas). Bot usa herói de raridade conforme a arena. Quem já
  tinha o herói desbloqueado mantém.
- **Tela inicial limpa:** só o essencial — recursos, perfil, arena/
  troféus com barra, herói visível em linha própria (nunca atrás do
  deck) com uma linha curta de habilidade/recarga, deck de 5 cartas,
  PvP Ranqueado em destaque e Missões/Passe/Campanha/Cooperativo
  sem apertar. Descrição completa só ao tocar no herói.
- **Equipamentos do herói 🎒:** 3 slots — **arma** (espada/arco/
  cajado conforme o herói), **armadura/capa** e **acessório/amuleto**
  — em raridades comum/raro/épico/lendário, com bônus reais: dano da
  habilidade, crítico da habilidade (×1,8), recarga menor, dano/
  velocidade do time e mana inicial. Tela na aba **🎒 Equip.** do
  detalhe do herói: slots equipados, bônus total, inventário,
  equipar/trocar com comparação e tirar. Um item só fica num herói
  por vez. Itens vêm de **baús, missões e passe** (loja tem 1 oferta
  cara de comum/raro); o bot tem bônus de equipamento conforme a
  arena. Save antigo entra com inventário vazio.
- **Gemas 💎 são os cristais** (moeda única) e viraram **prêmio**:
  subir de arena (uma vez por arena alcançada — descer e subir de
  novo não farma: 💎 20–60 + 🧩 1–5 + 🎒 equipamento conforme a
  arena), missões e passe. Campanha repetida, vitória comum de PvP e
  baú não pagam gema; loja não vende gema por moedas. Gemas já
  ganhas são mantidas.
- **Missões 📋:** 5 diárias (rotacionam por dia) e 6 semanais —
  jogar/vencer batalhas e PvP, campanha, invocar, fundir arrastando,
  ativar o herói, sobreviver ondas, abrir baú, atualizar cartas e
  derrotar chefes. Progresso real das partidas, botão **Resgatar**
  (moedas, cópias, gemas, Fragmento raro na semanal difícil,
  equipamento) e **XP do passe**. Diárias viram à meia-noite e
  semanais na segunda (data local); selo no hub quando há resgate.
- **Passe de Batalha mensal 🎟️:** trilha visual única e **grátis** de
  **30 níveis, de cima pra baixo** (nível 1 no topo, 30 embaixo),
  com cabeçalho do tema do mês, tempo restante, barra de XP e cards
  de prêmio alternando ao redor da linha central. Tocar num prêmio
  abre o **modal de informações** (o que é, nível necessário, estado
  e Resgatar). XP das missões (principal) + um pouco por partida.
  Recompensas por nível resgatáveis (moedas, cópias, baús, gemas,
  Fragmentos e equipamentos nos níveis 10/15/20/25/30, lendário no
  30) e **mudam todo mês**: geradas de forma determinística por
  ano-mês (tema, cartas, slots/quantidades rotacionam). Na virada do
  mês, o que estiver liberado e não resgatado é **coletado
  automaticamente** (aviso na tela do passe), o progresso zera e a
  trilha nova começa. Sem passe pago com dinheiro real. Tudo no save
  existente (`game_saves`) — nenhum SQL novo.
- **Missões de Carreira 👑:** aba própria pelo hub, com capítulos
  sequenciais gerados sem teto (pelo menos os 10 primeiros e além).
  Cada capítulo tem **10 missões em ordem**: só a atual conta
  progresso (batalhas, PvP, campanha, cooperativo, dano, monstros,
  troféus, invocações, fusões, baús, cópias, moedas gastas, chefes,
  habilidade do herói e missões resgatadas); as seguintes ficam
  bloqueadas até concluir/resgatar a anterior. Cada missão tem
  prêmio tocável (modal de informações) e a **décima** traz prêmio
  melhor (baú grande/mestre, equipamento épico, Fragmentos, cristais).
  No **capítulo 10** (e a cada 5 capítulos depois), o prêmio final é
  um **baú de carta lendária** aleatória entre as liberadas na arena
  do jogador; na Arena 1 usa o elenco da Arena 2 (Articuno) para a
  carreira nunca travar. Progresso em `career` no save; save antigo
  entra no capítulo 1 e o ADM só visualiza, sem resgatar/gravar.
- **Linha Gastly/Haunter/Gengar 👻:** alcance médio-curto de **255**
  (antes 175 — do centro do tabuleiro mal alcançava o caminho) e a
  **Maldição espalha** para os monstros ao redor do alvo (raio
  100 + 8 por nível de fusão, +30 com maestria; dano contínuo de
  45% do principal nos vizinhos). Continua sem alcançar o
  tabuleiro todo; vale jogador, bot e espelho do PvP.

## PvP ranqueado e arenas

- **Tela dividida:** oponente **em cima** numa faixa compacta de uma linha
  (avatar, nome, herói/raridade, deck em miniaturas com níveis de mana
  L.1–L.5 e corações — **sem arena/troféus durante o combate**) e o
  tabuleiro dele ao vivo, com a forma de fusão de cada unidade; faixa
  central fina com relógio/corações/próximo chefe; e o jogador **embaixo**
  (tabuleiro maior, cartas do deck, Invocar e herói), com o HUD em faixas
  fora dos tabuleiros. **Arena, troféus (antes → depois e variação) e o
  dano total dos dois jogadores aparecem só na tela de resultado**, lado a
  lado com nome, herói, corações e duração. O tabuleiro do oponente é
  espelho vivo: invocações, fusões, níveis de carta, monstros,
  suporte/Sincronia e vazamentos aparecem dos dois lados.
  **Tabuleiro do oponente espelhado (1.34):** na visão do jogador,
  os monstros do oponente **nascem em cima e descem** pelo caminho
  dele (portal e cristal em cima, fileiras invertidas),
  enquanto os do jogador **nascem embaixo e sobem** — como dois
  campos frente a frente. Vale contra bot e online, incluindo
  unidades/formas, projéteis, efeitos, chefe e a placa de HP do
  chefe (que desce para baixo dele perto do topo). É só a
  apresentação do lado do oponente (`mirroredGeometry`/
  `mirrorOppView` em `js/render.js`): simulação, caminho, tempos
  e regras não mudam e os sprites não são deformados.
- **Formato — PvP POR TEMPO, não por onda:** batalha online em tempo
  real contra outro treinador, cada um no seu tabuleiro, seguindo o
  **mesmo relógio de partida** (`timeline` em `js/pvp.js`). As levas
  nascem em **horários fixos do relógio** (primeira aos 3s; depois a
  cada 12,5s, apertando para 11s após 1 min, 10s após 2 min e 9s
  após 4 min de relógio), com composição gerada pela seed
  compartilhada e **HP/velocidade/tipos determinados pelo minuto do
  relógio e pela arena** — iguais dos dois lados no mesmo instante.
  **Não há contagem de ondas no PvP** (nem no HUD, faixa central
  ou resultado): existe um **único agendador de levas da partida**
  (`spawnIndex` interno e invisível, uma arena única), que entrega
  as mesmas levas aos dois tabuleiros no mesmo tick — contra bot
  e online (anfitrião referência; convidado adota relógio/índice
  e recebe na hora qualquer leva que ainda não tinha, sem pular
  nem duplicar). **Limpar o campo rápido não adianta a próxima
  leva, não paga bônus e não deixa os monstros mais fortes
  antes**; quem não dá conta acumula
  monstros, vaza corações e perde primeiro. Nas arenas iniciais a
  curva de HP por minuto sobe mais depressa (e acelera depois do
  2º minuto), então quem está fraco pode vazar já no primeiro ou
  no segundo chefe e a partida decide em poucos minutos. Cada
  jogador tem **3 corações** (chefão que passa tira 2); monstro que
  passa de um lado vira **monstro de pressão** no tabuleiro do
  oponente, com força do minuto atual do relógio.
  **Sem limite de tempo**: a partida acaba só quando alguém perder os
  3 corações (desistência/desconexão continuam valendo como
  derrota/vitória); a faixa central/HUD mostram o relógio da
  partida e os monstros escalam pelo tempo sem teto até alguém
  cair. Online, o **anfitrião é a referência do relógio**: o
  snapshot carrega `timeline`, `spawnIndex`, próximo horário e a
  arena única da partida; o convidado adota esses valores e
  entrega na hora as levas que o anfitrião já entregou, com as
  mesmas especificações — sem pular, duplicar ou ficar na frente.
  O anúncio de chefe também carrega relógio e índice. Campanha e Cooperativo **ficam como estavam** (ondas
  próprias) — a regra por tempo é do PvP. Valem invocação com mana, fusão,
  cartas até Nv. 5 de mana na partida, herói/habilidade e talentos/formas.
  Pausa e velocidade ficam desabilitadas no PvP; sair é desistir
  (derrota). Desconexão do oponente dá a vitória a quem ficou.
- **Chefes a cada 1 minuto de relógio:** o primeiro com 1:00 de
  relógio de partida e os seguintes **1 minuto de relógio depois de
  cada retomada**, nasce um chefe nos
  **dois tabuleiros** — o mesmo chefe dos dois lados (determinístico
  pela seed, sem repetir o anterior), alternando **mini-chefe**
  (ímpar, tira 1 coração se passar) e **chefão** (par, tira 2,
  habilidade mais rápida/forte). A contagem na faixa de status e na
  faixa central mostra quem vem e em quanto tempo.
  **Absorção:** ao nascer, o chefe **absorve todos os monstros do
  tabuleiro** (em campo e na fila de nascimento), que viram **HP
  extra** dele. O **HP base é idêntico dos dois lados** — mesmo
  chefe da sequência (nº 1, 2, 3...), mesma arena única da
  partida (a do jogador contra bot; a do anfitrião online) —
  nada de escalar por poder do deck, troféus individuais ou
  leva de cada lado. O extra é **só pela quantidade absorvida**:
  cada monstro, em campo ou na fila, vale **2% do HP base**,
  com o extra **limitado a 60% do HP base**. Contar HP restante
  invertia a regra (2 monstros fortes restantes inflavam mais
  que 10 fracos), por isso saiu. **Menos monstros absorvidos =
  chefe com menos HP; mais monstros = mais HP.** Pressão que
  chega durante o chefe/espera fica segurada para a retomada e
  **não** é absorvida, para vazamento do oponente não inflar o
  chefe de quem estava com o campo limpo. O aviso mostra quantos
  monstros foram absorvidos e quanto de HP entrou.
  **Só o chefe em campo:** enquanto ele vive, nenhum outro monstro
  nasce e o **relógio da partida congela dos dois lados** — nada
  acumula para despejar depois, e pressão que chega durante o
  chefe fica segurada até a retomada, sem virar HP do chefe.
  **Espera sincronizada:** quem derrotar o chefe primeiro fica sem
  monstros, esperando (pode invocar, fundir e subir cartas), até o
  outro lado derrotar o chefe dele ou deixá-lo vazar e tirar
  coração; só então o **relógio volta a andar do mesmo ponto para
  os dois** (próxima leva em 1,5s, próximo chefe em 1 minuto de
  relógio) — quem matou rápido não é punido com monstro mais forte
  antes. No online, o anfitrião anuncia a chegada do
  chefe e cada lado absorve os próprios monstros; derrota/vazamento
  e retomada são anunciados no canal (com o snapshot como reserva) e
  o convidado usa cálculo local se o anúncio não chegar em 4s.
  Contra bot, vale a mesma regra nos dois tabuleiros. Campanha e
  Cooperativo mantém o ritmo próprio (chefão na última onda do andar /
  mini-chefe a cada 5 e chefão a cada 10), sem absorção — chefe por
  minuto absorvendo o campo é regra do PvP.
- **Habilidade única de cada chefe** (atrapalha enquanto ele estiver
  vivo; aura acaba quando ele morre/passa, efeito instantâneo fica até
  o jogador se recuperar):
  🎭 **Mr. Mime — Pantomima:** a cada 12s embaralha as posições dos
  seus Pokémon. 🧠 **Mewtwo — Dreno Psíquico:** a cada 15s abaixa 1
  nível da sua carta mais alta na partida (todas no L.1 → rouba 10 de
  mana). 💤 **Gengar — Pesadelo:** a cada 14s faz 2 Pokémon seus
  dormirem por 3s (não atacam). 🚫 **Alakazam — Barreira Psíquica:**
  a cada 16s bloqueia Invocar e subir cartas por 6s. 🔋 **Electrode —
  Curto-Circuito:** a cada 10s rouba 12 de mana. 💗 **Chansey — Cura
  em Massa:** a cada 8s cura a si mesma em 2,5% da vida máxima
  (só o chefe fica em campo).
  🦘 **Kangaskhan — Filhotes:** a cada 12s absorve 3 Cubone
  filhotes e ganha HP (nenhum monstro além do chefe em campo).
  😴 **Snorlax — Ronco Sísmico (aura):** silencia suporte e a
  Sincronia Mental do Mewtwo. ☠️ **Muk — Névoa Tóxica (aura):** seus Pokémon causam
  25% menos dano. 💨 **Arcanine — Fúria Veloz (aura):** ele mesmo anda 15%
  mais rápido (só o chefe fica em campo). O nome/habilidade aparecem na barra
  sobre o chefe, no selo do HUD e no espelho do oponente.
- **Transporte:** Supabase Realtime (presence + broadcast) na mesma base
  gratuita do jogo — lobby de matchmaking e canal por partida, com
  **snapshot do tabuleiro** a cada 800ms e a cada
  invocação/fusão/upgrade/habilidade (unidades, monstros, níveis de
  carta, herói, corações/dano e o relógio/agendador da partida) para o
  espelho do oponente, incluindo até 24 projéteis em voo só como
  visual.
  **Nenhuma tabela nova e nenhum SQL novo**: troféus/arena vão no save
  existente (`game_saves`). Limite honesto: é client-authoritative (sem
  validação no servidor), adequado para uso próprio entre conhecidos;
  o plano gratuito do Realtime tem limites de conexões/mensagens que só
  pesariam com muitos jogadores simultâneos.
- **Busca e bot:** pareamento em fases — nos primeiros 8s só
  oponente da **mesma arena**; depois a busca amplia para **uma arena
  acima ou abaixo** (nunca mais, e só pareia se os dois lados já
  tiverem ampliado; Arena 1 só abre para cima). A tela de busca mostra
  a fase, a contagem até o bot e permite cancelar em qualquer uma.
  A busca é **independente por jogador**: quem já está em partida
  (contra bot ou online) sai do lobby e não bloqueia a busca dos
  outros; pareamento que não confirma em poucos segundos volta a
  procurar (ignorando quem sumiu) ou cai no bot no prazo — ninguém
  fica preso em "conectando". O mesmo vale p/ a busca do Cooperativo. Se nenhum treinador
  aparecer em ~18s, entra um **bot da sua arena**
  (deck só com cartas liberadas até a arena, níveis e ritmo de
  invocação/fusão/upgrade compatíveis, sem mana infinita; nas arenas
  baixas ele começa com menos mana, uma unidade só, cartas no nível 1
  e decisões mais lentas, melhorando gradualmente até a Arena 10),
  valendo
  troféus normalmente. O bot joga numa simulação do tabuleiro dele
  (invoca tentando alinhar Mewtwo se tiver, funde, sobe cartas, usa a
  habilidade, com a mesma mira/suporte/Sincronia do jogador; talentos
  do bot conforme arena/nível, com forma final no espelho) e o
  tabuleiro/deck dele aparecem em cima, igual ao online; os vazamentos
  dele viram pressão no seu tabuleiro, e vice-versa.
- **Arenas e troféus:** todo mundo começa na **Arena 1 com 0 troféus**.
  Vencer ganha troféus e perder tira, conforme a diferença de troféus
  entre os jogadores (base 28, entre 15 e 45; troféus nunca ficam
  negativos). **Proteção da arena menor:** em partida online entre
  arenas diferentes (±1 pelo pareamento), quem está na arena menor
  **não perde troféus** ao perder para a arena maior (resultado
  mostra 0, sem perda — sem ganho, só sem perda); se o menor vencer,
  ganha normalmente com o bônus pela diferença. O jogador da arena
  maior segue a regra comum: perdendo para o menor perde troféus
  normalmente e vencendo ganha o valor reduzido pela diferença.
  Contra bot (sempre da arena do jogador) nada muda. Sem farm: o
  menor não ganha nada perdendo e o maior continua perdendo quando
  perde. Escada: Arena 1 Pallet 0 · Arena 2 Viridian 200 · Arena 3
  Pewter 400 · Arena 4 Cerulean 700 · Arena 5 Vermilion 1000 · Arena 6
  Celadon 1300 · Arena 7 Fuchsia 1600 · Arena 8 Saffron 2000 · Arena 9
  Cinnabar 2300 · Arena 10 Liga Pokémon 2600. Depois da Arena 10 a
  escada continua sem fim nas **arenas de prestígio** da Liga Pokémon
  (Arena 11 · Liga Pokémon II aos 2900, 12 · III aos 3200, 13 · IV aos
  3500, sempre +300 troféus), com prêmio enxuto uma vez por arena
  (💎 20 + 🧩 1 + equipamento épico) e sem carta nova travada além da
  Arena 10; força de monstros/bot/recompensa de partida tem teto no
  nível da Arena 10. Na troca de escada, os troféus do jogador não
  mudam, a arena é recalculada e o prêmio de toda arena alcançada e
  ainda não premiada é entregue uma única vez (registrado em
  `arenaRewardsClaimed`; descer/subir não farma). O hub mostra arena atual,
  troféus, progresso e o que a próxima arena libera. **Campanha e Onda
  Infinita são só recompensas** (moedas, gemas, Fragmentos, cópias) —
  não dão troféus. Migração: quem já jogava mantém campanha, recorde,
  recursos, decks, cartas e talentos; os troféus antigos derivados da
  campanha foram substituídos pelo PvP começando do zero na Arena 1,
  como pedido ("jogadores devem começar na arena 1").
- **Cartas por arena:** o elenco é de Kanto (dex ≤ 151), mais o
  Celebi (dex 251, Arena 7), o Mime Jr. (dex 439, Arena 5) e o
  Xerneas (dex 716, Arena 3), e cada carta libera ao alcançar a arena dela — aparece
  bloqueada com "🔒 Arena X" na coleção/detalhe e baús/loja/recompensas
  só entregam cartas já liberadas. Arena 1: iniciais, Geodude, Pidgey,
  Caterpie (sem épico/lendário) · Arena 2: Swinub, Zubat, Oddish,
  Weedle, **Abra 🔮, Articuno 👑** · Arena 3: Machop, Nidoran♂,
  Poliwag, **Gastly 🔮, Magnemite épico 🔮, Xerneas 👑** · Arena 4: Magnemite, Bellsprout, Tentacool,
  **Scyther 🔮, Zapdos 👑** · Arena 5: Ponyta, Rhyhorn, **Dratini 🔮, Mime Jr. 🔮, Mr. Mime 👑** ·
  Arena 6: Eevee, **Lapras 🔮, Moltres 👑** · Arena 7: **Snorlax 🔮,
  Celebi 👑** · Arena 8: **Aerodactyl 🔮, Mew 👑** · Arena 9:
  **Magikarp 🔮, Mewtwo 👑** · Arena 10: **Charizard Lendário 👑**.
  Ou seja: a partir da Arena 2 já pode vir épico e lendário, com
  épicos e lendários liberando aos poucos até todos na 9/10
  (+ Charizard Lendário em fontes difíceis na A10; exceção: o
  Baú Lendário do Cooperativo sorteia qualquer lendária sem
  filtro de arena).
- **Trilha de Troféus 🏆:** tela própria pelo hub (tocar na arena
  ou botão Trilha), subindo **de baixo pra cima** e abrindo na altura
  do jogador, com plataformas visuais de prêmio e modal de
  informações ao tocar: marco a cada **30 troféus**
  (moedas, cópias, 💎, equipamento, 🧩, baú, crescendo com a altura)
  e faixa de cada arena com troféus, poder recomendado e cartas que
  ela desbloqueia (tocáveis). Resgate **uma vez só pelo recorde de
  troféus** (`pvp.best` + `trophyRoad.claimed` no save): descer não
  farma, quem já tem troféus resgata os atrasados. Nos marcos das
  **Arenas 7, 8, 9, 10 e prestígio**, o prêmio é um **baú de carta
  lendária**: uma lendária aleatória entre as liberadas naquela
  arena (A7: 6 possíveis com o Celebi, A8: 7, A9: 8, A10+: 9 com
  Charizard Lendário); repetida vira cópia, nova entra no Nv. 7.
- **Lendários 👑:** Articuno, Xerneas, Zapdos, Mr. Mime, Moltres,
  Celebi, Mewtwo, Mew e **Charizard Lendário** são **raridade
  lendária**, acima de épico: moldura dourada, atributos reforçados
  e raros de verdade, liberando aos poucos da Arena 2 em diante
  (Articuno 2, Xerneas 3, Zapdos 4, Mr. Mime 5, Moltres 6, Celebi 7,
  Mew 8, Mewtwo 9, Charizard Lendário 10). O elenco tem
  **39 cartas**; carta nova sempre entra no fim da lista para não
  deslocar índices do save. O **Charizard Lendário** é carta separada,
  mais forte que a linha comum (dano 28, mira grupo maior, habilidade
  Chama do Campeão, talentos Mega Charizard X/Gigantamax) — o
  **Charmander continua comum** e o herói Charizard épico continua
  separado. **Carta lendária não é recompensa por subir de arena:**
  adquire-se por **sorte em baú** (chance pequena por carta, subindo
  com a arena e a qualidade do baú — pesos da Arena 10 por carta:
  Poké Baú 🔮 10%/👑 0,1%, Grande 🔮 24%/👑 0,4% + 1 épico
  garantido, Mestre (💎 500) 🔮 35% + 1 épico garantido e
  👑 30% por baú; na Arena 2
  valem 35% do peso épico e 20% do lendário, crescendo até 100% na
  Arena 10; Arena 1 zero) ou **comprando na loja por preço alto**
  (oferta direta rara de lendário liberado por **💎 600**). O
  **Baú Lendário** da loja (**💎 1.000**, a partir da Arena 2, 4
  cartas com 1 épico garantido) tem **50% de chance por baú** de
  trazer 1 lendário liberado na arena. Cópias por carta nos baús
  pagos são poucas (Poké comum ×20/rara ×8/épica ×2, Grande
  ×30/×12/×3, Lendário ×10/×5/×2, Mestre ×12/×6/×2; lendária
  sempre ×1), com no máximo 2 espaços da mesma carta por abertura.
  Carta que já tem cópias para o Nv. 15 sai dos sorteios (1.79).
  Charizard Lendário é o mais
  difícil nos baús da loja: só Arena 10+, como 5% dos acertos
  do Baú Lendário da loja (2,5% por baú), oferta direta
  raríssima de **💎 1.500** ou **Passe nível 30** — nunca em
  baú comum, prêmio de arena ou PvP. **Exceção do
  Cooperativo (1.50):** o baú lendário do Andar 6 e múltiplos
  de 6 sorteia **qualquer lendária, sem filtro de arena**
  (Charizard Lendário incluído, também na Arena 1), sempre
  exatamente 1 carta e mais nada. **Toda carta lendária já vem no nível de
  coleção 7 ao ser adquirida**, pela
  raridade de obtenção; quem já tinha uma abaixo do 7 sobe para o 7
  ao carregar o save, mantendo cópias/talentos. Repetida entrega
  **exatamente 1 cópia** e subir pede 1 cópia p/ o Nv. 8, 2 p/ o 9,
  3 p/ o 10 e assim por diante até 8 p/ o 15 (talentos em
  9/11/13/15).
  Herói lendário não muda. Linhas antigas já
  desbloqueadas continuam utilizáveis mesmo acima da arena atual.

## Conta ADM (testes do dono)

- **Não há botão nem opção de ADM na interface** (nem nas
  configurações ⚙️). O ADM vale só numa **conta separada** do dono:
  se o nome de usuário logado estiver em `GAME_CONFIG.adminUsernames`
  (`js/config.js`), a conta já entra **automaticamente** com moedas,
  gemas e Fragmentos infinitos (carteira mostra ∞), todos os
  Pokémon/heróis desbloqueados no Nv. 15 (talentos liberados p/ testar), todas as fases liberadas,
  talentos/formas liberáveis sem custo e troféus de Arena 10 para
  testar o PvP. Qualquer outra conta joga normal, sem acesso nem
  sinal de ADM. **A conta pessoal do dono não é ADM** e o progresso
  real dela grava normalmente.
- Para ativar a conta ADM separada: o dono cria a conta pelo
  "Criar conta" do jogo com o nome de usuário que quiser, diz qual
  usuário criou, e esse usuário entra em `adminUsernames` +
  republicar. Não há como ativar sem republicar — qualquer
  autoativação seria uma brecha para qualquer um virar ADM.
- Não há senha/segredo no código público: a identificação é a sessão
  autenticada (nome de usuário único, garantido pela tabela
  `profiles`). Limite honesto: o jogo é 100% cliente e o código é
  público — a proteção prática é que só a sessão da conta ADM ativa
  o ADM e o save de cada conta é separado por RLS.
- **Progresso protegido:** ao ativar, o jogo guarda um retrato do
  save da conta ADM e bloqueia autosave local e nuvem; sair da conta
  ou recarregar restaura o save dela exatamente como estava. Os
  testes nunca gravam por cima de save nenhum.

## Amigos, convite no Cooperativo e PvP amistoso (1.34 / 1.49)

- **Botão 👥 Amigos no hub** (selo com pedidos recebidos): lista de
  amigos, pedidos recebidos (Aceitar/Recusar) e pedidos enviados
  (Cancelar), com **nome de exibição (nome escolhido no início do
  jogo)**, `@usuário`, 🏆 troféus, arena e ponto **online/offline**
  por Realtime presence (canal `friends-v1`, sem custo extra).
  **Nunca mostra e-mail de ninguém.**
- **Adicionar:** pesquisar pelo **nome escolhido** (`display_name`)
  ou pelo usuário (mínimo 2 letras) e tocar em **Adicionar** —
  vira pedido pendente; a outra pessoa aceita ou recusa. Remover
  amigo, recusar e cancelar usam o mesmo delete protegido por RLS.
- **Convite:** na tela do Cooperativo, **👥 Convidar amigo** lista
  os amigos (só online recebe convite) para o andar escolhido;
  **🔎 Buscar aleatório** mantém o pareamento atual. O convite vai
  por broadcast no canal de amigos, vale **30s**, mostra quem
  chamou e o andar, trava se o andar estiver bloqueado para o
  convidado e, ao aceitar, os dois entram direto na mesma partida
  (anfitrião simula, como no pareamento online). Recusado,
  expirado ou sem resposta, o anfitrião volta para a tela de
  andares sem travar; o bot aliado continua na busca aleatória.
- **PvP amistoso entre amigos (1.49):** na lista de amigos, o
  botão **⚔️ Desafiar** aparece para amigo **online** (offline
  mostra ⚪ Offline e avisa que precisa estar online). Tocar abre
  a preparação para escolher o deck e enviar o desafio pelo canal
  de amigos (broadcast `pvp-challenge`, sem SQL novo); o amigo vê
  quem desafiou, aceita ou recusa em **60s** (expira sozinho),
  quem desafiou pode **cancelar** (o desafio some da tela do
  outro) e recusar/expirar avisa quem desafiou sem travar
  ninguém. Quem está em partida/busca ou com outro convite na
  tela recusa automaticamente como **ocupado**. A partida é a
  mesma batalha do PvP (tabuleiros espelhados, relógio único,
  chefe a cada minuto, handshake ready/start no canal da
  partida), mas **sem troféus, sem arena, sem recompensa** e sem
  contar para ranqueada, Trilha, missões, passe ou carreira —
  nada de farmar ouro/cristal combinando amistosa. A arena da
  partida é a **menor dos dois**, mesmo com diferença grande de
  arena; as cartas são as do deck de cada um. O resultado mostra
  vencedor, dano/corações dos dois e **"partida amistosa — sem
  troféus"**, com botão **🔁 Revanche amistosa** que volta à
  preparação e envia novo desafio ao mesmo amigo. Busca
  ranqueada e Cooperativo intactos.
- **Online sincronizado (1.41):** convite aceito = mesma sessão
  (id de partida em todas as mensagens), handshake confirmado dos
  dois lados antes da contagem (ready/start reenviados até o ack;
  sem ack o início adia, nunca começa sozinho) e o anfitrião é a
  única fonte de verdade — snapshots numerados a cada 500ms,
  snapshot atrasado é ignorado e o fim de partida é reenviado até
  o parceiro confirmar. O convidado manda ping a cada 2s e os dois
  acompanham a presença na sala: **ficar sem agir não é queda**
  (era o bug da 1.40: 12s sem ação do convidado fazia o anfitrião
  trocar o parceiro por bot e cortar o canal, dessincronizando as
  ondas). Bot só assume após ~25s sem sinal e fora da presença
  (45s se presente mas sem ping), com aviso de conexão instável
  aos 8s e ressincronização ao voltar. A sessão fica guardada no
  aparelho por 30 min: recarregar volta para a mesma partida (o
  convidado recebe o snapshot; o anfitrião reconstrói a simulação
  do último snapshot guardado pelo convidado).
- **Supabase:** precisa rodar o `supabase/setup.sql` atualizado
  uma vez no SQL Editor do projeto — cria a tabela `friendships`
  (RLS: só os envolvidos leem; insert só como pendente pelo
  solicitante; aceite só pelo destinatário; delete pelos
  envolvidos), as funções `search_players`/`my_friends`
  (`security definer`, só para logados, devolvem apenas
  user_id/usuário/nome/troféus/arena — **sem e-mail**) e as
  colunas públicas `profiles.pvp_trophies`/`profiles.arena`
  (atualizadas pelo próprio jogador ao entrar e após o PvP).
  O arquivo é idempotente. Sem rodar o SQL, a tela de amigos
  avisa que está indisponível e o resto do jogo funciona normal.

## Conta, nome de usuário e progresso

- **Login obrigatório:** sem sessão, só aparece a tela de entrar/criar
  conta e o jogo não abre nem salva progresso. Com sessão ativa,
  entra direto na tela inicial. Sair (menu ☰ → Configurações → Sair da conta)
  volta para a tela de login.
- **Criar conta** pede **nome de usuário** (nome da conta no jogo,
  ex.: "Dark"; único, 3–20 caracteres sem espaços), **e-mail** e
  **senha**. **Entrar** aceita **usuário ou e-mail** + senha. O nome
  de usuário é o nome que aparece no hub e para o oponente no PvP;
  dá para trocar o nome de exibição depois em Configurações (menu ☰).
- Por trás, contas novas usam um e-mail interno derivado do usuário
  (`usuario@contas.example.com`) no Supabase Auth e o e-mail de
  verdade fica só na tabela `profiles`, protegida por RLS (cada um
  só lê o próprio perfil). O login por usuário nunca expõe o e-mail
  de ninguém; as funções `username_available` e `username_for_email`
  devolvem só "usuário livre?" e o nome de usuário dono de um e-mail.
  Nenhum e-mail é enviado para o domínio interno — a confirmação de
  e-mail do Supabase Auth precisa ficar **desligada**.
- **Conta antiga (só e-mail):** continua entrando pelo e-mail e, na
  primeira entrada, o jogo pede para escolher o nome da conta (dá
  para deixar para depois). Em Configurações (menu ☰) aparece "Ativar
  login por usuário" para passar a entrar também pelo usuário,
  mantendo o login pelo e-mail.
- Com conta: o progresso fica na tabela `game_saves` e sincroniza
  automaticamente ao mudar. O autosave local (localStorage) é a
  reserva da conta conectada. Não há salvar/carregar manual.
- Ao entrar, se o progresso local e o da conta forem diferentes, vence
  o mais avançado (`progressScore` em `js/save.js`); nada é apagado em
  silêncio.
- **Configurações ⚙️** (menu ☰ no topo do hub): som, vibração,
  efeitos visuais, nome no jogo, como jogar e sair da conta. Som,
  vibração e efeitos ficam salvos no aparelho.
- O botão "Continuar com Google" foi removido ; a função
  `signInWithGoogle` em `js/auth.js` ficou guardada para reativar depois
  (exigiria ativar o provedor Google no Supabase com credencial OAuth do
  Google Cloud e adicionar a URL do jogo às Redirect URLs).

## Configuração única no Supabase (projeto controle-de-gastos)

1. **Tabelas do progresso e dos perfis:** Dashboard do Supabase →
   SQL Editor → colar `supabase/setup.sql` → Run. O arquivo é
   idempotente: a parte de `game_saves` já foi executada em
   22/12/2026; a parte de `profiles` + funções de usuário
   (23/12/2026) precisa ser executada uma vez para o cadastro com
   nome de usuário funcionar por completo.
2. **Confirmação de e-mail desligada:** Authentication → Providers →
   Email → "Confirm email" desligado (o login por usuário usa um
   e-mail interno que não recebe mensagens).

## Aplicativo Android e atualização ao abrir

Existe um aplicativo Android (casca leve em tela cheia) que abre este
jogo e, toda vez que é aberto, verifica se há atualização lendo
`version.json` na raiz do site. No navegador, `js/update-check.js`
faz a mesma checagem e mostra a tela de atualização quando há versão
nova do conteúdo.

Para publicar uma atualização que os jogadores recebam ao abrir:

1. Publique os arquivos do jogo normalmente.
2. Edite `version.json`: suba `contentVersion` (inteiro sempre
   maior), ajuste `contentVersionName` e escreva o `changelog` em
   linguagem de jogador. Use `mandatory: true` só quando a versão
   antiga não puder continuar jogando.
3. Publique o `version.json` junto com o resto.

`minShellVersion`, `apkUrl` e `apkVersionName` servem para aposentar
uma versão antiga do aplicativo: quando `minShellVersion` passa da
versão instalada, o aplicativo avisa e oferece o download do APK
novo em `apkUrl`. O código do aplicativo e o passo a passo de build
ficam fora deste repositório, em
`~/workspace/pokemon-tower-defense-android/`.

Notas visuais: o Moltres usa arte recortada própria em
`assets/moltres.png` (a arte oficial quadrada o deixava pequeno e
apagado na casa) e a página trava zoom de pinça/toque duplo sem
afetar rolagem interna nem arrasto de cartas. O texto da interface
não pode ser selecionado para copiar nem abre menu ao segurar a
tela (só campos de digitar continuam selecionáveis), e a chegada
de chefe/mini-chefe aparece numa placa colorida com a imagem dele,
sem alerta preto. Avisos temporários são plaquinhas pequenas no
topo, com largura e altura máximas fixas — nunca uma bolha escura
sobre o tabuleiro; habilidade de chefe, espera e bloqueio de
Invocar aparecem na faixa central, no selo do HUD e no botão.

## Poses de ataque, símbolos de fusão e Abra suporte (1.59)

- Cada um dos 141 sprites chibi ganhou uma **pose de ataque própria**
  (folhas `assets/sprites-chibi/attack-0/1/2.webp`, mapa
  `CHIBI_ATTACK_MAP`): parado continua imóvel na pose normal; ao
  atacar alterna normal → ataque → normal no ritmo do golpe (giro/
  squash mais leves), herói na habilidade, guardião no disparo e
  monstros alternam as poses no passo. Sem pose de ataque pronta,
  cai na pose única (fallback).
- **Símbolos de fusão novos**, grandes atrás do personagem:
  1 círculo, 2 folha, 3 triângulo, 4 losango, 5 escudo, 6 hexágono,
  7 heptágono com coroa — contorno branco grosso e preenchimento na
  **cor de cada Pokémon** (Celebi verde, Articuno azul claro,
  Charizard laranja); raridade só no selo do nível e num fio externo
  discreto.
- **Abra/Kadabra/Alakazam rebalanceado** como suporte: alvo Primeiro,
  dano base 113 (máx. ~302 no nível 15 de coleção), intervalo 0,58s,
  recarga do herói 6%, troca com recarga de 7s que purifica a carta
  trocada e faz o Abra dormir 2,5s protegido (sem atacar/trocar/
  fundir). **Sem talentos** (save antigo com talento dele é ignorado
  com segurança).
- Aba **Atributos** em cartões azul/ciano com ícone, rótulo, valor e
  ganho em amarelo, para cartas e heróis.

## Troca do Abra sem custo de mana (1.60)

- A troca de lugar da linha **Abra/Kadabra/Alakazam** passou a custar
  **0 de mana** para jogador, bot do PvP e cooperativo. Recarga de 7s,
  purificação da carta trocada, sono de 2,5s e bloqueios continuam iguais.

## Tela inicial limpa + menu único (1.61)

- Hub redesenhado para respirar: recursos compactos no topo,
  perfil + arena/troféus em faixa enxuta (progresso para a próxima
  arena), herói + deck de 5 num bloco único bem espaçado, PvP
  Ranqueado em destaque e Campanha/Cooperativo lado a lado com
  subtítulo curto. Navegação inferior mantida.
- **Um menu só** (`#homeMenuBtn` → `#homeMenuOverlay`) agrupa
  Missões, Passe, Trilha, Carreira e Amigos, cada um com selo de
  resgate/pedido; o botão do menu mostra o total pendente
  (incluindo pedidos de amizade). Nenhuma função some — só agrupa.
  (Na 1.62 o menu saiu do meio da tela: ficou só o ícone ☰ no
  topo, no lugar da engrenagem, e Configurações entrou nele.)
- Sem rolagem no hub e sem corte em 360×640, 390×844 e 360×560
  (regras compactas por altura no fim de `css/styles.css`).

## Forma de fusão legível + habilidade na foto (1.62)

- **Sem número embaixo**: o selo numérico do nível de fusão saiu.
  As 7 formas (círculo, folha, triângulo, losango, escudo,
  hexágono, heptágono com coroa) ficaram maiores, ocupando quase
  toda a casa, com contorno bem grosso e preenchimento saturado
  na cor de cada Pokémon — o nível se identifica só pela forma,
  inclusive ao selecionar/arrastar (forma um pouco maior).
- **Sem botão Sacrifício e sem texto "sem mana"**: cartas sem
  nível de mana (Moltres hoje; futuras pelo mesmo caminho
  `hasNoManaLevel`/`activateDockAbility`) ativam a habilidade
  **tocando na foto no dock**, como quem sobe de nível. Sobre a
  foto aparecem selo 🔥, varredura de recarga e a linha compacta
  de cantos/almas; tocar sem estar pronta avisa o motivo
  (recarga/cantos vazios) sem consumir. Vale campanha, PvP e
  Cooperativo (convidado avisa na hora; anfitrião aplica); o bot
  segue usando a habilidade como antes.
- **Menu só nos três riscos ☰ do topo**: o botão grande do meio
  da tela inicial saiu e a engrenagem também — no lugar dela fica
  só o ☰ (com selo de pendências). O menu agrupa Missões, Passe,
  Trilha, Carreira, Amigos **e Configurações** (som, vibração,
  efeitos, nome no jogo, como jogar e sair da conta), deixando o
  hub ainda mais limpo.

## Tabuleiro maior + Sacrifício vazio + modal limpo (1.63)

- Casas maiores (112×100; Cooperativo 112×84) e forma/sprite um pouco
  menores: vizinhos não se sobrepõem e o nível de fusão continua
  identificável só pela forma, sem número.
- Moltres no dock sem texto: só selo 🔥, varredura de recarga e brilho
  quando pronto. Tocar na foto ativa o Sacrifício mesmo sem Moltres nos
  quatro cantos: entra em recarga e nada acontece (sem almas, bônus,
  guardião ou mana). Vale jogador e Cooperativo; o bot só usa com
  Moltres nos cantos.
- Modal do PvP Ranqueado limpo: arena/troféus, quanto falta para a
  próxima arena, recorde V/D, escolha/montar decks e Procurar oponente.
  Campanha/Cooperativo/amistoso no mesmo espírito, mantendo deck,
  fase/andar e recompensas essenciais.

## Atualização troca todos os arquivos (1.64)

- Causa do bug "modal antigo continua": só o HTML era recarregado com
  `?v=`; CSS, JS e folhas de sprite iam sem versão e o aparelho
  (navegador/WebView) reaproveitava o cache velho, mesmo após aceitar
  a atualização obrigatória.
- Agora TODOS os assets locais levam `?v=<contentVersion>`:
  `css/styles.css` e os 30 `js/*.js` no `index.html`, e as folhas
  `assets/sprites-chibi/sheet-*.webp`/`attack-*.webp` e
  `assets/moltres.png` via `ASSET_V` (`js/utils.js`/`js/anim-sprites.js`),
  derivado de `window.GAME_CONTENT_VERSION` embutido no `index.html`.
- `js/update-check.js` compara a versão publicada também com a versão
  embutida na página: HTML velho em cache se autocorrige pedindo a
  atualização, mesmo se o registro local já dizia estar atualizado.
- **Checklist de cada publicação:** subir `contentVersion` no
  `version.json`, trocar `GAME_CONTENT_VERSION` e todos os `?v=` do
  `index.html` para o mesmo número. Login e save intactos; sem APK novo
  (a casca já limpa o cache ao aplicar atualização e carrega `?v=`).

## Mime Jr. + Mr. Mime + Magnemite Engenheiro (1.65)

- Três cartas novas no FIM do elenco (índices 35/36/37; save antigo
  carrega, cartas entram bloqueadas, decks intactos):
  - **Mime Jr. épico** (Arena 5, suporte psíquico, sem talentos):
    dano 81 +15/nível, intervalo 1s, recarga do herói 6% +0,5%.
    **Mímica**: funde com QUALQUER unidade do mesmo nível de fusão
    nos dois sentidos (resultado aleatório do deck no nível seguinte;
    efeitos de fusão da outra unidade disparam — Sinal de Gelo,
    almas do Moltres). Nível diferente e coroa (7) não fundem.
    **Com Mr. Mime no mesmo deck, a Mímica sempre falha** (só
    Mime Jr.+Mime Jr. funde normal).
  - **Mr. Mime lendário** (Arena 5 desde a 1.66; na 1.65 era Arena 6 — suporte psíquico, nasce Nv. 7,
    cópias 1/2/3...): dano 61 +13/nível, intervalo 1s, recarga do
    herói 5% +0,5%. **Cópia do Palco**: arrastar sobre unidade do
    mesmo nível de fusão transforma ele em cópia dela na casa dele
    (a espécie da unidade muda; suporte/nevasca/alinhamento etc.
    valem como a copiada), com dano reduzido: −27% no Nv. 7,
    melhorando 4 pontos por nível até −5%. Dura até fundir ou ser
    movido pela troca do Abra (aí volta a Mr. Mime). Cada cópia dá
    1 carta de baralho; período adaptado de "onda" para 60s em todos
    os modos: 3 cartas no período = +20% de dano do time e +10% de
    mana no período seguinte (cartas zeram a cada período).
    Talentos: Objetivo do Palco (meta 2 cartas), Arte da Imitação
    (0 ou >3 cópias: +25% de dano crítico de todos), Pancada do
    Bobo (ao copiar, martelo em monstro aleatório: 10% da vida
    atual em área, teto 3% da vida máxima em chefão e 5% em
    mini-chefe), Truques do Transmorfo (cópia volta após 20s; 5
    cartas viram mana = custo atual de Invocar), Apresentação
    Magistral (40% de carta extra), Brinquedo Surpresa (fundir
    cópia gera armadilha 15s no caminho: quem passa recebe +15% de
    dano por 2s e não usa habilidade de chefe por 2s, uma vez por
    monstro) e Nv. 15 Copiar e Colar (forma superior: copia mesmo
    nível ou inferior, assumindo o nível da copiada).
  - **Magnemite épico** (Arena 3 desde a 1.66; na 1.65 era Arena 6 — dano elétrico, carta SEPARADA do
    Magnemite raro de suporte já existente — mesma espécie, papel
    diferente, como o Charizard Lendário): dano 145 +11/nível (rebalanceado na 1.67),
    intervalo 0,56s −0,02s/nível (piso 0,40s), recarga do herói 6,5% +0,5%.
    **Vínculo Magnético**: Magnemites épicos vizinhos em cruz
    (ortogonal; diagonal não) formam um vínculo; cada Magnemite a
    mais no grupo aumenta o dano de TODOS do grupo em 8,5%
    (+0,5%/nível), com teto de 12 conexões contadas (visual:
    faísca tracejada entre vizinhos). Talentos: Rajada Incendiária
    / Recarga Rápida (peça ao surgir o primeiro Magnemite e a cada
    30s: um Magnemite aleatório e os vizinhos Magnemites ganham
    ataque em área 40% ou +70% de velocidade por 10s), Tela
    Protetora (35% de a peça criar escudo que bloqueia um
    dormir/congelar), Otimização (bônus máximo já com 10
    vinculados), Prorrogação (15% de ricochete em outro Magnemite;
    35% de peça quando um chefe aparece), Falange (13+ vinculados:
    bônus de conexões +30% e +5% de dano crítico) e Nv. 15
    Progresso (forma Magnezone desde a 1.67: cada fusão também gera peça; a peça
    tem 10% de subir +1 nível de fusão do Magnemite alvo).
- Entram em baús/loja/coleção/deck/bot como as demais da raridade
  (pools por arena/raridade); Mr. Mime nunca é prêmio de subir de
  arena e entra no pool do baú lendário do Cooperativo (qualquer
  lendária). Bot copia, usa Mímica (respeitando o bloqueio com
  Mr. Mime), invoca Magnemite preferindo casas vizinhas e usa
  vínculo/peças. Cooperativo online: host valida cópia e fusão com
  Mímica do parceiro; snapshots levam cópia/escudo/peça.
- Sprites chibi próprios (parado + ataque + formas Nv. 15) nas
  folhas sheet-2 (expandida p/ 2048×768)/attack-2, chaves `439`,
  `122-form`, `81-engineer`, `82-engineer`, cores de símbolo
  rosa/roxo e amarelo-aço. Derivados dos chibi existentes com
  detalhes (Mime Jr. bebê rosa, Mr. Mime de coroa, Magnemite de
  capacete de engenheiro, Magneton com faísca).
- Versão 1.65 obrigatória, contentVersion 66, todos os `?v=66`
  (checklist da 1.64). Sem APK novo, nenhum SQL novo.

## Magnemite na Arena 3 + Mr. Mime na Arena 5 (1.66)

- O **Magnemite épico** (índice 37) passa a liberar na **Arena 3**
  (era Arena 6 na 1.65): baús, loja, recompensas e bot já podem
  trazê-lo a partir da Arena 3; antes disso, não.
- O **Mr. Mime lendário** (índice 36) passa a liberar na **Arena 5**
  (era Arena 6 na 1.65): baús, loja, recompensas e bot já podem
  trazê-lo a partir da Arena 5; antes disso, não (o Baú Lendário do
  Cooperativo segue sorteando qualquer lendária, de qualquer arena).
- Quem já tinha desbloqueado qualquer uma das duas mantém a carta.
  Mime Jr. segue na Arena 5.
- Versão 1.66 obrigatória, contentVersion 67, todos os `?v=67`
  (checklist da 1.64). Sem APK novo, nenhum SQL novo.

## Magnemite rebalanceado + evolução (1.67)

- **Dano corrigido**: o Magnemite épico estava com DPS ~3× o do
  Moltres lendário (772 de dano a cada 0,42s no Nv. 8). Agora é
  **145 +11/nível**, intervalo 0,56s −0,02s/nível com piso de
  0,40s: DPS individual ~73–76% do Moltres no mesmo nível de
  coleção (Nv. 7: 211/0,44s ≈ 480 contra 654; Nv. 15: 299/0,40s
  ≈ 748 contra 1.018). O forte dele continua sendo o **vínculo**
  em grupo. Mime Jr. (291 de DPS no Nv. 15) e Mr. Mime (243)
  conferidos: seguem bem abaixo dos equivalentes, sem mudança.
- **Evolução em batalha** como as outras linhas: fusão 1–2
  Magnemite, 3–5 **Magneton**, 6–7 **Magnezone**, sempre com
  capacete/engrenagem de engenheiro (chaves `81-engineer`,
  `82-engineer`, `462-engineer`, parado + ataque nas folhas
  sheet-2/attack-2), sem confundir com o Magnemite raro. A forma
  de talento Nv. 15 virou **Magnezone** Incendiário/Turbo (ids
  mantidos, save intacto). Mime Jr. e Mr. Mime não evoluem um
  para o outro: são cartas separadas (épica e lendária), como
  Scyther/Lapras repetem a forma Alfa/Supremo.
- Intervalo no detalhe agora com 2 casas (0,42s, ganho −0,02s).
- Versão 1.67 obrigatória, contentVersion 68, todos os `?v=68`
  (checklist da 1.64). Sem APK novo, nenhum SQL novo.

## Vínculo do Magnemite visível (1.68)

- Referência em vídeo do Jefferson: engenheiros ligados com brilho
  ciano nas casas e nós luminosos amarelos nas unidades.
- Antes havia só uma faísca tracejada desenhada atrás das unidades,
  que sumia atrás dos sprites. Agora, Magnemite vinculado ganha
  **contorno ciano brilhante na casa** e cada par de vizinhos
  ortogonais é ligado por um **raio elétrico** (ciano por fora,
  amarelo no meio, branco no centro) com **nós luminosos** nas
  pontas e no meio do feixe, desenhado depois das unidades só nas
  bordas entre as casas, sem tampar os rostos. O raio treme de leve
  (8 quadros/s) e pulsa; a unidade parada continua imóvel.
- Vale jogador, bot/oponente espelhado e Cooperativo (cada lote
  liga só os seus). Diagonal e isolado não ligam. Só visual,
  nenhuma regra mudou.
- Versão 1.68 obrigatória, contentVersion 69, todos os `?v=69`
  (checklist da 1.64). Sem APK novo, nenhum SQL novo.

## Tela de Talentos refeita (1.69)

- Aba Talentos no layout da referência do Jefferson: cabeçalho azul
  **"Info / Talentos"** com a miniatura da carta, **caixa de
  descrição do talento selecionado logo abaixo** (números em azul)
  e **setas ‹ ›** para navegar entre os talentos sem alternar nem
  gastar nada.
- **Árvore compacta numa tela só, sem rolagem**: ícones pequenos dos
  dois lados com o **nome embaixo** (branco com contorno escuro,
  legível), linhas ligando ao eixo central, marcos nas formas
  (triângulo 9, quadrado 11, hexágono 13, emblema 15) e **linha
  verde-limão no lado escolhido** (horizontal e eixo entre fileiras
  liberadas); lado não escolhido apagado, bloqueados em cinza com
  cadeado. **Nível só no marco do meio** — sem "Nv." embaixo de
  cada ícone — e **sem ícone de quebra-cabeça** na tela nem na aba
  Talentos (custo/saldo como "fragmentos" por extenso).
- Rodapé curto no espírito da referência ("Os Talentos estarão
  disponíveis a partir do nível X", com custo e saldo) e botão de
  reset compacto quando há fileira liberada.
- Mecânica intacta: dois caminhos 9/11/13/15, liberar com
  fragmentos pelo botão da descrição, alternar só clicando no outro
  lado de fileira liberada, sem confirmação e sem textos de
  alternar grátis; marca de talento fora de campo inalterada.
  Descrições longas rolam só dentro da caixinha do topo, sem cortar
  a árvore.
- Versão 1.69 obrigatória, contentVersion 70, todos os `?v=70`
  (checklist da 1.64). Sem APK novo, nenhum SQL novo.

## Zapdos — Cadeia de Cargas, Professor e Megawatt (1.70)

- **Zapdos lendário refeito** (Arena 4, dano elétrico, alvo
  **Primeiro**, nasce Nv. 7 e cópias como as outras lendárias):
  **311 de dano** no Nv. 7, intervalo **0,6s**, **351 de dano por
  carga**, máximo de cargas **1** na fusão 1 e recarga do herói
  **4%**. Crescimento adaptado à economia lendária daqui:
  **+32 de dano, +42 por carga e +0,5% de recarga por nível**
  (Nv. 15: 567 de dano, 687 por carga, recarga 8%). Sem carga, o
  DPS de alvo único fica abaixo do Moltres no mesmo nível
  (Nv. 7: ~518 contra ~654; Nv. 15: ~945 contra ~1.019); a força
  dele é a cadeia em vários alvos e o estado carregado.
- **Cadeia de Cargas:** ataca o primeiro da fila e **4 alvos
  adicionais** com **metade do dano** em cada um. Quando uma
  unidade **funde ou sobe de nível de fusão numa casa ao redor**
  (8 direções, inclusive diagonais — adaptação registrada), cada
  Zapdos vizinho recebe **1 carga**, sem contar a unidade que
  resultou/subiu naquela casa. Celebi subindo uma carta e peça
  do Engenheiro subindo a fusão também contam; cópia do Mr.
  Mime, troca do Abra, invocação e Sacrifício do Moltres não.
  Máximo de cargas = nível de fusão (1 até 7 na coroa). Com
  cargas **iguais à fusão**, fica **⚡ CARREGADO**: dano total
  nos 4 adicionais e **+25% de dano**. Ao **perder 1 nível de
  fusão**, perde **1 carga**. O dano por carga não usa o
  multiplicador exponencial da fusão (para a coroa não
  explodir); usa nível de mana, talentos/forma, suporte/time,
  aura de chefe e redução de cópia. Contador **⚡ cargas/máximo**
  e selo **⚡ CARREGADO** em campo, sem marca de talento.
- **Talentos novos, fileiras já pagas preservadas** (mesma
  fileira/lado do save):
  - Esquerda: **Cadeia Elétrica** (dano nos adicionais +1,5% por
    nível de fusão proporcional aos Zapdos ligados ao redor,
    máximo contando 8 e teto de +60%), **Eletrólise** (fusão
    perto: 50% de remover efeitos negativos de até 2 Zapdos),
    **Alta Tensão** (cada Zapdos carregado +6% de dano de todos
    os Zapdos, teto de +60%).
  - Direita: **Professor** (surge ao lado do herói por 45s quando
    um Zapdos funde e não há Professor ativo; não ocupa casa e
    não ataca; +4% de dano de todos os Zapdos por carga, 0,5%
    após 80 cargas, teto de +120%; recebe 1 carga quando um
    Zapdos fica totalmente carregado, mesmo expirado a carga
    fica bancada e volta quando ele ressurgir), **Sobrecarga**
    (carga acima do limite vai com 100% de chance para um
    Zapdos aleatório sem cargas; se todos tiverem carga, perde),
    **Ataque do Raio** (10% de chance, uma vez por ataque e só
    no alvo principal, de lançar raio de 200% do ataque).
  - **15 Megawatt** (forma superior nos dois lados, sprite
    próprio `145-megawatt` parado + ataque nas folhas
    sheet-2/attack-2): Zapdos carregado em fusão 7 tem **35% de
    chance** de carga extra ao ganhar carga acima do limite
    (+20% de dano próprio enquanto carregado na coroa) e
    carregados ganham **+4% de crítico** (teto geral de crítico
    respeitado). Bônus de tabuleiro (Alta Tensão + Professor)
    somam entre si, sem multiplicar, para não quebrar
    chefes/PvP.
- Bot usa Zapdos/cargas/Professor/talentos e invoca perto de
  Zapdos; cooperativo sincroniza cargas/carregado/carga extra/
  Professor (snapshot, espelho, resume e takeover); espelho
  online do PvP mostra os mesmos estados. Info/Atributos/
  Talentos, sinergias do deck e ajuda explicam em linguagem de
  jogador. Save antigo não quebra: índice, arena e fileiras de
  talento do Zapdos foram mantidos.
- Versão 1.70 obrigatória, contentVersion 71, todos os `?v=71`
  (checklist da 1.64). Sem APK novo, nenhum SQL novo.

## Habilidades dos heróis — 4 investíveis + Segundo Vento (1.71)

- **Molde novo para todos os heróis** (elenco/raridades/
  equipamentos/save preservados; herói continua sem atacar
  constantemente): cada herói tem **4 habilidades investíveis +
  Segundo Vento**. A 1ª é a **principal** (botão circular em
  batalha, com recarga); as outras são passivas/condicionais.
  Desbloqueios por **pontos investidos no total**: 1ª/2ª abertas,
  **3ª com 30, 4ª com 60, Segundo Vento e efeito adicional de
  cada habilidade com 80**.
- **Pontos de habilidade (a conta):** **10 ao obter o herói
  (Nv. 1) + 7 por nível de coleção acima do 1** → Nv. 5 = 38,
  Nv. 10 = 73, **Nv. 15 = 108**. O máximo investível de cada kit
  passa disso (Pikachu 165, Venusaur/Blastoise 125,
  Charizard/Gengar 130, Dragonite 115), então sempre há escolha
  real e não dá para maxar tudo. Investir (botões **Atualizar** /
  **+10** por parâmetro, com `x/máx`, valor atual → próximo e
  descrição) e **resetar é grátis fora de batalha**, na aba
  **Habilidades** do detalhe do herói (ícones das 5 habilidades
  embaixo, requisito de desbloqueio e efeito adicional de 80
  pontos descritos). Estado salvo em `META.heroes[id].skills`
  (`{skillId:{paramId:pontos}}`), sanitizado na importação
  (máximos, desbloqueios e orçamento do nível); **save antigo sem
  o campo entra sem pontos investidos, com os do nível livres** —
  nível/cópias/ouro intactos.
- **Segundo Vento** (valores por raridade): comum restaura
  **30%** da recarga com **15%** de chance; raro **40%/20%**;
  épico/lendário **60%/25%**; intervalo mínimo de **20s** entre
  ativações. Só com 80+ pontos investidos.
- **Pikachu comum (Capitão):** principal coloca **barril elétrico**
  no caminho (HP próprio escalando com o herói; bloqueia monstros,
  **chefão destrói em ~3s e nunca fica travado**), buffa
  dano/velocidade do time enquanto de pé e **explode em área** ao
  cair/expirar. Passivas: dano/crítico do time (Âncora de Choque),
  **Técnica Secreta** (a cada 250 de mana gasta — 180 com 80 pts —
  próximo barril reforçado e explosão devolve mana/recarga) e
  **Fúria do Capitão** (bônus do time quando mini-chefe/chefão
  entra; +25 de mana ao derrubar chefe).
- **Venusaur/Blastoise raros (Enganador, mana):** principal prende/
  empurra todos os monstros e, por alguns segundos, **rouba parte
  da mana recebida pelo outro jogador de todas as fontes no PvP**
  (teto 30%; a vítima desvia e o montante volta ao atacante por
  broadcast validado; contra bot aplica direto), **copia** parte
  da mana do parceiro no cooperativo e da própria na campanha;
  mana recebida aumenta durante o efeito (+25% com 80 pts).
  **Frasco** a cada **300 de mana gasta** (escala adaptada da
  economia daqui) ou quando um mini-chefe surge: dano em área,
  poça que desacelera 5s, monstros atingidos concedem mais mana
  ao morrer e mana gerada na hora. **Benefício Mútuo**: chance de
  devolver parte (tudo, com 80 pts) da mana da invocação.
  **Técnica Secreta**: bônus de dano do time + mana ao ativar.
  Venusaur rouba mais e cura coração; Blastoise empurra mais e o
  frasco bate/desacelera mais — nenhum domina o outro.
- **Charizard/Gengar épicos (Sereia, bolha):** principal atinge
  todos os monstros e dá **bolha** a unidades (proteção contra 1
  efeito negativo, +dano, **passa a vizinhos na fusão**, gera mana
  ao estourar; com 80 pts a bolha do Charizard explode e a do
  Gengar assombra com lentidão). **Defesa Oculta** remove efeitos
  negativos periodicamente (consumindo/dando bolha; com 80 pts,
  +15% de mana por 10s ao limpar, no máximo a cada 40s).
  **Surto**: velocidade na bolha + chance de surgir com bolha.
  **Bênção**: crítico/dano crítico na bolha.
- **Dragonite lendário (Necromante):** **arrastar unidade até o
  retrato do herói transforma em lacaio** (1 a cada 5s; ataca ao
  lado do herói, dano aumentado perto do Guardião, abate
  instantâneo só em monstro pequeno). Principal cria o **Guardião
  Espectral** no caminho por 25s seguindo o primeiro monstro, com
  dano em área e chance de abate instantâneo **nunca em
  mini-chefe/chefão**; no PvP **paralisa unidades inimigas**
  (bolha protege) e aplica **Maldição da Fraqueza** (velocidade
  inimiga menor; no coop, aliadas mais rápidas); na campanha/coop
  **segura a onda** por 6s (pequenos param, mini-chefe anda a 35%,
  chefão a 60% — ninguém trava). **Toque da Morte**: fusões geram
  **Almas** que aumentam o dano do lacaio (e do Guardião com 80
  pts). **Encantamento Necrótico**: fusão pode invocar espírito
  que **reduz a fusão de unidade inimiga no PvP** e **aumenta
  aliada no coop** (limites e recarga próprios).
- **Motor compartilhado** (`js/hero-skills.js`) para jogador, bot
  do PvP (alocação sensata de pontos conforme o nível; usa
  barril/roubo/bolha/lacaio) e parceiro do cooperativo (bot
  aliado ou humano via ações validadas, incluindo `lacaio`).
  Cooperativo sincroniza bolhas/barril/frascos/Guardião/lacaio/
  Almas no snapshot dos dois lados (convidado restaura a visão);
  espelho online do PvP mostra os mesmos estados e a bolha nas
  unidades. Efeitos cruzados do PvP vão por broadcast `heroFx`
  com valores validados/clampados no recebimento; partida antiga
  sem o campo/evento não quebra. Conta ADM de testes recebe
  pontos investidos no Nv. 15 para testar os kits.
- Balanceamento: principal nova bate menos que a antiga em todos
  de uma vez (o resto do kit compensa); lendário forte sem apagar
  lendárias de carta; comum útil desde o começo (barril + crítico
  do time). Tetos anti-chefe em bloqueio, paralisia, onda segurada
  e abate instantâneo.
- Versão 1.71 obrigatória, contentVersion 72, todos os `?v=72`
  (checklist da 1.64). Sem APK novo, nenhum SQL novo.

## Detalhe limpo + talento 15 único (1.72)

- **Aba Atributos só com cartões azuis de números** (tipo,
  categoria, alvo, dano, intervalo, crítico, dano bônus, recarga
  do herói, DPS e números especiais da carta/herói). Os cartões
  brancos de texto (Habilidade exclusiva, Efeito completo,
  Talentos, Na partida e equivalentes) saíram de todas as cartas
  e heróis — esse conteúdo continua completo na aba **Info**.
- **Aba Talentos igual à referência**: descrição inteira do
  talento selecionado no topo, sem cortar; fileiras 9/11/13 com
  escolha esquerda/direita ligadas aos marcos do meio (nível só
  no marco); **talento do Nv. 15 é um só**, no centro, com as
  asinhas dos lados e o 15 no meio do nó. Alternar continua só
  clicando, sem confirmar; sem ícone de quebra-cabeça.
- **Unificação do Nv. 15 sem perda**: def única `r4:center`;
  save antigo com `talents[4]` left/right mantém a fileira paga
  e a forma/sprite daquele lado (`talentFinalFormSide`), liberação
  nova grava `"center"` e usa a forma única. Os efeitos dos dois
  lados antigos foram unidos em `mergeFinalFormFx` (maior
  multiplicador de cada um, nenhum efeito especial perdido).
  Bot do PvP gera o 15 como `"center"`.
- **Detalhe da carta/herói em tela cheia** (100vw × 100dvh) com
  rolagem interna do corpo: Carta/Atributos/Talentos/Info (e
  Equip./Habilidades dos heróis) legíveis no celular, sem texto
  cortado nem sobreposição; botões Usar no Deck/Atualizar
  grudados embaixo da rolagem e abas sempre visíveis.
- Versão 1.72 obrigatória, contentVersion 73, todos os `?v=73`
  (checklist da 1.64). Sem APK novo, nenhum SQL novo.

## Layout no PC sem esticar (1.73)

- Causa do print de 27/12/2026 no navegador do PC: a 1.72 pôs o
  detalhe da carta em `100vw`, então a aba Talentos esticava de
  ponta a ponta no monitor (nós longe do eixo, linhas enormes),
  enquanto hub, batalha e login já eram uma coluna de
  `--app-width` (560px) centralizada.
- Correção só de CSS: detalhe da carta/herói em tela cheia no
  celular, mas nunca mais largo que a coluna do app — no PC fica
  centralizado com fundo discreto ao redor, igual às outras
  telas. Árvore de talentos compacta de novo (nós perto do eixo,
  linhas curtas, nomes sem sobreposição, descrição inteira no
  topo, talento 15 único no centro com asinhas) e preenchendo a
  altura da coluna sem vazio embaixo no monitor alto; em tela
  baixa o corpo do detalhe rola por dentro.
- Conferência das outras telas no PC: hub/coleção/baús/loja já
  viviam na coluna de 560px; batalha e navegação inferior idem.
  Modal largo de baú, toast e chip de chefe ganharam teto na
  mesma largura para nada esticar além da coluna.
- Versão 1.73 obrigatória, contentVersion 74, todos os `?v=74`
  (checklist da 1.64). Sem APK novo, nenhum SQL novo, nenhuma
  regra/economia/save alterado.

## Sprite do Zapdos carregado (1.74)

- Pedido de 27/12/2026 com imagem do Tesla carregado: sprite
  chibi nova do **Zapdos carregado** (parado + ataque), gerada a
  partir do Zapdos atual no estilo aprovado — olhos ciano
  brilhando, arcos/faíscas ciano ao redor das asas e da crista,
  pontas das penas azul-marinho, orbes de energia nas pontas das
  asas, pose imponente, sem bobinas. Chave `145-charged` nas
  folhas `sheet-2.webp`/`attack-2.webp` (fundo branco removido,
  conferida sobre fundo de tabuleiro verde/areia em tamanho de
  casa).
- Em campo, Zapdos com cargas iguais ao nível de fusão usa a
  sprite carregada; ao descarregar volta à normal. Vale jogador,
  bot/oponente espelhado do PvP, cooperativo (dois lotes) e
  arrasto — todos já levavam `zapdosCharged`/cargas na view, a
  troca é centralizada em `zapdosChargedChibiKey` no
  `js/render.js`, com pré-carga da folha para não piscar.
  Contador de cargas, anel e selo ⚡ CARREGADO mantidos.
- **Megawatt + carregado:** variante própria
  `145-megawatt-charged` (parado + ataque, bobinas/orbes visíveis
  com arcos mais fortes e olhos ciano), para a forma do talento
  15 continuar distinguível; símbolo de fusão dourado nessa
  variante e ciano no carregado comum.
- Versão 1.74 obrigatória, contentVersion 75, todos os `?v=75`
  (checklist da 1.64). Sem APK novo, nenhum SQL novo, nenhuma
  regra/número/save alterado.


## Zubat épico, núcleos de elemento, inventário, rebalanceamento e Mewtwo Monge (1.75)

Atualização obrigatória (`contentVersion 76`). Sem APK novo e sem SQL
novo: o progresso continua JSON na conta e o save antigo migra sozinho.

### Zubat épico estilo Vampiro

- Mesmo índice 7 do elenco (quem já tinha mantém carta, nível, cópias e
  deck), agora **épico da Arena 4**, suporte, alvo Primeiro, com núcleo
  **venenoso** nos talentos. Linha visual Zubat → Golbat → Crobat.
- Atributos: dano 133 +20/nível, ataque a cada 1,4s, **mordida** a
  cada 7,3s (−0,1s/nível, piso 5,9s), recarga do herói −6,5%
  (+0,5%/nível) e **+2 de mana por mordida** (5% no print virou 2 na
  nossa escala de mana).
- Sem talento, a mordida é simples e útil: morde aliado da mesma classe
  de fusão ou menor; o aliado mordido e o Zubat ficam **empoderados**
  (+25% de dano por 10s) e gera 2 de mana.
- Talentos 9/11/13 + 15 único: **Saturação Sanguínea** (15s, +15% de
  dano por classe em monstros mordidos, pausa de 20s após 2 mordidas
  caindo para 1s ao fundir), **Ira Sanguinária** (mordido perde 1
  classe, Zubat +400% dano/velocidade e área no primeiro alvo, teto em
  chefes), **Enxame Faminto** (revoada em todos, 1% da vida atual com
  teto em chefes, drena mana), **Sede Insaciável** (infecção/roubo de
  mana; campanha/coop copia mana do aliado), **Mordida Venenosa**
  (+35% de dano de veneno), **Laço de Sangue** (−10% de armadura por
  empoderado, teto −30%) e **Crobat Lorde** no 15 (sprite próprio
  parado+ataque; a cada 20s um Zubat vira Lorde, ao morder ergue a
  Criatura — acelera monstros do adversário no PvP, desacelera no
  cooperativo — e perde o status).
- Bot morde/empodera; cooperativo e espelho online sincronizam
  mordida, empoderado, infecção, Lorde e Criatura.

### Núcleos de elemento (fim dos fragmentos/quebra-cabeça)

- A moeda 🧩 saiu da interface. Talentos custam **núcleos do elemento
  da carta** (Zubat venenoso, Zapdos elétrico, Moltres fogo, Mewtwo
  psíquico...), custos **5/10/18/30 por fileira** desde a 1.82 (antes 2/3/5/8);
  reset devolve núcleos do mesmo elemento, só o que foi pago.
  Fileiras já pagas são preservadas.
- Cada núcleo é uma **bola colorida com o símbolo do elemento**
  (18 elementos), legível em tamanho pequeno, com nome e quantidade.
- **Migração justa:** cada fragmento antigo vira **1 baú de escolha de
  núcleo** (o jogador escolhe o elemento, em vez de receber aleatório);
  save sem o campo ganha 3 baús. Nenhum talento liberado é perdido.
- Prêmios que davam fragmentos agora dão **núcleo aleatório** (mostrando
  qual caiu) ou **baú de escolha**: missões, Passe (Nv. 20/25/30),
  subir de arena/prestígio, Trilha a cada 600 troféus, Carreira, baús
  da loja, campanha (1ª vitória fase ≥3). Loja: núcleo aleatório por
  💎50 e baú de escolha por 💎80.
- **Setinha verde** ao lado dos recursos abre o inventário completo:
  ouro, cristais, troféus, cartas/heróis, cópias de herói, os 18
  núcleos com bola/nome/quantidade e cartas que usam, baús de escolha
  guardados (botão para abrir e escolher o elemento) e equipamentos.

### Rebalanceamento de dano por raridade

Método: DPS de alvo único = dano de coleção × ataques/s, sem fusão,
mana ou talentos, nos níveis 7/9/11/15. Escada obrigatória:
lendária de dano > épica de dano > rara de dano > comum de dano;
suporte/controle abaixo do dano da própria raridade.

| Nível | Lendária dano (topo) | Épica dano | Rara dano | Comum dano |
| --- | ---: | ---: | ---: | ---: |
| 7 | 654 (Moltres) | 574 (Scyther) | 449 (Machop) | 426 |
| 9 | 745 | 654 | 512 | 485 |
| 11 | 836 | 734 | 575 | 545 |
| 15 | 1.018 | 894 | 700 | 663 |

Maiores cortes de dano base: Scyther 380→230, Gastly 430→300,
Snorlax 620→470, Machop 390→275, Aerodactyl 390→285, Magikarp
350→280, Lapras 330→278, Ponyta 255→217, Eevee 225→190, Tentacool
200→186, Magnemite raro 190→181, Dratini 360→330, Mew 255→224
(bônus contra chefe reduzidos proporcionalmente). Zubat novo fica em
181 de DPS no Nv. 7 e 295 no Nv. 15 (suporte épico).

### Mewtwo Monge (Harmonia + Incremento de Mana)

- Lendário de dano, alvo Primeiro, ataque a cada **0,7s**. Escala
  adaptada do print (626 +119) para não apagar o Moltres: dano **430
  no Nv. 7** (+32/nível, 686 no Nv. 15), DPS ≈614/980 contra
  ≈654/1.018 do Moltres; Zapdos sem carga ≈518/945.
- **Alinhamento/Harmonia:** horizontal de 3+ Mewtwo = **+200% de
  dano**; vertical de 3 = **+100% de velocidade**; Harmonia só no
  cruzamento de **5 na linha + 3 na coluna** (2.04), com os dois
  bônus, **+150% de dano adicional** e **dano em área de 25%** nos
  vizinhos do alvo. Com 3–4 na linha + coluna cheia valem só os
  bônus horizontal/vertical, sem Harmonia nem sprite de Harmonia.
- **Incremento de Mana:** sem nível de mana; tocar na foto no dock
  ativa sem custo: **+27,5% de dano dos Mewtwo por 10s** (+2,5%/nível
  de coleção), **recarga de 7s** depois. Recarga do herói −5,5%
  (+0,5%/nível).
- Talentos (núcleo psíquico, fileiras pagas preservadas): **Bênção**
  (Orbe do Poder +6% cada, transfere na fusão/absorção), **Equilíbrio**
  (esfera a cada 12s; fundir/subir com esfera +9% para todos, após 60s
  cai para 2%; esfera some em 10s; interseção absorve), **Serenidade**
  (Incremento limpa sono/congelamento/atordoamento das interseções),
  **Iluminação** (50% de subir a fusão de um Mewtwo ao ativar),
  **Renascimento** (1ª fusão no Incremento transforma unidade aleatória
  em Mewtwo, +10% dano), **Noviço** (1ª fusão invoca outro Mewtwo
  fusão 1–3 e produz esfera, +10% dano) e **Nirvana** único no 15
  (+5% crítico e área da Harmonia 25%→37,5% durante o Incremento,
  forma/sprite próprio com aura dourada; quem tinha a forma antiga
  mantém a fileira paga com os efeitos do Nirvana).
- Bot usa alinhamento/Incremento/orbes; cooperativo sincroniza
  Incremento/orbes/esfera; espelho online mostra orbes, esfera e
  Incremento.


## Xerneas lendário estilo Invocador (1.76)

Atualização obrigatória (`contentVersion 77`, todos os `?v=77`).
Sem APK novo e sem SQL novo: carta nova no **fim do elenco (índice
38)**, save antigo entra com ela bloqueada e decks intactos.

- **Carta:** Xerneas lendário de **suporte**, alvo Primeiro, tipo
  Fada com talentos de **núcleo de Planta 🌿**, liberado na
  **Arena 3** (a única arena sem lendária: Articuno 2, Xerneas 3,
  Zapdos 4, Mr. Mime 5, Moltres 6, Celebi 7, Mew 8, Mewtwo 9,
  Charizard Lendário 10). Nasce no Nv. 7, repetida = 1 cópia, entra
  em baús/loja/trilha/carreira pela arena e no Baú Lendário do
  Cooperativo em qualquer arena, como as outras lendárias.
- **Atributos** (ancorados no Nv. 7): dano **89 +22/nível**, ataque
  a cada **1,5s**, recarga da Substituição **26s −1s/nível** (18s
  no Nv. 15), recarga do herói **−5% (+0,5%/nível)**. DPS ≈59 no
  Nv. 7 e ≈177 no Nv. 15: suporte lendário bem abaixo da escada
  de dano — a força dele é invocar.
- **Invocação (regra exata):** UMA vez por fusão concluída
  envolvendo o Xerneas — ele **consumido** na fusão **ou surgindo
  como resultado** dela, sem duplicar quando os dois acontecem.
  A Bênção do Celebi sobre o Xerneas também conta; Mime Jr.
  fundindo com ele conta; cópia do Mr. Mime, troca do Abra, peça
  do Engenheiro e lacaio não contam. Invoca **unidade aleatória
  do deck** (pode ser outro Xerneas) em **casa vazia aleatória
  obrigatória**: fusão 1, com **10% de fusão 2** e **2% de fusão
  3**. Sem casa vazia, nada é invocado e o jogo avisa.
- **Substituição:** sem nível de mana; **tocar na foto no dock**
  transforma uma carta em outra aleatória do deck, na **mesma
  classe de fusão**. **Sem** o talento Invocação Aprimorada, o
  alvo é **qualquer carta aleatória do tabuleiro**. **Com** a
  Aprimorada (texto do talento: "transforma um Xerneas
  aleatório da classe de fusão mais alta"), o alvo é **somente
  o próprio Xerneas** de verdade em campo, da maior classe —
  nunca a unidade invocada por ele nem outra carta; sem
  Xerneas em campo, não há alvo, avisa e a recarga **não** é
  consumida.
- **Oráculo:** com talento da fileira 1, cada Xerneas que surge
  tem **30%** de virar Oráculo (sprite próprio de chifres
  cristalinos brilhando, parado+ataque; forma do Nv. 15 tem
  prioridade visual, Oráculo aparece pelo selo/anel).
- **Talentos 9/11/13 + 15 único** (núcleo de Planta, 5/10/18/30 desde a 1.82):
  **Invocação Múltipla** (30% Oráculo; fusão do Oráculo invoca 2;
  Substituição até 3 vezes seguidas sem recarga), **Invocação
  Aprimorada** (30% Oráculo; invocada já vem fusão 2, 15% fusão
  3, 3% fusão 4; Substituição somente num Xerneas aleatório
  da classe de fusão mais alta), **Maldição dos Espíritos** (ao surgir
  Xerneas 20%, Oráculo 100%: próxima invocação paga do oponente
  +20% no PvP; em campanha/cooperativo a sua custa −20%),
  **Bênção dos Espíritos** (idem: a sua próxima invocação paga
  −30%; pendências acumulam com piso/teto e só a invocação paga
  consome), **Dádiva Ancestral** e **Ira Ancestral** (Oráculo
  consumido em fusão rende espíritos iguais à classe dele, Bênção
  sobre Oráculo rende 1, máx. 40; Dádiva: ao invocar, +2% de dano
  por espírito a todas as unidades por 10s +0,5s/espírito, com
  10+ espíritos 20% ao surgir qualquer unidade; Ira: ao invocar,
  chamas pequenas proporcionais à classe até os monstros do
  oponente/caminho, Oráculo consumido deixa unidades do oponente
  35% mais lentas por 5s +0,3s/espírito no PvP e monstros 35%
  mais lentos nos outros modos, com 10+ espíritos também na
  Substituição) e **União com a Natureza** único no 15 (a cada 2
  espíritos, crítico do time +30 pontos e do oponente −15 por 8s
  no PvP; com 10+ espíritos dispara sempre ao ganhar espírito;
  forma/sprite próprio de chifres luminosos com folhas/flores).
- **Bot/cooperativo/espelho:** bot usa invocação e Substituição
  (só com alvo válido e monstros em campo ou tabuleiro cheio) e
  sofre Maldição/Ira/União; cooperativo sincroniza invocação,
  Substituição (ação do convidado validada pelo anfitrião),
  Oráculo, espíritos, custo pendente e última invocada, inclusive
  na restauração após recarregar; espelho online mostra Oráculo,
  unidade invocada e espíritos, e efeitos cruzados vão por
  broadcast validado/clampado.
- Sprites chibi próprios (base, Oráculo e União, parado+ataque)
  empacotados em `sheet-2.webp`/`attack-2.webp` (folha 2 agora
  2048×1024); fontes em `assets/sprites-chibi/xerneas-src/`.

## Mime Jr. e Mr. Mime: sprites fiéis + cópia/fusão corrigidas (1.77)

Atualização obrigatória (`contentVersion 78`, todos os `?v=78`).
Sem APK novo e sem SQL novo; números, economia e save intactos.

- **Sprites refeitas** a partir das referências oficiais, no chibi
  aprovado (cabeça enorme, corpinho curto, contorno grosso),
  parado + ataque: **Mime Jr.** (chapéu azul pontudo com bolinha
  branca, rosto rosa, nariz vermelho, círculo vermelho no peito) e
  **Mr. Mime** (cabelo azul em duas pontas, ombros/joelhos rosas
  redondos, círculo rosa no peito, mãos brancas de dedos redondos,
  sapatos azuis de palhaço — sem coroa, sem gola de palhaço, sem
  cabelo loiro). A **forma de talento 15** foi refeita no mesmo
  padrão (cartola roxa, gravata borboleta, capa roxa/dourada),
  mantendo o Mr. Mime reconhecível. Empacotadas nas folhas
  substituindo as células atuais sem deslocar as demais
  (`439` em `sheet-2`, `122` em `sheet-1`/`attack-1`, `122-form`
  em `sheet-2`); as poses de ataque do Mime Jr. e da forma, que
  faltavam nos mapas, entraram em células livres de
  `attack-2.webp`. Fontes em `assets/sprites-chibi/mime-src/`.
- **Bug da fusão corrigido:** arrastar Mr. Mime sobre outro
  Mr. Mime era interceptado pela ramificação da Cópia do Palco no
  hover do arrasto, então nunca fundia. Agora cópia só vale em
  **outra carta** (`canMimeCopy` exclui a mesma espécie, valendo
  jogador, bot do PvP e cooperativo) e **Mr. Mime + Mr. Mime do
  mesmo nível funde normalmente** (resultado aleatório do deck,
  nível seguinte), com destaque dourado de fusão ao selecionar.
  Mime Jr. + Mime Jr. continua fundindo mesmo com Mr. Mime no
  deck, e a Mímica em outra carta continua falhando com Mr. Mime
  no deck, como antes.
- **Cópia do Palco mais confiável no aparelho:** a lógica de
  copiar já funcionava no caminho local, mas soltar alguns pixels
  fora da casa alvo (dedo cobrindo a unidade) caía na casa vazia
  ao lado e nada acontecia. O arrasto ganhou **ímã de soltura**:
  casa vazia sob o dedo mira a unidade ocupada mais próxima
  (centro a até ~78px lógicos, fora a origem), com o destaque
  sempre na casa que vai receber a ação. O `pointerup` com
  coordenada zerada/velha não sobrescreve mais a última posição
  do arrasto, e se um alvo válido mesmo assim não executar
  (ex.: envio ao anfitrião do cooperativo), o jogo avisa
  "🃏 Cópia não foi — tente de novo!" em vez de silêncio.

## Mime Jr. e Mr. Mime chibi de verdade (1.78)

Atualização obrigatória (`contentVersion 79`, todos os `?v=79`).
Sem APK novo e sem SQL novo; regras, números e save intactos.

- As sprites da 1.77 ficaram em proporção normal; refeitas no
  **chibi dos outros Pokémon**: cabeça enorme vista de cima
  ocupando a maior parte da sprite, corpinho bem curto embaixo e
  contorno grosso, comparadas lado a lado com Pikachu, Charizard
  e Celebi em tamanho de casa (~96px) sobre grama e areia.
- **Mime Jr.** (chapéu azul pontudo com bolinha branca, rosto
  rosa, nariz vermelho, círculo vermelho no peito), **Mr. Mime**
  (cabelo azul em duas pontas, ombros/joelhos rosas, círculo rosa
  no peito, mãos brancas, sapatos azuis de palhaço) e a **forma
  de talento 15** (cartola roxa, gravata borboleta, capa roxa,
  argolas douradas), parado + ataque, empacotados nas mesmas
  células das folhas sem deslocar as demais. Fontes novas em
  `assets/sprites-chibi/mime-src/*-chibi-*.png`.

## Baús: lendária mais provável, menos itens, sem cópia inútil (1.79)

Atualização obrigatória (`contentVersion 80`, todos os `?v=80`).
Sem APK novo e sem SQL novo; save intacto (só leitura de
nível/cópias).

- **Baú Lendário (💎 1.000): 50% de carta lendária por baú**
  (era 25%). **Baú Mestre (💎 500): 30%** (era 5%), inclusive o
  Baú Mestre de recompensa (passe/missão/carreira/coop). Preços
  mantidos. Charizard Lendário continua só Arena 10+ no Baú
  Lendário, como 5% dos acertos = **2,5% por baú**; se ele for a
  única lendária ainda útil, o acerto é dele.
- **Outros itens bem reduzidos** nesses dois baús: Lendário
  8→4 cartas, 2→1 épico garantido, cópias comum ×40→×10,
  rara ×16→×5, épica ×4→×2, herói 20%→8%, equipamento
  85%→30%, núcleo 50%×2→20%×1. Mestre 10→5 cartas, 2→1 épico
  garantido, cópias ×50/×20/×5→×12/×6/×2, herói 35%→12%,
  equipamento 85%→35%, núcleo 35%×2→15%×1, moedas de bônus
  5.000→1.500. Poké/Grande Baú mantidos (são os baús baratos).
- **Carta maximizável sai do sorteio**: `copiesNeededToMax`
  soma a tabela de cópias do nível atual até o 14 e desconta as
  cópias guardadas (lendária bloqueada conta do Nv. 7: 36
  cópias até o 15). Com cópias suficientes para o Nv. 15 — ou
  já no 15 — a carta não entra em baús, loja (oferta nova nem
  gera; oferta antiga é retirada sem cobrar), recompensas de
  passe/trilha/carreira, cópias de PvP/coop nem baús lendários
  de trilha/coop. A entrega também é limitada ao que falta.
  Pool da raridade vazio desce um degrau (lendário→épico→raro→
  comum); acerto lendário sem lendária útil vira **1 baú de
  escolha de núcleo**; espaço sem nenhuma carta útil vira ouro
  (Poké 500, Grande 1.000, Mestre 2.000, Lendário 3.000 por
  espaço; recompensa de carta sem pool vira 2.000 moedas).

## Tela de talentos legível e alinhada (1.80)

Atualização obrigatória (`contentVersion 81`, todos os `?v=81`).
Sem APK novo e sem SQL novo; regras, custos e save intactos.

- Print de 27/12/2026: o nome do talento disputava a mesma
  linha com custo/selo e quebrava no meio da palavra
  ("Objeti/vo do Palco"), os nomes sob os ícones tinham sombra
  pesada em volta (borrão ilegível) e limite de 2 linhas com
  "..." no Nv. 15, e o rodapé ficava cortado embaixo.
- **Descrição**: nome sozinho na primeira linha (sem quebrar
  palavra); custo em núcleos e selo Ativo/botão Liberar numa
  segunda linha; descrição inteira, sem corte.
- **Nomes dos nós**: texto escuro limpo sobre o painel claro,
  sem sombra, sem limite de linhas e sem "...", centrados,
  quebrando em duas linhas quando longos, com altura reservada
  igual nas fileiras para nada pular ao trocar de talento.
- **Árvore**: fileiras de altura natural (nunca espremidas),
  eixo e linhas alinhados aos centros dos ícones/marcos
  9/11/13, talento 15 único no centro com asinhas e nome
  inteiro; setas anterior/próxima nas bordas, fora dos nomes.
- **Rodapé sempre visível** (custo/saldo/reset): quem rola é o
  miolo (descrição + árvore) dentro da tela de talentos.
  Conferido por medição nas larguras 360/390/430px e na coluna
  centralizada do PC (560px), com nomes longos de Mr. Mime,
  Mewtwo, Xerneas e Zubat.

## Cooperativo bem mais difícil + chefes com habilidades (1.81)

Atualização obrigatória (`contentVersion 82`, todos os `?v=82`).
Sem APK novo e sem SQL novo; save intacto. Inclui a correção do
Celebi (Bênção só no mesmo nível de fusão — ver seção de fusão).

- Pedido de 27/12/2026: "Modo cooperativo está muito fácil,
  chegando fácil no andar 6 para ganhar a carta lendária, os
  chefes estão muito fracos", com imagens de chefes/habilidades
  de referência adaptadas a Pokémon (sem texto de bastidor).
- **Dificuldade**: curva de HP mais inclinada
  (`coopHpMul`: `(1+0,34·(f−1))·1,055^(f−1)·hpMul`, hpMul
  1,45→2,47), mais monstros por onda (+3 no Cap. 1 até +7,
  teto 32), velocidade +7% a +19%, mais rápidos/tanques e
  chefes com muito mais HP (mini-chefe 12× a onda ×1,35–1,75;
  chefão 32× ×1,55–2,03; Domador/Rei Pudim +35% extra).
  Andar 1 sobe só ~12% de HP geral (deck inicial + bot aliado
  continua vencendo); Andar 6 fica ~1,4× o HP geral, mini-chefes
  ~2× e chefão ~2,3×, além das habilidades — o baú lendário
  vira conquista. Simulação com o código real na entrega.
- **Ouro proporcional**: farm ×1,5 no Andar 1 até ×2,2 nos
  capítulos altos (primeira conclusão continua o dobro);
  Infinito 1.300 → 2.200 de ouro/onda.
- **Poder recomendado honesto**: DPS por jogador
  (`5200·hpMul·powerMul`; a fórmula antiga subestimava ~6×) e
  nível de poder `4+0,35·andar` (teto 15), na sala e na
  preparação, junto da lista de chefes com habilidade.
- **10 habilidades** (`js/coop-enemies.js`, elenco de 13 chefes
  fixos por andar como antes): 🐾 Domador invoca filhotes;
  ❄️ Pedras de Gelo (Articuno/Lapras) congelam 2 por
  conjuração — sem atacar nem fundir até o chefe cair ou
  alcançar o portal, podendo congelar o lote inteiro; 🌀 Bedlam
  embaralha o lote; ☄️ Feiticeiro marca + meteorito em 3,5s
  (fundir/mover salva; matar o chefe cancela), se cura e
  neutraliza efeitos do fluxo; ⚖️ Tribunal ignora
  lentidão/atordoamento e reduz a fusão de metade do lote;
  🎓 Grande Mestre marca por 6s (fundir a marcada evita; senão
  força a fusão, ganha resistência −15% de dano recebido por
  vez, se cura e chama monstros); 🧵 Marionetista desloca uma
  casa e alterna drenando o nível de mana de todas as cartas;
  🗡️ Assassino rápido golpeia fusão −1 (fusão 1 eliminada);
  🔮 Sacerdote sela 1 por 8s (dano da selada cura o chefe) e
  2 ao morrer; 🍮 Rei Pudim divide-se em dois ao morrer (de
  novo, teto de 2 gerações) e baba deixa o ataque pela metade.
  **Segunda habilidade combinada**: chefão do Andar 10+ e
  mini-chefes do Andar 36+ (Infinito: chefão sempre, mini da
  onda 50). Congelamento do Articuno adia a habilidade.
- **Vale os dois lotes**: o chefe de cada fluxo ataca o lote
  daquele fluxo (ajuda só no meio, regra atual); bot aliado
  sofre igual (mesmo motor, adaptador por lado em `coop.js`);
  online sincroniza marcas nas unidades (congelado, selado,
  baba, meteorito, lição, alvo) e ícone/habilidade do chefe
  pelo snapshot; espelho mostra. Avisos são floats pequenos e
  selos na unidade — sem bolha preta gigante. PvP mantém os
  chefes atuais, sem reaproveitamento.
- **Celebi (correção)**: Bênção do Tempo só em carta com
  exatamente o mesmo nível de fusão do Celebi e abaixo da
  coroa; acima/abaixo recusa com aviso, sem consumir — motor
  compartilhado (`canBlessMerge`), bot e cooperativo inclusos;
  Info/ajuda/README atualizados.

## Talentos mais caros em núcleos (1.82)

Atualização obrigatória (`contentVersion 83`, todos os `?v=83`).
Sem APK novo e sem SQL novo.

- Pedido de 27/12/2026: "Aumentar quantidade necessária de
  núcleos para liberar talento, está muito fácil liberar talento".
- **Custos novos por fileira: 5/10/18/30** núcleos do elemento
  (Nv. 9/11/13/15), total **63 por árvore** — antes 2/3/5/8 = 18
  (3,5× mais). Conta de renda: Passe mensal completo rende
  ~7 núcleos (2 aleatórios no Nv. 20 + 5 de escolha nos Nv. 25/30),
  missão semanal do Cooperativo 1 aleatório/semana (~4/mês, elemento
  sorteado entre os das cartas com talento), Carreira/Trilha/arena
  são fontes ocasionais ou únicas, baús têm 3–20% de 1 núcleo e a
  loja vende aleatório por 💎50 / escolha por 💎80. Focando num
  elemento, a árvore inteira leva meses; a primeira fileira (5)
  continua alcançável em poucas semanas.
- **Fileiras já liberadas continuam liberadas**, sem cobrança
  retroativa. O valor pago fica registrado em `state.talentPaid`
  ao liberar; fileira liberada antes da 1.82 (sem registro) vale
  o custo antigo (2/3/5/8). **Reset devolve exatamente o que foi
  pago** — nem o custo novo (sem núcleo grátis), nem menos.
  Conversão do formato antigo de talentos continua usando os
  custos da época (2/3/5), para ninguém perder fileira na migração.
- Tela de talentos, inventário (setinha verde), loja, ajuda e
  este README mostram os custos novos; os números maiores (18/30)
  cabem nas linhas de custo/rodapé/reset existentes.

## Exibição do deck compacta (1.83)

- Cards do deck (hub, Coleção e modal de fase/PvP/Cooperativo)
  proporcionais e compactos, sem esticar na vertical: sprite em
  destaque, nome curto em uma linha sem quebrar no meio da palavra
  e nível em uma linha; sem número de cópias, marca de talento
  pequena no canto mantida.
- Forma de talento vira selo pequeno embaixo do nome (ex.:
  "Articuno" + "Rei do Gelo"; selo longo abreviado, ex.:
  "Arlequim"). Nome completo continua no detalhe da carta.
- No modal, herói + 5 cartas em 6 colunas iguais, sem apertar
  nem cortar nome no celular nem no PC (coluna de 560px).

## Xerneas chibi (1.84)

- Sprites do Xerneas (base, Oráculo e forma União com a Natureza,
  parado e ataque) refeitas no chibi dos outros Pokémon: cabeça
  enorme vista de cima, chifres grandes e coloridos bem visíveis,
  corpinho curto embaixo e contorno grosso — nada de cervo de
  corpo inteiro pequeno na casa.
- Empacotadas nas mesmas células de `sheet-2.webp`/`attack-2.webp`
  (mapas `716`, `716-oracle`, `716-union` em `js/utils.js`), sem
  deslocar as demais sprites. Sem mudar regras, números ou save.

## Bot mais inteligente/mais forte (1.85)

- Deck do bot montado com sinergia: mínimo de lendárias/épicos
  por arena (Arena 4–6: 2 lendárias; 7–9: 2; 10: 3) e pelo
  menos duas cartas de dano, mantendo o suporte que buffa o deck.
- Níveis coerentes com a arena (Arena 1 ~2, 5 ~7, 10 ~13,
  talentos a partir da Arena 7), herói e equipamentos um pouco
  melhores, segunda unidade inicial da Arena 3 (terceira na 8).
- Decisão mais rápida e mais de uma ação por decisão nas arenas
  altas (2 da Arena 4, 3 da 7) — a mana continua sendo o limite,
  sem mana infinita nem dano trapaceado.
- Fusão com chance alta e teto maior (4 na Arena 1, 5 nas 2–3,
  6 nas 4–6, coroa da 7 em diante); antes do chefe do minuto ou
  sob pressão, funde a maior fusão e sobe a carta que mais está
  em campo em vez de uma sorteada.
- Habilidades com timing: herói em multidão/chefe/perigo de
  vazamento, Mewtwo só com campo cheio ou chefe, Sacrifício do
  Moltres sem desperdiçar um canto só (e Moltres invocado
  preferindo os cantos), Celebi/Mr. Mime/Xerneas sem hesitar nas
  arenas altas, Abra trocando também por cruz do Moltres, vínculo
  dos Magnemites e vizinhança do Zapdos.
- Vale para o bot do PvP e para o bot aliado do Cooperativo
  (que continua limitado pela média do deck do jogador + 2).
  Regras do jogador, PvP online e save intactos.

## Pedras de Gelo do chefe Articuno (1.86)

- A petrificação do chefe Articuno (e do Lapras Glacial, que
  compartilhava a habilidade) virou **congelar**: a cada 10s o
  chefe invoca **duas pedras de gelo** que congelam 2 cartas do
  lote daquele fluxo, com bloco de gelo e selo ❄️ CONGELADO.
- Carta congelada **não ataca e não pode fazer fusão** (nem ser
  alvo de fusão, Bênção do Celebi, cópia do Mr. Mime ou troca do
  Abra; Moltres congelado no canto não é sacrificado).
- Fica congelada **até o chefe ser derrotado ou alcançar o
  portal** — aí as pedras derretem e ela volta. Se o chefe
  viver, cada conjuração congela mais 2: **pode congelar todas
  as cartas do jogador**. Escudo do Engenheiro quebra uma pedra.
- Vale os dois lotes do Cooperativo, o bot aliado sofre igual e
  o online sincroniza as congeladas no snapshot (espelho mostra
  o bloco de gelo). Sala do andar e ajuda atualizadas.

## Chefes do PvP visíveis e mais fortes (1.87)

Auditoria: as 10 habilidades já disparavam (jogador, bot e online), mas a
primeira saía só 5–7s após o nascimento, com recargas longas e números
fracos/invisíveis (Electrode roubava 12 de mana, Chansey curava 2,5%,
Muk −25% e Arcanine +15% sem sinal nenhum) — por isso parecia que não
havia habilidade. Agora: primeira habilidade em 2,5–3,5s; Mr. Mime
embaralha a cada 10s, Mewtwo baixa nível a cada 12s (ou drena 25 de
mana), Gengar dorme 3 por 3,5s a cada 11s, Alakazam bloqueia 7s a cada
13s, Electrode rouba 25 de mana a cada 8s, Chansey se cura 4% a cada
7s, Kangaskhan absorve 4 Cubone a cada 10s, Snorlax silencia suporte/
Harmonia, Muk −35% de dano e Arcanine +30% de velocidade (chefão um
pouco mais rápido/forte). Placa sobre o chefe e selo do HUD mostram
ícone, habilidade e contagem para a próxima (aura: "ativa"), com
destaque vermelho ao disparar; carta atingida ganha marca circular com
o ícone do chefe e o aviso flutuante ficou maior (no tabuleiro do bot
também). Mesmo chefe e HP base idênticos dos dois lados.

## PvP sem cartas na recompensa (1.88)

Pedido do Jefferson: a vitória no PvP dava cópias demais (30 comuns /
12 raras / 3 épicas por batalha). A batalha PvP (ranqueada, contra
bot ou online, vitória ou derrota; amistosa já não pagava nada) não
dá mais carta nem cópia: paga só troféus + ouro (vitória
900 + 300×arena, derrota 300 + 75×arena — ouro um pouco maior que
antes para compensar) e XP do passe/missões como já era. Cartas
continuam vindo de missões, baús, carreira e recompensas de troféus
(Trilha de Troféus e prêmio de subir de arena), além de passe,
campanha e cooperativo, que mantêm as cartas como estavam. Tela de
resultado, modal do PvP e ajuda atualizados.

## Xerneas só na fusão e campo sem textos (1.89)

Pedido do Jefferson: copiar o Xerneas com o Mr. Mime estava
parecendo invocação, e os textos sobre as cartas em campo
(INVOCADO, CARREGADO, CÓPIA, FÚRIA, ORÁCULO) ficavam feios.
Agora a Invocação do Xerneas é só na fusão envolvendo um
Xerneas de verdade (consumido, surgindo como resultado, Bênção
do Celebi sobre ele ou Mime Jr. fundindo com ele): cópia do
Mr. Mime não invoca, não vira Oráculo e não dispara
Maldição/Bênção/Dádiva ao surgir; troca do Abra, peça do
Engenheiro e lacaio também não invocam (auditoria confirmou
que só `xerneasOnFusion` invoca). Em campo saíram os textos
INVOCADO/ORÁCULO (o Oráculo tem sprite própria `716-oracle`,
parado e ataque, refeita chibi na 1.84), CARREGADO (sprite
eletrificada + contador ⚡ cargas/máximo discreto), CÓPIA
(virou só um 🃏 bem pequeno no canto superior direito),
FÚRIA/FÚRIA SUPERIOR (sprite de Fúria) e os equivalentes
REI DO GELO (fica 👑 + anel), LORDE/EMPODERADO/VAMPIRISMO
(ícone pequeno + anel), HARMONIA e BÊNÇÃO +1 (anéis/ícones) e
ESFERA/INCREMENTO (só ⚖️/🧘 na pílula de orbes). Avisos de
chefe (CONGELADO, SELADO, METEORITO etc.), Sinal de Gelo,
recarga da troca e contadores pequenos continuam. Vale
jogador, bot, cooperativo e espelho online (mesmo render).

## Substituição do Xerneas: talento restringe o alvo (1.90)

Correção do Jefferson, lendo os talentos: sem o talento que
restringe, a Substituição substitui qualquer carta aleatória
do tabuleiro; com o talento **Invocação Aprimorada** (fileira
1, lado direito — texto: "A Substituição transforma um Xerneas
aleatório da classe de fusão mais alta em outra unidade
aleatória do deck, na mesma classe"), ela deve substituir
**somente o próprio Xerneas** — e estava substituindo outras
cartas. Causa: `applyTalentFx` não ligava nenhuma chave
`xerneas*` (faltavam na lista de efeitos booleanos), então
nenhum talento do Xerneas valia em batalha. Corrigido isso, o
caminho com Aprimorada mira exclusivamente um
Xerneas de verdade em campo (cópia do Mr. Mime não conta),
aleatório entre os da maior classe de fusão; sem Xerneas em
campo, não há alvo, o toque avisa e a recarga não é consumida.
Sem a Aprimorada, o alvo é qualquer carta aleatória do
tabuleiro. Vale jogador, bot e cooperativo (mesmo motor
`xerneasSubstitutionTarget`, talento vindo do perfil no
bot/cooperativo).

## Auditoria de talentos e coração do bot (1.91)

Pedido do Jefferson: conferir todos os talentos (o do Zapdos
"não parecia funcionar") e o bot recuperando coração no PvP.

**Coração do bot — causa:** era o herói **Venusaur** do bot.
Toda ativação dele curava 1 coração (recarga ~27s, para sempre,
PvP sem limite de tempo) e o tabuleiro do bot não mostrava
nenhum sinal — o coração só voltava na barra. Correções, iguais
para jogador, bot e parceiro do cooperativo: coração só volta
por essa fonte legítima, **no máximo 1 a cada 60s por lado**,
nunca acima de 3 nem depois do fim/derrota, e agora com aviso
"+1 ❤️ Venusaur" no tabuleiro de quem curou. Coração cheio não
consome a trava de 60s.

**Talentos — auditoria das 16 cartas com árvore** (Zubat,
Gengar, Dragonite, Lapras, Snorlax, Aerodactyl, Articuno,
Zapdos, Moltres, Mewtwo, Mew, Celebi, Charizard Lendário,
Mr. Mime, Magnemite Engenheiro, Xerneas; Abra e Mime Jr. sem
talentos por decisão anterior): todas as 112 combinações de
fileira/lado ligam suas chaves em `applyTalentFx` e mudam os
bônus. Corrigido o que não disparava ou disparava errado:

- **Bot e parceiro do cooperativo ignoravam maestria e
  `abilityMul`** nos procs de habilidade (queimadura, veneno,
  maldição, congelar, cadeia elétrica, área, confusão etc.) e
  nem tinham os procs de **aço** (vulnerabilidade), **lutador**
  e **normal**. Agora o ataque do bot espelha os números do
  jogador (`applyHit`), talento a talento.
- **Crítico do jogador valia em dobro**: o projétil já levava o
  `critChance` do talento e o `applyHit` somava de novo (só o
  Zapdos descontava). Agora desconta para todas as cartas.
- **Sono Restaurador (Snorlax)**: o +3 de mana ao fundir valia
  pela carta sorteada do resultado, não pelo Snorlax fundido.
  Agora vale fundir o próprio Snorlax (jogador, bot e
  cooperativo).
- **Zapdos**: os 7 talentos funcionavam no motor (Cadeia
  Elétrica, Professor, Eletrólise, Sobrecarga, Alta Tensão,
  Ataque do Raio e Megawatt — simulados um a um), mas Cadeia,
  Alta Tensão, Sobrecarga e Megawatt só mudavam número
  escondido. Agora têm aviso na tela ao disparar (jogador e
  bot), igual a Professor/Eletrólise/Ataque do Raio. Splash de
  talento do Zapdos agora só no alvo principal, igual ao bot.

## Giratina, Charizard Fênix e Mew Arlequim (1.92)

**Giratina lendário novo (Arena 9, Fantasma, índice 39):** ataca o
primeiro alvo a cada 0,45s. Adaptação dos números de referência às
classes de fusão 1–7: projéteis 1/2/2/3/3/4/4 por classe, primeiro a
100% e seguintes a 20%, cada projétil ricocheteia em até 4 inimigos a
40%. Bônus pelo total combinado das classes dos Giratina reais:
+3,5% por ponto, +60% com total 20 e, com total 35, forma Origem e
+100% extra. Talentos 9/11/13 + 15 único, núcleos de Fantasma
5/10/18/30: Absorção do Mal (chefe/mini-chefe marca o menor;
fundir/absorver distribui 5 marcas entre os maiores; +6,5% por marca,
+2% após 60), Caçada ao Crepúsculo (sem Origem; 6 maiores viram
Crepúsculo +30% velocidade; a cada 10s normais perdem 1 classe e
marcam os do Crepúsculo; +4%/marca, +1% após 60), Manto das Sombras
(40% limpa efeito negativo ao receber), Pacto Obscuro (1× por onda,
no PvP 1× por chefe do minuto: destruir chefe reduz 1 classe da maior
unidade não-Giratina e triplica a próxima distribuição), Ataque
Furtivo (7%×classe, teto 49%, projétil extra a 300% que ricocheteia),
Gêmeo das Sombras (chefe: até 6 maiores criam Sombra de 15s a 20% do
dano; mini-chefe 15% cada) e Parasita Noturno único no 15 (+5 pontos
de crítico de todos os Giratina reais contra chefes/mini-chefes, sem
condição, +12% dano). Cópia do Mew ataca como Giratina reduzida, mas
não conta para total/marcas/Crepúsculo/Sombras. Sprites chibi
Alterada/Origem/Crepúsculo/Sombra, parado imóvel e ataque próprio.

**Charizard Lendário refeito como Fênix (índice 33 preservado):**
cone de fogo com queimadura; ao ser consumido/fundido volta como Ovo
do mesmo nível de fusão na casa liberada (no máximo 1 Ovo por fusão);
fundir dois Ovos reais invoca Charizard de nível maior e gera
Partículas de Chama (dano e bônus em 10/25/40 partículas); subir o
nível de mana invoca até 2 Ovos em casas livres. Destruição forçada
por chefe do cooperativo e virar lacaio também deixam Ovo. Cópia do
Mew não gera Ovo/partículas. Talentos 9: Marca de Fogo/Mega Charizard
Y (sol, cone maior, queimadura forte, dobro de partículas) ou Mega
Charizard X (permanente, chamas azuis, +12% crítico, quebra armadura
até 5 acúmulos); 11 Cinzas Vivas/Fúria Ígnea; 13 Sol da Fênix/
Renascimento Ígneo; 15 único Charizard Fênix Supremo. Núcleos de
Fogo. Mapeamento sem recobrar: 9E Chama do Campeão→Mega Y, 9D Asas de
Fogo→Mega X, 11E Coração Vulcânico→Cinzas Vivas, 11D Garra
Draconiana→Fúria Ígnea, 13E Sol Interior→Sol da Fênix, 13D Fúria
Lendária→Renascimento Ígneo, 15 qualquer lado→Fênix Supremo.

**Mew Arlequim substitui o Mr. Mime; Mew antigo removido:** o novo
Mew lendário (Arena 5, Psíquico, índice 36) usa Transformar: arrastar
sobre outra unidade do mesmo nível vira cópia dela em campo com dano
reduzido e só 🃏 pequeno no canto, rendendo cartas de baralho.
Talentos 9 Palco Psíquico/Transformar Fugaz, 11 Arte do Transformar/
Apresentação do Arlequim, 13 Martelo Psíquico/Armadilha do Arlequim,
15 único Mew Arlequim Supremo (copia também nível inferior), núcleos
Psíquicos. Mime Jr. épico continua e o Mew no deck **não bloqueia**
mais a Mímica: Mime Jr. funde como cópia e é consumido; Mew fica em
campo copiando. O Mew antigo (índice 31) saiu de
elenco/coleção/decks/baús/sorteios/bot/baú lendário do cooperativo
(índice preservado só para migração). Migração sem perda: novo Mew
fica com o maior nível entre Mew antigo e Mr. Mime, cópias somadas
até o teto para o Nv. 15 (excedente vira baú de escolha de núcleo),
talentos mapeados fileira a fileira sem cobrar de novo (lado do
índice 36 prioritário; pagamento duplicado volta como baús de
escolha) e decks com Mew antigo passam a ter o novo Mew; se os dois
estavam no mesmo deck, a vaga do segundo é preenchida pela carta
desbloqueada de maior nível fora do deck. Sprites chibi Mew base,
Transformar e ataque, parado imóvel.

Vale jogador, bot, parceiro do cooperativo, PvP por tempo, espelho
online e snapshot do cooperativo. Atualização obrigatória 1.92,
contentVersion 93, sem APK novo e sem SQL novo.

## Debuffs, auditoria de referências e otimização (1.93)

**6 cartas novas (índices 40–45, sprites chibi cabeça enorme/corpo
pequeno, parado imóvel, pose de ataque própria):** Xatu lendário
Arena 6 Psíquico (ao fundir atordoa carta inimiga e reduz a fusão
após atraso; campanha/coop: atordoa e enfraquece os monstros),
Mismagius lendária Arena 8 Fantasma (ao fundir amaldiçoa carta do
oponente no PvP; coop/campanha encanta aliado e enfraquece
monstros), Aegislash lendário Arena 8 Aço (alterna Escudo azul =
+dano aos vizinhos e Espada vermelha = marca de dano recebido, com
sprites das duas formas), Spiritomb épico Arena 5 Fantasma (Hex:
vizinhos com chance de abate instantâneo; chefe/mini-chefe sofre
dano percentual limitado, nunca abate instantâneo), Froslass épica
Arena 4 Gelo (nevasca periódica desacelera todos) e Ariados épico
Arena 3 Inseto (teias periódicas em pontos aleatórios: lentidão +
dano recebido). Talentos completos 9/11/13 + 15 único, custo
5/10/18/30 núcleos do elemento da carta. Lendárias nascem Nv. 7,
repetida = 1 cópia; épicas pela regra vigente. Integrado a
jogador/bot/parceiro, PvP por tempo (online por broadcast `debuff`,
bot direto), coop, baús/sorteios e baú lendário do cooperativo.
Cópia do Mew não dispara Xatu/Mismagius. Chefes resistem a controle.

**Auditoria carta → referência (interno; nada disso aparece na
interface).** Já era: Charmander=Fire Mage, Squirtle=Cold Mage,
Pichu=Lightning Mage, Zubat=Vampire, Magnemite raro=Chemist,
Abra=Portal Keeper, Weedle=Poisoner, Zapdos=Tesla, Moltres=Cultist,
Mewtwo=Monk, Charizard Lendário=Phoenix, Celebi=Dryad,
Mime Jr.=Mime, Mew=Harlequin, Magnemite épico=Engineer,
Xerneas=Summoner, Giratina=Demon Hunter, Xatu=Shaman,
Mismagius=Witch, Aegislash=Enchanted Swords, Spiritomb=Hex,
Froslass=Frost, Ariados=Trapper. Refeita agora (mesmo Pokémon,
raridade, arena, nível/cópias/decks; talentos comprados mantidos
fileira a fileira, sem recobrar): Bulbasaur=Ivy (sementes no mais
forte), Geodude=Thrower (alvo aleatório), Swinub=Cold Elemental
(dano extra sob controle), Machop=Rogue (bônus aleatório de
crítico), Gastly/Gengar=Crystalmancer (dano acumula no mesmo alvo),
Dratini/Dragonite=Wind Archer (modo furacão), Pidgey=Archer
(velocidade altíssima), Caterpie=Banner (velocidade só aos
vizinhos), Oddish=Magic Cauldron (mana periódica), Nidoran=Hunter
(primeiro golpe forte), Poliwag=Portal Mage (teleporta ao início),
Bellsprout=Earth Elemental (veneno cresce por acerto),
Tentacool=Alchemist (poça ácida periódica), Ponyta=Pyrotechnic
(classe ímpar lenta/aleatória/área, par rápida), Rhyhorn=Catapult
(projétil que atordoa em área), Scyther=Blade Dancer (sozinho =
mais rápido), Eevee=Robot (ganha bônus ao participar de fusões),
Lapras=Banshee (canto periódico nos próximos), Snorlax=Gargoyle
(ataca em classe ímpar, dorme na par), Aerodactyl=Executioner
(finaliza pouca vida; chefe só dano extra), Magikarp=Riding Hood
(absorve cargas em fusões e fica mais forte), Articuno=Stasis
(esferas de tempo congelado; Froslass fica com o Frost, sem
duplicar referência). Nenhuma referência duplicada entre cartas.

**Otimização (sem mudar regras):** folhas de sprites recomprimidas
em WebP qualidade 80 (ataque-3 603→187 KB, sheet-3 553→160 KB,
attack-1 1.194→994 KB, sheet-1 969→800 KB, demais idem); total
publicado (JS+CSS+HTML+folhas) de ~7,86 MB para ~6,43 MB (−18%).
Cache de bônus de talentos (jogador e bot) por assinatura dos
talentos, evitando recalcular árvores a cada unidade/quadro.
Folhas continuam carregando sob demanda por espécie em cena.
Ficou para depois: fatiar os JS grandes (battle/pvp/coop) e
reduzir snapshots — mexeria em rede/PvP e precisa de teste real
em dois aparelhos antes.

Atualização obrigatória 1.93, contentVersion 94, sem APK novo e
sem SQL novo.


## Xatu por modo e espadas do Aegislash (1.94)

Correções de Jefferson em 28/12/2026, substituindo o comportamento
da 1.93 para Xatu/Aegislash:

- **Xatu lendário ao fundir:** PvP mantém atordoar a carta de maior
  classe do adversário e reduzir a fusão dela após o atraso.
  **Campanha:** sobe +1 nível de fusão de uma carta aleatória do
  próprio campo. **Cooperativo:** sobe +1 nível de fusão de uma
  carta aleatória do parceiro (Xatu do parceiro/bot sobe carta do
  jogador; anfitrião simula e o convidado recebe no snapshot).
  Teto fusão 7 respeitado; Ovo não é alvo; sem carta elegível,
  nada acontece. Talentos remapeados sem recobrar: Ritual
  Apressado/Transe Profundo dão velocidade/dano temporário à
  promovida fora do PvP, Queda Dupla vira 35% de valer 2 níveis,
  Ritual em Área/Supremo sobem também uma vizinha.
- **Aegislash:** espadas jogadas a cada período da postura (7s,
  4s com Troca Rápida; Supremo joga as duas; Equilíbrio joga a
  inativa com metade da força). **Azul:** buff temporário de dano
  (e velocidade com Muralha Viva) numa carta aleatória do próprio
  campo, sem ser só vizinho. **Vermelha no PvP:** enfraquece
  dano/velocidade de uma carta aleatória do adversário de forma
  permanente **até ela fundir** — fusão comum remove o debuff
  mesmo se o resultado for a mesma carta em nível superior;
  **Celebi subir o nível mantém**; Marca Profunda acumula até 3
  e fundir remove tudo. **Campanha:** vermelha enfraquece o
  monstro inimigo mais avançado (dano recebido maior) até ele
  morrer, com teto menor em chefes. **Cooperativo:** vermelha
  **não** debuffa parceiro nem aliado — dá o mesmo buff da azul
  numa carta aleatória do próprio campo.
- Ícone/anel azul ou vermelho na carta, sem texto sobre ela;
  snapshot/espelho levam os dois estados. Cópia do Mew consumida
  não dispara Xatu. Atualização obrigatória 1.94,
  contentVersion 95, sem APK novo e sem SQL novo.

## Desempenho: gargalos da batalha (1.95)

Medição local (scripts reais em Node, tabuleiro cheio com 15
unidades lendárias, 30 monstros, projéteis/partículas/textos;
números de CPU/operações simuladas, não FPS do aparelho):

- Antes: update 3,00 ms + desenho 2,44 ms de JS por quadro,
  4.469 operações de canvas/quadro, canvas interno 780×1400.
- Depois: update 0,76 ms + desenho 1,61 ms, 3.207 operações,
  canvas interno 585×1050 (−44% de pixels). Total JS −55%.

Gargalos achados e corrigidos, sem mudar regra nem visual:

- `unitStats`/`unitDps` rodavam para as 15 unidades a cada
  quadro, mesmo em recarga (2,34 ms dos 3,00 do update): agora
  só quando a unidade vai atirar ou pulsar.
- Funções `*SpeciesIdx()` varriam o elenco inteiro a cada
  chamada (centenas por quadro): resultado em cache.
- Chave de cache de talentos com `JSON.stringify` por chamada:
  chave curta das 4 fileiras.
- Plataforma de fusão (gradiente + forma + contornos) era
  redesenhada por unidade/quadro: pré-renderizada em cache.
- Canvas com DPR até 2: teto 1,5 no normal, 1,25 sofrendo,
  1 no limite; qualidade adaptativa reage em 0,8 s (antes
  2,5 s) e pula direto ao nível baixo se o quadro passar de
  34 ms. Tabuleiro do oponente no PvP em quadros alternados.
- HUD/barra do chefe escreviam no DOM todo quadro mesmo sem
  mudar: escrita só quando o valor muda; medição do canvas
  não força mais layout a cada 500 ms.
- CSS: `backdrop-filter: blur` removido dos chips sobre o
  canvas (composição cara no celular), fundo sólido no lugar.
- Busca O(n²) de "criatura" próxima virou lista pré-computada;
  largura dos textos flutuantes em cache.

Atualização obrigatória 1.95, contentVersion 96, sem APK novo
e sem SQL novo. FPS real só confirma no aparelho do Jefferson.

## Coleção ordenada (1.96)

Pedido de Jefferson (28/12/2026): a grade da Coleção fica sempre
ordenada — cartas liberadas todas pra cima, agrupadas por raridade
(comum, rara, épica, lendária); cartas bloqueadas no final, também
agrupadas por raridade na mesma ordem. Dentro de cada grupo: arena
da carta, depois o índice do elenco (ordem estável). A mesma
ordenação vale para a grade de Heróis (liberados por raridade,
bloqueados no final por raridade, ordem do elenco dentro do grupo).
Só exibição: nível, cópias, decks e save não mudam. Baús e loja
não são coleção do jogador e mantêm a ordem própria.
Atualização obrigatória 1.96, contentVersion 97, sem APK novo
e sem SQL novo.


## Performance, Giratina, Oráculo e Aegislash (1.97)

- **Performance:** qualidade Automática já começa leve em celular
  (ponteiro coarse/tela pequena/CPU ou memória fraca/economia de
  dados), com opção Leve/Mínima nas configurações. DPR máximo
  1,25/1,1/1 por nível, partículas com teto 84/48/28, sem
  `shadowBlur`/filtro de Fúria fora da qualidade cheia, espelho
  PvP a cada 33/50/100 ms e desenho principal a ~30 fps só no
  nível mínimo (simulação não trava; arrastar continua imediato).
  Removidas pré-cargas de sprite por unidade/quadro, cálculo
  duplicado de campos Giratina/Fênix por unidade e gradiente de
  plataforma por unidade/quadro (cache). Benchmark local com os
  scripts reais, PvP cheio (15 unidades, 30 monstros), números
  simulados e não FPS do aparelho: antes 4,86 ms e 6.336
  operações/quadro nos dois tabuleiros, canvas 585×1050; depois,
  no padrão leve do celular, 4,21–4,47 ms e 4.916 operações,
  canvas 429×770 (−46% de pixels).
- **Giratina maior + contador:** recortes justos das sprites
  (Alterada/Origem/Crepúsculo/Sombra) e escala visual maior sem
  estourar a casa; Sombras corrigidas. Contador **👻 Fusão N**
  em batalha mostra o total combinado das classes de fusão dos
  Giratina reais em campo (cópia do Mew não conta), atualizando
  ao invocar/fundir/perder, para jogador, bot espelhado e
  parceiro do cooperativo; muda de cor ao cruzar 20 e 35.
- **Xerneas Oráculo com Mew na frente — causa:** colisão de
  célula no atlas: a sprite parada do Oráculo e a do Mew
  Transformar ocupavam a mesma célula da folha 2, e a célula
  continha o Mew. Oráculo restaurado na própria célula e Mew
  Transformar movido para célula livre da folha 3; cada unidade
  fica na sua casa, sem sprite tampando a outra.
- **Aegislash refeito:** sprite chibi nova azul e vermelha.
  Cada espada **nasce azul OU vermelha e não troca de cor**.
  Buff/debuff **somente ao fundir espadas**: bola azul numa
  carta aleatória do próprio campo (buff permanente até fundir)
  ou bola vermelha numa carta aleatória do adversário no PvP
  (enfraquecimento permanente até fundir), com a bola voando até
  o alvo e **bolinha azul/vermelha pequena em cima da carta**.
  Fusão comum remove mesmo virando a mesma carta maior; Celebi
  subir o nível mantém. Campanha: vermelha em monstro inimigo
  aleatório até morrer. Cooperativo: vermelha não prejudica
  parceiro/aliado, dá o mesmo buff da azul. Cópia do Mew herda
  a cor visual mas não dispara; só espada real consumida joga.
  Talentos remapeados sem recobrar núcleos (Eco da Fusão,
  Equilíbrio e Supremo jogam bola extra da mesma cor).
Atualização obrigatória 1.97, contentVersion 98, sem APK novo
e sem SQL novo.

## Tempo real, barril e Dragonite (1.98)

Diagnóstico do relato "parece 20 fps": eram os dois. **Lag:** a
qualidade mínima segurava o desenho do campo a ~30fps e o espelho
do PvP a 10fps, com DPR/partículas ainda altos para celular fraco.
**Câmera lenta:** o loop cortava `dt` em 0,05s — a 15fps a
simulação andava a 0,75x do relógio real e a 10fps a 0,5x, então
monstros/ataques/relógio do PvP atrasavam junto com o lag. O ritmo
base em si (monstro comum ~45px/s num caminho de ~1.586px ≈ 35s
para atravessar; PvP ~52px/s ≈ 30s; ataques ~1/s) não foi mexido,
para não quebrar o balanceamento.

Correções, sem mudar regra de balanceamento:

- Loop em tempo real: o tempo decorrido (teto 0,25s) é simulado
  em passos de até 1/30s e desenhado uma vez — a 10/15/20fps a
  simulação volta a andar a 1,0x (antes 0,5x/0,75x/1,0x). Botão
  de velocidade da campanha continua multiplicando.
- Sem teto artificial de desenho do campo; espelho do PvP a cada
  33/40/50ms por qualidade (antes 33/50/100ms).
- DPR máximo 1,15/1/0,8 por qualidade (antes 1,25/1,1/1): num
  canvas CSS de 390×700, pixels internos caem de ~330 mil para
  ~273 mil no leve e ~175 mil no mínimo. Partículas com teto
  84/32/18 e escala de efeitos 1/0,4/0,2; sem suavização de
  imagem no nível mínimo; HUD a cada 15 quadros.
- **Barril do Pikachu:** duração 10s +0,4s/ponto (máx. 14s) →
  **6s +0,25s/ponto (máx. 8,5s)**, em linha com os bônus de
  5–11s dos outros heróis; continua explodindo ao expirar.
  Vale jogador, bot e parceiro (motor compartilhado).
- **Dragonite lendário fortalecido:** índice de poder
  (dano×raridade/recarga+utilidade) era 2.313, só +6% sobre o
  Charizard épico (2.175) e com a recarga mais longa (31s).
  Agora: recarga 31s → **27s**, dano base 4.290 → **5.000**,
  dano de exibição 936 → 1.120, índice **3.094** (+42% sobre o
  épico mais forte; Pikachu comum 1.937, raros 1.682–1.833,
  Gengar épico 1.650). Ativação: dano em todos 0,45x → 0,6x da
  base, empurrão 60 → 90, lentidão 0,55/2,5s → 0,45/3,2s,
  Guardião Espectral 25s → 28s com dano 1.500+180/ponto →
  1.900+240/ponto, paralisia PvP 2,2s → 2,8s, onda segurada
  6s → 7s; lacaio +60%+4/ponto → +75%+5/ponto e demais
  parâmetros do kit reforçados. Vale jogador, bot e parceiro.

Atualização obrigatória 1.98, contentVersion 99, sem APK novo e
sem SQL novo. FPS real só confirma no aparelho do Jefferson.

## Nitidez de volta (1.99)

Relato: "qualidade muito baixa, tudo desfocado" após a 1.98.
Causas: a Automática já nascia no nível leve no celular (DPR 1),
caía para DPR 0,8 sem suavização ao primeiro sinal de lag
(quadro >19ms) e a recuperação exigia quadro <11ms — impossível
numa tela de 60Hz (quadro mínimo ~16,7ms), então nunca voltava
a ficar nítido.

Reequilíbrio, sem mudar regra/gameplay e mantendo os ganhos que
não borram (loop em tempo real sem câmera lenta, caches, HUD sem
escrita repetida, teto de partículas, espelho PvP espaçado):

- **Automática começa nítida** (nível 0) também no celular.
- Teto de DPR: **2 no cheio, 1,5 no Leve, 1,15 no Mínima**
  (antes 1,15/1/0,8), nunca abaixo de 1; suavização de imagem
  sempre ligada (alta no cheio, média nos demais). Sprites
  pré-escalados com folga 2x.
- Adaptativa só cai se o FPS realmente sofrer: quadro médio
  >26ms (≈ abaixo de ~38fps) desce um nível, >38ms pula ao
  mínimo; recupera um nível após 3s de folga (<18,5ms).
  Leve/Mínima manuais continuam como piso escolhido.
- Partículas com teto 84/48/24 e escala de efeitos 1/0,6/0,35
  (antes 84/32/18 e 1/0,4/0,2).
- Medição (canvas CSS 390×700): pixels internos antes
  ~273 mil (leve de nascença) e ~175 mil (mínimo); agora
  ~1.092 mil no cheio, ~614 mil no leve e ~361 mil no mínimo —
  custo de pintura proporcional aos pixels, compensado pela
  adaptativa só descer com lag real e voltar a subir com folga.

Atualização obrigatória 1.99, contentVersion 100, sem APK novo
e sem SQL novo. Nitidez/FPS reais só confirmam no aparelho.

## Mewtwo e Giratina fortalecidos (2.00)

Relato: "Tanto o Mewtwo quanto o Giratina estão muito fracos",
com prints de atributos das referências (Monge: dano 626,
intervalo 0,7s, horizontal +200%, vertical +100%, interseção
+150%, área 25%, Incremento 27,5%, duração 10s, recarga 7s;
Caçadora: dano 1138+342, intervalo 0,45s, bônus por classe
3,5%, 20 classes +60%, 35 classes +100%, ricochetes 4).

Diagnóstico (nível de coleção 7, fusão 1, alvo único, sem
talentos/formação): os bônus de formação do Mewtwo e os de
classe do Giratina **já valiam** nos números das referências
(jogador, bot e parceiro pelo mesmo motor); o problema era o
dano base ancorado abaixo da escala — Mewtwo 430 (DPS ≈ 614,
abaixo do Moltres ≈ 654 e perto das épicas Gengar ≈ 542 /
Dragonite ≈ 539) e Giratina 170 (DPS ≈ 391 com total 1,
abaixo das épicas), com projéteis seguintes a 20% e
ricochete a 40%.

Reforço:

- **Mewtwo:** dano 430+32/nível → **626+47/nível** (Nv. 15:
  686 → 1.002); DPS solo Nv. 7 ≈ 614 → **≈ 894**, Nv. 15
  ≈ 980 → **≈ 1.431**. Dano bônus 150+11 → 219+16. Formação
  inalterada (+200%/+100%/+150%/área 25%, Incremento 27,5%
  +2,5%/nível por 10s, recarga 7s, herói 5,5% +0,5%/nível):
  horizontal ≈ 2.683 DPS, vertical ≈ 1.789, Harmonia
  (cruzamento) ≈ 8.057 + área — exige 5 Mewtwo em cruz.
- **Giratina:** dano 170+18/nível → **340+36/nível** (Nv. 15:
  314 → 628); DPS solo Nv. 7 (total 1) ≈ 391 → **≈ 782**,
  Nv. 15 ≈ 722 → **≈ 1.444**. Dano bônus 60+6 → 119+13.
  Projéteis seguintes 20% → **50%**, ricochete 40% → **60%**
  (até 4 inimigos), nos três lados (jogador, bot, parceiro e
  Sombras). Bônus por total inalterado: +3,5%/ponto, total 20
  +60%, total 35 forma Origem +100%.
- Comparação Nv. 7 solo: Mewtwo ≈ 894 e Giratina ≈ 782 DPS
  ficam acima de Moltres (≈ 654), Zapdos sem carga (≈ 518,
  sem contar cadeia/cargas) e Charizard Lendário (500, sem
  cone/queimadura) e bem acima das épicas de dano (≈ 470–542)
  — escada lendária > épica mantida, com os dois no topo do
  dano de alvo único, como as referências. Com formação/total
  altos eles disparam, que é a identidade das duas cartas.

Atualização obrigatória 2.00, contentVersion 101, sem APK novo
e sem SQL novo. Força real só confirma no aparelho.

## Recorte do Mewtwo corrigido (2.01)

Relato com print do detalhe da carta: "Mewtwo está com uma
parte que não foi cortada" — um pedaço branco sem recortar
atrás do corpo/cauda, à esquerda da sprite parada.

Causa: na folha `assets/sprites-chibi/sheet-1.webp`, a região
cercada pelo contorno da cauda e da cabeça do Mewtwo parado
(dex 150) tinha ficado opaca branca em vez de transparente.
Removida só essa região (983 px, caixa relativa x 35–84,
y 75–148 no recorte 256×226), preservando o chibi e o
contorno grosso; a folha foi reencodada em WebP qualidade 92
(799.810 → 941.300 bytes) para não degradar as demais
sprites na recompressão.

Conferência visual sobre fundo laranja e escuro: Mewtwo
parado sem o resto branco; pose de ataque
(`attack-1.webp`) já estava transparente na mesma região;
formas Nirvana e Mega Mewtwo Y sem o defeito (o branco do
Nirvana é o halo intencional). Auditoria das vizinhas da
mesma fileira da folha (147, 148, 149, 151, 169, 172, 220) e
da folha inteira sobre fundo laranja: nenhum outro resto
branco de recorte — os brancos restantes são corpo/barriga
intencionais das sprites. Sem mudar regras.

Atualização obrigatória 2.01, contentVersion 102, sem APK novo
e sem SQL novo. Recorte no aparelho só confirma após publicar.


## Sprites de estado do Mewtwo (2.02)

Pedido: "Ele tbm deve ter duas outras sprites, uma pra quando
ativa o incremento de mana e outra pra quando fica na
interceção".

Duas sprites chibi novas (parado + pose de ataque própria),
geradas a partir da sprite atual e conferidas sobre fundo
laranja e escuro, sem resto de recorte, nas células livres da
fileira 1 das folhas `sheet-3.webp`/`attack-3.webp`
(chaves `150-increment` e `150-harmony`):

- **Incremento ativo**: forma dourada de meditação — palmas
  juntas, halo circular dourado atrás da cabeça, orbes
  dourados e olhos violeta-dourados; ataque com palma
  empurrando orbe dourado-violeta. Volta à sprite normal ao
  expirar os 10s.
- **Interseção/Harmonia** (desde a 2.04, só com 5 Mewtwo na
  linha + 3 na coluna): braços abertos em equilíbrio com
  cruz de luz rosa-violeta (feixe vertical + horizontal) atrás
  do corpo e olhos rosa; ataque com as duas mãos disparando a
  cruz de energia. Volta ao normal ao sair do cruzamento ou
  fundir.
- **Prioridade**: se os dois estados coincidirem, vence a
  sprite da Harmonia e o Incremento continua sinalizado pelo
  anel dourado pulsante. O estado vence temporariamente a
  forma de talento (Nirvana/Mega Mewtwo Y), que volta ao
  expirar/sair da cruz. Sem texto sobre a carta; o selo 🧘 e
  os anéis redundantes saíram (o anel dourado só fica no caso
  combinado).
- Vale jogador, bot, espelho online e parceiro do cooperativo:
  os campos `increment`/`harmony` já viajavam em todas as
  visões/snapshots, então a sincronia visual acompanha sem SQL
  novo. Unidade arrastada também mostra o estado.

Atualização obrigatória 2.02, contentVersion 103, sem APK novo
e sem SQL novo. Visual no aparelho só confirma após publicar.

## Novidades da versão 2.03

- **Cooperativo bem mais difícil** (relato: Andar 9 vencido tranquilo com
  bot parceiro matando quase tudo sozinho): HP geral +12% no Andar 1 até
  +55% do Andar 12 em diante (Andar 9 ≈ +49%), mais monstros por onda,
  ouro de farm maior (×1,8–2,7) e bot aliado limitado pelo menor entre
  média do deck do jogador e teto do andar (Andar 9 ≈ Nv. 8).
- **5 chefes = 5 chefes mesmo**: todos os chefes do andar são chefes de
  verdade (👑, 2 corações, HP de chefe — os anteriores ao final com
  fator 19–25× e o final 32×, antes 4 eram mini-chefes de 12× sozinhos
  na onda). Segunda habilidade do chefão final a partir do Andar 8.
- **14 habilidades de chefe** adaptadas da referência pesquisada
  (relatório em `~/workspace/research_notes/`): as 10 existentes +
  🦠 Infecção que espalha (Arbok), 🐒 Cajado Giratório imune a
  atordoamento (Mankey Rei), 🦊 Portal Ilusório que invoca outro chefe
  (Ninetales) e 🛡️ Escudo Espectral com investida (Cubone Cavaleiro).
  Nomes da referência só aqui/comentários; no jogo, temas Pokémon.
- **Mini-chefes nas ondas normais**, junto dos monstros, com bem mais
  HP que o comum, 1 coração e sem contar nos chefes do andar:
  🚩 Chansey Estandarte (−70% dano crítico ao redor), 🌪️ Dragonair
  Redemoinho (tornado imune a controle, acelera próximos), 🔥 Magmar
  Incendiário (queima: ataque lento + fusão −1 no fim, incendeia ao
  morrer) e 🔮 Kadabra Cartomante (protege de morte instantânea com
  janelas de dreno). Cooperativo a partir da onda 5 (2/onda nos altos),
  campanha a partir da onda 4 e levas do PvP a partir de 2:30, idênticos
  dos dois lados e fora da absorção do chefe do minuto.
- **Controle com chance**: empurrão por acerto (Voador 35%/45% maestria,
  talento 30%, herói sempre tenta) com chance reduzida contra
  tanque/mini-chefe/chefão (chefão ~12% no Voador) e recuo fracionado
  com retorno decrescente; controle duro com resistência de chance
  (mini-chefe 55%, chefão 35% da chance da fonte, herói melhor);
  lentidão sempre pega com teto por tipo (comum −35%, mini-chefe −28%,
  chefão −18%, sem acumular além); portal só 1× em chefe/mini-chefe;
  tornado, escudo, investida e Rei Macaco são exceções nomeadas.
  Descrições/Info/ajuda atualizados com as chances.


## Harmonia do Mewtwo só com 5+3 (2.04)

Regra confirmada por Jefferson com print: "a interseção só pode
ser ativada quando tiver 5 na mesma linha e 3 [na mesma
coluna]". Antes, a Harmonia ativava com 3+ na linha cruzando a
coluna de 3.

- **Harmonia** (bônus extra de +150% de dano, área de 25% e
  sprite `150-harmony`) só no Mewtwo do cruzamento da **linha
  cheia (5 Mewtwo)** com a **coluna cheia (3 Mewtwo)**.
- **Bônus só horizontal/vertical inalterados**: 3–5 Mewtwo
  consecutivos na horizontal = +200% de dano cada um; coluna
  vertical de 3 = +100% de velocidade cada um. Com 3–4 na linha
  cruzando a coluna cheia, o Mewtwo do cruzamento recebe os dois
  bônus de linha/coluna, mas **sem** o extra da Harmonia, sem
  área e sem a sprite da Harmonia.
- Vale jogador, bot, espelho online e parceiro do cooperativo
  (a regra vive em `computeBoardBonusesFresh`, fonte única dos
  bônus; snapshots já carregam `harmony`). Talentos que miram a
  interseção (Bênção/Equilíbrio/Serenidade) seguem a Harmonia 5+3.
- Info/descrição/ajuda/dica de deck atualizados com a exigência.

Atualização obrigatória 2.04, contentVersion 105, sem APK novo
e sem SQL novo. Visual no aparelho só confirma após publicar.

## Mewtwo amarelo no Incremento, mesmo na interseção (2.05)

Correção de Jefferson: "o mewtwo que está na interseção não
está ficando amarelo quando ativa o incremento de mana".
Antes, com Harmonia+Incremento juntos, a sprite da Harmonia
vencia e o Incremento ficava só no anel dourado.

- **Incremento ativo vence a sprite**: o Mewtwo fica
  amarelo/dourado (`150-increment`) mesmo na interseção 5+3;
  a Harmonia continua sinalizada pelo anel rosa-violeta
  pulsante ao redor.
- **Ao expirar o Incremento**, volta à sprite da Harmonia
  (`150-harmony`) se ainda estiver no cruzamento 5+3; fora
  dele, volta à sprite normal/forma de talento.
- Só Incremento: forma dourada. Só Harmonia: forma da cruz
  de luz. Vale jogador, bot, espelho online e parceiro do
  cooperativo (a prioridade vive em `mewtwoStateChibiKey`,
  fonte única; snapshots já carregam `increment`/`harmony`).
- Info/descrição/ajuda atualizados.

Atualização obrigatória 2.05, contentVersion 106, sem APK novo
e sem SQL novo. Visual no aparelho só confirma após publicar.

## Cruz amarela do Mewtwo (2.06)

Pedido de Jefferson: "Se der faz a mesma sprite da interseção
mais amarela".

- **Terceira sprite de estado** (`150-harmony-gold`, parado +
  ataque, fontes em `assets/sprites-chibi/mewtwo-src/`): o
  mesmo desenho da interseção/Harmonia (braços abertos, cruz
  de luz), recolorido para amarelo/dourado — cruz, olhos,
  cauda e barriga dourados, corpo em tom quente, contorno e
  recorte preservados. Conferida sobre fundo laranja e escuro,
  sem resto de recorte.
- **Estados**: só Harmonia (5+3) = cruz rosa-violeta
  (`150-harmony`); só Incremento = forma dourada de meditação
  (`150-increment`); **os dois juntos = cruz amarela**
  (`150-harmony-gold`), sem anel redundante. Ao expirar o
  Incremento na interseção, volta à cruz normal; fora dela,
  volta à sprite normal/forma de talento.
- Vale jogador, bot, espelho online e parceiro do cooperativo
  (a escolha vive em `mewtwoStateChibiKey`, fonte única;
  snapshots já carregam `increment`/`harmony`). Info/ajuda
  atualizados.

Atualização obrigatória 2.06, contentVersion 107, sem APK novo
e sem SQL novo. Visual no aparelho só confirma após publicar.

## Música de fundo (2.07)

Pedido de Jefferson: musiquinha de batalha e outra na tela
inicial/coleção e afins — no menu em clima de tema de aventura
(só playback) e na batalha inspirada nas batalhas dos jogos.

- **Gerada no próprio jogo** (`js/music.js`, WebAudio, sem
  arquivo de áudio nem download): melodias originais em loop,
  menu animado a 112 BPM (melodia, baixo, arpejo e bateria
  sintetizada) e batalha mais tensa/rápida a 152 BPM. Não é a
  gravação nem a melodia oficial de nenhum tema.
- **Troca automática com fade** ao entrar na batalha
  (campanha/PvP/cooperativo, em `startBattle`) e ao voltar ao
  menu (`backToMenu`), sem sobrepor as duas.
- Começa só após a **primeira interação** do jogador (regra
  dos navegadores), pausa com a aba/app em segundo plano e
  retoma ao voltar. Agendamento leve (timer de 90ms, notas com
  ~0,22s de antecedência), sem custo por quadro.
- **Configurações**: ligar/desligar a música e volume (0–100%,
  padrão 50%), salvos no aparelho junto das demais opções; o
  mudo geral de som também silencia a música.

Atualização obrigatória 2.07, contentVersion 108, sem APK novo
e sem SQL novo. Som no aparelho só confirma após publicar.

## Configurações e música do menu (2.08)

- **Configurações reorganizadas**: a linha Qualidade estava
  quebrada (o botão herdava largura total e espremia a
  descrição palavra por palavra). Agora cada opção é uma grade
  texto|controle, com controle de largura própria; no celular
  (≤420px) volume e qualidade empilham em largura cheia, sem
  sobreposição nem texto espremido. Todas as opções mantidas.
- **Música do menu refeita**: marcha heroica de aventura a
  132 BPM em Sol maior, melodia principal forte e cantável em
  chamada e resposta com respiros, fanfarras de acorde nos
  tempos fortes, baixo marchando raiz/quinta e bateria animada
  com virada no último compasso. Melodia original gerada via
  WebAudio, só playback, sem baixar áudio de terceiros.
  Batalha, fade de troca, volume/mudo e pausa em segundo
  plano mantidos.

Atualização obrigatória 2.08, contentVersion 109, sem APK novo
e sem SQL novo. Layout e som no aparelho só confirmam após
publicar.

## Sons de ataque e batalha (2.09)

Pedido de Jefferson: sons de ataque/batalha no espírito da
referência. Conjunto equivalente **gerado via WebAudio no
próprio jogo** (`js/sfx.js`, sem arquivo de áudio, sem download
e sem copiar gravação de outro jogo):

- **Ataque por tipo/efeito**: projétil ("pew" curto), fogo
  (ruído de chama), gelo (brilho cristalino), elétrico (estalo
  de raio), físico (pancada), suporte (sino subindo) e mágico
  (psíquico/fantasma/veneno); lendária ganha brilho extra por
  cima. Uma vez por salva da unidade, com variação de altura.
- **Impacto, crítico e morte**: impacto baixinho, crítico com
  estalo + sino, monstro caindo com pop descendente e
  chefe/mini-chefe derrotado com explosão + arpejo.
- **Ações**: invocar, fundir (arpejo sobe com o nível de
  fusão), subir mana, pegar/soltar arrastando, erro/sem mana.
- **Eventos**: chefe entrando (fanfarra grave de alerta +
  vibração), mini-chefe, onda nova, coração perdido,
  habilidade, baú/recompensa, moedas, vitória, derrota e
  clique de menu/botões.
- **Mixagem**: compressor no master, teto de 20 vozes
  simultâneas (ataque/impacto/morte com teto próprio) e
  respiro por categoria — campo cheio não vira ruído nem
  custa FPS. Controlado pela configuração de **Som**
  existente (o liga/desliga da música não silencia os
  efeitos; o mudo geral silencia os dois) e nada dispara com
  o app em segundo plano.

Atualização obrigatória 2.09, contentVersion 110, sem APK novo
e sem SQL novo. Som no aparelho só confirma após publicar.

## Formas do Moltres (2.10)

Pedido de Jefferson: o Moltres cercado não mudava de forma de
verdade (a sprite de Fúria era quase igual à normal) e faltava a
forma das 20 almas, no espírito da referência (cercado tira o
capuz; com 20 almas vira demônio).

- **Cercado pelos quatro lados (Fúria)**: sprite nova de ritual
  (`146-fury` refeita, parado + ataque) — crista de chamas
  erguida como capuz tirado, chamas branco-quentes, olhos
  acesos, asas abertas e brasas orbitando.
- **Cercado com 20 almas (15 com talento)**: forma superior
  demoníaca (`146-demon`, parado + ataque) — chamas
  roxas/escuras, chifres curvos, asas maiores e serrilhadas,
  olhos violeta e almas roxas ao redor; brilho e asas de chama
  do campo acompanham em roxo. A forma demoníaca vence a
  cercada; perdeu um vizinho, a Fúria apaga e ele volta à forma
  normal mesmo com as almas guardadas (a mecânica de almas/
  cercado já contava certo: `superior` só com Fúria ativa e
  almas no limiar).
- Vale jogador, bot, espelho online, parceiro do cooperativo e
  arrasto: a escolha vive em `moltresStateChibiKey`
  (`js/render.js`) e os campos `fury`/`superior` já viajavam em
  todas as visões/snapshots. Sem texto sobre a carta. Artes
  geradas em `assets/sprites-chibi/moltres-src/`, recortadas nas
  células livres da folha 3 (`sheet-3.webp`/`attack-3.webp`).
- Info/descrição/ajuda atualizados com as duas formas.

Atualização obrigatória 2.10, contentVersion 111, sem APK novo
e sem SQL novo. Visual no aparelho só confirma após publicar.

## Contadores no dock + talentos do Moltres (2.11)

Pedidos de Jefferson: contador de almas do Moltres e contador
de fusão do Giratina na própria imagem do deck/dock inferior
(onde clica para ativar), só o número pequeno e legível, sem
texto; e verificar se os talentos do Moltres estão funcionando.

- **Contadores no dock**: selo só com o número no canto inferior
  esquerdo da foto da carta embaixo — almas do Moltres e total
  combinado de classes de fusão dos Giratina em campo (cópia do
  Mew fora, mesmo total do motor de dano). Atualiza ao vivo via
  `updateBattleCards`/`dockCounterState` (`js/battle.js`), que já
  roda no HUD dos três modos; no cooperativo online o convidado
  lê as próprias almas/tabuleiro sincronizados. Cor muda nos
  marcos: Giratina âmbar no 20 e vermelho no 35; Moltres roxo
  ao atingir o limiar da forma demoníaca (20, ou 15 com
  talento). A placa "👻 Fusão N" do tabuleiro foi removida
  (`drawGiratinaCounterOn` saiu de `js/render.js`), sem duplicar.
- **Auditoria dos talentos do Moltres** (simulação com os
  scripts reais, jogador/bot/parceiro pelo mesmo motor):
  Cruz de Brasas, Almas Ancestrais, Ritual Acelerado, Sol
  Interior, Guardião Vingativo e o único do Nv. 15 já
  funcionavam como descrito. **Cinzas que Curam foi corrigido**:
  só limpava `frozenUntil`; agora `moltresSacrificeCleanse`
  acorda também do sono (`sleepUntil`) e da pedra de gelo do
  chefe (`iceFrozen`), nos três lados (jogador, bot e parceiro
  do cooperativo). A descrição do talento do Nv. 15 foi
  alinhada à união de efeitos (pulso, quebra de defesa,
  queimadura/área, +22% de dano, +12% de crítico e Guardião
  mais forte/veloz que rebaixa ao morrer no campo do oponente).
- Info/ajuda atualizados com o contador no dock.

Atualização obrigatória 2.11, contentVersion 112, sem APK novo
e sem SQL novo. Visual no aparelho só confirma após publicar.

## Loja reorganizada (2.12)

Relato de Jefferson com print: "Loja está ruim a visualização" —
cartões espremidos em 3 colunas, descrição longa sobrepondo o
ícone (núcleo de elemento) e informação demais por cartão.

- **Vitrine agrupada por tipo**: 🎴 Cartas, ⭐ Herói,
  🪙 Moedas e núcleos e 🎒 Equipamento, com cabeçalho de seção.
- **Cartão limpo**: imagem em área fixa de 86px, quantidade em
  selo sobre a imagem (×25, 10.000), nome, uma linha curta
  (raridade/categoria e o essencial: "você tem 2.517",
  "Elemento aleatório · p/ talentos", "Você escolhe o
  elemento") e botão de compra com o preço. Saíram as
  descrições longas que vazavam; os três núcleos viraram
  ícones médios lado a lado, sem estourar o cartão.
- **Grade legível**: 2 colunas no celular (~166px por cartão
  em 390px) e 3 em tela larga/PC (~164px nos 560px do app),
  rolagem suave por dentro da grade, vendido esmaecido com
  selo. Preços, ofertas e regras de compra não mudaram —
  economia intacta.

Atualização obrigatória 2.12, contentVersion 113, sem APK novo
e sem SQL novo. Visual no aparelho só confirma após publicar.


## Loja: cartões inteiros (2.13)

Relato urgente de Jefferson com print: "Agora não da nem para
comprar" — só imagem e selo de quantidade apareciam, nome
cortado na borda e botão de comprar fora do cartão.

- **Causa**: `height:100%` no cartão dentro de linha
  automática da grade gerava altura circular curta e o
  `overflow:hidden` cortava nome, linha curta e botão.
- **Correção**: linha da grade acompanha o conteúdo
  (`grid-auto-rows:min-content`), cartão com altura natural
  e mínimo de 248px (232px em telas ≤380px) — comporta
  imagem (86/74px) + nome (até 2 linhas) + linha curta
  (até 2 linhas) + botão (46/44px) + respiros, sem corte e
  clicável. Filhos do cartão não encolhem; botão preso em
  baixo com `margin-top:auto`. Grade com respiro inferior
  maior para o dock não cobrir o último cartão.
- Agrupamento por tipo e economia intactos.

Atualização obrigatória 2.13, contentVersion 114, sem APK novo
e sem SQL novo. Visual no aparelho só confirma após publicar.


## Loja enxuta, sem cópia/item de herói (2.14)

Pedidos de Jefferson: "É só reduzir o texto das coisas tem
muita informação desnecessária, por exemplo o poliwag, que por
ser uma carta azul já está subentendido que é raro, e por ter
quantidade sabemos que é cópia, então não precisa dizer que é
uma carta rara e que serve pra subir nível da carta" e "Só
quando for herói avisa que é herói, mas herói não deve ser
comprado pela loja ali, nem os itens de herói".

- **Cartão mínimo**: imagem, nome, selo de quantidade e preço
  no botão. Saíram raridade escrita (a cor já indica),
  categoria, "você tem N", "desbloqueia", "cópias p/ nível",
  "elemento aleatório", "você escolhe o elemento" e as
  descrições de moedas/gemas. Só o herói mantém aviso: selo
  "Herói" sobre a imagem.
- **Fora da loja**: oferta de cópias de herói e de
  item/equipamento de herói removidas da geração de ofertas
  (e o grupo 🎒 Equipamento da vitrine). Sem herói
  bloqueado, simplesmente não há oferta de herói — nada
  quebra em saves antigos, pois as ofertas são regeradas.
- **De onde continuam vindo**: cópias de herói de baús,
  passe, trilha de troféus e arena; equipamento de baús,
  missões, passe, trilha e carreira. Nessas telas o aviso
  de herói continua ("Herói épico", "cópias de herói",
  "equipe no detalhe do herói"). Ajuda atualizada.
- Agrupamento restante (Cartas, Herói, Moedas e núcleos),
  preços e regras de compra intactos; altura mínima do
  cartão caiu para 204px (188px em telas ≤380px) sem a
  linha de texto.

Atualização obrigatória 2.14, contentVersion 115, sem APK novo
e sem SQL novo. Visual no aparelho só confirma após publicar.

## Itens do herói e forja (2.15)

Pedido de Jefferson com print da tela de itens da referência:
melhorar o sistema de itens de herói — item normalmente comum,
subindo de raridade até lendário, nível com cópias iguais,
raridade consumindo outra cópia igual no nível máximo e material
de fabricação ganho em passe, trilha, carreira etc.; 100 desse
material + ouro fabricam uma arma/item aleatório.

- **Tela própria** em Menu → 🎒 Itens do herói: contador
  Itens N/300, grade 4 por linha com imagem, cor da raridade,
  ✓ equipado, Nv. e progresso de cópias (ex.: 1/2), filtros por
  slot e painel do item selecionado com bônus e botões.
  Texto enxuto: cor indica raridade.
- **13 tipos**: espada, arco, lança, cajado e varinha; armadura
  de guerreiro, manto de mago, capa e escudo; amuleto, anel,
  medalhão e orbe. Bônus por tipo × raridade × nível valem em
  batalha (habilidade/time/mana; tetos de segurança mantidos),
  para jogador, bot e parceiro pelos perfis existentes.
- **Nível máximo**: comum 5, raro 7, épico 9, lendário 10.
  Subir nível consome cópias iguais (mesmo tipo e raridade,
  não equipadas) + 🔨 material de forja:

  | Raridade | Cópias por nível | 🔨 por nível | Raridade seguinte |
  |---|---|---|---|
  | Comum | 1, 1, 2, 2 | 10, 15, 25, 40 | 1 cópia + 🔨50 + 🪙5.000 |
  | Raro | 1, 1, 2, 2, 3, 3 | 20, 30, 45, 65, 90, 120 | 1 cópia + 🔨100 + 🪙15.000 |
  | Épico | 1, 2, 2, 3, 3, 4, 4, 5 | 40, 60, 85, 115, 150, 190, 240, 300 | 1 cópia + 🔨200 + 🪙40.000 |
  | Lendário | 1, 1, 2, 2, 3, 3, 4, 4, 5 | 60, 90, 130, 180, 240, 310, 390, 480, 580 | — |

- **Fabricação**: 100 🔨 + 5.000 🪙 = item aleatório
  (88% comum, 10% raro, 1,8% épico, 0,2% lendário). Baús também
  passam a entregar normalmente item comum.
- **Material 🔨** entra no passe (a cada 3 níveis), trilha de
  troféus, carreira, missões diária/semanal de cooperativo/fusão
  e prêmio de arena/prestígio.
- **Migração sem perda**: item antigo vira o tipo equivalente na
  mesma raridade (nível inicial 1/2/3/4 por raridade, bônus
  preservado/aprimorado) e continua equipado no mesmo herói.
  Material fica em `equipment.forge` no save existente.
- Item de herói continua **fora da loja** (regra da 2.14).

Atualização obrigatória 2.15, contentVersion 116, sem APK novo
e sem SQL novo. Visual no aparelho só confirma após publicar.

## Bônus próprios dos itens do herói (2.16)

Pedido de Jefferson: cada item dá um bônus diferente — espada
+ataque, arco +velocidade de ataque, cajado +mana ao matar etc.
Agora cada um dos 13 tipos tem **um bônus principal exclusivo**
(sem dois tipos com o mesmo), escalando com raridade
(comum ×1, raro ×1,7, épico ×2,6, lendário ×3,8) e nível
(+8% por nível), com tetos de segurança por bônus:

| Item | Bônus (comum Nv. 1) | Teto |
|---|---|---|
| ⚔️ Espada | +8% ataque do herói | +60% |
| 🏹 Arco | +3,5% velocidade de ataque do time | +25% |
| 🔱 Lança | +10% dano do time em chefes/mini-chefes | +75% |
| 🪄 Cajado | +12% mana ao matar (sobre a recompensa) | +90% |
| ✨ Varinha | −4% recarga do herói | −30% |
| 🥋 Armadura | +4% dano do time | +30% |
| 🧥 Manto | +8 mana inicial | +60 |
| 🌫️ Capa | −4% custo de invocação | −30% |
| 🛡️ Escudo | 4% de bloquear vazamento (sem perder coração) | 30% |
| 🍀 Amuleto | +4% crítico do time | +30% |
| 💍 Anel | +0,12 mana/s | +0,80/s |
| 🏅 Medalhão | +12% dano crítico do time | +90% |
| 🔮 Orbe | +2 mana ao fundir (arredondado) | +8 |

Vale em batalha para jogador, bot e parceiro: perfis online
(PvP/cooperativo) transmitem os bônus normalizados com teto, e o
bot equipa um item por slot conforme a arena. No cooperativo, o
bônus do cajado entra depois da divisão normal de mana, para o
dono do cajado; o escudo vale pelo dono do fluxo que vazou.
Painel do item mostra só o bônus dele, enxuto.

Atualização obrigatória 2.16, contentVersion 117, sem APK novo
e sem SQL novo. Visual no aparelho só confirma após publicar.

## Economia de mana sem teto (2.17)

Pedido de Jefferson: rever o teto de 60 como na referência —
lá não há teto e monstros/chefes dão mais mana. Pesquisa em
`~/workspace/research_notes/rush-royale-economia-mana-20261229-2311/`
(sem teto de mana acumulada; invocar +10 para sempre a partir
de 10; inicial 100; comum ~10×onda; nível de mana
100/200/400/800), adaptada à nossa densidade de monstros, bem
maior que a da referência:

- **Mana inicial 100** para jogador, bot e parceiro (o handicap
  do bot de arena baixa fica só nas unidades iniciais).
- **Invocar: 10, 20, 30, 40...** (+10 por invocação, **sem
  teto**; fundir/destruir não reseta nem desconta). HUD mostra
  o custo atual formatado. Capa (−% custo) e Bênção/Maldição
  do Xerneas continuam valendo sobre ele.
- **Nível de mana da carta: 100/200/400/800** (total 1.500 por
  carta, níveis 1→5; Moltres/Mewtwo/Xerneas continuam sem
  nível de mana).
- **Abate comum = 4 + progresso**: minuto do relógio no PvP
  (minuto 0 = 4, minuto 9 = 13); no cooperativo
  `ceil(onda/3) + ceil(√andar/2)` (+ onda/10 no Infinito); na
  campanha `ceil(onda/2) + fase`. Rápido paga igual ao comum,
  **tanque ×3, mini-chefe ×15, chefe ×60** (chefe do PvP no
  minuto 1 ≈ 300, no minuto 10 ≈ 840; no cooperativo a
  recompensa continua dividida entre a dupla). Bônus de onda:
  campanha 40+10×onda+5×fase; cooperativo 80+20×onda no total
  da dupla. Modificador Fonte de Mana: +50 inicial.
- **Geradores reescalados**: fundir devolve 5 + 5% do custo
  atual de Invocar (+ talento/orbe); Celebi e Renascimento do
  Charizard devolvem o mesmo; suporte de mana, mordida do
  Zubat, roubo de mana e bônus de Xatu/Mismagius/Spiritomb
  sobem com o progresso; Sacrifício do Moltres e cartas do Mew
  reembolsam até 200 por unidade/conjunto (sem explodir com o
  custo sem teto); itens de mana: manto +15 inicial (teto 80),
  anel +0,25/s (teto 1,60/s), orbe +3 ao fundir (teto 18) —
  cajado e capa são % e acompanham sozinhos. Herói: gatilhos
  de mana gasta 750/540 (Pikachu) e 900 (frascos), mana fixa
  das habilidades ×3, Pikachu ganha 15% da recompensa do chefe.
  Drenos dos chefes do PvP viraram % da mana guardada.
- **Simulação com o código real** (gasto guloso, fusões em
  cadência realista): PvP 10 min gera ~27,9 mil de mana,
  66 invocações, próxima a 670, cartas quase todas no Nv. 5 e
  sobra pequena; com 70% de abates, tabuleiro com 12 e sem
  travar. Cooperativo: Andar 1 ~6,3 mil (próxima invocação
  320), Andar 9 ~15,3 mil (410), Andar 40 ~29,4 mil (540),
  Andar 100 ~32,5 mil (560), Infinito até a onda 50 ~106 mil
  (próxima ~1.440) — custo e renda inflam juntos, campo enche
  no ritmo das fusões e não trava sem mana. Campanha: fase 1
  ~2,7 mil, fase final ~9,2 mil.

Atualização obrigatória 2.17, contentVersion 118, sem APK novo
e sem SQL novo. Visual no aparelho só confirma após publicar.

## Menus leves: fim do travamento fora de partida (2.18)

Jefferson relatou em 29/12/2026 que no Chrome do PC o jogo
parava de responder depois das atualizações de itens
(2.15–2.17), inclusive mexendo entre os menus fora de partida.
Causa medida em simulação com o código real e inventário
cheio (300 itens): **uma passagem da grade de itens levava
16,8s**, porque (1) a validação completa do inventário
(`ensureEquipment`: re-sincronizar todos os itens e conferir
todos os slots) rodava a cada consulta miúda
(`forgeMaterial`, `equipmentOwner`, `equipmentByUid`) e a
grade fazia milhares de consultas por desenho — cópias e dono
varridos item a item; e (2) `renderMeta` desenhava **todas**
as telas (coleção, heróis, baús, loja, missões, passe, trilha,
itens, carreira) a cada troca de aba e a cada ação, mesmo com
a tela escondida.

Correções, sem mudar regra nenhuma:

- **Validação do inventário cacheada** (WeakMap): só revalida
  quando a estrutura muda (save carregado, item ganho/consumido);
  equipar, tirar e subir nível/raridade mantêm o estado válido.
  Bônus do item só recalcula se tipo/raridade/nível mudarem.
- **Grade de itens com contagens pré-computadas** (donos e
  cópias livres por tipo|raridade montados uma vez por desenho).
  Medição depois: passagem da grade **0,29ms** (antes 16.778ms);
  mesmo o caminho antigo de consultas caiu para ~5ms.
- **`renderMeta` só desenha a aba visível** (+ carteira e selos
  de resgate, que aparecem em qualquer tela); as outras telas
  se desenham ao abrir. Em batalha, nenhuma tela de menu desenha.
- **Loop de batalha para nos menus**: o `requestAnimationFrame`
  não acorda mais 60×/s fora de partida; `startBattle` religa.
- **Save enxuto nos itens**: uid/tipo/raridade/nível (nome,
  ícone, slot e bônus recalculados na carga; item legado sem
  tipo mantém nome/slot p/ migração) — autosave e envio à
  conta bem mais leves com inventário cheio.

Verificação em simulação: fabricar, subir nível até o máximo,
subir raridade consumindo cópia, equipar e bônus do herói,
ida e volta do save enxuto e migração de item legado — tudo
ok; troca de aba desenha só a tela aberta. Atualização
obrigatória 2.18, contentVersion 119, sem APK novo e sem SQL
novo. Sensação no PC só confirma após publicar.

## Menu de Cartas, herói/itens por deck, elemento semanal e crítico da conta (2.19)

Pedido de Jefferson em 29/12/2026, com prints da referência e
pesquisa de crítico/facção
(`~/workspace/research_notes/rush-royale-critico-faccao-20261230-0006/report.md`).
Esclarecimento dele no mesmo dia: **o bônus semanal é por
elemento do Pokémon** (Fogo, Água, Planta, Elétrico, Fantasma
etc. — o tipo que a carta já tem), sem facções novas.

- **Menu de Cartas novo**: painel do deck ativo com o **herói
  equipado atrás do deck** (arte grande, nível, nome), itens
  equipados em círculos com nível, as 5 cartas com nível e
  barra de cópias, recarga do herói e **números 1–5 embaixo do
  deck** para trocar de deck. Clicar no herói abre o detalhe
  dele (arte, nível, cópias, habilidades, selecionar/atualizar).
  Embaixo: faixa do bônus semanal de elemento + selo do
  crítico da conta, contador **Encontrou: X/Y**, filtros por
  elemento e sub-abas **Unidades | Herói | Itens** (a coleção
  de heróis mora dentro de Cartas; a navegação inferior troca
  Heróis por Itens). Ordenação liberadas primeiro por raridade
  mantida; só a sub-aba visível desenha (lição da 2.18).
- **Herói e itens por deck**: cada um dos 5 decks tem seu
  próprio herói (`deckHeroes`) e seus itens equipados
  (`deckEquipment`, slot → uid). Trocar herói/itens de um deck
  não mexe nos outros, e **o mesmo item pode estar equipado em
  vários decks/heróis** ao mesmo tempo (item equipado em
  qualquer deck não é consumido como cópia). Migração sem
  perda: save antigo replica o herói atual e os itens dele nos
  5 decks; depois cada deck muda sozinho (`deckMigrated` evita
  ressuscitar item tirado de todos). Batalha, PvP e cooperativo
  usam herói+itens do deck ativo.
- **Bônus semanal de elemento**: toda semana (segunda a
  domingo) **2 elementos** ganham o mesmo bônus por 7 dias,
  rotação determinística pela semana (igual para todos, sem
  servidor), com tempo restante na faixa de Cartas. Modificadores
  em rodízio, escalando com as cartas dos elementos da semana
  no deck: **Reembolso** (fundir unidade do elemento devolve
  50 de mana × classe resultante), **Mana Inicial** (+50 ao
  invocar unidade do elemento), **Bênção Crítica**
  (+7% +0,5%/carta de chance de crítico do elemento),
  **Aceleração** (+30% +2,5%/carta de velocidade do elemento) e
  **Multiplicação** (+30% +5%/carta de geração de mana, com
  carta de dano do elemento no deck). Vale para jogador, bot e
  parceiro (inclusive ações do parceiro online no cooperativo).
- **Crítico da conta**: percentual global no selo de Cartas.
  Não é chance — é o bônus de dano crítico, somando os níveis
  de toda a coleção: carta maxada vale **comum +45%, rara
  +59%, épica +77%, lendária +105%** (incrementos por nível na
  tabela clássica adaptada; lendária conta a partir do Nv. 7,
  carta nova = +0) e herói soma a cada 4 níveis
  (+2/+3/+4/+6% por passo conforme a raridade). Teto 3.600%
  (coleção máxima ≈ 3.385%). Em batalha a **chance** é
  separada e pequena: **base 7%** para todas (substitui o
  crítico por espécie no rolamento genérico; golpes especiais
  de crítico do Machamp/Dragonite seguem próprios) + talentos,
  itens, elemento da semana e herói; o acerto crítico causa
  **dano × (1 + crítico da conta/100 + bônus em batalha)**
  (talentos/itens de dano crítico somam por cima). Bot tem
  crítico simulado por arena (Arena 1: 50% → Arena 10: 1.300%,
  prestígio +50/arena); perfil online transmite o valor com
  teto anti-adulteração; bot aliado do cooperativo escala pelo
  teto de nível do andar.
- Simulação de contas: iniciante 0% (crítico ainda sem bônus,
  sobe rápido upando), média (tudo Nv. 6, lendárias 7) ≈ 616%
  e coleção alta (tudo Nv. 12, lendárias 11) ≈ 2.170% — com
  chance base de 7%, o multiplicador médio de dano vai de
  1,00× a ≈1,43× e ≈2,52× nesses estágios; é o eixo de
  progressão da coleção, com o bot acompanhando por arena.

Verificação em simulação com o código real: tabelas de
crítico somando 45/59/77/105, herói por deck isolado, mesmo
item em 2 decks sem vazar ao trocar, migração replicando nos
5 decks sem ressuscitar, semana determinística com 2
elementos, os 5 modificadores aplicando nos valores certos e
menu renderizando (45 unidades, 6 heróis, 20 renders em
~11ms com DOM falso). Sem navegador headless neste ambiente:
visual no celular/PC só confirma após publicar. Atualização
obrigatória 2.19, contentVersion 120, sem APK novo e sem SQL
novo.

## Escala de HP dos monstros em degraus (2.20)

Pesquisa da referência: HP absoluto não é publicado; a escala é
por onda **em degraus** (comuns aceleram da onda 3, mini/chefes
da 4, velocidade sobe tarde) e a fase final tipo Death Wave tem
HP efetivo **+10–15% a cada 10s**. Calibração por TTK (tempo
para matar), já contando o crítico da conta da 2.19. Helper
compartilhado `hpCurveMul(progresso, degraus)` em `js/data.js`,
com múltiplos por tipo `ENEMY_HP_MUL`: rápido **0,6×**, comum
**1×**, tanque **3,6×**, mini-chefe **9×** (coop escala com o
andar até ~14×, campanha com a fase), chefe **32×** de
referência (coop 19–25×/32× por posição × dificuldade do
andar; campanha 22×→36× da fase 1 à final; PvP fórmula própria
com absorção por cima).

- **PvP (por minuto)**: comum nasce com 780 × fator de arena
  (1 + 0,32×(arena−1)) e cresce em degraus por minuto —
  ×2,45/min (min 0–2), ×2,75 (2–4), ×2,85 (4–7), ×3,00 (7–10),
  ×1,90 depois — com expoente de pressão maior nas arenas
  baixas (decide cedo) e menor nas altas. Depois do minuto 10,
  **Death Wave**: +12% de HP efetivo a cada 10s por cima do
  degrau e velocidade dos monstros +1/min (teto +6). Chefe a
  cada minuto: base 88.400 × arena (1 + 0,45×(arena−1)),
  chefão ×2,45 do mini, **×3,2 a cada par de chefes** (mais
  rápido que o comum), aceleração extra ×1,18/par do 7º chefe
  em diante e Death Wave igual à dos comuns depois do 10º;
  absorção continua somando por quantidade (2%/monstro, teto
  60% da base).
- **Cooperativo (andar × onda)**: HP do comum = 640 × curva da
  onda × curva do andar × dificuldade — base já conta o DPS
  dos **dois** jogadores. Onda em degraus: +6%/onda (1–2),
  +10% (3–5), +15% (6–9), +20% (10–14), +18% depois, sem o
  teto linear antigo na onda 14. Andar em degraus: ×1,24/andar
  (1–8), ×1,12 (9–19), ×1,09 (20–39), ×1,07 depois, vezes
  dificuldade/reforço da 2.03 (âncoras próximas às antigas nos
  Andares 9/40/100). **Andar Infinito**: +8,5%/onda até a 10,
  +11% até a 25 e fase final íngreme de **+20%/onda** daí em
  diante — a corrida sempre termina.
- **Campanha (fase × onda)**: comum = 760 × curva da onda
  (+12%/onda nas 1–2, +22% nas 3–5, +30% depois) ×
  multiplicador da fase (1→7,8); chefe da fase 22×→36× o
  comum conforme a fase, mini-chefe 9× + 0,7×/fase.

Simulação com o código real (DPS de tabuleiro pelo dano
mediano das cartas × fusão × nível de mana × crítico da conta
com chance base de 7%): PvP chefe com TTK de ~7–29s até o 10º
chefe nas contas iniciante (Arena 1, crítico 50%), média
(Arena 5, 616%) e alta (Arena 10, 2.170%), comum com TTK de
foco <1s no começo (o gargalo é o fluxo), 1–4s no meio e
pressão decidindo depois do minuto 8–10, com a Death Wave
encerrando partidas longas; cooperativo com chefe final em
~8s (dupla iniciante, Andar 1), ~21s (média, Andar 9) e ~55s
(alta, Andar 40) de DPS somado da dupla — Andar 100 segue
sendo conteúdo de conta maximizada (DPS recomendado ~199M,
acima do modelo sem talentos/suporte/área). Atualização
obrigatória 2.20, contentVersion 121, sem APK novo e sem SQL
novo.

## Faixa do chefe e recompensas enxutas do PvP (2.21)

Pedido de Jefferson com prints da referência (barra do chefe e
tela de vitória).

**Faixa do chefe** (`js/hud.js`, markup no `pvpMidBar`): faixa
própria escura com placar (corações dos dois lados + relógio/onda)
e barra grande de HP vermelha por chefe — retrato, nome,
habilidade e HP formatado dentro da barra (`6,9M`, `850 mil`).
No **PvP** fica entre os dois tabuleiros com os dois chefes
("Chefes do oponente" em cima, "Seus chefes" embaixo; oponente
lido do bot simulado ou do snapshot online, que já trazia
hp/maxHp), e quem resolveu primeiro mostra "✓ resolvido" enquanto
espera o outro lado. No **cooperativo** fica no topo da batalha
com o chefe do parceiro e o seu (um lado resolvido segura a
altura da faixa); na **campanha**, chefão e mini-chefe ganham uma
linha cada, com corações e onda no placar. Sem chefe, a faixa
some no cooperativo/campanha e volta a ser só o placar no PvP.
A placa de habilidade sobre o chefe no canvas, o anúncio de
chegada e os selos do HUD continuam. Performance: assinatura
quantizada (texto do HP + preenchimento em passos de 0,5% via
`transform: scaleX`) — passo de simulação sem mudança não escreve
nada no DOM; a arena só relayouta quando o nº de linhas muda. A
barra antiga dentro da arena (desligada por CSS desde o PvP
dividido) foi removida do HTML.

**Recompensas do PvP enxutas** (`pvpRewardTable` em
`js/arenas.js`), no molde do print — nada exagerado: vitória paga
troféus nas dezenas (base 15–45 pela diferença, como já era),
ouro nas centenas e material de forja, com bônus de troféus pela
arena e pela primeira vitória do dia somando ao total de verdade
(entram no `applyPvpTrophies`). PvP continua **não dando carta**
(regra de 29/12/2026): o item pontual é núcleo de elemento
ocasional. Tabela (arena com teto 10, prestígio incluso):

| | Ouro | Forja 🔨 | Troféus |
|---|---|---|---|
| Vitória | 120+10·arena (130–220) | 7+arena (8–17) | base + (2+arena) + 18 na 1ª do dia |
| Derrota | 25+5·arena (30–75) | 2+⌊arena/3⌋ (2–5) | base (negativo; 0 na proteção da arena menor) |

Na Arena 6 com primeira vitória do dia sai igual ao print: 180 de
ouro, 13 de material, +8 da arena e +18 do dia (total de troféus
= base+26). Núcleo de elemento: 35% de chance de 1 na vitória,
nenhum na derrota. Amistosa continua sem recompensa. A primeira
vitória do dia é registrada em `META.pvp.lastFirstWinDay` (save
antigo entra vazio). Economia: o ouro do PvP caiu >90% (20
vitórias na Arena 6: 54.000 → 3.600) — ouro grande segue vindo do
cooperativo (farm) e da campanha, como já era o desenho; forja de
8–17/vitória fecha com fabricar por 100 (≈7–12 vitórias) somando
missões/passe, sem precisar mexer em custos de loja/baús/forja.

**Resultado em pergaminho**: só o PvP usa o pergaminho azul/
dourado (título Vitória/Derrota em faixa, linhas de recompensa
com ícones — Vitória/Derrota, núcleo, arena, primeira vitória do
dia, proteção — e bloco **Total**, botão **Continuar**; sem
premium/anúncio). Campanha e cooperativo voltam ao modal comum
(classe removida e botão de baús restaurado).

Verificação: sintaxe dos 33 `js/*.js` e simulação com DOM falso
carregando o código real — faixa nos três modos (dois chefes no
PvP, resolvido, parceiro/meu no cooperativo, chefão+mini na
campanha), HP formatado, 600 passos sem mudança com **0 escritas
no DOM**, tabela de recompensas (Arena 6 = print), total de
troféus com bônus, derrota sem bônus e proteção da arena menor
mantida. Visual no aparelho só confirma após publicar.
Atualização obrigatória 2.21, contentVersion 122, sem APK novo e
sem SQL novo.

## Menu de Cartas com espaço (2.22)

Pedido de Jefferson (29/12/2026): *"não consigo ver todos os
elementos, talvez por um scroll lateral, tem pouco espaço para ver
as cartas e os submenus unidades, herói e item devem ficar em
baixo acima dos outros menus"*.

- **Filtros de elemento com rolagem lateral**: faixa rolável
  (deslize no celular, rodinha do mouse traduzida para horizontal
  no PC) com **setinhas ‹ ›** nas pontas e barra de rolagem fina
  visível; o filtro ativo é trazido para a vista ao redesenhar.
  São 18 elementos + Tudo + 👑 — antes a faixa rolava sem nenhuma
  indicação e no PC não havia como alcançar o fim.
- **Submenus embaixo**: **Unidades | Herói | Itens** viraram barra
  fixa acima da navegação principal (`#collectionSubtabs`, fora do
  painel do deck), visível em Cartas e em Itens (dá para voltar
  sem passar pela navegação) e escondida nas outras telas; o
  espaço dela é reservado só nessas telas
  (`has-collection-subtabs` no padding da área do menu).
- **Mais altura para a grade**: painel do deck, faixa de bônus
  semanal, contador Encontrou e sinergias compactados (itens do
  deck 42px, arte do slot 42px, faixa de bônus mais baixa);
  linhas da grade 132px (124px em telas estreitas/baixas). Só a
  sub-aba visível continua desenhando (lição da 2.18).

Atualização obrigatória 2.22, contentVersion 123, sem APK novo e
sem SQL novo.

## HP do chefe embaixo do sprite (2.23)

Correção de Jefferson (29/12/2026): *"Não era assim que queria
o HP do chefe, era mostrando embaixo dele ali, o 6.8M"* — a
faixa central grande de HP da 2.21 foi **removida**.

- **Número embaixo do chefe**: chefe e mini-chefe mostram só o
  HP formatado (ex.: `6,8M`, `850 mil`) embaixo do sprite em
  campo, acompanhando ele conforme anda, nos três modos e dos
  dois lados (jogador, oponente espelhado e parceiro desenham
  pelo mesmo caminho em `js/render.js`; o snapshot online já
  trazia hp/maxHp). Perto da borda inferior o número sobe só o
  bastante para não cortar; fica vermelho com HP baixo (≤25%).
- **Sem duplicar**: saiu nome/barra larga sobre o chefe e as
  linhas de chefe do `pvpMidBar`; a faixa central voltou a ser
  só o placar enxuto de corações/minuto do PvP (cooperativo
  segue com faixa do parceiro + banner de onda, campanha com o
  HUD). A placa de habilidade do chefe continua, agora **acima**
  dele, sem sobrepor o número; ícones de status sobem junto.
- **Performance**: texto/largura do número em cache no inimigo,
  recalculados só quando o HP formatado muda; nenhuma escrita
  no DOM por passo de simulação para o HP do chefe.

Atualização obrigatória 2.23, contentVersion 124, sem APK novo e
sem SQL novo.

## Dano/HP grandes abreviados (2.24)

Pedido de Jefferson (29/12/2026): *"Dano mostrado no fim da
batalha tbm pode ser tipo 50MI, 2B etc... abaixo do milhão pode
mostrar inteiro"*.

- **Formatador único** `formatBigNumber` em `js/utils.js`:
  abaixo de 1 milhão, inteiro com separador de milhar
  (`850.000`, `999.999`); a partir de 1 milhão, abreviado no
  estilo dele — `1MI`, `6,8MI`, `50MI`, `2B`, `1,5T` (e
  `QA`/`QI` se passar) — com uma casa decimal só quando o
  valor escalado é menor que 100 e sem zero à toa
  (`50MI`, não `50,0MI`). Arredondamento que cruza a casa
  promove a unidade (`999.999.999` → `1B`, não `1000MI`).
- **Onde vale**: dano total do fim da batalha (PvP e
  cooperativo nos cartões dos dois lados; campanha passou a
  mostrar o dano total no texto do resultado), HP do chefe
  embaixo do sprite (`formatHpShort` delega para o mesmo
  formato — saiu o `850 mil`/`Bi`), número de dano flutuante
  em campo, DPS recomendado das fases/andares e missões de
  carreira de dano (rótulo e progresso).

Atualização obrigatória 2.24, contentVersion 125, sem APK novo e
sem SQL novo.

## Pergaminho, passe enxuto, peças e campanha maior (2.25)

Pedidos de Jefferson (30/12/2026): *"Deixar tela de vitória do
cooperativo e do campanha mais bonita igual PvP, arrumar tela de
prêmio de passes está meio feia, muitos prêmios, por exemplo no
último poderia ser só uma cópia de carta lendária, herói lendário
tbm tem que ser mais difícil pegar, por exemplo preciso de 100
peças de herói lendário para desbloquear ele, no caso 100 peças de
dragonite (pode ser um quebra cabeça com a imagem do dragonite e
futuros heróis lendário) e aí em cada passe ganha de 10 a 20 peças
dessas"* + *"Incluir mais níveis no modo campanha, aumentando
dificuldade em cada nível"*.

- **Vitória no pergaminho**: cooperativo e campanha (vitória e
  derrota) usam o mesmo pergaminho azul/dourado do PvP
  (`result-parchment` + `resultRewardLinesHTML`): título em faixa,
  cartões com dano (os dois lados no cooperativo; você × chefão na
  campanha), linhas de recompensa com ícone e total, subtítulo
  enxuto (andar/fase, ondas, corações, baú, próximo andar/fase) —
  sem parede de texto.
- **Passe enxuto**: um prêmio claro por nível, sem empilhar
  moeda+gema+item+forja; trilha com nó à esquerda e prêmio na
  largura toda (rótulo curto com ícone e quantidade). Nível 30 =
  só 👑 Charizard Lendário ×1. Nível já resgatado continua
  resgatado; o não resgatado passa a valer a tabela nova.
- **Herói lendário por peças**: desbloquear exige **100 peças**
  do quebra-cabeça dele (grade 10×10 com a imagem, preenchendo na
  tela do herói, com `x/100`; tile de Heróis também mostra).
  Passe dá **15 peças/mês** do herói lendário em destaque (3 nos
  níveis 5/10/15/20/25; com futuros lendários, o destaque rotaciona
  por mês), Arena 10 dá 20 (uma vez) e Baú Mestre dá 5 quando sai
  herói lendário. Nenhuma fonte desbloqueia direto; cópia de
  lendário bloqueado vira 10 peças. Quem já tinha o Dragonite
  mantém (puzzle 100/100); bloqueado antigo com cópias converte
  cada cópia em 10 peças. Depois do desbloqueio, cópias sobem o
  nível como sempre e peças novas vão para um banco: a cada 20,
  viram 1 cópia.
- **Campanha de 24 fases** (3 capítulos de 8): fases 9–24 com HP,
  ondas, quantidade, velocidade, mini-chefes (até 3 nas ondas
  finais) e chefão subindo a cada nível, modificador curto no
  modal e recompensas acompanhando sem farm (gema/núcleo só na
  1ª conclusão; núcleo ×2 da Fase 16 e baú de escolha ×2 na 24).
  Fases 1–8 e suas recompensas não mudam. Seleção com capítulos e
  rolagem própria; quem já venceu a Fase 8 tem a 9 liberada
  (progressão salva preservada).

Atualização obrigatória 2.25, contentVersion 126, sem APK novo e
sem SQL novo.

## Campanha bonita e rolável (2.26)

Correção pedida por Jefferson (30/12/2026): *"Do jeito que estava
mostrando antes, estava mais bonito, e não consigo deslizar pra
cima para escolher as próximas"*.

- **Visual de volta**: cartões das fases em **2 colunas** também no
  celular (a 2.25 forçava 1 coluna: cartões enormes e vazios),
  com a cor do cenário de cada fase, arte do chefão, número, nome,
  ondas/chefão e estrelas. Capítulos com cabeçalho fixo no topo da
  lista enquanto rola; fase atual destacada em dourado.
- **Rolagem funcionando**: a aba Campanha virou coluna de altura
  cheia (igual à Coleção), o painel encolhe com `min-height:0` e a
  lista de fases é a única área que rola — toque `pan-y` nos
  cartões, rodinha no PC, barra de rolagem visível e respiro no
  fim para a navegação inferior não cobrir a Fase 24.
- Abrir a Campanha posiciona na fase atual/próxima a jogar;
  redesenhos seguintes preservam onde o jogador rolou.

Atualização obrigatória 2.26, contentVersion 127, sem APK novo e
sem SQL novo.

## Campanha legível e rolável de verdade (2.27)

Correção pedida por Jefferson (30/12/2026), com print: *"Quebrando
texto e ainda não está rolando, não consigo iniciar as próximas
fases"*.

- **Cartões largos, um por linha**: número dourado, nome/ondas/chefão
  com largura de verdade (sem quebrar palavra — `overflow-wrap`,
  `word-break` e `hyphens` normais) e arte do chefão à direita;
  estrelas no canto. Em 360px sobram ~194px para o texto (nome mais
  longo, "Cemitério de Lavender", cabe em duas linhas inteiras) e em
  390px ~202px; no PC (560px) ~360px.
- **Rolagem na tela inteira**: quem rola na Campanha é a
  `.menu-scroll` (classe `campaign-scroll` ligada no `showTab`), com
  aba/painel/lista em altura do conteúdo e `overflow:visible` — nada
  de caixinha interna travando o deslize. `touch-action:pan-y` em
  tudo da aba, barra de rolagem visível e respiro inferior da
  navegação mantido, então deslize no celular e rodinha no PC
  alcançam a Fase 24. Abrir a Campanha posiciona na fase atual e
  redesenhos preservam a rolagem (agora medida no scroller da tela).

Atualização obrigatória 2.27, contentVersion 128, sem APK novo e
sem SQL novo.

## Campanha até 30 ondas + PvP contínuo (2.28)

Pedidos de Jefferson (30/12/2026): ondas por fase aumentando
mais, até o máximo de 30; mais de um chefe; campanha para
ganhar cristais e um pouco de ouro, cristais só com 3 estrelas
(= corações restantes); e PvP sem sensação de ondas — fluxo
contínuo até o chefe, sem deixar transparecer.

- **Ondas**: +1 por fase, de 8 (Fase 1) ao teto de **30** nas
  fases finais. A subida de dificuldade dentro da fase é
  espalhada pelas ondas (onda efetiva na curva antiga) e a
  quantidade por onda encolhe nas fases longas, para a última
  onda ficar no patamar de antes e a duração não explodir.
- **Chefes**: fase com menos de 15 ondas tem só 1 chefe; a
  partir de 15 ondas tem mais de um (15–19 ondas: 2 chefes,
  20–24: 3, 25–30: 4), espalhados pelas ondas (último = chefão, na última
  onda; anteriores um pouco mais fracos). Modal, cartão, selo
  em batalha e banner mostram os chefes e suas ondas.
- **Recompensa**: pouco ouro em toda vitória (300–1.450 +
  bônus de estreia); **cristais 💎10–33 só ao fechar com
  ★★★ (3❤️ restantes), uma vez por fase** — repetir com 3
  estrelas dá só ouro. Sem núcleo na campanha. Estrelas =
  corações restantes, guardadas as melhores por fase; cartão e
  modal mostram "💎★★★" pendente ou "💎✓" resgatado, e o
  pergaminho mostra o cristal ganho/pendente/já resgatado.
  Migração: fase antiga já com ★★★ entra como resgatada (já
  ganhou gemas na regra antiga); ★/★★ ainda pode buscar ★★★.
- **PvP contínuo**: um monstro por vez em intervalo curto e
  constante (taxa preserva a pressão antiga: ~0,88/s no
  começo até ~2,9/s tarde), sem pausa entre grupos, sem som/
  contador/texto de onda. Mesma quantidade/força dos dois
  lados no mesmo minuto (seed+índice), chefe a cada minuto
  absorvendo, HP em degraus por minuto e Death Wave após o
  minuto 10 — tudo como antes.

Atualização obrigatória 2.28, contentVersion 129, sem APK novo e
sem SQL novo.

## Campanha: 💎20 fixos por fase (2.29)

Ajuste de Jefferson (30/12/2026): "20 cristais por andar".
O cristal da campanha passa a ser **💎20 fixos em qualquer
fase** (antes 💎10–33), só ao fechar com ★★★ (3❤️
restantes), uma vez por fase — repetir dá só o pouco ouro de
toda vitória, sem farm. Cartão mostra "💎20★★★" pendente ou
"💎20✓" resgatado; modal e pergaminho mostram 💎20
pendente/resgatado. Migração: quem já resgatou o cristal de
uma fase na regra anterior (`campaignCrystal` no save) não
ganha de novo nem perde nada.

Atualização obrigatória 2.29, contentVersion 130, sem APK novo e
sem SQL novo.

## PvP: onda compartilhada puxada por quem mata mais rápido (2.30)

Pedido de Jefferson (30/12/2026): matar mais rápido não pode
castigar quem mata recebendo monstros mais fortes enquanto o
outro, matando devagar, fica na vantagem — as ondas avançam
junto para os dois, e quem avança faz os monstros das duas
ondas nascerem juntos para o rival.

Por fora continua o fluxo contínuo da 2.28 (sem contador, texto
ou pausa de onda). Por baixo dos panos, cada monstro do fluxo
nasce marcado com a onda oculta atual — a mesma nos dois
tabuleiros. A onda avança quando um lado mata 75% dos monstros
dela (meta inicial: 9 abates) ou pelo relógio, se os dois forem
lentos (duração nominal de 12,5s caindo até 9s). Ao avançar, os
próximos monstros dos DOIS lados já nascem da onda nova, com a
força do instante nominal dela (adiantamento com teto de 20s
sobre o relógio), enquanto os restantes da onda anterior
continuam no campo de quem não limpou: as duas ondas juntas
para o lado lento, nunca castigo solo para o lado rápido.
Pressão, guardião, mini-chefe e chefe não contam para a meta.
Vale igual para jogador, bot (abates do bot puxam a onda também)
e oponente online (broadcast `waveadvance` + onda no snapshot;
quem recebe adota a onda e os próximos monstros nascem dela).
Chefe a cada minuto absorvendo, HP em degraus e Death Wave após
o minuto 10 seguem como antes; depois do chefe a onda recomeça
sem adiantamento acumulado. Simulação rápido×lento: pressão
recebida idêntica dos dois lados, lento acumulando e vazando
primeiro; igual×igual: mesma pressão/abates/vazamentos.

Atualização obrigatória 2.30, contentVersion 131, sem APK novo e
sem SQL novo.

## Anti-travamento no meio da partida (2.31)

Relato de Jefferson (30/12/2026): no celular da esposa a partida
travava no meio e não voltava. Causas prováveis encontradas no
código: (1) espiral de simulação — quadro lento simulava até
0,25s em 8 passos, o quadro seguinte ficava mais lento ainda e
nunca recuperava; (2) erro num passo de simulação/desenho
repetia no mesmo ponto a cada quadro, congelando a tela;
(3) custo quadrático com o campo cheio (cada monstro varria
todos os outros procurando tornado; mira de grupo O(n²) por
tiro); (4) acúmulos sem teto (textos do bot/parceiro, fila de
nascimento atrasada, catch-up de spawns do PvP online despejando
tudo num quadro só, contagens de snapshot sem limite) e
entidades com NaN que nunca saíam das listas.

Correções: orçamento de ~11ms de simulação por quadro com
descarte do excesso (sem dívida, sem câmera lenta acumulada) e
teto de tempo por quadro menor; watchdog com try/catch em
simulação/desenho/HUD que limpa entidades quebradas, alivia a
qualidade e continua a partida; qualidade automática reagindo
mais rápido e com piso pelo tamanho do campo (>70 monstros
leve, >110 mínimo — só partículas/DPR moderado, sem borrar);
tornados pré-computados por passo e mira de grupo limitada aos
60 mais avançados; faxina periódica com tetos (projéteis 220,
textos 24, guardiões 12, DoTs 8/monstro) sem apagar monstro
vivo; fila atrasada drenando mais rápido com teto por
nascimento; catch-up do PvP limitado a 30 levas por snapshot
(nenhum monstro pulado) e adoção de onda com teto; snapshot do
cooperativo com tetos (monstros 220, projéteis 56, fila 400);
painéis do PvP/cooperativo no máximo ~5x/s. Regras vigentes
intactas: fluxo contínuo, onda compartilhada, cooperativo e
mana sem teto.

Atualização obrigatória 2.31, contentVersion 132, sem APK novo e
sem SQL novo.

## Celebi, Moltres e Zapdos mais fiéis à referência (2.32)

Pedidos de Jefferson (30/12/2026), após pesquisa em
`~/workspace/research_notes/rush-royale-dryad-celebi-20261230-1758/report.md`
(lacunas não públicas adaptadas à escala do jogo, sem inventar
número da referência; nenhum nome da referência visível ao jogador):

- **Celebi (suporte)**: dano próprio menor (160, ataque a cada 1s),
  aura +6% do time, Bênção só no mesmo nível de fusão, consumido,
  alvo mantém o tipo e sobe +1, mas ataca 20% mais devagar por 4s.
  Talentos refeitos: Nv. 9 Fada do Crescimento (fundir com fada
  invoca Celebi) ou Fada da Fúria (+1,5% de dano do time por
  acúmulo, até +30%); Nv. 11 mais fadas em campo (até 3, ou até 2
  com efeito em dobro); Nv. 13 Fruta Mágica (dano % + lentidão no
  monstro mais forte) ou Seiva Purificadora (fada purifica o
  aliado e cancela a lentidão); Nv. 15 fada dourada com 25% de
  chance, subindo +2 e aplicando os efeitos de fada. Fada aparece
  como 🧚 pequeno na casa (✨🧚 dourada). Vale jogador, bot e
  parceiro do cooperativo; seleções/pago de talento preservados.
- **Moltres**: vizinhos ortogonais = alvos adicionais, cercado =
  Fúria +350% com área e crítico dos vizinhos, forma demoníaca só
  cercado com almas (perder vizinho volta ao normal), sem nível de
  mana, Sacrifício nos cantos devolvendo mana, +20% por 10s,
  Guardião a cada 2 sacrificados, recarga 15s, contador de almas
  só número no dock. Talentos: Nv. 9 almas pela fusão ou almas
  mais fortes/limiar menor; Nv. 11 Grande Ritual (recarga −5s,
  40% de alma extra) ou Cinzas que Curam (limpa 1 Moltres,
  bônus +30%); Nv. 13 Unidade do Culto (Fúria com 3 vizinhos,
  +7% por Moltres, velocidade com 5+) ou Guardião Vingativo;
  Nv. 15 formas mantidas.
- **Zapdos**: carga quando fusões/subidas acontecem ao redor
  (até 2 casas), carregado com cargas = nível de fusão, 4 alvos
  adicionais com metade do dano sem carga e dano total +25%
  carregado, perde carga ao reduzir fusão. Talentos: Nv. 9
  Cadeia Elétrica (1,5% por fusão na cadeia) ou Professor (4%
  por carga); Nv. 11 Eletrólise (15% de limpar efeito negativo
  da unidade fundida) ou Baterias de Reserva (35% de surgir já
  carregado); Nv. 13 Alta Tensão (+6% por carregado) ou Ataque
  do Raio (10%, 200%); Nv. 15 Megawatt (carga extra na coroa,
  +20%, crítico dos carregados).

Atualização obrigatória 2.32, contentVersion 133, sem APK novo e
sem SQL novo.

## Nascimento no portal e toque no cristal (2.33)

Correção de Jefferson (30/12/2026): os monstros saíam de trás
do portal e só vazavam no fim da tela, depois de passar pelo
cristal. Agora, em todos os modos (campanha, PvP jogador/bot/
oponente espelhado e cooperativo nos dois fluxos, incluindo a
animação do convidado online):

- O caminho começa no centro do portal e termina no centro do
  cristal/portão — sem trecho atrás do portal nem depois do
  cristal (arena comum 1.376px; cooperativo: encontro no meio
  aos 388px e cristal aos 1.028px).
- Nos primeiros 72px o sprite cresce e ganha opacidade a
  partir do centro do portal, com anel roxo: sai de dentro do
  portal em vez de deslizar por trás dele.
- O vazamento acontece ao encostar no cristal: a borda do
  sprite tocando o cristal desenhado (ponta na arena comum,
  lateral no cooperativo) já tira o coração e o monstro some.
  Chefe/mini-chefe, maior, encosta antes — mesma regra e mesma
  distância dos dois lados do PvP.
- A velocidade de travessia é compensada na proporção da
  distância encurtada, então o tempo do nascimento ao
  vazamento e a janela de alcance das cartas ficam os de
  antes; barril do Pikachu e Criatura do Lorde param antes do
  toque, e vazamento não gera fantasma de morte.

Atualização obrigatória 2.33, contentVersion 134, sem APK novo
e sem SQL novo.

## Xerneas, Giratina e Mewtwo revistos (2.34)

Revisão de Jefferson (30/12/2026) após pesquisa das referências
(relatório em `~/workspace/research_notes/rush-royale-summoner-xerneas-20261230-1813/report.md`;
textos completos de talento não são públicos, lacunas adaptadas
à escala do jogo, sem nome da referência visível ao jogador):

- **Xerneas:** invocada com classe de 1 até a do Xerneas
  envolvido (quase sempre fusão 1; Aprimorada garante fusão 2+);
  cópia continua não invocando e invoca só ao fundir. Bênção
  acumula até −30% e Maldição até +20% no custo. Substituição
  não invoca nem ativa os outros talentos. União com a Natureza
  só com mais de 10 espíritos: **dano crítico** +30% do time e
  −15% do oponente por 8s (antes era chance de crítico).
- **Giratina:** **1 projétil por nível de fusão** (1–7), primeiro
  a 100%, seguintes a 25%, ricochete em até 4 a 40%; total
  combinado +3% por ponto, 20 = +60%, 35 = forma Origem +100%
  (contador só número no dock). Absorção +5,5% por marca,
  Ataque Furtivo com 150% do dano e Parasita Noturno criando
  1 Sombra ao surgir chefe/mini-chefe, além do crítico contra
  eles.
- **Mewtwo:** linha +dano, coluna +velocidade e Harmonia só
  com 5 na linha + 3 na coluna, como já era. Incremento sem
  mana agora **+40% (+5%/nível, até +80%) por 9s**, recarga
  de 10s. Equilíbrio com teto de 60 esferas e bônus máximo de
  +60%; Serenidade limpa todos os Mewtwo; Nirvana dá +5% de
  crítico em Harmonia e área maior durante o Incremento.

Atualização obrigatória 2.34, contentVersion 135, sem APK novo
e sem SQL novo.

## Recuperação silenciosa no PvP (2.35)

Relato de Jefferson (30/12/2026): no celular da esposa o aviso
"⚙️ Recuperando a partida…" aparecia toda hora no PvP. O
watchdog da 2.31 só dispara em exceção, então havia um erro
repetindo a cada quadro e a faxina antiga (só monstros,
projéteis e partículas) não removia o culpado:

- **Faxina profunda:** unidade inválida sai do tabuleiro,
  seleção órfã limpa, guardiões/armadilhas/teias/poças com
  teto e validação.
- **Quarentena progressiva:** o mesmo erro 3x seguidas desliga
  partículas/textos, depois enxuga e espaça o espelho do
  oponente (200ms, sem partículas/textos, projéteis cortados)
  e por fim pausa o espelho — o tabuleiro do jogador nunca
  espera pelo segundo tabuleiro. Em qualidade mínima o espelho
  já atualiza a cada 125ms e o HUD a cada 30 quadros.
- **Aviso raro:** no máximo 1x por partida e só se a
  quarentena for acionada; alívio de qualidade é silencioso.
  Piso de qualidade da partida sem oscilar (cada troca
  redimensiona o canvas e pesa no aparelho), sem borrar abaixo
  do DPR mínimo já existente e com o anti-espiral mantido.

Atualização obrigatória 2.35, contentVersion 136, sem APK novo
e sem SQL novo.

## Causa do travamento no PvP + maldição do Xatu visível (2.36)

Pedido dele: "Não adianta só esconder, tem que resolver o motivo
de estar travando" (celular da esposa, PvP) e a maldição do Xatu
"muito silenciosa" — contagem regressiva sobre a carta com aura
roxa.

Causas atacadas (caminho normal, sem depender do watchdog):
- Snapshot/perfil do oponente online validados na origem
  (`sanitizeOppSnapshot`/`sanitizeOppProfile`): unidade com
  espécie inválida não entra mais no espelho — antes quebrava
  bônus/desenho a cada quadro e disparava a recuperação.
  `placeUnit` local também valida.
- Custo por quadro: geometria da arena/coop em cache (era
  alocada por quadro), exibição de espécie/talentos em cache,
  assinatura de bônus do tabuleiro numérica (era string longa
  por chamada), multiplicadores de suporte em cache, vínculo
  do Engenheiro só com Magnemite, mira em uma passada sem pool,
  ícones de status com cache de 120 ms, criaturas/tornados do
  bot pré-computados (O(n²) restante), listas compactadas no
  lugar, espelho do oponente com pool de objetos, `measureText`
  em cache, canvas só preenche as margens, sprite só busca
  pose de ataque/arte quando precisa, rastreio de mortes sem
  Set/objeto novo por monstro.
- DOM/rede coalescidos: HUD no máximo ~11x/s com trailing,
  dock só escreve quando muda, estado online no máximo ~4/s
  com trailing, autosave não serializa o save em batalha ativa.
- Celular fraco detectado (poucos núcleos/memória, toque) já
  começa no nível leve (DPR 1,5, legível); demais aparelhos
  começam nítidos como antes. Anti-congelamento segue só como
  rede de segurança.

Medição (harness Node, PvP lotado: 15 unidades e 80 monstros
por lado, decks de lendárias nível 15; desktop, canvas stub):
simulação jogador+bot 3,69 → 2,72 ms/quadro; desenho do
jogador 2,64 → 2,46; espelho do oponente 3,05 → 2,62; visão
online 1,00 → 0,62; HUD 0,120 → 0,003. Simulação longa de
9.000 quadros (5 min) com os dois tabuleiros desenhando: zero
erros, sem depender do watchdog.

Maldição do Xatu: aura roxa pulsante em volta da carta alvo +
plaquinha "🦉 −1 · 5s" com contagem regressiva (mais forte no
último segundo), aviso ao aplicar, valendo jogador, bot,
parceiro e espelho online/cooperativo. Efeito leve (duas
elipses + plaquinha, sem partículas).

Atualização obrigatória 2.36, contentVersion 137, sem APK novo
nem SQL novo. Teste pendente no celular dela: PvP longo/lotado
sem congelar e sem aviso repetido; maldição do Xatu legível.

## Otimização sem perder qualidade + fada do Celebi rara (2.37)

Pedidos dele: "melhorasse a otimização sem perder qualidade, pois
na teoria deveria ser um jogo leve, como o rush royale, que roda
muito bem com otima qualidade" e "Chance de aparecer celebi com
fada está bem alta".

Qualidade: a Automática NUNCA reduz nitidez/partículas/formas —
celular fraco não nasce mais no nível leve (DPR 1,5); DPR cheio
(teto 2) sempre, fundo do tabuleiro pré-renderizado em 2x (antes
1x, borrava ao ampliar). O nível adaptativo só espaça cadência
do espelho do oponente/HUD se o quadro sofrer; redução visual só
se o jogador escolher Leve/Mínima ou desligar efeitos.

Arquitetura de desenho (mesma imagem final):
- Sprite chibi assado em cache por tamanho/forma/filtro/brilho
  (sombra no chão inclusa): sem escalar recorte de 256px,
  shadowBlur nem filter CSS por unidade/monstro/quadro.
- Camada estática do tabuleiro (fundo + plataformas das unidades
  e do herói) em 2x, refeita só quando a composição muda: um
  drawImage por quadro em vez de fundo + 16 plataformas.
- Projéteis e partículas pré-renderizados por estilo/forma
  (projétil em 4 fases de giro), portal em sprites, emoji em
  sprite em cache (fillText de emoji era dos itens mais caros),
  barras de HP agrupadas em 4 passadas, brilhos sem shadowBlur
  nem gradiente por quadro, espelho do oponente com arrays em
  pool e sem enxugar partículas/textos por qualidade.

Medição (harness Node, PvP lotado: 15 unidades, 80 monstros, 40
projéteis e 84 partículas por lado; desktop, canvas stub que
conta operações de rasterização): desenho dos dois tabuleiros
1,34–1,39 ms de JS/quadro; por quadro, caminhos vetoriais
2.300 → 656, preenchimentos 1.056 → 108, textos 110 → 44,
emoji como texto 82 → 16, gradientes 2 → 0, shadowBlur/filtro
por quadro 0. Qualidade cheia mesmo simulando celular fraco
(4 núcleos/2 GB): nível visual 0, DPR 2.

Celebi: fada da floresta de 100% (sempre que havia vaga no teto
do talento) para 25% ao surgir; tetos (1/2/3), fada dourada
(25% das fadas no Nv. 15) e efeitos dos talentos inalterados.

Atualização obrigatória 2.37, contentVersion 138, sem APK novo
nem SQL novo. Teste pendente no celular dela: PvP longo/lotado
nítido, sem congelar e sem aviso repetido.

## Genesect lendário + Moltres talento máximo visível (2.38)

Pedidos dele: "Crie um novo lendario para ter atributos e talentos
do lendario Robo do rush royale" e "Moltres não tem nova aparencia
em talento maximo?".

Genesect (índice 46 no fim de SPECIES, Arena 9, Aço, dano,
primeiro da fila, 430 +55/nível a cada 0,6s — dano base adaptado
à escala do jogo; o da referência ficaria acima de todos antes
das peças): sem nível de mana. Fundir envolvendo Genesect
concede 1 chave; tocar na foto concede 1 chave (recarga 12s,
contador só número na foto); tocar num Genesect em campo gasta
1 chave e instala 5 peças (+8,5% de dano/peça até 50, depois
+1%). Marcos: 10 peças área, 25 +100% de dano, 40 +50% de
velocidade. Talentos: 9 Calibração Fina (10% de subir fusão ao
gastar chave; 14+ peças +5% crítico e +50% dano) / Programa
Geral (a cada 2 fusões todos ganham 5 peças e +1 chave; botão
gasta chave e dispara salva de foguetes a 75% do dano crítico
em área; 14+ peças +5% crítico e +15% dano); 11 Sistema de
Defesa (70% de limpar negativos de um Genesect ao gastar
chave) / Ajuste Perfeito (60% de instalar de novo de graça);
13 Apoio de Fogo (fusão 6+: +3% de dano crítico/peça até +90%)
/ Módulo de Velocidade (+35% dano/velocidade por 20s ao gastar
chave; só o escolhido com Calibração, todos com Programa);
15 único Canhão Supremo: com 20+ peças, 20% ao atacar de laser
extra no primeiro da fila, 325% do dano (475% em chefe/mini).
Motor compartilhado jogador/bot/parceiro/coop online (ações
genesectKey/genesectSpend do convidado, chaves no snapshot,
peças no espelho). Coleção/loja/baús/trilha/missões/passe pelos
fluxos genéricos de lendário (nasce Nv. 7, repetida = 1 cópia,
PvP não dá carta); save antigo ganha o índice bloqueado, sem
perda. Sprite chibi cabeção/corpo pequeno com pose de ataque
própria (sheet-3/attack-3, célula 1536,256; fontes em
assets/sprites-chibi/genesect-src/).

Moltres Nv. 15: aparência nova própria — chamas branco-douradas,
crista dourada e halo de fogo (146-supreme, sheet-3/attack-3
célula 0,512; fontes em assets/sprites-chibi/moltres-src/) —
visível em campo fora da Fúria e no detalhe/coleção; dentro da
Fúria/demoníaca (sprites próprias mantidas), anel dourado
pulsante na base marca o talento máximo sem confundir as formas.

Atualização obrigatória 2.38, contentVersion 139, sem APK novo
nem SQL novo. Teste pendente dele: Genesect em campo (toque p/
gastar chave, contador no dock, laser) e Moltres Nv. 15 com a
nova aparência.

## 2.39 — Evento semanal, Genesect de evento e Loja unificada

Genesect vira carta de evento (`eventOnly`): fora de loja, baús
(inclusive Baú Lendário e baú lendário do cooperativo), trilha,
passe e sorteios comuns — o pool comum exclui `eventOnly` e só
`source="event"` o inclui; quem já tem mantém. Fortalecido para
500 +65/nível a cada 0,6s (DPS base 833 no Nv. 7, abaixo do
Mewtwo 894; com 10 peças 1.542 e com 25 peças 3.438 — a carta
mais forte da atualidade quando investida, sem punir quem não
tem no começo da partida).

Navegação inferior: Loja / Cartas / Batalha / Itens / Evento,
com ícones desenhados (baú dourado com cristais, cartas
coloridas, troféu) no lugar dos emojis. Baús e Loja juntam na
mesma aba Loja, com sub-abas Ofertas | Baús e rolagem própria;
pedidos antigos da aba Baús abrem a Loja já nos baús. Compra e
abertura de baú sem mudança de regra/preço.

Nova aba Evento (`js/events.js`): rotação automática semanal
(segunda a domingo), estreia na semana de 28/12/2026 com o
Festival de Talentos do Genesect; depois Estrela da Semana →
Combinação de Espelho → Torneio dos Mestres → Festival.
Formatos jogáveis de verdade contra bot, decks pré-montados dos
dois lados em nível de evento 11 (coleção não pesa; deck/hero
do jogador restaurados ao fim, inclusive no save durante a
batalha): Espelho = mesmo deck; Mestres = escolher 1 de 4
decks, usado descansa 2 partidas; Festival = deck com Genesect
+ missões semanais; Estrela = lendária da semana no deck,
vitória vale 200 pontos. Sem troféus. Trilha de 12 estágios
(100 pts cada; vitória 100, derrota 25): Genesect no estágio 6
do Festival e no 12 dos outros formatos; fichas 🎟️ persistem
entre eventos (vitória 12, derrota 4, missões e trilha) e a
loja de fichas vende o Genesect garantido por 100 fichas.
Progresso semanal reseta na virada; fichas não. Save antigo
entra com evento zerado, sem perda.

Atualização obrigatória 2.39, contentVersion 140 (35× ?v=140,
incluindo o novo js/events.js), sem APK novo nem SQL novo.
Verificação Node: sintaxe de todos os JS; simulação com 21
checagens (rotação de 4 formatos com estreia no Festival,
Genesect fora dos pools comuns e dentro do pool de evento,
DPS base/investido, estágio 6 entregando o Genesect sem claim
duplo, missão, loja de fichas 100→1 cópia, pontos/fichas da
vitória, decks pré-montados válidos). Teste pendente dele:
ícones/abas no celular, comprar na Loja unificada, batalhar no
evento e resgatar trilha/missão.

## 2.40 — Save mesclado, sem sobrescrever desbloqueio

Bug: o Genesect liberado direto no save da conta foi sobrescrito
ao fechar/abrir o jogo (a coleção voltou a bloqueado Nv. 1) e
precisou liberar de novo. Causa: ao entrar, local x conta era
escolhido inteiro por `progressScore`, e o envio gravava o estado
em memória por cima da linha da conta sem reler o servidor.

Correção (`js/save.js` + `js/auth.js` + `js/state.js`):
- Save ganha `saveRev`/`savedAt` (revisão sobe só quando o
  progresso muda; save antigo usa o `updated_at` da conta ou o
  meta local como relógio).
- `mergeSaveStates`: local, memória e conta são mesclados —
  carta/herói liberado, nível, cópias, talentos e peças nunca
  rebaixam; estrelas/fases/andares e recompensas já resgatadas
  (cristais da campanha, missões, passe, trilha, baús de capítulo,
  evento) entram por OR/união, sem duplicar resgate; deck e
  troféus vêm do save mais novo.
- Recursos com ancestral conhecido (último código da conta)
  usam delta dos dois lados: gastar num aparelho e ganhar no
  outro não ressuscita nem apaga moeda/ficha/material; sem
  ancestral, vale o saldo do save mais novo.
- Ao entrar, mescla local + conta (save local de outra conta no
  aparelho é ignorado). Antes de gravar, relê a linha da conta,
  mescla com o servidor e grava condicional ao `updated_at`
  lido; se outro aparelho gravou no meio, repete mesclando de
  novo (até 3 tentativas) em vez de sobrescrever. Sem conseguir
  ler a conta, o envio fica bloqueado. Autosave local também
  mescla com o que já está no aparelho antes de gravar, e sair
  da conta espera o envio mesclado terminar.

Atualização obrigatória 2.40, contentVersion 141 (35× ?v=141),
sem APK novo nem SQL novo. Verificação Node: sintaxe de todos os
JS; simulação servidor mais novo (Genesect liberado) × cliente
antigo com mais progresso local preservando os dois (13
checagens: desbloqueio, re-mescla sem rebaixar, delta de
recursos com ancestral, claims sem duplicar, voláteis do mais
novo) e push condicional com conflito no meio repetindo a
mescla até gravar com os dois desbloqueios. Teste pendente dele:
abrir/fechar o jogo e confirmar o Genesect liberado na dark.

## 2.41 — Evento legível, baú dourado e ofertas do dia

Correções do print de 30/12/2026 (aba Evento quebrando texto,
ícone da Loja/baús não agradou, ofertas atualizando toda hora):

- **Evento**: causa era o `.btn` global com `width:100%` dentro
  dos flex do Evento — o botão tomava a linha e espremia o texto
  numa coluna estreita, quebrando palavra a palavra e sobrepondo
  a trilha. Agora texto e botão de batalha empilham (texto em
  largura cheia), botão de linha (trilha/missão/loja de fichas)
  tem largura própria, trilha em 1 coluna até 640px e rolagem
  por toque até o fim. Medidas: texto do cartão de batalha com
  308px em tela de 360px, 338px em 390px e 508px no PC (560px).
- **Baú dourado novo** em SVG desenhado (baú dourado com
  cristais roxos, cadeado e brilho): ícone da Loja na navegação,
  sub-aba Baús e arte de cada cartão de baú (cor por baú),
  legível pequeno.
- **Ofertas fixas do dia**: vitrine salva no save
  (`shop`/`shopDay`/`shopRefreshes`, inclusive o já comprado) e
  só troca na virada da meia-noite de São Paulo ou no botão
  "Atualizar ofertas · 💎 5", com confirmação antes de gastar
  (cancelar não gasta; clique duplo não gasta duas vezes).
  Mescla de saves: mesmo dia e mesmas ofertas = compra vale nos
  dois aparelhos (sold por OR); dia mais novo vence.

Atualização obrigatória 2.41, contentVersion 142 (35× ?v=142),
sem APK novo nem SQL novo. Verificação Node: sintaxe de todos
os JS; simulação com 24 checagens (dia SP antes/depois da
meia-noite, ofertas estáveis no mesmo dia, comprado preservado,
virada gera novas, slim/restore do save, cancelar/confirmar/
clique duplo/sem cristais no refresh pago, merge da vitrine,
regras e medidas do layout em 360/390/560px, cache). Teste
pendente dele: aba Evento no celular até o fim da rolagem,
ícone novo da Loja/baús e ofertas iguais ao reabrir no mesmo dia.

## 2.42 — Genesect fiel ao Robô, loja/baús e chefe do evento

Pedidos de Jefferson (30/12/2026): "Genesect não ficou igual o
robo, primeiro que o robo muda de forma em determinados niveis
de atualização. Genesect está atualizando 5 niveis a cada
clique, tem que ser de 1 em 1"; "Deixe com os mesmos talentos e
atributos do robo, só faça pequenas adaptações"; "Atualizar
loja 10 cristais"; "compro e eles reaparecem para comprar
novamente"; "Aba de baus não deixa dar scroll pela rodinha do
mouser"; e a batalha do evento travou no primeiro chefe, tela
tremendo sem o chefe aparecer.

Pesquisa do Robô relida
(`research_notes/rush-royale-robo-formas-20261230-1935`):
1 chave = 1 peça, +8,5% de dano/peça escalando até 50, dano
828 no Nv. 7 e 3.286 no Nv. 15 a cada 0,6s, marcos de 14 peças
(Calibração Fina/Programa Geral) e 20 peças (laser), talentos
com os valores pesquisados. Não públicos: limiares visuais
exatos das formas e marcos de área/velocidade base — os marcos
inventados da 2.38 (10 área, 25 +100%, 40 velocidade, +1% após
50) saíram; as formas usam os marcos públicos 14/20 como
limiares visuais adaptados.

- **Genesect**: 1 chave instala **1 peça** (Ajuste Perfeito:
  60% de 1 extra grátis). Dano 828 (Nv. 7) → 3.286 (Nv. 15) a
  cada 0,6s, crescimento geométrico entre os pontos públicos.
  Talentos pelos valores pesquisados: Calibração Fina = bônus
  das peças 50% mais forte com 14+ peças; Programa Geral =
  salva de foguetes a 150% do dano do Genesect mais forte no
  botão e +30% de dano com 14+ peças; Sistema de Defesa 70%
  de limpar negativos ao gastar chave; Apoio de Fogo fusão 6+
  +3% de dano crítico/peça até +90%; Módulo de Velocidade
  +35% dano/velocidade por 20s no Genesect da chave; Nv. 15
  Canhão Supremo com 20+ peças, laser 20% a 325%/475%.
- **Formas por peças**: 14 = **Genesect Reforçado** (canhões
  laterais, placas de aço, linhas ciano), 20 = **Genesect
  Supremo** (canhão duplo com núcleo ciano, detalhes dourados)
  — sprites chibi novas com pose de ataque própria
  (`649-reinforced` célula 1792,256 e `649-supreme` célula
  256,512 de sheet-3/attack-3; fontes em genesect-src/),
  visíveis em campo (jogador, bot, espelho, parceiro), na foto
  do dock (forma mais avançada em campo) e no talento máximo.
- **Loja**: atualizar ofertas custa **💎 10** (confirmação
  mantida). Comprado não reaparece: a compra grava na hora e
  registra a identidade da oferta em `shopSoldKeys` (viaja no
  save, unido na mescla do mesmo dia/refresh e reaplicado na
  lista escolhida mesmo se as listas divergirem — era a mescla
  com lista divergente que ressuscitava a oferta). A mescla
  local também ganhou o ancestral (último código conhecido),
  para o delta de recursos não desfazer a compra.
- **Baús/Loja**: rodinha do mouse funciona. Causa: as grades
  internas tinham overflow próprio com altura do conteúdo e
  overscroll contido — a rodinha era capturada pela grade, que
  não tinha para onde rolar. Agora só `.shop-scroll` rola
  (CSS) e um ouvinte de `wheel` garante o giro sobre qualquer
  cartão; toque no celular inalterado.
- **Chefe do evento travando**: causa reproduzida em simulação
  — o deck do bot do Festival tem Zubat e `stepZubatSide`
  chamava `side.time()` como função, mas os adaptadores passam
  `side.time` como número; a exceção repetia a cada quadro a
  partir da primeira mordida, congelando a simulação (o tremor
  do chefe nunca decaía e o chefe não andava/aparecia).
  Corrigido para usar o `time` já lido do adaptador. Tremor/
  flash agora decaem antes de qualquer tick e o chefe do
  jogador nasce mesmo se o spawn do bot falhar.

Atualização obrigatória 2.42, contentVersion 143 (35× ?v=143),
sem APK novo nem SQL novo. Verificação: sintaxe de todos os
JS; simulação headless da batalha do evento (Festival) até o
primeiro chefe (nasceu Mr. Mime a 1:00) e além (chefes 2 e 3,
sem exceção); 28 checagens (atributos/formas/1 peça por clique/
talentos/salva 150%, refresh 💎10, sold persistente em
export/import e em mescla divergente, rodinha, cache). Teste
pendente dele: Genesect subindo de 1 em 1 e mudando de forma
com 14/20 peças, comprar na loja e reabrir, rodinha nos baús
no PC e batalha do evento passando do primeiro chefe.

## 2.43 — Moltres talento máximo cercado

Pedido de Jefferson (30/12/2026): "Moltres está voltando para a
forma sem talento maximo quando cercado, crie mais duas formas
novas com telento maximo para o moltres, modo furia e 20 almas".

- Causa: `moltresStateChibiKey` priorizava Fúria/demoníaca
  comuns sobre a forma de talento máximo (2.38), então cercado
  ele perdia o branco-dourado.
- Duas formas novas chibi com pose de ataque própria, branco-
  dourado e halo mantidos: **Fúria suprema** (`146-supreme-fury`,
  crista de chamas bem maior, olhos bravos, asas em chamas) e
  **demoníaca suprema** (`146-supreme-demon`, dourada/roxa com
  chifres, halo roxo/dourado e almas), células 512,512 e
  768,512 de sheet-3/attack-3; fontes em moltres-src/.
- `moltresFormChibiKey(supreme,fury,superior)` em utils.js decide
  em campo (jogador, bot, espelho, parceiro, arrasto e Guardião),
  na foto do dock (forma mais avançada em campo) e o detalhe do
  talento máximo mostra as três formas lado a lado. Sem talento
  máximo, Fúria/demoníaca atuais inalteradas; 20 almas, ou 15
  com o talento Almas Ancestrais, como já era.

Atualização obrigatória 2.43, contentVersion 144 (35× ?v=144),
sem APK novo nem SQL novo. Verificação: sintaxe de todos os JS;
simulação das combinações com/sem talento máximo × cercado/20
almas (6 casos) e mapas idle/ataque/cor das 5 chaves; sprites
conferidas lado a lado a partir das folhas. Teste pendente dele:
cercar o Moltres de talento máximo e juntar 20 almas (15 com
talento) no aparelho.

## 2.44 — Clicar e arrastar para rolar (PC)

Pedido de Jefferson (30/12/2026): "Podia deixar clicar e arrastar
para dar os scrol tbm".

- Qualquer área com rolagem rola arrastando com o mouse (Loja/
  Baús, Evento, Cartas, detalhe, modais e faixas laterais),
  com inércia ao soltar e encadeamento: faixa lateral no fim
  passa o restante para a tela. Cursor de mão nas áreas que
  rolam, mão fechada arrastando.
- Só mouse/caneta: toque segue a rolagem nativa do celular.
  Arrasto de verdade (limiar de 6px) engole só o clique do
  soltar — não compra nem abre carta sem querer; clique curto
  continua clicando. Campos de digitar, canvas da batalha e a
  barra de rolagem nativa ficam fora.

Atualização obrigatória 2.44, contentVersion 145 (35× ?v=145),
sem APK novo nem SQL novo. Verificação: sintaxe de todos os JS;
simulação com DOM falso, 14 checagens (clique curto clica e não
rola, arrasto rola e engole só o clique do soltar, toque não é
interceptado, faixa lateral encadeia, limites e botão direito).
Teste pendente dele: arrastar para rolar Loja/Evento/Cartas no PC
e clicar em comprar/carta sem arrastar.


## 2.45 — Recargas mais lentas

Pedido de Jefferson (30/12/2026): "Recarga do genesect está
rapida, na verdade de todos com habilidade de carga de mana
estão rapidas inclusive heroi".

Auditoria: nenhum tick duplicado nem tempo acelerado — o loop
simula o tempo real (velocidade 2x/3x só na campanha, como
sempre) e cada recarga desce uma vez. O problema era o valor
base curto somado às reduções que empilham (varinha até −30%
+ carta do deck até −10% no herói, Segundo Vento, talentos).

- **Genesect**: chave no botão 12s → **20s**; a salva de
  foguetes do Programa Geral, que não tinha recarga própria e
  podia spammar com chaves guardadas, agora também espera
  **20s** entre salvas (vale jogador, bot e parceiro).
- **Moltres**: Sacrifício Ígneo 15s → **24s** (Grande Ritual:
  19s). **Mewtwo**: Incremento mantém 9s de bônus, recarga
  depois 10s → **16s** (ciclo total 25s). **Xerneas**:
  Substituição 26s → **34s −1s/nível, piso 26s** no Nv. 15.
  **Abra**: troca 7s → **11s** (talento: 5,5s).
- **Heróis**: Pikachu 21→**30s**, Venusaur 27→**38s**,
  Blastoise 23→**33s**, Charizard 25→**36s**, Gengar 29→**42s**,
  Dragonite 27→**39s**. Primeira carga da partida mais lenta
  (60% da recarga, teto 18s, antes 45%/12s), Segundo Vento só
  a cada **30s** (antes 20s), lacaio do Dragonite a cada **8s**
  (antes 5s) e teto de redução total da recarga do herói:
  nunca abaixo de **75%** da base, mesmo com varinha + deck.
- Textos de ajuda/detalhe conferidos com os valores novos
  (inclusive o detalhe do Mewtwo, que ainda dizia bônus de
  10s/recarga de 7s).

Atualização obrigatória 2.45, contentVersion 146 (35× ?v=146),
sem APK novo nem SQL novo. Verificação: sintaxe de todos os
JS; simulação medindo o tempo real de cada recarga ativável
(Genesect chave e salva, Moltres com/sem talento, Mewtwo,
Xerneas Nv. 7/15, Abra com/sem talento, os 6 heróis com e sem
reduções empilhadas) e cache. Teste pendente dele: jogar e
sentir o ritmo novo das habilidades e do herói.

## 2.46 — Herói ativa sem monstro no campo

Pedido de Jefferson (30/12/2026): "Tem que permitir usar a
habilidade do heroi mesmo sem monstro no campo".

- Campo vazio não bloqueia mais o botão do herói (jogador,
  parceiro do cooperativo e bot forçado): Pikachu coloca o
  barril, Venusaur/Blastoise ligam o bônus de mana (e o
  coração do Venusaur), Charizard/Gengar dão bolhas às
  unidades e Dragonite chama o lich/segura a onda.
- Sem gastar recarga à toa: se não há monstro nem unidade
  elegível para as bolhas do Charizard/Gengar, a ativação é
  recusada sem consumir recarga nem contar missão.
- O bot autônomo continua guardando a habilidade para
  multidão/chefe/perigo, sem desperdiçar em campo vazio.

Atualização obrigatória 2.46, contentVersion 147 (35× ?v=147),
sem APK novo nem SQL novo. Verificação: sintaxe de todos os
JS; simulação com os 6 heróis ativando com campo vazio e com
monstro, mais Charizard/Gengar sem alvo/unidade recusando sem
gastar (22 checagens). Teste pendente dele: ativar o herói
com o caminho vazio.

## 2.47 — Talentos do Genesect iguais aos prints

Pedido de Jefferson (30/12/2026), com prints dos talentos do
Robô: "porque mudou os talentos do genesect? falei pra deixar
igual ao robo... talento nivel 9 do robo da chance de ele
subir a classe de fusão ao clicar para atualizar".

- **9 Calibragem Precisa**: 10% de chance de aumentar a
  classe de fusão ao realizar a atualização; nova atualização
  aos 14 peças: +5% de chance de crítico e +50% de dano.
  (Sai o bônus inventado de peças 50% mais forte.)
- **9 Programa Geral**: após 2 fusões, todos os Genesect
  fazem uma atualização e recebem uma chave; botão gasta
  1 chave e dispara salva de foguetes, cada foguete com 75%
  do dano crítico do Genesect na área de impacto; nova
  atualização aos 14 peças: +5% de crítico e +15% de dano.
  (Sai a salva de 150% e o +30% inventados.)
- **11 Sistema de Defesa**: usar chave = 70% de remover
  negativos de um Genesect aleatório (vale também na salva).
- **11 Ajuste Bem-Sucedido**: ao atualizar, 60% de chance de
  realizar outra atualização.
- **13 Apoio de Fogo**: dano crítico de Genesect com classe
  de fusão 6+ aumenta 3% por peça, até +90%.
- **13 Módulo de Velocidade**: chave aumenta velocidade de
  ataque e dano +35% por 20s — do selecionado com
  Calibragem Precisa, de todos com Programa Geral.
- **15 Canhão Supremo**: nova atualização aos 20 peças;
  ataques com 20% de laser no primeiro alvo, 325% em comuns
  e 475% em chefes/minichefes (sem o +12% inventado).

Atualização obrigatória 2.47, contentVersion 148 (35× ?v=148),
sem APK novo nem SQL novo. Verificação: sintaxe de todos os
JS; simulação de cada talento (Calibragem subindo fusão e
bônus 14+, Programa a cada 2 fusões + salva 75% do crítico,
Defesa, Ajuste, Apoio, Módulo selecionado/todos, laser) e
cache. Teste pendente dele: atualizar o Genesect e ver a
classe de fusão subir com Calibragem Precisa.


## 2.48 — Mapas mais bonitos e efeito ao atualizar o Genesect

Pedidos de Jefferson (30/12/2026), com prints de referência:
"Vamos melhorar os mapas tbm, deixar mais bonitos" e "Ao
clicar para atualizar robo tbm tem um efeito".

- **Mapas de batalha** (PvP, cooperativo, campanha e evento,
  pelo mesmo desenhista): caminho de terra com borda de
  pedras ao redor do tabuleiro, tabuleiro claro lavanda/creme
  com moldura de pedra e laranjas nos cantos, muros laterais
  de pedra, decoração no cenário (plantas, presentes, barris,
  laranjas) e tema pela fase (neve no gelo/festivo, brasa no
  vulcão, arcano no sombrio/psíquico). Portal com arco de
  pedras e runas; cristal em pedestal de pedra com
  estilhaços e brilho.
- Sem custo novo por quadro: tudo continua na camada
  estática em cache 2x (um drawImage por quadro), nítido em
  celular fraco e com unidades/monstros legíveis sobre o
  tabuleiro claro.
- **Efeito ao atualizar o Genesect**: ao gastar a chave
  (toque nele) e na atualização automática do Programa
  Geral, chave inglesa girando sobre ele, engrenagens/peças
  voando para dentro, faíscas e anel — maior quando sobe de
  forma (14/20 peças) ou de classe de fusão.

Atualização obrigatória 2.48, contentVersion 149 (35× ?v=149),
sem APK novo nem SQL novo. Verificação: sintaxe de todos os
JS; renderização dos mapas em tamanho de celular e PC
(PvP/campanha/coop) e efeito disparando na atualização do
Genesect. Teste pendente dele: ver os mapas e atualizar o
Genesect no aparelho.

## 2.49 — Loja sem alerta para atualizar

Pedido de Jefferson (30/12/2026): "Tirar o alerta para
autorizar atualizar a loja, é muito chato".

- Botão "Atualizar ofertas · 💎 10" atualiza **direto ao
  tocar**, sem `confirm`: gasta 💎10 uma vez, gera a vitrine
  nova do dia e grava na hora. A trava de clique duplo
  continua, para não gastar duas vezes.
- Sem cristais suficientes, avisa no toast e **não gasta
  nada** nem troca as ofertas.
- Ajuda dentro do jogo corrigida (dizia 💎5 com confirmação;
  agora 💎10 direto, sem alerta).

Atualização obrigatória 2.49, contentVersion 150 (35× ?v=150),
sem APK novo nem SQL novo. Verificação: sintaxe de todos os
JS; simulação do refresh sem confirmação gastando 💎10 uma
vez, clique duplo barrado e sem cristais sem gastar. Teste
pendente dele: tocar em atualizar na loja.


## 2.50 — Subir nível não reverte ao fechar

Bug relatado por Jefferson (30/12/2026), com prints do
Genesect Nv. 12 → 13: ao subir o nível da carta, a
quantidade necessária parecia diminuir em nível mais alto
e, ao fechar a tela, voltava ao nível anterior com as
cópias (e o ouro) de volta.

Causas encontradas e corrigidas:

- O botão de atualizar carta/herói **não gravava na hora**:
  dependia do autosave de 3s. Agora `upgradeCard`/
  `upgradeHero` chamam `persistLocal()` no ato, e fechar o
  detalhe da carta também grava.
- A mescla de saves tratava cópias como "máximo dos dois":
  Nv. 12 com 12 cópias mesclado com Nv. 13 com 6 voltava a
  ter 12 cópias (custo do próximo nível parecia menor).
  Agora cópias usam **delta com ancestral** (igual às
  moedas); sem ancestral, vale o saldo do nível mais alto.
  Peças/banco do herói lendário e pontos de habilidade do
  herói seguem a mesma regra.
- Envio para a conta que terminava depois de o jogador
  mexer no progresso importava o código antigo por cima da
  memória, revertendo a subida. Agora a memória atual é
  mesclada com o resultado do envio antes de adotar, e o
  restante sobe no próximo envio.

Custos conferidos na tabela: lendária Nv. 12 → 13 pede
6 cópias e 70.000 de ouro; Nv. 13 → 14 pede 7 cópias e
95.000 — custo sobe com o nível, como nos prints.

Atualização obrigatória 2.50, contentVersion 151
(35× ?v=151), sem APK novo nem SQL novo. Verificação:
sintaxe de todos os JS; simulação subir nível, fechar/
reabrir e mesclar save (com e sem ancestral) mantendo
nível, cópias e ouro, para carta e herói. Teste pendente
dele: subir o Genesect e fechar a tela.

## 2.51 — Talento pago não bloqueia de novo

Bug relatado por Jefferson (30/12/2026): tinha 20 núcleos de
Aço, liberou o Apoio de Fogo do Genesect (fileira do Nv. 13,
custo 18), o saldo caiu para 2 e a fileira bloqueou de novo
pedindo os 18.

Correções:

- `unlockTalent`/`resetTalents`/alternar lado gravam **na
  hora** (`persistLocal` dentro da própria ação), sem depender
  de quem chamou nem do autosave de 3s: gasto e fileira sobem
  juntos no mesmo save.
- **Pagamento registrado (`talentPaid`) é autoritativo**:
  fileira paga nunca volta a pedir núcleo. Na carga
  (`convertTalents`) a conversão não quebra mais na primeira
  fileira faltando/inválida apagando fileira paga mais alta, e
  fileira paga sem lado guardado é restaurada; na mescla de
  saves (`mergeTalentRows`) idem. Estado já bugado (pago 18,
  saldo 2, fileira bloqueada) se cura sozinho ao abrir, sem
  cobrar de novo.
- `talentStatus` mostra fileira paga como restaurável sem
  custo, em vez de "faltam 16 núcleos".

Atualização obrigatória 2.51, contentVersion 152
(35× ?v=152), sem APK novo nem SQL novo. Verificação:
sintaxe de todos os JS; simulação do caso dele (20 núcleos →
Apoio de Fogo → saldo 2, fileira 3 liberada), fechar/reabrir
e mesclar com save antigo mantendo liberado e gasto uma vez,
estado bugado restaurando sem cobrar, reset devolvendo e
persistindo. Teste pendente dele: abrir o Genesect e conferir
o Apoio de Fogo liberado com saldo 2.

## 2.52 — Mime Jr. e Mew no mesmo deck

Pedido de Jefferson (30/12/2026): "Mime Jr deve poder ser
usado em mesmo deck que mew".

- Os dois montam no mesmo deck normalmente (cartas distintas:
  Mime Jr. épico índice 35, Mew lendário índice 36) e a tela
  de Cartas mostra a dica explícita da combinação.
- A Mímica não é bloqueada pelo Mew no deck: Mime Jr. funde
  com qualquer carta do mesmo nível de fusão, inclusive o Mew.
- Correção do par: arrastar **Mew sobre Mime Jr.** do mesmo
  nível agora **funde pela Mímica** — antes o Transformar do
  Mew interceptava esse arrasto e virava cópia, contrariando o
  texto da Mímica ("outra carta sobre o Mime Jr."). Vale no
  jogador (arrasto e contorno de alvo), no bot e no
  cooperativo (validação compartilhada `canMimeCopy`).
- O Transformar continua igual nas outras cartas; com o
  talento de nível 15, o Mew ainda copia um Mime Jr. de nível
  inferior. Nível diferente e coroa continuam sem fundir.

Atualização obrigatória 2.52, contentVersion 153
(35× ?v=153), sem APK novo nem SQL novo. Verificação:
sintaxe de todos os JS; simulação com módulos reais
(`toggleDeck`, `canMimicMerge`, `canMimeCopy` e
`dragHoverState`) — 19 checagens verdes: deck com os dois,
fusão nos dois sentidos e com outra carta, Transformar
preservado e talento de copiar inferior. Teste pendente
dele: montar o deck com Mime Jr. + Mew e fundir um sobre o
outro no aparelho.

## 2.53 — Botão ativa com um clique só

Bug relatado por Jefferson (30/12/2026): "Estou tendo que clicar
duas vezes ou mais nos botões para funcionar" (PC e celular).

Causas encontradas e corrigidas:

- **Limiar do arrasto-para-rolar curto demais (6px)**: clique
  normal com leve movimento da mão virava "arrasto", rolava um
  tiquinho e o clique era engolido. Agora o limiar é **12px**
  (16px quando o apertar começa em botão).
- **Janela de supressão de 350ms** após arrastar podia comer o
  clique seguinte de verdade. Agora a supressão dura 150ms e só
  vale para o clique que nasce ao soltar aquele arrasto: qualquer
  novo apertar limpa a supressão.
- **Inércia da rolagem**: a rodinha agora também para a inércia
  do arrasto, para o conteúdo não andar debaixo do cursor.
- **Toque que só parava a rolagem** (inércia no celular) ou
  soltar a poucos px da borda (botão mexe no `:active`) não
  gerava clique. Rede de segurança no `main.js`: apertar e
  soltar no mesmo botão, rápido e sem arrastar de verdade, ativa
  **uma vez** — se o clique nativo não vier logo após o soltar,
  ele é disparado; se vier atrasado depois do resgate (sem novo
  apertar no meio), é engolido para não ativar duas vezes.
  Arrasto de verdade e `pointercancel` (navegador assumiu a
  rolagem) não ativam nada.
- Cartão de fase não desloca mais no hover (o `translateX`
  fazia o soltar cair fora da borda); sem flash de toque.

Rolagem mantida: toque nativo, rodinha do mouse e clicar-e-
arrastar no PC continuam iguais, só sem engolir clique curto.

Atualização obrigatória 2.53, contentVersion 154
(35× ?v=154), sem APK novo nem SQL novo. Verificação: sintaxe
de todos os JS; simulação com o `main.js` real em DOM falso —
15 checagens verdes: clique curto com movimento de 8px ativa
1x sem rolar, arrasto rola e o clique do soltar é engolido sem
resgate, clique seguinte imediato passa, toque sem clique
nativo é resgatado 1x, clique nativo atrasado é engolido,
segundo toque de verdade ativa, `pointercancel`/soltar longe/
botão desabilitado não ativam, soltar a 5px da borda resgata.
Teste pendente dele: clicar/tocar nos botões no PC e no celular
e conferir que ativa de primeira, rolando as telas em seguida.

## 2.54 — Evento: derrota sem prêmio e teto de fichas

Regras do Jefferson (30/12/2026) para o evento semanal:

- **Derrota no evento não ganha nada**: sem pontos, fichas,
  missão ou XP do passe (antes: 25 pontos e 4 fichas). As
  missões da semana agora contam só vitórias (1/3/6/9/12).
- **Ficha só até a 12ª vitória**: vitória paga 100 pontos
  (200 na Estrela da Semana) e 🎟️ 5 fichas nas 12 primeiras
  vitórias; da 13ª em diante, 0 ficha. Pontos travam em
  1.200 (trilha completa).
- **No máximo 100 fichas ganháveis por evento**, o
  suficiente para 1 lendário do evento na loja de fichas
  (Genesect por 100); o outro vem como recompensa da
  trilha (estágio 6 do Festival, estágio 12 dos outros):
  60 das vitórias (12×5) + 25 da trilha (igual nos dois
  casos de carta; o estágio 9 compensa) + 15 das missões
  (5×3) = 100. Sem farm infinito.
- **Fichas acumulam para os próximos eventos** (não
  expiram na virada da semana), confirmado por ele.
- Textos atualizados: aba Evento, ajuda e tela de derrota
  do evento ("derrota no evento não ganha nada").

Atualização obrigatória 2.54, contentVersion 155
(35× ?v=155), sem APK novo nem SQL novo. Verificação:
sintaxe de todos os JS; simulação com o `events.js` real —
38 checagens verdes: derrota zerada (pontos/fichas/missão/
passe), vitórias 1–12 pagando 5 fichas cada, trilha +
missões fechando exatamente 100 fichas novas, 13ª/14ª
vitória sem ficha, trilha pagando 25 nos 4 formatos com
1 carta de evento, e fichas guardadas persistindo na
virada da semana. Teste pendente dele: perder e vencer no
evento e conferir os prêmios no aparelho.

## 2.55 — Talento não cobra de novo (Celebi 54 → 0)

Bug repetido do Jefferson (30/12/2026, 22:55): tinha 54
Núcleos Planta, foi liberar a Seiva Purificadora do Celebi
(Nv. 13, custo 18), gastou TODOS os núcleos e a fileira não
liberou. 54 → 0 é exatamente 3× 18: cobrou três vezes.

Causa: a sincronização/mescla importa o save e substitui
`META.cards`/`META.heroes` por objetos novos, mas o detalhe
da carta aberto não redesenhava — o botão Liberar continuava
ligado ao objeto antigo descartado. Cada clique cobrava os
núcleos (saldo global) e liberava a fileira no objeto velho;
a tela redesenhava a partir do objeto vivo, ainda bloqueada,
e o clique seguinte cobrava de novo. A mescla por delta
também não era idempotente: mesclar dois saves com o mesmo
gasto descontava o delta outra vez.

Correções:

- Todo clique no detalhe da carta relê o estado vivo
  (`fresh()`), nunca age sobre o objeto capturado no render;
  botão Liberar trava no primeiro clique e a tela redesenha
  com o estado vivo se não liberar.
- `unlockTalent`/`resetTalents` recusam estado que não é o
  objeto vivo em `META` (nunca cobra/devolve no descartado),
  com trava anti-repetição de 1,5s por liberação e saldo
  conferido no ato da cobrança (nunca mais que o custo,
  nunca negativo).
- Importar save redesenha o detalhe aberto na hora
  (`CardDetail.refreshIfOpen`).
- Mescla idempotente: saldos/cópias iguais dos dois lados
  são o mesmo gasto já propagado (não desconta de novo);
  mesmo conteúdo dos dois lados ou um lado igual ao
  ancestral devolve o outro lado inteiro.

Atualização obrigatória 2.55, contentVersion 156
(35× ?v=156), sem APK novo nem SQL novo. Verificação:
sintaxe de todos os JS; simulação com os módulos reais do
caso dele — 20 checagens verdes: 54 núcleos liberando o
Nv. 13 = saldo 36 e fileira liberada, 5 cliques repetidos
sem cobrar, alternar lado grátis, objeto velho descartado
recusado sem cobrar (3 cliques mantêm 54; era 54 → 0),
reset no velho sem devolver, fechar/reabrir mantendo
saldo/fileira, mescla consigo mesmo/repetida/com ancestral
sem drenar (36), gasto+ganho somando certo (42) e saldo
insuficiente sem cobrar nem liberar. Teste pendente dele:
liberar talento no aparelho e conferir saldo/fileira.

## 2.56 — Mini-chefe absorvido + APK mais leve

Pedidos do Jefferson (31/12/2026, print de partida do evento
com mini-chefes acumulados no tabuleiro do bot enquanto
aguardava o oponente; e relato de que no navegador roda
melhor que no APK, que estava ficando injogável):

- **Mini-chefes absorvidos pelo chefe**: a absorção do chefe
  do minuto (PvP/evento) excluía `miniboss` — o mini-chefe do
  fluxo (a cada 16 monstros, desde 2:30) ficava em campo
  durante o chefe/espera, acumulava e ainda segurava a
  retomada. Agora ele entra na absorção igual aos monstros
  comuns (campo e fila, +2% do HP base cada, mesmo teto de
  60%), nos dois lados (jogador e bot); só o chefão não é
  absorvido. Ajuda atualizada.
- **APK otimizado sem perder qualidade/nitidez** (casca 1.1,
  versionCode 2, `SHELL_VERSION` 2, conteúdo conhecido 157):
  aceleração de hardware explícita (manifesto, janela e camada
  da WebView), pré-rasterização fora da tela
  (`setOffscreenPreRaster`), prioridade máxima do renderizador,
  maior taxa de atualização da tela (90/120 Hz quando houver —
  a casca ficava em 60 Hz), `largeHeap`, sem barras de rolagem
  da WebView. Cache: atualizar não apaga mais o cache inteiro
  (os arquivos já são versionados por `?v=`; apagar forçava
  baixar sprites/sons de novo) e abrir o jogo não usa mais
  carimbo `&t=` que furava o cache a cada abertura. Nenhuma
  redução de resolução/DPR. APK novo assinado com a mesma
  chave em `your_files/pokemon-tower-defense/`; instala por
  cima do atual, progresso na conta intacto. Sem
  `minShellVersion`: o APK antigo continua abrindo (só segue
  com o lag), para ninguém ficar travado sem link de download.

Atualização obrigatória 2.56, contentVersion 157
(35× ?v=157), com APK novo e sem SQL novo. Verificação:
sintaxe de todos os JS; simulação com o `pvp-bosses.js` real
— 8 checagens verdes (2 comuns + 2 mini-chefes em campo e
1 comum + 1 mini na fila = 6 absorvidos, +12.000 HP sobre
base 100.000; chefão e morto fora; remoção deixa só o
chefão; os 2 pontos de absorção jogador/bot atualizados);
APK reconstruído e assinatura verificada (v2/v3, pacote
`br.jefferosa.pokemontowerdefense`, versionCode 2/1.1).
Teste pendente dele: instalar o APK 1.1 por cima e jogar —
conferir lag/nitidez e mini-chefe sumindo na absorção.

## 2.57 — APK travando: custo de desenho cortado sem perder nitidez

Relato do Jefferson (31/12/2026): mesmo com o APK 1.1 da 2.56,
o aplicativo continuava travando muito e o navegador rodava
melhor. Investigação com os módulos reais de desenho e canvas
instrumentado (contagem de draw calls/pixels, cena cheia:
tabuleiro 412×640 CSS em DPR 2, 15 unidades, 25 monstros,
24 projéteis, 84 partículas; espelho do oponente idem):

- **Causa principal (web):** tudo era assado em 2× lógico —
  camada estática/fundo com 1496px de largura e sprites 2× —
  e reduzido a cada quadro para ~1,14 px do aparelho por
  unidade lógica, com `imageSmoothingQuality="high"` em todas
  as 171 cópias do tabuleiro. No navegador a GPU absorve; no
  WebView, sem a mesma rasterização, era reamostragem cara de
  **6,00 Mpx de origem por quadro** no tabuleiro do jogador
  (3,38 Mpx no espelho).
- **Correção sem baixar resolução/DPR:** camada estática e
  fundo assados na escala exata do aparelho (cópia 1:1, mesma
  nitidez); sprites (chibi, projétil, partícula, emoji, portal,
  plataforma, arte oficial) assados na escala real da tela +
  folga, com qualidade alta uma única vez no bake; cópia por
  quadro com suavização `medium`; canvas opaco (`alpha:false`,
  o tabuleiro cobre a tela toda — sem mistura tela-cheia na
  composição); brilho do caminho reserva sem `shadowBlur` por
  quadro (halo de silhueta em cache) e filtro assado em cache;
  asa da Fúria sem gradiente por quadro (sprite); cantos do
  Moltres sem `fillText` de emoji por quadro; HUD do orbe só
  escreve no DOM quando muda; animações de batalha só com
  `transform`/`opacity` (brilho lendário do dock parado na
  batalha, animado nos menus). Gradiente/`shadowBlur`/filtro
  agora só existem dentro de bakes únicos, nunca por quadro.
- **Resultado medido (mesma cena):** origem amostrada por
  quadro 6,00 → **2,26 Mpx (−62%)** no jogador e 3,38 →
  **1,34 Mpx (−60%)** no oponente; pixels de destino iguais
  (1,93 Mpx — mesma resolução/nitidez); cópias com suavização
  `high` 171 → 0; `fillText` 12 → 8 por quadro.
- **Casca Android 1.2** (versionCode 3, `SHELL_VERSION` 3,
  conteúdo conhecido 158): removidos os forçamentos da 1.1 que
  pioravam — camada de hardware própria da WebView
  (`LAYER_TYPE_HARDWARE`, cópia/composição extra da tela cheia
  por quadro), `setOffscreenPreRaster(true)`, viewport larga +
  overview (a página já declara o próprio viewport; rasterizar
  numa escala e reescalar custava e borrava) e o forçar
  90/120 Hz (o jogo é desenhado para 60; agora pede 60 Hz na
  mesma resolução, nunca baixando a resolução). Mantidos:
  aceleração de hardware da janela, prioridade máxima do
  renderizador e cache versionado. APK novo assinado com a
  mesma chave em `your_files/pokemon-tower-defense/`, instala
  por cima do atual. Sem `minShellVersion` (como na 2.56): o
  APK antigo continua abrindo e já ganha as correções web;
  quem instalar o 1.2 ganha também as da casca.

Atualização obrigatória 2.57, contentVersion 158
(35× ?v=158), com APK novo e sem SQL novo. Verificação:
sintaxe de todos os JS (`node --check`); perfil antes/depois
acima com os módulos reais; APK reconstruído e assinatura
verificada (v2/v3, pacote `br.jefferosa.pokemontowerdefense`,
versionCode 3/1.2, mesma chave). Teste pendente dele:
instalar o APK 1.2 por cima e jogar — conferir travamento e
nitidez no aparelho (e no da esposa).


## 2.58 — Link novo pkroyale + APK 1.3

Em 31/12/2026 o repositório foi transferido para a
organização pkroyale: o site oficial passou a ser
https://pkroyale.github.io/pokemon-tower-defense/ e o link
antigo retorna 404. Sem mudança de
regra do jogo: só as referências ao endereço foram
atualizadas (README) e a casca Android 1.3 (versionCode 4,
`SHELL_VERSION` 4, conteúdo conhecido 159) passou a abrir
e verificar atualização no link novo (`GAME_URL`/
`GAME_HOST` pkroyale.github.io). APK antigo aponta para o
link morto e não se atualiza sozinho: instalar o 1.3 por
cima (mesma chave, progresso na conta intacto).

Atualização obrigatória 2.58, contentVersion 159
(35× ?v=159), com APK novo e sem SQL novo.

## 2.59 — Cartas visíveis + troca de abas leve

Print dele em 31/12/2026: na tela Cartas a grade ficava
cortada numa faixa atrás das sub-abas (só a fileira de nomes
Mewtwo/Giratina/Genesect/Charizard Lendário), porque o topo
(deck, bônus semanal, contador, filtros, sinergias) ocupa
quase toda a altura do celular e a grade rolava numa caixinha
de ~90px. Correção no molde da Campanha (2.27): em Cartas
quem rola é a tela inteira (`.menu-scroll.collection-scroll`,
classe ligada no `showTab`, rolagem volta ao topo ao abrir);
aba/painel/grade com altura do conteúdo e overflow visível,
toque, rodinha e clicar-e-arrastar alcançam todas as cartas,
filtros mantêm a rolagem lateral e o padding inferior segue
reservando sub-abas + navegação. Vale Unidades e Herói.

Ele também relatou demora ao trocar de abas. Alívios sem
perder qualidade/nitidez: brilho lendário animado
(box-shadow) parado nas grades (13 cartas repintando a cada
quadro; detalhe/revelação seguem animados), sem drop-shadow
nos sprites das grades, `content-visibility:auto` nas grades
grandes (Cartas/Heróis/Loja/Baús/Itens), grade montada em
`DocumentFragment` (um append só), imagens das cartas
`loading=lazy`/`decoding=async` e o trocador chibi não baixa
mais a arte oficial remota de cada carta enquanto a folha
local não chega (guarda o endereço e restaura no fallback se
a folha falhar).

Atualização obrigatória 2.59, contentVersion 160
(35× ?v=160), sem APK novo e sem SQL novo. Verificação:
sintaxe de todos os JS (`node --check`); alturas simuladas
no tamanho do print (faixa antiga ~112px < 1 fileira de
132px; grade de 46 cartas = 12 fileiras alcançáveis pela
rolagem inteira). Teste pendente dele: abrir Cartas no
celular, rolar até o fim da grade e trocar de abas.

## 2.60 — Recuperação de senha

Pedido dele em 31/12/2026 (conta darkrosa16): tela de login
ganhou "Esqueci minha senha" → formulário com o e-mail da
conta → `resetPasswordForEmail` do Supabase Auth com
`redirectTo` para a própria página do jogo. A resposta na
tela é genérica ("se houver uma conta com esse e-mail…"),
exista a conta ou não. Quem volta pelo link do e-mail
(`type=recovery` / evento `PASSWORD_RECOVERY`) cai na tela
"Criar nova senha" em vez de entrar direto no jogo; salvar
chama `updateUser({password})`, limpa o endereço e entra
normal (perfil + progresso da conta). Senha nunca aparece
na tela nem no código.

Configuração necessária no Supabase (projeto
controle-de-gastos): Authentication > URL Configuration —
Site URL `https://pkroyale.github.io/pokemon-tower-defense/`
e a mesma URL em Redirect URLs, senão o link do e-mail não
volta para o jogo. Limite conhecido: o Supabase manda o
link para o e-mail de login da conta no Auth; contas criadas
pelo jogo usam e-mail interno derivado do usuário
(`usuario@contas.example.com`) com o e-mail de verdade só no
perfil, então para essas o link não chega na caixa de
entrada — recuperar uma conta assim exige redefinir a senha
pelo Dashboard (Authentication > Users) ou uma função de
servidor que envie o link ao e-mail do perfil.

Atualização obrigatória 2.60, contentVersion 161
(35× ?v=161), sem APK novo e sem SQL novo. Verificação:
sintaxe de todos os JS (`node --check`); simulação Node com
`auth.js` real e cliente falso — pedido normaliza o e-mail
e usa o redirect pkroyale, resposta genérica, sessão de
recuperação abre a tela de nova senha (não o jogo) e salvar
atualiza a senha e entra. Teste pendente dele: pedir o link
e redefinir a senha de verdade.

## 2.61 — Link de recuperação abre a nova senha

Bug relatado por ele em 31/12/2026: clicou no link de reset
do e-mail e voltou para a tela de login, sem abrir "Criar nova
senha". Correção: o retorno do e-mail é capturado num script
no `<head>`, antes de qualquer biblioteca consumir o hash da
URL, com uma marca sem tokens na aba que sobrevive à recarga
da atualização obrigatória; a tela de nova senha abre antes de
qualquer login e a sessão é montada manualmente
(`setSession` com os tokens do hash ou
`exchangeCodeForSession` com `?code=`), com o listener
registrado antes da leitura de sessão e sem cair no login
enquanto confirma o link. Link expirado/já usado (erro no
hash ou sessão recusada) cai em "Recuperar senha" com aviso
para pedir um link novo, em vez de login silencioso; a tela
de nova senha ganhou "Pedir um link novo".

Atualização obrigatória 2.61, contentVersion 162
(35× ?v=162), sem APK novo e sem SQL novo. Verificação:
sintaxe de todos os JS (`node --check`); simulação Node com
`auth.js` real e cliente falso — hash de recuperação com
corrida de sessão nula abre nova senha, só a marca da aba com
sessão guardada abre nova senha, erro de link expirado e
tokens inválidos caem em pedir link novo com aviso, `?code=`
abre nova senha e visita normal sem sessão segue para o
login. Teste pendente dele: pedir um link novo e redefinir a
senha de verdade (o link anterior pode já ter sido usado).

## 2.62 — Herói lendário Ash Ketchum

Pedido dele em 01/01/2027, após pesquisa dos heróis
lendários da referência (relatório em
`~/workspace/research_notes/rush-royale-herois-lendarios-20270101-0352/report.md`):
Ash baseado na **Artio** (única que fica fisicamente no
campo, troca de lugar com unidade, retira unidade
mal posicionada devolvendo parte da mana, fortalece
dano/crítico do time e ativa de pressão com urso no
caminho). Adaptação: Ash presente ao lado do cristal
comandando; selecionar unidade e tocar no Ash troca de
lugar (unidade luta ao lado dele como companheira, casa
marcada com 🧢 fortalece vizinhos; companheira anterior
volta à casa marcada se livre); arrastar unidade até o
Ash retira de campo devolvendo parte da mana (escala com
fusão) e gera carga de Moral; ativa Pressão Total
(recarga 36s) com dano/empurrão/lentidão em todos e bônus
de dano/crítico do time escalando com Moral. Kit com 4
habilidades investíveis (Pressão Total, Comando em Campo,
Substituição, Vínculo com a Equipe) + Segundo Vento,
mesmas regras de herói lendário: 100 peças de
quebra-cabeça (entra no rodízio do herói em destaque do
Passe, Arena 10 e Baú Mestre pelas fontes existentes),
itens reaproveitáveis por deck. Sprite chibi cabeção/corpo
pequeno própria (`assets/ash.png`, pose de comando em
`assets/ash-attack.png`, fonte em
`assets/sprites-chibi/ash-src/`). Bot de arena alta pode
usar o Ash e troca de lugar sozinho; cooperativo
hóspede envia troca/retirada ao anfitrião. Nada liberado
na conta dele.

Atualização obrigatória 2.62, contentVersion 163
(35× ?v=163), sem APK novo e sem SQL novo. Arquivos novos:
`assets/ash.png` e `assets/ash-attack.png` (publicar junto).

## 2.63 — Talentos do Aegislash e da Mismagius revistos

Pedido dele em 01/01/2027, comparando com Espada Encantada
e Bruxa da referência (pesquisa em
`~/workspace/research_notes/rush-royale-espada-bruxa-talentos-20270101-1343/report.md`;
nomes da referência só aqui no README interno).

**Mismagius (Bruxa):** Nv. 9 Piada Cruel (1 maldição/
encantamento adicional, some em 4s) × Dádiva do Corvo
(para de amaldiçoar/encantar normal; cada fusão dá +10%
de dano aos vizinhos dela, acumula até 30, sem depender
da classe de fusão); Nv. 11 Polimorfia (fusão 3+, a cada
25s vira unidade aleatória do deck na mesma classe e
ativa o efeito de fusão dela) × Magia Instável (fusão 3+,
2 alvos adicionais e 3% de matar monstro comum); Nv. 13
Círculo Mágico (casa no próprio campo; fundir nela gera
100 de mana + 40% do custo de invocação e move o
círculo) × Círculo de Maldições (casa no campo do
oponente/aliado; PvP amaldiçoa quem está nela e o dano
dela cura monstros em 50%, campanha/cooperativo encanta).
Círculos desenhados na casa (⭕/🟣), corvo com contador.
**Lacuna:** nome e porcentagens do talento 15 da Bruxa
não confirmados na pesquisa — mantido o atual
(Mismagius Bruxa Suprema, único).

**Aegislash (Espada Encantada):** base agora joga **3
orbes** por espada fundida; reaplicar a vermelha cria
penalidade aprimorada 2,5× por 8s (ao terminar, some).
Nv. 9 Magia Ancestral (+300% dano e +300% velocidade por
orbe azul acumulado nele; orbes passam ao resultado ao
fundir com outro Aegislash) × Despertar (20% de surgir
Desperto ✨; fundir o Desperto envia orbes para 3
unidades adicionais); Nv. 11 Exaustão Inevitável (fim da
aprimorada: 30% de permanecer penalidade normal) × Olhar
de Aprovação (orbe azul: 35% de remover uma penalidade);
Nv. 13 Olhar Eterno (uma vez por onda/chefe do minuto,
ao chefe aparecer, azul e vermelha aleatórias aplicam
os efeitos) × Equilíbrio mantido. **Lacunas:** 2 talentos
da Espada e o mapeamento exato 11/13/15 não confirmados
na pesquisa — mantidos Equilíbrio (13) e o 15 atual
(Espadas Supremas, único, agora uma bola a mais); os
conhecidos Exaustão/Olhar de Aprovação/Olhar Eterno
entraram em 11/11/13 como adaptação de posição.

Atualização obrigatória 2.63, contentVersion 164
(35× ?v=164), sem APK novo e sem SQL novo. Verificação:
sintaxe de todos os JS (`node --check`); simulação Node
com `data.js`/`talents.js`/`battle.js` reais — Piada
Cruel (2 alvos, adicional 4s), Corvo (+10% vizinhos),
Círculo Mágico (180 de mana com custo 200 e move),
Círculo de Maldições hostil, Polimorfia aos 25s, Magia
Instável, 3 orbes + 3 do Desperto, Magia Ancestral,
Olhar de Aprovação limpando, aprimorada 2,5× com
Exaustão mantendo penalidade normal e Olhar Eterno
azul/vermelho no chefe. Teste no aparelho pendente após
publicar.

## 2.64 — Sprite do Ash limpa, cabeçalho e quebra-cabeça

Bug relatado por Jefferson em 01/01/2027 com print do
detalhe do Ash: sprite com falhas/recortes no boné, rosto
e fragmentos ao lado; cabeçalho repetindo "Normal Normal";
quebra-cabeça 100/100 sem mostrar a imagem completa.

- **Sprite refeita:** nova arte chibi (cabeção/corpo
  pequeno) gerada limpa, sem manchas nem fragmentos,
  recortada com fundo transparente — `assets/ash.png`
  (parado, Pikachu no ombro, apontando) e
  `assets/ash-attack.png` (arremessando Pokébola).
  Fonte em `assets/sprites-chibi/ash-src/`.
- **Cabeçalho sem duplicar:** o detalhe mostrava tipo e
  elemento, que são o mesmo valor (ex.: "⭐ Normal ·
  ⭐ Normal"); agora mostra só uma vez, para heróis e
  cartas.
- **Quebra-cabeça completo:** com 100/100 a imagem inteira
  vai no fundo da grade (células só com borda) sobre fundo
  claro; antes as partes transparentes da sprite pareciam
  peças faltando. Peças já reveladas também ganharam fundo
  claro pelo mesmo motivo.

Atualização obrigatória 2.64, contentVersion 165
(35× ?v=165), sem APK novo e sem SQL novo. Verificação:
sintaxe de todos os JS (`node --check`); imagens novas
conferidas visualmente; grade completa e cabeçalho
conferidos no código gerado.


## 2.65 — Ash mais forte e herói lendário Zekrom

Pedido dele em 01/01/2027: Ash um pouco mais forte (ele
achou fraco) e outro herói lendário baseado no **Zeus**
da referência (pesquisa em
`~/workspace/research_notes/rush-royale-herois-lendarios-20270101-0352/report.md`;
nome da referência só aqui no README interno), podendo
ser o Zekrom.

**Ash fortalecido:** dano da ativa e bônus do time/
companheira/vizinhos maiores, Moral valendo mais,
retirada devolvendo mais mana, recarga 36s → 34s.

**Zekrom, herói lendário novo** (adaptação do Zeus:
tempestade de raios, casas sobrecarregadas com dano/
velocidade, voltagem crítica e chance de subir classe
de fusão — 13% base até 27% investido, como na
pesquisa): casas ⚡ no campo fortalecem quem está nelas
(dano/velocidade e, com Voltagem Crítica, crítico/dano
crítico); ativa Tempestade Voltaica (recarga 42s) com
relâmpagos em todos, empurrão/lentidão e chance de
subir +1 fusão de unidade numa casa sobrecarregada (se
não subir, parte da recarga volta); Poder Divino também
dá chance de a fusão resultar +1 nível. Kit com 4
habilidades investíveis + Segundo Vento, mesmas regras
de lendário: 100 peças de quebra-cabeça (rodízio do
Passe, Arena 10 e Baú Mestre pelas fontes existentes),
itens reaproveitáveis por deck. Sprite chibi cabeção/
corpo pequeno própria (`assets/zekrom.png`, pose de
tempestade em `assets/zekrom-attack.png`, fonte em
`assets/sprites-chibi/zekrom-src/`). Bot pode usar o
Zekrom pelo sorteio de heróis existente. Nada liberado
na conta dele.

Atualização obrigatória 2.65, contentVersion 166
(35× ?v=166), sem APK novo e sem SQL novo. Arquivos
novos: `assets/zekrom.png` e `assets/zekrom-attack.png`
(publicar junto).

## 2.66 — Ash no passe atual

Pedido dele em 01/01/2027: no passe atual
(janeiro/2027), colocar o **Ash Ketchum** no lugar do
Dragonite como herói lendário em destaque. As peças do
passe (3 nos níveis 5, 10, 15, 20 e 25; 15 no total)
passam a ser do Ash, e a tela do passe mostra o Ash
com o progresso dele. Nível já resgatado continua
resgatado (sem prêmio duplicado); nos demais meses
segue o rodízio normal entre os heróis lendários.
Nada liberado na conta dele nesta versão.

Atualização obrigatória 2.66, contentVersion 167
(35× ?v=167), sem APK novo e sem SQL novo.
