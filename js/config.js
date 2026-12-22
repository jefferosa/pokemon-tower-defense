/* Configuração pública do jogo.
   A chave "publishable" do Supabase é pública por design: quem protege os
   dados são as políticas RLS da tabela game_saves (ver supabase/setup.sql). */
var GAME_CONFIG = {
  supabaseUrl: "https://twicjamgperjltakyosq.supabase.co",
  supabasePublishableKey: "sb_publishable_1VCpAuP5RMaIW-SKJIY79Q_HqMUpCQ7",
  localSaveKey: "pokemon-tower-defense-save-v1",
  localSaveMetaKey: "pokemon-tower-defense-save-meta-v1"
};
