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

- **Tela cheia vertical:** barra de recursos (gemas, moedas e troféus) no
  topo, perfil/arena e deck em destaque na tela inicial, botões grandes de
  modo e navegação inferior fixa (Baús, Cartas, Batalha, Heróis e Loja).
  A batalha ocupa a tela toda, com HUD de corações/cristal, mana, cartas do
  deck com moldura por raridade e herói com recarga. O layout foi inspirado
  nos prints de referência enviados pelo dono, sem copiar arte ou assets.
- **Ondas automáticas:** na Campanha e na Onda Infinita, a primeira onda e
  todas as seguintes começam sozinhas após uma contagem curta. O HUD mostra
  o tempo estimado até o próximo mini-chefe e chefão.
- **Campanha:** 8 fases com chefão na última onda; o cristal tem 20 de vida.
- **Onda Infinita (rankeada):** ondas sem fim, cada vez mais fortes
  (vida ~+18% por onda, tipos novos conforme avança), **mini-chefe a cada
  5 ondas** e **chefão a cada 10**. O jogador tem **3 corações**: monstro
  que passa tira 1 coração (chefão tira 2). Ao perder, a tela de resultado
  mostra ondas sobrevividas, dano total causado, monstros derrotados e as
  recompensas (Gold/moedas, gemas e cópias a partir da onda 10), além do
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
