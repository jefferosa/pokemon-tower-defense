/* Modal da fase / Onda Infinita / PvP: tocar numa fase da Campanha
   abre esta tela com detalhes (chefão, ondas, recompensas, estrelas)
   e escolha entre os 5 decks. O meio rola por dentro se a tela for
   baixa e o rodapé com o botão grande de Iniciar fica SEMPRE visível
   (correção de 23/12/2026: o botão caía fora da tela no celular).
   O herói é global (aba Heróis) e aparece junto do time. */

var PhaseModal={
  mode:"campaign", phase:0, coopFloor:1,
  openPhase:function(idx){this.mode="campaign";this.phase=idx;selectedPhase=idx;this.show();},
  openEndless:function(){this.mode="endless";this.show();},
  openPvp:function(){this.mode="pvp";this.show();},
  openCoop:function(floor){
    this.mode="coop";
    var unlocked=ensureCoop().unlocked;
    this.coopFloor=Math.max(1,Math.min(unlocked,floor|0||unlocked));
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
  coopFloorTabsHTML:function(){
    var unlocked=ensureCoop().unlocked;
    var tabs="";
    for(var f=1;f<=unlocked+1;f++){
      var locked=f>unlocked;
      tabs+='<button type="button" class="coop-floor-tab'+
        (f===this.coopFloor?" on":"")+(locked?" locked":"")+
        '" data-coop-floor="'+f+'" '+(locked?"disabled":"")+
        ' aria-label="Andar '+f+(locked?" (bloqueado)":
          coopFloorCleared(f)?" (vencido)":"")+'">'+
        (locked?"🔒 "+f:f+(coopFloorCleared(f)?" ✓":""))+'</button>';
    }
    return '<div class="phase-deck-head"><b>🏰 Escolha o andar</b>'+
      '<span>liberado até o '+unlocked+' · vença p/ subir</span></div>'+
      '<div class="coop-floor-tabs" role="tablist" aria-label="Andares do cooperativo">'+
      tabs+'</div>';
  },
  render:function(){
    var endless=this.mode==="endless", pvp=this.mode==="pvp",
        coop=this.mode==="coop";
    var p=PHASES[endless||pvp||coop?0:this.phase];
    var locked=this.mode==="campaign"&&this.phase>unlockedUpTo;
    var stars=endless?0:(starsByPhase[this.phase]||0);
    var starTxt="★★★".slice(0,stars)+"☆☆☆".slice(0,3-stars);
    var best=META.endlessBest||{wave:0,damage:0};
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
      title="🤝 Cooperativo · Andar "+cdef.floor;
      desc="Defenda junto com um parceiro (ou bot aliado) e farme ouro. "+
        "Sem troféus — subir de arena continua sendo no PvP.";
      bossImg=imgSrc(cdef.bossDex); bossAlt="Chefão do andar: "+cdef.bossName;
      chips=["🏰 Andar "+cdef.floor+" · "+cdef.name+" · "+cdef.waves+" ondas",
        "❤️❤️❤️❤️❤️❤️ 6 corações compartilhados com o parceiro",
        "⭐ Mini-chefe na onda "+cdef.miniWave+" · 👑 Chefão final: "+cdef.bossName,
        "🪙 Ouro: "+formatNumber(cdef.goldRepeat)+" por vitória"+
          (cleared?" (repetir)":" · 1ª conclusão paga "+formatNumber(cdef.goldFirst)+"!"),
        "💪 Poder recomendado: deck com nível médio ~"+cdef.powerLevel+" · DPS ~"+formatNumber(cdef.recommendedDps),
        "🔎 Parceiro no mesmo andar; se ninguém aparecer, amplia ±1 andar e depois entra bot aliado",
        cleared?"✓ Andar vencido — repita para farmar ouro"
          :"🔓 Vença para liberar o Andar "+(cdef.floor+1)];
    }else if(endless){
      title="♾️ Onda Infinita";
      desc="Ondas sem fim, cada vez mais fortes. Sobreviva o máximo que puder!";
      bossImg=imgSrc(150); bossAlt="Mewtwo, um dos chefões da Onda Infinita";
      chips=["❤️❤️❤️ 3 corações","⭐ Mini-chefe a cada 5 ondas","👑 Chefão a cada 10 (tira 2 ❤️)",
        "Recompensas: 🪙 Gold · cópias · 💎/🧩 só em marcos altos (onda 20/25+)",
        best.wave>0?"🏆 Recorde: onda "+best.wave+" · 💥 "+formatNumber(best.damage):"🏆 Faça sua primeira corrida!"];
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
        (pvp?"🏆 Procurar oponente":coop?"🤝 Procurar parceiro":endless?"♾️ Iniciar Onda Infinita":"⚔️ Iniciar batalha")+'</button>'+
        (deckValid?"":'<p class="phase-locked-note">⚠️ Deck '+(META.activeDeck+1)+' incompleto ('+
          META.deck.length+'/5) — complete na Coleção ou escolha outro deck.</p>');
    $("phaseModalBody").innerHTML=
      '<div class="phase-modal-scroll">'+
      '<div class="phase-modal-head">'+
        '<div class="phase-modal-title"><h2>'+title+'</h2>'+
          (this.mode==="campaign"?'<span class="phase-modal-stars">'+starTxt+'</span>':"")+
          '<p>'+desc+'</p></div>'+
        '<figure class="phase-boss-fig"><img src="'+bossImg+'" alt="'+bossAlt+'">'+
          '<figcaption>'+(pvp?"🏆 Suba de arena!":coop?"👑 "+coopFloorDef(this.coopFloor).bossName:endless?"👑 Chefões rotativos":"👑 "+p.boss)+'</figcaption></figure>'+
      '</div>'+
      '<div class="chips phase-chips">'+chips.map(function(txt){
        return '<span class="chip">'+txt+'</span>';
      }).join("")+'</div>'+
      (coop?this.coopFloorTabsHTML():"")+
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
    $("phaseModalBody").querySelectorAll("[data-coop-floor]").forEach(function(b){
      b.addEventListener("click",function(){
        self.coopFloor=+b.getAttribute("data-coop-floor");
        beep(880,.08,"sine",.05);
        self.render();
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
      else if(self.mode==="endless")startEndless();
      else startBattle(self.phase);
    });
  }
};
$("closePhaseBtn").addEventListener("click",function(){PhaseModal.close();});
$("phaseOverlay").addEventListener("click",function(ev){
  if(ev.target===this)PhaseModal.close();
});
