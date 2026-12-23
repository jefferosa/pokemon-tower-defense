/* Baús e loja. */
/* ================= BAÚS ================= */
/* Lendário é raro de verdade: chance pequena por carta e só sai nas
   arenas altas (Articuno/Zapdos/Moltres na 9, Mewtwo/Mew na 10);
   antes disso o sorteio de lendário vira épico (poolForRarity). */
var CHESTS=[
  {id:"poke", name:"Poké Baú", art:"🧰", currency:"coins", price:200, slots:3,  lendarioW:0.004, epicoW:0.10, raroW:0.32, heroChance:0.04, qtyMul:1,   desc:"3 cartas + 🧩 1 Fragmento · chance rara de 👑 lendário (Arena 9+)"},
  {id:"grande",name:"Grande Baú",art:"🎁", currency:"gems", price:30,  slots:6,  lendarioW:0.015, epicoW:0.24, raroW:0.40, heroChance:0.16, qtyMul:1.6, desc:"6 cartas · épico garantido + 🧩 3 · chance de 👑 lendário"},
  {id:"mestre",name:"Baú Mestre",art:"👑", currency:"gems", price:80,  slots:10, lendarioW:0.04,  epicoW:0.40, raroW:0.42, heroChance:0.45, qtyMul:2.4, desc:"10 cartas · 2 épicos + 🧩 6 · melhor chance de 👑 lendário"}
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
  var shardQty=ch.id==="mestre"?6:ch.id==="grande"?3:1;
  grantTalentShards(shardQty);
  rewards.push({kind:"shards",qty:shardQty,rarity:"epico"});
  if(ch.id==="mestre"){
    var bonusCoins=250, bonusGems=15;
    META.coins+=bonusCoins; META.gems+=bonusGems;
    rewards.push({kind:"coins",qty:bonusCoins,rarity:"comum"});
    rewards.push({kind:"gems",qty:bonusGems,rarity:"raro"});
  }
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
    offers.push({kind:"herocopies",hero:pick(HEROES),qty:3,currency:"gems",price:25,sold:false});
  }
  offers.push({kind:"coins",qty:600,currency:"gems",price:20,sold:false});
  offers.push({kind:"gems",qty:12,currency:"coins",price:450,sold:false});
  offers.push({kind:"shards",qty:5,currency:"gems",price:15,sold:false});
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
      artHTML='<div class="chest-art">🧩</div>'; sub="Para liberar talentos exclusivos de lendários e Pokémon com forma exclusiva (Mega, Gigantamax etc.).";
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
