/* Configuração pública do jogo.
   A chave "publishable" do Supabase é pública por design: quem protege os
   dados são as políticas RLS das tabelas (ver supabase/setup.sql). */
var GAME_CONFIG = {
  supabaseUrl: "https://twicjamgperjltakyosq.supabase.co",
  supabasePublishableKey: "sb_publishable_1VCpAuP5RMaIW-SKJIY79Q_HqMUpCQ7",
  /* Conta ADM de testes do dono: conta SEPARADA, sem botão na interface.
     A conta pessoal do dono NÃO é ADM. Para ativar: o dono cria a conta
     ADM pelo "Criar conta" do jogo (nome de usuário escolhido por ele),
     diz qual usuário criou, e esse usuário entra em adminUsernames aqui
     + republicar. Só quem logar nessa conta entra com tudo infinito;
     qualquer outra conta joga normal, sem acesso nem sinal de ADM.
     Não é segredo nem senha: a identificação é a sessão autenticada
     (nome de usuário único, garantido pela tabela profiles). */
  adminUsernames: [],
  adminEmails: [],
  /* Contas novas entram com usuário OU e-mail: por trás, o login do
     Supabase usa um e-mail interno derivado do usuário
     (usuario@contas.example.com) e o e-mail de verdade fica guardado
     só no perfil privado (RLS) — assim o login por usuário nunca
     expõe o e-mail de ninguém. Nenhum e-mail é enviado para esse
     domínio interno; a confirmação de e-mail do Supabase Auth precisa
     ficar DESLIGADA (Authentication > Providers > Email). */
  loginEmailDomain: "contas.example.com",
  localSaveKey: "pokemon-tower-defense-save-v1",
  localSaveMetaKey: "pokemon-tower-defense-save-meta-v1"
};
