/* Baús e loja. */
/* ================= BAÚS ================= */
/* A partir da Arena 2 já começa a ter chance de vir épico e
   lendário (1 de cada no sorteio), e o elenco/chance crescem com a
   arena: +1 épico por arena e lendários liberando aos poucos
   (Articuno 2, Xerneas 3, Zapdos 4, Mew Arlequim 5, Moltres 6, Celebi 7, Mewtwo 9, Charizard Lendário 10).
   Na Arena 1 não vem épico nem lendário. Os pesos abaixo são os da
   Arena 10; arenaRarityWeights reduz nas arenas menores.
   Carta lendária NÃO é recompensa por subir de arena: adquire-se
   por sorte em baú ou comprando na loja por preço alto. Charizard
   Lendário (masterOnly) só no Baú Lendário da loja (Arena 10+),
   em oferta direta raríssima e caríssima e no Passe Nv. 30. */
/* Núcleos de elemento são RAROS em baú: comum quase nunca traz
   (3%), Grande 12% (1), Lendário 20% (1) e Mestre 15% (1) — sempre
   de elemento aleatório. O caminho principal é missão difícil,
   passe (níveis altos) e subir de arena (baú de escolha).
   1.79: Baú Lendário 50% e Baú Mestre 30% de carta lendária por
   baú; em troca os outros itens caíram bastante (menos cartas,
   cópias, herói, equipamento e núcleo). Carta que já tem cópias
   para o Nv. 15 sai do sorteio (cardNeedsCopies); pool vazio
   desce de raridade e, sem nenhuma carta útil, o espaço vira
   ouro — acerto lendário sem lendária útil vira 1 baú de
   escolha de núcleo. */
/* Herói em baú segue a raridade: comum/raro aparecem, épico é
   incomum e lendário só no Baú Mestre, com chance baixíssima.
   heroRarityW = pesos da raridade quando o herói sai. */
var CHESTS=[
  {id:"poke", name:"Poké Baú", art:"🧰", currency:"coins", price:1000, slots:3,  lendarioW:0.001, epicoW:0.10, raroW:0.32, heroChance:0.03, heroRarityW:{comum:75,raro:25}, copyQty:{comum:20,raro:8,epico:2,lendario:1},   coreChance:0.03, coreQty:1, equipChance:0.18, equipBoost:0,   desc:"3 cartas · cópias por carta: comum ×20 · rara ×8 · épica ×2 · 🎒 às vezes · herói 3% · 🔮 núcleo 3%"},
  {id:"grande",name:"Grande Baú",art:"🎁", currency:"gems", price:30,  slots:6,  lendarioW:0.004, epicoW:0.24, raroW:0.40, heroChance:0.12, heroRarityW:{comum:25,raro:65,epico:10}, copyQty:{comum:30,raro:12,epico:3,lendario:1}, coreChance:0.12, coreQty:1, equipChance:0.45, equipBoost:0.5, desc:"6 cartas · 1 épico garantido (Arena 2+) · cópias: comum ×30 · rara ×12 · épica ×3 · 🎒 provável · herói 12% · 🔮 núcleo 12%"},
  {id:"lendario",name:"Baú Lendário",art:"💎", currency:"gems", price:1000, slots:4, lendarioW:0, epicoW:0.35, raroW:0.40, heroChance:0.08, heroRarityW:{comum:20,raro:55,epico:25}, copyQty:{comum:10,raro:5,epico:2,lendario:1}, coreChance:0.20, coreQty:1, equipChance:0.30, equipBoost:1, minArena:2, legendaryChestChance:0.50, desc:"4 cartas · 1 épico garantido · cópias: comum ×10 · rara ×5 · épica ×2 · 🎒 30% · herói 8% · 🔮 núcleo 20%"},
  {id:"mestre",name:"Baú Mestre",art:"👑", currency:"gems", price:500,  slots:5, lendarioW:0,  epicoW:0.35, raroW:0.42, heroChance:0.12, heroRarityW:{comum:10,raro:50,epico:37,lendario:3}, copyQty:{comum:12,raro:6,epico:2,lendario:1}, coreChance:0.15, coreQty:1, equipChance:0.35, equipBoost:1, legendaryChestChance:0.30, desc:"5 cartas · 1 épico garantido (Arena 2+) · cópias: comum ×12 · rara ×6 · épica ×2 · 🎒 35% · herói 12% (👑 = 5 peças) · 🔮 núcleo 15%"}
];
/* 2.41: arte dos baús em SVG desenhado (baú dourado com
   cristais roxos e brilho, no espírito do print de referência
   do Jefferson) — emoji genérico saiu. Cada baú tem sua cor. */
var CHEST_ART_COLORS={
  poke:{body:"#dc2626",lid:"#f8fafc",band:"#fbbf24",gem:"#e879f9"},
  grande:{body:"#2563eb",lid:"#38bdf8",band:"#fbbf24",gem:"#c084fc"},
  lendario:{body:"#7c3aed",lid:"#a855f7",band:"#fde68a",gem:"#f0abfc"},
  mestre:{body:"#b45309",lid:"#f59e0b",band:"#fde68a",gem:"#e879f9"}
};
function chestArtSVG(id,uid){
  var c=CHEST_ART_COLORS[id]||CHEST_ART_COLORS.mestre;
  var g="cg"+String(uid||id).replace(/[^a-z0-9]/gi,"");
  return '<svg class="chest-svg" viewBox="0 0 96 96" aria-hidden="true">'+
   '<defs><linearGradient id="'+g+'b" x1="0" y1="0" x2="0" y2="1">'+
   '<stop offset="0" stop-color="'+c.lid+'"/><stop offset="1" stop-color="'+c.body+'"/></linearGradient>'+
   '<linearGradient id="'+g+'g" x1="0" y1="0" x2="0" y2="1">'+
   '<stop offset="0" stop-color="#fff7ae"/><stop offset=".55" stop-color="#fbbf24"/>'+
   '<stop offset="1" stop-color="#d97706"/></linearGradient></defs>'+
   '<ellipse cx="48" cy="86" rx="34" ry="6" fill="rgba(0,0,0,.35)"/>'+
   '<path d="M14 30l7-12 7 12-7 9z" fill="'+c.gem+'" stroke="#86198f" stroke-width="2"/>'+
   '<path d="M68 26l7-13 7 13-7 10z" fill="'+c.gem+'" stroke="#86198f" stroke-width="2"/>'+
   '<path d="M40 18l6-11 6 11-6 8z" fill="#f0abfc" stroke="#86198f" stroke-width="2"/>'+
   '<rect x="12" y="40" width="72" height="42" rx="9" fill="url(#'+g+'b)" stroke="#451a03" stroke-width="3"/>'+
   '<path d="M12 44a36 20 0 0 1 72 0z" fill="url(#'+g+'b)" stroke="#451a03" stroke-width="3"/>'+
   '<rect x="12" y="42" width="72" height="9" fill="url(#'+g+'g)" stroke="#92400e" stroke-width="2"/>'+
   '<rect x="18" y="51" width="9" height="31" fill="url(#'+g+'g)" opacity=".9"/>'+
   '<rect x="69" y="51" width="9" height="31" fill="url(#'+g+'g)" opacity=".9"/>'+
   '<rect x="41" y="34" width="14" height="48" rx="3" fill="url(#'+g+'g)" stroke="#92400e" stroke-width="2"/>'+
   '<rect x="39" y="44" width="18" height="20" rx="5" fill="url(#'+g+'g)" stroke="#78350f" stroke-width="3"/>'+
   '<circle cx="48" cy="52" r="3.6" fill="#451a03"/>'+
   '<rect x="46.4" y="52" width="3.2" height="7" rx="1.6" fill="#451a03"/>'+
   '<path d="M20 58l3 6-3 6-3-6zM76 58l3 6-3 6-3-6z" fill="#fff7ed" opacity=".95"/>'+
   '<path d="M26 24l1.8 4.2L32 30l-4.2 1.8L26 36l-1.8-4.2L20 30l4.2-1.8z" fill="#fff7ae"/>'+
   '</svg>';
}
function rollHeroRarity(weights){
  var total=0, r;
  Object.keys(weights||{}).forEach(function(k){total+=weights[k];});
  r=Math.random()*total;
  var keys=Object.keys(weights||{});
  for(var i=0;i<keys.length;i++){r-=weights[keys[i]];if(r<=0)return keys[i];}
  return keys[keys.length-1]||"comum";
}
function heroCopiesQty(rarity){
  return rarity==="lendario"?1:rarity==="epico"?2:rarity==="raro"?3:5;
}
function pctText(w){
  var pct=w*100;
  return (pct<1?pct.toFixed(2):pct.toFixed(1)).replace(".",",")+"%";
}
function chestChanceText(ch){
  if(ch.legendaryChestChance){
    var pct=Math.round(ch.legendaryChestChance*100)+"%";
    if(ch.id==="lendario"&&currentArena().n<2)
      return "🔒 Arena 2+ · 👑 lendário: "+pct+" por baú";
    return epicLegendaryUnlockText()+" · 👑 lendário: "+pct+" por baú"+
      (ch.id==="lendario"&&currentArena().n>=10?" (Charizard é o mais raro)":"");
  }
  var w=arenaRarityWeights(ch);
  if(currentArena().n<2)return "Arena 1: sem épico/lendário (começam na Arena 2)";
  return epicLegendaryUnlockText()+" · por carta: 🔮 "+
    pctText(w.epicoW)+" · 👑 lendário "+pctText(w.lendarioW);
}
function renderChests(){
  var grid=$("chestsGrid"); grid.innerHTML="";
  CHESTS.forEach(function(ch){
    var afford=ch.currency==="coins"?META.coins>=ch.price:META.gems>=ch.price;
    var arenaLocked=ch.minArena&&currentArena().n<ch.minArena;
    var card=document.createElement("div");
    card.className="card r-"+(ch.id==="mestre"?"heroi":ch.id==="grande"?"epico":"raro");
    card.innerHTML='<div class="chest-art">'+chestArtSVG(ch.id)+'</div><div class="chest-main"><h3>'+ch.name+'</h3>'+
      '<div class="ability"><span>'+ch.desc+'<br>'+chestChanceText(ch)+'</span></div></div>';
    var btn=document.createElement("button");
    btn.className="btn"; btn.disabled=!afford||arenaLocked;
    btn.textContent=arenaLocked?("🔒 Arena "+ch.minArena)
      :("Abrir · "+(ch.currency==="coins"?"🪙 ":"💎 ")+formatNumber(ch.price));
    btn.addEventListener("click",function(){openChest(ch);});
    card.appendChild(btn);
    grid.appendChild(card);
  });
}
/* Sorteia a raridade com a chance da arena: Arena 1 sem
   épico/lendário, Arena 2 com chance pequena e subindo até a 10.
   arenaN só é passado pelo bot (arena dele, não a do jogador). */
function rollRarity(ch,arenaN){
  var w=arenaRarityWeights(ch,arenaN);
  var r=Math.random();
  if(r<w.lendarioW)return "lendario";
  if(r<w.lendarioW+w.epicoW)return "epico";
  if(r<w.lendarioW+w.epicoW+w.raroW)return "raro";
  return "comum";
}
function grantCard(idx,qty,rewards){
  /* Lendária repetida sempre entrega exatamente 1 cópia, venha de
     onde vier (baú, passe, trilha, carreira, recompensa) — o
     multiplicador de quantidade do baú não vale para ela. */
  if(isLegendaryCard(idx))qty=1;
  /* Nunca entrega cópia além do que falta para o Nv. 15. */
  qty=Math.min(qty,Math.max(1,copiesNeededToMax(idx)));
  var st=META.cards[idx], isNew=!st.unlocked;
  st.unlocked=true; st.copies+=qty;
  /* Lendária nova já vem no Nv. 7; repetida só soma cópias para
     subir do 7 em diante (talentos seguem em 9/11/13/15). */
  applyLegendaryStartLevel(idx,st);
  if(window.trackCareer)trackCareer("cardsObtained",qty);
  rewards.push({kind:"card",idx:idx,qty:qty,isNew:isNew,rarity:SPECIES[idx].rarity,level:st.level});
}
function grantHero(rewards,chest){
  var rarity=rollHeroRarity(chest&&chest.heroRarityW);
  var pool=HEROES.filter(function(h){return h.rarity===rarity;});
  if(!pool.length)pool=HEROES.filter(function(h){return h.rarity==="comum";});
  var locked=pool.filter(function(h){return !META.heroes[h.id].unlocked;});
  var h=locked.length&&Math.random()<0.85?pick(locked):pick(pool);
  var st=META.heroes[h.id], isNew=!st.unlocked;
  /* 2.25: herói lendário bloqueado NÃO desbloqueia no baú —
     saem 5 peças do quebra-cabeça (100 desbloqueiam). */
  if(h.rarity==="lendario"&&isNew){
    var res=grantLegendaryHeroPieces(h,5);
    rewards.push({kind:"heroPieces",hero:h,qty:5,total:res.total,
      unlockedNow:res.unlockedNow,rarity:h.rarity});
    return;
  }
  var qty=isNew?1:heroCopiesQty(h.rarity);
  st.unlocked=true; if(!isNew)st.copies+=qty;
  rewards.push({kind:"hero",hero:h,qty:qty,isNew:isNew,rarity:h.rarity});
}
/* Sorteio de lendário por baú (Lendário 50%, Mestre 30%): 1
   lendário liberado na arena e ainda útil (sem cópias para o
   máximo). No Baú Lendário da Arena 10+ o Charizard Lendário
   entra como a parte mais rara (5% dos acertos = 2,5% por
   baú); no Mestre ele não entra. Se só ele restar útil, o
   acerto é dele; se nenhuma lendária for útil, devolve null e
   o acerto vira baú de escolha de núcleo. */
function pickSpecialLegendary(source){
  var pool=obtainablePool("lendario",source||"lendario");
  if(!pool.length)return null;
  var charIdx=legendaryCharizardIdx();
  var others=pool.filter(function(idx){return idx!==charIdx;});
  if(!others.length)return charIdx;
  if(source==="lendario"&&currentArena().n>=10&&pool.indexOf(charIdx)>=0&&Math.random()<0.05)
    return charIdx;
  return pick(others);
}
function openChest(ch){
  if(ch.minArena&&currentArena().n<ch.minArena){
    toast("🔒 "+ch.name+" libera na Arena "+ch.minArena);
    return;
  }
  if(ch.currency==="coins"){if(META.coins<ch.price)return;META.coins-=ch.price;if(window.trackCareer)trackCareer("coinsSpent",ch.price);}
  else{if(META.gems<ch.price)return;META.gems-=ch.price;}
  var rewards=[];
  var guaranteedEpico=currentArena().n>=2&&ch.id!=="poke"?1:0;
  var legendaryHit=!!ch.legendaryChestChance&&currentArena().n>=2&&
    Math.random()<ch.legendaryChestChance;
  var seen={}, convertedCoreChoice=0, convertedCoinSlots=0;
  for(var i=0;i<ch.slots;i++){
    var rarity=i<guaranteedEpico?"epico":rollRarity(ch);
    var idx=null;
    if(legendaryHit&&i===ch.slots-1){
      idx=pickSpecialLegendary(ch.id);
      if(idx==null){convertedCoreChoice++;continue;}
    }else{
      /* Pool já sem cartas maximizáveis e com descida de
         raridade; recalculado a cada espaço, então carta que
         saturou neste baú sai dos espaços seguintes. */
      var pool=poolForRarity(rarity,ch.id);
      if(!pool.length){convertedCoinSlots++;continue;}
      /* No máximo 2 espaços da mesma carta por abertura. */
      var candidates=pool.filter(function(x){return (seen[x]||0)<2;});
      if(!candidates.length){
        var downs=rarity==="epico"||rarity==="lendario"?["raro","comum"]:["comum"];
        for(var d=0;d<downs.length&&!candidates.length;d++)
          candidates=poolForRarity(downs[d],ch.id)
            .filter(function(x){return (seen[x]||0)<2;});
      }
      idx=pick(candidates.length?candidates:pool);
    }
    seen[idx]=(seen[idx]||0)+1;
    var realRarity=SPECIES[idx].rarity;
    var qty=(ch.copyQty&&ch.copyQty[realRarity])||1;
    var before=rewards.length;
    grantCard(idx,qty,rewards);
    /* Duplicata soma na mesma carta da tela. */
    for(var j=0;j<before;j++){
      if(rewards[j].kind==="card"&&rewards[j].idx===idx){
        rewards[j].qty+=rewards[before].qty;
        rewards.splice(before,1);
        break;
      }
    }
  }
  if(convertedCoreChoice){
    grantCoreChoiceChests(convertedCoreChoice);
    rewards.push({kind:"coreChoice",qty:convertedCoreChoice,rarity:"lendario"});
  }
  if(convertedCoinSlots){
    var coinPerSlot={poke:500,grande:1000,mestre:2000,lendario:3000}[ch.id]||1000;
    var convertedCoins=coinPerSlot*convertedCoinSlots;
    META.coins+=convertedCoins;
    rewards.push({kind:"coins",qty:convertedCoins,rarity:"comum",converted:true});
  }
  if(Math.random()<ch.heroChance)grantHero(rewards,ch);
  if(Math.random()<(ch.equipChance||0)){
    var item=grantEquipment(makeEquipment(null,rollEquipmentRarity(ch.equipBoost||0)));
    rewards.push({kind:"equipment",item:item,rarity:item.rarity});
  }
  if(Math.random()<(ch.coreChance||0)){
    var coreGot=grantRandomCores(ch.coreQty||1);
    rewards.push({kind:"core",qty:ch.coreQty||1,got:coreGot,rarity:"epico"});
  }
  if(ch.id==="mestre"){
    /* Sem gemas de bônus: gema é prêmio de arena/missão/passe. */
    META.coins+=1500;
    rewards.push({kind:"coins",qty:1500,rarity:"comum"});
  }
  trackMission("chestOpened",1);
  sfx("chest");
  $("chestTitle").textContent="🎉 "+ch.name+" aberto!";
  var grid=$("revealGrid"); grid.innerHTML="";
  rewards.forEach(function(rw,i){
    var d=document.createElement("div");
    d.className="reveal-card r-"+rw.rarity;
    d.style.animationDelay=(i*0.12)+"s";
    if(rw.kind==="card"){
      d.innerHTML=(rw.isNew?'<span class="new-tag">NOVO!</span>':"")+
        '<img src="'+imgSrc(SPECIES[rw.idx].dex[0],SPECIES[rw.idx].masterOnly?"6-legendary":null)+'" alt="'+SPECIES[rw.idx].names[0]+'">'+
        '<div class="rname">'+SPECIES[rw.idx].names[0]+'</div>'+
        '<div class="rqty">×'+formatNumber(rw.qty)+" cópias</div>"+
        '<div class="stats">'+RARITY_LABEL[rw.rarity]+(rw.isNew?" · desbloqueado!":"")+
        (rw.isNew&&rw.rarity==="lendario"?" · já vem no Nv. "+LEGENDARY_START_LEVEL+"!":"")+'</div>';
    }else if(rw.kind==="heroPieces"){
      d.innerHTML=(rw.unlockedNow?'<span class="new-tag">NOVO HERÓI!</span>':"")+
        '<img src="'+imgSrc(rw.hero.dex)+'" alt="'+rw.hero.name+'">'+
        '<div class="rname">🧩 '+rw.hero.name+'</div>'+
        '<div class="rqty">+'+rw.qty+' peças · '+rw.total+'/100</div>'+
        '<div class="stats">'+(rw.unlockedNow
          ?"Quebra-cabeça completo — herói lendário desbloqueado!"
          :"Junte 100 peças para desbloquear o herói lendário")+'</div>';
    }else if(rw.kind==="hero"){
      d.innerHTML=(rw.isNew?'<span class="new-tag">NOVO HERÓI!</span>':"")+
        '<img src="'+imgSrc(rw.hero.dex)+'" alt="'+rw.hero.name+'">'+
        '<div class="rname">'+heroRarity(rw.hero).icon+" "+rw.hero.name+'</div>'+
        '<div class="rqty">'+(rw.isNew?"Desbloqueado!":"×"+formatNumber(rw.qty)+" cópias")+'</div>'+
        '<div class="stats">'+heroRarityText(rw.hero)+" · "+rw.hero.ability+'</div>';
    }else if(rw.kind==="equipment"){
      d.innerHTML='<div class="reveal-emoji">'+rw.item.icon+'</div>'+
        '<div class="rname">'+rw.item.name+'</div>'+
        '<div class="rqty">'+'Nv. '+rw.item.level+' · '+EQUIP_SLOTS[rw.item.slot].label+'</div>'+
        '<div class="stats">'+equipmentBonusText(rw.item)+' — Menu → Itens do herói</div>';
    }else{
      if(rw.kind==="core"){
        d.innerHTML='<div class="reveal-cores">'+
          Object.keys(rw.got||{}).map(function(el){
            return coreIconHTML(el,"core-lg");
          }).join("")+'</div>'+
          '<div class="rname">'+coresGotText(rw.got)+'</div>'+
          '<div class="rqty">Núcleo de elemento</div>';
      }else if(rw.kind==="coreChoice"){
        d.innerHTML='<div class="reveal-cores">'+coreChoiceIconHTML("core-lg")+'</div>'+
          '<div class="rname">Baú de escolha de núcleo</div>'+
          '<div class="rqty">×'+formatNumber(rw.qty)+'</div>'+
          '<div class="stats">Suas lendárias já têm cópias para o máximo — abra na setinha verde e escolha o elemento</div>';
      }else{
        d.innerHTML='<div class="reveal-emoji">'+(rw.kind==="coins"?"🪙":"💎")+'</div>'+
          '<div class="rname">'+(rw.kind==="coins"?"Moedas":"Gemas")+'</div>'+
          '<div class="rqty">+'+formatNumber(rw.qty)+'</div>'+
          (rw.converted?'<div class="stats">Suas cartas já têm cópias para o máximo</div>':"");
      }
    }
    grid.appendChild(d);
  });
  $("chestOverlay").classList.add("show");
  renderMeta();
}
$("closeChestBtn").addEventListener("click",function(){
  $("chestOverlay").classList.remove("show"); renderMeta();
});

/* Sub-abas da Loja unificada (2.39): Ofertas | Baús. */
var shopSubTab="offers";
function setShopSubTab(sub){
  shopSubTab=sub==="chests"?"chests":"offers";
  var offers=$("shopGrid"),chests=$("chestsGrid");
  if(offers)offers.classList.toggle("hidden",shopSubTab!=="offers");
  if(chests)chests.classList.toggle("hidden",shopSubTab!=="chests");
  document.querySelectorAll("[data-shop-subtab]").forEach(function(b){
    b.classList.toggle("on",b.getAttribute("data-shop-subtab")===shopSubTab);});
}
document.querySelectorAll("[data-shop-subtab]").forEach(function(b){
  b.addEventListener("click",function(){
    beep(880,.08,"sine",.05);setShopSubTab(b.getAttribute("data-shop-subtab"));});
});
/* ================= LOJA ================= */
/* 2.41: ofertas FIXAS durante o dia inteiro (virada à
   meia-noite de São Paulo). Antes genShop() rodava a cada
   carga/importação e a vitrine mudava toda hora. Agora as
   ofertas do dia ficam salvas (META.shop + shopDay no save,
   inclusive o que já foi comprado) e só trocam na virada do
   dia ou no botão pago, com confirmação antes de gastar. */
var SHOP_REFRESH_COST=10;
function shopDayKeySP(now){
  var d=now?new Date(now):new Date();
  try{
    var parts=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",
      year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(d);
    var y="",m="",dd="";
    parts.forEach(function(p){
      if(p.type==="year")y=p.value;
      else if(p.type==="month")m=p.value;
      else if(p.type==="day")dd=p.value;
    });
    if(y&&m&&dd)return y+"-"+m+"-"+dd;
  }catch(e){}
  return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+
    "-"+String(d.getDate()).padStart(2,"0");
}
/* 2.42: identidade estável da oferta + registro separado do
   que já foi comprado na vitrine atual (dia + nº de refresh).
   Antes o "sold" vivia só dentro da lista e uma mescla de save
   com lista divergente ressuscitava a oferta comprada (print de
   Jefferson: comprou as moedas e elas reapareceram). Agora a
   compra grava a chave aqui, o registro viaja no save e é
   unido na mescla — comprado não volta no mesmo dia. */
function shopOfferKey(off){
  if(!off)return "";
  return [off.kind,off.idx===undefined?"":off.idx,
    off.heroId||(off.hero?off.hero.id:""),off.qty||1,
    off.currency||"",off.price||0].join(":");
}
function markShopOfferSold(off){
  off.sold=true;
  if(!Array.isArray(META.shopSoldKeys))META.shopSoldKeys=[];
  var k=shopOfferKey(off);
  if(k&&META.shopSoldKeys.indexOf(k)<0)META.shopSoldKeys.push(k);
}
function applyShopSoldKeys(){
  var keys=Array.isArray(META.shopSoldKeys)?META.shopSoldKeys:[];
  (META.shop||[]).forEach(function(off){
    if(keys.indexOf(shopOfferKey(off))>=0)off.sold=true;
  });
}
function slimShopForSave(){
  return (META.shop||[]).map(function(off){
    var out={kind:off.kind,qty:off.qty,currency:off.currency,
      price:off.price,sold:!!off.sold};
    if(off.kind==="card")out.idx=off.idx;
    if(off.kind==="hero"&&off.hero)out.heroId=off.hero.id;
    return out;
  });
}
function restoreShopOffers(list){
  if(!Array.isArray(list))return [];
  var out=[];
  list.forEach(function(off){
    if(!off||typeof off!=="object")return;
    var kinds=["card","hero","coins","gems","core","coreChoice"];
    if(kinds.indexOf(off.kind)<0)return;
    var o={kind:off.kind,qty:Math.max(1,off.qty|0||1),
      currency:off.currency==="coins"?"coins":"gems",
      price:Math.max(0,off.price|0),sold:!!off.sold};
    if(off.kind==="card"){
      var idx=off.idx|0;
      if(idx<0||idx>=SPECIES.length||SPECIES[idx].removed||
         SPECIES[idx].eventOnly)return;
      o.idx=idx;
    }
    if(off.kind==="hero"){
      var hero=HEROES.filter(function(h){return h.id===off.heroId;})[0];
      if(!hero)return;
      o.hero=hero;
    }
    out.push(o);
  });
  return out;
}
/* Garante a vitrine do dia: mesmo dia = mesmas ofertas (sem
   regenerar); virou o dia em São Paulo = ofertas novas. */
function ensureDailyShop(now){
  var today=shopDayKeySP(now);
  if(META.shopDay===today&&Array.isArray(META.shop)&&META.shop.length){
    applyShopSoldKeys();
    return false;
  }
  genShop();
  META.shopDay=today;
  META.shopRefreshes=0;
  META.shopSoldKeys=[];
  return true;
}
function genShop(){
  var offers=[];
  /* Oferta direta de lendário é rara na vitrine e cara em gemas;
     Charizard Lendário só na Arena 10+, raríssimo e caríssimo. */
  if(currentArena().n>=10&&cardNeedsCopies(legendaryCharizardIdx())&&Math.random()<0.01){
    offers.push({kind:"card",idx:legendaryCharizardIdx(),qty:1,
      currency:"gems",price:1500,sold:false});
  }
  for(var i=offers.length;i<3;i++){
    var rarity=rollRarity({lendarioW:0.02,epicoW:0.18,raroW:0.38});
    var pool=poolForRarity(rarity);
    if(!pool.length){
      /* Todas as cartas já têm cópias para o máximo: a oferta
         vira moedas em vez de cópia inútil. */
      offers.push({kind:"coins",qty:10000,currency:"gems",price:20,sold:false});
      continue;
    }
    var idx=pick(pool);
    rarity=SPECIES[idx].rarity;
    var qty=Math.min(rarity==="lendario"?1:rarity==="epico"?6:rarity==="raro"?25:60,
      Math.max(1,copiesNeededToMax(idx)));
    var price=rarity==="lendario"?600:rarity==="comum"?2500:rarity==="raro"?4000:8000;
    offers.push({kind:"card",idx:idx,qty:qty,
      currency:rarity==="lendario"?"gems":"coins",price:price,sold:false});
  }
  /* Herói na loja segue a raridade: raro aparece por gemas, épico é
     oferta rara e cara, e lendário NÃO é vendido diretamente.
     2.14 (Jefferson): cópia de herói e item/equipamento de herói
     NÃO são vendidos na loja — cópias vêm de baús, passe, trilha
     de troféus e arena; equipamento, de baús, missões, passe,
     trilha e carreira. Sem herói bloqueado, sem oferta de herói. */
  var lockedRare=HEROES.filter(function(h){return h.rarity==="raro"&&!META.heroes[h.id].unlocked;});
  var lockedEpic=HEROES.filter(function(h){return h.rarity==="epico"&&!META.heroes[h.id].unlocked;});
  var heroRoll=Math.random();
  if(lockedEpic.length&&heroRoll<0.18){
    var he=pick(lockedEpic);
    offers.push({kind:"hero",hero:he,qty:1,currency:"gems",price:450,sold:false});
  }else if(lockedRare.length){
    var hr=pick(lockedRare);
    offers.push({kind:"hero",hero:hr,qty:1,currency:"gems",price:120,sold:false});
  }
  offers.push({kind:"coins",qty:10000,currency:"gems",price:20,sold:false});
  /* Sem gemas por moedas: 💎 é prêmio de arena/missão/passe.
     Núcleo aleatório na loja é caro (💎 50); o baú de escolha,
     em que você escolhe o elemento, custa 💎 80. */
  offers.push({kind:"core",qty:1,currency:"gems",price:50,sold:false});
  offers.push({kind:"coreChoice",qty:1,currency:"gems",price:80,sold:false});
  META.shop=offers;
  META.shopSoldKeys=[];
}
/* 2.12: vitrine reorganizada a pedido de Jefferson ("Loja está
   ruim a visualização") — ofertas agrupadas por tipo, cartão com
   imagem em área fixa, nome, quantidade em selo e botão de
   preço. 2.14: texto enxugado ao mínimo a pedido dele — sem
   raridade escrita (a cor do cartão já indica), sem "cópias",
   sem "serve para subir nível" nem descrição redundante; só
   quando é herói o selo avisa "Herói". Cópia e item de herói
   saíram da loja. Preços das ofertas restantes não mudam. */
var SHOP_GROUPS=[
  {id:"cards", label:"🎴 Cartas", kinds:["card"]},
  {id:"hero", label:"⭐ Herói", kinds:["hero"]},
  {id:"resources", label:"🪙 Moedas e núcleos", kinds:["coins","gems","core","coreChoice"]}
];
function renderShop(){
  if(ensureDailyShop()&&window.SaveManager)SaveManager.persistLocal();
  applyShopSoldKeys();
  var note=$("shopDailyNote");
  if(note)note.textContent="Ofertas de hoje — fixas até a meia-noite"+
    (META.shopRefreshes>0?" · atualizadas "+META.shopRefreshes+"×":"");
  var refreshBtn=$("refreshShopBtn");
  if(refreshBtn&&!shopRefreshBusy)
    refreshBtn.textContent="🔄 Atualizar ofertas · 💎 "+SHOP_REFRESH_COST;
  var grid=$("shopGrid"); grid.innerHTML="";
  SHOP_GROUPS.forEach(function(group){
    var offers=META.shop.filter(function(off){
      return group.kinds.indexOf(off.kind)>=0;
    });
    if(!offers.length)return;
    var head=document.createElement("h2");
    head.className="shop-group-head";
    head.textContent=group.label;
    grid.appendChild(head);
    offers.forEach(function(off){grid.appendChild(shopCard(off));});
  });
}
function shopCard(off){
    var afford=off.currency==="coins"?META.coins>=off.price:META.gems>=off.price;
    var card=document.createElement("div");
    var rarity="comum", title="", qty="", artHTML="";
    if(off.kind==="card"){
      var sp=SPECIES[off.idx]; rarity=sp.rarity; title=sp.names[0];
      qty="×"+formatNumber(off.qty);
      artHTML='<img src="'+imgSrc(sp.dex[0],sp.masterOnly?"6-legendary":null)+'" alt="'+sp.names[0]+'">';
    }else if(off.kind==="hero"){
      /* Só quando é herói o cartão avisa: selo "Herói". */
      rarity=off.hero.rarity; title=off.hero.name; qty="Herói";
      artHTML='<img src="'+imgSrc(off.hero.dex)+'" alt="'+off.hero.name+'">';
    }else if(off.kind==="core"){
      rarity="epico"; title="Núcleo de elemento"; qty="×"+formatNumber(off.qty||1);
      artHTML='<span class="shop-core-row">'+
        ["fire","electric","poison"].map(function(el){
          return coreIconHTML(el,"core-md");
        }).join("")+'</span>';
    }else if(off.kind==="coreChoice"){
      rarity="epico"; title="Baú de escolha de núcleo"; qty="×"+formatNumber(off.qty||1);
      artHTML=coreChoiceIconHTML("core-lg");
    }else if(off.kind==="coins"){
      rarity="raro"; title="Moedas"; qty=formatNumber(off.qty);
      artHTML='<span class="shop-emoji">🪙</span>';
    }else{
      rarity="raro"; title="Gemas"; qty=formatNumber(off.qty);
      artHTML='<span class="shop-emoji">💎</span>';
    }
    card.className="card shop-card r-"+rarity+(off.sold?" sold":"");
    card.innerHTML=(off.sold?'<span class="sold-tag">VENDIDO</span>':"")+
      '<div class="shop-art">'+artHTML+
        (qty?'<span class="shop-qty">'+qty+'</span>':"")+'</div>'+
      '<h3>'+title+'</h3>';
    var btn=document.createElement("button");
    btn.className="btn small shop-buy"; btn.disabled=off.sold||!afford;
    btn.textContent=off.sold?"Comprado ✓":("Comprar · "+(off.currency==="coins"?"🪙 ":"💎 ")+formatNumber(off.price));
    btn.addEventListener("click",function(){buyOffer(off);});
    card.appendChild(btn);
    return card;
}
function buyOffer(off){
  if(off.sold)return;
  if(off.kind==="card"&&!cardNeedsCopies(off.idx)){
    markShopOfferSold(off);
    toast("⭐ "+SPECIES[off.idx].names[0]+" já tem cópias para o nível máximo — oferta retirada, nada cobrado.");
    renderMeta(); return;
  }
  if(off.currency==="coins"){if(META.coins<off.price)return;META.coins-=off.price;if(window.trackCareer)trackCareer("coinsSpent",off.price);}
  else{if(META.gems<off.price)return;META.gems-=off.price;}
  markShopOfferSold(off);
  if(off.kind==="card"){
    /* Comprar lendária repetida também é 1 cópia só. */
    var qty=Math.min(isLegendaryCard(off.idx)?1:off.qty,
      Math.max(1,copiesNeededToMax(off.idx)));
    var st=META.cards[off.idx], isNew=!st.unlocked;
    st.unlocked=true; st.copies+=qty;
    applyLegendaryStartLevel(off.idx,st);
    if(window.trackCareer)trackCareer("cardsObtained",qty);
    toast(isNew?("🎉 "+SPECIES[off.idx].names[0]+" desbloqueado"+
      (isLegendaryCard(off.idx)?" já no Nv. "+LEGENDARY_START_LEVEL:"")+"!")
      :("+"+formatNumber(qty)+(qty===1?" cópia":" cópias")+" de "+SPECIES[off.idx].names[0]+"!"));
  }else if(off.kind==="hero"){
    META.heroes[off.hero.id].unlocked=true; setDeckHero(off.hero.id);
    toast("🎉 "+off.hero.name+" desbloqueado no Deck "+(META.activeDeck+1)+"!");
  }else if(off.kind==="herocopies"){
    META.heroes[off.hero.id].copies+=off.qty;
    toast("+"+formatNumber(off.qty)+" cópias do herói "+off.hero.name+"!");
  }else if(off.kind==="equipment"){
    var granted=grantEquipment(off.item);
    toast("🎒 "+equipmentLabel(granted)+" no inventário!");
  }else if(off.kind==="core"){
    var gotCore=grantRandomCores(off.qty);
    toast("🔮 "+coresGotText(gotCore)+"!");
  }else if(off.kind==="coreChoice"){
    grantCoreChoiceChests(off.qty);
    toast("🎁 Baú de escolha de núcleo guardado — abra na setinha verde!");
  }
  else if(off.kind==="coins"){META.coins+=off.qty;toast("+"+formatNumber(off.qty)+" moedas 🪙");}
  else{META.gems+=off.qty;toast("+"+off.qty+" gemas 💎");}
  sfx("coin");
  /* Grava na hora: comprado não reaparece ao reabrir/trocar
     de aba/sincronizar (2.42). */
  if(window.SaveManager)SaveManager.persistLocal();
  renderMeta();
}
var shopRefreshBusy=false;
function refreshShopPaid(){
  if(shopRefreshBusy)return false;
  ensureDailyShop();
  if(META.gems<SHOP_REFRESH_COST){
    toast("Atualizar as ofertas custa 💎 "+SHOP_REFRESH_COST);
    return false;
  }
  shopRefreshBusy=true;
  var btn=$("refreshShopBtn");
  if(btn)btn.disabled=true;
  var ok=false;
  try{
    ok=window.confirm("Atualizar as ofertas de hoje por 💎 "+
      SHOP_REFRESH_COST+" cristais?\n\nAs ofertas atuais serão "+
      "trocadas por novas. Sem confirmar, nada é gasto.");
  }catch(e){ok=false;}
  if(!ok){
    shopRefreshBusy=false;
    if(btn)btn.disabled=false;
    return false;
  }
  META.gems-=SHOP_REFRESH_COST;
  genShop();
  META.shopDay=shopDayKeySP();
  META.shopRefreshes=(META.shopRefreshes|0)+1;
  shopRefreshBusy=false;
  if(btn)btn.disabled=false;
  sfx("coin");
  if(window.SaveManager)SaveManager.persistLocal();
  renderMeta();
  toast("🔄 Novas ofertas na loja!");
  return true;
}
$("refreshShopBtn").addEventListener("click",refreshShopPaid);
ensureDailyShop();
/* 2.42: rodinha do mouse na Loja/Baús (PC). As grades internas
   tinham overflow próprio e capturavam a rodinha sem rolar
   (overscroll contido), então só arrastar a barra funcionava.
   Agora quem rola é só .shop-scroll (CSS) e este ouvinte
   garante o giro sobre qualquer cartão, sem mexer no toque. */
(function(){
  var scroller=document.querySelector(".shop-scroll");
  if(!scroller||scroller._wheelBound)return;
  scroller._wheelBound=true;
  scroller.addEventListener("wheel",function(ev){
    if(!ev.deltaY)return;
    var unit=ev.deltaMode===1?16:ev.deltaMode===2?scroller.clientHeight:1;
    scroller.scrollTop+=ev.deltaY*unit;
    ev.preventDefault();
  },{passive:false});
})();
