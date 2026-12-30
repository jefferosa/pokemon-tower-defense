/* Modal da fase / Cooperativo / PvP: tocar numa fase da Campanha
   abre esta tela com detalhes (chefão, ondas, recompensas, estrelas)
   e escolha entre os 5 decks. O meio rola por dentro se a tela for
   baixa e o rodapé com o botão grande de Iniciar fica SEMPRE visível
   (correção de 23/12/2026: o botão caía fora da tela no celular).
   O herói é global (aba Heróis) e aparece junto do time. */

var PhaseModal={
  mode:"campaign", phase:0, coopFloor:1, coopStep:"floors",
  coopOpenChapter:1, coopScroll:0, coopClaimMsg:"",
  openPhase:function(idx){this.mode="campaign";this.phase=idx;selectedPhase=idx;this.show();},
  openPvp:function(){this.mode="pvp";this.show();},
  friendlyFriend:null,
  friendlyRematch:false,
  openFriendly:function(friend,rematch){
    this.mode="friendly"; this.friendlyFriend=friend;
    this.friendlyRematch=!!rematch; this.show();
  },
  openCoop:function(floor){
    this.mode="coop";
    var unlocked=ensureCoop().unlocked;
    this.coopFloor=coopIsInfinite(floor)&&coopInfiniteUnlocked()
      ?COOP_INFINITE_FLOOR
      :Math.max(1,Math.min(unlocked,floor|0||unlocked));
    this.coopStep="floors";
    this.coopOpenChapter=coopIsInfinite(this.coopFloor)?6
      :coopStageOfFloor(this.coopFloor).stage;
    this.coopScroll=null; /* abre rolado até o andar liberado */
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
          '<img src="'+imgSrc(dd.dex,dd.chibiKey)+'" alt="">'+
          talentStonesHTML(META.cards[idx],idx,"slot-stones")+
          '<span class="slot-name'+(dd.shortName.length>8?' slot-name-long':'')+'">'+dd.shortName+'</span>'+'<span class="slot-form">'+(dd.formLabel||'&nbsp;')+'</span>'+
          '<span class="slot-level">Nv.'+META.cards[idx].level+'</span></button>';
      }else{
        slots+='<div class="deck-slot empty"><img src="'+imgSrc(25)+'" alt=""><span class="slot-name">vazio</span><span class="slot-form">&nbsp;</span><span class="slot-level">&nbsp;</span></div>';
      }
    }
    return '<div class="phase-team">'+
      '<button type="button" class="phase-hero-slot r-'+hero.rarity+'" id="phaseHeroSlot" aria-label="'+heroRarityText(hero)+" "+heroDisp.name+' — toque para detalhes">'+
        '<img src="'+imgSrc(heroDisp.dex)+'" alt=""><span class="slot-name'+(heroDisp.name.length>8?' slot-name-long':'')+'">'+heroDisp.name+'</span>'+
        '<span class="slot-form slot-hero-label">'+heroRarity(hero).icon+' Herói</span>'+
        '<span class="slot-level">Nv.'+META.heroes[hero.id].level+
        '</span></button>'+
      '<span class="vs">+</span>'+
      '<div class="phase-deck-slots">'+slots+'</div>'+
    '</div>';
  },
  coopSeasonHTML:function(){
    var mod=coopMonthlyModifier(), now=new Date();
    var end=new Date(now.getFullYear(),now.getMonth()+1,1);
    var ms=Math.max(0,end-now), days=Math.floor(ms/86400000),
      hours=Math.floor(ms%86400000/3600000);
    return '<div class="coop-dungeon-head">'+
      '<div class="coop-dungeon-title">🏰 Masmorras</div>'+
      '<div class="coop-season-end">A temporada termina em ⏳ '+
        days+'d '+hours+'h</div></div>'+
      '<div class="coop-modifier"><span class="coop-modifier-icon">'+
      mod.icon+'</span><div><small>Modificador da temporada:</small>'+
      '<b>'+mod.title+'!</b><p>'+mod.desc+'</p></div></div>';
  },
  coopChestHTML:function(def,cleared){
    if(def.infinite)
      return '<div class="coop-room-chest"><span class="coop-chest-art">🏆</span>'+
        '<small>recorde<br>'+ensureCoop().infiniteBest+' ondas</small></div>';
    if(!def.isMilestone)
      return '<div class="coop-room-chest"><span class="coop-chest-art">💰</span>'+
        '<small>🪙 '+formatNumber(cleared?def.goldRepeat:def.goldFirst)+'</small></div>';
    var coop=ensureCoop(), claimed=!!coop.chapterChests[def.floor/3],
      pending=coopMilestoneChestPending(def.floor);
    return '<div class="coop-room-chest'+(claimed?" claimed":"")+'">'+
      '<span class="coop-chest-art">'+def.milestoneChest.icon+'</span>'+
      (claimed?'<span class="coop-chest-check" aria-label="Baú já ganho">✓</span>':"")+
      '<small>'+(def.milestoneChest.kind==="legendary"
          ?"1 lendária<br>garantida":def.milestoneChest.name)+
        (claimed?"<br>já ganho ✓":pending?"<br>resgatar!":"<br>1ª vitória")+
      '</small></div>';
  },
  coopRoomHTML:function(f){
    var coop=ensureCoop(), def=coopFloorDef(f), infinite=!!def.infinite;
    var cleared=!infinite&&coopFloorCleared(f);
    var locked=infinite?!coopInfiniteUnlocked():f>coop.unlocked;
    var selected=f===this.coopFloor;
    /* A sala mostra SÓ os chefes fixos daquele andar (imagem,
       nome e onda; o chefão final com 👑) — nada de monstros
       comuns. No Infinito os chefes rotacionam sem fim. */
    var bossImgs=infinite
      ?'<span class="coop-room-infinite-bosses">⭐👑<small>chefes<br>rotativos ♾️</small></span>'
      :def.bosses.map(function(b){
        var final=b.kind==="boss";
        return '<figure class="coop-room-boss-fig'+(final?" final":"")+'">'+
          (final?'<span class="coop-room-boss-crown" aria-hidden="true">👑</span>':"")+
          '<img class="coop-room-boss" src="'+imgSrc(b.dex)+'" alt="'+
          (final?"👑 Chefão final: ":"⭐ Mini-chefe: ")+b.name+
          (b.abilityShort?" — "+b.abilityShort:"")+
          '" title="'+(final?"👑 ":"⭐ ")+b.name+' · onda '+b.wave+
          (b.abilityDesc?" · "+b.abilityDesc:"")+'">'+
          '<figcaption>'+b.name.split(" ")[0]+
          '<small>onda '+b.wave+(b.abilityIcon?" · "+b.abilityIcon:"")+
          '</small></figcaption></figure>';
      }).join("");
    var chestPending=!infinite&&def.isMilestone&&coopMilestoneChestPending(f);
    var play=locked
      ?'<button type="button" class="btn secondary coop-room-play" disabled>'+
        '🔒 Bloqueado</button>'
      :'<button type="button" class="btn coop-room-play" data-coop-select="'+f+
        '" aria-label="Jogar '+(infinite?"o Andar Infinito":"o Andar "+f)+
        (cleared?" de novo":"")+'">▶ Jogar'+(cleared?" de novo":"")+'</button>';
    return '<article class="coop-room'+(selected?" selected":"")+
      (locked?" locked":"")+(cleared?" cleared":"")+'" data-coop-room="'+f+'">'+
      '<div class="coop-room-scene">'+
        '<span class="coop-room-name">'+(infinite?"♾️ Andar Infinito":"Andar "+f)+
          (cleared?' <span class="coop-floor-check">✓</span>':"")+'</span>'+
        '<span class="coop-room-sub">'+(infinite?"ondas sem fim":def.name)+'</span>'+
        '<div class="coop-room-monsters">'+bossImgs+'</div>'+
        this.coopChestHTML(def,cleared)+
      '</div>'+
      '<div class="coop-room-meta">'+
        '<span title="Poder recomendado">⚔️ '+formatBigNumber(def.recommendedDps)+'</span>'+
        '<span>'+(infinite?"🌊 ∞ ondas":"🌊 "+def.waves+" ondas")+'</span>'+
        '<span>'+(infinite?"⭐/👑 chefes":"👑 "+def.bossCount+" chefes")+'</span>'+
        '<span>🪙 '+(infinite?"ouro/onda":formatNumber(cleared?def.goldRepeat:def.goldFirst))+'</span>'+
      '</div>'+
      (locked?'<p class="coop-room-lock">🔒 '+(infinite
        ?"Complete o Andar 100 para liberar"
        :"Vença o Andar "+(f-1)+" para liberar")+'</p>':"")+
      (chestPending?'<button type="button" class="btn green coop-room-claim" '+
        'data-coop-claim="'+f+'">🎁 Resgatar baú da 1ª vitória</button>':"")+
      play+
    '</article>';
  },
  coopChaptersHTML:function(){
    var coop=ensureCoop(), html=this.coopSeasonHTML();
    html+='<p class="coop-dungeon-note">Liberado até o <b>Andar '+
      coop.unlocked+'</b>'+(coopInfiniteUnlocked()?" + ♾️ Infinito":"")+
      ' · baú só na 1ª vitória.</p>';
    if(this.coopClaimMsg)
      html+='<p class="coop-claim-msg">🎁 '+this.coopClaimMsg+'</p>';
    for(var st=1;st<=6;st++){
      var infinite=st===6, sdef=infinite?null:coopStageDef(st);
      var complete=infinite?false:coopStageComplete(st);
      var locked=infinite?!coopInfiniteUnlocked():!coopStageUnlocked(st);
      var done=infinite?0:sdef.floors.filter(coopFloorCleared).length;
      var open=this.coopOpenChapter===st;
      html+='<section class="coop-chapter '+(infinite?"coop-theme-6":sdef.cls)+
        (complete?" complete":"")+(locked?" locked":"")+(open?" open":"")+'">'+
        '<button type="button" class="coop-chapter-head" data-coop-stage="'+st+
        '" aria-expanded="'+open+'" aria-label="'+
        (infinite?"Andar Infinito":"Capítulo "+st+" · "+sdef.name)+
        (locked?" (bloqueado)":"")+'">'+
          '<span class="coop-chapter-icon">'+(infinite?"♾️":sdef.icon)+'</span>'+
          '<span class="coop-chapter-main"><b>'+
            (infinite?"Andar Infinito":"Capítulo "+st)+'</b>'+
          '<small>'+(infinite?"Ondas sem fim · ouro por onda"
            :sdef.name+" · Andares "+sdef.firstFloor+"–"+sdef.lastFloor+
             " · 🌊 "+coopStageWavesLabel(st)+
             " · 👑 "+(st===1?"2→5":"5")+" chefes/andar")+'</small></span>'+
          '<span class="coop-chapter-state">'+
            (infinite?(locked?"🔒":"🏆 "+coop.infiniteBest+" ondas")
              :complete?"✓ Completo":locked?"🔒":done+"/"+sdef.floors.length)+
          '</span>'+
          '<span class="coop-chapter-chevron" aria-hidden="true">'+
            (open?"⌃":"⌄")+'</span>'+
        '</button>';
      if(open){
        html+='<div class="coop-chapter-body">';
        if(infinite)html+=this.coopRoomHTML(COOP_INFINITE_FLOOR);
        else sdef.floors.forEach(function(f){html+=this.coopRoomHTML(f);},this);
        html+='</div>';
      }
      html+='</section>';
    }
    return html;
  },
  coopSetupHTML:function(){
    var def=coopFloorDef(this.coopFloor);
    var cleared=!def.infinite&&coopFloorCleared(this.coopFloor);
    var deckValid=META.deck.length>=5;
    var chips=def.infinite?[
      "♾️ Andar Infinito · recorde: "+ensureCoop().infiniteBest+" ondas",
      "🪙 Ouro por onda"
    ]:[
      "🌊 "+def.waves+" ondas · 👑 "+def.bossCount+" chefes",
      "🪙 "+formatNumber(cleared?def.goldRepeat:def.goldFirst)+
        (def.isMilestone?" · "+def.milestoneChest.icon+" "+
          def.milestoneChest.name:""),
      "💪 Poder recomendado: DPS ~"+formatBigNumber(def.recommendedDps)
    ];
    return '<div class="phase-modal-scroll coop-setup-scroll">'+
      '<button type="button" class="btn secondary coop-back-btn" '+
        'id="coopBackBtn">◀ Voltar aos andares</button>'+
      '<div class="coop-setup-head"><img src="'+imgSrc(def.bossDex)+'" alt="">'+
        '<div><h2>'+(def.infinite?"♾️ Andar Infinito":"Andar "+def.floor)+
        '</h2><p>'+(def.infinite?"Defendam o portão sem fim!"
          :def.name+" · 👑 "+def.bossName)+'</p></div></div>'+
      '<div class="chips phase-chips">'+chips.map(function(t){
        return '<span class="chip">'+t+'</span>';}).join("")+'</div>'+
      (def.bosses&&def.bosses.length
        ?'<div class="chips phase-chips coop-boss-chips">'+
          def.bosses.map(function(b){
            return '<span class="chip" title="'+
              (b.abilityDesc||"")+'">'+
              (b.kind==="boss"?"👑 ":"⭐ ")+b.name+" · onda "+b.wave+
              (b.abilityIcon?" · "+b.abilityIcon+" "+b.abilityShort:"")+
              '</span>';
          }).join("")+'</div>'
        :'<div class="chips phase-chips coop-boss-chips">'+
          '<span class="chip">⭐/👑 Chefes rotativos com habilidade '+
          'a cada 5 ondas — segure o portão!</span></div>')+
      this.deckTabsHTML()+this.teamHTML()+
      '</div>'+
      '<div class="phase-modal-actions">'+
        '<button class="btn secondary" id="phaseEditDeckBtn" type="button">'+
          '🎴 Montar decks</button>'+
        '<button class="btn green phase-start-btn" id="phaseStartBtn" '+
          (deckValid?"":"disabled")+'>🔎 Buscar aleatório · '+
          coopFloorLabel(this.coopFloor)+'</button>'+
        (deckValid?'<button class="btn phase-invite-btn" id="phaseInviteBtn" '+
          'type="button">👥 Convidar amigo · '+
          coopFloorLabel(this.coopFloor)+'</button>':"")+
        (deckValid?"":'<p class="phase-locked-note">⚠️ Deck '+
          (META.activeDeck+1)+' incompleto ('+META.deck.length+
          '/5) — complete na Coleção ou escolha outro deck.</p>')+
      '</div>';
  },
  render:function(){
    if(this.mode==="coop"&&this.coopStep==="floors"){
      $("phaseModalBody").innerHTML=
        '<div class="phase-modal-scroll coop-dungeon-scroll">'+
        this.coopChaptersHTML()+'</div>';
      this.bindCoopFloors();
      var sc=$("phaseModalBody").querySelector(".coop-dungeon-scroll");
      if(sc){
        if(this.coopScroll==null){
          var room=sc.querySelector('[data-coop-room="'+this.coopFloor+'"]');
          if(room&&room.scrollIntoView)
            room.scrollIntoView({block:"center"});
          this.coopScroll=sc.scrollTop;
        }else sc.scrollTop=this.coopScroll;
      }
      return;
    }
    if(this.mode==="coop"){
      $("phaseModalBody").innerHTML=this.coopSetupHTML();
      this.bind(false,META.deck.length>=5);
      return;
    }
    var pvp=this.mode==="pvp"||this.mode==="friendly", coop=false;
    var friendly=this.mode==="friendly";
    var p=PHASES[pvp||coop?0:this.phase];
    var locked=this.mode==="campaign"&&this.phase>unlockedUpTo;
    var stars=starsByPhase[this.phase]||0;
    var starTxt="★★★".slice(0,stars)+"☆☆☆".slice(0,3-stars);
    var title,desc,bossImg,bossAlt,chips;
    if(friendly){
      var fArena=currentArena();
      var friend=this.friendlyFriend||{};
      var fMatchArena=Math.min(fArena.n,friend.arena||1);
      title="🤝 PvP Amistoso";
      desc=(this.friendlyRematch?"Revanche contra ":"Desafiar ")+
        (friend.display_name||"seu amigo")+".";
      bossImg=imgSrc(6); bossAlt="Charizard, símbolo do PvP amistoso";
      chips=["🤝 Sem troféus nem recompensa",
        "🏟️ Arena "+fMatchArena+" (a menor dos dois)",
        "⏳ 60 segundos para aceitar"];
    }else if(pvp){
      var arena=currentArena(), next=nextArena(), pvpSt=pvpState();
      title="🏆 PvP Ranqueado";
      desc="Vença para ganhar troféus, ouro e subir de arena. Cartas vêm de missões, baús, carreira e recompensas de troféus.";
      bossImg=imgSrc(6); bossAlt="Charizard, símbolo do PvP ranqueado";
      chips=["⚔️ Arena "+arena.n+" · "+arena.icon+" "+arena.name,
        "🏆 "+formatNumber(pvpTrophies())+" troféus"+
          " · faltam "+formatNumber(next.trophies-pvpTrophies())+" p/ Arena "+next.n+
          (arena.prestige?" · prestígio da Liga":""),
        "📊 "+pvpSt.wins+" vitórias · "+pvpSt.losses+" derrotas"+
          (pvpSt.best?" · recorde 🏆 "+formatNumber(pvpSt.best):"")];
    }else if(coop){
      var cdef=coopFloorDef(this.coopFloor);
      var cleared=!cdef.infinite&&coopFloorCleared(this.coopFloor);
      title="🏰 Masmorras · Cooperativo";
      desc="Um mapa único para a dupla: parceiro em cima, você embaixo, "+
        "monstros se encontrando no meio e ajuda mútua até o portão. "+
        "Ondas por andar: Andar 1 = 15, Andares 2–4 = 20, Andar 5 em diante = 25. Chefes fixos por andar: Andar 1 = 2, Andar 2 = 3, Andar 3 = 4, Andar 4 em diante = 5 — os mesmos da sala do andar. "+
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
        "🌊 "+cdef.waves+" ondas neste andar · 👑 "+cdef.bossCount+" chefes",
        "👑 "+cdef.bossCount+" chefes neste andar: "+
          cdef.bosses.map(function(b){
            return (b.kind==="boss"?"👑 ":"⭐ ")+b.name+" (onda "+b.wave+")";
          }).join(" · "),
        "🪙 Ouro do Andar "+cdef.floor+": "+formatNumber(cdef.goldRepeat)+" por vitória"+
          (cleared?" (repetir)":" · 1ª conclusão paga "+formatNumber(cdef.goldFirst)+"!")+
          (cdef.isMilestone?" · "+cdef.milestoneChest.icon+" "+cdef.milestoneChest.name+" na 1ª conclusão":""),
        "💪 Poder recomendado: deck com nível médio ~"+cdef.powerLevel+" · DPS ~"+formatBigNumber(cdef.recommendedDps),
        "🔎 Buscar aleatório: parceiro no mesmo andar, amplia ±1 e depois bot aliado · 👥 Convidar amigo: chama alguém da sua lista para este andar",
        cleared?"✓ Andar vencido — repita para farmar ouro (baú de marco só na 1ª vitória)"
          :"🔓 Vença para liberar o Andar "+(cdef.floor+1)];
    }else{
      title="Fase "+(this.phase+1)+" · "+p.emoji+" "+p.name;
      desc=p.desc;
      bossImg=imgSrc(p.bossDex); bossAlt="Chefão final: "+p.boss;
      var typeNames=p.types.map(function(t){return TYPES[t].icon+" "+TYPES[t].label;}).join(" · ");
      var crw=campaignRewards(this.phase,!clearedPhases[this.phase],0,
        !!campaignCrystalClaimed[this.phase]);
      var bosses=campaignBosses(this.phase);
      chips=["🌊 "+p.waves+" ondas",
        "👑 "+bosses.length+(bosses.length>1?" chefes: ":" chefe: ")+
          bosses.map(function(b){
            return b.name+" (onda "+b.wave+")";}).join(" · "),
        "🎁 Vitória: 🪙 "+formatNumber(crw.coins),
        campaignCrystalClaimed[this.phase]
          ?"💎 20 cristais das 3 estrelas já resgatados"
          :"💎 "+crw.crystal+" cristais ao fechar com 3 estrelas",
        "❤️ restantes = ⭐ (3❤️ = ★★★ · 2❤️ = ★★ · 1❤️ = ★)",
        clearedPhases[this.phase]?"✓ Fase vencida · "+starTxt:"⭐ "+starTxt];
      if(p.modifier)chips.splice(2,0,p.modifier+
        " · 💪 dificuldade "+(this.phase+1)+"/"+PHASES.length);
    }
    var deckValid=META.deck.length>=5;
    var startBtn=locked
      ?'<p class="phase-locked-note">🔒 Vença a <b>Fase '+this.phase+" · "+PHASES[this.phase-1].name+
        '</b> para liberar esta fase.</p>'
      :'<button class="btn green phase-start-btn" id="phaseStartBtn" '+(deckValid?"":"disabled")+'>'+
        (friendly?"⚔️ Enviar desafio amistoso"
          :pvp?"🏆 Procurar oponente":coop?"🔎 Buscar aleatório · "+coopFloorLabel(this.coopFloor):"⚔️ Iniciar batalha")+'</button>'+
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
          '<figcaption>'+(friendly?"🤝 Sem troféus!":pvp?"🏆 Suba de arena!":coop?(coopIsInfinite(this.coopFloor)?"♾️ Infinito":"👑 "+coopFloorDef(this.coopFloor).bossName):"👑 "+p.boss)+'</figcaption></figure>'+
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
  bindCoopFloors:function(){
    var self=this, body=$("phaseModalBody");
    var scrollEl=function(){return body.querySelector(".coop-dungeon-scroll");};
    body.querySelectorAll("[data-coop-stage]").forEach(function(b){
      b.addEventListener("click",function(){
        var ch=+b.getAttribute("data-coop-stage");
        var sc=scrollEl(); self.coopScroll=sc?sc.scrollTop:0;
        self.coopOpenChapter=self.coopOpenChapter===ch?0:ch;
        beep(880,.08,"sine",.05);
        self.render();
      });
    });
    body.querySelectorAll("[data-coop-select]").forEach(function(b){
      b.addEventListener("click",function(){
        var f=+b.getAttribute("data-coop-select");
        var locked=coopIsInfinite(f)?!coopInfiniteUnlocked()
          :f>ensureCoop().unlocked;
        if(locked)return;
        var sc=scrollEl(); self.coopScroll=sc?sc.scrollTop:0;
        self.coopFloor=f;
        self.coopOpenChapter=coopIsInfinite(f)?6:coopStageOfFloor(f).stage;
        self.coopStep="setup";
        beep(880,.08,"sine",.05);
        self.render();
      });
    });
    body.querySelectorAll("[data-coop-claim]").forEach(function(b){
      b.addEventListener("click",function(){
        var text=claimCoopMilestoneChest(+b.getAttribute("data-coop-claim"));
        if(text){self.coopClaimMsg=text;beep(1320,.12,"sine",.06);renderMeta();}
        var sc=scrollEl(); self.coopScroll=sc?sc.scrollTop:0;
        self.render();
      });
    });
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
    var backBtn=$("coopBackBtn");
    if(backBtn)backBtn.addEventListener("click",function(){
      self.coopStep="floors";
      beep(880,.08,"sine",.05);
      self.render(); /* coopScroll restaura capítulo/posição */
    });
    var inviteBtn=$("phaseInviteBtn");
    if(inviteBtn)inviteBtn.addEventListener("click",function(){
      beep(880,.08,"sine",.05);
      if(window.Friends)Friends.openInvitePicker(self.coopFloor);
    });
    $("phaseEditDeckBtn").addEventListener("click",function(){
      self.close(); showTab("collection");
    });
    var start=$("phaseStartBtn");
    if(start)start.addEventListener("click",function(){
      if(locked||!deckValid)return;
      beep(880,.08,"sine",.05);
      self.close();
      if(self.mode==="friendly")
        PVP.startFriendlyChallenge(self.friendlyFriend,
          {rematch:self.friendlyRematch});
      else if(self.mode==="pvp")PVP.startSearch();
      else if(self.mode==="coop")COOP.startSearch(self.coopFloor);
      else startBattle(self.phase);
    });
  }
};
$("closePhaseBtn").addEventListener("click",function(){PhaseModal.close();});
$("phaseOverlay").addEventListener("click",function(ev){
  if(ev.target===this)PhaseModal.close();
});
