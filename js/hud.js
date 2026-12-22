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
  if(G.mode!=="endless"){
    var bossWave=phase.waves;
    var bossInField=G.enemies.some(function(e){return e.kind==="boss";});
    return {
      mini:bossInField?"👑 Chefão em campo!":"⭐ Sem mini-chefe nesta fase",
      boss:bossInField?"👑 Derrote "+phase.boss+"!":
        "👑 Chefão na onda "+bossWave+" · ~"+formatCountdown(secondsUntilWave(bossWave)),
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
    mini:miniInField?"⭐ Mini-chefe em campo!":
      "⭐ Mini-chefe: onda "+miniWave+" · ~"+formatCountdown(miniSeconds),
    boss:bossInField2?"👑 Chefão em campo!":
      "👑 Chefão: onda "+bossWave2+" · ~"+formatCountdown(bossSeconds),
    miniImminent:!miniInField&&miniSeconds<=12,
    bossImminent:!bossInField2&&bossSeconds<=12
  };
}
function updateBossCountdown(){
  if(!G)return;
  var info=bossCountdownInfo();
  $("miniBossCountdown").textContent=info.mini;
  $("bossCountdownText").textContent=info.boss;
  $("miniBossCountdown").classList.toggle("boss-imminent",info.miniImminent);
  $("bossCountdownText").classList.toggle("boss-imminent",info.bossImminent);
}
function updateHUD(){
  if(!G)return;
  var phase=PHASES[G.phase], endless=G.mode==="endless";
  $("hudLivesPill").innerHTML=endless
    ?"<b>"+("❤️".repeat(Math.max(0,G.lives))+"🖤".repeat(Math.max(0,G.maxLives-G.lives)))+"</b>"
    :'💎 Cristal <b id="hudLives">'+G.lives+"</b>";
  $("hudMana").textContent=Math.floor(G.mana);
  $("hudWave").textContent=endless
    ?("Onda "+G.wave+(META.endlessBest.wave?" · 🏆 recorde "+META.endlessBest.wave:""))
    :("Onda "+G.wave+" de "+phase.waves);
  var cost=summonCost(), empties=emptyCells().length;
  $("summonBtn").innerHTML="🎴 Invocar · 🧪 "+cost;
  $("summonBtn").disabled=G.over||G.mana<cost||empties===0;
  $("summonHint").textContent=empties===0
    ?"Tabuleiro cheio! Funda dois Pokémon do mesmo nível para liberar espaço e evoluir."
    :"Casas livres: "+empties+" de 15 · vem um Pokémon aleatório do deck. Funda dois do mesmo nível para evoluir.";
  var status=$("waveStatus"), banner=$("waveBanner");
  if(G.over){
    status.textContent="🏁 Batalha encerrada";
    banner.textContent="🏁 Batalha encerrada";
  }else if(G.waveActive){
    var left=G.enemies.length+G.spawnQueue.length;
    status.textContent="🌊 Onda "+G.wave+" em andamento · "+left+" inimigo"+(left===1?"":"s")+" restante"+(left===1?"":"s");
    banner.textContent="🌊 Onda "+G.wave+(endless?" · ♾️":" de "+phase.waves);
  }else if(!endless&&G.wave>=phase.waves){
    status.textContent="🏆 Última onda vencida!";
    banner.textContent="🏆 Vitória!";
  }else{
    var next=G.wave+1, secs=Math.max(1,Math.ceil(G.nextWaveTimer));
    var label=endless&&next%10===0?"👑 Onda do CHEFÃO":endless&&next%5===0?"⭐ Onda do mini-chefe":
      !endless&&next===phase.waves?"👑 Onda do chefão":"🌊 Próxima onda";
    status.textContent=label+" "+next+" começa automaticamente em "+secs+"s";
    banner.textContent="⏳ "+label+" "+next+" em "+secs+"s";
  }
  var progress;
  if(G.waveActive&&G.waveTotal){
    progress=(1-(G.enemies.length+G.spawnQueue.length)/G.waveTotal)*100;
  }else if(!G.over){
    progress=(1-Math.max(0,Math.min(1,G.nextWaveTimer/3)))*100;
  }else progress=100;
  $("waveFill").style.width=Math.max(0,Math.min(100,progress))+"%";
  updateBossCountdown();
  refreshUpgrades();
}
function updateBossBar(){
  var boss=null;
  if(G)G.enemies.forEach(function(e){
    if(e.kind==="boss"||(!boss&&e.kind==="miniboss"))boss=e;
  });
  var bar=$("bossBar");
  if(boss){
    bar.classList.add("show");
    $("bossName").textContent=(boss.kind==="boss"?"👑 Chefão ":"⭐ Mini-chefe ")+boss.name;
    $("bossHpText").textContent=Math.ceil(boss.hp)+" / "+Math.ceil(boss.maxHp);
    $("bossFill").style.width=Math.max(0,boss.hp/boss.maxHp*100)+"%";
  }else bar.classList.remove("show");
}
function updateSelectedInfo(){
  var box=$("selectedInfo");
  if(!G||!G.selected||!G.board[key(G.selected.c,G.selected.r)]){
    box.innerHTML='<span class="muted">Toque num Pokémon do tabuleiro para ver os detalhes. Toque em outro do mesmo nível para fundir e evoluir!</span>';
    return;
  }
  var u=G.board[key(G.selected.c,G.selected.r)], sp=SPECIES[u.species], st=unitStats(u);
  var next=u.stage<2?("Funda com outro de nível "+(u.stage+1)+" para virar <b>"+sp.names[u.stage+1]+"</b>!"):"Forma final — dano máximo!";
  box.innerHTML=TYPES[sp.type].icon+" <b>"+sp.names[u.stage]+"</b> · "+TYPES[sp.type].label+" · "+STAGE_LABEL[u.stage]+
    " · Carta Nv. "+META.cards[u.species].level+
    "<br>Dano "+Math.round(st.dmg)+" · "+st.rate.toFixed(1)+" ataques/s · alcance "+Math.round(st.range)+
    '<br><span class="muted"><b>'+sp.ability+":</b> "+sp.desc+" "+next+"</span>";
}
canvas.addEventListener("pointerdown",function(ev){
  if(!G||G.over||G.paused)return;
  var rect=canvas.getBoundingClientRect();
  var x=(ev.clientX-rect.left)/rect.width*720;
  var y=(ev.clientY-rect.top)/rect.height*720;
  /* tocar no herói ativa a habilidade */
  if(Math.hypot(x-G.hero.x,y-G.hero.y)<62){useAbility();return;}
  var c=Math.floor((x-BX)/CW), r=Math.floor((y-BY)/CH);
  if(c<0||c>=COLS||r<0||r>=ROWS){G.selected=null;updateSelectedInfo();return;}
  var clicked=G.board[key(c,r)];
  if(G.selected){
    var sel=G.board[key(G.selected.c,G.selected.r)];
    if(sel&&clicked&&clicked!==sel){
      if(clicked.stage===sel.stage&&sel.stage<2){
        var newSpecies=clicked.species===sel.species?sel.species:pick(META.deck);
        var newStage=sel.stage+1;
        delete G.board[key(sel.c,sel.r)];
        delete G.board[key(clicked.c,clicked.r)];
        placeUnit(c,r,newSpecies,newStage);
        var ctr=cellCenter(c,r);
        burst(ctr.x,ctr.y,"#ffc93c",26);
        burst(ctr.x,ctr.y,TYPES[SPECIES[newSpecies].type].color,20);
        addFloat(ctr.x,ctr.y-62,"EVOLUIU! ✨","#ffc93c",19);
        G.mana+=5;
        G.selected={c:c,r:r};
        toast("✨ "+SPECIES[newSpecies].names[newStage]+" chegou! (+✨5 de bônus)");
        sfx("merge");updateHUD();updateSelectedInfo();
        return;
      }
      if(sel.stage===2&&clicked.stage===2)toast("Formas finais não fundem mais — elas já são o máximo!");
      else toast("Só dá para fundir Pokémon do mesmo nível.");
      G.selected={c:c,r:r};updateSelectedInfo();return;
    }
    if(sel&&!clicked){
      delete G.board[key(sel.c,sel.r)];
      sel.c=c;sel.r=r;sel.pop=0.6;
      G.board[key(c,r)]=sel;
      G.selected={c:c,r:r};updateSelectedInfo();return;
    }
    if(clicked===sel){G.selected=null;updateSelectedInfo();return;}
  }
  G.selected=clicked?{c:c,r:r}:null;
  updateSelectedInfo();
});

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
}
requestAnimationFrame(loop);

function backToMenu(tab){
  if(G)G.active=false;
  $("resultOverlay").classList.remove("show");
  $("battleScreen").classList.add("hidden");
  $("menuScreen").classList.remove("hidden");
  showTab(tab||"home");
  window.scrollTo(0,0);
}
$("startBtn").addEventListener("click",function(){beep(880,.08,"sine",.05);startBattle(selectedPhase);});
$("helpBtn").addEventListener("click",function(){$("helpOverlay").classList.add("show");});
$("closeHelpBtn").addEventListener("click",function(){$("helpOverlay").classList.remove("show");});
$("summonBtn").addEventListener("click",summon);
$("abilityBtn").addEventListener("click",useAbility);
$("speedBtn").addEventListener("click",function(){
  if(!G)return;
  G.speed=G.speed>=3?1:G.speed+1;
  this.textContent="⏩ "+G.speed+"x";
});
$("pauseBtn").addEventListener("click",function(){
  if(!G||G.over)return;
  G.paused=!G.paused;
  this.textContent=G.paused?"▶":"⏸";
});
$("soundBtn").addEventListener("click",function(){
  soundOn=!soundOn;
  this.textContent=soundOn?"🔊":"🔇";
  if(soundOn)sfx("coin");
});
$("quitBtn").addEventListener("click",function(){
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
  if(G&&G.mode==="endless")startEndless();
  else startBattle(G.phase);
});
$("menuBtn").addEventListener("click",function(){backToMenu("home");});
