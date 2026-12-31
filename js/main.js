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
   nem abrir carta sem querer; clique curto continua clicando.
   2.53: limiar de 6px era curto demais — clique normal com leve
   movimento da mão virava "arrasto", rolava um tiquinho e o
   clique era engolido (Jefferson tinha que clicar 2x ou mais).
   Agora o limiar é 12px (16px começando em botão) e a supressão
   só vale para o clique que nasce ao soltar aquele arrasto:
   qualquer novo apertar limpa a supressão, então o clique
   seguinte de verdade nunca é comido pela janela antiga. */
(function(){
  var THRESHOLD=12,THRESHOLD_BUTTON=16;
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
  var drag=null,suppressClickUntil=0,inertia=null;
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
    /* Novo apertar = nova intenção: a supressão do arrasto
       anterior não pode comer este clique. */
    suppressClickUntil=0;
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
    var onButton=!!(e.target.closest&&
      e.target.closest("button,a,[role='button']"));
    drag={id:e.pointerId,list:list,startX:e.clientX,startY:e.clientY,
      lastX:e.clientX,lastY:e.clientY,lastT:performance.now(),
      vx:0,vy:0,active:false,
      threshold:onButton?THRESHOLD_BUTTON:THRESHOLD};
  },true);
  document.addEventListener("pointermove",function(e){
    if(!drag||e.pointerId!==drag.id)return;
    if(e.buttons!==undefined&&!(e.buttons&1)){drag=null;return;}
    var dx=e.clientX-drag.lastX,dy=e.clientY-drag.lastY;
    if(!drag.active){
      if(Math.hypot(e.clientX-drag.startX,
                    e.clientY-drag.startY)<drag.threshold)return;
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
      /* Engole só o clique que nasce ao soltar o arrasto (ele
         vem logo após o pointerup, sem novo apertar no meio).
         Janela curta + limpeza no próximo pointerdown: o clique
         seguinte de verdade passa sempre. */
      suppressClickUntil=performance.now()+150;
      if(fresh)startInertia(list,vx,vy);
    }
  }
  document.addEventListener("pointerup",endDrag,true);
  document.addEventListener("pointercancel",endDrag,true);
  /* Rodinha também para a inércia do arrasto, para o conteúdo
     não continuar andando debaixo do cursor. */
  document.addEventListener("wheel",function(){stopInertia();},
    {capture:true,passive:true});
  document.addEventListener("click",function(e){
    if(performance.now()>suppressClickUntil)return;
    suppressClickUntil=0;
    e.preventDefault();e.stopPropagation();
  },true);
  window.DragScroll={threshold:THRESHOLD,
    thresholdButton:THRESHOLD_BUTTON,applyScroll:applyScroll};
})();
/* Clique único em botão (2.53): Jefferson relatou ter que clicar
   duas vezes ou mais nos botões, no PC e no celular. Além do
   arrasto-para-rolar (corrigido acima), o primeiro toque/clique
   pode se perder quando: a rolagem com inércia ainda está
   andando e o toque só para a rolagem sem gerar clique; o botão
   se mexe no :active e o soltar cai fora dele; ou o navegador
   cancela o clique por leve movimento do dedo/mouse.
   Rede de segurança: apertar e soltar no mesmo botão, rápido e
   sem arrastar de verdade, tem que ativar UMA vez. Se o clique
   nativo não vier logo após o soltar, disparamos o clique no
   botão; se o nativo vier atrasado depois disso (sem novo
   apertar no meio), ele é engolido para não ativar duas vezes.
   Arrasto de verdade (rolagem) não ativa: movimento grande ou
   pointercancel (navegador assumiu a rolagem) cancela o resgate. */
(function(){
  var press=null,rescued=null,lastNativeClick=null;
  function buttonOf(el){
    if(!el||!el.closest)return null;
    var b=el.closest("button");
    if(!b||b.disabled)return null;
    if(b.closest&&b.closest("canvas,[data-no-tap-rescue]"))return null;
    return b;
  }
  function now(){return performance.now();}
  document.addEventListener("pointerdown",function(e){
    /* Novo apertar limpa o resgate anterior: um segundo clique
       de verdade logo em seguida nunca é engolido. */
    rescued=null;
    if(e.isPrimary===false)return;
    if(e.button!==undefined&&e.button!==0)return;
    var b=buttonOf(e.target);
    press=b?{id:e.pointerId,btn:b,x:e.clientX,y:e.clientY,
      t:now(),type:e.pointerType||"mouse"}:null;
  },true);
  document.addEventListener("pointercancel",function(e){
    if(press&&e.pointerId===press.id)press=null;
  },true);
  document.addEventListener("pointerup",function(e){
    if(!press||e.pointerId!==press.id)return;
    var p=press;press=null;
    var dist=Math.hypot(e.clientX-p.x,e.clientY-p.y);
    var maxDist=p.type==="touch"?24:16;
    if(dist>maxDist||now()-p.t>700)return;
    /* Soltou no mesmo botão (ou a poucos px dele, caso o :active
       tenha mexido o botão debaixo do dedo/cursor). */
    var upBtn=buttonOf(e.target);
    if(upBtn!==p.btn){
      var r=p.btn.getBoundingClientRect&&p.btn.getBoundingClientRect();
      if(!r||e.clientX<r.left-8||e.clientX>r.right+8||
         e.clientY<r.top-8||e.clientY>r.bottom+8)return;
    }
    var downT=p.t,btn=p.btn;
    setTimeout(function(){
      if(btn.disabled||!btn.isConnected&&btn.isConnected!==undefined)
        return;
      /* Clique nativo já ativou: nada a resgatar. */
      if(lastNativeClick&&lastNativeClick.btn===btn&&
         lastNativeClick.t>=downT)return;
      rescued={btn:btn,t:now()};
      var ev;
      try{
        ev=new MouseEvent("click",{bubbles:true,cancelable:true,
          view:window,clientX:e.clientX,clientY:e.clientY});
      }catch(err){
        ev=document.createEvent("MouseEvents");
        ev.initMouseEvent("click",true,true,window,1,
          e.clientX,e.clientY,e.clientX,e.clientY,
          false,false,false,false,0,null);
      }
      btn.dispatchEvent(ev);
    },90);
  },true);
  document.addEventListener("click",function(e){
    var b=buttonOf(e.target);
    if(!b)return;
    if(e.isTrusted){
      /* Clique nativo atrasado do mesmo toque já resgatado (sem
         novo apertar no meio): engole para não ativar 2x. */
      if(rescued&&rescued.btn===b&&now()-rescued.t<600){
        rescued=null;
        e.preventDefault();e.stopPropagation();
        return;
      }
      lastNativeClick={btn:b,t:now()};
    }
  },true);
  window.TapRescue={buttonOf:buttonOf};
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
