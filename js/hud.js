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
    /* Durante o chefe/espera não há contagem de próximo chefe:
       o selo mostra o estado da espera sincronizada. */
    if(window.PVP&&PVP.bossGateActive()){
      return {
        /* A faixa central já mostra espera/chefe em campo; aqui fica
           um selo só, com a habilidade do chefe vivo. */
        mini:"",
        boss:activeDef?(activeDef.icon+" "+activeDef.name+": "+activeDef.short+
          (typeof active.nextAbilityAt==="number"
            ?" · "+Math.max(0,Math.ceil(active.nextAbilityAt-G.time))+"s":" · ativa")):"",
        miniImminent:false,
        bossImminent:!!activeDef
      };
    }
    return {
      mini:next?((next.tier==="boss"?"👑 ":"⭐ ")+next.def.name+" "+
        formatCountdown(next.seconds)):"",
      boss:activeDef?(activeDef.icon+" "+activeDef.short):"", /* sem selo redundante */
      miniImminent:!!next&&next.seconds<=10,
      bossImminent:!!activeDef
    };
  }
  if(G.mode==="coop"){
    var def=coopFloorDef(COOP.matchFloor);
    var bossInFieldC=G.enemies.some(function(e){
      return !e.dead&&e.kind==="boss";});
    var miniInFieldC=G.enemies.some(function(e){
      return !e.dead&&e.kind==="miniboss";});
    return {
      mini:COOP.bossCountdownText(),
      boss:bossInFieldC?"👑 "+def.bossName+" em campo":
        miniInFieldC?"⭐ mini-chefe em campo":
        def.infinite?"👑 chefe a cada 5 ondas"
        :"👑 "+def.bossCount+" chefes · "+def.bossName,
      miniImminent:miniInFieldC||bossInFieldC,
      bossImminent:bossInFieldC
    };
  }
  if(G.mode==="campaign"){
    /* 2.28: próximo chefe da fase (pode ter mais de um). */
    var nextBoss=campaignBosses(G.phase).filter(function(b){
      return b.wave>=G.wave;})[0]||campaignBosses(G.phase).slice(-1)[0];
    var bossWave=nextBoss?nextBoss.wave:phase.waves;
    var bossInField=G.enemies.some(function(e){return e.kind==="boss";});
    return {
      mini:G.enemies.some(function(e){return e.kind==="miniboss";})?"⭐ mini-chefe em campo!":"",
      boss:bossInField?"👑 em campo!":
        "👑 "+(nextBoss?nextBoss.name+" · ":"")+"onda "+bossWave+
        " · ~"+formatCountdown(secondsUntilWave(bossWave)),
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
/* Escrita no DOM só quando muda: textContent/innerHTML iguais
   ainda invalidam layout/paint no celular. */
function setTextDirty(el,txt){
  if(el&&el._lastText!==txt){el._lastText=txt;el.textContent=txt;}
}
function setHtmlDirty(el,html){
  if(el&&el._lastHtml!==html){el._lastHtml=html;el.innerHTML=html;}
}
function updateBossCountdown(){
  if(!G)return;
  var info=bossCountdownInfo();
  var mini=$("miniBossCountdown"), boss=$("bossCountdownText");
  setTextDirty(mini,info.mini);
  mini.classList.toggle("hidden",!info.mini);
  setTextDirty(boss,info.boss);
  boss.classList.toggle("hidden",!info.boss);
  mini.classList.toggle("boss-imminent",info.miniImminent);
  boss.classList.toggle("boss-imminent",info.bossImminent);
}
/* 2.36: updateHUD é chamado a cada abate/mana — coalescer para
   no máximo ~11x/s com trailing, em vez de dezenas de vezes/s
   no campo cheio (DOM/layout no celular fraco). */
var HUD_LAST_RUN=0,HUD_TIMER=0;
function updateHUD(){
  var now=performance.now();
  if(now-HUD_LAST_RUN>=90){
    HUD_LAST_RUN=now;updateHUDNow();return;
  }
  if(!HUD_TIMER)HUD_TIMER=setTimeout(function(){
    HUD_TIMER=0;HUD_LAST_RUN=performance.now();updateHUDNow();
  },95-(now-HUD_LAST_RUN));
}
function updateHUDNow(){
  if(!G)return;
  var phase=PHASES[G.phase], pvp=G.mode==="pvp",
      coop=G.mode==="coop";
  /* Corações sempre visíveis, em todos os modos (campanha incluída). */
  setHtmlDirty($("hudLivesPill"),"<b>"+("❤️".repeat(Math.max(0,G.lives))+
    "🖤".repeat(Math.max(0,G.maxLives-G.lives)))+"</b>");
  $("hudLivesPill").title="Corações restantes: "+Math.max(0,G.lives)+" de "+G.maxLives;
  setTextDirty($("hudMana"),formatNumber(Math.floor(G.mana)));
  setTextDirty($("hudWave"),pvp
    ?("⏱ "+formatCountdown(window.PVP?PVP.timeline:G.time))
    :coop
    ?(coopIsInfinite(COOP.matchFloor)
      ?"♾️ Infinito · Onda "+Math.max(1,G.wave)
      :"🏰 "+COOP.matchFloor+" · Onda "+Math.max(1,G.wave)+"/"+coopFloorDef(COOP.matchFloor).waves)
    :("🌊 "+G.wave+"/"+phase.waves));
  $("hudWave").title=pvp?"Relógio da partida (monstros ficam mais fortes pelo tempo, igual dos dois lados)":
    coop?"Andar e onda do cooperativo — mapa único, 3 corações da dupla e mana dividida":
    "Onda atual da fase";
  var cost=summonCost(), empties=emptyCells().length;
  var summonLocked=pvp&&G.time<(G.summonLockUntil||0);
  setHtmlDirty($("summonBtn"),summonLocked
    ?"🚫 Bloqueado "+Math.ceil(G.summonLockUntil-G.time)+"s"
    :"🎴 Invocar · 🧪 "+formatNumber(cost));
  $("summonBtn").disabled=G.over||summonLocked||G.mana<cost||empties===0;
  $("summonBtn").title=summonLocked
    ?"Alakazam bloqueou Invocar — derrote o chefe ou espere passar"
    :empties===0
    ?"Tabuleiro cheio — funda duas cartas iguais (mesma carta e forma) para liberar espaço"
    :"Invoca um Pokémon aleatório do deck (fusão 1 · círculo) por "+cost+" de mana";
  /* Banner em faixa própria: no Cooperativo fica sempre visível
     com onda atual e quantas ondas faltam até o chefe. */
  var banner=$("waveBanner");
  var bannerWasHidden=banner.classList.contains("hidden");
  if(coop&&!G.over){
    var cdef=coopFloorDef(COOP.matchFloor);
    if(G.waveActive){
      setTextDirty(banner,"🌊 Onda "+Math.max(1,G.wave)+
        (cdef.infinite?"":"/"+cdef.waves)+" · "+COOP.bossCountdownText());
    }else{
      var nextCoop=G.wave+1, secsCoop=Math.max(1,Math.ceil(G.nextWaveTimer));
      var bossNextCoop=cdef.infinite
        ?(nextCoop%5===0?"boss":null)
        :(cdef.bosses.filter(function(x){return x.wave===nextCoop;})[0]||{}).kind;
      setTextDirty(banner,(bossNextCoop==="boss"?"👑 Onda do chefão "
        :"🌊 Onda ")+
        nextCoop+(cdef.infinite?"":"/"+cdef.waves)+" em "+secsCoop+"s · "+
        COOP.bossCountdownText());
    }
    banner.classList.remove("hidden");
  }else if(pvp||G.over||G.waveActive||(G.mode==="campaign"&&G.wave>=phase.waves)){
    banner.classList.add("hidden");
  }else{
    var next=G.wave+1, secs=Math.max(1,Math.ceil(G.nextWaveTimer));
    var label=G.mode==="campaign"&&campaignBossAtWave(G.phase,next)
      ?(next===phase.waves?"👑 Onda do chefão":"👑 Onda do chefe"):"🌊 Onda";
    setTextDirty(banner,label+" "+next+" em "+secs+"s");
    banner.classList.remove("hidden");
  }
  /* Banner é faixa própria: ao aparecer/sumir, a arena muda de altura. */
  if(bannerWasHidden!==banner.classList.contains("hidden"))layoutBattleArena();
  updateBossCountdown();
  updateBattleCards();
}
/* ===== HP DO CHEFE EMBAIXO DO SPRITE (2.23) =====
   Correção do pedido de Jefferson (29/12/2026): o HP do chefe
   NÃO é a faixa central grande da 2.21 — é o número formatado
   embaixo do próprio chefe em campo (ex.: 6,8MI), acompanhando
   ele conforme anda. O desenho fica em js/render.js (vale para
   chefe e mini-chefe nos três modos e dos dois lados, pois
   jogador, oponente espelhado e parceiro usam o mesmo desenho);
   aqui fica só o formatador. A faixa central volta a ser só o
   placar enxuto de corações/onda/minuto (PvP/cooperativo). */
function formatHpShort(n){
  /* Mesmo formato do dano (2.24): inteiro abaixo do milhão
     (850.000), abreviado a partir dele (6,8MII, 2B). */
  return formatBigNumber(Math.max(0,Math.ceil(n||0)));
}
/* ===== FUNDIR / TROCAR SÓ ARRASTANDO =====
   Regra do tabuleiro: carta em campo NÃO se move livremente e
   fusão NÃO acontece por clique/toque.
   - Fusão normal SÓ entre cartas IGUAIS: mesma carta e mesmo
     nível de fusão/forma (círculo com círculo ... estrela com
     estrela), arrastando uma sobre a outra. O resultado é uma
     carta ALEATÓRIA do deck no nível seguinte, na casa do alvo
     (devolve mana), alvo válido em dourado ("SOLTE P/ FUNDIR").
     Carta diferente ou nível diferente não funde. Coroa (7) é o
     máximo. Exceções só por habilidade: Celebi e Abra (abaixo).
   - Exceção única: arrastar Abra/Kadabra/Alakazam (épica) para
     cima de outra carta DIFERENTE com o mesmo nível de fusão/forma
     troca as duas de lugar (alvo roxo "SOLTE P/ TROCAR"), por
     SWAP_MANA_COST de mana e recarga SWAP_COOLDOWN nesta unidade
     (talentos do Abra podem reduzir custo/recarga).
     Arrastar Abra para cima de outro Abra igual funde normalmente.
     Arrastar outra carta para cima do Abra funde normalmente.
   - Exceção dois: arrastar o Celebi (lendário de suporte) para
     cima de outra carta aliada COM O MESMO nível de fusão dele
     faz ESSA carta subir +1 nível de fusão, e o Celebi é consumido
     (alvo verde "SOLTE P/ SUBIR +1", +5 de mana como a fusão
     normal). Celebi sobre Celebi idem. Outra carta sobre o Celebi
     segue a fusão normal (só com outro Celebi igual). Alvo na
     coroa cancela.
   - Casa vazia, forma diferente, coroa (nível 7) ou soltar
     fora: cancela e a unidade volta ao lugar. Toque só seleciona
     (destaque visual, sem faixa de texto); nunca altera o
     tabuleiro.
   O arrasto é só visual/local: o tabuleiro só muda ao soltar,
   então PvP online/bot/campanha/cooperativo e o espelho do
   oponente recebem apenas o resultado (snapshot). */
var BoardDrag=null;
function canvasPoint(ev){
  var rect=canvas.getBoundingClientRect();
  var view=window.canvasViews&&canvasViews.arena;
  if(view&&view.cssScale){
    return {
      x:(ev.clientX-rect.left-view.cssOffsetX)/view.cssScale,
      y:(ev.clientY-rect.top-view.cssOffsetY)/view.cssScale
    };
  }
  return {
    x:(ev.clientX-rect.left)/rect.width*720,
    y:(ev.clientY-rect.top)/rect.height*ARENA_H
  };
}
function cellAtPoint(x,y){
  var c=Math.floor((x-BX)/CW), r=Math.floor((y-BY)/CH);
  return (c<0||c>=COLS||r<0||r>=ROWS)?null:{c:c,r:r};
}

function playerEngineerFusionPart(){
  if(!G.engineer)G.engineer=createEngineerState(META.deck);
  var ev=engineerFusionPart(G.engineer,G.board,
    talentBonuses(engineerSpeciesIdx()),G.time,Math.random,
    {zapdos:playerZapdosContext()});
  if(ev){
    var ctr=cellCenter(ev.target.c,ev.target.r);
    burst(ctr.x,ctr.y,"#f5c518",16);
    addFloat(ctr.x,ctr.y-84,ev.leveled?"🔩 Peça: fusão +1!":"🔩 Peça da fusão!",
      "#ffe94d",15);
    if(ev.shield)addFloat(ctr.x,ctr.y-104,"🛡️ Escudo!","#bdeaff",14);
  }
  return ev;
}
function mergeUnits(fromC,fromR,toC,toR){
  if(G.mode==="coop"&&window.COOP&&COOP.onlineGuest)
    return COOP.sendAction({kind:"merge",fromC:fromC,fromR:fromR,
      toC:toC,toR:toR});
  var sel=G.board[key(fromC,fromR)], clicked=G.board[key(toC,toR)];
  if(!sel||!clicked||sel===clicked)return false;
  /* Fusão normal entre cartas iguais; Mime Jr. funde com qualquer
     carta do mesmo nível — inclusive o Mew, mesmo com os dois
     juntos no deck (2.52). */
  if(!canMimicMerge(sel,clicked,META.deck))return false;
  var phoenixPlan=phoenixFusionPlan([sel,clicked]);
  var newSpecies=phoenixPlan.forceSpecies!==null
    ?phoenixPlan.forceSpecies:pick(META.deck);
  var newStage=sel.stage+1;
  var articunoSignFusion=(isBlizzardSpecies(sel.species)&&sel.iceSign)||
    (isBlizzardSpecies(clicked.species)&&clicked.iceSign);
  var mimeTrapFusion=!!(sel.mimeCopy||clicked.mimeCopy)&&
    talentBonuses(harlequinSpeciesIdx()).mimeTrap;
  var zapdosInvolved=isZapdosSpecies(sel.species)||
    isZapdosSpecies(clicked.species)||isZapdosSpecies(newSpecies);
  var hadBubble=G.time<(sel.heroBubbleUntil||0)||
    G.time<(clicked.heroBubbleUntil||0);
  if((isFurySpecies(sel.species)||isFurySpecies(clicked.species))&&G.moltres){
    var soulsGained=gainMoltresSouls(G.moltres,
      moltresMergeSouls(sel.stage,talentBonuses(furySpeciesIdx())));
    if(soulsGained>0){
      var sctr=cellCenter(toC,toR);
      addFloat(sctr.x,sctr.y-88,"👻 +"+soulsGained+" alma"+
        (soulsGained>1?"s":"")+" ("+G.moltres.souls+")","#ffb03c",15);
    }
  }
  delete G.board[key(sel.c,sel.r)];
  delete G.board[key(clicked.c,clicked.r)];
  placeUnit(toC,toR,newSpecies,newStage);
  if(!G.giratina)G.giratina=createGiratinaState(META.deck);
  if(!G.phoenix)G.phoenix=createPhoenixState(META.deck);
  var gMerge=giratinaOnFusion(G.giratina,G.board,
    talentBonuses(giratinaSpeciesIdx()),[sel,clicked],
    G.board[key(toC,toR)]);
  if(gMerge.amount){
    var gmctr=cellCenter(toC,toR);
    addFloat(gmctr.x,gmctr.y-88,"👻 +"+gMerge.amount+" marcas","#d8b4fe",15);
  }
  var pMerge=phoenixOnFusion(G.phoenix,
    talentBonuses(phoenixSpeciesIdx()),[sel,clicked],
    G.board[key(toC,toR)],phoenixPlan);
  if(pMerge.particles){
    var pmctr=cellCenter(toC,toR);
    addFloat(pmctr.x,pmctr.y-88,"🔥 +"+pMerge.particles+
      " partículas ("+G.phoenix.particles+")","#ffb03c",15);
  }
  if(pMerge.mana)gainMana(pMerge.mana);
  if(phoenixPlan.eggStage!==null){
    var egg=phoenixPlaceEgg(G.board,G.phoenix,fromC,fromR,
      phoenixPlan.eggStage,function(c,r,species,stage){
        placeUnit(c,r,species,stage);return G.board[key(c,r)];
      });
    if(egg){
      var ectr=cellCenter(fromC,fromR);
      burst(ectr.x,ectr.y,"#ffb03c",18);
      addFloat(ectr.x,ectr.y-58,"🥚 Ovo!","#ffd93c",15);
    }
  }
  if(G.mewtwo)mewtwoOnFusion(playerMewtwoSide(),[sel,clicked],
    G.board[key(toC,toR)]);
  var ctr=cellCenter(toC,toR);
  burst(ctr.x,ctr.y,"#ffc93c",26);
  burst(ctr.x,ctr.y,TYPES[SPECIES[newSpecies].type].color,20);
  var evolved=evoStageOf(newStage)>evoStageOf(sel.stage);
  addFloat(ctr.x,ctr.y-62,
    (evolved?"EVOLUIU! ":"")+"Fusão "+fusionLevel(newStage)+" · "+
    fusionShape(newStage).name+" ✨","#ffc93c",18);
  gainMana(mergeManaReward(baseSummonCost(),Math.max(
    talentBonuses(sel.species).mergeMana||0,
    talentBonuses(clicked.species).mergeMana||0),
    (G.hero.equip&&G.hero.equip.mergeMana)||0)); /* orbe */
  /* Bênção semanal Reembolso: fundir unidade da facção devolve
     50 × classe resultante (vale a maior das duas fundidas). */
  var blessCash=Math.max(blessingMergeMana(sel.species,newStage),
    blessingMergeMana(clicked.species,newStage));
  if(blessCash){gainMana(blessCash);
    addFloat(ctr.x,ctr.y-88,"💧 +"+blessCash+" mana","#7dd3fc",14);}
  if(mimeTrapFusion&&G.mime)addMimeTrap(G.mime,G.time,G.mode==="coop"?COOP_LEAK_DIST:pathLen);
  if(articunoSignFusion)triggerPlayerArticunoFusion(newStage);
  notifyPlayerZapdosFusion({c:toC,r:toR},G.board[key(toC,toR)],zapdosInvolved);
  playerEngineerFusionPart();
  if(G.heroFx)heroFxOnFusion(playerHeroSide(),{c:toC,r:toR},
    G.board[key(toC,toR)],hadBubble);
  xerneasOnFusion(playerXerneasSide(),[sel,clicked],
    G.board[key(toC,toR)],{});
  var genEv=genesectOnFusion(playerGenesectSide(),
    isGenesectSpecies(sel.species)||isGenesectSpecies(clicked.species)||
    isGenesectSpecies(newSpecies));
  if(genEv)addFloat(ctr.x,ctr.y-104,"🔑 "+genEv.keys,"#a5f3fc",15);
  if(genEv&&genEv.program&&genEv.upgraded&&
     typeof genesectUpgradeFx==="function")
    genesectUnits(G.board).forEach(function(gu){
      var gctr=cellCenter(gu.c,gu.r);
      genesectUpgradeFx(G.particles,gctr.x,gctr.y,{});
    });
  refOnFusion([sel,clicked],G.board[key(toC,toR)]);
  triggerDebuffFusionPlayer([sel.species,clicked.species,newSpecies],
    G.board[key(toC,toR)],[sel,clicked]);
  G.selected={c:toC,r:toR};
  sfx("merge",{stage:newStage});updateHUD();trackMission("merge",1);
  if(window.PVP)PVP.notifyLocalChange();
  if(window.COOP)COOP.notifyLocalChange();
  return true;
}
/* Bênção do Tempo: arrastar o Celebi sobre outra carta aliada do
   MESMO nível de fusão faz ELA subir +1 nível de fusão e consome
   o Celebi, liberando a casa dele. mana de volta como na fusão normal
   (talentos podem dar +2 níveis, mana extra ou não consumir). */
function blessMergeUnits(fromC,fromR,toC,toR){
  if(G.mode==="coop"&&window.COOP&&COOP.onlineGuest)
    return COOP.sendAction({kind:"bless",fromC:fromC,fromR:fromR,
      toC:toC,toR:toR});
  var blessTarget=G.board[key(toC,toR)];
  var blessSource=G.board[key(fromC,fromR)];
  var blessMimeTrap=!!((blessSource&&blessSource.mimeCopy)||
    (blessTarget&&blessTarget.mimeCopy))&&
    talentBonuses(harlequinSpeciesIdx()).mimeTrap;
  var articunoSignBless=!!(blessTarget&&isBlizzardSpecies(blessTarget.species)&&
    blessTarget.iceSign);
  var blessZapdosInvolved=!!(blessTarget&&isZapdosSpecies(blessTarget.species));
  var blessHadBubble=!!(blessTarget&&G.time<(blessTarget.heroBubbleUntil||0));
  if(!G.celebi)G.celebi=createCelebiState(META.deck);
  var ev=applyBlessMerge(G.board,key(fromC,fromR),key(toC,toR),
    talentBonuses(G.board[key(fromC,fromR)]?G.board[key(fromC,fromR)].species:-1),
    G.time,Math.random,G.celebi);
  if(!ev)return false;
  if(!G.giratina)G.giratina=createGiratinaState(META.deck);
  var gBless=giratinaOnBless(G.giratina,G.board,
    talentBonuses(giratinaSpeciesIdx()),ev.to);
  if(gBless.amount){
    var gbctr=cellCenter(toC,toR);
    addFloat(gbctr.x,gbctr.y-88,"👻 +"+gBless.amount+" marcas","#d8b4fe",15);
  }
  if(G.mewtwo){
    mewtwoOnStageUp(playerMewtwoSide(),ev.to);
    if(!ev.survived&&isMonkSpecies(ev.from.species))
      mewtwoTransferOrbs(playerMewtwoSide(),ev.from.powerOrbs||0,ev.to);
  }
  var ctr=cellCenter(toC,toR), fctr=cellCenter(fromC,fromR);
  burst(ctr.x,ctr.y,"#4cc96f",26);
  burst(ctr.x,ctr.y,"#f272b8",16);
  burst(fctr.x,fctr.y,"#7bf0a8",14);
  var evolved=evoStageOf(ev.toStage)>evoStageOf(ev.fromStage);
  addFloat(ctr.x,ctr.y-62,"⏰ Bênção! "+(ev.gain>1?"+2 níveis · ":"")+
    (evolved?"EVOLUIU! ":"")+"Fusão "+fusionLevel(ev.toStage)+" · "+
    fusionShape(ev.toStage).name,"#7bf0a8",18);
  if(ev.fairy)
    addFloat(fctr.x,fctr.y-62,ev.golden?"🧚 Fada dourada!":"🧚 Fada da floresta!","#fde68a",16);
  if(ev.rageStacks)
    addFloat(ctr.x,ctr.y-88,"🌿 Fúria +"+Math.round(celebiRageBonus(G.celebi)*100)+"%","#7bf0a8",15);
  for(var ci=0;ci<(ev.invokeCelebi||0);ci++){
    var free=emptyCells(); if(!free.length)break;
    var cell2=ci===0&&!G.board[key(fromC,fromR)]?[fromC,fromR]:free[0];
    placeUnit(cell2[0],cell2[1],blessSpeciesIdx(),0);
    var ictr=cellCenter(cell2[0],cell2[1]);
    burst(ictr.x,ictr.y,"#7bf0a8",16);
  }
  if(ev.fruit){
    var fruitTarget=applyCelebiFruit(G.enemies,
      G.mode==="coop"?"player":null,G.time);
    if(fruitTarget)addFloat(fruitTarget.x,fruitTarget.y-54,"🍎","#fda4af",20);
  }
  gainMana(ev.mana);
  if(blessMimeTrap&&G.mime)addMimeTrap(G.mime,G.time,G.mode==="coop"?COOP_LEAK_DIST:pathLen);
  if(articunoSignBless)triggerPlayerArticunoFusion(ev.toStage);
  notifyPlayerZapdosFusion({c:toC,r:toR},ev.to,blessZapdosInvolved);
  playerEngineerFusionPart();
  if(G.heroFx)heroFxOnFusion(playerHeroSide(),{c:toC,r:toR},ev.to,
    blessHadBubble);
  xerneasOnFusion(playerXerneasSide(),[ev.from],ev.to,{bless:true});
  genesectOnFusion(playerGenesectSide(),
    isGenesectSpecies(ev.from.species)||isGenesectSpecies(ev.to.species));
  G.selected={c:toC,r:toR};
  sfx("merge");updateHUD();trackMission("merge",1);
  if(window.PVP)PVP.notifyLocalChange();
  if(window.COOP)COOP.notifyLocalChange();
  return true;
}
function swapUnits(fromC,fromR,toC,toR){
  if(G.mode==="coop"&&window.COOP&&COOP.onlineGuest)
    return COOP.sendAction({kind:"swap",fromC:fromC,fromR:fromR,
      toC:toC,toR:toR});
  var sel=G.board[key(fromC,fromR)], target=G.board[key(toC,toR)];
  if(!sel||!target||sel===target)return false;
  if(sel.iceFrozen||target.iceFrozen)return false;
  if(!isSwapSpecies(sel.species)||target.species===sel.species)return false;
  if(target.stage!==sel.stage)return false;
  var tb=talentBonuses(sel.species);
  var swapCost=Math.round(SWAP_MANA_COST*(tb.swapCostMul||1));
  if(G.time<(sel.swapCdUntil||0)||G.mana<swapCost)return false;
  G.mana-=swapCost;
  delete G.board[key(fromC,fromR)];
  delete G.board[key(toC,toR)];
  sel.c=toC;sel.r=toR;sel.pop=0.7;sel.swapCdUntil=G.time+SWAP_COOLDOWN*(tb.swapCdMul||1);
  sel.sleepUntil=G.time+SWAP_SLEEP; sel.frozenUntil=0;
  target.c=fromC;target.r=fromR;target.pop=0.7;target.frozenUntil=0;
  G.board[key(toC,toR)]=sel;
  G.board[key(fromC,fromR)]=target;
  /* Mover pelo Abra encerra a cópia do Mr. Mime. */
  revertMimeCopy(sel);revertMimeCopy(target);
  var a=cellCenter(fromC,fromR), b=cellCenter(toC,toR);
  burst(a.x,a.y,"#a78bfa",20);burst(b.x,b.y,"#a78bfa",20);
  addFloat(b.x,b.y-62,"TROCOU! 🔮💤","#c4b5fd",19);
  G.selected={c:toC,r:toR};
  sfx("merge");updateHUD();
  if(window.PVP)PVP.notifyLocalChange();
  if(window.COOP)COOP.notifyLocalChange();
  return true;
}

function copyUnits(fromC,fromR,toC,toR){
  if(G.mode==="coop"&&window.COOP&&COOP.onlineGuest)
    return COOP.sendAction({kind:"copy",fromC:fromC,fromR:fromR,
      toC:toC,toR:toR});
  var sel=G.board[key(fromC,fromR)], target=G.board[key(toC,toR)];
  if(!sel||!target)return false;
  var tb=talentBonuses(sel.species);
  var ev=applyMimeCopy(G.board,key(fromC,fromR),key(toC,toR),{
    tb:tb,time:G.time,level:META.cards[sel.species].level,
    targetLevel:META.cards[target.species]?META.cards[target.species].level:7,
    targetCardLevel:battleCardLevel(target.species),
    articunoTb:talentBonuses(blizzardSpeciesIdx()),
    mewtwoTb:talentBonuses(monkSpeciesIdx()),
    xerneasTb:talentBonuses(summonerSpeciesIdx())});
  if(!ev)return false;
  if(!G.mime)G.mime=createMimeState(META.deck);
  var cardEv=gainMimeCard(G.mime,tb,baseSummonCost());
  if(cardEv.mana>0)gainMana(cardEv.mana);
  var ctr=cellCenter(fromC,fromR);
  burst(ctr.x,ctr.y,"#f272b8",24);burst(ctr.x,ctr.y,"#9b7ede",16);
  addFloat(ctr.x,ctr.y-62,"🃏 Copiou! Cartas "+G.mime.cards,"#f9a8d4",16);
  xerneasOnUnitAppeared(playerXerneasSide(),ev.unit,{force:true});
  if(tb.mimeHammer){
    var hammer=applyMimeHammer(G.enemies,function(e,amt,type){
      damageEnemy(e,amt,type);},G.time,Math.random,"player");
    if(hammer)addFloat(hammer.target.x,hammer.target.y-44,"🔨 Pancada!","#ffd93c",17);
  }
  G.selected={c:fromC,r:fromR};
  sfx("merge");updateHUD();trackMission("merge",1);
  if(window.PVP)PVP.notifyLocalChange();
  if(window.COOP)COOP.notifyLocalChange();
  return true;
}
function transformLacaioUnit(fromC,fromR){
  if(G.mode==="coop"&&window.COOP&&COOP.onlineGuest)
    return COOP.sendAction({kind:"lacaio",fromC:fromC,fromR:fromR});
  var unit=G.board[key(fromC,fromR)];
  if(!unit||!G.heroFx)return false;
  var lacaioEggStage=isRealPhoenixUnit(unit)&&!unit.phoenixEgg
    ?unit.stage:null;
  if(!heroFxTransformLacaio(playerHeroSide(),unit)){
    addFloat(G.hero.x,G.hero.y-96,"🐉 Lacaio em recarga!","#fda4af",15);
    return false;
  }
  delete G.board[key(fromC,fromR)];
  if(lacaioEggStage!==null){
    if(!G.phoenix)G.phoenix=createPhoenixState(META.deck);
    phoenixPlaceEgg(G.board,G.phoenix,fromC,fromR,lacaioEggStage,
      function(c,r,species,stage){
        placeUnit(c,r,species,stage);return G.board[key(c,r)];
      });
  }
  G.selected=null;
  burst(G.hero.x-58,G.hero.y,"#c9b8ff",20);
  sfx("merge");updateHUD();
  if(window.PVP)PVP.notifyLocalChange();
  if(window.COOP)COOP.notifyLocalChange();
  return true;
}
function ashRetireUnit(fromC,fromR){
  if(G.mode==="coop"&&window.COOP&&COOP.onlineGuest)
    return COOP.sendAction({kind:"ashRetire",fromC:fromC,fromR:fromR});
  var unit=G.board[key(fromC,fromR)];
  if(!unit||!G.heroFx)return false;
  var refund=heroFxAshRetire(playerHeroSide(),unit,baseSummonCost());
  delete G.board[key(fromC,fromR)];
  G.selected=null;burst(G.hero.x-58,G.hero.y,"#ffd93c",20);
  sfx("merge");updateHUD();
  if(window.PVP)PVP.notifyLocalChange();
  if(window.COOP)COOP.notifyLocalChange();
  return refund>=0;
}
function ashSwapUnit(fromC,fromR){
  if(G.mode==="coop"&&window.COOP&&COOP.onlineGuest)
    return COOP.sendAction({kind:"ashSwap",fromC:fromC,fromR:fromR});
  var unit=G.board[key(fromC,fromR)];
  if(!unit||!G.heroFx)return false;
  if(!heroFxAshSwap(playerHeroSide(),unit))return false;
  delete G.board[key(fromC,fromR)];
  G.selected=null;burst(G.hero.x-58,G.hero.y,"#ffd93c",20);
  sfx("merge");updateHUD();
  if(window.PVP)PVP.notifyLocalChange();
  if(window.COOP)COOP.notifyLocalChange();
  return true;
}
function dragHoverState(drag){
  if(!drag||!drag.active)return null;
  /* Dragonite: arrastar unidade até o retrato do herói vira lacaio. */
  var dragSource=G.board[key(drag.fromC,drag.fromR)];
  if(dragSource&&dragSource.iceFrozen)
    return {cell:null,kind:"invalid",label:"CONGELADO ❄️"};
  if(G.heroFx&&G.heroFx.heroId==="ash"&&
     Math.hypot(drag.x-G.hero.x,drag.y-G.hero.y)<76)
    return {cell:null,kind:"ashRetire",label:"SOLTE P/ RETIRAR 🔄"};
  if(G.heroFx&&G.heroFx.heroId==="dragonite"&&
     Math.hypot(drag.x-G.hero.x,drag.y-G.hero.y)<76){
    if(G.time<G.heroFx.lacaioNext)
      return {cell:null,kind:"invalid",
        label:"LACAIO EM "+Math.ceil(G.heroFx.lacaioNext-G.time)+"s"};
    return {cell:null,kind:"lacaio",label:"SOLTE P/ VIRAR LACAIO 🐉"};
  }
  var cell=cellAtPoint(drag.x,drag.y);
  if(!cell)return {cell:null,kind:"invalid",label:"NÃO FUNDE"};
  if(cell.c===drag.fromC&&cell.r===drag.fromR)return {cell:cell,kind:"origin"};
  var source=G.board[key(drag.fromC,drag.fromR)];
  var target=G.board[key(cell.c,cell.r)];
  /* Ímã de soltura: o dedo cobre a unidade alvo e é fácil soltar
     alguns pixels fora da casa dela (na casa vazia ao lado), o que
     fazia a ação "não acontecer". Se a casa sob o dedo está vazia,
     mira a unidade ocupada mais próxima do dedo (centro a até ~78px
     lógicos, sem contar a casa de origem); o destaque desenhado é
     sempre o da casa que vai receber a ação. */
  if(source&&!target){
    var best=null,bestDist=78;
    Object.keys(G.board).forEach(function(k){
      var u=G.board[k];
      if(!u||(u.c===drag.fromC&&u.r===drag.fromR))return;
      var ctr=cellCenter(u.c,u.r);
      var d=Math.hypot(drag.x-ctr.x,drag.y-ctr.y);
      if(d<bestDist){bestDist=d;best=u;}
    });
    if(best){cell={c:best.c,r:best.r};target=best;}
  }
  if(!source||!target)return {cell:cell,kind:"invalid",label:"NÃO MOVE"};
  if(source.iceFrozen||target.iceFrozen)
    return {cell:cell,kind:"invalid",label:"CONGELADO ❄️"};
  if((source.sleepUntil||0)>G.time)return {cell:cell,kind:"invalid",label:"DORMINDO 💤"};
  if((target.sleepUntil||0)>G.time)return {cell:cell,kind:"invalid",label:"DORMINDO 💤"};
  if(isBlessSpecies(source.species)){
    if(target.stage>=FUSION_MAX-1)
      return {cell:cell,kind:"invalid",label:"COROA · MÁX"};
    /* Bênção só no MESMO nível de fusão do Celebi (1.81). */
    if(target.stage!==source.stage)
      return {cell:cell,kind:"invalid",label:"CELEBI: SÓ MESMO NÍVEL"};
    return {cell:cell,kind:"bless",label:"SOLTE P/ SUBIR +1 ⏰"};
  }
  if(isHarlequinSpecies(source.species)&&!source.mimeCopy&&
     target.species!==source.species&&
     !(isMimicSpecies(target.species)&&target.stage===source.stage)){
    /* Transformar só em OUTRA carta. Mew sobre outro Mew cai na
       fusão normal abaixo; Mew sobre Mime Jr. do mesmo nível cai
       na Mímica abaixo (2.52) — antes esta ramificação
       interceptava esse par e a fusão nunca acontecia. */
    if(canMimeCopy(source,target,talentBonuses(source.species)))
      return {cell:cell,kind:"copy",label:"SOLTE P/ TRANSFORMAR 🃏"};
    return {cell:cell,kind:"invalid",label:"SÓ MESMO NÍVEL"};
  }
  if(target.species!==source.species&&
     (isMimicSpecies(source.species)||isMimicSpecies(target.species))){
    if(target.stage!==source.stage)
      return {cell:cell,kind:"invalid",label:"FORMAS DIFERENTES"};
    if(source.stage>=FUSION_MAX-1)
      return {cell:cell,kind:"invalid",label:"COROA · MÁX"};
    return {cell:cell,kind:"merge",label:"SOLTE P/ FUNDIR 🎭"};
  }
  if(isSwapSpecies(source.species)&&target.species!==source.species){
    if(target.stage!==source.stage)
      return {cell:cell,kind:"invalid",label:"FORMAS DIFERENTES"};
    if(G.time<(source.swapCdUntil||0))
      return {cell:cell,kind:"invalid",label:"RECARGA "+Math.ceil(source.swapCdUntil-G.time)+"s"};
    if(G.mana<Math.round(SWAP_MANA_COST*(talentBonuses(source.species).swapCostMul||1)))
      return {cell:cell,kind:"invalid",label:"SEM MANA P/ TROCAR"};
    return {cell:cell,kind:"swap",label:"SOLTE P/ TROCAR 🔮"};
  }
  /* Fusão normal: só a MESMA carta, no MESMO nível de fusão. */
  if(target.species!==source.species)
    return {cell:cell,kind:"invalid",label:"SÓ MESMA CARTA"};
  if(target.stage!==source.stage)
    return {cell:cell,kind:"invalid",label:"FORMAS DIFERENTES"};
  if(source.stage<FUSION_MAX-1)return {cell:cell,kind:"merge",label:"SOLTE P/ FUNDIR ✨"};
  return {cell:cell,kind:"invalid",label:"COROA · MÁX"};
}
canvas.addEventListener("pointerdown",function(ev){
  if(!G||G.over||G.paused)return;
  var pt=canvasPoint(ev), x=pt.x, y=pt.y;
  if(Math.hypot(x-G.hero.x,y-G.hero.y)<62){
    if(G.heroFx&&G.heroFx.heroId==="ash"&&G.selected&&
       G.board[key(G.selected.c,G.selected.r)]){
      ashSwapUnit(G.selected.c,G.selected.r);return;
    }
    useAbility();return;
  }
  var cell=cellAtPoint(x,y);
  if(!cell){G.selected=null;BoardDrag=null;return;}
  var clicked=G.board[key(cell.c,cell.r)];
  if(!clicked){
    /* Casa vazia: toque só limpa a seleção. Nunca move carta. */
    G.selected=null;
    BoardDrag=null;
    return;
  }
  /* Começa um possível arrasto; toque simples só seleciona. */
  BoardDrag={
    pointerId:ev.pointerId, fromC:cell.c, fromR:cell.r,
    startX:x, startY:y, x:x, y:y, active:false,
    wasSelected:!!(G.selected&&G.selected.c===cell.c&&G.selected.r===cell.r)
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
  if(!BoardDrag.active&&Math.hypot(pt.x-BoardDrag.startX,pt.y-BoardDrag.startY)>18){
    BoardDrag.active=true;sfx("drag");
  }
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
    /* Toque simples no Genesect com chave guardada: gasta a
       chave e instala peças nele (arrastar continua fundindo).
       Sem chave, só seleciona/desseleciona. */
    if(!cancelled&&isGenesectSpecies(source.species)&&
       ((G.genesect&&(G.genesect.keys||0)>0)||
        (G.mode==="coop"&&window.COOP&&COOP.onlineGuest))){
      G.selected={c:drag.fromC,r:drag.fromR};
      spendGenesectKeyOn(source);
      return;
    }
    G.selected=drag.wasSelected&&!cancelled?null:{c:drag.fromC,r:drag.fromR};
    return;
  }
  /* Soltou arrastando: funde, troca (só Abra) ou cancela e volta.
     A posição do pointerup nem sempre é confiável no aparelho
     (coordenada zerada/velha em alguns WebViews): se ela vier
     zerada ou longe demais do último pointermove, vale a última
     posição do arrasto, que é onde o destaque estava desenhado. */
  var pt=canvasPoint(ev);
  if(isFinite(pt.x)&&isFinite(pt.y)&&
     !(ev.clientX===0&&ev.clientY===0)&&
     Math.hypot(pt.x-drag.x,pt.y-drag.y)<=180){
    drag.x=pt.x; drag.y=pt.y;
  }
  var hover=dragHoverState(drag);
  var acted=true;
  if(hover&&hover.kind==="ashRetire"){
    acted=ashRetireUnit(drag.fromC,drag.fromR);
  }else if(hover&&hover.kind==="lacaio"){
    acted=transformLacaioUnit(drag.fromC,drag.fromR);
  }else if(hover&&hover.kind==="bless"){
    acted=blessMergeUnits(drag.fromC,drag.fromR,hover.cell.c,hover.cell.r);
  }else if(hover&&hover.kind==="merge"){
    acted=mergeUnits(drag.fromC,drag.fromR,hover.cell.c,hover.cell.r);
  }else if(hover&&hover.kind==="copy"){
    acted=copyUnits(drag.fromC,drag.fromR,hover.cell.c,hover.cell.r);
  }else if(hover&&hover.kind==="swap"){
    acted=swapUnits(drag.fromC,drag.fromR,hover.cell.c,hover.cell.r);
  }else{
    G.selected={c:drag.fromC,r:drag.fromR};
    if(hover&&hover.kind==="invalid"){
      var ctr=cellCenter(drag.fromC,drag.fromR);
      var msg=hover.label==="NÃO MOVE"?"Carta não se move — só funde arrastando!":
        hover.label==="SÓ MESMA CARTA"?"Só funde com a mesma carta!":
        hover.label==="FORMAS DIFERENTES"?"Mesma carta, mesma forma!":
        hover.label==="COROA · MÁX"?"Coroa é o nível 7, o máximo — não sobe mais!":
        hover.label==="MÍMICA FALHA"?"A Mímica precisa do mesmo nível!":
        hover.label==="SÓ MESMO NÍVEL"?"Mew usa Transformar só em unidade do mesmo nível!":
        hover.label==="CELEBI: SÓ MESMO NÍVEL"?"⏰ Celebi só sobe carta do mesmo nível de fusão dele!":
        hover.label.indexOf("RECARGA")===0?"Teletransporte em recarga!":
        hover.label.indexOf("SEM MANA")===0?"Faltam "+SWAP_MANA_COST+" de mana p/ trocar!":
        "Não fundiu — arraste p/ cima de outra!";
      addFloat(ctr.x,ctr.y-62,msg,"#fda4af",15);sfx("error");
    }else sfx("drop");
  }
  /* Alvo válido no destaque, mas a ação não executou (ex.: envio
     ao anfitrião do cooperativo falhou): avisa em vez de parecer
     que "nada aconteceu". */
  if(hover&&hover.kind!=="invalid"&&hover.kind!=="origin"&&
     hover.kind!=="lacaio"&&hover.kind!=="ashRetire"&&!acted){
    var fctr=cellCenter(drag.fromC,drag.fromR);
    addFloat(fctr.x,fctr.y-62,
      hover.kind==="copy"?"🃏 Cópia não foi — tente de novo!":
      "Não foi — tente de novo!","#fda4af",15);
    G.selected={c:drag.fromC,r:drag.fromR};
  }
}
canvas.addEventListener("pointerup",function(ev){endBoardDrag(ev,false);});
canvas.addEventListener("pointercancel",function(ev){endBoardDrag(ev,true);});

/* ================= LOOP E BOTÕES ================= */
var lastTs=0, frameCount=0;
var frameMsEma=16, qualityCheckAt=0;
/* Decisão da qualidade adaptativa (testável): começa nítida e só
   cai se o quadro médio realmente sofrer (>26ms ≈ abaixo de
   ~38fps; >38ms pula ao mínimo). Recupera um nível após 3s de
   folga (<18,5ms — antes exigia <11ms, impossível a 60Hz, então
   nunca voltava a ficar nítido). Retorna [nível, folgaDesde]. */
function qualityNextLevel(q,floor,ema,now,goodSince){
  if(ema>34&&q<2)return [2,0];
  if(ema>22&&q<2)return [q+1,0];
  if(ema<18.5&&q>floor){
    if(!goodSince)return [q,now];
    if(now-goodSince>3000)return [q-1,0];
    return [q,goodSince];
  }
  return [q,0];
}
var lastDrawAt=0,lastOppDrawAt=0,goodFramesSince=0;
/* 2.18: o loop de batalha não fica acordando 60x/s nos menus.
   Ele para quando a batalha está escondida e startBattle chama
   startBattleLoop() para religar. */
var battleLoopRunning=false;
/* 2.31 anti-travamento: orçamento de simulação por quadro e
   watchdog de erro. Antes, um quadro lento simulava até 0,25s
   em 8 passos — o quadro seguinte ficava ainda mais lento
   (espiral) e no celular mais fraco a partida congelava e não
   voltava. Agora o excesso de tempo é descartado (sem dívida),
   e um erro num passo não repete para sempre no mesmo ponto:
   limpa entidades quebradas, alivia a qualidade e segue. */
var frameErrorCount=0, frameErrorToastAt=0;
/* 2.35: o aviso "Recuperando a partida" aparecia toda hora no
   celular mais fraco — o watchdog só dispara em EXCEÇÃO, então
   havia um erro repetindo a cada quadro e a faxina antiga não
   removia o culpado (só monstros/projéteis/partículas). Agora:
   faxina profunda (tabuleiro, guardiões, armadilhas, seleção),
   quarentena progressiva do que quebra (efeitos -> espelho do
   oponente -> só o essencial) e aviso no máximo 1x por partida.
   A recuperação em si é silenciosa: qualidade aliviada não é
   notícia para o jogador. */
var frameErrorSig="", frameErrorStreak=0, frameSafeMode=0;
var frameQualityFloorMatch=0;
function sanitizeBattleState(){
  if(!G)return;
  function finite(v){return typeof v==="number"&&isFinite(v);}
  G.enemies=(G.enemies||[]).filter(function(e){
    return e&&!e.dead&&finite(e.hp)&&finite(e.dist)&&finite(e.x)&&finite(e.y);
  });
  G.enemies.forEach(function(e){
    e.dots=(e.dots||[]).filter(function(d){
      return d&&finite(d.dps)&&finite(d.until);});
    if(!finite(e.slowUntil))e.slowUntil=0;
    if(!finite(e.stunUntil))e.stunUntil=0;
    if(!finite(e.speed)||e.speed<0)e.speed=30;
  });
  G.projectiles=(G.projectiles||[]).filter(function(pr){
    return pr&&finite(pr.x)&&finite(pr.y)&&
      (pr.aegislashBall?(finite(pr.tx)&&finite(pr.ty)):
       (pr.target&&!pr.target.dead));
  }).slice(-220);
  G.particles=(G.particles||[]).filter(function(pa){
    return pa&&finite(pa.life)&&pa.life>0;}).slice(-84);
  G.floats=(G.floats||[]).filter(function(fl){
    return fl&&finite(fl.life)&&fl.life>0;}).slice(-24);
  if(G.spawnQueue&&G.spawnQueue.length>400)
    G.spawnQueue=G.spawnQueue.slice(-400);
  if(!finite(G.time))G.time=0;
  if(!finite(G.mana))G.mana=0;
  /* Faxina profunda (2.35): unidade inválida no tabuleiro era o
     erro que repetia a cada quadro sem nunca sair da lista. */
  if(G.board&&typeof SPECIES!=="undefined"){
    Object.keys(G.board).forEach(function(k){
      var u=G.board[k];
      if(!u||!SPECIES[u.species]||!finite(u.c)||!finite(u.r)||
         !finite(u.stage))delete G.board[k];
    });
  }
  if(G.selected&&G.board&&
     !G.board[G.selected.c+","+G.selected.r])G.selected=null;
  G.guardians=(G.guardians||[]).filter(function(g){
    return g&&finite(g.x)&&finite(g.y);}).slice(-12);
  if(G.mime&&G.mime.traps)G.mime.traps=G.mime.traps.filter(function(t){
    return t&&finite(t.x)&&finite(t.y);}).slice(-24);
  if(G.debuff){
    if(G.debuff.webs)G.debuff.webs=G.debuff.webs.filter(function(w){
      return w&&finite(w.x)&&finite(w.y);}).slice(-24);
    if(G.debuff.puddles)G.debuff.puddles=G.debuff.puddles.filter(function(w){
      return w&&finite(w.x)&&finite(w.y);}).slice(-24);
  }
  if(frameSafeMode>=1){G.particles=[];G.floats=[];}
}
function frameWatchdog(err,where){
  frameErrorCount++;
  var sig=where+"|"+(err&&err.message?err.message:String(err));
  if(sig===frameErrorSig)frameErrorStreak++;
  else{frameErrorSig=sig;frameErrorStreak=1;}
  /* Mesmo erro repetindo: quarentena progressiva em vez de
     tentar a mesma coisa a cada quadro. 1=sem partículas/textos,
     2=espelho do oponente enxuto e espaçado, 3=sem espelho. */
  if(frameErrorStreak>=3&&frameSafeMode<3){
    frameSafeMode++;
    frameErrorStreak=0;
    try{console.error("battle safe mode "+frameSafeMode+" ("+where+")",err);}catch(e){}
  }
  sanitizeBattleState();
  /* Piso de cadência da partida após erro repetido (2.37: sem
     tocar na qualidade visual — só espelho/HUD espaçam). */
  frameQualityFloorMatch=2;
  if(typeof fxSetQualityLevel==="function")fxSetQualityLevel(2);
  var now=Date.now();
  if(now-frameErrorToastAt>60000){
    try{console.error("battle frame recovered ("+where+")",err);}catch(e){}
  }
  /* Aviso no máximo 1x por partida, e só se o erro persistir
     (quarentena acionada) — alívio silencioso não avisa. */
  if(frameSafeMode>=1&&G&&!G._watchdogToasted&&
     typeof toast==="function"){
    G._watchdogToasted=true;
    frameErrorToastAt=now; toast("⚙️ Recuperando a partida…");
  }
}
function startBattleLoop(){
  if(battleLoopRunning)return;
  battleLoopRunning=true; lastTs=0;
  frameErrorSig="";frameErrorStreak=0;frameSafeMode=0;
  frameQualityFloorMatch=0;
  requestAnimationFrame(loop);
}
function loop(ts){
  /* Batalha escondida (menu/loja/etc.): para o loop de vez. */
  var screen=$("battleScreen");
  if(!G||(screen&&screen.classList.contains("hidden"))){
    battleLoopRunning=false; lastTs=ts; return;
  }
  requestAnimationFrame(loop);
  var rawDt=lastTs?(ts-lastTs)/1000:0.016;
  /* Tempo real com recuperação: antes dt era cortado em 0,05s.
     A 15fps a simulação andava a 0,75x e a 10fps a 0,5x — era
     lag virando câmera lenta. Agora o tempo decorrido (teto de
     0,25s para não espiralar após uma pausa longa) é simulado em
     passos de até 1/30s e só então desenhado uma vez. */
  var elapsed=Math.max(0,Math.min(0.12,rawDt||0.016));
  lastTs=ts;
  /* Qualidade adaptativa: começa nítida; só alivia se o FPS
     realmente sofrer e volta a subir com folga (qualityNextLevel).
     Efeitos reduzidos manuais aliviam por cima disso. */
  if(rawDt>0&&rawDt<0.25){
    frameMsEma=frameMsEma*0.65+rawDt*1000*0.35;
    if(ts>qualityCheckAt&&typeof fxSetQualityLevel==="function"){
      qualityCheckAt=ts+250;
      var q=fxQualityLevel();
      var floor=Math.max(frameQualityFloorMatch,
        (typeof FX_QUALITY_FLOOR!=="undefined")?FX_QUALITY_FLOOR:0);
      /* 2.37: campo cheio NÃO reduz qualidade visual; o nível
         adaptativo só espaça espelho/HUD se o quadro sofrer. */
      if(q<floor){fxSetQualityLevel(floor);q=floor;}
      var next=qualityNextLevel(q,floor,frameMsEma,ts,goodFramesSince);
      if(next[0]!==q)fxSetQualityLevel(next[0]);
      goodFramesSince=next[1];
    }
  }
  if(G.active&&!G.paused&&!G.over){
    var simLeft=elapsed*(G.speed||1), guard=0;
    var simStart=(typeof performance!=="undefined"&&performance.now)
      ?performance.now():Date.now();
    while(simLeft>0.0001&&guard++<12){
      var step=Math.min(1/30,simLeft);
      try{update(step);}catch(err){frameWatchdog(err,"update");break;}
      simLeft-=step;
      if(G.over)break;
      /* Orçamento: passou de ~11ms simulando, descarta o resto
         deste quadro em vez de acumular dívida (anti-espiral).
         No PvP/coop o relógio compartilhado anda pelo passo
         simulado; descartar só atrasa este aparelho um instante,
         sem congelar — e a sincronização realinha. */
      var simNow=(typeof performance!=="undefined"&&performance.now)
        ?performance.now():Date.now();
      if(simNow-simStart>11)break;
    }
    frameCount++;
    if(frameCount%((typeof fxQualityLevel==="function"&&
        fxQualityLevel()>=2)?30:15)===0){
      try{updateAbilityBtn();updateHUD();}
      catch(err){frameWatchdog(err,"hud");}
    }
  }
  var qNow=(typeof fxQualityLevel==="function")?fxQualityLevel():0;
  /* Sem teto artificial de desenho: segurar o campo a ~30fps no
     nível mínimo só aumentava a sensação de travamento. O alívio
     vem de DPR/partículas menores; o espelho do PvP continua
     espaçado, mas sem cair para 10fps. */
  try{draw();}catch(err){frameWatchdog(err,"draw");}
  lastDrawAt=ts;
  if(G.mode==="pvp"&&frameSafeMode<3){
    /* Espelho é o segundo tabuleiro inteiro: em celular fraco
       (qualidade mínima/quarentena) ele atualiza espaçado —
       o jogo do jogador nunca espera pelo espelho. */
    var oppEvery=frameSafeMode>=2?200:qNow>=2?100:qNow===1?50:33;
    if(!G.active||G.over||ts-lastOppDrawAt>=oppEvery){
      try{drawOpponentBoard();}catch(err){frameWatchdog(err,"opp");}
      lastOppDrawAt=ts;
    }
  } /* coop: mapa único */
}
startBattleLoop(); /* para sozinho se não houver batalha */

function backToMenu(tab){
  BoardDrag=null;
  if(G)G.active=false;
  if(window.PVP){PVP.cleanup();PVP.hideOppPanel();}
  if(window.COOP){COOP.cleanup();COOP.hidePanel();}
  document.body.classList.remove("battle-open");
  $("resultOverlay").classList.remove("show");
  if(window.PhaseModal)PhaseModal.close();
  $("battleScreen").classList.add("hidden");
  $("menuScreen").classList.remove("hidden");
  if(window.Music)Music.setMode("menu");
  showTab(tab||"home");
  window.scrollTo(0,0);
}
$("closeHelpBtn").addEventListener("click",function(){$("helpOverlay").classList.remove("show");});
$("summonBtn").addEventListener("click",summon);
$("abilityBtn").addEventListener("click",useAbility);
$("speedBtn").addEventListener("click",function(){
  if(!G||G.mode==="pvp"||G.mode==="coop")return;
  G.speed=G.speed>=3?1:G.speed+1;
  this.textContent=G.speed+"x";
});
$("pauseBtn").addEventListener("click",function(){
  if(!G||G.over||G.mode==="pvp"||G.mode==="coop")return;
  G.paused=!G.paused;
  this.textContent=G.paused?"▶":"⏸";
});
$("soundBtn").addEventListener("click",function(){
  if(window.Settings)Settings.set("sound",!soundOn);
  else{soundOn=!soundOn;this.textContent=soundOn?"🔊":"🔇";}
  if(soundOn)sfx("coin");
});
$("quitBtn").addEventListener("click",function(){
  /* No PvP, sair é desistir (na ranqueada, derrota e perda de
     troféus; na amistosa, só a derrota, sem troféus). */
  if(G&&G.mode==="pvp"&&!G.over){PVP.surrender();return;}
  if(G&&G.mode==="coop"&&!G.over){COOP.surrender();return;}
  backToMenu("home");
});
$("nextBtn").addEventListener("click",function(){
  $("resultOverlay").classList.remove("show");
  if(G&&G.mode==="coop"){
    var nextFloor=Math.min(100,COOP.matchFloor+1);
    backToMenu("home"); PhaseModal.openCoop(nextFloor); return;
  }
  startBattle(Math.min(PHASES.length-1,G.phase+1));
});
$("chestsBtn").addEventListener("click",function(){backToMenu("chests");});
$("retryBtn").addEventListener("click",function(){
  $("resultOverlay").classList.remove("show");
  if(G&&G.mode==="pvp"&&window.PVP&&PVP.friendly&&PVP.rematchFriend){
    /* Revanche amistosa: volta à preparação (escolher deck) e
       envia um novo desafio para o mesmo amigo. */
    var friend=PVP.rematchFriend;
    backToMenu("friends");
    if(window.Friends&&!Friends.isOnline(friend.user_id))
      toast("⚪ "+friend.display_name+" saiu — a revanche precisa "+
        "do amigo online.");
    else PhaseModal.openFriendly(friend,true);
  }
  else if(G&&G.mode==="pvp"&&G.eventLevel){backToMenu("event");}
  else if(G&&G.mode==="pvp"){backToMenu("home");PhaseModal.openPvp();}
  else if(G&&G.mode==="coop"){var f=COOP.matchFloor;backToMenu("home");PhaseModal.openCoop(f);}
  else startBattle(G.phase);
});
$("menuBtn").addEventListener("click",function(){backToMenu("home");});

var arenaResizeTimer=null;
window.addEventListener("resize",function(){
  if($("battleScreen").classList.contains("hidden"))return;
  clearTimeout(arenaResizeTimer);
  arenaResizeTimer=setTimeout(layoutBattleArena,150);
});
