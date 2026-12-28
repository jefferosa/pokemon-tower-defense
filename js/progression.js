/* Progressão: equipamentos do herói, missões,
   Passe de Batalha mensal e recompensas raras (gemas/núcleos).
   Tudo fica no save existente (game_saves) — nenhum SQL novo.
   Gemas são os "cristais" do jogo: moeda única, prêmio de subir de
   arena, missões e passe; não caem mais com facilidade. */

/* ================= EQUIPAMENTOS DO HERÓI =================
   3 slots (arma, armadura/capa, acessório/amuleto), 4 raridades.
   Bônus reais: dano da habilidade, recarga, crítico da habilidade,
   dano/velocidade do time e mana inicial. Vêm de baús, missões e
   passe — não de compra infinita. */
var EQUIP_SLOTS={
  weapon:{label:"Arma",icon:"🗡️"},
  armor:{label:"Armadura / Capa",icon:"🛡️"},
  accessory:{label:"Acessório / Amuleto",icon:"🔮"}
};
var EQUIP_RARITIES={
  comum:{label:"Comum",mul:1},
  raro:{label:"Raro",mul:1.8},
  epico:{label:"Épico",mul:3},
  lendario:{label:"Lendário",mul:4.6}
};
var EQUIP_NAMES={
  weapon:["Espada do Treinador","Arco da Floresta","Cajado Elemental","Lança do Amanhecer","Varinha do Cristal"],
  armor:["Capa do Cristal","Armadura de Kanto","Manto do Guardião","Escudo da Arena","Capa de Névoa"],
  accessory:["Amuleto da Sorte","Pingente do Trovão","Anel do Alinhamento","Orbe do Herói","Medalhão da Liga"]
};
var EQUIP_ICONS={
  weapon:["⚔️","🏹","🪄","🔱","✨"],
  armor:["🧥","🛡️","🥋","🪖","🌫️"],
  accessory:["🍀","⚡","💍","🔮","🏅"]
};
function emptyEquipment(){return {items:[],equipped:{},nextUid:1};}
function ensureEquipment(){
  if(!META.equipment||typeof META.equipment!=="object")META.equipment=emptyEquipment();
  var eq=META.equipment;
  if(!Array.isArray(eq.items))eq.items=[];
  if(!eq.equipped||typeof eq.equipped!=="object")eq.equipped={};
  eq.items=eq.items.filter(function(it){
    return it&&it.uid&&EQUIP_SLOTS[it.slot]&&EQUIP_RARITIES[it.rarity]&&it.bonuses;
  });
  eq.nextUid=Math.max(1,eq.nextUid|0||1);
  eq.items.forEach(function(it){eq.nextUid=Math.max(eq.nextUid,(it.uid|0)+1);});
  HEROES.forEach(function(h){
    var load=eq.equipped[h.id]||{};
    Object.keys(EQUIP_SLOTS).forEach(function(slot){
      var uid=load[slot];
      var ok=uid&&eq.items.some(function(it){return it.uid===uid&&it.slot===slot;});
      if(!ok)delete load[slot];
    });
    eq.equipped[h.id]=load;
  });
  return eq;
}
function equipmentByUid(uid){
  ensureEquipment();
  return META.equipment.items.filter(function(it){return it.uid===uid;})[0]||null;
}
function rollEquipmentRarity(boost){
  var r=Math.random(), b=boost||0;
  if(r<0.02+b*0.03)return "lendario";
  if(r<0.14+b*0.12)return "epico";
  if(r<0.48+b*0.10)return "raro";
  return "comum";
}
function makeEquipment(slot,rarity,seedHint){
  slot=EQUIP_SLOTS[slot]?slot:pick(Object.keys(EQUIP_SLOTS));
  rarity=EQUIP_RARITIES[rarity]?rarity:rollEquipmentRarity(0);
  var mul=EQUIP_RARITIES[rarity].mul;
  var names=EQUIP_NAMES[slot], icons=EQUIP_ICONS[slot];
  var idx=Math.abs((seedHint||0)+Math.floor(Math.random()*names.length))%names.length;
  var bonuses={abilityDmg:0,cd:0,crit:0,teamDmg:0,teamRate:0,startMana:0};
  if(slot==="weapon"){
    bonuses.abilityDmg=+(0.07*mul).toFixed(3);
    bonuses.crit=+(0.03*mul).toFixed(3);
  }else if(slot==="armor"){
    bonuses.cd=+(0.04*mul).toFixed(3);
    bonuses.teamDmg=+(0.025*mul).toFixed(3);
    bonuses.startMana=Math.round(4*mul);
  }else{
    bonuses.crit=+(0.025*mul).toFixed(3);
    bonuses.teamRate=+(0.02*mul).toFixed(3);
    bonuses.cd=+(0.02*mul).toFixed(3);
  }
  return {slot:slot,rarity:rarity,name:names[idx],icon:icons[idx],bonuses:bonuses};
}
function grantEquipment(item){
  ensureEquipment();
  var it=item||makeEquipment();
  it.uid=META.equipment.nextUid++;
  META.equipment.items.push(it);
  return it;
}
function equippedItem(heroId,slot){
  ensureEquipment();
  var load=META.equipment.equipped[heroId]||{};
  return load[slot]?equipmentByUid(load[slot]):null;
}
function equipItem(heroId,uid){
  ensureEquipment();
  var it=equipmentByUid(uid);
  if(!it)return false;
  /* Um item só fica equipado num herói por vez. */
  HEROES.forEach(function(h){
    var load=META.equipment.equipped[h.id]||{};
    if(load[it.slot]===uid)delete load[it.slot];
    META.equipment.equipped[h.id]=load;
  });
  META.equipment.equipped[heroId][it.slot]=uid;
  return true;
}
function unequipItem(heroId,slot){
  ensureEquipment();
  if(META.equipment.equipped[heroId])delete META.equipment.equipped[heroId][slot];
}
function heroEquipmentBonuses(heroId){
  ensureEquipment();
  var out={abilityDmg:0,cd:0,crit:0,teamDmg:0,teamRate:0,startMana:0,items:[]};
  Object.keys(EQUIP_SLOTS).forEach(function(slot){
    var it=equippedItem(heroId,slot);
    if(!it)return;
    out.items.push(it);
    Object.keys(out).forEach(function(k){
      if(k!=="items"&&it.bonuses[k])out[k]+=it.bonuses[k];
    });
  });
  out.cd=Math.min(0.35,out.cd);
  out.crit=Math.min(0.45,out.crit);
  out.teamDmg=Math.min(0.25,out.teamDmg);
  out.teamRate=Math.min(0.18,out.teamRate);
  return out;
}
function equipmentBonusText(it){
  if(!it)return "Slot vazio";
  var b=it.bonuses, parts=[];
  if(b.abilityDmg)parts.push("+"+Math.round(b.abilityDmg*100)+"% dano da habilidade");
  if(b.cd)parts.push("−"+Math.round(b.cd*100)+"% recarga");
  if(b.crit)parts.push("+"+Math.round(b.crit*100)+"% crítico da habilidade");
  if(b.teamDmg)parts.push("+"+Math.round(b.teamDmg*100)+"% dano do time");
  if(b.teamRate)parts.push("+"+Math.round(b.teamRate*100)+"% velocidade do time");
  if(b.startMana)parts.push("+"+b.startMana+" mana inicial");
  return parts.join(" · ");
}
function equipmentLabel(it){
  return it?it.icon+" "+it.name+" ("+EQUIP_RARITIES[it.rarity].label+")":"—";
}

/* ================= RECOMPENSAS GENÉRICAS =================
   kind: coins|gems|core|coreChoice|card|heroCopies|equipment|chest
   Retorna texto curto do que foi entregue. */
function rewardText(rw){
  if(!rw)return "";
  switch(rw.kind){
    case "coins":return "🪙 "+formatNumber(rw.qty)+" moedas";
    case "gems":return "💎 "+rw.qty+" gemas";
    case "core":return "🔮 "+rw.qty+" Núcleo"+(rw.qty>1?"s":"")+" de elemento aleatório";
    case "coreChoice":return "🎁 "+rw.qty+" Baú"+(rw.qty>1?"s":"")+" de escolha de núcleo";
    case "shards":return "🎁 "+rw.qty+" Baú"+(rw.qty>1?"s":"")+" de escolha de núcleo";
    case "card":return "🎴 "+formatNumber(rw.qty)+" cópias ("+RARITY_LABEL[rw.rarity||"comum"]+")";
    case "cardSpecific":return "👑 "+SPECIES[rw.idx].names[0]+" ×"+rw.qty+" (carta lendária — já vem no Nv. "+LEGENDARY_START_LEVEL+"!)";
    case "heroCopies":return (rw.rarity?heroRarity({rarity:rw.rarity}).icon+" ":"⭐ ")+rw.qty+" cópias de herói"+(rw.rarity?" "+RARITY_LABEL[rw.rarity].toLowerCase():"");
    case "equipment":return "🎒 Equipamento "+EQUIP_RARITIES[rw.rarity||"comum"].label+
      (rw.slot?" · "+EQUIP_SLOTS[rw.slot].label:"");
    case "chest":return "🧰 "+(rw.name||"Baú");
    case "legendaryChest":return "👑 Baú de carta lendária (Arena "+rw.arenaN+")";
    default:return rw.label||"Recompensa";
  }
}
function grantReward(rw){
  if(!rw)return "";
  if(rw.kind==="coins"){META.coins+=rw.qty;return rewardText(rw);}
  if(rw.kind==="gems"){META.gems+=rw.qty;return rewardText(rw);}
  if(rw.kind==="core"){
    var got=grantRandomCores(rw.qty);
    return "🔮 "+coresGotText(got);
  }
  if(rw.kind==="coreChoice"||rw.kind==="shards"){
    grantCoreChoiceChests(rw.qty);
    return rewardText(rw)+" — abra na setinha verde dos recursos";
  }
  if(rw.kind==="legendaryChest"){
    /* Baú lendário da trilha (Arena 7+): uma lendária aleatória
       entre as liberadas NAQUELA arena, incluindo o Charizard
       Lendário na Arena 10+. Repetida vira cópias; nova entra Nv. 7. */
    var pool=SPECIES.map(function(sp,idx){return idx;}).filter(function(idx){
      return !SPECIES[idx].removed&&SPECIES[idx].rarity==="lendario"&&speciesArena(idx)<=rw.arenaN&&
        cardNeedsCopies(idx);
    });
    if(!pool.length){
      grantCoreChoiceChests(1);
      return "👑 Baú lendário da Arena "+rw.arenaN+
        ": suas lendárias já têm cópias para o máximo — virou 1 baú de escolha de núcleo (abra na setinha verde)";
    }
    var rewards3=[];grantCard(pick(pool),1,rewards3);
    return "👑 Baú lendário da Arena "+rw.arenaN+": "+SPECIES[rewards3[0].idx].names[0]+
      (rewards3[0].isNew?" (NOVO! Carta lendária desbloqueada já no Nv. "+LEGENDARY_START_LEVEL+"!)"
        :" ×1 cópia");
  }
  if(rw.kind==="cardSpecific"){
    if(!cardNeedsCopies(rw.idx)){
      grantCoreChoiceChests(1);
      return "👑 "+SPECIES[rw.idx].names[0]+
        " já tem cópias para o máximo — virou 1 baú de escolha de núcleo (abra na setinha verde)";
    }
    var rewards2=[];grantCard(rw.idx,rw.qty||1,rewards2);
    return "👑 "+SPECIES[rw.idx].names[0]+" ×"+rewards2[0].qty+
      (rewards2[0].isNew?" (NOVO! Carta lendária desbloqueada já no Nv. "+LEGENDARY_START_LEVEL+"!)":"");
  }
  if(rw.kind==="card"){
    var pool=poolForRarity(rw.rarity||"comum",rw.source);
    if(rw.idx==null&&!pool.length){
      META.coins+=2000;
      return "🪙 Suas cartas já têm cópias para o máximo — prêmio convertido em 2.000 moedas";
    }
    if(rw.idx!=null&&!cardNeedsCopies(rw.idx)){
      if(!pool.length){META.coins+=2000;
        return "🪙 Suas cartas já têm cópias para o máximo — prêmio convertido em 2.000 moedas";}
      rw={kind:"card",rarity:rw.rarity,qty:rw.qty,source:rw.source};
    }
    var rewards=[];grantCard(rw.idx!=null?rw.idx:pick(pool),rw.qty,rewards);
    return "🎴 "+SPECIES[rewards[0].idx].names[0]+" ×"+formatNumber(rewards[0].qty)+
      (rewards[0].isNew?(rewards[0].rarity==="lendario"
        ?" (NOVO! Já vem no Nv. "+LEGENDARY_START_LEVEL+"!)":" (NOVO!)"):"");
  }
  if(rw.kind==="heroCopies"){
    var pool=rw.heroId?[heroById(rw.heroId)]
      :HEROES.filter(function(x){return !rw.rarity||x.rarity===rw.rarity;});
    if(!pool.length)pool=HEROES.slice();
    var lockedPool=pool.filter(function(x){return !META.heroes[x.id].unlocked;});
    var h=lockedPool.length?pick(lockedPool):pick(pool);
    var st=META.heroes[h.id];
    if(!st.unlocked){st.unlocked=true;return heroRarity(h).icon+" "+heroRarityText(h)+" "+h.name+" desbloqueado!";}
    st.copies+=rw.qty;return heroRarity(h).icon+" "+h.name+" ×"+rw.qty+" cópias";
  }
  if(rw.kind==="equipment"){
    var it=grantEquipment(makeEquipment(rw.slot,rw.rarity,rw.seedHint));
    return "🎒 "+equipmentLabel(it)+" — "+equipmentBonusText(it);
  }
  if(rw.kind==="chest"){
    /* Baú do passe/missão: entrega o conteúdo sem cobrar preço. */
    var parts=[];
    var slots=rw.chestId==="mestre"?5:rw.chestId==="grande"?5:3;
    var copyQty=rw.chestId==="mestre"?{comum:12,raro:6,epico:2,lendario:1}
      :rw.chestId==="grande"?{comum:30,raro:12,epico:3,lendario:1}
      :{comum:20,raro:8,epico:2,lendario:1};
    var legendaryHit=rw.chestId==="mestre"&&currentArena().n>=2&&Math.random()<0.30;
    var seen={};
    for(var i=0;i<slots;i++){
      if(legendaryHit&&i===slots-1){
        var legIdx=pickSpecialLegendary("mestre");
        if(legIdx==null){
          grantCoreChoiceChests(1);
          parts.push("🎁 1 baú de escolha de núcleo (lendárias já têm cópias para o máximo)");
          continue;
        }
        seen[legIdx]=(seen[legIdx]||0)+1;
        parts.push(grantReward({kind:"card",rarity:"lendario",idx:legIdx,
          source:"mestre",qty:1}));
        continue;
      }
      var rarity=rollRarity({lendarioW:rw.chestId==="mestre"?0:0.003,
        epicoW:rw.chestId==="mestre"?0.32:0.14,raroW:0.38});
      var pool=poolForRarity(rarity,rw.chestId==="mestre"?"mestre":null);
      if(!pool.length){
        META.coins+=2000;
        parts.push("🪙 2.000 moedas (cartas já têm cópias para o máximo)");
        continue;
      }
      var candidates=pool.filter(function(x){return (seen[x]||0)<2;});
      if(!candidates.length){
        var downs=rarity==="epico"||rarity==="lendario"?["raro","comum"]:["comum"];
        for(var d=0;d<downs.length&&!candidates.length;d++)
          candidates=poolForRarity(downs[d],
            rw.chestId==="mestre"?"mestre":null)
            .filter(function(x){return (seen[x]||0)<2;});
      }
      var idx=pick(candidates.length?candidates:pool);
      seen[idx]=(seen[idx]||0)+1;
      var realRarity=SPECIES[idx].rarity;
      parts.push(grantReward({kind:"card",rarity:realRarity,idx:idx,
        source:rw.chestId==="mestre"?"mestre":null,
        qty:copyQty[realRarity]||1}));
    }
    if(Math.random()<(rw.chestId==="mestre"?0.35:rw.chestId==="grande"?0.4:0.15))
      parts.push(grantReward({kind:"equipment",rarity:rollEquipmentRarity(rw.chestId==="mestre"?1:0.4)}));
    parts.push(grantReward({kind:"coins",qty:rw.chestId==="mestre"?1500:rw.chestId==="grande"?2500:1000}));
    return "🧰 "+(rw.name||"Baú")+": "+parts.join(" · ");
  }
  return rewardText(rw);
}
function grantRewards(list){
  return (list||[]).map(grantReward).filter(Boolean);
}

/* ===== PRÊMIOS VISUAIS + MODAL DE INFORMAÇÕES =====
   Usado pelo Passe, pela Trilha de Troféus e pela Carreira:
   tocar num prêmio abre o modal com o que é, requisito, estado
   e botão de resgate quando liberado. */
function rewardIcon(rw){
  if(!rw)return "🎁";
  switch(rw.kind){
    case "coins":return "🪙";
    case "gems":return "💎";
    case "core":return "🔮";
    case "coreChoice":return "🎁";
    case "shards":return "🎁";
    case "legendaryChest":return "👑";
    case "cardSpecific":return "👑";
    case "equipment":return "🎒";
    case "chest":return rw.chestId==="mestre"?"👑":rw.chestId==="grande"?"🎁":"🧰";
    case "heroCopies":return rw.rarity?heroRarity({rarity:rw.rarity}).icon:"⭐";
    case "card":return rw.rarity==="lendario"?"👑":rw.rarity==="epico"?"🔮":
      rw.rarity==="raro"?"💠":"🎴";
    default:return "🎁";
  }
}
function rewardRarityClass(rw){
  if(!rw)return "comum";
  if(rw.kind==="legendaryChest"||rw.kind==="cardSpecific")return "lendario";
  if(rw.kind==="chest")return rw.chestId==="mestre"?"lendario":
    rw.chestId==="grande"?"epico":"raro";
  if(rw.kind==="gems")return "raro";
  if(rw.kind==="core"||rw.kind==="coreChoice"||rw.kind==="shards")return "epico";
  return rw.rarity||"comum";
}
function rewardDescription(rw){
  if(!rw)return "";
  switch(rw.kind){
    case "coins":return "Moedas para abrir baús, comprar na loja e atualizar cartas e heróis.";
    case "gems":return "Cristais/gemas para baús especiais, heróis e ofertas raras da loja.";
    case "core":return "Núcleo de elemento aleatório: liberam as fileiras de talentos das cartas lendárias e épicas nos níveis 9, 11, 13 e 15 — cada carta usa o núcleo do elemento dela.";
    case "coreChoice":return "Baú de escolha de núcleo: fica guardado e, ao abrir (na setinha verde dos recursos), você escolhe o elemento do núcleo.";
    case "shards":return "Baú de escolha de núcleo: ao abrir, você escolhe o elemento do núcleo.";
    case "card":return "Cópias de uma carta "+RARITY_LABEL[rw.rarity||"comum"].toLowerCase()+
      " liberada na sua arena, para subir o nível de coleção dela.";
    case "cardSpecific":return SPECIES[rw.idx].names[0]+", carta lendária que já vem no nível de coleção "+
      LEGENDARY_START_LEVEL+" ao ser adquirida.";
    case "heroCopies":return "Cópias de herói"+(rw.rarity?" "+RARITY_LABEL[rw.rarity].toLowerCase():"")+
      " para desbloquear ou subir o nível do herói.";
    case "equipment":return "Equipamento "+EQUIP_RARITIES[rw.rarity||"comum"].label+
      " do herói"+(rw.slot?" ("+EQUIP_SLOTS[rw.slot].label+")":"")+
      ", com bônus reais na habilidade e no time. Equipe no detalhe do herói.";
    case "chest":return (rw.name||"Baú")+" aberto na hora do resgate, com cartas"+
      (rw.chestId==="poke"?" e chance de equipamento.":" , equipamento provável e chances melhores de raridade.");
    case "legendaryChest":return "Uma carta lendária aleatória entre as liberadas na Arena "+
      rw.arenaN+". Se já tiver a carta, vira cópia; carta nova já vem no nível "+
      LEGENDARY_START_LEVEL+".";
    default:return "Prêmio da sua progressão.";
  }
}
function rewardIsBig(rw){
  return !!rw&&(["legendaryChest","cardSpecific","equipment","core","coreChoice","shards"].indexOf(rw.kind)>=0||
    (rw.kind==="chest"&&rw.chestId!=="poke")||
    (rw.kind==="heroCopies"&&(rw.rarity==="epico"||rw.rarity==="lendario"))||
    (rw.kind==="gems"&&rw.qty>=15));
}
var rewardModalClaim=null;
function openRewardModal(opts){
  var overlay=$("rewardOverlay"), body=$("rewardModalBody");
  if(!overlay||!body)return;
  rewardModalClaim=opts.onClaim||null;
  var rewards=opts.rewards||[];
  body.innerHTML='<h2>'+opts.title+'</h2>'+
    '<div class="reward-modal-list">'+rewards.map(function(rw){
      return '<div class="reward-modal-item r-'+rewardRarityClass(rw)+
        (rewardIsBig(rw)?" big":"")+'">'+
        '<span class="reward-modal-icon">'+rewardIcon(rw)+'</span><div>'+
        '<b>'+rewardText(rw)+'</b><p>'+rewardDescription(rw)+'</p></div></div>';
    }).join("")+'</div>'+
    (opts.requirement?'<p class="reward-modal-req">🎯 '+opts.requirement+'</p>':"")+
    (opts.state?'<p class="reward-modal-state" id="rewardModalState">'+opts.state+'</p>':"")+
    '<p class="reward-modal-result hidden" id="rewardModalResult"></p>'+
    '<div class="reward-modal-actions">'+
    (opts.claimLabel&&opts.onClaim
      ?'<button type="button" class="btn green" id="rewardModalClaimBtn">'+opts.claimLabel+'</button>'
      :"")+
    '<button type="button" class="btn secondary" id="rewardModalCloseBtn">Fechar</button></div>';
  overlay.classList.add("show");
  var close=function(){overlay.classList.remove("show");rewardModalClaim=null;};
  $("closeRewardBtn").onclick=close;
  $("rewardModalCloseBtn").onclick=close;
  overlay.onclick=function(ev){if(ev.target===overlay)close();};
  var claimBtn=$("rewardModalClaimBtn");
  if(claimBtn)claimBtn.addEventListener("click",function(){
    if(!rewardModalClaim)return;
    var result=rewardModalClaim();
    if(result==null)return;
    rewardModalClaim=null;
    claimBtn.disabled=true;claimBtn.textContent="✓ Resgatado";
    var stateEl=$("rewardModalState");
    if(stateEl)stateEl.textContent="✓ Prêmio resgatado!";
    var resultEl=$("rewardModalResult");
    if(resultEl){resultEl.textContent="🎁 "+result;resultEl.classList.remove("hidden");}
    sfx("chest");
    renderMeta();SaveManager.persistLocal();
  });
}

/* ================= DATAS / PERÍODOS ================= */
function pad2(n){return (n<10?"0":"")+n;}
function localDateKey(d){
  d=d||new Date();
  return d.getFullYear()+"-"+pad2(d.getMonth()+1)+"-"+pad2(d.getDate());
}
function localMonthKey(d){
  d=d||new Date();
  return d.getFullYear()+"-"+pad2(d.getMonth()+1);
}
function weekKey(d){
  d=d?new Date(d.getFullYear(),d.getMonth(),d.getDate()):new Date();
  var day=(d.getDay()+6)%7; /* segunda = 0 */
  d.setDate(d.getDate()-day);
  return localDateKey(d);
}
function seedFromString(str){
  var h=2166136261;
  for(var i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}
  return h>>>0;
}
function seededRng(seed){
  var s=seed>>>0||1;
  return function(){
    s=Math.imul(s^s>>>15,2246822519);
    s^=s>>>13;s=Math.imul(s,3266489917);s^=s>>>16;
    return (s>>>0)/4294967296;
  };
}

/* ================= MISSÕES ================= */
var MISSION_POOL=[
  {id:"play3",event:"battlePlayed",target:3,icon:"⚔️",label:"Jogue 3 batalhas",xp:30,reward:{kind:"coins",qty:1000}},
  {id:"win2",event:"battleWon",target:2,icon:"🏆",label:"Vença 2 batalhas",xp:40,reward:{kind:"coins",qty:1500}},
  {id:"pvp1",event:"pvpPlayed",target:1,icon:"🥊",label:"Jogue 1 PvP ranqueado",xp:35,reward:{kind:"gems",qty:3}},
  {id:"pvpwin1",event:"pvpWon",target:1,icon:"👑",label:"Vença 1 PvP ranqueado",xp:50,reward:{kind:"gems",qty:5}},
  {id:"campaign1",event:"campaignWon",target:1,icon:"🗺️",label:"Vença 1 fase da campanha",xp:30,reward:{kind:"card",rarity:"raro",qty:120}},
  {id:"summon25",event:"summon",target:25,icon:"🎴",label:"Invoque 25 Pokémon",xp:25,reward:{kind:"coins",qty:800}},
  {id:"merge8",event:"merge",target:8,icon:"🔀",label:"Funda 8 vezes (arrastando)",xp:35,reward:{kind:"card",rarity:"comum",qty:300}},
  {id:"hero3",event:"heroAbility",target:3,icon:"⭐",label:"Ative a habilidade do herói 3 vezes",xp:30,reward:{kind:"coins",qty:900}},
  {id:"waves15",event:"coopWaves",target:15,icon:"🤝",label:"Sobreviva a 15 ondas no Cooperativo",xp:40,reward:{kind:"equipment",rarity:"comum"}},
  {id:"coop1",event:"coopFloor",target:1,icon:"🏰",label:"Vença 1 andar do Cooperativo",xp:40,reward:{kind:"coins",qty:2000}},
  {id:"chest1",event:"chestOpened",target:1,icon:"🧰",label:"Abra 1 baú",xp:20,reward:{kind:"coins",qty:700}},
  {id:"upgrade2",event:"cardUpgrade",target:2,icon:"⬆️",label:"Atualize cartas/herói 2 vezes",xp:30,reward:{kind:"card",rarity:"raro",qty:100}},
  {id:"boss3",event:"bossKill",target:3,icon:"👹",label:"Derrote 3 mini-chefes/chefões",xp:45,reward:{kind:"gems",qty:4}}
];
var WEEKLY_MISSIONS=[
  {id:"w-play15",event:"battlePlayed",target:15,icon:"⚔️",label:"Jogue 15 batalhas na semana",xp:120,reward:{kind:"coins",qty:6000}},
  {id:"w-pvp5",event:"pvpWon",target:5,icon:"👑",label:"Vença 5 PvP ranqueados",xp:160,reward:{kind:"gems",qty:18}},
  {id:"w-merge40",event:"merge",target:40,icon:"🔀",label:"Funda 40 vezes na semana",xp:120,reward:{kind:"equipment",rarity:"raro"}},
  {id:"w-hero15",event:"heroAbility",target:15,icon:"⭐",label:"Ative a habilidade do herói 15 vezes",xp:110,reward:{kind:"card",rarity:"epico",qty:40}},
  {id:"w-waves60",event:"coopWaves",target:60,icon:"🤝",label:"Sobreviva a 60 ondas no Cooperativo",xp:150,reward:{kind:"core",qty:1}},
  {id:"w-coop5",event:"coopFloor",target:5,icon:"🏰",label:"Vença 5 andares do Cooperativo",xp:140,reward:{kind:"coins",qty:9000}},
  {id:"w-boss12",event:"bossKill",target:12,icon:"👹",label:"Derrote 12 mini-chefes/chefões",xp:140,reward:{kind:"gems",qty:12}}
];
function dailyMissionsFor(dateKey){
  var rng=seededRng(seedFromString("daily:"+dateKey));
  var pool=MISSION_POOL.slice(), out=[];
  while(out.length<5&&pool.length){
    out.push(pool.splice(Math.floor(rng()*pool.length),1)[0]);
  }
  return out;
}
function emptyMissionPeriod(key){return {key:key,progress:{},claimed:{}};}
function ensureMissions(now){
  if(!META.missions||typeof META.missions!=="object")META.missions={};
  var dk=localDateKey(now), wk=weekKey(now);
  if(!META.missions.daily||META.missions.daily.key!==dk)
    META.missions.daily=emptyMissionPeriod(dk);
  if(!META.missions.weekly||META.missions.weekly.key!==wk)
    META.missions.weekly=emptyMissionPeriod(wk);
  return META.missions;
}
function missionDefs(period){
  ensureMissions();
  return period==="weekly"?WEEKLY_MISSIONS:dailyMissionsFor(META.missions.daily.key);
}
function trackMission(event,amount){
  ensureMissions();ensurePass();
  if(window.trackCareer)trackCareer(event,amount);
  amount=amount===undefined?1:amount;
  if(!amount)return;
  ["daily","weekly"].forEach(function(period){
    var state=META.missions[period];
    missionDefs(period).forEach(function(m){
      if(m.event!==event)return;
      state.progress[m.id]=Math.min(m.target,(state.progress[m.id]||0)+amount);
    });
  });
}
function claimMission(period,id){
  ensureMissions();ensurePass();
  var state=META.missions[period];
  var m=missionDefs(period).filter(function(x){return x.id===id;})[0];
  if(!m||state.claimed[id])return null;
  if((state.progress[id]||0)<m.target)return null;
  state.claimed[id]=true;
  if(window.trackCareer)trackCareer("missionClaimed",1);
  var text=grantReward(m.reward);
  addPassXp(m.xp);
  return {mission:m,text:text,xp:m.xp};
}
function claimableMissions(){
  ensureMissions();
  var n=0;
  ["daily","weekly"].forEach(function(period){
    var state=META.missions[period];
    missionDefs(period).forEach(function(m){
      if(!state.claimed[m.id]&&(state.progress[m.id]||0)>=m.target)n++;
    });
  });
  return n;
}

/* ================= PASSE DE BATALHA MENSAL =================
   30 níveis, XP de missões (+ um pouco por partida). Recompensas
   mudam todo mês: geradas de forma determinística por ano-mês
   (tema, cartas, equipamentos e quantidades rotacionam). Na virada
   do mês, recompensa já liberada e não resgatada é resgatada
   automaticamente — ninguém perde o que conquistou. Sem dinheiro
   real: trilha única e grátis, jogando. */
var PASS_THEMES=[
  {name:"Liga de Kanto",icon:"👑"},{name:"Floresta Verde",icon:"🌿"},
  {name:"Marés de Cerulean",icon:"💧"},{name:"Vulcão de Cinnabar",icon:"🌋"},
  {name:"Tempestade Elétrica",icon:"⚡"},{name:"Pico Congelado",icon:"🧊"},
  {name:"Pântano Sombrio",icon:"🌑"},{name:"Céu de Dragonite",icon:"🐉"},
  {name:"Jardim de Celadon",icon:"🌸"},{name:"Torre Fantasma",icon:"👻"},
  {name:"Deserto de Pewter",icon:"🪨"},{name:"Aurora Lendária",icon:"🌌"}
];
var PASS_MAX_LEVEL=30;
function passTheme(monthKey){
  var seed=seedFromString("pass:"+monthKey);
  return PASS_THEMES[seed%PASS_THEMES.length];
}
function passMonthLabel(monthKey){
  var parts=monthKey.split("-");
  var names=["janeiro","fevereiro","março","abril","maio","junho","julho",
    "agosto","setembro","outubro","novembro","dezembro"];
  return names[(+parts[1])-1]+" de "+parts[0];
}
function passXpForLevel(level){return 80+level*5;} /* XP p/ sair do nível */
function passLevelFromXp(xp){
  var level=0, rest=xp;
  while(level<PASS_MAX_LEVEL&&rest>=passXpForLevel(level+1)){
    rest-=passXpForLevel(level+1);level++;
  }
  return {level:level,into:rest,
    need:level>=PASS_MAX_LEVEL?0:passXpForLevel(level+1)};
}
function passRewardsForMonth(monthKey){
  var rng=seededRng(seedFromString("pass-rewards:"+monthKey));
  var slots=Object.keys(EQUIP_SLOTS);
  var out=[];
  for(var level=1;level<=PASS_MAX_LEVEL;level++){
    var rw;
    if(level===30)rw=[{kind:"heroCopies",rarity:"lendario",qty:1},
      {kind:"cardSpecific",idx:legendaryCharizardIdx(),qty:1},
      {kind:"equipment",rarity:"lendario",slot:slots[Math.floor(rng()*3)],seedHint:level},
      {kind:"gems",qty:30},{kind:"coreChoice",qty:3}];
    else if(level===14)rw=[{kind:"heroCopies",rarity:"epico",qty:1},{kind:"coins",qty:10000}];
    else if(level===7)rw=[{kind:"heroCopies",rarity:"raro",qty:2},{kind:"coins",qty:5000}];
    else if(level===25)rw=[{kind:"equipment",rarity:"epico",slot:slots[Math.floor(rng()*3)],seedHint:level},
      {kind:"coreChoice",qty:2}];
    else if(level===20)rw=[{kind:"core",qty:2},{kind:"gems",qty:15}];
    else if(level===15)rw=[{kind:"gems",qty:20},{kind:"equipment",rarity:"raro",slot:slots[Math.floor(rng()*3)],seedHint:level}];
    else if(level===10)rw=[{kind:"equipment",rarity:"raro",slot:slots[Math.floor(rng()*3)],seedHint:level},
      {kind:"coins",qty:8000}];
    else if(level%5===0)rw=[{kind:"chest",chestId:level>=20?"mestre":"grande",
      name:level>=20?"Baú Mestre":"Grande Baú"}];
    else if(level%4===0)rw=[{kind:"gems",qty:4+Math.floor(rng()*5)}];
    else if(level%3===0)rw=[{kind:"card",rarity:level>=18?"epico":"raro",
      qty:level>=18?30+Math.floor(rng()*3)*10:120+Math.floor(rng()*5)*20}];
    else if(level%7===0)rw=[{kind:"heroCopies",rarity:"raro",qty:2}];
    else rw=[{kind:"coins",qty:1000+level*250+Math.floor(rng()*10)*100}];
    out.push({level:level,rewards:rw});
  }
  return out;
}
function ensurePass(now){
  if(!META.battlePass||typeof META.battlePass!=="object")
    META.battlePass={month:localMonthKey(now),xp:0,claimed:[],notice:""};
  var pass=META.battlePass, cur=localMonthKey(now);
  if(!Array.isArray(pass.claimed))pass.claimed=[];
  pass.xp=Math.max(0,pass.xp|0);
  if(pass.month!==cur){
    /* Virada de mês: resgata automaticamente o que já estava
       liberado e não foi resgatado, depois zera para o mês novo. */
    var earned=passLevelFromXp(pass.xp).level;
    var oldRewards=passRewardsForMonth(pass.month);
    var granted=[];
    oldRewards.forEach(function(entry){
      if(entry.level<=earned&&pass.claimed.indexOf(entry.level)<0)
        granted=granted.concat(grantRewards(entry.rewards));
    });
    pass.notice=granted.length
      ?"🎟️ Passe de "+passMonthLabel(pass.month)+" virou: recompensas não resgatadas foram coletadas automaticamente ("+granted.join(" · ")+")."
      :"🎟️ Novo Passe de Batalha de "+passMonthLabel(cur)+" — recompensas novas na trilha!";
    pass.month=cur;pass.xp=0;pass.claimed=[];
  }
  return pass;
}
function addPassXp(qty){
  ensurePass();
  META.battlePass.xp+=Math.max(0,qty|0);
  return passLevelFromXp(META.battlePass.xp);
}
function claimPassLevel(level){
  ensurePass();
  var pass=META.battlePass;
  if(level<1||level>PASS_MAX_LEVEL)return null;
  if(passLevelFromXp(pass.xp).level<level)return null;
  if(pass.claimed.indexOf(level)>=0)return null;
  pass.claimed.push(level);
  var entry=passRewardsForMonth(pass.month)[level-1];
  return grantRewards(entry.rewards);
}
function claimablePassLevels(){
  ensurePass();
  var earned=passLevelFromXp(META.battlePass.xp).level;
  var n=0;
  for(var l=1;l<=earned;l++)if(META.battlePass.claimed.indexOf(l)<0)n++;
  return n;
}

/* ================= PRÊMIO DE SUBIR DE ARENA =================
   Uma vez por arena alcançada (subir/descer não farma): gemas,
   baús de escolha de núcleo e equipamento, maiores nas arenas altas. */
function arenaReward(arenaN){
  if(arenaN<2)return null;
  /* Prestígio (Arena 11+): prêmio enxuto e repetível a cada +300
     troféus, sem herói/Charizard de novo e sem farmar (uma vez por
     arena, registrado em arenaRewardsClaimed). */
  if(arenaN>ARENA_BASE_MAX)return [
    {kind:"coins",qty:20000},
    {kind:"gems",qty:20},
    {kind:"core",qty:1},
    {kind:"equipment",rarity:"epico",seedHint:arenaN}
  ];
  var rw=[
    {kind:"coins",qty:arenaN*2500},
    {kind:"gems",qty:10+arenaN*5},
    {kind:"coreChoice",qty:Math.max(1,Math.floor(arenaN/2))},
    {kind:"equipment",rarity:arenaN>=9?"epico":arenaN>=6?"raro":"comum",
     seedHint:arenaN}
  ];
  /* Herói por arena: raro na 3, épico na 6 e lendário só na 10. */
  if(arenaN===3)rw.push({kind:"heroCopies",rarity:"raro",qty:1});
  if(arenaN===6)rw.push({kind:"heroCopies",rarity:"epico",qty:1});
  if(arenaN===10){
    /* Só o HERÓI lendário: carta lendária NÃO é recompensa por
       subir de arena — ela se adquire por sorte em baú ou compra
       cara na loja, a partir da arena em que libera. */
    rw.push({kind:"heroCopies",rarity:"lendario",qty:1});
  }
  return rw;
}
function ensureArenaRewards(){
  if(!Array.isArray(META.arenaRewardsClaimed)){
    /* Save bem antigo, sem registro de prêmios: as arenas que ele já
       tinha alcançado na escada anterior contam como premiadas; as
       que a nova escada libera a mais pagam normalmente abaixo. */
    var oldLadder=[0,500,1000,1600,2300,3100,4000,5000,6200,7600];
    var oldCur=1;
    oldLadder.forEach(function(min,idx){
      if(pvpTrophies()>=min)oldCur=idx+1;
    });
    META.arenaRewardsClaimed=[];
    for(var n=1;n<=oldCur;n++)META.arenaRewardsClaimed.push(n);
  }
  /* Limpa o registro sem perder nada já pago. */
  var seen={};
  META.arenaRewardsClaimed=META.arenaRewardsClaimed.filter(function(n){
    n=Math.floor(n);
    if(n<1||seen[n])return false;
    seen[n]=true;return true;
  }).map(function(n){return Math.floor(n);});
  /* Migração da escada: os troféus não mudam, mas a arena pode ter
     subido (ex.: 500 troféus agora é Arena 3). Toda arena alcançada
     e ainda não premiada paga uma única vez — inclusive prestígio.
     No ADM não paga: o snapshot guarda o save real e ele recebe ao
     restaurar. Descer e subir de novo não paga outra vez. */
  /* Só paga com a conta conectada: antes do login a reserva local
     não é reescrita, e a comparação local × conta usa os saves como
     estavam. Ao entrar, o save vencedor recebe os prêmios. */
  if(window.Account&&Account.user&&!(window.ADMIN&&ADMIN.enabled)){
    var curArena=arenaForTrophies(pvpTrophies());
    var grantedArenas=[];
    for(var a=2;a<=curArena.n;a++){
      if(!seen[a]){
        seen[a]=true;
        META.arenaRewardsClaimed.push(a);
        grantRewards(arenaReward(a));
        grantedArenas.push(a);
      }
    }
    if(grantedArenas.length){
      var first=grantedArenas[0], last=grantedArenas[grantedArenas.length-1];
      META.arenaRewardNotice="🏆 Nova escada de arenas: você está na Arena "+
        curArena.n+" · "+curArena.icon+" "+curArena.name+
        "! Prêmio"+(grantedArenas.length>1?"s":"")+" da"+
        (grantedArenas.length>1?"s Arenas "+first+"–"+last:" Arena "+first)+
        " entregue"+(grantedArenas.length>1?"s":"")+" uma vez. "+
        "Depois da Arena 10, a Liga continua a cada +300 troféus.";
    }
  }
  return META.arenaRewardsClaimed;
}
function claimArenaReward(arenaN){
  ensureArenaRewards();
  if(arenaN<2||META.arenaRewardsClaimed.indexOf(arenaN)>=0)return null;
  META.arenaRewardsClaimed.push(arenaN);
  return grantRewards(arenaReward(arenaN));
}

function ensureProgression(now){
  ensureEquipment();ensureMissions(now);ensurePass(now);ensureArenaRewards();
  if(window.ensureTrophyRoad)ensureTrophyRoad();
  if(window.ensureCareer)ensureCareer();
}

/* ================= TELAS: MISSÕES E PASSE ================= */
function missionRowHTML(period,m){
  var state=META.missions[period];
  var prog=Math.min(m.target,state.progress[m.id]||0);
  var done=prog>=m.target, claimed=!!state.claimed[m.id];
  var pct=Math.round(prog/m.target*100);
  return '<div class="mission-row'+(claimed?" claimed":done?" done":"")+'">'+
    '<span class="mission-icon">'+m.icon+'</span>'+
    '<div class="mission-main"><b>'+m.label+'</b>'+
    '<span class="mission-reward">🎁 '+rewardText(m.reward)+' · 🎟️ +'+m.xp+' XP do passe</span>'+
    '<span class="mission-track"><span class="mission-fill" style="width:'+pct+'%"></span></span>'+
    '<span class="mission-prog">'+prog+'/'+m.target+'</span></div>'+
    (claimed?'<span class="mission-state">✓ Resgatado</span>'
      :done?'<button type="button" class="btn small green mission-claim" data-claim-mission="'+period+':'+m.id+'">Resgatar</button>'
      :'<span class="mission-state">'+pct+'%</span>')+
    '</div>';
}
function renderMissions(){
  var el=$("missionsBody"); if(!el)return;
  ensureProgression();
  el.innerHTML=
    '<p class="prog-note">Missões dão <b>XP do Passe de Batalha</b> e prêmios — é daqui (e de subir de arena) que vêm <b>💎 gemas</b> e <b>🔮 núcleos de elemento</b>, que são raros. Diárias viram à meia-noite; semanais, na segunda.</p>'+
    '<h2 class="prog-head">📅 Missões diárias</h2>'+
    missionDefs("daily").map(function(m){return missionRowHTML("daily",m);}).join("")+
    '<h2 class="prog-head">🗓️ Missões semanais</h2>'+
    missionDefs("weekly").map(function(m){return missionRowHTML("weekly",m);}).join("");
  el.querySelectorAll("[data-claim-mission]").forEach(function(b){
    b.addEventListener("click",function(){
      var parts=b.getAttribute("data-claim-mission").split(":");
      var res=claimMission(parts[0],parts[1]);
      if(res){toast("🎁 "+res.text+" · 🎟️ +"+res.xp+" XP do passe");sfx("chest");}
      renderMeta();SaveManager.persistLocal();
    });
  });
}
function passTimeRemainingText(now){
  now=now||new Date();
  var next=new Date(now.getFullYear(),now.getMonth()+1,1);
  var ms=Math.max(0,next-now);
  var days=Math.floor(ms/86400000);
  var hours=Math.floor(ms%86400000/3600000);
  if(days>0)return "⏳ Termina em "+days+"d "+hours+"h";
  var mins=Math.floor(ms%3600000/60000);
  return "⏳ Termina em "+hours+"h "+mins+"min";
}
function passRewardModal(entry){
  ensurePass();
  var pass=META.battlePass;
  var info=passLevelFromXp(pass.xp);
  var unlocked=info.level>=entry.level;
  var claimed=pass.claimed.indexOf(entry.level)>=0;
  var adm=window.ADMIN&&ADMIN.enabled;
  openRewardModal({
    title:"🎟️ Passe · nível "+entry.level,
    rewards:entry.rewards,
    requirement:"Alcance o nível "+entry.level+" do Passe de "+passMonthLabel(pass.month)+
      " (XP de missões e partidas)",
    state:claimed?"✓ Já resgatado":unlocked?(adm?"Liberado — no teste, sem resgate":"Liberado — pronto para resgatar"):
      "🔒 Você está no nível "+info.level+" — faltam "+(entry.level-info.level)+" nível(is)",
    claimLabel:unlocked&&!claimed&&!adm?"Resgatar prêmio":null,
    onClaim:unlocked&&!claimed&&!adm?function(){
      var texts=claimPassLevel(entry.level);
      return texts?texts.join(" · "):null;
    }:null
  });
}
function renderPass(){
  var el=$("passBody"); if(!el)return;
  ensureProgression();
  var pass=META.battlePass, theme=passTheme(pass.month);
  var info=passLevelFromXp(pass.xp);
  var pct=info.level>=PASS_MAX_LEVEL?100:Math.round(info.into/info.need*100);
  var adm=window.ADMIN&&ADMIN.enabled;
  var hue=seedFromString("pass-hue:"+pass.month)%360;
  var rows=passRewardsForMonth(pass.month).map(function(entry){
    var unlocked=info.level>=entry.level;
    var claimed=pass.claimed.indexOf(entry.level)>=0;
    var big=entry.rewards.some(rewardIsBig)||entry.level===PASS_MAX_LEVEL;
    var main=entry.rewards[0];
    return '<div class="pass-track-row'+(entry.level%2?" left":" right")+
      (claimed?" claimed":unlocked?" done":" locked")+(big?" big":"")+
      (entry.level===info.level+1?" next":"")+'"'+
      (entry.level===Math.max(1,info.level)?' id="passCurrentLevel"':"")+'>'+
      '<button type="button" class="pass-prize r-'+rewardRarityClass(main)+'" data-pass-prize="'+entry.level+'"'+
      ' aria-label="Informações do prêmio do nível '+entry.level+' do passe">'+
      '<span class="pass-prize-icon">'+rewardIcon(main)+'</span>'+
      '<span class="pass-prize-text"><b>'+entry.rewards.map(rewardText).join(" + ")+'</b>'+
      '<span>'+(claimed?"✓ Resgatado":unlocked?"Liberado — toque para resgatar":"🔒 Nível "+entry.level)+'</span></span>'+
      (claimed?'<span class="pass-prize-check">✓</span>':unlocked?'<span class="pass-prize-check ready">!</span>':"")+
      '</button>'+
      '<span class="pass-node'+(unlocked?" unlocked":"")+(entry.level===PASS_MAX_LEVEL?" final":"")+'"><span>'+entry.level+'</span></span>'+
      '<span class="pass-track-side">'+(big?"⭐ Prêmio grande":"")+'</span></div>';
  }).join("");
  el.innerHTML=
    (pass.notice?'<p class="prog-note pass-notice">'+pass.notice+'</p>':"")+
    '<div class="pass-hero" style="--pass-hue:'+hue+'">'+
    '<span class="pass-theme-icon">'+theme.icon+'</span><div class="pass-hero-main">'+
    '<span class="pass-hero-kicker">🎟️ Passe de Batalha · grátis, jogando</span>'+
    '<h2>Passe de '+passMonthLabel(pass.month)+'</h2>'+
    '<p>Tema: <b>'+theme.name+'</b> · recompensas mudam todo mês</p>'+
    '<span class="pass-time-left">'+passTimeRemainingText()+'</span></div></div>'+
    '<div class="pass-progress"><div class="pass-progress-head"><b>Nível '+info.level+'/'+PASS_MAX_LEVEL+'</b>'+
    '<span>'+(info.level>=PASS_MAX_LEVEL?"⭐ Passe completo!":
      info.into+"/"+info.need+" XP p/ nível "+(info.level+1))+'</span></div>'+
    '<span class="mission-track"><span class="mission-fill" style="width:'+pct+'%"></span></span></div>'+
    '<p class="prog-note">A trilha desce <b>de cima pra baixo</b>: nível 1 no topo, 30 embaixo. '+
    'Toque num prêmio para ver as informações e resgatar. XP vem das <b>missões</b> (principal) e um pouco de cada partida. '+
    'Na virada do mês, o liberado não resgatado é <b>coletado automaticamente</b>.</p>'+
    '<div class="pass-track" aria-label="Trilha de prêmios do passe, do nível 1 ao 30">'+rows+'</div>';
  el.querySelectorAll("[data-pass-prize]").forEach(function(b){
    b.addEventListener("click",function(){
      var level=+b.getAttribute("data-pass-prize");
      passRewardModal(passRewardsForMonth(pass.month)[level-1]);
    });
  });
}
function scrollPassToCurrent(){
  var el=$("passBody"), cur=$("passCurrentLevel");
  if(!el||!cur)return;
  var delta=cur.getBoundingClientRect().top-el.getBoundingClientRect().top;
  el.scrollTop=Math.max(0,el.scrollTop+delta-Math.round(el.clientHeight*0.35));
}
function progressionBadges(){
  ensureProgression();
  return {missions:claimableMissions(),pass:claimablePassLevels(),
    trophies:window.claimableTrophyMilestones?claimableTrophyMilestones().length:0,
    career:window.careerClaimable?careerClaimable():0};
}
