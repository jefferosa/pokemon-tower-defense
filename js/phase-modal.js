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
    this.coopFloor=Math.max(1,Math.min(unlocked,floor|0||unlocked));
    this.coopExpanded={};
    this.coopExpanded[coopChapterOfFloor(this.coopFloor)]=true;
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
  coopChaptersHTML:function(){
    var coop=ensureCoop();
    var currentChapter=coopChapterOfFloor(Math.min(coop.unlocked,
      Math.max(this.coopFloor,1)));
    var lastShown=Math.max(currentChapter,
      coopChapterOfFloor(coop.unlocked))+1;
    var html='<div class="phase-deck-head"><b>🏰 Capítulos e andares</b>'+
      '<span>liberado até o Andar '+coop.unlocked+'</span></div>';
    if(this.coopClaimMsg)
      html+='<p class="coop-claim-msg">🎁 '+this.coopClaimMsg+'</p>';
    for(var ch=1;ch<=lastShown;ch++){
      var cdef=coopChapterDef(ch);
      var complete=coopChapterComplete(ch);
      var chapterLocked=!coopChapterUnlocked(ch);
      var doneCount=cdef.floors.filter(coopFloorCleared).length;
      var chestPending=coopChapterChestPending(ch);
      var chestClaimed=!!coop.chapterChests[ch];
      var expanded=!!this.coopExpanded[ch];
      html+='<section class="coop-chapter '+cdef.cls+
        (complete?" complete":"")+(chapterLocked?" locked":"")+'">'+
        '<button type="button" class="coop-chapter-head" data-coop-chapter="'+ch+
        '" aria-expanded="'+expanded+'" aria-label="Capítulo '+ch+" · "+cdef.name+
        (complete?" (completo)":chapterLocked?" (bloqueado)":"")+'">'+
          '<span class="coop-chapter-icon">'+cdef.icon+'</span>'+
          '<span class="coop-chapter-main"><b>Capítulo '+ch+" · "+cdef.name+'</b>'+
          '<small>Andares '+cdef.firstFloor+"–"+cdef.lastFloor+" · "+cdef.desc+'</small></span>'+
          '<span class="coop-chapter-state">'+
            (complete?"✓ Completo":chapterLocked?"🔒 Bloqueado"
              :doneCount+"/3 andares")+
            '<small>'+cdef.chest.icon+" "+cdef.chest.name+
            (chestClaimed?" ✓":chestPending?" · resgatar!":"")+'</small></span>'+
          '<span class="coop-chapter-chevron">'+(expanded?"▾":"▸")+'</span>'+
        '</button>';
      if(expanded){
        html+='<div class="coop-chapter-body">';
        cdef.floors.forEach(function(f){
          var def=coopFloorDef(f);
          var cleared=coopFloorCleared(f);
          var locked=f>coop.unlocked;
          var selected=f===this.coopFloor;
          var typeIcons=coopTypes(f).map(function(t){
            return TYPES[t].icon;}).join(" ");
          html+='<div class="coop-floor'+(selected?" selected":"")+
            (locked?" locked":"")+(cleared?" cleared":"")+'">'+
            '<img class="coop-floor-boss" src="'+imgSrc(def.bossDex)+
              '" alt="Chefão: '+def.bossName+'">'+
            '<div class="coop-floor-main"><b>Andar '+f+" · "+def.name+
              (cleared?' <span class="coop-floor-check">✓</span>':"")+'</b>'+
              '<small>'+def.waves+" ondas · ⭐ mini-chefe na "+def.miniWave+
              " · 👑 "+def.bossName+'</small>'+
              '<small>'+typeIcons+" · 💪 Poder recomendado: nível médio ~"+
              def.powerLevel+" · DPS ~"+formatNumber(def.recommendedDps)+'</small>'+
              '<small class="coop-floor-gold">🪙 '+
              (cleared?formatNumber(def.goldRepeat)+" ao repetir"
                :formatNumber(def.goldFirst)+" na 1ª conclusão · "+
                 formatNumber(def.goldRepeat)+" ao repetir")+'</small>'+
              (locked?'<small class="coop-floor-lock">🔒 Vença o Andar '+
                (f-1)+" para liberar</small>":"")+
            '</div>'+
            (locked
              ?'<button type="button" class="btn secondary coop-floor-play" disabled>🔒</button>'
              :'<button type="button" class="btn '+(selected?"secondary":"green")+
               ' coop-floor-play" data-coop-floor="'+f+'">'+
               (selected?"Selecionado ✓":"▶ Jogar")+'</button>')+
          '</div>';
        },this);
        html+='<div class="coop-chapter-chest'+(chestPending?" pending":"")+'">'+
          '<span class="coop-chest-icon">'+cdef.chest.icon+'</span>'+
          '<div class="coop-floor-main"><b>'+cdef.chest.name+
          " do Capítulo "+ch+'</b><small>'+cdef.chest.desc+'</small>'+
          '<small>'+(chestClaimed?"✓ Baú já resgatado"
            :chestPending?"Capítulo completo — resgate seu baú!"
            :"Complete os 3 andares do capítulo para ganhar")+'</small></div>'+
          (chestPending
            ?'<button type="button" class="btn green coop-floor-play" '+
             'data-coop-claim="'+ch+'">Resgatar</button>'
            :"")+
        '</div></div>';
      }
      html+='</section>';
    }
    return html;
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
      var cleared=coopFloorCleared(this.coopFloor);
      title="🤝 Cooperativo";
      desc="Capítulos de 3 andares para defender em dupla (parceiro online "+
        "ou bot aliado) e farmar ouro. Complete o capítulo para ganhar o baú — "+
        "no Andar 6, o baú é lendário! Sem troféus: subir de arena é no PvP.";
      bossImg=imgSrc(cdef.bossDex); bossAlt="Chefão do Andar "+cdef.floor+": "+cdef.bossName;
      chips=[cdef.chapterDef.icon+" Capítulo "+cdef.chapter+" · "+cdef.chapterDef.name+
          " · Andar "+cdef.floor+" · "+cdef.name,
        "❤️❤️❤️❤️❤️❤️ 6 corações compartilhados com o parceiro",
        "⭐ Mini-chefe na onda "+cdef.miniWave+" · 👑 Chefão final: "+cdef.bossName,
        "🪙 Ouro do Andar "+cdef.floor+": "+formatNumber(cdef.goldRepeat)+" por vitória"+
          (cleared?" (repetir)":" · 1ª conclusão paga "+formatNumber(cdef.goldFirst)+"!"),
        "💪 Poder recomendado: deck com nível médio ~"+cdef.powerLevel+" · DPS ~"+formatNumber(cdef.recommendedDps),
        "🔎 Parceiro no mesmo andar; se ninguém aparecer, amplia ±1 andar e depois entra bot aliado",
        cleared?"✓ Andar vencido — repita para farmar ouro"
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
        (pvp?"🏆 Procurar oponente":coop?"🤝 Procurar parceiro · Andar "+this.coopFloor:"⚔️ Iniciar batalha")+'</button>'+
        (deckValid?"":'<p class="phase-locked-note">⚠️ Deck '+(META.activeDeck+1)+' incompleto ('+
          META.deck.length+'/5) — complete na Coleção ou escolha outro deck.</p>');
    $("phaseModalBody").innerHTML=
      '<div class="phase-modal-scroll">'+
      '<div class="phase-modal-head">'+
        '<div class="phase-modal-title"><h2>'+title+'</h2>'+
          (this.mode==="campaign"?'<span class="phase-modal-stars">'+starTxt+'</span>':"")+
          '<p>'+desc+'</p></div>'+
        '<figure class="phase-boss-fig"><img src="'+bossImg+'" alt="'+bossAlt+'">'+
          '<figcaption>'+(pvp?"🏆 Suba de arena!":coop?"👑 "+coopFloorDef(this.coopFloor).bossName:"👑 "+p.boss)+'</figcaption></figure>'+
      '</div>'+
      '<div class="chips phase-chips">'+chips.map(function(txt){
        return '<span class="chip">'+txt+'</span>';
      }).join("")+'</div>'+
      (coop?this.coopModifierHTML()+this.coopChaptersHTML():"")+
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
    $("phaseModalBody").querySelectorAll("[data-coop-floor]").forEach(function(b){
      b.addEventListener("click",function(){
        self.coopFloor=+b.getAttribute("data-coop-floor");
        beep(880,.08,"sine",.05);
        keepScroll(function(){self.render();});
      });
    });
    $("phaseModalBody").querySelectorAll("[data-coop-chapter]").forEach(function(b){
      b.addEventListener("click",function(){
        var ch=+b.getAttribute("data-coop-chapter");
        self.coopExpanded[ch]=!self.coopExpanded[ch];
        beep(880,.08,"sine",.05);
        keepScroll(function(){self.render();});
      });
    });
    $("phaseModalBody").querySelectorAll("[data-coop-claim]").forEach(function(b){
      b.addEventListener("click",function(){
        var ch=+b.getAttribute("data-coop-claim");
        var text=claimCoopChapterChest(ch);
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
