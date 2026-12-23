/* Chefes do PvP (estilo Rush Royale): um chefe a cada 1 minuto nos
   DOIS tabuleiros, alternando mini-chefe (ímpar, tira 1 coração se
   passar) e chefão (par, tira 2). Sem limite de tempo na partida:
   ela acaba só quando alguém perder os 3 corações — as ondas e os
   chefes escalam sem teto até isso acontecer.

   HP conforme os monstros vivos de cada lado (pedido de 23/12/2026):
   quem tem MAIS monstros vivos no tabuleiro recebe o chefe com MAIS
   HP; quem tem menos, recebe um chefe mais fraco. Nas palavras do
   Jefferson: "se no meu lado tiver menos monstros que no lado do
   oponente, o chefe dele terá mais HP que o meu".
   Fórmula: multiplicador = 1 + 0,06 × (meus vivos − vivos do
   oponente), limitado entre 0,60× e 1,75×. Contam só os monstros
   comuns/rápidos/tanques em campo (chefes não contam, e a fila de
   nascimento não conta). No online, o anfitrião calcula os dois
   multiplicadores com a contagem dos dois lados e anuncia no canal
   da partida, para os dois clientes concordarem no HP de cada chefe.

   Cada chefe tem UMA habilidade única que atrapalha o dono do
   tabuleiro enquanto estiver vivo (periódica ou aura). Efeito de
   aura acaba na hora em que o chefe morre/passa; efeito instantâneo
   (embaralhar, baixar nível) fica até o jogador se recuperar. */

var PVP_BOSS_INTERVAL_S=60;   /* um chefe a cada 1 minuto */
var PVP_BOSS_FIRST_AT_S=60;   /* o primeiro chega com 1:00 de partida */

var PVP_BOSSES=[
  {id:"mrmime", name:"Mr. Mime", dex:122, type:"fairy", icon:"🎭",
   ability:"Pantomima", short:"Embaralha cartas", cooldown:12, firstDelay:6,
   desc:"A cada 12s, embaralha as posições dos seus Pokémon no tabuleiro."},
  {id:"mewtwo", name:"Mewtwo", dex:150, type:"psychic", icon:"🧠",
   ability:"Dreno Psíquico", short:"Baixa nível", cooldown:15, firstDelay:7,
   desc:"A cada 15s, abaixa 1 nível da sua carta mais alta na partida (se todas estiverem no L.1, rouba 10 de mana)."},
  {id:"gengar", name:"Gengar", dex:94, type:"ghost", icon:"💤",
   ability:"Pesadelo", short:"Congela Pokémon", cooldown:14, firstDelay:6,
   desc:"A cada 14s, faz 2 dos seus Pokémon dormirem por 3s (não atacam)."},
  {id:"alakazam", name:"Alakazam", dex:65, type:"psychic", icon:"🚫",
   ability:"Barreira Psíquica", short:"Bloqueia invocar", cooldown:16, firstDelay:7,
   desc:"A cada 16s, bloqueia Invocar e subir cartas por 6s."},
  {id:"electrode", name:"Electrode", dex:101, type:"electric", icon:"🔋",
   ability:"Curto-Circuito", short:"Rouba mana", cooldown:10, firstDelay:5,
   desc:"A cada 10s, rouba 12 da sua mana."},
  {id:"chansey", name:"Chansey", dex:113, type:"normal", icon:"💗",
   ability:"Cura em Massa", short:"Cura monstros", cooldown:8, firstDelay:6,
   desc:"A cada 8s, cura os outros monstros do caminho em 10% da vida deles."},
  {id:"kangaskhan", name:"Kangaskhan", dex:115, type:"normal", icon:"🦘",
   ability:"Filhotes", short:"Invoca lacaios", cooldown:12, firstDelay:6,
   desc:"A cada 12s, solta 3 Cubone lacaios no caminho."},
  {id:"snorlax", name:"Snorlax", dex:143, type:"normal", icon:"😴",
   ability:"Ronco Sísmico", short:"Silencia suporte", aura:"silence",
   desc:"Enquanto estiver vivo, silencia seu suporte e o bônus de alinhamento."},
  {id:"muk", name:"Muk", dex:89, type:"poison", icon:"☠️",
   ability:"Névoa Tóxica", short:"−25% de dano", aura:"weaken",
   desc:"Enquanto estiver vivo, seus Pokémon causam 25% menos dano."},
  {id:"arcanine", name:"Arcanine", dex:59, type:"fire", icon:"💨",
   ability:"Fúria Veloz", short:"Monstros rápidos", aura:"haste",
   desc:"Enquanto estiver vivo, os monstros do caminho andam 35% mais rápido."}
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
   contar chefes (para um chefe não inflar o próximo). */
function countAliveMonsters(enemies){
  var total=0;
  (enemies||[]).forEach(function(e){
    if(e&&!e.dead&&e.hp>0&&e.kind!=="boss"&&e.kind!=="miniboss")total++;
  });
  return total;
}
/* Multiplicador de HP do MEU chefe: mais monstros vivos no meu lado
   que no do oponente => chefe mais forte para mim (e vice-versa). */
function pvpBossHpMul(myAlive,oppAlive){
  var mul=1+0.06*((myAlive||0)-(oppAlive||0));
  mul=Math.max(0.6,Math.min(1.75,mul));
  return Math.round(mul*1000)/1000;
}
/* Especificação do chefe nº n para um lado da partida. O HP base
   acompanha a onda atual (que escala sem teto) e cresce a cada
   chefe, para a partida sempre terminar nos corações. */
function pvpBossSpec(n,seed,arenaN,wave,hpMul){
  var def=pvpBossFor(seed,n), tier=pvpBossTier(n);
  var base=pvpBaseHp(Math.max(1,wave||1),arenaN||1);
  var hp=base*(tier==="boss"?14:7)*(1+(n-1)*0.10)*(hpMul||1);
  return {
    type:def.type,name:def.name,dex:def.dex,kind:tier,
    hp:hp,speed:tier==="boss"?29:35,
    reward:tier==="boss"?100:45,leak:tier==="boss"?2:1,
    size:tier==="boss"?46:38,
    bossId:def.id,bossN:n,hpMul:hpMul||1,
    abilityIcon:def.icon,abilityLabel:def.ability,abilityShort:def.short,
    abilityDesc:def.desc
  };
}
/* Auras ativas num tabuleiro (chefes vivos com habilidade de aura). */
function pvpBossAura(enemies){
  var aura={silenced:false,unitDmgMul:1,enemySpeedMul:1,active:[]};
  (enemies||[]).forEach(function(e){
    if(!e||e.dead||e.hp<=0||!e.bossId)return;
    var def=pvpBossById(e.bossId);
    if(!def||!def.aura)return;
    aura.active.push(def);
    if(def.aura==="silence")aura.silenced=true;
    else if(def.aura==="weaken")aura.unitDmgMul*=0.75;
    else if(def.aura==="haste")aura.enemySpeedMul*=1.35;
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
   {time, wave, arena, enemies, board, cardLevels, deck,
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
      u.c=cells[idx][0];u.r=cells[idx][1];u.pop=Math.max(u.pop||0,0.8);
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
      var level=side.cardLevels[idx]||1;
      if(level>bestLevel){bestLevel=level;best=idx;}
    });
    if(best!==null){
      side.cardLevels[best]=bestLevel-1;
      if(side.onCardLevelsChanged)side.onCardLevelsChanged();
      text=def.icon+" Mewtwo baixou "+SPECIES[best].names[0]+
        " para o L."+(bestLevel-1)+" na partida!";
    }else{
      var stolen=Math.min(10,Math.floor(side.getMana()));
      side.setMana(side.getMana()-stolen);
      text=def.icon+" Mewtwo drenou "+stolen+" da sua mana!";
    }
  }else if(def.id==="gengar"){
    var awake=units.filter(function(u){return !(u.frozenUntil>side.time);});
    var count=Math.min(strong?3:2,awake.length);
    for(var f=0;f<count;f++){
      var pickIdx=Math.floor(rng()*awake.length);
      var victim=awake.splice(pickIdx,1)[0];
      victim.frozenUntil=side.time+(strong?3.5:3);
      victim.pop=Math.max(victim.pop||0,0.7);
    }
    if(!count)return;
    text=def.icon+" Gengar fez "+count+" Pokémon seu"+(count>1?"s":"")+" dormir!";
  }else if(def.id==="alakazam"){
    side.setSummonLockUntil(side.time+(strong?7:6));
    text=def.icon+" Alakazam bloqueou Invocar/subir cartas por "+
      (strong?7:6)+"s!";
  }else if(def.id==="electrode"){
    var amount=Math.min(strong?16:12,Math.floor(side.getMana()));
    side.setMana(side.getMana()-amount);
    text=def.icon+" Electrode roubou "+amount+" da sua mana!";
  }else if(def.id==="chansey"){
    var healed=0;
    side.enemies.forEach(function(e){
      if(e!==boss&&!e.dead&&e.hp>0&&e.hp<e.maxHp){
        e.hp=Math.min(e.maxHp,e.hp+e.maxHp*(strong?0.13:0.10));
        healed++;
      }
    });
    if(!healed)return;
    text=def.icon+" Chansey curou "+healed+" monstro"+(healed>1?"s":"")+" do caminho!";
  }else if(def.id==="kangaskhan"){
    var qty=strong?4:3;
    for(var m=0;m<qty;m++){
      side.spawnMinion({
        type:"ground",name:"Cubone",dex:104,kind:"normal",
        hp:pvpBaseHp(Math.max(1,side.wave||1),side.arena||1)*1.1,
        speed:48,reward:3,leak:1,size:19
      },Math.max(0,(boss.dist||0)-30-m*36));
    }
    text=def.icon+" Kangaskhan soltou "+qty+" Cubone no caminho!";
  }
  if(text&&side.onEvent)side.onEvent(text,boss);
}
