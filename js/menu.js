/* Menu: abas, campanha, coleção/deck e heróis. */
/* ================= ABAS / CARTEIRA ================= */
function showTab(tab){
  ["home","campaign","collection","heroes","chests","shop"].forEach(function(t){
    $("tab-"+t).classList.toggle("hidden",t!==tab);
  });
  var btns=$("tabNav").querySelectorAll(".tab-btn");
  btns.forEach(function(b){b.classList.toggle("on",b.getAttribute("data-tab")===tab);});
  renderMeta();
}
$("tabNav").addEventListener("click",function(ev){
  var b=ev.target.closest(".tab-btn"); if(b)showTab(b.getAttribute("data-tab"));
});
function trophyTotal(){
  var stars=Object.keys(starsByPhase).reduce(function(s,k){return s+(starsByPhase[k]||0);},0);
  var cleared=Object.keys(clearedPhases).filter(function(k){return clearedPhases[k];}).length;
  var best=META.endlessBest||{wave:0};
  return cleared*25+stars*10+(best.wave||0)*5;
}
function renderWallet(){
  $("walletCoins").textContent=formatNumber(META.coins);
  $("walletGems").textContent=formatNumber(META.gems);
  var trophies=trophyTotal();
  if($("walletTrophies"))$("walletTrophies").textContent=formatNumber(trophies);
  if($("homeTrophies"))$("homeTrophies").textContent=formatNumber(trophies);
}
document.querySelectorAll("[data-resource-goto]").forEach(function(btn){
  btn.addEventListener("click",function(){showTab(btn.getAttribute("data-resource-goto"));});
});
function renderMeta(){
  renderWallet(); renderHome(); renderMenu(); renderCollection(); renderHeroes(); renderChests(); renderShop();
}

/* ================= CAMPANHA ================= */
function renderMenu(){
  var route=$("phaseRoute"); route.innerHTML="";
  PHASES.forEach(function(p,idx){
    var locked = idx>unlockedUpTo;
    var btn=document.createElement("button");
    btn.className="phase-btn"+(idx===selectedPhase?" selected":"")+(locked?" locked":"");
    btn.disabled=locked;
    var stars=starsByPhase[idx]||0;
    var starTxt=locked?"🔒":("★★★".slice(0,stars)+"☆☆☆".slice(0,3-stars));
    btn.innerHTML='<span class="phase-node">'+(idx+1)+'</span>'+
      '<span><span class="pname">'+p.emoji+" "+p.name+'</span>'+
      '<span class="pmeta">'+p.waves+' ondas · chefão: '+p.boss+'</span></span>'+
      '<span class="stars">'+starTxt+'</span>';
    btn.addEventListener("click",function(){selectedPhase=idx;renderMenu();});
    route.appendChild(btn);
  });
  var p=PHASES[selectedPhase];
  var bossImg=$("detailBossImg");
  bossImg.src=imgSrc(p.bossDex); bossImg.alt=p.boss;
  $("detailName").textContent="Fase "+(selectedPhase+1)+" · "+p.name;
  $("detailDesc").textContent=p.desc;
  var chips=$("detailChips"); chips.innerHTML="";
  var typeNames=p.types.map(function(t){return TYPES[t].icon+" "+TYPES[t].label;}).join(" · ");
  var rewardCoins=180+selectedPhase*70+(clearedPhases[selectedPhase]?0:150);
  var rewardGems=clearedPhases[selectedPhase]?3:8+selectedPhase*2;
  [p.waves+" ondas","Inimigos: "+typeNames,"Chefão: "+p.boss,"Recompensa: 🪙 "+rewardCoins+" + 💎 "+rewardGems].forEach(function(txt){
    var s=document.createElement("span"); s.className="chip"; s.textContent=txt; chips.appendChild(s);
  });
  var hero=heroById(META.heroId);
  var deckImgs=META.deck.map(function(idx){
    return '<img src="'+imgSrc(SPECIES[idx].dex[0])+'" alt="'+SPECIES[idx].names[0]+'" title="'+SPECIES[idx].names[0]+'">';
  }).join("");
  $("teamSummary").innerHTML='<h3>Seu time</h3><div class="team-row">'+
    '<img class="hero-img" src="'+imgSrc(hero.dex)+'" alt="'+hero.name+'" title="Herói: '+hero.name+'">'+
    '<span class="vs">+</span>'+deckImgs+'</div>'+
    '<div class="team-names">⭐ Herói: <b>'+hero.name+'</b> Nv. '+META.heroes[hero.id].level+' · '+hero.ability+
    '<br>🎴 Deck: '+META.deck.map(function(idx){return SPECIES[idx].names[0]+" (coleção Nv."+META.cards[idx].level+")";}).join(", ")+
    (META.deck.length<5?'<br>⚠️ Deck incompleto ('+META.deck.length+'/5) — complete na aba Coleção!':'')+'</div>';
}

/* ================= COLEÇÃO / DECK ================= */
function levelRowHTML(level,copies,need){
  var pct=level>=10?100:Math.min(100,copies/need*100);
  return '<div class="level-row"><span>Coleção Nv. '+level+'</span><div class="level-track"><div class="level-fill" style="width:'+pct+'%"></div></div><span>'+
    (level>=10?"MÁX":copies+"/"+need+" cópias")+'</span></div>';
}
function renderCollection(){
  var bar=$("deckBar");
  var slots="";
  for(var i=0;i<5;i++){
    if(i<META.deck.length){
      var idx=META.deck[i];
      slots+='<div class="deck-slot"><img src="'+imgSrc(SPECIES[idx].dex[0])+'" alt="'+SPECIES[idx].names[0]+'"><span>'+SPECIES[idx].names[0]+'</span></div>';
    }else{
      slots+='<div class="deck-slot empty"><img src="'+imgSrc(25)+'" alt=""><span>vazio</span></div>';
    }
  }
  bar.innerHTML="<b>🎴 Seu deck ("+META.deck.length+"/5)</b>"+slots+
    '<span class="hint" style="margin:0">Toque em “Usar no deck” nos Pokémon liberados.</span>';
  var grid=$("cardsGrid"); grid.innerHTML="";
  SPECIES.forEach(function(sp,idx){
    var st=META.cards[idx], inDeck=META.deck.indexOf(idx)>=0;
    var card=document.createElement("div");
    card.className="card r-"+sp.rarity+(st.unlocked?"":" locked")+(inDeck?" in-deck":"");
    var need=copiesToNext(st.level), cost=upgradeCoinCost(st.level);
    var canUp=st.unlocked&&st.level<10&&st.copies>=need&&META.coins>=cost;
    card.innerHTML=
      (st.unlocked?"":'<span class="lock-badge">🔒</span>')+
      '<div class="rarity">'+RARITY_LABEL[sp.rarity]+" · "+TYPES[sp.type].icon+" "+TYPES[sp.type].label+'</div>'+
      '<div class="art"><img src="'+imgSrc(sp.dex[st.unlocked?Math.min(2,st.level>=7?2:st.level>=4?1:0):0])+'" alt="'+sp.names[0]+'"></div>'+
      '<h3>'+sp.names[0]+'</h3>'+
      '<div class="evo">'+sp.names.join(" → ")+'</div>'+
      '<div class="ability"><b>'+sp.ability+':</b> <span>'+sp.desc+'</span></div>'+
      '<div class="stats">Dano '+sp.dmg+' · '+sp.rate.toFixed(2).replace(".",",")+' ataques/s</div>'+
      (st.unlocked?levelRowHTML(st.level,st.copies,need):'<div class="stats">Capture em baús ou na loja!</div>')+
      '<div class="spacer"></div>';
    if(st.unlocked){
      var deckBtn=document.createElement("button");
      deckBtn.className="btn small"+(inDeck?" secondary":" green");
      deckBtn.textContent=inDeck?"✓ No deck — remover":"Usar no deck";
      deckBtn.addEventListener("click",function(){toggleDeck(idx);});
      card.appendChild(deckBtn);
      var upBtn=document.createElement("button");
      upBtn.className="btn small";
      upBtn.disabled=!canUp;
      upBtn.textContent=st.level>=10?"Coleção no nível máximo ⭐":("⬆ Coleção p/ Nv. "+(st.level+1)+" · 🪙 "+cost);
      upBtn.addEventListener("click",function(){upgradeCard(idx);});
      card.appendChild(upBtn);
    }else{
      var buyBtn=document.createElement("button");
      buyBtn.className="btn small secondary";
      buyBtn.textContent="🧰 Ver baús e loja";
      buyBtn.addEventListener("click",function(){showTab("chests");});
      card.appendChild(buyBtn);
    }
    grid.appendChild(card);
  });
}
function toggleDeck(idx){
  var pos=META.deck.indexOf(idx);
  if(pos>=0){META.deck.splice(pos,1);toast(SPECIES[idx].names[0]+" saiu do deck.");}
  else{
    if(META.deck.length>=5){toast("Deck cheio! Remova um Pokémon antes de adicionar outro.");return;}
    META.deck.push(idx);toast(SPECIES[idx].names[0]+" entrou no deck! 🎴");sfx("coin");
  }
  renderMeta();
}
function upgradeCard(idx){
  var st=META.cards[idx], need=copiesToNext(st.level), cost=upgradeCoinCost(st.level);
  if(st.level>=10||st.copies<need||META.coins<cost)return;
  st.copies-=need; META.coins-=cost; st.level++;
  toast("⬆ "+SPECIES[idx].names[0]+" agora é coleção nível "+st.level+"! Dano +12%.");
  sfx("merge"); renderMeta();
}

/* ================= HERÓIS ================= */
function renderHeroes(){
  var grid=$("heroesGrid"); grid.innerHTML="";
  HEROES.forEach(function(h){
    var st=META.heroes[h.id], active=META.heroId===h.id;
    var card=document.createElement("div");
    card.className="card r-heroi"+(st.unlocked?"":" locked")+(active?" in-deck":"");
    var need=heroCopiesToNext(st.level), cost=upgradeCoinCost(st.level)*2;
    var canUp=st.unlocked&&st.level<10&&st.copies>=need&&META.coins>=cost;
    card.innerHTML=
      (st.unlocked?"":'<span class="lock-badge">🔒</span>')+
      (active?'<span class="new-tag">⭐ ATIVO</span>':"")+
      '<div class="rarity">Herói · '+TYPES[h.type].icon+" "+TYPES[h.type].label+'</div>'+
      '<div class="art"><img src="'+imgSrc(h.dex)+'" alt="'+h.name+'"></div>'+
      '<h3>'+h.name+'</h3>'+
      '<div class="ability"><b>'+h.ability+':</b> <span>'+h.desc+'</span></div>'+
      '<div class="stats">Dano '+h.dmg+' · recarga da habilidade: '+h.cd+'s</div>'+
      (st.unlocked?levelRowHTML(st.level,st.copies,need):'<div class="stats">Desbloqueie por 💎 '+h.price+' ou em baús!</div>')+
      '<div class="spacer"></div>';
    if(st.unlocked){
      var selBtn=document.createElement("button");
      selBtn.className="btn small"+(active?" secondary":" green");
      selBtn.textContent=active?"✓ Herói ativo":"Usar este herói";
      selBtn.disabled=active;
      selBtn.addEventListener("click",function(){
        META.heroId=h.id;toast("⭐ "+h.name+" é seu herói agora!");sfx("coin");renderMeta();
      });
      card.appendChild(selBtn);
      var upBtn=document.createElement("button");
      upBtn.className="btn small"; upBtn.disabled=!canUp;
      upBtn.textContent=st.level>=10?"Coleção no nível máximo ⭐":("⬆ Coleção p/ Nv. "+(st.level+1)+" · 🪙 "+cost);
      upBtn.addEventListener("click",function(){
        if(st.copies<need||META.coins<cost)return;
        st.copies-=need;META.coins-=cost;st.level++;
        toast("⬆ Herói "+h.name+" agora é nível "+st.level+"!");sfx("merge");renderMeta();
      });
      card.appendChild(upBtn);
    }else{
      var buyBtn=document.createElement("button");
      buyBtn.className="btn small"; buyBtn.disabled=META.gems<h.price;
      buyBtn.textContent="Desbloquear · 💎 "+h.price;
      buyBtn.addEventListener("click",function(){
        if(META.gems<h.price)return;
        META.gems-=h.price; st.unlocked=true; META.heroId=h.id;
        toast("🎉 Herói "+h.name+" desbloqueado e ativado!");sfx("chest");renderMeta();
      });
      card.appendChild(buyBtn);
    }
    grid.appendChild(card);
  });
}
