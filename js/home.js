/* Tela inicial (hub estilo Rush Royale): herói/deck em destaque,
   seleção de modo (Campanha e Onda Infinita) e atalhos para
   Coleção, Heróis, Baús e Loja. */
function renderHome(){
  var hero=heroById(META.heroId);
  var img=$("homeHeroImg");
  if(img){img.src=imgSrc(hero.dex);img.alt=hero.name;}
  var profileImg=$("homeProfileImg");
  if(profileImg){profileImg.src=imgSrc(hero.dex);profileImg.alt="Herói "+hero.name;}
  var email=window.Account&&Account.user&&Account.user.email?Account.user.email:"";
  $("homeProfileName").textContent=email?email.split("@")[0]:"Treinador Pokémon";
  $("homeProfileMeta").textContent="⭐ "+hero.name+" · progresso salvo automaticamente";
  $("homeHeroLevel").textContent="Nv. "+META.heroes[hero.id].level;
  $("homeHeroName").textContent="⭐ "+hero.name;
  $("homeHeroInfo").innerHTML="Habilidade: <b>"+hero.ability+"</b> — "+hero.desc;
  var deck=$("homeDeck"); deck.innerHTML="";
  for(var i=0;i<5;i++){
    var slot=document.createElement("div");
    if(i<META.deck.length){
      var idx=META.deck[i];
      slot.className="deck-slot r-"+SPECIES[idx].rarity;
      slot.innerHTML='<img src="'+imgSrc(SPECIES[idx].dex[0])+'" alt="'+SPECIES[idx].names[0]+'"><span>'+
        SPECIES[idx].names[0]+" · Col. Nv."+META.cards[idx].level+"</span>";
    }else{
      slot.className="deck-slot empty";
      slot.innerHTML='<img src="'+imgSrc(25)+'" alt=""><span>vazio</span>';
    }
    deck.appendChild(slot);
  }
  var cleared=Object.keys(clearedPhases).filter(function(k){return clearedPhases[k];}).length;
  var stars=Object.keys(starsByPhase).reduce(function(s,k){return s+(starsByPhase[k]||0);},0);
  var arena=Math.min(PHASES.length,unlockedUpTo+1);
  $("homeArenaLabel").textContent="Arena "+arena;
  $("homeArenaFill").style.width=Math.round((cleared/PHASES.length)*100)+"%";
  $("homeArenaInfo").textContent="🏆 "+formatNumber(trophyTotal())+" troféus · "+cleared+" de "+PHASES.length+
    " fases vencidas · ⭐ "+stars+" estrelas";
  var next=PHASES[Math.min(unlockedUpTo,PHASES.length-1)];
  $("homeCampaignInfo").textContent="🗺️ "+cleared+" de "+PHASES.length+" fases vencidas · ⭐ "+stars+
    " estrelas · próxima: Fase "+(Math.min(unlockedUpTo,PHASES.length-1)+1)+" · "+next.name;
  var best=META.endlessBest||{wave:0,damage:0,kills:0};
  $("homeEndlessInfo").textContent=best.wave>0
    ?"🏆 Seu recorde: onda "+best.wave+" · 💥 "+formatNumber(best.damage)+" de dano · ☠️ "+best.kills+" monstros derrotados"
    :"🏆 Ainda sem recorde — entre e faça sua primeira corrida!";
}
function formatNumber(n){
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g,".");
}

$("modeCampaignBtn").addEventListener("click",function(){beep(880,.08,"sine",.05);showTab("campaign");});
$("modeEndlessBtn").addEventListener("click",function(){beep(880,.08,"sine",.05);startEndless();});
$("homeHelpBtn").addEventListener("click",function(){$("helpOverlay").classList.add("show");});
