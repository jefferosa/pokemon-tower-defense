/* Batalha: invocação, ondas, combate e habilidade do herói. */
/* ===== ECONOMIA DE MANA (2.17, pedido de Jefferson) =====
   Sem teto, no molde da referência adaptado à nossa densidade
   de monstros (bem maior que a dela, por isso o abate comum
   vale menos que os ~10×onda de lá):
   - mana inicial 100 para todos (jogador, bot e parceiro);
   - invocar custa 10, 20, 30, 40... (+10 por invocação, SEM
     teto — fundir/destruir não reseta nem desconta);
   - nível de mana da carta: 100/200/400/800 (total 1.500);
   - abate comum = 4 + progresso (minuto do PvP; onda/andar no
     cooperativo; onda/fase na campanha), rápido igual, tanque
     ×3, mini-chefe ×15, chefe ×60 — custo e renda inflam
     juntos e o freio é o tabuleiro 5×3, não um teto. */
var MANA_START=100;
function summonBaseCostFor(summons){
  return 10+10*Math.max(0,summons|0);
}
function manaCommonReward(progress){
  return 4+Math.max(0,Math.floor(progress||0));
}
function manaRewardForKind(kind,progress){
  var c=manaCommonReward(progress);
  return kind==="boss"?c*60:kind==="miniboss"?c*15:
    kind==="tank"?c*3:c;
}
function pvpManaProgress(timeline){
  return Math.floor(Math.max(0,timeline||0)/60);
}
function coopManaProgress(floor,wave){
  var infinite=floor>100;
  return Math.ceil(Math.max(1,wave||1)/3)+
    Math.ceil(Math.sqrt(Math.min(100,Math.max(1,floor||1)))/2)+
    (infinite?Math.floor((wave||0)/10):0);
}
function campaignManaProgress(phase,wave){
  return Math.ceil(Math.max(1,wave||1)/2)+Math.max(0,phase|0);
}
/* Progresso do jogador agora (para geradores que escalam). */
function playerManaProgress(){
  if(!G)return 0;
  if(G.mode==="pvp")
    return pvpManaProgress(window.PVP?PVP.timeline:G.time);
  if(G.mode==="coop"&&window.COOP)
    return coopManaProgress(COOP.matchFloor,G.wave||1);
  return campaignManaProgress(G.phase,G.wave||1);
}
/* Mana de fundir: base que acompanha o custo de invocar
   (5 + 5% dele), mais talento e orbe. */
function mergeManaReward(baseCost,talentMana,orbMana){
  return 5+Math.floor((baseCost||10)/20)+
    Math.round(talentMana||0)+Math.round(orbMana||0);
}
/* ================= BATALHA: INÍCIO ================= */
function startBattle(phaseIdx,mode){
  if(META.deck.length<5){
    toast("🎴 Deck incompleto: monte 5 na Coleção");
    showTab("collection"); return;
  }
  if(window.PhaseModal)PhaseModal.close();
  hideBossAnnounce();
  mode=(mode==="pvp"||mode==="coop")?mode:"campaign";
  var p=PHASES[phaseIdx], hero=heroById(META.heroId);
  ensureProgression();
  var equip=heroEquipmentBonuses(hero.id);
  G={
    mode:mode, phase:phaseIdx, themePhase:phaseIdx,
    active:true, over:false, paused:false, speed:1,
    auto:true, /* Campanha: toda onda começa sozinha */
    time:0, mana:MANA_START+(equip.startMana||0), lives:3, maxLives:3, /* 3 corações em todos os modos */
    wave:0, waveActive:false, nextWaveTimer:3, waveTotal:0, waveStartedAt:0,
    avgWaveDuration:18, completedWaveDurations:0,
    summons:0, board:{}, enemies:[], projectiles:[], particles:[], floats:[],
    spawnQueue:[], spawnTimer:0, selected:null, flash:0, shake:0,
    cardLevels:{}, kills:0, leaked:0, supportManaTimer:0, summonLockUntil:0, /* nível de mana de cada carta NESTA partida (1 a 5; Moltres fica fora) */
    moltres:null, guardians:[], /* Sacrifício Ígneo/almas e guardiões aliados temporários */
    articuno:null, /* Tempestade de Neve/Sinal/Rei do Gelo */
    mime:null, /* cartas de baralho/cópias/armadilhas do Mr. Mime */
    engineer:null, /* vínculo/peças do Magnemite Engenheiro */
    zapdos:null, /* cargas/carregado/Professor do Zapdos */
    celebi:null, /* fada/Fúria da Floresta do Celebi */
    zubat:null, /* mordida/empoderado/Lorde do Zubat épico */
    mewtwo:null, /* Incremento/Orbes/Equilíbrio do Mewtwo */
    giratina:null, /* total/marcas/Sombras do Giratina */
    phoenix:null, /* Ovos/Partículas do Charizard Fênix */
    totalDamage:0, minibossesKilled:0, bossesKilled:0, wavesSurvived:0, rewarded:false,
    accountCrit:accountCrit(), /* crítico da conta (2.19) */
    hero:{def:hero, level:META.heroes[hero.id].level, x:HERO_X, y:HERO_Y, cool:0,
      /* Herói não ataca constantemente: só a habilidade, com recarga.
         Começa parcialmente carregada para a primeira ativação. */
      abilityCd:Math.min(18,hero.cd*0.60), pop:0, equip:equip},
    heroBuffUntil:0, heroBuffDmg:0,
    heroFx:null /* habilidades investíveis do herói (js/hero-skills.js) */
  };
  G.heroFx=createHeroFx(hero,META.heroes[hero.id].level,
    META.heroes[hero.id].skills);
  META.deck.forEach(function(idx){G.cardLevels[idx]=1;});
  G.moltres=createMoltresState(META.deck);
  G.articuno=createArticunoState(META.deck);
  G.mime=createMimeState(META.deck);
  G.engineer=createEngineerState(META.deck);
  G.zapdos=createZapdosState(META.deck);
  G.celebi=createCelebiState(META.deck);
  G.zubat=createZubatState(META.deck);
  G.mewtwo=createMewtwoState(META.deck);
  G.xerneas=createXerneasState(META.deck);
  G.giratina=createGiratinaState(META.deck);
  G.phoenix=createPhoenixState(META.deck);
  G.debuff=createDebuffState(META.deck);
  G.genesect=createGenesectState(META.deck);
  placeUnit(1,1,pick(META.deck),0);
  placeUnit(3,1,pick(META.deck),0);
  Object.keys(G.board).forEach(function(k){
    xerneasOnUnitAppeared(playerXerneasSide(),G.board[k],{});
  });
  $("menuScreen").classList.add("hidden");
  $("battleScreen").classList.remove("hidden");
  $("resultOverlay").classList.remove("show");
  document.body.classList.add("battle-open");
  if(window.PVP&&mode!=="pvp"&&mode!=="coop")PVP.hideOppPanel();
  if(window.COOP&&mode!=="coop")COOP.hidePanel();
  if(mode!=="coop")$("battleScreen").classList.remove("coop-map");
  layoutBattleArena(); /* arena enche a tela, sem distorcer */
  G.hero.x=HERO_X; G.hero.y=HERO_Y;
  $("quitBtn").textContent=mode==="campaign"?"←":"🏳️";
  $("quitBtn").title=mode==="pvp"?"Desistir da partida (derrota)":
    mode==="coop"?"Encerrar a defesa (derrota da dupla)":"Voltar ao início";
  $("quitBtn").setAttribute("aria-label",$("quitBtn").title);
  /* PvP é em tempo real: sem pausa nem velocidade (justo p/ os dois). */
  $("speedBtn").disabled=mode==="pvp"||mode==="coop";
  $("pauseBtn").disabled=mode==="pvp"||mode==="coop";
  $("speedBtn").textContent="1x";
  $("pauseBtn").textContent="⏸";
  var heroDisp=heroDisplay(hero);
  $("heroOrbImg").src=imgSrc(heroDisp.dex); $("heroOrbImg").alt=heroDisp.name;
  buildBattleCards();
  updateHUD(); updateAbilityBtn();
  if(window.startBattleLoop)startBattleLoop();
  if(window.Music)Music.setMode("battle");
  window.scrollTo(0,0);
}
function key(c,r){return c+","+r;}
function placeUnit(c,r,speciesIdx,stage){
  /* Validação na origem: unidade inválida nunca entra no campo
     (era o tipo de dado que quebrava a cada quadro depois). */
  if(!G||!SPECIES[speciesIdx])return null;
  c=Math.min(4,Math.max(0,c|0));r=Math.min(2,Math.max(0,r|0));
  stage=Math.min(6,Math.max(0,stage|0));
  var u={c:c,r:r,species:speciesIdx,stage:stage,cool:rand(0,.3),pop:1};
  initArticunoUnit(u,talentBonuses(speciesIdx),G?G.time:0);
  initZapdosUnit(u,talentBonuses(speciesIdx));
  initCelebiUnit(u,G?G.board:{},talentBonuses(speciesIdx));
  initZubatUnit(u,G?G.time:0,META.cards[speciesIdx]?META.cards[speciesIdx].level:1);
  initMewtwoUnit(u,talentBonuses(speciesIdx));
  initXerneasUnit(u,talentBonuses(summonerSpeciesIdx()));
  initGiratinaUnit(u);initPhoenixUnit(u);initAegislashUnit(u,Math.random,null,talentBonuses(speciesIdx));initGenesectUnit(u);
  G.board[key(c,r)]=u;
  if(G.heroFx)heroFxOnSummonUnit(playerHeroSide(),u);
  return u;
}
function emptyCells(){
  var out=[];
  for(var c=0;c<COLS;c++)for(var r=0;r<ROWS;r++)if(!G.board[key(c,r)])out.push([c,r]);
  return out;
}
function baseSummonCost(){return summonBaseCostFor(G.summons);}
function summonCost(){
  var cost=xerneasSummonCost(baseSummonCost(),G?G.xerneas:null);
  var disc=(G&&G.hero&&G.hero.equip&&G.hero.equip.summonDiscount)||0;
  return Math.max(1,Math.round(cost*(1-disc)));
}
function summon(){
  if(!G||G.over)return;
  if(G.mode==="coop"&&window.COOP&&COOP.onlineGuest){
    COOP.sendAction({kind:"summon"});return;
  }
  if(G.mode==="pvp"&&G.time<(G.summonLockUntil||0)){
    toast("🚫 Bloqueado "+Math.ceil(G.summonLockUntil-G.time)+"s");sfx("error");
    return;
  }
  var empties=emptyCells(), cost=summonCost();
  if(!empties.length){toast("Tabuleiro cheio! Funda cartas iguais.");sfx("error");return;}
  if(G.mana<cost){toast("🧪 Mana insuficiente");sfx("error");return;}
  G.mana-=cost; G.summons++;
  xerneasConsumeSummonCost(G.xerneas);
  var cell=pick(empties), sp=pick(META.deck);
  placeUnit(cell[0],cell[1],sp,0);
  xerneasOnUnitAppeared(playerXerneasSide(),G.board[key(cell[0],cell[1])],{});
  if(G.heroFx){
    heroFxManaSpent(playerHeroSide(),cost);
    heroFxOnSummon(playerHeroSide(),cost);
  }
  var blessMana=blessingSummonMana(sp);
  if(blessMana)gainMana(blessMana);
  var ctr=cellCenter(cell[0],cell[1]);
  burst(ctr.x,ctr.y,TYPES[SPECIES[sp].type].color,14);
  sfx("summon"); updateHUD(); trackMission("summon",1);
  if(window.PVP)PVP.notifyLocalChange();
  if(window.COOP)COOP.notifyLocalChange();
}
/* ===== NÍVEL DE MANA DA CARTA NA PARTIDA (máx. 5) =====
   Começa no nível 1 a cada batalha e sobe até o nível 5 pagando
   mana (100/200/400/800), tocando na carta embaixo da arena. Cada
   nível dá +38% de dano e +12% de velocidade de ataque (no nível 5:
   dano ×3,63 e velocidade ×1,57) e raio maior nas cartas de curto
   alcance — vale para as unidades em campo e as próximas
   invocações. É separado do nível de coleção (cópias, permanente,
   até 15) e do nível de fusão da unidade em campo (1 a 7). */
var BATTLE_CARD_MAX=5;
function battleCardLevel(speciesIdx){
  /* Moltres não tem nível de mana: sempre 1, sem bônus, mesmo se um
     chefe/snapshot antigo tentar mexer no nível dele. */
  if(isFurySpecies(speciesIdx)||isMonkSpecies(speciesIdx)||
     isSummonerSpecies(speciesIdx)||isGenesectSpecies(speciesIdx))return 1;
  return (G&&G.cardLevels[speciesIdx])||1;
}
function deckHeroCdMul(deck,levels){
  var best=0;
  (deck||[]).forEach(function(idx){
    var level=levels?(levels[idx]||1):7;
    best=Math.max(best,speciesHeroCd(idx,level));
  });
  return 1-Math.min(10,best)/100;
}
function battleCardCost(level){return [0,100,200,400,800][level]||0;}
function battleCardDmgMul(level){return Math.pow(1.38,level-1);}
function battleCardRateMul(level){return Math.pow(1.12,level-1);}
/* Cartas sem nível de mana (Moltres, Mewtwo e Xerneas):
   tocar na foto delas no dock ativa a habilidade, em vez de
   subir nível. Recarga/estado aparecem sobre a própria foto. */
function hasNoManaLevel(idx){
  return isFurySpecies(idx)||isMonkSpecies(idx)||isSummonerSpecies(idx)||isGenesectSpecies(idx);
}
function activateDockAbility(idx){
  if(isFurySpecies(idx))return useSacrifice();
  if(isMonkSpecies(idx))return useMewtwoIncrement();
  if(isSummonerSpecies(idx))return useXerneasSubstitution();
  if(isGenesectSpecies(idx))return useGenesectDock();
  return false;
}
function xerneasDockStatus(){
  var idx=summonerSpeciesIdx();
  var cdTotal=idx>=0?xerneasStats(META.cards[idx].level).substitutionCd:34;
  var cdLeft=G&&G.xerneas?Math.max(0,(G.xerneas.cdUntil||0)-G.time):0;
  var target=null;
  if(G&&G.xerneas&&cdLeft<=0)
    target=xerneasSubstitutionTarget(playerXerneasSide());
  return {cdLeft:cdLeft,cdTotal:cdTotal,buffLeft:0,
    spirits:G&&G.xerneas?(G.xerneas.spirits||0):0,
    uses:G&&G.xerneas?(G.xerneas.substitutionUses||0):0,
    hasTarget:!!target,
    ready:!!(G&&!G.over&&cdLeft<=0&&target)};
}
function playerXerneasSide(){
  var idx=summonerSpeciesIdx();
  if(!G.xerneas)G.xerneas=createXerneasState(META.deck);
  return {state:G.xerneas,board:G.board,deck:META.deck.slice(),
    tb:idx>=0?talentBonuses(idx):emptyTalentBonuses(),
    tbFor:function(species){return talentBonuses(species);},
    levelOf:function(species){
      return META.cards[species]?META.cards[species].level:7;},
    time:function(){return G.time;},
    mode:G.mode,
    placeUnit:function(c,r,species,stage){
      placeUnit(c,r,species,stage);return G.board[key(c,r)];},
    float:function(unit,txt,color){
      if(!unit)return;
      var ctr=cellCenter(unit.c,unit.r);
      addFloat(ctr.x,ctr.y-58,txt,color||"#7ee787",15);},
    burst:function(unit,color){
      if(!unit)return;
      var ctr=cellCenter(unit.c,unit.r);
      burst(ctr.x,ctr.y,color||"#4cc96f",16);},
    sendCross:function(event){
      if(window.PVP&&PVP.sendXerneasEffect)PVP.sendXerneasEffect(event);},
    damageFlames:function(count,dmg){
      var alive=G.enemies.filter(function(e){
        return e&&!e.dead&&e.hp>0&&
          (G.mode!=="coop"||coopCanTarget("player",e));})
        .sort(function(a,b){return b.dist-a.dist;});
      for(var i=0;i<count&&alive.length;i++){
        var e=alive[i%alive.length];
        damageEnemy(e,dmg,"fairy",null);
        addFloat(e.x,e.y-34,"🔥 Ira","#ffb84d",14);
      }
    },
    slowMonsters:function(dur){
      G.enemies.forEach(function(e){
        if(e&&!e.dead&&e.hp>0&&
           (G.mode!=="coop"||coopCanTarget("player",e)))
          applySlow(e,0.65,dur,G.time);
      });
    }};
}
function useXerneasSubstitution(){
  if(!G||G.over||G.paused||!G.xerneas||!G.xerneas.inDeck)return false;
  if(G.mode==="coop"&&window.COOP&&COOP.onlineGuest){
    var cdLeft=Math.max(0,(G.xerneas.cdUntil||0)-G.time);
    if(cdLeft>0){
      toast("🦌 Substituição em recarga: "+Math.ceil(cdLeft)+"s");
      updateBattleCards();return false;
    }
    COOP.sendAction({kind:"substitution"});return true;
  }
  var ev=xerneasUseSubstitution(playerXerneasSide());
  if(!ev.ok){
    if(ev.reason==="cd")
      toast("🦌 Substituição em recarga: "+Math.ceil(ev.cdLeft)+"s");
    else
      toast(talentBonuses(summonerSpeciesIdx()).xerneasImproved
        ?"🦌 Nenhum Xerneas em campo para substituir"
        :"🦌 Nenhuma carta em campo para substituir");
    updateBattleCards();return false;
  }
  sfx("ability");updateHUD();updateBattleCards();
  if(window.PVP)PVP.notifyLocalChange();
  if(window.COOP)COOP.notifyLocalChange();
  return true;
}
function moltresDockStatus(){
  var idx=furySpeciesIdx(), tb=idx>=0?talentBonuses(idx):emptyTalentBonuses();
  var cdTotal=moltresSacrificeCd(tb);
  var cdLeft=G&&G.moltres?Math.max(0,(G.moltres.cdUntil||0)-G.time):0;
  var corners=G?moltresCornerUnits(G.board).length:0;
  return {cdLeft:cdLeft,cdTotal:cdTotal,corners:corners,
    souls:G&&G.moltres?(G.moltres.souls||0):0,
    threshold:moltresSoulsThreshold(tb),
    ready:!!(G&&!G.over&&cdLeft<=0)};
}
function buildBattleCards(){
  var dm=$("deckMini"); dm.innerHTML="";
  META.deck.forEach(function(idx){
    var sp=SPECIES[idx], disp=speciesDisplay(idx);
    var b=document.createElement("button");
    b.type="button";
    b.className="dm r-"+sp.rarity;
    b.id="battleCard-"+idx;
    var noMana=hasNoManaLevel(idx);
    var counterKind=isFurySpecies(idx)?"moltres":
      isGiratinaSpecies(idx)?"giratina":
      isGenesectSpecies(idx)?"genesect":null;
    b.innerHTML='<span class="dm-level">'+(noMana?"":"L.1")+'</span>'+
      '<img src="'+imgSrc(disp.dex,disp.chibiKey)+'" alt="">'+
      (counterKind?'<span class="dm-counter dm-counter-'+counterKind+
        '" aria-hidden="true">0</span>':"")+
      (noMana?'<span class="dm-ability-seal" aria-hidden="true">'+
        (isSummonerSpecies(idx)?"🦌":isMonkSpecies(idx)?"🧘":isGenesectSpecies(idx)?"🔑":"🔥")+'</span>'
        :'<span class="dm-up" aria-hidden="true">⬆</span>')+
      '<span class="dm-cost">'+(noMana?"":"🧪 "+battleCardCost(1))+'</span>';
    b.addEventListener("click",function(){upgradeBattleCard(idx);});
    b._imgEl=b.querySelector("img");
    b._levelEl=b.querySelector(".dm-level");
    b._costEl=b.querySelector(".dm-cost");
    b._counterEl=b.querySelector(".dm-counter");
    dm.appendChild(b);
  });
  updateBattleCards();
}
/* Contadores do dock (2.11): só o número pequeno sobre a foto
   da carta embaixo — almas do Moltres e total de fusão do
   Giratina, sem texto. Cor muda nos marcos (20/35 do Giratina;
   limiar da forma demoníaca do Moltres). */
function dockCounterState(idx){
  if(isFurySpecies(idx)){
    var souls=G&&G.moltres?(G.moltres.souls||0):0;
    var threshold=moltresSoulsThreshold(talentBonuses(idx));
    return {value:souls,hot:souls>=threshold,mid:false,
      label:souls+" almas"};
  }
  if(isGenesectSpecies(idx)){
    var keys=G&&G.genesect?(G.genesect.keys||0):0;
    return {value:keys,hot:keys>=3,mid:keys>0&&keys<3,
      label:keys+" chaves"};
  }
  if(isGiratinaSpecies(idx)){
    var total=giratinaTotal(G?G.board:{});
    return {value:total,hot:total>=35,mid:total>=20&&total<35,
      label:"total de fusão "+total};
  }
  return null;
}
function setAttrDirty(el,name,val){
  if(el&&el._attrCache!==val){el._attrCache=val;el.setAttribute(name,val);}
}
function updateBattleCards(){
  if(!G)return;
  META.deck.forEach(function(idx){
    var b=$("battleCard-"+idx); if(!b)return;
    var sp=SPECIES[idx], level=battleCardLevel(idx), maxed=level>=BATTLE_CARD_MAX;
    var noMana=hasNoManaLevel(idx);
    var cost=maxed||noMana?0:battleCardCost(level);
    if(b._levelEl)setTextDirty(b._levelEl,noMana?"":"L."+level);
    var counter=dockCounterState(idx);
    if(b._counterEl&&counter){
      setTextDirty(b._counterEl,String(counter.value));
      b._counterEl.classList.toggle("counter-hot",counter.hot);
      b._counterEl.classList.toggle("counter-mid",counter.mid);
    }
    b.classList.toggle("maxed",maxed&&!noMana);
    b.classList.toggle("no-mana-level",noMana);
    b.classList.toggle("can-up",!noMana&&!maxed&&!G.over&&G.mana>=cost);
    if(noMana){
      /* Estado da habilidade sobre a foto, sem texto: só selo,
         varredura de recarga e brilho quando pronta. */
      var isMonk=isMonkSpecies(idx);
      var isSummoner=isSummonerSpecies(idx);
      var st=isSummoner?xerneasDockStatus():
        isMonk?mewtwoDockStatus():
        isGenesectSpecies(idx)?genesectDockStatus():moltresDockStatus();
      if(b._costEl)setTextDirty(b._costEl,"");
      var cdPct=(st.cdTotal>0?Math.round(st.cdLeft/st.cdTotal*100):0)+"%";
      if(b._cdPct!==cdPct){b._cdPct=cdPct;
        b.style.setProperty("--ability-cd",cdPct);}
      b.classList.toggle("ability-ready",st.ready);
      b.classList.remove("ability-empty");
      b.classList.toggle("ability-cooldown",st.cdLeft>0);
      var estado=st.buffLeft>0?"ativo por "+Math.ceil(st.buffLeft)+"s"
        :st.cdLeft>0?"em recarga por "+Math.ceil(st.cdLeft)+"s"
        :"pronta";
      if(isFurySpecies(idx)&&b._imgEl){
        var tbM=talentBonuses(idx);
        var supremeM=!!tbM.moltresPulse;
        var bonusOptsM={};
        Object.assign(bonusOptsM,moltresBoardOpts(G.moltres,tbM,G.time));
        var bonusesM=computeBoardBonuses(G.board,G.hero?G.hero.def:null,bonusOptsM);
        var anyFury=false,anySuperior=false;
        Object.keys(G.board||{}).forEach(function(k){
          var mu=G.board[k];
          if(mu&&isFurySpecies(mu.species)){
            if(bonusesM[k]&&bonusesM[k].superior)anySuperior=true;
            else if(bonusesM[k]&&bonusesM[k].fury)anyFury=true;
          }});
        var formKeyM=moltresFormChibiKey(supremeM,anyFury,anySuperior)||
          speciesDisplay(idx).chibiKey||"146";
        if(b._formKey!==formKeyM){b._formKey=formKeyM;
          b._imgEl.src=imgSrc(146,formKeyM);}
      }
      if(isGenesectSpecies(idx)&&b._imgEl){
        var maxParts=0;
        Object.keys(G.board||{}).forEach(function(k){
          var gu=G.board[k];
          if(gu&&isGenesectSpecies(gu.species))
            maxParts=Math.max(maxParts,gu.genesectParts||0);});
        var formKey=genesectForm(maxParts).chibiKey;
        if(b._formKey!==formKey){b._formKey=formKey;
          b._imgEl.src=imgSrc(649,formKey);}
      }
      var abilityName=isSummoner?"a Substituição":
        isMonk?"o Incremento de Mana":
        isGenesectSpecies(idx)?"a chave do Genesect":"o Sacrifício Ígneo";
      setAttrDirty(b,"aria-label",speciesDisplay(idx).name+
        " — toque na foto para ativar "+abilityName+" ("+estado+")"+
        (counter?". "+counter.label+".":"."));
      var titleNoMana=speciesDisplay(idx).name+" · "+
        (isSummoner?"Substituição":isMonk?"Incremento de Mana":
          isGenesectSpecies(idx)?"Chave":"Sacrifício Ígneo")+" ("+estado+")";
      if(b._titleCache!==titleNoMana){b._titleCache=titleNoMana;
        b.title=titleNoMana;}
      return;
    }
    if(b._costEl)setTextDirty(b._costEl,maxed?"Nv. 5 MÁX":"🧪 "+cost);
    setAttrDirty(b,"aria-label",
      speciesDisplay(idx).name+" ("+targetingText(sp)+") — carta nível "+level+" de "+BATTLE_CARD_MAX+
      (counter?", "+counter.label:"")+
      (maxed?". Nível máximo na partida.":
       ". Toque para subir ao nível "+(level+1)+" por "+cost+" de mana: +38% de dano e +12% de velocidade de ataque."));
    var titleCard=speciesDisplay(idx).name+" · "+targetingText(sp)+" · L."+level+(maxed?" (Nv. 5 MÁX)":" · ⬆ 🧪"+cost+" → +38% dano, +12% velocidade");
    if(b._titleCache!==titleCard){b._titleCache=titleCard;b.title=titleCard;}
  });
}
function upgradeBattleCard(idx){
  if(!G||G.over||G.paused)return;
  /* Sem nível de mana: tocar na foto ativa a habilidade. */
  if(hasNoManaLevel(idx)){activateDockAbility(idx);return;}
  if(G.mode==="coop"&&window.COOP&&COOP.onlineGuest){
    COOP.sendAction({kind:"upgrade",idx:idx});return;
  }
  if(G.mode==="pvp"&&G.time<(G.summonLockUntil||0)){
    toast("🚫 Bloqueado "+Math.ceil(G.summonLockUntil-G.time)+"s");sfx("error");
    return;
  }
  var level=battleCardLevel(idx);
  if(level>=BATTLE_CARD_MAX){toast("⭐ "+speciesDisplay(idx).name+" já está Nv. 5");sfx("error");return;}
  var cost=battleCardCost(level);
  if(G.mana<cost){toast("🧪 Faltam "+cost+" de mana");sfx("error");return;}
  G.mana-=cost;
  if(G.heroFx)heroFxManaSpent(playerHeroSide(),cost);
  G.cardLevels[idx]=level+1;
  if(isPhoenixSpecies(idx)){
    if(!G.phoenix)G.phoenix=createPhoenixState(META.deck);
    var eggEv=phoenixOnManaUpgrade(G.phoenix,G.board,
      talentBonuses(idx),function(c,r,species,stage){
        placeUnit(c,r,species,stage);return G.board[key(c,r)];
      });
    eggEv.eggs.forEach(function(egg){
      var ectr=cellCenter(egg.c,egg.r);
      burst(ectr.x,ectr.y,"#ffb03c",16);
      addFloat(ectr.x,ectr.y-58,"🥚 Ovo!","#ffd93c",15);
    });
  }
  var b=$("battleCard-"+idx);
  if(b){b.classList.remove("pop");void b.offsetWidth;b.classList.add("pop");}
  Object.keys(G.board).forEach(function(k){
    var u=G.board[k];
    if(u.species===idx){
      u.pop=Math.max(u.pop,0.7);
      var ctr=cellCenter(u.c,u.r);
      burst(ctr.x,ctr.y,TYPES[speciesDisplay(idx).type].color,10);
      addFloat(ctr.x,ctr.y-56,"⬆ L."+(level+1),"#ffc93c",16);
    }
  });
  sfx("manaUp");
  updateHUD();
  if(window.PVP)PVP.notifyLocalChange();
  if(window.COOP)COOP.notifyLocalChange();
}

/* ================= ONDAS ================= */
function startWave(){
  if(!G||G.over||G.waveActive)return;
  /* PvP não tem onda por lado: as levas vêm do agendador único
     da partida (js/pvp.js), iguais dos dois lados. */
  if(G.mode==="pvp")return;
  var p=PHASES[G.phase];
  if(G.wave>=p.waves)return;
  G.wave++; G.waveActive=true; G.spawnTimer=0;
  var bossEntry=campaignBossAtWave(G.phase,G.wave);
  var isBossWave = !!bossEntry; /* 2.28: pode ter mais de um chefe */
  /* 2.25: fases novas trazem countMul/speedMul/miniCount/bossMul;
     fases antigas usam 1 (comportamento idêntico ao de antes). */
  /* 2.28: fases longas (até 30 ondas) espalham a MESMA subida de
     dificuldade por mais ondas: a "onda efetiva" mapeia o
     progresso da fase para a curva antiga (teto ~18), então a
     última onda continua no mesmo patamar de HP/quantidade de
     antes e a fase só fica mais longa, não impossível. A
     quantidade por onda encolhe nas fases longas para a duração
     total não explodir. */
  var effWave=1+(G.wave-1)*Math.min(1,17/Math.max(1,p.waves-1));
  var countScale=Math.min(1,16/p.waves);
  var count = Math.max(6,Math.round((isBossWave ? 6+effWave : 7+effWave*2)*
    (p.countMul||1)*countScale));
  /* HP do comum por onda em degraus (2.20): suave nas ondas
     1–2, acelera da 3 e mais da 6, vezes o multiplicador da
     fase — sem o crescimento linear antigo. */
  var baseHp = 760*hpCurveMul(Math.max(0,effWave-1),
    [[2,1.12],[5,1.22],[Infinity,1.30]]) * p.hpMul;
  G.spawnQueue=[];
  for(var i=0;i<count;i++){
    var roll=Math.random(), kind="normal";
    if(G.wave>=3 && roll<0.22) kind="fast";
    else if(G.wave>=4 && roll>0.82) kind="tank";
    var type=pick(p.types);
    var spec=makeEnemySpec(type,pick(ENEMIES[type]),kind,baseHp);
    spec.speed*=p.speedMul||1;
    G.spawnQueue.push(spec);
  }
  /* Mini-chefe nas ondas normais (2.03), junto dos monstros:
     bem mais HP que o comum, habilidade própria, não é o chefe
     da fase. Um por onda a partir da onda 4; fases novas (2.25)
     sobem para 2–3 nas ondas finais (miniCount/miniFrom). O fator
     de HP tem teto para não explodir nas fases 20+. */
  if(effWave>=(p.miniFrom||4)&&(p.waves<=18||G.wave%2===0||isBossWave)&&
     typeof coopMinibossSpec==="function"){
    var miniN=isBossWave?1:Math.max(1,(p.miniCount||1)-(p.waves>22?1:0));
    for(var mi=0;mi<miniN;mi++){
      var mini=coopMinibossSpec(G.phase*7+G.wave+mi*3,
        ENEMY_HP_MUL.miniboss+(G.phase<8?G.phase*0.7:4.9+Math.min(G.phase-8,8)*0.15),baseHp,
        p.speedMul||1,campaignManaProgress(G.phase,G.wave));
      var pos=Math.floor(G.spawnQueue.length*(mi+1)/(miniN+1));
      G.spawnQueue.splice(pos,0,mini);
    }
  }
  if(isBossWave){
    /* Chefe de verdade (2.28: pode ter mais de um por fase; o
       último é o chefão). Escala mais rápido que o comum (2.20):
       22× o comum na fase 1, com teto nas fases novas (2.25)
       vezes o bossMul da fase; chefe anterior entra um pouco
       mais fraco (hpFactor) por vir mais cedo. */
    var bossSpec=makeEnemySpec(bossEntry.type,
      {name:bossEntry.name,dex:bossEntry.dex},"boss",
      baseHp*(22+Math.min(G.phase,14)*2)*(p.bossMul||1)*bossEntry.hpFactor);
    bossSpec.speed*=p.speedMul||1;
    G.spawnQueue.push(bossSpec);
  }
  G.waveTotal=G.spawnQueue.length;
  G.waveStartedAt=G.time;
  sfx("wave"); updateHUD();
}
function makeEnemySpec(type,mon,kind,baseHp){
  var hp=baseHp*rand(.9,1.1), speed=rand(42,49), leak=1, size=21;
  var reward=manaRewardForKind(kind,
    campaignManaProgress(G?G.phase:0,G?G.wave:1));
  if(kind==="fast"){hp*=ENEMY_HP_MUL.fast;speed*=1.5;size=18;}
  if(kind==="tank"){hp*=ENEMY_HP_MUL.tank;speed*=.62;size=28;} /* tanque tira 1 coração */
  if(kind==="miniboss"){speed=35;leak=1;size=38;}
  if(kind==="boss"){speed=29;leak=2;size=46;} /* chefão tira 2 corações */
  return {type:type,name:mon.name,dex:mon.dex,kind:kind,hp:hp,speed:speed,reward:reward,leak:leak,size:size};
}
function spawnEnemy(spec){
  var e={
    type:spec.type,name:spec.name,dex:spec.dex,kind:spec.kind,hp:spec.hp,maxHp:spec.hp,speed:spec.speed,
    reward:spec.reward,leak:spec.leak,size:spec.size,dist:spec.dist||0,x:0,y:0,
    side:spec.side||"player",pvpWave:spec.pvpWave||0,
    slowUntil:0,slowFactor:1,stunUntil:0,vulnUntil:0,vulnStacks:0,vulnRate:0.08,dots:[],wob:rand(0,6.28),flash:0,dead:false
  };
  initFrostEnemy(e);
  /* Chefe do PvP: identidade/habilidade para a barra, o espelho do
     oponente e o motor de habilidades (js/pvp-bosses.js). */
  if(spec.guardian){
    e.guardian=true;e.guardianDemote=!!spec.guardianDemote;
    e.guardianSwift=!!spec.guardianSwift;e.creature=!!spec.creature;
    if(spec.creature){e.dex=169;e.name="Criatura do Lorde";e.size=44;}
  }
  if(spec.coopBoss){
    e.abilityIcon=spec.abilityIcon;e.abilityLabel=spec.abilityLabel;
    e.abilityShort=spec.abilityShort;e.abilityDesc=spec.abilityDesc;
    if(typeof coopBossInitEnemy==="function")
      coopBossInitEnemy(e,spec,G?G.time:0);
  }
  if(spec.coopMinionOf)e.coopMinionOf=spec.coopMinionOf;
  if(spec.miniKind){
    e.miniKind=spec.miniKind;e.spawnedAt=G?G.time:0;
    e.abilityIcon=spec.abilityIcon;e.abilityLabel=spec.abilityLabel;
    e.abilityShort=spec.abilityShort;e.abilityDesc=spec.abilityDesc;
  }
  if(spec.bossId){
    e.bossId=spec.bossId;e.bossN=spec.bossN;e.baseHp=spec.baseHp;
    e.absorbedCount=spec.absorbedCount||0;e.absorbedHp=spec.absorbedHp||0;
    e.abilityIcon=spec.abilityIcon;e.abilityLabel=spec.abilityLabel;
    e.abilityShort=spec.abilityShort;e.abilityDesc=spec.abilityDesc;
    var def=pvpBossById(spec.bossId);
    if(def&&def.cooldown)e.nextAbilityAt=G.time+(def.firstDelay||6);
  }
  var pos=enemyPos(e);e.x=pos.x;e.y=pos.y;
  G.enemies.push(e);
  /* Campanha/Cooperativo: a placa aparece quando o chefe nasce de
     verdade (no mapa único, só o chefe do seu fluxo anuncia; o do
     parceiro nasce junto, marcado com 🤝). No PvP quem anuncia é
     spawnBossForMe (com a absorção). */
  if(e.kind==="boss"&&!spec.bossId&&G.mode!=="pvp"&&
     e.side!=="partner"){
    showBossAnnounce({kind:e.kind,name:e.name,dex:e.dex,
      detail:(e.abilityIcon?e.abilityIcon+" "+e.abilityShort+" · ":"")+
        (e.kind==="boss"?"Se passar, tira 2 corações!":"Se passar, tira 1 coração.")});
    sfx("boss");
  }
  if(e.kind==="miniboss"&&e.side!=="partner")sfx("miniboss");
  if((e.kind==="boss"||e.kind==="miniboss")&&G.engineer&&e.side!=="partner"){
    var bossPart=engineerBossAppeared(G.engineer,G.board,
      talentBonuses(engineerSpeciesIdx()),G.time,Math.random,
      {zapdos:playerZapdosContext()});
    if(bossPart){
      var bctr=cellCenter(bossPart.target.c,bossPart.target.r);
      addFloat(bctr.x,bctr.y-62,"🔩 Peça do chefe!","#ffe94d",15);
    }
    if(G.mode==="coop"&&window.COOP&&COOP.partnerSim&&COOP.partnerSim.engineer)
      engineerBossAppeared(COOP.partnerSim.engineer,COOP.partnerSim.board,
        botTalentBonuses(COOP.partner,engineerSpeciesIdx()),G.time,Math.random,
        {zapdos:COOP.partnerSim.zapdosContext?COOP.partnerSim.zapdosContext():null});
  }
  if(e.kind==="boss"||e.kind==="miniboss"){
    if(e.side==="partner"&&G.mode==="coop"&&window.COOP&&COOP.partnerSim){
      var psim=COOP.partnerSim;
      if(!psim.giratina)psim.giratina=createGiratinaState(psim.profile.deck);
      giratinaOnBossSpawn(psim.giratina,psim.board,
        botTalentBonuses(psim.profile,giratinaSpeciesIdx()),G.time,e,{
          statsFor:function(u){return psim.unitDps(u);},
          shadowPos:function(u,boss,index){
            var pos=coopPosAt("partner",Math.max(0,boss.dist-90-index*28));
            return {x:pos.x,y:pos.y};
          }});
    }else if(e.side!=="partner"){
      if(!G.giratina)G.giratina=createGiratinaState(META.deck);
      var shadows=giratinaOnBossSpawn(G.giratina,G.board,
        talentBonuses(giratinaSpeciesIdx()),G.time,e,{
          statsFor:function(u){return unitStats(u);},
          shadowPos:function(u,boss,index){
            var pos=G.mode==="coop"
              ?coopPosAt("player",Math.max(0,boss.dist-90-index*28))
              :posAt(Math.max(0,boss.dist-90-index*28));
            return {x:pos.x,y:pos.y};
          }});
      shadows.forEach(function(sh){
        burst(sh.x,sh.y,"#a855f7",14);
        addFloat(sh.x,sh.y-54,"👥 Sombra!","#d8b4fe",14);
      });
    }
  }
  return e;
}

/* ================= COMBATE ================= */
/* Resistência a empurrão (2.03): empurrão tem CHANCE de pegar
   por acerto (a fonte declara a chance: Voador 35%/45% com
   maestria, talento 30%, confusão já rolou a chance dela,
   herói sempre tenta) e a chance cai contra tanque/mini-chefe/
   chefão. Pegando, TODO monstro recebe só uma fração do
   empurrão (comum 35%, rápido 45%, tanque 25%, mini-chefe 8%,
   chefão 5%) e tem um
   limite de recuo que se recupera aos poucos (retornos decrescentes):
   empurrões repetidos em sequência curta valem cada vez menos, até
   quase nada, então nenhum tabuleiro — nem cheio de Pidgey fundido —
   trava um chefe no lugar ou faz ele andar para trás. O limite médio
   de recuo fica bem abaixo da velocidade do chefe, que continua
   avançando pelo caminho. Vale para cartas, talentos e heróis, nos
   dois tabuleiros do PvP, campanha e cooperativo. */
var PUSH_RESISTANCE={
  normal:  {fraction:0.35,burst:20,regen:7,chanceMul:1},
  fast:    {fraction:0.45,burst:24,regen:9,chanceMul:1},
  tank:    {fraction:0.25,burst:14,regen:6,chanceMul:0.8},
  miniboss:{fraction:0.08,burst:12,regen:4.5,chanceMul:0.55},
  boss:    {fraction:0.05,burst:9,regen:3,chanceMul:0.35}
};
/* opts: {chance:0..1 da fonte (padrão 35%), guaranteed:true p/
   herói/confusão já rolada, rng}. Devolve o recuo real (0 = não
   pegou na chance ou imune). */
function applyPushback(e,amount,now,opts){
  if(!e||e.dead||!(amount>0))return 0;
  opts=opts||{};
  var rule=PUSH_RESISTANCE[e.kind]||PUSH_RESISTANCE.normal;
  if(typeof minibossTornadoActive==="function"&&
     minibossTornadoActive(e,now))return 0;
  if(typeof bossShieldActive==="function"&&bossShieldActive(e,now))
    return 0;
  if(typeof bossDashActive==="function"&&bossDashActive(e,now))
    return 0;
  if(!opts.guaranteed){
    var chance=(opts.chance===undefined?0.35:opts.chance)*
      rule.chanceMul;
    if((opts.rng||Math.random)()>=chance)return 0;
  }
  if(typeof now!=="number"||!isFinite(now))now=0;
  if(typeof e.pushAllowance!=="number"||typeof e.pushAllowanceAt!=="number"||now<e.pushAllowanceAt){
    e.pushAllowance=rule.burst;
  }else{
    e.pushAllowance=Math.min(rule.burst,
      e.pushAllowance+(now-e.pushAllowanceAt)*rule.regen);
  }
  e.pushAllowanceAt=now;
  var wanted=amount*rule.fraction;
  var actual=Math.min(wanted,e.pushAllowance,e.dist);
  e.pushAllowance-=actual;
  e.dist-=actual;
  return actual;
}

/* ===== RESISTÊNCIA A CONTROLE E EFEITOS (TODOS os monstros) =====
   Controle é apoio, nunca trava o caminho sozinho — vale para
   cartas comuns, talentos e heróis, nos dois tabuleiros do PvP,
   contra bot, campanha e cooperativo:
   - Controle duro (atordoar, dormir, congelar, prender, confusão,
     encantar, paralisar): duração reduzida com teto por aplicação
     e IMUNIDADE breve depois, em comum/rápido/tanque também (não
     só em chefe). Nenhum tabuleiro mantém monstro ou chefe parado
     em loop; a confusão do Abra vira só uma breve pausa.
   - Habilidade de herói controla um pouco mais que carta (teto
     maior), mas também respeita a imunidade e os tetos de chefe.
   - Lentidão: piso de velocidade e duração reduzida por tipo;
     reaplicar em quem já está lento rende metade da duração
     (retorno decrescente), então empilhar Squirtle não congela a
     fila.
   - Empurrão: resistência própria acima (fração + retornos
     decrescentes) para todos os tipos.
   - Chefe ainda tem os extras: dano contínuo reduzido, veneno
     acumula menos pilhas, maldição percentual com teto, defesa
     enfraquecida com teto e roubo de mana espaçado.
   Dano direto, crítico, área, suporte e sinergias continuam
   valendo normalmente — deck forte ainda derruba tudo. */
/* Chances/tetos por tipo (2.03): controle duro tem chance da
   fonte × hardChanceMul (mini-chefe 55%, chefão 35% do normal);
   lentidão sempre pega, mas com teto percentual por tipo
   (slowFloor: comum −35%, rápido −32%, tanque −28%,
   mini-chefe −28%, chefão −18%) e nunca acumula além do teto. */
var CONTROL_RESISTANCE={
  normal:  {hardMul:0.55,hardCap:0.45,heroHardCap:1.0,immunity:2.6,
    hardChanceMul:1,slowFloor:0.65,slowDurMul:0.55},
  fast:    {hardMul:0.50,hardCap:0.45,heroHardCap:0.9,immunity:2.8,
    hardChanceMul:0.95,slowFloor:0.68,slowDurMul:0.50},
  tank:    {hardMul:0.40,hardCap:0.40,heroHardCap:0.8,immunity:3.2,
    hardChanceMul:0.85,slowFloor:0.72,slowDurMul:0.50},
  miniboss:{hardMul:0.35,hardCap:0.45,heroHardCap:0.45,immunity:3.0,
    hardChanceMul:0.55,slowFloor:0.72,slowDurMul:0.55,dotMul:0.65,
    dotStackCap:4,dotPctCap:0.008,vulnCap:0.40,manaStealCd:1.5},
  boss:    {hardMul:0.25,hardCap:0.32,heroHardCap:0.32,immunity:4.0,
    hardChanceMul:0.35,slowFloor:0.82,slowDurMul:0.45,dotMul:0.50,
    dotStackCap:3,dotPctCap:0.005,vulnCap:0.30,manaStealCd:2.0}
};
var BOSS_RESISTANCE={miniboss:CONTROL_RESISTANCE.miniboss,
  boss:CONTROL_RESISTANCE.boss};
function bossResistance(e){
  return e?BOSS_RESISTANCE[e.kind]||null:null;
}
function controlResistance(e){
  return e?CONTROL_RESISTANCE[e.kind]||CONTROL_RESISTANCE.normal
    :CONTROL_RESISTANCE.normal;
}
/* Aplica controle duro e devolve a duração que realmente pegou
   (0 = imune na janela, nada aplicado). opts.hero = habilidade de
   herói (teto um pouco maior, mesma imunidade). */
function applyHardControl(e,dur,now,opts){
  if(!e||e.dead||!(dur>0))return 0;
  opts=opts||{};
  if(e.coopResistControl)return 0; /* Julgamento: ignora atordoamento */
  if(e.coopStunImmune)return 0; /* Rei Macaco: não pode ser atordoado */
  if(typeof now!=="number"||!isFinite(now))now=0;
  if(typeof minibossTornadoActive==="function"&&
     minibossTornadoActive(e,now))return 0; /* tornado imune */
  if(typeof bossShieldActive==="function"&&bossShieldActive(e,now))
    return 0;
  if(typeof bossDashActive==="function"&&bossDashActive(e,now))
    return 0; /* investida ignora controle */
  var rule=controlResistance(e);
  /* Chance da fonte já rolada no chamador; aqui entra a
     resistência do tipo: mini-chefe/chefão escapam na maioria
     das vezes. Herói tem chance melhor, sem ser garantida. */
  var resistChance=opts.hero
    ?Math.min(1,rule.hardChanceMul+0.25):rule.hardChanceMul;
  if((opts.rng||Math.random)()>=resistChance)return 0;
  if(now<(e.controlImmuneUntil||0))return 0;
  var cap=opts.hero?rule.heroHardCap:rule.hardCap;
  var eff=Math.min(dur*rule.hardMul,cap);
  e.stunUntil=Math.max(e.stunUntil||0,now+eff);
  e.controlImmuneUntil=now+eff+rule.immunity;
  return eff;
}
/* Roubo de mana ao acertar: chefe só rende +1 de vez em quando. */
function tryStealMana(e,now){
  if(!e||e.dead)return false;
  var rule=bossResistance(e);
  if(!rule)return true;
  if(typeof now!=="number"||!isFinite(now))now=0;
  if(now<(e.manaStealReadyAt||0))return false;
  e.manaStealReadyAt=now+rule.manaStealCd;
  return true;
}

/* Escala nova de atributos: o dano da carta é o dano do acerto
   (sem penalidade oculta de alcance livre). Carta de CURTO alcance
   já vem com dano maior nos dados, porque só acerta quem passa
   perto dela. A constante fica só por compatibilidade de leitura. */
var FREE_RANGE_DMG_MUL=1;
/* Herói não tem dano constante: só a habilidade (useAbility). */

/* ===== SUPORTE + SINCRONIA MENTAL (alinhamento do Mewtwo) =====
   Suporte: enquanto a carta de suporte está em campo, ela buffa as
   OUTRAS unidades (dano do tipo, velocidade de todos, mana). Vale o
   maior nível de fusão de cada espécie de suporte; suportes diferentes
   acumulam, com teto. Talentos podem ampliar o suporte (Mew).
   Alinhamento: SÓ o Mewtwo (carta lendária com Sincronia Mental)
   ganha bônus por alinhar — nenhuma outra carta ganha nada em linha.
   Horizontal 3+: +200% de dano. Vertical (coluna de 3):
   +100% de velocidade. HARMONIA só no cruzamento de linha
   cheia (5 Mewtwo) com coluna cheia (3 Mewtwo): +150% de dano
   adicional e ataque em área de 25%. Talentos ampliam. */
function alignmentLines(board){
  var lines=[];
  var at=function(c,r){return board[key(c,r)];};
  var isAlign=function(u){return u&&isAlignmentSpecies(u.species);};
  var r,c;
  for(r=0;r<ROWS;r++){
    c=0;
    while(c<COLS){
      if(!isAlign(at(c,r))){c++;continue;}
      var start=c;
      while(c<COLS&&isAlign(at(c,r)))c++;
      var size=c-start;
      if(size>=3){
        var cells=[];
        for(var i=start;i<c;i++)cells.push({c:i,r:r});
        lines.push({dir:"h",species:at(start,r).species,size:size,cells:cells});
      }
    }
  }
  for(c=0;c<COLS;c++){
    if(isAlign(at(c,0))&&isAlign(at(c,1))&&isAlign(at(c,2)))
      lines.push({dir:"v",species:at(c,0).species,size:3,
        cells:[{c:c,r:0},{c:c,r:1},{c:c,r:2}]});
  }
  return lines;
}
/* Buffs de suporte ativos num tabuleiro: lista {kind,types,value,fromKey}
   já com o maior estágio de cada espécie + herói de suporte. */
function activeSupportBuffs(board,heroDef,opts){
  var bestStage={};
  Object.keys(board).forEach(function(k){
    var u=board[k];
    if(SPECIES[u.species].support)
      bestStage[u.species]=Math.max(bestStage[u.species]||0,u.stage);
  });
  var buffs=[];
  Object.keys(bestStage).forEach(function(idx){
    var mul=(opts&&opts.supportMulBySpecies&&opts.supportMulBySpecies[idx])||1;
    SPECIES[idx].support.forEach(function(b){
      buffs.push({kind:b.kind,types:b.types||null,
        value:b.value*FUSION_SUPPORT_MUL[bestStage[idx]]*mul,fromSpecies:+idx});
    });
  });
  if(heroDef&&heroDef.support)heroDef.support.forEach(function(b){
    buffs.push({kind:b.kind,types:b.types||null,value:b.value,fromSpecies:-1});
  });
  return buffs;
}

/* ===== MOLTRES: SACRIFÍCIO ÍGNEO, ALMAS E GUARDIÃO =====
   Estado por tabuleiro (jogador, bot e espelho separados):
   souls (almas), cdUntil/buffUntil no relógio daquele tabuleiro.
   O Moltres não usa nível de mana; a força dele vem de almas,
   vizinhos/Fúria, fusão, coleção e talentos. */

/* ===== GENESECT (chaves e peças, 2.38) — motor compartilhado
   jogador/bot/parceiro. Sem nível de mana: fundir concede chave,
   botão concede chave (Programa Geral: gasta chave e dispara
   foguetes), tocar no Genesect gasta chave e instala peças. */
function createGenesectState(deck){
  var idx=genesectSpeciesIdx();
  return {inDeck:idx>=0&&(deck||[]).indexOf(idx)>=0,keys:0,cdUntil:0,
    fusions:0,totalKeys:0};
}
function initGenesectUnit(u){
  if(u&&isGenesectSpecies(u.species)){
    if(u.genesectParts===undefined)u.genesectParts=0;
    if(u.genesectBuffUntil===undefined)u.genesectBuffUntil=0;
  }
  return u;
}
function genesectUnits(board){
  return Object.keys(board||{}).map(function(k){return board[k];})
    .filter(function(u){return u&&isGenesectSpecies(u.species)&&!u.mimeCopy;});
}
function genesectInstallParts(u,tb,n){
  initGenesectUnit(u);
  var before=u.genesectParts||0;
  u.genesectParts=before+Math.max(0,n||0);
  var crossed=[14,20].filter(function(m){
    return before<m&&u.genesectParts>=m;});
  return {parts:u.genesectParts,crossed:crossed};
}
function genesectUnitMul(u,tb,time){
  if(!u||!isGenesectSpecies(u.species)||u.mimeCopy)
    return {dmgMul:1,rateMul:1,critChance:0,critDmgMul:1,splash:null,laser:false,parts:0};
  tb=tb||emptyTalentBonuses();
  var parts=u.genesectParts||0;
  /* Nova atualização aos 14 peças (prints do Robô, 2.47):
     Calibragem Precisa +50% dano/+5% crítico; Programa Geral
     +15% dano/+5% crítico. */
  var dmgMul=1+Math.min(parts,50)*0.085;
  var critChance=0;
  if(parts>=14&&tb.genesectFine){dmgMul*=1.50;critChance+=0.05;}
  if(parts>=14&&tb.genesectProgram){dmgMul*=1.15;critChance+=0.05;}
  var rateMul=1;
  if(time<(u.genesectBuffUntil||0)){dmgMul*=1.35;rateMul*=1.35;}
  var critDmgMul=1;
  if(tb.genesectFireSupport&&(u.stage||0)>=5)
    critDmgMul=1+Math.min(0.90,parts*0.03);
  return {dmgMul:dmgMul,rateMul:rateMul,critChance:critChance,
    critDmgMul:critDmgMul,
    splash:null,
    laser:!!(tb.genesectLaser&&parts>=20),parts:parts};
}
/* Uma atualização = instalar 1 peça. Calibragem Precisa: 10%
   de aumentar a classe de fusão ao atualizar. Ajuste
   Bem-Sucedido: 60% de realizar outra atualização. */
function genesectUpdate(u,tb,rng){
  rng=rng||Math.random;
  var r=genesectInstallParts(u,tb,1);
  var ev={parts:r.parts,crossed:r.crossed.slice(),perfect:false,fineUp:false};
  if(tb.genesectFine&&rng()<0.10&&(u.stage||0)<6){
    u.stage=(u.stage||0)+1;ev.fineUp=true;
  }
  if(tb.genesectPerfect&&rng()<0.60){
    ev.perfect=true;
    r=genesectInstallParts(u,tb,1);ev.parts=r.parts;
    ev.crossed=ev.crossed.concat(r.crossed);
    if(tb.genesectFine&&rng()<0.10&&(u.stage||0)<6){
      u.stage=(u.stage||0)+1;ev.fineUp=true;
    }
  }
  return ev;
}
/* Usar chave: Sistema de Defesa (70% limpar negativos de um
   Genesect aleatório) e Módulo de Velocidade (+35% dano/
   velocidade por 20s: selecionado com Calibragem Precisa,
   todos com Programa Geral). */
function genesectKeySideEffects(side,selected,rng){
  rng=rng||Math.random;
  var tb=side.tb||emptyTalentBonuses(),time=side.time||0;
  var ev={cleaned:false,buffed:0};
  if(tb.genesectDefense&&rng()<0.70){
    var pool=genesectUnits(side.board);
    if(pool.length){
      var tgt=pool[Math.floor(rng()*pool.length)];
      ev.cleaned=cleanseUnitNegatives(tgt);
    }
  }
  if(tb.genesectSpeedModule){
    var targets=tb.genesectProgram?genesectUnits(side.board)
      :(selected?[selected]:[]);
    targets.forEach(function(x){x.genesectBuffUntil=time+20;});
    ev.buffed=targets.length;
  }
  return ev;
}
function genesectOnFusion(side,involved,rng){
  if(!side||!side.state||!side.state.inDeck)return null;
  var st=side.state,tb=side.tb||emptyTalentBonuses();
  rng=rng||Math.random;
  if(tb.genesectProgram){
    /* Programa Geral: após 2 fusões, todos os Genesect fazem
       uma atualização e recebem uma chave. */
    st.fusions=(st.fusions||0)+1;
    if(st.fusions%2!==0)return null;
    var units=genesectUnits(side.board);
    units.forEach(function(u){genesectUpdate(u,tb,rng);});
    st.keys=(st.keys||0)+1;st.totalKeys=(st.totalKeys||0)+1;
    return {keys:st.keys,program:true,upgraded:units.length};
  }
  if(!involved)return null;
  st.keys=(st.keys||0)+1;st.totalKeys=(st.totalKeys||0)+1;
  st.fusions=(st.fusions||0)+1;
  return {keys:st.keys,program:false,upgraded:0};
}
function genesectSpendKey(side,u,rng){
  if(!side||!side.state||!u||!isGenesectSpecies(u.species)||u.mimeCopy)return null;
  if((side.state.keys||0)<=0)return null;
  rng=rng||Math.random;
  var tb=side.tb||emptyTalentBonuses();
  side.state.keys--;
  /* 1 chave = 1 atualização (1 peça, de 1 em 1). */
  var ev=genesectUpdate(u,tb,rng);
  ev.cleaned=false;ev.buffed=0;ev.keys=side.state.keys;
  var fx=genesectKeySideEffects(side,u,rng);
  ev.cleaned=fx.cleaned;ev.buffed=fx.buffed;
  return ev;
}
/* Botão do dock. ctx: {enemies, damage(e,amount), unitDmg(u),
   unitCritDmgMul(u)}. Programa Geral gasta 1 chave: salva de
   foguetes, cada um com 75% do dano crítico do Genesect na
   área de impacto (vizinhos recebem metade). */
function genesectDock(side,ctx,rng){
  if(!side||!side.state||!side.state.inDeck)return null;
  var st=side.state,tb=side.tb||emptyTalentBonuses(),time=side.time||0;
  if(tb.genesectProgram){
    if(time<(st.cdUntil||0))return {ok:false,reason:"cd",
      cdLeft:st.cdUntil-time};
    if((st.keys||0)<=0)return {ok:false,reason:"keys"};
    var units=genesectUnits(side.board);
    if(!units.length)return {ok:false,reason:"units"};
    var enemies=((ctx&&ctx.enemies)||[]).filter(function(e){
      return e&&!e.dead&&e.hp>0;})
      .sort(function(a,b){return (b.dist||0)-(a.dist||0);}).slice(0,5);
    if(!enemies.length)return {ok:false,reason:"enemies"};
    st.keys--;st.cdUntil=time+20;
    var best=units.slice().sort(function(a,b){
      return ((ctx.unitDmg?ctx.unitDmg(b):0)-(ctx.unitDmg?ctx.unitDmg(a):0));})[0];
    var critMul=ctx.unitCritDmgMul?ctx.unitCritDmgMul(best)
      :(ctx.critDmgMul||2);
    var amount=(ctx.unitDmg?ctx.unitDmg(best):0)*critMul*0.75;
    var hit=0;
    enemies.forEach(function(e){
      ctx.damage(e,amount);hit++;
      ((ctx.enemies)||[]).forEach(function(o){
        if(o!==e&&!o.dead&&o.hp>0&&
           Math.hypot((o.x||0)-(e.x||0),(o.y||0)-(e.y||0))<88)
          ctx.damage(o,amount*0.5);
      });
    });
    var fx=genesectKeySideEffects(side,null,rng);
    return {ok:true,rockets:hit,amount:amount,keys:st.keys,
      cleaned:fx.cleaned,buffed:fx.buffed};
  }
  if(time<(st.cdUntil||0))return {ok:false,reason:"cd",
    cdLeft:st.cdUntil-time};
  st.keys=(st.keys||0)+1;st.totalKeys=(st.totalKeys||0)+1;
  st.cdUntil=time+20;
  return {ok:true,keys:st.keys};
}
function playerGenesectSide(){
  var idx=genesectSpeciesIdx();
  if(!G.genesect)G.genesect=createGenesectState(META.deck);
  return {state:G.genesect,board:G.board,
    tb:idx>=0?talentBonuses(idx):emptyTalentBonuses(),time:G.time,mode:G.mode};
}
function genesectDockStatus(){
  var idx=genesectSpeciesIdx();
  var tb=idx>=0?talentBonuses(idx):emptyTalentBonuses();
  var cdLeft=G&&G.genesect?Math.max(0,(G.genesect.cdUntil||0)-G.time):0;
  return {cdLeft:cdLeft,cdTotal:20,buffLeft:0,
    keys:G&&G.genesect?(G.genesect.keys||0):0,
    ready:!!(G&&!G.over&&cdLeft<=0&&(!tb.genesectProgram||(G.genesect&&(G.genesect.keys||0)>0)))};
}
function useGenesectDock(){
  if(!G||G.over||G.paused)return false;
  if(G.mode==="coop"&&window.COOP&&COOP.onlineGuest){
    COOP.sendAction({kind:"genesectKey"});return true;
  }
  var side=playerGenesectSide();
  var ev=genesectDock(side,{enemies:G.enemies,
    damage:function(e,amt){damageEnemy(e,amt,"steel");},
    unitDmg:function(u){return unitStats(u).dmg;},
    unitCritDmgMul:function(u){return unitStats(u).critDmgMul||2;}});
  if(!ev||!ev.ok){
    if(ev&&ev.reason==="keys")toast("🔑 Sem chaves — funda para ganhar");
    else if(ev&&ev.reason==="enemies")toast("🚀 Sem monstros no caminho");
    else if(ev&&ev.reason==="units")toast("🔩 Sem Genesect em campo");
    sfx("error");return false;
  }
  if(ev.rockets){
    toast("🚀 Salva de foguetes!");sfx("ability");
    burst(374,300,"#22d3ee",22);
  }else{
    toast("🔑 +1 chave ("+ev.keys+")");sfx("ability");
  }
  updateHUD();
  if(window.PVP)PVP.notifyLocalChange();
  if(window.COOP)COOP.notifyLocalChange();
  return true;
}
function spendGenesectKeyOn(u){
  if(!G||G.over||!u||!isGenesectSpecies(u.species))return false;
  if(G.mode==="coop"&&window.COOP&&COOP.onlineGuest){
    COOP.sendAction({kind:"genesectSpend",c:u.c,r:u.r});return true;
  }
  var ev=genesectSpendKey(playerGenesectSide(),u);
  if(!ev)return false;
  var ctr=cellCenter(u.c,u.r);
  if(typeof genesectUpgradeFx==="function")
    genesectUpgradeFx(G.particles,ctr.x,ctr.y,ev);
  else burst(ctr.x,ctr.y,"#22d3ee",16);
  addFloat(ctr.x,ctr.y-58,"🔩 "+ev.parts,"#a5f3fc",16);
  if(ev.perfect)addFloat(ctr.x,ctr.y-78,"🎯 Ajuste Bem-Sucedido!","#ffd93c",14);
  if(ev.fineUp)addFloat(ctr.x,ctr.y-78,"🔧 Classe de fusão +1!","#7bf0a8",15);
  if(ev.crossed&&ev.crossed.length)
    addFloat(ctr.x,ctr.y-96,"🤖 "+genesectForm(ev.parts).name+"!","#67e8f9",15);
  sfx("ability");updateHUD();
  if(window.PVP)PVP.notifyLocalChange();
  if(window.COOP)COOP.notifyLocalChange();
  return true;
}
function createMoltresState(deck){
  return {inDeck:(deck||[]).some(function(idx){return isFurySpecies(idx);}),
    souls:0,cdUntil:0,buffUntil:0,buff:0,sacrifices:0,guardians:0};
}
function moltresSoulCap(){return MOLTRES_SOULS_CAP;}
function gainMoltresSouls(state,amount){
  if(!state||!(amount>0))return 0;
  var before=state.souls||0;
  state.souls=Math.min(MOLTRES_SOULS_CAP,before+Math.round(amount));
  return state.souls-before;
}
function moltresCornerUnits(board){
  var out=[];
  MOLTRES_CORNERS.forEach(function(cell){
    var u=board&&board[key(cell[0],cell[1])];
    if(u&&isFurySpecies(u.species)&&!u.iceFrozen)out.push(u);
  });
  return out;
}
function moltresCount(board){
  var n=0;
  Object.keys(board||{}).forEach(function(k){
    if(isFurySpecies(board[k].species))n++;
  });
  return n;
}
function moltresSacrificeCd(tb){
  return Math.max(8,MOLTRES_SACRIFICE_CD+((tb&&tb.sacrificeCdDelta)||0));
}
function moltresSoulsThreshold(tb){
  return (tb&&tb.soulsToSuperior)||MOLTRES_SOULS_TO_SUPERIOR;
}
function moltresSoulDmg(tb){
  return (tb&&tb.soulDmg)||MOLTRES_SOUL_DMG;
}
/* Opções do Moltres para computeBoardBonuses (assinatura do cache
   inclui almas/bônus/talentos, então o bônus nunca fica velho). */
function moltresBoardOpts(state,tb,time){
  if(!state)return {};
  return {
    moltresSouls:state.souls||0,
    moltresBuff:time<(state.buffUntil||0)?(state.buff||0):0,
    moltresFuryNeed:(tb&&tb.furyNeed)||4,
    moltresSoulDmg:moltresSoulDmg(tb),
    moltresSoulsToSuperior:moltresSoulsThreshold(tb),
    moltresFurySpeedWithFive:(tb&&tb.furySpeedWithFive)||0,
    moltresFuryDmgPerMoltres:(tb&&tb.furyDmgPerMoltres)||0
  };
}
/* Ativa o Sacrifício num tabuleiro qualquer. Em recarga: devolve
   {ok:false,reason} sem reiniciar nada. Sem Moltres nos cantos:
   ativa mesmo assim, entra em recarga e nada acontece (sem almas,
   bônus, guardião ou mana). Com Moltres nos cantos: absorve os
   cantos, almas, bônus e quantos guardiões nascem (1 a cada 2
   sacrificados). A mana devolvida é 100% do custo atual de
   Invocar por Moltres sacrificado, até 200 por Moltres (2.17:
   sem teto no custo, o reembolso não pode explodir). */
function applyMoltresSacrifice(board,state,tb,time,summonCostValue){
  if(!state||!state.inDeck)return {ok:false,reason:"no-moltres"};
  if(time<(state.cdUntil||0))
    return {ok:false,reason:"cooldown",cdLeft:state.cdUntil-time};
  var corners=moltresCornerUnits(board);
  if(!corners.length){
    state.cdUntil=time+moltresSacrificeCd(tb);
    return {ok:true,empty:true,count:0,corners:[],mana:0,
      soulsGained:0,souls:state.souls||0,guardians:0,
      buff:0,buffUntil:state.buffUntil||0,cdUntil:state.cdUntil};
  }
  var souls=0;
  corners.forEach(function(u){
    souls+=(tb&&tb.soulsByFusion)?fusionLevel(u.stage):1;
    if(tb&&tb.moltresSoulChance&&Math.random()<tb.moltresSoulChance)souls++;
    delete board[key(u.c,u.r)];
  });
  var gained=gainMoltresSouls(state,souls);
  state.cdUntil=time+moltresSacrificeCd(tb);
  state.buff=MOLTRES_SACRIFICE_BUFF+((tb&&tb.sacrificeBuffBonus)||0);
  state.buffUntil=time+MOLTRES_SACRIFICE_BUFF_DUR;
  state.sacrifices=(state.sacrifices||0)+corners.length;
  var guardians=Math.floor(corners.length/2);
  state.guardians=(state.guardians||0)+guardians;
  return {ok:true,count:corners.length,corners:corners,
    mana:Math.round(Math.min(200,summonCostValue||0)*corners.length),
    soulsGained:gained,souls:state.souls,guardians:guardians,
    buff:state.buff,buffUntil:state.buffUntil,cdUntil:state.cdUntil};
}
/* Cinzas que Curam (talento): ao sacrificar, limpa sono E
   congelamento de 1 Moltres restante (o mais afetado). */
function moltresSacrificeCleanse(board){
  var cands=Object.keys(board||{}).map(function(k){return board[k];})
    .filter(function(u){return isFurySpecies(u.species)&&
      ((u.frozenUntil||0)>0||(u.sleepUntil||0)>0||u.iceFrozen);})
    .sort(function(a,b){return Math.max(b.frozenUntil||0,b.sleepUntil||0)-
      Math.max(a.frozenUntil||0,a.sleepUntil||0);});
  if(!cands.length)return 0;
  var u=cands[0];
  u.frozenUntil=0;u.sleepUntil=0;u.iceFrozen=false;u.iceFrozenBoss=null;
  return 1;
}
/* Almas ao fundir dois Moltres (resultado aleatório do deck). */
function moltresMergeSouls(stage,tb,rng){
  var n=(tb&&tb.soulsByFusion)?fusionLevel(stage):1;
  if(tb&&tb.moltresSoulChance&&(rng||Math.random)()<tb.moltresSoulChance)n++;
  return n;
}
/* Guardião Ígneo como monstro (PvP, campo do oponente): tanque,
   resistente a controle como os outros tanques/chefes. */
function guardianEnemySpec(hp,opts){
  opts=opts||{};
  opts=opts||{};
  return {type:"fire",name:opts.swift?"Guardião Ígneo Veloz":"Guardião Ígneo",
    dex:146,kind:"tank",hp:hp,speed:opts.swift?62:44,
    reward:manaCommonReward(playerManaProgress())*2,leak:1,size:34,
    guardian:true,guardianDemote:!!opts.demote,guardianSwift:!!opts.swift,creature:!!opts.creature};
}
/* Reduz 1 nível de fusão de uma unidade aleatória (morte do
   guardião com talento). Devolve a unidade ou null. */
function demoteRandomUnit(board,rng){
  var cands=Object.keys(board||{}).map(function(k){return board[k];})
    .filter(function(u){return u.stage>0;});
  if(!cands.length)return null;
  var u=cands[Math.floor((rng||Math.random)()*cands.length)];
  u.stage--; u.pop=Math.max(u.pop||0,0.8);
  zapdosDemoteUnit(u); /* Zapdos reduzido perde 1 carga */
  return u;
}


/* ===== ARTICUNO: TEMPESTADE DE NEVE, SINAL E REI DO GELO =====
   Motor compartilhado do jogador e do bot (PvP/cooperativo):
   - cada Articuno conjura a nevasca a cada 7s em todos os monstros
     do tabuleiro do dono, aplicando 1 acúmulo de Congelamento;
   - Congelamento dura 6s, causa dano a cada 0,4s (cada acúmulo
     adicional = +100% do dano de geladura), destrói armadura
     (+4% de dano recebido por acúmulo, com teto por tipo) e a
     lentidão acumula até 50% conforme a fusão, com resistência
     de tanque/mini-chefe/chefão;
   - Sinal de Gelo (talento): 50% ao surgir; fundir Articuno com
     Sinal com outro Articuno igual dispara os efeitos dos caminhos
     ativos, adaptados por modo (PvP mexe no oponente; campanha/
     cooperativo beneficia o dono);
   - Rei do Gelo (fileira 4): após 10s um Articuno recebe a Marca
     de Gelo e pulsa a cada 10s. */
function createArticunoState(deck){
  return {inDeck:(deck||[]).some(function(idx){return isBlizzardSpecies(idx);}),
    manaGainMul:1,manaGainUntil:0,
    pathIceUntil:0,pathIceKind:null,
    blizzardFxUntil:0,blizzardStage:0,kingFxUntil:0,
    kingKey:null,kingUnit:null,kingReadyAt:10,kingNextPulse:0,pulses:0,blizzards:0};
}
function initArticunoUnit(u,tb,time,rng){
  if(!u||!isBlizzardSpecies(u.species))return u;
  rng=rng||Math.random;
  u.iceSign=!!(tb&&tb.articunoSign&&rng()<0.5);
  u.iceKing=false;
  u.blizzardAt=(time||0)+ARTICUNO_ACTIVATION;
  return u;
}
function initFrostEnemy(e){
  if(!e)return e;
  e.frostStacks=0;e.frostUntil=0;e.frostTickAt=0;e.frostDmg=0;e.frostOwner=null;
  e.frostSlowPct=0;e.frostSlowUntil=0;
  e.iceShieldUntil=0;e.iceArmorBreakUntil=0;
  e.kingFrostHit=false;e.kingFrostFrozen=false;
  return e;
}
function articunoManaGainMul(state,time){
  return state&&time<(state.manaGainUntil||0)?(state.manaGainMul||1):1;
}
/* Ganho de mana do jogador já com o Sinal de Gelo aplicado
   (PvP: oponente ganha 40%; campanha/coop: dono ganha 160%). */
function gainMana(amount,source){
  if(!G||!(amount>0))return 0;
  var actual=amount*articunoManaGainMul(G.articuno,G.time)*
    (G.mime&&G.time<(G.mime.bonusUntil||0)?1.10:1)*
    blessingManaMul(META.deck);
  if(G.heroFx)actual=heroFxManaGain(playerHeroSide(),actual,source);
  G.mana+=actual;
  return actual;
}
/* Adaptador do jogador para o motor de habilidades do herói. */
function playerHeroSide(scaleOverride){
  var partner=(window.COOP&&COOP.partnerSim)||null;
  return {
    fx:G.heroFx, hero:G.hero.def, level:G.hero.level, mode:G.mode,
    owner:"player",
    allyFx:partner?partner.heroFx:null,
    board:function(){return G.board;},
    enemies:function(){return G.enemies;},
    time:function(){return G.time;},
    scale:function(){return scaleOverride||heroScale();},
    canTarget:function(e){return coopCanTarget("player",e);},
    damage:function(e,amt,type){damageEnemy(e,amt,type);},
    addDot:function(e,kind,dps,dur){addDot(e,kind,dps,dur,false);},
    gainManaRaw:function(amt){G.mana+=amt;updateHUD();},
    gainAllyManaRaw:function(amt){
      if(partner){partner.mana+=amt;}
    },
    cross:function(ev){
      if(G.mode==="pvp"&&window.PVP)PVP.sendHeroEffect(ev);
      else if(G.mode==="coop"&&partner)
        heroFxReceive(partner.heroSide(),ev);
    },
    floatAt:function(x,y,text,color,size){addFloat(x,y,text,color,size);},
    burstAt:function(x,y,color,n){burst(x,y,color,n);},
    impactFx:function(e){
      if(G.hero.def.id==="pikachu")lightning(G.hero.x,G.hero.y-20,e.x,e.y);
      else heroImpactFx(G.particles,e.x,e.y,G.hero.def.id);
    },
    projectileFx:function(e,lacaio){
      G.projectiles.push({x:G.hero.x-58,y:G.hero.y-30,target:e,
        type:SPECIES[lacaio.species].type,
        ability:SPECIES[lacaio.species].type,stage:lacaio.stage,
        fusionMul:FUSION_ABILITY_MUL[lacaio.stage],dmg:0,speed:700,
        species:lacaio.species,style:"hero-lacaio",
        ang:Math.atan2(e.y-(G.hero.y-30),e.x-(G.hero.x-58)),
        seed:rand(0,6.28),critChance:0,bonusDmg:0,harmony:false,
        harmonySplash:null,fury:false,superior:false,furySplash:null,
        visualOnly:true});
    },
    cellCenter:function(c,r){return cellCenter(c,r);},
    placeUnit:function(c,r,sp,st){return placeUnit(c,r,sp,st);},
    geo:function(){return {BX:BX,BY:BY,CW:CW,CH:CH,
      heroX:HERO_X,heroY:HERO_Y,pathLen:pathLen};},
    posAt:function(dist){
      return G.mode==="coop"?coopPosAt("player",dist):posAt(dist);
    },
    enemyPos:function(e){return enemyPos(e);},
    pathLen:function(){return G.mode==="coop"?COOP_LEAK_DIST:pathLen;},
    healHeart:function(){
      if(!G||G.over||G.lives<=0||G.lives>=G.maxLives)return false;
      G.lives=Math.min(G.maxLives,G.lives+1);
      addFloat(CRYSTAL_X-16,CRYSTAL_Y-52,"+1 ❤️ Venusaur","#7bf0a8",18);
      if(G.mode==="pvp"&&window.PVP)PVP.onLocalHeartsChanged();
      return true;
    },
    refundHeroCd:function(frac){
      G.hero.abilityCd=Math.max(0,
        G.hero.abilityCd-heroAbilityCdTotal()*frac);
      updateAbilityBtn();
    },
    rng:Math.random
  };
}
function frostArmorCap(e){
  return e&&e.kind==="boss"?0.30:e&&e.kind==="miniboss"?0.40:
    e&&e.kind==="tank"?0.40:e&&e.kind==="fast"?0.45:0.50;
}
function frostSlowResistance(e){
  return e&&e.kind==="boss"?0.40:e&&e.kind==="miniboss"?0.55:
    e&&e.kind==="tank"?0.75:e&&e.kind==="fast"?0.90:1;
}
function applyFrostSlow(e,addPct,capPct,dur,time){
  if(!e||e.dead||!(addPct>0))return 0;
  if(typeof minibossTornadoActive==="function"&&
     minibossTornadoActive(e,time))return 0;
  if(typeof bossDashActive==="function"&&bossDashActive(e,time))
    return 0;
  if(time>=(e.frostSlowUntil||0))e.frostSlowPct=0;
  e.frostSlowPct=Math.min(capPct||50,(e.frostSlowPct||0)+addPct);
  e.frostSlowUntil=Math.max(e.frostSlowUntil||0,time+(dur||FROST_SLOW_DURATION));
  return e.frostSlowPct;
}
function applyFrostStacks(e,stacks,frostDmg,slowAddPct,slowCapPct,time,durMul,owner){
  if(!e||e.dead)return 0;
  durMul=durMul||1;
  var wasActive=time<(e.frostUntil||0)&&(e.frostStacks||0)>0;
  if(!wasActive){e.frostStacks=0;e.frostDmg=0;e.frostTickAt=time+FROST_TICK;}
  if(owner)e.frostOwner=owner;
  e.frostStacks=Math.min(FROST_MAX_STACKS,(e.frostStacks||0)+Math.max(0,stacks||0));
  e.frostDmg=Math.max(e.frostDmg||0,frostDmg||0);
  e.frostUntil=Math.max(e.frostUntil||0,time+FROST_DURATION*durMul);
  if(slowAddPct)applyFrostSlow(e,slowAddPct,slowCapPct,
    FROST_SLOW_DURATION*durMul,time);
  return e.frostStacks;
}
function frostActive(e,time){
  return !!(e&&!e.dead&&(e.frostStacks||0)>0&&time<(e.frostUntil||0));
}
/* Fator de dano recebido: armadura destruída pelo Congelamento/
   Escudo adaptado aumenta; Escudo de Gelo no PvP protege. */
function articunoDamageFactor(e,atkType,time,opts){
  if(!e)return 1;
  var factor=1;
  if(!(opts&&opts.excludeArmor)){
    var armor=0;
    if(frostActive(e,time))armor+=(e.frostStacks||0)*FROST_ARMOR_PER_STACK;
    if(time<(e.iceArmorBreakUntil||0))armor+=0.40;
    factor*=1+Math.min(frostArmorCap(e),armor);
  }
  if(time<(e.mimeArmorUntil||0))factor*=1.15;
  if(time<(e.iceShieldUntil||0)){
    factor*=0.60;
    if(atkType==="ghost")factor*=0.85;
  }
  return factor;
}
function articunoEnemySpeedFactor(e,state,time){
  var frost=1,path=1;
  if(e&&time<(e.frostSlowUntil||0)&&(e.frostSlowPct||0)>0)
    frost=1-Math.min(0.50,(e.frostSlowPct||0)/100)*frostSlowResistance(e);
  if(state&&time<(state.pathIceUntil||0)){
    if(state.pathIceKind==="hostile")path=1.35;
    else if(state.pathIceKind==="ally")
      path=e&&e.kind==="boss"?0.85:e&&e.kind==="miniboss"?0.80:
        e&&e.kind==="tank"?0.70:e&&e.kind==="fast"?0.68:0.65;
  }
  return {frost:frost,path:path};
}
function articunoFrostDamage(level,stage,cardLevel,tb){
  var stats=articunoStats(level);
  return stats.frostDmg*(1+(stage||0)*0.55)*
    Math.sqrt(battleCardDmgMul(cardLevel||1))*((tb&&tb.abilityMul)||1);
}
function articunoBlizzardSlow(level,stage){
  var stats=articunoStats(level);
  return {add:stats.slowPct+(stage||0)*6,
    cap:Math.min(50,12+(stage||0)*(38/6))};
}
function articunoUnits(board){
  return Object.keys(board||{}).map(function(k){return board[k];})
    .filter(function(u){return isBlizzardSpecies(u.species);});
}
/* Efeitos de fusão do Sinal, resolvidos no lado do dono.
   side: {mode,time,state,enemies,tb,level,cardLevel,sourceStage,
          damage(e,amount,type,opts),sendCross(event),onEvent(text)} */
function resolveArticunoFusion(side){
  if(!side||!side.tb)return [];
  var tb=side.tb,time=side.time,state=side.state;
  var durMul=tb.articunoFusionDurationMul||1;
  var events=[];
  if(tb.articunoManaFusion){
    if(side.mode==="pvp"){
      if(side.sendCross)side.sendCross({kind:"mana",mul:0.40,dur:4*durMul});
      events.push("mana-opponent");
    }else if(state){
      state.manaGainMul=1.60;state.manaGainUntil=time+4*durMul;
      events.push("mana-own");
    }
  }
  if(tb.articunoFreezeFusion){
    var frostDmg=articunoFrostDamage(side.level,side.sourceStage||0,
      side.cardLevel,tb);
    var slow=articunoBlizzardSlow(side.level,side.sourceStage||0);
    (side.enemies||[]).slice().forEach(function(e){
      if(e.dead||!coopCanTarget(side.frostOwner,e))return;
      applyFrostStacks(e,8,frostDmg,slow.add,slow.cap,time,durMul,side.frostOwner);
      applyHardControl(e,3*durMul,time);
    });
    events.push("freeze-own");
  }
  if(tb.articunoIcePath){
    if(side.mode==="pvp"){
      if(side.sendCross)side.sendCross({kind:"icePath",dur:5*durMul});
      events.push("ice-path-opponent");
    }else if(state){
      state.pathIceKind="ally";state.pathIceUntil=time+5*durMul;
      events.push("ice-path-own");
    }
  }
  if(tb.articunoShieldFusion){
    if(side.mode==="pvp"){
      if(side.sendCross)side.sendCross({kind:"shield",dur:5*durMul});
      events.push("shield-opponent");
    }else{
      (side.enemies||[]).forEach(function(e){
        if(!e.dead&&coopCanTarget(side.frostOwner,e))
          e.iceArmorBreakUntil=Math.max(e.iceArmorBreakUntil||0,
          time+5*durMul);
      });
      events.push("armor-break-own");
    }
  }
  if(events.length&&side.onEvent)side.onEvent(events);
  return events;
}
/* Recebe um efeito cruzado do Articuno do oponente (PvP).
   ctx: {time,state,board,enemies,onEvent(event,count)} */
function applyArticunoRecipientEffect(ctx,event){
  if(!ctx||!event)return 0;
  var time=ctx.time,state=ctx.state,count=0;
  if(event.kind==="mana"&&state){
    state.manaGainMul=event.mul||0.40;
    state.manaGainUntil=time+(event.dur||4);
    count=1;
  }else if(event.kind==="icePath"&&state){
    state.pathIceKind="hostile";
    state.pathIceUntil=time+(event.dur||5);
    count=1;
  }else if(event.kind==="shield"){
    (ctx.enemies||[]).forEach(function(e){
      if(e.dead)return;
      e.iceShieldUntil=Math.max(e.iceShieldUntil||0,time+(event.dur||5));
      count++;
    });
  }else if(event.kind==="kingUnits"){
    var units=Object.keys(ctx.board||{}).map(function(k){return ctx.board[k];})
      .filter(function(u){return !(u.frozenUntil>time)&&!((u.sleepUntil||0)>time);})
      .sort(function(a,b){return b.stage-a.stage;});
    var n=Math.max(1,Math.min(8,event.count||1));
    units.slice(0,n).forEach(function(u){
      if(typeof consumeEngineerShield==="function"&&consumeEngineerShield(u))return;
      u.frozenUntil=time+(event.dur||5);
      u.pop=Math.max(u.pop||0,0.8);
      count++;
    });
  }
  if(count&&ctx.onEvent)ctx.onEvent(event,count);
  return count;
}
function castArticunoBlizzard(side,u){
  var targets=(side.enemies||[]).filter(function(e){
    return !e.dead&&e.hp>0&&coopCanTarget(side.frostOwner,e);
  });
  if(!targets.length)return 0;
  var frostDmg=articunoFrostDamage(side.level,u.stage,side.cardLevel,side.tb);
  var slow=articunoBlizzardSlow(side.level,u.stage);
  targets.forEach(function(e){
    applyFrostStacks(e,1,frostDmg,slow.add,slow.cap,side.time,1,side.frostOwner);
  });
  if(side.state){
    side.state.blizzardFxUntil=side.time+1.25;
    side.state.blizzardStage=u.stage;
    side.state.blizzards=(side.state.blizzards||0)+1;
  }
  u.blizzardAt=side.time+ARTICUNO_ACTIVATION;
  if(side.onBlizzard)side.onBlizzard(u,targets);
  /* Frio Extremo: Sinal + fusão 4+ pode disparar a fusão na nevasca. */
  if(side.tb&&side.tb.articunoBlizzardFusionChance&&u.iceSign&&
     u.stage>=3&&(side.rng||Math.random)()<side.tb.articunoBlizzardFusionChance){
    resolveArticunoFusion(Object.assign({},side,{sourceStage:u.stage}));
  }
  return targets.length;
}
function articunoKingPulse(side,u){
  var time=side.time,state=side.state;
  var count=Math.min(8,2+(u.stage||0)); /* fusão 1→2 alvos ... 7→8 */
  var summary={targets:count,destroyed:0,frozen:0,bossHit:0};
  if(state){state.kingFxUntil=time+1.4;state.pulses=(state.pulses||0)+1;}
  if(side.mode==="pvp"){
    if(side.sendCross)side.sendCross({kind:"kingUnits",count:count,dur:5});
    var commons=(side.enemies||[]).filter(function(e){
      return !e.dead&&e.kind!=="boss"&&e.kind!=="miniboss"&&
        coopCanTarget(side.frostOwner,e);
    }).sort(function(a,b){
      return (b.guardian?1:0)-(a.guardian?1:0)||b.dist-a.dist;
    });
    commons.slice(0,count).forEach(function(e){
      if(side.destroyEnemy)side.destroyEnemy(e);
      else if(side.damage)side.damage(e,e.hp*4,"ice");
      if(e.dead)summary.destroyed++;
    });
    (side.enemies||[]).slice().forEach(function(e){
      if(e.dead||(e.kind!=="boss"&&e.kind!=="miniboss")||
         !coopCanTarget(side.frostOwner,e))return;
      if(e.kind==="miniboss"&&!e.kingFrostHit){
        e.kingFrostHit=true;summary.bossHit++;
        if(side.damage)side.damage(e,e.maxHp*0.30,"ice");
      }
      if(!e.dead&&!e.kingFrostFrozen){
        e.kingFrostFrozen=true;
        applyFrostStacks(e,1,
          articunoFrostDamage(side.level,u.stage,side.cardLevel,side.tb),
          0,50,time,1,side.frostOwner);
        if(applyHardControl(e,1,time)>0)summary.frozen++;
      }
    });
  }else{
    var monsters=(side.enemies||[]).filter(function(e){
      return !e.dead&&e.kind!=="boss"&&coopCanTarget(side.frostOwner,e);
    }).sort(function(a,b){return b.dist-a.dist;});
    monsters.slice(0,count).forEach(function(e){
      applyFrostStacks(e,2,
        articunoFrostDamage(side.level,u.stage,side.cardLevel,side.tb),
        articunoBlizzardSlow(side.level,u.stage).add,
        articunoBlizzardSlow(side.level,u.stage).cap,time,1,side.frostOwner);
      if(applyHardControl(e,5,time)>0)summary.frozen++;
    });
  }
  if(side.onKing)side.onKing(u,summary);
  return summary;
}
/* Passo do Articuno num tabuleiro: tiques de Congelamento,
   nevascas periódicas e Rei do Gelo. */
function stepArticunoSide(side,dt){
  if(!side||!side.state)return;
  var time=side.time,state=side.state;
  (side.enemies||[]).slice().forEach(function(e){
    if(e.dead||!(e.frostStacks>0))return;
    if(side.frostOwner&&e.frostOwner&&e.frostOwner!==side.frostOwner)return;
    if(time>=(e.frostUntil||0)){e.frostStacks=0;e.frostDmg=0;return;}
    var guard=0;
    while(e.frostTickAt<=time&&e.frostTickAt<=(e.frostUntil||0)&&
          !e.dead&&guard++<8){
      if(side.damage)side.damage(e,(e.frostDmg||0)*(e.frostStacks||0),
        "ice",{excludeArmor:true});
      e.frostTickAt+=FROST_TICK;
    }
  });
  var units=articunoUnits(side.board);
  units.forEach(function(u){
    if(u.blizzardAt===undefined)u.blizzardAt=time+ARTICUNO_ACTIVATION;
    if(time>=u.blizzardAt){
      if((u.frozenUntil||0)>time)u.blizzardAt=time+0.25;
      else if((side.enemies||[]).some(function(e){
        return !e.dead&&e.hp>0&&coopCanTarget(side.frostOwner,e);
      }))
        castArticunoBlizzard(side,u);
      else u.blizzardAt=time+0.25; /* segura até haver monstro */
    }
  });
  if(side.tb&&side.tb.articunoKing){
    var king=state.kingUnit||null;
    if(king&&units.indexOf(king)<0)king=null;
    if(state.kingUnit&&!king){
      state.kingUnit=null;state.kingKey=null;state.kingReadyAt=time+10;
    }
    if(!king&&time>=(state.kingReadyAt||10)&&units.length){
      king=units.slice().sort(function(a,b){return b.stage-a.stage;})[0];
      king.iceKing=true;king.pop=Math.max(king.pop||0,1);
      state.kingUnit=king;state.kingKey=king.c+","+king.r;
      state.kingNextPulse=time; /* primeiro pulso ao receber a Marca */
      if(side.onKingCrowned)side.onKingCrowned(king);
    }
    if(king){
      king.iceKing=true;state.kingKey=king.c+","+king.r;
      if(time>=(state.kingNextPulse||0)){
        if((king.frozenUntil||0)>time)state.kingNextPulse=time+0.25;
        else{
          articunoKingPulse(side,king);
          state.kingNextPulse=time+10;
        }
      }
    }
  }
}
function articunoSnapshot(state,time){
  if(!state)return null;
  return {inDeck:!!state.inDeck,
    blizzardIn:Math.max(0,(state.blizzardFxUntil||0)-time),
    blizzardStage:state.blizzardStage||0,
    kingIn:Math.max(0,(state.kingFxUntil||0)-time),
    pathIceIn:Math.max(0,(state.pathIceUntil||0)-time),
    pathIceKind:time<(state.pathIceUntil||0)?state.pathIceKind:null,
    manaGainIn:Math.max(0,(state.manaGainUntil||0)-time),
    manaGainMul:articunoManaGainMul(state,time)};
}
function articunoView(state,time){
  if(!state)return null;
  return {inDeck:!!state.inDeck,
    blizzardActive:time<(state.blizzardFxUntil||0),
    blizzardStage:state.blizzardStage||0,
    kingActive:time<(state.kingFxUntil||0),
    pathIceActive:time<(state.pathIceUntil||0),
    pathIceKind:time<(state.pathIceUntil||0)?state.pathIceKind:null,
    manaGainActive:time<(state.manaGainUntil||0),
    manaGainMul:articunoManaGainMul(state,time)};
}
function articunoSnapshotView(snap){
  if(!snap)return null;
  return {inDeck:!!snap.inDeck,
    blizzardActive:(snap.blizzardIn||0)>0,
    blizzardStage:snap.blizzardStage||0,
    kingActive:(snap.kingIn||0)>0,
    pathIceActive:(snap.pathIceIn||0)>0,
    pathIceKind:(snap.pathIceIn||0)>0?snap.pathIceKind:null,
    manaGainActive:(snap.manaGainIn||0)>0,
    manaGainMul:snap.manaGainMul||1};
}
function playerArticunoSide(sourceStage){
  var idx=blizzardSpeciesIdx();
  return {mode:G.mode,frostOwner:"player",time:G.time,state:G.articuno,board:G.board,
    enemies:G.enemies,tb:idx>=0?talentBonuses(idx):emptyTalentBonuses(),
    level:idx>=0?META.cards[idx].level:7,
    cardLevel:idx>=0?battleCardLevel(idx):1,
    sourceStage:sourceStage||0,
    damage:function(e,amount,type,opts){damageEnemy(e,amount,type,opts);},
    destroyEnemy:function(e){e.reward=0;damageEnemy(e,e.hp*4,"ice");},
    sendCross:function(event){
      if(G.mode==="pvp"&&window.PVP&&PVP.sendArticunoEffect)
        PVP.sendArticunoEffect(event);
    },
    onBlizzard:function(u,targets){
      var ctr=cellCenter(u.c,u.r);
      ringFx(G.particles,ctr.x,ctr.y-8,"articuno",72);
      burstFx(G.particles,ctr.x,ctr.y-18,"articuno",16,
        {rise:90,grav:-30,speed:150,size:5});
      targets.slice(0,10).forEach(function(e){
        burstFx(G.particles,e.x,e.y-12,"articuno",3,
          {rise:55,grav:-20,speed:70,size:4});
      });
      addFloat(360,G.mode==="coop"?COOP_MID_Y-58:BY+92,"❄️ Tempestade de Neve!","#bdeaff",16);
      sfx("ability");
    },
    onKingCrowned:function(u){
      var ctr=cellCenter(u.c,u.r);
      addFloat(ctr.x,ctr.y-72,"👑❄️","#bdeaff",18);
      burstFx(G.particles,ctr.x,ctr.y-16,"articuno",24,
        {rise:100,grav:-35,speed:170,size:6});
      sfx("ability");
    },
    onKing:function(u,summary){
      var ctr=cellCenter(u.c,u.r);
      ringFx(G.particles,ctr.x,ctr.y-8,"articuno",110);
      addFloat(360,BY+92,G.mode==="pvp"
        ?"👑 Rei do Gelo: unidades inimigas congeladas!"
        :"👑 Rei do Gelo congelou os monstros!","#bdeaff",16);
      sfx("ability");
    },
    onEvent:function(events){
      var txt=events.indexOf("freeze-own")>=0?"⛓️ Congelou todos!":
        events.indexOf("mana-opponent")>=0?"❄️ Mana do oponente −60%":
        events.indexOf("mana-own")>=0?"❄️ Seu ganho de mana +60%":
        events.indexOf("ice-path-opponent")>=0?"🧊 Caminho inimigo com gelo!":
        events.indexOf("ice-path-own")>=0?"🧊 Seu caminho com gelo!":
        events.indexOf("shield-opponent")>=0?"🛡️ Monstros inimigos protegidos":
        events.indexOf("armor-break-own")>=0?"🛡️ Armadura reduzida em 40%":"❄️ Sinal de Gelo!";
      addFloat(360,BY+118,txt,"#bdeaff",16);
      sfx("ability");
    }};
}
function triggerPlayerArticunoFusion(sourceStage){
  if(!G||!G.articuno)return [];
  var events=resolveArticunoFusion(playerArticunoSide(sourceStage));
  if(events.length){
    updateHUD();
    if(window.PVP)PVP.notifyLocalChange();
    if(window.COOP)COOP.notifyLocalChange();
  }
  return events;
}
function receiveArticunoEffect(event){
  if(!G||G.mode!=="pvp")return 0;
  if(!G.articuno)G.articuno=createArticunoState(META.deck);
  return applyArticunoRecipientEffect({
    time:G.time,state:G.articuno,board:G.board,enemies:G.enemies,
    onEvent:function(ev,count){
      var txt=ev.kind==="mana"?"❄️ Seu ganho de mana −60% por 4s":
        ev.kind==="icePath"?"🧊 Gelo no seu caminho: monstros +35% de velocidade":
        ev.kind==="shield"?"🛡️ Monstros protegidos pelo gelo":
        ev.kind==="kingUnits"?"👑 Rei do Gelo congelou "+count+" unidade(s) suas":"❄️ Sinal de Gelo";
      addFloat(360,BY+118,txt,"#fda4af",16);
      updateHUD();
    }},event);
}

/* Bônus finais por casa: {dmgMul,rateMul,supportDmg,supportRate,align} */
/* 2.36: multiplicadores de suporte do deck em cache (eram
   reconstruídos em unitStats/draw/oppView a cada chamada). */
var SUPPORT_MUL_CACHE={};
function supportMulBySpeciesFor(deck,tbFor){
  var key=(deck||[]).join(",");
  var hit=SUPPORT_MUL_CACHE[key];
  if(hit)return hit;
  var out={};
  (deck||[]).forEach(function(di){
    var sm=tbFor(di).supportMul;
    if(sm&&sm!==1)out[di]=sm;
  });
  if(Object.keys(SUPPORT_MUL_CACHE).length>32)SUPPORT_MUL_CACHE={};
  return SUPPORT_MUL_CACHE[key]=out;
}
var BOARD_BONUS_CACHE={};
/* Assinatura numérica (dois hashes de 32 bits) em vez de montar
   uma string longa com join a cada chamada — computeBoardBonuses
   é chamado por ataque, por quadro e por snapshot. */
function boardBonusSignature(board,heroDef,opts){
  var h1=2166136261,h2=42424242;
  function mix(n){n=n|0;h1=Math.imul(h1^n,16777619);h2=Math.imul(h2^(n+0x9e37),2654435761);}
  function mixStr(str){str=String(str||"");for(var i=0;i<str.length;i++)mix(str.charCodeAt(i));}
  mixStr(heroDef?heroDef.id:"-");
  mix(opts&&opts.silenced?1:0);
  mix(Math.round(((opts&&opts.teamDmg)||0)*1000));
  mix(Math.round(((opts&&opts.teamRate)||0)*1000));
  mix(Math.round(((opts&&opts.alignMul)||1)*1000));
  mix((opts&&opts.moltresSouls)||0);
  mix(Math.round(((opts&&opts.moltresBuff)||0)*1000));
  mix((opts&&opts.moltresFuryNeed)||4);
  mix(Math.round(((opts&&opts.moltresSoulDmg)||0)*10000));
  mix((opts&&opts.moltresSoulsToSuperior)||20);
  mix(Math.round(((opts&&opts.moltresFurySpeedWithFive)||0)*1000));
  mix(Math.round(((opts&&opts.moltresFuryDmgPerMoltres)||0)*1000));
  if(opts&&opts.supportMulBySpecies)
    Object.keys(opts.supportMulBySpecies).forEach(function(k){
      mix(+k);mix(Math.round(opts.supportMulBySpecies[k]*100));
    });
  var now=(opts&&opts.time)||0;
  Object.keys(board).forEach(function(k){
    var u=board[k];
    mix(u.c*8+u.r);mix(u.species);mix(u.stage);
    mix((u.celebiRateDebuffUntil||0)>now?1:0);
  });
  return h1+":"+h2;
}
function computeBoardBonuses(board,heroDef,opts){
  /* Cache por assinatura: o tabuleiro só muda ao invocar/fundir/
     trocar/embaralhar — sem isso, cada unidade recalculava os
     bônus do tabuleiro inteiro a cada quadro (15x por tabuleiro). */
  var sig=boardBonusSignature(board,heroDef,opts);
  var cached=BOARD_BONUS_CACHE[sig];
  if(cached)return cached;
  var out=computeBoardBonusesFresh(board,heroDef,opts);
  if(Object.keys(BOARD_BONUS_CACHE).length>24)BOARD_BONUS_CACHE={};
  BOARD_BONUS_CACHE[sig]=out;
  return out;
}
function computeBoardBonusesFresh(board,heroDef,opts){
  /* Chefe Snorlax (PvP): suporte e Sincronia Mental silenciados. */
  var silenced=!!(opts&&opts.silenced);
  var buffs=silenced?[]:activeSupportBuffs(board,heroDef,opts);
  var lines=silenced?[]:alignmentLines(board);
  /* Fúria Ígnea do Moltres: vizinhos em cruz e centros cercados.
     Recalculado a cada leitura do tabuleiro (invocar, fundir,
     trocar, embaralhar) — saiu um vizinho, a Fúria apaga na hora.
     Não é suporte nem Sincronia: o silêncio do Snorlax não apaga. */
  var furyNeighbors={}, furyCenters={};
  var furyNeed=(opts&&opts.moltresFuryNeed)||4;
  var moltresTotal=moltresCount(board);
  var souls=(opts&&opts.moltresSouls)||0;
  var soulMul=1+souls*((opts&&opts.moltresSoulDmg)||MOLTRES_SOUL_DMG);
  var sacrificeMul=1+((opts&&opts.moltresBuff)||0);
  var superiorReady=souls>=((opts&&opts.moltresSoulsToSuperior)||MOLTRES_SOULS_TO_SUPERIOR);
  Object.keys(board).forEach(function(k){
    var u=board[k];
    if(!isFurySpecies(u.species))return;
    var n=0;
    [[1,0],[-1,0],[0,1],[0,-1]].forEach(function(dir){
      var nb=board[key(u.c+dir[0],u.r+dir[1])];
      if(nb&&isFurySpecies(nb.species))n++;
    });
    furyNeighbors[k]=n;
    if(n>=furyNeed)furyCenters[k]=true;
  });
  var out={};
  Object.keys(board).forEach(function(k){
    var u=board[k], sp=SPECIES[u.species];
    var supportDmg=0,supportRate=0;
    buffs.forEach(function(b){
      if(b.fromSpecies===u.species)return; /* suporte não buffa a si mesmo */
      if(b.types&&b.types.indexOf(sp.type)<0)return;
      if(b.kind==="dmg")supportDmg+=b.value;
      else if(b.kind==="rate")supportRate+=b.value;
    });
    supportDmg=Math.min(0.60,supportDmg+(opts&&opts.teamDmg||0));
    supportRate=Math.min(0.40,supportRate+(opts&&opts.teamRate||0));
    var alignDmg=0,alignRate=0,alignSize=0,alignH=0,alignV=false;
    var alignMul=(opts&&opts.alignMul)||1;
    lines.forEach(function(line){
      var inLine=line.cells.some(function(cell){return cell.c===u.c&&cell.r===u.r;});
      if(!inLine)return;
      if(line.dir==="h"){
        alignDmg+=ALIGNMENT_H_DMG[Math.min(5,line.size)]*alignMul;
        alignH=Math.max(alignH,line.size);
      }else{
        alignRate+=ALIGNMENT_V_RATE*alignMul;
        alignV=true;
      }
      alignSize=Math.max(alignSize,line.size);
    });
    /* Harmonia (regra de Jefferson, 2.04): só com a linha cheia
       (5 Mewtwo) cruzando a coluna cheia (3 Mewtwo). Com 3–4 na
       linha + coluna, valem só os bônus horizontal/vertical. */
    var harmony=alignH>=5&&alignV;
    if(harmony)alignDmg+=HARMONY_EXTRA_DMG*alignMul;
    var fury=!!furyCenters[k];
    var superior=fury&&superiorReady;
    var isMoltres=isFurySpecies(u.species);
    var moltresDmgMul=isMoltres?soulMul*sacrificeMul:1;
    var moltresRateMul=1;
    if(fury){
      moltresDmgMul*=(1+FURY_DMG_BONUS)*
        (1+((opts&&opts.moltresFuryDmgPerMoltres)||0)*moltresTotal);
      if(superior){
        moltresDmgMul*=1+MOLTRES_SUPERIOR_BONUS;
        moltresRateMul*=1+MOLTRES_SUPERIOR_BONUS;
      }
      if(moltresTotal>=5)
        moltresRateMul*=1+((opts&&opts.moltresFurySpeedWithFive)||0);
    }
    var furyCrit=0;
    if(isFurySpecies(u.species)){
      [[1,0],[-1,0],[0,1],[0,-1]].forEach(function(dir){
        if(furyCenters[key(u.c+dir[0],u.r+dir[1])])furyCrit=FURY_CRIT_BONUS;
      });
    }
    out[k]={
      fury:fury, superior:superior, souls:isMoltres?souls:0,
      furyNeighbors:furyNeighbors[k]||0,
      extraTargets:furyNeighbors[k]||0, furyCritChance:furyCrit,
      furySplash:fury?FURY_SPLASH:null,
      dmgMul:(1+supportDmg)*(1+alignDmg)*moltresDmgMul,
      rateMul:(1+supportRate)*(1+alignRate)*moltresRateMul*
        ((u.celebiRateDebuffUntil||0)>((opts&&opts.time)||0)?0.80:1),
      supportDmg:supportDmg,supportRate:supportRate,
      alignDmg:alignDmg,alignRate:alignRate,alignSize:alignSize,
      alignH:alignH,alignV:alignV,harmony:harmony,
      harmonySplash:harmony?HARMONY_SPLASH:null,
      buffed:supportDmg>0||supportRate>0,
      isSupport:!silenced&&!!sp.support
    };
  });
  out._lines=lines;
  return out;
}

/* ===== MR. MIME: CÓPIA, CARTAS DE BARALHO E ARMADILHA =====
   Período de 1 minuto (onda/minuto adaptado): cada cópia rende
   1 carta; com 3 cartas (2 com Objetivo do Palco) ao fim do
   período, o próximo período tem +20% de dano do time e +10%
   de ganho de mana. Cópia é unidade enfraquecida. */

/* ===== MAGNEMITE ENGENHEIRO: VÍNCULO E PEÇAS =====
   Vínculo = componente ortogonal de Magnemites épicos (cópia do
   Mr. Mime de um Magnemite também conta, pois vira a espécie).
   Peça: ao surgir o primeiro Magnemite e a cada 30s (talento
   fileira 1), num Magnemite aleatório + vizinhos Magnemites. */
function createEngineerState(deck){
  return {inDeck:(deck||[]).some(function(idx){return isEngineerSpecies(idx);}),
    nextPartAt:null,partsLaunched:0};
}
function engineerUnits(board){
  return Object.keys(board||{}).map(function(k){return board[k];})
    .filter(function(u){return u&&isEngineerSpecies(u.species);});
}
function engineerLinkInfo(board,u,tb,level){
  if(!u||!isEngineerSpecies(u.species))
    return {size:0,connections:0,bonus:0,dmgMul:1,critDmgMul:1,phalanx:false};
  var seen={}, queue=[u], comp=[];
  seen[u.c+","+u.r]=true;
  while(queue.length){
    var cur=queue.shift(); comp.push(cur);
    [[1,0],[-1,0],[0,1],[0,-1]].forEach(function(dir){
      var nk=(cur.c+dir[0])+","+(cur.r+dir[1]);
      var nb=(board||{})[nk];
      if(nb&&!seen[nk]&&isEngineerSpecies(nb.species)){
        seen[nk]=true;queue.push(nb);
      }
    });
  }
  var size=comp.length;
  var maxCounted=(tb&&tb.engineerMaxAt)?Math.max(0,tb.engineerMaxAt-1):12;
  var connections=Math.min(Math.max(0,size-1),maxCounted);
  var bonus=connections*magnemiteStats(level||1).linkPct;
  var phalanx=!!(tb&&tb.engineerPhalanx&&size>=13);
  if(phalanx)bonus*=1.30;
  return {size:size,connections:connections,bonus:bonus,
    dmgMul:1+bonus,critDmgMul:phalanx?1.05:1,phalanx:phalanx,
    units:comp};
}
function consumeEngineerShield(u){
  if(!u||!(u.engineerShield>0))return false;
  u.engineerShield--;
  u.pop=Math.max(u.pop||0,0.8);
  return true;
}
function launchEngineerPart(state,board,tb,time,rng,opts){
  opts=opts||{}; rng=rng||Math.random;
  var units=engineerUnits(board);
  if(!units.length||!tb||!tb.engineerPart)return null;
  var pool=opts.exclude?units.filter(function(u){return u!==opts.exclude;}):units;
  if(!pool.length)pool=units;
  var target=pool[Math.floor(rng()*pool.length)];
  var affected=[target];
  [[1,0],[-1,0],[0,1],[0,-1]].forEach(function(dir){
    var nb=(board||{})[(target.c+dir[0])+","+(target.r+dir[1])];
    if(nb&&isEngineerSpecies(nb.species))affected.push(nb);
  });
  affected.forEach(function(u){
    if(tb.engineerPart==="area")u.engineerAreaUntil=(time||0)+10;
    else if(tb.engineerPart==="rate")u.engineerRateUntil=(time||0)+10;
    u.pop=Math.max(u.pop||0,0.8);
  });
  var shield=false, leveled=false;
  if(tb.engineerShieldChance&&rng()<tb.engineerShieldChance){
    target.engineerShield=Math.min(2,(target.engineerShield||0)+1);
    shield=true;
  }
  if(tb.engineerPartLevelChance&&target.stage<FUSION_MAX-1&&
     rng()<tb.engineerPartLevelChance){
    target.stage++;target.pop=1;leveled=true;
  }
  if(state)state.partsLaunched=(state.partsLaunched||0)+1;
  if(leveled&&opts.zapdos)
    zapdosFusionEvent(board,opts.zapdos.state,opts.zapdos.tb,
      {c:target.c,r:target.r},{excludeUnit:target,
        involvedZapdos:false,time:opts.zapdos.time||time||0,rng:rng});
  var ev={target:target,affected:affected,kind:tb.engineerPart,
    shield:shield,leveled:leveled,ricochet:null};
  if(!opts.noRicochet&&tb.engineerRicochetChance&&units.length>1&&
     rng()<tb.engineerRicochetChance){
    ev.ricochet=launchEngineerPart(state,board,tb,time,rng,
      {noRicochet:true,exclude:target,zapdos:opts.zapdos});
  }
  return ev;
}
function stepEngineerState(state,board,tb,time,rng,opts){
  if(!state||!tb||!tb.engineerPart)return null;
  if(!engineerUnits(board).length){state.nextPartAt=null;return null;}
  if(state.nextPartAt===null||state.nextPartAt===undefined||
     time>=state.nextPartAt){
    var ev=launchEngineerPart(state,board,tb,time,rng,opts||{});
    state.nextPartAt=time+30;
    return ev;
  }
  return null;
}
function engineerBossAppeared(state,board,tb,time,rng,opts){
  rng=rng||Math.random;
  if(!tb||!tb.engineerBossPartChance)return null;
  if(rng()>=tb.engineerBossPartChance)return null;
  return launchEngineerPart(state,board,tb,time,rng,opts||{});
}
function engineerFusionPart(state,board,tb,time,rng,opts){
  if(!tb||!tb.engineerFusionPart)return null;
  return launchEngineerPart(state,board,tb,time,rng,opts||{});
}
function createMimeState(deck){
  return {inDeck:(deck||[]).some(function(idx){return isHarlequinSpecies(idx);}),
    cards:0,nextPeriodAt:60,bonusUntil:0,traps:[]};
}
function mimeCopyCount(board){
  return Object.keys(board||{}).filter(function(k){
    return !!(board[k]&&board[k].mimeCopy);}).length;
}
function mimeCritDmgMul(board,tb){
  if(!tb||!tb.mimeCritArt)return 1;
  var n=mimeCopyCount(board);
  return (n===0||n>3)?1.25:1;
}
function gainMimeCard(state,tb,summonCostValue,rng){
  if(!state)return {cards:0,extra:false,mana:0};
  rng=rng||Math.random;
  state.cards=(state.cards||0)+1;
  var extra=false;
  if(tb&&tb.mimeExtraCardChance&&rng()<tb.mimeExtraCardChance){
    state.cards++;extra=true;
  }
  var mana=0;
  if(tb&&tb.mimeCardsToMana&&state.cards>=tb.mimeCardsToMana){
    state.cards-=tb.mimeCardsToMana;
    mana=Math.min(200,summonCostValue||0);
  }
  return {cards:state.cards,extra:extra,mana:mana};
}
function revertMimeCopy(u){
  if(!u||!u.mimeCopy)return false;
  u.species=harlequinSpeciesIdx();
  delete u.mimeCopy;
  u.zapdosCharges=0;u.zapdosExtra=false;
  u.iceSign=false;u.iceKing=false;
  u.lord=false;u.empoweredUntil=0;u.empowerKind=null;u.infectedUntil=0;
  u.powerOrbs=0;u.equilibriumSphereUntil=0;
  u.oracle=undefined;
  clearGiratinaPhoenixUnit(u);
  u.aegislashColor=null;
  u.pop=Math.max(u.pop||0,0.8);
  return true;
}
function canMimeCopy(src,tgt,tb){
  if(!src||!tgt||src===tgt||src.mimeCopy)return false;
  if(src.iceFrozen||tgt.iceFrozen)return false;
  if(!isHarlequinSpecies(src.species))return false;
  /* Outro Mr. Mime não é alvo de cópia: dois Mr. Mime do mesmo
     nível fundem normalmente (fusão normal), no jogador, no bot
     e no cooperativo. */
  if(tgt.species===src.species)return false;
  /* 2.52: Mime Jr. do MESMO nível não é alvo de Transformar —
     esse par funde pela Mímica (Mime Jr. e Mew podem estar no
     mesmo deck). Com o talento de copiar nível inferior, um
     Mime Jr. abaixo do Mew continua podendo ser copiado. */
  if(isMimicSpecies(tgt.species)&&tgt.stage===src.stage)return false;
  if(tgt.stage===src.stage)return true;
  return !!(tb&&tb.mimeCopyLower&&tgt.stage<src.stage);
}
function applyMimeCopy(board,fromKey,toKey,opts){
  opts=opts||{};
  var src=board[fromKey], tgt=board[toKey];
  if(!canMimeCopy(src,tgt,opts.tb))return null;
  var copiedSpecies=tgt.species;
  src.stage=tgt.stage;
  src.species=copiedSpecies;
  src.mimeCopy={level:opts.targetLevel||7,
    cardLevel:opts.targetCardLevel||1,
    reduction:mrMimeStats(opts.level||7).copyReduction,
    expiresAt:(opts.tb&&opts.tb.mimeCopyReturn)
      ?(opts.time||0)+opts.tb.mimeCopyReturn:0};
  src.pop=1;
  if(isBlizzardSpecies(copiedSpecies))
    initArticunoUnit(src,opts.articunoTb||emptyTalentBonuses(),opts.time||0);
  initZapdosUnit(src);
  initZubatUnit(src,opts.time||0,opts.targetLevel||7);
  src.lord=false;src.empoweredUntil=0;src.empowerKind=null;
  src.powerOrbs=undefined;src.equilibriumSphereUntil=undefined;
  initMewtwoUnit(src,opts.mewtwoTb||emptyTalentBonuses());
  src.oracle=undefined;
  initXerneasUnit(src,opts.xerneasTb||emptyTalentBonuses());
  clearGiratinaPhoenixUnit(src);
  initGiratinaUnit(src);initPhoenixUnit(src);
  initAegislashUnit(src,Math.random,tgt.aegislashColor);
  if(isPhoenixSpecies(copiedSpecies)&&tgt.phoenixEgg)src.phoenixEgg=true;
  return {unit:src,copiedSpecies:copiedSpecies,stage:src.stage,
    reduction:src.mimeCopy.reduction};
}
function applyMimeHammer(enemies,damageFn,time,rng,ownerSide){
  rng=rng||Math.random;
  var alive=(enemies||[]).filter(function(e){
    return e&&!e.dead&&e.hp>0&&coopCanTarget(ownerSide||null,e);});
  if(!alive.length)return null;
  var target=alive[Math.floor(rng()*alive.length)];
  var cap=target.kind==="boss"?0.03:target.kind==="miniboss"?0.05:0.10;
  var dmg=Math.min(target.hp*0.10,target.maxHp*cap);
  alive.slice().forEach(function(e){
    if(e===target)damageFn(e,dmg,"psychic");
    else if(Math.hypot(e.x-target.x,e.y-target.y)<=90)
      damageFn(e,dmg*0.5,"psychic");
  });
  return {target:target,dmg:dmg};
}
function addMimeTrap(state,time,pathLength,rng){
  if(!state)return null;
  rng=rng||Math.random;
  var trap={dist:(pathLength||1000)*(0.15+rng()*0.7),
    until:(time||0)+15};
  state.traps=state.traps||[];
  state.traps.push(trap);
  return trap;
}
function stepMimeState(state,board,enemies,time,tb){
  if(!state)return {bonus:false,reverted:[],trapped:0};
  var out={bonus:false,reverted:[],trapped:0};
  while(time>=(state.nextPeriodAt||60)){
    var goal=(tb&&tb.mimeCardGoal)||3;
    if((state.cards||0)>=goal){
      state.bonusUntil=state.nextPeriodAt+60;
      out.bonus=true;
    }
    state.cards=0;
    state.nextPeriodAt=(state.nextPeriodAt||60)+60;
  }
  Object.keys(board||{}).forEach(function(k){
    var u=board[k];
    if(u&&u.mimeCopy&&u.mimeCopy.expiresAt&&time>=u.mimeCopy.expiresAt){
      revertMimeCopy(u);out.reverted.push(u);
    }
  });
  state.traps=(state.traps||[]).filter(function(t){return time<t.until;});
  state.traps.forEach(function(trap){
    (enemies||[]).forEach(function(e){
      if(e&&!e.dead&&!e.mimeTrapHit&&(e.dist||0)>=trap.dist){
        e.mimeTrapHit=true;
        e.mimeArmorUntil=time+2;
        e.mimeSilenceUntil=time+2;
        out.trapped++;
      }
    });
  });
  return out;
}

/* ===== XERNEAS: INVOCAÇÃO, SUBSTITUIÇÃO, ORÁCULO E ESPÍRITOS =====
   Motor compartilhado do jogador, bot do PvP e parceiro do
   cooperativo (adaptador "side", mesmo padrão do Mewtwo/Zubat):
   - Invocação: UMA vez por fusão concluída envolvendo o Xerneas
     (consumido na fusão OU surgindo como resultado; a Bênção do
     Celebi sobre ele também conta). Invoca unidade aleatória do
     deck em casa VAZIA aleatória: classe de 1 até a do Xerneas
     envolvido, quase sempre 1 (Aprimorada garante fusão 2+).
     Invocação Múltipla com Oráculo consumido invoca 2. Sem casa
     vazia, nada é invocado (o tabuleiro nunca lota por ele).
   - Substituição: sem nível de mana; tocar na foto no dock
     transforma uma carta em outra aleatória do deck, mesma
     classe de fusão. SEM o talento Invocação Aprimorada, o alvo
     é QUALQUER carta aleatória do tabuleiro. COM a Aprimorada
     (texto do talento: "transforma um Xerneas aleatório da
     classe de fusão mais alta"), o alvo é SOMENTE um Xerneas
     de verdade em campo, da maior classe — nunca a unidade
     invocada por ele nem outra carta; sem Xerneas em campo,
     não há alvo e a recarga NÃO é consumida. Recarga 34s −1s por
     nível; Múltipla permite 3 usos seguidos antes da recarga.
   - Oráculo: com talento da fileira 1, cada Xerneas que surge
     tem 30% de virar Oráculo (sprite de chifres brilhando).
   - Maldição/Bênção: ao surgir Xerneas, 20% (Oráculo: 100%) de
     mexer no custo da próxima invocação paga — Bênção −30% a
     sua; Maldição +20% a do oponente no PvP e −20% a sua em
     campanha/cooperativo (não há oponente invocando). Pendências
     acumulam com piso/teto e são consumidas só na invocação paga.
   - Espíritos (máx. 40): Oráculo consumido em fusão rende
     espíritos iguais à classe de fusão dele; Bênção sobre
     Oráculo rende 1. Dádiva/Ira/União usam esse total.
   side = {board, deck, tb, tbFor(idx), levelOf(idx), time(),
     mode, placeUnit(c,r,species,stage), float(unit,text,color),
     burst(unit,color), sendCross(event), damageFlames(n,dmg),
     slowMonsters(dur), rng} */
function createXerneasState(deck){
  return {inDeck:(deck||[]).some(function(idx){return isSummonerSpecies(idx);}),
    cdUntil:0,substitutionUses:0,spirits:0,nextCostMul:1,
    giftUntil:0,giftPct:0,critBuffUntil:0,critDebuffUntil:0,
    rateDebuffUntil:0,lastInvokedId:0,nextInvokedId:1,
    invocations:0,substitutions:0,oracles:0};
}
/* Xerneas de verdade: cópia do Mr. Mime NÃO é Xerneas para a
   Invocação (1.89) — copiar não invoca, não vira Oráculo e não
   dispara Maldição/Bênção; só a fusão envolvendo um Xerneas de
   verdade invoca. */
function isRealSummonerUnit(u){
  return !!(u&&isSummonerSpecies(u.species)&&!u.mimeCopy);
}
function initXerneasUnit(u,tb,rng){
  if(!u)return u;
  rng=rng||Math.random;
  if(u.mimeCopy){u.oracle=false;return u;}
  if(isSummonerSpecies(u.species)&&u.oracle===undefined)
    u.oracle=!!(tb&&tb.xerneasOracle&&rng()<0.30);
  if(!isSummonerSpecies(u.species))u.oracle=false;
  return u;
}
function xerneasGiftMul(state,time){
  return state&&time<(state.giftUntil||0)?1+(state.giftPct||0):1;
}
function xerneasRateMul(state,time){
  return state&&time<(state.rateDebuffUntil||0)?0.65:1;
}
/* União com a Natureza: dano crítico +30% do time e −15% do
   oponente (não é chance de crítico). */
function xerneasCritDmgMul(state,time){
  var mul=1;
  if(state&&time<(state.critBuffUntil||0))mul*=1.30;
  if(state&&time<(state.critDebuffUntil||0))mul*=0.85;
  return mul;
}
function xerneasSummonCost(base,state){
  var mul=state?(state.nextCostMul||1):1;
  return Math.max(1,Math.round(base*mul));
}
function xerneasConsumeSummonCost(state){
  if(state)state.nextCostMul=1;
}
function xerneasEmptyCells(board){
  var out=[];
  for(var r=0;r<ROWS;r++)for(var c=0;c<COLS;c++)
    if(!board[key(c,r)])out.push({c:c,r:r});
  return out;
}
/* Classe da invocada: de 1 até a classe do Xerneas envolvido
   na fusão, quase sempre 1. Aprimorada garante fusão 2+. */
function xerneasRollStage(tb,rng,maxStage){
  maxStage=Math.max(0,Math.min(6,maxStage||0));
  var roll=rng(), stage=0;
  if(tb&&tb.xerneasImproved){
    stage=roll<0.03?3:roll<0.18?2:1;
    return Math.min(Math.max(1,maxStage),stage);
  }
  if(roll<0.02)stage=2;
  else if(roll<0.12)stage=1;
  return Math.min(maxStage,stage);
}
function xerneasTriggerGift(side){
  var st=side.state,tb=side.tb;
  if(!tb||!tb.xerneasGift||!(st.spirits>0))return false;
  st.giftPct=0.02*Math.min(40,st.spirits);
  st.giftUntil=side.time()+10+0.5*Math.min(40,st.spirits);
  return true;
}
function xerneasTriggerWrathSlow(side){
  var st=side.state,tb=side.tb;
  if(!tb||!tb.xerneasWrath)return false;
  var dur=5+0.3*Math.min(40,st.spirits||0);
  if(side.mode==="pvp")side.sendCross({kind:"wrathSlow",dur:dur});
  else if(side.slowMonsters)side.slowMonsters(dur);
  return true;
}
function xerneasGainSpirits(side,amount){
  var st=side.state,tb=side.tb;
  if(!amount||amount<=0)return 0;
  var before=st.spirits||0;
  st.spirits=Math.min(40,before+amount);
  var gained=st.spirits-before;
  if(tb&&tb.xerneasUnion){
    /* Só com mais de 10 espíritos acumulados. */
    if(st.spirits>10&&gained>0){
      st.critBuffUntil=side.time()+8;
      if(side.mode==="pvp")side.sendCross({kind:"unionCrit",dur:8});
    }
  }
  return gained;
}
/* Surgimento de unidade: Maldição/Bênção ao surgir Xerneas e a
   chance da Dádiva (10+ espíritos) ao surgir qualquer unidade.
   Unidade invocada pelo próprio Xerneas não rola a Dádiva aqui
   (ela já dispara pela invocação), para não duplicar. */
function xerneasOnUnitAppeared(side,unit,opts){
  opts=opts||{};
  if(!side||!side.state||!unit)return null;
  if(unit._xerneasAppeared&&!opts.force)return null;
  unit._xerneasAppeared=true;
  var st=side.state,tb=side.tb,rng=side.rng||Math.random;
  var out={curse:false,blessing:false,gift:false,
    oracle:!!(unit.oracle&&isRealSummonerUnit(unit))};
  if(out.oracle)st.oracles=(st.oracles||0)+1;
  if(isRealSummonerUnit(unit)&&tb&&(tb.xerneasCurse||tb.xerneasBlessing)){
    var chance=unit.oracle?1:0.20;
    if(tb.xerneasBlessing&&rng()<chance){
      st.nextCostMul=Math.max(0.70,(st.nextCostMul||1)*0.70);
      out.blessing=true;
      side.float(unit,"🌿 Bênção: próxima invocação −30%","#7ee787");
    }
    if(tb.xerneasCurse&&rng()<chance){
      out.curse=true;
      if(side.mode==="pvp"){
        side.sendCross({kind:"curse",mul:1.20});
        side.float(unit,"🌑 Maldição: oponente +20%","#c084fc");
      }else{
        st.nextCostMul=Math.max(0.70,(st.nextCostMul||1)*0.80);
        side.float(unit,"🌑 Espíritos: próxima invocação −20%","#c084fc");
      }
    }
  }
  if(!opts.fromInvocation&&!unit.mimeCopy&&tb&&tb.xerneasGift&&(st.spirits||0)>=10&&
     rng()<0.20&&xerneasTriggerGift(side)){
    out.gift=true;
    side.float(unit,"✨ Dádiva Ancestral!","#ffe066");
  }
  return out;
}
function xerneasInvokeOne(side,maxStage){
  var st=side.state,tb=side.tb,rng=side.rng||Math.random;
  var empties=xerneasEmptyCells(side.board);
  if(!empties.length||!side.deck||!side.deck.length)return null;
  var cell=empties[Math.floor(rng()*empties.length)];
  var species=side.deck[Math.floor(rng()*side.deck.length)];
  var stage=xerneasRollStage(tb,rng,maxStage);
  var unit=side.placeUnit(cell.c,cell.r,species,stage);
  if(!unit)return null;
  unit.xerneasInvokedId=st.nextInvokedId++;
  st.lastInvokedId=unit.xerneasInvokedId;
  st.invocations=(st.invocations||0)+1;
  side.burst(unit,"#4cc96f");
  side.float(unit,"🦌✨","#7ee787");
  xerneasOnUnitAppeared(side,unit,{fromInvocation:true});
  /* Dádiva/Ira disparam pela invocação (uma vez por unidade). */
  if(xerneasTriggerGift(side))
    side.float(unit,"✨ Dádiva +"+Math.round(st.giftPct*100)+"% dano","#ffe066");
  if(tb&&tb.xerneasWrath){
    var flames=stage+1;
    var idx=summonerSpeciesIdx();
    var dmg=xerneasStats(side.levelOf(idx)).dmg*0.6*
      (1+0.01*Math.min(40,st.spirits||0));
    if(side.mode==="pvp")side.sendCross({kind:"flames",count:flames,dmg:dmg});
    else if(side.damageFlames)side.damageFlames(flames,dmg);
    side.float(unit,"🔥 Ira Ancestral ×"+flames,"#ffb84d");
  }
  return unit;
}
/* Fusão concluída envolvendo o Xerneas. consumed = unidades
   consumidas (antes de apagar), result = unidade resultante
   (ou alvo da Bênção, com opts.bless=true). */
function xerneasOnFusion(side,consumed,result,opts){
  opts=opts||{};
  if(!side||!side.state)return null;
  var st=side.state,tb=side.tb;
  consumed=consumed||[];
  var involved=consumed.some(function(u){
      return isRealSummonerUnit(u);})||
    isRealSummonerUnit(result);
  if(!involved)return null;
  var oracleConsumed=consumed.filter(function(u){
    return isRealSummonerUnit(u)&&u.oracle;});
  var spiritsGained=0;
  if(opts.bless){
    if(isRealSummonerUnit(result)&&result.oracle)
      spiritsGained=xerneasGainSpirits(side,1);
  }else if(oracleConsumed.length){
    var amount=oracleConsumed.reduce(function(sum,u){
      return sum+fusionLevel(u.stage);},0);
    spiritsGained=xerneasGainSpirits(side,amount);
    if(tb&&tb.xerneasWrath)xerneasTriggerWrathSlow(side);
  }
  if(spiritsGained>0&&result)
    side.float(result,"✨ +"+spiritsGained+" espírito"+
      (spiritsGained>1?"s":"")+" ("+st.spirits+"/40)","#a7f3d0");
  if(result)xerneasOnUnitAppeared(side,result,{});
  var count=(tb&&tb.xerneasMultiple&&oracleConsumed.length&&!opts.bless)?2:1;
  var maxStage=Math.max(isRealSummonerUnit(result)?result.stage:0,
    consumed.reduce(function(m,u){
      return isRealSummonerUnit(u)?Math.max(m,u.stage):m;},0));
  var invoked=[];
  for(var i=0;i<count;i++){
    var unit=xerneasInvokeOne(side,maxStage);
    if(unit)invoked.push(unit);
  }
  if(!invoked.length&&result)
    side.float(result,"🦌 Sem casa vazia para invocar","#ffd166");
  return {invoked:invoked,spiritsGained:spiritsGained,
    oracleConsumed:oracleConsumed.length};
}
function xerneasSubstitutionTarget(side){
  var tb=side.tb,rng=side.rng||Math.random;
  var units=Object.keys(side.board).map(function(k){return side.board[k];})
    .filter(Boolean);
  if(!units.length)return null;
  /* Com Invocação Aprimorada: SOMENTE o próprio Xerneas (de
     verdade, não cópia do Mr. Mime), aleatório entre os da
     classe de fusão mais alta — nunca outra carta. */
  if(tb&&tb.xerneasImproved){
    var xerneas=units.filter(function(u){return isRealSummonerUnit(u);});
    if(!xerneas.length)return null;
    var maxStage=Math.max.apply(null,xerneas.map(function(u){return u.stage;}));
    var top=xerneas.filter(function(u){return u.stage===maxStage;});
    return top[Math.floor(rng()*top.length)];
  }
  /* Sem o talento: qualquer carta aleatória do tabuleiro. */
  return units[Math.floor(rng()*units.length)];
}
function xerneasSubstitutionStatus(side){
  var st=side.state;
  var cdLeft=Math.max(0,(st.cdUntil||0)-side.time());
  if(cdLeft<=0&&st.substitutionUses>0&&
     !(side.tb&&side.tb.xerneasMultiple&&st.substitutionUses<3))
    st.substitutionUses=0;
  return {ready:cdLeft<=0,cdLeft:cdLeft,
    uses:st.substitutionUses||0,
    target:cdLeft<=0?xerneasSubstitutionTarget(side):null};
}
function xerneasTransformUnit(side,unit){
  var rng=side.rng||Math.random;
  var choices=(side.deck||[]).filter(function(idx){
    return idx!==unit.species;});
  if(!choices.length)choices=(side.deck||[]).slice();
  if(!choices.length)return null;
  var species=choices[Math.floor(rng()*choices.length)];
  var fromSpecies=unit.species;
  delete unit.xerneasInvokedId;
  unit.species=species;
  delete unit.mimeCopy;
  unit.oracle=undefined;
  unit.iceSign=false;unit.iceKing=false;unit.frostStacks=0;
  unit.zapdosCharges=0;unit.zapdosExtra=false;
  unit.lord=false;unit.empoweredUntil=0;unit.empowerKind=null;
  unit.infectedUntil=0;unit.powerOrbs=undefined;
  unit.equilibriumSphereUntil=undefined;
  unit.engineerShield=0;unit.engineerAreaUntil=0;unit.engineerRateUntil=0;
  unit.heroBubbleUntil=0;unit.heroBubbleKind=null;
  clearGiratinaPhoenixUnit(unit);
  unit.cool=0;unit.pop=1;
  var tbFor=side.tbFor||function(){return emptyTalentBonuses();};
  if(isBlizzardSpecies(species))
    initArticunoUnit(unit,tbFor(species),side.time());
  initZapdosUnit(unit);
  initZubatUnit(unit,side.time(),side.levelOf(species));
  initMewtwoUnit(unit,tbFor(species));
  initXerneasUnit(unit,side.tb,rng);
  initGiratinaUnit(unit);initPhoenixUnit(unit);
  unit.aegislashColor=null;initAegislashUnit(unit,rng);
  side.burst(unit,"#4cc96f");
  side.float(unit,"🦌 Substituição!","#7ee787");
  /* Substituição não invoca nem ativa os outros talentos:
     marca como já surgida para não rolar Bênção/Maldição/Dádiva. */
  unit._xerneasAppeared=true;
  return {unit:unit,fromSpecies:fromSpecies,toSpecies:species};
}
function xerneasUseSubstitution(side){
  var st=side.state,tb=side.tb;
  var status=xerneasSubstitutionStatus(side);
  if(!status.ready)return {ok:false,reason:"cd",cdLeft:status.cdLeft};
  if(!status.target)return {ok:false,reason:"no-target"};
  var result=xerneasTransformUnit(side,status.target);
  if(!result)return {ok:false,reason:"no-target"};
  st.substitutions=(st.substitutions||0)+1;
  st.substitutionUses=(st.substitutionUses||0)+1;
  var maxUses=(tb&&tb.xerneasMultiple)?3:1;
  if(st.substitutionUses>=maxUses){
    var idx=summonerSpeciesIdx();
    st.cdUntil=side.time()+xerneasStats(side.levelOf(idx)).substitutionCd;
    st.substitutionUses=0;
  }
  if(tb&&tb.xerneasWrath&&(st.spirits||0)>=10)
    xerneasTriggerWrathSlow(side);
  result.ok=true;
  result.usesLeft=Math.max(0,maxUses-(st.substitutionUses||0));
  result.cdLeft=Math.max(0,(st.cdUntil||0)-side.time());
  return result;
}
/* Efeito cruzado recebido do oponente (PvP): valores sempre
   validados/clampados, venham do bot ou do broadcast online. */
function xerneasApplyRecipient(side,event){
  if(!side||!side.state||!event)return null;
  var st=side.state,time=side.time();
  if(event.kind==="curse"){
    var mul=Math.max(1,Math.min(1.5,+event.mul||1.2));
    st.nextCostMul=Math.min(1.20,(st.nextCostMul||1)*mul);
    return {kind:"curse",nextCostMul:st.nextCostMul};
  }
  if(event.kind==="wrathSlow"){
    var dur=Math.max(0,Math.min(20,+event.dur||5));
    st.rateDebuffUntil=Math.max(st.rateDebuffUntil||0,time+dur);
    return {kind:"wrathSlow",dur:dur};
  }
  if(event.kind==="unionCrit"){
    var cdur=Math.max(0,Math.min(12,+event.dur||8));
    st.critDebuffUntil=Math.max(st.critDebuffUntil||0,time+cdur);
    return {kind:"unionCrit",dur:cdur};
  }
  if(event.kind==="flames"){
    var count=Math.max(0,Math.min(7,Math.floor(+event.count||0)));
    var dmg=Math.max(0,Math.min(5000,+event.dmg||0));
    if(count&&dmg&&side.damageFlames)side.damageFlames(count,dmg);
    return {kind:"flames",count:count,dmg:dmg};
  }
  return null;
}
function xerneasSnapshot(state,time){
  if(!state)return null;
  return {inDeck:!!state.inDeck,
    cdIn:Math.max(0,(state.cdUntil||0)-time),
    uses:state.substitutionUses||0,
    spirits:state.spirits||0,
    nextCostMul:state.nextCostMul||1,
    giftIn:Math.max(0,(state.giftUntil||0)-time),
    giftPct:state.giftPct||0,
    critBuffIn:Math.max(0,(state.critBuffUntil||0)-time),
    critDebuffIn:Math.max(0,(state.critDebuffUntil||0)-time),
    rateDebuffIn:Math.max(0,(state.rateDebuffUntil||0)-time),
    lastInvokedId:state.lastInvokedId||0,
    nextInvokedId:state.nextInvokedId||1};
}
function xerneasRestoreSnapshot(state,snap,time){
  if(!state||!snap)return state;
  state.inDeck=!!snap.inDeck;
  state.cdUntil=time+Math.max(0,+snap.cdIn||0);
  state.substitutionUses=Math.max(0,Math.min(3,+snap.uses||0));
  state.spirits=Math.max(0,Math.min(40,+snap.spirits||0));
  state.nextCostMul=Math.max(0.70,Math.min(1.20,+snap.nextCostMul||1));
  state.giftUntil=time+Math.max(0,+snap.giftIn||0);
  state.giftPct=Math.max(0,Math.min(0.8,+snap.giftPct||0));
  state.critBuffUntil=time+Math.max(0,+snap.critBuffIn||0);
  state.critDebuffUntil=time+Math.max(0,+snap.critDebuffIn||0);
  state.rateDebuffUntil=time+Math.max(0,+snap.rateDebuffIn||0);
  state.lastInvokedId=+snap.lastInvokedId||0;
  state.nextInvokedId=Math.max(1,+snap.nextInvokedId||1);
  return state;
}
function xerneasView(state,time){
  if(!state)return null;
  return {inDeck:!!state.inDeck,spirits:state.spirits||0,
    gift:time<(state.giftUntil||0),
    critBuff:time<(state.critBuffUntil||0),
    critDebuff:time<(state.critDebuffUntil||0),
    rateDebuff:time<(state.rateDebuffUntil||0),
    nextCostMul:state.nextCostMul||1};
}
function xerneasSnapshotView(snap){
  if(!snap)return null;
  return {inDeck:!!snap.inDeck,spirits:snap.spirits||0,
    gift:(snap.giftIn||0)>0,critBuff:(snap.critBuffIn||0)>0,
    critDebuff:(snap.critDebuffIn||0)>0,
    rateDebuff:(snap.rateDebuffIn||0)>0,
    nextCostMul:snap.nextCostMul||1};
}

/* ===== ZAPDOS: CADEIA DE CARGAS E PROFESSOR =====
   Motor compartilhado do jogador, bot e cooperativo.
   - Ataque: primeiro da fila + 4 adicionais (metade do dano;
     carregado = dano total nos adicionais e +25% no ataque).
   - Carga: fusão/subida de fusão numa casa ao redor (8 direções,
     inclusive diagonais) dá 1 carga a cada Zapdos vizinho, sem
     contar a unidade que resultou/subiu naquela casa. Máximo =
     nível de fusão (1 na fusão 1 até 7 na coroa); carregado é
     cargas == nível de fusão. Reduzir a fusão perde 1 carga.
   - Professor (talento): surge ao lado do herói por 45s quando
     um Zapdos funde e não há Professor ativo; não ocupa casa e
     não ataca. Recebe 1 carga quando um Zapdos fica carregado
     (mesmo expirado, a carga fica bancada) e cada carga aumenta
     o dano de todos os Zapdos (4%, 0,5% após 80, teto +120%).
   - Tetos anti-quebra: Alta Tensão +60%, Cadeia Elétrica +60%
     nos adicionais, Professor +120%; bônus de tabuleiro somam
     (não multiplicam entre si). */
function createZapdosState(deck){
  return {inDeck:(deck||[]).some(function(idx){return isZapdosSpecies(idx);}),
    professorCharges:0,professorUntil:0,professorSummoned:0,
    chargesGained:0,overloads:0};
}
function initZapdosUnit(u,tb,rng){
  if(!u)return u;
  if(isZapdosSpecies(u.species)){
    if(typeof u.zapdosCharges!=="number"){
      u.zapdosCharges=(tb&&tb.zapdosSpareBatteries&&
        (rng||Math.random)()<0.35)?zapdosMaxCharges(u):0;
    }
    if(typeof u.zapdosExtra!=="boolean")u.zapdosExtra=false;
  }else{
    u.zapdosCharges=0;u.zapdosExtra=false;
  }
  return u;
}
function zapdosUnits(board){
  return Object.keys(board||{}).map(function(k){return board[k];})
    .filter(function(u){return u&&isZapdosSpecies(u.species);});
}
function zapdosMaxCharges(u){return u?fusionLevel(u.stage):1;}
function zapdosIsCharged(u){
  return !!(u&&isZapdosSpecies(u.species)&&
    (u.zapdosCharges||0)>=zapdosMaxCharges(u));
}
function zapdosProfessorActive(state,time){
  return !!(state&&time<(state.professorUntil||0));
}
function zapdosProfessorBonus(state,time){
  if(!zapdosProfessorActive(state,time))return 0;
  var n=Math.max(0,state.professorCharges||0);
  var bonus=n<=80?n*0.04:80*0.04+(n-80)*0.005;
  return Math.min(ZAPDOS_PROFESSOR_BONUS_CAP,bonus);
}
function zapdosChainSize(board,u){
  if(!u||!isZapdosSpecies(u.species))return 0;
  var seen={},queue=[u],count=0;
  seen[u.c+","+u.r]=true;
  while(queue.length&&count<8){
    var cur=queue.shift();count++;
    for(var dc=-1;dc<=1;dc++)for(var dr=-1;dr<=1;dr++){
      if(!dc&&!dr)continue;
      var nk=(cur.c+dc)+","+(cur.r+dr), nb=(board||{})[nk];
      if(nb&&!seen[nk]&&isZapdosSpecies(nb.species)){
        seen[nk]=true;queue.push(nb);
      }
    }
  }
  return Math.min(8,count);
}
function zapdosAttackInfo(board,state,u,tb,time){
  tb=tb||emptyTalentBonuses();
  var charged=zapdosIsCharged(u);
  var chargedCount=zapdosUnits(board).filter(zapdosIsCharged).length;
  var altaBonus=tb.zapdosHighVoltage
    ?Math.min(ZAPDOS_ALTA_TENSAO_CAP,chargedCount*0.06):0;
  var professorBonus=tb.zapdosProfessor
    ?zapdosProfessorBonus(state,time||0):0;
  var chainSize=zapdosChainSize(board,u);
  var chainBonus=tb.zapdosChain
    ?Math.min(ZAPDOS_CADEIA_BONUS_CAP,
      0.015*fusionLevel(u.stage)*chainSize):0;
  var extra=!!(charged&&u.stage>=FUSION_MAX-1&&u.zapdosExtra);
  return {charges:u.zapdosCharges||0,maxCharges:zapdosMaxCharges(u),
    charged:charged,extra:extra,chargedCount:chargedCount,
    altaBonus:altaBonus,professorBonus:professorBonus,
    professorCharges:state?(state.professorCharges||0):0,
    professorActive:zapdosProfessorActive(state,time||0),
    boardMul:1+altaBonus+professorBonus,
    chainSize:chainSize,chainBonus:chainBonus,
    chainFactor:(charged?1:0.5)*(1+chainBonus),
    chargedMul:(charged?1+ZAPDOS_CHARGED_DMG_BONUS:1)*(extra?1.20:1),
    lightningChance:tb.zapdosLightningChance||0};
}
function zapdosBankProfessorCharge(state,tb){
  if(!state||!tb||!tb.zapdosProfessor)return false;
  state.professorCharges=(state.professorCharges||0)+1;
  return true;
}
function zapdosGainCharge(board,state,u,tb,rng){
  rng=rng||Math.random;tb=tb||emptyTalentBonuses();
  var out={gained:false,extra:false,overloadedTo:null,lost:false,
    becameCharged:false,professorCharge:false,unit:u};
  if(!u||!isZapdosSpecies(u.species))return out;
  initZapdosUnit(u);
  var wasCharged=zapdosIsCharged(u);
  if((u.zapdosCharges||0)<zapdosMaxCharges(u)){
    u.zapdosCharges++;
    out.gained=true;
    if(state)state.chargesGained=(state.chargesGained||0)+1;
  }else if(tb.zapdosMegawatt&&u.stage>=FUSION_MAX-1&&wasCharged&&
           !u.zapdosExtra&&rng()<ZAPDOS_MEGAWATT_EXTRA_CHANCE){
    u.zapdosExtra=true;
    out.gained=true;out.extra=true;
    if(state)state.chargesGained=(state.chargesGained||0)+1;
  }else if(tb.zapdosOverload){
    var cands=zapdosUnits(board).filter(function(o){
      return o!==u&&(o.zapdosCharges||0)===0;});
    if(cands.length){
      var target=cands[Math.floor(rng()*cands.length)];
      var targetWas=zapdosIsCharged(target);
      target.zapdosCharges=1;target.pop=Math.max(target.pop||0,0.9);
      out.gained=true;out.overloadedTo=target;
      if(state){
        state.chargesGained=(state.chargesGained||0)+1;
        state.overloads=(state.overloads||0)+1;
      }
      if(!targetWas&&zapdosIsCharged(target)){
        out.becameCharged=true;
        out.professorCharge=zapdosBankProfessorCharge(state,tb);
      }
    }else out.lost=true;
  }else out.lost=true;
  if(out.gained&&!out.overloadedTo){
    u.pop=Math.max(u.pop||0,0.9);
    if(!wasCharged&&zapdosIsCharged(u)){
      out.becameCharged=true;
      out.professorCharge=zapdosBankProfessorCharge(state,tb);
    }
  }
  return out;
}
function zapdosFusionEvent(board,state,tb,cell,opts){
  opts=opts||{};tb=tb||emptyTalentBonuses();
  var rng=opts.rng||Math.random, time=opts.time||0;
  var out={chargedUnits:[],gains:[],professorSummoned:false,
    electrolysis:false,cleansed:[]};
  if(!board||!cell)return out;
  if(state&&tb.zapdosProfessor&&opts.involvedZapdos&&
     !zapdosProfessorActive(state,time)){
    state.professorUntil=time+ZAPDOS_PROFESSOR_DURATION;
    state.professorSummoned=(state.professorSummoned||0)+1;
    out.professorSummoned=true;
  }
  var adjacent=[];
  Object.keys(board).forEach(function(k){
    var u=board[k];
    if(!u||u===opts.excludeUnit||!isZapdosSpecies(u.species))return;
    if(Math.abs(u.c-cell.c)<=2&&Math.abs(u.r-cell.r)<=2)
      adjacent.push(u);
  });
  adjacent.forEach(function(u){
    var gain=zapdosGainCharge(board,state,u,tb,rng);
    out.gains.push(gain);
    if(gain.gained)out.chargedUnits.push(gain.overloadedTo||u);
  });
  if(tb.zapdosElectrolysis&&adjacent.length&&rng()<0.15){
    out.electrolysis=true;
    var target=opts.excludeUnit;
    if(target&&((target.frozenUntil||0)>time||(target.sleepUntil||0)>time||
       target.iceFrozen)){
      target.frozenUntil=0;target.sleepUntil=0;
      target.iceFrozen=false;target.iceFrozenBoss=null;
      target.pop=Math.max(target.pop||0,0.9);
      out.cleansed.push(target);
    }
  }
  return out;
}
function zapdosDemoteUnit(u){
  if(!u||!isZapdosSpecies(u.species))return false;
  initZapdosUnit(u);
  u.zapdosCharges=Math.max(0,(u.zapdosCharges||0)-1);
  if(u.stage<FUSION_MAX-1)u.zapdosExtra=false;
  return true;
}
function stepZapdosState(state,time){
  if(!state)return {professorExpired:false};
  var active=zapdosProfessorActive(state,time);
  var expired=!!state._professorWasActive&&!active;
  state._professorWasActive=active;
  return {professorExpired:expired,professorActive:active};
}
function zapdosView(state,time){
  if(!state)return null;
  return {inDeck:!!state.inDeck,
    professorCharges:state.professorCharges||0,
    professorActive:zapdosProfessorActive(state,time||0),
    professorLeft:Math.max(0,(state.professorUntil||0)-(time||0)),
    professorBonus:zapdosProfessorBonus(state,time||0)};
}
function zapdosSnapshot(state,time){return zapdosView(state,time);}
function zapdosSnapshotView(snap){
  if(!snap)return null;
  return {inDeck:!!snap.inDeck,
    professorCharges:snap.professorCharges||0,
    professorActive:!!snap.professorActive,
    professorLeft:snap.professorLeft||0,
    professorBonus:snap.professorBonus||0};
}
function restoreZapdosState(snap,deck,time){
  var state=createZapdosState(deck||[]);
  if(snap){
    state.inDeck=!!snap.inDeck;
    state.professorCharges=snap.professorCharges||0;
    state.professorUntil=(snap.professorActive&&snap.professorLeft>0)
      ?(time||0)+snap.professorLeft:0;
  }
  return state;
}
function playerZapdosContext(){
  if(!G)return null;
  if(!G.zapdos)G.zapdos=createZapdosState(META.deck);
  var idx=zapdosSpeciesIdx();
  return {state:G.zapdos,tb:idx>=0?talentBonuses(idx):emptyTalentBonuses(),
    time:G.time};
}
function notifyPlayerZapdosFusion(cell,excludeUnit,involvedZapdos){
  var ctx=playerZapdosContext(); if(!ctx)return null;
  var ev=zapdosFusionEvent(G.board,ctx.state,ctx.tb,cell,
    {excludeUnit:excludeUnit||null,involvedZapdos:!!involvedZapdos,
     time:G.time});
  if(ev.professorSummoned)
    addFloat(G.hero.x+42,G.hero.y-92,"🎓 Professor! ⚡"+
      (ctx.state.professorCharges||0),"#ffe94d",16);
  ev.chargedUnits.forEach(function(u){
    var ctr=cellCenter(u.c,u.r);
    burstFx(G.particles,ctr.x,ctr.y-10,"zapdos",8,{speed:170,size:5});
    addFloat(ctr.x,ctr.y-66,zapdosIsCharged(u)?"⚡":
      "⚡ "+(u.zapdosCharges||0)+"/"+zapdosMaxCharges(u),"#ffe94d",15);
  });
  /* Talentos de dano do Zapdos com sinal (1.91): sem isso Cadeia,
     Alta Tensão, Sobrecarga e Megawatt só mudavam número escondido
     e pareciam não funcionar. */
  ev.gains.forEach(function(gain){
    if(gain.overloadedTo){
      var o=cellCenter(gain.overloadedTo.c,gain.overloadedTo.r);
      addFloat(o.x,o.y-88,"🔋 Sobrecarga!","#7dd3fc",15);
    }
    if(gain.extra){
      var m=cellCenter(gain.unit?gain.unit.c:cell.c,
        gain.unit?gain.unit.r:cell.r);
      addFloat(m.x,m.y-88,"⚡ Megawatt +20%!","#ffe94d",15);
    }
    if(gain.becameCharged&&ctx.tb.zapdosHighVoltage){
      var info=zapdosAttackInfo(G.board,ctx.state,
        gain.overloadedTo||ev.chargedUnits[0],ctx.tb,G.time);
      if(info.altaBonus>0)
        addFloat(G.hero.x+42,G.hero.y-112,"🌩️ Alta Tensão +"+
          Math.round(info.altaBonus*100)+"%","#7dd3fc",15);
    }
  });
  if(ctx.tb.zapdosChain&&ev.chargedUnits.length){
    var cInfo=zapdosAttackInfo(G.board,ctx.state,
      ev.chargedUnits[0],ctx.tb,G.time);
    if(cInfo.chainBonus>0){
      var cc=cellCenter(ev.chargedUnits[0].c,ev.chargedUnits[0].r);
      addFloat(cc.x,cc.y-88,"⛓️ Cadeia +"+
        Math.round(cInfo.chainBonus*100)+"%","#7dd3fc",14);
    }
  }
  ev.cleansed.forEach(function(u){
    var ctr=cellCenter(u.c,u.r);
    addFloat(ctr.x,ctr.y-86,"🧪 Eletrólise!","#7dd3fc",15);
  });
  return ev;
}
/* ===== GIRATINA LENDÁRIO + CHARIZARD FÊNIX =====
   Motores compartilhados do jogador, bot do PvP e parceiro do
   cooperativo. Regras de cópia: cópia do Mr. Mime ataca como a
   espécie copiada com dano reduzido, mas NÃO conta para total de
   classes/marcas/Crepúsculo/Sombras do Giratina e NÃO gera Ovo
   nem Partículas do Charizard. */
function createGiratinaState(deck){
  var idx=giratinaSpeciesIdx();
  return {inDeck:idx>=0&&(deck||[]).indexOf(idx)>=0,shadows:[],
    nextTwilightAt:null,twilightActive:false,pactWaveKey:null,
    pactPendingMul:1,marksDistributed:0,shadowsCreated:0};
}
function createPhoenixState(deck){
  var idx=phoenixSpeciesIdx();
  return {inDeck:idx>=0&&(deck||[]).indexOf(idx)>=0,particles:0,
    eggsCreated:0,eggFusions:0};
}
function initGiratinaUnit(u){
  if(!u)return u;
  if(isGiratinaSpecies(u.species)){
    if(u.giratinaMarks===undefined)u.giratinaMarks=0;
    if(u.giratinaMarked===undefined)u.giratinaMarked=false;
  }else{
    u.giratinaMarks=0;u.giratinaMarked=false;
    u.giratinaOrigin=false;u.giratinaTwilight=false;
  }
  return u;
}
function initPhoenixUnit(u){
  if(!u)return u;
  if(!isPhoenixSpecies(u.species))u.phoenixEgg=false;
  else if(u.phoenixEgg===undefined)u.phoenixEgg=false;
  return u;
}
function clearGiratinaPhoenixUnit(u){
  if(!u)return u;
  u.giratinaMarks=0;u.giratinaMarked=false;
  u.giratinaOrigin=false;u.giratinaTwilight=false;
  u.giratinaNegSig=null;u.phoenixEgg=false;
  return u;
}
function isRealGiratinaUnit(u){
  return !!(u&&isGiratinaSpecies(u.species)&&!u.mimeCopy);
}
function isRealPhoenixUnit(u){
  return !!(u&&isPhoenixSpecies(u.species)&&!u.mimeCopy);
}
function giratinaUnits(board,realOnly){
  return Object.keys(board||{}).map(function(k){return board[k];})
    .filter(function(u){
      return realOnly?isRealGiratinaUnit(u):
        !!(u&&isGiratinaSpecies(u.species));
    });
}
function phoenixUnits(board,realOnly){
  return Object.keys(board||{}).map(function(k){return board[k];})
    .filter(function(u){
      return realOnly?isRealPhoenixUnit(u):
        !!(u&&isPhoenixSpecies(u.species));
    });
}
function giratinaTotal(board){
  return giratinaUnits(board,true).reduce(function(sum,u){
    return sum+fusionLevel(u.stage);
  },0);
}
function giratinaTopUnits(board,count){
  return giratinaUnits(board,true).slice().sort(function(a,b){
    return b.stage-a.stage||a.r-b.r||a.c-b.c;
  }).slice(0,count||6);
}
function giratinaInfo(board,tb){
  tb=tb||emptyTalentBonuses();
  var total=giratinaTotal(board);
  var twilight=!!tb.giratinaTwilight;
  return {total:total,twilightTalent:twilight,
    bonus20:total>=20,origin:total>=35&&!twilight,
    dmgMul:1+0.03*total+(total>=20?0.60:0)+
      (total>=35&&!twilight?1.00:0)};
}
function giratinaMarkBonus(u,tb){
  if(!u||!isRealGiratinaUnit(u))return 0;
  var marks=Math.max(0,u.giratinaMarks||0);
  if(!marks)return 0;
  if(tb&&tb.giratinaTwilight)
    return Math.min(marks,60)*0.04+Math.max(0,marks-60)*0.01;
  if(tb&&tb.giratinaAbsorption)
    return Math.min(marks,60)*0.055+Math.max(0,marks-60)*0.02;
  return 0;
}
function giratinaDamageMul(board,u,tb){
  if(!u||!isGiratinaSpecies(u.species))return 1;
  return giratinaInfo(board,tb).dmgMul*(1+giratinaMarkBonus(u,tb));
}
function giratinaRateMul(board,u,tb){
  if(!u||!isRealGiratinaUnit(u)||!tb||!tb.giratinaTwilight)return 1;
  return u.giratinaTwilight?1.30:1;
}
/* 1 projétil por nível de fusão (1–7): primeiro a 100%, os
   seguintes a 25% — total parecido com o de antes, sem
   multiplicar de novo pelo multiplicador exponencial da fusão.
   Cada um ricocheteia em até 4 inimigos a 40%. */
function giratinaProjectileFactors(stage){
  var n=Math.max(0,Math.min(6,stage||0))+1;
  var out=[1];
  for(var i=1;i<n;i++)out.push(0.25);
  return out;
}
function giratinaDistributeMarks(state,board,tb,amount,targets){
  amount=Math.max(0,Math.floor(amount||0));
  if(!amount)return {amount:0,targets:[]};
  if(state&&(state.pactPendingMul||1)>1){
    amount*=state.pactPendingMul;
    state.pactPendingMul=1;
  }
  var pool=(targets&&targets.length)?targets.slice():
    giratinaTopUnits(board,6);
  pool=pool.filter(isRealGiratinaUnit);
  if(!pool.length)return {amount:0,targets:[]};
  /* Maior classe primeiro; rodízio entre os de maior classe. */
  var maxStage=Math.max.apply(null,pool.map(function(u){return u.stage;}));
  if(!targets)pool=pool.filter(function(u){return u.stage===maxStage;});
  pool.sort(function(a,b){return b.stage-a.stage||a.r-b.r||a.c-b.c;});
  for(var i=0;i<amount;i++){
    var u=pool[i%pool.length];
    initGiratinaUnit(u);
    u.giratinaMarks=(u.giratinaMarks||0)+1;
    u.pop=Math.max(u.pop||0,0.85);
  }
  if(state)state.marksDistributed=(state.marksDistributed||0)+amount;
  return {amount:amount,targets:pool};
}
function giratinaOnFusion(state,board,tb,consumed,result){
  consumed=consumed||[];
  var marked=consumed.some(function(u){
    return isRealGiratinaUnit(u)&&u.giratinaMarked;
  });
  var existing=consumed.reduce(function(sum,u){
    return sum+(isRealGiratinaUnit(u)?(u.giratinaMarks||0):0);
  },0);
  if(result&&isRealGiratinaUnit(result)&&existing){
    initGiratinaUnit(result);
    result.giratinaMarks=(result.giratinaMarks||0)+existing;
  }
  consumed.forEach(function(u){
    if(u){u.giratinaMarked=false;u.giratinaMarks=0;}
  });
  if(marked&&tb&&tb.giratinaAbsorption)
    return giratinaDistributeMarks(state,board,tb,5);
  return {amount:0,targets:[]};
}
function giratinaOnBless(state,board,tb,target){
  if(!target||!isRealGiratinaUnit(target)||!target.giratinaMarked)
    return {amount:0,targets:[]};
  target.giratinaMarked=false;
  if(tb&&tb.giratinaAbsorption)
    return giratinaDistributeMarks(state,board,tb,5);
  return {amount:0,targets:[]};
}
function giratinaOnEnemyDeath(state,board,tb,enemy,waveKey,rng){
  rng=rng||Math.random;
  var out={marked:null,pact:null};
  if(!enemy||(enemy.kind!=="boss"&&enemy.kind!=="miniboss"))return out;
  if(tb&&tb.giratinaAbsorption){
    var units=giratinaUnits(board,true).filter(function(u){
      return !u.giratinaMarked;
    });
    if(units.length){
      var minStage=Math.min.apply(null,units.map(function(u){return u.stage;}));
      var pool=units.filter(function(u){return u.stage===minStage;});
      var marked=pool[Math.floor(rng()*pool.length)];
      marked.giratinaMarked=true;
      marked.pop=Math.max(marked.pop||0,0.95);
      out.marked=marked;
    }
  }
  if(enemy.kind==="boss"&&tb&&tb.giratinaPact&&state&&
     state.pactWaveKey!==waveKey){
    state.pactWaveKey=waveKey;
    var cands=Object.keys(board||{}).map(function(k){return board[k];})
      .filter(function(u){
        return u&&!isGiratinaSpecies(u.species)&&!u.mimeCopy&&u.stage>0;
      }).sort(function(a,b){return b.stage-a.stage||a.r-b.r||a.c-b.c;});
    var victim=cands[0]||null;
    if(victim){
      victim.stage--;
      victim.pop=Math.max(victim.pop||0,0.9);
      if(typeof zapdosDemoteUnit==="function")zapdosDemoteUnit(victim);
      state.pactPendingMul=3;
      out.pact={unit:victim,multiplier:3};
    }
  }
  return out;
}
function giratinaNegativeSignature(u,time){
  if(!u)return "";
  var parts=[];
  var timed=["frozenUntil","sleepUntil","slimeUntil","cursedUntil",
    "meteorMarkUntil","fusionMarkUntil","assassinMarkUntil",
    "bossHitUntil"];
  timed.forEach(function(k){
    if((u[k]||0)>time)parts.push(k+":"+Math.ceil(u[k]));
  });
  if(u.iceFrozen)parts.push("iceFrozen");
  return parts.join("|");
}
function giratinaClearNegative(u){
  if(!u)return;
  u.frozenUntil=0;u.sleepUntil=0;u.slimeUntil=0;
  u.cursedUntil=0;u.curseBoss=null;
  u.meteorMarkUntil=0;u.fusionMarkUntil=0;
  u.assassinMarkUntil=0;u.bossHitUntil=0;u.bossHitIcon=null;
  u.iceFrozen=false;u.iceFrozenBoss=null;
}
function giratinaCleanseStep(state,board,tb,time,rng){
  rng=rng||Math.random;
  var cleansed=[];
  if(!tb||!tb.giratinaShadowMantle)return cleansed;
  giratinaUnits(board,true).forEach(function(u){
    var sig=giratinaNegativeSignature(u,time);
    if(!sig){u.giratinaNegSig=null;return;}
    if(u.giratinaNegSig===sig)return;
    u.giratinaNegSig=sig;
    if(rng()<0.40){
      giratinaClearNegative(u);
      u.giratinaNegSig=null;
      u.pop=Math.max(u.pop||0,0.9);
      cleansed.push(u);
    }
  });
  return cleansed;
}
function giratinaRefreshForms(state,board,tb,time){
  var info=giratinaInfo(board,tb);
  var top=(tb&&tb.giratinaTwilight)?giratinaTopUnits(board,6):[];
  var activeTwilight=!!(tb&&tb.giratinaTwilight&&
    giratinaUnits(board,true).length>=6);
  giratinaUnits(board,false).forEach(function(u){
    u.giratinaOrigin=!!(isRealGiratinaUnit(u)&&info.origin);
    u.giratinaTwilight=!!(activeTwilight&&top.indexOf(u)>=0);
  });
  if(state){
    if(activeTwilight&&!state.twilightActive)
      state.nextTwilightAt=(time||0)+10;
    if(!activeTwilight)state.nextTwilightAt=null;
    state.twilightActive=activeTwilight;
  }
  return {info:info,twilight:activeTwilight,top:top};
}
function giratinaStep(state,board,tb,time,rng){
  rng=rng||Math.random;
  var out={drained:0,removed:[],marks:0,cleansed:[]};
  var refreshed=giratinaRefreshForms(state,board,tb,time);
  out.cleansed=giratinaCleanseStep(state,board,tb,time,rng);
  if(state)state.shadows=(state.shadows||[]).filter(function(sh){
    return time<sh.until;
  });
  if(!state||!tb||!tb.giratinaTwilight||!refreshed.twilight)
    return out;
  if(state.nextTwilightAt===null||state.nextTwilightAt===undefined)
    state.nextTwilightAt=time+10;
  if(time<state.nextTwilightAt)return out;
  state.nextTwilightAt=time+10;
  var normals=giratinaUnits(board,true).filter(function(u){
    return !u.giratinaTwilight;
  });
  normals.forEach(function(u){
    out.drained++;
    if(u.stage>0){
      u.stage--;u.pop=Math.max(u.pop||0,0.85);
      if(typeof zapdosDemoteUnit==="function")zapdosDemoteUnit(u);
    }else{
      delete board[key(u.c,u.r)];
      out.removed.push(u);
    }
  });
  if(out.drained){
    var dist=giratinaDistributeMarks(state,board,tb,out.drained,
      refreshed.top.filter(function(u){
        return board[key(u.c,u.r)]===u;
      }));
    out.marks=dist.amount;
  }
  giratinaRefreshForms(state,board,tb,time);
  return out;
}
function giratinaOnBossSpawn(state,board,tb,time,enemy,opts){
  opts=opts||{};
  var rng=opts.rng||Math.random;
  var created=[];
  if(!state||!tb||(!tb.giratinaTwin&&!tb.giratinaParasite)||!enemy||
     (enemy.kind!=="boss"&&enemy.kind!=="miniboss"))return created;
  /* Gêmeo: até 6 Sombras (mini-chefe 15% cada). Parasita
     Noturno sozinho: 1 Sombra do Giratina de maior classe. */
  var top=giratinaTopUnits(board,tb.giratinaTwin?6:1);
  top.forEach(function(u,index){
    if(tb.giratinaTwin&&enemy.kind==="miniboss"&&rng()>=0.15)return;
    var stats=opts.statsFor?opts.statsFor(u):{};
    var pos=opts.shadowPos?opts.shadowPos(u,enemy,index):
      {x:enemy.x||360,y:enemy.y||200};
    var shadow={x:pos.x,y:pos.y,stage:u.stage,species:u.species,
      until:time+15,cool:0.25+index*0.08,pop:1,
      dmg:(stats.dmg||0)*0.20,bonusDmg:(stats.bonusDmg||0)*0.20,
      critChance:stats.critChance||0,critDmgMul:stats.critDmgMul||2,
      rate:stats.rate||(1/0.45),sourceC:u.c,sourceR:u.r};
    state.shadows=state.shadows||[];
    state.shadows.push(shadow);
    created.push(shadow);
  });
  state.shadowsCreated=(state.shadowsCreated||0)+created.length;
  return created;
}
function giratinaSnapshot(state,time,board){
  if(!state)return null;
  return {inDeck:!!state.inDeck,
    total:board?giratinaTotal(board):0,
    shadows:(state.shadows||[]).filter(function(sh){
      return time<sh.until;
    }).map(function(sh){
      return {x:Math.round(sh.x),y:Math.round(sh.y),stage:sh.stage,
        left:Math.max(0,sh.until-time),pop:sh.pop||0};
    })};
}
function giratinaSnapshotView(snap){
  return snap||null;
}
function phoenixInfo(board,tb,state){
  tb=tb||emptyTalentBonuses();
  var particles=state?Math.max(0,state.particles||0):0;
  var per=tb.phoenixFury?0.015:0.01;
  if(tb.phoenixSupreme)per+=0.0025;
  var cap=0.60+(tb.phoenixFury?0.20:0)+(tb.phoenixSupreme?0.20:0);
  var burnAt=tb.phoenixFury?7:10;
  var rateAt=tb.phoenixFury?18:25;
  var coneAt=tb.phoenixFury?30:40;
  var coneRadius=105+(tb.phoenixMegaY?30:0)+(tb.phoenixSun?25:0)+
    (tb.phoenixSupreme?15:0)+(particles>=coneAt?20:0);
  var coneFactor=0.55+(tb.phoenixMegaY?0.20:0)+
    (tb.phoenixSun?0.10:0)+(tb.phoenixSupreme?0.05:0)+
    (particles>=coneAt?0.10:0);
  return {particles:particles,
    dmgMul:1+Math.min(cap,particles*per),
    rateMul:(tb.phoenixMegaY?1.10:1)*
      (particles>=rateAt?(tb.phoenixSun?1.25:1.15):1),
    critBonus:(tb.phoenixMegaX?0:0)+
      (particles>=coneAt?0.05:0),
    burnMul:(tb.phoenixMegaY?1.35:1)*(tb.phoenixAshes?1.60:1)*
      (tb.phoenixSupreme?1.25:1)*(particles>=burnAt?1.50:1),
    cone:{radius:coneRadius,factor:Math.min(0.95,coneFactor)},
    armorBreak:!!tb.phoenixMegaX};
}
function phoenixGainParticles(state,tb,amount){
  if(!state||!(amount>0))return 0;
  var before=state.particles||0;
  state.particles=Math.min(99,before+Math.floor(amount));
  return state.particles-before;
}
function phoenixEggFusionParticles(tb,stage){
  tb=tb||emptyTalentBonuses();
  var amount=4+(stage||0);
  if(tb.phoenixMegaY)amount*=2;
  if(tb.phoenixAshes)amount+=2;
  if(tb.phoenixRebirth)amount+=4;
  if(tb.phoenixSupreme)amount+=2;
  return amount;
}
function phoenixFusionPlan(consumed,deckPick){
  consumed=consumed||[];
  var realEggs=consumed.filter(function(u){
    return isRealPhoenixUnit(u)&&u.phoenixEgg;
  });
  var realCharizards=consumed.filter(function(u){
    return isRealPhoenixUnit(u)&&!u.phoenixEgg;
  });
  if(realEggs.length>=2){
    return {forceSpecies:phoenixSpeciesIdx(),eggStage:null,
      eggFusion:true,particlesStage:realEggs[0].stage};
  }
  return {forceSpecies:null,
    eggStage:realCharizards.length?realCharizards[0].stage:null,
    eggFusion:false,particlesStage:null};
}
function phoenixOnFusion(state,tb,consumed,result,plan){
  var out={particles:0,mana:0};
  if(plan&&plan.eggFusion){
    out.particles=phoenixGainParticles(state,tb,
      phoenixEggFusionParticles(tb,plan.particlesStage));
    if(state)state.eggFusions=(state.eggFusions||0)+1;
    if(tb&&tb.phoenixRebirth)out.mana=mergeManaReward(typeof baseSummonCost==="function"&&G?baseSummonCost():10,0,0);
  }
  return out;
}
function phoenixPlaceEgg(board,state,c,r,stage,placeFn){
  if(!board||board[key(c,r)])return null;
  var egg;
  if(placeFn)egg=placeFn(c,r,phoenixSpeciesIdx(),stage);
  else{
    egg={c:c,r:r,species:phoenixSpeciesIdx(),stage:stage,cool:0.3,pop:1};
    board[key(c,r)]=egg;
  }
  if(!egg)egg=board[key(c,r)];
  if(egg){
    egg.phoenixEgg=true;egg.pop=1;
    initGiratinaUnit(egg);initPhoenixUnit(egg);egg.phoenixEgg=true;
    if(state)state.eggsCreated=(state.eggsCreated||0)+1;
  }
  return egg;
}
function phoenixOnManaUpgrade(state,board,tb,placeFn,rng){
  rng=rng||Math.random;
  var empties=[];
  for(var r=0;r<ROWS;r++)for(var c=0;c<COLS;c++)
    if(!board[key(c,r)])empties.push([c,r]);
  var eggs=[];
  while(eggs.length<2&&empties.length){
    var i=Math.floor(rng()*empties.length);
    var cell=empties.splice(i,1)[0];
    var egg=phoenixPlaceEgg(board,state,cell[0],cell[1],0,placeFn);
    if(egg)eggs.push(egg);
  }
  var particles=0;
  if(eggs.length&&tb&&tb.phoenixRebirth)
    particles=phoenixGainParticles(state,tb,eggs.length*2);
  return {eggs:eggs,particles:particles};
}
function phoenixSnapshot(state,time){
  if(!state)return null;
  return {inDeck:!!state.inDeck,particles:state.particles||0};
}
function phoenixSnapshotView(snap){return snap||null;}
function battleUnitChibiKey(u,disp,tb){
  if(!u)return disp?disp.chibiKey:null;
  if(u.phoenixEgg&&isPhoenixSpecies(u.species))return "6-egg";
  if(SPECIES[u.species]&&SPECIES[u.species].debuffKind==="aegislash")
    return aegislashChibiKey(u);
  if(isRealGiratinaUnit(u)&&u.giratinaTwilight)return "487-twilight";
  if(isRealGiratinaUnit(u)&&u.giratinaOrigin)return "487-origin";
  if(isGenesectSpecies(u.species)&&!u.mimeCopy)
    return genesectForm(u.genesectParts||0).chibiKey;
  if(isPhoenixSpecies(u.species)&&tb&&!tb.phoenixSupreme){
    if(tb.phoenixMegaY)return "10035";
    if(tb.phoenixMegaX)return "10034";
  }
  return disp?(disp.form?disp.chibiKey:
    (typeof fusionChibiKey==="function"?
      fusionChibiKey(u.species,u.stage):disp.chibiKey)):null;
}
function battleUnitViewFields(u,board,tb,giratinaState,phoenixState,shared){
  var info=null,pinfo=null;
  if(isGiratinaSpecies(u.species)){
    if(shared){
      if(shared.giratinaInfo===undefined)
        shared.giratinaInfo=giratinaInfo(board,tb);
      info=shared.giratinaInfo;
    }else info=giratinaInfo(board,tb);
  }
  if(isPhoenixSpecies(u.species)){
    if(shared){
      if(shared.phoenixInfo===undefined)
        shared.phoenixInfo=phoenixInfo(board,tb,phoenixState);
      pinfo=shared.phoenixInfo;
    }else pinfo=phoenixInfo(board,tb,phoenixState);
  }
  return {
    giratinaMarks:u.giratinaMarks||0,
    giratinaMarked:!!u.giratinaMarked,
    giratinaOrigin:!!u.giratinaOrigin,
    giratinaTwilight:!!u.giratinaTwilight,
    giratinaTotal:info?info.total:0,
    phoenixEgg:!!u.phoenixEgg,
    phoenixMega:tb&&tb.phoenixMegaY?"y":tb&&tb.phoenixMegaX?"x":null,
    phoenixParticles:pinfo?pinfo.particles:0,
    aegislashColor:isAegislashSpecies(u.species)?aegislashColorOf(u):null,
    debuffBlue:(u.aegislashBlueStacks||0)>0,
    debuffBlueStacks:u.aegislashBlueStacks||0,
    debuffBluePct:u.aegislashBluePct||0,
    debuffBlueRatePct:u.aegislashBlueRatePct||0,
    debuffBlueDmgMul:1+Math.min(0.66,(u.aegislashBluePct||0)*(u.aegislashBlueStacks||0)),
    debuffBlueRateMul:1+Math.min(0.30,(u.aegislashBlueRatePct||0)*(u.aegislashBlueStacks||0)),
    celebiFairy:!!u.celebiFairy,celebiGolden:!!u.celebiGolden,
    genesectParts:u.genesectParts||0,
    genesectBuff:!!(u.genesectBuffUntil&&typeof G!=="undefined"&&G&&G.time<u.genesectBuffUntil),
    moltresSupreme:!!(tb&&tb.moltresPulse&&isFurySpecies(u.species)),
    debuffRedWeak:u.aegislashWeakStacks||0,
    debuffRedPct:u.aegislashWeakPct||0,
    aegislashAwakened:!!u.aegislashAwakened,
    ravenStacks:u.ravenStacks||0
  };
}

/* ===== BÊNÇÃO DO TEMPO (Celebi) — fusão especial =====
   Arrastar o Celebi para cima de outra carta aliada COM O MESMO
   nível de fusão dele: ESSA carta mantém o tipo e sobe +1 nível
   de fusão e o Celebi é consumido, liberando a casa dele.
   A carta ajudada ataca 20% mais devagar por 4s. Com talento,
   Celebi tem 25% de chance de surgir com fada da floresta (🧚,
   dourada no Nv. 15 com 25% das fadas; 2.37 — antes era sempre
   que havia vaga): fundir com fada invoca Celebi (Crescimento)
   ou acumula
   +1,5% de dano do time até +30% (Fúria); fada dourada sobe +2,
   aplica os dois efeitos e purifica. Motor compartilhado
   jogador/bot/coop; retorna o evento ou null. */
var CELEBI_RATE_DEBUFF=0.20, CELEBI_RATE_DEBUFF_DUR=4;
var CELEBI_RAGE_PER_STACK=0.015, CELEBI_RAGE_MAX_STACKS=20;
var CELEBI_FAIRY_CHANCE=0.25; /* 2.37: era 100% com vaga no teto */
function createCelebiState(deck){
  var idx=blessSpeciesIdx();
  return {inDeck:idx>=0&&(deck||[]).indexOf(idx)>=0,rageStacks:0};
}
function celebiRageBonus(state){
  return Math.min(CELEBI_RAGE_MAX_STACKS,(state&&state.rageStacks)||0)*
    CELEBI_RAGE_PER_STACK;
}
function initCelebiUnit(u,board,tb,rng){
  if(!u||!isBlessSpecies(u.species))return u;
  if(u.celebiFairy===undefined){
    var cap=(tb&&tb.celebiFairyCap)||0, count=0;
    Object.keys(board||{}).forEach(function(k){
      if(board[k]&&board[k].celebiFairy)count++;
    });
    u.celebiFairy=cap>0&&count<cap&&(rng||Math.random)()<CELEBI_FAIRY_CHANCE;
    u.celebiGolden=!!(u.celebiFairy&&tb&&tb.celebiGoldenFairy&&
      (rng||Math.random)()<0.25);
  }
  return u;
}
function cleanseUnitNegatives(u){
  if(!u)return false;
  var had=(u.frozenUntil||0)>0||(u.sleepUntil||0)>0||u.iceFrozen||
    (u.celebiRateDebuffUntil||0)>0||(u.aegislashWeakStacks||0)>0;
  u.frozenUntil=0;u.sleepUntil=0;u.iceFrozen=false;u.iceFrozenBoss=null;
  u.celebiRateDebuffUntil=0;u.aegislashWeakStacks=0;
  return had;
}
function applyCelebiFruit(enemies,ownerSide,time){
  var pool=(enemies||[]).filter(function(e){
    return e&&!e.dead&&e.hp>0&&
      (typeof coopCanTarget!=="function"||coopCanTarget(ownerSide,e));
  }).sort(function(a,b){return (b.maxHp||b.hp)-(a.maxHp||a.hp);});
  var e=pool[0]; if(!e)return null;
  var boss=e.kind==="boss"||e.kind==="mini"||e.boss||e.mini;
  e.hp-=Math.max(1,(e.maxHp||e.hp)*(boss?0.02:0.08));
  if(typeof applySlow==="function")applySlow(e,0.65,3,time||0);
  e.pop=Math.max(e.pop||0,0.9);
  return e;
}
function canBlessMerge(board,fromKey,toKey){
  var src=board[fromKey], tgt=board[toKey];
  return !!(src&&tgt&&src!==tgt&&isBlessSpecies(src.species)&&
    !src.iceFrozen&&!tgt.iceFrozen&&
    src.stage===tgt.stage&&tgt.stage<FUSION_MAX-1);
}
function applyBlessMerge(board,fromKey,toKey,tb,time,rng,state){
  if(!canBlessMerge(board,fromKey,toKey))return null;
  var src=board[fromKey], tgt=board[toKey];
  rng=rng||Math.random; tb=tb||emptyTalentBonuses();
  initCelebiUnit(src,board,tb,rng);
  var fairy=!!src.celebiFairy, golden=!!src.celebiGolden;
  var gain=golden?2:1;
  var fromStage=tgt.stage;
  tgt.stage=Math.min(FUSION_MAX-1,tgt.stage+gain);
  tgt.pop=Math.max(tgt.pop||0,1);
  tgt.blessFxUntil=(time||0)+1.4;
  var purified=!!(golden||(fairy&&tb.celebiPurify));
  if(purified)cleanseUnitNegatives(tgt);
  else tgt.celebiRateDebuffUntil=(time||0)+CELEBI_RATE_DEBUFF_DUR;
  var twin=tb.celebiFairyTwin?2:1;
  var invokeCelebi=(fairy&&(tb.celebiFairyGrowth||golden))?twin:0;
  var rageStacks=0;
  if(fairy&&(tb.celebiFairyRage||golden)){
    rageStacks=twin;
    if(state)state.rageStacks=Math.min(CELEBI_RAGE_MAX_STACKS,
      (state.rageStacks||0)+rageStacks);
  }
  delete board[fromKey]; /* Celebi consumido: casa dele libera */
  return {from:src,to:tgt,fromStage:fromStage,toStage:tgt.stage,
    gain:tgt.stage-fromStage,survived:false,fairy:fairy,golden:golden,
    purified:purified,invokeCelebi:invokeCelebi,rageStacks:rageStacks,
    fruit:!!tb.celebiFruit,
    mana:mergeManaReward(typeof baseSummonCost==="function"&&G?baseSummonCost():10,0,0),
    articunoSign:!!(isBlizzardSpecies(tgt.species)&&tgt.iceSign)};
}
/* Mana de suporte: por espécie em campo a cada 5s, escalando
   com o nível de fusão e com o progresso da partida (2.17),
   para não virar troco quando o custo passa de centenas. */
function supportManaPerTick(board,progress){
  var total=0;
  activeSupportBuffs(board,null).forEach(function(b){
    if(b.kind==="mana")total+=b.value;
  });
  if(!total)return 0;
  var scaled=Math.round(total*(1+Math.max(0,progress||0)/2));
  return Math.min(3+2*Math.max(0,progress||0),scaled);
}


/* ===== MEWTWO LENDÁRIO (Monge): Incremento, Orbes e Equilíbrio =====
   Motor compartilhado jogador/bot/parceiro (adaptador `side`):
   state, board, time, tb, level, placeUnit(c,r,species,stage),
   emptyCells(), floatAt, burstAt, cellCenter. Alinhamento em si
   continua em computeBoardBonuses (horizontal +200% de dano,
   vertical +100% de velocidade, interseção Harmonia +150% e
   área de 25%). */
function createMewtwoState(deck){
  var idx=monkSpeciesIdx();
  return {inDeck:idx>=0&&(deck||[]).indexOf(idx)>=0,
    cdUntil:0,buffUntil:0,buffPct:0,incrementFusionUsed:false,
    equilibriumStacks:[],sphereAt:12,activations:0};
}
function initMewtwoUnit(u,tb){
  if(!u||!isMonkSpecies(u.species))return u;
  if(u.powerOrbs===undefined)
    u.powerOrbs=(tb&&tb.mewtwoBlessing)?1:0;
  if(u.equilibriumSphereUntil===undefined)u.equilibriumSphereUntil=0;
  return u;
}
function mewtwoUnits(board){
  return Object.keys(board||{}).map(function(k){return board[k];})
    .filter(function(u){return isMonkSpecies(u.species);});
}
function mewtwoHarmonyUnits(board){
  var bonuses=computeBoardBonuses(board||{},null,{});
  return mewtwoUnits(board).filter(function(u){
    return bonuses[key(u.c,u.r)]&&bonuses[key(u.c,u.r)].harmony;
  });
}
function mewtwoEquilibriumPct(state,time){
  if(!state)return 0;
  var pct=(state.equilibriumStacks||[]).slice(0,60)
    .reduce(function(sum,st){
      return sum+(time<st.until?0.09:0.02);
    },0);
  return Math.min(0.60,pct);
}
function mewtwoIncrementActive(state,time){
  return !!(state&&time<(state.buffUntil||0));
}
function mewtwoDamageMul(state,u,time){
  if(!u||!isMonkSpecies(u.species))return 1;
  var mul=1+(u.powerOrbs||0)*0.06;
  mul*=1+mewtwoEquilibriumPct(state,time);
  if(mewtwoIncrementActive(state,time))mul*=1+(state.buffPct||0);
  return mul;
}
function mewtwoHarmonySplash(tb,state,time){
  var factor=HARMONY_SPLASH.factor;
  if(tb&&tb.mewtwoNirvana&&mewtwoIncrementActive(state,time))
    factor*=1.50;
  return {radius:HARMONY_SPLASH.radius,factor:factor};
}
function mewtwoTransferOrbs(side,orbs,exclude){
  if(!(orbs>0))return null;
  var harmony=mewtwoHarmonyUnits(side.board)
    .filter(function(u){return u!==exclude;});
  var pool=harmony.length?harmony:mewtwoUnits(side.board)
    .filter(function(u){return u!==exclude;});
  if(!pool.length)return null;
  var target=pool[Math.floor(Math.random()*pool.length)];
  initMewtwoUnit(target,side.tb);
  target.powerOrbs=(target.powerOrbs||0)+orbs;
  target.pop=Math.max(target.pop||0,0.9);
  var ctr=side.cellCenter(target.c,target.r);
  side.floatAt(ctr.x,ctr.y-62,"🔮 +"+orbs+" Orbe"+(orbs>1?"s":"")+
    " ("+target.powerOrbs+")","#f0abfc",14);
  side.burstAt(ctr.x,ctr.y);
  return target;
}
function mewtwoGrantSphere(side,unit){
  var pool=unit?[unit]:mewtwoUnits(side.board);
  if(!pool.length)return null;
  var target=pool[Math.floor(Math.random()*pool.length)];
  initMewtwoUnit(target,side.tb);
  target.equilibriumSphereUntil=side.time+10;
  target.pop=Math.max(target.pop||0,0.9);
  var ctr=side.cellCenter(target.c,target.r);
  side.floatAt(ctr.x,ctr.y-62,"⚖️ Esfera do equilíbrio","#fde68a",14);
  side.burstAt(ctr.x,ctr.y);
  /* Interseção absorve a esfera automaticamente. */
  if(mewtwoHarmonyUnits(side.board).indexOf(target)>=0)
    mewtwoAbsorbSphere(side,target);
  return target;
}
function mewtwoAbsorbSphere(side,unit){
  if(!unit||!(side.time<(unit.equilibriumSphereUntil||0)))return false;
  unit.equilibriumSphereUntil=0;
  side.state.equilibriumStacks.push({until:side.time+60});
  var ctr=side.cellCenter(unit.c,unit.r);
  side.floatAt(ctr.x,ctr.y-82,"⚖️ Mewtwo +9% de dano","#fde68a",15);
  side.burstAt(ctr.x,ctr.y);
  return true;
}
function activateMewtwoIncrement(side){
  if(!side||!side.state||!side.state.inDeck)return {ok:false,reason:"nodeck"};
  var state=side.state,time=side.time,tb=side.tb||emptyTalentBonuses();
  if(time<(state.cdUntil||0))
    return {ok:false,reason:"cooldown",cdLeft:state.cdUntil-time};
  var stats=mewtwoStats(side.level||7);
  state.buffPct=stats.incrementPct;
  state.buffUntil=time+stats.incrementDuration;
  state.cdUntil=state.buffUntil+stats.incrementCd;
  state.incrementFusionUsed=false;
  state.activations=(state.activations||0)+1;
  var harmony=mewtwoHarmonyUnits(side.board);
  if(tb.mewtwoSerenity)
    mewtwoUnits(side.board).forEach(function(u){
      u.frozenUntil=0;u.sleepUntil=0;u.stunUntil=0;
      u.iceFrozen=false;u.iceFrozenBoss=null;
    });
  var enlightened=null;
  if(tb.mewtwoEnlightenment&&Math.random()<0.50){
    var cand=mewtwoUnits(side.board)
      .filter(function(u){return u.stage<FUSION_MAX-1;});
    if(cand.length){
      enlightened=cand[Math.floor(Math.random()*cand.length)];
      enlightened.stage++;
      enlightened.pop=1;
      mewtwoAbsorbSphere(side,enlightened);
      var ectr=side.cellCenter(enlightened.c,enlightened.r);
      side.floatAt(ectr.x,ectr.y-84,"💡 Iluminação: fusão +1!","#fde68a",15);
      side.burstAt(ectr.x,ectr.y);
    }
  }
  mewtwoUnits(side.board).forEach(function(u){
    u.pop=Math.max(u.pop||0,0.8);
    var ctr=side.cellCenter(u.c,u.r);
    side.burstAt(ctr.x,ctr.y);
  });
  return {ok:true,pct:state.buffPct,until:state.buffUntil,
    enlightened:enlightened,harmony:harmony.length};
}
function stepMewtwoSide(side){
  if(!side||!side.state||!side.state.inDeck)return;
  var state=side.state,time=side.time,tb=side.tb||emptyTalentBonuses();
  /* Esfera vencida some; interseção absorve na hora. */
  mewtwoUnits(side.board).forEach(function(u){
    initMewtwoUnit(u,tb);
    if(u.equilibriumSphereUntil&&time>=u.equilibriumSphereUntil)
      u.equilibriumSphereUntil=0;
  });
  mewtwoHarmonyUnits(side.board).forEach(function(u){
    mewtwoAbsorbSphere(side,u);
  });
  if(tb.mewtwoEquilibrium&&time>=(state.sphereAt||0)){
    state.sphereAt=time+12;
    mewtwoGrantSphere(side,null);
  }
}
/* Fusão concluída: consumed = unidades que sumiram, result =
   unidade que ficou/surgiu (pode ser null). Trata Orbes, esfera,
   Renascimento e Noviço da primeira fusão do Incremento. */
function mewtwoOnFusion(side,consumed,result){
  if(!side||!side.state||!side.state.inDeck)return null;
  var state=side.state,tb=side.tb||emptyTalentBonuses();
  consumed=consumed||[];
  var orbs=0, sphere=false, monkFused=false;
  consumed.forEach(function(u){
    if(!u)return;
    if(isMonkSpecies(u.species)){
      monkFused=true;
      orbs+=u.powerOrbs||0;
      if(side.time<(u.equilibriumSphereUntil||0))sphere=true;
    }
  });
  if(result&&isMonkSpecies(result.species)){
    initMewtwoUnit(result,tb);
    if(orbs>0)result.powerOrbs=(result.powerOrbs||0)+orbs;
    if(side.time<(result.equilibriumSphereUntil||0))sphere=true;
  }else if(orbs>0){
    mewtwoTransferOrbs(side,orbs,result);
  }
  if(sphere){
    if(result&&isMonkSpecies(result.species))
      result.equilibriumSphereUntil=side.time+10;
    state.equilibriumStacks.push({until:side.time+60});
    if(result){
      var sctr=side.cellCenter(result.c,result.r);
      side.floatAt(sctr.x,sctr.y-84,"⚖️ Mewtwo +9% de dano","#fde68a",15);
    }
    if(result&&isMonkSpecies(result.species))
      result.equilibriumSphereUntil=0;
  }
  var event={orbs:orbs,sphere:sphere,reborn:null,novice:null};
  if(!monkFused||!mewtwoIncrementActive(state,side.time)||
     state.incrementFusionUsed)return event;
  if(tb.mewtwoRebirth){
    state.incrementFusionUsed=true;
    var targets=Object.keys(side.board).map(function(k){
      return side.board[k];
    }).filter(function(u){
      return u!==result&&!isMonkSpecies(u.species);
    });
    if(targets.length){
      var target=targets[Math.floor(Math.random()*targets.length)];
      var stage=target.stage,c=target.c,r=target.r;
      delete side.board[key(c,r)];
      var reborn=side.placeUnit(c,r,monkSpeciesIdx(),stage);
      event.reborn=reborn;
      var rctr=side.cellCenter(c,r);
      side.floatAt(rctr.x,rctr.y-70,"♻️ Renascimento: virou Mewtwo!",
        "#f0abfc",15);
      side.burstAt(rctr.x,rctr.y);
    }
  }else if(tb.mewtwoNovice){
    state.incrementFusionUsed=true;
    var empties=side.emptyCells();
    if(empties.length){
      var cell=empties[Math.floor(Math.random()*empties.length)];
      var novice=side.placeUnit(cell[0],cell[1],monkSpeciesIdx(),
        Math.floor(Math.random()*3));
      event.novice=novice;
      var nctr=side.cellCenter(cell[0],cell[1]);
      side.floatAt(nctr.x,nctr.y-70,"🌱 Noviço invocado!","#f0abfc",15);
      side.burstAt(nctr.x,nctr.y);
      mewtwoGrantSphere(side,null);
    }
  }
  return event;
}
/* Unidade absorvida/removida sem fusão normal (Celebi consumido
   não é Mewtwo; Mewtwo alvo sobe de classe e absorve esfera). */
function mewtwoOnStageUp(side,unit){
  if(!side||!unit||!isMonkSpecies(unit.species))return false;
  return mewtwoAbsorbSphere(side,unit);
}
function mewtwoSnapshot(state,time){
  if(!state)return null;
  return {inDeck:!!state.inDeck,
    buffIn:Math.max(0,(state.buffUntil||0)-time),
    cdIn:Math.max(0,(state.cdUntil||0)-time),
    buffPct:state.buffPct||0,
    equilibriumPct:mewtwoEquilibriumPct(state,time),
    equilibriumStacks:(state.equilibriumStacks||[]).map(function(st){
      return Math.max(0,st.until-time);
    })};
}
function restoreMewtwoState(snap,deck,time){
  var state=createMewtwoState(deck||[]);
  if(!snap)return state;
  state.inDeck=!!snap.inDeck;
  state.buffUntil=time+(snap.buffIn||0);
  state.cdUntil=time+(snap.cdIn||0);
  state.buffPct=snap.buffPct||0;
  state.equilibriumStacks=(snap.equilibriumStacks||[]).map(function(left){
    return {until:time+(left||0)};
  });
  return state;
}
function mewtwoView(state,time){
  if(!state)return null;
  return {inDeck:!!state.inDeck,buff:mewtwoIncrementActive(state,time),
    buffPct:state.buffPct||0,
    equilibriumPct:mewtwoEquilibriumPct(state,time)};
}
function mewtwoSnapshotView(snap){
  if(!snap)return null;
  return {inDeck:!!snap.inDeck,buff:(snap.buffIn||0)>0,
    buffPct:snap.buffPct||0,equilibriumPct:snap.equilibriumPct||0};
}
function playerMewtwoSide(){
  var idx=monkSpeciesIdx();
  if(!G.mewtwo)G.mewtwo=createMewtwoState(META.deck);
  return {state:G.mewtwo,board:G.board,time:G.time,
    tb:idx>=0?talentBonuses(idx):emptyTalentBonuses(),
    level:idx>=0?META.cards[idx].level:7,
    placeUnit:function(c,r,species,stage){
      placeUnit(c,r,species,stage);return G.board[key(c,r)];
    },
    emptyCells:function(){return emptyCells();},
    floatAt:function(x,y,txt,color,size){addFloat(x,y,txt,color,size);},
    burstAt:function(x,y){burst(x,y,"#e879f9",16);},
    cellCenter:function(c,r){return cellCenter(c,r);}};
}
function useMewtwoIncrement(){
  if(!G||G.over||G.paused||!G.mewtwo||!G.mewtwo.inDeck)return false;
  if(G.mode==="coop"&&window.COOP&&COOP.onlineGuest){
    var cdLeft=Math.max(0,(G.mewtwo.cdUntil||0)-G.time);
    if(cdLeft>0){
      toast("🧘 Incremento em recarga: "+Math.ceil(cdLeft)+"s");
      updateBattleCards();return false;
    }
    COOP.sendAction({kind:"increment"});return true;
  }
  var ev=activateMewtwoIncrement(playerMewtwoSide());
  if(!ev.ok){
    if(ev.reason==="cooldown")
      toast("🧘 Incremento em recarga: "+Math.ceil(ev.cdLeft)+"s");
    updateBattleCards();return false;
  }
  addFloat(360,BY+120,"🧘 Incremento de Mana: Mewtwo +"+
    Math.round(ev.pct*1000)/10+"% de dano por 9s","#f0abfc",16);
  sfx("ability");updateHUD();updateBattleCards();
  if(window.PVP)PVP.notifyLocalChange();
  if(window.COOP)COOP.notifyLocalChange();
  return true;
}
function mewtwoDockStatus(){
  var idx=monkSpeciesIdx();
  var stats=mewtwoStats(idx>=0?META.cards[idx].level:7);
  var total=stats.incrementDuration+stats.incrementCd;
  var cdLeft=G&&G.mewtwo?Math.max(0,(G.mewtwo.cdUntil||0)-G.time):0;
  return {cdLeft:cdLeft,cdTotal:total,
    buffLeft:G&&G.mewtwo?Math.max(0,(G.mewtwo.buffUntil||0)-G.time):0,
    ready:!!(G&&!G.over&&cdLeft<=0)};
}

/* ===== ZUBAT ÉPICO (Vampiro): mordida, empoderado e Lorde =====
   Motor compartilhado jogador/bot/parceiro (adaptador `side`):
   board, enemies, time, tb (talentos), level, mode,
   gainMana(n), damage(e,amt,type), sendCross(event),
   floatAt(x,y,txt,color), burstAt(x,y), cellCenter(c,r),
   canTarget(e). Sem talento: morde aliado da mesma fusão ou
   menor, gera mana, empodera o Zubat (+30% dano/10s) e o
   mordido (+15%/10s). Talentos mudam a mordida (ver árvore). */
function createZubatState(deck){
  var idx=vampireSpeciesIdx();
  return {inDeck:idx>=0&&(deck||[]).indexOf(idx)>=0,
    lordAt:20,creatureUntil:0,
    infectedAllyUntil:0,infectedStealUntil:0,bites:0};
}
function initZubatUnit(u,time,level){
  if(!u||!isVampireSpecies(u.species))return u;
  if(u.biteAt===undefined){
    u.biteAt=(time||0)+zubatStats(level||1).biteInterval;
    u.biteCount=0;u.biteCooldownStage=null;
    u.empoweredUntil=0;u.empowerKind=null;u.lord=false;
    u.infectedUntil=0;u.infectedChecked=false;
  }
  return u;
}
function zubatUnits(board){
  return Object.keys(board||{}).map(function(k){return board[k];})
    .filter(function(u){return isVampireSpecies(u.species);});
}
function zubatEmpoweredCount(board,time){
  return Object.keys(board||{}).filter(function(k){
    return time<(board[k].empoweredUntil||0);
  }).length;
}
/* Multiplicadores do empoderado (vale p/ Zubat e unidade mordida). */
function zubatEmpowerInfo(u,time){
  if(!u||!(time<(u.empoweredUntil||0)))
    return {dmgMul:1,rateMul:1,splash:null,kind:null};
  if(u.empowerKind==="wrath")
    return {dmgMul:3,rateMul:2,splash:{radius:92,factor:1},kind:"wrath"};
  if(u.empowerKind==="bitten")
    return {dmgMul:1.15,rateMul:1,splash:null,kind:"bitten"};
  return {dmgMul:1.30,rateMul:1,splash:null,kind:u.empowerKind||"base"};
}
function markBittenEnemy(e,stage,time,tb,empoweredCount){
  if(!e||e.dead)return;
  e.bitttenUntil=time+6;
  e.bitttenStage=stage||0;
  if(tb&&tb.zubatBloodBond){
    e.bitttenArmorPct=Math.min(0.30,0.10+0.10*(empoweredCount||0));
    e.bitttenArmorUntil=time+6;
  }
}
function zubatEnemyDamageFactor(e,time){
  var f=1;
  if(e&&time<(e.bitttenArmorUntil||0))f*=1+(e.bitttenArmorPct||0);
  return f;
}
function stepZubatSide(side){
  if(!side||!side.state||!side.state.inDeck)return;
  var state=side.state, time=side.time, tb=side.tb||emptyTalentBonuses();
  var board=side.board, units=zubatUnits(board);
  if(!units.length)return;
  var interval=zubatStats(side.level||1).biteInterval;
  /* Lorde: a cada 20s um Zubat aleatório vira o Lorde. */
  if(tb.zubatLord&&time>=state.lordAt){
    state.lordAt=time+20;
    var cand=units.filter(function(u){return !u.lord;});
    if(cand.length){
      var lord=cand[Math.floor(Math.random()*cand.length)];
      lord.lord=true;
      var lctr=side.cellCenter(lord.c,lord.r);
      side.floatAt(lctr.x,lctr.y-64,"👑🦇","#d8b4fe",16);
      side.burstAt(lctr.x,lctr.y);
    }
  }
  /* Infecção expirando: 20% de transmitir para outra unidade. */
  Object.keys(board).forEach(function(k){
    var u=board[k];
    if(u.infectedUntil&&time>=u.infectedUntil&&!u.infectedChecked){
      u.infectedChecked=true;
      if(tb.zubatThirst&&Math.random()<0.20){
        var others=Object.keys(board).map(function(kk){return board[kk];})
          .filter(function(o){return o!==u&&!(time<(o.infectedUntil||0));});
        if(others.length){
          var nu=others[Math.floor(Math.random()*others.length)];
          nu.infectedUntil=time+6;nu.infectedChecked=false;
          var nctr=side.cellCenter(nu.c,nu.r);
          side.floatAt(nctr.x,nctr.y-58,"🧛 Vampirismo!","#fda4af",13);
        }
      }
    }
  });
  units.forEach(function(u){
    initZubatUnit(u,time,side.level);
    /* Saturação: subir de fusão corta a espera para 1s. */
    if(u.biteCooldownStage!==null&&u.biteCooldownStage!==undefined&&
       u.stage>u.biteCooldownStage){
      u.biteAt=Math.min(u.biteAt,time+1);
      u.biteCooldownStage=null;u.biteCount=0;
    }
    if(time<u.biteAt)return;
    if((u.frozenUntil||0)>time||(u.sleepUntil||0)>time){
      u.biteAt=time+1;return;
    }
    var targets=Object.keys(board).map(function(k){return board[k];})
      .filter(function(o){return o!==u&&o.stage<=u.stage;})
      .sort(function(a,b){
        return (b.stage-a.stage)||
          ((time<(a.empoweredUntil||0)?1:0)-(time<(b.empoweredUntil||0)?1:0));
      });
    if(!targets.length){u.biteAt=time+1;return;}
    var target=targets[0];
    var wasLord=!!u.lord;
    state.bites=(state.bites||0)+1;
    /* Empoderamento conforme o talento da fileira 1. */
    if(tb.zubatWrath){
      if(target.stage>0)target.stage--;
      u.empoweredUntil=time+20;u.empowerKind="wrath";
    }else if(tb.zubatSaturation){
      u.empoweredUntil=time+15;u.empowerKind="saturation";
    }else{
      u.empoweredUntil=time+10;u.empowerKind="base";
    }
    target.empoweredUntil=Math.max(target.empoweredUntil||0,time+10);
    if(!isVampireSpecies(target.species)||target.empowerKind!=="wrath")
      target.empowerKind="bitten";
    side.gainMana(zubatStats(side.level||1).manaOnBite+
      Math.floor(time/45)); /* 2.17: escala */
    var ctr=side.cellCenter(u.c,u.r), tctr=side.cellCenter(target.c,target.r);
    side.burstAt(tctr.x,tctr.y);
    side.floatAt(ctr.x,ctr.y-62,"🦇 Mordida! +2 🧪","#d8b4fe",14);
    side.floatAt(tctr.x,tctr.y-58,"🩸 Empoderado!","#fda4af",13);
    /* Enxame Faminto: revoada em todos os monstros do caminho. */
    if(tb.zubatSwarm){
      var bitten=0;
      (side.enemies||[]).slice().forEach(function(e){
        if(e.dead||e.hp<=0||!side.canTarget(e))return;
        var pct=e.kind==="boss"?0.0015:e.kind==="miniboss"?0.003:
          e.kind==="tank"?0.005:0.01;
        bitten++;
        side.damage(e,Math.max(1,e.hp*pct),"poison");
      });
      if(bitten)side.gainMana(Math.max(1,Math.ceil(bitten*0.10)));
      side.floatAt(ctr.x,ctr.y-84,"🦇 Enxame Faminto!","#c4b5fd",15);
    }
    /* Sede Insaciável: infecta oponente (PvP) ou aliado (coop/
       campanha, copiando a mana dos abates dele). */
    if(tb.zubatThirst){
      if(side.mode==="pvp"){
        side.sendCross({kind:"infect"});
      }else{
        var allies=Object.keys(board).map(function(k){return board[k];})
          .filter(function(o){return o!==u;});
        if(allies.length){
          var inf=allies[Math.floor(Math.random()*allies.length)];
          inf.infectedUntil=time+6;inf.infectedChecked=false;
          state.infectedAllyUntil=time+6;
          var ictr=side.cellCenter(inf.c,inf.r);
          side.floatAt(ictr.x,ictr.y-58,"🧛 Vampirismo!","#fda4af",13);
        }
      }
    }
    /* Lorde morde: ergue a Criatura e perde o status. */
    if(wasLord){
      u.lord=false;
      if(side.mode==="pvp"){
        side.sendCross({kind:"creature"});
      }else{
        state.creatureUntil=time+12;
        side.floatAt(360,side.creatureY||150,
          "🦇 Criatura do Lorde: monstros 20% mais lentos!","#d8b4fe",15);
      }
    }
    /* Próxima mordida (Saturação pausa após 2). */
    u.biteCount=(u.biteCount||0)+1;
    if(tb.zubatSaturation&&u.biteCount>=2){
      u.biteAt=time+20;
      u.biteCooldownStage=u.stage;
      u.biteCount=0;
    }else{
      u.biteAt=time+interval;
    }
    if(side.onBite)side.onBite(u,target);
  });
}
/* Recebe efeito cruzado (infecção/Criatura) no lado do oponente. */
function applyZubatRecipient(side,event){
  if(!side||!event)return;
  var time=side.time;
  if(event.kind==="infect"){
    var units=Object.keys(side.board||{}).map(function(k){
      return side.board[k];
    });
    if(units.length){
      var u=units[Math.floor(Math.random()*units.length)];
      u.infectedUntil=time+6;u.infectedChecked=false;
      if(side.state)side.state.infectedStealUntil=time+6;
      var ctr=side.cellCenter(u.c,u.r);
      side.floatAt(ctr.x,ctr.y-58,"🧛 Vampirismo do oponente!","#fda4af",13);
    }
  }else if(event.kind==="steal"){
    side.gainMana(Math.max(0,event.mana|0));
  }
}
function playerZubatSide(){
  var idx=vampireSpeciesIdx();
  return {state:G.zubat,board:G.board,enemies:G.enemies,time:G.time,
    tb:idx>=0?talentBonuses(idx):emptyTalentBonuses(),
    level:idx>=0?META.cards[idx].level:1,mode:G.mode,
    creatureY:G.mode==="coop"?COOP_MID_Y-70:BY+110,
    gainMana:function(n){gainMana(n);updateHUD();},
    damage:function(e,amt,type){damageEnemy(e,amt,type);},
    canTarget:function(e){return coopCanTarget("player",e);},
    sendCross:function(event){
      if(G.mode==="pvp"&&window.PVP&&PVP.sendZubatEffect)
        PVP.sendZubatEffect(event);
    },
    floatAt:function(x,y,txt,color,size){addFloat(x,y,txt,color,size);},
    burstAt:function(x,y){burst(x,y,"#a855f7",14);},
    cellCenter:function(c,r){return cellCenter(c,r);},
    onBite:function(){
      if(window.PVP)PVP.notifyLocalChange();
      if(window.COOP)COOP.notifyLocalChange();
    }};
}
function receiveXerneasEffect(event){
  if(!G||G.over||!event)return null;
  if(!G.xerneas)G.xerneas=createXerneasState(META.deck);
  var out=xerneasApplyRecipient(playerXerneasSide(),event);
  if(out&&out.kind==="curse")
    toast("🌑 Maldição dos Espíritos: próxima invocação +20%");
  if(out&&out.kind==="wrathSlow")
    toast("🔥 Ira Ancestral: suas unidades atacam mais devagar");
  if(out&&out.kind==="unionCrit")
    toast("🌿 União com a Natureza: seu crítico caiu");
  updateHUD();updateBattleCards();
  return out;
}
function receiveZubatEffect(event){
  if(!G||!event)return;
  if(event.kind==="creature"){
    /* Criatura grande na frente do primeiro monstro: monstros
       próximos andam 20% mais rápido enquanto ela vive. */
    var hp=(window.PVP?PVP.guardianHp(false,1.4):5000);
    var e=spawnEnemy(guardianEnemySpec(hp,{creature:true}));
    var front=G.enemies.reduce(function(m,o){
      return o!==e&&!o.dead?Math.max(m,o.dist):m;
    },0);
    e.dist=Math.min(crystalTouchDist(e,G.mode==="coop")-10,front+60);
    var pos=enemyPos(e);e.x=pos.x;e.y=pos.y;
    addFloat(e.x,e.y-70,"🦇 Criatura do Lorde!","#d8b4fe",16);
    burst(e.x,e.y,"#a855f7",22);
    return;
  }
  applyZubatRecipient(playerZubatSide(),event);
  updateHUD();
}

/* ===== DEBUFFS + REFERÊNCIAS DE TODAS AS CARTAS =====
   Motor compartilhado por jogador, bot e parceiro cooperativo.
   Xatu/Mismagius/Aegislash disparam ao fundir;
   Spiritomb dá Hex aos vizinhos; Froslass/Ariados agem por
   período. As demais cartas refeitas usam refKind (alvo aleatório,
   primeiro golpe, portal, poça, furacão, sono em classe par etc.)
   sem mudar raridade/arena/save. */
var DEBUFF_IDX_CACHE={};
function debuffSpeciesIdx(kind){
  if(kind in DEBUFF_IDX_CACHE)return DEBUFF_IDX_CACHE[kind];
  return DEBUFF_IDX_CACHE[kind]=SPECIES.findIndex(function(sp){
    return sp.debuffKind===kind;});
}
function refKindOf(idx){return SPECIES[idx]&&SPECIES[idx].refKind;}
function createDebuffState(deck){
  return {inDeck:(deck||[]).some(function(i){return !!SPECIES[i].debuffKind;}),
    nextFrostAt:null,nextWebAt:null,webs:[],puddles:[],pending:[],
    frostUntil:0,webSeq:0,magicCircle:null,curseCircle:null,
    ravenFusions:0,eternalBossSeen:false};
}
function debuffUnits(board,kind){
  return Object.keys(board||{}).map(function(k){return board[k];})
    .filter(function(u){return u&&SPECIES[u.species].debuffKind===kind&&!u.iceFrozen;});
}
function isAegislashSpecies(idx){
  return !!(SPECIES[idx]&&SPECIES[idx].debuffKind==="aegislash");
}
function isRealAegislashUnit(u){
  return !!(u&&isAegislashSpecies(u.species)&&!u.mimeCopy);
}
/* Cada Aegislash nasce azul OU vermelho e mantém essa cor até
   sair de campo. Não há postura nem troca por tempo. */
function initAegislashUnit(u,rng,forcedColor,tb){
  if(!u)return u;
  if(!isAegislashSpecies(u.species)){u.aegislashColor=null;u.aegislashAwakened=false;return u;}
  if(u.aegislashAwakened===undefined)
    u.aegislashAwakened=!!(tb&&tb.aegislashAwakening&&
      (rng||Math.random)()<0.20);
  if(forcedColor==="blue"||forcedColor==="red")
    u.aegislashColor=forcedColor;
  else if(u.aegislashColor!=="blue"&&u.aegislashColor!=="red")
    u.aegislashColor=(rng||Math.random)()<0.5?"blue":"red";
  return u;
}
function aegislashColorOf(u){
  if(!u||!isAegislashSpecies(u.species))return null;
  if(u.aegislashColor!=="blue"&&u.aegislashColor!=="red"){
    /* Snapshot antigo sem cor: escolha estável pela casa para a
       sprite não trocar de cor entre quadros. */
    u.aegislashColor=((u.c||0)+(u.r||0))%2?"red":"blue";
  }
  return u.aegislashColor;
}
function aegislashChibiKey(u){
  return aegislashColorOf(u)==="red"?"681-red":"681-blue";
}
function neighborsOf(board,u,diagonal){
  var out=[];
  for(var dc=-1;dc<=1;dc++)for(var dr=-1;dr<=1;dr++){
    if(!dc&&!dr)continue;
    if(!diagonal&&Math.abs(dc)+Math.abs(dr)!==1)continue;
    var nb=(board||{})[key(u.c+dc,u.r+dr)];
    if(nb)out.push(nb);
  }
  return out;
}
function spiritombHexFor(board,u,tbFor){
  var best=null;
  Object.keys(board||{}).forEach(function(k){
    var sp=board[k];
    if(!sp||SPECIES[sp.species].debuffKind!=="hex"||sp.iceFrozen)return;
    var tb=tbFor?tbFor(sp.species):emptyTalentBonuses();
    var diagonal=!!(tb.spiritombSupreme);
    var adjacent=neighborsOf(board,sp,diagonal).indexOf(u)>=0;
    if(!adjacent)return;
    var chance=0.018+sp.stage*0.004+(tb.spiritombHexChance?0.012:0)+
      (tb.spiritombSupreme?0.015:0);
    if(!best||chance>best.chance)best={chance:chance,tb:tb,source:sp};
  });
  return best;
}
function debuffUnitMul(board,u,tb,time,tbFor,state){
  var dmg=1,rate=1,crit=0;
  if(!u)return {dmgMul:1,rateMul:1,crit:0};
  if(time<(u.curseUntil||0)){dmg*=0.55;rate*=u.curseRateMul||0.8;}
  if(time<(u.charmUntil||0)){dmg*=u.charmDmgMul||1.25;rate*=u.charmRateMul||1.15;crit+=u.charmCrit||0;}
  if(time<(u.stunUntil||0)){rate=0;}
  /* Aegislash azul (e vermelha no cooperativo): buff permanente
     até a carta fundir; Celebi subir o nível mantém. */
  var blueStacks=u.aegislashBlueStacks||0;
  if(blueStacks){
    dmg*=1+Math.min(0.66,(u.aegislashBluePct||0)*blueStacks);
    rate*=1+Math.min(0.30,(u.aegislashBlueRatePct||0)*blueStacks);
    /* Magia Ancestral (2.63): +300% dano e +300% velocidade
       por orbe azul acumulado no próprio Aegislash. */
    if(tb&&tb.aegislashAncientMagic&&isAegislashSpecies(u.species)){
      dmg*=1+3*blueStacks; rate*=1+3*blueStacks;
    }
  }
  if(u.ravenStacks)dmg*=1+0.10*Math.min(30,u.ravenStacks);
  /* Aegislash vermelha (PvP): enfraquecimento permanente até a
     carta fundir; Celebi subir o nível mantém. */
  var weak=aegislashWeakMul(u,time);
  dmg*=weak.dmgMul; rate*=weak.rateMul;
  if(time<(u.xatuBoostUntil||0)){
    dmg*=u.xatuBoostDmgMul||1;
    rate*=u.xatuBoostRateMul||1;
  }
  /* Spiritomb: crítico aos vizinhos com talento. */
  var hex=spiritombHexFor(board,u,tbFor);
  if(hex&&hex.tb.spiritombCrit)crit+=0.06;
  if(state&&time<(state.frostUntil||0)){
    Object.keys(board||{}).forEach(function(k){
      var f=board[k];
      if(f&&SPECIES[f.species].debuffKind==="frost"){
        var ftb=tbFor?tbFor(f.species):emptyTalentBonuses();
        if(ftb.froslassAllyRate)rate*=1.10;
      }
    });
  }
  var rk=refKindOf(u.species);
  if(rk==="banner"){
    /* Estandarte: só vizinhos (o suporte global foi removido). */
    Object.keys(board||{}).forEach(function(k){
      var b=board[k];
      if(b&&b!==u&&refKindOf(b.species)==="banner"&&neighborsOf(board,b,false).indexOf(u)>=0)
        rate*=1+0.10*(1+b.stage*0.25);
    });
  }
  if(rk==="bladeDancer"){
    var solo=!neighborsOf(board,u,false).some(function(nb){return nb.species===u.species;});
    if(solo)rate*=1.45;
  }
  if(rk==="gargoyle"&&fusionLevel(u.stage)%2===0&&!(tb&&tb.refGargoyle&&time%12<6))rate=0;
  if(rk==="pyrotechnic"&&fusionLevel(u.stage)%2===1)rate*=0.62;
  if(rk==="robot"){
    var merges=Math.min(10,u.refMerges||0);
    dmg*=1+merges*0.04;rate*=1+merges*0.02;crit+=merges*0.01;
  }
  if(rk==="ridingHood"){
    var charges=Math.min(10,u.refCharges||0);
    dmg*=1+charges*0.06;rate*=1+charges*0.015;
  }
  if(rk==="windArcher"&&time<(u.hurricaneUntil||0))
    rate*=(tb&&tb.refHurricane)?2.1:1.8;
  return {dmgMul:dmg,rateMul:rate,crit:crit,hex:hex};
}
function debuffTargetMode(u,baseMode){
  var rk=u&&refKindOf(u.species);
  if(rk==="thrower")return "random";
  if(rk==="pyrotechnic")return fusionLevel(u.stage)%2===1?"random":"first";
  return baseMode;
}
function applyDebuffHit(ctx,e,proj,dmg){
  /* ctx: {board,time,tbFor,damage(e,amt,type),float,gainMana,rng,ownerSide} */
  if(!e||e.dead||!proj||proj.species===undefined)return dmg;
  var sp=SPECIES[proj.species], tb=ctx.tbFor?ctx.tbFor(proj.species):emptyTalentBonuses();
  var rng=ctx.rng||Math.random, time=ctx.time||0;
  var rk=sp.refKind;
  if(proj.sourceUnit&&proj.sourceUnit.curseCircleHeal&&!e.dead)
    e.hp=Math.min(e.maxHp||e.hp,e.hp+dmg*0.5);
  if(sp.debuffKind==="witch"&&tb.mismagiusUnstable&&
     (proj.stage||0)>=2&&e.kind!=="boss"&&e.kind!=="miniboss"&&
     rng()<0.03&&!e.dead){
    if(typeof minibossInstantProtect==="function"&&
       minibossInstantProtect(ctx.enemies,e,time)){
      ctx.damage(e,e.maxHp*0.02,"ghost");
    }else{
      ctx.damage(e,e.hp+999999,"ghost");
      if(ctx.float)ctx.float(e.x,e.y-e.size-22,"✨ Magia Instável!","#f0abfc",15);
    }
  }
  if(rk==="rogue")dmg*=1+rng()*0.9;
  if(rk==="hunter"){
    e.refHunterHit=e.refHunterHit||{};
    if(!e.refHunterHit[proj.species]){e.refHunterHit[proj.species]=true;dmg*=1.8+proj.stage*0.25;}
  }
  if(rk==="coldElemental"&&(time<e.stunUntil||time<e.slowUntil||frostActive(e,time)))dmg*=1.45;
  if(rk==="crystalmancer"){
    if(e.crystalTarget!==proj.species){e.crystalTarget=proj.species;e.crystalStacks=0;}
    e.crystalStacks=Math.min(20,(e.crystalStacks||0)+1);
    dmg*=1+e.crystalStacks*((tb.refCrystalRamp)?0.045:0.03);
  }
  if(rk==="executioner"&&e.kind!=="boss"&&e.kind!=="miniboss"&&e.hp<e.maxHp*0.18&&
     !(typeof minibossInstantProtect==="function"&&
       minibossInstantProtect(ctx.enemies,e,time)))
    dmg=Math.max(dmg,e.hp+1);
  else if(rk==="executioner"&&(e.kind==="boss"||e.kind==="miniboss")&&e.hp<e.maxHp*0.18)
    dmg*=tb.refExecutioner?1.8:1.5;
  if(rk==="portalMage"&&!e.dead&&rng()<0.05+proj.stage*0.008){
    /* Chefe/mini-chefe: portal só 1x por partida/onda e com
       chance bem menor; tornado/escudo/investida bloqueiam. */
    var resist=bossResistance(e);
    var blocked=(typeof minibossTornadoActive==="function"&&
        minibossTornadoActive(e,time))||
      (typeof bossShieldActive==="function"&&bossShieldActive(e,time))||
      (typeof bossDashActive==="function"&&bossDashActive(e,time));
    if(!blocked&&(!resist||(!e.portalUsed&&rng()>0.85))){
      e.dist=0;if(resist)e.portalUsed=true;
      if(ctx.float)ctx.float(e.x,e.y-e.size-18,"🌀 Portal!","#7dd3fc",14);
    }
  }
  if(rk==="catapult"&&rng()<0.22){
    applyHardControl(e,0.7,time);
    if(ctx.float)ctx.float(e.x,e.y-e.size-16,"💫 Atordoado!","#fbbf24",13);
  }
  /* Aegislash não marca no acerto nem por tempo: só quando uma
     espada azul/vermelha é consumida numa fusão. */
  /* Hex do Spiritomb: vizinho do Spiritomb pode abater. */
  if(proj.sourceUnit&&ctx.board){
    var hex=spiritombHexFor(ctx.board,proj.sourceUnit,ctx.tbFor);
    if(hex&&rng()<hex.chance&&!e.dead){
      if(e.kind==="boss"||e.kind==="miniboss"){
        var pct=hex.tb.spiritombBossHex?0.035:0.02;
        ctx.damage(e,e.maxHp*pct,"ghost");
        if(ctx.float)ctx.float(e.x,e.y-e.size-22,"👁️ Hex!","#4ade80",16);
      }else if(typeof minibossInstantProtect==="function"&&
          minibossInstantProtect(ctx.enemies,e,time)){
        ctx.damage(e,e.maxHp*0.02,"ghost");
        if(ctx.float)ctx.float(e.x,e.y-e.size-22,"🔮 Destino selado!","#c9b8ff",15);
      }else{
        ctx.damage(e,e.hp+999999,"ghost");
        if(ctx.float)ctx.float(e.x,e.y-e.size-22,"👁️ Hex!","#4ade80",16);
        if(hex.tb.spiritombMana&&ctx.gainMana)ctx.gainMana(manaCommonReward(playerManaProgress()));
        if(hex.tb.spiritombSplash&&ctx.enemies){
          ctx.enemies.slice().forEach(function(o){
            if(o!==e&&!o.dead&&Math.hypot(o.x-e.x,o.y-e.y)<85)
              ctx.damage(o,dmg*0.5,"ghost");
          });
        }
      }
    }else if(hex&&hex.tb.spiritombSlow&&!e.dead){
      applySlow(e,0.8,1);
    }
  }
  return dmg;
}

/* ===== XATU POR MODO + ESPADAS DO AEGISLASH (1.97) =====
   Xatu: PvP atordoa e reduz a fusão do adversário; campanha sobe
   uma carta aleatória do próprio campo; cooperativo sobe uma
   carta aleatória do parceiro. Teto de fusão respeitado.
   Aegislash nasce azul OU vermelho e nunca troca de cor. Buff e
   debuff só disparam quando uma espada de verdade é CONSUMIDA
   numa fusão comum (cópia do Mew não dispara; surgir como
   resultado não dispara; Celebi não dispara). Ao fundir, joga
   uma bola da cor da espada: azul numa carta aleatória do
   próprio campo; vermelha numa carta aleatória do adversário
   no PvP ou num monstro inimigo na campanha. No cooperativo a
   vermelha não prejudica parceiro/aliado: dá o mesmo buff da
   azul. A carta atingida fica com uma bolinha azul/vermelha em
   cima e o efeito é permanente até ela FUNDIR — fusão comum
   remove mesmo se o resultado for a mesma carta maior; Celebi
   subir o nível mantém. */
function aegislashWeakMul(u,time){
  var stacks=(u&&u.aegislashWeakStacks)||0;
  if(!stacks)return {dmgMul:1,rateMul:1,stacks:0};
  var t=(time!==undefined?time:
    (typeof G!=="undefined"&&G?G.time:0));
  var enhanced=(u.aegislashEnhancedUntil||0)>t?2.5:1;
  var pct=Math.min(0.48,((u.aegislashWeakPct)||0.11)*stacks*enhanced);
  return {dmgMul:1-pct,rateMul:1-Math.min(0.30,pct*0.6),stacks:stacks,
    enhanced:enhanced>1};
}
function aegislashEnhancedExpiry(board,enemies,time,rng){
  rng=rng||Math.random;
  Object.keys(board||{}).forEach(function(k){
    var u=board[k];
    if(u&&u.aegislashEnhancedUntil&&time>=u.aegislashEnhancedUntil){
      u.aegislashEnhancedUntil=0;
      if(u.aegislashExhaustion&&rng()<0.30){
        u.aegislashWeakStacks=1; /* penalidade normal permanece */
      }else{u.aegislashWeakStacks=0;u.aegislashWeakPct=0;}
      u.aegislashExhaustion=false;
    }
  });
  (enemies||[]).forEach(function(e){
    if(e&&e.aegislashEnhancedUntil&&time>=e.aegislashEnhancedUntil){
      e.aegislashEnhancedUntil=0;
      if(e.aegislashExhaustion&&rng()<0.30)e.aegislashEnemyStacks=1;
      else{e.aegislashEnemyStacks=0;e.aegislashEnemyPct=0;}
      e.aegislashExhaustion=false;
    }
  });
}
function clearAegislashSwordEffects(u){
  if(!u)return u;
  u.aegislashWeakStacks=0;u.aegislashWeakPct=0;
  u.aegislashEnhancedUntil=0;u.aegislashExhaustion=false;
  u.aegislashBlueStacks=0;u.aegislashBluePct=0;
  u.aegislashBlueRatePct=0;
  /* Compatibilidade com snapshots antigos. */
  u.aegislashBlueUntil=0;u.aegislashBlueDmgMul=1;
  u.aegislashBlueRateMul=1;
  return u;
}
function aegislashEnemyFactor(e){
  var stacks=(e&&e.aegislashEnemyStacks)||0;
  if(!stacks)return 1;
  var cap=e.kind==="boss"?0.25:e.kind==="miniboss"?0.35:0.55;
  var t=(typeof G!=="undefined"&&G?G.time:0);
  var enhanced=(e.aegislashEnhancedUntil||0)>t?2.5:1;
  return 1+Math.min(cap,((e.aegislashEnemyPct)||0.11)*stacks*enhanced);
}
function debuffFloatAt(floatFn,centerFn,u,text,color,size){
  if(!floatFn||!u)return;
  var c=centerFn?centerFn(u.c,u.r):cellCenter(u.c,u.r);
  floatFn(c.x,c.y-62,text,color,size||15);
}
function spawnAegislashBall(list,from,to,color,stage){
  if(!list||!from||!to)return null;
  var ball={x:from.x,y:from.y-18,sx:from.x,sy:from.y-18,
    tx:to.x,ty:to.y-24,
    type:"steel",ability:"aegislash",species:debuffSpeciesIdx("aegislash"),
    stage:stage||0,style:color==="red"?"aegislashRed":"aegislashBlue",
    aegislashBall:color,speed:680,visualOnly:true,visual:true,
    ang:Math.atan2((to.y-24)-(from.y-18),to.x-from.x),
    seed:Math.random()*6.28};
  list.push(ball);
  return ball;
}
function applyAegislashBlue(board,source,tb,rng,floatFn,centerFn,factor,ball){
  rng=rng||Math.random; factor=factor||1; tb=tb||emptyTalentBonuses();
  var maxStacks=3;
  var units=Object.keys(board||{}).map(function(k){return board[k];})
    .filter(function(u){return u&&!u.phoenixEgg;});
  if(!units.length)return null;
  var pool=units.filter(function(u){
    return (u.aegislashBlueStacks||0)<maxStacks;});
  if(!pool.length)pool=units;
  var target=pool[Math.floor(rng()*pool.length)];
  var v=0.14*(1+((source&&source.stage)||0)*0.12)*factor;
  target.aegislashBlueStacks=Math.min(maxStacks,
    (target.aegislashBlueStacks||0)+1);
  target.aegislashBluePct=Math.max(target.aegislashBluePct||0,v);
  if(tb.aegislashApprovingGlance&&rng()<0.35)
    cleanseUnitNegatives(target);
  target.pop=Math.max(target.pop||0,0.8);
  if(ball&&ball.list){
    var tc=centerFn?centerFn(target.c,target.r):cellCenter(target.c,target.r);
    spawnAegislashBall(ball.list,ball.from,tc,"blue",
      source?source.stage:0);
  }
  debuffFloatAt(floatFn,centerFn,target,"🔵 Espada azul!","#7dd3fc",15);
  return target;
}
function applyAegislashRedToBoard(board,tb,rng,floatFn,centerFn,factor,ball){
  rng=rng||Math.random; factor=factor||1; tb=tb||emptyTalentBonuses();
  var maxStacks=3;
  var units=Object.keys(board||{}).map(function(k){return board[k];})
    .filter(function(u){return u&&!u.phoenixEgg;});
  if(!units.length)return null;
  var pool=units.filter(function(u){
    return (u.aegislashWeakStacks||0)<maxStacks;});
  if(!pool.length)pool=units;
  var target=pool[Math.floor(rng()*pool.length)];
  if((target.aegislashWeakStacks||0)>0){
    target.aegislashEnhancedUntil=((ball&&ball.time)||
      (typeof G!=="undefined"&&G?G.time:0))+8;
    if(tb.aegislashInevitableExhaustion)
      target.aegislashExhaustion=true;
  }
  target.aegislashWeakStacks=Math.min(maxStacks,
    (target.aegislashWeakStacks||0)+1);
  target.aegislashWeakPct=Math.max(target.aegislashWeakPct||0,
    0.11*factor);
  target.pop=Math.max(target.pop||0,0.8);
  if(ball&&ball.list){
    var tc=centerFn?centerFn(target.c,target.r):cellCenter(target.c,target.r);
    spawnAegislashBall(ball.list,ball.from,tc,"red",ball.stage||0);
  }
  debuffFloatAt(floatFn,centerFn,target,"🔴 Enfraquecido!","#fda4af",15);
  return target;
}
function applyAegislashRedToEnemy(enemies,ownerSide,tb,rng,floatFn,factor,ball){
  rng=rng||Math.random; factor=factor||1; tb=tb||emptyTalentBonuses();
  var maxStacks=3;
  var pool=(enemies||[]).filter(function(e){
    return e&&!e.dead&&e.hp>0&&coopCanTarget(ownerSide||"player",e);});
  if(!pool.length)return null;
  var eligible=pool.filter(function(e){
    return (e.aegislashEnemyStacks||0)<maxStacks;});
  if(eligible.length)pool=eligible;
  var target=pool[Math.floor(rng()*pool.length)];
  if((target.aegislashEnemyStacks||0)>0){
    target.aegislashEnhancedUntil=((ball&&ball.time)||
      (typeof G!=="undefined"&&G?G.time:0))+8;
    if(tb.aegislashInevitableExhaustion)
      target.aegislashExhaustion=true;
  }
  target.aegislashEnemyStacks=Math.min(maxStacks,
    (target.aegislashEnemyStacks||0)+1);
  target.aegislashEnemyPct=Math.max(target.aegislashEnemyPct||0,
    0.11*factor);
  if(ball&&ball.list)
    spawnAegislashBall(ball.list,ball.from,
      {x:target.x,y:target.y},"red",ball.stage||0);
  if(floatFn)floatFn(target.x,target.y-target.size-20,
    "🔴 Enfraquecido!","#fda4af",15);
  return target;
}
/* Disparo da fusão das espadas. ctx: {mode,board,enemies,
   ownerSide,tb,rng,float,centerFn,projectiles,origin,
   onAegislashRed(event)}. Cada espada consumida joga a bola da
   própria cor; talentos podem jogar bolas extras da mesma cor. */
function triggerAegislashFusion(ctx,consumed,result){
  if(!ctx||!result)return [];
  var rng=ctx.rng||Math.random;
  var tb=ctx.tb||emptyTalentBonuses();
  var swords=(consumed||[]).filter(isRealAegislashUnit);
  var events=[];
  if(tb.aegislashAncientMagic&&isAegislashSpecies(result.species)){
    swords.forEach(function(sw){
      if((sw.aegislashBlueStacks||0)>(result.aegislashBlueStacks||0)){
        result.aegislashBlueStacks=sw.aegislashBlueStacks;
        result.aegislashBluePct=sw.aegislashBluePct||0.14;
      }
    });
  }
  swords.forEach(function(sword){
    var color=aegislashColorOf(sword);
    var casts=[1,1,1]; /* 3 orbes por espada */
    if(tb.aegislashSupreme)casts.push(1);
    if(sword.aegislashAwakened)casts.push(1,1,1);
    if(tb.aegislashBalance)casts.push(0.5);
    casts.forEach(function(factor){
      var ball={list:ctx.projectiles,from:ctx.origin,stage:sword.stage,time:ctx.time||0};
      var target=null;
      if(color==="blue"||ctx.mode==="coop"){
        target=applyAegislashBlue(ctx.board,sword,tb,rng,ctx.float,
          ctx.centerFn,factor,ball);
      }else if(ctx.mode==="pvp"){
        if(ctx.onAegislashRed){
          var ev={kind:"aegislashRed",stage:sword.stage,factor:factor,
            tb:{aegislashInevitableExhaustion:
              !!tb.aegislashInevitableExhaustion}};
          ctx.onAegislashRed(ev);
          target=ev;
        }
      }else{
        target=applyAegislashRedToEnemy(ctx.enemies,ctx.ownerSide,tb,
          rng,ctx.float,factor,ball);
      }
      events.push({color:color,factor:factor,target:target,
        stage:sword.stage});
    });
  });
  return events;
}
function xatuPromoteBoard(board,tb,time,rng,floatFn,centerFn){
  rng=rng||Math.random;
  var units=Object.keys(board||{}).map(function(k){return board[k];})
    .filter(function(u){return u&&!u.phoenixEgg&&u.stage<FUSION_MAX-1;});
  if(!units.length){
    if(floatFn)floatFn(360,180,"🦉 Todas no nível máximo","#5eead4",15);
    return null;
  }
  var target=units[Math.floor(rng()*units.length)];
  var gain=1;
  if(tb.xatuDoubleDemote&&rng()<0.35)gain=2;
  var fromStage=target.stage;
  target.stage=Math.min(FUSION_MAX-1,target.stage+gain);
  target.pop=1;
  if(tb.xatuFast||tb.xatuLongStun){
    target.xatuBoostUntil=time+8;
    target.xatuBoostRateMul=tb.xatuFast?1.25:(target.xatuBoostRateMul||1);
    target.xatuBoostDmgMul=tb.xatuLongStun?1.25:(target.xatuBoostDmgMul||1);
  }
  debuffFloatAt(floatFn,centerFn,target,
    "🦉 Fusão +"+(target.stage-fromStage)+"!","#5eead4",16);
  var promoted=[target];
  if(tb.xatuArea||tb.xatuSupreme){
    var nbs=neighborsOf(board,target,false).filter(function(nb){
      return nb&&!nb.phoenixEgg&&nb.stage<FUSION_MAX-1;});
    if(nbs.length){
      var nb=nbs[Math.floor(rng()*nbs.length)];
      nb.stage=Math.min(FUSION_MAX-1,nb.stage+1);nb.pop=1;
      debuffFloatAt(floatFn,centerFn,nb,"🦉 Fusão +1!","#5eead4",15);
      promoted.push(nb);
    }else if(tb.xatuSupreme&&target.stage<FUSION_MAX-1){
      target.stage++;target.pop=1;
    }
  }
  return {target:target,promoted:promoted,fromStage:fromStage,
    toStage:target.stage};
}
function sanitizeDebuffTb(event){
  var raw=(event&&event.tb)||{}, tb=emptyTalentBonuses();
  ["xatuFast","xatuLongStun","xatuDoubleDemote","xatuMana",
   "xatuArea","xatuCleanse","xatuSupreme","mismagiusCruelJoke",
   "mismagiusRavenGift","mismagiusPolymorph","mismagiusUnstable",
   "mismagiusMagicCircle","mismagiusCurseCircle","mismagiusSupreme",
   "aegislashAncientMagic","aegislashAwakening",
   "aegislashInevitableExhaustion","aegislashApprovingGlance",
   "aegislashEternalGaze","aegislashBalance",
   "aegislashSupreme"].forEach(function(k){
    tb[k]=!!raw[k];
  });
  return tb;
}
function stepDebuffState(state,ctx){
  if(!state||!ctx)return;
  var time=ctx.time||0, board=ctx.board||{}, enemies=ctx.enemies||[];
  var rng=ctx.rng||Math.random;
  aegislashEnhancedExpiry(board,enemies,time,rng);
  /* Círculos da Mismagius + Polimorfia + Olhar Eterno (2.63). */
  var witchTb=ctx.tbFor?ctx.tbFor(debuffSpeciesIdx("witch"))
    :emptyTalentBonuses();
  var witches=debuffUnits(board,"witch");
  if(witches.length&&witchTb.mismagiusMagicCircle&&!state.magicCircle)
    state.magicCircle=mismagiusRandomCell(rng,null);
  if(witches.length&&witchTb.mismagiusCurseCircle&&!state.curseCircleSent){
    state.curseCircleSent=true;
    if(ctx.mode==="pvp"&&ctx.onCurseCircle)ctx.onCurseCircle();
    else if(!state.curseCircle)
      state.curseCircle=mismagiusRandomCell(rng,null);
  }
  if(state.curseCircle){
    Object.keys(board).forEach(function(k){
      var u=board[k];if(!u)return;
      var on=u.c===state.curseCircle.c&&u.r===state.curseCircle.r;
      u.curseCircleHeal=!!(on&&state.curseCircleHostile);
      if(!on)return;
      if(state.curseCircleHostile){
        u.curseUntil=Math.max(u.curseUntil||0,time+1.2);
        u.curseRateMul=0.8;
      }else{
        u.charmUntil=Math.max(u.charmUntil||0,time+1.2);
        u.charmDmgMul=Math.max(u.charmDmgMul||0,1.25);
        u.charmRateMul=Math.max(u.charmRateMul||0,1.15);
      }
    });
  }
  if(witchTb.mismagiusPolymorph){
    witches.forEach(function(w){
      if(w.stage<2||w.mimeCopy)return;
      if(w.polymorphAt===undefined)w.polymorphAt=time+25;
      if(time<w.polymorphAt)return;
      var deck=(ctx.deck||[]).filter(function(idx){
        return idx!==w.species&&SPECIES[idx];});
      if(!deck.length)return;
      w.species=deck[Math.floor(rng()*deck.length)];
      w.polymorphAt=undefined;w.pop=1;
      w.aegislashColor=null;
      initAegislashUnit(w,rng,null,
        ctx.tbFor?ctx.tbFor(w.species):null);
      if(ctx.float){var pc=ctx.centerFn?ctx.centerFn(w.c,w.r)
        :cellCenter(w.c,w.r);
        ctx.float(pc.x,pc.y-62,"🔀 Polimorfia!","#f0abfc",15);}
      if(ctx.onPolymorph)ctx.onPolymorph(w);
    });
  }
  var aegTb=ctx.tbFor?ctx.tbFor(debuffSpeciesIdx("aegislash"))
    :emptyTalentBonuses();
  var bossPresent=enemies.some(function(e){
    return e&&!e.dead&&e.kind==="boss"&&
      coopCanTarget(ctx.ownerSide||"player",e);});
  if(bossPresent&&!state.eternalBossSeen){
    state.eternalBossSeen=true;
    if(aegTb.aegislashEternalGaze){
      var swords=debuffUnits(board,"aegislash")
        .filter(isRealAegislashUnit);
      var blue=swords.filter(function(u){
        return aegislashColorOf(u)==="blue";})[0];
      var red=swords.filter(function(u){
        return aegislashColorOf(u)==="red";})[0];
      var chosen=[blue,red].filter(Boolean);
      if(chosen.length)triggerAegislashFusion({
        mode:ctx.mode,board:board,enemies:enemies,
        ownerSide:ctx.ownerSide,tb:aegTb,rng:rng,float:ctx.float,
        centerFn:ctx.centerFn,projectiles:ctx.projectiles,time:time,
        origin:ctx.centerFn?ctx.centerFn(chosen[0].c,chosen[0].r)
          :cellCenter(chosen[0].c,chosen[0].r),
        onAegislashRed:ctx.onAegislashRed},chosen,chosen[0]);
    }
  }else if(!bossPresent)state.eternalBossSeen=false;
  /* Aegislash não age por tempo: só na fusão das espadas
     (triggerAegislashFusion). */
  /* Froslass: nevasca periódica em todos. */
  var fros=debuffUnits(board,"frost");
  if(fros.length){
    if(state.nextFrostAt===null)state.nextFrostAt=time+5;
    if(time>=state.nextFrostAt){
      var f=fros[0], ftb=ctx.tbFor?ctx.tbFor(f.species):emptyTalentBonuses();
      var period=ftb.froslassSupreme?6:ftb.froslassFast?7:9;
      state.nextFrostAt=time+period;
      state.frostUntil=time+3;
      enemies.forEach(function(e){
        if(e.dead||!coopCanTarget(ctx.ownerSide||"player",e))return;
        applySlow(e,ftb.froslassSupreme?0.45:ftb.froslassStrongSlow?0.55:0.68,3);
        if(ftb.froslassDamage)ctx.damage(e,120*(1+f.stage)*FUSION_ABILITY_MUL[f.stage],"ice");
        if(ftb.froslassVuln){e.vulnRate=0.10;e.vulnStacks=Math.max(e.vulnStacks||0,1);e.vulnUntil=time+3;}
        if((ftb.froslassFreeze||ftb.froslassSupreme)&&rng()<0.10)applyHardControl(e,0.8,time);
      });
      if(ctx.float)ctx.float(360,150,"🌨️ Nevasca!","#bae6fd",16);
    }
  }
  /* Ariados: teias em pontos aleatórios do caminho. */
  var spiders=debuffUnits(board,"trapper");
  if(spiders.length){
    if(state.nextWebAt===null)state.nextWebAt=time+4;
    if(time>=state.nextWebAt){
      var a=spiders[0], atb=ctx.tbFor?ctx.tbFor(a.species):emptyTalentBonuses();
      state.nextWebAt=time+8;
      var count=2+(atb.ariadosExtraWeb?1:0)+(atb.ariadosSupreme?1:0);
      for(var i=0;i<count;i++){
        state.webs.push({id:++state.webSeq,dist:rng()*pathLen*0.9+pathLen*0.05,
          until:time+(atb.ariadosLongWeb?16:11),stage:a.stage,
          slow:atb.ariadosSupreme?0.5:atb.ariadosStrongSlow?0.6:0.72,
          vuln:atb.ariadosVuln||atb.ariadosSupreme?0.18:0.12,
          poison:!!(atb.ariadosPoison||atb.ariadosSupreme),
          splash:!!atb.ariadosSplash,hit:{}});
      }
      if(ctx.float)ctx.float(360,150,"🕸️ Teias!","#d8b4fe",16);
    }
  }
  state.webs=state.webs.filter(function(w){return time<w.until;});
  state.webs.forEach(function(w){
    enemies.forEach(function(e){
      if(e.dead||Math.abs(e.dist-w.dist)>55)return;
      applySlow(e,w.slow,1.2);
      e.vulnRate=w.vuln;e.vulnStacks=Math.max(e.vulnStacks||0,1);e.vulnUntil=time+2;
      e.webUntil=time+1.2;
      if(w.poison)addDot(e,"poison",80*(1+w.stage),3,false);
      if(w.splash&&!w.hit[e.id||e.dist]){
        w.hit[e.id||e.dist]=true;
        enemies.slice().forEach(function(o){
          if(o!==e&&!o.dead&&Math.hypot(o.x-e.x,o.y-e.y)<80)ctx.damage(o,150*(1+w.stage),"bug");
        });
      }
    });
  });
  /* Referências periódicas: poça ácida, canto, furacão. */
  Object.keys(board).forEach(function(k){
    var u=board[k];if(!u||u.iceFrozen)return;
    var rk=refKindOf(u.species);
    if(rk==="alchemist"){
      if(u.alchemistNext===undefined)u.alchemistNext=time+4;
      if(time>=u.alchemistNext){
        u.alchemistNext=time+7;
        var target=pickTarget(enemies,"first",0,0,0,null,ctx.ownerSide||"player");
        if(target)state.puddles.push({dist:target.dist,until:time+6,stage:u.stage});
      }
    }
    if(rk==="banshee"){
      if(u.bansheeNext===undefined)u.bansheeNext=time+5;
      if(time>=u.bansheeNext){
        var btb=ctx.tbFor?ctx.tbFor(u.species):emptyTalentBonuses();
        u.bansheeNext=time+(btb.refBanshee?5:7);
        var ctr=cellCenter(u.c,u.r);
        enemies.slice().forEach(function(e){
          if(e.dead||!coopCanTarget(ctx.ownerSide||"player",e))return;
          if(Math.hypot(e.x-ctr.x,e.y-ctr.y)<260){
            ctx.damage(e,260*FUSION_ABILITY_MUL[u.stage],"ice");
            applySlow(e,0.6,2);
          }
        });
        if(ctx.float)ctx.float(ctr.x,ctr.y-62,"🎵 Canto!","#bae6fd",14);
      }
    }
    if(rk==="windArcher"){
      if(u.hurricaneNext===undefined)u.hurricaneNext=time+6;
      if(time>=u.hurricaneNext){u.hurricaneUntil=time+4;u.hurricaneNext=time+12;}
    }
  });
  state.puddles=state.puddles.filter(function(p){return time<p.until;});
  state.puddles.forEach(function(p){
    enemies.forEach(function(e){
      if(!e.dead&&Math.abs(e.dist-p.dist)<60){
        ctx.damage(e,90*(1+p.stage)*0.25,"poison");
        applySlow(e,0.85,0.8);
      }
    });
  });
}
/* Alvo de carta para Xatu/Mismagius: maior classe de fusão. */
function debuffPickUnit(board,rng){
  var units=Object.keys(board||{}).map(function(k){return board[k];})
    .filter(function(u){return u&&!u.phoenixEgg;});
  if(!units.length)return null;
  var maxStage=Math.max.apply(null,units.map(function(u){return u.stage;}));
  var pool=units.filter(function(u){return u.stage===maxStage;});
  return pool[Math.floor((rng||Math.random)()*pool.length)];
}
function applyXatuToBoard(board,tb,time,rng,floatFn,centerFn){
  var target=debuffPickUnit(board,rng);
  if(!target)return null;
  var stun=tb.xatuLongStun?4:2;
  target.stunUntil=Math.max(target.stunUntil||0,time+stun);
  target.xatuUntil=time+(tb.xatuFast?2.5:5);
  target.xatuDemote=tb.xatuDoubleDemote&&rng()<0.35?2:1;
  if(tb.xatuArea||tb.xatuSupreme){
    neighborsOf(board,target,false).forEach(function(nb){
      nb.stunUntil=Math.max(nb.stunUntil||0,time+1.2);
    });
  }
  debuffFloatAt(floatFn,centerFn,target,"🦉 Maldição −"+target.xatuDemote+" em "+(tb.xatuFast?"2,5":"5")+"s","#d8b4fe",16);
  return target;
}
function stepXatuPending(board,time,floatFn){
  Object.keys(board||{}).forEach(function(k){
    var u=board[k];
    if(u&&u.xatuUntil&&time>=u.xatuUntil){
      u.stage=Math.max(0,u.stage-(u.xatuDemote||1));
      u.xatuUntil=0;u.pop=1;
      if(floatFn){var c=cellCenter(u.c,u.r);floatFn(c.x,c.y-62,"🦉 Fusão −"+(u.xatuDemote||1),"#5eead4",15);}
    }
  });
}
function mismagiusTargets(board,rng,count){
  var units=Object.keys(board||{}).map(function(k){return board[k];})
    .filter(function(u){return u&&!u.phoenixEgg;});
  units.sort(function(a,b){return b.stage-a.stage;});
  var out=[];
  while(units.length&&out.length<count){
    var maxStage=units[0].stage;
    var pool=units.filter(function(u){return u.stage===maxStage;});
    var t=pool[Math.floor((rng||Math.random)()*pool.length)];
    out.push(t);units.splice(units.indexOf(t),1);
  }
  return out;
}
function applyMismagiusCurse(board,tb,time,rng,floatFn){
  tb=tb||emptyTalentBonuses();
  var count=1+(tb.mismagiusCruelJoke?1:0);
  var targets=mismagiusTargets(board,rng,count);
  targets.forEach(function(target,i){
    var dur=(tb.mismagiusSupreme?10:7);
    if(i>0)dur=4; /* Piada Cruel: adicional some em 4s */
    target.curseUntil=Math.max(target.curseUntil||0,time+dur);
    target.curseRateMul=0.8;
    if(floatFn){var c=cellCenter(target.c,target.r);
      floatFn(c.x,c.y-62,"🔮 Amaldiçoado!","#d8b4fe",15);}
  });
  return targets[0]||null;
}
function applyMismagiusCharm(board,tb,time,rng,floatFn){
  tb=tb||emptyTalentBonuses();
  var count=1+(tb.mismagiusCruelJoke?1:0);
  var targets=mismagiusTargets(board,rng,count);
  targets.forEach(function(target,i){
    var dur=i>0?4:8;
    target.charmUntil=Math.max(target.charmUntil||0,time+dur);
    target.charmDmgMul=tb.mismagiusSupreme?1.45:1.25;
    target.charmRateMul=1.15;
    target.charmCrit=0;
    if(floatFn){var c=cellCenter(target.c,target.r);
      floatFn(c.x,c.y-62,"✨ Encantado!","#f0abfc",15);}
  });
  return targets[0]||null;
}
function mismagiusRavenFusion(board,floatFn){
  var witches=debuffUnits(board,"witch"), hit=[];
  witches.forEach(function(w){
    neighborsOf(board,w,false).forEach(function(nb){
      if(hit.indexOf(nb)>=0)return;hit.push(nb);
      nb.ravenStacks=Math.min(30,(nb.ravenStacks||0)+1);
      nb.pop=Math.max(nb.pop||0,0.8);
      if(floatFn){var c=cellCenter(nb.c,nb.r);
        floatFn(c.x,c.y-62,"🐦‍⬛ +10%","#c4b5fd",14);}
    });
  });
  return hit;
}
function mismagiusRandomCell(rng,avoid){
  for(var i=0;i<20;i++){
    var cell={c:Math.floor((rng||Math.random)()*COLS),
      r:Math.floor((rng||Math.random)()*ROWS)};
    if(!avoid||cell.c!==avoid.c||cell.r!==avoid.r)return cell;
  }
  return {c:0,r:0};
}
function mismagiusCircleFusion(state,result,tb,summonCostValue,rng){
  if(!state||!result||!tb||!tb.mismagiusMagicCircle)return 0;
  if(!state.magicCircle)
    state.magicCircle=mismagiusRandomCell(rng,null);
  var cell=state.magicCircle;
  if(result.c!==cell.c||result.r!==cell.r)return 0;
  var mana=Math.round(100+0.40*(summonCostValue||0));
  state.magicCircle=mismagiusRandomCell(rng,cell);
  return mana;
}

/* Fusão envolvendo Xatu/Mismagius/Aegislash (jogador): PvP manda
   para o oponente (online) ou aplica no bot; campanha/coop usa
   o efeito equivalente. Cópia do Mew não dispara. */
function refOnFusion(consumed,result){
  if(!result)return;
  /* Fusão comum remove o debuff da espada vermelha (e o buff
     azul), mesmo se o resultado for a mesma carta em nível
     superior. Celebi não passa por aqui: subir pelo Celebi
     mantém o debuff. */
  clearAegislashSwordEffects(result);
  var merges=0,charges=0;
  (consumed||[]).forEach(function(u){
    if(!u)return;
    merges=Math.max(merges,u.refMerges||0);
    charges=Math.max(charges,u.refCharges||0);
    if(refKindOf(u.species)==="ridingHood")charges++;
  });
  if(refKindOf(result.species)==="robot")result.refMerges=Math.min(10,merges+1);
  if(refKindOf(result.species)==="ridingHood")result.refCharges=Math.min(10,charges+1);
}
function triggerDebuffFusionPlayer(involvedSpecies,resultUnit,involvedUnits){
  if(!G||!resultUnit)return;
  if(!G.debuff)G.debuff=createDebuffState(META.deck);
  /* Espadas: só as consumidas de verdade disparam, cada uma com
     a bola da própria cor a partir da casa da fusão. */
  triggerAegislashFusion({
    mode:G.mode,board:G.board,enemies:G.enemies,ownerSide:"player",
    tb:talentBonuses(debuffSpeciesIdx("aegislash")),
    rng:Math.random,float:addFloat,centerFn:cellCenter,
    projectiles:G.projectiles,time:G.time,
    origin:cellCenter(resultUnit.c,resultUnit.r),
    onAegislashRed:function(ev){
      if(window.PVP&&PVP.sendDebuffEffect)PVP.sendDebuffEffect(ev);
    }
  },involvedUnits||[],resultUnit);
  var kinds={};
  if(involvedUnits&&involvedUnits.length){
    /* Cópia do Mew consumida não dispara: só carta de verdade. */
    involvedUnits.forEach(function(u){
      if(!u||u.mimeCopy)return;
      var k=SPECIES[u.species]&&SPECIES[u.species].debuffKind;
      if(k==="shaman"||k==="witch")kinds[k]=true;
    });
  }else{
    (involvedSpecies||[]).forEach(function(idx){
      var k=SPECIES[idx]&&SPECIES[idx].debuffKind;
      if(k==="shaman"||k==="witch")kinds[k]=true;
    });
  }
  if(SPECIES[resultUnit.species].debuffKind)kinds[SPECIES[resultUnit.species].debuffKind]=true;
  Object.keys(kinds).forEach(function(kind){
    var idx=debuffSpeciesIdx(kind), tb=talentBonuses(idx);
    if(kind==="shaman"){
      if(tb.xatuCleanse)Object.keys(G.board).forEach(function(k){
        var u=G.board[k];u.curseUntil=0;u.stunUntil=0;u.slimeUntil=0;u.iceFrozen=false;
      });
      if(tb.xatuMana&&G.mode!=="pvp")gainMana(manaCommonReward(playerManaProgress())*2);
      if(G.mode==="pvp"&&window.PVP&&PVP.sendDebuffEffect)
        PVP.sendDebuffEffect({kind:"xatu",tb:tb});
      else if(G.mode==="coop"){
        /* Cooperativo: sobe carta aleatória do parceiro. Quem
           simula é o anfitrião (partnerSim); convidado só envia
           a ação e recebe o snapshot já promovido. */
        var partnerBoard=(window.COOP&&COOP.partnerSim)
          ?COOP.partnerSim.board:null;
        if(partnerBoard)xatuPromoteBoard(partnerBoard,tb,G.time,
          Math.random,addFloat,function(c,r){
            return cellCenterGeo(coopPartnerGeometry(),c,r);});
      }else{
        /* Campanha: sobe carta aleatória do próprio campo. */
        xatuPromoteBoard(G.board,tb,G.time,Math.random,addFloat,null);
      }
    }
    if(kind==="witch"){
      var circleMana=mismagiusCircleFusion(G.debuff,resultUnit,tb,
        summonCost(),Math.random);
      if(circleMana){gainMana(circleMana);
        addFloat(360,BY+118,"⭕ +"+circleMana+" mana","#f0abfc",15);}
      if(tb.mismagiusRavenGift){
        G.debuff.ravenFusions=(G.debuff.ravenFusions||0)+1;
        mismagiusRavenFusion(G.board,addFloat);
      }else if(G.mode==="pvp"&&window.PVP&&PVP.sendDebuffEffect){
        PVP.sendDebuffEffect({kind:"mismagius",tb:tb});
        if(tb.mismagiusSupreme)applyMismagiusCharm(G.board,tb,G.time,Math.random,addFloat);
      }else{
        applyMismagiusCharm(G.board,tb,G.time,Math.random,addFloat);
        G.enemies.forEach(function(e){
          if(!e.dead&&coopCanTarget("player",e)){applySlow(e,0.75,4);e.vulnRate=0.12;e.vulnStacks=Math.max(e.vulnStacks||0,1);e.vulnUntil=G.time+4;}
        });
      }
    }
  });
}
function receiveDebuffEffect(event){
  if(!G||!event)return;
  var tb=sanitizeDebuffTb(event);
  if(event.kind==="xatu"){
    applyXatuToBoard(G.board,tb,G.time,Math.random,addFloat);
    if(tb.xatuMana)gainMana(-manaCommonReward(playerManaProgress())*2);
  }
  if(event.kind==="mismagius")applyMismagiusCurse(G.board,tb,G.time,Math.random,addFloat);
  if(event.kind==="mismagiusCurseCircle"){
    if(!G.debuff)G.debuff=createDebuffState(META.deck);
    G.debuff.curseCircle=mismagiusRandomCell(Math.random,null);
    G.debuff.curseCircleHostile=true;
  }
  if(event.kind==="aegislashRed"){
    var factor=Math.max(0.5,Math.min(1,event.factor||1));
    applyAegislashRedToBoard(G.board,tb,Math.random,addFloat,null,factor,
      {list:G.projectiles,from:{x:360,y:BY-72},stage:event.stage||0});
  }
  updateHUD();
}
function unitStats(u){
  var sp=SPECIES[u.species], tb=talentBonuses(u.species), disp=speciesDisplay(u.species);
  var cardLevel=u.mimeCopy?(u.mimeCopy.cardLevel||1):battleCardLevel(u.species);
  var collectionLevel=u.mimeCopy?(u.mimeCopy.level||7):(G.eventLevel||META.cards[u.species].level);
  var mimeTb=talentBonuses(harlequinSpeciesIdx());
  /* Auras de chefe do PvP: Snorlax silencia suporte/Sincronia,
     Muk reduz o dano dos Pokémon do tabuleiro. */
  var aura=(G&&G.mode==="pvp"&&window.pvpBossAura)?pvpBossAura(G.enemies,G.time)
    :{silenced:false,unitDmgMul:1};
  var equip=(G&&G.hero&&G.hero.equip)||{teamDmg:0,teamRate:0};
  var heroBuff=(G&&G.time<(G.heroBuffUntil||0))?(G.heroBuffDmg||0):0;
  var alignIdx=alignmentSpeciesIdx();
  var supportMulBySpecies=supportMulBySpeciesFor(META.deck,talentBonuses);
  var moltresIdx=furySpeciesIdx();
  var heroTeam=(G&&G.heroFx)?heroFxTeamBonuses(G.heroFx,G.time)
    :{dmg:0,rate:0,crit:0,critDmg:0};
  var bubbleMul=(G&&G.heroFx)?heroFxUnitMul(G.heroFx,u,G.time)
    :{dmgMul:1,rateMul:1,crit:0,critDmg:0,bubble:false};
  var bonusOpts={time:G?G.time:0,silenced:aura.silenced,teamDmg:(equip.teamDmg||0)+heroBuff+heroTeam.dmg+celebiRageBonus(G?G.celebi:null)+(G&&G.mime&&G.time<(G.mime.bonusUntil||0)?0.20:0),
     teamRate:(equip.teamRate||0)+heroTeam.rate,
     alignMul:alignIdx>=0?talentBonuses(alignIdx).alignMul:1,
     supportMulBySpecies:supportMulBySpecies};
  if(G&&G.moltres&&moltresIdx>=0)
    Object.assign(bonusOpts,moltresBoardOpts(G.moltres,talentBonuses(moltresIdx),G.time));
  var bonus=(G&&G.board)?computeBoardBonuses(G.board,G.hero?G.hero.def:null,
    bonusOpts)[key(u.c,u.r)]:null;
  var engTb=talentBonuses(engineerSpeciesIdx());
  /* Vínculo do Engenheiro só existe com Magnemite no deck/campo:
     sem ele, nada de BFS por ataque. */
  var hasEngineer=META.deck.indexOf(engineerSpeciesIdx())>=0||
    isEngineerSpecies(u.species);
  var link=(G&&G.board&&hasEngineer)?engineerLinkInfo(G.board,u,engTb,
    META.cards[engineerSpeciesIdx()]?META.cards[engineerSpeciesIdx()].level:1)
    :{dmgMul:1,critDmgMul:1,size:0,bonus:0};
  var engineerArea=(G&&G.time<(u.engineerAreaUntil||0))
    ?{radius:92,factor:0.40}:null;
  var engineerRateMul=(G&&G.time<(u.engineerRateUntil||0))?1.70:1;
  var baseDmg=speciesCollectionDamage(u.species,collectionLevel)*
      FUSION_DMG_MUL[u.stage]*bubbleMul.dmgMul*
      battleCardDmgMul(cardLevel)*tb.dmgMul*(sp.shortRange?1:FREE_RANGE_DMG_MUL)*
      (bonus?bonus.dmgMul:1)*aura.unitDmgMul*(u.mimeCopy?(1-(u.mimeCopy.reduction||0)):1)*link.dmgMul;
  var zapdosInfo=null, finalDmg=baseDmg;
  var finalBonusDmg=speciesCollectionBonusDamage(u.species,collectionLevel)*
      FUSION_DMG_MUL[u.stage]*tb.dmgMul*(u.mimeCopy?(1-(u.mimeCopy.reduction||0)):1);
  if(isZapdosSpecies(u.species)){
    initZapdosUnit(u);
    zapdosInfo=zapdosAttackInfo(G?G.board:{},G?G.zapdos:null,u,tb,G?G.time:0);
    /* Dano por carga NÃO usa o multiplicador exponencial da
       fusão (senão a coroa explodiria); usa nível de mana,
       talentos/forma, suporte/time, aura de chefe e redução
       de cópia. Carregado/extra/Alta Tensão/Professor valem
       para o ataque inteiro (base + cargas). */
    var chargeDmg=zapdosStats(collectionLevel).chargeDmg*
      battleCardDmgMul(cardLevel)*tb.dmgMul*
      (bonus?bonus.dmgMul:1)*aura.unitDmgMul*
      (u.mimeCopy?(1-(u.mimeCopy.reduction||0)):1);
    zapdosInfo.chargeDmg=chargeDmg;
    finalDmg=(baseDmg+zapdosInfo.charges*chargeDmg)*
      zapdosInfo.chargedMul*zapdosInfo.boardMul;
    finalBonusDmg*=zapdosInfo.chargedMul*zapdosInfo.boardMul;
  }
  var emp=zubatEmpowerInfo(u,G?G.time:0);
  var monkMul=mewtwoDamageMul(G?G.mewtwo:null,u,G?G.time:0);
  var giratinaTb=talentBonuses(giratinaSpeciesIdx());
  var phoenixTb=talentBonuses(phoenixSpeciesIdx());
  var giratinaMul=isGiratinaSpecies(u.species)
    ?giratinaDamageMul(G?G.board:{},u,giratinaTb):1;
  var phoenixInf=isPhoenixSpecies(u.species)
    ?phoenixInfo(G?G.board:{},phoenixTb,G?G.phoenix:null):null;
  var phoenixMul=phoenixInf?phoenixInf.dmgMul:1;
  var debuffMul=debuffUnitMul(G?G.board:{},u,tb,G?G.time:0,talentBonuses,G?G.debuff:null);
  if(u.phoenixEgg&&isPhoenixSpecies(u.species)){
    finalDmg=0;finalBonusDmg=0;
  }
  var genMul=genesectUnitMul(u,tb,G?G.time:0);
  var monkSplash=bonus&&bonus.harmony
    ?mewtwoHarmonySplash(tb,G?G.mewtwo:null,G?G.time:0):null;
  return {
    type:disp.type, abilityKind:tb.form?tb.form.abilityKind:(sp.abilityKind||sp.type), form:tb.form,
    zubatEmpower:emp,zubatSplash:emp.splash,
    bonus:bonus, talentFx:tb,
    fusionLevel:fusionLevel(u.stage), evoStage:evoStageOf(u.stage),
    fusionMul:FUSION_ABILITY_MUL[u.stage],
    dmg: finalDmg*emp.dmgMul*monkMul*giratinaMul*phoenixMul*debuffMul.dmgMul*
      genMul.dmgMul*
      xerneasGiftMul(G?G.xerneas:null,G?G.time:0), zapdos:zapdosInfo,
    genesect:genMul,
    giratina:isGiratinaSpecies(u.species)?giratinaInfo(G?G.board:{},giratinaTb):null,
    phoenix:phoenixInf,
    rate: (u.phoenixEgg&&isPhoenixSpecies(u.species))?0:
      speciesRate(u.species,collectionLevel)*FUSION_RATE_MUL[u.stage]*battleCardRateMul(cardLevel)*tb.rateMul*
      (bonus?bonus.rateMul:1)*engineerRateMul*bubbleMul.rateMul*emp.rateMul*
      giratinaRateMul(G?G.board:{},u,giratinaTb)*debuffMul.rateMul*genMul.rateMul*
      (phoenixInf?phoenixInf.rateMul:1)*
      xerneasRateMul(G?G.xerneas:null,G?G.time:0)*
      blessingRateMul(u.species,META.deck)*
      ((G&&G.time<(u.slimeUntil||0))?0.5:1)*
      ((G&&G.time<(u.virusUntil||0))?0.4:1)*
      ((G&&G.time<(u.burnUntil||0))?0.55:1), /* baba/infecção/queima */
    engineerLink:link, engineerArea:engineerArea||genMul.splash,
    harmony:!!(bonus&&bonus.harmony),
    harmonySplash:monkSplash,
    fury:!!(bonus&&bonus.fury), superior:!!(bonus&&bonus.superior),
    souls:bonus?bonus.souls||0:0,
    furyNeighbors:bonus?bonus.furyNeighbors||0:0,
    extraTargets:(bonus?bonus.extraTargets||0:0)+((SPECIES[u.species].debuffKind==="witch"&&tb.mismagiusUnstable&&u.stage>=2)?2:0),
    furyCritChance:bonus?bonus.furyCritChance||0:0,
    critChance:Math.max(0,Math.min(0.75,BASE_CRIT_CHANCE+(tb.critChance||0)+
      blessingCritChance(u.species,META.deck)+
      heroTeam.crit+bubbleMul.crit+((equip&&equip.teamCrit)||0)+
      (bonus?bonus.furyCritChance||0:0)+
      (tb.mewtwoNirvana&&bonus&&bonus.harmony?0.05:0)+
      (phoenixInf?phoenixInf.critBonus:0)+
      debuffMul.crit+
      (zapdosInfo&&zapdosInfo.charged?(tb.zapdosChargedCrit||0):0)+
      genMul.critChance)),
    bonusDmg:finalBonusDmg*giratinaMul*phoenixMul*
      xerneasGiftMul(G?G.xerneas:null,G?G.time:0),
    heroBubble:bubbleMul.bubble,
    critDmgMul:critDamageMul(G?G.accountCrit:accountCrit(),
      ((tb.critDmgMul||2)-2)+heroTeam.critDmg+bubbleMul.critDmg+
      ((equip&&equip.teamCritDmg)||0))*
      mimeCritDmgMul(G?G.board:{},mimeTb)*link.critDmgMul*genMul.critDmgMul*
      xerneasCritDmgMul(G?G.xerneas:null,G?G.time:0),
    furySplash:bonus?bonus.furySplash:null,
    target: debuffTargetMode(u,sp.target||"first"),
    shortRange: sp.shortRange?sp.shortRange+u.stage*6+(cardLevel-1)*4:0
  };
}
/* Escolha de alvo pela característica da carta. enemies precisam de
   dist/hp/kind e x/y. shortRange>0 filtra quem está perto (curto alcance);
   sem shortRange, qualquer ponto do caminho vale. */
function pickTarget(enemies,mode,x,y,shortRange,exclude,ownerSide){
  /* 2.36: modos simples em uma passada, sem montar pool nem
     filtrar de novo (era alocação por tiro, nos dois tabuleiros).
     Só "group" monta a lista (teto de 60, como antes). */
  var best=null,bd=0,pool=null,seen=0;
  for(var i=0;i<enemies.length;i++){
    var e=enemies[i];
    if(e.dead||e.hp<=0)continue;
    if(!coopCanTarget(ownerSide,e))continue;
    if(exclude&&exclude.indexOf(e)>=0)continue;
    if(shortRange&&Math.hypot(e.x-x,e.y-y)>shortRange)continue;
    if(mode==="group"){(pool||(pool=[])).push(e);continue;}
    if(mode==="boss"&&e.kind!=="boss"&&e.kind!=="miniboss")continue;
    seen++;
    if(mode==="random"){
      if(Math.random()<1/seen)best=e;
      continue;
    }
    if(!best){best=e;bd=Math.hypot(e.x-x,e.y-y);continue;}
    if(mode==="short"||mode==="near"){
      var d=Math.hypot(e.x-x,e.y-y);
      if(d<bd){bd=d;best=e;}
    }else if(mode==="strong"){if(e.hp>best.hp)best=e;}
    else if(mode==="weak"){if(e.hp<best.hp)best=e;}
    else if(mode==="boss"){
      var rank=e.kind==="boss"?2:1, brank=best.kind==="boss"?2:1;
      if(rank>brank||(rank===brank&&e.dist>best.dist))best=e;
    }
    else if(e.dist>best.dist)best=e; /* first */
  }
  if(mode!=="group")return best;
  if(!pool||!pool.length)return null;
  if(pool.length>60)
    pool=pool.slice().sort(function(a,b){return b.dist-a.dist;}).slice(0,60);
  var bestScore=-1;best=pool[0];
  for(var i2=0;i2<pool.length;i2++){
    var score=0;
    for(var j=0;j<pool.length;j++)
      if(Math.hypot(pool[j].x-pool[i2].x,pool[j].y-pool[i2].y)<95)score++;
    if(score>bestScore||(score===bestScore&&pool[i2].dist>best.dist)){
      bestScore=score;best=pool[i2];
    }
  }
  return best;
}
function pickTargets(enemies,mode,x,y,shortRange,count,ownerSide){
  var out=[];
  count=Math.max(1,count||1);
  while(out.length<count){
    var t=pickTarget(enemies,mode,x,y,shortRange,out,ownerSide);
    if(!t)break;
    out.push(t);
  }
  return out;
}
function enemyStatusIcons(e,time){
  /* Ícones mudam devagar: cache de 120ms por monstro (era
     reconstruído por monstro/quadro nos dois tabuleiros). */
  if(e&&e._iconsAt!==undefined&&time-e._iconsAt<0.12&&time>=e._iconsAt)
    return e._icons||"";
  var icons="";
  if(time<e.stunUntil)icons+="💫";
  if(frostActive(e,time))icons+="🧊"+(e.frostStacks||0);
  else if(time<e.slowUntil||time<(e.frostSlowUntil||0))icons+="❄";
  if(time<(e.iceShieldUntil||0))icons+="🛡️";
  if(time<(e.iceArmorBreakUntil||0))icons+="💔";
  if(time<(e.bitttenUntil||0))icons+="🩸";
  if(e.coopResistControl)icons+="⚖️";
  if(e.miniKind&&typeof coopMinibossById==="function"){
    var miniDef=coopMinibossById(e.miniKind);
    if(miniDef)icons+=miniDef.icon;
  }
  if(typeof minibossTornadoActive==="function"&&
     minibossTornadoActive(e,time))icons+="🌪️";
  if(typeof bossShieldActive==="function"&&bossShieldActive(e,time))
    icons+="🛡️";
  if((e.coopSplitGen||0)>0)icons+="🍮";
  if((e.aegislashEnemyStacks||0)>0)icons+="🔴";
  (e.dots||[]).forEach(function(d){icons+=d.kind==="fire"?"🔥":d.kind==="ghost"?"👻":"☠";});
  if(e){e._icons=icons;e._iconsAt=time;}
  return icons;
}
function damageEnemy(e,amount,atkType,opts){
  if(e.hp<=0||e.dead)return;
  var eff=effectiveness(atkType,e.type);
  var vulnBonus=G.time<e.vulnUntil?(e.vulnRate||0.08)*e.vulnStacks:0;
  var vulnRule=bossResistance(e);
  if(vulnRule)vulnBonus=Math.min(vulnBonus,vulnRule.vulnCap);
  var vuln=1+vulnBonus;
  var dealt=amount*eff*vuln*aegislashEnemyFactor(e)*articunoDamageFactor(e,atkType,G.time,opts)*zubatEnemyDamageFactor(e,G.time)*
    (e.coopDmgTakenMul||1); /* resistência do Grande Mestre */
  if(typeof bossShieldActive==="function"&&bossShieldActive(e,G.time))
    dealt*=0.40; /* Escudo Espectral do Cavaleiro */
  G.totalDamage+=Math.min(e.hp,dealt); /* dano real, sem contar excesso */
  e.hp-=dealt; e.flash=0.12;
  /* número de dano grande subindo (só visual, com respiro por
     monstro para a tela não virar massa de números) */
  if(dealt>=20&&G.time-(e.dmgFloatAt||0)>0.4){
    e.dmgFloatAt=G.time;
    addFloat(e.x+rand(-14,14),e.y-e.size-18,
      formatBigNumber(dealt),eff>1?"#ffd93c":"#ffffff",
      dealt>=600?21:dealt>=250?18:15);
  }
  if(eff>1 && Math.random()<0.3) addFloat(e.x,e.y-e.size-14,"Super eficaz!","#ffc93c",13);
  if(e.hp<=0) killEnemy(e);
}
function killEnemy(e){
  if(e.dead)return; e.dead=true;
  if(G.mode==="coop"&&window.COOP&&COOP.coopBossDeath)
    COOP.coopBossDeath(e);
  if(e.miniKind==="queimadura"&&typeof minibossOnDeath==="function"){
    var burnSide=(G.mode==="coop"&&e.side==="partner"&&
        window.COOP&&COOP.partnerSim)
      ?COOP.coopBossSide("partner")
      :{name:"player",enemies:G.enemies,
        getBoard:function(){return G.board;},
        setBoard:function(b){G.board=b;},
        placeUnit:function(c,r,sp,stage){
          placeUnit(c,r,sp,stage);return G.board[key(c,r)];},
        spawnMinion:function(spec){spawnEnemy(spec);},
        unitPos:function(u){return cellCenter(u.c,u.r);},
        float:addFloat,burst:burst,clearSelection:function(){}};
    minibossOnDeath(burnSide,e,G.time);
  }
  G.kills++;
  /* PvP: abate da onda oculta compartilhada — matar mais rápido
     puxa a próxima onda para os dois lados (js/pvp.js). */
  if(G.mode==="pvp"&&e.pvpWave&&window.PVP&&PVP.onLocalWaveKill)
    PVP.onLocalWaveKill(e);
  if(G.time<(e.heroFlaskMarkUntil||0)&&(e.heroFlaskManaInc||0)>0)
    e.reward=Math.round(e.reward*(1+e.heroFlaskManaInc));
  var manaSplit=null;
  /* Cajado: +mana ao matar sobre a recompensa do abate. No coop
     o bônus é do dono do cajado (fluxo do monstro) e entra depois
     da divisão normal, sem tirar a metade do parceiro. */
  var killEquip=(G.mode==="coop"&&e.side==="partner"&&window.COOP&&
      COOP.partnerSim)?COOP.partnerSim.hero.equip:G.hero.equip;
  var killBonus=Math.round(e.reward*((killEquip&&killEquip.killMana)||0));
  if(G.mode==="coop"&&window.COOP&&COOP.state==="playing"){
    manaSplit=COOP.onLocalKill(e.reward); /* mana dividida com o parceiro */
    if(killBonus>0){
      if(e.side==="partner"&&COOP.partnerSim)COOP.partnerSim.gainMana(killBonus);
      else gainMana(killBonus);
    }
  }else gainMana(e.reward+killBonus);
  /* Sede Insaciável: aliado infectado copia mana; unidade minha
     infectada pelo oponente rouba 30% para ele. */
  if(G.zubat&&G.time<(G.zubat.infectedAllyUntil||0)&&e.reward>0)
    gainMana(Math.max(1,Math.round(e.reward*0.30)));
  if(G.zubat&&G.time<(G.zubat.infectedStealUntil||0)&&e.reward>0&&
     G.mode==="pvp"&&window.PVP&&PVP.sendZubatEffect)
    PVP.sendZubatEffect({kind:"steal",
      mana:Math.max(1,Math.round(e.reward*0.30))});
  if(e.guardian&&e.guardianDemote){
    var demoted=demoteRandomUnit(G.board);
    if(demoted){
      var dctr=cellCenter(demoted.c,demoted.r);
      addFloat(dctr.x,dctr.y-62,"🦅 Guardião: fusão −1","#fda4af",15);
      burst(dctr.x,dctr.y,"#e0563c",14);
    }
  }
  if(e.kind==="miniboss")G.minibossesKilled++;
  if(e.kind==="boss")G.bossesKilled++;
  if(e.kind==="boss"||e.kind==="miniboss")trackMission("bossKill",1);
  sfx(e.kind==="boss"||e.kind==="miniboss"?"bossDeath":"death");
  if(e.kind==="boss"||e.kind==="miniboss"){
    if(e.side==="partner"&&G.mode==="coop"&&window.COOP&&COOP.partnerSim){
      var psim2=COOP.partnerSim;
      if(!psim2.giratina)psim2.giratina=createGiratinaState(psim2.profile.deck);
      giratinaOnEnemyDeath(psim2.giratina,psim2.board,
        botTalentBonuses(psim2.profile,giratinaSpeciesIdx()),e,
        "coop-"+(window.COOP?COOP.wave:G.wave));
    }else if(e.side!=="partner"){
      if(!G.giratina)G.giratina=createGiratinaState(META.deck);
      var gWaveKey=G.mode==="pvp"&&window.PVP?"pvp-"+PVP.bossN:
        G.mode+"-"+G.wave;
      var gDeath=giratinaOnEnemyDeath(G.giratina,G.board,
        talentBonuses(giratinaSpeciesIdx()),e,gWaveKey);
      if(gDeath.marked){
        var gmctr=cellCenter(gDeath.marked.c,gDeath.marked.r);
        addFloat(gmctr.x,gmctr.y-62,"👻 Marcado!","#d8b4fe",15);
        burst(gmctr.x,gmctr.y,"#a855f7",16);
      }
      if(gDeath.pact){
        var gpctr=cellCenter(gDeath.pact.unit.c,gDeath.pact.unit.r);
        addFloat(gpctr.x,gpctr.y-62,"🩸 Pacto: fusão −1","#fda4af",15);
      }
    }
  }
  burstFx(G.particles,e.x,e.y,attackStyleFor(null,e.type,e.type),
    (e.kind==="boss"||e.kind==="miniboss")?34:12,{speed:220,size:6});
  if(e.kind==="boss"||e.kind==="miniboss")ringFx(G.particles,e.x,e.y,attackStyleFor(null,e.type,e.type),58);
  addFloat(e.x,e.y-10,manaSplit
    ?"+✨"+manaSplit.killer+" (🤝 +"+manaSplit.partner+" parceiro)"
    :"+✨"+(e.reward+killBonus),"#ffe082",15);
  if(e.kind==="boss"||e.kind==="miniboss"){
    addFloat(e.x,e.y-34,(e.kind==="boss"?"👑 ":"⭐ ")+e.name+" derrotado!","#ffc93c",17);
    G.shake=e.kind==="boss"?8:5;
  }
  updateHUD();
}
function applyHit(e,proj){
  var type=proj.type, dmg=proj.dmg;
  /* Lança: dano extra do time só em chefe/mini-chefe. */
  if((e.kind==="boss"||e.kind==="miniboss")&&G.hero.equip&&
     G.hero.equip.bossDmg)dmg*=1+G.hero.equip.bossDmg;
  /* Selo Amaldiçoado (chefe do cooperativo): o dano da unidade
     selada cura o chefe em vez de causar dano. */
  if(proj.sourceUnit&&G.time<(proj.sourceUnit.cursedUntil||0)&&
     proj.sourceUnit.curseBoss&&!proj.sourceUnit.curseBoss.dead){
    var priest=proj.sourceUnit.curseBoss;
    var healed=Math.min(priest.maxHp-priest.hp,dmg);
    if(healed>0){
      priest.hp+=healed;
      addFloat(priest.x,priest.y-priest.size-20,
        "🔮 +"+Math.round(healed)+" HP","#c9b8ff",15);
    }
    impactFx(G.particles,e.x,e.y-6,proj,{});
    return;
  }
  /* Modificador do mês do Cooperativo: +20% no tipo da temporada. */
  if(G.mode==="coop"&&G.coopModifier&&G.coopModifier.type===type)
    dmg*=1.2;
  var killsBefore=G.kills;
  /* Dano bônus da carta: acerto extra contra mini-chefe/chefão. */
  if((e.kind==="boss"||e.kind==="miniboss")&&proj.bonusDmg)
    dmg+=proj.bonusDmg;
  /* Talentos da espécie que atirou (bônus reais na batalha). */
  var tb=proj.species!==undefined?talentBonuses(proj.species)
    :(proj.heroId?heroTalentBonuses(proj.heroId)
      :{abilityMul:1,critChance:proj.critChance||0,mastery:false});
  /* Habilidade cresce com o nível de fusão (+18% por nível):
     chance/duração/empurrão/área/cadeia usam fm; dano contínuo usa
     a raiz, porque o dano do projétil já cresceu com a fusão. */
  var fstage=Math.max(0,Math.min(6,proj.stage||0));
  var fm=FUSION_ABILITY_MUL[fstage], fdur=1+fstage*0.09;
  var m=tb.abilityMul*fm, mastery=tb.mastery;
  /* críticos: talento Golpe Certeiro (genérico) + críticos próprios */
  var genericCrit=Math.min(0.65,(proj.critChance||0)+(tb.critChance||0));
  var critHit=false, preCritDmg=dmg;
  if(genericCrit&&proj.ability!=="fighting"&&proj.ability!=="dragon"&&Math.random()<genericCrit){
    dmg*=(proj.critDmgMul||tb.critDmgMul||2);critHit=true;addFloat(e.x,e.y-e.size-16,"CRÍTICO!","#ffd93c",16);
  }
  if(proj.ability==="fighting"&&Math.random()<Math.min(0.5,(mastery?0.40:0.25)*m)){dmg*=2.5;critHit=true;addFloat(e.x,e.y-e.size-16,"CRÍTICO!","#ff8fa3",16);}
  if(proj.ability==="dragon"&&Math.random()<Math.min(0.5,(mastery?0.30:0.15)*m)){dmg*=2;critHit=true;addFloat(e.x,e.y-e.size-16,"CRÍTICO!","#c9b8ff",16);}
  /* Estandarte Protetor: −70% do dano crítico ao redor. */
  if(critHit&&typeof minibossCritAura==="function"&&
     minibossCritAura(G.enemies,e))
    dmg=preCritDmg+(dmg-preCritDmg)*0.30;
  /* Impacto com a forma do tipo/lendária (só visual). */
  impactFx(G.particles,e.x,e.y-6,proj,{crit:critHit,
    splash:!!(proj.harmonySplash||proj.furySplash||proj.zubatSplash||tb.splash)});
  sfx(critHit?"crit":"hit");
  if(proj.species!==undefined&&isVampireSpecies(proj.species)){
    if(tb.zubatSaturation&&proj.zubatEmpowered&&
       G.time<(e.bitttenUntil||0))
      dmg*=1+0.15*((proj.stage||0)+1);
    markBittenEnemy(e,proj.stage,G.time,tb,proj.zubatEmpoweredCount||0);
  }
  dmg=applyDebuffHit({board:G.board,enemies:G.enemies,time:G.time,
    tbFor:talentBonuses,damage:damageEnemy,gainMana:gainMana,
    float:addFloat,ownerSide:"player"},e,proj,dmg);
  if(e.dead){if(G.kills>killsBefore)updateHUD();return;}
  damageEnemy(e,dmg,type);
  if(proj.ability==="giratina"){
    var ricochetFrom=e, ricochetHit=[e];
    for(var rc=0;rc<4;rc++){
      var rBest=null,rBd=190;
      G.enemies.forEach(function(o){
        if(ricochetHit.indexOf(o)>=0||o.dead||!coopCanTarget("player",o))return;
        var rd=Math.hypot(o.x-ricochetFrom.x,o.y-ricochetFrom.y);
        if(rd<rBd){rBd=rd;rBest=o;}
      });
      if(!rBest)break;
      burstFx(G.particles,rBest.x,rBest.y-8,"ghost",7,{speed:180,size:5});
      damageEnemy(rBest,dmg*0.40,type);
      ricochetHit.push(rBest);ricochetFrom=rBest;
    }
  }
  if(proj.phoenixArmorBreak&&!e.dead){
    e.vulnRate=0.08;
    e.vulnStacks=G.time<e.vulnUntil?Math.min(5,(e.vulnStacks||0)+1):1;
    e.vulnUntil=G.time+3*fdur;
  }
  var ab=proj.ability;
  if(ab==="fire") addDot(e,"fire",dmg*0.22*tb.abilityMul*Math.sqrt(fm)*(mastery?1.6:1)*(proj.burnMul||1),(mastery?3.5:2.5)*fdur,false);
  else if(ab==="plant"){
    addDot(e,"plant",dmg*0.18*tb.abilityMul*Math.sqrt(fm),3.5*fdur,false);
    if(Math.random()<(mastery?0.20:0.09*m)&&applyHardControl(e,0.6*fdur,G.time)>0)addFloat(e.x,e.y-e.size-16,"🌿 Preso!","#7bf0a8",13);
  }
  else if(ab==="water") applySlow(e,Math.max(0.35,(mastery?0.5:0.65)-fstage*0.03),(mastery?2.4:1.6)*fdur);
  else if(ab==="ice"&&proj.species!==undefined&&isBlizzardSpecies(proj.species)){
    /* Acerto básico do Articuno: desaceleração do alvo (a nevasca
       periódica é que aplica os acúmulos de Congelamento). */
    var aStats=articunoStats(META.cards[proj.species].level);
    applyFrostSlow(e,aStats.slowPct*(1+fstage*0.18),
      Math.min(50,20+fstage*5),1.6*fdur,G.time);
  }
  else if(ab==="ice"){
    applySlow(e,Math.max(0.28,0.45-fstage*0.025),1.8*fdur);
    if(Math.random()<(mastery?0.20:0.11*m)&&applyHardControl(e,0.8*fdur,G.time)>0)addFloat(e.x,e.y-e.size-16,"❄ Congelado!","#bdeaff",13);
  }
  else if(ab==="zapdos"){
    /* Cadeia própria já resolvida nos 5 projéteis (primeiro +
       4 adicionais): nada de cadeia elétrica genérica aqui.
       Ataque do Raio: 10% uma vez por ataque, só no principal,
       200% do ataque (sem crítico/dano bônus por cima). */
    if(proj.zapdosLightning&&!e.dead){
      var lightningDmg=(proj.zapdosAttackDmg||dmg)*2;
      if(G.mode==="coop"&&G.coopModifier&&G.coopModifier.type===type)
        lightningDmg*=1.2;
      lightning(e.x,e.y-150,e.x,e.y);
      burstFx(G.particles,e.x,e.y-8,"zapdos",12,{speed:230,size:6});
      ringFx(G.particles,e.x,e.y,"zapdos",44);
      addFloat(e.x,e.y-e.size-30,"⚡ ATAQUE DO RAIO!","#ffe94d",16);
      damageEnemy(e,lightningDmg,type);
    }
  }
  else if(ab==="electric"){
    var hit=[e], from=e, chains=1+evoStageOf(fstage)+(fstage>=6?1:0)+(mastery?1:0);
    var chainFactor=Math.min(0.88,(mastery?0.70:0.55)*(1+fstage*0.06));
    for(var c=0;c<chains;c++){
      var best=null,bd=140;
      G.enemies.forEach(function(o){
        if(hit.indexOf(o)<0&&!o.dead&&coopCanTarget("player",o)){
          var d=Math.hypot(o.x-from.x,o.y-from.y);if(d<bd){bd=d;best=o;}}
      });
      if(!best)break;
      lightning(from.x,from.y,best.x,best.y);
      damageEnemy(best,dmg*chainFactor,type);
      hit.push(best); from=best;
    }
  }
  else if(ab==="rock"||ab==="dragon"){
    burstFx(G.particles,e.x,e.y,ab,8,{speed:200});ringFx(G.particles,e.x,e.y,ab,46);
    var radius=(ab==="rock"?78:70)+fstage*7+(mastery?30:0);
    var splash=Math.min(0.92,(mastery?0.8:0.6)*(1+fstage*0.06));
    G.enemies.slice().forEach(function(o){
      if(o!==e&&!o.dead&&coopCanTarget("player",o)&&
         Math.hypot(o.x-e.x,o.y-e.y)<radius) damageEnemy(o,dmg*splash,type);
    });
  }
  else if(ab==="ghost"){
    var pctRate=(mastery?0.016:0.01)*(1+fstage*0.08);
    var ghostRule=bossResistance(e);
    if(ghostRule)pctRate=Math.min(pctRate,ghostRule.dotPctCap);
    var dps=Math.max(dmg*0.25*tb.abilityMul*Math.sqrt(fm), Math.min(e.maxHp*pctRate, dmg*0.9*tb.abilityMul*Math.sqrt(fm)));
    addDot(e,"ghost",dps,3*fdur,false);
    applySlow(e,Math.max(0.55,0.8-fstage*0.04),1.2*fdur);
    /* A maldição espalha: monstros ao redor do alvo também são
       amaldiçoados (dano contínuo menor), pegando o grupo. */
    var curseRadius=ghostCurseRadius(fstage,mastery);
    burstFx(G.particles,e.x,e.y,"ghost",10,{speed:190});ringFx(G.particles,e.x,e.y,"ghost",52);
    G.enemies.slice().forEach(function(o){
      if(o!==e&&!o.dead&&coopCanTarget("player",o)&&
         Math.hypot(o.x-e.x,o.y-e.y)<curseRadius){
        addDot(o,"ghost",dps*0.45,3*fdur,false);
        applySlow(o,0.85,1*fdur);
      }
    });
  }
  else if(ab==="psychic"){
    if(Math.random()<(mastery?0.24:0.15*m)&&!e.dead){
      /* Confusão em chefe: breve pausa resistida + empurrão
         resistido; na janela de imunidade, não pausa de novo. */
      var confused=applyHardControl(e,1*fdur,G.time)>0;
      applyPushback(e,(mastery?42:27)*(1+fstage*0.12),G.time,{guaranteed:true});
      if(confused)addFloat(e.x,e.y-e.size-16,"💫 Confuso!","#ffb3d9",13);
    }
  }
  else if(ab==="steel"){
    if(!e.dead){
      e.vulnRate=mastery?0.12:0.08;
      e.vulnStacks=G.time<e.vulnUntil?Math.min((mastery?8:5)+fstage,e.vulnStacks+1):1;
      e.vulnUntil=G.time+3*fdur;
    }
  }
  else if(ab==="poison"){
    var venomMul=(tb.zubatVenom&&G.time<(e.bitttenUntil||0))?1.35:1;
    addDot(e,"poison",dmg*0.16*tb.abilityMul*Math.sqrt(fm)*(mastery?1.5:1)*venomMul,3.5*fdur,true,(mastery?8:5)+fstage);
    if(Math.random()<(mastery?0.25:0.1)&&tryStealMana(e,G.time)){var stealAmt=Math.max(1,Math.ceil(manaCommonReward(playerManaProgress())/2));gainMana(stealAmt);addFloat(e.x,e.y-e.size-16,"+✨"+stealAmt,"#e3b3ff",12);updateHUD();}
  }
  else if(ab==="normal"){
    if(Math.random()<Math.min(0.55,(mastery?0.35:0.2)*m)){
      damageEnemy(e,dmg*0.9,type);
      addFloat(e.x,e.y-e.size-16,"CRÍTICO!","#ffe9c9",16);
    }
  }
  else if(ab==="flying"){
    if(!e.dead)applyPushback(e,(mastery?36:24)*(1+fstage*0.12),G.time,{chance:mastery?0.45:0.35});
  }
  else if(ab==="ground"){
    burstFx(G.particles,e.x,e.y,"ground",8,{speed:200});ringFx(G.particles,e.x,e.y,"ground",46);
    var gradius=76+fstage*7+(mastery?30:0);
    var gsplash=Math.min(0.92,(mastery?0.8:0.6)*(1+fstage*0.06));
    G.enemies.slice().forEach(function(o){
      if(o!==e&&!o.dead&&coopCanTarget("player",o)&&
         Math.hypot(o.x-e.x,o.y-e.y)<gradius) damageEnemy(o,dmg*gsplash,type);
    });
  }
  else if(ab==="bug"){
    addDot(e,"bug",dmg*0.15*tb.abilityMul*Math.sqrt(fm)*(mastery?1.5:1),3.5*fdur,true,(mastery?8:5)+fstage);
    if(Math.random()<(mastery?0.18:0.09*m)&&applyHardControl(e,0.7*fdur,G.time)>0)
      addFloat(e.x,e.y-e.size-16,"💤 Dormiu!","#d9f99d",13);
  }
  else if(ab==="fairy"){
    if(Math.random()<(mastery?0.26:0.16*m)&&applyHardControl(e,0.9*fdur,G.time)>0)
      addFloat(e.x,e.y-e.size-16,"🧚 Encantado!","#fbcfe8",13);
  }
  /* Extras de talento/forma + Harmonia do Mewtwo: vale a maior área
     (sem somar duas explosões no mesmo acerto). */
  var splashFx=tb.splash||null;
  [proj.harmonySplash,proj.furySplash,proj.engineerSplash,proj.zubatSplash,proj.phoenixCone].forEach(function(extra){
    if(!extra)return;
    splashFx=splashFx
      ?{radius:Math.max(splashFx.radius,extra.radius),
        factor:Math.max(splashFx.factor,extra.factor)}
      :extra;
  });
  if(splashFx&&ab!=="rock"&&ab!=="dragon"&&ab!=="ground"&&
     !(ab==="zapdos"&&(proj.zapdosChainIndex||0)>0)){
    burstFx(G.particles,e.x,e.y,proj.style||attackStyleFor(proj.species,type,ab),(proj.harmony||proj.fury)?14:9,{speed:225});
    G.enemies.slice().forEach(function(o){
      if(o!==e&&!o.dead&&coopCanTarget("player",o)&&
         Math.hypot(o.x-e.x,o.y-e.y)<splashFx.radius){
        damageEnemy(o,dmg*splashFx.factor*
          ((o.kind==="boss"||o.kind==="miniboss")&&splashFx.factor>=1?0.4:1),type);
        if(ab==="fire"&&!o.dead)addDot(o,"fire",dmg*0.18*m*(proj.burnMul||1),2.5,false);
        if(ab==="plant"&&!o.dead)addDot(o,"plant",dmg*0.14*m,3,false);
        if(ab==="ghost"&&!o.dead)addDot(o,"ghost",dmg*0.2*m,3,false);
      }
    });
  }
  if(!e.dead){
    if(tb.push)applyPushback(e,tb.push,G.time,{chance:0.30});
    if(tb.slowOnHit)applySlow(e,tb.slowOnHit.factor,tb.slowOnHit.dur);
    if(tb.stunChance&&Math.random()<tb.stunChance&&
       applyHardControl(e,0.9,G.time)>0)
      addFloat(e.x,e.y-e.size-16,"⚡ Paralisado!","#ffe94d",13);
    if(tb.manaChance&&Math.random()<tb.manaChance&&tryStealMana(e,G.time)){
      var stealAmt2=Math.max(1,Math.ceil(manaCommonReward(playerManaProgress())/2));gainMana(stealAmt2);addFloat(e.x,e.y-e.size-16,"+✨"+stealAmt2,"#e3b3ff",12);updateHUD();
    }
  }
  /* Zubat empoderado: abate gera +5% de mana. */
  if(G.kills>killsBefore&&proj.species!==undefined&&
     isVampireSpecies(proj.species)&&proj.zubatEmpowered&&e.reward>0){
    gainMana(Math.max(1,Math.round(e.reward*0.05)));updateHUD();
  }
  /* Talento do Moltres: abater pode invocar guardião veloz. */
  if(G.kills>killsBefore&&proj.species!==undefined&&
     isFurySpecies(proj.species)&&tb.guardianSwiftChance&&
     Math.random()<tb.guardianSwiftChance)
    summonGuardianFromMoltres(true);
}
/* Raio da área da Maldição (linha Gastly/Haunter/Gengar): cresce
   com a fusão e com a maestria. */
function ghostCurseRadius(stage,mastery){
  return 100+(stage||0)*8+(mastery?30:0);
}
/* Dano contínuo com relógio explícito (jogador usa G.time, bot usa
   o relógio dele). Chefe: dano contínuo reduzido e veneno acumula
   menos pilhas. */
function addDotAt(e,kind,dps,dur,stacks,capMul,now,owner){
  if(!e||e.dead||!(dps>0))return;
  if(typeof now!=="number"||!isFinite(now))now=0;
  var rule=bossResistance(e);
  if(rule){
    dps*=rule.dotMul;
    if(stacks)capMul=Math.min(capMul||5,rule.dotStackCap);
  }
  e.dots=e.dots||[];
  for(var i=0;i<e.dots.length;i++)if(e.dots[i].kind===kind){
    e.dots[i].dps=stacks?Math.min(e.dots[i].dps+dps,dps*(capMul||5)):Math.max(e.dots[i].dps,dps);
    e.dots[i].until=now+dur;if(owner)e.dots[i].owner=owner;return;
  }
  e.dots.push({kind:kind,dps:dps,until:now+dur,owner:owner||"player"});
}
function addDot(e,kind,dps,dur,stacks,capMul){
  addDotAt(e,kind,dps,dur,stacks,capMul,G?G.time:0,"player");
}
/* Lentidão com piso/duração resistidos em chefe. now explícito
   para o bot usar o relógio dele. */
function applySlow(e,factor,dur,now){
  if(!e||e.dead)return;
  if(e.coopResistControl)return; /* Julgamento: ignora lentidão */
  if(typeof now!=="number"||!isFinite(now))now=G?G.time:0;
  if(typeof minibossTornadoActive==="function"&&
     minibossTornadoActive(e,now))return;
  if(typeof bossShieldActive==="function"&&bossShieldActive(e,now))
    return;
  if(typeof bossDashActive==="function"&&bossDashActive(e,now))
    return;
  var rule=controlResistance(e);
  factor=Math.max(factor,rule.slowFloor);
  dur*=rule.slowDurMul;
  if(now<(e.slowUntil||0)){
    /* Já lento: reaplicar rende metade e não aprofunda além do
       piso — empilhar lentidão não trava a fila. */
    e.slowFactor=Math.max(rule.slowFloor,Math.min(e.slowFactor,factor));
    e.slowUntil=Math.max(e.slowUntil,now+dur*0.5);
  }else{
    e.slowFactor=factor;
    e.slowUntil=now+dur;
  }
}
function burst(x,y,color,n){
  var count=Math.max(1,Math.round(n*fxScale()));
  for(var i=0;i<count;i++){
    var a=rand(0,6.28),s=rand(40,190);
    fxPushParticle(G.particles,{x:x,y:y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-40,life:rand(.35,.8),max:.8,color:color,size:rand(2.5,5.5),shape:"dot",rot:rand(0,6.28),vr:0,grav:260});
  }
}
function lightning(x1,y1,x2,y2){
  fxPushParticle(G.particles,{bolt:true,x1:x1,y1:y1,x2:x2,y2:y2,life:.18,max:.18,color:"#ffe94d",seed:rand(0,6.28)});
}
function addFloat(x,y,text,color,size){
  if(G.floats.length>24)return;
  G.floats.push({x:x,y:y,text:text,color:color,size:size||14,life:1});
}


/* ===== SACRIFÍCIO ÍGNEO (jogador) =====
   PvP: guardião nasce no campo do oponente (bot ou online).
   Campanha/Cooperativo: guardião aliado temporário
   ao lado do cristal, atacando o primeiro da fila por 12s. */
function summonGuardianFromMoltres(swift){
  if(!G||G.over)return false;
  var idx=furySpeciesIdx(), tb=idx>=0?talentBonuses(idx):emptyTalentBonuses();
  if(G.mode==="pvp"){
    if(window.PVP&&PVP.sendGuardian)return PVP.sendGuardian(1,!!swift);
    return false;
  }
  var lvl=idx>=0?META.cards[idx].level:7;
  G.guardians=G.guardians||[];
  G.guardians.push({
    until:G.time+(swift?9:12),cool:0.2,swift:!!swift,
    dmg:SPECIES[idx].dmg*levelMul(lvl)*(tb.dmgMul||1)*
      (tb.guardianPower||1)*(swift?0.8:1),
    rate:swift?1.6:1.1,pop:1,seed:rand(0,6.28),supreme:!!tb.moltresPulse
  });
  addFloat(G.hero.x-40,G.hero.y-86,
    swift?"🦅 Guardião veloz!":"🦅 Guardião Ígneo aliado!","#ffb03c",16);
  burst(G.hero.x-52,G.hero.y-30,"#ff7b3c",18);
  return true;
}
function useSacrifice(){
  if(!G||G.over||G.paused||!G.moltres||!G.moltres.inDeck)return false;
  if(G.mode==="coop"&&window.COOP&&COOP.onlineGuest){
    /* Avisa na hora se não estiver pronta, sem mandar ação à toa;
       o anfitrião continua sendo a autoridade ao aplicar. */
    var gst=moltresDockStatus();
    if(gst.cdLeft>0){
      toast("🔥 Sacrifício em recarga: "+Math.ceil(gst.cdLeft)+"s");
      updateBattleCards();return false;
    }
    /* Cantos vazios também ativa: o anfitrião aplica a recarga. */
    COOP.sendAction({kind:"sacrifice"});return true;
  }
  var idx=furySpeciesIdx(), tb=talentBonuses(idx);
  var ev=applyMoltresSacrifice(G.board,G.moltres,tb,G.time,baseSummonCost());
  if(!ev.ok){
    if(ev.reason==="cooldown")
      toast("🔥 Sacrifício em recarga: "+Math.ceil(ev.cdLeft)+"s");
    updateBattleCards();
    return false;
  }
  if(ev.empty){
    /* Ativou sem Moltres nos cantos: só a recarga, nada acontece. */
    updateHUD();
    if(window.PVP)PVP.notifyLocalChange();
    if(window.COOP)COOP.notifyLocalChange();
    return true;
  }
  gainMana(ev.mana);
  ev.corners.forEach(function(u){
    var ctr=cellCenter(u.c,u.r);
    burst(ctr.x,ctr.y,"#ff7b3c",24);
    ringFx(G.particles,ctr.x,ctr.y,"moltres",52);
    addFloat(ctr.x,ctr.y-58,"🔥 +"+Math.round(ev.mana/ev.count)+" 🧪","#ffb03c",15);
  });
  if(G.selected&&!G.board[key(G.selected.c,G.selected.r)])G.selected=null;
  if(tb.sacrificeCleanse)moltresSacrificeCleanse(G.board);
  for(var i=0;i<ev.guardians;i++)
    summonGuardianFromMoltres(!!tb.guardianSwift);
  addFloat(360,BY+120,"🔥 Sacrifício ×"+ev.count+" · almas "+ev.souls+
    " · Moltres +"+Math.round(ev.buff*100)+"% por 10s","#ffd93c",16);
  sfx("ability");
  updateHUD();
  if(window.PVP)PVP.notifyLocalChange();
  if(window.COOP)COOP.notifyLocalChange();
  return true;
}
/* ================= HABILIDADE DO HERÓI ================= */
function heroAbilityCdTotal(){
  var tb=heroTalentBonuses(G.hero.def.id);
  var equip=G.hero.equip||heroEquipmentBonuses(G.hero.def.id);
  /* Recarga do herói das cartas: vale a maior do deck (não soma). */
  var deckLevels={};
  META.deck.forEach(function(idx){deckLevels[idx]=META.cards[idx].level;});
  return Math.max(G.hero.def.cd*0.75,
    G.hero.def.cd*tb.cdMul*(1-(equip.cd||0))*deckHeroCdMul(META.deck,deckLevels));
}
function heroScale(){
  var equip=G.hero.equip||heroEquipmentBonuses(G.hero.def.id);
  /* A raridade do herói multiplica a habilidade: lendário bate e
     controla bem mais que épico, raro e comum. */
  return levelMul(G.hero.level)*(G.mode==="campaign"?(1+0.06*G.phase):G.mode==="pvp"?(1+0.16*((window.PVP&&PVP.timeline)||0)/60):(1+0.05*G.wave))*
    heroPowerMul(G.hero.def)*
    heroTalentBonuses(G.hero.def.id).abilityMul*(1+(equip.abilityDmg||0));
}
/* Habilidade principal de cada herói: o herói NÃO ataca
   constantemente — a principal ativa aqui, com recarga, e as
   outras habilidades investíveis são passivas/condicionais
   (js/hero-skills.js). Equipamentos aumentam dano/crítico e
   reduzem a recarga. */
function useAbility(){
  if(!G||G.over||G.paused||G.hero.abilityCd>0)return;
  if(G.mode==="coop"&&window.COOP&&COOP.onlineGuest){
    /* Campo vazio não bloqueia (2.46); o anfitrião valida se
       há efeito útil antes de gastar a recarga do parceiro. */
    COOP.sendAction({kind:"hero"});return;
  }
  var h=G.hero.def, s=heroScale();
  var hType=h.type;
  var side=playerHeroSide(s);
  if(!heroFxCanActivate(side)){
    toast("Sem alvo para a habilidade!");return;
  }
  var crit=false; /* crítico de equipamento é do time (amuleto) */
  G.hero.abilityCd=heroAbilityCdTotal(); G.hero.pop=1; G.shake=Math.max(G.shake,5);
  markAttackAnim(G.hero,G.hero.x,G.hero.y,G.hero.x-120,G.hero.y-160,"hero",G.time);
  ringFx(G.particles,G.hero.x,G.hero.y-10,attackStyleFor(null,hType,hType),64);
  sfx("ability"); trackMission("heroAbility",1);
  addFloat(G.hero.x+30,G.hero.y-70,h.ability+(crit?" CRÍTICO!":"!"),"#ffc93c",20);
  /* Kit investível do herói (js/hero-skills.js): a habilidade
     principal de cada raridade + Segundo Vento. */
  heroFxActivate(side);
  var wind=heroFxSecondWind(side);
  if(wind>0)G.hero.abilityCd=Math.max(0,
    G.hero.abilityCd-heroAbilityCdTotal()*wind);
  updateHUD(); updateAbilityBtn();
  if(window.PVP)PVP.notifyLocalChange();
  if(window.COOP)COOP.notifyLocalChange();
}
function updateAbilityBtn(){
  if(!G)return;
  var btn=$("abilityBtn"), cd=G.hero.abilityCd, total=heroAbilityCdTotal();
  /* Só escreve no DOM quando muda (2.57): o percentual com casas
     decimais mudava a cada chamada e forçava recálculo de estilo
     + repintura do gradiente cônico do orbe sem parar. */
  var pct=cd<=0?100:Math.round(Math.max(0,Math.min(100,(1-cd/total)*100)));
  if(btn._cdp!==pct){btn._cdp=pct;btn.style.setProperty("--cdp",pct+"%");}
  var ready=cd<=0;
  var txt=ready?"⭐":Math.ceil(cd)+"s";
  if(btn._orbTxt!==txt){
    btn._orbTxt=txt;
    $("abilityOrbText").textContent=txt;
    btn.title=heroDisplay(G.hero.def).ability+(ready
      ?" — pronta para usar (o herói só age ao ativar)"
      :" — recarregando");
  }
  if(btn._orbReady!==ready){
    btn._orbReady=ready;
    btn.classList.toggle("ready",ready); btn.disabled=!ready;
  }
}

function update(dt){
  G.time+=dt;
  /* Tremor/flash decaem ANTES de qualquer tick: mesmo se um
     passo falhar, a tela nunca fica tremendo presa (2.42). */
  if(G.flash>0)G.flash=Math.max(0,G.flash-dt);
  if(G.shake>0)G.shake=Math.max(0,G.shake-dt*22);
  if(G.mode==="pvp"&&window.PVP){PVP.tick(dt);if(G.over)return;}
  if(G.mode==="coop"&&window.COOP&&COOP.onlineGuest){
    COOP.tickGuest(dt);return;
  }
  if(G.mode==="coop"&&window.COOP){COOP.tick(dt);if(G.over)return;}
  if(G.hero.abilityCd>0)G.hero.abilityCd=Math.max(0,G.hero.abilityCd-dt);
  if(G.hero.pop>0)G.hero.pop=Math.max(0,G.hero.pop-dt*2.2);
  /* Anel: mana por segundo (acumulador fracionário). */
  if(G.hero.equip&&G.hero.equip.manaRegen>0){
    G.equipManaAcc=(G.equipManaAcc||0)+G.hero.equip.manaRegen*dt;
    if(G.equipManaAcc>=1){
      var regenWhole=Math.floor(G.equipManaAcc);
      G.equipManaAcc-=regenWhole; gainMana(regenWhole); updateHUD();
    }
  }
  /* Guardiões aliados temporários (fora do PvP). */
  if(G.guardians&&G.guardians.length){
    G.guardians=G.guardians.filter(function(g){return G.time<g.until;});
    G.guardians.forEach(function(g,gi){
      if(g.pop>0)g.pop=Math.max(0,g.pop-dt*2.5);
      g.cool-=dt;
      if(g.cool<=0&&G.enemies.length){
        var gt=pickTarget(G.enemies,"first",G.hero.x-52-gi*26,G.hero.y-24,0,null,"player");
        if(gt){
          g.cool=1/g.rate;
          markAttackAnim(g,G.hero.x-52-gi*26,G.hero.y-24,gt.x,gt.y,"fury",G.time);
          G.projectiles.push({x:G.hero.x-52-gi*26,y:G.hero.y-44,target:gt,
            type:"fire",ability:"fire",stage:2,fusionMul:1.36,dmg:g.dmg,
            speed:620,species:furySpeciesIdx(),style:"moltres",
            ang:Math.atan2((gt.y-6)-(G.hero.y-44),gt.x-(G.hero.x-52-gi*26)),
            seed:rand(0,6.28),critChance:0.05,bonusDmg:g.dmg*0.4,
            harmony:false,harmonySplash:null,fury:false,superior:false,
            furySplash:null});
        }
      }
    });
  }

  /* Suporte de economia: mana periódica enquanto em campo. */
  G.supportManaTimer=(G.supportManaTimer||0)+dt;
  if(G.supportManaTimer>=5){
    G.supportManaTimer=0;
    var supportMana=supportManaPerTick(G.board,playerManaProgress());
    if(supportMana>0){
      gainMana(supportMana);
      Object.keys(G.board).forEach(function(k){
        var su=G.board[k];
        if(SPECIES[su.species].support&&
           SPECIES[su.species].support.some(function(b){return b.kind==="mana";})){
          var sctr=cellCenter(su.c,su.r);
          markAttackAnim(su,sctr.x,sctr.y,sctr.x,sctr.y-60,"support",G.time);
          burstFx(G.particles,sctr.x,sctr.y-26,"fairy",5,{rise:80,grav:-40,speed:65});
          addFloat(sctr.x,sctr.y-54,"✨ +"+supportMana+" 🧪","#7bf0a8",14);
        }
      });
      updateHUD();
    }
  }
  /* PvP durante o chefe/espera: nenhum monstro novo nasce. */
  var pvpBossGate=G.mode==="pvp"&&window.PVP&&PVP.bossGateActive();
  var heroHold=G.heroFx&&G.time<(G.heroFx.holdUntil||0);
  if(G.spawnQueue.length&&!pvpBossGate&&!heroHold){
    G.spawnTimer-=dt;
    if(G.spawnTimer<=0){
      spawnEnemy(G.spawnQueue.shift());
      /* Cooperativo: nasce um monstro de cada fluxo por vez —
         parceiro descendo de cima, jogador subindo de baixo. */
      if(G.mode==="coop"&&G.spawnQueue.length)
        spawnEnemy(G.spawnQueue.shift());
      /* 2.31: fila atrasada (lag/retomada) drena mais rápido em
         vez de acumular centenas esperando — teto de 4 extras
         por nascimento para não estourar o quadro. */
      var backlog=G.spawnQueue.length, extra=0;
      while(backlog>24&&extra<4&&G.spawnQueue.length){
        spawnEnemy(G.spawnQueue.shift()); extra++; backlog--;
      }
      G.spawnTimer=(G.mode==="pvp"?0.45:0.5)*(backlog>24?0.4:1);
    }
  }
  if(G.articuno)stepArticunoSide(playerArticunoSide(0),dt);
  if(!G.debuff)G.debuff=createDebuffState(META.deck);
  stepDebuffState(G.debuff,{board:G.board,enemies:G.enemies,time:G.time,
    tbFor:talentBonuses,damage:damageEnemy,gainMana:gainMana,
    float:addFloat,ownerSide:"player",mode:G.mode,centerFn:cellCenter,
    deck:META.deck,projectiles:G.projectiles,
    onCurseCircle:function(){
      if(window.PVP&&PVP.sendDebuffEffect)
        PVP.sendDebuffEffect({kind:"mismagiusCurseCircle",tb:{}});
    },
    onAegislashRed:function(ev){
      if(window.PVP&&PVP.sendDebuffEffect)PVP.sendDebuffEffect(ev);
    },
    onPolymorph:function(u){
      triggerDebuffFusionPlayer([u.species],u,[u]);
    }});
  stepXatuPending(G.board,G.time,addFloat);
  if(G.mode!=="coop"&&typeof stepMinibossAbilities==="function")
    stepMinibossAbilities({name:"player",enemies:G.enemies,
      getBoard:function(){return G.board;},
      setBoard:function(b){G.board=b;},
      placeUnit:function(c,r,sp,stage){
        placeUnit(c,r,sp,stage);return G.board[key(c,r)];},
      spawnMinion:function(spec){spawnEnemy(spec);},
      unitPos:function(u){return cellCenter(u.c,u.r);},
      float:addFloat,burst:burst,clearSelection:function(){}},
      G.enemies,G.time);
  if(G.mime){
    var mimeEv=stepMimeState(G.mime,G.board,G.enemies,G.time,
      talentBonuses(harlequinSpeciesIdx()));
    if(mimeEv.bonus)addFloat(360,BY+118,"🃏 Objetivo! Time +20% dano e +10% mana","#f9a8d4",16);
    mimeEv.reverted.forEach(function(u){
      var rctr=cellCenter(u.c,u.r);
      addFloat(rctr.x,rctr.y-62,"🎩 Voltou a Mew","#f9a8d4",15);
    });
  }
  if(G.zapdos)stepZapdosState(G.zapdos,G.time);
  if(G.zubat)stepZubatSide(playerZubatSide());
  if(G.mewtwo)stepMewtwoSide(playerMewtwoSide());
  if(G.giratina){
    var gStep=giratinaStep(G.giratina,G.board,
      talentBonuses(giratinaSpeciesIdx()),G.time);
    if(gStep.drained)
      addFloat(360,BY+118,"🌆 Crepúsculo: +"+gStep.marks+" marcas","#d8b4fe",15);
    gStep.cleansed.forEach(function(u){
      var cctr=cellCenter(u.c,u.r);
      addFloat(cctr.x,cctr.y-62,"🌑 Manto!","#d8b4fe",14);
    });
    /* Sombras do Gêmeo: atacam do caminho, copiando o original. */
    (G.giratina.shadows||[]).forEach(function(sh){
      if(sh.pop>0)sh.pop=Math.max(0,sh.pop-dt*3);
      sh.cool-=dt;
      if(sh.cool>0||!G.enemies.length)return;
      var starget=pickTarget(G.enemies,"first",sh.x,sh.y,0,null,"player");
      if(!starget)return;
      sh.cool=1/Math.max(0.1,sh.rate||(1/0.45));
      markAttackAnim(sh,sh.x,sh.y,starget.x,starget.y,"shot",G.time);
      giratinaProjectileFactors(sh.stage).forEach(function(factor){
        G.projectiles.push({x:sh.x,y:sh.y-22,target:starget,type:"ghost",
          sourceUnit:null,ability:"giratina",stage:sh.stage,
          fusionMul:FUSION_ABILITY_MUL[sh.stage],dmg:sh.dmg*factor,
          speed:620,species:giratinaSpeciesIdx(),style:"ghost",
          ang:Math.atan2((starget.y-6)-(sh.y-22),starget.x-sh.x),
          seed:rand(0,6.28),critChance:sh.critChance||0,
          critDmgMul:sh.critDmgMul||2,bonusDmg:(sh.bonusDmg||0)*factor,
          giratinaShadow:true});
      });
    });
  }
  if(G.heroFx)heroFxStep(playerHeroSide(),dt);
  if(G.engineer){
    var partEv=stepEngineerState(G.engineer,G.board,
      talentBonuses(engineerSpeciesIdx()),G.time,Math.random,
      {zapdos:playerZapdosContext()});
    if(partEv){
      var pctr=cellCenter(partEv.target.c,partEv.target.r);
      burst(pctr.x,pctr.y,"#f5c518",16);
      addFloat(pctr.x,pctr.y-62,partEv.kind==="area"?"🔩 Peça: área!":"🔩 Peça: +70% vel.",
        "#ffe94d",15);
      if(partEv.shield)addFloat(pctr.x,pctr.y-82,"🛡️ Escudo!","#bdeaff",14);
      if(partEv.leveled)addFloat(pctr.x,pctr.y-82,"⬆ Fusão +1!","#ffc93c",15);
      if(partEv.ricochet)addFloat(pctr.x,pctr.y-102,"↩️ Ricochete!","#ffe94d",14);
    }
  }
  var bossAura=(G.mode==="pvp"&&window.pvpBossAura)?pvpBossAura(G.enemies,G.time)
    :{enemySpeedMul:1};
  /* Criaturas e tornados ativos uma vez por passo, numa passada
     só (antes cada monstro varria todos os outros: O(n²)). */
  var creatures=[],tornadoes=[];
  for(var ci2=0;ci2<G.enemies.length;ci2++){
    var co=G.enemies[ci2];
    if(co.creature&&!co.dead)creatures.push(co);
    if(typeof minibossTornadoActive==="function"&&
       minibossTornadoActive(co,G.time))tornadoes.push(co);
  }
  for(var i=G.enemies.length-1;i>=0;i--){
    var e=G.enemies[i];
    if(e.flash>0)e.flash-=dt;
    for(var d=e.dots.length-1;d>=0;d--){
      if(G.time>e.dots[d].until){e.dots.splice(d,1);continue;}
      var dotDmg=e.dots[d].dps*dt*
        articunoDamageFactor(e,e.dots[d].kind,G.time);
      var dotOwner=e.dots[d].owner||"player";
      if(dotOwner==="partner"&&G.mode==="coop"&&window.COOP&&COOP.partnerSim)
        COOP.partnerSim.totalDamage+=Math.min(Math.max(e.hp,0),dotDmg);
      else G.totalDamage+=Math.min(Math.max(e.hp,0),dotDmg);
      e.hp-=dotDmg;
      if(e.hp<=0){
        if(dotOwner==="partner"&&G.mode==="coop"&&window.COOP)
          COOP.onPartnerDotKill(e);
        else killEnemy(e);
        break;
      }
    }
    if(e.dead){G.enemies.splice(i,1);continue;}
    var slow=G.time<e.slowUntil?e.slowFactor:1;
    var iceSpeed=articunoEnemySpeedFactor(e,G.articuno,G.time);
    var pathFactor=coopCanTarget("player",e)?iceSpeed.path:1;
    if(G.mode==="coop"&&window.COOP&&COOP.partnerSim){
      var partnerIce=articunoEnemySpeedFactor(e,COOP.partnerSim.articuno,G.time);
      if(coopCanTarget("partner",e))
        pathFactor=Math.min(pathFactor,partnerIce.path);
    }
    slow=Math.min(slow,iceSpeed.frost)*pathFactor;
    /* Criatura do Lorde: no meu campo acelera os próximos (PvP);
       em campanha/coop a minha Criatura desacelera o caminho. */
    if(!e.creature&&creatures.length&&creatures.some(function(o){
      return Math.hypot(o.x-e.x,o.y-e.y)<150;
    }))slow*=1.20;
    if(G.zubat&&G.time<(G.zubat.creatureUntil||0)&&
       (G.mode!=="coop"||e.side!=="partner"))slow*=0.80;
    if(G.mode==="coop"&&window.COOP&&COOP.partnerSim&&
       COOP.partnerSim.zubat&&
       G.time<(COOP.partnerSim.zubat.creatureUntil||0)&&
       e.side==="partner")slow*=0.80;
    if(G.time<e.stunUntil)slow=0;
    if(e.coopResistControl)slow=1; /* Julgamento não desacelera */
    /* Redemoinho: tornado acelera ele e os próximos. */
    if(tornadoes.length&&tornadoes.some(function(o){
         return (o.side===e.side)&&
           Math.hypot(o.x-e.x,o.y-e.y)<170;}))slow*=1.35;
    if(typeof bossDashActive==="function"&&bossDashActive(e,G.time))
      slow=Math.max(slow,2.1); /* investida */
    var desiredDist=e.dist+e.speed*slow*
      enemyPathSpeedFactor(e,G.mode==="coop")*
      (e.bossId?(bossAura.bossSpeedMul||1):bossAura.enemySpeedMul)*dt;
    if(G.heroFx)
      desiredDist=heroFxEnemyAdvance(playerHeroSide(),e,dt,desiredDist);
    if(G.mode==="coop"&&window.COOP&&COOP.partnerSim&&
       COOP.partnerSim.heroFx)
      desiredDist=heroFxEnemyAdvance(COOP.partnerSim.heroSide(),e,dt,
        desiredDist);
    e.dist=desiredDist;
    var pos=enemyPos(e); e.x=pos.x; e.y=pos.y;
    /* 2.33: vaza ao ENCOSTAR no cristal, sem ir até o fim da tela */
    var leakAt=crystalTouchDist(e,G.mode==="coop");
    if(e.dist>=leakAt){
      G.enemies.splice(i,1);
      /* Escudo: chance de bloquear o vazamento (sem perder
         coração). No coop vale o escudo do dono do fluxo. */
      var leakEquip=(G.mode==="coop"&&e.side==="partner"&&window.COOP&&
          COOP.partnerSim)?COOP.partnerSim.hero.equip:G.hero.equip;
      if(leakEquip&&leakEquip.leakBlock>0&&
         Math.random()<leakEquip.leakBlock){
        addFloat(CRYSTAL_X-16,CRYSTAL_Y-52,"🛡️ Bloqueado!","#7bf0a8",18);
        burst(CRYSTAL_X-30,CRYSTAL_Y-30,"#7bf0a8",14);
        sfx("coin"); updateHUD(); continue;
      }
      G.lives-=e.leak;
      if(G.mode==="coop"&&e.side==="partner"&&window.COOP)
        COOP.partnerLeaked+=e.leak;
      else G.leaked+=e.leak;
      G.flash=0.45; G.shake=6;
      addFloat(CRYSTAL_X-16,CRYSTAL_Y-52,"-"+e.leak+" ❤️","#ff8fa3",20);
      if(G.lives>0)toast("💔 "+e.name+" passou! Restam "+"❤️".repeat(G.lives)+
        (G.mode==="coop"?" da dupla":""));
      if(G.mode==="pvp"&&window.PVP)PVP.onLocalLeak(e);
      if(G.mode==="coop"&&window.COOP)COOP.onLocalLeak(e);
      sfx("leak"); updateHUD();
      if(G.lives<=0){G.lives=0;endBattle(false);return;}
    }
  }
  /* Herói NÃO ataca constantemente: guarda o
     cristal e só age ao ativar a habilidade única, com recarga. */
  /* Pokémon do tabuleiro */
  Object.keys(G.board).forEach(function(k){
    var u=G.board[k], ctr=cellCenter(u.c,u.r);
    if(u.pop>0)u.pop=Math.max(0,u.pop-dt*3);
    /* unitStats é a conta mais cara do quadro: só calcula quando a
       unidade vai atirar ou pulsar (antes: 15x por quadro, mesmo
       em recarga). A recarga desce antes, sem precisar das stats. */
    u.cool-=dt;
    var pulseDue=isFurySpecies(u.species)&&!u.iceFrozen&&
      G.time>=(u.pulseAt||0);
    if(u.cool>0&&!pulseDue)return;
    if(!G.enemies.length&&!pulseDue)return;
    var st=unitStats(u);
    /* Forma final Chama Eterna: pulso de fogo periódico em área
       ao redor do Moltres em Fúria, reduzindo a defesa. */
    if(st.fury&&st.talentFx&&st.talentFx.moltresPulse&&!u.iceFrozen&&
       G.time>=(u.pulseAt||0)){
      u.pulseAt=G.time+4;
      ringFx(G.particles,ctr.x,ctr.y-8,"moltres",150);
      burstFx(G.particles,ctr.x,ctr.y-8,"moltres",16,{speed:230,size:6});
      G.enemies.slice().forEach(function(e){
        if(e.dead||!coopCanTarget("player",e)||
           Math.hypot(e.x-ctr.x,e.y-ctr.y)>165)return;
        if(st.talentFx.moltresArmorBreak&&!e.dead){
          e.vulnRate=0.08;
          e.vulnStacks=G.time<e.vulnUntil?Math.min(5,(e.vulnStacks||0)+2):2;
          e.vulnUntil=G.time+4;
        }
        damageEnemy(e,st.dmg*0.35,"fire");
      });
    }
    /* Mira só quando a unidade está pronta para atirar: escolher
       alvo (grupo maior é O(n²)) para unidade em recarga, todo
       quadro, era desperdício puro. */
    var targets=(u.cool<=0&&st.rate>0&&!u.phoenixEgg&&!u.iceFrozen&&!(u.frozenUntil>G.time)&&!((u.sleepUntil||0)>G.time)&&G.enemies.length)
      ?pickTargets(G.enemies,st.target,ctr.x,ctr.y,st.shortRange,
        st.zapdos?1+ZAPDOS_CHAIN_TARGETS:1+(st.extraTargets||0),"player"):[];
    if(targets.length){ /* Gengar: dormindo não ataca */
      u.cool=1/st.rate;
      var style=attackStyleFor(u.species,st.type,st.abilityKind);
      var kind=st.fury?"fury":style==="celebi"?"celebi":style==="melee"?"melee"
        :(SPECIES[u.species].cat==="suporte"?"support":"shot");
      markAttackAnim(u,ctr.x,ctr.y,targets[0].x,targets[0].y,kind,G.time);
      sfxAttack(style,{legendary:SPECIES[u.species].rarity==="lendario",
        support:SPECIES[u.species].cat==="suporte"});
      if(st.fury){
        /* Cercado em Fúria: ele se ergue e dispara para todos os
           lados ao mesmo tempo, com clarão de chamas ao redor. */
        burstFx(G.particles,ctr.x,ctr.y-8,"moltres",10,{rise:110,grav:-40,speed:120,size:6});
        ringFx(G.particles,ctr.x,ctr.y-8,"moltres",54);
      }
      var zapdosLightning=!!(st.zapdos&&st.zapdos.lightningChance&&
        Math.random()<st.zapdos.lightningChance);
      var giratinaTbAtk=talentBonuses(giratinaSpeciesIdx());
      var phoenixTbAtk=talentBonuses(phoenixSpeciesIdx());
      var attackShots=[];
      targets.forEach(function(target,ti){
        if(isGiratinaSpecies(u.species)){
          giratinaProjectileFactors(u.stage).forEach(function(factor){
            attackShots.push({target:target,ti:ti,factor:factor});
          });
          if(isRealGiratinaUnit(u)&&giratinaTbAtk.giratinaStealth&&
             Math.random()<0.07*fusionLevel(u.stage))
            attackShots.push({target:target,ti:ti,factor:1.5,stealth:true});
        }else attackShots.push({target:target,ti:ti,factor:1});
      });
      if(st.genesect&&st.genesect.laser&&targets.length&&
         Math.random()<0.20){
        var lt=pickTarget(G.enemies,"first",ctr.x,ctr.y,0,null,"player")||targets[0];
        attackShots.push({target:lt,ti:0,laser:true,
          factor:(lt.kind==="boss"||lt.kind==="miniboss")?4.75:3.25});
      }
      attackShots.forEach(function(shot){
        var target=shot.target, ti=shot.ti;
        var ang=Math.atan2((target.y-6)-(ctr.y-22),target.x-ctr.x);
        muzzleFx(G.particles,ctr.x+Math.cos(ang)*26,ctr.y-22+Math.sin(ang)*26,style,ang);
        var zapFactor=st.zapdos?(ti===0?1:st.zapdos.chainFactor):1;
        var parasiteCrit=(isGiratinaSpecies(u.species)&&
          giratinaTbAtk.giratinaParasite&&
          (target.kind==="boss"||target.kind==="miniboss"))?0.05:0;
        G.projectiles.push({x:ctr.x,y:ctr.y-22,target:target,type:st.type,
          sourceUnit:u,
          ability:st.zapdos?"zapdos":st.abilityKind,stage:u.stage,fusionMul:st.fusionMul,
          dmg:st.dmg*zapFactor*shot.factor,speed:shot.laser?980:620,species:u.species,
          style:shot.laser?"genesectLaser":style,ang:ang,seed:rand(0,6.28),
          critChance:Math.max(0,(st.critChance||0)+parasiteCrit-
            ((st.talentFx&&st.talentFx.critChance)||0)),
          critDmgMul:st.critDmgMul||2,
          bonusDmg:shot.laser?0:(st.bonusDmg||0)*zapFactor*shot.factor,
          zapdosChainIndex:st.zapdos?ti:-1,zapdosFactor:zapFactor,
          zapdosLightning:!!(st.zapdos&&ti===0&&zapdosLightning),
          zapdosAttackDmg:st.zapdos?st.dmg:0,
          giratinaStealth:!!shot.stealth,
          phoenixCone:(isPhoenixSpecies(u.species)&&ti===0&&st.phoenix)
            ?st.phoenix.cone:null,
          burnMul:st.phoenix?st.phoenix.burnMul:1,
          phoenixArmorBreak:!!(st.phoenix&&st.phoenix.armorBreak),
          harmony:st.harmony,harmonySplash:ti===0?st.harmonySplash:null,
          engineerSplash:ti===0?(st.engineerArea||null):null,
          zubatSplash:ti===0?(st.zubatSplash||null):null,
          zubatEmpowered:!!(st.zubatEmpower&&st.zubatEmpower.kind),
          zubatEmpoweredCount:zubatEmpoweredCount(G.board,G.time),
          fury:st.fury,superior:st.superior,furySplash:ti===0?st.furySplash:null});
      });
    }
  });
  for(var p=G.projectiles.length-1;p>=0;p--){
    var pr=G.projectiles[p], t=pr.target;
    if(pr.aegislashBall){
      var bdx=pr.tx-pr.x, bdy=pr.ty-pr.y;
      var bdist=Math.hypot(bdx,bdy), bstep=pr.speed*dt;
      if(bdist<=bstep+6){
        burstFx(G.particles,pr.tx,pr.ty,pr.style,7,{speed:150,size:5});
        ringFx(G.particles,pr.tx,pr.ty,pr.style,30);
        G.projectiles.splice(p,1);
      }else{
        pr.ang=Math.atan2(bdy,bdx);
        pr.x+=bdx/bdist*bstep;pr.y+=bdy/bdist*bstep;
      }
      continue;
    }
    if(!t||t.dead){G.projectiles.splice(p,1);continue;}
    var dx=t.x-pr.x, dy=(t.y-6)-pr.y, dist=Math.hypot(dx,dy);
    var step=pr.speed*dt;
    if(dist<=step+6){if(!pr.visualOnly)applyHit(t,pr);G.projectiles.splice(p,1);}
    else{pr.ang=Math.atan2(dy,dx);pr.x+=dx/dist*step;pr.y+=dy/dist*step;
      if((pr.fury||pr.style==="moltres"||pr.style==="charizardL")&&
         !fxReduced()&&fxVisualLevel()===0&&Math.random()<0.4)
        fxPushParticle(G.particles,{x:pr.x,y:pr.y,vx:rand(-25,25),vy:rand(-55,-15),
          life:rand(.2,.4),max:.4,color:fxColors(pr.style)[1],size:rand(2.4,4.4),
          shape:"ember",rot:pr.ang,vr:0,grav:-30});
    }
  }
  stepParticlesFx(G.particles,dt);
  for(var f=G.floats.length-1;f>=0;f--){
    var fl=G.floats[f]; fl.life-=dt*0.8; fl.y-=34*dt;
    if(fl.life<=0||!isFinite(fl.life))G.floats.splice(f,1);
  }
  /* 2.31: faxina periódica (~1x/s de jogo) — tetos duros para
     nada crescer sem limite numa partida longa. Monstro vivo
     nunca é apagado por teto; só projétil/texto excedente e
     entidade quebrada (NaN) saem. */
  G._cleanupAt=(G._cleanupAt||0)+dt;
  if(G._cleanupAt>=1){
    G._cleanupAt=0;
    if(G.projectiles.length>220)G.projectiles.splice(0,G.projectiles.length-220);
    if(G.floats.length>24)G.floats.splice(0,G.floats.length-24);
    if(G.guardians&&G.guardians.length>12)
      G.guardians=G.guardians.slice(-12);
    for(var ci=G.enemies.length-1;ci>=0;ci--){
      var ce=G.enemies[ci];
      if(!ce||ce.dead||!isFinite(ce.hp)||!isFinite(ce.dist)){
        G.enemies.splice(ci,1); continue;
      }
      if(ce.dots&&ce.dots.length>8)ce.dots=ce.dots.slice(-8);
    }
  }
  /* PvP é POR TEMPO com fluxo contínuo: sem bônus de onda aqui;
     quem mata mais rápido puxa a onda oculta dos dois lados
     (js/pvp.js), e o rival recebe as duas ondas juntas. */
  if(G.mode!=="pvp"&&G.mode!=="coop"&&G.waveActive&&!G.spawnQueue.length&&!G.enemies.length&&!G.over&&!pvpBossGate){
    G.waveActive=false;
    G.wavesSurvived=G.wave;
    var duration=Math.max(4,G.time-G.waveStartedAt);
    G.avgWaveDuration=(G.avgWaveDuration*G.completedWaveDurations+duration)/
      (G.completedWaveDurations+1);
    G.completedWaveDurations++;
    if(G.mode==="campaign"&&G.wave>=PHASES[G.phase].waves){endBattle(true);return;}
    var bonus=40+G.wave*10+G.phase*5;
    gainMana(bonus);
    G.nextWaveTimer=2.2;
    addFloat(360,BY+150,"✅ Onda "+G.wave+" vencida! +✨"+bonus,"#7bf0a8",17);
    sfx("coin");
    updateHUD();
  }
  /* Todas as ondas, inclusive a primeira, começam automaticamente. */
  if(G.mode!=="pvp"&&G.mode!=="coop"&&!G.waveActive&&!G.over&&!pvpBossGate&&(G.mode!=="campaign"||G.wave<PHASES[G.phase].waves)){
    G.nextWaveTimer-=dt;
    if(G.nextWaveTimer<=0)startWave();
  }
}
function endBattle(won){
  if(G.over)return;
  if(G.mode==="pvp"){PVP.finish(won,won?"opponent-hearts":"hearts");return;}
  if(G.mode==="coop"){COOP.finish(won,won?"cleared":"hearts");return;}
  G.over=true; G.active=false;
  var phase=PHASES[G.phase];
  var firstClear=won&&!clearedPhases[G.phase];
  /* 2.28: estrelas = corações restantes (3❤️=★★★, 2❤️=★★, 1❤️=★);
     cristais só com 3 estrelas, uma vez por fase. */
  var stars=won?Math.max(1,Math.min(3,G.lives)):0;
  var crystalWasClaimed=!!campaignCrystalClaimed[G.phase];
  var rw=won?campaignRewards(G.phase,firstClear,stars,crystalWasClaimed)
    :{coins:G.wave*20,gems:0,crystal:campaignCrystalReward(G.phase),
       crystalPending:!crystalWasClaimed,coreQty:0,coreChoiceQty:0};
  var coreGot=null;
  if(won){
    if(rw.gems)campaignCrystalClaimed[G.phase]=true;
    clearedPhases[G.phase]=true;
    if(!starsByPhase[G.phase]||stars>starsByPhase[G.phase])starsByPhase[G.phase]=stars;
    if(G.phase===unlockedUpTo&&unlockedUpTo<PHASES.length-1)unlockedUpTo++;
    if(G.phase+1<PHASES.length&&selectedPhase===G.phase)selectedPhase=G.phase+1;
    sfx("win");
  }else sfx("lose");
  META.coins+=rw.coins; META.gems+=rw.gems;
  if(rw.coreQty)coreGot=grantRandomCores(rw.coreQty);
  if(rw.coreChoiceQty)grantCoreChoiceChests(rw.coreChoiceQty);
  trackMission("battlePlayed",1);
  if(window.trackCareer){trackCareer("damage",Math.round(G.totalDamage));trackCareer("kills",G.kills);}
  if(won){trackMission("battleWon",1);trackMission("campaignWon",1);}
  addPassXp(won?15:6);
  /* 2.25: vitória (e derrota) da campanha no mesmo pergaminho
     azul/dourado do PvP — título, cartões, linhas e total. */
  $("resultTitle").textContent=won
    ?"🏆 Fase "+(G.phase+1)+" vencida!"
    :"💔 Sem corações...";
  $("resultStars").textContent=won
    ?"★★★".slice(0,stars)+"☆☆☆".slice(0,3-stars):"";
  $("resultText").innerHTML='<span class="result-subtitle">'+
    phase.emoji+" "+phase.name+" · 🌊 "+(won?phase.waves:G.wave)+
    "/"+phase.waves+" ondas · "+
    "❤️".repeat(Math.max(0,G.lives))+
    (won?" = "+"★".repeat(stars):"")+
    (firstClear?" · 🎉 primeira conclusão":"")+
    (won&&G.phase+1<PHASES.length
      ?" · 🔓 Fase "+(G.phase+2)+" liberada":"")+
    (won&&G.phase+1>=PHASES.length?" · 👑 campanha completa!":"")+
    "</span>";
  var hero=G.hero.def;
  $("resultStats").innerHTML='<div class="versus-grid result-solo-grid">'+
    '<div class="versus-card winner"><img src="'+imgSrc(hero.dex)+'" alt="">'+
    '<b class="versus-name">Você</b>'+
    '<span class="versus-hero">'+heroRarityText(hero)+" "+hero.name+"</span>"+
    '<span class="versus-damage">💥 '+formatBigNumber(G.totalDamage)+' de dano</span></div>'+
    '<div class="versus-card"><img src="'+imgSrc(phase.bossDex)+'" alt="">'+
    '<b class="versus-name">'+phase.boss+"</b>"+
    '<span class="versus-hero">👑 Chefão da fase</span>'+
    '<span class="versus-damage">🎯 '+formatNumber(G.kills)+' derrotados</span></div>'+
    "</div>";
  $("resultStats").classList.remove("hidden");
  var lines=[{icon:"🪙",label:won?"Moedas da fase":"Moedas pelas ondas",
    value:"+"+formatNumber(rw.coins)}];
  if(rw.gems)lines.push({icon:"💎",label:"Cristais · 3 estrelas (3❤️)",
    value:"+"+rw.gems});
  else if(won&&crystalWasClaimed&&stars>=3)
    lines.push({icon:"💎",label:"Cristais · 3 estrelas",
      value:"💎 "+rw.crystal+" já resgatado"});
  else if(won&&rw.crystalPending)
    lines.push({icon:"💎",label:"Cristais ao fechar com 3 estrelas (3❤️)",
      value:"💎 "+rw.crystal+" pendente"});
  if(coreGot)lines.push({icon:"🔮",label:"Núcleo de elemento",
    value:coresGotText(coreGot)});
  if(rw.coreChoiceQty)lines.push({icon:"🎁",
    label:"Baú de escolha de núcleo",value:"×"+rw.coreChoiceQty});
  lines.push({icon:"🎟️",label:"XP do Passe",value:"+"+(won?15:6)});
  var total=["🪙 "+formatNumber(rw.coins)];
  if(rw.gems)total.push("💎 "+rw.gems);
  $("resultRewards").innerHTML=resultRewardLinesHTML(lines,total,
    won?"Recompensas":"Recompensa parcial");
  var overlay=$("resultOverlay");
  overlay.classList.remove("pvp-parchment");
  overlay.classList.add("result-parchment");
  overlay.classList.toggle("lose",!won);
  $("nextBtn").style.display=won&&G.phase+1<PHASES.length?"":"none";
  $("nextBtn").textContent="Fase "+(G.phase+2)+" ▶";
  $("chestsBtn").style.display="";
  $("retryBtn").textContent="↻ Jogar de novo";
  $("menuBtn").textContent="Voltar ao início";
  setTimeout(function(){$("resultOverlay").classList.add("show");},650);
  updateHUD(); renderWallet(); SaveManager.persistLocal();
}
