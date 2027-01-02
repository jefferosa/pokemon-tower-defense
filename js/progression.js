/* Progressão: equipamentos do herói, missões,
   Passe de Batalha mensal e recompensas raras (gemas/núcleos).
   Tudo fica no save existente (game_saves) — nenhum SQL novo.
   Gemas são os "cristais" do jogo: moeda única, prêmio de subir de
   arena, missões e passe; não caem mais com facilidade. */

/* ================= ITENS DE HERÓI (2.15) =================
   Inventário próprio no molde pedido por Jefferson: item nasce
   normalmente comum, sobe de nível com cópias iguais + material
   de forja e, no nível máximo, sobe de raridade consumindo uma
   cópia igual. 100 materiais + ouro fabricam um item aleatório.
   Material vem de passe, trilha, carreira, missões e arenas.
   Item de herói continua fora da loja. Tudo no save existente. */
var EQUIP_SLOTS={
  weapon:{label:"Arma",icon:"🗡️"},
  armor:{label:"Armadura",icon:"🛡️"},
  accessory:{label:"Acessório",icon:"🔮"}
};
var EQUIP_RARITIES={
  comum:{label:"Comum",mul:1,maxLevel:5,next:"raro"},
  raro:{label:"Raro",mul:1.7,maxLevel:7,next:"epico"},
  epico:{label:"Épico",mul:2.6,maxLevel:9,next:"lendario"},
  lendario:{label:"Lendário",mul:3.8,maxLevel:10,next:null}
};
/* 2.16 (Jefferson): cada item tem UM bônus principal próprio —
   espada +ataque do herói, arco +velocidade de ataque do time,
   cajado +mana ao matar etc. Sem dois tipos com o mesmo bônus. */
var EQUIP_TYPES={
  sword:{slot:"weapon",name:"Espada do Treinador",icon:"⚔️",bonuses:{abilityDmg:.08}},
  bow:{slot:"weapon",name:"Arco da Floresta",icon:"🏹",bonuses:{teamRate:.035}},
  spear:{slot:"weapon",name:"Lança do Amanhecer",icon:"🔱",bonuses:{bossDmg:.10}},
  staff:{slot:"weapon",name:"Cajado Elemental",icon:"🪄",bonuses:{killMana:.12}},
  wand:{slot:"weapon",name:"Varinha do Cristal",icon:"✨",bonuses:{cd:.04}},
  warriorArmor:{slot:"armor",name:"Armadura de Kanto",icon:"🥋",bonuses:{teamDmg:.04}},
  mageRobe:{slot:"armor",name:"Manto do Mago",icon:"🧥",bonuses:{startMana:15}},
  cape:{slot:"armor",name:"Capa do Cristal",icon:"🌫️",bonuses:{summonDiscount:.04}},
  shield:{slot:"armor",name:"Escudo da Arena",icon:"🛡️",bonuses:{leakBlock:.04}},
  amulet:{slot:"accessory",name:"Amuleto da Sorte",icon:"🍀",bonuses:{teamCrit:.04}},
  ring:{slot:"accessory",name:"Anel do Alinhamento",icon:"💍",bonuses:{manaRegen:.25}},
  medal:{slot:"accessory",name:"Medalhão da Liga",icon:"🏅",bonuses:{teamCritDmg:.12}},
  orb:{slot:"accessory",name:"Orbe do Herói",icon:"🔮",bonuses:{mergeMana:3}}
};
/* 2.17: itens de mana reescalados p/ a economia sem teto —
   manto/anel/orbe valem mais em número absoluto; cajado e capa
   são % e acompanham sozinhos. */
var EQUIP_BONUS_CAPS={abilityDmg:.60,teamRate:.25,bossDmg:.75,
  killMana:.90,cd:.30,teamDmg:.30,startMana:80,summonDiscount:.30,
  leakBlock:.30,teamCrit:.30,manaRegen:1.60,teamCritDmg:.90,mergeMana:18};
function emptyEquipmentBonuses(){
  var out={items:[]};
  Object.keys(EQUIP_BONUS_CAPS).forEach(function(k){out[k]=0;});
  return out;
}
function normalizeEquipmentBonuses(raw){
  var out=emptyEquipmentBonuses();
  if(!raw||typeof raw!=="object")return out;
  Object.keys(EQUIP_BONUS_CAPS).forEach(function(k){
    var v=+raw[k];
    out[k]=isFinite(v)?Math.max(0,Math.min(EQUIP_BONUS_CAPS[k],v)):0;
  });
  if(Array.isArray(raw.items))out.items=raw.items;
  return out;
}
/* Compatibilidade com nomes do sistema antigo. */
var EQUIP_LEGACY_TYPES={
  "Espada do Treinador":"sword","Arco da Floresta":"bow",
  "Cajado Elemental":"staff","Lança do Amanhecer":"spear",
  "Varinha do Cristal":"wand","Capa do Cristal":"cape",
  "Armadura de Kanto":"warriorArmor","Manto do Guardião":"mageRobe",
  "Escudo da Arena":"shield","Capa de Névoa":"cape",
  "Amuleto da Sorte":"amulet","Pingente do Trovão":"amulet",
  "Anel do Alinhamento":"ring","Orbe do Herói":"orb",
  "Medalhão da Liga":"medal"
};
var EQUIP_FORGE_CRAFT={material:100,gold:5000};
/* Custos por raridade: nível = cópias iguais + material;
   raridade = nível máximo + 1 cópia igual + material + ouro. */
var EQUIP_UPGRADE_COSTS={
  comum:{copies:[1,1,2,2],forge:[10,15,25,40],rarityForge:50,rarityGold:5000},
  raro:{copies:[1,1,2,2,3,3],forge:[20,30,45,65,90,120],rarityForge:100,rarityGold:15000},
  epico:{copies:[1,2,2,3,3,4,4,5],forge:[40,60,85,115,150,190,240,300],rarityForge:200,rarityGold:40000},
  lendario:{copies:[1,1,2,2,3,3,4,4,5],forge:[60,90,130,180,240,310,390,480,580]}
};
function emptyEquipment(){return {items:[],equipped:{},nextUid:1,forge:0};}
function equipmentType(it){return it&&EQUIP_TYPES[it.type]?EQUIP_TYPES[it.type]:null;}
function equipmentBonusesFor(type,rarity,level){
  var def=EQUIP_TYPES[type], out=emptyEquipmentBonuses();
  delete out.items;
  if(!def)return out;
  var mul=(EQUIP_RARITIES[rarity]||EQUIP_RARITIES.comum).mul*
    (1+0.08*(Math.max(1,level|0||1)-1));
  Object.keys(def.bonuses).forEach(function(k){
    out[k]=k==="startMana"?Math.round(def.bonuses[k]*mul):
      k==="mergeMana"?Math.round(def.bonuses[k]*mul):
      +(def.bonuses[k]*mul).toFixed(4);
  });
  return normalizeEquipmentBonuses(out);
}
/* 2.18 (Jefferson: menus travando no PC após os itens): a
   validação completa do inventário rodava a CADA consulta
   (forgeMaterial, equipmentOwner, equipmentByUid...) e a grade
   de itens fazia milhares de consultas por desenho — com o
   inventário cheio, uma passagem passava de 16s em simulação.
   Agora a validação é cacheada: só revalida quando a estrutura
   muda (array de itens trocado, quantidade muda, objeto novo
   vindo do save). Equipar/tirar/subir nível mantêm o estado
   válido por conta própria e não precisam revalidar. */
var EQUIP_VALIDATED=(typeof WeakMap!=="undefined")?new WeakMap():null;
var EQUIP_SYNC_KEY=(typeof WeakMap!=="undefined")?new WeakMap():null;
function syncEquipmentItem(it){
  var def=equipmentType(it); if(!def)return null;
  it.slot=def.slot; it.name=def.name; it.icon=def.icon;
  it.level=Math.min(EQUIP_RARITIES[it.rarity].maxLevel,Math.max(1,it.level|0||1));
  var key=it.type+"|"+it.rarity+"|"+it.level;
  if(!it.bonuses||!EQUIP_SYNC_KEY||EQUIP_SYNC_KEY.get(it)!==key){
    it.bonuses=equipmentBonusesFor(it.type,it.rarity,it.level);
    if(EQUIP_SYNC_KEY)EQUIP_SYNC_KEY.set(it,key);
  }
  return it;
}
function ensureEquipment(){
  if(!META.equipment||typeof META.equipment!=="object")META.equipment=emptyEquipment();
  var eq=META.equipment;
  if(EQUIP_VALIDATED){
    var cached=EQUIP_VALIDATED.get(eq);
    if(cached&&cached.items===eq.items&&cached.len===eq.items.length&&
       cached.equipped===eq.equipped&&cached.deckEquipment===META.deckEquipment)
      return eq;
  }
  if(!Array.isArray(eq.items))eq.items=[];
  if(!eq.equipped||typeof eq.equipped!=="object")eq.equipped={};
  eq.forge=Math.max(0,eq.forge|0);
  /* Migração sem perda: item antigo vira o tipo equivalente, na
     mesma raridade e num nível inicial que preserva/aprimora o
     bônus antigo; equipado continua equipado. */
  eq.items=eq.items.filter(function(it){
    if(!it||!it.uid||!EQUIP_RARITIES[it.rarity])return false;
    if(!EQUIP_TYPES[it.type]){
      it.type=EQUIP_LEGACY_TYPES[it.name]||
        Object.keys(EQUIP_TYPES).filter(function(t){
          return EQUIP_TYPES[t].slot===it.slot;
        })[0];
      it.level={comum:1,raro:2,epico:3,lendario:4}[it.rarity]||1;
    }
    return !!syncEquipmentItem(it);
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
  /* 2.19: itens equipados são POR DECK (META.deckEquipment[0..4],
     slot -> uid) e o mesmo item pode estar em vários decks/heróis.
     Migração sem perda: os itens que estavam no herói atual são
     replicados nos 5 decks (depois cada deck muda sozinho);
     deckMigrated evita ressuscitar item tirado de todos os decks. */
  if(!Array.isArray(META.deckEquipment))META.deckEquipment=[{},{},{},{},{}];
  while(META.deckEquipment.length<5)META.deckEquipment.push({});
  META.deckEquipment=META.deckEquipment.slice(0,5);
  if(!eq.deckMigrated){
    var legacyLoad=eq.equipped[META.heroId]||{};
    var hasDeckLoad=META.deckEquipment.some(function(load){
      return load&&Object.keys(load).length;});
    if(!hasDeckLoad&&Object.keys(legacyLoad).length)
      META.deckEquipment=META.deckEquipment.map(function(){
        var copy={};Object.keys(legacyLoad).forEach(function(slot){
          copy[slot]=legacyLoad[slot];});return copy;});
    eq.deckMigrated=true;
  }
  META.deckEquipment.forEach(function(load,di){
    if(!load||typeof load!=="object")load=META.deckEquipment[di]={};
    Object.keys(EQUIP_SLOTS).forEach(function(slot){
      var uid=load[slot];
      var ok=uid&&eq.items.some(function(it){return it.uid===uid&&it.slot===slot;});
      if(!ok)delete load[slot];
    });
  });
  if(EQUIP_VALIDATED)
    EQUIP_VALIDATED.set(eq,{items:eq.items,len:eq.items.length,
      equipped:eq.equipped,deckEquipment:META.deckEquipment});
  return eq;
}
function equipmentByUid(uid){
  ensureEquipment();
  return META.equipment.items.filter(function(it){return it.uid===uid;})[0]||null;
}
function rollEquipmentRarity(boost){
  /* Normalmente comum; baú melhor só aumenta um pouco a chance. */
  var r=Math.random(), b=Math.max(0,boost||0);
  if(r<0.002+b*0.004)return "lendario";
  if(r<0.020+b*0.025)return "epico";
  if(r<0.100+b*0.070)return "raro";
  return "comum";
}
function makeEquipment(slot,rarity,seedHint,type){
  var types=Object.keys(EQUIP_TYPES).filter(function(t){
    return !slot||EQUIP_TYPES[t].slot===slot;
  });
  if(!EQUIP_TYPES[type]){
    var idx=seedHint==null?Math.floor(Math.random()*types.length):
      Math.abs(seedHint+Math.floor(Math.random()*types.length))%types.length;
    type=types[idx];
  }
  rarity=EQUIP_RARITIES[rarity]?rarity:"comum";
  return syncEquipmentItem({type:type,slot:EQUIP_TYPES[type].slot,
    rarity:rarity,level:1,name:EQUIP_TYPES[type].name,
    icon:EQUIP_TYPES[type].icon,bonuses:{}});
}
function grantEquipment(item){
  ensureEquipment();
  var it=item||makeEquipment();
  if(!EQUIP_TYPES[it.type])it=makeEquipment(it.slot,it.rarity);
  syncEquipmentItem(it);
  it.uid=META.equipment.nextUid++;
  META.equipment.items.push(it);
  return it;
}
function grantForgeMaterial(qty){
  ensureEquipment();
  META.equipment.forge+=Math.max(0,qty|0);
  return META.equipment.forge;
}
function forgeMaterial(){ensureEquipment();return META.equipment.forge;}
/* Itens por deck: heroId fica só por compatibilidade das
   chamadas antigas — quem manda é o deck (padrão: o ativo). */
function deckLoad(deckIdx){
  ensureEquipment();
  var i=deckIdx===undefined?META.activeDeck:Math.min(4,Math.max(0,deckIdx|0));
  return META.deckEquipment[i]||{};
}
function equippedItem(heroId,slot,deckIdx){
  var load=deckLoad(deckIdx);
  return load[slot]?equipmentByUid(load[slot]):null;
}
function equipmentDecks(uid){
  ensureEquipment();
  var out=[];
  META.deckEquipment.forEach(function(load,di){
    if(Object.keys(load||{}).some(function(slot){return load[slot]===uid;}))
      out.push(di+1);
  });
  return out;
}
function equipmentOwner(uid){
  var decks=equipmentDecks(uid);
  if(!decks.length)return null;
  var hero=heroById(deckHeroId(decks[0]-1));
  return {id:hero.id,name:hero.name,dex:hero.dex,decks:decks};
}
function equipItem(heroId,uid,deckIdx){
  ensureEquipment();
  var it=equipmentByUid(uid);
  if(!it)return false;
  var i=deckIdx===undefined?META.activeDeck:Math.min(4,Math.max(0,deckIdx|0));
  /* Não tira dos outros decks: o mesmo item serve em todos. */
  META.deckEquipment[i][it.slot]=uid;
  syncLegacyEquipped(i);
  return true;
}
function unequipItem(heroId,slot,deckIdx){
  ensureEquipment();
  var i=deckIdx===undefined?META.activeDeck:Math.min(4,Math.max(0,deckIdx|0));
  if(META.deckEquipment[i])delete META.deckEquipment[i][slot];
  syncLegacyEquipped(i);
}
/* Espelho legado (equipped[herói]) p/ save antigo não perder o
   load do deck ativo se voltar uma versão. */
function syncLegacyEquipped(deckIdx){
  var heroId=deckHeroId(deckIdx), load=META.deckEquipment[deckIdx]||{};
  var copy={};Object.keys(load).forEach(function(slot){copy[slot]=load[slot];});
  META.equipment.equipped[heroId]=copy;
}
/* Mapa uid -> herói dono, montado uma vez por desenho/consulta
   em lote (antes cada item consultava todos os heróis). */
function equipmentOwnerMap(){
  ensureEquipment();
  var map={};
  META.deckEquipment.forEach(function(load,di){
    var hero=heroById(deckHeroId(di));
    Object.keys(load||{}).forEach(function(slot){
      var uid=load[slot]; if(!uid)return;
      if(!map[uid])map[uid]={id:hero.id,name:hero.name,dex:hero.dex,decks:[]};
      map[uid].decks.push(di+1);
    });
  });
  return map;
}
function equipmentCopies(it){
  ensureEquipment();
  if(!it)return [];
  var owners=equipmentOwnerMap();
  return META.equipment.items.filter(function(x){
    return x.uid!==it.uid&&x.type===it.type&&x.rarity===it.rarity&&
      !owners[x.uid];
  }).sort(function(a,b){return a.level-b.level||a.uid-b.uid;});
}
function equipmentLevelCost(it){
  if(!it||it.level>=EQUIP_RARITIES[it.rarity].maxLevel)return null;
  var table=EQUIP_UPGRADE_COSTS[it.rarity], i=it.level-1;
  return {copies:table.copies[i],forge:table.forge[i]};
}
function equipmentRarityCost(it){
  if(!it||!EQUIP_RARITIES[it.rarity].next)return null;
  var table=EQUIP_UPGRADE_COSTS[it.rarity];
  return {copies:1,forge:table.rarityForge,gold:table.rarityGold,
    next:EQUIP_RARITIES[it.rarity].next};
}
function consumeEquipmentCopies(it,qty){
  var copies=equipmentCopies(it).slice(0,qty);
  if(copies.length<qty)return false;
  var remove={}; copies.forEach(function(x){remove[x.uid]=true;});
  META.equipment.items=META.equipment.items.filter(function(x){return !remove[x.uid];});
  return true;
}
function upgradeEquipmentLevel(uid){
  var it=equipmentByUid(uid), cost=equipmentLevelCost(it);
  if(!it||!cost)return {ok:false,reason:"Nível máximo desta raridade."};
  if(equipmentCopies(it).length<cost.copies)
    return {ok:false,reason:"Faltam cópias iguais."};
  if(forgeMaterial()<cost.forge)return {ok:false,reason:"Falta material de forja."};
  consumeEquipmentCopies(it,cost.copies);
  META.equipment.forge-=cost.forge;
  it.level++; syncEquipmentItem(it);
  return {ok:true,item:it,cost:cost};
}
function upgradeEquipmentRarity(uid){
  var it=equipmentByUid(uid), cost=equipmentRarityCost(it);
  if(!it||!cost)return {ok:false,reason:"Já é lendário."};
  if(it.level<EQUIP_RARITIES[it.rarity].maxLevel)
    return {ok:false,reason:"Deixe no nível máximo primeiro."};
  if(equipmentCopies(it).length<cost.copies)
    return {ok:false,reason:"Precisa de outra cópia igual."};
  if(forgeMaterial()<cost.forge)return {ok:false,reason:"Falta material de forja."};
  if(META.coins<cost.gold)return {ok:false,reason:"Falta ouro."};
  consumeEquipmentCopies(it,cost.copies);
  META.equipment.forge-=cost.forge; META.coins-=cost.gold;
  it.rarity=cost.next; it.level=1; syncEquipmentItem(it);
  return {ok:true,item:it,cost:cost};
}
function craftEquipment(){
  ensureEquipment();
  if(META.equipment.forge<EQUIP_FORGE_CRAFT.material)
    return {ok:false,reason:"Precisa de 100 materiais de forja."};
  if(META.coins<EQUIP_FORGE_CRAFT.gold)return {ok:false,reason:"Falta ouro."};
  META.equipment.forge-=EQUIP_FORGE_CRAFT.material;
  META.coins-=EQUIP_FORGE_CRAFT.gold;
  var r=Math.random();
  var rarity=r<0.002?"lendario":r<0.020?"epico":r<0.100?"raro":"comum";
  var it=grantEquipment(makeEquipment(null,rarity));
  return {ok:true,item:it};
}
function heroEquipmentBonuses(heroId,deckIdx){
  ensureEquipment();
  var out=emptyEquipmentBonuses();
  Object.keys(EQUIP_SLOTS).forEach(function(slot){
    var it=equippedItem(heroId,slot,deckIdx);
    if(!it)return;
    out.items.push(it);
    Object.keys(EQUIP_BONUS_CAPS).forEach(function(k){
      if(it.bonuses[k])out[k]+=it.bonuses[k];
    });
  });
  var items=out.items;
  out=normalizeEquipmentBonuses(out); out.items=items;
  return out;
}
function equipmentBonusText(it){
  if(!it)return "Slot vazio";
  var b=it.bonuses||{}, parts=[];
  function pct(v){return Math.round(v*100)+"%";}
  if(b.abilityDmg)parts.push("+"+pct(b.abilityDmg)+" ataque do herói");
  if(b.teamRate)parts.push("+"+pct(b.teamRate)+" velocidade de ataque do time");
  if(b.bossDmg)parts.push("+"+pct(b.bossDmg)+" dano do time em chefes");
  if(b.killMana)parts.push("+"+pct(b.killMana)+" mana ao matar");
  if(b.cd)parts.push("−"+pct(b.cd)+" recarga do herói");
  if(b.teamDmg)parts.push("+"+pct(b.teamDmg)+" dano do time");
  if(b.startMana)parts.push("+"+b.startMana+" mana inicial");
  if(b.summonDiscount)parts.push("−"+pct(b.summonDiscount)+" custo de invocação");
  if(b.leakBlock)parts.push(pct(b.leakBlock)+" de bloquear vazamento");
  if(b.teamCrit)parts.push("+"+pct(b.teamCrit)+" crítico do time");
  if(b.manaRegen)parts.push("+"+String(Math.round(b.manaRegen*100)/100).replace(".",",")+" mana/s");
  if(b.teamCritDmg)parts.push("+"+pct(b.teamCritDmg)+" dano crítico do time");
  if(b.mergeMana)parts.push("+"+b.mergeMana+" mana ao fundir");
  return parts.join(" · ");
}
function equipmentLabel(it){
  return it?it.icon+" "+it.name+" Nv. "+it.level:"—";
}

/* ================= HERÓI LENDÁRIO POR PEÇAS (2.25) =================
   Pedido de Jefferson (30/12/2026): herói lendário ficou difícil
   de pegar — desbloquear exige 100 peças de quebra-cabeça dele
   (grade 10×10 com a imagem, na tela do herói). O Passe dá 15
   peças do herói lendário em destaque no mês (3 nos níveis
   5/10/15/20/25, dentro da faixa de 10–20 pedida); fontes
   pontuais: Arena 10 = 20 peças (uma vez) e Baú Mestre, quando
   sai herói lendário, = 5 peças. Nenhuma fonte desbloqueia direto.
   Quem já tinha o Dragonite mantém desbloqueado (puzzle 100/100).
   Depois do desbloqueio, cópia de herói continua servindo para
   subir nível como sempre; peça nova vai para um banco e a cada
   20 peças vira 1 cópia (o resto fica guardado). */
var LEGENDARY_HERO_PIECES_REQUIRED=100;
var LEGENDARY_HERO_PIECES_PER_COPY=20;
function legendaryHeroes(){
  return HEROES.filter(function(h){return h.rarity==="lendario";});
}
/* 2.66 (Jefferson, 01/01/2027): no passe atual
   (janeiro/2027), o Ash Ketchum entra no lugar do
   Dragonite como herói lendário em destaque — as peças
   dos níveis 5/10/15/20/25 passam a ser do Ash. Nos
   demais meses segue o rodízio normal entre lendários. */
var FEATURED_LEGENDARY_HERO_OVERRIDES={"2027-01":"ash"};
function featuredLegendaryHero(monthKey){
  var pool=legendaryHeroes();
  if(!pool.length)return HEROES[HEROES.length-1];
  var key=monthKey||localMonthKey();
  var overrideId=FEATURED_LEGENDARY_HERO_OVERRIDES[key];
  if(overrideId){
    var override=pool.filter(function(h){return h.id===overrideId;})[0];
    if(override)return override;
  }
  return pool[seedFromString("pass-hero:"+key)%pool.length];
}
function ensureHeroPieces(hero){
  if(!hero||hero.rarity!=="lendario")return 0;
  if(!META.heroes[hero.id])
    META.heroes[hero.id]={unlocked:false,level:1,copies:0,talents:{},skills:{}};
  var st=META.heroes[hero.id];
  if(st.pieces===undefined||st.pieces===null){
    if(st.unlocked)st.pieces=LEGENDARY_HERO_PIECES_REQUIRED;
    else if((st.copies|0)>0){
      /* Save antigo bloqueado com cópias: cada cópia vira 10 peças. */
      st.pieces=Math.min(LEGENDARY_HERO_PIECES_REQUIRED,(st.copies|0)*10);
      st.copies=0;
    }else st.pieces=0;
  }
  st.pieces=Math.max(0,Math.min(LEGENDARY_HERO_PIECES_REQUIRED,st.pieces|0));
  st.pieceBank=Math.max(0,Math.min(LEGENDARY_HERO_PIECES_PER_COPY-1,st.pieceBank|0));
  if(st.pieces>=LEGENDARY_HERO_PIECES_REQUIRED)st.unlocked=true;
  if(st.unlocked)st.pieces=LEGENDARY_HERO_PIECES_REQUIRED;
  return st.pieces;
}
function ensureAllHeroPieces(){
  HEROES.forEach(ensureHeroPieces);
}
function heroPiecesProgress(hero){
  if(!hero||hero.rarity!=="lendario")return null;
  var st=META.heroes[hero.id];
  return {pieces:ensureHeroPieces(hero),
    required:LEGENDARY_HERO_PIECES_REQUIRED,
    unlocked:!!st.unlocked,bank:st.pieceBank|0};
}
function grantLegendaryHeroPieces(hero,qty){
  qty=Math.max(0,qty|0);
  ensureHeroPieces(hero);
  var st=META.heroes[hero.id];
  var res={hero:hero,qty:qty,total:st.pieces,unlockedNow:false,
    copies:0,bank:st.pieceBank|0};
  if(!qty)return res;
  if(!st.unlocked){
    var before=st.pieces;
    st.pieces=Math.min(LEGENDARY_HERO_PIECES_REQUIRED,before+qty);
    res.total=st.pieces;
    if(st.pieces>=LEGENDARY_HERO_PIECES_REQUIRED){
      st.unlocked=true;res.unlockedNow=true;
      var excess=before+qty-LEGENDARY_HERO_PIECES_REQUIRED;
      if(excess>0){
        var bank=(st.pieceBank|0)+excess;
        res.copies=Math.floor(bank/LEGENDARY_HERO_PIECES_PER_COPY);
        st.copies+=res.copies;
        st.pieceBank=bank%LEGENDARY_HERO_PIECES_PER_COPY;
      }
    }
    res.bank=st.pieceBank|0;
    return res;
  }
  var totalBank=(st.pieceBank|0)+qty;
  res.copies=Math.floor(totalBank/LEGENDARY_HERO_PIECES_PER_COPY);
  st.copies+=res.copies;
  st.pieceBank=totalBank%LEGENDARY_HERO_PIECES_PER_COPY;
  res.bank=st.pieceBank;res.total=LEGENDARY_HERO_PIECES_REQUIRED;
  return res;
}
function legendaryHeroPiecesGrantText(res){
  var h=res.hero;
  if(res.unlockedNow)
    return "🧩 "+h.name+" completou as 100 peças e foi desbloqueado!"+
      (res.copies?" +"+res.copies+" cópia(s) do excedente.":"");
  if(res.total>=LEGENDARY_HERO_PIECES_REQUIRED)
    return "🧩 +"+res.qty+" peças de "+h.name+
      (res.copies?" viraram +"+res.copies+" cópia(s)":"")+
      " (banco: "+res.bank+"/"+LEGENDARY_HERO_PIECES_PER_COPY+
      " p/ próxima cópia)";
  return "🧩 +"+res.qty+" peças de "+h.name+" ("+res.total+"/"+
    LEGENDARY_HERO_PIECES_REQUIRED+")";
}
/* Cópia de herói lendário bloqueado NÃO desbloqueia mais direto:
   vira 10 peças. Desbloqueado, cópia segue para subir nível. */
function grantHeroReward(hero,qty){
  qty=Math.max(1,qty|0||1);
  var st=META.heroes[hero.id];
  if(hero.rarity==="lendario"&&!st.unlocked)
    return legendaryHeroPiecesGrantText(
      grantLegendaryHeroPieces(hero,qty*10));
  if(!st.unlocked){
    st.unlocked=true;
    return heroRarity(hero).icon+" "+heroRarityText(hero)+" "+
      hero.name+" desbloqueado!";
  }
  st.copies+=qty;
  return heroRarity(hero).icon+" "+hero.name+" ×"+qty+" cópias";
}

/* ================= RECOMPENSAS GENÉRICAS =================
   kind: coins|gems|core|coreChoice|card|cardSpecific|heroCopies|
   heroPieces|equipment|forge|chest|legendaryChest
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
    case "cardSpecific":return "👑 "+SPECIES[rw.idx].names[0]+" ×"+(rw.qty||1);
    case "heroPieces":{
      var ph=rw.heroId?heroById(rw.heroId):featuredLegendaryHero();
      return "🧩 "+rw.qty+" peças de "+ph.name;
    }
    case "heroCopies":return (rw.rarity?heroRarity({rarity:rw.rarity}).icon+" ":"⭐ ")+rw.qty+" cópias de herói"+(rw.rarity?" "+RARITY_LABEL[rw.rarity].toLowerCase():"");
    case "equipment":return "🎒 Item de herói"+
      (rw.slot?" · "+EQUIP_SLOTS[rw.slot].label:"");
    case "forge":return "🔨 "+rw.qty+" material de forja";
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
  if(rw.kind==="heroPieces"){
    var ph2=rw.heroId?heroById(rw.heroId):featuredLegendaryHero();
    return legendaryHeroPiecesGrantText(
      grantLegendaryHeroPieces(ph2,rw.qty));
  }
  if(rw.kind==="heroCopies"){
    var pool=rw.heroId?[heroById(rw.heroId)]
      :HEROES.filter(function(x){return !rw.rarity||x.rarity===rw.rarity;});
    if(!pool.length)pool=HEROES.slice();
    var lockedPool=pool.filter(function(x){return !META.heroes[x.id].unlocked;});
    var h=lockedPool.length?pick(lockedPool):pick(pool);
    return grantHeroReward(h,rw.qty);
  }
  if(rw.kind==="forge"){
    grantForgeMaterial(rw.qty);
    return "🔨 +"+rw.qty+" material de forja (você tem "+forgeMaterial()+")";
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
/* Rótulo curto p/ trilha do passe e linhas de resultado: ícone +
   quantidade + nome curto, sem frase longa quebrando linha a linha. */
function rewardShortText(rw){
  if(!rw)return "";
  switch(rw.kind){
    case "coins":return "🪙 "+formatNumber(rw.qty);
    case "gems":return "💎 "+rw.qty;
    case "core":return "🔮 Núcleo ×"+rw.qty;
    case "coreChoice":case "shards":return "🎁 Escolha de núcleo ×"+rw.qty;
    case "card":return rewardIcon(rw)+" Carta "+
      {comum:"comum",raro:"rara",epico:"épica",lendario:"lendária"}[rw.rarity||"comum"]+
      " ×"+formatNumber(rw.qty);
    case "cardSpecific":return "👑 "+SPECIES[rw.idx].names[0]+" ×"+(rw.qty||1);
    case "heroPieces":{
      var ph=rw.heroId?heroById(rw.heroId):featuredLegendaryHero();
      return "🧩 "+ph.name+" ×"+rw.qty;
    }
    case "heroCopies":return rewardIcon(rw)+" Herói "+(rw.rarity?RARITY_LABEL[rw.rarity].toLowerCase():"")+" ×"+rw.qty;
    case "equipment":return "🎒 Item "+(rw.rarity?RARITY_LABEL[rw.rarity].toLowerCase():"de herói");
    case "forge":return "🔨 Forja ×"+rw.qty;
    case "chest":return rewardIcon(rw)+" "+(rw.name||"Baú");
    case "legendaryChest":return "👑 Carta lendária";
    default:return rewardText(rw);
  }
}
/* Pergaminho de resultado compartilhado (2.25): cooperativo e
   campanha usam o mesmo visual azul/dourado do PvP — linhas com
   ícone/rótulo/valor e total, sem parede de texto. */
function resultRewardLinesHTML(lines,totalLines,title){
  var esc=function(t){return String(t==null?"":t).replace(/[&<>"]/g,
    function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});};
  return '<div class="pvp-reward-scroll result-reward-scroll">'+
    '<h3>'+esc(title||"Recompensas")+'</h3>'+
    (lines||[]).map(function(l){
      return '<div class="pvp-reward-line"><span class="pr-icon">'+esc(l.icon)+
        '</span><span class="pr-label">'+esc(l.label)+'</span>'+
        '<span class="pr-vals">'+esc(l.value)+'</span></div>';
    }).join("")+
    (totalLines&&totalLines.length
      ?'<div class="pvp-reward-total"><b>TOTAL</b>'+
       totalLines.map(function(t){return "<span>"+esc(t)+"</span>";}).join("")+
       "</div>":"")+
    "</div>";
}
/* Recompensa da campanha num lugar só (batalha + modal da fase).
   2.28/2.29 (Jefferson): campanha é para ganhar CRISTAIS e um
   pouco de ouro. Ouro (pouco) em toda vitória; 💎20 FIXOS por
   fase, SÓ ao fechar com 3 estrelas (= 3 corações restantes) e
   uma única vez por fase — repetir com 3 estrelas dá só o ouro,
   sem farm. Sem núcleo/baú de núcleo na campanha. */
function campaignCrystalReward(phaseIdx){
  return 20; /* 💎20 fixos em qualquer fase */
}
function campaignRewards(phaseIdx,firstClear,stars,crystalClaimed){
  var idx=Math.max(0,phaseIdx|0);
  var coins=300+idx*50;                 /* pouco ouro: 300..1.450 */
  if(firstClear)coins+=200+idx*25;      /* bônus pequeno de estreia */
  var crystal=campaignCrystalReward(idx);
  var gems=(stars>=3&&!crystalClaimed)?crystal:0;
  return {coins:coins,gems:gems,crystal:crystal,
    crystalPending:!crystalClaimed&&!gems,
    coreQty:0,coreChoiceQty:0};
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
    case "forge":return "🔨";
    case "chest":return rw.chestId==="mestre"?"👑":rw.chestId==="grande"?"🎁":"🧰";
    case "heroPieces":return "🧩";
    case "heroCopies":return rw.rarity?heroRarity({rarity:rw.rarity}).icon:"⭐";
    case "card":return rw.rarity==="lendario"?"👑":rw.rarity==="epico"?"🔮":
      rw.rarity==="raro"?"💠":"🎴";
    default:return "🎁";
  }
}
function rewardRarityClass(rw){
  if(!rw)return "comum";
  if(rw.kind==="legendaryChest"||rw.kind==="cardSpecific"||rw.kind==="heroPieces")return "lendario";
  if(rw.kind==="chest")return rw.chestId==="mestre"?"lendario":
    rw.chestId==="grande"?"epico":"raro";
  if(rw.kind==="gems"||rw.kind==="forge")return "raro";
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
    case "heroPieces":{
      var ph3=rw.heroId?heroById(rw.heroId):featuredLegendaryHero();
      var prog=heroPiecesProgress(ph3);
      return "Peças do quebra-cabeça de "+ph3.name+": juntando 100, o herói lendário desbloqueia. "+
        "Você tem "+prog.pieces+"/100"+(prog.unlocked?
          " (já desbloqueado — peça nova vira cópia a cada 20).":".");
    }
    case "heroCopies":return rw.rarity==="lendario"
      ?"Herói lendário bloqueado não desbloqueia direto: cada cópia vira 10 peças do quebra-cabeça (100 desbloqueiam). Já desbloqueado, a cópia sobe o nível."
      :"Cópias de herói"+(rw.rarity?" "+RARITY_LABEL[rw.rarity].toLowerCase():"")+
      " para desbloquear ou subir o nível do herói.";
    case "equipment":return "Item de herói"+(rw.slot?" ("+EQUIP_SLOTS[rw.slot].label+")":"")+
      ". Equipe e melhore em Menu → Itens do herói.";
    case "forge":return "Material para fabricar item aleatório (100 + ouro) e subir nível/raridade dos itens do herói.";
    case "chest":return (rw.name||"Baú")+" aberto na hora do resgate, com cartas"+
      (rw.chestId==="poke"?" e chance de equipamento.":" , equipamento provável e chances melhores de raridade.");
    case "legendaryChest":return "Uma carta lendária aleatória entre as liberadas na Arena "+
      rw.arenaN+". Se já tiver a carta, vira cópia; carta nova já vem no nível "+
      LEGENDARY_START_LEVEL+".";
    default:return "Prêmio da sua progressão.";
  }
}
function rewardIsBig(rw){
  return !!rw&&(["legendaryChest","cardSpecific","equipment","forge","core","coreChoice","shards"].indexOf(rw.kind)>=0||
    (rw.kind==="chest"&&rw.chestId!=="poke")||
    rw.kind==="heroPieces"||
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
  {id:"waves15",event:"coopWaves",target:15,icon:"🤝",label:"Sobreviva a 15 ondas no Cooperativo",xp:40,reward:{kind:"forge",qty:25}},
  {id:"coop1",event:"coopFloor",target:1,icon:"🏰",label:"Vença 1 andar do Cooperativo",xp:40,reward:{kind:"coins",qty:2000}},
  {id:"chest1",event:"chestOpened",target:1,icon:"🧰",label:"Abra 1 baú",xp:20,reward:{kind:"coins",qty:700}},
  {id:"upgrade2",event:"cardUpgrade",target:2,icon:"⬆️",label:"Atualize cartas/herói 2 vezes",xp:30,reward:{kind:"card",rarity:"raro",qty:100}},
  {id:"boss3",event:"bossKill",target:3,icon:"👹",label:"Derrote 3 mini-chefes/chefões",xp:45,reward:{kind:"gems",qty:4}}
];
var WEEKLY_MISSIONS=[
  {id:"w-play15",event:"battlePlayed",target:15,icon:"⚔️",label:"Jogue 15 batalhas na semana",xp:120,reward:{kind:"coins",qty:6000}},
  {id:"w-pvp5",event:"pvpWon",target:5,icon:"👑",label:"Vença 5 PvP ranqueados",xp:160,reward:{kind:"gems",qty:18}},
  {id:"w-merge40",event:"merge",target:40,icon:"🔀",label:"Funda 40 vezes na semana",xp:120,reward:{kind:"forge",qty:60}},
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
  /* 2.25 (Jefferson): passe ENXUTO — UM prêmio claro por nível,
     sem empilhar moeda+gema+item+forja no mesmo nível. No último
     nível vai SÓ uma cópia de carta lendária (Charizard Lendário).
     Peças do herói lendário em destaque: 3 nos níveis 5/10/15/20/25
     = 15 peças por passe (faixa pedida: 10–20). Nível já resgatado
     continua resgatado; o não resgatado passa a valer esta tabela. */
  var rng=seededRng(seedFromString("pass-rewards:"+monthKey));
  var slots=Object.keys(EQUIP_SLOTS);
  var hero=featuredLegendaryHero(monthKey);
  var equip=function(level,rarity){
    return {kind:"equipment",rarity:rarity,
      slot:slots[Math.floor(rng()*slots.length)],seedHint:level};
  };
  var table={
    1:{kind:"coins",qty:1200},
    2:{kind:"forge",qty:20},
    3:{kind:"card",rarity:"comum",qty:30},
    4:{kind:"gems",qty:5},
    5:{kind:"heroPieces",heroId:hero.id,qty:3},
    6:{kind:"coins",qty:2000},
    7:{kind:"heroCopies",rarity:"raro",qty:1},
    8:{kind:"forge",qty:30},
    9:{kind:"card",rarity:"raro",qty:25},
    10:{kind:"heroPieces",heroId:hero.id,qty:3},
    11:{kind:"coins",qty:3000},
    12:{kind:"coreChoice",qty:1},
    13:equip(13,"raro"),
    14:{kind:"heroCopies",rarity:"epico",qty:1},
    15:{kind:"heroPieces",heroId:hero.id,qty:3},
    16:{kind:"gems",qty:10},
    17:{kind:"card",rarity:"epico",qty:12},
    18:{kind:"forge",qty:50},
    19:{kind:"coins",qty:5000},
    20:{kind:"heroPieces",heroId:hero.id,qty:3},
    21:{kind:"core",qty:1},
    22:equip(22,"epico"),
    23:{kind:"card",rarity:"raro",qty:40},
    24:{kind:"gems",qty:15},
    25:{kind:"heroPieces",heroId:hero.id,qty:3},
    26:{kind:"forge",qty:80},
    27:{kind:"coreChoice",qty:2},
    28:{kind:"chest",chestId:"grande",name:"Grande Baú"},
    29:{kind:"coins",qty:8000},
    30:{kind:"cardSpecific",idx:legendaryCharizardIdx(),qty:1}
  };
  var out=[];
  for(var level=1;level<=PASS_MAX_LEVEL;level++)
    out.push({level:level,rewards:[table[level]]});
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
    {kind:"equipment",rarity:"epico",seedHint:arenaN},
    {kind:"forge",qty:80}
  ];
  var rw=[
    {kind:"coins",qty:arenaN*2500},
    {kind:"gems",qty:10+arenaN*5},
    {kind:"coreChoice",qty:Math.max(1,Math.floor(arenaN/2))},
    {kind:"equipment",rarity:arenaN>=9?"epico":arenaN>=6?"raro":"comum",
     seedHint:arenaN},
    {kind:"forge",qty:25+arenaN*10}
  ];
  /* Herói por arena: raro na 3, épico na 6. Na 10, 20 peças do
     herói lendário em destaque (2.25: 100 peças desbloqueiam,
     nenhuma fonte entrega o herói direto). Carta lendária NÃO é
     recompensa por subir de arena. */
  if(arenaN===3)rw.push({kind:"heroCopies",rarity:"raro",qty:1});
  if(arenaN===6)rw.push({kind:"heroCopies",rarity:"epico",qty:1});
  if(arenaN===10)
    rw.push({kind:"heroPieces",heroId:featuredLegendaryHero().id,qty:20});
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
  ensureAllHeroPieces();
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
  var hue=seedFromString("pass-hue:"+pass.month)%360;
  var hero=featuredLegendaryHero(pass.month);
  var prog=heroPiecesProgress(hero);
  /* 2.25: trilha legível — nó do nível à esquerda e UM prêmio
     ocupando o resto da largura (antes o prêmio ficava espremido
     em meia tela e o texto quebrava linha a linha). */
  var rows=passRewardsForMonth(pass.month).map(function(entry){
    var unlocked=info.level>=entry.level;
    var claimed=pass.claimed.indexOf(entry.level)>=0;
    var main=entry.rewards[0];
    var big=rewardIsBig(main)||entry.level===PASS_MAX_LEVEL;
    return '<div class="pass-track-row'+
      (claimed?" claimed":unlocked?" done":" locked")+(big?" big":"")+
      (entry.level===info.level+1?" next":"")+'"'+
      (entry.level===Math.max(1,info.level)?' id="passCurrentLevel"':"")+'>'+
      '<span class="pass-node'+(unlocked?" unlocked":"")+
        (entry.level===PASS_MAX_LEVEL?" final":"")+'"><span>'+entry.level+'</span></span>'+
      '<button type="button" class="pass-prize r-'+rewardRarityClass(main)+
      '" data-pass-prize="'+entry.level+'"'+
      ' aria-label="Informações do prêmio do nível '+entry.level+' do passe: '+
      rewardShortText(main)+'">'+
      '<span class="pass-prize-icon">'+rewardIcon(main)+'</span>'+
      '<span class="pass-prize-text"><b>'+rewardShortText(main)+'</b>'+
      '<span>'+(claimed?"✓ Resgatado":unlocked?"Liberado — toque para resgatar":"🔒 Nível "+entry.level)+'</span></span>'+
      (big?'<span class="pass-prize-big" aria-hidden="true">⭐</span>':"")+
      (claimed?'<span class="pass-prize-check">✓</span>'
        :unlocked?'<span class="pass-prize-check ready">!</span>':"")+
      '</button></div>';
  }).join("");
  el.innerHTML=
    (pass.notice?'<p class="prog-note pass-notice">'+pass.notice+'</p>':"")+
    '<div class="pass-hero" style="--pass-hue:'+hue+'">'+
    '<span class="pass-theme-icon">'+theme.icon+'</span><div class="pass-hero-main">'+
    '<span class="pass-hero-kicker">🎟️ Passe de Batalha · grátis, jogando</span>'+
    '<h2>Passe de '+passMonthLabel(pass.month)+'</h2>'+
    '<p>Tema: <b>'+theme.name+'</b> · um prêmio por nível</p>'+
    '<span class="pass-time-left">'+passTimeRemainingText()+'</span></div></div>'+
    '<div class="pass-featured-hero">'+
      '<img src="'+imgSrc(hero.dex)+'" alt="">'+
      '<div class="pass-featured-main"><b>🧩 Herói lendário do passe: '+hero.name+'</b>'+
      '<span>'+(prog.unlocked
        ?"✓ Desbloqueado · peças novas viram cópia a cada 20 (banco "+prog.bank+"/20)"
        :prog.pieces+"/100 peças · este passe dá 15 (3 nos níveis 5, 10, 15, 20 e 25)")+
      '</span>'+
      '<span class="mission-track"><span class="mission-fill" style="width:'+
      prog.pieces+'%"></span></span></div></div>'+
    '<div class="pass-progress"><div class="pass-progress-head"><b>Nível '+info.level+'/'+PASS_MAX_LEVEL+'</b>'+
    '<span>'+(info.level>=PASS_MAX_LEVEL?"⭐ Passe completo!":
      info.into+"/"+info.need+" XP p/ nível "+(info.level+1))+'</span></div>'+
    '<span class="mission-track"><span class="mission-fill" style="width:'+pct+'%"></span></span></div>'+
    '<p class="prog-note">Toque num prêmio para ver e resgatar. XP vem das <b>missões</b> e um pouco de cada partida. '+
    'No <b>nível 30</b> vai só <b>👑 Charizard Lendário ×1</b>. '+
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


/* ================= BÔNUS SEMANAL DE ELEMENTO (2.19) =================
   Esclarecimento de Jefferson: nada de facções novas — o bônus
   semanal é por ELEMENTO do Pokémon (o tipo que a carta/herói
   já tem: Fogo, Água, Planta, Elétrico, Fantasma etc.).
   Toda semana (segunda a domingo) 2 elementos ganham o MESMO
   bônus por 7 dias — rotação determinística pela semana, igual
   para todos, sem servidor. O bônus escala com quantas cartas
   dos elementos da semana estão no deck. */
var ELEMENTS=Object.keys(TYPES).map(function(id){
  return {id:id,name:TYPES[id].label,icon:TYPES[id].icon,color:TYPES[id].color};
});
function elementById(id){
  for(var i=0;i<ELEMENTS.length;i++)if(ELEMENTS[i].id===id)return ELEMENTS[i];
  return ELEMENTS[0];
}
function speciesElement(idx){
  var sp=SPECIES[idx]; return elementById(sp?sp.type:"normal");
}
function heroElement(hero){return elementById(hero?hero.type:"normal");}
var BLESSING_MODIFIERS=[
  {id:"cashback",icon:"💧",name:"Reembolso",
   text:function(n){return "Fundir unidade do elemento devolve 50 de mana × classe de fusão resultante.";}},
  {id:"startingMana",icon:"✨",name:"Mana Inicial",
   text:function(n){return "Unidade do elemento gera 50 de mana ao ser invocada.";}},
  {id:"critChance",icon:"🎯",name:"Bênção Crítica",
   text:function(n){return "+"+(7+0.5*n).toFixed(1).replace(".",",")+
     "% de chance de crítico para unidades do elemento ("+n+" no deck).";}},
  {id:"acceleration",icon:"💨",name:"Aceleração",
   text:function(n){return "+"+(30+2.5*n).toFixed(1).replace(".",",")+
     "% de velocidade de ataque para unidades do elemento ("+n+" no deck).";}},
  {id:"multiplication",icon:"🪄",name:"Multiplicação",
   text:function(n){return "+"+(30+5*n)+"% de geração de mana (todas as fontes)"+
     (n?" com "+n+" carta(s) do elemento no deck.":" — monte carta de dano do elemento no deck.");}}
];
var _blessingCache=null;
function weeklyBlessing(now){
  var wk=weekKey(now);
  if(_blessingCache&&_blessingCache.week===wk)return _blessingCache;
  var rng=seededRng(seedFromString("element-blessing:"+wk));
  var pool=ELEMENTS.slice(), chosen=[];
  while(chosen.length<2)
    chosen.push(pool.splice(Math.floor(rng()*pool.length),1)[0]);
  var modifier=BLESSING_MODIFIERS[Math.floor(rng()*BLESSING_MODIFIERS.length)];
  var monday=new Date(wk+"T00:00:00");
  var endsAt=new Date(monday.getTime()+7*24*3600*1000);
  _blessingCache={week:wk,elements:chosen,modifier:modifier,endsAt:endsAt};
  return _blessingCache;
}
function blessingTimeLeftText(now){
  var b=weeklyBlessing(now), ms=b.endsAt-(now||new Date());
  if(ms<=0)return "terminando";
  var days=Math.floor(ms/86400000), hours=Math.floor(ms%86400000/3600000);
  return days>0?days+"d "+hours+"h":hours+"h";
}
function isBlessedElement(elementId,now){
  return weeklyBlessing(now).elements.some(function(f){return f.id===elementId;});
}
function isBlessedSpecies(idx,now){
  return isBlessedElement(speciesElement(idx).id,now);
}
function blessingDeckCount(deck,now){
  return (deck||[]).filter(function(idx){return isBlessedSpecies(idx,now);}).length;
}
function blessingRateMul(idx,deck){
  var b=weeklyBlessing();
  if(b.modifier.id!=="acceleration"||!isBlessedSpecies(idx))return 1;
  return 1+(30+2.5*blessingDeckCount(deck))/100;
}
function blessingCritChance(idx,deck){
  var b=weeklyBlessing();
  if(b.modifier.id!=="critChance"||!isBlessedSpecies(idx))return 0;
  return (7+0.5*blessingDeckCount(deck))/100;
}
function blessingManaMul(deck){
  var b=weeklyBlessing();
  if(b.modifier.id!=="multiplication")return 1;
  var dmg=(deck||[]).filter(function(idx){
    return isBlessedSpecies(idx)&&SPECIES[idx].cat==="dano";}).length;
  if(!dmg)return 1;
  return 1+(30+5*blessingDeckCount(deck))/100;
}
function blessingMergeMana(idx,resultStage){
  var b=weeklyBlessing();
  if(b.modifier.id!=="cashback"||!isBlessedSpecies(idx))return 0;
  return 50*Math.max(1,(resultStage|0)+1);
}
function blessingSummonMana(idx){
  var b=weeklyBlessing();
  if(b.modifier.id!=="startingMana"||!isBlessedSpecies(idx))return 0;
  return 50;
}
function blessingText(deck){
  var b=weeklyBlessing(), n=blessingDeckCount(deck||META.deck);
  return b.modifier.icon+" "+b.modifier.name+": "+b.modifier.text(n);
}

/* ================= CRÍTICO DA CONTA (2.19) =================
   Percentual global da coleção (selo no menu de Cartas): NÃO é
   chance — é o bônus de dano crítico. Sobe ao subir o nível das
   cartas (tabela clássica adaptada: comum maxada +45%, rara
   +59%, épica +77%, lendária +105% a partir do Nv. 7) e dos
   heróis (a cada 4 níveis). Carta nova no nível inicial = +0.
   Em batalha a chance é separada e pequena (base 7% + talentos/
   itens/elemento da semana/herói) e o acerto crítico causa
   dano × (1 + crítico da conta/100 + bônus em batalha). */
var BASE_CRIT_CHANCE=0.07;
var ACCOUNT_CRIT_INCREMENTS={
  /* índice 0 = subir do nível inicial p/ o seguinte */
  comum:   [1,2,2,2,3,3,4,4,4,4,4,4,4,4],          /* soma 45 */
  raro:    [2,3,3,4,4,4,4,5,5,5,5,5,5,5],          /* soma 59 */
  epico:   [5,5,5,5,5,5,5,6,6,6,6,6,6,6],          /* soma 77 */
  lendario:[10,11,12,13,14,15,15,15]                /* 7->15, soma 105 */
};
var ACCOUNT_CRIT_HERO_STEP={comum:2,raro:3,epico:4,lendario:6};
var ACCOUNT_CRIT_CAP=3600;
function accountCritForCard(rarity,level,unlocked){
  if(!unlocked)return 0;
  var table=ACCOUNT_CRIT_INCREMENTS[rarity]||ACCOUNT_CRIT_INCREMENTS.comum;
  var start=rarity==="lendario"?LEGENDARY_START_LEVEL:1;
  var steps=Math.max(0,Math.min(table.length,(level|0)-start)), sum=0;
  for(var i=0;i<steps;i++)sum+=table[i];
  return sum;
}
function accountCritForHero(hero,level,unlocked){
  if(!unlocked||!hero)return 0;
  return Math.floor(Math.max(0,level|0)/4)*
    (ACCOUNT_CRIT_HERO_STEP[hero.rarity]||2);
}
function accountCrit(){
  var sum=0;
  SPECIES.forEach(function(sp,idx){
    if(sp.removed)return;
    var st=META.cards[idx];
    if(st)sum+=accountCritForCard(sp.rarity,st.level,st.unlocked);
  });
  HEROES.forEach(function(h){
    var st=META.heroes[h.id];
    if(st)sum+=accountCritForHero(h,st.level,st.unlocked);
  });
  return Math.min(ACCOUNT_CRIT_CAP,sum);
}
function normalizeAccountCrit(v){
  v=+v; return isFinite(v)?Math.max(0,Math.min(ACCOUNT_CRIT_CAP,Math.round(v))):0;
}
/* Crítico simulado do bot conforme a arena (coleção típica de
   quem joga nela); prestígio continua subindo devagar. */
function botAccountCrit(arenaN){
  var table=[0,50,120,220,350,500,650,800,950,1100,1300];
  var n=Math.max(1,arenaN|0||1);
  if(n<table.length)return table[n];
  return Math.min(ACCOUNT_CRIT_CAP,1300+(n-10)*50);
}
function critDamageMul(accountCritPct,extraBonus){
  return 1+normalizeAccountCrit(accountCritPct)/100+(extraBonus||0);
}

/* ================= TELA: ITENS DO HERÓI ================= */
var heroItemsFilter="all", heroItemsSelected=null;
/* ctx (opcional): contagens pré-computadas do desenho da grade
   — cópias livres por tipo|raridade e material — para não
   varrer o inventário inteiro para cada cartão. */
function heroItemProgress(it,ctx){
  var copies;
  if(ctx){
    copies=(ctx.freeCopies[it.type+"|"+it.rarity]||0)-
      (ctx.owners[it.uid]?0:1);
    if(copies<0)copies=0;
  }else copies=equipmentCopies(it).length;
  var forge=ctx?ctx.forge:forgeMaterial();
  var cost=equipmentLevelCost(it);
  if(cost)return {have:copies,need:cost.copies,label:copies+"/"+cost.copies,
    ready:copies>=cost.copies&&forge>=cost.forge};
  var rc=equipmentRarityCost(it);
  if(rc)return {have:copies,need:1,label:copies+"/1",
    ready:copies>=1&&forge>=rc.forge&&META.coins>=rc.gold};
  return {have:copies,need:0,label:"MAX",ready:false};
}
function renderHeroItems(){
  var el=$("heroItemsBody"); if(!el)return;
  ensureEquipment();
  var owners=equipmentOwnerMap();
  var freeCopies={};
  META.equipment.items.forEach(function(it){
    if(owners[it.uid])return;
    var k=it.type+"|"+it.rarity;
    freeCopies[k]=(freeCopies[k]||0)+1;
  });
  var ctx={owners:owners,freeCopies:freeCopies,forge:forgeMaterial()};
  var items=META.equipment.items.slice().sort(function(a,b){
    var order={lendario:0,epico:1,raro:2,comum:3};
    return (owners[b.uid]?1:0)-(owners[a.uid]?1:0)||
      order[a.rarity]-order[b.rarity]||b.level-a.level||a.name.localeCompare(b.name);
  }).filter(function(it){return heroItemsFilter==="all"||it.slot===heroItemsFilter;});
  if(!items.some(function(it){return it.uid===heroItemsSelected;}))
    heroItemsSelected=items.length?items[0].uid:null;
  var sel=heroItemsSelected?equipmentByUid(heroItemsSelected):null;
  var hero=heroById(META.heroId), owner=sel?owners[sel.uid]||null:null;
  var levelCost=sel?equipmentLevelCost(sel):null;
  var rarityCost=sel?equipmentRarityCost(sel):null;
  var detail="";
  if(sel){
    detail='<div class="hero-item-detail r-'+sel.rarity+'">'+
      '<span class="hero-item-detail-icon">'+sel.icon+'</span><div class="hero-item-detail-main">'+
      '<b>'+sel.name+' · Nv. '+sel.level+'</b>'+
      '<span>'+equipmentBonusText(sel)+'</span>'+
      '<span>'+(owner?"✓ Deck "+owner.decks.join("·")+" · "+owner.name:"Não equipado")+
      '</span></div>'+
      '<div class="hero-item-actions">'+
      (owner&&owner.decks.indexOf(META.activeDeck+1)>=0
        ?'<button type="button" class="btn small secondary" data-item-unequip="1">Tirar do Deck '+(META.activeDeck+1)+'</button>'
        :'<button type="button" class="btn small green" data-item-equip="1">Equipar no Deck '+(META.activeDeck+1)+'</button>')+
      (levelCost?'<button type="button" class="btn small" data-item-level="1"'+
        (heroItemProgress(sel,ctx).ready?"":" disabled")+'>⬆ Nv. '+(sel.level+1)+
        ' · ×'+levelCost.copies+' · 🔨'+levelCost.forge+'</button>':"")+
      (!levelCost&&rarityCost?'<button type="button" class="btn small gold" data-item-rarity="1"'+
        (heroItemProgress(sel,ctx).ready?"":" disabled")+'>⬆ Raridade · ×1 · 🔨'+
        rarityCost.forge+' · 🪙'+formatNumber(rarityCost.gold)+'</button>':"")+
      '</div></div>';
  }
  el.innerHTML=
    '<div class="hero-items-top"><b>Deck '+(META.activeDeck+1)+' · ⭐ '+hero.name+
    ' · Itens: '+META.equipment.items.length+'/300</b>'+
    '<span>🔨 '+formatNumber(ctx.forge)+'</span><span>🪙 '+formatNumber(META.coins)+'</span>'+
    '<button type="button" class="btn small green" id="craftEquipmentBtn"'+
    (ctx.forge>=EQUIP_FORGE_CRAFT.material&&META.coins>=EQUIP_FORGE_CRAFT.gold?"":" disabled")+
    '>🔨 Fabricar · 100 + 🪙'+formatNumber(EQUIP_FORGE_CRAFT.gold)+'</button></div>'+
    '<div class="hero-items-filters">'+
    [["all","Todos"],["weapon","🗡️"],["armor","🛡️"],["accessory","🔮"]].map(function(f){
      return '<button type="button" class="hero-items-filter'+(heroItemsFilter===f[0]?" on":"")+
        '" data-item-filter="'+f[0]+'">'+f[1]+'</button>';
    }).join("")+'</div>'+detail+
    (items.length?'<div class="hero-items-grid">'+items.map(function(it){
      var pr=heroItemProgress(it,ctx), eq=!!owners[it.uid];
      var max=it.level>=EQUIP_RARITIES[it.rarity].maxLevel;
      return '<button type="button" class="hero-item-card r-'+it.rarity+
        (it.uid===heroItemsSelected?" selected":"")+'" data-item-uid="'+it.uid+'"'+
        ' aria-label="'+it.name+' nível '+it.level+'">'+
        '<span class="hero-item-gem">◆</span>'+
        '<span class="hero-item-icon">'+it.icon+'</span>'+
        (eq?'<span class="hero-item-equipped">✓</span>':"")+
        '<span class="hero-item-level">'+(max&&!EQUIP_RARITIES[it.rarity].next?"MAX":"Nv. "+it.level)+'</span>'+
        '<span class="hero-item-progress'+(pr.ready?" ready":"")+'">⬆ '+pr.label+'</span></button>';
    }).join("")+'</div>'
    :'<p class="prog-note">Nenhum item ainda. Fabrique com 🔨 ou ganhe em baús e recompensas.</p>');
  el.querySelectorAll("[data-item-filter]").forEach(function(b){
    b.addEventListener("click",function(){heroItemsFilter=b.getAttribute("data-item-filter");renderHeroItems();});
  });
  el.querySelectorAll("[data-item-uid]").forEach(function(b){
    b.addEventListener("click",function(){heroItemsSelected=+b.getAttribute("data-item-uid");renderHeroItems();});
  });
  var craft=$("craftEquipmentBtn");
  if(craft)craft.addEventListener("click",function(){
    var res=craftEquipment();
    if(res.ok){heroItemsSelected=res.item.uid;toast("🔨 "+equipmentLabel(res.item));sfx("chest");}
    else toast("🔨 "+res.reason);
    renderMeta();SaveManager.persistLocal();
  });
  var eqBtn=el.querySelector("[data-item-equip]");
  if(eqBtn)eqBtn.addEventListener("click",function(){
    if(sel&&equipItem(hero.id,sel.uid)){toast("🎒 Equipado no Deck "+(META.activeDeck+1));sfx("coin");}
    renderMeta();SaveManager.persistLocal();
  });
  var unBtn=el.querySelector("[data-item-unequip]");
  if(unBtn)unBtn.addEventListener("click",function(){
    if(sel)unequipItem(hero.id,sel.slot);
    renderMeta();SaveManager.persistLocal();
  });
  var lvBtn=el.querySelector("[data-item-level]");
  if(lvBtn)lvBtn.addEventListener("click",function(){
    var res=upgradeEquipmentLevel(sel.uid);
    toast(res.ok?"⬆ "+equipmentLabel(res.item):"⬆ "+res.reason);
    if(res.ok)sfx("chest");
    renderMeta();SaveManager.persistLocal();
  });
  var raBtn=el.querySelector("[data-item-rarity]");
  if(raBtn)raBtn.addEventListener("click",function(){
    var res=upgradeEquipmentRarity(sel.uid);
    toast(res.ok?"⬆ "+equipmentLabel(res.item):"⬆ "+res.reason);
    if(res.ok)sfx("chest");
    renderMeta();SaveManager.persistLocal();
  });
}
function progressionBadges(){
  ensureProgression();
  return {missions:claimableMissions(),pass:claimablePassLevels(),
    trophies:window.claimableTrophyMilestones?claimableTrophyMilestones().length:0,
    career:window.careerClaimable?careerClaimable():0};
}
