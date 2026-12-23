/* Tela inicial (hub estilo Rush Royale): herói/deck em destaque,
   seleção de modo (Campanha e Onda Infinita) e atalhos para
   Coleção, Heróis, Baús e Loja. */
function renderHome(){
  var hero=heroById(META.heroId), disp=heroDisplay(hero);
  var img=$("homeHeroImg");
  if(img){img.src=imgSrc(disp.dex);img.alt=disp.name;}
  var profileImg=$("homeProfileImg");
  if(profileImg){profileImg.src=imgSrc(disp.dex);profileImg.alt="Herói "+disp.name;}
  $("homeProfileName").textContent=
    (window.Account&&Account.user)?Account.displayName():"Treinador Pokémon";
  $("homeProfileMeta").textContent="⭐ "+disp.name+" · salvo ✓";
  $("homeHeroLevel").textContent="Nv. "+META.heroes[hero.id].level;
  $("homeHeroName").textContent="⭐ "+disp.name;
  /* Descrição completa, sem corte: o texto rola por dentro se a tela
     for baixa e tocar abre o detalhe do herói (abas Carta/Atributos/
     Talentos/Info). */
  var equip=heroEquipmentBonuses(hero.id);
  var equipTxt=equip.items.length
    ?" 🎒 "+equip.items.map(function(it){return it.icon;}).join("")+" equipado."
    :" 🎒 Sem equipamentos — ganhe em baús/missões/passe.";
  $("homeHeroInfo").innerHTML="<b>"+disp.ability+"</b> — "+disp.abilityDesc+equipTxt+
    " · 🎴 Deck "+(META.activeDeck+1)+" · toque p/ detalhes";
  $("homeHeroInfo").setAttribute("role","button");
  $("homeHeroInfo").setAttribute("aria-label",
    "Habilidade do herói "+disp.name+": "+disp.ability+". "+disp.abilityDesc+
    " Toque para abrir os detalhes.");
  var deck=$("homeDeck"); deck.innerHTML="";
  for(var i=0;i<5;i++){
    var slot=document.createElement(i<META.deck.length?"button":"div");
    if(i<META.deck.length){
      var idx=META.deck[i], dd=speciesDisplay(idx);
      slot.type="button";
      slot.className="deck-slot r-"+SPECIES[idx].rarity;
      slot.setAttribute("aria-label","Detalhes de "+dd.name);
      slot.innerHTML=(dd.form?'<span class="deck-form-star">🌟</span>':"")+
        '<img src="'+imgSrc(dd.dex)+'" alt="">'+
        '<span class="slot-name">'+dd.name+'</span>'+
        '<span class="slot-level">Nv.'+META.cards[idx].level+" · "+
        (META.cards[idx].level>=10?"MÁX ⭐":META.cards[idx].copies+"/"+copiesToNext(META.cards[idx].level)+" cópias")+"</span>";
      (function(openIdx){slot.addEventListener("click",function(){CardDetail.openSpecies(openIdx);});})(idx);
    }else{
      slot.className="deck-slot empty";
      slot.innerHTML='<img src="'+imgSrc(25)+'" alt=""><span>vazio</span>';
    }
    deck.appendChild(slot);
  }
  /* Arena/troféus são do PvP ranqueado (começa Arena 1, 0 troféus);
     campanha e Onda Infinita são só recompensas. */
  var arena=currentArena(), next=nextArena(), trophies=pvpTrophies();
  var pvp=pvpState();
  $("homeArenaLabel").textContent="Arena "+arena.n+" · "+arena.icon+" "+arena.name;
  $("homeArenaFill").style.width=Math.round(arenaProgress()*100)+"%";
  $("homeArenaInfo").textContent="🏆 "+formatNumber(trophies)+" troféus"+
    (next?" · faltam "+formatNumber(next.trophies-trophies)+" p/ Arena "+next.n+" "+next.name
         :" · arena máxima!")+
    (pvp.wins+pvp.losses>0?" · PvP "+pvp.wins+"V/"+pvp.losses+"D":"");
  var newCards=next?speciesUnlockedAtArena(next.n):[];
  $("homePvpInfo").textContent=next
    ?"Vença p/ subir"+(newCards.length?" · Arena "+next.n+" libera "+
      newCards.map(function(idx){return SPECIES[idx].names[0];}).join(", "):" de arena")
    :"Você está no topo — defenda seus troféus!";
  var next=PHASES[Math.min(unlockedUpTo,PHASES.length-1)];
  $("homeCampaignInfo").textContent="Fase "+(Math.min(unlockedUpTo,PHASES.length-1)+1)+" · "+next.name;
  var best=META.endlessBest||{wave:0,damage:0,kills:0};
  $("homeEndlessInfo").textContent=best.wave>0
    ?"🏆 Onda "+best.wave+" · 💥 "+formatNumber(best.damage)
    :"🏆 Faça sua primeira corrida!";
}
function formatNumber(n){
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g,".");
}

$("modePvpBtn").addEventListener("click",function(){beep(880,.08,"sine",.05);PhaseModal.openPvp();});
$("modeCampaignBtn").addEventListener("click",function(){beep(880,.08,"sine",.05);showTab("campaign");});
$("modeEndlessBtn").addEventListener("click",function(){beep(880,.08,"sine",.05);PhaseModal.openEndless();});
$("homeHelpBtn").addEventListener("click",function(){$("helpOverlay").classList.add("show");});
$("modeMissionsBtn").addEventListener("click",function(){beep(880,.08,"sine",.05);showTab("missions");});
$("modePassBtn").addEventListener("click",function(){beep(880,.08,"sine",.05);showTab("pass");});
/* Selos de resgate pendente nos botões do hub. */
(function(){
  var origRenderHome=renderHome;
  renderHome=function(){
    origRenderHome();
    var badges=progressionBadges();
    var mb=$("missionsBadge"), pb=$("passBadge");
    if(mb){mb.textContent=badges.missions;mb.classList.toggle("hidden",!badges.missions);}
    if(pb){pb.textContent=badges.pass;pb.classList.toggle("hidden",!badges.pass);}
  };
})();
$("homeHeroInfo").addEventListener("click",function(){CardDetail.openHero(META.heroId);});
