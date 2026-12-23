/* Baús e loja. */
/* ================= BAÚS ================= */
/* Lendário é raro de verdade: chance pequena por carta e só sai nas
   arenas altas (Articuno/Zapdos/Moltres na 9, Mewtwo/Mew na 10);
   antes disso o sorteio de lendário vira épico (poolForRarity). */
/* Fragmentos de Talento ficaram RAROS: baú comum quase nunca traz
   (3%), Grande 12% (1) e Mestre 35% (2). O caminho principal é
   missão difícil, passe (níveis altos) e subir de arena. Baús são
   fonte de cartas e equipamentos do herói. */
var CHESTS=[
  {id:"poke", name:"Poké Baú", art:"🧰", currency:"coins", price:200, slots:3,  lendarioW:0.004, epicoW:0.10, raroW:0.32, heroChance:0.04, qtyMul:1,   shardChance:0.03, shardQty:1, equipChance:0.18, equipBoost:0,   desc:"3 cartas · chance de 🎒 equipamento · 🧩 Fragmento é raro (3%) · chance rara de 👑 lendário (Arena 9+)"},
  {id:"grande",name:"Grande Baú",art:"🎁", currency:"gems", price:30,  slots:6,  lendarioW:0.015, epicoW:0.24, raroW:0.40, heroChance:0.16, qtyMul:1.6, shardChance:0.12, shardQty:1, equipChance:0.45, equipBoost:0.5, desc:"6 cartas · épico garantido · 🎒 equipamento provável · 🧩 raro (12%) · chance de 👑 lendário"},
  {id:"mestre",name:"Baú Mestre",art:"👑", currency:"gems", price:80,  slots:10, lendarioW:0.04,  epicoW:0.40, raroW:0.42, heroChance:0.45, qtyMul:2.4, shardChance:0.35, shardQty:2, equipChance:0.85, equipBoost:1,   desc:"10 cartas · 2 épicos · 🎒 equipamento quase certo · 🧩 às vezes (35%) · melhor chance de 👑 lendário"}
];
function renderChests(){
  var grid=$("chestsGrid"); grid.innerHTML="";
  CHESTS.forEach(function(ch){
    var afford=ch.currency==="coins"?META.coins>=ch.price:META.gems>=ch.price;
    var card=document.createElement("div");
    card.className="card r-"+(ch.id==="mestre"?"heroi":ch.id==="grande"?"epico":"raro");
    card.innerHTML='<div class="chest-art">'+ch.art+'</div><div class="chest-main"><h3>'+ch.name+'</h3>'+
      '<div class="ability"><span>'+ch.desc+'</span></div></div>';
    var btn=document.createElement("button");
    btn.className="btn"; btn.disabled=!afford;
    btn.textContent="Abrir · "+(ch.currency==="coins"?"🪙 ":"💎 ")+ch.price;
    btn.addEventListener("click",function(){openChest(ch);});
    card.appendChild(btn);
    grid.appendChild(card);
  });
}
function rollRarity(ch){
  var r=Math.random();
  if(r<(ch.lendarioW||0))return "lendario";
  if(r<(ch.lendarioW||0)+ch.epicoW)return "epico";
  if(r<(ch.lendarioW||0)+ch.epicoW+ch.raroW)return "raro";
  return "comum";
}
function grantCard(idx,qty,rewards){
  var st=META.cards[idx], isNew=!st.unlocked;
  st.unlocked=true; st.copies+=qty;
  rewards.push({kind:"card",idx:idx,qty:qty,isNew:isNew,rarity:SPECIES[idx].rarity});
}
function grantHero(rewards){
  var locked=HEROES.filter(function(h){return !META.heroes[h.id].unlocked;});
  var h=locked.length&&Math.random()<0.85?pick(locked):pick(HEROES);
  var st=META.heroes[h.id], isNew=!st.unlocked;
  st.unlocked=true; if(!isNew)st.copies+=3;
  rewards.push({kind:"hero",hero:h,qty:isNew?1:3,isNew:isNew,rarity:"heroi"});
}
function openChest(ch){
  if(ch.currency==="coins"){if(META.coins<ch.price)return;META.coins-=ch.price;}
  else{if(META.gems<ch.price)return;META.gems-=ch.price;}
  var rewards=[];
  var guaranteedEpico=ch.id==="mestre"?2:ch.id==="grande"?1:0;
  for(var i=0;i<ch.slots;i++){
    var rarity=i<guaranteedEpico?"epico":rollRarity(ch);
    var pool=poolForRarity(rarity);
    var baseQty=rarity==="lendario"?1:rarity==="comum"?10:rarity==="raro"?6:3;
    grantCard(pick(pool),Math.round(baseQty*ch.qtyMul),rewards);
  }
  if(Math.random()<ch.heroChance)grantHero(rewards);
  if(Math.random()<(ch.equipChance||0)){
    var item=grantEquipment(makeEquipment(null,rollEquipmentRarity(ch.equipBoost||0)));
    rewards.push({kind:"equipment",item:item,rarity:item.rarity});
  }
  if(Math.random()<(ch.shardChance||0)){
    grantTalentShards(ch.shardQty||1);
    rewards.push({kind:"shards",qty:ch.shardQty||1,rarity:"epico"});
  }
  if(ch.id==="mestre"){
    /* Sem gemas de bônus: gema é prêmio de arena/missão/passe. */
    META.coins+=250;
    rewards.push({kind:"coins",qty:250,rarity:"comum"});
  }
  trackMission("chestOpened",1);
  sfx("chest");
  $("chestTitle").textContent=ch.art+" "+ch.name+" aberto!";
  var grid=$("revealGrid"); grid.innerHTML="";
  rewards.forEach(function(rw,i){
    var d=document.createElement("div");
    d.className="reveal-card r-"+rw.rarity;
    d.style.animationDelay=(i*0.12)+"s";
    if(rw.kind==="card"){
      d.innerHTML=(rw.isNew?'<span class="new-tag">NOVO!</span>':"")+
        '<img src="'+imgSrc(SPECIES[rw.idx].dex[0])+'" alt="'+SPECIES[rw.idx].names[0]+'">'+
        '<div class="rname">'+SPECIES[rw.idx].names[0]+'</div>'+
        '<div class="rqty">×'+rw.qty+" cópias</div>"+
        '<div class="stats">'+RARITY_LABEL[rw.rarity]+(rw.isNew?" · desbloqueado!":"")+'</div>';
    }else if(rw.kind==="hero"){
      d.innerHTML=(rw.isNew?'<span class="new-tag">NOVO HERÓI!</span>':"")+
        '<img src="'+imgSrc(rw.hero.dex)+'" alt="'+rw.hero.name+'">'+
        '<div class="rname">⭐ '+rw.hero.name+'</div>'+
        '<div class="rqty">'+(rw.isNew?"Desbloqueado!":"×"+rw.qty+" cópias")+'</div>'+
        '<div class="stats">'+rw.hero.ability+'</div>';
    }else if(rw.kind==="equipment"){
      d.innerHTML='<div class="reveal-emoji">'+rw.item.icon+'</div>'+
        '<div class="rname">'+rw.item.name+'</div>'+
        '<div class="rqty">'+EQUIP_RARITIES[rw.item.rarity].label+' · '+EQUIP_SLOTS[rw.item.slot].label+'</div>'+
        '<div class="stats">'+equipmentBonusText(rw.item)+' — equipe no detalhe do herói</div>';
    }else{
      d.innerHTML='<div class="reveal-emoji">'+(rw.kind==="coins"?"🪙":rw.kind==="shards"?"🧩":"💎")+'</div>'+
        '<div class="rname">'+(rw.kind==="coins"?"Moedas":rw.kind==="shards"?"Fragmentos de Talento":"Gemas")+'</div>'+
        '<div class="rqty">+'+rw.qty+'</div>';
    }
    grid.appendChild(d);
  });
  $("chestOverlay").classList.add("show");
  renderMeta();
}
$("closeChestBtn").addEventListener("click",function(){
  $("chestOverlay").classList.remove("show"); renderMeta();
});

/* ================= LOJA ================= */
function genShop(){
  var offers=[];
  for(var i=0;i<3;i++){
    var rarity=rollRarity({lendarioW:0.02,epicoW:0.18,raroW:0.38});
    var pool=poolForRarity(rarity);
    var idx=pick(pool);
    var qty=rarity==="lendario"?2:rarity==="epico"?5:10;
    var price=rarity==="lendario"?1500:rarity==="comum"?120:rarity==="raro"?260:520;
    offers.push({kind:"card",idx:idx,qty:qty,currency:"coins",price:price,sold:false});
  }
  var lockedHeroes=HEROES.filter(function(h){return !META.heroes[h.id].unlocked;});
  if(lockedHeroes.length){
    var h=pick(lockedHeroes);
    offers.push({kind:"hero",hero:h,qty:1,currency:"gems",price:Math.round(h.price*0.8),sold:false});
  }else{
    offers.push({kind:"herocopies",hero:pick(HEROES),qty:3,currency:"gems",price:40,sold:false});
  }
  offers.push({kind:"coins",qty:600,currency:"gems",price:20,sold:false});
  /* Sem gemas por moedas: 💎 é prêmio de arena/missão/passe.
     Fragmento na loja é caro e limitado (1 por vitrine). */
  offers.push({kind:"shards",qty:1,currency:"gems",price:50,sold:false});
  var equipRarity=Math.random()<0.25?"raro":"comum";
  offers.push({kind:"equipment",item:makeEquipment(null,equipRarity),
    currency:"coins",price:equipRarity==="raro"?1400:800,sold:false});
  META.shop=offers;
}
function renderShop(){
  var grid=$("shopGrid"); grid.innerHTML="";
  META.shop.forEach(function(off){
    var afford=off.currency==="coins"?META.coins>=off.price:META.gems>=off.price;
    var card=document.createElement("div");
    var rarity="comum", title="", artHTML="", sub="";
    if(off.kind==="card"){
      var sp=SPECIES[off.idx]; rarity=sp.rarity; title=sp.names[0]+" ×"+off.qty;
      artHTML='<div class="art"><img src="'+imgSrc(sp.dex[0])+'" alt="'+sp.names[0]+'"></div>';
      sub=(rarity==="lendario"?"👑 ":"")+RARITY_LABEL[rarity]+" · "+categoryText(sp)+" · "+
        targetingText(sp)+(META.cards[off.idx].unlocked
          ?" · você tem "+META.cards[off.idx].copies+" cópias"
          :" · 🔓 DESBLOQUEIA este Pokémon!");
    }else if(off.kind==="hero"){
      rarity="heroi"; title="⭐ Herói "+off.hero.name;
      artHTML='<div class="art"><img src="'+imgSrc(off.hero.dex)+'" alt="'+off.hero.name+'"></div>';
      sub="Oferta com desconto! "+off.hero.ability+": "+off.hero.desc;
    }else if(off.kind==="herocopies"){
      rarity="heroi"; title="⭐ "+off.hero.name+" ×"+off.qty+" cópias";
      artHTML='<div class="art"><img src="'+imgSrc(off.hero.dex)+'" alt="'+off.hero.name+'"></div>';
      sub="Cópias para subir o nível do herói.";
    }else if(off.kind==="shards"){
      rarity="epico"; title="🧩 "+off.qty+" Fragmentos";
      artHTML='<div class="chest-art">🧩</div>'; sub="Raro e caro: o caminho principal é missão difícil, passe e subir de arena.";
    }else if(off.kind==="equipment"){
      rarity=off.item.rarity; title=off.item.icon+" "+off.item.name;
      artHTML='<div class="chest-art">'+off.item.icon+'</div>';
      sub=EQUIP_RARITIES[off.item.rarity].label+" · "+EQUIP_SLOTS[off.item.slot].label+" do herói · "+equipmentBonusText(off.item);
    }else if(off.kind==="coins"){
      rarity="raro"; title="🪙 "+off.qty+" moedas";
      artHTML='<div class="chest-art">🪙</div>'; sub="Para baús, cartas e melhorias.";
    }else{
      rarity="raro"; title="💎 "+off.qty+" gemas";
      artHTML='<div class="chest-art">💎</div>'; sub="Para heróis e baús especiais.";
    }
    card.className="card r-"+rarity;
    card.innerHTML=(off.sold?'<span class="sold-tag">VENDIDO</span>':"")+artHTML+
      '<h3>'+title+'</h3><div class="ability"><span>'+sub+'</span></div><div class="spacer"></div>';
    var btn=document.createElement("button");
    btn.className="btn small"; btn.disabled=off.sold||!afford;
    btn.textContent=off.sold?"Comprado ✓":("Comprar · "+(off.currency==="coins"?"🪙 ":"💎 ")+off.price);
    btn.addEventListener("click",function(){buyOffer(off);});
    card.appendChild(btn);
    grid.appendChild(card);
  });
}
function buyOffer(off){
  if(off.sold)return;
  if(off.currency==="coins"){if(META.coins<off.price)return;META.coins-=off.price;}
  else{if(META.gems<off.price)return;META.gems-=off.price;}
  off.sold=true;
  if(off.kind==="card"){
    var st=META.cards[off.idx], isNew=!st.unlocked;
    st.unlocked=true; st.copies+=off.qty;
    toast(isNew?("🎉 "+SPECIES[off.idx].names[0]+" desbloqueado! Veja na Coleção."):("+"+off.qty+" cópias de "+SPECIES[off.idx].names[0]+"!"));
  }else if(off.kind==="hero"){
    META.heroes[off.hero.id].unlocked=true; META.heroId=off.hero.id;
    toast("🎉 Herói "+off.hero.name+" desbloqueado e ativado!");
  }else if(off.kind==="herocopies"){
    META.heroes[off.hero.id].copies+=off.qty;
    toast("+"+off.qty+" cópias do herói "+off.hero.name+"!");
  }else if(off.kind==="equipment"){
    var granted=grantEquipment(off.item);
    toast("🎒 "+equipmentLabel(granted)+" — equipe no detalhe do herói!");
  }else if(off.kind==="shards"){grantTalentShards(off.qty);toast("+"+off.qty+" Fragmentos de Talento 🧩");}
  else if(off.kind==="coins"){META.coins+=off.qty;toast("+"+off.qty+" moedas 🪙");}
  else{META.gems+=off.qty;toast("+"+off.qty+" gemas 💎");}
  sfx("coin"); renderMeta();
}
$("refreshShopBtn").addEventListener("click",function(){
  if(META.gems<5){toast("Você precisa de 💎 5 para trocar as ofertas.");return;}
  META.gems-=5; genShop(); sfx("coin"); renderMeta(); toast("🔄 Novas ofertas na loja!");
});
genShop();
