/* Monstros e chefes dos andares do Cooperativo: elenco do qual
   cada andar tira seu conjunto FIXO de chefes (determinístico em
   js/coop.js — mesmos chefes toda vez que abrir/jogar o andar,
   mostrados na sala) e tipos que liberam conforme o andar sobe.
   As ondas em si são montadas em js/coop.js (seed da dupla).

   HABILIDADES DOS CHEFES (1.81 + 2.03): cada chefe do elenco tem uma
   habilidade própria que atrapalha o dono do fluxo dele enquanto
   estiver vivo — vale para os DOIS lotes (o chefe do seu fluxo
   ataca o seu tabuleiro; o do parceiro, o dele; a ajuda mútua
   continua só na faixa do meio). Bot aliado sofre igual e o
   online sincroniza pelo snapshot (marcas nas unidades + ícone
   do chefe). Andares altos combinam uma SEGUNDA habilidade no chefão
   final a partir do Andar 8. Os chefes do andar são TODOS
   chefes de verdade (kind "boss", tiram 2 corações): mini-chefes
   são outro elenco (COOP_MINIBOSSES), vêm nas ondas normais
   junto dos monstros e NÃO contam na conta de chefes do andar.
   O motor recebe um adaptador `side` (getBoard/setBoard/deck/
   cardLevels/placeUnit/spawnMinion/float/burst/unitPos) montado
   em js/coop.js para jogador e parceiro — mesma regra dos dois
   lados. */

var COOP_BOSS_ABILITIES={
  domador:{icon:"🐾",ability:"Domador de Feras",short:"Invoca filhotes",
    cooldown:9,firstDelay:4,
    desc:"HP enorme e, a cada 9s, invoca 3 filhotes selvagens junto dele."},
  gelo:{icon:"❄️",ability:"Pedras de Gelo",short:"Congela 2",
    cooldown:10,firstDelay:5,
    desc:"A cada 10s, invoca duas pedras de gelo que congelam 2 Pokémon: não atacam nem fundem até o chefe ser derrotado ou alcançar o portal. Se ele viver, pode congelar o lote inteiro."},
  bedlam:{icon:"🌀",ability:"Vendaval Caótico",short:"Embaralha o lote",
    cooldown:14,firstDelay:6,
    desc:"A cada 14s, embaralha as posições dos Pokémon do lote."},
  feiticeiro:{icon:"☄️",ability:"Feitiçaria Ancestral",short:"Meteorito",
    cooldown:8,firstDelay:5,
    desc:"Marca um Pokémon e lança um meteorito nele em 3,5s: fundir ou mover a marcada antes salva. Também se cura e apaga lentidões/efeitos dele e dos monstros do fluxo."},
  tribunal:{icon:"⚖️",ability:"Julgamento",short:"Fusão −1 em metade",
    cooldown:16,firstDelay:7,
    desc:"Ignora lentidão e atordoamento. A cada 16s, seleciona metade dos Pokémon e reduz a fusão deles em 1."},
  grandemestre:{icon:"🎓",ability:"Lição do Mestre",short:"Marca p/ fundir",
    cooldown:18,firstDelay:8,
    desc:"Marca um Pokémon por 6s: se você não fundir a marcada antes, ele força a fusão dela, ganha resistência e chama mais monstros. Fundir a marcada evita."},
  marionetista:{icon:"🧵",ability:"Fios Invisíveis",short:"Desloca e drena",
    cooldown:11,firstDelay:6,
    desc:"A cada 11s, desloca os Pokémon uma casa; alternando, reduz o nível de mana de todas as cartas em 1."},
  assassino:{icon:"🗡️",ability:"Golpe Furtivo",short:"Fusão −1 rápido",
    cooldown:6,firstDelay:4,
    desc:"Rápido. A cada 6s, golpeia um Pokémon: fusão −1 (fusão 1 é eliminada)."},
  sacerdote:{icon:"🔮",ability:"Selo Amaldiçoado",short:"Dano vira cura",
    cooldown:13,firstDelay:6,
    desc:"A cada 13s, sela um Pokémon aleatório por 8s: o dano dele cura o chefe em vez de ferir. Ao morrer, sela 2 de uma vez."},
  pudim:{icon:"🍮",ability:"Rei Pudim",short:"Divide e baba",
    cooldown:10,firstDelay:5,
    desc:"HP imenso. Ao morrer, divide-se em dois pudins menores (e de novo, com teto). A cada 10s, solta baba em 3 Pokémon: velocidade de ataque pela metade por 6s."},
  virus:{icon:"🦠",ability:"Infecção",short:"Infecta e espalha",
    cooldown:9,firstDelay:5,
    desc:"A cada 9s, infecta um Pokémon: ele ataca 60% mais devagar por 8s e a infecção se espalha para os vizinhos. Fundir o infectado cura na hora."},
  reimacaco:{icon:"🐒",ability:"Cajado Giratório",short:"Atordoa e rebaixa",
    cooldown:11,firstDelay:5,
    desc:"Não pode ser atordoado. A cada 11s, gira o cajado: atordoa 3 Pokémon por 2,5s e um deles perde 1 de fusão (fusão 1 é eliminada)."},
  kitsune:{icon:"🦊",ability:"Portal Ilusório",short:"Invoca outro chefe",
    cooldown:16,firstDelay:8,
    desc:"A cada 16s, abre um portal e invoca outro chefe ilusório com parte da vida dela. Derrube a Kitsune antes do próximo portal."},
  cavaleiro:{icon:"🛡️",ability:"Escudo Espectral",short:"Escudo e investida",
    cooldown:10,firstDelay:5,
    desc:"A cada 10s, levanta o Escudo Espectral por 3s: recebe 60% menos dano e ignora controle, e avança em investida. Guarde o dano forte para quando o escudo cair."}
};
var COOP_ABILITY_ORDER=["domador","gelo","bedlam","feiticeiro",
  "tribunal","grandemestre","marionetista","assassino","sacerdote",
  "pudim","virus","reimacaco","kitsune","cavaleiro"];

var COOP_BOSSES=[
  {name:"Pidgeot Selvagem",dex:18,type:"flying",ability:"bedlam"},
  {name:"Venusaur Ancião",dex:3,type:"plant",ability:"domador"},
  {name:"Gyarados Furioso",dex:130,type:"water",ability:"assassino"},
  {name:"Onix Gigante",dex:95,type:"rock",ability:"domador"},
  {name:"Gengar Sombrio",dex:94,type:"ghost",ability:"sacerdote"},
  {name:"Charizard Selvagem",dex:6,type:"fire",ability:"feiticeiro"},
  {name:"Lapras Glacial",dex:131,type:"ice",ability:"gelo"},
  {name:"Snorlax Faminto",dex:143,type:"normal",ability:"pudim"},
  {name:"Muk Tóxico",dex:89,type:"poison",ability:"pudim"},
  {name:"Zapdos",dex:145,type:"electric",ability:"tribunal"},
  {name:"Articuno",dex:144,type:"ice",ability:"gelo"},
  {name:"Dragonite Feroz",dex:149,type:"dragon",ability:"grandemestre"},
  {name:"Mewtwo",dex:150,type:"psychic",ability:"marionetista"},
  {name:"Arbok Pestilenta",dex:24,type:"poison",ability:"virus"},
  {name:"Mankey Rei",dex:56,type:"fighting",ability:"reimacaco"},
  {name:"Ninetales Kitsune",dex:38,type:"fire",ability:"kitsune"},
  {name:"Cubone Cavaleiro",dex:104,type:"ground",ability:"cavaleiro"}
];

/* ===== MINI-CHEFES (2.03) =====
   Não são chefes do andar: vêm NAS ONDAS NORMAIS, misturados
   aos monstros, com bem mais HP que um monstro comum (e mais
   que um tanque), tiram 1 coração se passarem e têm habilidade
   própria. Valem no cooperativo, na campanha e nas levas do
   PvP (mesma spec dos dois lados). Morte instantânea nunca
   funciona neles; controle pega com resistência (js/battle.js). */
var COOP_MINIBOSSES=[
  {id:"estandarte",name:"Chansey Estandarte",dex:113,type:"normal",
   icon:"🚩",ability:"Estandarte Protetor",short:"−70% dano crítico ao redor",
   desc:"Aura: monstros perto dela recebem 70% menos dano crítico. Derrube ela primeiro para liberar o crítico no grupo."},
  {id:"redemoinho",name:"Dragonair Redemoinho",dex:147,type:"dragon",
   icon:"🌪️",ability:"Redemoinho",short:"Tornado imune a controle",
   desc:"Periodicamente vira tornado por 3,5s: acelera a si e aos monstros próximos e fica imune a todo controle durante isso."},
  {id:"queimadura",name:"Magmar Incendiário",dex:126,type:"fire",
   icon:"🔥",ability:"Queimadura",short:"Queima e rebaixa",
   desc:"A cada 7s, cospe fogo num Pokémon: ele ataca devagar por 6s e perde 1 de fusão quando a queima termina. Ao morrer, incendeia outro."},
  {id:"cartomante",name:"Kadabra Cartomante",dex:64,type:"psychic",
   icon:"🔮",ability:"Destino Selado",short:"Protege de morte instantânea",
   desc:"Protege os monstros ao redor contra morte instantânea (com janelas em que a proteção drena e cai). Ela mesma nunca morre de uma vez."}
];
function coopMinibossById(id){
  for(var i=0;i<COOP_MINIBOSSES.length;i++)
    if(COOP_MINIBOSSES[i].id===id)return COOP_MINIBOSSES[i];
  return null;
}
/* Spec de mini-chefe para uma onda/leva: HP bem acima do monstro
   comum da mesma onda (hpMul sobre o HP base da onda). */
function coopMinibossSpec(index,hpMul,baseHp,speedMul,progress){
  var def=COOP_MINIBOSSES[((index|0)%COOP_MINIBOSSES.length+
    COOP_MINIBOSSES.length)%COOP_MINIBOSSES.length];
  return {type:def.type,name:def.name,dex:def.dex,kind:"miniboss",
    hp:baseHp*(hpMul||9),speed:34*(speedMul||1),
    reward:manaRewardForKind("miniboss",progress||0),leak:1,
    size:38,miniKind:def.id,abilityIcon:def.icon,
    abilityLabel:def.ability,abilityShort:def.short,
    abilityDesc:def.desc};
}
/* Tornado do Redemoinho: ciclo de 9s, 3,5s ativo (a partir de
   4s de vida). Função do relógio da partida — igual nas visões. */
function minibossTornadoActive(e,time){
  if(!e||e.miniKind!=="redemoinho")return false;
  var t=(time||0)-(e.spawnedAt||0);
  return t>=4&&((t-4)%9)<3.5;
}
/* Escudo do Cavaleiro / investida do Julgamento: janelas pelo
   relógio, para controle e velocidade lerem o mesmo estado. */
function bossShieldActive(e,time){
  if(!e||!e.coopAbilityIds||e.coopAbilityIds.indexOf("cavaleiro")<0)
    return false;
  return time<(e.shieldUntil||0);
}
function bossDashActive(e,time){
  if(!e||!e.coopAbilityIds)return false;
  if(e.coopAbilityIds.indexOf("cavaleiro")>=0&&bossShieldActive(e,time))
    return true;
  if(e.coopAbilityIds.indexOf("tribunal")>=0){
    var t=(time||0)-(e.spawnedAt||0);
    return t>=6&&(t%8)<1.6; /* investida: ignora lentidão/atordoamento */
  }
  return false;
}
/* Aura do Estandarte: algum mini-chefe estandarte vivo perto. */
function minibossCritAura(enemies,e){
  if(!enemies||!e)return false;
  return enemies.some(function(o){
    return o&&!o.dead&&o.miniKind==="estandarte"&&
      (o.side===undefined||e.side===undefined||o.side===e.side)&&
      Math.hypot((o.x||0)-(e.x||0),(o.y||0)-(e.y||0))<170;
  });
}
/* Proteção da Cartomante: ativa em janelas de 7s com 3s de dreno. */
function minibossInstantProtect(enemies,e,time){
  if(!enemies||!e)return false;
  return enemies.some(function(o){
    if(!o||o.dead||o.miniKind!=="cartomante")return false;
    if(o.side!==undefined&&e.side!==undefined&&o.side!==e.side)
      return false;
    var t=(time||0)-(o.spawnedAt||0);
    if((t%10)>=7)return false; /* janela de dreno: proteção cai */
    return Math.hypot((o.x||0)-(e.x||0),(o.y||0)-(e.y||0))<190;
  });
}
/* Queimadura do Magmar: cospe a cada 7s num Pokémon do lote;
   ao expirar, a unidade perde 1 de fusão (resolvido no motor). */
function minibossBurnUnit(side,u,time,rng){
  if(!u||u.iceFrozen||time<(u.burnUntil||0))return false;
  u.burnUntil=time+6;u.burnDemote=true;
  coopUnitFloat(side,u,"🔥 Queimando!","#ffb03c");
  return true;
}
function stepMinibossAbilities(side,enemies,time,rng){
  if(!side||!enemies)return;
  rng=rng||Math.random;
  /* Queima vencida: perde 1 de fusão (fusão 1 é eliminada). */
  coopBoardUnits(side.getBoard()).forEach(function(u){
    if(u.burnDemote&&time>=(u.burnUntil||0)){
      u.burnDemote=false;
      if(u.stage>0){coopDemoteUnit(u);
        coopUnitFloat(side,u,"🔥 Queima: fusão −1","#ffb03c");}
      else coopDestroyUnit(side,u,"🔥 Queimou!","#ffb03c");
    }
    /* Infecção vencida sem fundir: continua podendo reinfectar. */
    if(u.virusUntil&&time>=u.virusUntil)u.virusUntil=0;
  });
  enemies.slice().forEach(function(e){
    if(e.dead||e.hp<=0||e.miniKind!=="queimadura")return;
    if(side.name&&e.side&&e.side!==side.name)return;
    if(e.nextSpitAt===undefined)e.nextSpitAt=time+4;
    if(time<e.nextSpitAt)return;
    e.nextSpitAt=time+7;
    var cands=coopBoardUnits(side.getBoard()).filter(function(u){
      return !u.iceFrozen&&!(time<(u.burnUntil||0));});
    if(!cands.length)return;
    var victim=cands[Math.floor(rng()*cands.length)];
    if(minibossBurnUnit(side,victim,time,rng))
      coopBossFloat(side,e,"🔥 "+e.name+" incendiou um Pokémon!",
        "#ffb03c");
  });
}
function minibossOnDeath(side,e,time,rng){
  if(!side||!e||e.miniKind!=="queimadura")return;
  rng=rng||Math.random;
  var cands=coopBoardUnits(side.getBoard()).filter(function(u){
    return !u.iceFrozen&&!(time<(u.burnUntil||0));});
  if(cands.length)
    minibossBurnUnit(side,cands[Math.floor(rng()*cands.length)],time,rng);
}

/* Tipos que aparecem conforme o andar avança (só Kanto). */
function coopEnemyTypes(step){
  var types=["plant","water","rock"];
  if(step>=4)types.push("fire","electric");
  if(step>=7)types.push("ice","poison");
  if(step>=11)types.push("ghost","psychic","dragon");
  return types;
}

/* Habilidades de um chefe num andar: a dele + uma segunda nos
   andares altos (rotação determinística pela ordem das
   habilidades, sem repetir a principal). */
function coopBossAbilityIds(entry,kind,floor){
  var ids=[entry.ability];
  var f=floor|0;
  var second=kind==="boss"&&(f>=8||f>100);
  if(second){
    var idx=COOP_ABILITY_ORDER.indexOf(entry.ability);
    var extra=COOP_ABILITY_ORDER[(idx+3+(f%4))%COOP_ABILITY_ORDER.length];
    if(extra!==entry.ability)ids.push(extra);
  }
  return ids;
}
function coopBossAbilityText(ids){
  return ids.map(function(id){
    var d=COOP_BOSS_ABILITIES[id];
    return d.icon+" "+d.ability+": "+d.desc;
  }).join(" ");
}
/* Campos que a spec do chefe carrega para spawnEnemy/HUD/sala. */
function coopBossSpecFields(entry,kind,floor){
  var ids=coopBossAbilityIds(entry,kind,floor);
  var main=COOP_BOSS_ABILITIES[ids[0]];
  return {coopBoss:true,coopAbilityIds:ids,coopFloor:floor|0,
    abilityIcon:ids.map(function(id){
      return COOP_BOSS_ABILITIES[id].icon;}).join(""),
    abilityLabel:main.ability,
    abilityShort:ids.map(function(id){
      return COOP_BOSS_ABILITIES[id].short;}).join(" + "),
    abilityDesc:coopBossAbilityText(ids)};
}
/* Estado inicial do chefe em campo (chamado por spawnEnemy). */
function coopBossInitEnemy(e,spec,time){
  e.coopAbilityIds=(spec.coopAbilityIds||[]).slice();
  e.coopFloor=spec.coopFloor||1;
  e.coopNextCast={};
  e.coopAbilityIds.forEach(function(id){
    e.coopNextCast[id]=(time||0)+
      (COOP_BOSS_ABILITIES[id].firstDelay||5);
  });
  e.coopCastCount=0;
  e.coopSplitGen=spec.coopSplitGen||0;
  e.coopDmgTakenMul=1;
  if(e.coopAbilityIds.indexOf("tribunal")>=0)e.coopResistControl=true;
  if(e.coopAbilityIds.indexOf("reimacaco")>=0)e.coopStunImmune=true;
  e.spawnedAt=time||0;
  if(e.coopAbilityIds.indexOf("assassino")>=0)e.speed*=1.18;
  if(e.coopAbilityIds.indexOf("domador")>=0||
     e.coopAbilityIds.indexOf("pudim")>=0){
    e.hp*=1.35;e.maxHp*=1.35; /* HP enorme/imenso da habilidade */
  }
}

function coopBoardUnits(board){
  return Object.keys(board||{}).map(function(k){return board[k];})
    .filter(function(u){return !!u;});
}
function coopShuffle(arr,rng){
  for(var i=arr.length-1;i>0;i--){
    var j=Math.floor(rng()*(i+1)),tmp=arr[i];arr[i]=arr[j];arr[j]=tmp;
  }
  return arr;
}
function coopDemoteUnit(u){
  if(!u||u.stage<=0)return false;
  u.stage--;u.pop=Math.max(u.pop||0,0.8);
  if(typeof zapdosDemoteUnit==="function")zapdosDemoteUnit(u);
  return true;
}
function coopDestroyUnit(side,u,text,color){
  var board=side.getBoard();
  if(board[u.c+","+u.r]!==u)return false;
  var eggStage=(typeof isRealPhoenixUnit==="function"&&
    isRealPhoenixUnit(u)&&!u.phoenixEgg)?u.stage:null;
  delete board[u.c+","+u.r];
  if(eggStage!==null&&side.placeUnit){
    var egg=side.placeUnit(u.c,u.r,phoenixSpeciesIdx(),eggStage);
    if(egg)egg.phoenixEgg=true;
    else if(board[u.c+","+u.r])board[u.c+","+u.r].phoenixEgg=true;
  }
  var pos=side.unitPos(u);
  side.burst(pos.x,pos.y,color||"#ff5d73",22);
  if(text)side.float(pos.x,pos.y-62,text,color||"#fda4af",16);
  if(side.clearSelection)side.clearSelection(u);
  return true;
}
/* Filhote/minion junto do chefe, no mesmo fluxo. HP proporcional
   ao chefe para escalar com o andar sem virar outro chefe. */
function coopSpawnMinions(side,boss,count,hpFrac,speedMul,dex,name){
  var alive=0;
  (side.enemies||[]).forEach(function(e){
    if(!e.dead&&e.coopMinionOf===boss)alive++;
  });
  var spawned=0;
  for(var i=0;i<count&&alive+spawned<9;i++){
    side.spawnMinion({
      type:boss.type,name:name||"Filhote Selvagem",
      dex:dex||boss.dex,kind:"normal",
      hp:Math.max(60,boss.maxHp*(hpFrac||0.016)),
      speed:boss.speed*(speedMul||1.45),
      reward:Math.max(2,Math.round((boss.reward||60)*0.02)),leak:1,size:19,
      side:boss.side,dist:Math.max(0,boss.dist-30-i*36),
      coopMinionOf:boss});
    spawned++;
  }
  return spawned;
}
function coopBossFloat(side,boss,text,color){
  side.float(boss.x,Math.max(30,boss.y-boss.size-46),text,
    color||"#fda4af",16);
}
function coopUnitFloat(side,u,text,color){
  var pos=side.unitPos(u);
  side.float(pos.x,pos.y-62,text,color||"#fda4af",15);
}

/* Marca pendente (meteorito / lição): resolve quando o prazo
   vence. Chefe morto cancela a marca (matar o chefe salva). */
function coopBossResolvePending(side,boss,time,rng){
  var p=boss.coopPending;
  if(!p||time<p.at)return;
  boss.coopPending=null;
  var board=side.getBoard();
  var u=p.unit;
  var stillThere=u&&board[u.c+","+u.r]===u;
  if(p.type==="meteor"){
    if(stillThere&&u.c===p.c&&u.r===p.r&&u.stage===p.stage){
      var pos=side.unitPos(u);
      side.burst(pos.x,pos.y,"#ff8c42",34);
      coopDestroyUnit(side,u,"☄️ Meteorito destruiu!","#ffb03c");
    }else if(stillThere){
      coopUnitFloat(side,u,"☄️ Escapou do meteorito!","#7bf0a8");
    }
    return;
  }
  if(p.type==="lesson"){
    if(!stillThere||u.stage!==p.stage){
      coopBossFloat(side,boss,"🎓 Lição evitada!","#7bf0a8");
      return;
    }
    var partner=coopBoardUnits(board).filter(function(o){
      return o!==u&&o.stage===u.stage&&u.stage<6&&!o.iceFrozen;
    })[0];
    if(partner){
      var c=u.c,r=u.r,stage=u.stage;
      var pc=partner.c,pr=partner.r;
      var plan=(typeof phoenixFusionPlan==="function")
        ?phoenixFusionPlan([u,partner]):null;
      delete board[u.c+","+u.r];
      delete board[partner.c+","+partner.r];
      var species=plan&&plan.forceSpecies!==null?plan.forceSpecies:
        side.deck[Math.floor(rng()*side.deck.length)];
      var result=side.placeUnit(c,r,species,stage+1)||board[c+","+r];
      if(side.onForcedFusion)side.onForcedFusion([u,partner],result,plan,pc,pr);
      else if(plan&&plan.eggStage!==null&&side.placeUnit){
        var egg2=side.placeUnit(pc,pr,phoenixSpeciesIdx(),plan.eggStage);
        if(egg2)egg2.phoenixEgg=true;
        else if(board[pc+","+pr])board[pc+","+pr].phoenixEgg=true;
      }
      var pos2=side.unitPos({c:c,r:r});
      side.burst(pos2.x,pos2.y,"#c9b8ff",26);
      side.float(pos2.x,pos2.y-62,"🎓 Fusão forçada!","#c9b8ff",16);
    }
    boss.coopDmgTakenMul=Math.max(0.55,(boss.coopDmgTakenMul||1)*0.85);
    boss.hp=Math.min(boss.maxHp,boss.hp+boss.maxHp*0.05);
    coopSpawnMinions(side,boss,4,0.014,1.4);
    coopBossFloat(side,boss,"🎓 "+boss.name+" ganhou resistência!",
      "#c9b8ff");
  }
}

function coopCurseUnits(side,boss,count,time,rng){
  var units=coopBoardUnits(side.getBoard()).filter(function(u){
    return !(u.cursedUntil>time)&&!u.iceFrozen;
  });
  coopShuffle(units,rng);
  var done=0;
  units.slice(0,count).forEach(function(u){
    u.cursedUntil=time+8;
    u.curseBoss=boss;
    coopUnitFloat(side,u,"🔮 Selo amaldiçoado!","#c9b8ff");
    done++;
  });
  if(done)coopBossFloat(side,boss,"🔮 "+boss.name+
    " selou "+done+" Pokémon: o dano dele cura o chefe!",
    "#c9b8ff");
  return done;
}

/* Congelamento das Pedras de Gelo (1.86): a carta fica presa no
   gelo (não ataca, não funde) até o chefe que a congelou ser
   derrotado ou alcançar o portal. Enquanto ele viver, cada
   conjuração congela mais 2 — pode congelar o lote inteiro. */
function coopIceFrozen(u){return !!(u&&u.iceFrozen);}
function coopReleaseIceFrozen(side,boss,quiet){
  if(!side||!boss)return 0;
  var done=0;
  coopBoardUnits(side.getBoard()).forEach(function(u){
    if(u.iceFrozen&&u.iceFrozenBoss===boss){
      u.iceFrozen=false;u.iceFrozenBoss=null;
      u.pop=Math.max(u.pop||0,0.8);
      if(!quiet)coopUnitFloat(side,u,"❄️ Descongelou!","#bae6fd");
      done++;
    }
  });
  return done;
}
/* Rede de segurança: chefe morto ou fora de campo (vazou pelo
   portal) libera as congeladas dele na hora. */
function coopSweepIceFrozen(side,enemies){
  coopBoardUnits(side.getBoard()).forEach(function(u){
    if(!u.iceFrozen)return;
    var boss=u.iceFrozenBoss;
    if(!boss||boss.dead||boss.hp<=0||
       (enemies&&enemies.indexOf(boss)<0)){
      u.iceFrozen=false;u.iceFrozenBoss=null;
      u.pop=Math.max(u.pop||0,0.8);
      coopUnitFloat(side,u,"❄️ Descongelou!","#bae6fd");
    }
  });
}

function coopCastBossAbility(side,boss,id,time,rng){
  var def=COOP_BOSS_ABILITIES[id];
  var strong=boss.kind==="boss";
  var board=side.getBoard();
  var units=coopBoardUnits(board);
  boss.coopCastCount=(boss.coopCastCount||0)+1;
  if(id==="domador"){
    var n=coopSpawnMinions(side,boss,strong?4:3,0.016,1.45);
    if(n)coopBossFloat(side,boss,def.icon+" "+boss.name+
      " invocou filhotes!","#ffb03c");
  }else if(id==="gelo"){
    /* Duas pedras de gelo: congelam 2 cartas ainda livres. Ficam
       congeladas até este chefe morrer ou alcançar o portal —
       se ele viver, as próximas conjurações congelam o resto. */
    var awake=units.filter(function(u){return !u.iceFrozen;});
    coopShuffle(awake,rng);
    var count=Math.min(2,awake.length),done=0,shielded=0;
    for(var i=0;i<count;i++){
      var victim=awake[i];
      if(typeof consumeEngineerShield==="function"&&
         consumeEngineerShield(victim)){
        shielded++;
        coopUnitFloat(side,victim,"🛡️ Escudo quebrou o gelo!","#bdeaff");
        continue;
      }
      victim.iceFrozen=true;
      victim.iceFrozenBoss=boss;
      victim.pop=Math.max(victim.pop||0,0.7);
      var vpos=side.unitPos(victim);
      side.burst(vpos.x,vpos.y,"#7dd3fc",20);
      coopUnitFloat(side,victim,"🧊 Congelado!","#bae6fd");
      done++;
    }
    if(done||shielded)coopBossFloat(side,boss,def.icon+" "+
      boss.name+" invocou pedras de gelo: "+done+
      " congelado(s) até ele cair ou passar!","#bae6fd");
  }else if(id==="bedlam"){
    var movable=units.filter(function(u){return !u.iceFrozen;});
    if(movable.length<2)return;
    var cells=movable.map(function(u){return [u.c,u.r];});
    coopShuffle(cells,rng);
    var newBoard={};
    units.filter(function(u){return u.iceFrozen;}).forEach(function(u){
      newBoard[u.c+","+u.r]=u;});
    movable.forEach(function(u,idx){
      u.c=cells[idx][0];u.r=cells[idx][1];
      u.pop=Math.max(u.pop||0,0.8);
      newBoard[u.c+","+u.r]=u;
    });
    side.setBoard(newBoard);
    if(side.clearSelection)side.clearSelection();
    coopBossFloat(side,boss,def.icon+" "+boss.name+
      " embaralhou o lote!","#7dd3fc");
  }else if(id==="feiticeiro"){
    var phase=boss.coopCastCount%3;
    if(phase===1&&units.length&&!boss.coopPending){
      var meteorCands=units.filter(function(u){return !u.iceFrozen;});
      if(!meteorCands.length)return;
      var target=meteorCands[Math.floor(rng()*meteorCands.length)];
      target.meteorMarkUntil=time+3.5;
      boss.coopPending={type:"meteor",unit:target,at:time+3.5,
        c:target.c,r:target.r,stage:target.stage};
      coopUnitFloat(side,target,"☄️ Meteorito a caminho — funda!",
        "#ffb03c");
    }else if(phase===2){
      var heal=boss.maxHp*(strong?0.04:0.03);
      boss.hp=Math.min(boss.maxHp,boss.hp+heal);
      coopBossFloat(side,boss,def.icon+" "+boss.name+
        " restaurou a própria vida!","#7bf0a8");
    }else{
      var cleaned=0;
      (side.enemies||[]).forEach(function(e){
        if(e.dead||e.side!==boss.side)return;
        if(time<e.slowUntil||time<e.stunUntil||
           (e.dots&&e.dots.length)||time<(e.frostSlowUntil||0)){
          e.slowUntil=0;e.slowFactor=1;e.stunUntil=0;e.dots=[];
          e.frostSlowUntil=0;e.frostStacks=0;e.frostUntil=0;
          e.vulnUntil=0;e.vulnStacks=0;cleaned++;
        }
      });
      coopBossFloat(side,boss,def.icon+" "+boss.name+
        " neutralizou os efeitos! ("+cleaned+")","#c9b8ff");
    }
  }else if(id==="tribunal"){
    var cands=units.filter(function(u){return u.stage>0&&!u.iceFrozen;});
    if(!cands.length)return;
    coopShuffle(cands,rng);
    var take=Math.max(1,Math.ceil(units.length/2));
    var demoted=0;
    cands.slice(0,take).forEach(function(u){
      if(coopDemoteUnit(u)){
        demoted++;
        coopUnitFloat(side,u,"⚖️ Fusão −1","#fda4af");
      }
    });
    if(demoted)coopBossFloat(side,boss,def.icon+" Julgamento: "+
      demoted+" Pokémon com fusão −1!","#fda4af");
  }else if(id==="grandemestre"){
    var lessonCands=units.filter(function(u){return !u.iceFrozen;});
    if(!lessonCands.length||boss.coopPending)return;
    var marked=lessonCands[Math.floor(rng()*lessonCands.length)];
    marked.fusionMarkUntil=time+6;
    boss.coopPending={type:"lesson",unit:marked,at:time+6,
      c:marked.c,r:marked.r,stage:marked.stage};
    coopUnitFloat(side,marked,"🎓 Funda esta em 6s!","#c9b8ff");
  }else if(id==="marionetista"){
    if(boss.coopCastCount%2===0){
      var lowered=0;
      (side.deck||[]).forEach(function(idx){
        if(typeof isFurySpecies==="function"&&isFurySpecies(idx))return;
        if(typeof isMonkSpecies==="function"&&isMonkSpecies(idx))return;
        if(typeof isSummonerSpecies==="function"&&
           isSummonerSpecies(idx))return;
        if(typeof isGenesectSpecies==="function"&&
           isGenesectSpecies(idx))return;
        var lvl=side.cardLevels[idx]||1;
        if(lvl>1){side.cardLevels[idx]=lvl-1;lowered++;}
      });
      if(side.onCardLevelsChanged)side.onCardLevelsChanged();
      coopBossFloat(side,boss,def.icon+" "+boss.name+
        (lowered?" baixou o nível de mana de todas as cartas!"
                :" puxou os fios (cartas já no L.1)!"),"#f9a8d4");
    }else{
      var moved=0;
      coopShuffle(units.filter(function(u){return !u.iceFrozen;}),rng).forEach(function(u){
        var b=side.getBoard();
        if(b[u.c+","+u.r]!==u)return;
        var dirs=coopShuffle([[1,0],[-1,0],[0,1],[0,-1]],rng);
        for(var d=0;d<dirs.length;d++){
          var nc=u.c+dirs[d][0],nr=u.r+dirs[d][1];
          if(nc<0||nc>=5||nr<0||nr>=3)continue;
          if(b[nc+","+nr])continue;
          delete b[u.c+","+u.r];
          u.c=nc;u.r=nr;u.pop=Math.max(u.pop||0,0.8);
          b[nc+","+nr]=u;
          if(typeof revertMimeCopy==="function")revertMimeCopy(u);
          moved++;
          break;
        }
      });
      if(side.clearSelection)side.clearSelection();
      coopBossFloat(side,boss,def.icon+" "+boss.name+
        " deslocou "+moved+" Pokémon!","#f9a8d4");
    }
  }else if(id==="assassino"){
    var preyCands=units.filter(function(u){return !u.iceFrozen;});
    if(!preyCands.length)return;
    var prey=preyCands[Math.floor(rng()*preyCands.length)];
    prey.assassinMarkUntil=time+1.2;
    if(prey.stage>0){
      coopDemoteUnit(prey);
      coopUnitFloat(side,prey,"🗡️ Fusão −1","#fda4af");
    }else{
      coopDestroyUnit(side,prey,"🗡️ Eliminado!","#fda4af");
    }
    coopBossFloat(side,boss,def.icon+" "+boss.name+
      " golpeou um Pokémon!","#fda4af");
  }else if(id==="sacerdote"){
    coopCurseUnits(side,boss,1,time,rng);
  }else if(id==="pudim"){
    var slimed=coopShuffle(units.filter(function(u){return !u.iceFrozen;}),rng).slice(0,strong?4:3);
    slimed.forEach(function(u){
      u.slimeUntil=time+6;
      coopUnitFloat(side,u,"🍮 Baba! Ataque lento","#fbcfe8");
    });
    if(slimed.length)coopBossFloat(side,boss,def.icon+" "+
      boss.name+" soltou baba em "+slimed.length+" Pokémon!",
      "#fbcfe8");
  }else if(id==="virus"){
    var healthy=units.filter(function(u){
      return !u.iceFrozen&&!(time<(u.virusUntil||0));});
    if(!healthy.length)return;
    coopShuffle(healthy,rng);
    var first=healthy[0], infected=[first];
    first.virusUntil=time+8;first.virusBoss=boss;
    coopUnitFloat(side,first,"🦠 Infectado!","#a3e635");
    /* Espalha para vizinhos ortogonais ainda saudáveis. */
    coopBoardUnits(board).forEach(function(u){
      if(u!==first&&!u.iceFrozen&&!(time<(u.virusUntil||0))&&
         Math.abs(u.c-first.c)+Math.abs(u.r-first.r)===1){
        u.virusUntil=time+8;u.virusBoss=boss;infected.push(u);
        coopUnitFloat(side,u,"🦠 Contágio!","#a3e635");
      }
    });
    coopBossFloat(side,boss,def.icon+" "+boss.name+
      " infectou "+infected.length+" Pokémon — funda para curar!",
      "#a3e635");
  }else if(id==="reimacaco"){
    var awake2=units.filter(function(u){return !u.iceFrozen;});
    if(!awake2.length)return;
    coopShuffle(awake2,rng);
    var hit=awake2.slice(0,strong?3:2);
    hit.forEach(function(u){
      u.frozenUntil=Math.max(u.frozenUntil||0,time+2.5);
      coopUnitFloat(side,u,"🐒 Atordoado!","#fbbf24");
    });
    var prey2=hit[0];
    if(prey2.stage>0){coopDemoteUnit(prey2);
      coopUnitFloat(side,prey2,"🐒 Fusão −1","#fda4af");}
    else coopDestroyUnit(side,prey2,"🐒 Eliminado!","#fda4af");
    coopBossFloat(side,boss,def.icon+" "+boss.name+
      " girou o cajado!","#fbbf24");
  }else if(id==="kitsune"){
    var aliveBosses=(side.enemies||[]).filter(function(e){
      return !e.dead&&e.kind==="boss"&&e.side===boss.side;}).length;
    if(aliveBosses>=3)return; /* teto: ela + 2 ilusões */
    var pool=COOP_BOSSES.filter(function(b){
      return b.ability!=="kitsune";});
    var summoned=pool[Math.floor(rng()*pool.length)];
    var fields=coopBossSpecFields(summoned,"boss",boss.coopFloor||1);
    side.spawnMinion(Object.assign({
      type:summoned.type,name:summoned.name+" Ilusório",
      dex:summoned.dex,kind:"boss",
      hp:boss.maxHp*0.38,speed:boss.speed*1.05,
      reward:Math.round((boss.reward||120)*0.5),leak:2,
      size:44,side:boss.side,dist:Math.max(0,boss.dist-60),
      coopMinionOf:boss},fields));
    coopBossFloat(side,boss,def.icon+" "+boss.name+
      " abriu um portal: "+summoned.name+" Ilusório!","#f9a8d4");
  }else if(id==="cavaleiro"){
    boss.shieldUntil=time+3;
    coopBossFloat(side,boss,def.icon+" "+boss.name+
      " levantou o Escudo Espectral!","#bae6fd");
  }
}

/* Motor: chamado a cada tick para cada lado (jogador/parceiro).
   Congelamento do Articuno adia a habilidade, como no PvP. */
function applyCoopBossAbilities(side,enemies,time,rng){
  if(!side||!enemies)return;
  rng=rng||Math.random;
  coopSweepIceFrozen(side,enemies);
  enemies.slice().forEach(function(boss){
    if(boss.dead||boss.hp<=0||!boss.coopAbilityIds||
       boss.side!==side.name)return;
    coopBossResolvePending(side,boss,time,rng);
    boss.coopAbilityIds.forEach(function(id){
      var def=COOP_BOSS_ABILITIES[id];
      if(!def)return;
      if(boss.coopNextCast[id]===undefined)
        boss.coopNextCast[id]=time+(def.firstDelay||5);
      if(typeof frostActive==="function"&&frostActive(boss,time)){
        if(boss.coopNextCast[id]<time+0.5)
          boss.coopNextCast[id]=time+0.5;
        return;
      }
      var guard=0;
      while(time>=boss.coopNextCast[id]&&!boss.dead&&boss.hp>0&&
            guard++<3){
        coopCastBossAbility(side,boss,id,time,rng);
        boss.coopNextCast[id]+=def.cooldown*
          (boss.kind==="boss"?0.88:1);
      }
    });
  });
}

/* Morte do chefe: Rei Pudim divide; Sacerdote sela 2 ao morrer.
   Chamado pelos caminhos de abate (jogador, parceiro/bot, DoT). */
function coopBossOnDeath(side,boss,time,rng){
  if(!boss||!boss.coopAbilityIds||boss.coopDeathDone)return;
  boss.coopDeathDone=true;
  rng=rng||Math.random;
  /* Chefe derrotado: as pedras de gelo dele derretem. */
  coopReleaseIceFrozen(side,boss);
  if(boss.coopAbilityIds.indexOf("sacerdote")>=0)
    coopCurseUnits(side,boss,2,time,rng);
  if(boss.coopAbilityIds.indexOf("pudim")>=0&&
     (boss.coopSplitGen||0)<2){
    var gen=(boss.coopSplitGen||0)+1;
    for(var i=0;i<2;i++){
      side.spawnMinion({type:boss.type,name:boss.name+" Menor",
        dex:boss.dex,kind:"miniboss",
        hp:boss.maxHp*0.55,speed:boss.speed*1.12,
        reward:Math.round((boss.reward||100)*0.25),leak:1,
        size:Math.max(30,boss.size-7),
        side:boss.side,dist:Math.max(0,boss.dist-i*44),
        coopBoss:true,coopAbilityIds:["pudim"],
        coopFloor:boss.coopFloor||1,coopSplitGen:gen,
        abilityIcon:"🍮",abilityLabel:"Rei Pudim",
        abilityShort:"Divide e baba",
        abilityDesc:COOP_BOSS_ABILITIES.pudim.desc});
    }
    coopBossFloat(side,boss,"🍮 "+boss.name+" se dividiu em dois!",
      "#fbcfe8");
  }
  boss.coopPending=null;
}
