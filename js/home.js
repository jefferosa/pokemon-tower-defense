/* Tela inicial (hub estilo Rush Royale): herói/deck em destaque,
   seleção de modo (Campanha e Onda Infinita) e atalhos para
   Coleção, Heróis, Baús e Loja. */
function renderHome(){
  var hero=heroById(META.heroId);
  var img=$("homeHeroImg");
  if(img){img.src=imgSrc(hero.dex);img.alt=hero.name;}
  $("homeHeroName").textContent="⭐ "+hero.name+" · Nv. "+META.heroes[hero.id].level;
  $("homeHeroInfo").innerHTML="Habilidade: <b>"+hero.ability+"</b> — "+hero.desc;
  var deck=$("homeDeck"); deck.innerHTML="";
  for(var i=0;i<5;i++){
    var slot=document.createElement("div");
    if(i<META.deck.length){
      var idx=META.deck[i];
      slot.className="deck-slot";
      slot.innerHTML='<img src="'+imgSrc(SPECIES[idx].dex[0])+'" alt="'+SPECIES[idx].names[0]+'"><span>'+
        SPECIES[idx].names[0]+" Nv."+META.cards[idx].level+"</span>";
    }else{
      slot.className="deck-slot empty";
      slot.innerHTML='<img src="'+imgSrc(25)+'" alt=""><span>vazio</span>';
    }
    deck.appendChild(slot);
  }
  var cleared=Object.keys(clearedPhases).filter(function(k){return clearedPhases[k];}).length;
  var stars=Object.keys(starsByPhase).reduce(function(s,k){return s+(starsByPhase[k]||0);},0);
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
document.querySelectorAll("[data-goto]").forEach(function(btn){
  btn.addEventListener("click",function(){showTab(btn.getAttribute("data-goto"));});
});
