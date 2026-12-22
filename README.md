# Pokémon Tower Defense

Jogo web de tower defense estilo Rush Royale, para uso próprio.
Site: https://jefferosa.github.io/pokemon-tower-defense/

## Estrutura do projeto

```
index.html            Página (menu, batalha, modais) — só marcação
css/
  styles.css          Todos os estilos
js/
  config.js           Configuração pública (Supabase, chaves do autosave)
  data.js             Dados: tipos, espécies, heróis, inimigos, fases
  utils.js            Utilidades (caminho, DOM, imagens)
  state.js            Estado global (META), regras de nível, som, toast
  menu.js             Abas, campanha, coleção/deck, heróis
  shop-chests.js      Baús e loja
  battle.js           Batalha: invocação, ondas, combate, habilidade
  render.js           Desenho da arena (canvas)
  hud.js              HUD, interação, loop principal e botões
  save.js             Salvar/carregar por código + autosave local
  auth.js             Conta (e-mail/senha e Google) + progresso na nuvem
  main.js             Ponto de entrada
supabase/
  setup.sql           Tabela game_saves + RLS (rodar uma vez)
```

Os scripts são clássicos (sem build) e carregam na ordem do `index.html`;
cada arquivo cuida de uma responsabilidade e usa as funções globais dos
anteriores. Para rodar local: `python3 -m http.server` nesta pasta e abrir
http://localhost:8000 (abrir o arquivo direto também funciona para jogar,
mas o login com Google exige http/https).

## Conta e progresso

- Sem conta: progresso salvo automaticamente no navegador (localStorage),
  com Salvar/Carregar por código como reserva.
- Com conta (e-mail/senha ou Google, via Supabase Auth): o progresso fica
  na tabela `game_saves` e sincroniza automaticamente ao mudar.
- Ao entrar, se o progresso local e o da conta forem diferentes, vence o
  mais avançado (`progressScore` em `js/save.js`); nada é apagado em
  silêncio.

## Configuração única no Supabase (projeto controle-de-gastos)

1. **Tabela do progresso:** Dashboard do Supabase → SQL Editor → colar
   `supabase/setup.sql` → Run.
2. **Login com Google:** Dashboard → Authentication → Providers → Google →
   ativar e colar o Client ID/Secret de uma credencial OAuth do Google
   Cloud (tipo "Web application"), com a URI de redirecionamento
   `https://twicjamgperjltakyosq.supabase.co/auth/v1/callback`.
   Em Authentication → URL Configuration, adicionar
   `https://jefferosa.github.io/pokemon-tower-defense/` às Redirect URLs.
   Sem esse passo, o botão Google mostra aviso amigável e o login por
   e-mail/senha funciona normalmente.
