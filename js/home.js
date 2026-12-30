/* Tela inicial limpa: perfil/arena enxutos, herói+deck em bloco
   único, PvP em destaque, Campanha/Cooperativo lado a lado e um
   menu só agrupando Missões, Passe, Trilha, Carreira e Amigos. */
function renderHome(){
  var hero=heroById(META.heroId), disp=heroDisplay(hero);
  var img=$("homeHeroImg");
  if(img){img.src=imgSrc(disp.dex);img.alt=disp.name;}
  var profileImg=$("homeProfileImg");
  if(profileImg){profileImg.src=imgSrc(disp.dex);profileImg.alt="Herói "+disp.name;}
  $("homeProfileName").textContent=
    (window.Account&&Account.user)?Account.displayName():"Treinador Pokémon";
  $("homeProfileMeta").textContent=heroRarityText(hero)+" "+disp.name;
  $("homeHeroLevel").textContent=heroRarity(hero).icon+" "+heroRarity(hero).label+" · Nv. "+META.heroes[hero.id].level;
  $("homeHeroLevel").className="hero-level-badge r-"+hero.rarity;
  $("homeHeroName").textContent=heroRarity(hero).icon+" "+disp.name;
  if(img)img.className="hero-rarity-img r-"+hero.rarity;
  /* Hub limpo: só uma linha curta do herói (habilidade + recarga).
     A descrição completa fica no detalhe, ao tocar no herói. */
  $("homeHeroInfo").innerHTML="<b>"+disp.ability+"</b> · recarga "+hero.cd+"s";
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
      /* Sem estrela de forma: só a marca pequena de talento no canto. */
      slot.innerHTML='<img src="'+imgSrc(dd.dex,dd.chibiKey)+'" alt="">'+
        talentStonesHTML(META.cards[idx],idx,"slot-stones")+
        '<span class="slot-name'+(dd.shortName.length>8?' slot-name-long':'')+'">'+dd.shortName+'</span>'+
        '<span class="slot-level">Nv.'+META.cards[idx].level+"</span>";
      (function(openIdx){slot.addEventListener("click",function(){CardDetail.openSpecies(openIdx);});})(idx);
    }else{
      slot.className="deck-slot empty";
      slot.innerHTML='<img src="'+imgSrc(25)+'" alt=""><span class="slot-name">vazio</span><span class="slot-level">&nbsp;</span>';
    }
    deck.appendChild(slot);
  }
  /* Arena/troféus são do PvP ranqueado (começa Arena 1, 0 troféus);
     campanha e cooperativo são só recompensas. */
  var arena=currentArena(), next=nextArena(), trophies=pvpTrophies();
  $("homeArenaLabel").textContent="Arena "+arena.n+" · "+arena.icon+" "+arena.name;
  $("homeArenaFill").style.width=Math.round(arenaProgress()*100)+"%";
  $("homeArenaInfo").textContent="🏆 "+formatNumber(trophies)+
    " · faltam "+formatNumber(next.trophies-trophies)+" p/ Arena "+next.n;
  $("homePvpInfo").textContent="Vença e suba de arena";
  /* Aviso da migração de escada/prêmios: mostra uma vez, já logado. */
  if(META.arenaRewardNotice&&window.Account&&Account.user&&
     !(window.ADMIN&&ADMIN.enabled)){
    toast(META.arenaRewardNotice);
    META.arenaRewardNotice="";
  }
  var nextPhase=PHASES[Math.min(unlockedUpTo,PHASES.length-1)];
  var campaignDone=!!clearedPhases[PHASES.length-1];
  $("homeCampaignInfo").textContent=campaignDone
    ?"👑 Campanha completa · "+PHASES.length+" fases"
    :"Fase "+(Math.min(unlockedUpTo,PHASES.length-1)+1)+" · "+nextPhase.name;
  var coop=ensureCoop();
  var coopStage=coopStageOfFloor(coop.unlocked);
  var pendingChests=coopPendingMilestoneChests();
  $("homeCoopInfo").textContent=pendingChests.length
    ?"🎁 Baú do Andar "+pendingChests[0]+" pronto p/ resgatar!"
    :coopInfiniteUnlocked()
    ?"♾️ Andar Infinito liberado · recorde "+coop.infiniteBest+" ondas"
    :coopStage.icon+" Andar "+coop.unlocked+" de 100 · farm de ouro 🪙";
}
function formatNumber(n){
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g,".");
}

$("modePvpBtn").addEventListener("click",function(){beep(880,.08,"sine",.05);PhaseModal.openPvp();});
$("modeCampaignBtn").addEventListener("click",function(){beep(880,.08,"sine",.05);showTab("campaign");});
$("modeCoopBtn").addEventListener("click",function(){beep(880,.08,"sine",.05);PhaseModal.openCoop();});
$("homeHelpBtn").addEventListener("click",function(){$("helpOverlay").classList.add("show");});
/* Um menu só, nos três riscos ☰ do topo (lugar da engrenagem):
   Missões, Passe, Trilha, Carreira, Amigos e Configurações.
   Escolher um item fecha o painel e abre a tela dele. */
function openHomeMenu(){$("homeMenuOverlay").classList.add("show");}
function closeHomeMenu(){$("homeMenuOverlay").classList.remove("show");}
$("homeMenuBtn").addEventListener("click",function(){beep(880,.08,"sine",.05);openHomeMenu();});
$("closeHomeMenuBtn").addEventListener("click",closeHomeMenu);
$("homeMenuOverlay").addEventListener("click",function(ev){
  if(ev.target===$("homeMenuOverlay"))closeHomeMenu();
});
[["modeMissionsBtn","missions"],["modePassBtn","pass"],
 ["modeTrophyBtn","trophies"],["modeCareerBtn","career"],["modeItemsBtn","items"],
 ["modeFriendsBtn","friends"]].forEach(function(pair){
  $(pair[0]).addEventListener("click",function(){
    beep(880,.08,"sine",.05);closeHomeMenu();showTab(pair[1]);
  });
});
$("menuSettingsBtn").addEventListener("click",function(){
  beep(880,.08,"sine",.05);closeHomeMenu();
  if(window.Account&&Account.openModal)Account.openModal();
});
$("homeArenaBtn").addEventListener("click",function(){beep(880,.08,"sine",.05);showTab("trophies");});
/* Selos de resgate pendente nos botões do hub. Separado do
   renderHome (2.18) para o renderMeta atualizar os selos sem
   redesenhar a tela inicial inteira fora dela. */
function updateHomeBadges(){
    var badges=progressionBadges();
    var mb=$("missionsBadge"), pb=$("passBadge"), tb=$("trophyBadge"), cb=$("careerBadge");
    if(mb){mb.textContent=badges.missions;mb.classList.toggle("hidden",!badges.missions);}
    if(pb){pb.textContent=badges.pass;pb.classList.toggle("hidden",!badges.pass);}
    if(tb){tb.textContent=badges.trophies;tb.classList.toggle("hidden",!badges.trophies);}
    if(cb){cb.textContent=badges.career;cb.classList.toggle("hidden",!badges.career);}
    var fb=$("friendsBadge"), menuBadge=$("homeMenuBadge");
    var pending=(badges.missions||0)+(badges.pass||0)+(badges.trophies||0)+
      (badges.career||0)+((fb&&!fb.classList.contains("hidden"))?(parseInt(fb.textContent,10)||0):0);
    if(menuBadge){menuBadge.textContent=pending;menuBadge.classList.toggle("hidden",!pending);}
}
$("homeHeroInfo").addEventListener("click",function(){CardDetail.openHero(META.heroId);});
$("homeHeroImg").addEventListener("click",function(){CardDetail.openHero(META.heroId);});
