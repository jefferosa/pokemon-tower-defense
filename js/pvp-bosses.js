/* Chefes do PvP: um chefe a cada 1 minuto nos
   DOIS tabuleiros, alternando mini-chefe (ímpar, tira 1 coração se
   passar) e chefão (par, tira 2). Sem limite de tempo na partida:
   ela acaba só quando alguém perder os 3 corações — os monstros e os
   chefes escalam sem teto até isso acontecer.

   ABSORÇÃO: ao nascer, o chefe absorve TODOS os monstros do
   tabuleiro — mini-chefes do fluxo incluídos (2.56) — em campo
   e na fila de nascimento, que viram HP extra
   dele. HP base é IDÊNTICO dos dois lados (mesmo chefe da
   sequência, mesma arena única da partida); o extra vem só da
   QUANTIDADE absorvida — menos monstros, chefe com menos HP;
   mais monstros, mais HP, com teto. Enquanto o chefe vive,
   nenhum outro monstro nasce: as levas pausam e quem derrotar o
   chefe primeiro espera o outro lado resolver (derrotar ou
   deixar vazar) para o relógio retomar para os dois juntos —
   ver js/pvp.js.

   Cada chefe tem UMA habilidade única que atrapalha o dono do
   tabuleiro enquanto estiver vivo (periódica ou aura). Efeito de
   aura acaba na hora em que o chefe morre/passa; efeito instantâneo
   (embaralhar, baixar nível) fica até o jogador se recuperar. */

var PVP_BOSS_INTERVAL_S=60;   /* um chefe a cada 1 minuto */
var PVP_BOSS_FIRST_AT_S=60;   /* o primeiro chega com 1:00 de partida */

var PVP_BOSSES=[
  {id:"mrmime", name:"Mr. Mime", dex:122, type:"fairy", icon:"🎭",
   ability:"Pantomima", short:"Embaralha cartas", cooldown:10, firstDelay:3,
   desc:"A cada 10s, embaralha as posições dos seus Pokémon no tabuleiro."},
  {id:"mewtwo", name:"Mewtwo", dex:150, type:"psychic", icon:"🧠",
   ability:"Dreno Psíquico", short:"Baixa nível", cooldown:12, firstDelay:3.5,
   desc:"A cada 12s, abaixa 1 nível de mana (1 a 5) da sua carta mais alta na partida — não mexe no nível de fusão das unidades em campo. Se todas estiverem no L.1, rouba parte da sua mana."},
  {id:"gengar", name:"Gengar", dex:94, type:"ghost", icon:"💤",
   ability:"Pesadelo", short:"Dorme Pokémon", cooldown:11, firstDelay:3,
   desc:"A cada 11s, faz 3 dos seus Pokémon dormirem por 3,5s (não atacam)."},
  {id:"alakazam", name:"Alakazam", dex:65, type:"psychic", icon:"🚫",
   ability:"Barreira Psíquica", short:"Bloqueia invocar", cooldown:13, firstDelay:3.5,
   desc:"A cada 13s, bloqueia Invocar e subir cartas por 7s."},
  {id:"electrode", name:"Electrode", dex:101, type:"electric", icon:"🔋",
   ability:"Curto-Circuito", short:"Rouba mana", cooldown:8, firstDelay:2.5,
   desc:"A cada 8s, rouba parte da sua mana."},
  {id:"chansey", name:"Chansey", dex:113, type:"normal", icon:"💗",
   ability:"Cura em Massa", short:"Cura a si mesma", cooldown:7, firstDelay:3,
   desc:"A cada 7s, cura a si mesma em 4% da vida máxima (não há outros monstros em campo durante o chefe)."},
  {id:"kangaskhan", name:"Kangaskhan", dex:115, type:"normal", icon:"🦘",
   ability:"Filhotes", short:"Absorve filhotes", cooldown:10, firstDelay:3,
   desc:"A cada 10s, absorve 4 Cubone filhotes e ganha HP (nenhum monstro além do chefe fica em campo)."},
  {id:"snorlax", name:"Snorlax", dex:143, type:"normal", icon:"😴",
   ability:"Ronco Sísmico", short:"Silencia suporte", aura:"silence",
   desc:"Enquanto estiver vivo, silencia seu suporte e a Harmonia do Mewtwo."},
  {id:"muk", name:"Muk", dex:89, type:"poison", icon:"☠️",
   ability:"Névoa Tóxica", short:"−35% de dano", aura:"weaken",
   desc:"Enquanto estiver vivo, seus Pokémon causam 35% menos dano."},
  {id:"arcanine", name:"Arcanine", dex:59, type:"fire", icon:"💨",
   ability:"Fúria Veloz", short:"Monstros rápidos", aura:"haste",
   desc:"Enquanto estiver vivo, ele mesmo anda 30% mais rápido (não há outros monstros em campo durante o chefe)."}
];
function pvpBossById(id){
  for(var i=0;i<PVP_BOSSES.length;i++)if(PVP_BOSSES[i].id===id)return PVP_BOSSES[i];
  return null;
}
/* Chefe nº n da partida (1, 2, 3...): ímpar = mini-chefe, par = chefão.
   Determinístico pela seed: os dois clientes sabem quem vem (e a
   contagem no HUD mostra nome + habilidade antes de ele nascer),
   sem repetir o chefe anterior. */
function pvpBossTier(n){return n%2===0?"boss":"miniboss";}
function pvpBossFor(seed,n){
  var rng=mulberry32((seed^Math.imul(n,2246822519))>>>0);
  var idx=Math.floor(rng()*PVP_BOSSES.length);
  if(n>1){
    var prevRng=mulberry32((seed^Math.imul(n-1,2246822519))>>>0);
    var prevIdx=Math.floor(prevRng()*PVP_BOSSES.length);
    if(idx===prevIdx)idx=(idx+1)%PVP_BOSSES.length;
  }
  return PVP_BOSSES[idx];
}
/* Monstros vivos que contam para o HP do chefe: em campo, sem
   contar o chefão (para um chefe não inflar o próximo). O
   mini-chefe do fluxo conta e é absorvido (2.56, pedido dele). */
function countAliveMonsters(enemies){
  var total=0;
  (enemies||[]).forEach(function(e){
    if(e&&!e.dead&&e.hp>0&&e.kind!=="boss")total++;
  });
  return total;
}
/* ===== Absorção =====
   HP final = HP base (idêntico dos dois lados) + extra absorvido.
   O extra é SÓ pela quantidade de monstros absorvidos, em campo
   ou na fila, sem olhar HP restante, tipo ou força do monstro:
   contar HP restante invertia a regra (2 monstros fortes
   restantes inflavam mais que 10 fracos). Cada monstro vale o
   mesmo percentual do HP base, com teto no extra para o chefe
   continuar derrotável mesmo com o campo lotado. */
var PVP_BOSS_ABSORB_PER_MONSTER=0.02;
var PVP_BOSS_ABSORB_CAP=0.60;
function pvpBossAbsorption(enemies,queue,baseBossHp){
  var field=0,queued=0;
  (enemies||[]).forEach(function(e){
    if(e&&!e.dead&&e.hp>0&&e.kind!=="boss")field++;
  });
  (queue||[]).forEach(function(spec){
    if(spec&&spec.kind!=="boss")queued++;
  });
  var count=field+queued;
  var raw=count*baseBossHp*PVP_BOSS_ABSORB_PER_MONSTER;
  var cap=baseBossHp*PVP_BOSS_ABSORB_CAP;
  return {count:count,fieldCount:field,queueCount:queued,
    extraHp:Math.min(raw,cap),rawExtraHp:raw,capped:raw>cap};
}
/* HP base do chefe nº n (sem absorção). A absorção soma por cima
   (com teto), então quem controlou o campo recebe chefe mais
   fraco — mas mesmo sem absorver nada o chefe precisa segurar
   um deck fraco por um tempo de verdade. */
function pvpBossBaseHp(n,arenaN,timeline){
  var tier=pvpBossTier(n);
  /* Chefe decide a partida nas arenas iniciais: o HP é alto o
     bastante para um tabuleiro fraco (só comuns, Arena 1) correr
     risco real de vazar já no mini-chefe nº 1 e quase sempre
     vazar no chefão nº 2 se não tiver evoluído — enquanto um
     deck com lendárias resolve em segundos. O HP segue só a
     SEQUÊNCIA do chefe (nº 1, 2, 3...), que é função do relógio
     da partida: nenhuma leva limpa mais rápido muda o chefe de
     quem limpou. O fator de arena cresce com a força típica do
     deck da arena (níveis/talentos), para a Arena 10 continuar
     desafiadora sem ficar impossível. Cada par de chefes é bem
     mais forte que o anterior, então a partida sempre termina
     nos corações em poucos minutos. */
  var arenaMul=1+(arenaPowerLevel(arenaN||1)-1)*0.45;
  var pair=Math.floor((n-1)/2);
  /* Degraus do chefe (2.20): a base dobra e pouco a cada par
     (mais rápido que o comum, como na referência a partir do
     4º marco), acelera mais do 7º chefe em diante e, depois
     do 10º (minuto 10), entra na Death Wave junto dos comuns:
     +12% de HP efetivo a cada 10s de partida além disso. */
  var accel=Math.pow(1.18,Math.max(0,pair-2));
  var deathWave=n>10?Math.pow(1.12,(n-10)*6):1;
  return 88400*(tier==="boss"?2.45:1)*Math.pow(3.2,pair)*
    arenaMul*accel*deathWave;
}
/* Especificação do chefe nº n para um lado da partida. O HP base
   segue a sequência do chefe e cresce a cada par, para a partida
   sempre terminar nos corações em poucos minutos. */
function pvpBossSpec(n,seed,arenaN,timeline,absorption){
  var def=pvpBossFor(seed,n), tier=pvpBossTier(n);
  var baseHp=pvpBossBaseHp(n,arenaN,timeline);
  var extraHp=absorption?Math.max(0,absorption.extraHp||0):0;
  var hp=baseHp+extraHp;
  return {
    type:def.type,name:def.name,dex:def.dex,kind:tier,
    hp:hp,speed:tier==="boss"?39:45,
    reward:manaRewardForKind(tier,pvpManaProgress(timeline)),
    leak:tier==="boss"?2:1,
    size:tier==="boss"?46:38,
    bossId:def.id,bossN:n,baseHp:baseHp,
    absorbedCount:absorption?absorption.count||0:0,absorbedHp:extraHp,
    abilityIcon:def.icon,abilityLabel:def.ability,abilityShort:def.short,
    abilityDesc:def.desc
  };
}
/* Auras ativas num tabuleiro (chefes vivos com habilidade de aura). */
function pvpBossAura(enemies,time){
  var aura={silenced:false,unitDmgMul:1,enemySpeedMul:1,bossSpeedMul:1,active:[]};
  (enemies||[]).forEach(function(e){
    if(!e||e.dead||e.hp<=0||!e.bossId)return;
    /* Congelamento do Articuno impede a habilidade/aura do chefe. */
    if(typeof frostActive==="function"&&frostActive(e,time||0))return;
    var def=pvpBossById(e.bossId);
    if(!def||!def.aura)return;
    aura.active.push(def);
    if(def.aura==="silence")aura.silenced=true;
    else if(def.aura==="weaken")aura.unitDmgMul*=0.65;
    else if(def.aura==="haste"){aura.enemySpeedMul*=1.35;aura.bossSpeedMul*=1.30;}
  });
  return aura;
}
function pvpActiveBosses(enemies){
  return (enemies||[]).filter(function(e){
    return e&&!e.dead&&e.hp>0&&(e.kind==="boss"||e.kind==="miniboss");
  });
}

/* ===== Habilidades periódicas dos chefes =====
   side = adaptador de um lado da partida (jogador ou bot):
   {time, timeline, arena, enemies, board, cardLevels, deck,
    getMana(), setMana(v), setSummonLockUntil(t),
    spawnMinion(spec,dist), onEvent(texto,boss), rng?}
   Chamado a cada tick; cada chefe vivo dispara no seu ritmo.
   Chefão (par) dispara um pouco mais rápido e mais forte. */
function applyPvpBossAbilities(side){
  if(!side||!side.enemies)return;
  pvpActiveBosses(side.enemies).slice().forEach(function(boss){
    var def=pvpBossById(boss.bossId);
    if(!def||def.aura||!def.cooldown)return;
    if(boss.nextAbilityAt===undefined)
      boss.nextAbilityAt=side.time+(def.firstDelay||6);
    /* Congelamento do Articuno: chefe/mini-chefe não usa habilidade
       enquanto os acúmulos duram (adia, não acumula disparos). */
    if(typeof frostActive==="function"&&frostActive(boss,side.time)){
      if(boss.nextAbilityAt<side.time+0.5)boss.nextAbilityAt=side.time+0.5;
      return;
    }
    var guard=0;
    while(side.time>=boss.nextAbilityAt&&!boss.dead&&boss.hp>0&&guard++<4){
      castPvpBossAbility(side,boss,def);
      boss.nextAbilityAt+=def.cooldown*(boss.kind==="boss"?0.85:1);
    }
  });
}
function castPvpBossAbility(side,boss,def){
  var strong=boss.kind==="boss";
  var rng=side.rng||Math.random;
  var units=Object.keys(side.board||{}).map(function(k){return side.board[k];});
  var text="";
  if(def.id==="mrmime"){
    /* Embaralha as posições: permuta as casas ocupadas. */
    if(units.length<2)return;
    var cells=units.map(function(u){return [u.c,u.r];});
    for(var i=cells.length-1;i>0;i--){
      var j=Math.floor(rng()*(i+1)), tmp=cells[i];cells[i]=cells[j];cells[j]=tmp;
    }
    var newBoard={};
    units.forEach(function(u,idx){
      u.c=cells[idx][0];u.r=cells[idx][1];u.pop=Math.max(u.pop||0,0.8);u.bossHitUntil=side.time+1.2;u.bossHitIcon=def.icon;
      newBoard[u.c+","+u.r]=u;
    });
    /* O adaptador troca a referência do tabuleiro do lado. */
    if(side.setBoard)side.setBoard(newBoard);
    else{Object.keys(side.board).forEach(function(k){delete side.board[k];});
      Object.keys(newBoard).forEach(function(k){side.board[k]=newBoard[k];});}
    if(side.clearSelection)side.clearSelection();
    text=def.icon+" Mr. Mime embaralhou seu tabuleiro!";
  }else if(def.id==="mewtwo"){
    var best=null,bestLevel=1;
    (side.deck||[]).forEach(function(idx){
      if(isFurySpecies(idx))return; /* Moltres não tem nível de mana */
      var level=side.cardLevels[idx]||1;
      if(level>bestLevel){bestLevel=level;best=idx;}
    });
    if(best!==null){
      side.cardLevels[best]=bestLevel-1;
      units.forEach(function(u){if(u.species===best){u.bossHitUntil=side.time+1.2;u.bossHitIcon=def.icon;u.pop=Math.max(u.pop||0,0.8);}});
      if(side.onCardLevelsChanged)side.onCardLevelsChanged();
      text=def.icon+" Mewtwo baixou o nível de mana de "+SPECIES[best].names[0]+
        " para o L."+(bestLevel-1)+"!";
    }else{
      var stolen=Math.min(Math.floor(side.getMana()),
        Math.max(40,Math.round(side.getMana()*0.12)));
      side.setMana(side.getMana()-stolen);
      text=def.icon+" Mewtwo drenou "+stolen+" da sua mana!";
    }
  }else if(def.id==="gengar"){
    var awake=units.filter(function(u){return !(u.frozenUntil>side.time)&&!((u.sleepUntil||0)>side.time);});
    var count=Math.min(strong?4:3,awake.length);
    var slept=0, shielded=0;
    for(var f=0;f<count;f++){
      var pickIdx=Math.floor(rng()*awake.length);
      var victim=awake.splice(pickIdx,1)[0];
      if(typeof consumeEngineerShield==="function"&&consumeEngineerShield(victim)){
        shielded++;continue;
      }
      victim.frozenUntil=side.time+(strong?4:3.5); victim.bossHitUntil=side.time+1.2; victim.bossHitIcon=def.icon;
      victim.pop=Math.max(victim.pop||0,0.7);
      slept++;
    }
    if(!slept&&!shielded)return;
    text=def.icon+" Gengar fez "+slept+" Pokémon seu"+(slept!==1?"s":"")+" dormir!"+
      (shielded?" 🛡️ "+shielded+" escudo bloqueou.":"");
  }else if(def.id==="alakazam"){
    side.setSummonLockUntil(side.time+(strong?8:7));
    text=def.icon+" Alakazam bloqueou Invocar/subir cartas por "+
      (strong?8:7)+"s!";
  }else if(def.id==="electrode"){
    var amount=Math.min(Math.floor(side.getMana()),
      Math.max(strong?60:40,Math.round(side.getMana()*(strong?0.14:0.10))));
    side.setMana(side.getMana()-amount);
    text=def.icon+" Electrode roubou "+amount+" da sua mana!";
  }else if(def.id==="chansey"){
    /* Só o chefe fica em campo: a cura vai para ela mesma. */
    if(boss.hp>=boss.maxHp)return;
    var heal=boss.maxHp*(strong?0.055:0.04);
    boss.hp=Math.min(boss.maxHp,boss.hp+heal);
    text=def.icon+" Chansey se curou em "+Math.round(heal)+" de HP!";
  }else if(def.id==="kangaskhan"){
    /* Nenhum monstro além do chefe: os filhotes são absorvidos na
       hora e viram HP, como na chegada do chefe. */
    var qty=strong?5:4;
    /* Mesmo valor por monstro da absorção do nascimento, sobre o
       HP base idêntico dos dois lados. */
    var gain=qty*(boss.baseHp||0)*PVP_BOSS_ABSORB_PER_MONSTER;
    boss.hp+=gain; boss.maxHp+=gain;
    boss.absorbedCount=(boss.absorbedCount||0)+qty;
    boss.absorbedHp=(boss.absorbedHp||0)+gain;
    text=def.icon+" Kangaskhan absorveu "+qty+" Cubone: +"+
      Math.round(gain)+" HP!";
  }
  if(text){boss.abilityFlashUntil=side.time+1.4;boss.abilityCastCount=(boss.abilityCastCount||0)+1;
    if(side.onEvent)side.onEvent(text,boss);}
}
