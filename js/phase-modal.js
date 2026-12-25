/* Modal da fase / Cooperativo / PvP: tocar numa fase da Campanha
   abre esta tela com detalhes (chefão, ondas, recompensas, estrelas)
   e escolha entre os 5 decks. O meio rola por dentro se a tela for
   baixa e o rodapé com o botão grande de Iniciar fica SEMPRE visível
   (correção de 23/12/2026: o botão caía fora da tela no celular).
   O herói é global (aba Heróis) e aparece junto do time. */

var PhaseModal={
  mode:"campaign", phase:0, coopFloor:1, coopExpanded:{}, coopClaimMsg:"",
  openPhase:function(idx){this.mode="campaign";this.phase=idx;selectedPhase=idx;this.show();},
  openPvp:function(){this.mode="pvp";this.show();},
  openCoop:function(floor){
    this.mode="coop";
    var unlocked=ensureCoop().unlocked;
    this.coopFloor=coopIsInfinite(floor)&&coopInfiniteUnlocked()
      ?COOP_INFINITE_FLOOR
      :Math.max(1,Math.min(unlocked,floor|0||unlocked));
    this.coopExpanded={};
    this.coopExpanded[coopIsInfinite(this.coopFloor)?6
      :coopStageOfFloor(this.coopFloor).stage]=true;
    this.coopClaimMsg="";
    this.show();
  },
  show:function(){$("phaseOverlay").classList.add("show");this.render();},
  close:function(){$("phaseOverlay").classList.remove("show");},
  isOpen:function(){return $("phaseOverlay").classList.contains("show");},

  deckTabsHTML:function(){
    var tabs="";
    for(var i=0;i<5;i++){
      var valid=META.decks[i].length>=5;
      tabs+='<button type="button" class="deck-tab'+(i===META.activeDeck?" on":"")+(valid?"":" incomplete")+
        '" data-phase-deck="'+i+'" aria-label="Usar o Deck '+(i+1)+(valid?"":" (incompleto)")+'">'+
        (i+1)+(valid?"":" ⚠️")+'</button>';
    }
    return '<div class="phase-deck-head"><b>🎴 Escolha o time</b>'+
      '<span>Deck '+(META.activeDeck+1)+' de 5 · monte na Coleção</span></div>'+
      '<div class="deck-tabs" role="tablist" aria-label="Decks de 1 a 5">'+tabs+'</div>';
  },
  teamHTML:function(){
    var hero=heroById(META.heroId), heroDisp=heroDisplay(hero);
    var slots="";
    for(var i=0;i<5;i++){
      if(i<META.deck.length){
        var idx=META.deck[i], dd=speciesDisplay(idx);
        slots+='<button type="button" class="deck-slot r-'+SPECIES[idx].rarity+'" data-phase-card="'+idx+
          '" aria-label="Detalhes de '+dd.name+'">'+
          (dd.form?'<span class="deck-form-star">🌟</span>':"")+
          '<img src="'+imgSrc(dd.dex)+'" alt="">'+
          talentStonesHTML(META.cards[idx],idx,"slot-stones")+
          '<span class="slot-name">'+dd.name+'</span>'+
          '<span class="slot-level">Nv.'+META.cards[idx].level+'</span></button>';
      }else{
        slots+='<div class="deck-slot empty"><img src="'+imgSrc(25)+'" alt=""><span>vazio</span></div>';
      }
    }
    return '<div class="phase-team">'+
      '<button type="button" class="phase-hero-slot r-'+hero.rarity+'" id="phaseHeroSlot" aria-label="'+heroRarityText(hero)+" "+heroDisp.name+' — toque para detalhes">'+
        (heroDisp.form?'<span class="deck-form-star">🌟</span>':"")+
        '<img src="'+imgSrc(heroDisp.dex)+'" alt=""><span class="slot-name">'+heroRarity(hero).icon+" "+heroDisp.name+'</span>'+
        '<span class="slot-level">'+heroRarity(hero).label+" · Nv."+META.heroes[hero.id].level+
        '</span></button>'+
      '<span class="vs">+</span>'+
      '<div class="phase-deck-slots">'+slots+'</div>'+
    '</div>'+
    '<details class="expand-box phase-hero-note"><summary>'+heroRarityText(hero)+' global: <b>'+heroDisp.ability+
    '</b> — toque p/ ler tudo</summary><div class="expand-body"><p>'+heroDisp.abilityDesc+'</p>'+
    '<p>Raridade: <b>'+heroRarityText(hero)+'</b> — quanto maior, mais forte a habilidade e mais difícil de conseguir cópias.</p>'+
    '<p>🎒 Equipamentos: '+(heroEquipmentBonuses(hero.id).items.length
      ?heroEquipmentBonuses(hero.id).items.map(function(it){return equipmentLabel(it);}).join(" · ")
      :"nenhum equipado (baús/missões/passe)")+'</p>'+
    '<p>Troque o herói na aba Heróis. Toque numa carta do time para ver atributos, talentos e a descrição completa.</p></div></details>'+
    deckSynergyHTML(META.deck);
  },
  coopModifierHTML:function(){
    var mod=coopMonthlyModifier();
    return '<div class="coop-modifier"><span class="coop-modifier-icon">'+
      mod.icon+'</span><div><b>Temporada de '+mod.monthLabel+' · '+
      mod.title+'</b><p>'+mod.desc+'</p></div></div>';
  },
  coopStagesHTML:function(){
    var coop=ensureCoop();
    var currentStage=coopIsInfinite(this.coopFloor)?6
      :coopStageOfFloor(Math.min(coop.unlocked,Math.max(this.coopFloor,1))).stage;
    var lastShown=6; /* todos os estágios + Infinito, bloqueados como prévia */
    var html='<div class="phase-deck-head"><b>🏰 Capítulos e andares</b>'+
      '<span>🗺️ mapa único · ❤️❤️❤️ da dupla · ✨ mana dividida · liberado até o Andar '+
      coop.unlocked+(coopInfiniteUnlocked()?" + ♾️ Infinito":"")+'</span></div>';
    if(this.coopClaimMsg)
      html+='<p class="coop-claim-msg">🎁 '+this.coopClaimMsg+'</p>';
    for(var st=1;st<=lastShown;st++){
      if(st===6){html+=this.coopInfiniteHTML();break;}
      var sdef=coopStageDef(st);
      var complete=coopStageComplete(st);
      var stageLocked=!coopStageUnlocked(st);
      var doneCount=sdef.floors.filter(coopFloorCleared).length;
      var expanded=!!this.coopExpanded[st];
      html+='<section class="coop-chapter '+sdef.cls+
        (complete?" complete":"")+(stageLocked?" locked":"")+'">'+
        '<button type="button" class="coop-chapter-head" data-coop-stage="'+st+
        '" aria-expanded="'+expanded+'" aria-label="Estágio '+st+" · "+sdef.name+
        (complete?" (completo)":stageLocked?" (bloqueado)":"")+'">'+
          '<span class="coop-chapter-icon">'+sdef.icon+'</span>'+
          '<span class="coop-chapter-main"><b>Estágio '+st+" · "+sdef.name+'</b>'+
          '<small>Andares '+sdef.firstFloor+"–"+sdef.lastFloor+" · "+
            sdef.floors.length+" andares · 👑 "+sdef.bosses+
            " chefes por andar</small></span>"+
          '<span class="coop-chapter-state">'+
            (complete?"✓ Completo":stageLocked?"🔒 Bloqueado"
              :doneCount+"/"+sdef.floors.length+" andares")+
            '<small>⭐ chefes + 👑 chefão final</small></span>'+
          '<span class="coop-chapter-chevron">'+(expanded?"▾":"▸")+'</span>'+
        '</button>';
      if(expanded){
        html+='<div class="coop-chapter-body">';
        sdef.floors.forEach(function(f){
          var def=coopFloorDef(f);
          var cleared=coopFloorCleared(f);
          var locked=f>coop.unlocked;
          var selected=f===this.coopFloor;
          var types=coopTypes(f);
          var typeIcons=types.map(function(ty){
            return TYPES[ty].icon;}).join(" ");
          var monsterImgs=types.slice(0,4).map(function(ty){
            var mon=ENEMIES[ty][0];
            return '<img src="'+imgSrc(mon.dex)+'" alt="'+mon.name+
              '" title="'+mon.name+'">';
          }).join("");
          var bossImgs=def.bosses.slice(0,-1).map(function(b){
            return '<img src="'+imgSrc(b.dex)+'" alt="⭐ '+b.name+
              '" title="⭐ '+b.name+' · onda '+b.wave+'">';
          }).join("");
          var bossTxt=def.bosses.map(function(b){
            return (b.kind==="boss"?"👑 ":"⭐ ")+b.name+" (onda "+b.wave+")";
          }).join(" · ");
          var chestPending=def.isMilestone&&coopMilestoneChestPending(f);
          var chestClaimed=def.isMilestone&&!!coop.chapterChests[f/3];
          html+='<div class="coop-floor'+(selected?" selected":"")+
            (locked?" locked":"")+(cleared?" cleared":"")+'">'+
            '<div class="coop-floor-monsters">'+
              '<img class="coop-floor-boss" src="'+imgSrc(def.bossDex)+
                '" alt="👑 Chefão final: '+def.bossName+'" title="👑 '+
                def.bossName+'">'+
              (bossImgs?'<span class="coop-floor-minis">'+bossImgs+'</span>':"")+
              '<span class="coop-floor-minis">'+monsterImgs+'</span>'+
              '<span class="coop-floor-types">'+typeIcons+'</span>'+
            '</div>'+
            '<div class="coop-floor-main"><b>Andar '+f+" · "+def.name+
              (cleared?' <span class="coop-floor-check">✓ concluído</span>':"")+'</b>'+
              '<small>🌊 '+def.waves+" ondas · 👑 "+def.bossCount+
              " chefes: "+bossTxt+'</small>'+
              '<small>💪 Poder recomendado: nível médio ~'+def.powerLevel+
              " · DPS ~"+formatNumber(def.recommendedDps)+'</small>'+
              '<span class="coop-room-reward">'+
                '<span>🪙 '+(cleared?formatNumber(def.goldRepeat)+" ao repetir"
                  :formatNumber(def.goldFirst)+" na 1ª conclusão")+'</span>'+
                (def.isMilestone?'<span class="chest">'+def.milestoneChest.icon+
                  " "+def.milestoneChest.name+
                  (chestClaimed?" ✓":chestPending?" · resgatar!":" na 1ª conclusão")+
                  '</span>':"")+
              '</span>'+
              (locked?'<small class="coop-floor-lock">🔒 Vença o Andar '+
                (f-1)+" para liberar</small>":"")+
            '</div>'+
            (chestPending
              ?'<button type="button" class="btn green coop-floor-claim" '+
               'data-coop-claim="'+f+'">🎁 Resgatar baú</button>'
              :"")+
            (locked
              ?'<button type="button" class="btn secondary coop-floor-play" disabled>🔒 Bloqueado</button>'
              :'<span class="coop-floor-actions">'+
               '<button type="button" class="btn green coop-floor-play" '+
               'data-coop-play="'+f+'">🔎 Buscar aleatório</button>'+
               '<button type="button" class="btn coop-floor-invite" '+
               'data-coop-invite="'+f+'">👥 Convidar amigo</button></span>')+
          '</div>';
        },this);
        html+='</div>';
      }
      html+='</section>';
    }
    return html;
  },
  coopInfiniteHTML:function(){
    var coop=ensureCoop(), unlocked=coopInfiniteUnlocked();
    var selected=coopIsInfinite(this.coopFloor);
    var expanded=!!this.coopExpanded[6];
    var html='<section class="coop-chapter coop-theme-6'+
      (unlocked?"":" locked")+'">'+
      '<button type="button" class="coop-chapter-head" data-coop-stage="6"'+
      ' aria-expanded="'+expanded+'" aria-label="Andar Infinito'+
      (unlocked?"":" (bloqueado)")+'">'+
        '<span class="coop-chapter-icon">♾️</span>'+
        '<span class="coop-chapter-main"><b>Andar Infinito</b>'+
        '<small>Ondas sem fim · ⭐ chefe a cada 5 · 👑 chefão a cada 10</small></span>'+
        '<span class="coop-chapter-state">'+
          (unlocked?"🏆 Recorde: "+coop.infiniteBest+" ondas":"🔒 Bloqueado")+
          '<small>🪙 ouro por onda sobrevivida</small></span>'+
        '<span class="coop-chapter-chevron">'+(expanded?"▾":"▸")+'</span>'+
      '</button>';
    if(expanded){
      html+='<div class="coop-chapter-body"><div class="coop-floor'+
        (selected?" selected":"")+(unlocked?"":" locked")+'">'+
        '<div class="coop-floor-monsters">'+
          '<span class="coop-floor-boss coop-infinite-icon">♾️</span>'+
          '<span class="coop-floor-types">⭐ 👑</span>'+
        '</div>'+
        '<div class="coop-floor-main"><b>Andar Infinito</b>'+
        '<small>🗺️ Mapa único sem fim: defendam o 🚪 portão do meio '+
        'com ❤️❤️❤️ da dupla, ajudando um ao outro no encontro dos fluxos.</small>'+
        '<small>⭐ chefe a cada 5 ondas · 👑 chefão a cada 10 · '+
        '✨ mana dividida</small>'+
        '<span class="coop-room-reward"><span>🪙 ouro por onda</span>'+
        '<span class="chest">🏆 recorde: '+coop.infiniteBest+' ondas</span></span>'+
        (unlocked?"":'<small class="coop-floor-lock">🔒 Complete os 5 estágios '+
          '(Andar 100) para liberar</small>')+
        '</div>'+
        (unlocked
          ?'<span class="coop-floor-actions">'+
           '<button type="button" class="btn green coop-floor-play" '+
           'data-coop-play="'+COOP_INFINITE_FLOOR+'">🔎 Buscar aleatório</button>'+
           '<button type="button" class="btn coop-floor-invite" '+
           'data-coop-invite="'+COOP_INFINITE_FLOOR+'">👥 Convidar amigo</button></span>'
          :'<button type="button" class="btn secondary coop-floor-play" disabled>🔒 Bloqueado</button>')+
      '</div></div>';
    }
    return html+'</section>';
  },
  render:function(){
    var pvp=this.mode==="pvp", coop=this.mode==="coop";
    var p=PHASES[pvp||coop?0:this.phase];
    var locked=this.mode==="campaign"&&this.phase>unlockedUpTo;
    var stars=starsByPhase[this.phase]||0;
    var starTxt="★★★".slice(0,stars)+"☆☆☆".slice(0,3-stars);
    var title,desc,bossImg,bossAlt,chips;
    if(pvp){
      var arena=currentArena(), next=nextArena(), pvpSt=pvpState();
      var newCards=next?speciesUnlockedAtArena(next.n):[];
      title="🏆 PvP Ranqueado";
      desc="Batalha online contra outro treinador — se ninguém aparecer, "+
        "um bot da sua arena entra. Vença para ganhar troféus e subir de arena!";
      bossImg=imgSrc(6); bossAlt="Charizard, símbolo do PvP ranqueado";
      chips=["⚔️ Arena "+arena.n+" · "+arena.icon+" "+arena.name,
        "🏆 "+formatNumber(pvpTrophies())+" troféus"+
          " · faltam "+formatNumber(next.trophies-pvpTrophies())+" p/ Arena "+next.n+
          (arena.prestige?" · prestígio da Liga":""),
        "❤️❤️❤️ 3 corações · monstro que passa vira pressão no oponente",
        "🔎 Busca primeiro na sua arena; se ninguém aparecer, amplia para uma arena acima ou abaixo",
        "⏱️ Monstros mais fortes pelo TEMPO, igual dos dois lados — matar rápido não adianta a próxima leva",
        "♾️ Sem limite de tempo — acaba só nos corações",
        "👑 Chefe a cada 1 min, com habilidade única (Mr. Mime embaralha, Mewtwo baixa nível…)",
        "🌀 Chefe absorve os monstros do campo e vira HP — só ele fica em campo até cair",
        "🎁 Subir de arena paga 🪙 moedas + 💎 gemas + 🧩 Fragmentos + 🎒 equipamento (1 vez por arena) · herói raro na Arena 3, épico na 6 e herói 👑 lendário na 10 · carta lendária não vem por subir de arena: é sorte em baú ou compra cara na loja · depois da 10, a Liga continua a cada +300 troféus (11 aos 2.900, 12 aos 3.200…)",
        epicLegendaryUnlockText(),
        "📊 "+pvpSt.wins+" vitórias · "+pvpSt.losses+" derrotas"+
          (pvpSt.best?" · recorde 🏆 "+formatNumber(pvpSt.best):""),
        newCards.length?"🎴 Arena "+next.n+" libera: "+
          newCards.map(function(idx){return SPECIES[idx].names[0];}).join(", ")
          :"🎴 Cartas liberadas por arena (151 de Kanto)"];
    }else if(coop){
      var cdef=coopFloorDef(this.coopFloor);
      var cleared=!cdef.infinite&&coopFloorCleared(this.coopFloor);
      title="🏰 Masmorras · Cooperativo";
      desc="Um mapa único para a dupla: parceiro em cima, você embaixo, "+
        "monstros se encontrando no meio e ajuda mútua até o portão. "+
        "5 capítulos (15 andares/2 chefes → 20/3 → 20/4 → 20/5 → 25/5) "+
        "e depois o Andar Infinito. Parceiro online ou bot aliado, "+
        "mana dividida e farm de ouro. Sem troféus: subir de arena é no PvP.";
      bossImg=imgSrc(cdef.bossDex);
      bossAlt=cdef.infinite?"Andar Infinito":"Chefão final do Andar "+cdef.floor+": "+cdef.bossName;
      chips=cdef.infinite?[
        "♾️ Andar Infinito · ondas sem fim",
        "🗺️ Mapa único · 🚪 portão no meio · ❤️❤️❤️ juntos da dupla",
        "✨ Mana das eliminações dividida entre os dois",
        "⭐ Chefe a cada 5 ondas · 👑 chefão a cada 10 (tira 2 ❤️ do portão)",
        "🪙 Ouro por onda sobrevivida · 🏆 recorde: "+ensureCoop().infiniteBest+" ondas",
        "🔎 Buscar aleatório acha parceiro no Andar Infinito (bot aliado se ninguém aparecer) · 👥 ou convide um amigo da sua lista"
      ]:[
        cdef.stageDef.icon+" Estágio "+cdef.stage+" · "+cdef.stageDef.name+
          " · Andar "+cdef.floor+" de 100 · "+cdef.name,
        "🗺️ Mapa único: parceiro em cima descendo, você embaixo subindo, encontro no meio · ❤️❤️❤️ juntos — monstro que atravessa qualquer fluxo tira do mesmo total (chefão tira 2)",
        "✨ Mana das eliminações dividida: quem mata fica com metade (arredondada p/ cima) e o parceiro recebe a outra metade",
        "👑 "+cdef.bossCount+" chefes neste andar: "+
          cdef.bosses.map(function(b){
            return (b.kind==="boss"?"👑 ":"⭐ ")+b.name+" (onda "+b.wave+")";
          }).join(" · "),
        "🪙 Ouro do Andar "+cdef.floor+": "+formatNumber(cdef.goldRepeat)+" por vitória"+
          (cleared?" (repetir)":" · 1ª conclusão paga "+formatNumber(cdef.goldFirst)+"!")+
          (cdef.isMilestone?" · "+cdef.milestoneChest.icon+" "+cdef.milestoneChest.name+" na 1ª conclusão":""),
        "💪 Poder recomendado: deck com nível médio ~"+cdef.powerLevel+" · DPS ~"+formatNumber(cdef.recommendedDps),
        "🔎 Buscar aleatório: parceiro no mesmo andar, amplia ±1 e depois bot aliado · 👥 Convidar amigo: chama alguém da sua lista para este andar",
        cleared?"✓ Andar vencido — repita para farmar ouro (baú de marco só na 1ª vitória)"
          :"🔓 Vença para liberar o Andar "+(cdef.floor+1)];
    }else{
      title="Fase "+(this.phase+1)+" · "+p.emoji+" "+p.name;
      desc=p.desc;
      bossImg=imgSrc(p.bossDex); bossAlt="Chefão final: "+p.boss;
      var typeNames=p.types.map(function(t){return TYPES[t].icon+" "+TYPES[t].label;}).join(" · ");
      var rewardCoins=600+this.phase*300+(clearedPhases[this.phase]?0:1000);
      var rewardGems=clearedPhases[this.phase]?0:2+Math.floor(this.phase/2);
      var rewardShards=!clearedPhases[this.phase]&&this.phase>=3?1:0;
      chips=[p.waves+" ondas","❤️❤️❤️ 3 corações (chefão tira 2)","Inimigos: "+typeNames,"👑 Chefão final: "+p.boss,
        "💪 Poder recomendado: DPS do deck ~"+formatNumber(Math.round(650*Math.pow(1.45,this.phase))),
        "Recompensa: 🪙 "+formatNumber(rewardCoins)+(rewardGems?" + 💎 "+rewardGems:"")+(rewardShards?" + 🧩 "+rewardShards:"")+(clearedPhases[this.phase]?" (gemas/Fragmentos só na 1ª vitória)":""),
        clearedPhases[this.phase]?"✓ Fase vencida · "+starTxt:"Estrelas: "+starTxt];
    }
    var deckValid=META.deck.length>=5;
    var startBtn=locked
      ?'<p class="phase-locked-note">🔒 Vença a <b>Fase '+this.phase+" · "+PHASES[this.phase-1].name+
        '</b> para liberar esta fase.</p>'
      :'<button class="btn green phase-start-btn" id="phaseStartBtn" '+(deckValid?"":"disabled")+'>'+
        (pvp?"🏆 Procurar oponente":coop?"🔎 Buscar aleatório · "+coopFloorLabel(this.coopFloor):"⚔️ Iniciar batalha")+'</button>'+
        (coop&&deckValid?'<button class="btn phase-invite-btn" id="phaseInviteBtn" type="button">👥 Convidar amigo · '+
          coopFloorLabel(this.coopFloor)+'</button>':"")+
        (deckValid?"":'<p class="phase-locked-note">⚠️ Deck '+(META.activeDeck+1)+' incompleto ('+
          META.deck.length+'/5) — complete na Coleção ou escolha outro deck.</p>');
    $("phaseModalBody").innerHTML=
      '<div class="phase-modal-scroll">'+
      '<div class="phase-modal-head">'+
        '<div class="phase-modal-title"><h2>'+title+'</h2>'+
          (this.mode==="campaign"?'<span class="phase-modal-stars">'+starTxt+'</span>':"")+
          '<p>'+desc+'</p></div>'+
        '<figure class="phase-boss-fig"><img src="'+bossImg+'" alt="'+bossAlt+'">'+
          '<figcaption>'+(pvp?"🏆 Suba de arena!":coop?(coopIsInfinite(this.coopFloor)?"♾️ Infinito":"👑 "+coopFloorDef(this.coopFloor).bossName):"👑 "+p.boss)+'</figcaption></figure>'+
      '</div>'+
      '<div class="chips phase-chips">'+chips.map(function(txt){
        return '<span class="chip">'+txt+'</span>';
      }).join("")+'</div>'+
      (coop?this.coopModifierHTML()+this.coopStagesHTML():"")+
      this.deckTabsHTML()+
      this.teamHTML()+
      '</div>'+
      '<div class="phase-modal-actions">'+
        '<button class="btn secondary" id="phaseEditDeckBtn" type="button">🎴 Montar decks</button>'+
        startBtn+
      '</div>';
    this.bind(locked,deckValid);
  },
  bind:function(locked,deckValid){
    var self=this;
    $("phaseModalBody").querySelectorAll("[data-phase-deck]").forEach(function(b){
      b.addEventListener("click",function(){
        setActiveDeck(+b.getAttribute("data-phase-deck"));
        beep(880,.08,"sine",.05);
        renderMeta(); self.render();
        SaveManager.persistLocal();
      });
    });
    $("phaseModalBody").querySelectorAll("[data-phase-card]").forEach(function(b){
      b.addEventListener("click",function(){CardDetail.openSpecies(+b.getAttribute("data-phase-card"));});
    });
    var heroSlot=$("phaseHeroSlot");
    if(heroSlot)heroSlot.addEventListener("click",function(){CardDetail.openHero(META.heroId);});
    var keepScroll=function(fn){
      var sc=$("phaseModalBody").querySelector(".phase-modal-scroll");
      var top=sc?sc.scrollTop:0;
      fn();
      var sc2=$("phaseModalBody").querySelector(".phase-modal-scroll");
      if(sc2)sc2.scrollTop=top;
    };
    $("phaseModalBody").querySelectorAll("[data-coop-play]").forEach(function(b){
      b.addEventListener("click",function(){
        self.coopFloor=+b.getAttribute("data-coop-play");
        beep(880,.08,"sine",.05);
        if(META.deck.length<5){
          keepScroll(function(){self.render();});
          toast("🎴 Deck incompleto: monte 5 na Coleção");
          return;
        }
        self.close();
        COOP.startSearch(self.coopFloor);
      });
    });
    $("phaseModalBody").querySelectorAll("[data-coop-invite]").forEach(function(b){
      b.addEventListener("click",function(){
        self.coopFloor=+b.getAttribute("data-coop-invite");
        beep(880,.08,"sine",.05);
        if(META.deck.length<5){
          keepScroll(function(){self.render();});
          toast("🎴 Deck incompleto: monte 5 na Coleção");
          return;
        }
        if(window.Friends)Friends.openInvitePicker(self.coopFloor);
      });
    });
    var inviteBtn=$("phaseInviteBtn");
    if(inviteBtn)inviteBtn.addEventListener("click",function(){
      beep(880,.08,"sine",.05);
      if(window.Friends)Friends.openInvitePicker(self.coopFloor);
    });
    $("phaseModalBody").querySelectorAll("[data-coop-stage]").forEach(function(b){
      b.addEventListener("click",function(){
        var ch=+b.getAttribute("data-coop-stage");
        self.coopExpanded[ch]=!self.coopExpanded[ch];
        beep(880,.08,"sine",.05);
        keepScroll(function(){self.render();});
      });
    });
    $("phaseModalBody").querySelectorAll("[data-coop-claim]").forEach(function(b){
      b.addEventListener("click",function(){
        var ch=+b.getAttribute("data-coop-claim");
        var text=claimCoopMilestoneChest(ch);
        if(text){
          self.coopClaimMsg=text;
          beep(1320,.12,"sine",.06);
          renderMeta();
        }
        keepScroll(function(){self.render();});
      });
    });
    $("phaseEditDeckBtn").addEventListener("click",function(){
      self.close(); showTab("collection");
    });
    var start=$("phaseStartBtn");
    if(start)start.addEventListener("click",function(){
      if(locked||!deckValid)return;
      beep(880,.08,"sine",.05);
      self.close();
      if(self.mode==="pvp")PVP.startSearch();
      else if(self.mode==="coop")COOP.startSearch(self.coopFloor);
      else startBattle(self.phase);
    });
  }
};
$("closePhaseBtn").addEventListener("click",function(){PhaseModal.close();});
$("phaseOverlay").addEventListener("click",function(ev){
  if(ev.target===this)PhaseModal.close();
});
