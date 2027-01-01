/* Modo PvP online ranqueado + bot de reserva + PvP amistoso
   entre amigos (desafio pela lista de amigos, sem troféus).
   - Formato: PvP POR TEMPO, não por onda. Os dois tabuleiros
     seguem o MESMO relógio de partida (timeline): os monstros nascem em fluxo
     contínuo nesse relógio, com HP,
     velocidade e composição determinados pelo minuto da partida
     e pela arena — iguais dos dois lados no mesmo instante
     (seed compartilhada). Por baixo dos panos há ondas ocultas
     COMPARTILHADAS (2.30): quem mata mais rápido puxa a próxima
     onda para os DOIS — o rival que ainda não limpou recebe os
     monstros restantes da onda anterior e os da nova nascendo
     juntos, sem vantagem por matar devagar; quem avançou nunca
     é castigado sozinho com monstros mais fortes. Não há
     contagem de ondas no PvP: existe um único agendador de fluxo
     da partida (spawnIndex interno e invisível), o mesmo para os
     dois tabuleiros. Monstro que
     passa tira coração e vira um monstro de pressão extra no
     tabuleiro do oponente. SEM limite de tempo: a partida acaba
     só quando alguém perder os 3 corações (desistência/
     desconexão continuam valendo). A cada 1 minuto do relógio
     nasce um CHEFE nos dois tabuleiros (mini-chefe/chefão
     alternando), com habilidade única que ABSORVE todos os
     monstros do tabuleiro virando HP extra. Durante o chefe e a
     espera sincronizada o relógio da partida CONGELA dos dois
     lados: quem matou o chefe rápido não é punido com monstros
     mais fortes antes — ao retomar, os dois voltam ao mesmo
     ponto da linha do tempo. Ver js/pvp-bosses.js. A força dos
     monstros e dos chefes escala sem teto com o relógio, então a
     partida sempre termina nos corações.
   - Tela dividida: oponente em cima (deck com
     níveis, avatar/nome, corações e o tabuleiro dele ao vivo),
     faixa central com relógio/corações/próximo chefe e o jogador embaixo.
     Mesmo sentido do caminho nos dois tabuleiros.
   - Online: Supabase Realtime (presence + broadcast) na mesma base
     gratuita do jogo — sem tabela nova e sem SQL para rodar. A fila
     é um canal de presence; a partida é um canal de broadcast com
     início/seed, snapshot do tabuleiro (unidades, monstros, níveis
     de carta, herói, corações/dano e o relógio/agendador), vazamentos, derrota e
     heartbeat. Desconexão do oponente = vitória de quem ficou.
   - Pareamento em fases: nos primeiros 8s só oponente da MESMA
     arena; depois a busca amplia para uma arena acima ou abaixo
     (nunca mais que isso, e só pareia se os dois lados já tiverem
     ampliado); se ninguém aparecer em ~18s, entra um BOT da arena
     do jogador, valendo troféus igual.
   - Troféus/arena: ver js/arenas.js. Campanha e Cooperativo são
     só recompensas e não mexem em troféus.
   Limite honesto: o jogo é 100% cliente (código público, save na
   conta via RLS). O PvP é casual e client-authoritative: cada lado
   simula o próprio tabuleiro e anuncia o resultado; não há servidor
   de partida validando jogadas nem anti-cheat. */

var PVP_SEARCH_MS=18000;      /* tempo procurando jogador antes do bot */
var PVP_MATCH_PHASE1_MS=8000; /* fase 1: só mesma arena; depois ±1 */
var PVP_PRESENCE_FRESH_MS=15000; /* presença sem heartbeat = saiu da busca */
var PVP_MATCHED_TIMEOUT_MS=8000; /* "conectando" nunca passa disso */
var PVP_CHALLENGE_MS=60000; /* desafio amistoso expira em 60s */

/* Pareamento justo por arena, respeitando a fase dos DOIS lados:
   mesma arena sempre pode; uma arena de diferença só quando os
   dois já ampliaram a busca (fase 2); duas ou mais, nunca. */
function pvpMatchCompatible(myArena,myPhase,oppArena,oppPhase){
  var diff=Math.abs((myArena||1)-(oppArena||1));
  if(diff===0)return true;
  if(diff>1)return false;
  return (myPhase||1)>=2&&(oppPhase||1)>=2;
}
/* Arena única da partida: a menor das duas, para o lado de arena
   mais baixa não enfrentar monstros/chefe mais fortes que o nível
   dele — e igual para os dois lados. */
function pvpMatchArena(a,b){return Math.min(a||1,b||1);}
var PVP_HEARTBEAT_MS=800; /* snapshot do tabuleiro p/ o espelho */
var PVP_DISCONNECT_MS=12000;

/* RNG com seed: os dois lados geram as mesmas levas. */
function mulberry32(seed){
  var a=seed>>>0;
  return function(){
    a|=0; a=(a+0x6D2B79F5)|0;
    var t=Math.imul(a^(a>>>15),1|a);
    t=(t+Math.imul(t^(t>>>7),61|t))^t;
    return ((t^(t>>>14))>>>0)/4294967296;
  };
}

/* Tipos que podem nascer conforme o MINUTO da partida avança
   (só Kanto) — igual dos dois lados no mesmo instante. */
function pvpTypesAtTime(timeline){
  var types=["plant","water","normal","bug"];
  if(timeline>=25)types.push("fire","electric","flying");
  if(timeline>=75)types.push("rock","ground","poison");
  if(timeline>=135)types.push("ice","fighting","steel");
  if(timeline>=195)types.push("ghost","psychic","dragon","fairy");
  return types;
}
/* Pressão inicial do PvP: nas arenas baixas a partida precisa
   decidir em poucos minutos — quem está fraco pode vazar já no
   primeiro ou no segundo chefe. A força cresce mais rápido por
   minuto nas arenas baixas; nas altas o deck já é forte
   (níveis/talentos), então o crescimento é menor para não ficar
   impossível. Só PvP: campanha/cooperativo têm escala própria. */
function pvpEarlyPressure(arenaN){
  var power=arenaPowerLevel(arenaN||1);
  return Math.max(0.35,1-(power-1)*0.075);
}
/* HP base do monstro que nasce no instante `timeline` (segundos
   do relógio da partida): função só do tempo e da arena, nunca
   de quantas levas cada um limpou. Prestígio tem teto na força
   da Arena 10. */
function pvpBaseHpAtTime(timeline,arenaN){
  var t=Math.max(0,timeline), min=t/60;
  /* Curva em degraus por minuto (2.20, molde da referência):
     começo suave (min 0–2), aceleração no meio (2–10) e fase
     final tipo Death Wave depois do minuto 10 — HP efetivo
     +12% a cada 10s por cima do degrau, encerrando partida
     longa em poucos minutos. Nas arenas baixas a pressão é
     maior (expoente >1) para decidir cedo; nas altas o deck
     forte/crítico da conta acompanha com expoente menor. */
  var bands=[[2,2.45],[4,2.75],[7,2.85],[10,3.00],[Infinity,1.90]];
  var exp=0.82+0.28*pvpEarlyPressure(arenaN);
  var mul=Math.pow(hpCurveMul(min,bands),exp);
  if(t>600)mul*=Math.pow(1.12,(t-600)/10); /* Death Wave */
  return 780*(1+(arenaPowerLevel(arenaN||1)-1)*0.32)*mul;
}
/* Fluxo contínuo do PvP (2.28, Jefferson: "nunca para de vir
   monstros até chegar o chefe, mesmo que por baixo dos panos
   sejam ondas não deixa transparecer"): UM monstro por vez, em
   intervalo curto e constante, sem pausa/respiro entre grupos,
   sem contador de onda e sem som de onda. A taxa (monstros/s)
   preserva a pressão antiga das levas — mesma quantidade e
   mesma força nos dois lados no mesmo minuto (seed+índice). */
function pvpSpawnRate(timeline){
  timeline=Math.max(0,timeline||0);
  var oldCount=Math.min(26,11+Math.floor(timeline/40));
  var oldInterval=timeline>=240?9:timeline>=120?10:timeline>=60?11:12.5;
  return oldCount/oldInterval; /* monstros por segundo */
}
function pvpSpawnInterval(timeline){
  return 1/pvpSpawnRate(timeline);
}
/* Onda oculta compartilhada (2.30, Jefferson: matar mais rápido
   não pode castigar quem mata — as ondas avançam junto para os
   dois e o rival recebe as duas ondas nascendo juntas). Por
   fora continua fluxo contínuo: sem contador, texto ou pausa.
   Por baixo, cada monstro do fluxo nasce marcado com a onda
   atual (a mesma nos dois tabuleiros). A onda avança quando um
   lado mata `pvpWaveKillTarget` monstros DELA — ou pelo relógio,
   se os dois forem lentos (duração nominal da onda). Ao avançar,
   os próximos monstros dos DOIS lados já nascem da onda nova,
   mais fortes (força do instante nominal dela), enquanto os
   restantes da anterior continuam no tabuleiro de quem não
   limpou: pressão acumulada para o lado lento, nunca castigo
   solo para o lado rápido. */
var PVP_WAVE_MAX_LEAD_S=20; /* teto do adiantamento da onda */
function pvpWaveDuration(nominalAt){
  nominalAt=Math.max(0,nominalAt||0);
  return nominalAt>=240?9:nominalAt>=120?10:nominalAt>=60?11:12.5;
}
function pvpWaveKillTarget(nominalAt){
  var spawnsPerWave=pvpSpawnRate(nominalAt)*pvpWaveDuration(nominalAt);
  return Math.max(5,Math.ceil(spawnsPerWave*0.75));
}
/* Instante nominal da próxima onda, com teto de adiantamento
   sobre o relógio real (puxar muito rápido não dispara a força
   sem limite; o relógio/chefe alcança). */
function pvpNextWaveNominal(nominalAt,timeline){
  var next=(nominalAt||0)+pvpWaveDuration(nominalAt);
  return Math.min(next,(timeline||0)+PVP_WAVE_MAX_LEAD_S);
}
/* Força do monstro que nasce agora: instante nominal da onda
   atual + o tempo já decorrido nela, nunca atrás do relógio. */
function pvpWaveEffAt(at,waveNominalAt,waveStartedAt){
  return Math.max(at,(waveNominalAt||0)+Math.max(0,at-(waveStartedAt||0)));
}
/* Monstro nº `index` do fluxo (contador interno único da
   partida, invisível ao jogador), nascendo no instante
   `timeline`: especificação idêntica nos dois lados
   (seed+índice), com HP/velocidade/composição do minuto da
   partida e da arena única da partida. */
function pvpSpawnSpecs(index,seed,arenaN,timeline){
  timeline=Math.max(0,timeline||0);
  var rng=mulberry32((seed^Math.imul(index,2654435761))>>>0);
  var types=pvpTypesAtTime(timeline), baseHp=pvpBaseHpAtTime(timeline,arenaN);
  var specs=[];
  var make=function(type,mon,kind,hp){
    /* Velocidade sobe tarde (2.20): +1/min após o minuto 10,
       junto da Death Wave, com teto. */
    var speed=48+rng()*8+Math.min(9,timeline/28)+
      Math.min(6,Math.max(0,timeline-600)/60), leak=1, size=21;
    var reward=manaRewardForKind(kind,pvpManaProgress(timeline));
    if(kind==="fast"){hp*=ENEMY_HP_MUL.fast;speed*=1.5;size=18;}
    if(kind==="tank"){hp*=ENEMY_HP_MUL.tank;speed*=0.62;size=28;}
    if(kind==="miniboss"){speed=42;size=38;}
    if(kind==="boss"){speed=36;leak=2;size=46;}
    return {type:type,name:mon.name,dex:mon.dex,kind:kind,
      hp:hp*(0.9+rng()*0.2),speed:speed,reward:reward,leak:leak,size:size};
  };
  var roll=rng(), kind="normal";
  var fastChance=timeline>=25?Math.min(0.32,0.14+timeline/600):0;
  var tankChance=timeline>=45?Math.min(0.28,0.08+timeline/700):0;
  if(roll<fastChance)kind="fast";
  else if(roll>1-tankChance)kind="tank";
  var type=types[Math.floor(rng()*types.length)];
  var pool=ENEMIES[type];
  specs.push(make(type,pool[Math.floor(rng()*pool.length)],kind,baseHp));
  /* Mini-chefe misturado no fluxo (2.03) a partir de 2:30: um a
     cada 16 monstros (~a cada 10s, como antes), idêntico dos
     dois lados pelo índice; não conta como o chefe do minuto
     e é absorvido pelo chefe do minuto igual aos comuns (2.56). */
  if(timeline>=150&&index%16===0&&typeof coopMinibossSpec==="function"){
    var mini=coopMinibossSpec(index,ENEMY_HP_MUL.miniboss,baseHp,1.15,pvpManaProgress(timeline));
    mini.hp*=0.9+rng()*0.2;
    specs.push(mini);
  }
  /* Sem chefe na leva: no PvP o chefe nasce pelo relógio, a cada
     1 minuto nos dois tabuleiros (js/pvp-bosses.js). */
  return specs;
}
/* Primeiro monstro do fluxo logo no começo; depois o intervalo
   curto de pvpSpawnInterval mantém o fluxo sem parar até o
   chefe do minuto — limpar rápido puxa a onda dos dois. */
var PVP_FIRST_SPAWN_AT=1.5;
/* Monstro de pressão: nasce no tabuleiro de quem recebe o
   vazamento, com força do minuto atual e da arena única da
   partida, e tamanho moderado — o coração perdido já é a punição
   principal; a pressão é um empurrão, não uma sentença. */
function pvpPressureSpec(kind,timeline,arenaN){
  var types=pvpTypesAtTime(timeline||0),
      type=types[Math.floor(Math.random()*types.length)];
  var mon=pick(ENEMIES[type]);
  var mul=kind==="boss"?4.2:kind==="miniboss"?3.2:kind==="tank"?2.6:
    kind==="fast"?1.1:1.3;
  return {type:type,name:"Pressão: "+mon.name,dex:mon.dex,
    kind:kind==="normal"||kind==="fast"?"normal":"tank",
    hp:pvpBaseHpAtTime(timeline||0,arenaN)*mul,speed:47,
    reward:manaCommonReward(pvpManaProgress(timeline)),leak:1,
    size:kind==="normal"||kind==="fast"?21:27};
}

/* ================= BOT ================= */
var BOT_NAMES=["Treinador Red","Treinadora Leaf","Rival Blue","Líder Brock","Líder Misty",
  "Líder Surge","Líder Erika","Líder Koga","Líder Sabrina","Líder Blaine",
  "Elite Lorelei","Elite Bruno","Elite Agatha","Elite Lance","Campeão Gary"];
function botProfileFor(playerTrophies){
  var arena=arenaForTrophies(playerTrophies);
  var power=arenaPowerLevel(arena.n);
  var bandTop=arenaByNumber(arena.n+1).trophies-1;
  var trophies=Math.max(arena.trophies,
    Math.min(bandTop,playerTrophies+Math.round(rand(-120,120))));
  /* Deck do bot: cartas liberadas até a arena dele, mistura de raridades. */
  var pool=SPECIES.map(function(sp,idx){return idx;})
    .filter(function(idx){return !SPECIES[idx].removed&&!SPECIES[idx].eventOnly&&speciesArena(idx)<=power;});
  var deck=[], guard=0;
  while(deck.length<5&&guard++<200){
    var rarity=rollRarity({lendarioW:0.24,epicoW:0.46,raroW:0.30},power);
    var cand=pool.filter(function(idx){
      return SPECIES[idx].rarity===rarity&&deck.indexOf(idx)<0;
    });
    if(!cand.length)cand=pool.filter(function(idx){return deck.indexOf(idx)<0;});
    if(cand.length)deck.push(pick(cand));
  }
  /* Sinergia do bot: garante um suporte que buffe o deck (tipo
     presente ou suporte geral) quando a arena permite. */
  var hasSynergySupport=deck.some(function(idx){
    var sp=SPECIES[idx];
    return sp.support&&sp.support.some(function(b){
      return !b.types||deck.some(function(other){
        return other!==idx&&b.types.indexOf(SPECIES[other].type)>=0;
      });
    });
  });
  if(!hasSynergySupport){
    var supports=pool.filter(function(idx){
      return SPECIES[idx].support&&deck.indexOf(idx)<0;
    });
    var matching=supports.filter(function(idx){
      return SPECIES[idx].support.some(function(b){
        return !b.types||deck.some(function(other){
          return b.types.indexOf(SPECIES[other].type)>=0;
        });
      });
    });
    var chosen=matching.length?pick(matching):(supports.length?pick(supports):null);
    if(chosen!==null&&deck.length>=5)deck[deck.length-1]=chosen;
  }
  /* Deck montado, não sorteado no escuro (1.85): garante o
     mínimo de lendárias/épicos da arena e pelo menos duas cartas
     de dano, trocando a carta mais fraca fora do suporte. */
  var wantLegend=power>=10?3:power>=7?2:power>=4?2:power>=2?1:0;
  var wantEpic=power>=7?2:power>=2?1:0;
  var rarityRank={comum:0,raro:1,epico:2,lendario:3};
  var ensureRarity=function(rarity,want){
    var guard2=0;
    while(deck.filter(function(i){return SPECIES[i].rarity===rarity;}).length<want&&guard2++<10){
      var cand=pool.filter(function(i){
        return SPECIES[i].rarity===rarity&&deck.indexOf(i)<0;});
      if(!cand.length)break;
      var replaceAt=-1,worst=99;
      deck.forEach(function(i,pos){
        if(SPECIES[i].support)return;
        var r=rarityRank[SPECIES[i].rarity]||0;
        if(r<worst){worst=r;replaceAt=pos;}
      });
      if(replaceAt<0)break;
      deck[replaceAt]=pick(cand);
    }
  };
  ensureRarity("lendario",wantLegend);
  ensureRarity("epico",wantEpic);
  if(deck.filter(function(i){return SPECIES[i].cat==="dano";}).length<2){
    var dmgCand=pool.filter(function(i){
      return SPECIES[i].cat==="dano"&&deck.indexOf(i)<0;});
    if(dmgCand.length){
      var weakAt=deck.length-1;
      deck.forEach(function(i,pos){
        if(!SPECIES[i].support&&SPECIES[i].cat!=="dano"&&
           (rarityRank[SPECIES[i].rarity]||0)<=
           (rarityRank[SPECIES[deck[weakAt]].rarity]||0))weakAt=pos;
      });
      deck[weakAt]=pick(dmgCand);
    }
  }
  var levels={}, talents={};
  deck.forEach(function(idx){
    /* Nível coerente com quem joga na arena (1.85): Arena 1 ~2,
       5 ~7, 10 ~13 — desafiador, sem passar do jogador típico. */
    var lvl=Math.max(1,Math.min(COLLECTION_MAX,
      Math.round(1+power*1.25)+Math.round(rand(-1,1))));
    /* Carta com talentos em arena alta: nível coerente com as
       fileiras (9/11/13/15) — na Arena 10 o bot pode ter forma final. */
    if(speciesHasTalents(idx)&&power>=7){
      var roll=Math.random();
      lvl=power>=10?(roll<0.35?15:roll<0.70?13:roll<0.92?11:9)
        :power>=9?(roll<0.30?13:roll<0.70?11:9)
                     :(roll<0.45?11:9);
    }
    /* Lendária do bot também já nasce no Nv. 7, como a do jogador. */
    if(isLegendaryCard(idx))lvl=Math.max(lvl,LEGENDARY_START_LEVEL);
    levels[idx]=lvl;
    if(speciesHasTalents(idx)){
      var rows={};
      TALENT_ROWS.forEach(function(r){
        if(lvl>=r.reqLevel)rows[r.row]=r.row===4?"center":(Math.random()<0.5?"left":"right");
      });
      talents[idx]=rows;
    }
  });
  /* Herói do bot conforme a arena: comum/raro no começo, épico no
     meio, lendário só nas arenas altas (e ainda assim incomum). */
  var heroWeights=power<=1?{comum:100}
    :power<=3?{comum:45,raro:55}
    :power<=6?{comum:15,raro:45,epico:40}
    :power<=9?{raro:25,epico:60,lendario:15}
    :{epico:55,lendario:45};
  var heroPool=[];
  HEROES.forEach(function(h){
    var w=heroWeights[h.rarity]||0;
    for(var wi=0;wi<w;wi++)heroPool.push(h);
  });
  var hero=pick(heroPool.length?heroPool:HEROES);
  return {
    userId:"bot-"+Math.random().toString(36).slice(2,9),
    name:pick(BOT_NAMES)+" (Bot)", isBot:true,
    /* Arena da partida é a do jogador: os troféus do bot variam
       só para o resultado, nunca para força de monstro/chefe. */
    trophies:trophies, arena:arena.n,
    deck:deck, levels:levels, talents:talents,
    deckDisp:deck.map(function(idx){
      var disp=botSpeciesDisplay({talents:talents},idx);
      return {idx:idx,dex:disp.dex,rarity:SPECIES[idx].rarity,
        name:disp.name,cat:SPECIES[idx].cat,target:SPECIES[idx].target,
        talentRows:speciesHasTalents(idx)?talentUnlockedCount({talents:talents[idx]||{}}):null};
    }),
    heroId:hero.id, heroDex:hero.dex, heroRarity:hero.rarity,
    heroLevel:Math.max(1,Math.min(COLLECTION_MAX,Math.round(1+power*1.25))),
    heroSkills:botHeroSkills(hero,
      Math.max(1,Math.min(COLLECTION_MAX,Math.round(1+power*1.25)))),
    accountCrit:botAccountCrit(arena.n),
    /* Equipamentos do bot conforme a arena (sem inventário real):
       um item por slot, cada um com seu bônus próprio (2.16),
       raridade/nível modestos como um jogador daquela arena. */
    equip:(function(){
      var rarity=power>=9?"epico":power>=6?"raro":"comum";
      var lvl=Math.max(1,Math.min(EQUIP_RARITIES[rarity].maxLevel,
        Math.round(power*0.8)));
      var out=emptyEquipmentBonuses(); delete out.items;
      ["weapon","armor","accessory"].forEach(function(slot){
        var types=Object.keys(EQUIP_TYPES).filter(function(t){
          return EQUIP_TYPES[t].slot===slot;});
        var b=equipmentBonusesFor(pick(types),rarity,lvl);
        Object.keys(b).forEach(function(k){out[k]+=b[k]||0;});
      });
      return normalizeEquipmentBonuses(out);
    })()
  };
}

/* Simulação leve do tabuleiro do bot: invoca, funde, sobe cartas e
   usa a habilidade, com ritmo/força de acordo com a arena. */
function BotSim(profile,seed,callbacks){
  this.profile=profile; this.seed=seed; this.cb=callbacks||{};
  this.arena=profile.arena||1;
  /* Mesma economia do jogador (2.17): 100 de mana inicial para
     todos. O handicap do bot de arena baixa fica só nas
     unidades iniciais (1 até a Arena 3) — sem vantagem escondida
     de mana. */
  this.hearts=3;
  this.mana=MANA_START+((profile.equip&&profile.equip.startMana)||0);
  this.summons=0;
  this.board={}; this.enemies=[]; this.spawnQueue=[]; this.spawnTimer=0;
  /* Sem relógio nem contador próprios: o agendador único da
     partida (PVP) entrega as mesmas levas, no mesmo instante,
     para o jogador e para o bot. timeline aqui é só um espelho
     do relógio da partida, atualizado pelo PVP a cada tick. */
  this.timeline=0;
  this.kills=0; this.totalDamage=0; this.leaked=0; this.time=0;
  this.cardLevels={}; this.finished=false;
  var self=this;
  profile.deck.forEach(function(idx){self.cardLevels[idx]=1;});
  this.hero={def:heroById(profile.heroId),level:profile.heroLevel||1,cool:0,
    abilityCd:Math.min(18,heroById(profile.heroId).cd*0.60),pop:0,
    equip:normalizeEquipmentBonuses(profile.equip)};
  this.heroBuffUntil=0; this.heroBuffDmg=0;
  this.supportManaTimer=0;
  this.moltres=createMoltresState(profile.deck);
  this.articuno=createArticunoState(profile.deck);
  this.mime=createMimeState(profile.deck);
  this.engineer=createEngineerState(profile.deck);
  this.zapdos=createZapdosState(profile.deck);
  this.zubat=createZubatState(profile.deck);
  this.mewtwo=createMewtwoState(profile.deck);
  this.xerneas=createXerneasState(profile.deck);
  this.giratina=createGiratinaState(profile.deck);
  this.phoenix=createPhoenixState(profile.deck);
  this.celebi=createCelebiState(profile.deck);
  this.genesect=createGenesectState(profile.deck);
  this._xerneasInitialPending=true;
  this.heroFx=createHeroFx(this.hero.def,this.hero.level,
    profile.heroSkills||botHeroSkills(this.hero.def,this.hero.level));
  this.guardians=[]; /* guardiões aliados (cooperativo) */
  this.guardianMode="pvp"; /* coop troca para aliado */
  this.coopUnified=false; /* coop: lote de cima do mapa único */
  this.manual=false; /* coop online: parceiro humano comanda */
  this.fxProjectiles=[]; this.fxParticles=[]; this.fxFloats=[]; /* só visual */
  this.thinkTimer=1;
  this.summonLockUntil=0; this.bossN=0;
  this.bossGate=false; this.bossResolved=false; this.pendingPressure=[];
  this.lastAbsorption=null;
  this.place(1,1,pick(profile.deck),0);
  if(this.arena>=3)this.place(3,1,pick(profile.deck),0);
  if(this.arena>=8)this.place(2,1,pick(profile.deck),0);
}
BotSim.prototype.place=function(c,r,species,stage){
  var u={c:c,r:r,species:species,stage:stage,cool:rand(0,0.3),pop:1};
  initArticunoUnit(u,botTalentBonuses(this.profile,species),this.time||0);
  initZapdosUnit(u,botTalentBonuses(this.profile,species));
  initCelebiUnit(u,this.board,botTalentBonuses(this.profile,species));
  initZubatUnit(u,this.time||0,this.profile.levels[species]||1);
  initMewtwoUnit(u,botTalentBonuses(this.profile,species));
  initXerneasUnit(u,botTalentBonuses(this.profile,summonerSpeciesIdx()));
  initGiratinaUnit(u);initPhoenixUnit(u);initAegislashUnit(u,Math.random,null,botTalentBonuses(this.profile,species));initGenesectUnit(u);
  this.board[c+","+r]=u;
  return u;
  if(this.heroFx)heroFxOnSummonUnit(this.heroSide(),u);
};
BotSim.prototype.geo=function(){
  return this.coopUnified?coopPartnerGeometry():OPP_GEO;
};
BotSim.prototype.gainMana=function(amount,source){
  if(!(amount>0))return 0;
  var actual=amount*articunoManaGainMul(this.articuno,this.time)*
    (this.mime&&this.time<(this.mime.bonusUntil||0)?1.10:1)*
    blessingManaMul(this.profile.deck);
  if(this.heroFx)actual=heroFxManaGain(this.heroSide(),actual,source);
  this.mana+=actual;
  return actual;
};
/* Adaptador do bot/parceiro para o motor de habilidades. */
BotSim.prototype.heroSide=function(scaleOverride){
  var self=this, geo=this.geo();
  var coop=this.coopUnified;
  return {
    fx:this.heroFx, hero:this.hero.def, level:this.hero.level,
    mode:coop?"coop":"pvp", owner:coop?"partner":null,
    allyFx:coop&&window.G&&G.heroFx?G.heroFx:null,
    board:function(){return self.board;},
    enemies:function(){return self.enemies;},
    time:function(){return self.time;},
    scale:function(){
      if(scaleOverride)return scaleOverride;
      var equip=self.hero.equip||{};
      return levelMul(self.hero.level)*(coop
        ?(1+0.05*((window.COOP&&COOP.wave)||0))
        :(1+0.16*self.timeline/60))*heroPowerMul(self.hero.def)*
        (1+(equip.abilityDmg||0));
    },
    canTarget:function(e){
      return coopCanTarget(coop?"partner":null,e);
    },
    damage:function(e,amt,type){self.damage(e,amt,type);},
    addDot:function(e,kind,dps,dur){
      addDotAt(e,kind,dps,dur,false,0,self.time,coop?"partner":"bot");
    },
    gainManaRaw:function(amt){self.mana+=amt;},
    gainAllyManaRaw:function(amt){
      if(window.G)G.mana+=amt;
    },
    cross:function(ev){
      if(coop){if(window.G)heroFxReceive(playerHeroSide(),ev);}
      else if(self.cb&&self.cb.onHeroEffect)self.cb.onHeroEffect(ev);
    },
    floatAt:function(x,y,text,color,size){
      if(coop&&window.G)addFloat(x,y,text,color,size);
      else self.fxFloats.push({x:x,y:y,text:text,color:color,
        size:size||14,life:1});
    },
    burstAt:function(x,y,color,n){
      burstFx(self.fxParticles,x,y,"hero",n,{speed:200});
    },
    impactFx:function(e){
      if(self.hero.def.id==="pikachu")
        fxPushParticle(self.fxParticles,{bolt:true,
          x1:geo.heroX,y1:geo.heroY-20,x2:e.x,y2:e.y,
          life:.18,max:.18,color:"#ffe94d",seed:rand(0,6.28)});
      else heroImpactFx(self.fxParticles,e.x,e.y,self.hero.def.id);
    },
    projectileFx:function(e,lacaio){
      self.fxProjectiles.push({x:geo.heroX-58,y:geo.heroY-30,
        tx:e.x,ty:e.y,target:e,species:lacaio.species,
        type:SPECIES[lacaio.species].type,speed:700,visualOnly:true});
    },
    cellCenter:function(c,r){return cellCenterGeo(geo,c,r);},
    placeUnit:function(c,r,sp,st){return self.place(c,r,sp,st);},
    geo:function(){return {BX:geo.BX,BY:geo.BY,CW:geo.CW,CH:geo.CH,
      heroX:geo.heroX,heroY:geo.heroY,pathLen:geo.pathLen};},
    posAt:function(dist){
      return coop?coopPosAt("partner",dist):posAtGeo(geo,dist);
    },
    enemyPos:function(e){
      return e.side?enemyPos(e):posAtGeo(geo,e.dist);
    },
    pathLen:function(){return coop?COOP_LEAK_DIST:pathLen;},
    healHeart:function(){
      /* Coração só volta por fonte legítima (Venusaur), nunca
         acima de 3 nem depois do fim — e agora com sinal visual
         no tabuleiro de quem curou (antes o bot recuperava em
         silêncio e parecia bug). */
      if(self.finished)return false;
      if(coop&&window.G){
        if(G.over||G.lives<=0||G.lives>=G.maxLives)return false;
        G.lives=Math.min(G.maxLives,G.lives+1);
        addFloat(CRYSTAL_X-16,CRYSTAL_Y-52,
          "+1 ❤️ Venusaur do parceiro","#7bf0a8",16);
        return true;
      }
      if(self.hearts<=0||self.hearts>=3)return false;
      self.hearts=Math.min(3,self.hearts+1);
      var hg=self.geo();
      self.fxFloats.push({x:hg.heroX+42,y:hg.heroY-92,
        text:"+1 ❤️ Venusaur",color:"#7bf0a8",size:16,life:1.2});
      return true;
    },
    refundHeroCd:function(frac){
      self.hero.abilityCd=Math.max(0,self.hero.abilityCd-
        self.hero.def.cd*frac);
    },
    rng:Math.random
  };
};
BotSim.prototype.zapdosContext=function(){
  if(!this.zapdos)this.zapdos=createZapdosState(this.profile.deck);
  var idx=zapdosSpeciesIdx();
  return {state:this.zapdos,
    tb:idx>=0?botTalentBonuses(this.profile,idx):emptyTalentBonuses(),
    time:this.time};
};
BotSim.prototype.notifyZapdosFusion=function(cell,excludeUnit,involvedZapdos){
  var ctx=this.zapdosContext();
  var ev=zapdosFusionEvent(this.board,ctx.state,ctx.tb,cell,
    {excludeUnit:excludeUnit||null,involvedZapdos:!!involvedZapdos,
     time:this.time});
  ev.chargedUnits.forEach(function(u){
    var ctr=cellCenterGeo(this.geo(),u.c,u.r);
    burstFx(this.fxParticles,ctr.x,ctr.y-10,"zapdos",8,{speed:170,size:5});
  },this);
  var geo=this.geo(), self=this;
  if(ev.professorSummoned)
    this.fxFloats.push({x:geo.heroX+42,y:geo.heroY-92,
      text:"🎓 Professor! ⚡"+(ctx.state.professorCharges||0),
      color:"#ffe94d",size:15,life:1.2});
  ev.gains.forEach(function(gain){
    if(gain.overloadedTo){
      var o=cellCenterGeo(geo,gain.overloadedTo.c,gain.overloadedTo.r);
      self.fxFloats.push({x:o.x,y:o.y-88,text:"🔋 Sobrecarga!",
        color:"#7dd3fc",size:14,life:1.1});
    }
    if(gain.extra&&gain.unit){
      var m=cellCenterGeo(geo,gain.unit.c,gain.unit.r);
      self.fxFloats.push({x:m.x,y:m.y-88,text:"⚡ Megawatt +20%!",
        color:"#ffe94d",size:14,life:1.1});
    }
  });
  ev.cleansed.forEach(function(u){
    var ctr=cellCenterGeo(geo,u.c,u.r);
    self.fxFloats.push({x:ctr.x,y:ctr.y-86,text:"🧪 Eletrólise!",
      color:"#7dd3fc",size:14,life:1.1});
  });
  return ev;
};
BotSim.prototype.articunoSide=function(sourceStage){
  var idx=blizzardSpeciesIdx(), self=this;
  return {mode:this.guardianMode==="coop"?"coop":"pvp",
    frostOwner:this.coopUnified?"partner":null,time:this.time,
    state:this.articuno,board:this.board,enemies:this.enemies,
    tb:idx>=0?botTalentBonuses(this.profile,idx):emptyTalentBonuses(),
    level:idx>=0?(this.profile.levels[idx]||7):7,
    cardLevel:idx>=0?(this.cardLevels[idx]||1):1,
    sourceStage:sourceStage||0,
    damage:function(e,amount,type,opts){self.damage(e,amount,type,opts);},
    destroyEnemy:function(e){e.reward=0;self.damage(e,e.hp*4,"ice");},
    sendCross:function(event){
      if(self.guardianMode!=="coop"&&self.cb&&
         self.cb.onArticunoEffect)
        self.cb.onArticunoEffect(event);
    },
    onBlizzard:function(u){
      var ctr=cellCenterGeo(self.geo(),u.c,u.r);
      ringFx(self.fxParticles,ctr.x,ctr.y-8,"articuno",72);
      burstFx(self.fxParticles,ctr.x,ctr.y-18,"articuno",14,
        {rise:90,grav:-30,speed:150,size:5});
    },
    onKingCrowned:function(u){
      var ctr=cellCenterGeo(self.geo(),u.c,u.r);
      burstFx(self.fxParticles,ctr.x,ctr.y-16,"articuno",22,
        {rise:100,grav:-35,speed:170,size:6});
    },
    onKing:function(u){
      var ctr=cellCenterGeo(self.geo(),u.c,u.r);
      ringFx(self.fxParticles,ctr.x,ctr.y-8,"articuno",110);
    }};
};
BotSim.prototype.triggerArticunoFusion=function(sourceStage){
  return resolveArticunoFusion(this.articunoSide(sourceStage));
};
BotSim.prototype.receiveArticunoEffect=function(event){
  if(!this.articuno)this.articuno=createArticunoState(this.profile.deck);
  return applyArticunoRecipientEffect({time:this.time,state:this.articuno,
    board:this.board,enemies:this.enemies},event);
};
BotSim.prototype.zubatSide=function(){
  var idx=vampireSpeciesIdx(), self=this;
  if(!this.zubat)this.zubat=createZubatState(this.profile.deck);
  return {state:this.zubat,board:this.board,enemies:this.enemies,
    time:this.time,
    tb:idx>=0?botTalentBonuses(this.profile,idx):emptyTalentBonuses(),
    level:idx>=0?(this.profile.levels[idx]||1):1,
    mode:this.coopUnified?"coop":"pvp",
    creatureY:120,
    gainMana:function(n){self.gainMana(n);},
    damage:function(e,amt,type){self.damage(e,amt,type);},
    canTarget:function(e){
      return coopCanTarget(self.coopUnified?"partner":null,e);
    },
    sendCross:function(event){
      if(!self.coopUnified&&self.cb&&self.cb.onZubatEffect)
        self.cb.onZubatEffect(event);
    },
    floatAt:function(x,y,txt,color,size){
      if(self.coopUnified&&window.G)addFloat(x,y,txt,color,size);
      else self.fxFloats.push({x:x,y:y,text:txt,color:color,
        size:size||14,life:1});
    },
    burstAt:function(x,y){
      burstFx(self.fxParticles,x,y,"ghost",12,{speed:170});
    },
    cellCenter:function(c,r){return cellCenterGeo(self.geo(),c,r);}};
};
BotSim.prototype.receiveZubatEffect=function(event){
  if(!event)return;
  if(event.kind==="creature"){
    var hp=pvpBaseHpAtTime(this.timeline,this.arena)*8;
    var e=this.addEnemy(guardianEnemySpec(hp,{creature:true}),0);
    var front=this.enemies.reduce(function(m,o){
      return o!==e&&!o.dead?Math.max(m,o.dist):m;
    },0);
    e.dist=Math.min(crystalTouchDist(e,this.coopUnified)-10,front+60);
    var pos=posAtGeo(this.geo(),e.dist);e.x=pos.x;e.y=pos.y;
    return;
  }
  applyZubatRecipient(this.zubatSide(),event);
};
BotSim.prototype.mewtwoSide=function(){
  var idx=monkSpeciesIdx(), self=this;
  if(!this.mewtwo)this.mewtwo=createMewtwoState(this.profile.deck);
  return {state:this.mewtwo,board:this.board,time:this.time,
    tb:idx>=0?botTalentBonuses(this.profile,idx):emptyTalentBonuses(),
    level:idx>=0?(this.profile.levels[idx]||7):7,
    placeUnit:function(c,r,species,stage){
      return self.place(c,r,species,stage);
    },
    emptyCells:function(){return self.emptyCells();},
    floatAt:function(x,y,txt,color,size){
      if(self.coopUnified&&window.G)addFloat(x,y,txt,color,size);
      else self.fxFloats.push({x:x,y:y,text:txt,color:color,
        size:size||14,life:1});
    },
    burstAt:function(x,y){
      burstFx(self.fxParticles,x,y,"psychic",12,{speed:170});
    },
    cellCenter:function(c,r){return cellCenterGeo(self.geo(),c,r);}};
};
BotSim.prototype.xerneasSide=function(){
  var idx=summonerSpeciesIdx(), self=this;
  if(!this.xerneas)this.xerneas=createXerneasState(this.profile.deck);
  return {state:this.xerneas,board:this.board,
    deck:this.profile.deck.slice(),
    tb:idx>=0?botTalentBonuses(this.profile,idx):emptyTalentBonuses(),
    tbFor:function(species){return botTalentBonuses(self.profile,species);},
    levelOf:function(species){return self.profile.levels[species]||7;},
    time:function(){return self.time;},
    mode:self.coopUnified?"coop":"pvp",
    placeUnit:function(c,r,species,stage){return self.place(c,r,species,stage);},
    float:function(unit,txt,color){
      if(!unit)return;
      var ctr=cellCenterGeo(self.geo(),unit.c,unit.r);
      if(self.coopUnified&&window.G)addFloat(ctr.x,ctr.y-58,txt,color||"#7ee787",15);
      else self.fxFloats.push({x:ctr.x,y:ctr.y-58,text:txt,
        color:color||"#7ee787",size:15,life:1});
    },
    burst:function(unit,color){
      if(!unit)return;
      var ctr=cellCenterGeo(self.geo(),unit.c,unit.r);
      burstFx(self.fxParticles,ctr.x,ctr.y,"fairy",16,{speed:170});
    },
    sendCross:function(event){
      if(!self.coopUnified&&self.cb&&self.cb.onXerneasEffect)
        self.cb.onXerneasEffect(event);
    },
    damageFlames:function(count,dmg){
      var owner=self.coopUnified?"partner":null;
      var alive=self.enemies.filter(function(e){
        return e&&!e.dead&&e.hp>0&&coopCanTarget(owner,e);})
        .sort(function(a,b){return b.dist-a.dist;});
      for(var i=0;i<count&&alive.length;i++)
        self.damage(alive[i%alive.length],dmg,"fairy");
    },
    slowMonsters:function(dur){
      var owner=self.coopUnified?"partner":null;
      self.enemies.forEach(function(e){
        if(e&&!e.dead&&e.hp>0&&coopCanTarget(owner,e))
          applySlow(e,0.65,dur,self.time);
      });
    }};
};
BotSim.prototype.receiveXerneasEffect=function(event){
  if(!this.xerneas)this.xerneas=createXerneasState(this.profile.deck);
  return xerneasApplyRecipient(this.xerneasSide(),event);
};
BotSim.prototype.emptyCells=function(){
  var out=[];
  for(var c=0;c<COLS;c++)for(var r=0;r<ROWS;r++)
    if(!this.board[c+","+r])out.push([c,r]);
  return out;
};
BotSim.prototype.baseSummonCost=function(){return summonBaseCostFor(this.summons);};
BotSim.prototype.summonCost=function(){
  var cost=xerneasSummonCost(this.baseSummonCost(),this.xerneas);
  var disc=(this.hero.equip&&this.hero.equip.summonDiscount)||0;
  return Math.max(1,Math.round(cost*(1-disc)));
};

BotSim.prototype.triggerDebuffFusion=function(involved,result,involvedUnits){
  if(!result)return;
  if(!this.debuff)this.debuff=createDebuffState(this.profile.deck);
  /* Espadas do bot/parceiro: só consumidas de verdade, bola da
     cor de cada uma. No cooperativo a vermelha vira buff azul no
     próprio lote; no PvP a vermelha cai no campo do jogador. */
  var selfAeg=this;
  triggerAegislashFusion({
    mode:this.coopUnified?"coop":"pvp",board:this.board,
    enemies:this.enemies,ownerSide:this.coopUnified?"partner":null,
    tb:botTalentBonuses(this.profile,debuffSpeciesIdx("aegislash")),
    rng:Math.random,
    float:this.coopUnified&&typeof addFloat==="function"?addFloat:null,
    centerFn:function(c,r){return cellCenterGeo(selfAeg.geo(),c,r);},
    projectiles:this.fxProjectiles,time:this.time,
    origin:cellCenterGeo(this.geo(),result.c,result.r),
    onAegislashRed:function(ev){
      if(typeof G!=="undefined"&&G&&G.board)
        applyAegislashRedToBoard(G.board,sanitizeDebuffTb(ev),
          Math.random,typeof addFloat==="function"?addFloat:null,null,
          ev.factor||1,{list:G.projectiles,from:{x:360,y:BY-72},
            stage:ev.stage||0});
    }
  },involvedUnits||[],result);
  var kinds={};
  if(involvedUnits&&involvedUnits.length){
    involvedUnits.forEach(function(u){
      if(!u||u.mimeCopy)return;
      var k=SPECIES[u.species]&&SPECIES[u.species].debuffKind;
      if(k==="shaman"||k==="witch")kinds[k]=true;
    });
  }else{
    (involved||[]).forEach(function(idx){
      var k=SPECIES[idx]&&SPECIES[idx].debuffKind;
      if(k==="shaman"||k==="witch")kinds[k]=true;
    });
  }
  if(SPECIES[result.species].debuffKind)
    kinds[SPECIES[result.species].debuffKind]=true;
  var self=this;
  Object.keys(kinds).forEach(function(kind){
    var tb=botTalentBonuses(self.profile,debuffSpeciesIdx(kind));
    if(self.coopUnified){
      if(kind==="shaman"){
        /* Cooperativo: Xatu do parceiro sobe carta aleatória
           do jogador (o parceiro dele). */
        if(tb.xatuCleanse)Object.keys(self.board).forEach(function(k){
          var u=self.board[k];u.curseUntil=0;u.stunUntil=0;u.slimeUntil=0;u.iceFrozen=false;
        });
        if(tb.xatuMana)self.gainMana(manaCommonReward(pvpManaProgress(self.timeline))*2);
        if(typeof G!=="undefined"&&G&&G.board)
          xatuPromoteBoard(G.board,tb,self.time,Math.random,
            (typeof addFloat==="function"?addFloat:null),null);
      }else if(tb.mismagiusRavenGift)mismagiusRavenFusion(self.board,null);
      else applyMismagiusCharm(self.board,tb,self.time,Math.random,null);
    }else if(typeof G!=="undefined"&&G&&G.board){
      if(kind==="shaman")applyXatuToBoard(G.board,tb,G.time,Math.random,addFloat);
      else if(tb.mismagiusRavenGift)mismagiusRavenFusion(self.board,null);
      else applyMismagiusCurse(G.board,tb,self.time,Math.random,addFloat);
    }
    if(kind==="witch"){
      var cm=mismagiusCircleFusion(self.debuff,result,tb,
        self.summonCost(),Math.random);
      if(cm)self.gainMana(cm);
    }
  });
};
BotSim.prototype.receiveDebuffEffect=function(event){
  if(!event)return;
  var tb=sanitizeDebuffTb(event);
  if(event.kind==="xatu")applyXatuToBoard(this.board,tb,this.time,
    Math.random,this.coopUnified?(typeof addFloat==="function"?addFloat:null):null,
    this.coopUnified?function(c,r){
      return cellCenterGeo(coopPartnerGeometry(),c,r);}:null);
  if(event.kind==="mismagius")applyMismagiusCurse(this.board,tb,this.time,Math.random,null);
  if(event.kind==="mismagiusCurseCircle"){
    if(!this.debuff)this.debuff=createDebuffState(this.profile.deck);
    this.debuff.curseCircle=mismagiusRandomCell(Math.random,null);
    this.debuff.curseCircleHostile=true;
  }
  if(event.kind==="aegislashRed"){
    var factor=Math.max(0.5,Math.min(1,event.factor||1));
    var geo=this.geo();
    applyAegislashRedToBoard(this.board,tb,Math.random,null,
      function(c,r){return cellCenterGeo(geo,c,r);},factor,
      {list:this.fxProjectiles,
       from:{x:360,y:geo.BY+ROWS*geo.CH+64},stage:event.stage||0});
  }
};
BotSim.prototype.unitDps=function(u){
  var sp=SPECIES[u.species];
  var lvl=u.mimeCopy?(u.mimeCopy.level||7):(this.profile.levels[u.species]||1);
  var card=u.mimeCopy?(u.mimeCopy.cardLevel||1):
    ((isFurySpecies(u.species)||isMonkSpecies(u.species)||
      isSummonerSpecies(u.species)||isGenesectSpecies(u.species))?1:
      (this.cardLevels[u.species]||1));
  var tb=botTalentBonuses(this.profile,u.species);
  var disp=botSpeciesDisplay(this.profile,u.species);
  /* Mesmas regras do jogador: dano da carta é o dano do acerto (curto alcance já vem reforçado nos dados)
     cheio, suporte e Sincronia Mental (só Mewtwo) no tabuleiro do
     bot, com os talentos dele por arena/nível. */
  var aura=pvpBossAura(this.enemies,this.time);
  var heroBuff=this.time<(this.heroBuffUntil||0)?(this.heroBuffDmg||0):0;
  var alignIdx=alignmentSpeciesIdx();
  if(!this._supportMulBySpecies){
    this._supportMulBySpecies={};
    this.profile.deck.forEach(function(di){
      var sm=botTalentBonuses(this.profile,di).supportMul;
      if(sm&&sm!==1)this._supportMulBySpecies[di]=sm;
    },this);
  }
  /* Bônus do tabuleiro uma vez por passo (cache por assinatura
     em computeBoardBonuses), não uma vez por unidade. */
  var heroTeam=this.heroFx?heroFxTeamBonuses(this.heroFx,this.time)
    :{dmg:0,rate:0,crit:0,critDmg:0};
  var bubbleMul=this.heroFx?heroFxUnitMul(this.heroFx,u,this.time)
    :{dmgMul:1,rateMul:1,crit:0,critDmg:0,bubble:false};
  var bonusOpts={time:this.time,silenced:aura.silenced,
     teamDmg:((this.hero.equip&&this.hero.equip.teamDmg)||0)+heroBuff+heroTeam.dmg+celebiRageBonus(this.celebi)+(this.mime&&this.time<(this.mime.bonusUntil||0)?0.20:0),
     teamRate:((this.hero.equip&&this.hero.equip.teamRate)||0)+heroTeam.rate,
     alignMul:alignIdx>=0?botTalentBonuses(this.profile,alignIdx).alignMul:1,
     supportMulBySpecies:this._supportMulBySpecies};
  var moltresIdx=furySpeciesIdx();
  if(this.moltres&&moltresIdx>=0)
    Object.assign(bonusOpts,moltresBoardOpts(this.moltres,
      botTalentBonuses(this.profile,moltresIdx),this.time));
  var bonus=computeBoardBonuses(this.board,this.hero.def,bonusOpts)[u.c+","+u.r];
  var link=engineerLinkInfo(this.board,u,
    botTalentBonuses(this.profile,engineerSpeciesIdx()),
    this.profile.levels[engineerSpeciesIdx()]||1);
  var dmg=speciesCollectionDamage(u.species,lvl)*FUSION_DMG_MUL[u.stage]*bubbleMul.dmgMul*battleCardDmgMul(card)*tb.dmgMul*
    (sp.shortRange?1:FREE_RANGE_DMG_MUL)*(bonus?bonus.dmgMul:1)*aura.unitDmgMul*(u.mimeCopy?(1-(u.mimeCopy.reduction||0)):1)*link.dmgMul;
  var rate=speciesRate(u.species,lvl)*FUSION_RATE_MUL[u.stage]*battleCardRateMul(card)*tb.rateMul*(bonus?bonus.rateMul:1)*
    (this.time<(u.engineerRateUntil||0)?1.70:1)*bubbleMul.rateMul*
    (this.time<(u.slimeUntil||0)?0.5:1)*
    (this.time<(u.virusUntil||0)?0.4:1)*
    (this.time<(u.burnUntil||0)?0.55:1); /* baba/infecção/queima */
  var zapdosInfo=null;
  var bonusDmg=speciesCollectionBonusDamage(u.species,lvl)*FUSION_DMG_MUL[u.stage]*tb.dmgMul*(u.mimeCopy?(1-(u.mimeCopy.reduction||0)):1);
  if(isZapdosSpecies(u.species)){
    initZapdosUnit(u);
    zapdosInfo=zapdosAttackInfo(this.board,this.zapdos,u,tb,this.time);
    var chargeDmg=zapdosStats(lvl).chargeDmg*battleCardDmgMul(card)*tb.dmgMul*
      (bonus?bonus.dmgMul:1)*aura.unitDmgMul*
      (u.mimeCopy?(1-(u.mimeCopy.reduction||0)):1);
    zapdosInfo.chargeDmg=chargeDmg;
    dmg=(dmg+zapdosInfo.charges*chargeDmg)*
      zapdosInfo.chargedMul*zapdosInfo.boardMul;
    bonusDmg*=zapdosInfo.chargedMul*zapdosInfo.boardMul;
  }
  var emp=zubatEmpowerInfo(u,this.time);
  var monkMul=mewtwoDamageMul(this.mewtwo,u,this.time);
  var giratinaTb=botTalentBonuses(this.profile,giratinaSpeciesIdx());
  var phoenixTb=botTalentBonuses(this.profile,phoenixSpeciesIdx());
  var giratinaMul=isGiratinaSpecies(u.species)
    ?giratinaDamageMul(this.board,u,giratinaTb):1;
  var phoenixInf=isPhoenixSpecies(u.species)
    ?phoenixInfo(this.board,phoenixTb,this.phoenix):null;
  var phoenixMul=phoenixInf?phoenixInf.dmgMul:1;
  var debuffMul=debuffUnitMul(this.board,u,tb,this.time,
    function(idx){return botTalentBonuses(this.profile,idx);}.bind(this),this.debuff);
  if(u.phoenixEgg&&isPhoenixSpecies(u.species)){dmg=0;bonusDmg=0;}
  var genMul=genesectUnitMul(u,tb,this.time);
  return {dmg:dmg*genMul.dmgMul*emp.dmgMul*monkMul*giratinaMul*phoenixMul*debuffMul.dmgMul*xerneasGiftMul(this.xerneas,this.time),
    zapdos:zapdosInfo,genesect:genMul,
    giratina:isGiratinaSpecies(u.species)?giratinaInfo(this.board,giratinaTb):null,
    phoenix:phoenixInf,
    rate:(u.phoenixEgg&&isPhoenixSpecies(u.species))?0:
      rate*genMul.rateMul*emp.rateMul*giratinaRateMul(this.board,u,giratinaTb)*debuffMul.rateMul*
      (phoenixInf?phoenixInf.rateMul:1)*
      blessingRateMul(u.species,this.profile.deck)*
      xerneasRateMul(this.xerneas,this.time),
    zubatSplash:emp.splash,zubatEmpower:emp,
    type:disp.type,target:debuffTargetMode(u,sp.target||"first"),
    abilityKind:tb.form?tb.form.abilityKind:(sp.abilityKind||sp.type),
    tb:tb,harmony:!!(bonus&&bonus.harmony),
    harmonySplash:bonus&&bonus.harmony
      ?mewtwoHarmonySplash(tb,this.mewtwo,this.time):null,
    fury:!!(bonus&&bonus.fury),superior:!!(bonus&&bonus.superior),
    extraTargets:(bonus?bonus.extraTargets||0:0)+((SPECIES[u.species].debuffKind==="witch"&&tb.mismagiusUnstable&&u.stage>=2)?2:0),
    furyCritChance:bonus?bonus.furyCritChance||0:0,
    critChance:Math.max(0,Math.min(0.75,BASE_CRIT_CHANCE+(tb.critChance||0)+
      blessingCritChance(u.species,this.profile.deck)+
      ((this.hero.equip&&this.hero.equip.teamCrit)||0)+
      heroTeam.crit+bubbleMul.crit+
      (bonus?bonus.furyCritChance||0:0)+
      (tb.mewtwoNirvana&&bonus&&bonus.harmony?0.05:0)+
      (phoenixInf?phoenixInf.critBonus:0)+debuffMul.crit+
      (zapdosInfo&&zapdosInfo.charged?(tb.zapdosChargedCrit||0):0)+
      genMul.critChance)),
    bonusDmg:bonusDmg*giratinaMul*phoenixMul*xerneasGiftMul(this.xerneas,this.time), heroBubble:bubbleMul.bubble,
    critDmgMul:critDamageMul(this.profile.accountCrit,
      ((tb.critDmgMul||2)-2)+heroTeam.critDmg+bubbleMul.critDmg+
      ((this.hero.equip&&this.hero.equip.teamCritDmg)||0))*
      mimeCritDmgMul(this.board,botTalentBonuses(this.profile,harlequinSpeciesIdx()))*link.critDmgMul*genMul.critDmgMul*
      xerneasCritDmgMul(this.xerneas,this.time),
    engineerLink:link,
    engineerArea:this.time<(u.engineerAreaUntil||0)?{radius:92,factor:0.40}:genMul.splash,
    furySplash:bonus?bonus.furySplash:null,
    fusionMul:FUSION_ABILITY_MUL[u.stage],
    shortRange:sp.shortRange?sp.shortRange+u.stage*6+(card-1)*4:0};
};
BotSim.prototype.power=function(){
  if(this._powerAt!==undefined&&this.time-this._powerAt<0.5)
    return this._powerCache||0;
  this._powerAt=this.time;
  var self=this,total=0;
  Object.keys(this.board).forEach(function(k){
    var s=self.unitDps(self.board[k]);
    total+=s.dmg*s.rate*(s.zapdos
      ?(1+ZAPDOS_CHAIN_TARGETS*s.zapdos.chainFactor*0.55)
      :(1+(s.extraTargets||0)*0.7));
    if(isBlizzardSpecies(self.board[k].species))
      total+=articunoFrostDamage(self.profile.levels[self.board[k].species]||7,
        self.board[k].stage,self.cardLevels[self.board[k].species]||1,s.tb)/FROST_TICK*0.8;
  });
  this._powerCache=Math.round(total);
  return this._powerCache;
};
/* Recebe a leva do agendador único da partida (cópias próprias;
   as especificações são as mesmas do lado do jogador). */
BotSim.prototype.receiveSpawn=function(specs){
  var self=this;
  (specs||[]).forEach(function(s){self.spawnQueue.push(Object.assign({},s));});
};
BotSim.prototype.addEnemy=function(spec,dist){
  var e={type:spec.type,name:spec.name,dex:spec.dex,kind:spec.kind,
    hp:spec.hp,maxHp:spec.hp,speed:spec.speed,reward:spec.reward,leak:spec.leak,
    size:spec.size,dist:dist||0,x:0,y:0,wob:rand(0,6.28),flash:0,
    pvpWave:spec.pvpWave||0,
    slowUntil:0,slowFactor:1,stunUntil:0,dots:[],dead:false};
  initFrostEnemy(e);
  if(spec.guardian){
    e.guardian=true;e.guardianDemote=!!spec.guardianDemote;
    e.guardianSwift=!!spec.guardianSwift;e.creature=!!spec.creature;
    if(spec.creature){e.dex=169;e.name="Criatura do Lorde";e.size=44;}
  }
  if(spec.miniKind){
    e.miniKind=spec.miniKind;e.spawnedAt=this.time;
    e.abilityIcon=spec.abilityIcon;e.abilityLabel=spec.abilityLabel;
    e.abilityShort=spec.abilityShort;e.abilityDesc=spec.abilityDesc;
  }
  if(spec.bossId){
    e.bossId=spec.bossId;e.bossN=spec.bossN;e.baseHp=spec.baseHp;
    e.absorbedCount=spec.absorbedCount||0;e.absorbedHp=spec.absorbedHp||0;
    e.abilityIcon=spec.abilityIcon;e.abilityLabel=spec.abilityLabel;
    e.abilityShort=spec.abilityShort;e.abilityDesc=spec.abilityDesc;
    var def=pvpBossById(spec.bossId);
    if(def&&def.cooldown)e.nextAbilityAt=this.time+(def.firstDelay||6);
  }
  var pos=this.coopUnified?coopPosAt("partner",e.dist):posAtGeo(OPP_GEO,e.dist);e.x=pos.x;e.y=pos.y;
  this.enemies.push(e);
  if((e.kind==="boss"||e.kind==="miniboss")&&!this.coopUnified){
    if(!this.giratina)this.giratina=createGiratinaState(this.profile.deck);
    var selfSpawn=this;
    giratinaOnBossSpawn(this.giratina,this.board,
      botTalentBonuses(this.profile,giratinaSpeciesIdx()),this.time,e,{
        statsFor:function(u){return selfSpawn.unitDps(u);},
        shadowPos:function(u,boss,index){
          var p2=posAtGeo(OPP_GEO,Math.max(0,boss.dist-90-index*28));
          return {x:p2.x,y:p2.y};
        }});
  }
  return e;
};
/* Chefe do minuto no tabuleiro do bot (mesmas regras do jogador):
   absorve todos os monstros em campo e na fila virando HP extra,
   e o campo fica só com o chefe até ele cair/vazar. */
BotSim.prototype.spawnBoss=function(n,seed){
  this.bossN=n;
  var absorption=pvpBossAbsorption(this.enemies,this.spawnQueue,
    pvpBossBaseHp(n,this.arena,this.timeline));
  this.enemies.forEach(function(e){
    if(e.kind!=="boss")e.dead=true; /* mini-chefe absorvido (2.56) */
  });
  this.enemies=this.enemies.filter(function(e){return !e.dead;});
  this.spawnQueue=[];
  this.bossGate=true; this.bossResolved=false;
  this.lastAbsorption=absorption;
  if(this.engineer)engineerBossAppeared(this.engineer,this.board,
    botTalentBonuses(this.profile,engineerSpeciesIdx()),this.time,Math.random,
    {zapdos:this.zapdosContext()});
  return this.addEnemy(pvpBossSpec(n,seed,this.arena,this.timeline,absorption),0);
};
/* Pressão durante o chefe/espera NÃO é absorvida: fica segurada
   e entra na retomada. Assim o HP do chefe vem só da base
   (idêntica dos dois lados) + absorção no nascimento, pela
   quantidade de monstros — vazamento do oponente não infla o
   chefe de quem estava com o campo limpo. */
/* Adaptador do lado do bot para o motor de habilidades de chefe:
   o bot sofre os MESMOS efeitos que o jogador. */
BotSim.prototype.bossSide=function(){
  var self=this;
  return {
    time:self.time,timeline:self.timeline,arena:self.arena,
    enemies:self.enemies,board:self.board,
    cardLevels:self.cardLevels,deck:self.profile.deck,
    getMana:function(){return self.mana;},
    setMana:function(v){self.mana=Math.max(0,v);},
    setSummonLockUntil:function(t){self.summonLockUntil=t;},
    setBoard:function(b){self.board=b;},
    spawnMinion:function(spec,dist){self.addEnemy(spec,dist);},
    onEvent:function(text,boss){
      self.fxFloats=self.fxFloats||[];
      self.fxFloats.push({x:boss.x||360,y:Math.max(60,(boss.y||200)-70),
        text:text,color:"#fda4af",size:17,life:1.4});
    },
    onCardLevelsChanged:function(){}
  };
};
BotSim.prototype.summonGuardian=function(swift){
  var idx=furySpeciesIdx();
  var tb=idx>=0?botTalentBonuses(this.profile,idx):emptyTalentBonuses();
  if(this.guardianMode==="coop"){
    var lvl=idx>=0?(this.profile.levels[idx]||7):7;
    this.guardians.push({until:this.time+(swift?9:12),cool:0.2,swift:!!swift,
      dmg:SPECIES[idx].dmg*levelMul(lvl)*(tb.dmgMul||1)*
        (tb.guardianPower||1)*(swift?0.8:1),
      rate:swift?1.6:1.1,pop:1,seed:rand(0,6.28),supreme:!!tb.moltresPulse});
    return true;
  }
  if(this.cb.onGuardian)return this.cb.onGuardian({swift:!!swift,
    demote:!!tb.guardianDemote,power:tb.guardianPower||1});
  return false;
};
BotSim.prototype.receivePressure=function(kind){
  if(this.finished)return;
  var spec=pvpPressureSpec(kind,this.timeline,this.arena);
  if(this.bossGate){
    this.pendingPressure.push(spec);
    return;
  }
  this.spawnQueue.unshift(spec);
};
BotSim.prototype.useHeroAbility=function(force){
  var heroOwner=this.coopUnified?"partner":null;
  var boss=this.enemies.some(function(e){return !e.dead&&
    coopCanTarget(heroOwner,e)&&
    (e.kind==="boss"||e.kind==="miniboss");});
  var alive=this.enemies.filter(function(e){
    return !e.dead&&coopCanTarget(heroOwner,e);
  });
  var heroUseChance=this.arena<=1?0.65:this.arena<=3?0.85:1;
  var leakDanger=alive.some(function(e){
    return (e.dist||0)>pathLen*0.68;});
  var crowdAt=this.arena>=4?4:5;
  var equip=this.hero.equip||{};
  var s=levelMul(this.hero.level)*(this.coopUnified
    ?(1+0.05*((window.COOP&&COOP.wave)||0))
    :(1+0.16*this.timeline/60))*heroPowerMul(this.hero.def)*(1+(equip.abilityDmg||0));
  var side=this.heroSide(s);
  /* Campo vazio não bloqueia quando forçado pelo parceiro
     (2.46); o bot autônomo continua guardando a recarga e só
     ativa com multidão/chefe/perigo, sem desperdiçar à toa. */
  if(this.hero.abilityCd<=0&&heroFxCanActivate(side)&&
     (force||((alive.length>=crowdAt||boss||leakDanger)&&
       Math.random()<heroUseChance))){
    this.hero.abilityCd=Math.max(this.hero.def.cd*0.75,this.hero.def.cd*(1-(equip.cd||0))*deckHeroCdMul(this.profile.deck,this.profile.levels)); this.hero.pop=1;
    var self=this, hid=this.hero.def.id, type=this.hero.def.type;
    markAttackAnim(this.hero,this.geo().heroX,this.geo().heroY,
      this.geo().heroX-120,this.geo().heroY-160,"hero",this.time);
    ringFx(this.fxParticles,this.geo().heroX,this.geo().heroY-10,
      attackStyleFor(null,type,type),64);
    /* Mesmo kit investível do jogador (js/hero-skills.js). */
    heroFxActivate(side);
    var wind=heroFxSecondWind(side);
    if(wind>0)this.hero.abilityCd=Math.max(0,
      this.hero.abilityCd-this.hero.def.cd*wind);
    if(!this.coopUnified)
      compactAlive(this.enemies);
    return true;
  }
  return false;
};
BotSim.prototype.genesectSide=function(){
  if(!this.genesect)this.genesect=createGenesectState(this.profile.deck);
  return {state:this.genesect,board:this.board,
    tb:botTalentBonuses(this.profile,genesectSpeciesIdx()),
    time:this.time,mode:this.coopUnified?"coop":"pvp"};
};
BotSim.prototype.think=function(){
  var empties=this.emptyCells(), cost=this.summonCost();
  var units=Object.keys(this.board).map(function(k){return this.board[k];},this);
  /* Leitura da partida (1.85): chefe vivo, chefe do minuto
     chegando (só PvP) e campo sob pressão mudam as prioridades —
     fundir/subir carta antes do chefe, guardar habilidade para
     ele e não desperdiçar recarga em campo vazio. */
  var aliveEnemies=this.enemies.filter(function(e){return !e.dead&&e.hp>0;});
  var bossAlive=aliveEnemies.some(function(e){
    return e.kind==="boss"||e.kind==="miniboss";});
  var bossSoon=!this.coopUnified&&!this.bossGate&&
    (this.timeline%60)>=50;
  var underPressure=bossAlive||bossSoon||aliveEnemies.length>=8;
  var skill=Math.min(1,0.68+this.arena*0.035); /* Arena 1 hesita, 10 não */
  /* Habilidade única do herói do bot (ele também não ataca
     constantemente): ativa quando o campo enche ou vem chefão. */
  if(this.useHeroAbility(false))return;
  /* Incremento de Mana do bot: ativa com Mewtwo em campo e
     monstros no caminho (mesmas regras do jogador). */
  if(this.mewtwo&&this.mewtwo.inDeck&&
     this.time>=(this.mewtwo.cdUntil||0)&&
     mewtwoUnits(this.board).length&&
     (bossAlive||aliveEnemies.length>=3)){
    if(activateMewtwoIncrement(this.mewtwoSide()).ok)return;
  }
  /* Genesect do bot: gasta chave no mais forte, botão concede
     chave (Programa Geral: foguetes sob pressão). */
  if(this.genesect&&this.genesect.inDeck){
    var genUnits=genesectUnits(this.board);
    if(genUnits.length&&(this.genesect.keys||0)>0&&Math.random()<skill){
      var genBest=genUnits.slice().sort(function(a,b){
        return (b.stage-a.stage)||((b.genesectParts||0)-(a.genesectParts||0));})[0];
      if(genesectSpendKey(this.genesectSide(),genBest))return;
    }
    var genTb=botTalentBonuses(this.profile,genesectSpeciesIdx());
    if(genTb.genesectProgram){
      if(genUnits.length&&(this.genesect.keys||0)>0&&
         this.time>=(this.genesect.cdUntil||0)&&
         (bossAlive||aliveEnemies.length>=6)){
        var selfGen=this;
        var genEv=genesectDock(this.genesectSide(),{enemies:this.enemies,
          damage:function(e,amt){selfGen.damage(e,amt,"steel");},
          unitDmg:function(u){return selfGen.unitDps(u).dmg;},unitCritDmgMul:function(u){return selfGen.unitDps(u).critDmgMul||2;}});
        if(genEv&&genEv.ok)return;
      }
    }else if(this.time>=(this.genesect.cdUntil||0)&&genUnits.length){
      if(genesectDock(this.genesectSide(),{}).ok)return;
    }
  }
  /* Substituição do Xerneas do bot: só com alvo válido e
     monstros em campo (ou tabuleiro cheio), sem desperdiçar a
     recarga — mesmas regras do jogador. */
  if(this.xerneas&&this.xerneas.inDeck&&
     this.time>=(this.xerneas.cdUntil||0)){
    var xStatus=xerneasSubstitutionStatus(this.xerneasSide());
    var xAlive=this.enemies.some(function(e){return !e.dead&&e.hp>0;});
    if(xStatus.target&&(xAlive||empties.length<=2)&&Math.random()<skill){
      if(xerneasUseSubstitution(this.xerneasSide()).ok)return;
    }
  }
  /* Sacrifício Ígneo do bot: usa quando tem Moltres nos cantos e
     a recarga está pronta (mesmas regras do jogador). */
  var moltresCorners=this.moltres?moltresCornerUnits(this.board).length:0;
  if(this.moltres&&this.moltres.inDeck&&
     this.time>=(this.moltres.cdUntil||0)&&
     (moltresCorners>=2||(moltresCorners>=1&&
       (underPressure||empties.length<=2)))){
    var botMoltresIdx=furySpeciesIdx();
    var botMoltresTb=botTalentBonuses(this.profile,botMoltresIdx);
    var sev=applyMoltresSacrifice(this.board,this.moltres,botMoltresTb,
      this.time,this.baseSummonCost());
    if(sev.ok){
      this.gainMana(sev.mana);
      sev.corners.forEach(function(u){
        var ctr=cellCenterGeo(this.geo(),u.c,u.r);
        burstFx(this.fxParticles,ctr.x,ctr.y,"moltres",14,{speed:190});
      },this);
      if(botMoltresTb.sacrificeCleanse)
        moltresSacrificeCleanse(this.board);
      for(var gi=0;gi<sev.guardians;gi++)
        this.summonGuardian(!!botMoltresTb.guardianSwift);
      return;
    }
  }
  /* Troca de lugar do Abra: mesmas regras do jogador — só
     arrastando o Abra sobre carta diferente com o mesmo nível de
     fusão/forma, sem custo de mana e com recarga. O bot só troca se melhorar a
     Sincronia Mental dele — sem Mewtwo em campo, não há o que
     alinhar. Nunca move livremente. */
  var botSwapTb=botTalentBonuses(this.profile,
    this.profile.deck.filter(function(i){return isSwapSpecies(i);})[0]);
  var botSwapCost=Math.round(SWAP_MANA_COST*(botSwapTb.swapCostMul||1));
  if(this.mana>=botSwapCost){
    var alignScore=function(board){
      var bonuses=computeBoardBonuses(board,null,{});
      var score=alignmentLines(board).reduce(function(n,l){
        return n+(l.dir==="h"?l.size*2:6);
      },0);
      Object.keys(board).forEach(function(k){
        var u=board[k];
        if(bonuses[k]&&bonuses[k].harmony)score+=10;
        if(bonuses[k]&&bonuses[k].fury)score+=10;
        if(isFurySpecies(u.species)&&isMoltresCorner(u.c,u.r))score+=4;
        if(isEngineerSpecies(u.species)){
          [[1,0],[0,1]].forEach(function(dir){
            var nb=board[(u.c+dir[0])+","+(u.r+dir[1])];
            if(nb&&isEngineerSpecies(nb.species))score+=3;
          });
        }
        if(isZapdosSpecies(u.species)){
          for(var dc=-1;dc<=1;dc++)for(var dr=-1;dr<=1;dr++){
            var zn=board[(u.c+dc)+","+(u.r+dr)];
            if(zn&&zn!==u)score+=0.4;
          }
        }
      });
      return score;
    };
    var baseScore=alignScore(this.board), bestSwap=null, bestGain=0;
    var selfSwap=this;
    units.filter(function(u){
      return isSwapSpecies(u.species)&&!u.iceFrozen&&
        selfSwap.time>=(u.swapCdUntil||0);
    }).forEach(function(a){
      units.forEach(function(b){
        if(b===a||b.iceFrozen||b.species===a.species||b.stage!==a.stage)return;
        var trial=Object.assign({},selfSwap.board);
        trial[a.c+","+a.r]=Object.assign({},b,{c:a.c,r:a.r});
        trial[b.c+","+b.r]=Object.assign({},a,{c:b.c,r:b.r});
        var gain=alignScore(trial)-baseScore;
        if(gain>bestGain){bestGain=gain;bestSwap=[a,b];}
      });
    });
    if(bestSwap){
      var sa=bestSwap[0], sb=bestSwap[1];
      this.mana-=botSwapCost;
      delete this.board[sa.c+","+sa.r];
      delete this.board[sb.c+","+sb.r];
      var ac=sa.c, ar=sa.r;
      sa.c=sb.c;sa.r=sb.r;sa.pop=0.7;sa.swapCdUntil=this.time+SWAP_COOLDOWN*(botSwapTb.swapCdMul||1);sa.sleepUntil=this.time+SWAP_SLEEP;sa.frozenUntil=0;sb.frozenUntil=0;
      sb.c=ac;sb.r=ar;sb.pop=0.7;
      this.board[sa.c+","+sa.r]=sa;
      this.board[sb.c+","+sb.r]=sb;
      revertMimeCopy(sa);revertMimeCopy(sb);
      return;
    }
  }
  /* Bênção do Tempo do bot: fundir o Celebi numa carta do MESMO
     nível de fusão dele (regra 1.81, igual ao jogador), abaixo da
     coroa, quando o tabuleiro está cheio ou o alvo já está em
     fusão 3+. */
  var botCelebi=units.filter(function(u){return isBlessSpecies(u.species);})[0];
  if(botCelebi){
    var blessTargets=units.filter(function(u){
      return u!==botCelebi&&u.stage===botCelebi.stage&&
        u.stage<FUSION_MAX-1&&!isBlessSpecies(u.species);
    }).sort(function(x,y){
      var sign=function(u){return isBlizzardSpecies(u.species)&&u.iceSign?1:0;};
      return sign(y)-sign(x)||y.stage-x.stage;
    },this);
    var bt=blessTargets[0];
    if(bt&&(empties.length<=4||bt.stage>=2||underPressure)&&
       Math.random()<skill){
      if(!this.celebi)this.celebi=createCelebiState(this.profile.deck);
      var bev=applyBlessMerge(this.board,botCelebi.c+","+botCelebi.r,
        bt.c+","+bt.r,botTalentBonuses(this.profile,botCelebi.species),this.time,
        Math.random,this.celebi);
      if(bev){this.gainMana(bev.mana);
        if(!this.giratina)this.giratina=createGiratinaState(this.profile.deck);
        giratinaOnBless(this.giratina,this.board,
          botTalentBonuses(this.profile,giratinaSpeciesIdx()),bev.to);
        if(this.mewtwo){
          mewtwoOnStageUp(this.mewtwoSide(),bev.to);
          if(!bev.survived&&isMonkSpecies(botCelebi.species))
            mewtwoTransferOrbs(this.mewtwoSide(),
              botCelebi.powerOrbs||0,bev.to);
        }
        if(this.heroFx)heroFxOnFusion(this.heroSide(),
          {c:bt.c,r:bt.r},bev.to,
          this.time<(bt.heroBubbleUntil||0));
        if((botCelebi.mimeCopy||bt.mimeCopy)&&botTalentBonuses(this.profile,harlequinSpeciesIdx()).mimeTrap&&this.mime)
          addMimeTrap(this.mime,this.time,this.coopUnified?COOP_LEAK_DIST:pathLen);
        if(bev.articunoSign)this.triggerArticunoFusion(bev.toStage);
        this.notifyZapdosFusion({c:bt.c,r:bt.r},bev.to,
          isZapdosSpecies(bt.species));
        if(this.engineer)engineerFusionPart(this.engineer,this.board,
          botTalentBonuses(this.profile,engineerSpeciesIdx()),this.time,Math.random,
          {zapdos:this.zapdosContext()});
        xerneasOnFusion(this.xerneasSide(),[botCelebi],bev.to,{bless:true});
        for(var ci2=0;ci2<(bev.invokeCelebi||0);ci2++){
          var free2=this.emptyCells(); if(!free2.length)break;
          this.place(free2[0][0],free2[0][1],blessSpeciesIdx(),0);
        }
        if(bev.fruit)applyCelebiFruit(this.enemies,
          this.coopUnified?"partner":null,this.time);
        return;}
    }
  }

  /* Transformar do Mew do bot: copia a unidade mais forte do
     mesmo nível (ou inferior com talento 15), exceto Mime Jr.
     do mesmo nível, que funde pela Mímica (2.52). */
  var botMime=units.filter(function(u){
    return isHarlequinSpecies(u.species)&&!u.mimeCopy;})[0];
  if(botMime){
    var mimeTb=botTalentBonuses(this.profile,botMime.species);
    var copyTargets=units.filter(function(u){
      return canMimeCopy(botMime,u,mimeTb);})
      .sort(function(x,y){return y.stage-x.stage;});
    if(copyTargets.length&&(empties.length<=8||underPressure)&&
       Math.random()<skill){
      var ct=copyTargets[0];
      var cev=applyMimeCopy(this.board,botMime.c+","+botMime.r,
        ct.c+","+ct.r,{tb:mimeTb,time:this.time,
          level:this.profile.levels[botMime.species]||7,
          targetLevel:this.profile.levels[ct.species]||7,
          targetCardLevel:this.cardLevels[ct.species]||1,
          articunoTb:botTalentBonuses(this.profile,blizzardSpeciesIdx()),
          mewtwoTb:botTalentBonuses(this.profile,monkSpeciesIdx()),
          xerneasTb:botTalentBonuses(this.profile,summonerSpeciesIdx())});
      if(cev){
        if(!this.mime)this.mime=createMimeState(this.profile.deck);
        var cEv=gainMimeCard(this.mime,mimeTb,this.baseSummonCost());
        if(cEv.mana>0)this.gainMana(cEv.mana);
        xerneasOnUnitAppeared(this.xerneasSide(),cev.unit,{force:true});
        if(mimeTb.mimeHammer){
          var selfHammer=this;
          applyMimeHammer(this.enemies,function(e,amt,type){
            selfHammer.damage(e,amt,type);},this.time,Math.random,
            this.coopUnified?"partner":null);
        }
        return;
      }
    }
  }
  /* Fundir SÓ entre cartas IGUAIS (mesma carta e mesmo nível de
     fusão), como o jogador: o resultado é uma carta aleatória do
     deck do bot no nível seguinte, na casa do alvo. Sem par igual,
     o bot não funde nada: continua invocando (sorteio do deck pode
     trazer o par), subindo cartas de mana e usando Celebi/Abra —
     tabuleiro cheio sem par não trava a partida, as unidades
     seguem atacando e o bot investe a mana em subir cartas.
     Teto de fusão do bot por arena (1.85): 4 na Arena 1, 5 nas
     2–3, 6 nas 4–6 e 7 (coroa) da Arena 7 em diante. */
  var botFusionCap=this.arena>=7?7:this.arena>=4?6:this.arena>=2?5:4;
  var pairsByKey={};
  units.forEach(function(u){
    var pk=u.species+":"+u.stage;
    (pairsByKey[pk]=pairsByKey[pk]||[]).push(u);
  });
  var mergePairs=Object.keys(pairsByKey)
    .map(function(pk){return pairsByKey[pk];})
    .filter(function(list){
      return list.length>=2&&list[0].stage<Math.min(FUSION_MAX-1,botFusionCap-1);
    });
  /* Mime Jr. do bot funde com qualquer carta do mesmo nível —
     inclusive o Mew, mesmo com os dois no mesmo deck (2.52);
     o Transformar do bot não intercepta esse par. */
  units.forEach(function(u){
    if(!isMimicSpecies(u.species)||u.stage>=Math.min(FUSION_MAX-1,botFusionCap-1))return;
    var partner=units.filter(function(o){
      return o!==u&&o.species!==u.species&&canMimicMerge(u,o,this.profile.deck);
    },this)[0];
    if(partner)mergePairs.push([u,partner]);
  },this);
  mergePairs=mergePairs
    /* Não desfaz linha de Mewtwo/cruz de Moltres à toa, e não
       gasta Celebi em fusão normal (ele sobe outra carta). */
    .sort(function(x,y){
      var pen=function(u){
        return (isAlignmentSpecies(u.species)||isFurySpecies(u.species)||
          isBlessSpecies(u.species))?1:0;
      };
      var signPair=function(list){
        return list.some(function(u){return isBlizzardSpecies(u.species)&&u.iceSign;})?1:0;
      };
      return signPair(y)-signPair(x)||pen(x[0])-pen(y[0])||
        (underPressure?y[0].stage-x[0].stage:x[0].stage-y[0].stage);
    });
  if(mergePairs.length){
    var pair=mergePairs[0], pstage=pair[0].stage;
    var mergeChance=(pstage<2?0.9:pstage<4?0.72:0.55)*skill;
    var signFusion=pair.some(function(u){
      return isBlizzardSpecies(u.species)&&u.iceSign;});
    if(signFusion||empties.length<=4||underPressure||
       Math.random()<mergeChance){
      var a=pair[0], b=pair[1];
      var phoenixPlan=phoenixFusionPlan([a,b]);
      var newSpecies=phoenixPlan.forceSpecies!==null
        ?phoenixPlan.forceSpecies:pick(this.profile.deck);
      if((isFurySpecies(a.species)||isFurySpecies(b.species))&&this.moltres)
        gainMoltresSouls(this.moltres,
          moltresMergeSouls(a.stage,botTalentBonuses(this.profile,furySpeciesIdx())));
      if((a.mimeCopy||b.mimeCopy)&&botTalentBonuses(this.profile,harlequinSpeciesIdx()).mimeTrap&&this.mime)
        addMimeTrap(this.mime,this.time,this.coopUnified?COOP_LEAK_DIST:pathLen);
      var pairBubble=this.time<(a.heroBubbleUntil||0)||
        this.time<(b.heroBubbleUntil||0);
      delete this.board[a.c+","+a.r];
      delete this.board[b.c+","+b.r];
      this.place(b.c,b.r,newSpecies,pstage+1);
      if(!this.giratina)this.giratina=createGiratinaState(this.profile.deck);
      if(!this.phoenix)this.phoenix=createPhoenixState(this.profile.deck);
  this.debuff=createDebuffState(this.profile.deck);
      giratinaOnFusion(this.giratina,this.board,
        botTalentBonuses(this.profile,giratinaSpeciesIdx()),[a,b],
        this.board[b.c+","+b.r]);
      var pMerge=phoenixOnFusion(this.phoenix,
        botTalentBonuses(this.profile,phoenixSpeciesIdx()),[a,b],
        this.board[b.c+","+b.r],phoenixPlan);
      if(pMerge.mana)this.gainMana(pMerge.mana);
      if(phoenixPlan.eggStage!==null){
        var selfEgg=this;
        phoenixPlaceEgg(this.board,this.phoenix,a.c,a.r,
          phoenixPlan.eggStage,function(c,r,species,stage){
            return selfEgg.place(c,r,species,stage);
          });
      }
      if(this.mewtwo)mewtwoOnFusion(this.mewtwoSide(),[a,b],
        this.board[b.c+","+b.r]);
      if(this.heroFx)heroFxOnFusion(this.heroSide(),
        {c:b.c,r:b.r},this.board[b.c+","+b.r],pairBubble);
      this.gainMana(mergeManaReward(this.baseSummonCost(),Math.max(
        botTalentBonuses(this.profile,a.species).mergeMana||0,
        botTalentBonuses(this.profile,b.species).mergeMana||0),
        (this.hero.equip&&this.hero.equip.mergeMana)||0));
      var botCash=Math.max(blessingMergeMana(a.species,pstage+1),
        blessingMergeMana(b.species,pstage+1));
      if(botCash)this.gainMana(botCash);
      if(signFusion)this.triggerArticunoFusion(pstage+1);
      this.notifyZapdosFusion({c:b.c,r:b.r},this.board[b.c+","+b.r],
        isZapdosSpecies(a.species)||isZapdosSpecies(b.species)||
        isZapdosSpecies(newSpecies));
      if(this.engineer)engineerFusionPart(this.engineer,this.board,
        botTalentBonuses(this.profile,engineerSpeciesIdx()),this.time,Math.random,
        {zapdos:this.zapdosContext()});
      xerneasOnFusion(this.xerneasSide(),[a,b],
        this.board[b.c+","+b.r],{});
      genesectOnFusion(this.genesectSide(),
        isGenesectSpecies(a.species)||isGenesectSpecies(b.species)||
        isGenesectSpecies(newSpecies));
      refOnFusion([a,b],this.board[b.c+","+b.r]);
      this.triggerDebuffFusion([a.species,b.species,newSpecies],
        this.board[b.c+","+b.r],[a,b]);
      return;
    }
  }
  /* Subir carta na partida (1.85): investe na carta que mais
     está em campo (peso por fusão), não numa sorteada. Reserva a
     próxima invocação só enquanto ainda há muito espaço; com o
     tabuleiro cheio ou chefe chegando, subir vem primeiro. */
  var locked=this.time<this.summonLockUntil;
  var reserve=empties.length>5&&!underPressure?cost:0;
  var upgradable=locked?[]:this.profile.deck.filter(function(idx){
    return !isFurySpecies(idx)&&!isMonkSpecies(idx)&&
      !isSummonerSpecies(idx)&&!isGenesectSpecies(idx)&&
      this.cardLevels[idx]<BATTLE_CARD_MAX&&
      this.mana>=battleCardCost(this.cardLevels[idx])+reserve;
  },this);
  var wantUpgrade=upgradable.length&&(empties.length<=5||
    underPressure||this.mana>=cost*2+200||Math.random()<0.45*skill);
  if(wantUpgrade){
    var selfUp=this;
    var idx=upgradable.slice().sort(function(x,y){
      var weight=function(i){
        return units.filter(function(u){return u.species===i;})
          .reduce(function(sum,u){return sum+1+u.stage;},0)+
          (SPECIES[i].cat==="dano"?1.5:0)-
          (selfUp.cardLevels[i]||1)*0.4;
      };
      return weight(y)-weight(x);
    })[0];
    var upCost=battleCardCost(this.cardLevels[idx]);
    this.mana-=upCost;
    if(this.heroFx)heroFxManaSpent(this.heroSide(),upCost);
    this.cardLevels[idx]++;
    if(isPhoenixSpecies(idx)){
      if(!this.phoenix)this.phoenix=createPhoenixState(this.profile.deck);
      var selfUpEgg=this;
      phoenixOnManaUpgrade(this.phoenix,this.board,
        botTalentBonuses(this.profile,idx),function(c,r,species,stage){
          return selfUpEgg.place(c,r,species,stage);
        });
    }
    return;
  }
  /* Invocar: se a carta sorteada é o Mewtwo, prefere casa que
     continua/completa a Sincronia Mental (horizontal/vertical/
     Harmonia), como um jogador faria. Outra carta não alinha. */
  if(!locked&&empties.length&&this.mana>=cost){
    this.mana-=cost; this.summons++;
    xerneasConsumeSummonCost(this.xerneas);
    var species=pick(this.profile.deck);
    var bestCell=empties[0], bestScore=-1;
    var self2=this;
    empties.forEach(function(cell){
      var score=Math.random()*0.6;
      if(isAlignmentSpecies(species)){
        [[1,0],[-1,0],[0,1],[0,-1]].forEach(function(dir){
          var n=self2.board[(cell[0]+dir[0])+","+(cell[1]+dir[1])];
          if(n&&isAlignmentSpecies(n.species))score+=2;
        });
        var trial=Object.assign({},self2.board);
        trial[cell[0]+","+cell[1]]={c:cell[0],r:cell[1],species:species,stage:0};
        var trialBonuses=computeBoardBonuses(trial,null,{});
        var tb2=trialBonuses[cell[0]+","+cell[1]]||{};
        if(tb2.harmony)score+=12;
        else if(tb2.alignH)score+=6+tb2.alignH;
        else if(tb2.alignV)score+=6;
      }
      if(isEngineerSpecies(species)){
        [[1,0],[-1,0],[0,1],[0,-1]].forEach(function(dir){
          var nb=self2.board[(cell[0]+dir[0])+","+(cell[1]+dir[1])];
          if(nb&&isEngineerSpecies(nb.species))score+=3;
        });
      }
      /* Zapdos: invocar perto de Zapdos alimenta cargas futuras
         e a Cadeia Elétrica; outra carta perto dele também. */
      for(var zdc=-1;zdc<=1;zdc++)for(var zdr=-1;zdr<=1;zdr++){
        if(!zdc&&!zdr)continue;
        var znb=self2.board[(cell[0]+zdc)+","+(cell[1]+zdr)];
        if(znb&&isZapdosSpecies(znb.species))
          score+=isZapdosSpecies(species)?3:1.2;
      }
      if(isFurySpecies(species)){
        if(isMoltresCorner(cell[0],cell[1]))score+=7;
        var trial2=Object.assign({},self2.board);
        trial2[cell[0]+","+cell[1]]={c:cell[0],r:cell[1],species:species,stage:0};
        var fb=computeBoardBonuses(trial2,null,{});
        var mine=fb[cell[0]+","+cell[1]]||{};
        score+=(mine.furyNeighbors||0)*2.5;
        if(mine.fury)score+=14;
        Object.keys(fb).forEach(function(fk){
          if(fk!==cell[0]+","+cell[1]&&fb[fk]&&fb[fk].fury)score+=14;
        });
      }
      if(SPECIES[species].support&&cell[0]>=1&&cell[0]<=3)score+=1.2;
      if(score>bestScore){bestScore=score;bestCell=cell;}
    });
    var placedBotUnit=this.place(bestCell[0],bestCell[1],species,0);
    var botBlessMana=blessingSummonMana(species);
    if(botBlessMana)this.gainMana(botBlessMana);
    xerneasOnUnitAppeared(this.xerneasSide(),placedBotUnit,{});
    if(this.heroFx){
      heroFxManaSpent(this.heroSide(),cost);
      heroFxOnSummon(this.heroSide(),cost);
    }
  }
  /* Dragonite do bot: transforma a unidade mais fraca em lacaio
     quando o tabuleiro está cheio o bastante. */
  if(this.heroFx&&this.heroFx.heroId==="dragonite"&&
     this.time>=this.heroFx.lacaioNext&&units.length>=8&&
     Math.random()<0.5){
    var lacCand=units.slice().sort(function(x,y){
      return x.stage-y.stage;
    })[0];
    var lacEggStage=lacCand&&isRealPhoenixUnit(lacCand)&&
      !lacCand.phoenixEgg?lacCand.stage:null;
    if(lacCand&&heroFxTransformLacaio(this.heroSide(),lacCand)){
      delete this.board[lacCand.c+","+lacCand.r];
      if(lacEggStage!==null){
        if(!this.phoenix)this.phoenix=createPhoenixState(this.profile.deck);
        var selfLac=this;
        phoenixPlaceEgg(this.board,this.phoenix,lacCand.c,lacCand.r,
          lacEggStage,function(c,r,species,stage){
            return selfLac.place(c,r,species,stage);
          });
      }
    }
  }
  if(this.heroFx&&this.heroFx.heroId==="ash"&&units.length>=8&&
     !this.heroFx.ashCompanion&&Math.random()<0.5){
    var ashCand=units.slice().sort(function(x,y){return y.stage-x.stage;})[0];
    if(ashCand&&heroFxAshSwap(this.heroSide(),ashCand))
      delete this.board[ashCand.c+","+ashCand.r];
  }
};
BotSim.prototype.damage=function(e,amount,atkType,opts){
  if(e.dead||e.hp<=0)return;
  var dealt=amount*effectiveness(atkType,e.type)*aegislashEnemyFactor(e)*
    articunoDamageFactor(e,atkType,this.time,opts)*
    zubatEnemyDamageFactor(e,this.time)*(e.coopDmgTakenMul||1)*
    ((typeof bossShieldActive==="function"&&
      bossShieldActive(e,this.time))?0.40:1);
  this.totalDamage+=Math.min(e.hp,dealt);
  e.hp-=dealt;
  if(e.hp<=0){
    e.dead=true; this.kills++;
    if(!this.coopUnified&&e.pvpWave&&this.cb&&this.cb.onWaveKill)
      this.cb.onWaveKill(e);
    if(this.coopUnified&&window.COOP&&COOP.coopBossDeath)
      COOP.coopBossDeath(e);
    if(this.time<(e.heroFlaskMarkUntil||0)&&(e.heroFlaskManaInc||0)>0)
      e.reward=Math.round(e.reward*(1+e.heroFlaskManaInc));
    this.gainMana(this.cb&&this.cb.onKillReward
      ?this.cb.onKillReward(e.reward):e.reward);
    /* Cajado do bot/parceiro: +mana ao matar. */
    if(this.hero.equip&&this.hero.equip.killMana>0)
      this.gainMana(Math.round(e.reward*this.hero.equip.killMana));
    if(this.zubat&&this.time<(this.zubat.infectedAllyUntil||0)&&e.reward>0)
      this.gainMana(Math.max(1,Math.round(e.reward*0.30)));
    if(this.zubat&&this.time<(this.zubat.infectedStealUntil||0)&&
       e.reward>0&&!this.coopUnified&&this.cb&&this.cb.onZubatEffect)
      this.cb.onZubatEffect({kind:"steal",
        mana:Math.max(1,Math.round(e.reward*0.30))});
    if(e.guardian&&e.guardianDemote)demoteRandomUnit(this.board);
    if(e.miniKind==="queimadura"&&!this.coopUnified&&
       typeof minibossOnDeath==="function"){
      var selfBurn=this;
      minibossOnDeath({name:null,enemies:this.enemies,
        getBoard:function(){return selfBurn.board;},
        setBoard:function(b){selfBurn.board=b;},
        placeUnit:function(c,r,sp,stage){
          return selfBurn.place(c,r,sp,stage);},
        spawnMinion:function(spec){selfBurn.addEnemy(spec,0);},
        unitPos:function(u){
          return cellCenterGeo(selfBurn.geo(),u.c,u.r);},
        float:function(x,y,t,c,sz){
          selfBurn.fxFloats.push({x:x,y:y,text:t,color:c,
            size:sz||14,life:1.1});},
        burst:function(){},clearSelection:function(){}},
        e,this.time);
    }
    if(e.kind==="boss"||e.kind==="miniboss"){
      if(!this.giratina)this.giratina=createGiratinaState(this.profile.deck);
      var waveKey=this.coopUnified
        ?"coop-"+((window.COOP&&COOP.wave)||0)
        :"pvp-"+(this.bossN||Math.floor(this.timeline/60));
      giratinaOnEnemyDeath(this.giratina,this.board,
        botTalentBonuses(this.profile,giratinaSpeciesIdx()),e,waveKey);
    }
  }
};
BotSim.prototype.step=function(dt){
  if(this.finished)return;
  this.time+=dt;
  if(this.coopUnified&&window.G&&G.mode==="coop")
    this.enemies=G.enemies; /* monstros compartilhados do mapa único */
  /* Sem relógio próprio: PVP.tick avança o relógio único da
     partida e entrega as levas aos dois lados no mesmo tick. */
  if(!this.coopUnified){
    applyPvpBossAbilities(this.bossSide());
    if(typeof stepMinibossAbilities==="function"){
      var selfMini=this;
      stepMinibossAbilities({name:null,enemies:this.enemies,
        getBoard:function(){return selfMini.board;},
        setBoard:function(b){selfMini.board=b;},
        placeUnit:function(c,r,sp,stage){
          return selfMini.place(c,r,sp,stage);},
        spawnMinion:function(spec){selfMini.addEnemy(spec,0);},
        unitPos:function(u){
          return cellCenterGeo(selfMini.geo(),u.c,u.r);},
        float:function(x,y,t,c,sz){
          selfMini.fxFloats.push({x:x,y:y,text:t,color:c,
            size:sz||14,life:1.1});},
        burst:function(){},clearSelection:function(){}},
        this.enemies,this.time);
    }
  }
  if(this.hero.abilityCd>0)this.hero.abilityCd-=dt;
  if(this.hero.pop>0)this.hero.pop=Math.max(0,this.hero.pop-dt*2.2);
  Object.keys(this.board).forEach(function(k){
    var u=this.board[k];
    if(u.pop>0)u.pop=Math.max(0,u.pop-dt*3);
  },this);
  stepVisualProjectiles(this.fxProjectiles,this.fxParticles,dt);
  stepParticlesFx(this.fxParticles,dt);
  this.fxFloats=(this.fxFloats||[]).filter(function(fl){
    fl.life-=dt; fl.y-=34*dt; return fl.life>0;
  }).slice(-24); /* teto de textos do bot/parceiro (2.31) */
  this.supportManaTimer+=dt;
  if(this.hero.equip&&this.hero.equip.manaRegen>0){
    this.equipManaAcc=(this.equipManaAcc||0)+this.hero.equip.manaRegen*dt;
    if(this.equipManaAcc>=1){
      var regenWholeBot=Math.floor(this.equipManaAcc);
      this.equipManaAcc-=regenWholeBot; this.gainMana(regenWholeBot);
    }
  }
  if(this.supportManaTimer>=5){
    this.supportManaTimer=0;
    var botSupportMana=supportManaPerTick(this.board,
      this.coopUnified?coopManaProgress(window.COOP?COOP.matchFloor:1,
        window.COOP?COOP.wave:1):pvpManaProgress(this.timeline));
    this.gainMana(botSupportMana);
    if(botSupportMana>0)Object.keys(this.board).forEach(function(k){
      var su=this.board[k];
      if(SPECIES[su.species].support&&
         SPECIES[su.species].support.some(function(b){return b.kind==="mana";})){
        var sctr=cellCenterGeo(this.geo(),su.c,su.r);
        markAttackAnim(su,sctr.x,sctr.y,sctr.x,sctr.y-60,"support",this.time);
      }
    },this);
  }
  if(this._xerneasInitialPending){
    this._xerneasInitialPending=false;
    Object.keys(this.board).forEach(function(k){
      xerneasOnUnitAppeared(this.xerneasSide(),this.board[k],{});
    },this);
  }
  this.thinkTimer-=dt;
  if(this.thinkTimer<=0&&!this.manual){
    /* Bot pensa mais rápido e, nas arenas altas, faz mais de uma
       ação por decisão (fundir + invocar, como um jogador rápido)
       — a mana continua sendo o limite, sem trapaça. */
    var actions=this.arena>=7?3:this.arena>=4?2:1;
    for(var ai=0;ai<actions;ai++)this.think();
    this.thinkTimer=Math.max(0.45,1.95-arenaPowerLevel(this.arena)*0.15)*rand(0.8,1.2);
  }
  if(!this.coopUnified&&this.spawnQueue.length&&!this.bossGate&&
     !(this.heroFx&&this.time<(this.heroFx.holdUntil||0))){
    this.spawnTimer-=dt;
    if(this.spawnTimer<=0){
      this.addEnemy(this.spawnQueue.shift(),0);
      this.spawnTimer=0.45;
    }
  }
  if(this.articuno)stepArticunoSide(this.articunoSide(0),dt);
  if(this.mime)stepMimeState(this.mime,this.board,this.enemies,this.time,
    botTalentBonuses(this.profile,harlequinSpeciesIdx()));
  if(this.zapdos)stepZapdosState(this.zapdos,this.time);
  if(this.zubat)stepZubatSide(this.zubatSide());
  if(this.mewtwo)stepMewtwoSide(this.mewtwoSide());
  if(this.giratina){
    giratinaStep(this.giratina,this.board,
      botTalentBonuses(this.profile,giratinaSpeciesIdx()),this.time);
    var selfShadow=this;
    (this.giratina.shadows||[]).forEach(function(sh){
      if(sh.pop>0)sh.pop=Math.max(0,sh.pop-dt*3);
      sh.cool-=dt;
      if(sh.cool>0||!selfShadow.enemies.length)return;
      var owner=selfShadow.coopUnified?"partner":null;
      var target=pickTarget(selfShadow.enemies,"first",sh.x,sh.y,0,null,owner);
      if(!target)return;
      sh.cool=1/Math.max(0.1,sh.rate||(1/0.45));
      markAttackAnim(sh,sh.x,sh.y,target.x,target.y,"shot",selfShadow.time);
      giratinaProjectileFactors(sh.stage).forEach(function(factor){
        spawnVisualProjectile(selfShadow.fxProjectiles,sh.x,sh.y-22,
          target.x,target.y-6,{type:"ghost",ability:"giratina",
            species:giratinaSpeciesIdx(),stage:sh.stage,style:"ghost",
            fury:false,harmony:false});
        var dmg=sh.dmg*factor;
        if((target.kind==="boss"||target.kind==="miniboss")&&sh.bonusDmg)
          dmg+=sh.bonusDmg*factor;
        if(sh.critChance&&Math.random()<sh.critChance)
          dmg*=(sh.critDmgMul||2);
        selfShadow.damage(target,dmg,"ghost");
        var from=target,hit=[target];
        for(var rc=0;rc<4;rc++){
          var best=null,bd=190;
          selfShadow.enemies.forEach(function(o){
            if(hit.indexOf(o)>=0||o.dead||!coopCanTarget(owner,o))return;
            var d=Math.hypot(o.x-from.x,o.y-from.y);
            if(d<bd){bd=d;best=o;}
          });
          if(!best)break;
          selfShadow.damage(best,dmg*0.40,"ghost");
          hit.push(best);from=best;
        }
      });
    });
    if(!this.coopUnified)
      compactAlive(this.enemies);
  }
  if(this.heroFx)heroFxStep(this.heroSide(),dt);
  if(this.engineer)stepEngineerState(this.engineer,this.board,
    botTalentBonuses(this.profile,engineerSpeciesIdx()),this.time,Math.random,
    {zapdos:this.zapdosContext()});
  var i,e;
  var stepAura=pvpBossAura(this.enemies,this.time);
  /* Criaturas/tornados uma vez por passo (antes cada monstro
     varria todos os outros: O(n²) no campo cheio do bot). */
  var botCreatures=[],botTornadoes=[];
  for(var bci=0;bci<this.enemies.length;bci++){
    var bo=this.enemies[bci];
    if(bo.creature&&!bo.dead)botCreatures.push(bo);
    if(typeof minibossTornadoActive==="function"&&
       minibossTornadoActive(bo,this.time))botTornadoes.push(bo);
  }
  /* No mapa único quem move/vaza os monstros dos dois fluxos é o
     motor principal (js/battle.js); aqui o parceiro só ataca. */
  for(i=this.coopUnified?-1:this.enemies.length-1;i>=0;i--){
    e=this.enemies[i];
    for(var d=e.dots.length-1;d>=0;d--){
      if(this.time>e.dots[d].until){e.dots.splice(d,1);continue;}
      var dotDmg=e.dots[d].dps*dt*
        articunoDamageFactor(e,e.dots[d].kind,this.time);
      this.totalDamage+=Math.min(Math.max(e.hp,0),dotDmg);
      e.hp-=dotDmg;
      if(e.hp<=0){e.dead=true;this.kills++;
        if(e.pvpWave&&this.cb&&this.cb.onWaveKill)this.cb.onWaveKill(e);
        this.gainMana(e.reward+Math.round(e.reward*
          ((this.hero.equip&&this.hero.equip.killMana)||0)));break;}
    }
    if(e.dead){this.enemies.splice(i,1);continue;}
    var slow=this.time<e.slowUntil?e.slowFactor:1;
    var iceSpeed=articunoEnemySpeedFactor(e,this.articuno,this.time);
    slow=Math.min(slow,iceSpeed.frost)*iceSpeed.path;
    if(!e.creature&&botCreatures.some(function(o){
      return Math.hypot(o.x-e.x,o.y-e.y)<150;
    }))slow*=1.20;
    if(this.time<e.stunUntil)slow=0;
    if(botTornadoes.length&&botTornadoes.some(function(o){
         return Math.hypot(o.x-e.x,o.y-e.y)<170;}))slow*=1.35;
    if(typeof bossDashActive==="function"&&bossDashActive(e,this.time))
      slow=Math.max(slow,2.1);
    var desiredDist=e.dist+e.speed*slow*
      enemyPathSpeedFactor(e,false)*
      (e.bossId?stepAura.bossSpeedMul:stepAura.enemySpeedMul)*dt;
    if(this.heroFx)
      desiredDist=heroFxEnemyAdvance(this.heroSide(),e,dt,desiredDist);
    e.dist=desiredDist;
    var epos=posAtGeo(this.geo(),e.dist); e.x=epos.x; e.y=epos.y;
    if(e.flash>0)e.flash-=dt;
    if(e.dist>=crystalTouchDist(e,false)){ /* 2.33: encostou no cristal */
      this.enemies.splice(i,1);
      if(this.hero.equip&&this.hero.equip.leakBlock>0&&
         Math.random()<this.hero.equip.leakBlock)continue; /* escudo */
      this.hearts-=e.leak; this.leaked+=e.leak;
      if(this.cb.onLeak)this.cb.onLeak(e);
      if(this.hearts<=0){
        this.hearts=0; this.finished=true;
        if(this.cb.onDefeat)this.cb.onDefeat();
        return;
      }
    }
  }
  /* Guardiões aliados do bot (cooperativo). */
  if(this.guardians&&this.guardians.length){
    this.guardians=this.guardians.filter(function(g){return this.time<g.until;},this);
    this.guardians.forEach(function(g,gi){
      if(g.pop>0)g.pop=Math.max(0,g.pop-dt*2.5);
      g.cool-=dt;
      if(g.cool<=0&&this.enemies.length){
        var gt=pickTarget(this.enemies,"first",this.geo().heroX-52-gi*26,this.geo().heroY-24,0,null,this.coopUnified?"partner":null);
        if(gt){
          g.cool=1/g.rate;
          markAttackAnim(g,this.geo().heroX-52-gi*26,this.geo().heroY-24,
            gt.x,gt.y,"fury",this.time);
          spawnVisualProjectile(this.fxProjectiles,this.geo().heroX-52-gi*26,
            this.geo().heroY-44,gt.x,gt.y-6,
            {type:"fire",ability:"fire",species:furySpeciesIdx(),stage:2,
             style:"moltres",fury:false,harmony:false});
          this.damage(gt,g.dmg,"fire");
        }
      }
    },this);
    if(!this.coopUnified)
      compactAlive(this.enemies);
  }
  /* Unidades atacam com a MESMA mira do jogador: alcance livre,
     curto alcance só perto, prioridade por característica.
     O herói do bot NÃO ataca constantemente — só a habilidade. */
  var self=this;
  var attack=function(st,stage,species,x,y,unit){
    var type=st.type,tb=st.tb||{};
    var targets=pickTargets(self.enemies,st.target||"first",x||360,y||self.geo().BY+144,
      st.shortRange||0,st.zapdos?1+ZAPDOS_CHAIN_TARGETS:1+(st.extraTargets||0),
      self.coopUnified?"partner":null);
    if(!targets.length)return false;
    /* Visual igual ao do jogador: gesto + projétil por tipo voando
       até o alvo. O dano do bot continua resolvido na simulação. */
    var style=attackStyleFor(species,type,st.abilityKind||type);
    var kind=st.fury?"fury":style==="celebi"?"celebi":style==="melee"?"melee"
      :(SPECIES[species].cat==="suporte"?"support":"shot");
    if(unit)markAttackAnim(unit,x,y,targets[0].x,targets[0].y,kind,self.time);
    if(st.fury){
      burstFx(self.fxParticles,x,y-8,"moltres",10,{rise:110,grav:-40,speed:120,size:6});
      ringFx(self.fxParticles,x,y-8,"moltres",54);
    }
    targets.forEach(function(target){
      var ang=Math.atan2((target.y-6)-(y-22),target.x-x);
      muzzleFx(self.fxParticles,x+Math.cos(ang)*26,y-22+Math.sin(ang)*26,style,ang);
      spawnVisualProjectile(self.fxProjectiles,x,y-22,target.x,target.y-6,
        {type:type,ability:st.abilityKind||type,species:species,stage:stage,
         style:style,fury:st.fury,harmony:st.harmony});
      if(!st.zapdos&&(st.abilityKind||type)==="electric"){
        var chain=self.enemies.filter(function(en){
            return en!==target&&!en.dead&&coopCanTarget(self.coopUnified?"partner":null,en);
          })
          .sort(function(a,b){return b.dist-a.dist;})
          .slice(0,1+evoStageOf(Math.min(6,stage||0)));
        var from=target;
        chain.forEach(function(en){
          fxPushParticle(self.fxParticles,{bolt:true,x1:from.x,y1:from.y,
            x2:en.x,y2:en.y,life:.18,max:.18,color:"#ffe94d",seed:rand(0,6.28)});
          from=en;
        });
      }
    });
    var zapdosLightning=!!(st.zapdos&&st.zapdos.lightningChance&&
      Math.random()<st.zapdos.lightningChance);
    var hitOne=function(target,ti,factorOverride){
    var zapFactor=st.zapdos?(ti===0?1:st.zapdos.chainFactor):1;
    var shotFactor=factorOverride===undefined?1:factorOverride;
    var dmg=st.dmg*zapFactor*shotFactor;
    /* Selo Amaldiçoado: dano da unidade selada cura o chefe. */
    if(unit&&self.time<(unit.cursedUntil||0)&&unit.curseBoss&&
       !unit.curseBoss.dead){
      var priest=unit.curseBoss;
      priest.hp=Math.min(priest.maxHp,priest.hp+dmg);
      return true;
    }
    var killsBefore=self.kills;
    if((target.kind==="boss"||target.kind==="miniboss")&&st.bonusDmg)
      dmg+=st.bonusDmg*zapFactor*shotFactor;
    if((target.kind==="boss"||target.kind==="miniboss")&&
       self.hero.equip&&self.hero.equip.bossDmg)
      dmg*=1+self.hero.equip.bossDmg; /* lança */
    /* Procs de habilidade espelhados do jogador (applyHit em
       battle.js), com maestria e abilityMul dos talentos — antes o
       bot e o parceiro do cooperativo ignoravam os dois, e aço/
       lutador/normal nem existiam aqui. */
    var ab0=st.abilityKind||type;
    var fstage0=Math.max(0,Math.min(6,stage||0));
    var fm0=FUSION_ABILITY_MUL[fstage0];
    var m0=(tb.abilityMul||1)*fm0, mastery0=!!tb.mastery;
    var giratinaTbHit=botTalentBonuses(self.profile,giratinaSpeciesIdx());
    var critChance=Math.min(0.75,(st.critChance||0)+
      ((isGiratinaSpecies(species)&&giratinaTbHit.giratinaParasite&&
        (target.kind==="boss"||target.kind==="miniboss"))?0.05:0));
    var preCritBot=dmg, critBot=false;
    if(ab0==="fighting"){
      if(Math.random()<Math.min(0.5,(mastery0?0.40:0.25)*m0)){dmg*=2.5;critBot=true;}
    }else if(ab0==="dragon"){
      if(Math.random()<Math.min(0.5,(mastery0?0.30:0.15)*m0)){dmg*=2;critBot=true;}
    }else if(critChance&&Math.random()<critChance){
      dmg*=(st.critDmgMul||tb.critDmgMul||2);critBot=true;
    }
    if(critBot&&typeof minibossCritAura==="function"&&
       minibossCritAura(self.enemies,target))
      dmg=preCritBot+(dmg-preCritBot)*0.30;
    if(isVampireSpecies(species)){
      if(tb.zubatSaturation&&st.zubatEmpower&&st.zubatEmpower.kind&&
         self.time<(target.bitttenUntil||0))
        dmg*=1+0.15*((stage||0)+1);
      markBittenEnemy(target,stage,self.time,tb,
        zubatEmpoweredCount(self.board,self.time));
    }
    dmg=applyDebuffHit({board:self.board,enemies:self.enemies,time:self.time,
      tbFor:function(idx){return botTalentBonuses(self.profile,idx);},
      damage:function(e,amt,ty){self.damage(e,amt,ty);},
      gainMana:function(n){self.gainMana(n);},
      float:function(x,y,t,c,sz){self.fxFloats.push({x:x,y:y,text:t,color:c,size:sz||14,life:1.1});},
      ownerSide:self.coopUnified?"partner":null},target,
      {species:species,stage:stage,sourceUnit:unit},dmg);
    if(target.dead)return true;
    self.damage(target,dmg,type);
    if(isGiratinaSpecies(species)){
      var ricFrom=target,ricHit=[target];
      for(var rc2=0;rc2<4;rc2++){
        var ricBest=null,ricBd=190;
        self.enemies.forEach(function(o){
          if(ricHit.indexOf(o)>=0||o.dead||
             !coopCanTarget(self.coopUnified?"partner":null,o))return;
          var rd=Math.hypot(o.x-ricFrom.x,o.y-ricFrom.y);
          if(rd<ricBd){ricBd=rd;ricBest=o;}
        });
        if(!ricBest)break;
        self.damage(ricBest,dmg*0.40,type);
        ricHit.push(ricBest);ricFrom=ricBest;
      }
    }
    if(st.phoenix&&st.phoenix.armorBreak&&!target.dead){
      target.vulnRate=0.08;
      target.vulnStacks=self.time<target.vulnUntil
        ?Math.min(5,(target.vulnStacks||0)+1):1;
      target.vulnUntil=self.time+3*(1+fstage0*0.09);
    }
    if(self.kills>killsBefore&&isVampireSpecies(species)&&
       st.zubatEmpower&&st.zubatEmpower.kind&&target.reward>0)
      self.gainMana(Math.max(1,Math.round(target.reward*0.05)));
    /* Talentos/Harmonia do bot: área, empurrão, lentidão, atordoar e mana. */
    var splashFx=(st.zapdos&&ti>0)?null:(tb.splash||null);
    if(!st.zapdos||ti===0)
    [st.harmonySplash,st.furySplash,st.engineerArea,st.zubatSplash,(ti===0&&st.phoenix?st.phoenix.cone:null)].forEach(function(extra){
      if(!extra)return;
      splashFx=splashFx
        ?{radius:Math.max(splashFx.radius,extra.radius),
          factor:Math.max(splashFx.factor,extra.factor)}
        :extra;
    });
    if(splashFx&&ab0!=="rock"&&ab0!=="dragon"&&ab0!=="ground")
      self.enemies.slice().forEach(function(en){
      var splashDist=self.coopUnified
        ?Math.hypot(en.x-target.x,en.y-target.y)
        :Math.abs(en.dist-target.dist);
      if(en!==target&&!en.dead&&coopCanTarget(self.coopUnified?"partner":null,en)&&
         splashDist<splashFx.radius)
        self.damage(en,dmg*splashFx.factor*
          ((en.kind==="boss"||en.kind==="miniboss")&&splashFx.factor>=1?0.4:1),type);
        if(ab0==="fire"&&!en.dead)
          addDotAt(en,"fire",dmg*0.18*m0*(st.phoenix?st.phoenix.burnMul:1),
            2.5,false,0,self.time,self.coopUnified?"partner":"bot");
    });
    if(!target.dead){
      if(tb.push)applyPushback(target,tb.push,self.time,{chance:0.30});
      if(tb.slowOnHit){
        var slowFx=typeof tb.slowOnHit==="object"?tb.slowOnHit:{factor:tb.slowOnHit,dur:1.6};
        applySlow(target,slowFx.factor,slowFx.dur||1.6,self.time);
      }
      if(tb.stunChance&&Math.random()<tb.stunChance)
        applyHardControl(target,0.9,self.time);
      if(tb.manaChance&&Math.random()<tb.manaChance&&tryStealMana(target,self.time))self.gainMana(Math.max(1,Math.ceil(manaCommonReward(pvpManaProgress(self.timeline))/2)));
    }
    if(target.dead)return true;
    var ab=ab0;
    var fstage=fstage0, fdur=1+fstage*0.09;
    var m=m0, mastery=mastery0;
    var dotOwner=self.coopUnified?"partner":"bot";
    if(ab==="fire"){
      addDotAt(target,"fire",dmg*0.22*(tb.abilityMul||1)*Math.sqrt(fm0)*
        (mastery?1.6:1)*(st.phoenix?st.phoenix.burnMul:1),
        (mastery?3.5:2.5)*fdur,false,0,self.time,dotOwner);
    }else if(ab==="plant"){
      addDotAt(target,"plant",dmg*0.18*(tb.abilityMul||1)*Math.sqrt(fm0),
        3.5*fdur,false,0,self.time,dotOwner);
      if(Math.random()<(mastery?0.20:0.09*m))
        applyHardControl(target,0.6*fdur,self.time);
    }else if(ab==="poison"){
      var venomMul=(tb.zubatVenom&&self.time<(target.bitttenUntil||0))?1.35:1;
      addDotAt(target,"poison",dmg*0.16*(tb.abilityMul||1)*Math.sqrt(fm0)*
        (mastery?1.5:1)*venomMul,3.5*fdur,true,(mastery?8:5)+fstage,
        self.time,dotOwner);
      if(Math.random()<(mastery?0.25:0.1)&&tryStealMana(target,self.time))
        self.gainMana(Math.max(1,Math.ceil(manaCommonReward(pvpManaProgress(self.timeline))/2)));
    }else if(ab==="bug"){
      addDotAt(target,"bug",dmg*0.15*(tb.abilityMul||1)*Math.sqrt(fm0)*
        (mastery?1.5:1),3.5*fdur,true,(mastery?8:5)+fstage,
        self.time,dotOwner);
      if(Math.random()<(mastery?0.18:0.09*m))
        applyHardControl(target,0.7*fdur,self.time);
    }else if(ab==="ghost"){
      var pctRate=(mastery?0.016:0.01)*(1+fstage*0.08);
      var ghostRule=bossResistance(target);
      if(ghostRule)pctRate=Math.min(pctRate,ghostRule.dotPctCap);
      var ghostDps=Math.max(dmg*0.25*(tb.abilityMul||1)*Math.sqrt(fm0),
        Math.min(target.maxHp*pctRate,
          dmg*0.9*(tb.abilityMul||1)*Math.sqrt(fm0)));
      addDotAt(target,"ghost",ghostDps,3*fdur,false,0,self.time,dotOwner);
      applySlow(target,Math.max(0.55,0.8-fstage*0.04),1.2*fdur,self.time);
      var curseR=ghostCurseRadius(fstage,mastery);
      self.enemies.slice().forEach(function(en){
        if(en!==target&&!en.dead&&coopCanTarget(self.coopUnified?"partner":null,en)&&
           Math.hypot((en.x||0)-(target.x||0),(en.y||0)-(target.y||0))<curseR){
          addDotAt(en,"ghost",ghostDps*0.45,3*fdur,false,0,self.time,dotOwner);
          applySlow(en,0.85,1*fdur,self.time);
        }
      });
    }else if(ab==="ice"&&isBlizzardSpecies(species)){
      var aStats=articunoStats(self.profile.levels[species]||7);
      applyFrostSlow(target,aStats.slowPct*(1+fstage*0.18),
        Math.min(50,20+fstage*5),1.6*fdur,self.time);
    }else if(ab==="water"){
      applySlow(target,Math.max(0.35,(mastery?0.5:0.65)-fstage*0.03),
        (mastery?2.4:1.6)*fdur,self.time);
    }else if(ab==="ice"){
      applySlow(target,Math.max(0.28,0.45-fstage*0.025),1.8*fdur,self.time);
      if(Math.random()<(mastery?0.20:0.11*m))
        applyHardControl(target,0.8*fdur,self.time);
    }else if(st.zapdos){
      /* Cadeia própria nos 5 alvos; Ataque do Raio só no principal. */
      if(ti===0&&zapdosLightning&&!target.dead){
        fxPushParticle(self.fxParticles,{bolt:true,x1:target.x,
          y1:target.y-150,x2:target.x,y2:target.y,life:.18,max:.18,
          color:"#ffe94d",seed:rand(0,6.28)});
        burstFx(self.fxParticles,target.x,target.y-8,"zapdos",12,
          {speed:230,size:6});
        self.fxFloats.push({x:target.x,y:target.y-target.size-30,
          text:"⚡ ATAQUE DO RAIO!",color:"#ffe94d",size:15,life:1.1});
        self.damage(target,st.dmg*2,type);
      }
    }else if(ab==="electric"){
      var others=self.enemies.filter(function(en){
          return en!==target&&!en.dead&&coopCanTarget(self.coopUnified?"partner":null,en);
        })
        .sort(function(a,b){return b.dist-a.dist;})
        .slice(0,1+evoStageOf(fstage)+(fstage>=6?1:0)+(mastery?1:0));
      var chainFactor=Math.min(0.88,(mastery?0.70:0.55)*(1+fstage*0.06));
      others.forEach(function(en){self.damage(en,dmg*chainFactor,type);});
    }else if(ab==="rock"||ab==="ground"||ab==="dragon"){
      var areaRadius=(ab==="rock"?78:ab==="ground"?76:70)+fstage*7+
        (mastery?30:0);
      var areaFactor=Math.min(0.92,(mastery?0.8:0.6)*(1+fstage*0.06));
      self.enemies.slice().forEach(function(en){
        var areaDist=self.coopUnified
          ?Math.hypot(en.x-target.x,en.y-target.y)
          :Math.abs(en.dist-target.dist);
        if(en!==target&&!en.dead&&coopCanTarget(self.coopUnified?"partner":null,en)&&
           areaDist<areaRadius)
          self.damage(en,dmg*areaFactor,type);
      });
    }else if(ab==="psychic"){
      if(Math.random()<(mastery?0.24:0.15*m)){
        applyHardControl(target,1*fdur,self.time);
        applyPushback(target,(mastery?42:27)*(1+fstage*0.12),self.time,{guaranteed:true});
      }
    }else if(ab==="fairy"){
      if(Math.random()<(mastery?0.26:0.16*m))
        applyHardControl(target,0.9*fdur,self.time);
    }else if(ab==="steel"){
      target.vulnRate=mastery?0.12:0.08;
      target.vulnStacks=self.time<target.vulnUntil
        ?Math.min((mastery?8:5)+fstage,target.vulnStacks+1):1;
      target.vulnUntil=self.time+3*fdur;
    }else if(ab==="normal"){
      if(Math.random()<Math.min(0.55,(mastery?0.35:0.2)*m))
        self.damage(target,dmg*0.9,type);
    }else if(ab==="flying"){
      applyPushback(target,(mastery?36:24)*(1+fstage*0.12),self.time,{chance:mastery?0.45:0.35});
    }
    if(self.kills>killsBefore&&isFurySpecies(species)&&
       tb.guardianSwiftChance&&Math.random()<tb.guardianSwiftChance)
      self.summonGuardian(true);
    };
    targets.forEach(function(target,ti){
      if(isGiratinaSpecies(species)){
        giratinaProjectileFactors(stage).forEach(function(factor){
          hitOne(target,ti,factor);
        });
        var gTb=botTalentBonuses(self.profile,giratinaSpeciesIdx());
        if(unit&&isRealGiratinaUnit(unit)&&gTb.giratinaStealth&&
           Math.random()<0.07*fusionLevel(stage))
          hitOne(target,ti,1.5);
      }else hitOne(target,ti,1);
    });
    if(st.genesect&&st.genesect.laser&&targets.length&&
       Math.random()<0.20){
      var lt=targets.slice().sort(function(a,b){
        return (b.dist||0)-(a.dist||0);})[0];
      hitOne(lt,0,(lt.kind==="boss"||lt.kind==="miniboss")?4.75:3.25);
    }
    return true;
  };
  if(!this.debuff)this.debuff=createDebuffState(this.profile.deck);
  var selfDebuff=this;
  stepDebuffState(this.debuff,{board:this.board,enemies:this.enemies,time:this.time,
    tbFor:function(idx){return botTalentBonuses(this.profile,idx);}.bind(this),
    damage:function(e,amt,ty){this.damage(e,amt,ty);}.bind(this),
    gainMana:function(n){this.gainMana(n);}.bind(this),
    float:this.coopUnified&&typeof addFloat==="function"?addFloat
      :function(x,y,t,c,sz){this.fxFloats.push({x:x,y:y,text:t,color:c,size:sz||14,life:1.1});}.bind(this),
    ownerSide:this.coopUnified?"partner":null,
    mode:this.coopUnified?"coop":"pvp",deck:this.profile.deck,
    projectiles:this.fxProjectiles,
    onCurseCircle:function(){
      if(typeof G!=="undefined"&&G){
        if(!G.debuff)G.debuff=createDebuffState(META.deck);
        G.debuff.curseCircle=mismagiusRandomCell(Math.random,null);
        G.debuff.curseCircleHostile=true;
      }
    }.bind(this),
    onAegislashRed:function(ev){
      if(typeof G!=="undefined"&&G&&G.board)
        applyAegislashRedToBoard(G.board,sanitizeDebuffTb(ev),
          Math.random,typeof addFloat==="function"?addFloat:null,null,
          ev.factor||1,{list:G.projectiles,from:{x:360,y:BY-72},
            stage:ev.stage||0,time:G.time});
    },
    onPolymorph:function(u){
      this.triggerDebuffFusion([u.species],u,[u]);
    }.bind(this),
    centerFn:function(c,r){return cellCenterGeo(selfDebuff.geo(),c,r);}});
  stepXatuPending(this.board,this.time,null);
  /* Herói do bot não ataca constantemente: só a habilidade. */
  Object.keys(this.board).forEach(function(k){
    var u=self.board[k];
    u.cool-=dt;
    /* unitDps só quando vai atirar/pulsar (antes: 15x por quadro). */
    var pulseDue=isFurySpecies(u.species)&&!u.iceFrozen&&
      self.time>=(u.pulseAt||0);
    if(u.cool>0&&!pulseDue)return;
    if(!self.enemies.length&&!pulseDue)return;
    var st=self.unitDps(u);
    if(st.fury&&st.tb&&st.tb.moltresPulse&&!u.iceFrozen&&self.time>=(u.pulseAt||0)){
      u.pulseAt=self.time+4;
      var pctr=cellCenterGeo(self.geo(),u.c,u.r);
      ringFx(self.fxParticles,pctr.x,pctr.y-8,"moltres",150);
      self.enemies.slice().forEach(function(e){
        if(e.dead||!coopCanTarget(self.coopUnified?"partner":null,e)||
           Math.hypot(e.x-pctr.x,e.y-pctr.y)>165)return;
        if(st.tb.moltresArmorBreak&&!e.dead){
          e.vulnRate=0.08;
          e.vulnStacks=self.time<e.vulnUntil?Math.min(5,(e.vulnStacks||0)+2):2;
          e.vulnUntil=self.time+4;
        }
        self.damage(e,st.dmg*0.35,"fire");
      });
      if(!self.coopUnified)
        compactAlive(self.enemies);
    }
    if(u.cool<=0&&self.enemies.length){
      var ctr=cellCenterGeo(self.geo(),u.c,u.r);
      if(st.rate>0&&!u.phoenixEgg&&!u.iceFrozen&&!(u.frozenUntil>self.time)&&!((u.sleepUntil||0)>self.time)&&
         attack(st,u.stage,u.species,ctr.x,ctr.y,u))
        u.cool=1/st.rate;
    }
  });
  if(!this.coopUnified)
    compactAlive(this.enemies);
  /* Chefe do bot resolvido (morto ou vazado): avisa a partida para
     liberar a espera sincronizada quando o jogador também resolver. */
  if(this.bossGate&&!this.bossResolved&&this.bossN>0&&
     !pvpActiveBosses(this.enemies).length){
    this.bossResolved=true;
    if(this.cb.onBossResolved)this.cb.onBossResolved(this.bossN);
  }
  /* Matar rápido puxa a onda oculta dos dois (ver PVP.advanceWave):
     o bot conta os abates da onda igual ao jogador. */
};

/* ================= PVP (online + bot) ================= */

/* 2.36: validação na origem do snapshot do oponente. Unidade
   com species inválido (versão diferente/dado corrompido) não
   entra: antes ela quebrava computeBoardBonuses/desenho a cada
   quadro e disparava a recuperação sem parar. Números são
   forçados finitos e listas têm teto. */
function sanitizeOppSnapshot(p){
  if(!p||typeof p!=="object")return null;
  function num(v,def){v=+v;return isFinite(v)?v:def;}
  function clamp(v,lo,hi){return Math.min(hi,Math.max(lo,v));}
  p.hearts=clamp(num(p.hearts,3),0,9);
  p.kills=Math.max(0,num(p.kills,0));
  p.damage=Math.max(0,num(p.damage,0));
  p.mana=num(p.mana,0);
  ["timeline","waveNominalAt","nextSpawnAt","nextBossIn","summonLockIn"]
    .forEach(function(k){p[k]=num(p[k],0);});
  ["bossN","spawnIndex","waveN","aliveMonsters","matchArena"]
    .forEach(function(k){p[k]=Math.max(0,Math.floor(num(p[k],0)));});
  if(!Array.isArray(p.recentSpawns))p.recentSpawns=[];
  else p.recentSpawns=p.recentSpawns.slice(-12);
  if(!Array.isArray(p.cardLevels))p.cardLevels=[];
  else p.cardLevels=p.cardLevels.slice(0,16)
    .map(function(v){return clamp(num(v,1),1,5);});
  var seen={};
  p.units=(Array.isArray(p.units)?p.units:[]).slice(0,15)
    .filter(function(u){
      if(!u||typeof u!=="object")return false;
      var sp=Math.floor(num(u.species,-1));
      if(!SPECIES[sp])return false;
      u.species=sp;
      u.c=clamp(Math.floor(num(u.c,0)),0,4);
      u.r=clamp(Math.floor(num(u.r,0)),0,2);
      var k=u.c+","+u.r;
      if(seen[k])return false;
      seen[k]=1;
      u.stage=clamp(Math.floor(num(u.stage,0)),0,6);
      u.dex=clamp(Math.floor(num(u.dex,1)),1,1025);
      u.xatuIn=clamp(num(u.xatuIn,0),0,10);
      u.xatuDemote=clamp(Math.floor(num(u.xatuDemote,1)),1,2);
      return true;
    });
  p.enemies=(Array.isArray(p.enemies)?p.enemies:[]).slice(0,160)
    .filter(function(e){return e&&typeof e==="object";})
    .map(function(e){
      e.dex=clamp(Math.floor(num(e.dex,1)),1,1025);
      e.size=clamp(num(e.size,1),0.2,4);
      e.distFrac=clamp(num(e.distFrac,0),0,1.2);
      e.hpFrac=clamp(num(e.hpFrac,1),0,1);
      e.hp=Math.max(0,num(e.hp,0));
      e.maxHp=Math.max(1,num(e.maxHp,1));
      if(["common","fast","tank","miniboss","boss"].indexOf(e.kind)<0)
        e.kind="common";
      e.icons=String(e.icons||"").slice(0,12);
      e.name=String(e.name||"").slice(0,40);
      return e;
    });
  p.projectiles=(Array.isArray(p.projectiles)?p.projectiles:[])
    .slice(-24).filter(function(pr){
      return pr&&isFinite(+pr.x)&&isFinite(+pr.y)&&
        isFinite(+pr.tx)&&isFinite(+pr.ty);
    });
  if(p.hero&&typeof p.hero==="object"){
    p.hero.dex=clamp(Math.floor(num(p.hero.dex,25)),1,1025);
    p.hero.abilityCd=num(p.hero.abilityCd,0);
  }else p.hero=null;
  if(p.bossGate&&typeof p.bossGate!=="object")p.bossGate=null;
  return p;
}
function sanitizeOppProfile(p){
  if(!p||typeof p!=="object")return p;
  if(Array.isArray(p.deck))
    p.deck=p.deck.slice(0,16).map(function(v){return Math.floor(+v);})
      .filter(function(v){return SPECIES[v];});
  if(p.cards&&typeof p.cards==="object")
    Object.keys(p.cards).forEach(function(k){
      if(!SPECIES[+k])delete p.cards[k];
      else if(p.cards[k])p.cards[k].level=
        Math.min(15,Math.max(1,+p.cards[k].level||1));
    });
  return p;
}
function compactAlive(list){
  var w=0;
  for(var i=0;i<list.length;i++)if(!list[i].dead)list[w++]=list[i];
  list.length=w;
  return list;
}
var PVP={
  state:"idle", /* idle|searching|inviting|matched|countdown|playing|finished */
  opponent:null, isBot:false, bot:null,
  friendly:false, challengeId:null, challengeFriend:null,
  challengeTimer:null, challengeResendTimer:null, rematchFriend:null,
  seed:0, matchId:null, isHost:false,
  lobbyChannel:null, matchChannel:null,
  searchDeadline:0, searchStartedAt:0, searchPhase:1,
  searchTimer:null, heartbeatTimer:null,
  matchedTimer:null, handshakeTimer:null, countdownTimer:null,
  countdownStartAt:0, lastLobbyTrackAt:0, ignoredOpponents:{},
  lastOppSeen:0, oppState:null, resultApplied:false, oppDeckSig:"", oppPanelSig:"",
  bossN:0, nextBossAt:PVP_BOSS_FIRST_AT_S,
  /* Agendador único da partida: um relógio, um índice interno de
     leva (invisível) e uma arena — iguais dos dois lados. */
  timeline:0, spawnIndex:0, nextSpawnAt:PVP_FIRST_SPAWN_AT,
  recentSpawns:[], matchArena:1,
  /* Onda oculta compartilhada: mesma nos dois lados. */
  waveN:1, waveNominalAt:0, waveStartedAt:0,
  localWaveKills:0, botWaveKills:0,
  bossGate:null, pendingOppBossDone:{}, pendingPressure:[],

  profile:function(){
    var displayName=(window.Account&&Account.user)?Account.displayName():"Treinador";
    var levels={};
    META.deck.forEach(function(idx){levels[idx]=META.cards[idx].level;});
    var heroDisp=heroDisplay(heroById(META.heroId));
    return {
      userId:window.Account&&Account.user?Account.user.id:"local",
      name:displayName,
      trophies:pvpTrophies(), arena:currentArena().n,
      phase:this.searchPhase||1,
      deck:META.deck.slice(), levels:levels,
      deckDisp:META.deck.map(function(idx){
        var disp=speciesDisplay(idx);
        return {idx:idx,dex:disp.dex,rarity:SPECIES[idx].rarity,
          name:disp.name,cat:SPECIES[idx].cat,target:SPECIES[idx].target,
          talentRows:speciesHasTalents(idx)?talentUnlockedCount(META.cards[idx]):null};
      }),
      heroId:META.heroId, heroDex:heroDisp.dex, heroRarity:heroById(META.heroId).rarity,
      heroLevel:META.heroes[META.heroId].level,
      heroSkills:META.heroes[META.heroId].skills||{},
      equip:normalizeEquipmentBonuses(heroEquipmentBonuses(META.heroId)),
      accountCrit:accountCrit()
    };
  },

  /* ----- busca de oponente ----- */
  startSearch:function(){
    if(META.deck.length<5){
      toast("🎴 Deck incompleto: monte 5 na Coleção");
      showTab("collection"); return;
    }
    if(window.PhaseModal)PhaseModal.close();
    this.cleanup();
    this.friendly=false; this.challengeId=null;
    this.challengeFriend=null; this.rematchFriend=null;
    this.state="searching"; this.isBot=false; this.opponent=null;
    this.resultApplied=false; this.oppState=null;
    this.searchStartedAt=Date.now();
    this.searchDeadline=this.searchStartedAt+PVP_SEARCH_MS;
    this.searchPhase=1;
    this.ignoredOpponents={}; this.lastLobbyTrackAt=0;
    this.showSearch("Procurando na sua arena…");
    var self=this;
    this.searchTimer=setInterval(function(){
      if(self.state!=="searching")return;
      var now=Date.now();
      var left=Math.max(0,Math.ceil((self.searchDeadline-now)/1000));
      var phase=(now-self.searchStartedAt>=PVP_MATCH_PHASE1_MS)?2:1;
      if(phase!==self.searchPhase)self.searchPhase=phase;
      /* Heartbeat da presença (e aviso da fase): quem já entrou
         em partida para de renovar e some dos candidatos dos
         outros em segundos — partida alheia nunca bloqueia a
         busca de ninguém. */
      if(self.lobbyChannel&&now-self.lastLobbyTrackAt>=3000)
        self.trackLobby(now);
      self.showSearch(phase===1
        ?"Procurando na sua arena…"
        :"Ampliando a busca… (uma arena acima ou abaixo)");
      if(left<=0){
        self.startBotMatch("Ninguém online agora — bot da sua arena!");
        return;
      }
      /* Reavalia a cada tique: a virada de fase pode liberar um
         oponente ±1 que já estava esperando no lobby. */
      self.onLobbySync();
    },250);
    this.joinLobby();
  },
  trackLobby:function(now){
    if(!this.lobbyChannel)return;
    this.lastLobbyTrackAt=now||Date.now();
    try{this.lobbyChannel.track({profile:this.profile(),
      looking:true,phase:this.searchPhase||1,
      ts:this.lastLobbyTrackAt});}catch(e){}
  },
  /* Entra (ou volta) ao lobby de busca. Voltar importa: quem
     pareou com alguém que sumiu precisa procurar de novo sem
     ficar preso fora do lobby. */
  joinLobby:function(){
    if(this.lobbyChannel)return;
    var self=this;
    var client=window.Account&&Account.client;
    if(!client||!Account.user){
      /* Sem Realtime: bot direto (login continua obrigatório). */
      setTimeout(function(){
        if(self.state==="searching")
          self.startBotMatch("Sem conexão com o servidor de partidas — bot da sua arena!");
      },1200);
      return;
    }
    try{
      var me=this.profile();
      var ch=client.channel("pvp-lobby-v1",{config:{presence:{key:me.userId}}});
      this.lobbyChannel=ch;
      ch.on("presence",{event:"sync"},function(){self.onLobbySync();});
      ch.on("broadcast",{event:"invite"},function(msg){
        self.onInvite(msg&&msg.payload);
      });
      ch.subscribe(function(status){
        if(status==="SUBSCRIBED"){
          if(self.state==="searching"){self.trackLobby();self.onLobbySync();}
        }else if(status==="CHANNEL_ERROR"||status==="TIMED_OUT"){
          if(self.state==="searching")
            self.startBotMatch("Servidor de partidas indisponível — bot da sua arena!");
        }
      });
    }catch(e){
      setTimeout(function(){
        if(self.state==="searching")
          self.startBotMatch("Servidor de partidas indisponível — bot da sua arena!");
      },1200);
    }
  },
  /* Pareou mas a partida não confirmou (o outro lado caiu, foi
     para o bot ou o handshake se perdeu): ignora esse oponente
     por um tempo e volta a procurar — ou entra o bot se o prazo
     da busca já passou. Nunca fica preso em "conectando" nem
     repareia em loop com a mesma presença velha. */
  failMatched:function(){
    if(this.state!=="matched")return;
    clearTimeout(this.matchedTimer); this.matchedTimer=null;
    clearInterval(this.handshakeTimer); this.handshakeTimer=null;
    if(this.friendly){
      /* Amistosa não cai em busca ranqueada nem em bot: encerra
         limpo e os dois podem desafiar de novo. */
      this.state="idle";
      this.cleanup(); this.hideSearch();
      toast("⏳ A partida amistosa não confirmou — desafie de novo.");
      return;
    }
    if(this.opponent&&this.opponent.userId)
      this.ignoredOpponents[this.opponent.userId]=Date.now()+30000;
    this.leaveMatchChannel();
    this.opponent=null; this.matchId=null; this.isHost=false;
    if(Date.now()>=this.searchDeadline){
      this.state="searching";
      this.startBotMatch("O oponente não respondeu — bot da sua arena!");
      return;
    }
    this.state="searching";
    this.showSearch("O oponente não respondeu — procurando outro…");
    this.joinLobby();
    this.trackLobby();
    this.onLobbySync();
  },
  armMatchedTimeout:function(){
    var self=this, matchId=this.matchId;
    clearTimeout(this.matchedTimer);
    this.matchedTimer=setTimeout(function(){
      if(self.state==="matched"&&self.matchId===matchId)
        self.failMatched();
    },PVP_MATCHED_TIMEOUT_MS);
  },
  lobbyCandidates:function(){
    if(!this.lobbyChannel)return [];
    var me=this.profile(), out=[], now=Date.now(), self=this;
    var state=this.lobbyChannel.presenceState()||{};
    Object.keys(state).forEach(function(key){
      (state[key]||[]).forEach(function(entry){
        var p=entry&&entry.profile;
        if(!p||!entry.looking||!p.userId||p.userId===me.userId)return;
        /* Presença velha (já em partida contra bot/online, ou
           aparelho fechado) não é candidato: sem heartbeat
           recente, não pareia nem segura a busca dos outros. */
        if(entry.ts&&now-entry.ts>PVP_PRESENCE_FRESH_MS)return;
        if((self.ignoredOpponents[p.userId]||0)>now)return;
        /* Fase do outro lado vem do presence (e do perfil, como
           reserva); cliente antigo sem fase conta como fase 1. */
        var oppPhase=entry.phase||p.phase||1;
        if(!pvpMatchCompatible(me.arena,me.phase,p.arena,oppPhase))return;
        var cand={}; for(var k in p)cand[k]=p[k];
        cand.phase=oppPhase;
        out.push(cand);
      });
    });
    /* Mesma arena primeiro; dentro da faixa, troféus mais perto. */
    out.sort(function(a,b){
      var da=Math.abs((a.arena||1)-me.arena), db=Math.abs((b.arena||1)-me.arena);
      if(da!==db)return da-db;
      return Math.abs(a.trophies-me.trophies)-Math.abs(b.trophies-me.trophies);
    });
    return out;
  },
  onLobbySync:function(){
    if(this.state!=="searching"||!this.lobbyChannel)return;
    if(Date.now()>=this.searchDeadline){
      this.startBotMatch("Ninguém online agora — bot da sua arena!");
      return;
    }
    var me=this.profile();
    var candidates=this.lobbyCandidates();
    if(!candidates.length)return;
    /* Pareamento determinístico: só convida quem tem o menor userId
       do par — o outro lado aceita o convite. Sem corrida dupla. */
    var target=null;
    for(var i=0;i<candidates.length;i++){
      if(String(me.userId)<String(candidates[i].userId)){target=candidates[i];break;}
    }
    if(!target)return; /* o outro lado convida */
    this.isHost=true;
    this.matchArena=pvpMatchArena(me.arena,target.arena);
    this.opponent=target;
    this.matchId="m"+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
    this.seed=(Math.random()*4294967295)>>>0;
    this.state="matched";
    this.showSearch("Oponente encontrado: "+target.name+" · Arena "+target.arena+
      " · 🏆 "+target.trophies+" — conectando…");
    this.lobbyChannel.send({type:"broadcast",event:"invite",payload:{
      to:target.userId,matchId:this.matchId,seed:this.seed,host:me,
      matchArena:this.matchArena
    }});
    this.joinMatchChannel();
    /* Se o oponente não responder, volta a procurar (prazo
       continua) ignorando esse oponente — ver failMatched. */
    this.armMatchedTimeout();
  },
  onInvite:function(payload){
    if(this.state!=="searching"||!payload)return;
    var me=this.profile();
    if(payload.to!==me.userId||!payload.host)return;
    /* Nunca ser puxado para fora da faixa da minha fase: mesma
       arena sempre; ±1 só se eu também já ampliei a busca. */
    if(!pvpMatchCompatible(me.arena,me.phase,
        payload.host.arena,payload.host.phase||1))return;
    this.isHost=false;
    /* Arena única da partida: a menor das duas, igual para os
       dois lados (monstros e chefe com a mesma força). */
    this.matchArena=pvpMatchArena(me.arena,payload.host.arena);
    this.opponent=payload.host;
    this.matchId=payload.matchId;
    this.seed=payload.seed>>>0;
    this.state="matched";
    this.showSearch("Oponente encontrado: "+payload.host.name+" · Arena "+
      payload.host.arena+" · 🏆 "+payload.host.trophies+" — conectando…");
    this.joinMatchChannel();
    /* Convidado também tem prazo: se o anfitrião sumir (foi para
       o bot, caiu), volta a procurar em vez de travar aqui. */
    this.armMatchedTimeout();
  },
  /* ----- PvP amistoso: desafiar amigo da lista -----
     Mesma batalha do PvP, sem troféus/arena/recompensa e sem
     contar para ranqueada, Trilha, missões ou passe. O desafio
     vai pelo canal de amigos (js/friends.js), vale 60s e pode
     ser cancelado; quem está em partida recusa automaticamente
     como ocupado. Arena da partida: a menor dos dois, mesmo com
     diferença grande. */
  busyForChallenge:function(){
    if(window.G&&G.active)return true;
    if(this.state!=="idle"&&this.state!=="finished")return true;
    if(window.COOP&&COOP.state!=="idle"&&COOP.state!=="finished")
      return true;
    return false;
  },
  startFriendlyChallenge:function(friend,opts){
    opts=opts||{};
    if(!friend||!friend.user_id)return;
    if(META.deck.length<5){
      toast("🎴 Deck incompleto: monte 5 na Coleção");
      showTab("collection"); return;
    }
    if(!window.Account||!Account.client||!Account.user){
      toast("⚔️ Desafio precisa de conexão com a conta.");
      return;
    }
    if(window.Friends&&!Friends.isOnline(friend.user_id)){
      toast("⚪ "+friend.display_name+" está offline — o desafio "+
        "amistoso precisa do amigo online.");
      return;
    }
    if(this.busyForChallenge()){
      toast("⚔️ Termine a partida/busca atual antes de desafiar.");
      return;
    }
    if(window.PhaseModal)PhaseModal.close();
    this.cleanup();
    this.friendly=true; this.isBot=false; this.isHost=true;
    this.challengeFriend={user_id:friend.user_id,
      display_name:friend.display_name,username:friend.username||"",
      pvp_trophies:friend.pvp_trophies||0,arena:friend.arena||1};
    this.rematchFriend=this.challengeFriend;
    this.opponent={userId:friend.user_id,name:friend.display_name,
      username:friend.username||"",trophies:friend.pvp_trophies||0,
      arena:friend.arena||1,deck:[],deckDisp:[]};
    this.matchId="f"+Date.now().toString(36)+
      Math.random().toString(36).slice(2,8);
    this.challengeId=this.matchId;
    this.seed=(Math.random()*4294967295)>>>0;
    this.matchArena=pvpMatchArena(currentArena().n,friend.arena||1);
    this.resultApplied=false; this.oppState=null;
    this.state="inviting";
    this.joinMatchChannel();
    var me=this.profile();
    var payload={
      inviteId:this.challengeId,to:friend.user_id,
      from:{userId:me.userId,name:me.name,
        username:Account.username()||""},
      matchId:this.matchId,seed:this.seed,host:me,
      matchArena:this.matchArena,friendly:true,
      rematch:!!opts.rematch,expiresAt:Date.now()+PVP_CHALLENGE_MS
    };
    var sent=window.Friends&&Friends.sendPvpChallenge(payload);
    if(!sent){
      this.state="idle"; this.cleanup(); this.hideSearch();
      toast("⚔️ Não consegui enviar o desafio — tente de novo.");
      return;
    }
    var self=this, inviteId=this.challengeId, ticks=0;
    var showWaiting=function(){
      var left=Math.max(0,Math.ceil((payload.expiresAt-Date.now())/1000));
      self.showSearch("⚔️ Desafio amistoso enviado para "+
        friend.display_name+" — aguardando resposta… ("+left+"s)");
    };
    showWaiting();
    /* Reenvia o mesmo desafio (mesma validade) até responderem:
       broadcast perdido não deixa ninguém esperando à toa. */
    clearInterval(this.challengeResendTimer);
    this.challengeResendTimer=setInterval(function(){
      if(self.state!=="inviting"||self.challengeId!==inviteId){
        clearInterval(self.challengeResendTimer);
        self.challengeResendTimer=null; return;
      }
      ticks++;
      if(ticks%3===0&&window.Friends)Friends.sendPvpChallenge(payload);
      showWaiting();
    },1000);
    clearTimeout(this.challengeTimer);
    this.challengeTimer=setTimeout(function(){
      if(self.state==="inviting"&&self.challengeId===inviteId){
        self.state="idle"; self.cleanup(); self.hideSearch();
        toast("⏳ "+friend.display_name+
          " não respondeu ao desafio amistoso.");
      }
    },PVP_CHALLENGE_MS+1000);
  },
  acceptFriendlyChallenge:function(payload){
    if(!payload||!payload.host)return;
    if(META.deck.length<5){
      toast("🎴 Deck incompleto: monte 5 na Coleção");
      if(window.Friends)Friends.declinePvpChallenge(payload,"deck");
      showTab("collection"); return;
    }
    if(window.PhaseModal)PhaseModal.close();
    this.cleanup();
    this.friendly=true; this.isBot=false; this.isHost=false;
    this.challengeId=payload.inviteId||payload.matchId;
    this.challengeFriend={user_id:payload.from&&payload.from.userId,
      display_name:payload.host.name,
      username:(payload.from&&payload.from.username)||"",
      pvp_trophies:payload.host.trophies||0,
      arena:payload.host.arena||1};
    this.rematchFriend=this.challengeFriend;
    this.opponent=payload.host;
    this.matchId=payload.matchId;
    this.seed=payload.seed>>>0;
    /* Menor arena dos dois, mesmo com diferença grande. */
    this.matchArena=pvpMatchArena(currentArena().n,payload.host.arena);
    this.resultApplied=false; this.oppState=null;
    this.state="matched";
    this.showSearch("🤝 Amistosa contra "+payload.host.name+
      " — conectando…");
    this.joinMatchChannel();
    this.armMatchedTimeout();
  },
  onChallengeDeclined:function(payload){
    if(this.state!=="inviting"||!payload||
       payload.inviteId!==this.challengeId)return;
    var name=(this.challengeFriend&&
      this.challengeFriend.display_name)||"Seu amigo";
    this.state="idle"; this.cleanup(); this.hideSearch();
    toast(payload.reason==="expired"
      ?"⏳ O desafio amistoso expirou sem resposta."
      :payload.reason==="busy"
      ?"🎮 "+name+" está em partida ou busca agora — tente quando "+
        "ele estiver livre."
      :payload.reason==="deck"
      ?"🎴 "+name+" está com o deck incompleto agora."
      :"👥 "+name+" recusou o desafio amistoso.");
  },
  joinMatchChannel:function(){
    var client=Account.client, me=this.profile(), self=this;
    this.leaveLobby();
    var ch=client.channel("pvp-match-"+this.matchId,
      {config:{presence:{key:me.userId}}});
    this.matchChannel=ch;
    ch.on("broadcast",{event:"ready"},function(msg){
      if(!self.isHost)return;
      var guest=msg&&msg.payload&&msg.payload.profile;
      if(self.state==="countdown"){
        /* "start" se perdeu: reenvia o mesmo, sem mudar o relógio. */
        ch.send({type:"broadcast",event:"start",payload:{
          seed:self.seed,startAt:self.countdownStartAt,
          host:self.profile(),matchArena:self.matchArena,
          friendly:!!self.friendly
        }});
        return;
      }
      /* Amistosa: o anfitrião espera em "inviting" até o amigo
         aceitar e mandar o "ready" — aí a partida confirma. */
      if(self.state!=="matched"&&
         !(self.friendly&&self.state==="inviting"))return;
      if(guest)self.opponent=sanitizeOppProfile(guest);
      if(self.friendly){
        clearTimeout(self.challengeTimer); self.challengeTimer=null;
        clearInterval(self.challengeResendTimer);
        self.challengeResendTimer=null;
        /* Arena da amistosa: a menor dos dois, com os perfis reais
           dos dois lados (a lista de amigos pode estar velha). */
        self.matchArena=pvpMatchArena(currentArena().n,
          guest&&guest.arena);
        self.state="matched";
      }
      var startAt=Date.now()+3000;
      ch.send({type:"broadcast",event:"start",payload:{
        seed:self.seed,startAt:startAt,host:self.profile(),
        matchArena:self.matchArena,friendly:!!self.friendly
      }});
      self.beginCountdown(startAt);
    });
    ch.on("broadcast",{event:"abort"},function(){
      if(self.friendly&&(self.state==="matched"||
         self.state==="countdown"||self.state==="inviting")){
        clearInterval(self.countdownTimer); self.countdownTimer=null;
        self.state="idle"; self.cleanup(); self.hideSearch();
        toast("👥 O outro lado cancelou a partida amistosa.");
        return;
      }
      /* O outro lado cancelou antes de começar: volta a procurar
         na hora, sem esperar o prazo do "conectando". */
      if(self.state==="matched"||self.state==="countdown"){
        if(self.state==="countdown"){
          clearInterval(self.countdownTimer); self.countdownTimer=null;
          self.state="matched";
          /* Prazo da busca recomeça curto p/ não cair no bot por
             cancelamento alheio se já tinha passado. */
          if(Date.now()>=self.searchDeadline)
            self.searchDeadline=Date.now()+8000;
        }
        self.failMatched();
      }
    });
    ch.on("broadcast",{event:"start"},function(msg){
      if(self.isHost||self.state!=="matched")return;
      var p=msg&&msg.payload; if(!p)return;
      self.seed=p.seed>>>0;
      if(p.friendly)self.friendly=true;
      if(p.host){self.opponent=sanitizeOppProfile(p.host);
        self.matchArena=p.matchArena||
          pvpMatchArena(currentArena().n,p.host.arena);}
      self.beginCountdown(p.startAt||Date.now()+3000);
    });
    ch.on("broadcast",{event:"state"},function(msg){
      self.oppState=sanitizeOppSnapshot(msg&&msg.payload);
      self.lastOppSeen=Date.now();
      /* Relógio/agendador da partida: o anfitrião é a referência.
         O convidado adota relógio, índice de leva e próximo
         horário do anfitrião; leva que o anfitrião já entregou e
         o convidado ainda não, nasce na hora com as mesmas
         especificações (índice + horário agendado) — nunca é
         pulada nem duplicada, e a força nunca diverge. */
      if(!self.isHost&&self.state==="playing"&&G&&!G.over)
        self.syncToHost(self.oppState);
      /* Onda puxada pelo oponente (snapshot): vale também para o
         anfitrião — quem matou mais rápido puxa para os dois. */
      if(self.state==="playing"&&G&&!G.over&&self.oppState&&
         typeof self.oppState.waveN==="number")
        self.adoptWave(self.oppState.waveN,self.oppState.waveNominalAt);
      /* Snapshot também sincroniza a espera: se o oponente já
         resolveu o chefe dele, registro mesmo sem o evento. */
      var og=self.oppState&&self.oppState.bossGate;
      if(og&&og.localDone&&self.state==="playing"&&G&&!G.over)
        self.markOppBossDone(og.n);
      self.updateOppPanel();
    });
    ch.on("broadcast",{event:"boss"},function(msg){
      /* Chefe do minuto: o anfitrião anuncia a chegada; cada lado
         absorve os próprios monstros e calcula o próprio HP. */
      var p=msg&&msg.payload; if(!p)return;
      self.lastOppSeen=Date.now();
      if(self.state==="playing"&&G&&!G.over&&!self.isHost){
        if(typeof p.timeline==="number")self.timeline=p.timeline;
        if(typeof p.spawnIndex==="number"&&p.spawnIndex>self.spawnIndex)
          self.catchUpSpawns(p.spawnIndex,p.recentSpawns);
        self.spawnBossForMe(p.n);
      }
    });
    ch.on("broadcast",{event:"bossdone"},function(msg){
      var p=msg&&msg.payload; if(!p)return;
      self.lastOppSeen=Date.now();
      if(self.state==="playing"&&G&&!G.over)self.markOppBossDone(p.n);
    });
    ch.on("broadcast",{event:"waveadvance"},function(msg){
      /* O rival matou mais rápido e puxou a onda: adoto a onda
         nova — meus próximos monstros nascem dela, junto com os
         restantes da anterior que ainda estão no meu campo. */
      var p=msg&&msg.payload; if(!p)return;
      self.lastOppSeen=Date.now();
      if(self.state==="playing"&&G&&!G.over)
        self.adoptWave(p.waveN,p.waveNominalAt);
    });
    ch.on("broadcast",{event:"bossresume"},function(msg){
      var p=msg&&msg.payload; if(!p)return;
      self.lastOppSeen=Date.now();
      if(self.state==="playing"&&G&&!G.over){
        /* Retomada: volta ao mesmo ponto do relógio do anfitrião,
           mesmo se a retomada local já aconteceu pelo bossdone. */
        if(!self.isHost&&typeof p.timeline==="number"&&!self.bossGate){
          var delta=p.timeline-self.timeline;
          self.timeline=p.timeline;
          self.nextSpawnAt+=delta;
          self.nextBossAt+=delta;
        }else if(!self.isHost&&typeof p.timeline==="number"){
          self.timeline=p.timeline;
        }
        self.markOppBossDone(p.n);
      }
    });
    ch.on("broadcast",{event:"leak"},function(msg){
      var p=msg&&msg.payload; if(!p)return;
      self.lastOppSeen=Date.now();
      if(self.state==="playing"&&G&&!G.over){
        self.receivePressureForMe(p.kind||"normal");
      }
    });
    ch.on("broadcast",{event:"guardian"},function(msg){
      var p=msg&&msg.payload; if(!p)return;
      self.lastOppSeen=Date.now();
      if(self.state==="playing"&&G&&!G.over)
        self.receiveGuardian(p);
    });
    ch.on("broadcast",{event:"heroFx"},function(msg){
      var p=msg&&msg.payload; if(!p)return;
      self.lastOppSeen=Date.now();
      if(self.state==="playing"&&G&&!G.over&&G.heroFx){
        heroFxReceive(playerHeroSide(),p);
        self.broadcastState();
      }
    });
    ch.on("broadcast",{event:"articuno"},function(msg){
      var p=msg&&msg.payload; if(!p)return;
      self.lastOppSeen=Date.now();
      if(self.state==="playing"&&G&&!G.over){
        receiveArticunoEffect(p);
        self.broadcastState();
      }
    });
    ch.on("broadcast",{event:"zubat"},function(msg){
      var p=msg&&msg.payload; if(!p)return;
      self.lastOppSeen=Date.now();
      if(self.state==="playing"&&G&&!G.over){
        receiveZubatEffect(p);
        self.broadcastState();
      }
    });
    ch.on("broadcast",{event:"debuff"},function(msg){
      var p=msg&&msg.payload; if(!p)return;
      self.lastOppSeen=Date.now();
      if(self.state==="playing"&&G&&!G.over){
        receiveDebuffEffect(p);
        self.broadcastState();
      }
    });
    ch.on("broadcast",{event:"xerneas"},function(msg){
      var p=msg&&msg.payload; if(!p)return;
      self.lastOppSeen=Date.now();
      if(self.state==="playing"&&G&&!G.over){
        receiveXerneasEffect(p);
        self.broadcastState();
      }
    });
    ch.on("broadcast",{event:"defeat"},function(msg){
      if(self.state==="playing"||self.state==="countdown")
        self.finish(true,(msg&&msg.payload&&msg.payload.reason)||"opponent-hearts");
    });
    ch.on("presence",{event:"leave"},function(msg){
      if(self.state!=="playing")return;
      var left=(msg&&msg.leftPresences)||[];
      var oppLeft=left.some(function(entry){
        return entry&&entry.profile&&self.opponent&&
          entry.profile.userId===self.opponent.userId;
      });
      if(oppLeft){
        /* Graça curta para reconexão; depois, vitória de quem ficou. */
        setTimeout(function(){
          if(self.state==="playing"&&Date.now()-self.lastOppSeen>PVP_DISCONNECT_MS-6000)
            self.finish(true,"disconnect");
        },6000);
      }
    });
    ch.subscribe(function(status){
      if(status!=="SUBSCRIBED")return;
      ch.track({profile:me});
      if(!self.isHost){
        /* Reenvia o "ready" até o "start" chegar: um broadcast
           perdido não pode deixar um lado no bot e o outro preso
           em "conectando". */
        var sendReady=function(){
          if(self.state==="matched"&&self.matchChannel===ch)
            ch.send({type:"broadcast",event:"ready",
              payload:{profile:self.profile()}});
        };
        sendReady();
        clearInterval(self.handshakeTimer);
        self.handshakeTimer=setInterval(sendReady,1200);
      }
    });
  },
  beginCountdown:function(startAt){
    if(this.state==="countdown"||this.state==="playing")return;
    this.state="countdown";
    this.countdownStartAt=startAt;
    clearInterval(this.searchTimer); this.searchTimer=null;
    clearTimeout(this.matchedTimer); this.matchedTimer=null;
    clearInterval(this.handshakeTimer); this.handshakeTimer=null;
    var opp=this.opponent, self=this;
    var tick=function(){
      if(self.state!=="countdown")return;
      var left=Math.max(0,Math.ceil((startAt-Date.now())/1000));
      self.showSearch((self.friendly?"🤝 Amistosa contra ":"⚔️ ")+opp.name+
        (left>0?" — a batalha começa em "+left+"s…":" — valendo!"));
      if(left<=0){
        clearInterval(self.countdownTimer); self.countdownTimer=null;
        self.startMatch();
      }
    };
    clearInterval(this.countdownTimer);
    this.countdownTimer=setInterval(tick,200); tick();
  },
  startEventMatch:function(cfg){
    this.event=cfg;this.friendly=false;
    this.startBotMatch(cfg.format.icon+" "+cfg.format.name+" —");
  },
  startBotMatch:function(note){
    if(this.state==="playing"||this.state==="countdown")return;
    clearInterval(this.searchTimer); this.searchTimer=null;
    clearTimeout(this.matchedTimer); this.matchedTimer=null;
    clearInterval(this.handshakeTimer); this.handshakeTimer=null;
    this.leaveLobby();
    this.isBot=true; this.isHost=true;
    this.matchArena=currentArena().n;
    this.opponent=botProfileFor(pvpTrophies());
    if(this.event){
      var evCfg=this.event,opp=this.opponent;
      opp.name=evCfg.botName;opp.deck=evCfg.botDeck.slice();
      opp.levels={};opp.talents={};
      opp.deck.forEach(function(idx){
        opp.levels[idx]=evCfg.eventLevel;
        if(speciesHasTalents(idx))opp.talents[idx]={1:"left"};
      });
      if(heroById(evCfg.botHero))opp.heroId=evCfg.botHero;
      opp.heroDex=heroById(opp.heroId).dex;
      opp.deckDisp=opp.deck.map(function(idx){
        var disp=botSpeciesDisplay({talents:opp.talents},idx);
        return {idx:idx,dex:disp.dex,rarity:SPECIES[idx].rarity,
          name:disp.name,cat:SPECIES[idx].cat,target:SPECIES[idx].target,
          talentRows:speciesHasTalents(idx)?1:null};});
    }
    this.seed=(Math.random()*4294967295)>>>0;
    this.state="countdown";
    this.showSearch((note?note+" ":"")+"⚔️ "+this.opponent.name);
    var self=this;
    setTimeout(function(){if(self.state==="countdown")self.startMatch();},1400);
  },
  cancelSearch:function(){
    if(this.state==="playing"||this.state==="finished")return;
    if(this.state==="inviting"){
      /* Avisa o amigo p/ o desafio sumir da tela dele na hora. */
      if(this.matchChannel){
        try{this.matchChannel.send({type:"broadcast",event:"abort",
          payload:{}});}catch(e){}
      }
      if(window.Friends&&this.challengeFriend)
        Friends.sendPvpChallengeCancel({
          to:this.challengeFriend.user_id,inviteId:this.challengeId,
          from:{userId:this.profile().userId,
            name:this.profile().name}});
      this.state="idle"; this.cleanup(); this.hideSearch();
      toast("Desafio amistoso cancelado.");
      return;
    }
    /* Avisa o outro lado p/ ele voltar a procurar na hora. */
    if((this.state==="matched"||this.state==="countdown")&&
       !this.isBot&&this.matchChannel){
      try{this.matchChannel.send({type:"broadcast",event:"abort",
        payload:{}});}catch(e){}
    }
    this.state="idle";
    if(this.event){META.deck=this.event.restoreDeck;META.heroId=this.event.restoreHero;this.event=null;}
    this.cleanup();
    this.hideSearch();
    toast(this.friendly?"Partida amistosa cancelada."
      :"Busca de oponente cancelada.");
  },

  /* ----- partida ----- */
  startMatch:function(){
    this.hideSearch();
    this.state="playing";
    this.resultApplied=false;
    this.oppState={hearts:3,kills:0,damage:0,power:0};
    this.lastOppSeen=Date.now();
    this.bossN=0; this.nextBossAt=PVP_BOSS_FIRST_AT_S;
    this.timeline=0; this.spawnIndex=0;
    this.nextSpawnAt=PVP_FIRST_SPAWN_AT; this.recentSpawns=[];
    this.waveN=1; this.waveNominalAt=0; this.waveStartedAt=0;
    this.localWaveKills=0; this.botWaveKills=0;
    if(this.isBot)this.matchArena=currentArena().n;
    /* Online: matchArena (menor das duas arenas) já foi definida
       no pareamento — não sobrescrever com a arena de um lado só. */
    this.bossGate=null; this.pendingOppBossDone={}; this.pendingPressure=[];
    startBattle(Math.min(PHASES.length-1,currentArena().n-1),"pvp");
    if(!G||G.mode!=="pvp"){this.state="idle";return;}
    this.showOppPanel();
    layoutBattleArena(); /* arena do jogador encolhe p/ caber o oponente */
    G.hero.x=HERO_X; G.hero.y=HERO_Y;
    G.pvp={opponent:this.opponent,isBot:this.isBot,seed:this.seed,
      friendly:!!this.friendly};
    if(this.event)G.eventLevel=this.event.eventLevel;
    if(this.isBot){
      var self=this;
      this.bot=new BotSim(this.opponent,this.seed,{
        onLeak:function(e){
          if(self.state!=="playing"||!G||G.over)return;
          self.receivePressureForMe(e.kind);
        },
        onBossResolved:function(n){
          if(self.state==="playing"&&G&&!G.over)self.markOppBossDone(n);
        },
        onWaveKill:function(e){
          if(self.state==="playing"&&G&&!G.over)self.onBotWaveKill(e);
        },
        onGuardian:function(opts){
          if(self.state!=="playing"||!G||G.over)return false;
          self.receiveGuardian(opts||{});
          return true;
        },
        onArticunoEffect:function(event){
          if(self.state!=="playing"||!G||G.over)return;
          receiveArticunoEffect(event);
          self.updateOppPanel();
        },
        onHeroEffect:function(event){
          if(self.state!=="playing"||!G||G.over||!G.heroFx)return;
          heroFxReceive(playerHeroSide(),event);
          self.updateOppPanel();
        },
        onZubatEffect:function(event){
          if(self.state!=="playing"||!G||G.over)return;
          receiveZubatEffect(event);
          self.updateOppPanel();
        },
        onXerneasEffect:function(event){
          if(self.state!=="playing"||!G||G.over)return;
          receiveXerneasEffect(event);
          self.updateOppPanel();
        },
        onDefeat:function(){self.finish(true,"opponent-hearts");}
      });
      this.bot.arena=this.matchArena;
      this.oppState.power=this.bot.power();
    }
    this.updateOppPanel();
    toast(this.friendly
      ?"🤝 Partida amistosa — sem troféus · chefe a cada 1 min"
      :"⚔️ PvP por tempo · chefe a cada 1 min");
    var self2=this;
    clearInterval(this.heartbeatTimer);
    this.heartbeatTimer=setInterval(function(){
      if(self2.state!=="playing")return;
      self2.broadcastState();
      /* Oponente online sumiu: vitória de quem ficou. */
      if(!self2.isBot&&Date.now()-self2.lastOppSeen>PVP_DISCONNECT_MS)
        self2.finish(true,"disconnect");
    },PVP_HEARTBEAT_MS);
    this.broadcastState();
  },
  /* Snapshot do meu tabuleiro para o espelho do oponente: unidades
     (invocações/fusões), monstros, níveis de carta, herói e corações. */
  /* Guardião Ígneo do Sacrifício: nasce no campo do oponente. */
  guardianHp:function(swift,power){
    return pvpBaseHpAtTime(Math.max(this.timeline,this.waveNominalAt),
      this.matchArena)*
      (swift?4.5:6)*(power||1);
  },
  sendGuardian:function(count,swift){
    if(this.state!=="playing"||!G||G.over)return false;
    var idx=furySpeciesIdx(), tb=idx>=0?talentBonuses(idx):{};
    var payload={count:count||1,swift:!!swift,
      demote:!!tb.guardianDemote,power:tb.guardianPower||1};
    if(this.isBot&&this.bot){
      for(var i=0;i<payload.count;i++)
        this.bot.addEnemy(guardianEnemySpec(
          this.guardianHp(payload.swift,payload.power),payload),0);
      this.updateOppPanel();
      return true;
    }
    if(this.matchChannel){
      try{
        this.matchChannel.send({type:"broadcast",event:"guardian",
          payload:payload});
        return true;
      }catch(e){return false;}
    }
    return false;
  },
  receiveGuardian:function(payload){
    var count=Math.max(1,Math.min(4,payload.count|0||1));
    for(var i=0;i<count;i++){
      spawnEnemy(guardianEnemySpec(
        this.guardianHp(!!payload.swift,payload.power||1),
        {swift:!!payload.swift,demote:!!payload.demote}));
    }
    addFloat(360,BY+120,"🦅 Guardião Ígneo do oponente!","#fda4af",16);
    this.broadcastState();
  },
  /* Efeito cruzado do Sinal/Rei do Gelo no PvP: contra bot aplica
     direto; online vai por broadcast (sem tabela/SQL novo). */
  sendArticunoEffect:function(event){
    if(this.state!=="playing"||!G||G.over||!event)return false;
    if(this.isBot&&this.bot){
      this.bot.receiveArticunoEffect(event);
      this.updateOppPanel();
      return true;
    }
    if(this.matchChannel){
      try{
        this.matchChannel.send({type:"broadcast",event:"articuno",
          payload:event});
        return true;
      }catch(e){return false;}
    }
    return false;
  },
  /* Efeito cruzado das habilidades do herói (roubo de mana,
     paralisia, espírito, maldição): contra bot aplica direto;
     online vai por broadcast validado no recebimento. */
  sendHeroEffect:function(event){
    if(this.state!=="playing"||!G||G.over||!event)return false;
    if(this.isBot&&this.bot){
      heroFxReceive(this.bot.heroSide(),event);
      this.updateOppPanel();
      return true;
    }
    if(this.matchChannel){
      try{
        this.matchChannel.send({type:"broadcast",event:"heroFx",
          payload:event});
        return true;
      }catch(e){return false;}
    }
    return false;
  },
  sendZubatEffect:function(event){
    if(this.state!=="playing"||!G||G.over||!event)return false;
    if(this.isBot&&this.bot){
      this.bot.receiveZubatEffect(event);
      this.updateOppPanel();
      return true;
    }
    if(this.matchChannel){
      try{
        this.matchChannel.send({type:"broadcast",event:"zubat",
          payload:event});
        return true;
      }catch(e){return false;}
    }
    return false;
  },
  sendDebuffEffect:function(event){
    if(this.state!=="playing"||!G||G.over||!event)return false;
    if(this.isBot&&this.bot){
      this.bot.receiveDebuffEffect(event);
      this.updateOppPanel();
      return true;
    }
    if(this.matchChannel){
      try{
        this.matchChannel.send({type:"broadcast",event:"debuff",payload:event});
        return true;
      }catch(e){return false;}
    }
    return false;
  },
  sendXerneasEffect:function(event){
    if(this.state!=="playing"||!G||G.over||!event)return false;
    if(this.isBot&&this.bot){
      this.bot.receiveXerneasEffect(event);
      this.updateOppPanel();
      return true;
    }
    if(this.matchChannel){
      try{
        this.matchChannel.send({type:"broadcast",event:"xerneas",
          payload:event});
        return true;
      }catch(e){return false;}
    }
    return false;
  },
  snapshotState:function(){
    if(!G)return {hearts:3,kills:0,damage:0,units:[],enemies:[],cardLevels:[]};
    var heroDisp=heroDisplay(G.hero.def);
    var snapBonuses=computeBoardBonuses(G.board,G.hero.def,{});
    var viewTb=Object.assign({},talentBonuses(giratinaSpeciesIdx()),
      talentBonuses(phoenixSpeciesIdx()),talentBonuses(furySpeciesIdx()));
    var viewShared={};
    return {
      hearts:G.lives,kills:G.kills,
      damage:Math.round(G.totalDamage),mana:Math.floor(G.mana),
      bossN:this.bossN,timeline:Math.round(this.timeline*100)/100,
      spawnIndex:this.spawnIndex,
      waveN:this.waveN,
      waveNominalAt:Math.round(this.waveNominalAt*100)/100,
      nextSpawnAt:Math.round(this.nextSpawnAt*100)/100,
      recentSpawns:this.recentSpawns.slice(-12),
      matchArena:this.matchArena,
      nextBossIn:Math.max(0,this.nextBossAt-this.timeline),
      aliveMonsters:countAliveMonsters(G.enemies),
      bossGate:this.bossGate?{n:this.bossGate.n,localDone:!!this.bossGate.localDone,
        oppDone:!!this.bossGate.oppDone,absorbed:this.bossGate.localAbsorbed||0,
        extraHp:Math.round(this.bossGate.localExtraHp||0)}:null,
      summonLockIn:Math.max(0,(G.summonLockUntil||0)-G.time),
      units:Object.keys(G.board).map(function(k){
        var u=G.board[k], disp=speciesDisplay(u.species);
        var b=snapBonuses[k]||{};
        var tbSnap=talentBonuses(u.species);
        return Object.assign({c:u.c,r:u.r,species:u.species,stage:u.stage,
          dex:disp.form?disp.dex:fusionDex(u.species,u.stage),
          aura:disp.form?disp.form.fx.aura:null,
          formId:disp.form?disp.form.id:null,pop:u.pop,
          alignH:b.alignH||0,alignV:!!b.alignV,harmony:!!b.harmony,
          fury:!!b.fury,superior:!!b.superior,furyNeighbors:b.furyNeighbors||0,
          talentRows:speciesHasTalents(u.species)?talentUnlockedCount(META.cards[u.species]):null,
          blessFx:(u.blessFxUntil||0)>G.time,mimeCopy:!!u.mimeCopy,chibiKey:battleUnitChibiKey(u,disp,tbSnap),engineerShield:u.engineerShield||0,engineerArea:G.time<(u.engineerAreaUntil||0),engineerRate:G.time<(u.engineerRateUntil||0),
          iceSign:!!u.iceSign,iceKing:!!u.iceKing,
          lord:!!u.lord,empowered:G.time<(u.empoweredUntil||0),
          infected:G.time<(u.infectedUntil||0),
          powerOrbs:u.powerOrbs||0,
          equilibriumSphere:G.time<(u.equilibriumSphereUntil||0),
          increment:mewtwoIncrementActive(G.mewtwo,G.time),
          zapdosCharges:u.zapdosCharges||0,zapdosMaxCharges:fusionLevel(u.stage),
          zapdosCharged:zapdosIsCharged(u),zapdosExtra:!!u.zapdosExtra,
          oracle:!!u.oracle,invoked:!!u.xerneasInvokedId,
          atkAgo:(u.atkAt!==undefined&&G.time-u.atkAt<FX_ATK_DUR)
            ?Math.round((G.time-u.atkAt)*100)/100:null,
          atkDx:u.atkDx||0,atkDy:u.atkDy||0,atkKind:u.atkKind||"shot",
          xatuIn:u.xatuUntil?Math.round(Math.max(0,u.xatuUntil-G.time)*10)/10:0,xatuDemote:u.xatuDemote||1,debuffStun:(u.stunUntil||0)>G.time,debuffCurse:(u.curseUntil||0)>G.time,debuffCharm:(u.charmUntil||0)>G.time,heroBubble:G.time<(u.heroBubbleUntil||0)
            ?(u.heroBubbleKind||"charizard"):null,
          frozen:(u.frozenUntil||0)>G.time},
          battleUnitViewFields(u,G.board,viewTb,G.giratina,G.phoenix,viewShared));
      }),
      enemies:G.enemies.map(function(e){
        return {dex:e.dex,type:e.type,kind:e.kind,name:e.name,size:e.size,
          distFrac:pathLen?e.dist/pathLen:0,
          hpFrac:e.maxHp?Math.max(0,e.hp/e.maxHp):0,
          hp:Math.ceil(e.hp),maxHp:Math.ceil(e.maxHp),
          bossId:e.bossId||null,bossN:e.bossN||0,
          absorbedCount:e.absorbedCount||0,absorbedHp:Math.round(e.absorbedHp||0),
          abilityIcon:e.abilityIcon||null,abilityLabel:e.abilityLabel||null,
          abilityShort:e.abilityShort||null,
          guardian:!!e.guardian,guardianSwift:!!e.guardianSwift,
          icons:enemyStatusIcons(e,G.time),wob:e.wob,
          frostStacks:frostActive(e,G.time)?(e.frostStacks||0):0,
          iceShield:G.time<(e.iceShieldUntil||0),
          iceArmorBreak:G.time<(e.iceArmorBreakUntil||0)};
      }),
      /* Projéteis em voo para o espelho (só visual, teto de 24;
         y relativo ao topo do tabuleiro, pois a altura da arena
         muda de aparelho para aparelho). */
      projectiles:G.projectiles.slice(-24).map(function(pr){
        return {x:Math.round(pr.x),y:Math.round(pr.y-BY),
          tx:pr.target?Math.round(pr.target.x):Math.round(pr.x),
          ty:pr.target?Math.round(pr.target.y-6-BY):Math.round(pr.y-BY),
          type:pr.type,ability:pr.ability,species:pr.species,
          stage:pr.stage||0,style:pr.style,fury:!!pr.fury,harmony:!!pr.harmony};
      }),
      cardLevels:META.deck.map(function(idx){return G.cardLevels[idx]||1;}),
      articuno:articunoSnapshot(G.articuno,G.time),
      zapdos:zapdosSnapshot(G.zapdos,G.time),
      mewtwo:mewtwoSnapshot(G.mewtwo,G.time),
      xerneas:xerneasSnapshot(G.xerneas,G.time),
      giratina:giratinaSnapshot(G.giratina,G.time,G.board),
      phoenix:phoenixSnapshot(G.phoenix,G.time),
      heroFx:heroFxSnapshot(G.heroFx,G.time),
      moltres:G.moltres?{inDeck:G.moltres.inDeck,souls:G.moltres.souls||0,
        threshold:moltresSoulsThreshold(talentBonuses(furySpeciesIdx())),
        cdIn:Math.max(0,(G.moltres.cdUntil||0)-G.time),
        buffIn:Math.max(0,(G.moltres.buffUntil||0)-G.time)}:null,
      hero:{id:G.hero.def.id,level:G.hero.level,dex:heroDisp.dex,
        aura:heroDisp.form?heroDisp.form.fx.aura:null,
        atkAgo:(G.hero.atkAt!==undefined&&G.time-G.hero.atkAt<FX_ATK_DUR)
          ?Math.round((G.time-G.hero.atkAt)*100)/100:null,
        abilityCd:Math.ceil(G.hero.abilityCd),pop:G.hero.pop}
    };
  },
  broadcastState:function(){
    if(this.isBot||!this.matchChannel||!G)return;
    /* Coalescência: no máximo ~4 envios/s, com trailing — tocar
       invocar/fundir em sequência não serializa o estado inteiro
       a cada toque no celular fraco. */
    var now=performance.now();
    if(now-(this.lastStateSentAt||0)<250){
      if(!this.stateTimer){
        var self=this;
        this.stateTimer=setTimeout(function(){
          self.stateTimer=null;self.broadcastState();
        },260-(now-(this.lastStateSentAt||0)));
      }
      return;
    }
    this.lastStateSentAt=now;
    try{
      this.matchChannel.send({type:"broadcast",event:"state",
        payload:this.snapshotState()});
    }catch(e){}
  },
  /* Mudança local relevante (invocar/fundir/subir carta/habilidade):
     manda o snapshot na hora, sem esperar o heartbeat. */
  notifyLocalChange:function(){
    if(this.state!=="playing"||!G||G.mode!=="pvp")return;
    this.broadcastState();
    this.updateOppPanel();
  },
  bossGateActive:function(){return !!this.bossGate;},
  bossWaiting:function(){
    return !!(this.bossGate&&this.bossGate.localDone&&!this.bossGate.oppDone);
  },
  oppBossWaiting:function(){
    return !!(this.bossGate&&this.bossGate.oppDone&&!this.bossGate.localDone);
  },
  /* Entrega UMA leva agendada aos dois tabuleiros no mesmo tick:
     mesmas especificações (índice interno + horário agendado +
     arena única da partida), cópias separadas por lado. Contra
     bot, jogador e bot recebem juntos; online, cada cliente
     entrega a sua cópia e o convidado confere pelo anfitrião. */
  deliverSpawn:function(index,at,effAt,waveN){
    if(typeof effAt!=="number")effAt=at;
    if(typeof waveN!=="number")waveN=this.waveN;
    var specs=pvpSpawnSpecs(index,this.seed,this.matchArena,effAt);
    specs.forEach(function(sp){
      sp.pvpWave=waveN;
      G.spawnQueue.push(Object.assign({},sp));
    });
    if(this.isBot&&this.bot)this.bot.receiveSpawn(specs);
    G.themePhase=Math.floor(effAt/60)%PHASES.length;
    /* Sem som de onda: o fluxo é contínuo, nada transparece. */
  },
  /* Avança a onda oculta compartilhada: os próximos monstros
     dos DOIS lados nascem da onda nova, mais forte; quem ainda
     tem monstros da anterior fica com as duas ondas juntas no
     campo. Online, avisa o rival na hora (e o snapshot reforça). */
  advanceWave:function(){
    if(this.state!=="playing"||!G||G.over||this.bossGate)return false;
    this.waveNominalAt=pvpNextWaveNominal(this.waveNominalAt,this.timeline);
    this.waveN++;
    this.waveStartedAt=this.timeline;
    this.localWaveKills=0; this.botWaveKills=0;
    if(!this.isBot&&this.matchChannel){
      try{
        this.matchChannel.send({type:"broadcast",event:"waveadvance",
          payload:{waveN:this.waveN,waveNominalAt:this.waveNominalAt}});
      }catch(e){}
    }
    this.broadcastState();
    return true;
  },
  /* Adota a onda puxada pelo oponente (online): mesma onda,
     mesmo instante nominal; meus abates da onda recomeçam e os
     monstros restantes da onda anterior continuam no campo. */
  adoptWave:function(waveN,waveNominalAt){
    if(typeof waveN!=="number"||waveN<=this.waveN)return false;
    if(this.state!=="playing"||!G||G.over)return false;
    var nominal=this.waveNominalAt;
    /* 2.31: onda absurda/corrompida não vira loop gigante. */
    waveN=Math.min(waveN,this.waveN+60);
    while(this.waveN<waveN){
      nominal=pvpNextWaveNominal(nominal,this.timeline);
      this.waveN++;
    }
    if(typeof waveNominalAt==="number")
      nominal=Math.max(nominal,Math.min(waveNominalAt,
        this.timeline+PVP_WAVE_MAX_LEAD_S));
    this.waveNominalAt=nominal;
    this.waveStartedAt=this.timeline;
    this.localWaveKills=0; this.botWaveKills=0;
    return true;
  },
  /* Abate meu de monstro da onda atual: atingiu a meta, puxo a
     próxima onda para os dois. Pressão/guardião/chefe/mini-chefe
     não contam — só o fluxo da onda. */
  onLocalWaveKill:function(e){
    if(this.state!=="playing"||!G||G.over||this.bossGate)return;
    if(!e||e.pvpWave!==this.waveN||e.guardian||
       e.kind==="boss"||e.kind==="miniboss")return;
    this.localWaveKills++;
    if(this.localWaveKills>=pvpWaveKillTarget(this.waveNominalAt))
      this.advanceWave();
  },
  /* Abate do bot, mesma regra: se ele matar mais rápido, ele
     puxa a onda e o jogador recebe a onda nova junto com os
     restantes da anterior. */
  onBotWaveKill:function(e){
    if(this.state!=="playing"||!G||G.over||this.bossGate)return;
    if(!e||e.pvpWave!==this.waveN||e.guardian||
       e.kind==="boss"||e.kind==="miniboss")return;
    this.botWaveKills++;
    if(this.botWaveKills>=pvpWaveKillTarget(this.waveNominalAt))
      this.advanceWave();
  },
  /* Avança o agendador até o relógio atual, entregando TODOS os
     monstros vencidos (lag não pula monstro nem adianta ninguém).
     Se os dois forem lentos, a onda avança pelo relógio ao fim
     da duração nominal — o fluxo nunca para. */
  schedulerTick:function(){
    if(this.bossGate)return; /* chefe/espera: relógio congelado */
    if(this.timeline-this.waveStartedAt>=pvpWaveDuration(this.waveNominalAt))
      this.advanceWave();
    var guard=0;
    while(this.timeline>=this.nextSpawnAt&&guard++<60){
      var at=this.nextSpawnAt;
      var effAt=pvpWaveEffAt(at,this.waveNominalAt,this.waveStartedAt);
      this.spawnIndex++;
      this.recentSpawns.push({i:this.spawnIndex,at:Math.round(at*100)/100,
        eff:Math.round(effAt*100)/100,wave:this.waveN});
      if(this.recentSpawns.length>16)this.recentSpawns.shift();
      this.deliverSpawn(this.spawnIndex,at,effAt,this.waveN);
      this.nextSpawnAt=at+pvpSpawnInterval(effAt);
    }
  },
  /* Convidado online: entrega os monstros que o anfitrião já
     entregou e eu ainda não, com horário/força/onda de cada um
     (mesmas especificações), sem duplicar os que já nasceram. */
  catchUpSpawns:function(hostIndex,recent){
    if(!G||G.over||hostIndex<=this.spawnIndex)return;
    var byIndex={};
    (recent||[]).forEach(function(r){if(r&&r.i)byIndex[r.i]=r;});
    /* 2.31: no máximo 30 levas por snapshot — o resto vem nos
       próximos, sem despejar centenas num quadro só após lag.
       Nenhum monstro é pulado: spawnIndex só avança entregue. */
    var delivered=0;
    while(this.spawnIndex<hostIndex&&delivered++<30){
      this.spawnIndex++;
      var r=byIndex[this.spawnIndex]||{};
      var at=typeof r.at==="number"?r.at:this.timeline;
      var effAt=typeof r.eff==="number"?r.eff:
        pvpWaveEffAt(at,this.waveNominalAt,this.waveStartedAt);
      var waveN=typeof r.wave==="number"?r.wave:this.waveN;
      this.recentSpawns.push({i:this.spawnIndex,at:at,eff:effAt,wave:waveN});
      if(this.recentSpawns.length>16)this.recentSpawns.shift();
      this.deliverSpawn(this.spawnIndex,at,effAt,waveN);
    }
  },
  /* Convidado online adota o relógio/agendador do anfitrião. */
  syncToHost:function(st){
    if(!st||typeof st.timeline!=="number")return;
    if(typeof st.matchArena==="number")this.matchArena=st.matchArena;
    /* Anfitrião já está no chefe e eu ainda não: nasce o meu com
       o relógio dele (sem esperar fallback nem adiantar leva). */
    if(typeof st.waveN==="number")this.adoptWave(st.waveN,st.waveNominalAt);
    if(typeof st.bossN==="number"&&st.bossN>this.bossN&&!this.bossGate){
      if(typeof st.spawnIndex==="number")
        this.catchUpSpawns(st.spawnIndex,st.recentSpawns);
      this.timeline=st.timeline;
      this.spawnBossForMe(st.bossN);
      return;
    }
    if(this.bossGate){
      /* Durante o chefe/espera o relógio fica congelado igual. */
      this.timeline=st.timeline;
      return;
    }
    if(typeof st.spawnIndex==="number"&&st.spawnIndex>this.spawnIndex)
      this.catchUpSpawns(st.spawnIndex,st.recentSpawns);
    if(typeof st.spawnIndex==="number"&&this.spawnIndex>st.spawnIndex){
      /* Eu adiantei uma leva (relógio local rápido): seguro a
         próxima até o horário da leva seguinte do anfitrião,
         para não duplicar nem ficar na frente. */
      this.timeline=st.timeline;
      if(typeof st.nextSpawnAt==="number")
        this.nextSpawnAt=st.nextSpawnAt+pvpSpawnInterval(st.nextSpawnAt);
      return;
    }
    this.timeline=st.timeline;
    if(typeof st.nextSpawnAt==="number")this.nextSpawnAt=st.nextSpawnAt;
    if(typeof st.nextBossIn==="number")
      this.nextBossAt=this.timeline+st.nextBossIn;
  },
  /* Próximo chefe da agenda (para a contagem no HUD). */
  nextBossInfo:function(){
    var n=this.bossN+1;
    return {n:n,def:pvpBossFor(this.seed,n),tier:pvpBossTier(n),
      seconds:G?Math.max(0,this.nextBossAt-this.timeline):PVP_BOSS_INTERVAL_S};
  },
  /* Adaptador do meu lado para o motor de habilidades de chefe. */
  playerBossSide:function(){
    return {
      time:G.time,timeline:this.timeline,arena:this.matchArena,
      enemies:G.enemies,board:G.board,
      cardLevels:G.cardLevels,deck:META.deck,
      getMana:function(){return G.mana;},
      setMana:function(v){G.mana=Math.max(0,v);},
      setSummonLockUntil:function(t){G.summonLockUntil=t;},
      setBoard:function(b){G.board=b;},
      clearSelection:function(){G.selected=null;},
      spawnMinion:function(spec,dist){spec.dist=dist;spawnEnemy(spec);},
      onCardLevelsChanged:function(){updateBattleCards();},
      onEvent:function(text,boss){
        /* Habilidade do chefe: nada de bolha sobre o tabuleiro.
           O selo do HUD mostra a habilidade, o botão Invocar mostra
           o bloqueio e aqui fica só um texto flutuante curto. */
        var short=text.replace(/^\S+\s+/,"")
          .replace("Alakazam bloqueou Invocar/subir cartas por ","🚫 Bloqueado ")
          .replace("Mr. Mime embaralhou seu tabuleiro!","🎭 Embaralhou!")
          .replace(/Mewtwo baixou o nível de mana de (.+) para o (L\.\d+)!/, "🧠 $1 $2")
          .replace(/Mewtwo drenou (\d+) da sua mana!/, "🧠 −$1 🧪")
          .replace(/Gengar fez (\d+) Pokémon seus? dormir!/, "💤 $1 dormindo")
          .replace(/Electrode roubou (\d+) da sua mana!/, "🔋 −$1 🧪")
          .replace(/Chansey se curou em (\d+) de HP!/, "💗 +$1 HP")
          .replace(/Kangaskhan absorveu (\d+) Cubone: \+(\d+) HP!/, "🌀 +$2 HP");
        addFloat(Math.max(120,Math.min(600,boss.x||360)),
          Math.max(90,(boss.y||BY+120)-70),short,"#fda4af",19);
        updateHUD();
        PVP.notifyLocalChange();
      }
    };
  },
  /* Nasce o chefe nº n no MEU tabuleiro: ele ABSORVE todos os
     monstros em campo e na fila, que viram HP extra dele. O campo
     fica só com o chefe e as levas pausam até os dois lados
     resolverem (derrotar ou deixar vazar). */
  spawnBossForMe:function(n){
    if(!G||G.over||n<=this.bossN)return null;
    this.bossN=n;
    var absorption=pvpBossAbsorption(G.enemies,G.spawnQueue,
      pvpBossBaseHp(n,this.matchArena,this.timeline));
    G.enemies.forEach(function(e){
      if(e.kind!=="boss")e.dead=true; /* mini-chefe absorvido (2.56) */
    });
    G.enemies=G.enemies.filter(function(e){return !e.dead;});
    G.spawnQueue=[];
    this.bossGate={n:n,localDone:false,
      oppDone:!!this.pendingOppBossDone[n],
      localAbsorbed:absorption.count,localExtraHp:absorption.extraHp,
      localField:absorption.fieldCount,localQueue:absorption.queueCount};
    delete this.pendingOppBossDone[n];
    var spec=pvpBossSpec(n,this.seed,this.matchArena,this.timeline,absorption);
    var boss=spawnEnemy(spec);
    showBossAnnounce({kind:spec.kind,name:spec.name,dex:spec.dex,
      detail:spec.abilityIcon+" "+spec.abilityLabel+
        (absorption.count>0?" · 🌀 +"+Math.round(absorption.extraHp)+" HP":"")});
    if(absorption.count>0)
      addFloat(PORTAL_X+90,PORTAL_Y-38,"🌀 absorveu "+absorption.count+
        " · +"+Math.round(absorption.extraHp)+" HP","#c4b5fd",15);
    G.shake=Math.max(G.shake,5);
    sfx("boss"); updateHUD(); this.updateOppPanel();
    this.broadcastState();
    return boss;
  },
  /* Pressão que chega para mim: durante o chefe/espera fica
     segurada e entra na retomada (NÃO é absorvida — o HP do
     chefe não cresce por vazamento do oponente). Fora do chefe,
     entra na frente da fila, igual ao bot. Pressão nunca vira
     leva extra nem adianta o relógio de ninguém. */
  receivePressureForMe:function(kind){
    if(!G||G.over)return;
    var spec=pvpPressureSpec(kind,Math.max(this.timeline,this.waveNominalAt),this.matchArena);
    if(this.bossGate){
      this.pendingPressure.push(spec);
      return;
    }
    G.spawnQueue.unshift(spec);
    toast("⚔️ Pressão no seu tabuleiro!");
    updateHUD();
  },
  /* Meu chefe caiu ou vazou: entro em espera (sem monstros, mas
     podendo invocar/fundir/subir cartas) até o outro lado resolver. */
  markLocalBossDone:function(){
    var gate=this.bossGate;
    if(!gate||gate.localDone||!G||G.over)return;
    gate.localDone=true;
    if(!this.isBot&&this.matchChannel){
      try{
        this.matchChannel.send({type:"broadcast",event:"bossdone",
          payload:{n:gate.n}});
      }catch(e){}
    }
    /* Espera aparece só na faixa central: sem bolha no tabuleiro. */
    updateHUD(); this.updateOppPanel(); this.broadcastState();
    this.tryResumeAfterBoss();
  },
  markOppBossDone:function(n){
    if(!n)return;
    var gate=this.bossGate;
    if(!gate||gate.n!==n){
      /* Chegou antes do meu chefe nascer (online): guardo. */
      if(n>this.bossN)this.pendingOppBossDone[n]=true;
      return;
    }
    if(gate.oppDone)return;
    gate.oppDone=true;
    this.updateOppPanel();
    this.tryResumeAfterBoss();
  },
  /* Os dois lados resolveram: o relógio da partida volta a andar
     do MESMO ponto para os dois (ele ficou congelado durante o
     chefe/espera), a próxima leva nasce em 1,5s e o próximo chefe
     chega 1 minuto de relógio depois. Quem matou o chefe rápido
     não enfrenta monstro mais forte antes por isso. */
  tryResumeAfterBoss:function(){
    var gate=this.bossGate;
    if(!gate||!gate.localDone||!gate.oppDone||!G||G.over)return false;
    var n=gate.n;
    this.bossGate=null;
    /* Depois do chefe, onda nova para os dois, sem adiantamento
       acumulado: força pelo relógio real da retomada. */
    this.waveN++;
    this.waveNominalAt=Math.max(this.waveNominalAt,this.timeline);
    this.waveStartedAt=this.timeline;
    this.localWaveKills=0; this.botWaveKills=0;
    this.nextBossAt=this.timeline+PVP_BOSS_INTERVAL_S;
    this.nextSpawnAt=this.timeline+0.8; /* fluxo retoma logo após o chefe */
    if(!this.isBot&&this.isHost&&this.matchChannel){
      try{
        this.matchChannel.send({type:"broadcast",event:"bossresume",
          payload:{n:n,timeline:this.timeline,spawnIndex:this.spawnIndex}});
      }catch(e){}
    }
    if(this.isBot&&this.bot){
      this.bot.bossGate=false; this.bot.bossResolved=false;
      this.bot.timeline=this.timeline;
      var botPending=this.bot.pendingPressure.splice(0);
      botPending.forEach(function(spec){this.bot.spawnQueue.unshift(spec);},this);
    }
    var pending=this.pendingPressure.splice(0);
    pending.forEach(function(spec){G.spawnQueue.unshift(spec);});
    toast("⏱️ Relógio andando · chefe em 1:00");
    updateHUD(); this.updateOppPanel(); this.broadcastState();
    return true;
  },
  /* Agenda de chefes pelo relógio da partida: o primeiro com
     1:00 de relógio e os seguintes 1 minuto de relógio depois de
     cada retomada, nos dois tabuleiros. Contra bot, os dois
     nascem aqui. Online, o ANFITRIÃO anuncia a chegada (com o
     relógio dele) e cada lado absorve os próprios monstros; o
     convidado usa o próprio relógio se o anúncio não chegar
     (fallback de 4s de relógio). */
  bossScheduleTick:function(){
    if(!G||G.over||this.state!=="playing"||this.bossGate)return;
    if(this.isBot){
      if(this.timeline>=this.nextBossAt){
        var n=this.bossN+1;
        /* O chefe do jogador nasce mesmo se o do bot falhar:
           um lado nunca trava o outro (2.42). */
        try{
          if(this.bot){this.bot.timeline=this.timeline;
            this.bot.arena=this.matchArena;
            this.bot.spawnBoss(n,this.seed);}
        }catch(err){
          if(typeof frameWatchdog==="function")
            frameWatchdog(err,"bot-boss");
        }
        this.spawnBossForMe(n);
      }
      return;
    }
    if(this.isHost){
      if(this.timeline>=this.nextBossAt){
        var hn=this.bossN+1;
        if(this.matchChannel){
          try{
            this.matchChannel.send({type:"broadcast",event:"boss",
              payload:{n:hn,timeline:this.timeline,
                spawnIndex:this.spawnIndex,recentSpawns:this.recentSpawns.slice(-12)}});
          }catch(e){}
        }
        this.spawnBossForMe(hn);
      }
    }else if(this.timeline>=this.nextBossAt){
      /* Fallback do convidado: anúncio não chegou. O chefe nasce
         no horário do relógio (sem os 4s que adiantavam o
         convidado em relação ao anfitrião). */
      this.timeline=this.nextBossAt;
      this.spawnBossForMe(this.bossN+1);
    }
  },
  tick:function(dt){
    if(this.state!=="playing"||!G||G.over)return;
    /* Relógio da partida: anda só fora do chefe/espera e mantém
       o fluxo contínuo igual dos dois lados. Matar mais rápido
       puxa a onda oculta dos dois (advanceWave); matar devagar
       acumula as duas ondas no próprio campo. */
    if(!this.bossGate){
      this.timeline+=dt;
      this.schedulerTick();
    }
    G.nextWaveTimer=Math.max(0,this.nextSpawnAt-this.timeline);
    this.bossScheduleTick();
    if(this.state!=="playing"||!G||G.over)return;
    applyPvpBossAbilities(this.playerBossSide());
    /* Meu chefe resolvido? (morto pelas unidades/herói ou vazado) */
    if(this.bossGate&&!this.bossGate.localDone&&
       !pvpActiveBosses(G.enemies).length)
      this.markLocalBossDone();
    if(this.state!=="playing"||!G||G.over)return;
    if(this.isBot&&this.bot){
      this.bot.timeline=this.timeline; /* espelho do relógio único */
      this.bot.step(dt);
      if(this.state!=="playing")return; /* bot perdeu dentro do step */
      this.oppState={hearts:this.bot.hearts,
        kills:this.bot.kills,damage:Math.round(this.bot.totalDamage),
        power:this.bot.power(),
        aliveMonsters:countAliveMonsters(this.bot.enemies),
        bossGate:this.bot.bossGate?{n:this.bot.bossN,
          localDone:!!this.bot.bossResolved,
          absorbed:this.bot.lastAbsorption?this.bot.lastAbsorption.count:0,
          extraHp:this.bot.lastAbsorption?
            Math.round(this.bot.lastAbsorption.extraHp):0}:null,
        bossN:this.bot.bossN};
      this.updateOppPanel();
    }
  },
  onLocalLeak:function(e){
    this.broadcastState();
    this.updateOppPanel();
    if(this.isBot&&this.bot){
      this.bot.receivePressure(e.kind);
    }else if(this.matchChannel){
      try{
        this.matchChannel.send({type:"broadcast",event:"leak",
          payload:{kind:e.kind,timeline:this.timeline}});
      }catch(err){}
    }
  },
  onLocalHeartsChanged:function(){this.broadcastState();},
  surrender:function(){
    if(this.state!=="playing"||!G||G.over)return;
    this.finish(false,"surrender");
  },
  /* ----- tela dividida: oponente em cima, jogador embaixo ----- */
  showOppPanel:function(){
    var screen=$("battleScreen");
    if(screen)screen.classList.add("pvp-split");
    var panel=$("oppPanel"), mid=$("pvpMidBar");
    if(panel)panel.classList.remove("hidden");
    if(mid)mid.classList.remove("hidden");
    this.oppDeckSig=""; this.oppPanelSig="";
    this.updateOppPanel();
  },
  hideOppPanel:function(){
    var screen=$("battleScreen");
    if(screen)screen.classList.remove("pvp-split");
    var panel=$("oppPanel"), mid=$("pvpMidBar");
    if(panel)panel.classList.add("hidden");
    if(mid)mid.classList.add("hidden");
    this.oppDeckSig=""; this.oppPanelSig="";
  },
  oppCardLevels:function(){
    if(this.isBot&&this.bot)
      return this.opponent.deck.map(function(idx){return this.bot.cardLevels[idx]||1;},this);
    if(this.oppState&&Array.isArray(this.oppState.cardLevels))
      return this.oppState.cardLevels;
    return (this.opponent&&this.opponent.deck||[]).map(function(){return 1;});
  },
  updateOppPanel:function(){
    /* 2.31: painel no máximo ~5x/s (era a cada passo). */
    var nowMs=Date.now();
    if(nowMs-(this._oppPanelAt||0)<200)return;
    this._oppPanelAt=nowMs;
    var panel=$("oppPanel");
    if(!panel||!this.opponent)return;
    if(this.state!=="playing"&&this.state!=="finished")return;
    var opp=this.opponent, st=this.oppState||{hearts:3};
    var levels=this.oppCardLevels();
    var deckSig=(opp.deck||[]).join(",")+"|"+levels.join(",");
    if(deckSig!==this.oppDeckSig){
      this.oppDeckSig=deckSig;
      var disp=opp.deckDisp||(opp.deck||[]).map(function(idx){
        return {idx:idx,dex:SPECIES[idx].dex[0],rarity:SPECIES[idx].rarity,
          name:SPECIES[idx].names[0]};
      });
      $("oppDeck").innerHTML=disp.map(function(d,i){
        var isMoltres=isFurySpecies(d.idx)||isMonkSpecies(d.idx);
        return '<span class="opp-card r-'+d.rarity+'" title="'+d.name+
          (isMoltres?" · sem nível de mana":" · carta nível de mana "+(levels[i]||1)+" de 5")+'">'+
          '<img src="'+imgSrc(d.dex,SPECIES[d.idx]&&SPECIES[d.idx].masterOnly&&d.dex===6?"6-legendary":null)+'" alt="">'+
          '<b>'+(isMonkSpecies(d.idx)?"🧘":isMoltres?"🔥":"L."+(levels[i]||1))+"</b></span>";
      }).join("");
      $("oppAvatar").src=imgSrc(opp.heroDex||
        (heroById(opp.heroId||"pikachu").dex));
      $("oppAvatar").alt="Herói de "+opp.name;
      $("oppName").textContent=opp.name;
      var oppHero=heroById(opp.heroId||"pikachu");
      $("oppAvatar").className="opp-avatar r-"+oppHero.rarity;
      /* Durante o combate: só nome, herói, deck e corações.
         Arena/troféus do oponente aparecem só no resultado. */
      var oppRarity=heroRarity(oppHero);
      $("oppMeta").textContent=oppRarity.icon+" "+oppRarity.label+" "+oppHero.name+
        (this.isBot?" · bot":" · online");
    }
    var heartsTxt="❤️".repeat(Math.max(0,st.hearts))+
      "🖤".repeat(Math.max(0,3-st.hearts));
    var myHearts=G?G.lives:3;
    var elapsed=this.timeline||0;
    var nextBoss=this.nextBossInfo();
    var gateTxt=this.bossWaiting()?"espera-me":
      this.oppBossWaiting()?"espera-opp":this.bossGate?"chefe":"";
    var sig=heartsTxt+"|"+myHearts+"|"+Math.floor(elapsed)+
      "|"+nextBoss.n+"|"+Math.ceil(nextBoss.seconds)+"|"+gateTxt;
    if(sig===this.oppPanelSig)return;
    this.oppPanelSig=sig;
    $("oppHearts").textContent=heartsTxt;
    $("pvpMidOpp").textContent=heartsTxt;
    $("pvpMidInfo").textContent=this.bossWaiting()
      ?"⏳ Aguardando o oponente…"
      :this.oppBossWaiting()
      ?"⏳ Oponente esperando você"
      :this.bossGate
      ?"🌀 Só o chefe em campo"
      :"⏱ "+formatCountdown(elapsed)+
        " · "+(nextBoss.tier==="boss"?"👑":"⭐")+formatCountdown(nextBoss.seconds);
    $("pvpMidMe").textContent="❤️".repeat(Math.max(0,myHearts))+
      "🖤".repeat(Math.max(0,3-myHearts));
  },
  updateOppChip:function(){this.updateOppPanel();},
  /* Visão do tabuleiro do oponente para o canvas de cima: bot
     simulado ou snapshot do Realtime; o desenho espelha na
     vertical (monstros dele descendo) em render.js. */
  oppView:function(){
    if(!this.opponent||(this.state!=="playing"&&this.state!=="finished"))
      return null;
    var phase=PHASES[G&&G.themePhase!=null?G.themePhase:0];
    if(this.isBot&&this.bot){
      var bot=this.bot;
      var alignIdx=alignmentSpeciesIdx();
      var supportMulBySpecies=supportMulBySpeciesFor(bot.profile.deck,
        function(di){return botTalentBonuses(bot.profile,di);});
      var botBonusOpts={silenced:pvpBossAura(bot.enemies).silenced,
         alignMul:alignIdx>=0?botTalentBonuses(bot.profile,alignIdx).alignMul:1,
         supportMulBySpecies:supportMulBySpecies};
      var botMoltresIdx=furySpeciesIdx();
      if(bot.moltres&&botMoltresIdx>=0)
        Object.assign(botBonusOpts,moltresBoardOpts(bot.moltres,
          botTalentBonuses(bot.profile,botMoltresIdx),bot.time));
      var bonuses=computeBoardBonuses(bot.board,bot.hero.def,botBonusOpts);
      var viewTb=Object.assign({},
        botTalentBonuses(bot.profile,giratinaSpeciesIdx()),
        botTalentBonuses(bot.profile,phoenixSpeciesIdx()),
        botTalentBonuses(bot.profile,furySpeciesIdx()));
      var viewShared={};
      return {
        boardId:"bot",
        phase:phase,time:bot.time,
        units:Object.keys(bot.board).map(function(k){
          var u=bot.board[k], b=bonuses[k]||{};
          var disp=botSpeciesDisplay(bot.profile,u.species);
          var tbView=botTalentBonuses(bot.profile,u.species);
          return Object.assign({c:u.c,r:u.r,species:u.species,stage:u.stage,pop:u.pop||0,
            dex:disp.form?disp.dex:fusionDex(u.species,u.stage),
            aura:disp.form?disp.form.fx.aura:null,
            formId:disp.form?disp.form.id:null,
            frozen:(u.frozenUntil||0)>bot.time,
            bossHit:(u.bossHitUntil||0)>bot.time?(u.bossHitIcon||"👑"):null,
            buffed:!!b.buffed,isSupport:!!b.isSupport,alignSize:b.alignSize||0,
            alignH:b.alignH||0,alignV:!!b.alignV,harmony:!!b.harmony,
            fury:!!b.fury,superior:!!b.superior,furyNeighbors:b.furyNeighbors||0,
            talentRows:speciesHasTalents(u.species)?talentUnlockedCount({talents:botTalentStateFor(bot.profile,u.species)}):null,
            blessFx:(u.blessFxUntil||0)>bot.time,mimeCopy:!!u.mimeCopy,chibiKey:battleUnitChibiKey(u,disp,tbView),engineerShield:u.engineerShield||0,engineerArea:bot.time<(u.engineerAreaUntil||0),engineerRate:bot.time<(u.engineerRateUntil||0),
            iceSign:!!u.iceSign,iceKing:!!u.iceKing,
            lord:!!u.lord,empowered:bot.time<(u.empoweredUntil||0),
            infected:bot.time<(u.infectedUntil||0),
            powerOrbs:u.powerOrbs||0,
            equilibriumSphere:bot.time<(u.equilibriumSphereUntil||0),
            increment:mewtwoIncrementActive(bot.mewtwo,bot.time),
            zapdosCharges:u.zapdosCharges||0,zapdosMaxCharges:fusionLevel(u.stage),
            zapdosCharged:zapdosIsCharged(u),zapdosExtra:!!u.zapdosExtra,
            oracle:!!u.oracle,invoked:!!u.xerneasInvokedId,
            xatuIn:u.xatuUntil?Math.max(0,u.xatuUntil-bot.time):0,xatuDemote:u.xatuDemote||1,debuffStun:(u.stunUntil||0)>bot.time,debuffCurse:(u.curseUntil||0)>bot.time,debuffCharm:(u.charmUntil||0)>bot.time,heroBubble:bot.time<(u.heroBubbleUntil||0)
              ?(u.heroBubbleKind||"charizard"):null,
            atk:attackAnimState(u,bot.time),
            fallback:TYPES[SPECIES[u.species].type].icon},
            battleUnitViewFields(u,bot.board,viewTb,
              bot.giratina,bot.phoenix,viewShared));
        }),
        enemies:bot.enemies,lines:bonuses._lines,
        moltres:bot.moltres?{inDeck:bot.moltres.inDeck,souls:bot.moltres.souls||0,
          threshold:moltresSoulsThreshold(botTalentBonuses(bot.profile,furySpeciesIdx()))}:null,
        guardians:bot.guardians||[],
        articuno:articunoView(bot.articuno,bot.time),
        zapdos:zapdosView(bot.zapdos,bot.time),
        mewtwo:mewtwoView(bot.mewtwo,bot.time),
        xerneas:xerneasView(bot.xerneas,bot.time),
        giratina:giratinaSnapshot(bot.giratina,bot.time,bot.board),
        phoenix:phoenixSnapshot(bot.phoenix,bot.time),
        heroFx:heroFxView(bot.heroFx,bot.time,function(dist){
          return posAtGeo(OPP_GEO,dist);
        },OPP_GEO.heroX,OPP_GEO.heroY),
        hero:{x:OPP_GEO.heroX,y:OPP_GEO.heroY,
          dex:this.opponent.heroDex||bot.hero.def.dex,aura:null,
          atk:attackAnimState(bot.hero,bot.time),
          pop:bot.hero.pop||0,abilityReady:bot.hero.abilityCd<=0},
        selected:null,selectedInfo:null,
        projectiles:bot.fxProjectiles,particles:bot.fxParticles,
        floats:bot.fxFloats||[],
        shake:0,flash:0,paused:false,over:this.state==="finished"
      };
    }
    var st=this.oppState||{};
    /* Espelho visual: a cada snapshot novo, os projéteis em voo são
       reconstruídos e seguem voando até o próximo snapshot (800ms),
       gerando impacto ao chegar. Gesto de ataque idem, pela idade
       do disparo que veio no snapshot. */
    if(!this.mirrorFx)this.mirrorFx={ref:null,projectiles:[],particles:[],
      unitAtk:{},heroAtkAt:null,lastT:G?G.time:0};
    var mf=this.mirrorFx, nowT=G?G.time:0;
    if(mf.ref!==st){
      mf.ref=st; mf.lastT=nowT;
      mf.projectiles=(st.projectiles||[]).slice(-24).map(function(pr){
        return {x:pr.x,y:pr.y+OPP_GEO.BY,tx:pr.tx,ty:pr.ty+OPP_GEO.BY,
          type:pr.type,ability:pr.ability,species:pr.species,stage:pr.stage||0,
          style:pr.style,fury:!!pr.fury,harmony:!!pr.harmony,speed:620,
          ang:Math.atan2(pr.ty-pr.y,pr.tx-pr.x),seed:rand(0,6.28),visual:true};
      });
      mf.unitAtk={};
      (st.units||[]).forEach(function(u){
        if(u.atkAgo!==null&&u.atkAgo!==undefined)
          mf.unitAtk[u.c+","+u.r]={at:nowT-u.atkAgo,dx:u.atkDx||0,
            dy:u.atkDy||0,kind:u.atkKind||"shot"};
      });
      mf.heroAtkAt=(st.hero&&st.hero.atkAgo!==null&&st.hero.atkAgo!==undefined)
        ?nowT-st.hero.atkAgo:null;
    }else{
      var mdt=Math.max(0,Math.min(0.1,nowT-mf.lastT)); mf.lastT=nowT;
      if(mdt>0){
        stepVisualProjectiles(mf.projectiles,mf.particles,mdt);
        stepParticlesFx(mf.particles,mdt);
      }
    }
    var units=(st.units||[]).map(function(u){
      return {c:u.c,r:u.r,species:u.species,stage:u.stage,pop:u.pop||0,
        dex:u.dex,aura:u.aura||null,frozen:!!u.frozen,
        fallback:SPECIES[u.species]?TYPES[SPECIES[u.species].type].icon:"❓"};
    });
    var board={};
    units.forEach(function(u){board[key(u.c,u.r)]=u;});
    var oppHeroDef=heroById(this.opponent.heroId||"pikachu");
    var bonuses2=computeBoardBonuses(board,oppHeroDef,
      {silenced:pvpBossAura(st.enemies||[]).silenced});
    var rawByKey={};
    (st.units||[]).forEach(function(x){rawByKey[x.c+","+x.r]=x;});
    units.forEach(function(u){
      var b=bonuses2[key(u.c,u.r)]||{};
      u.buffed=!!b.buffed;u.isSupport=!!b.isSupport;u.alignSize=b.alignSize||0;
      var raw=rawByKey[u.c+","+u.r]||{};
      u.alignH=raw.alignH!=null?raw.alignH:(b.alignH||0);
      u.alignV=raw.alignV!=null?raw.alignV:!!b.alignV;
      u.harmony=raw.harmony!=null?raw.harmony:!!b.harmony;
      u.fury=raw.fury!=null?raw.fury:!!b.fury;
      u.superior=!!raw.superior;
      u.talentRows=raw.talentRows!=null?raw.talentRows:null;
      u.furyNeighbors=raw.furyNeighbors!=null?raw.furyNeighbors:(b.furyNeighbors||0);
      u.blessFx=!!raw.blessFx;u.celebiFairy=!!raw.celebiFairy;u.celebiGolden=!!raw.celebiGolden;u.mimeCopy=!!raw.mimeCopy;u.chibiKey=raw.chibiKey||null;u.engineerShield=raw.engineerShield||0;u.engineerArea=!!raw.engineerArea;u.engineerRate=!!raw.engineerRate;
      u.iceSign=!!raw.iceSign;u.iceKing=!!raw.iceKing;
      u.lord=!!raw.lord;u.empowered=!!raw.empowered;
      u.infected=!!raw.infected;
      u.powerOrbs=raw.powerOrbs||0;
      u.equilibriumSphere=!!raw.equilibriumSphere;
      u.increment=!!raw.increment;
      u.zapdosCharges=raw.zapdosCharges||0;
      u.zapdosMaxCharges=raw.zapdosMaxCharges||fusionLevel(u.stage);
      u.zapdosCharged=!!raw.zapdosCharged;u.zapdosExtra=!!raw.zapdosExtra;
      u.oracle=!!raw.oracle;u.invoked=!!raw.invoked;
      u.heroBubble=raw.heroBubble||null;u.xatuIn=Math.max(0,Math.min(10,+raw.xatuIn||0));u.xatuDemote=raw.xatuDemote||1;u.debuffStun=!!raw.debuffStun;u.debuffCurse=!!raw.debuffCurse;u.debuffCharm=!!raw.debuffCharm;
      u.giratinaMarks=raw.giratinaMarks||0;
      u.giratinaMarked=!!raw.giratinaMarked;
      u.giratinaOrigin=!!raw.giratinaOrigin;
      u.giratinaTwilight=!!raw.giratinaTwilight;
      u.giratinaTotal=raw.giratinaTotal||0;
      u.phoenixEgg=!!raw.phoenixEgg;
      u.phoenixMega=raw.phoenixMega||null;
      u.phoenixParticles=raw.phoenixParticles||0;
      u.aegislashColor=raw.aegislashColor||null;
      u.debuffBlue=!!raw.debuffBlue;
      u.debuffBlueStacks=raw.debuffBlueStacks||0;
      u.debuffRedWeak=raw.debuffRedWeak||0;
      u.debuffRedPct=raw.debuffRedPct||0;
      u.genesectParts=raw.genesectParts||0;u.genesectBuff=!!raw.genesectBuff;
      u.moltresSupreme=!!raw.moltresSupreme;
      u.formId=raw.formId||null;
      var ma=mf.unitAtk[u.c+","+u.r];
      u.atk=ma?attackAnimState({atkAt:ma.at,atkDx:ma.dx,atkDy:ma.dy,
        atkKind:ma.kind},nowT):null;
    });
    return {
      boardId:"mirror",
      phase:phase,time:G?G.time:0,units:units,lines:bonuses2._lines,
      moltres:st.moltres||null,guardians:[],
      articuno:articunoSnapshotView(st.articuno),
      zapdos:zapdosSnapshotView(st.zapdos),
      mewtwo:mewtwoSnapshotView(st.mewtwo),
      xerneas:xerneasSnapshotView(st.xerneas),
      giratina:giratinaSnapshotView(st.giratina),
      phoenix:phoenixSnapshotView(st.phoenix),
      heroFx:heroFxSnapshotView(st.heroFx,function(dist){
        return posAtGeo(OPP_GEO,dist);
      },OPP_GEO.heroX,OPP_GEO.heroY),
      enemies:(st.enemies||[]).map(function(e){
        return {dex:e.dex,type:e.type,kind:e.kind,name:e.name,size:e.size,
          dist:(e.distFrac||0)*OPP_GEO.pathLen,hpFrac:e.hpFrac,
          hp:e.hp,maxHp:e.maxHp,bossId:e.bossId||null,
          guardian:!!e.guardian,guardianSwift:!!e.guardianSwift,
          abilityIcon:e.abilityIcon||null,abilityShort:e.abilityShort||null,
          icons:e.icons||"",wob:e.wob||0,flash:0,
          frostStacks:e.frostStacks||0,iceShield:!!e.iceShield,
          iceArmorBreak:!!e.iceArmorBreak};
      }),
      hero:{x:OPP_GEO.heroX,y:OPP_GEO.heroY,
        dex:(st.hero&&st.hero.dex)||this.opponent.heroDex||oppHeroDef.dex,
        aura:(st.hero&&st.hero.aura)||null,
        atk:mf.heroAtkAt!==null?attackAnimState({atkAt:mf.heroAtkAt,
          atkDx:-0.6,atkDy:-0.8,atkKind:"hero"},nowT):null,
        pop:(st.hero&&st.hero.pop)||0,
        abilityReady:!st.hero||(st.hero.abilityCd||0)<=0},
      selected:null,selectedInfo:null,
      projectiles:mf.projectiles,particles:mf.particles,floats:[],
      shake:0,flash:0,paused:false,over:this.state==="finished"
    };
  },

  /* ----- fim da partida ----- */
  finish:function(won,reason){
    if(this.resultApplied||this.state==="finished")return;
    if(!G)return;
    this.resultApplied=true;
    this.state="finished";
    G.over=true; G.active=false;
    clearInterval(this.heartbeatTimer); this.heartbeatTimer=null;
    var opp=this.opponent||{name:"Oponente",trophies:pvpTrophies(),arena:currentArena().n};
    if(!won&&!this.isBot&&this.matchChannel){
      try{
        this.matchChannel.send({type:"broadcast",event:"defeat",
          payload:{reason:reason||"hearts"}});
      }catch(e){}
    }
    var arenaBefore=currentArena();
    var eventCfg=this.event||null;
    var friendly=!!this.friendly||!!eventCfg;
    var eventReward=eventCfg&&window.onEventBattleEnd?onEventBattleEnd(won):null;
    if(eventCfg){META.deck=eventCfg.restoreDeck;META.heroId=eventCfg.restoreHero;}
    var arenaN=arenaPowerLevel(arenaBefore.n);
    /* Recompensas enxutas (2.21, molde da referência): vitória
       troféus nas dezenas + ouro nas centenas + material de forja,
       bônus de arena e de primeira vitória do dia em troféus;
       derrota bem menor. PvP NÃO dá carta/cópia (regra mantida):
       o item pontual é núcleo de elemento ocasional. */
    var todayKey=typeof localDateKey==="function"?localDateKey():"";
    var firstWin=!friendly&&won&&todayKey&&
      pvpState().lastFirstWinDay!==todayKey;
    var reward=friendly?{coins:0,forge:0,arenaBonusTrophies:0,
        firstWinTrophies:0,coreChance:0}
      :pvpRewardTable(won,arenaBefore.n,{firstWin:firstWin});
    var bonusTrophies=reward.arenaBonusTrophies+reward.firstWinTrophies;
    /* Amistosa: NÃO mexe em troféus/arena, não conta para
       ranqueada/Trilha/missões/passe/carreira e não paga
       recompensa — nada de farmar combinando partida. */
    var res=friendly
      ?{before:pvpTrophies(),after:pvpTrophies(),delta:0,baseDelta:0,
        bonusTrophies:0,
        arenaBefore:arenaBefore,arenaAfter:arenaBefore,
        oppArena:arenaForTrophies(opp.trophies||0).n,
        protectedLoss:false}
      :applyPvpTrophies(won,opp.trophies,
        {oppArena:arenaForTrophies(opp.trophies||0).n,
         isBot:!!this.isBot,bonusTrophies:bonusTrophies});
    if(firstWin)pvpState().lastFirstWinDay=todayKey;
    if(!friendly&&window.Account&&Account.syncPublicStats)
      Account.syncPublicStats();
    var coins=reward.coins;
    META.coins+=coins;
    if(reward.forge&&typeof grantForgeMaterial==="function")
      grantForgeMaterial(reward.forge);
    var coreGot=null;
    if(!friendly&&won&&Math.random()<reward.coreChance&&
       typeof grantRandomCores==="function")
      coreGot=grantRandomCores(1);
    var arenaPrize=null;
    if(!friendly&&res.arenaAfter.n>res.arenaBefore.n)
      arenaPrize=claimArenaReward(res.arenaAfter.n);
    if(!friendly){
      trackMission("battlePlayed",1);trackMission("pvpPlayed",1);
      if(window.trackCareer){
        trackCareer("damage",Math.round(G.totalDamage));
        trackCareer("kills",G.kills);
        if(res.delta>0)trackCareer("trophiesGained",res.delta);
      }
      if(won){trackMission("battleWon",1);trackMission("pvpWon",1);}
      addPassXp(won?20:8);
    }
    var reasonTxt={
      "hearts":"Seus 3 corações acabaram.",
      "opponent-hearts":opp.name+" perdeu os 3 corações!",
      "surrender":"Você desistiu da partida.",
      "disconnect":opp.name+" desconectou — vitória sua!"
    }[reason]||"";
    var promoted=res.arenaAfter.n>res.arenaBefore.n;
    var demoted=res.arenaAfter.n<res.arenaBefore.n;
    var newCards=promoted?speciesUnlockedAtArena(res.arenaAfter.n):[];
    $("resultTitle").textContent=eventCfg
      ?(won?"🎉 Vitória no evento!":"💔 Derrota no evento")
      :friendly
      ?(won?"🤝 Vitória na amistosa!":"💔 Derrota na amistosa")
      :(won?"🏆 Vitória no PvP!":"💔 Derrota no PvP");
    $("resultStars").textContent=won?"⚔️":"";
    /* Fim do combate: agora sim arena/troféus dos dois e o dano de
       cada um, lado a lado. Dano do oponente: bot simulado ou o
       snapshot reportado por ele no online. */
    var esc=function(t){return String(t==null?"":t).replace(/[&<>"']/g,
      function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});};
    var myName=(window.Account&&Account.user)?Account.displayName():"Você";
    var myHero=G.hero.def;
    var oppHero=heroById(opp.heroId||"pikachu");
    var oppArena=arenaForTrophies(opp.trophies||0);
    var oppDamage=this.isBot&&this.bot?Math.round(this.bot.totalDamage)
      :(this.oppState&&this.oppState.damage!=null?Math.round(this.oppState.damage):null);
    var oppHearts=this.oppState?Math.max(0,this.oppState.hearts):0;
    var card=function(o){
      return '<div class="versus-card'+(o.winner?" winner":"")+'">'+
        '<img src="'+imgSrc(o.dex)+'" alt="">'+
        '<b class="versus-name">'+esc(o.name)+"</b>"+
        '<span class="versus-hero">'+esc(o.heroTxt)+"</span>"+
        '<span class="versus-arena">'+esc(o.arenaTxt)+"</span>"+
        '<span class="versus-trophies">'+esc(o.trophiesTxt)+"</span>"+
        '<span class="versus-damage">💥 '+esc(o.damageTxt)+"</span>"+
        '<span class="versus-hearts">'+esc(o.heartsTxt)+"</span></div>";
    };
    $("resultText").innerHTML=reasonTxt+" · ⏱ "+formatCountdown(G.time)+
      (friendly?"<br><b>🤝 Partida amistosa — sem troféus.</b> "+
        "Não contou para a ranqueada nem para a Trilha, e não "+
        "pagou recompensa. Monstros e chefes na Arena "+
        this.matchArena+" (a menor dos dois).":"")+
      (promoted?"<br><b>🎉 Você subiu para a Arena "+res.arenaAfter.n+" · "+
        res.arenaAfter.icon+" "+res.arenaAfter.name+"!</b>"+
        (arenaPrize?"<br>🎁 Prêmio da arena: <b>"+arenaPrize.join(" · ")+"</b>":"")+
        (newCards.length?"<br>Cartas liberadas: <b>"+
          newCards.map(function(idx){return SPECIES[idx].names[0];}).join(", ")+
          "</b> (em baús/loja)":""):"")+
      (demoted?"<br>Você caiu para a Arena "+res.arenaAfter.n+" · "+
        res.arenaAfter.icon+" "+res.arenaAfter.name+".":"")+
      (res.protectedLoss?"<br>🛡️ <b>Sem perda de troféus:</b> você estava "+
        "na Arena "+res.arenaBefore.n+" contra a Arena "+res.oppArena+
        " — quem está na arena menor não perde troféus ao perder.":"");
    $("resultStats").innerHTML='<div class="versus-grid">'+
      card({winner:won,dex:myHero.dex,name:myName,
        heroTxt:heroRarityText(myHero)+" "+myHero.name,
        arenaTxt:"Arena "+res.arenaBefore.n+" "+res.arenaBefore.icon+" "+res.arenaBefore.name+
          (res.arenaAfter.n!==res.arenaBefore.n
            ?" → Arena "+res.arenaAfter.n+" "+res.arenaAfter.icon+" "+res.arenaAfter.name:""),
        trophiesTxt:friendly
          ?"🏆 "+formatNumber(res.before)+" (amistosa — sem troféus)"
          :"🏆 "+formatNumber(res.before)+" → "+formatNumber(res.after)+
            (res.protectedLoss?" (0 — sem perda: arena menor)"
              :" ("+(res.delta>=0?"+":"")+res.delta+")"),
        damageTxt:formatBigNumber(G.totalDamage)+" de dano",
        heartsTxt:"❤️ "+Math.max(0,G.lives)})+
      card({winner:!won,dex:opp.heroDex||oppHero.dex,name:opp.name,
        heroTxt:heroRarityText(oppHero)+" "+oppHero.name+(this.isBot?" · bot":""),
        arenaTxt:"Arena "+oppArena.n+" "+oppArena.icon+" "+oppArena.name,
        trophiesTxt:friendly
          ?"🏆 "+formatNumber(opp.trophies||0)+" (amistosa — sem troféus)"
          :"🏆 "+formatNumber(opp.trophies||0)+" no início",
        damageTxt:oppDamage==null?"dano não reportado"
          :formatBigNumber(oppDamage)+" de dano",
        heartsTxt:"❤️ "+oppHearts})+
      "</div>"+
      (friendly
        ?'<div class="versus-record">🤝 Amistosa — não conta para '+
          'a ranqueada nem para a Trilha</div>'
        :'<div class="versus-record">📊 Seu PvP: '+pvpState().wins+"V · "+
          pvpState().losses+"D</div>");
    $("resultStats").classList.remove("hidden");
    /* Pergaminho de recompensa (2.21): linhas com ícones e total,
       como na referência, sem premium/anúncio. */
    var overlay=$("resultOverlay");
    overlay.classList.add("pvp-parchment","result-parchment");
    overlay.classList.toggle("lose",!won);
    var signed=function(v){return (v>0?"+":"")+v;};
    var line=function(icon,label,vals){
      return '<div class="pvp-reward-line"><span class="pr-icon">'+icon+
        '</span><span class="pr-label">'+label+'</span>'+
        '<span class="pr-vals">'+vals+"</span></div>";};
    if(eventCfg&&eventReward){
      $("resultRewards").innerHTML='<div class="pvp-reward-scroll">'+
        "<h3>Recompensa do evento</h3>"+
        line(eventCfg.format.icon,eventCfg.format.name,
          "⭐ +"+eventReward.points+"&nbsp;&nbsp;🎟️ +"+eventReward.tokens)+
        '<div class="pvp-reward-total"><b>Total na semana</b>'+
        "<span>⭐ "+eventReward.totalPoints+"</span>"+
        "<span>🎟️ "+eventReward.totalTokens+"</span></div></div>";
      $("resultText").innerHTML=reasonTxt+" · ⏱ "+formatCountdown(G.time)+
        "<br><b>"+eventCfg.format.icon+" "+eventCfg.format.name+
        "</b> — sem troféus"+(won?"; pontos e fichas na aba Evento.":"; derrota no evento não ganha nada.");
    }else if(friendly){
      $("resultRewards").innerHTML='<div class="pvp-reward-scroll">'+
        "<h3>Recompensa</h3>"+
        line("🤝","Amistosa","sem recompensa")+
        '<div class="pvp-reward-total"><b>Total</b>'+
        "<span>🏆 0</span><span>🪙 0</span></div></div>";
    }else{
      var coreTxt=coreGot&&typeof coresGotText==="function"
        ?coresGotText(coreGot):"";
      var lines=line(won?"🏆":"💔",won?"Vitória":"Derrota",
        "🏆 "+signed(res.baseDelta)+"&nbsp;&nbsp;🪙 "+coins+
        "&nbsp;&nbsp;🔨 "+reward.forge);
      if(coreGot)lines+=line("🔮","Núcleo de elemento",
        esc(coreTxt));
      if(reward.arenaBonusTrophies)lines+=line("🎖️",
        "Arena "+res.arenaBefore.n+" · "+esc(res.arenaBefore.name),
        "🏆 +"+reward.arenaBonusTrophies);
      if(reward.firstWinTrophies)lines+=line("🌅",
        "Primeira vitória do dia","🏆 +"+reward.firstWinTrophies);
      if(res.protectedLoss)lines+=line("🛡️",
        "Arena menor — sem perda","🏆 0");
      $("resultRewards").innerHTML='<div class="pvp-reward-scroll">'+
        "<h3>Recompensa</h3>"+lines+
        '<div class="pvp-reward-total"><b>Total</b>'+
        "<span>🏆 "+signed(res.delta)+"</span>"+
        "<span>🪙 "+coins+"</span>"+
        "<span>🔨 "+reward.forge+"</span>"+
        (coreGot?"<span>🔮 1</span>":"")+"</div></div>";
    }
    $("nextBtn").style.display="none";
    $("chestsBtn").style.display="none";
    $("retryBtn").textContent=eventCfg?"🎪 Voltar ao evento"
      :friendly&&this.rematchFriend
      ?"🔁 Revanche amistosa":"⚔️ Jogar PvP de novo";
    this.event=null;
    $("menuBtn").textContent="Continuar";
    sfx(won?"win":"lose");
    setTimeout(function(){$("resultOverlay").classList.add("show");},650);
    updateHUD(); renderMeta(); SaveManager.persistLocal();
    var self=this;
    setTimeout(function(){self.cleanup();},1500);
  },

  /* ----- limpeza / overlay de busca ----- */
  leaveLobby:function(){
    if(this.lobbyChannel){
      var ch=this.lobbyChannel;
      this.lobbyChannel=null;
      /* untrack antes de sair: a presença some do lobby dos
         outros na hora, sem segurar vaga de quem está buscando. */
      try{
        var r=ch.untrack();
        var drop=function(){
          try{Account.client.removeChannel(ch);}catch(e){}
        };
        if(r&&r.then)r.then(drop,drop); else drop();
      }catch(e){
        try{Account.client.removeChannel(ch);}catch(e2){}
      }
    }
  },
  leaveMatchChannel:function(){
    if(this.matchChannel){
      try{Account.client.removeChannel(this.matchChannel);}catch(e){}
      this.matchChannel=null;
    }
  },
  cleanup:function(){
    clearInterval(this.searchTimer); this.searchTimer=null;
    clearInterval(this.heartbeatTimer); this.heartbeatTimer=null;
    clearTimeout(this.matchedTimer); this.matchedTimer=null;
    clearInterval(this.handshakeTimer); this.handshakeTimer=null;
    clearInterval(this.countdownTimer); this.countdownTimer=null;
    clearTimeout(this.challengeTimer); this.challengeTimer=null;
    clearInterval(this.challengeResendTimer);
    this.challengeResendTimer=null;
    this.leaveLobby(); this.leaveMatchChannel();
    this.bot=null; this.bossGate=null;
    this.pendingOppBossDone={}; this.pendingPressure=[];
    if(this.state!=="playing")this.state="idle";
    this.hideOppPanel();
  },
  showSearch:function(text){
    var ov=$("pvpSearchOverlay");
    if(!ov)return;
    ov.classList.add("show");
    var title=$("pvpSearchTitle"), icon=$("pvpSearchIcon");
    if(title)title.textContent=this.friendly?"PvP Amistoso":"PvP Ranqueado";
    if(icon)icon.textContent=this.friendly?"🤝":"⚔️";
    if(this.state==="searching"&&this.searchDeadline){
      var leftS=Math.max(0,Math.ceil((this.searchDeadline-Date.now())/1000));
      text=text+" ("+leftS+"s p/ o bot da sua arena)";
    }
    $("pvpSearchText").textContent=text;
    if(this.friendly){
      $("pvpSearchMeta").textContent="🤝 Partida amistosa — sem "+
        "troféus, sem arena e sem recompensa · monstros e chefes "+
        "na menor arena dos dois";
      var cancelBtn=$("pvpCancelBtn");
      if(cancelBtn)cancelBtn.textContent=this.state==="inviting"
        ?"Cancelar desafio":"Cancelar";
      return;
    }
    var cancelBtn2=$("pvpCancelBtn");
    if(cancelBtn2)cancelBtn2.textContent="Cancelar busca";
    var arena=currentArena();
    var next=nextArena();
    $("pvpSearchMeta").textContent="Arena "+arena.n+" · "+arena.icon+" "+arena.name+
      " · 🏆 "+formatNumber(pvpTrophies())+
      " · faltam "+formatNumber(next.trophies-pvpTrophies())+
      " p/ Arena "+next.n+(arena.prestige?" · prestígio da Liga":"");
  },
  hideSearch:function(){
    var ov=$("pvpSearchOverlay");
    if(ov)ov.classList.remove("show");
  }
};

/* Botão de cancelar a busca de oponente. */
(function(){
  var btn=$("pvpCancelBtn");
  if(btn)btn.addEventListener("click",function(){
    if(window.COOP&&(COOP.state==="searching"||COOP.state==="matched"||
       COOP.state==="countdown"||COOP.state==="inviting"||
       COOP.state==="rejoining")){COOP.cancelSearch();return;}
    PVP.cancelSearch();
  });
})();
