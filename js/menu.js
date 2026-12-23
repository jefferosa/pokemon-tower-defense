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
  if($("walletShards"))$("walletShards").textContent=formatNumber(META.talentShards||0);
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
  var hero=heroById(META.heroId), heroDisp=heroDisplay(hero);
  var deckImgs=META.deck.map(function(idx){
    var d=speciesDisplay(idx);
    return '<img src="'+imgSrc(d.dex)+'" alt="'+d.name+'" title="'+d.name+'">';
  }).join("");
  $("teamSummary").innerHTML='<h3>Seu time</h3><div class="team-row">'+
    '<img class="hero-img" src="'+imgSrc(heroDisp.dex)+'" alt="'+heroDisp.name+'" title="Herói: '+heroDisp.name+'">'+
    '<span class="vs">+</span>'+deckImgs+'</div>'+
    '<div class="team-names">⭐ Herói: <b>'+heroDisp.name+'</b> Nv. '+META.heroes[hero.id].level+' · '+heroDisp.ability+
    '<br>🎴 Deck: '+META.deck.map(function(idx){return speciesDisplay(idx).name+" (coleção Nv."+META.cards[idx].level+")";}).join(", ")+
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
      var dd=speciesDisplay(idx);
      slots+='<button class="deck-slot r-'+SPECIES[idx].rarity+'" data-deck-open="'+idx+'" aria-label="Detalhes de '+dd.name+'">'+
        '<img src="'+imgSrc(dd.dex)+'" alt=""><span>'+dd.name+'</span></button>';
    }else{
      slots+='<div class="deck-slot empty"><img src="'+imgSrc(25)+'" alt=""><span>vazio</span></div>';
    }
  }
  bar.innerHTML='<div class="deck-bar-head"><b>🎴 Seu deck ('+META.deck.length+'/5)</b>'+
    '<span>Toque numa carta para detalhes, nível e talentos 🧩 '+(META.talentShards||0)+'</span></div>'+
    '<div class="deck-bar-slots">'+slots+'</div>';
  bar.querySelectorAll("[data-deck-open]").forEach(function(b){
    b.addEventListener("click",function(){CardDetail.openSpecies(+b.getAttribute("data-deck-open"));});
  });
  var grid=$("cardsGrid"); grid.innerHTML="";
  SPECIES.forEach(function(sp,idx){
    var st=META.cards[idx], inDeck=META.deck.indexOf(idx)>=0, disp=speciesDisplay(idx);
    var need=copiesToNext(st.level), cost=upgradeCoinCost(st.level);
    var canUp=st.unlocked&&st.level<10&&st.copies>=need&&META.coins>=cost;
    var pct=st.level>=10?100:Math.min(100,st.copies/need*100);
    var card=document.createElement("button");
    card.type="button";
    card.className="card-tile r-"+sp.rarity+(st.unlocked?"":" locked")+(inDeck?" in-deck":"");
    card.setAttribute("aria-label",disp.name+(st.unlocked?", coleção nível "+st.level:" — bloqueado")+". Toque para detalhes.");
    card.innerHTML=
      (inDeck?'<span class="tile-badge deck-badge">✓ DECK</span>':"")+
      (disp.form?'<span class="tile-badge form-badge">🌟 FORMA</span>':"")+
      (canUp?'<span class="tile-badge up-badge">⬆</span>':"")+
      (!st.unlocked?'<span class="tile-badge lock-badge">🔒</span>':"")+
      '<span class="tile-rarity">'+RARITY_LABEL[sp.rarity]+" · "+typesLabel(disp.types)+'</span>'+
      '<span class="tile-art"><img src="'+imgSrc(disp.dex)+'" alt=""></span>'+
      '<span class="tile-name">'+disp.name+'</span>'+
      (st.unlocked
        ?'<span class="tile-level">Coleção Nv. '+st.level+' · 🧩 '+(st.talents||[]).length+'/4</span>'+
         '<span class="level-track"><span class="level-fill" style="width:'+pct+'%"></span></span>'+
         '<span class="tile-copies">'+(st.level>=10?"MÁX ⭐":st.copies+"/"+need+" cópias")+'</span>'
        :'<span class="tile-level">Baús/loja</span>');
    card.addEventListener("click",function(){CardDetail.openSpecies(idx);});
    grid.appendChild(card);
  });
}
function toggleDeck(idx){
  var pos=META.deck.indexOf(idx);
  if(pos>=0){META.deck.splice(pos,1);toast(speciesDisplay(idx).name+" saiu do deck.");}
  else{
    if(META.deck.length>=5){toast("Deck cheio! Remova um Pokémon antes de adicionar outro.");return;}
    META.deck.push(idx);toast(speciesDisplay(idx).name+" entrou no deck! 🎴");sfx("coin");
  }
  renderMeta();
}
function upgradeCard(idx){
  var st=META.cards[idx], need=copiesToNext(st.level), cost=upgradeCoinCost(st.level);
  if(st.level>=10||st.copies<need||META.coins<cost)return;
  st.copies-=need; META.coins-=cost; st.level++;
  toast("⬆ "+speciesDisplay(idx).name+" agora é coleção nível "+st.level+"! Dano +12%.");
  sfx("merge"); renderMeta();
}
function upgradeHero(heroId){
  var hero=heroById(heroId), st=META.heroes[heroId];
  var need=heroCopiesToNext(st.level), cost=upgradeCoinCost(st.level)*2;
  if(st.level>=10||st.copies<need||META.coins<cost)return;
  st.copies-=need; META.coins-=cost; st.level++;
  toast("⬆ Herói "+heroDisplay(hero).name+" agora é nível "+st.level+"!");
  sfx("merge"); renderMeta();
}

/* ================= HERÓIS ================= */
function renderHeroes(){
  var grid=$("heroesGrid"); grid.innerHTML="";
  HEROES.forEach(function(h){
    var st=META.heroes[h.id], active=META.heroId===h.id, disp=heroDisplay(h);
    var need=heroCopiesToNext(st.level), cost=upgradeCoinCost(st.level)*2;
    var canUp=st.unlocked&&st.level<10&&st.copies>=need&&META.coins>=cost;
    var pct=st.level>=10?100:Math.min(100,st.copies/need*100);
    var card=document.createElement("button");
    card.type="button";
    card.className="card-tile hero-tile r-heroi"+(st.unlocked?"":" locked")+(active?" in-deck":"");
    card.setAttribute("aria-label","Herói "+disp.name+(st.unlocked?", nível "+st.level:" — bloqueado")+". Toque para detalhes.");
    card.innerHTML=
      (active?'<span class="tile-badge deck-badge">⭐ ATIVO</span>':"")+
      (disp.form?'<span class="tile-badge form-badge">🌟 FORMA</span>':"")+
      (canUp?'<span class="tile-badge up-badge">⬆</span>':"")+
      (!st.unlocked?'<span class="tile-badge lock-badge">🔒</span>':"")+
      '<span class="tile-rarity">Herói · '+typesLabel(disp.types)+'</span>'+
      '<span class="tile-art"><img src="'+imgSrc(disp.dex)+'" alt=""></span>'+
      '<span class="tile-name">⭐ '+disp.name+'</span>'+
      '<span class="tile-ability">'+disp.ability+'</span>'+
      (st.unlocked
        ?'<span class="tile-level">Coleção Nv. '+st.level+' · 🧩 '+(st.talents||[]).length+'/4</span>'+
         '<span class="level-track"><span class="level-fill" style="width:'+pct+'%"></span></span>'+
         '<span class="tile-copies">'+(st.level>=10?"MÁX ⭐":st.copies+"/"+need+" cópias")+'</span>'
        :'<span class="tile-level">💎 '+h.price+' ou baús</span>');
    card.addEventListener("click",function(){CardDetail.openHero(h.id);});
    grid.appendChild(card);
  });
}
