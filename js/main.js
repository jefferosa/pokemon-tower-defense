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
/* Sem selecionar texto para copiar nem menu de copiar/compartilhar
   ao segurar, em nenhuma tela do jogo. Campos de digitar (usuário,
   e-mail, senha, nome) continuam editáveis e selecionáveis. */
(function(){
  function isEditable(el){
    return !!(el&&el.closest&&el.closest(
      "input,textarea,select,[contenteditable='true']"));
  }
  ["selectstart","contextmenu","copy","cut","dragstart"].forEach(function(type){
    document.addEventListener(type,function(e){
      if(!isEditable(e.target))e.preventDefault();
    });
  });
})();
/* Clicar e arrastar para rolar (PC): qualquer área com rolagem
   (Loja/Baús, Evento, Cartas, detalhe, modais, faixas laterais)
   rola arrastando com o mouse, como no celular. Só mouse/caneta:
   o toque segue a rolagem nativa. Arrasto de verdade (passou do
   limiar) rola e o clique do soltar é engolido, para não comprar
   nem abrir carta sem querer; clique curto continua clicando. */
(function(){
  var THRESHOLD=6;
  function isEditable(el){
    return !!(el&&el.closest&&el.closest(
      "input,textarea,select,[contenteditable='true'],"+
      "canvas,[data-no-drag-scroll]"));
  }
  function scrollable(el){
    if(!el||el===document.body||el===document.documentElement)
      return false;
    var cs=window.getComputedStyle(el);
    var oy=cs.overflowY,ox=cs.overflowX;
    var canY=(oy==="auto"||oy==="scroll")&&
      el.scrollHeight>el.clientHeight+1;
    var canX=(ox==="auto"||ox==="scroll")&&
      el.scrollWidth>el.clientWidth+1;
    return canY||canX;
  }
  function candidates(target){
    var list=[],el=target;
    while(el&&el!==document.body){
      if(scrollable(el))list.push(el);
      el=el.parentElement;
    }
    return list;
  }
  /* Aplica o deslocamento do mais interno para o mais externo:
     se a faixa lateral chega no fim, o restante rola a tela. */
  function applyScroll(list,dx,dy){
    var restX=dx,restY=dy;
    for(var i=0;i<list.length&&(restX||restY);i++){
      var el=list[i];
      if(restY){
        var maxY=Math.max(0,el.scrollHeight-el.clientHeight);
        var nextY=Math.min(maxY,Math.max(0,el.scrollTop+restY));
        restY-=(nextY-el.scrollTop);el.scrollTop=nextY;
      }
      if(restX){
        var maxX=Math.max(0,el.scrollWidth-el.clientWidth);
        var nextX=Math.min(maxX,Math.max(0,el.scrollLeft+restX));
        restX-=(nextX-el.scrollLeft);el.scrollLeft=nextX;
      }
    }
    return {x:dx-restX,y:dy-restY};
  }
  var drag=null,suppressClick=false,inertia=null;
  function stopInertia(){
    if(inertia&&window.cancelAnimationFrame)
      window.cancelAnimationFrame(inertia);
    inertia=null;
  }
  function startInertia(list,vx,vy){
    if(!window.requestAnimationFrame)return;
    if(Math.abs(vx)<0.05&&Math.abs(vy)<0.05)return;
    var last=performance.now();
    var step=function(now){
      var dt=Math.min(50,now-last);last=now;
      var moved=applyScroll(list,-vx*dt,-vy*dt);
      var decay=Math.pow(0.0035,dt/1000);
      vx*=decay;vy*=decay;
      if((Math.abs(vx)>0.02||Math.abs(vy)>0.02)&&
         (moved.x||moved.y)){
        inertia=window.requestAnimationFrame(step);
      }else inertia=null;
    };
    inertia=window.requestAnimationFrame(step);
  }
  document.addEventListener("pointerdown",function(e){
    stopInertia();
    if(e.pointerType==="touch")return;
    if(e.button!==undefined&&e.button!==0)return;
    if(isEditable(e.target))return;
    var list=candidates(e.target);
    if(!list.length)return;
    /* Na barra de rolagem quem manda é a barra nativa. */
    var inner=list[0];
    if(e.target===inner&&
       (e.offsetX>inner.clientWidth||e.offsetY>inner.clientHeight))
      return;
    drag={id:e.pointerId,list:list,startX:e.clientX,startY:e.clientY,
      lastX:e.clientX,lastY:e.clientY,lastT:performance.now(),
      vx:0,vy:0,active:false};
  },true);
  document.addEventListener("pointermove",function(e){
    if(!drag||e.pointerId!==drag.id)return;
    if(e.buttons!==undefined&&!(e.buttons&1)){drag=null;return;}
    var dx=e.clientX-drag.lastX,dy=e.clientY-drag.lastY;
    if(!drag.active){
      if(Math.hypot(e.clientX-drag.startX,
                    e.clientY-drag.startY)<THRESHOLD)return;
      drag.active=true;
      document.body.classList.add("drag-scrolling");
      /* O primeiro trecho também rola, sem pulo. */
      dx=e.clientX-drag.startX;dy=e.clientY-drag.startY;
    }
    e.preventDefault();
    applyScroll(drag.list,-dx,-dy);
    var now=performance.now(),dt=Math.max(1,now-drag.lastT);
    drag.vx=0.8*(dx/dt)+0.2*drag.vx;
    drag.vy=0.8*(dy/dt)+0.2*drag.vy;
    drag.lastX=e.clientX;drag.lastY=e.clientY;drag.lastT=now;
  },true);
  function endDrag(e){
    if(!drag||e.pointerId!==drag.id)return;
    var wasActive=drag.active,list=drag.list;
    var vx=drag.vx,vy=drag.vy;
    var fresh=performance.now()-drag.lastT<80;
    drag=null;
    document.body.classList.remove("drag-scrolling");
    if(wasActive){
      /* Engole só o clique que nasce ao soltar o arrasto. */
      suppressClick=true;
      setTimeout(function(){suppressClick=false;},350);
      if(fresh)startInertia(list,vx,vy);
    }
  }
  document.addEventListener("pointerup",endDrag,true);
  document.addEventListener("pointercancel",endDrag,true);
  document.addEventListener("click",function(e){
    if(!suppressClick)return;
    suppressClick=false;
    e.preventDefault();e.stopPropagation();
  },true);
  window.DragScroll={threshold:THRESHOLD,applyScroll:applyScroll};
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
