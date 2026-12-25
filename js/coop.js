/* Modo Cooperativo 🤝: dois treinadores defendem juntos o mesmo
   PORTÃO, cada um no seu tabuleiro, em 5 ESTÁGIOS: 15 andares
   com 2 chefes, 20 com 3, 20 com 4, 20 com 5 e 25 com 5 chefes
   (100 andares), e depois o ANDAR INFINITO. A mana das
   eliminações é DIVIDIDA entre a dupla. Marcos a cada 3 andares
   pagam baú uma vez e o Andar 6 (e cada múltiplo de 6) paga BAÚ
   LENDÁRIO na primeira conclusão. É o modo de FARMAR
   OURO: a recompensa principal é ouro na escala atual, crescendo
   por andar, com bônus na primeira conclusão e valor menor (mas
   farmável) ao repetir. NÃO dá troféu nem sobe arena — o foco de
   progressão continua sendo o PvP Ranqueado.
   - Corações COMPARTILHADOS: 6 para a dupla. Monstro que passa em
     qualquer tabuleiro tira do mesmo coração (chefão tira 2).
   - Ondas do andar nascem iguais dos dois lados (seed da partida);
     a próxima onda só começa quando os DOIS limparam a atual.
     Chefe final na última onda, mini-chefe no meio do andar.
   - Online pelo mesmo Realtime do PvP (presence + broadcast, sem
     tabela nova): procura parceiro no mesmo andar e, se ninguém
     aparecer, amplia para um andar acima ou abaixo (a partida roda
     no menor dos dois andares). Sem parceiro em ~18s, entra um BOT
     ALIADO com deck/níveis adequados ao andar — o modo sempre
     funciona. Se o parceiro online cair no meio, um bot aliado
     assume o tabuleiro dele para a dupla não perder a partida.
   - Completar um andar libera o próximo e o estágio seguinte;
     completar o Andar 100 libera o Andar Infinito. Progresso
     salvo na conta (save antigo mantém andares/baús equivalentes).
   - Modificador do mês: um bônus simples rotativo (mana inicial
     ou dano de um tipo) mostrado no topo da tela do modo. */

var COOP_SEARCH_MS=18000;      /* procurando parceiro antes do bot aliado */
var COOP_MATCH_PHASE1_MS=8000; /* fase 1: mesmo andar; depois ±1 andar */
var COOP_SHARED_HEARTS=6;      /* corações da dupla (3 + 3) */

var COOP_FLOOR_NAMES=["Portão de Pedra","Salão das Brumas","Escadaria Verde",
  "Câmara do Lago","Corredor de Brasas","Torre dos Ventos","Galeria de Cristal",
  "Salão do Trovão","Cripta Sombria","Mirante do Céu"];

/* Progresso do cooperativo na conta (save antigo: Andar 1).
   chapterChests: capítulos cujo baú já foi entregue/resgatado —
   baú de capítulo é uma vez por capítulo, nunca farma repetindo. */
function ensureCoop(){
  if(!META.coop||typeof META.coop!=="object")
    META.coop={unlocked:1,cleared:{},wins:0,plays:0,chapterChests:{},infiniteBest:0,infinitePlays:0};
  META.coop.unlocked=Math.max(1,META.coop.unlocked|0||1);
  if(!META.coop.cleared||typeof META.coop.cleared!=="object")
    META.coop.cleared={};
  if(!META.coop.chapterChests||typeof META.coop.chapterChests!=="object")
    META.coop.chapterChests={};
  META.coop.wins=Math.max(0,META.coop.wins|0);
  META.coop.plays=Math.max(0,META.coop.plays|0);
  META.coop.infiniteBest=Math.max(0,META.coop.infiniteBest|0);
  META.coop.infinitePlays=Math.max(0,META.coop.infinitePlays|0);
  /* Migração: capítulos sem teto viram os 100 andares dos estágios;
     quem já tinha passado do 100 mantém o Andar Infinito liberado. */
  if(META.coop.unlocked>COOP_TOTAL_FLOORS||META.coop.cleared[COOP_TOTAL_FLOORS])
    META.coop.infiniteUnlocked=true;
  META.coop.unlocked=Math.min(COOP_TOTAL_FLOORS,META.coop.unlocked);
  return META.coop;
}
function coopFloorCleared(f){return !!ensureCoop().cleared[f];}

/* ===== Estágios: 15/2 → 20/3 → 20/4 → 20/5 → 25/5 ===== */
var COOP_STAGES=[
  {stage:1,floors:15,bosses:2,name:"Bosque Inicial",icon:"🌲",
   desc:"15 andares · 2 chefes por andar",cls:"coop-theme-1",goldFrom:1500,goldTo:6000},
  {stage:2,floors:20,bosses:3,name:"Lago Cristal",icon:"💧",
   desc:"20 andares · 3 chefes por andar",cls:"coop-theme-2",goldFrom:6500,goldTo:14000},
  {stage:3,floors:20,bosses:4,name:"Montanha de Cinzas",icon:"🌋",
   desc:"20 andares · 4 chefes por andar",cls:"coop-theme-3",goldFrom:15000,goldTo:26000},
  {stage:4,floors:20,bosses:5,name:"Gruta Elétrica",icon:"⚡",
   desc:"20 andares · 5 chefes por andar",cls:"coop-theme-4",goldFrom:27000,goldTo:42000},
  {stage:5,floors:25,bosses:5,name:"Torre Psíquica",icon:"🔮",
   desc:"25 andares · 5 chefes por andar",cls:"coop-theme-5",goldFrom:44000,goldTo:70000}
];
var COOP_TOTAL_FLOORS=100;
var COOP_INFINITE_FLOOR=101; /* identificador interno do Andar Infinito */
(function(){var start=1;COOP_STAGES.forEach(function(s){
  s.firstFloor=start;s.lastFloor=start+s.floors-1;start=s.lastFloor+1;});})();
function coopIsInfinite(floor){return (floor|0)===COOP_INFINITE_FLOOR;}
function coopInfiniteUnlocked(){
  var c=ensureCoop();return !!c.infiniteUnlocked||!!c.cleared[COOP_TOTAL_FLOORS];
}
function coopStageOfFloor(floor){
  var f=Math.max(1,Math.min(COOP_TOTAL_FLOORS,floor|0||1));
  for(var i=0;i<COOP_STAGES.length;i++)
    if(f<=COOP_STAGES[i].lastFloor)return COOP_STAGES[i];
  return COOP_STAGES[COOP_STAGES.length-1];
}
function coopStageDef(stage){
  var s=COOP_STAGES[Math.max(1,Math.min(COOP_STAGES.length,stage|0||1))-1];
  var floors=[];for(var f=s.firstFloor;f<=s.lastFloor;f++)floors.push(f);
  return {stage:s.stage,floors:floors,firstFloor:s.firstFloor,
    lastFloor:s.lastFloor,bosses:s.bosses,name:s.name,icon:s.icon,
    desc:s.desc,cls:s.cls};
}
function coopStageComplete(stage){
  return coopStageDef(stage).floors.every(coopFloorCleared);
}
function coopStageUnlocked(stage){
  var s=coopStageDef(stage);
  return s.stage===1||ensureCoop().unlocked>=s.firstFloor;
}
/* Compatibilidade com o save/telas antigas: "capítulo" virou marco
   de 3 andares (chave do baú = andar/3, igual ao save da 1.30). */
function coopChapterOfFloor(floor){
  return Math.ceil(Math.max(1,Math.min(COOP_TOTAL_FLOORS,floor|0||1))/3);
}
function coopMilestoneChestDef(floor){
  var f=Math.max(3,floor|0);
  if(f%6===0)return {kind:"legendary",icon:"👑",name:"Baú Lendário",
    desc:"Uma carta lendária aleatória entre as liberadas na sua arena (1 cópia; nova entra no Nv. 7)."};
  if(f>=15)return {kind:"mestre",icon:"🎁",name:"Baú Mestre",
    desc:"Cartas, equipamento provável e moedas."};
  return {kind:"grande",icon:"🧰",name:"Grande Baú",
    desc:"Cartas, chance de equipamento e moedas."};
}
function coopChapterChestDef(chapter){return coopMilestoneChestDef(chapter*3);}
function coopMilestoneChestPending(floor){
  var f=floor|0;
  return f>=3&&f<=COOP_TOTAL_FLOORS&&f%3===0&&coopFloorCleared(f)&&
    !ensureCoop().chapterChests[f/3];
}
function coopChapterChestPending(chapter){
  return coopMilestoneChestPending(chapter*3);
}
function coopPendingMilestoneChests(){
  var out=[];
  for(var f=3;f<=COOP_TOTAL_FLOORS;f+=3)
    if(coopMilestoneChestPending(f))out.push(f);
  return out;
}
function coopPendingChapterChests(){
  return coopPendingMilestoneChests().map(function(f){return f/3;});
}
/* Entrega o baú do marco uma única vez (Andar 6/12/18... = lendário). */
function claimCoopMilestoneChest(floor){
  var f=floor|0;
  if(!coopMilestoneChestPending(f))return "";
  ensureCoop().chapterChests[f/3]=true;
  var chest=coopMilestoneChestDef(f), text;
  if(chest.kind==="legendary"){
    var arenaN=Math.max(2,currentArena().n);
    text=grantReward({kind:"legendaryChest",arenaN:arenaN,qty:1});
  }else{
    text=grantReward({kind:"chest",chestId:chest.kind,name:chest.name});
  }
  if(window.SaveManager)SaveManager.persistLocal();
  if(window.renderHome)renderHome();
  return text;
}
function claimCoopChapterChest(chapter){
  return claimCoopMilestoneChest(chapter*3);
}
/* Mana dividida: a recompensa da eliminação é repartida entre a
   dupla sem duplicar — quem matou fica com a metade arredondada
   para cima e o parceiro com a outra metade (3 → 2 + 1). */
function coopSplitMana(reward){
  var total=Math.max(0,Math.round(reward||0));
  var killer=Math.ceil(total/2);
  return {killer:killer,partner:total-killer,total:total};
}

/* ===== Modificador do mês (rotativo, simples) ===== */
var COOP_MODIFIERS=[
  {key:"mana",icon:"🧪",title:"Fonte de Mana",
   desc:"+30 de mana inicial para a dupla em todos os andares.",startMana:30},
  {key:"fire",icon:"🔥",title:"Chamas Fortes",
   desc:"Ataques de Fogo causam +20% de dano no Cooperativo.",type:"fire"},
  {key:"water",icon:"💧",title:"Maré Alta",
   desc:"Ataques de Água causam +20% de dano no Cooperativo.",type:"water"},
  {key:"plant",icon:"🌿",title:"Floresta Viva",
   desc:"Ataques de Planta causam +20% de dano no Cooperativo.",type:"plant"},
  {key:"electric",icon:"⚡",title:"Tempestade Elétrica",
   desc:"Ataques Elétricos causam +20% de dano no Cooperativo.",type:"electric"},
  {key:"ice",icon:"❄️",title:"Frente Fria",
   desc:"Ataques de Gelo causam +20% de dano no Cooperativo.",type:"ice"},
  {key:"ghost",icon:"👻",title:"Névoa Espectral",
   desc:"Ataques Fantasma causam +20% de dano no Cooperativo.",type:"ghost"},
  {key:"steel",icon:"⚙️",title:"Forja Acesa",
   desc:"Ataques de Aço causam +20% de dano no Cooperativo.",type:"steel"}
];
function coopMonthlyModifier(date){
  var d=date||new Date();
  var idx=(d.getFullYear()*12+d.getMonth())%COOP_MODIFIERS.length;
  var mod=COOP_MODIFIERS[idx];
  var monthName=d.toLocaleDateString("pt-BR",{month:"long"});
  return {key:mod.key,icon:mod.icon,title:mod.title,desc:mod.desc,
    type:mod.type||null,startMana:mod.startMana||0,
    monthLabel:monthName.charAt(0).toUpperCase()+monthName.slice(1)};
}

/* Ouro de repetir (farm): sobe dentro de cada estágio, do valor
   inicial ao final do estágio. Primeira conclusão paga o dobro. */
function coopGoldRepeat(floor){
  if(coopIsInfinite(floor))return 0;
  var f=Math.max(1,Math.min(COOP_TOTAL_FLOORS,floor|0));
  var s=coopStageOfFloor(f);
  var frac=s.floors>1?(f-s.firstFloor)/(s.floors-1):0;
  return Math.round((s.goldFrom+(s.goldTo-s.goldFrom)*frac)/50)*50;
}
function coopHpMul(floor){
  var f=Math.max(1,Math.min(COOP_TOTAL_FLOORS,floor|0));
  return (1+0.25*(f-1))*Math.pow(1.045,f-1);
}
function coopFloorDef(floor){
  if(coopIsInfinite(floor)){
    var lastBoss=COOP_BOSSES[COOP_BOSSES.length-1];
    return {floor:COOP_INFINITE_FLOOR,infinite:true,stage:6,
      stageDef:{stage:6,name:"Andar Infinito",icon:"♾️",bosses:0,
        firstFloor:COOP_INFINITE_FLOOR,lastFloor:COOP_INFINITE_FLOOR,cls:"coop-theme-6"},
      chapter:0,isChapterEnd:false,isMilestone:false,
      name:"Andar Infinito",waves:Infinity,bossCount:0,bosses:[],
      miniWave:5,bossName:lastBoss.name,bossDex:lastBoss.dex,
      bossType:lastBoss.type,hpMul:coopHpMul(COOP_TOTAL_FLOORS),
      goldRepeat:0,goldFirst:0,goldPerWave:900,
      powerLevel:COLLECTION_MAX,
      recommendedDps:Math.round(900*coopHpMul(COOP_TOTAL_FLOORS))};
  }
  var f=Math.max(1,Math.min(COOP_TOTAL_FLOORS,floor|0));
  var stage=coopStageOfFloor(f);
  var waves=7+stage.bosses;
  /* Chefes distribuídos nas ondas: os anteriores são mini-chefes
     (⭐, tiram 1 coração do portão) e o último é o chefão final
     (👑, tira 2), sempre na última onda. */
  var bosses=[];
  for(var i=1;i<=stage.bosses;i++){
    var wave=i===stage.bosses?waves:Math.max(2,Math.round(i*waves/stage.bosses));
    if(bosses.length&&wave<=bosses[bosses.length-1].wave)
      wave=bosses[bosses.length-1].wave+1;
    var b=COOP_BOSSES[(f-1+i*3)%COOP_BOSSES.length];
    var cycle=Math.floor((f-1+i*3)/COOP_BOSSES.length);
    bosses.push({wave:wave,kind:i===stage.bosses?"boss":"miniboss",
      name:b.name+(cycle>0?" +"+cycle:""),dex:b.dex,type:b.type});
  }
  var finalBoss=bosses[bosses.length-1];
  var nameCycle=Math.floor((f-1)/COOP_FLOOR_NAMES.length);
  return {
    floor:f,infinite:false,stage:stage.stage,stageDef:coopStageDef(stage.stage),
    localFloor:f-stage.firstFloor+1,
    chapter:coopChapterOfFloor(f),
    isChapterEnd:f%3===0,isMilestone:f%3===0,
    milestoneChest:f%3===0?coopMilestoneChestDef(f):null,
    name:COOP_FLOOR_NAMES[(f-1)%COOP_FLOOR_NAMES.length]+
      (nameCycle>0?" "+(nameCycle+1):""),
    waves:waves,bossCount:stage.bosses,bosses:bosses,
    miniWave:bosses[0].wave,
    bossName:finalBoss.name,bossDex:finalBoss.dex,bossType:finalBoss.type,
    hpMul:coopHpMul(f),
    goldRepeat:coopGoldRepeat(f),goldFirst:coopGoldRepeat(f)*2,
    powerLevel:Math.min(COLLECTION_MAX,Math.round(2+f*0.14)),
    recommendedDps:Math.round(900*coopHpMul(f))
  };
}
function coopTypes(floor){
  var f=coopIsInfinite(floor)?COOP_TOTAL_FLOORS:floor;
  return coopEnemyTypes(Math.min(11,f+2));
}
/* Onda com seed: idêntica nos dois tabuleiros. No Andar Infinito
   as ondas escalam sem fim, com mini-chefe a cada 5 ondas e
   chefão a cada 10. */
function coopWaveSpecs(floor,wave,seed){
  var def=coopFloorDef(floor);
  var rng=mulberry32((seed^Math.imul(floor,2246822519)^
    Math.imul(wave,2654435761))>>>0);
  var types=coopTypes(floor);
  var hpMul=def.infinite
    ?def.hpMul*Math.pow(1.07,Math.max(0,wave-1)):def.hpMul;
  var baseHp=(416+312*Math.min(wave,14))*hpMul;
  var count=Math.min(26,7+Math.min(wave,14)+
    Math.floor(Math.min(floor,COOP_TOTAL_FLOORS)/8));
  var specs=[];
  var speedMul=1+Math.min(0.6,(Math.min(floor,COOP_TOTAL_FLOORS)-1)*0.01+
    (def.infinite?Math.min(0.3,wave*0.01):0));
  var make=function(type,mon,kind,hp){
    var speed=(42+rng()*7)*speedMul, reward=3, leak=1, size=21;
    if(kind==="fast"){hp*=0.6;speed*=1.5;size=18;}
    if(kind==="tank"){hp*=3.1;speed*=0.62;reward=7;size=28;}
    if(kind==="miniboss"){speed=35*speedMul;reward=45;size=38;}
    if(kind==="boss"){speed=29*speedMul;reward=80;leak=2;size=46;}
    return {type:type,name:mon.name,dex:mon.dex,kind:kind,
      hp:hp*(0.9+rng()*0.2),speed:speed,reward:reward,leak:leak,size:size};
  };
  for(var i=0;i<count;i++){
    var roll=rng(), kind="normal";
    var fastChance=wave>=3?Math.min(0.32,0.14+wave*0.01):0;
    var tankChance=wave>=4?Math.min(0.28,0.08+wave*0.008):0;
    if(roll<fastChance)kind="fast";
    else if(roll>1-tankChance)kind="tank";
    var type=types[Math.floor(rng()*types.length)];
    var pool=ENEMIES[type];
    specs.push(make(type,pool[Math.floor(rng()*pool.length)],kind,baseHp));
  }
  if(def.infinite){
    if(wave%10===0||wave%5===0){
      var ib=COOP_BOSSES[(wave/5-1)%COOP_BOSSES.length];
      var ikind=wave%10===0?"boss":"miniboss";
      specs.push(make(ib.type,{name:ib.name,dex:ib.dex},ikind,
        baseHp*(ikind==="boss"?20:8)));
    }
  }else{
    def.bosses.forEach(function(b){
      if(b.wave!==wave)return;
      var spec=make(b.type,{name:b.name,dex:b.dex},b.kind,
        baseHp*(b.kind==="boss"?20:8));
      if(b.kind==="boss")specs.push(spec);
      else specs.splice(Math.floor(specs.length/2),0,spec);
    });
  }
  return specs;
}
/* Bot aliado adequado ao andar: reaproveita o perfil de bot do
   PvP numa arena equivalente ao andar (deck/níveis/herói sobem
   junto), só trocando o rótulo para aliado. */
function coopBotProfile(floor){
  var arenaN=Math.min(10,Math.max(1,coopIsInfinite(floor)?10:coopStageOfFloor(floor).stage*2));
  var profile=botProfileFor(arenaByNumber(arenaN).trophies);
  profile.arena=arenaN;
  /* O aliado acompanha o andar, mas NÃO carrega a dupla sozinho:
     os níveis dele são limitados pela força do deck do jogador
     (média do deck + 2). Andar muito acima do deck continua
     sendo derrota — farmar alto exige deck forte. */
  var avg=META.deck.length
    ?META.deck.reduce(function(sum,idx){
        return sum+(META.cards[idx]?META.cards[idx].level:1);},0)/META.deck.length
    :1;
  var cap=Math.max(2,Math.round(avg)+2);
  profile.deck.forEach(function(idx){
    profile.levels[idx]=Math.min(profile.levels[idx]||1,cap);
    if(profile.talents&&profile.talents[idx]){
      TALENT_ROWS.forEach(function(r){
        if(cap<r.reqLevel)delete profile.talents[idx][r.row];
      });
    }
  });
  profile.heroLevel=Math.min(profile.heroLevel||1,cap+2);
  profile.name=profile.name.replace(" (Bot)","")+" (Bot aliado)";
  profile.floor=floor;
  return profile;
}
/* Pareamento justo por andar, respeitando a fase dos DOIS lados:
   mesmo andar sempre pode; um andar de diferença só quando os
   dois já ampliaram a busca; dois ou mais, nunca. */
function coopMatchCompatible(myFloor,myPhase,oppFloor,oppPhase){
  if(coopIsInfinite(myFloor)||coopIsInfinite(oppFloor))
    return coopIsInfinite(myFloor)&&coopIsInfinite(oppFloor);
  var diff=Math.abs((myFloor||1)-(oppFloor||1));
  if(diff===0)return true;
  if(diff>1)return false;
  return (myPhase||1)>=2&&(oppPhase||1)>=2;
}

function coopFloorLabel(floor){
  return coopIsInfinite(floor)?"♾️ Andar Infinito":"Andar "+floor;
}
var COOP={
  state:"idle", /* idle|searching|matched|countdown|playing|finished */
  floor:1, matchFloor:1, partner:null, isBot:false, bot:null,
  seed:0, matchId:null, isHost:false,
  lobbyChannel:null, matchChannel:null,
  searchDeadline:0, searchStartedAt:0, searchPhase:1,
  searchTimer:null, heartbeatTimer:null,
  lastPartnerSeen:0, oppState:null, resultApplied:false,
  oppDeckSig:"", oppPanelSig:"", mirrorFx:null,
  wave:0, waveActive:false, nextWaveTimer:3, wavesSurvived:0,
  myHeals:0, partnerHeals:0, partnerLeaked:0, tookOver:false,
  manaSeq:0, seenMana:{}, sharedManaFromPartner:0, sharedManaToPartner:0,

  profile:function(){
    var displayName=(window.Account&&Account.user)?Account.displayName():"Treinador";
    var levels={}, talents={};
    META.deck.forEach(function(idx){
      levels[idx]=META.cards[idx].level;
      talents[idx]=META.cards[idx].talents||{};
    });
    var heroDisp=heroDisplay(heroById(META.heroId));
    var equip=heroEquipmentBonuses(META.heroId);
    return {
      userId:window.Account&&Account.user?Account.user.id:"local",
      name:displayName,
      trophies:pvpTrophies(), arena:currentArena().n,
      floor:this.floor, phase:this.searchPhase||1,
      deck:META.deck.slice(), levels:levels, talents:talents,
      deckDisp:META.deck.map(function(idx){
        var disp=speciesDisplay(idx);
        return {idx:idx,dex:disp.dex,rarity:SPECIES[idx].rarity,
          name:disp.name,cat:SPECIES[idx].cat,target:SPECIES[idx].target,
          talentRows:speciesHasTalents(idx)?talentUnlockedCount(META.cards[idx]):null};
      }),
      heroId:META.heroId, heroDex:heroDisp.dex,
      heroRarity:heroById(META.heroId).rarity,
      heroLevel:META.heroes[META.heroId].level,
      equip:{abilityDmg:equip.abilityDmg,cd:equip.cd,crit:equip.crit,
        teamDmg:equip.teamDmg,teamRate:equip.teamRate,
        startMana:equip.startMana}
    };
  },

  /* ----- busca de parceiro ----- */
  startSearch:function(floor){
    if(META.deck.length<5){
      toast("🎴 Deck incompleto: monte 5 na Coleção");
      showTab("collection"); return;
    }
    ensureCoop();
    this.floor=coopIsInfinite(floor)&&coopInfiniteUnlocked()
      ?COOP_INFINITE_FLOOR
      :Math.max(1,Math.min(ensureCoop().unlocked,floor|0||1));
    this.matchFloor=this.floor;
    if(window.PhaseModal)PhaseModal.close();
    this.cleanup();
    this.state="searching"; this.isBot=false; this.partner=null;
    this.resultApplied=false; this.oppState=null; this.tookOver=false;
    this.searchStartedAt=Date.now();
    this.searchDeadline=this.searchStartedAt+COOP_SEARCH_MS;
    this.searchPhase=1;
    this.showSearch("Procurando parceiro no "+coopFloorLabel(this.floor)+"…");
    var self=this;
    this.searchTimer=setInterval(function(){
      if(self.state!=="searching")return;
      var now=Date.now();
      var left=Math.max(0,Math.ceil((self.searchDeadline-now)/1000));
      var phase=(now-self.searchStartedAt>=COOP_MATCH_PHASE1_MS)?2:1;
      if(phase!==self.searchPhase){
        self.searchPhase=phase;
        if(self.lobbyChannel){
          try{self.lobbyChannel.track({profile:self.profile(),
            looking:true,phase:phase,ts:now});}catch(e){}
        }
      }
      self.showSearch(phase===1||coopIsInfinite(self.floor)
        ?"Procurando parceiro no "+coopFloorLabel(self.floor)+"…"
        :"Ampliando a busca… (um andar acima ou abaixo)");
      if(left<=0){
        self.startBotMatch("Ninguém online agora — bot aliado entra com você!");
        return;
      }
      self.onLobbySync();
    },250);
    var client=window.Account&&Account.client;
    if(!client||!Account.user){
      setTimeout(function(){
        if(self.state==="searching")
          self.startBotMatch("Sem conexão com o servidor de partidas — bot aliado entra com você!");
      },1200);
      return;
    }
    try{
      var me=this.profile();
      var ch=client.channel("coop-lobby-v1",{config:{presence:{key:me.userId}}});
      this.lobbyChannel=ch;
      ch.on("presence",{event:"sync"},function(){self.onLobbySync();});
      ch.on("broadcast",{event:"invite"},function(msg){
        self.onInvite(msg&&msg.payload);
      });
      ch.subscribe(function(status){
        if(status==="SUBSCRIBED"){
          ch.track({profile:self.profile(),looking:true,
            phase:self.searchPhase||1,ts:Date.now()});
          self.onLobbySync();
        }else if(status==="CHANNEL_ERROR"||status==="TIMED_OUT"){
          if(self.state==="searching")
            self.startBotMatch("Servidor de partidas indisponível — bot aliado entra com você!");
        }
      });
    }catch(e){
      setTimeout(function(){
        if(self.state==="searching")
          self.startBotMatch("Servidor de partidas indisponível — bot aliado entra com você!");
      },1200);
    }
  },
  lobbyCandidates:function(){
    if(!this.lobbyChannel)return [];
    var me=this.profile(), out=[];
    var state=this.lobbyChannel.presenceState()||{};
    Object.keys(state).forEach(function(key){
      (state[key]||[]).forEach(function(entry){
        var p=entry&&entry.profile;
        if(!p||!entry.looking||!p.userId||p.userId===me.userId)return;
        var oppPhase=entry.phase||p.phase||1;
        if(!coopMatchCompatible(me.floor,me.phase,p.floor,oppPhase))return;
        var cand={}; for(var k in p)cand[k]=p[k];
        cand.phase=oppPhase;
        out.push(cand);
      });
    });
    /* Mesmo andar primeiro; dentro da faixa, troféus mais perto. */
    out.sort(function(a,b){
      var da=Math.abs((a.floor||1)-me.floor), db=Math.abs((b.floor||1)-me.floor);
      if(da!==db)return da-db;
      return Math.abs((a.trophies||0)-me.trophies)-
        Math.abs((b.trophies||0)-me.trophies);
    });
    return out;
  },
  onLobbySync:function(){
    if(this.state!=="searching"||!this.lobbyChannel)return;
    var me=this.profile();
    var candidates=this.lobbyCandidates();
    if(!candidates.length)return;
    /* Determinístico: só convida quem tem o menor userId do par. */
    var target=null;
    for(var i=0;i<candidates.length;i++){
      if(String(me.userId)<String(candidates[i].userId)){target=candidates[i];break;}
    }
    if(!target)return;
    this.isHost=true;
    this.matchFloor=coopIsInfinite(me.floor)?COOP_INFINITE_FLOOR:Math.min(me.floor,target.floor||me.floor);
    this.partner=target;
    this.matchId="c"+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
    this.seed=(Math.random()*4294967295)>>>0;
    this.state="matched";
    this.showSearch("Parceiro encontrado: "+target.name+
      " · "+coopFloorLabel(this.matchFloor)+" — conectando…");
    this.lobbyChannel.send({type:"broadcast",event:"invite",payload:{
      to:target.userId,matchId:this.matchId,seed:this.seed,host:me,
      matchFloor:this.matchFloor
    }});
    this.joinMatchChannel();
    var self=this, matchId=this.matchId;
    setTimeout(function(){
      if(self.state==="matched"&&self.matchId===matchId){
        self.state="searching"; self.partner=null; self.matchId=null;
        self.leaveMatchChannel();
        self.onLobbySync();
      }
    },6000);
  },
  onInvite:function(payload){
    if(this.state!=="searching"||!payload)return;
    var me=this.profile();
    if(payload.to!==me.userId||!payload.host)return;
    if(!coopMatchCompatible(me.floor,me.phase,
        payload.host.floor,payload.host.phase||1))return;
    this.isHost=false;
    this.matchFloor=coopIsInfinite(me.floor)?COOP_INFINITE_FLOOR:Math.min(me.floor,payload.host.floor||me.floor);
    this.partner=payload.host;
    this.matchId=payload.matchId;
    this.seed=payload.seed>>>0;
    this.state="matched";
    this.showSearch("Parceiro encontrado: "+payload.host.name+
      " · "+coopFloorLabel(this.matchFloor)+" — conectando…");
    this.joinMatchChannel();
  },
  joinMatchChannel:function(){
    var client=Account.client, me=this.profile(), self=this;
    this.leaveLobby();
    var ch=client.channel("coop-match-"+this.matchId,
      {config:{presence:{key:me.userId}}});
    this.matchChannel=ch;
    ch.on("broadcast",{event:"ready"},function(msg){
      if(!self.isHost||self.state!=="matched")return;
      var guest=msg&&msg.payload&&msg.payload.profile;
      if(guest)self.partner=guest;
      var startAt=Date.now()+3000;
      ch.send({type:"broadcast",event:"start",payload:{
        seed:self.seed,startAt:startAt,host:self.profile(),
        matchFloor:self.matchFloor
      }});
      self.beginCountdown(startAt);
    });
    ch.on("broadcast",{event:"start"},function(msg){
      if(self.isHost||self.state!=="matched")return;
      var p=msg&&msg.payload; if(!p)return;
      self.seed=p.seed>>>0;
      if(p.host)self.partner=p.host;
      if(p.matchFloor)self.matchFloor=p.matchFloor;
      self.beginCountdown(p.startAt||Date.now()+3000);
    });
    ch.on("broadcast",{event:"state"},function(msg){
      self.oppState=msg&&msg.payload;
      self.lastPartnerSeen=Date.now();
      if(self.oppState){
        self.partnerLeaked=self.oppState.leaked||0;
        self.partnerHeals=self.oppState.heals||0;
      }
      self.updatePanel();
    });
    ch.on("broadcast",{event:"wave"},function(msg){
      var p=msg&&msg.payload; if(!p)return;
      self.lastPartnerSeen=Date.now();
      if(self.state==="playing"&&G&&!G.over&&!self.isHost&&!self.isBot)
        self.startWave(p.n);
    });
    ch.on("broadcast",{event:"mana"},function(msg){
      self.onPartnerMana(msg&&msg.payload);
    });
    ch.on("broadcast",{event:"victory"},function(){
      if(self.state==="playing")self.finish(true,"partner-victory",true);
    });
    ch.on("broadcast",{event:"defeat"},function(msg){
      if(self.state==="playing")
        self.finish(false,(msg&&msg.payload&&msg.payload.reason)||"hearts",true);
    });
    ch.subscribe(function(status){
      if(status!=="SUBSCRIBED")return;
      ch.track({profile:me});
      if(!self.isHost)
        ch.send({type:"broadcast",event:"ready",payload:{profile:me}});
    });
  },
  beginCountdown:function(startAt){
    if(this.state==="countdown"||this.state==="playing")return;
    this.state="countdown";
    clearInterval(this.searchTimer); this.searchTimer=null;
    var partner=this.partner, self=this;
    var tick=function(){
      var left=Math.max(0,Math.ceil((startAt-Date.now())/1000));
      self.showSearch("🤝 "+partner.name+" · "+coopFloorLabel(self.matchFloor)+
        (left>0?" — a defesa começa em "+left+"s…":" — valendo!"));
      if(left<=0){clearInterval(iv);self.startMatch();}
    };
    var iv=setInterval(tick,200); tick();
  },
  startBotMatch:function(note){
    if(this.state==="playing"||this.state==="countdown")return;
    clearInterval(this.searchTimer); this.searchTimer=null;
    this.leaveLobby();
    this.isBot=true; this.isHost=true;
    this.matchFloor=this.floor;
    this.partner=coopBotProfile(this.matchFloor);
    this.seed=(Math.random()*4294967295)>>>0;
    this.state="countdown";
    this.showSearch((note?note+" ":"")+"🤝 "+this.partner.name+
      " · "+coopFloorLabel(this.matchFloor));
    var self=this;
    setTimeout(function(){if(self.state==="countdown")self.startMatch();},1400);
  },
  cancelSearch:function(){
    if(this.state==="playing")return;
    this.cleanup();
    this.hideSearch();
    toast("Busca de parceiro cancelada.");
  },

  /* ----- partida ----- */
  startMatch:function(){
    this.hideSearch();
    this.state="playing";
    this.resultApplied=false;
    this.oppState={hearts:COOP_SHARED_HEARTS,kills:0,damage:0,
      leaked:0,heals:0,clearedWave:0};
    this.lastPartnerSeen=Date.now();
    this.wave=0; this.waveActive=false; this.nextWaveTimer=3;
    this.wavesSurvived=0; this.myHeals=0;
    this.partnerHeals=0; this.partnerLeaked=0;
    this.manaSeq=0; this.seenMana={};
    this.sharedManaFromPartner=0; this.sharedManaToPartner=0;
    this.lastDisplayHearts=COOP_SHARED_HEARTS;
    this.lastMyLeaked=0; this.lastPartnerLeakedSync=0;
    var def=coopFloorDef(this.matchFloor);
    startBattle((this.matchFloor-1)%PHASES.length,"coop");
    if(!G||G.mode!=="coop"){this.state="idle";return;}
    /* Corações compartilhados da dupla. */
    G.lives=COOP_SHARED_HEARTS; G.maxLives=COOP_SHARED_HEARTS;
    /* Modificador do mês: mana inicial extra para a dupla. */
    var modifier=coopMonthlyModifier();
    if(modifier.startMana)G.mana+=modifier.startMana;
    G.coopModifier=modifier;
    G.wavesTotal=def.waves;
    G.coop={floor:this.matchFloor,partner:this.partner,isBot:this.isBot};
    this.showPanel();
    layoutBattleArena();
    G.hero.x=HERO_X; G.hero.y=HERO_Y;
    if(this.isBot)this.makeBot(this.partner);
    this.updatePanel(); updateHUD();
    toast("🤝 "+(def.infinite?"♾️ Andar Infinito"
        :"Estágio "+def.stage+" · Andar "+this.matchFloor)+
      " · 🚪 defendam o portão compartilhado · ✨ mana dividida");
    var self=this;
    clearInterval(this.heartbeatTimer);
    this.heartbeatTimer=setInterval(function(){
      if(self.state!=="playing")return;
      self.broadcastState();
      /* Parceiro online sumiu: bot aliado assume o tabuleiro dele. */
      if(!self.isBot&&Date.now()-self.lastPartnerSeen>12000)
        self.botTakeover();
    },800);
    this.broadcastState();
  },
  makeBot:function(profile){
    var self=this;
    this.bot=new BotSim(profile,this.seed,{
      onLeak:function(e){
        if(self.state!=="playing"||!G||G.over)return;
        self.partnerLeaked+=e.leak;
        self.syncSharedHearts();
        updateHUD(); self.updatePanel();
      },
      onKillReward:function(reward){
        /* Bot matou: metade (arredondada p/ baixo) vem para o
           jogador, o bot fica com o resto — total sem duplicar. */
        var split=coopSplitMana(reward);
        if(self.state==="playing"&&G&&!G.over&&split.partner>0){
          gainMana(split.partner);
          self.sharedManaFromPartner+=split.partner;
          addFloat(360,BY+120,"🤝 +✨"+split.partner+" do parceiro","#7bf0a8",14);
          updateHUD();
        }
        return split.killer;
      },
      onDefeat:function(){
        if(self.state==="playing"&&G&&!G.over&&self.sharedHearts()<=0)
          self.finish(false,"hearts");
      }
    });
    this.bot.arena=profile.arena||10;
    this.bot.guardianMode="coop"; /* guardião do bot luta ao lado dele */
    this.bot.hearts=this.sharedHearts();
    this.lastPartnerLeakedSync=this.bot.leaked||0;
    this.lastDisplayHearts=this.sharedHearts();
  },
  botTakeover:function(){
    if(this.isBot||this.state!=="playing"||!G||G.over)return;
    this.isBot=true; this.isHost=true; this.tookOver=true;
    var profile=this.partner||coopBotProfile(this.matchFloor);
    if(!profile.talents)profile.talents={};
    if(!profile.equip)profile.equip={abilityDmg:0,cd:0,crit:0,
      teamDmg:0,teamRate:0,startMana:0};
    profile.arena=coopIsInfinite(this.matchFloor)?10:coopStageOfFloor(this.matchFloor).stage*2;
    profile.name=profile.name+" (Bot aliado)";
    this.partner=profile;
    this.makeBot(profile);
    this.bot.mana+=150; /* tabuleiro novo precisa se montar rápido */
    if(this.waveActive)
      this.bot.receiveSpawn(coopWaveSpecs(this.matchFloor,this.wave,this.seed));
    this.leaveMatchChannel();
    toast("🤝 Parceiro saiu — bot aliado assumiu o tabuleiro dele");
    this.oppDeckSig=""; this.updatePanel();
  },
  /* Coração compartilhado: 6 − vazamentos dos dois + curas dos
     dois, com teto de 6. G.lives é só a exibição desse número. */
  sharedHearts:function(){
    var leaked=(G?G.leaked:0)+this.partnerLeaked;
    var heals=this.myHeals+this.partnerHeals;
    return Math.max(0,Math.min(COOP_SHARED_HEARTS,
      COOP_SHARED_HEARTS-leaked+heals));
  },
  syncSharedHearts:function(){
    if(!G)return;
    /* Cura (Venusaur) sobe os corações exibidos acima do último
       valor sincronizado, descontados os vazamentos desde então:
       só esse excedente conta como cura da dupla. (Comparar com o
       cálculo direto confundia vazamento do parceiro com cura.) */
    var last=this.lastDisplayHearts==null?COOP_SHARED_HEARTS
      :this.lastDisplayHearts;
    var myDelta=(G.lives-last)+(G.leaked-(this.lastMyLeaked||0));
    if(myDelta>0)this.myHeals+=myDelta;
    this.lastMyLeaked=G.leaked;
    if(this.isBot&&this.bot){
      var botDelta=(this.bot.hearts-last)+
        ((this.bot.leaked||0)-(this.lastPartnerLeakedSync||0));
      if(botDelta>0)this.partnerHeals+=botDelta;
      this.lastPartnerLeakedSync=this.bot.leaked||0;
    }
    var shared=this.sharedHearts();
    G.lives=shared;
    if(this.isBot&&this.bot)this.bot.hearts=shared;
    this.lastDisplayHearts=shared;
  },
  /* Jogador matou: fica com metade (p/ cima) e manda a outra
     metade ao parceiro (bot direto, online por broadcast). */
  onLocalKill:function(reward){
    var split=coopSplitMana(reward);
    gainMana(split.killer);
    if(split.partner>0){
      this.sharedManaToPartner+=split.partner;
      if(this.isBot&&this.bot)this.bot.gainMana(split.partner);
      else if(this.matchChannel){
        try{this.matchChannel.send({type:"broadcast",event:"mana",
          payload:{id:(Account.user?Account.user.id:"me")+"-"+(++this.manaSeq),
            amount:split.partner}});}catch(e){}
      }
    }
    return split;
  },
  onPartnerMana:function(payload){
    if(!payload||this.state!=="playing"||!G||G.over)return;
    if(payload.id&&this.seenMana[payload.id])return;
    if(payload.id)this.seenMana[payload.id]=true;
    var amount=Math.max(0,Math.min(200,payload.amount|0));
    if(!amount)return;
    gainMana(amount);
    this.sharedManaFromPartner+=amount;
    this.lastPartnerSeen=Date.now();
    addFloat(360,BY+120,"🤝 +✨"+amount+" do parceiro","#7bf0a8",14);
    updateHUD();
  },
  onLocalLeak:function(){
    this.syncSharedHearts();
    this.broadcastState();
    this.updatePanel();
  },
  myCleared:function(){
    return this.waveActive&&G&&!G.spawnQueue.length&&!G.enemies.length;
  },
  partnerCleared:function(){
    if(this.isBot&&this.bot)
      return !this.bot.spawnQueue.length&&!this.bot.enemies.length;
    return !!(this.oppState&&(this.oppState.clearedWave||0)>=this.wave);
  },
  startWave:function(n){
    if(this.state!=="playing"||!G||G.over||this.waveActive)return;
    var def=coopFloorDef(this.matchFloor);
    if(n<1||(!def.infinite&&n>def.waves)||n<=this.wave)return;
    this.wave=n; this.waveActive=true;
    G.wave=n; G.waveActive=true; G.spawnTimer=0;
    G.themePhase=(this.matchFloor-1+Math.floor((n-1)/4))%PHASES.length;
    var specs=coopWaveSpecs(this.matchFloor,n,this.seed);
    G.spawnQueue=specs.map(function(s){return Object.assign({},s);});
    G.waveTotal=specs.length;
    G.waveStartedAt=G.time;
    if(this.isBot&&this.bot)this.bot.receiveSpawn(specs);
    if(!this.isBot&&this.isHost&&this.matchChannel){
      try{
        this.matchChannel.send({type:"broadcast",event:"wave",
          payload:{n:n}});
      }catch(e){}
    }
    sfx("wave"); updateHUD(); this.updatePanel();
    this.broadcastState();
  },
  tick:function(dt){
    if(this.state!=="playing"||!G||G.over)return;
    if(this.isBot&&this.bot){
      this.bot.timeline=G.time;
      this.bot.step(dt);
      if(this.state!=="playing"||!G||G.over)return;
    }
    this.syncSharedHearts();
    if(this.sharedHearts()<=0){this.finish(false,"hearts");return;}
    var def=coopFloorDef(this.matchFloor);
    if(this.waveActive&&this.myCleared()&&this.partnerCleared()){
      this.waveActive=false;
      G.waveActive=false;
      this.wavesSurvived=this.wave;
      G.wavesSurvived=this.wave;
      if(!def.infinite&&this.wave>=def.waves){this.finish(true,"cleared");return;}
      var bonus=14+this.wave*2;
      /* Bônus de onda também é da dupla: metade para cada um. */
      gainMana(Math.ceil(bonus/2));
      if(this.isBot&&this.bot)this.bot.gainMana(Math.floor(bonus/2));
      this.nextWaveTimer=2.5;
      addFloat(360,BY+150,"✅ Onda "+this.wave+" vencida! +✨"+Math.ceil(bonus/2)+" p/ cada um",
        "#7bf0a8",17);
      sfx("coin");
      updateHUD(); this.updatePanel(); this.broadcastState();
    }
    /* Próxima onda: contra bot e como anfitrião eu disparo; como
       convidado online espero o evento do anfitrião. */
    if(!this.waveActive&&(def.infinite||this.wave<def.waves)&&(this.isBot||this.isHost)){
      this.nextWaveTimer-=dt;
      G.nextWaveTimer=Math.max(0,this.nextWaveTimer);
      if(this.nextWaveTimer<=0)this.startWave(this.wave+1);
    }
    this.updatePanel();
  },
  surrender:function(){
    if(this.state!=="playing"||!G||G.over)return;
    this.finish(false,"surrender");
  },

  /* ----- snapshot / espelho do parceiro ----- */
  snapshotState:function(){
    if(!G)return {hearts:COOP_SHARED_HEARTS,kills:0,damage:0,
      leaked:0,heals:0,clearedWave:0,units:[],enemies:[],cardLevels:[]};
    var heroDisp=heroDisplay(G.hero.def);
    return {
      hearts:this.sharedHearts(),kills:G.kills,
      damage:Math.round(G.totalDamage),mana:Math.floor(G.mana),
      leaked:G.leaked,heals:this.myHeals,
      clearedWave:this.myCleared()?this.wave:this.wavesSurvived,
      wave:this.wave,
      units:Object.keys(G.board).map(function(k){
        var u=G.board[k], disp=speciesDisplay(u.species);
        var b=computeBoardBonuses(G.board,G.hero.def,{})[k]||{};
        return {c:u.c,r:u.r,species:u.species,stage:u.stage,
          dex:disp.form?disp.dex:fusionDex(u.species,u.stage),
          aura:disp.form?disp.form.fx.aura:null,
          formId:disp.form?disp.form.id:null,pop:u.pop,
          alignH:b.alignH||0,alignV:!!b.alignV,harmony:!!b.harmony,
          fury:!!b.fury,superior:!!b.superior,furyNeighbors:b.furyNeighbors||0,
          talentRows:speciesHasTalents(u.species)?talentUnlockedCount(META.cards[u.species]):null,
          blessFx:(u.blessFxUntil||0)>G.time,
          iceSign:!!u.iceSign,iceKing:!!u.iceKing,
          atkAgo:(u.atkAt!==undefined&&G.time-u.atkAt<FX_ATK_DUR)
            ?Math.round((G.time-u.atkAt)*100)/100:null,
          atkDx:u.atkDx||0,atkDy:u.atkDy||0,atkKind:u.atkKind||"shot",
          frozen:(u.frozenUntil||0)>G.time};
      }),
      enemies:G.enemies.map(function(e){
        return {dex:e.dex,type:e.type,kind:e.kind,name:e.name,size:e.size,
          distFrac:pathLen?e.dist/pathLen:0,
          hpFrac:e.maxHp?Math.max(0,e.hp/e.maxHp):0,
          hp:Math.ceil(e.hp),maxHp:Math.ceil(e.maxHp),
          icons:enemyStatusIcons(e,G.time),wob:e.wob,
          frostStacks:frostActive(e,G.time)?(e.frostStacks||0):0,
          iceShield:G.time<(e.iceShieldUntil||0),
          iceArmorBreak:G.time<(e.iceArmorBreakUntil||0)};
      }),
      projectiles:G.projectiles.slice(-24).map(function(pr){
        return {x:Math.round(pr.x),y:Math.round(pr.y-BY),
          tx:pr.target?Math.round(pr.target.x):Math.round(pr.x),
          ty:pr.target?Math.round(pr.target.y-6-BY):Math.round(pr.y-BY),
          type:pr.type,ability:pr.ability,species:pr.species,
          stage:pr.stage||0,style:pr.style,fury:!!pr.fury,
          harmony:!!pr.harmony};
      }),
      cardLevels:META.deck.map(function(idx){return G.cardLevels[idx]||1;}),
      articuno:articunoSnapshot(G.articuno,G.time),
      moltres:G.moltres?{inDeck:G.moltres.inDeck,souls:G.moltres.souls||0,
        threshold:moltresSoulsThreshold(talentBonuses(furySpeciesIdx())),
        cdIn:Math.max(0,(G.moltres.cdUntil||0)-G.time),
        buffIn:Math.max(0,(G.moltres.buffUntil||0)-G.time)}:null,
      guardians:(G.guardians||[]).map(function(g){
        return {swift:!!g.swift,left:Math.max(0,g.until-G.time)};
      }),
      hero:{id:G.hero.def.id,level:G.hero.level,dex:heroDisp.dex,
        aura:heroDisp.form?heroDisp.form.fx.aura:null,
        atkAgo:(G.hero.atkAt!==undefined&&G.time-G.hero.atkAt<FX_ATK_DUR)
          ?Math.round((G.time-G.hero.atkAt)*100)/100:null,
        abilityCd:Math.ceil(G.hero.abilityCd),pop:G.hero.pop}
    };
  },
  broadcastState:function(){
    if(this.isBot||!this.matchChannel||!G||G.mode!=="coop")return;
    try{
      this.matchChannel.send({type:"broadcast",event:"state",
        payload:this.snapshotState()});
    }catch(e){}
  },
  notifyLocalChange:function(){
    if(this.state!=="playing"||!G||G.mode!=="coop")return;
    this.broadcastState();
    this.updatePanel();
  },
  showPanel:function(){
    var screen=$("battleScreen");
    if(screen)screen.classList.add("pvp-split");
    var panel=$("oppPanel"), mid=$("pvpMidBar");
    if(panel)panel.classList.remove("hidden");
    if(mid)mid.classList.remove("hidden");
    this.oppDeckSig=""; this.oppPanelSig="";
    this.updatePanel();
  },
  hidePanel:function(){
    var screen=$("battleScreen");
    if(screen)screen.classList.remove("pvp-split");
    var panel=$("oppPanel"), mid=$("pvpMidBar");
    if(panel)panel.classList.add("hidden");
    if(mid)mid.classList.add("hidden");
    this.oppDeckSig=""; this.oppPanelSig="";
  },
  partnerCardLevels:function(){
    if(this.isBot&&this.bot)
      return this.partner.deck.map(function(idx){
        return this.bot.cardLevels[idx]||1;},this);
    if(this.oppState&&Array.isArray(this.oppState.cardLevels))
      return this.oppState.cardLevels;
    return (this.partner&&this.partner.deck||[]).map(function(){return 1;});
  },
  updatePanel:function(){
    var panel=$("oppPanel");
    if(!panel||!this.partner)return;
    if(this.state!=="playing"&&this.state!=="finished")return;
    var partner=this.partner;
    var levels=this.partnerCardLevels();
    var deckSig=(partner.deck||[]).join(",")+"|"+levels.join(",");
    if(deckSig!==this.oppDeckSig){
      this.oppDeckSig=deckSig;
      var disp=partner.deckDisp||(partner.deck||[]).map(function(idx){
        return {idx:idx,dex:SPECIES[idx].dex[0],rarity:SPECIES[idx].rarity,
          name:SPECIES[idx].names[0]};
      });
      $("oppDeck").innerHTML=disp.map(function(d,i){
        var isMoltres=isFurySpecies(d.idx);
        return '<span class="opp-card r-'+d.rarity+'" title="'+d.name+
          (isMoltres?" · sem nível de mana":" · carta nível de mana "+(levels[i]||1)+" de 5")+'">'+
          '<img src="'+imgSrc(d.dex)+'" alt="">'+
          talentStonesHTML(d.talentRows,d.idx,"opp-stones")+
          '<b>'+(isMoltres?"🔥":"L."+(levels[i]||1))+"</b></span>";
      }).join("");
      $("oppAvatar").src=imgSrc(partner.heroDex||
        (heroById(partner.heroId||"pikachu").dex));
      $("oppAvatar").alt="Herói de "+partner.name;
      $("oppName").textContent=partner.name;
      var partnerHero=heroById(partner.heroId||"pikachu");
      $("oppAvatar").className="opp-avatar r-"+partnerHero.rarity;
      var partnerRarity=heroRarity(partnerHero);
      $("oppMeta").textContent="🤝 parceiro · "+partnerRarity.icon+" "+
        partnerRarity.label+" "+partnerHero.name+
        (this.isBot?" · bot":" · online");
    }
    var shared=this.sharedHearts();
    var heartsTxt="❤️".repeat(shared)+
      "🖤".repeat(Math.max(0,COOP_SHARED_HEARTS-shared));
    var def=coopFloorDef(this.matchFloor);
    var sig=heartsTxt+"|"+this.wave+"|"+this.waveActive+"|"+
      this.myCleared()+"|"+this.partnerCleared();
    if(sig===this.oppPanelSig)return;
    this.oppPanelSig=sig;
    $("oppHearts").textContent="🚪 "+heartsTxt;
    $("oppHearts").title="Portão compartilhado da dupla";
    $("pvpMidOpp").textContent="🤝 "+partner.name.split(" ")[0];
    $("pvpMidInfo").textContent="🚪 Portão compartilhado · "+
      (def.infinite?"♾️ Infinito":"🏰 Andar "+this.matchFloor)+
      " · 🌊 "+Math.max(1,this.wave)+(def.infinite?"":"/"+def.waves)+
      (this.waveActive&&this.myCleared()&&!this.partnerCleared()
        ?" · ⏳ parceiro limpando":"");
    $("pvpMidMe").textContent="🚪 "+heartsTxt;
  },
  oppView:function(){
    if(!this.partner||(this.state!=="playing"&&this.state!=="finished"))
      return null;
    var phase=PHASES[G&&G.themePhase!=null?G.themePhase:0];
    if(this.isBot&&this.bot){
      var bot=this.bot;
      var alignIdx=alignmentSpeciesIdx();
      var supportMulBySpecies={};
      bot.profile.deck.forEach(function(di){
        var sm=botTalentBonuses(bot.profile,di).supportMul;
        if(sm&&sm!==1)supportMulBySpecies[di]=sm;
      });
      var botBonusOpts={silenced:pvpBossAura(bot.enemies).silenced,
         alignMul:alignIdx>=0?botTalentBonuses(bot.profile,alignIdx).alignMul:1,
         supportMulBySpecies:supportMulBySpecies};
      var botMoltresIdx=furySpeciesIdx();
      if(bot.moltres&&botMoltresIdx>=0)
        Object.assign(botBonusOpts,moltresBoardOpts(bot.moltres,
          botTalentBonuses(bot.profile,botMoltresIdx),bot.time));
      var bonuses=computeBoardBonuses(bot.board,bot.hero.def,botBonusOpts);
      return {
        boardId:"coop-bot",
        phase:phase,time:bot.time,
        units:Object.keys(bot.board).map(function(k){
          var u=bot.board[k], b=bonuses[k]||{};
          var disp=botSpeciesDisplay(bot.profile,u.species);
          return {c:u.c,r:u.r,species:u.species,stage:u.stage,pop:u.pop||0,
            dex:disp.form?disp.dex:fusionDex(u.species,u.stage),
            aura:disp.form?disp.form.fx.aura:null,
            formId:disp.form?disp.form.id:null,
            frozen:(u.frozenUntil||0)>bot.time,
            buffed:!!b.buffed,isSupport:!!b.isSupport,alignSize:b.alignSize||0,
            alignH:b.alignH||0,alignV:!!b.alignV,harmony:!!b.harmony,
            fury:!!b.fury,superior:!!b.superior,furyNeighbors:b.furyNeighbors||0,
            talentRows:speciesHasTalents(u.species)?talentUnlockedCount({talents:botTalentStateFor(bot.profile,u.species)}):null,
            blessFx:(u.blessFxUntil||0)>bot.time,
            iceSign:!!u.iceSign,iceKing:!!u.iceKing,
            atk:attackAnimState(u,bot.time),
            fallback:TYPES[SPECIES[u.species].type].icon};
        }),
        enemies:bot.enemies,lines:bonuses._lines,
        moltres:bot.moltres?{inDeck:bot.moltres.inDeck,souls:bot.moltres.souls||0,
          threshold:moltresSoulsThreshold(botTalentBonuses(bot.profile,furySpeciesIdx()))}:null,
        guardians:bot.guardians||[],
        articuno:articunoView(bot.articuno,bot.time),
        hero:{x:OPP_GEO.heroX,y:OPP_GEO.heroY,
          dex:this.partner.heroDex||bot.hero.def.dex,aura:null,
          atk:attackAnimState(bot.hero,bot.time),
          pop:bot.hero.pop||0,abilityReady:bot.hero.abilityCd<=0},
        selected:null,selectedInfo:null,
        projectiles:bot.fxProjectiles,particles:bot.fxParticles,floats:[],
        shake:0,flash:0,paused:false,over:this.state==="finished"
      };
    }
    var st=this.oppState||{};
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
    var partnerHeroDef=heroById(this.partner.heroId||"pikachu");
    var bonuses2=computeBoardBonuses(board,partnerHeroDef,
      {silenced:pvpBossAura(st.enemies||[]).silenced});
    units.forEach(function(u){
      var b=bonuses2[key(u.c,u.r)]||{};
      u.buffed=!!b.buffed;u.isSupport=!!b.isSupport;u.alignSize=b.alignSize||0;
      var raw=(st.units||[]).filter(function(x){return x.c===u.c&&x.r===u.r;})[0]||{};
      u.alignH=raw.alignH!=null?raw.alignH:(b.alignH||0);
      u.alignV=raw.alignV!=null?raw.alignV:!!b.alignV;
      u.harmony=raw.harmony!=null?raw.harmony:!!b.harmony;
      u.fury=raw.fury!=null?raw.fury:!!b.fury;
      u.superior=!!raw.superior;
      u.talentRows=raw.talentRows!=null?raw.talentRows:null;
      u.furyNeighbors=raw.furyNeighbors!=null?raw.furyNeighbors:(b.furyNeighbors||0);
      u.blessFx=!!raw.blessFx;
      u.iceSign=!!raw.iceSign;u.iceKing=!!raw.iceKing;
      u.formId=raw.formId||null;
      var ma=mf.unitAtk[u.c+","+u.r];
      u.atk=ma?attackAnimState({atkAt:ma.at,atkDx:ma.dx,atkDy:ma.dy,
        atkKind:ma.kind},nowT):null;
    });
    return {
      boardId:"coop-mirror",
      phase:phase,time:G?G.time:0,units:units,lines:bonuses2._lines,
      moltres:st.moltres||null,
      articuno:articunoSnapshotView(st.articuno),
      guardians:(st.guardians||[]).map(function(g){
        return {swift:!!g.swift,pop:0,seed:1};
      }),
      enemies:(st.enemies||[]).map(function(e){
        return {dex:e.dex,type:e.type,kind:e.kind,name:e.name,size:e.size,
          dist:(e.distFrac||0)*OPP_GEO.pathLen,hpFrac:e.hpFrac,
          hp:e.hp,maxHp:e.maxHp,bossId:null,
          abilityIcon:null,abilityShort:null,
          icons:e.icons||"",wob:e.wob||0,flash:0,
          frostStacks:e.frostStacks||0,iceShield:!!e.iceShield,
          iceArmorBreak:!!e.iceArmorBreak};
      }),
      hero:{x:OPP_GEO.heroX,y:OPP_GEO.heroY,
        dex:(st.hero&&st.hero.dex)||this.partner.heroDex||partnerHeroDef.dex,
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
  finish:function(won,reason,fromRemote){
    if(this.resultApplied||this.state==="finished")return;
    if(!G)return;
    this.resultApplied=true;
    this.state="finished";
    G.over=true; G.active=false;
    clearInterval(this.heartbeatTimer); this.heartbeatTimer=null;
    if(!fromRemote&&!this.isBot&&this.matchChannel){
      try{
        this.matchChannel.send({type:"broadcast",
          event:won?"victory":"defeat",
          payload:{reason:reason||(won?"cleared":"hearts")}});
      }catch(e){}
    }
    var def=coopFloorDef(this.matchFloor);
    var coop=ensureCoop();
    var infinite=!!def.infinite;
    if(infinite)won=false; /* Andar Infinito só termina caindo */
    var firstClear=won&&!coop.cleared[this.matchFloor];
    var newRecord=false;
    var gold=infinite
      ?this.wavesSurvived*(def.goldPerWave+40*this.wavesSurvived)
      :won?def.goldRepeat+(firstClear?def.goldRepeat:0)
      :Math.round(def.goldRepeat*(this.wavesSurvived/def.waves)*0.5/10)*10;
    coop.plays++;
    if(infinite){
      coop.infinitePlays++;
      if(this.wavesSurvived>coop.infiniteBest){
        coop.infiniteBest=this.wavesSurvived;newRecord=true;
      }
    }
    if(won){
      coop.wins++;
      coop.cleared[this.matchFloor]=true;
      if(this.matchFloor>=COOP_TOTAL_FLOORS)coop.infiniteUnlocked=true;
      else if(coop.unlocked<this.matchFloor+1)
        coop.unlocked=this.matchFloor+1;
    }
    META.coins+=gold;
    /* Cópias comuns/raras de quebra; lendária só do baú de marco
       (Andar 6, 12, 18...), uma vez por marco. */
    var copiesTxt="";
    if(won||(infinite&&this.wavesSurvived>=10)){
      var rarity=Math.random()<0.35?"raro":"comum";
      var pool=poolForRarity(rarity);
      if(pool.length){
        var rewards=[];
        var qtyBase=infinite?COOP_TOTAL_FLOORS:this.matchFloor;
        var qty=rarity==="raro"?40+qtyBase*20:100+qtyBase*50;
        grantCard(pick(pool),qty,rewards);
        if(rewards[0])copiesTxt=" · 🎴 "+SPECIES[rewards[0].idx].names[0]+
          " ×"+formatNumber(rewards[0].qty)+
          (rewards[0].isNew?" (NOVO!)":"");
      }
    }
    /* Baú de marco a cada 3 andares (6/12/18... = lendário),
       pago na vitória que alcança o marco, uma vez só. */
    var chapterChestTxt="";
    if(won&&def.isMilestone&&coopMilestoneChestPending(this.matchFloor))
      chapterChestTxt=claimCoopMilestoneChest(this.matchFloor);
    trackMission("battlePlayed",1);
    trackMission("coopWaves",this.wavesSurvived);
    if(window.trackCareer){
      trackCareer("damage",Math.round(G.totalDamage));
      trackCareer("kills",G.kills);
      trackCareer("coopWaves",this.wavesSurvived);
    }
    if(won||(infinite&&this.wavesSurvived>=10)){
      if(won)trackMission("battleWon",1);
      trackMission("coopFloor",1);
      if(window.trackCareer)trackCareer("coopFloor",1);
    }
    addPassXp(won?18:7);
    var partner=this.partner||{name:"Parceiro"};
    var partnerDamage=this.isBot&&this.bot?Math.round(this.bot.totalDamage)
      :(this.oppState&&this.oppState.damage!=null
        ?Math.round(this.oppState.damage):null);
    var esc=function(t){return String(t==null?"":t).replace(/[&<>"']/g,
      function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});};
    var myName=(window.Account&&Account.user)?Account.displayName():"Você";
    var myHero=G.hero.def;
    var partnerHero=heroById(partner.heroId||"pikachu");
    var card=function(o){
      return '<div class="versus-card winner">'+
        '<img src="'+imgSrc(o.dex)+'" alt="">'+
        '<b class="versus-name">'+esc(o.name)+"</b>"+
        '<span class="versus-hero">'+esc(o.heroTxt)+"</span>"+
        '<span class="versus-damage">💥 '+esc(o.damageTxt)+"</span></div>";
    };
    $("resultTitle").textContent=infinite
      ?"♾️ Andar Infinito: "+this.wavesSurvived+" ondas!"
      :won?"🤝 Andar "+this.matchFloor+" vencido!"
      :"💔 O portão caiu no Andar "+this.matchFloor;
    $("resultStars").textContent=won?"🏰":infinite?"♾️":"";
    var stageEnd=won&&firstClear&&this.matchFloor===def.stageDef.lastFloor;
    $("resultText").innerHTML=(infinite
      ?"Vocês defenderam o <b>🚪 portão compartilhado</b> por <b>"+
        this.wavesSurvived+" ondas</b> no Andar Infinito."+
        (newRecord?"<br><b>🏆 Novo recorde da dupla!</b>"
          :"<br>Recorde: <b>"+coop.infiniteBest+" ondas</b>.")+
        "<br>Ouro pelas ondas sobrevividas."
      :won
      ?"Vocês defenderam o <b>🚪 portão compartilhado</b> e limparam as <b>"+
        def.waves+" ondas</b> do Andar "+this.matchFloor+" · "+
        esc(def.name)+" com <b>"+"❤️".repeat(Math.max(0,this.sharedHearts()))+
        "</b> do portão."+
        (firstClear?"<br><b>🎉 Primeira conclusão — bônus de ouro incluído!</b>":"")+
        (stageEnd&&def.stage<5
          ?"<br><b>"+def.stageDef.icon+" Estágio "+def.stage+
           " completo! Estágio "+(def.stage+1)+" liberado ("+
           COOP_STAGES[def.stage].floors+" andares · "+
           COOP_STAGES[def.stage].bosses+" chefes)!</b>":"")+
        (stageEnd&&def.stage===5
          ?"<br><b>♾️ Todos os estágios completos — Andar Infinito liberado!</b>":"")+
        (chapterChestTxt?"<br><b>"+def.milestoneChest.icon+" "+
          def.milestoneChest.name+" do Andar "+this.matchFloor+": "+
          esc(chapterChestTxt)+"</b>":"")+
        (this.matchFloor<COOP_TOTAL_FLOORS
          ?"<br>🔓 Andar "+(this.matchFloor+1)+" liberado!":"")
      :(reason==="surrender"
        ?"Você encerrou a defesa do portão na onda <b>"+
          Math.max(1,this.wave)+" de "+def.waves+"</b>."
        :"O <b>🚪 portão compartilhado</b> caiu na onda <b>"+
          Math.max(1,this.wave)+" de "+def.waves+"</b>.")+
        " Ouro parcial pelas ondas vencidas.")+
      "<br>✨ Mana dividida: você recebeu <b>"+this.sharedManaFromPartner+
      "</b> do parceiro e mandou <b>"+this.sharedManaToPartner+"</b> para ele."+
      " · ⏱ "+formatCountdown(G.time);
    $("resultStats").innerHTML='<div class="versus-grid">'+
      card({dex:myHero.dex,name:myName,
        heroTxt:heroRarityText(myHero)+" "+myHero.name,
        damageTxt:formatNumber(Math.round(G.totalDamage))+" de dano"})+
      card({dex:partner.heroDex||partnerHero.dex,name:partner.name,
        heroTxt:heroRarityText(partnerHero)+" "+partnerHero.name+
          (this.isBot?" · bot aliado":" · parceiro"),
        damageTxt:partnerDamage==null?"dano não reportado"
          :formatNumber(partnerDamage)+" de dano"})+
      "</div>"+
      '<div class="versus-record">🚪 Portão compartilhado · 🌊 Ondas vencidas: '+
      this.wavesSurvived+(infinite?" · 🏆 recorde "+coop.infiniteBest
        :"/"+def.waves+" · "+def.stageDef.icon+" Estágio "+def.stage+
         " · 👑 "+def.bossCount+" chefes")+
      " · 🏰 Liberado até o Andar "+coop.unlocked+
      (coopInfiniteUnlocked()?" + ♾️ Infinito":"")+"</div>";
    $("resultStats").classList.remove("hidden");
    $("resultRewards").innerHTML="Recompensas: <b>🪙 +"+
      formatNumber(gold)+" Gold</b>"+copiesTxt+
      (chapterChestTxt?" · <b>"+def.milestoneChest.icon+" "+
        def.milestoneChest.name+"</b>":"");
    $("nextBtn").style.display=won&&this.matchFloor<COOP_TOTAL_FLOORS?"":"none";
    $("nextBtn").textContent="🏰 Andar "+(this.matchFloor+1)+" ▶";
    $("retryBtn").textContent="🤝 Jogar cooperativo de novo";
    $("menuBtn").textContent="Voltar ao início";
    sfx(won?"win":"lose");
    setTimeout(function(){$("resultOverlay").classList.add("show");},650);
    updateHUD(); renderMeta(); SaveManager.persistLocal();
    var self=this;
    setTimeout(function(){self.cleanup();},1500);
  },

  /* ----- limpeza / overlay de busca ----- */
  leaveLobby:function(){
    if(this.lobbyChannel){
      try{Account.client.removeChannel(this.lobbyChannel);}catch(e){}
      this.lobbyChannel=null;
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
    this.leaveLobby(); this.leaveMatchChannel();
    this.bot=null;
    if(this.state!=="playing")this.state="idle";
    this.hidePanel();
  },
  showSearch:function(text){
    var ov=$("pvpSearchOverlay");
    if(!ov)return;
    ov.classList.add("show");
    var title=$("pvpSearchTitle"), icon=$("pvpSearchIcon");
    if(title)title.textContent="Cooperativo 🤝";
    if(icon)icon.textContent="🏰";
    $("pvpSearchText").textContent=text;
    var def=coopFloorDef(this.floor);
    $("pvpSearchMeta").textContent=def.infinite
      ?"♾️ Andar Infinito · 🚪 portão compartilhado · ✨ mana dividida · recorde "+
        ensureCoop().infiniteBest+" ondas"
      :"Estágio "+def.stage+" · Andar "+this.floor+" · "+def.name+
       " · "+def.waves+" ondas · 👑 "+def.bossCount+" chefes · 🪙 "+
       formatNumber(def.goldRepeat)+
       (coopFloorCleared(this.floor)?" ao repetir":" na 1ª conclusão: "+
         formatNumber(def.goldFirst));
  },
  hideSearch:function(){
    var ov=$("pvpSearchOverlay");
    if(ov)ov.classList.remove("show");
  }
};
