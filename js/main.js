/* Sem zoom na tela do jogo: pinça e toque duplo não ampliam a
   página (a rolagem interna e o arrasto de cartas seguem normais —
   o canvas já usa touch-action:none e as áreas que rolam, pan-y). */
(function(){
  document.addEventListener("gesturestart",function(e){e.preventDefault();});
  document.addEventListener("gesturechange",function(e){e.preventDefault();});
  document.addEventListener("touchmove",function(e){
    if(e.touches&&e.touches.length>1)e.preventDefault();
  },{passive:false});
  document.addEventListener("dblclick",function(e){e.preventDefault();});
})();
/* Ponto de entrada: restaura a reserva local, desenha as telas,
   liga o autosave (só salva com conta conectada) e o portão de login
   (sem sessão, só a tela de entrar/criar conta aparece). */
(function(){
  SaveManager.restoreLocal();
  renderMeta();
  SaveManager.startAutosave();
  Account.init();
})();
