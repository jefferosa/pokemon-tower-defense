/* HUD, interação, loop principal e botões. */
/* ================= HUD / INTERAÇÃO ================= */
function updateHUD(){
  if(!G)return;
  var phase=PHASES[G.phase], endless=G.mode==="endless";
  $("hudLivesPill").innerHTML=endless
    ?"❤️ Corações <b>"+("❤️".repeat(Math.max(0,G.lives))+"🖤".repeat(Math.max(0,G.maxLives-G.lives)))+"</b>"
    :'💎 Cristal <b id="hudLives">'+G.lives+"</b>";
  $("hudMana").textContent=Math.floor(G.mana);
  $("hudWave").textContent=endless
    ?("Onda "+G.wave+(META.endlessBest.wave?" · 🏆 "+META.endlessBest.wave:""))
    :(G.wave+"/"+phase.waves);
  var cost=summonCost(), empties=emptyCells().length;
  $("summonBtn").innerHTML="🔮 Invocar Pokémon · ✨"+cost;
  $("summonBtn").disabled=G.over||G.mana<cost||empties===0;
  $("summonHint").textContent=empties===0
    ?"Tabuleiro cheio! Funda dois Pokémon do mesmo nível para liberar espaço e evoluir."
    :"Casas livres: "+empties+" de 15. Vem um Pokémon aleatório do seu deck — funda dois do mesmo nível para evoluir.";
  var wb=$("waveBtn");
  if(G.over){wb.textContent="Fim da batalha";wb.disabled=true;}
  else if(G.waveActive){wb.textContent="🌊 Onda "+G.wave+" em andamento… ("+(G.enemies.length+G.spawnQueue.length)+" restantes)";wb.disabled=true;}
  else if(endless){
    var next=G.wave+1;
    wb.textContent=next%10===0?("👑 Chamar o CHEFÃO (onda "+next+")")
      :next%5===0?("⭐ Chamar o mini-chefe (onda "+next+")")
      :("♾️ Chamar onda "+next);
    wb.disabled=false;
  }
  else if(G.wave>=phase.waves){wb.textContent="🏆 Última onda vencida!";wb.disabled=true;}
  else{wb.textContent=G.wave===phase.waves-1?("👑 Chamar o CHEFÃO (onda "+(G.wave+1)+")"):("🌊 Chamar onda "+(G.wave+1));wb.disabled=false;}
  $("waveFill").style.width=(endless?((G.wave%10)/10*100):(phase.waves?(G.wave/phase.waves*100):0))+"%";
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
    if(frameCount%10===0){updateAbilityBtn();if(G.waveActive)updateHUD();}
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
$("waveBtn").addEventListener("click",startWave);
$("abilityBtn").addEventListener("click",useAbility);
$("autoBtn").addEventListener("click",function(){
  if(!G)return;
  G.auto=!G.auto;G.autoTimer=0.6;
  this.textContent="🔁 Ondas automáticas: "+(G.auto?"ligado":"desligado");
  this.classList.toggle("on",G.auto);
});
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
