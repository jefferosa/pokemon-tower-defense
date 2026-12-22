/* Ponto de entrada: restaura o progresso local, desenha o menu,
   liga o autosave e a conta (progresso na nuvem). */
(function(){
  SaveManager.restoreLocal();
  renderMeta();
  SaveManager.startAutosave();
  Account.init();
})();
