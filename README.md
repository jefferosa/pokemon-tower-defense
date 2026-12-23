# Pokémon Tower Defense

Jogo web de tower defense estilo Rush Royale, para uso próprio.
Site: https://jefferosa.github.io/pokemon-tower-defense/

## Estrutura do projeto

```
index.html            Página (login, tela inicial, menu, batalha, modais) — só marcação
css/
  styles.css          Todos os estilos
js/
  config.js           Configuração pública (Supabase, chaves do autosave)
  data.js             Dados: tipos, espécies, heróis, inimigos, fases
  utils.js            Utilidades (caminho, DOM, imagens)
  state.js            Estado global (META), regras de nível, som, toast
  menu.js             Abas, campanha, coleção/deck, heróis
  talents.js          Árvore de talentos + Fragmentos de Talento
  card-detail.js      Detalhe da carta: atributos, Atualizar, talentos
  home.js             Tela inicial (hub): modos de jogo e atalhos
  shop-chests.js      Baús e loja
  battle.js           Batalha: invocação, ondas, combate, habilidade
  endless.js          Modo Onda Infinita (rankeada): ondas sem fim e recompensas
  render.js           Desenho da arena (canvas)
  hud.js              HUD, interação, loop principal e botões
  save.js             Serialização interna do progresso + autosave local
  auth.js             Login obrigatório + conta e progresso na nuvem
  main.js             Ponto de entrada
supabase/
  setup.sql           Tabela game_saves + RLS (rodar uma vez)
```

Os scripts são clássicos (sem build) e carregam na ordem do `index.html`;
cada arquivo cuida de uma responsabilidade e usa as funções globais dos
anteriores. Para rodar local: `python3 -m http.server` nesta pasta e abrir
http://localhost:8000.

## Interface e modos de jogo

- **Tela cheia vertical, sem scroll em nenhuma tela:** barra de recursos
  (gemas, moedas e Fragmentos de Talento) no topo, perfil/arena e deck em
  destaque na tela inicial, botões grandes de modo e navegação inferior
  fixa (Baús, Cartas, Batalha, Heróis e Loja). Hub, coleção, heróis,
  baús, loja, campanha, resultado, ajuda e detalhe da carta cabem
  inteiros na tela do celular (layout em flex/grid com altura `dvh`;
  coleção em grade 3×4, sem rolar a página). O layout foi inspirado nos
  prints de referência enviados pelo dono, sem copiar arte ou assets.
- **Detalhe da carta (estilo Rush Royale):** tocar numa carta da coleção
  (ou num herói, ou numa carta do deck na tela inicial) abre o detalhe
  com imagem grande, raridade/tipo, nível de coleção e progresso de
  cópias, atributos com o ganho do próximo nível em destaque, botão
  **Atualizar** (sobe o nível pagando cópias + moedas), montar deck /
  ativar herói, setas para a carta anterior/próxima e abas
  **Carta · Atributos · Talentos**.
- **Talentos e Fragmentos 🧩:** cada Pokémon e herói tem árvore de
  talentos com 6 nós em 3 fileiras (2 por fileira; liberar 1 de uma
  fileira abre a próxima; fileiras pedem coleção Nv. 1/3/5). Liberar
  custa **Fragmentos de Talento** (1/2/3 por fileira), obtidos em baús
  (1/3/6), vencendo fases da campanha, na Onda Infinita (1 a cada 5
  ondas sobrevividas) e na loja (pacote de 5 por 💎 15); save antigo
  ganha 3 de presente na migração. Os bônus valem na batalha: dano,
  velocidade de ataque, alcance, efeito da habilidade exclusiva,
  crítico e uma **maestria exclusiva por tipo** (ex.: raio salta para
  +1 alvo, veneno acumula mais forte, maldição drena 1,6% da vida/s);
  heróis ganham dano/velocidade/alcance, habilidade mais forte e
  recarga 25% mais rápida. Talentos e saldo de Fragmentos ficam salvos
  na conta junto com o resto do progresso.
- **Batalha limpa em tela cheia:** a arena enche a tela do celular (a altura
  lógica do canvas se ajusta à tela, sem distorcer; o espaço extra vira
  cenário acima/abaixo do tabuleiro). HUD mínimo sobreposto à arena: sair,
  onda, corações/cristal, selos discretos de mini-chefe/chefão e
  velocidade/pausa/som pequenos num canto. O botão **Invocar** (com custo e
  mana ao lado) fica sobre a própria arena, e as **5 cartas do deck** ficam
  embaixo, ao lado do botão circular do herói com anel de recarga. Sem
  painéis ou textos abaixo da arena; o banner de contagem só aparece entre
  ondas.
- **Nível da carta na partida (máx. 7):** tocar numa carta embaixo da arena
  sobe o nível dela na partida pagando mana (40/60/85/115/150/190), do
  nível 1 ao **7**. Cada nível dá +25% de dano, +8% de velocidade de ataque
  e +4 de alcance para aquela espécie, valendo para as unidades já em campo
  e as próximas invocações; ao fim da partida volta ao nível 1. É separado
  do **nível de coleção** (cópias, bônus permanente de +12% de dano por
  nível, até 10), que continua salvo como antes. As antigas melhorias de
  tipo foram substituídas por esse sistema.
- **Ondas automáticas:** na Campanha e na Onda Infinita, a primeira onda e
  todas as seguintes começam sozinhas após uma contagem curta. Os selos no
  topo da arena mostram o tempo estimado até o próximo mini-chefe e chefão.
- **Campanha:** 8 fases com chefão na última onda; o cristal tem 20 de vida.
- **Onda Infinita (rankeada):** ondas sem fim, cada vez mais fortes
  (vida ~+18% por onda, tipos novos conforme avança), **mini-chefe a cada
  5 ondas** e **chefão a cada 10**. O jogador tem **3 corações**: monstro
  que passa tira 1 coração (chefão tira 2). Ao perder, a tela de resultado
  mostra ondas sobrevividas, dano total causado, monstros derrotados e as
  recompensas (Gold/moedas, gemas, Fragmentos de Talento e cópias a partir da onda 10), além do
  recorde pessoal, que fica salvo na conta.

## Conta e progresso

- **Login obrigatório:** sem sessão, só aparece a tela de entrar/criar
  conta (formulários separados; criar conta pede e-mail, senha e
  confirmação) e o jogo não abre nem salva progresso. Com sessão ativa,
  entra direto na tela inicial. Sair da conta volta para a tela de login.
- Com conta (e-mail/senha via Supabase Auth): o progresso fica na tabela
  `game_saves` e sincroniza automaticamente ao mudar. O autosave local
  (localStorage) é a reserva da conta conectada. Não há opção de salvar ou
  carregar manualmente na interface.
- Ao entrar, se o progresso local e o da conta forem diferentes, vence o
  mais avançado (`progressScore` em `js/save.js`); nada é apagado em
  silêncio.
- O botão "Continuar com Google" foi removido a pedido do dono; a função
  `signInWithGoogle` em `js/auth.js` ficou guardada para reativar depois
  (exigiria ativar o provedor Google no Supabase com credencial OAuth do
  Google Cloud e adicionar a URL do jogo às Redirect URLs).

## Configuração única no Supabase (projeto controle-de-gastos)

1. **Tabela do progresso:** Dashboard do Supabase → SQL Editor → colar
   `supabase/setup.sql` → Run. (Já executado em 22/12/2026.)
