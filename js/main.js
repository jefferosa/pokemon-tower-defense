/* Ponto de entrada: restaura a reserva local, desenha as telas,
   liga o autosave (só salva com conta conectada) e o portão de login
   (sem sessão, só a tela de entrar/criar conta aparece). */
(function(){
  SaveManager.restoreLocal();
  renderMeta();
  SaveManager.startAutosave();
  Account.init();
})();
