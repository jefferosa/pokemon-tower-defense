/* HUD, interação, loop principal e botões. */
/* ================= HUD / INTERAÇÃO ================= */
function formatCountdown(seconds){
  seconds=Math.max(0,Math.ceil(seconds));
  var m=Math.floor(seconds/60), s=seconds%60;
  return m+":"+(s<10?"0":"")+s;
}
/* Tempo estimado até uma onda futura começar. Entre ondas usa a contagem
   real; durante uma onda, estima o restante pela fração de inimigos que
   falta e pela duração média das ondas já vencidas nesta batalha. */
function secondsUntilWave(targetWave){
  if(!G||targetWave<=G.wave)return 0;
  var cycle=(G.avgWaveDuration||18)+2.2;
  var remainingWaves=targetWave-G.wave;
  if(!G.waveActive){
    return Math.max(0,G.nextWaveTimer)+(remainingWaves-1)*cycle;
  }
  var left=G.enemies.length+G.spawnQueue.length;
  var fraction=G.waveTotal?Math.max(0,Math.min(1,left/G.waveTotal)):0.5;
  return fraction*(G.avgWaveDuration||18)+2.2+(remainingWaves-1)*cycle;
}
function nextMultipleWave(step){
  var current=G.waveActive?G.wave:G.wave+1;
  return Math.ceil(current/step)*step;
}
function bossCountdownInfo(){
  var phase=PHASES[G.phase];
  if(G.mode==="pvp"){
    /* PvP: chefe a cada 1 minuto (mini-chefe/chefão alternando),
       sem limite de tempo. Selo 1 = próximo chefe (nome + contagem);
       selo 2 = habilidade do chefe vivo, ou o lembrete da regra. */
    var next=window.PVP?PVP.nextBossInfo():null;
    var active=pvpActiveBosses(G.enemies)[0];
    var activeDef=active?pvpBossById(active.bossId):null;
    return {
      mini:next?((next.tier==="boss"?"👑 ":"⭐ ")+next.def.name+" "+
        formatCountdown(next.seconds)):"",
      boss:activeDef?(activeDef.icon+" "+activeDef.short):"♾️ só nos corações",
      miniImminent:!!next&&next.seconds<=10,
      bossImminent:!!activeDef
    };
  }
  if(G.mode==="campaign"){
    var bossWave=phase.waves;
    var bossInField=G.enemies.some(function(e){return e.kind==="boss";});
    return {
      mini:"", /* campanha não tem mini-chefe: selo fica escondido */
      boss:bossInField?"👑 em campo!":
        "👑 "+bossWave+" · ~"+formatCountdown(secondsUntilWave(bossWave)),
      miniImminent:false,
      bossImminent:!bossInField&&secondsUntilWave(bossWave)<=12
    };
  }
  var miniWave=nextMultipleWave(5);
  if(miniWave%10===0)miniWave+=5;
  var bossWave2=nextMultipleWave(10);
  var miniInField=G.enemies.some(function(e){return e.kind==="miniboss";});
  var bossInField2=G.enemies.some(function(e){return e.kind==="boss";});
  var miniSeconds=secondsUntilWave(miniWave);
  var bossSeconds=secondsUntilWave(bossWave2);
  return {
    mini:miniInField?"⭐ em campo!":
      "⭐ "+miniWave+" · ~"+formatCountdown(miniSeconds),
    boss:bossInField2?"👑 em campo!":
      "👑 "+bossWave2+" · ~"+formatCountdown(bossSeconds),
    miniImminent:!miniInField&&miniSeconds<=12,
    bossImminent:!bossInField2&&bossSeconds<=12
  };
}
function updateBossCountdown(){
  if(!G)return;
  var info=bossCountdownInfo();
  var mini=$("miniBossCountdown"), boss=$("bossCountdownText");
  mini.textContent=info.mini;
  mini.classList.toggle("hidden",!info.mini);
  boss.textContent=info.boss;
  mini.classList.toggle("boss-imminent",info.miniImminent);
  boss.classList.toggle("boss-imminent",info.bossImminent);
}
function updateHUD(){
  if(!G)return;
  var phase=PHASES[G.phase], endless=G.mode!=="campaign", pvp=G.mode==="pvp";
  $("hudLivesPill").innerHTML=endless
    ?"<b>"+("❤️".repeat(Math.max(0,G.lives))+"🖤".repeat(Math.max(0,G.maxLives-G.lives)))+"</b>"
    :"💎 <b>"+G.lives+"</b>";
  $("hudLivesPill").title=endless?"Corações restantes":"Vida do cristal";
  $("hudMana").textContent=Math.floor(G.mana);
  $("hudWave").textContent=pvp
    ?("🌊 "+G.wave+" · ⏱ "+formatCountdown(G.time))
    :endless
    ?("🌊 "+G.wave+(META.endlessBest.wave?" · 🏆"+META.endlessBest.wave:""))
    :("🌊 "+G.wave+"/"+phase.waves);
  $("hudWave").title=pvp?"Onda atual e tempo de partida (sem limite — acaba só nos corações)":
    endless?"Onda atual da Onda Infinita":"Onda atual da fase";
  var cost=summonCost(), empties=emptyCells().length;
  var summonLocked=pvp&&G.time<(G.summonLockUntil||0);
  $("summonBtn").innerHTML=summonLocked
    ?"🚫 Bloqueado "+Math.ceil(G.summonLockUntil-G.time)+"s"
    :"🎴 Invocar · 🧪 "+cost;
  $("summonBtn").disabled=G.over||summonLocked||G.mana<cost||empties===0;
  $("summonBtn").title=summonLocked
    ?"Alakazam bloqueou Invocar — derrote o chefe ou espere passar"
    :empties===0
    ?"Tabuleiro cheio — funda dois Pokémon do mesmo estágio para liberar espaço"
    :"Invoca um Pokémon aleatório do deck por "+cost+" de mana";
  /* Banner só entre ondas (contagem) — durante a onda, a arena fica limpa. */
  var banner=$("waveBanner");
  if(G.over||G.waveActive||(G.mode==="campaign"&&G.wave>=phase.waves)){
    banner.classList.add("hidden");
  }else{
    var next=G.wave+1, secs=Math.max(1,Math.ceil(G.nextWaveTimer));
    var label=G.mode==="endless"&&next%10===0?"👑 Onda do CHEFÃO":G.mode==="endless"&&next%5===0?"⭐ Onda do mini-chefe":
      G.mode==="campaign"&&next===phase.waves?"👑 Onda do chefão":"🌊 Onda";
    banner.textContent=label+" "+next+" em "+secs+"s";
    banner.classList.remove("hidden");
  }
  updateBossCountdown();
  updateBattleCards();
}
function updateBossBar(){
  var boss=null;
  if(G)G.enemies.forEach(function(e){
    if(e.kind==="boss"||(!boss&&e.kind==="miniboss"))boss=e;
  });
  var bar=$("bossBar");
  if(boss){
    bar.classList.add("show");
    $("bossName").textContent=(boss.kind==="boss"?"👑 Chefão ":"⭐ Mini-chefe ")+boss.name+
      (boss.abilityIcon?" "+boss.abilityIcon+" "+boss.abilityShort:"");
    $("bossHpText").textContent=Math.ceil(boss.hp)+" / "+Math.ceil(boss.maxHp);
    $("bossFill").style.width=Math.max(0,boss.hp/boss.maxHp*100)+"%";
  }else bar.classList.remove("show");
}
/* ===== FUNDIR ARRASTANDO (e alternativa por toque) =====
   Arrastar uma unidade para cima de outra do MESMO estágio funde e
   evolui: o alvo válido acende em dourado ("SOLTE P/ FUNDIR"), casa
   vazia acende em azul (mover, p/ montar alinhamento) e alvo inválido
   em vermelho. Soltar fora/inválido cancela e a unidade volta.
   Alternativa simples continua valendo: tocar numa unidade e depois
   na outra do mesmo estágio funde; tocar em casa vazia move.
   O arrasto é só visual/local: o tabuleiro só muda ao soltar, então
   PvP online/bot/campanha/Onda Infinita e o espelho do oponente
   recebem apenas o resultado (snapshot), como antes. */
var BoardDrag=null;
function canvasPoint(ev){
  var rect=canvas.getBoundingClientRect();
  return {
    x:(ev.clientX-rect.left)/rect.width*720,
    y:(ev.clientY-rect.top)/rect.height*ARENA_H
  };
}
function cellAtPoint(x,y){
  var c=Math.floor((x-BX)/CW), r=Math.floor((y-BY)/CH);
  return (c<0||c>=COLS||r<0||r>=ROWS)?null:{c:c,r:r};
}
function mergeUnits(fromC,fromR,toC,toR){
  var sel=G.board[key(fromC,fromR)], clicked=G.board[key(toC,toR)];
  if(!sel||!clicked||sel===clicked)return false;
  if(clicked.stage!==sel.stage||sel.stage>=2)return false;
  var newSpecies=clicked.species===sel.species?sel.species:pick(META.deck);
  var newStage=sel.stage+1;
  delete G.board[key(sel.c,sel.r)];
  delete G.board[key(clicked.c,clicked.r)];
  placeUnit(toC,toR,newSpecies,newStage);
  var ctr=cellCenter(toC,toR);
  burst(ctr.x,ctr.y,"#ffc93c",26);
  burst(ctr.x,ctr.y,TYPES[SPECIES[newSpecies].type].color,20);
  addFloat(ctr.x,ctr.y-62,"EVOLUIU! ✨","#ffc93c",19);
  G.mana+=5;
  G.selected={c:toC,r:toR};
  sfx("merge");updateHUD();trackMission("merge",1);
  if(window.PVP)PVP.notifyLocalChange();
  return true;
}
function moveUnit(fromC,fromR,toC,toR){
  var sel=G.board[key(fromC,fromR)];
  if(!sel||G.board[key(toC,toR)])return false;
  delete G.board[key(sel.c,sel.r)];
  sel.c=toC;sel.r=toR;sel.pop=0.6;
  G.board[key(toC,toR)]=sel;
  G.selected={c:toC,r:toR};
  if(window.PVP)PVP.notifyLocalChange();
  return true;
}
function dragHoverState(drag){
  if(!drag||!drag.active)return null;
  var cell=cellAtPoint(drag.x,drag.y);
  if(!cell)return {cell:null,kind:"invalid"};
  if(cell.c===drag.fromC&&cell.r===drag.fromR)return {cell:cell,kind:"origin"};
  var target=G.board[key(cell.c,cell.r)];
  if(!target)return {cell:cell,kind:"move"};
  var source=G.board[key(drag.fromC,drag.fromR)];
  if(source&&target.stage===source.stage&&source.stage<2)
    return {cell:cell,kind:"merge"};
  return {cell:cell,kind:"invalid"};
}
canvas.addEventListener("pointerdown",function(ev){
  if(!G||G.over||G.paused)return;
  var pt=canvasPoint(ev), x=pt.x, y=pt.y;
  if(Math.hypot(x-G.hero.x,y-G.hero.y)<62){useAbility();return;}
  var cell=cellAtPoint(x,y);
  if(!cell){G.selected=null;BoardDrag=null;return;}
  var clicked=G.board[key(cell.c,cell.r)];
  if(!clicked){
    /* Casa vazia: toque move a unidade selecionada (como antes). */
    if(G.selected&&G.board[key(G.selected.c,G.selected.r)])
      moveUnit(G.selected.c,G.selected.r,cell.c,cell.r);
    else G.selected=null;
    BoardDrag=null;
    return;
  }
  /* Começa um possível arrasto; se soltar sem arrastar, vale o toque. */
  BoardDrag={
    pointerId:ev.pointerId, fromC:cell.c, fromR:cell.r,
    startX:x, startY:y, x:x, y:y, active:false,
    prevSelected:G.selected?{c:G.selected.c,r:G.selected.r}:null
  };
  G.selected={c:cell.c,r:cell.r};
  try{canvas.setPointerCapture(ev.pointerId);}catch(e){}
  if(ev.preventDefault)ev.preventDefault();
});
canvas.addEventListener("pointermove",function(ev){
  if(!BoardDrag||ev.pointerId!==BoardDrag.pointerId)return;
  if(!G||G.over||G.paused){BoardDrag=null;return;}
  var pt=canvasPoint(ev);
  BoardDrag.x=pt.x; BoardDrag.y=pt.y;
  if(!BoardDrag.active&&Math.hypot(pt.x-BoardDrag.startX,pt.y-BoardDrag.startY)>18)
    BoardDrag.active=true;
  if(BoardDrag.active&&ev.preventDefault)ev.preventDefault();
});
function endBoardDrag(ev,cancelled){
  if(!BoardDrag||ev.pointerId!==BoardDrag.pointerId)return;
  var drag=BoardDrag;
  BoardDrag=null;
  if(!G||G.over)return;
  var source=G.board[key(drag.fromC,drag.fromR)];
  if(!source)return;
  if(cancelled||!drag.active){
    if(cancelled){G.selected={c:drag.fromC,r:drag.fromR};return;}
    /* Toque simples (alternativa ao arrasto). */
    var prev=drag.prevSelected;
    if(prev&&(prev.c!==drag.fromC||prev.r!==drag.fromR)&&
       G.board[key(prev.c,prev.r)]){
      if(mergeUnits(prev.c,prev.r,drag.fromC,drag.fromR))return;
      var sel=G.board[key(prev.c,prev.r)];
      if(sel&&sel.stage===2&&source.stage===2)
        toast("Formas finais não fundem mais — elas já são o máximo!");
      else toast("Só dá para fundir Pokémon do mesmo estágio. Arraste um para cima do outro!");
      G.selected={c:drag.fromC,r:drag.fromR};
      return;
    }
    if(prev&&prev.c===drag.fromC&&prev.r===drag.fromR)G.selected=null;
    else G.selected={c:drag.fromC,r:drag.fromR};
    return;
  }
  /* Soltou arrastando: funde, move ou cancela e volta. */
  var pt=canvasPoint(ev);
  drag.x=pt.x; drag.y=pt.y;
  var hover=dragHoverState(drag);
  if(hover&&hover.kind==="merge"){
    mergeUnits(drag.fromC,drag.fromR,hover.cell.c,hover.cell.r);
  }else if(hover&&hover.kind==="move"){
    moveUnit(drag.fromC,drag.fromR,hover.cell.c,hover.cell.r);
  }else{
    G.selected={c:drag.fromC,r:drag.fromR};
    if(hover&&hover.kind==="invalid"){
      var ctr=cellCenter(drag.fromC,drag.fromR);
      addFloat(ctr.x,ctr.y-62,"Não fundiu — mesmo estágio!","#fda4af",15);
    }
  }
}
canvas.addEventListener("pointerup",function(ev){endBoardDrag(ev,false);});
canvas.addEventListener("pointercancel",function(ev){endBoardDrag(ev,true);});

/* ================= LOOP E BOTÕES ================= */
var lastTs=0, frameCount=0;
function loop(ts){
  requestAnimationFrame(loop);
  if(!G)return;
  var dt=Math.min(0.05,(ts-lastTs)/1000||0.016);
  lastTs=ts;
  if(G.active&&!G.paused&&!G.over){
    for(var i=0;i<G.speed;i++){update(dt);if(G.over)break;}
    frameCount++;
    if(frameCount%6===0){updateAbilityBtn();updateHUD();}
  }
  draw();
  if(G.mode==="pvp")drawOpponentBoard();
}
requestAnimationFrame(loop);

function backToMenu(tab){
  BoardDrag=null;
  if(G)G.active=false;
  if(window.PVP){PVP.cleanup();PVP.hideOppPanel();}
  document.body.classList.remove("battle-open");
  $("resultOverlay").classList.remove("show");
  if(window.PhaseModal)PhaseModal.close();
  $("battleScreen").classList.add("hidden");
  $("menuScreen").classList.remove("hidden");
  showTab(tab||"home");
  window.scrollTo(0,0);
}
$("closeHelpBtn").addEventListener("click",function(){$("helpOverlay").classList.remove("show");});
$("summonBtn").addEventListener("click",summon);
$("abilityBtn").addEventListener("click",useAbility);
$("speedBtn").addEventListener("click",function(){
  if(!G||G.mode==="pvp")return;
  G.speed=G.speed>=3?1:G.speed+1;
  this.textContent=G.speed+"x";
});
$("pauseBtn").addEventListener("click",function(){
  if(!G||G.over||G.mode==="pvp")return;
  G.paused=!G.paused;
  this.textContent=G.paused?"▶":"⏸";
});
$("soundBtn").addEventListener("click",function(){
  if(window.Settings)Settings.set("sound",!soundOn);
  else{soundOn=!soundOn;this.textContent=soundOn?"🔊":"🔇";}
  if(soundOn)sfx("coin");
});
$("quitBtn").addEventListener("click",function(){
  /* No PvP, sair é desistir (derrota e perda de troféus). */
  if(G&&G.mode==="pvp"&&!G.over){PVP.surrender();return;}
  /* Na Onda Infinita, encerrar a corrida mostra o resultado e as recompensas. */
  if(G&&G.mode==="endless"&&!G.over&&G.wave>0){endEndless();return;}
  backToMenu("home");
});
$("nextBtn").addEventListener("click",function(){
  $("resultOverlay").classList.remove("show");
  startBattle(Math.min(PHASES.length-1,G.phase+1));
});
$("chestsBtn").addEventListener("click",function(){backToMenu("chests");});
$("retryBtn").addEventListener("click",function(){
  $("resultOverlay").classList.remove("show");
  if(G&&G.mode==="pvp"){backToMenu("home");PhaseModal.openPvp();}
  else if(G&&G.mode==="endless")startEndless();
  else startBattle(G.phase);
});
$("menuBtn").addEventListener("click",function(){backToMenu("home");});

var arenaResizeTimer=null;
window.addEventListener("resize",function(){
  if($("battleScreen").classList.contains("hidden"))return;
  clearTimeout(arenaResizeTimer);
  arenaResizeTimer=setTimeout(layoutBattleArena,150);
});
