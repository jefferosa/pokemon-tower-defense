/* Modo Cooperativo 🤝: MAPA ÚNICO com dois lotes — parceiro em
   cima, jogador embaixo — em 5 CAPÍTULOS (100 andares) e depois
   o ANDAR INFINITO. Dificuldade reforçada (1.38): mais HP,
   mais monstros por onda, um pouco mais de velocidade e chefes
   mais resistentes, subindo por capítulo; o ouro acompanha.
   ONDAS POR ANDAR: Andar 1 = 15 ondas,
   Andares 2–4 = 20 ondas, Andar 5 em diante = 25 ondas.
   CHEFES FIXOS POR ANDAR (1.39): Andar 1 = 2 chefes, Andar 2
   = 3, Andar 3 = 4, Andar 4 em diante = 5 — conjunto fixo e
   determinístico de cada andar, o mesmo mostrado na sala do
   andar. Monstros do parceiro nascem em cima
   e descem; os do jogador nascem embaixo e sobem; no meio os dois
   fluxos se encontram antes do portão compartilhado, e cada lote
   pode ajudar a matar os monstros do outro. A mana das
   eliminações é DIVIDIDA entre a dupla. Marcos a cada 3 andares
   pagam baú uma vez e o Andar 6 (e cada múltiplo de 6) paga BAÚ
   LENDÁRIO na primeira conclusão. É o modo de FARMAR OURO.
   NÃO dá troféu nem sobe arena — o foco continua sendo o PvP.
   - 3 CORAÇÕES JUNTOS: total único da dupla. Monstro que atravessa
     qualquer fluxo tira do mesmo total (chefão tira 2); acabando
     os 3, os dois perdem juntos.
   - Ondas nascem dos dois lados ao mesmo tempo (seed da partida);
     a próxima onda só começa quando o mapa limpar. Os chefes do
     andar são todos chefes de verdade (2 corações); mini-chefes
     vêm nas ondas normais junto dos monstros e não contam.
   - Online pelo mesmo Realtime do PvP (presence + broadcast, sem
     tabela nova): convite aceito = MESMA partida/sessão, com
     handshake confirmado dos dois lados antes da contagem. O
     anfitrião é a única fonte de verdade (simula o mapa único e
     manda snapshots numerados); o convidado vê o próprio lote
     embaixo (espelho), manda suas ações e um ping de presença a
     cada 2s — ficar sem agir NÃO é queda. Procura parceiro no
     mesmo andar e amplia para ±1; sem parceiro em ~18s na busca
     aleatória, entra BOT ALIADO no lote de cima. Bot só assume o
     lote de um parceiro humano se ele realmente sumir (sem ping/
     snapshot e fora da presença por ~25s); se ele voltar antes,
     a partida ressincroniza pelo snapshot do anfitrião. A sessão
     fica guardada no aparelho por 30 min para reentrar na mesma
     partida após recarregar.
   - Completar um andar libera o próximo e o estágio seguinte;
     completar o Andar 100 libera o Andar Infinito. Progresso
     salvo na conta (save antigo mantém andares/baús equivalentes).
   - Modificador do mês: bônus simples rotativo mostrado no topo
     da tela de escolha de andares. */

var COOP_SEARCH_MS=18000;      /* procurando parceiro antes do bot aliado */
var COOP_MATCH_PHASE1_MS=8000; /* fase 1: mesmo andar; depois ±1 andar */
var COOP_SHARED_HEARTS=3;      /* 3 corações JUNTOS da dupla */
var COOP_SNAPSHOT_MS=500;      /* snapshot do anfitrião p/ o convidado */
var COOP_PING_MS=2000;         /* ping de presença dos dois lados */
var COOP_DISCONNECT_MS=25000;  /* silêncio + fora da presença = queda */
var COOP_PRESENT_SILENCE_MS=45000; /* presente mas sem ping = queda */
var COOP_WARN_MS=8000;         /* avisa conexão instável */
var COOP_HANDSHAKE_MS=900;     /* reenvio de ready/start até confirmar */
var COOP_PRESENCE_FRESH_MS=15000; /* presença sem heartbeat = saiu da busca */
var COOP_MATCHED_TIMEOUT_MS=20000; /* "conectando" nunca passa disso */
var COOP_SESSION_KEY="ptd-coop-session-v1";
var COOP_SESSION_TTL_MS=30*60*1000;

/* Mensagem da partida só vale se for desta sessão e do parceiro
   esperado (convite antigo/outra partida nunca entra aqui). */
function coopMessageValid(payload,matchId,partnerId,meId){
  if(!payload||!matchId||payload.matchId!==matchId)return false;
  if(payload.from&&meId&&payload.from===meId)return false;
  if(partnerId&&payload.from&&payload.from!==partnerId)return false;
  return true;
}
/* Queda de verdade: silêncio longo E fora da presença. Parceiro
   presente na sala mas sem ping por muito tempo (aba congelada)
   também conta, com prazo maior. Sem agir nunca é queda: o ping
   de 2s mantém lastSeen fresco mesmo sem invocar nada. */
function coopShouldTakeover(now,lastSeen,present){
  var silence=now-(lastSeen||0);
  if(silence<=COOP_DISCONNECT_MS)return false;
  if(present)return silence>COOP_PRESENT_SILENCE_MS;
  return true;
}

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

/* ===== Capítulos: andares 1–15 → 16–35 → 36–55 → 56–75 → 76–100 =====
   Chefes por andar: 1 = 2, 2 = 3, 3 = 4, 4 em diante = 5. */
var COOP_STAGES=[
  {stage:1,floors:15,bosses:5,name:"Bosque Inicial",icon:"🌲",
   desc:"Andares 1–15 · 15/20/25 ondas · 2→5 chefes por andar",cls:"coop-theme-1",goldFrom:1900,goldTo:7600},
  {stage:2,floors:20,bosses:5,name:"Lago Cristal",icon:"💧",
   desc:"Andares 16–35 · 25 ondas · 5 chefes por andar",cls:"coop-theme-2",goldFrom:8500,goldTo:18500},
  {stage:3,floors:20,bosses:5,name:"Montanha de Cinzas",icon:"🌋",
   desc:"Andares 36–55 · 25 ondas · 5 chefes por andar",cls:"coop-theme-3",goldFrom:20500,goldTo:35500},
  {stage:4,floors:20,bosses:5,name:"Gruta Elétrica",icon:"⚡",
   desc:"Andares 56–75 · 25 ondas · 5 chefes por andar",cls:"coop-theme-4",goldFrom:38000,goldTo:59000},
  {stage:5,floors:25,bosses:5,name:"Torre Psíquica",icon:"🔮",
   desc:"Andares 76–100 · 25 ondas · 5 chefes por andar",cls:"coop-theme-5",goldFrom:64000,goldTo:102000}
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
/* Ondas por andar: 1 = 15, 2–4 = 20, 5 em diante = 25.
   O Andar Infinito usa 25 como base e continua sem fim. */
function coopWavesForFloor(floor){
  if(coopIsInfinite(floor))return 25;
  var f=Math.max(1,Math.min(COOP_TOTAL_FLOORS,floor|0||1));
  return f===1?15:f<=4?20:25;
}
function coopBossesForFloor(floor){
  if(coopIsInfinite(floor))return 5;
  var f=Math.max(1,Math.min(COOP_TOTAL_FLOORS,floor|0||1));
  return f===1?2:f===2?3:f===3?4:5;
}
/* Chefes FIXOS do andar: conjunto determinístico (sem sorteio por
   partida) tirado do elenco com passo coprimo ao tamanho dele —
   sem repetir chefe no mesmo andar e com conjunto diferente do
   andar vizinho. É este conjunto que a sala mostra e que a
   partida enfrenta, com o último como chefão final. */
function coopFixedBosses(floor){
  var f=Math.max(1,Math.min(COOP_TOTAL_FLOORS,floor|0||1));
  var count=coopBossesForFloor(f), n=COOP_BOSSES.length;
  var start=(f*5)%n, out=[];
  for(var i=0;i<count;i++)out.push(COOP_BOSSES[(start+i*4)%n]);
  return out;
}
function coopStageWavesLabel(stage){
  var s=coopStageDef(stage), seen={};
  s.floors.forEach(function(f){seen[coopWavesForFloor(f)]=true;});
  return Object.keys(seen).sort(function(a,b){return a-b;}).join("/")+
    " ondas/andar";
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
    desc:"1 carta lendária garantida — pode vir qualquer lendária do jogo, de qualquer arena (inclusive Charizard Lendário), e mais nada: sem equipamento, herói, outras cartas ou ouro. Repetida vira 1 cópia; nova entra no Nv. 7."};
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
/* Baú lendário do Cooperativo: exatamente 1 carta lendária,
   100% de chance, e mais nada. O sorteio cobre TODAS as cartas
   lendárias do jogo, sem filtro de arena — inclusive lendárias
   de arenas acima da do jogador e o Charizard Lendário, também
   na Arena 1. Nada de equipamento, herói, outras cartas, ouro,
   cristais ou fragmentos neste baú. */
function coopLegendaryPool(){
  /* Qualquer lendária, sem filtro de arena — mas só as que
     ainda precisam de cópias para o máximo (1.79). */
  return SPECIES.map(function(sp,idx){return idx;}).filter(function(idx){
    return !SPECIES[idx].removed&&!SPECIES[idx].eventOnly&&SPECIES[idx].rarity==="lendario"&&cardNeedsCopies(idx);
  });
}
function grantCoopLegendaryChest(){
  var pool=coopLegendaryPool();
  if(!pool.length){
    grantCoreChoiceChests(1);
    return "suas lendárias já têm cópias para o máximo — virou 1 baú de escolha de núcleo (abra na setinha verde)";
  }
  var rewards=[];
  grantCard(pick(pool),1,rewards);
  var rw=rewards[0];
  return "1 carta lendária garantida: "+SPECIES[rw.idx].names[0]+
    (rw.isNew?" (NOVO! Carta lendária desbloqueada já no Nv. "+
      LEGENDARY_START_LEVEL+"!)":" ×1 cópia");
}
/* Entrega o baú do marco uma única vez (Andar 6/12/18... = lendário). */
function claimCoopMilestoneChest(floor){
  var f=floor|0;
  if(!coopMilestoneChestPending(f))return "";
  ensureCoop().chapterChests[f/3]=true;
  var chest=coopMilestoneChestDef(f), text;
  if(chest.kind==="legendary"){
    text=grantCoopLegendaryChest();
  }else{
    text=grantReward({kind:"chest",chestId:chest.kind,name:chest.name});
  }
  if(window.SaveManager)SaveManager.persistLocal();
  if(window.updateHomeBadges)updateHomeBadges();
  if(window.renderHome&&$("tab-home")&&!$("tab-home").classList.contains("hidden"))renderHome();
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
   desc:"+50 de mana inicial para a dupla em todos os andares.",startMana:50},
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

/* Ouro de repetir (farm): sobe dentro de cada capítulo e é
   proporcional às ondas do andar (base = 15 ondas; 20 ondas
   paga 4/3 e 25 ondas paga 5/3 do valor-base do capítulo).
   Primeira conclusão paga o dobro; derrota paga parcial pelas
   ondas vencidas. */
function coopGoldRepeat(floor){
  if(coopIsInfinite(floor))return 0;
  var f=Math.max(1,Math.min(COOP_TOTAL_FLOORS,floor|0));
  var s=coopStageOfFloor(f);
  var frac=s.floors>1?(f-s.firstFloor)/(s.floors-1):0;
  var base=s.goldFrom+(s.goldTo-s.goldFrom)*frac;
  /* Ouro sobe junto com a dificuldade (2.03: ×1,8 no Andar 1
     até ×2,7 nos capítulos altos). */
  var goldMul=1.8+0.9*Math.min(1,(f-1)/39);
  return Math.round(base*goldMul*coopWavesForFloor(f)/15/50)*50;
}
/* Dificuldade (2.03, pedido do Jefferson: vencendo tranquilo
   no Andar 9 com bot parceiro matando quase tudo sozinho):
   curva de HP mais inclinada, os 5 chefes do andar são chefes
   de verdade com HP de chefe (antes 4 eram "mini-chefes" fracos
   sozinhos na onda), mini-chefes de verdade nas ondas normais
   e bot aliado limitado pelo andar/deck. Andar 1 sobe pouco
   (deck inicial + bot continua vencendo); do Andar 6 em diante
   o HP geral fica ~40–60% acima da 2.02 e o primeiro chefe do
   Andar 9 tem ~3× o HP do antigo mini-chefe. Ouro acompanha. */
function coopDifficulty(floor){
  var f=coopIsInfinite(floor)?COOP_TOTAL_FLOORS
    :Math.max(1,Math.min(COOP_TOTAL_FLOORS,floor|0||1));
  var stage=coopStageOfFloor(f);
  var frac=stage.floors>1?(f-stage.firstFloor)/(stage.floors-1):0;
  var st=stage.stage-1; /* 0..4 */
  /* Chefes dos primeiros andares entram aos poucos (Andar 1 não
     pode ser impossível para deck inicial); do Andar 5 em diante
     vale o multiplicador cheio. */
  var earlyBoss=f<5?0.55+0.09*f:1;
  return {
    hpMul:1.45+0.22*st+0.14*frac,
    extraCount:2+st+(f>=4?1:0)+(f>=6?1:0),
    speedMul:1.09+0.03*st,
    minibossMul:(1.35+0.10*st)*earlyBoss,
    bossMul:(1.90+0.15*st)*earlyBoss,
    /* fator extra do poder recomendado (contagem+velocidade) */
    powerMul:1.30+0.07*st
  };
}
function coopHpMul(floor){
  var f=Math.max(1,Math.min(COOP_TOTAL_FLOORS,floor|0));
  /* Curva por andar em degraus (2.20): sobe forte nos primeiros
     andares (deck e crítico da conta crescendo rápido), depois
     o passo por andar diminui conforme o DPS da dupla satura —
     âncoras próximas às da 2.03 nos Andares 9/40/100, sem o
     termo linear que distorcia o começo. O reforço 2.03 com
     teto (+12% no Andar 1 até +55% do Andar 12) continua. */
  var boost=1.12+0.43*Math.min(1,Math.max(0,f-1)/11);
  var curve=hpCurveMul(f-1,
    [[8,1.24],[19,1.12],[39,1.09],[Infinity,1.07]]);
  return curve*coopDifficulty(f).hpMul*boost;
}
function coopFloorDef(floor){
  if(coopIsInfinite(floor)){
    var lastBoss=COOP_BOSSES[COOP_BOSSES.length-1];
    return {floor:COOP_INFINITE_FLOOR,infinite:true,stage:6,
      stageDef:{stage:6,name:"Andar Infinito",icon:"♾️",bosses:5,
        firstFloor:COOP_INFINITE_FLOOR,lastFloor:COOP_INFINITE_FLOOR,cls:"coop-theme-6"},
      chapter:0,isChapterEnd:false,isMilestone:false,
      name:"Andar Infinito",waves:Infinity,baseWaves:25,bossCount:5,bosses:[],
      miniWave:5,bossName:lastBoss.name,bossDex:lastBoss.dex,
      bossType:lastBoss.type,hpMul:coopHpMul(COOP_TOTAL_FLOORS),
      goldRepeat:0,goldFirst:0,goldPerWave:2200,
      powerLevel:COLLECTION_MAX,
      recommendedDps:Math.round(5200*coopHpMul(COOP_TOTAL_FLOORS)*
        coopDifficulty(COOP_TOTAL_FLOORS).powerMul)};
  }
  var f=Math.max(1,Math.min(COOP_TOTAL_FLOORS,floor|0));
  var stage=coopStageOfFloor(f);
  var waves=coopWavesForFloor(f);
  /* Chefes FIXOS deste andar, distribuídos nas ondas: TODOS
     são chefes de verdade (👑, tiram 2 corações) — andar de 5
     chefes tem 5 chefes mesmo; mini-chefes das ondas normais
     não contam. O último é o chefão final, sempre na última
     onda e nunca na primeira; os anteriores têm HP de chefe
     um pouco menor (bossHpFactor) por virem mais cedo. */
  var fixed=coopFixedBosses(f), bosses=[];
  for(var i=1;i<=fixed.length;i++){
    var wave=i===fixed.length?waves:Math.max(2,Math.round(i*waves/fixed.length));
    if(bosses.length&&wave<=bosses[bosses.length-1].wave)
      wave=bosses[bosses.length-1].wave+1;
    var b=fixed[i-1];
    var bkind="boss";
    var fields=coopBossSpecFields(b,bkind,f);
    bosses.push({wave:wave,kind:bkind,
      bossHpFactor:i===fixed.length?32:17+i*2,
      name:b.name,dex:b.dex,type:b.type,
      abilityIds:fields.coopAbilityIds,
      abilityIcon:fields.abilityIcon,
      abilityShort:fields.abilityShort,
      abilityDesc:fields.abilityDesc});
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
    waves:waves,bossCount:bosses.length,bosses:bosses,
    miniWave:bosses[0].wave,
    bossName:finalBoss.name,bossDex:finalBoss.dex,bossType:finalBoss.type,
    hpMul:coopHpMul(f),
    goldRepeat:coopGoldRepeat(f),goldFirst:coopGoldRepeat(f)*2,
    powerLevel:Math.min(COLLECTION_MAX,Math.round(4+f*0.35)),
    /* Poder recomendado honesto (1.81): DPS por jogador para
       limpar a onda mais pesada no tempo dela — a fórmula antiga
       (900×) subestimava ~6× o DPS real necessário. */
    recommendedDps:Math.round(5200*coopHpMul(f)*coopDifficulty(f).powerMul)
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
  /* Andar Infinito em degraus (2.20): +8,5%/onda até a 10,
     +11% até a 25 e fase final íngreme de +20%/onda daí em
     diante (molde Death Wave) — a corrida sempre termina. */
  var hpMul=def.infinite
    ?def.hpMul*hpCurveMul(Math.max(0,wave-1),
      [[10,1.085],[25,1.11],[Infinity,1.20]]):def.hpMul;
  /* HP do comum por onda em degraus (2.20): suave nas ondas
     1–2, acelera da 3 (comuns) e mais da 6/10, sem o teto
     linear antigo na onda 14. Base 640 já conta o DPS de
     DOIS jogadores (tabuleiros somados no mesmo fluxo). */
  var baseHp=640*hpCurveMul(Math.max(0,wave-1),
    [[2,1.06],[5,1.10],[9,1.15],[14,1.20],[Infinity,1.18]])*hpMul;
  var diff=coopDifficulty(floor);
  var count=Math.min(32,7+Math.min(wave,14)+
    Math.floor(Math.min(floor,COOP_TOTAL_FLOORS)/8)+diff.extraCount);
  var specs=[];
  var speedMul=(1+Math.min(0.6,(Math.min(floor,COOP_TOTAL_FLOORS)-1)*0.01+
    (def.infinite?Math.min(0.3,wave*0.01):0)))*diff.speedMul;
  var make=function(type,mon,kind,hp){
    var speed=(42+rng()*7)*speedMul, leak=1, size=21;
    var reward=manaRewardForKind(kind,coopManaProgress(floor,wave));
    if(kind==="fast"){hp*=ENEMY_HP_MUL.fast;speed*=1.5;size=18;}
    if(kind==="tank"){hp*=ENEMY_HP_MUL.tank;speed*=0.62;size=28;}
    if(kind==="miniboss"){speed=35*speedMul;size=38;}
    if(kind==="boss"){speed=29*speedMul;leak=2;size=46;}
    return {type:type,name:mon.name,dex:mon.dex,kind:kind,
      hp:hp*(0.9+rng()*0.2),speed:speed,reward:reward,leak:leak,size:size};
  };
  for(var i=0;i<count;i++){
    var roll=rng(), kind="normal";
    var fastChance=wave>=3?Math.min(0.38,0.17+wave*0.01):0;
    var tankChance=wave>=4?Math.min(0.34,0.11+wave*0.008):0;
    if(roll<fastChance)kind="fast";
    else if(roll>1-tankChance)kind="tank";
    var type=types[Math.floor(rng()*types.length)];
    var pool=ENEMIES[type];
    specs.push(make(type,pool[Math.floor(rng()*pool.length)],kind,baseHp));
  }
  /* Mini-chefes nas ondas normais (2.03): misturados aos
     monstros, bem mais HP que o comum, sem contar como chefe
     do andar. Entram a partir da onda 5; dois por onda nos
     andares/ondas altos. */
  var floorN=Math.min(floor,COOP_TOTAL_FLOORS);
  var miniCount=floorN<4?(wave>=8&&wave%2===0?1:0)
    :wave>=5?1:0;
  if(wave>=15&&floorN>=6)miniCount=2;
  if(wave>=10&&floorN>=36)miniCount=2;
  if(def.infinite&&wave>=30)miniCount=2;
  for(var mi=0;mi<miniCount;mi++){
    var miniSpec=coopMinibossSpec(
      floorN*3+wave+mi*3,
      Math.min(14,7+floorN*0.12)*diff.minibossMul,
      baseHp,speedMul,coopManaProgress(floor,wave));
    miniSpec.hp*=0.9+rng()*0.2;
    specs.splice(Math.floor(specs.length*(mi+1)/(miniCount+1)),
      0,miniSpec);
  }
  if(def.infinite){
    if(wave%5===0){
      var ib=COOP_BOSSES[(wave/5-1)%COOP_BOSSES.length];
      var ispec=make(ib.type,{name:ib.name,dex:ib.dex},"boss",
        baseHp*((wave%10===0?32:21)*diff.bossMul));
      Object.assign(ispec,coopBossSpecFields(ib,"boss",
        wave>=50?COOP_INFINITE_FLOOR:10));
      specs.push(ispec);
    }
  }else{
    def.bosses.forEach(function(b){
      if(b.wave!==wave)return;
      var spec=make(b.type,{name:b.name,dex:b.dex},"boss",
        baseHp*((b.bossHpFactor||32)*diff.bossMul));
      Object.assign(spec,coopBossSpecFields(
        COOP_BOSSES.filter(function(x){return x.name===b.name;})[0]||b,
        "boss",def.floor));
      specs.push(spec);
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
  /* O aliado acompanha o andar, mas NÃO carrega a dupla sozinho
     (2.03): níveis limitados pelo MENOR entre a média do deck do
     jogador e o teto do andar (Andar 9 ≈ Nv. 8). Andar muito
     acima do deck continua sendo derrota — farmar alto exige
     deck forte e o jogador precisa jogar junto. */
  var avg=META.deck.length
    ?META.deck.reduce(function(sum,idx){
        return sum+(META.cards[idx]?META.cards[idx].level:1);},0)/META.deck.length
    :1;
  var floorCap=coopIsInfinite(floor)?COLLECTION_MAX
    :Math.round(4+Math.min(floor,COOP_TOTAL_FLOORS)*0.45);
  var cap=Math.max(2,Math.min(Math.round(avg),floorCap));
  profile.deck.forEach(function(idx){
    profile.levels[idx]=Math.min(profile.levels[idx]||1,cap);
    if(profile.talents&&profile.talents[idx]){
      TALENT_ROWS.forEach(function(r){
        if(cap<r.reqLevel)delete profile.talents[idx][r.row];
      });
    }
  });
  profile.heroLevel=Math.min(profile.heroLevel||1,cap+1);
  profile.accountCrit=Math.round(normalizeAccountCrit(profile.accountCrit)*
    Math.min(1,cap/COLLECTION_MAX));
  profile.coopAlly=true;
  profile.heroSkills=botHeroSkills(heroById(profile.heroId),
    profile.heroLevel);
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
  floor:1, matchFloor:1, partner:null, isBot:false, partnerSim:null,
  onlineGuest:false, lastSnapshot:null, actionSeq:0, lastActionAt:0,
  seed:0, matchId:null, isHost:false,
  lobbyChannel:null, matchChannel:null, matchChannelTopic:null,
  searchDeadline:0, searchStartedAt:0, searchPhase:1,
  searchTimer:null, heartbeatTimer:null, handshakeTimer:null,
  countdownTimer:null, countdownEnd:0, guestReady:false,
  startAcked:false, startSentAt:0, handshakeDeadline:0,
  inviteResendTimer:null, rejoinTimer:null, joinAttempts:0,
  matchedTimer:null, lastLobbyTrackAt:0, ignoredPartners:{},
  snapshotSeq:0, lastSnapshotSeq:0, lastActionSeq:0,
  partnerPresent:false, partnerLeftAt:0, partnerWarned:false,
  sessionDeck:null, pendingResumeSnapshot:null, resultResendTimer:null,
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
      heroSkills:META.heroes[META.heroId].skills||{},
      equip:normalizeEquipmentBonuses(equip),
      accountCrit:accountCrit()
    };
  },

  meId:function(){
    return (window.Account&&Account.user)?Account.user.id:null;
  },
  partnerId:function(){
    return this.partner&&this.partner.userId?this.partner.userId:null;
  },
  validMsg:function(payload){
    return coopMessageValid(payload,this.matchId,this.partnerId(),this.meId());
  },
  sendMatch:function(event,payload){
    if(!this.matchChannel)return false;
    try{
      var body=Object.assign({},payload||{},
        {matchId:this.matchId,from:this.meId()});
      this.matchChannel.send({type:"broadcast",event:event,payload:body});
      return true;
    }catch(e){return false;}
  },
  touchPartner:function(){
    this.lastPartnerSeen=Date.now();
    this.partnerPresent=true; this.partnerLeftAt=0;
    if(this.partnerWarned&&this.state==="playing"){
      this.partnerWarned=false;
      toast("✅ Parceiro reconectou — partida sincronizada!");
      if(this.isHost&&!this.isBot)this.broadcastState();
    }
  },
  resetOnlineState:function(){
    clearInterval(this.handshakeTimer); this.handshakeTimer=null;
    clearInterval(this.countdownTimer); this.countdownTimer=null;
    clearInterval(this.inviteResendTimer); this.inviteResendTimer=null;
    clearTimeout(this.rejoinTimer); this.rejoinTimer=null;
    clearTimeout(this.matchedTimer); this.matchedTimer=null;
    clearInterval(this.resultResendTimer); this.resultResendTimer=null;
    this.guestReady=false; this.startAcked=false; this.startSentAt=0;
    this.countdownEnd=0; this.snapshotSeq=0; this.lastSnapshotSeq=0;
    this.lastActionSeq=0; this.actionSeq=0;
    this.partnerPresent=false; this.partnerLeftAt=0;
    this.partnerWarned=false; this.pendingResumeSnapshot=null;
    this.sessionDeck=null; this.joinAttempts=0;
  },
  /* Sessão guardada no aparelho p/ reentrar após recarregar. */
  saveSession:function(){
    if(this.isBot||!this.matchId||!this.meId())return;
    try{
      localStorage.setItem(COOP_SESSION_KEY,JSON.stringify({
        matchId:this.matchId,seed:this.seed,floor:this.matchFloor,
        isHost:!!this.isHost,partner:this.partner,meId:this.meId(),
        myDeck:(this.sessionDeck||META.deck).slice(),
        savedAt:Date.now()}));
    }catch(e){}
  },
  clearSession:function(){
    try{localStorage.removeItem(COOP_SESSION_KEY);}catch(e){}
  },
  readSession:function(){
    try{
      var raw=localStorage.getItem(COOP_SESSION_KEY);
      if(!raw)return null;
      var s=JSON.parse(raw);
      if(!s||!s.matchId||s.meId!==this.meId()||
         Date.now()-(s.savedAt||0)>COOP_SESSION_TTL_MS){
        this.clearSession(); return null;
      }
      return s;
    }catch(e){return null;}
  },
  onSession:function(){
    if(!this.meId())return;
    if(this.state!=="idle")return;
    var self=this;
    setTimeout(function(){
      if(self.state==="idle")self.tryRejoin();
    },1200);
  },
  tryRejoin:function(){
    var s=this.readSession();
    if(!s||this.state!=="idle")return false;
    if(!window.Account||!Account.client||!Account.user)return false;
    if(META.deck.length<5)return false;
    ensureCoop();
    this.floor=s.floor; this.matchFloor=s.floor;
    this.cleanup();
    this.resetOnlineState();
    this.isBot=false; this.isHost=!!s.isHost;
    this.partner=s.partner||null;
    this.matchId=s.matchId; this.seed=s.seed>>>0;
    this.sessionDeck=(s.myDeck&&s.myDeck.length===5)?s.myDeck.slice():null;
    this.resultApplied=false; this.oppState=null; this.tookOver=false;
    this.state="rejoining";
    this.showSearch("🤝 Voltando para a partida com "+
      ((this.partner&&this.partner.name)||"seu parceiro")+" · "+
      coopFloorLabel(this.matchFloor)+" — reconectando…");
    this.joinMatchChannel();
    var self=this, matchId=this.matchId;
    clearInterval(this.handshakeTimer);
    this.handshakeTimer=setInterval(function(){
      if(self.state==="rejoining"&&self.matchId===matchId)
        self.sendMatch("rejoin",{profile:self.profile(),
          role:self.isHost?"host":"guest"});
    },COOP_HANDSHAKE_MS);
    clearTimeout(this.rejoinTimer);
    this.rejoinTimer=setTimeout(function(){
      if(self.state==="rejoining"&&self.matchId===matchId){
        self.clearSession();
        self.state="idle"; self.cleanup(); self.hideSearch();
        toast("⏳ Não consegui voltar à partida anterior.");
      }
    },15000);
    return true;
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
    this.cleanup(); this.resetOnlineState(); this.clearSession();
    this.state="searching"; this.isBot=false; this.partner=null;
    this.resultApplied=false; this.oppState=null; this.tookOver=false;
    this.searchStartedAt=Date.now();
    this.searchDeadline=this.searchStartedAt+COOP_SEARCH_MS;
    this.searchPhase=1;
    this.ignoredPartners={}; this.lastLobbyTrackAt=0;
    this.showSearch("Procurando parceiro no "+coopFloorLabel(this.floor)+"…");
    var self=this;
    this.searchTimer=setInterval(function(){
      if(self.state!=="searching")return;
      var now=Date.now();
      var left=Math.max(0,Math.ceil((self.searchDeadline-now)/1000));
      var phase=(now-self.searchStartedAt>=COOP_MATCH_PHASE1_MS)?2:1;
      if(phase!==self.searchPhase)self.searchPhase=phase;
      /* Heartbeat da presença (e aviso da fase): quem já entrou
         em partida para de renovar e some dos candidatos dos
         outros — partida alheia nunca bloqueia a busca. */
      if(self.lobbyChannel&&now-self.lastLobbyTrackAt>=3000)
        self.trackLobby(now);
      self.showSearch(phase===1||coopIsInfinite(self.floor)
        ?"Procurando parceiro no "+coopFloorLabel(self.floor)+"…"
        :"Ampliando a busca… (um andar acima ou abaixo)");
      if(left<=0){
        self.startBotMatch("Ninguém online agora — bot aliado entra com você!");
        return;
      }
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
  /* Entra (ou volta) ao lobby de busca após um pareamento que
     não confirmou — procurar de novo sem ficar fora do lobby. */
  joinLobby:function(){
    if(this.lobbyChannel)return;
    var self=this;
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
          if(self.state==="searching"){self.trackLobby();self.onLobbySync();}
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
  /* Pareou mas não confirmou (parceiro caiu/foi p/ o bot): ignora
     esse parceiro por um tempo e volta a procurar — ou entra o
     bot aliado se o prazo da busca já passou. Sem travar em
     "conectando" nem reparear em loop com presença velha. */
  failMatched:function(){
    if(this.state!=="matched")return;
    clearTimeout(this.matchedTimer); this.matchedTimer=null;
    clearInterval(this.inviteResendTimer); this.inviteResendTimer=null;
    clearInterval(this.handshakeTimer); this.handshakeTimer=null;
    if(this.partner&&this.partner.userId)
      this.ignoredPartners[this.partner.userId]=Date.now()+30000;
    this.leaveMatchChannel();
    this.partner=null; this.matchId=null; this.isHost=false;
    this.guestReady=false; this.startAcked=false;
    this.clearSession();
    if(Date.now()>=this.searchDeadline){
      this.state="searching";
      this.startBotMatch("O parceiro não respondeu — bot aliado entra com você!");
      return;
    }
    this.state="searching";
    this.showSearch("O parceiro não respondeu — procurando outro…");
    this.joinLobby();
    this.trackLobby();
    this.onLobbySync();
  },
  armMatchedTimeout:function(){
    var self=this, matchId=this.matchId;
    clearTimeout(this.matchedTimer);
    this.matchedTimer=setTimeout(function(){
      if(self.state==="matched"&&self.matchId===matchId&&!self.guestReady)
        self.failMatched();
    },COOP_MATCHED_TIMEOUT_MS);
  },
  lobbyCandidates:function(){
    if(!this.lobbyChannel)return [];
    var me=this.profile(), out=[], now=Date.now(), self=this;
    var state=this.lobbyChannel.presenceState()||{};
    Object.keys(state).forEach(function(key){
      (state[key]||[]).forEach(function(entry){
        var p=entry&&entry.profile;
        if(!p||!entry.looking||!p.userId||p.userId===me.userId)return;
        if(entry.ts&&now-entry.ts>COOP_PRESENCE_FRESH_MS)return;
        if((self.ignoredPartners[p.userId]||0)>now)return;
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
    if(Date.now()>=this.searchDeadline){
      this.startBotMatch("Ninguém online agora — bot aliado entra com você!");
      return;
    }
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
    this.sessionDeck=META.deck.slice();
    this.matchFloor=coopIsInfinite(me.floor)?COOP_INFINITE_FLOOR:Math.min(me.floor,target.floor||me.floor);
    this.partner=target;
    this.matchId="c"+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
    this.seed=(Math.random()*4294967295)>>>0;
    this.state="matched";
    this.showSearch("Parceiro encontrado: "+target.name+
      " · "+coopFloorLabel(this.matchFloor)+" — conectando…");
    var invitePayload={to:target.userId,matchId:this.matchId,
      seed:this.seed,host:me,matchFloor:this.matchFloor};
    var sendInvite=function(){
      try{self.lobbyChannel&&self.lobbyChannel.send(
        {type:"broadcast",event:"invite",payload:invitePayload});}catch(e){}
    };
    var self=this, matchId=this.matchId;
    sendInvite();
    /* Convite reenviado até o parceiro confirmar (broadcast perdido
       não pode virar bot nem partida separada). */
    clearInterval(this.inviteResendTimer);
    this.inviteResendTimer=setInterval(function(){
      if(self.state==="matched"&&self.matchId===matchId&&!self.guestReady)
        sendInvite();
      else clearInterval(self.inviteResendTimer);
    },2000);
    this.joinMatchChannel();
    /* Sem confirmação: volta a procurar ignorando esse parceiro
       (e de volta ao lobby) — ver failMatched. */
    clearTimeout(this.matchedTimer);
    this.matchedTimer=setTimeout(function(){
      if(self.state==="matched"&&self.matchId===matchId&&!self.guestReady)
        self.failMatched();
    },15000);
  },
  onInvite:function(payload){
    if(!payload)return;
    if(this.state==="matched"&&payload.matchId===this.matchId){
      this.sendReady(); return;
    }
    if(this.state!=="searching")return;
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
    this.sessionDeck=META.deck.slice();
    this.showSearch("Parceiro encontrado: "+payload.host.name+
      " · "+coopFloorLabel(this.matchFloor)+" — conectando…");
    this.joinMatchChannel();
    /* Convidado também tem prazo p/ voltar a procurar. */
    this.armMatchedTimeout();
  },
  /* Handshake confirmado: convidado reenvia "ready" até receber o
     "start"; anfitrião reenvia "start" até o convidado confirmar
     ("start-ack"). A contagem só anda com os dois prontos — se o
     ack não chegar, o início é adiado, nunca começa sozinho. */
  sendReady:function(){
    this.sendMatch("ready",{profile:this.profile()});
  },
  sendStart:function(){
    this.startSentAt=Date.now();
    this.sendMatch("start",{seed:this.seed,startAt:this.countdownEnd,
      host:this.profile(),matchFloor:this.matchFloor});
  },
  startHandshakeResend:function(){
    var self=this;
    clearInterval(this.handshakeTimer);
    this.handshakeTimer=setInterval(function(){
      if(self.isHost){
        if(self.guestReady&&!self.startAcked&&
           (self.state==="countdown"||self.state==="matched"))
          self.sendStart();
      }else if(self.state==="matched"||self.state==="rejoining"||
               self.state==="countdown"){
        if(self.state==="rejoining")
          self.sendMatch("rejoin",{profile:self.profile(),role:"guest"});
        else if(self.state==="countdown")
          self.sendMatch("start-ack",{});
        else self.sendReady();
      }
    },COOP_HANDSHAKE_MS);
  },
  joinMatchChannel:function(){
    var client=window.Account&&Account.client;
    if(!client)return;
    var topic="coop-match-"+this.matchId;
    if(this.matchChannel&&this.matchChannelTopic===topic)return;
    this.leaveLobby();
    var me=this.profile(), self=this;
    var ch=client.channel(topic,{config:{presence:{key:me.userId}}});
    this.matchChannel=ch; this.matchChannelTopic=topic;
    ch.on("presence",{event:"sync"},function(){
      self.onMatchPresenceSync();
    });
    ch.on("presence",{event:"join"},function(msg){
      var joined=(msg&&msg.newPresences)||[];
      var isPartner=joined.some(function(e){
        return e&&e.profile&&self.partnerId()&&
          e.profile.userId===self.partnerId();});
      if(isPartner){
        self.touchPartner();
        /* Parceiro entrou na sala: cutuca o handshake dele. */
        if(self.isHost&&!self.guestReady&&
           (self.state==="inviting"||self.state==="matched"))
          self.sendMatch("hello",{});
        if(self.isHost&&self.state==="playing"&&!self.isBot)
          self.broadcastState();
        if(!self.isHost&&(self.state==="matched"||self.state==="rejoining"))
          self.sendReady();
      }
    });
    ch.on("presence",{event:"leave"},function(msg){
      var left=(msg&&msg.leftPresences)||[];
      var isPartner=left.some(function(e){
        return e&&e.profile&&self.partnerId()&&
          e.profile.userId===self.partnerId();});
      if(isPartner){
        self.partnerPresent=false;
        self.partnerLeftAt=Date.now();
      }
    });
    ch.on("broadcast",{event:"hello"},function(msg){
      if(!self.validMsg(msg&&msg.payload))return;
      self.touchPartner();
      if(!self.isHost&&self.state==="matched")self.sendReady();
      if(!self.isHost&&self.state==="rejoining")
        self.sendMatch("rejoin",{profile:self.profile(),role:"guest"});
    });
    ch.on("broadcast",{event:"abort"},function(msg){
      if(!self.validMsg(msg&&msg.payload))return;
      /* O outro lado cancelou antes de começar. */
      if(self.state==="matched"||self.state==="countdown"){
        if(self.state==="countdown"){
          clearInterval(self.countdownTimer); self.countdownTimer=null;
          clearInterval(self.handshakeTimer); self.handshakeTimer=null;
          self.state="matched";
        }
        if(Date.now()>=self.searchDeadline)
          self.searchDeadline=Date.now()+8000;
        self.failMatched();
      }else if(self.state==="inviting"){
        clearTimeout(self.friendInviteTimer);
        self.friendInviteTimer=null;
        self.state="idle"; self.cleanup(); self.hideSearch();
        toast("👥 Seu amigo não pôde jogar agora.");
        if(window.PhaseModal)PhaseModal.openCoop(self.floor);
      }
    });
    ch.on("broadcast",{event:"ready"},function(msg){
      var p=msg&&msg.payload;
      if(!self.isHost||!self.validMsg(p))return;
      if(self.state!=="matched"&&self.state!=="inviting"&&
         self.state!=="countdown"&&self.state!=="playing")return;
      self.touchPartner();
      if(p.profile&&p.profile.userId&&
         (!self.partnerId()||p.profile.userId===self.partnerId()))
        self.partner=p.profile;
      if(self.state==="playing"){
        /* Convidado voltou/recarregou: manda o estado na hora. */
        self.sendMatch("resume",{seed:self.seed,
          matchFloor:self.matchFloor,host:self.profile()});
        self.broadcastState();
        return;
      }
      clearTimeout(self.friendInviteTimer); self.friendInviteTimer=null;
      clearInterval(self.inviteResendTimer); self.inviteResendTimer=null;
      if(!self.guestReady){
        self.guestReady=true;
        self.countdownEnd=Date.now()+3500;
        self.handshakeDeadline=Date.now()+20000;
        self.saveSession();
        self.sendStart();
        self.beginCountdown(self.countdownEnd);
        self.startHandshakeResend();
      }else if(!self.startAcked){
        self.sendStart();
      }
    });
    ch.on("broadcast",{event:"start"},function(msg){
      var p=msg&&msg.payload;
      if(self.isHost||!self.validMsg(p))return;
      if(self.state!=="matched"&&self.state!=="countdown"&&
         self.state!=="rejoining"&&self.state!=="playing")return;
      self.touchPartner();
      self.sendMatch("start-ack",{});
      if(self.state==="playing")return;
      self.seed=p.seed>>>0;
      if(p.host)self.partner=p.host;
      if(p.matchFloor){self.matchFloor=p.matchFloor;self.floor=p.matchFloor;}
      self.saveSession();
      if(self.state==="matched"||self.state==="rejoining"){
        clearTimeout(self.rejoinTimer); self.rejoinTimer=null;
        self.beginCountdown(p.startAt||Date.now()+3000);
      }else if(self.state==="countdown"&&p.startAt&&
               Math.abs(p.startAt-self.countdownEnd)>400){
        /* Anfitrião adiou o início esperando confirmação. */
        self.countdownEnd=p.startAt;
      }
    });
    ch.on("broadcast",{event:"start-ack"},function(msg){
      if(!self.isHost||!self.validMsg(msg&&msg.payload))return;
      self.touchPartner();
      self.startAcked=true;
    });
    ch.on("broadcast",{event:"ping"},function(msg){
      if(!self.validMsg(msg&&msg.payload))return;
      self.touchPartner();
      /* Convidado voltou e o anfitrião já terminou: reenvia o fim. */
      if(self.isHost&&self.state==="finished"&&self.lastResult)
        self.sendResult(self.lastResult);
    });
    ch.on("broadcast",{event:"rejoin"},function(msg){
      var p=msg&&msg.payload;
      if(!self.validMsg(p))return;
      self.touchPartner();
      if(p.profile&&p.profile.userId===self.partnerId())
        self.partner=p.profile;
      if(self.isHost&&self.state==="playing"&&!self.isBot){
        /* Convidado recarregou: volta direto p/ a mesma partida. */
        self.sendMatch("resume",{seed:self.seed,
          matchFloor:self.matchFloor,host:self.profile()});
        self.broadcastState();
      }else if(!self.isHost&&self.onlineGuest&&
               self.state==="playing"&&self.lastSnapshot){
        /* Anfitrião recarregou: devolve o último estado p/ ele
           reconstruir a simulação e continuar comandando. */
        self.sendMatch("host-resume",{snapshot:self.lastSnapshot,
          guest:self.profile()});
      }else if(self.isHost&&(self.state==="inviting"||
               self.state==="matched")){
        self.sendMatch("hello",{});
      }
    });
    ch.on("broadcast",{event:"resume"},function(msg){
      var p=msg&&msg.payload;
      if(self.isHost||!self.validMsg(p))return;
      self.touchPartner();
      if(p.host)self.partner=p.host;
      if(p.matchFloor){self.matchFloor=p.matchFloor;self.floor=p.matchFloor;}
      if(p.seed!=null)self.seed=p.seed>>>0;
      if(self.state==="rejoining"||self.state==="matched"){
        clearTimeout(self.rejoinTimer); self.rejoinTimer=null;
        clearInterval(self.handshakeTimer); self.handshakeTimer=null;
        self.startMatch();
        if(self.pendingResumeSnapshot){
          var snap=self.pendingResumeSnapshot;
          self.pendingResumeSnapshot=null;
          self.applySnapshot(snap);
        }
        toast("✅ Você voltou para a partida — sincronizado!");
      }
    });
    ch.on("broadcast",{event:"host-resume"},function(msg){
      var p=msg&&msg.payload;
      if(!self.isHost||!self.validMsg(p))return;
      self.touchPartner();
      if(p.guest)self.partner=p.guest;
      if(self.state==="rejoining"&&p.snapshot){
        clearTimeout(self.rejoinTimer); self.rejoinTimer=null;
        clearInterval(self.handshakeTimer); self.handshakeTimer=null;
        self.resumeAsHost(p.snapshot);
      }
    });
    ch.on("broadcast",{event:"state"},function(msg){
      /* Só o convidado recebe o estado do mapa único do anfitrião. */
      if(self.isHost||self.isBot)return;
      var p=msg&&msg.payload;
      if(!self.validMsg(p))return;
      self.touchPartner();
      if(self.state==="rejoining"||self.state==="matched"){
        /* Snapshot chegou antes do "resume": guarda e entra. */
        self.pendingResumeSnapshot=p;
        if(self.state==="rejoining"){
          clearTimeout(self.rejoinTimer); self.rejoinTimer=null;
          clearInterval(self.handshakeTimer); self.handshakeTimer=null;
          self.startMatch();
          var snap=self.pendingResumeSnapshot;
          self.pendingResumeSnapshot=null;
          self.applySnapshot(snap);
          toast("✅ Você voltou para a partida — sincronizado!");
        }
        return;
      }
      self.applySnapshot(p);
    });
    ch.on("broadcast",{event:"action"},function(msg){
      /* Só o anfitrião aplica as ações do convidado no lote dele. */
      if(!self.isHost||self.isBot)return;
      var p=msg&&msg.payload;
      if(!self.validMsg(p))return;
      self.touchPartner();
      self.applyPartnerAction(p);
    });
    ch.on("broadcast",{event:"wave"},function(msg){
      var p=msg&&msg.payload;
      if(!self.validMsg(p))return;
      self.touchPartner();
      if(self.state==="playing"&&G&&!G.over&&self.onlineGuest){
        self.wave=p.n; self.waveActive=true;
        G.wave=p.n; G.waveActive=true; G.nextWaveTimer=0;
        sfx("wave"); updateHUD(); self.updatePanel();
      }
    });
    ch.on("broadcast",{event:"mana"},function(msg){
      if(self.validMsg(msg&&msg.payload))
        self.onPartnerMana(msg.payload);
    });
    ch.on("broadcast",{event:"victory"},function(msg){
      var p=msg&&msg.payload;
      if(!self.validMsg(p))return;
      self.touchPartner();
      self.sendMatch("result-ack",{});
      if(self.state==="playing"||self.state==="rejoining")
        self.finish(true,"cleared",true,p);
    });
    ch.on("broadcast",{event:"defeat"},function(msg){
      var p=msg&&msg.payload;
      if(!self.validMsg(p))return;
      self.touchPartner();
      self.sendMatch("result-ack",{});
      if(self.state==="playing"||self.state==="rejoining")
        self.finish(false,(p&&p.reason)||"hearts",true,p);
    });
    ch.on("broadcast",{event:"result-ack"},function(msg){
      if(!self.validMsg(msg&&msg.payload))return;
      self.touchPartner();
      clearInterval(self.resultResendTimer);
      self.resultResendTimer=null;
    });
    ch.subscribe(function(status){
      if(status==="SUBSCRIBED"){
        self.joinAttempts=0;
        ch.track({profile:self.profile(),matchId:self.matchId,
          role:self.isHost?"host":"guest"});
        self.onMatchPresenceSync();
        if(!self.isHost&&self.state==="matched"){
          self.sendReady();
          self.startHandshakeResend();
        }else if(self.state==="rejoining"){
          self.sendMatch("rejoin",{profile:self.profile(),
            role:self.isHost?"host":"guest"});
        }else if(self.isHost&&self.guestReady&&!self.startAcked){
          self.sendStart();
        }
      }else if(status==="CHANNEL_ERROR"||status==="TIMED_OUT"||
               status==="CLOSED"){
        if(self.state==="playing"||self.state==="countdown"||
           self.state==="matched"||self.state==="inviting"||
           self.state==="rejoining")
          self.retryJoinMatchChannel();
      }
    });
  },
  onMatchPresenceSync:function(){
    if(!this.matchChannel)return;
    var state=this.matchChannel.presenceState()||{};
    var pid=this.partnerId(), present=false;
    Object.keys(state).forEach(function(key){
      (state[key]||[]).forEach(function(entry){
        if(entry&&entry.profile&&pid&&entry.profile.userId===pid)
          present=true;
      });
    });
    if(present)this.touchPartner();
    else if(this.partnerPresent){
      this.partnerPresent=false;
      if(!this.partnerLeftAt)this.partnerLeftAt=Date.now();
    }
  },
  retryJoinMatchChannel:function(){
    if(this.joinAttempts>=3)return;
    this.joinAttempts++;
    var self=this, matchId=this.matchId;
    var old=this.matchChannel;
    this.matchChannel=null; this.matchChannelTopic=null;
    var again=function(){
      if(self.matchId!==matchId)return;
      if(self.state==="playing"||self.state==="countdown"||
         self.state==="matched"||self.state==="inviting"||
         self.state==="rejoining")
        self.joinMatchChannel();
    };
    if(old&&window.Account&&Account.client){
      try{
        var r=Account.client.removeChannel(old);
        if(r&&r.then)r.then(again,again);
        else setTimeout(again,600);
      }catch(e){setTimeout(again,600);}
    }else setTimeout(again,600);
  },
  beginCountdown:function(startAt){
    if(this.state==="playing")return;
    this.state="countdown";
    this.countdownEnd=startAt;
    clearInterval(this.searchTimer); this.searchTimer=null;
    clearTimeout(this.matchedTimer); this.matchedTimer=null;
    clearInterval(this.countdownTimer);
    var partner=this.partner, self=this;
    var tick=function(){
      var left=Math.max(0,Math.ceil((self.countdownEnd-Date.now())/1000));
      self.showSearch("🤝 "+partner.name+" · "+coopFloorLabel(self.matchFloor)+
        (left>0?" — a defesa começa em "+left+"s…":" — valendo!"));
      if(left>0)return;
      /* Anfitrião só começa com o ack do convidado; sem ack, adia
         e reenvia o start (convite aceito nunca vira partida solo). */
      if(self.isHost&&!self.isBot&&self.guestReady&&!self.startAcked){
        if(Date.now()>self.handshakeDeadline){
          clearInterval(self.countdownTimer); self.countdownTimer=null;
          clearInterval(self.handshakeTimer); self.handshakeTimer=null;
          self.state="idle"; self.cleanup(); self.hideSearch();
          self.clearSession();
          toast("⏳ Seu parceiro não confirmou a partida — tente de novo.");
          if(window.PhaseModal)PhaseModal.openCoop(self.floor);
          return;
        }
        self.countdownEnd=Date.now()+2000;
        self.sendStart();
        return;
      }
      clearInterval(self.countdownTimer); self.countdownTimer=null;
      clearInterval(self.handshakeTimer); self.handshakeTimer=null;
      self.startMatch();
    };
    this.countdownTimer=setInterval(tick,200); tick();
  },
  startBotMatch:function(note){
    if(this.state==="playing"||this.state==="countdown")return;
    clearInterval(this.searchTimer); this.searchTimer=null;
    clearTimeout(this.matchedTimer); this.matchedTimer=null;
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
    if(this.state==="playing"||this.state==="finished")return;
    if((this.state==="matched"||this.state==="countdown"||
        this.state==="inviting")&&!this.isBot)
      this.sendMatch("abort",{});
    this.state="idle";
    this.clearSession();
    this.cleanup(); this.resetOnlineState();
    this.hideSearch();
    toast("Busca de parceiro cancelada.");
  },

  /* ----- convite de amigo (Cooperativo) -----
     Anfitrião cria a partida e espera no canal dela; o convite vai
     pelo canal de amigos e vale 30s. Aceitar entra direto na mesma
     partida (sem busca aleatória); recusar/expirar volta para a
     tela de andares sem travar. */
  startFriendInvite:function(floor,friend){
    if(META.deck.length<5){
      toast("🎴 Deck incompleto: monte 5 na Coleção");
      showTab("collection"); return;
    }
    if(!window.Account||!Account.client||!Account.user||!friend){
      toast("👥 Convite precisa de conexão — use Buscar aleatório.");
      return;
    }
    ensureCoop();
    this.floor=coopIsInfinite(floor)&&coopInfiniteUnlocked()
      ?COOP_INFINITE_FLOOR
      :Math.max(1,Math.min(ensureCoop().unlocked,floor|0||1));
    this.matchFloor=this.floor;
    if(window.PhaseModal)PhaseModal.close();
    this.cleanup(); this.resetOnlineState(); this.clearSession();
    this.isBot=false; this.isHost=true;
    this.partner={userId:friend.user_id,name:friend.display_name,
      username:friend.username,deck:[],deckDisp:[]};
    this.sessionDeck=META.deck.slice();
    this.resultApplied=false; this.oppState=null; this.tookOver=false;
    this.matchId="c"+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
    this.seed=(Math.random()*4294967295)>>>0;
    this.friendInviteId=this.matchId;
    this.state="inviting";
    this.showSearch("👥 Convite enviado para "+friend.display_name+
      " · "+coopFloorLabel(this.matchFloor)+" — aguardando resposta…");
    this.joinMatchChannel();
    var me=this.profile();
    var invitePayload={
      inviteId:this.friendInviteId,
      to:friend.user_id,
      from:{userId:me.userId,name:me.name,username:Account.username()||""},
      floor:this.matchFloor,matchId:this.matchId,seed:this.seed,
      host:me,expiresAt:Date.now()+30000
    };
    var sent=window.Friends&&Friends.sendCoopInvite(invitePayload);
    if(sent){
      /* Reenvia até confirmar: broadcast perdido não vira bot. */
      var self2=this, invId=this.friendInviteId;
      clearInterval(this.inviteResendTimer);
      this.inviteResendTimer=setInterval(function(){
        if(self2.state==="inviting"&&self2.friendInviteId===invId&&
           !self2.guestReady){
          invitePayload.expiresAt=Date.now()+30000;
          if(window.Friends)Friends.sendCoopInvite(invitePayload);
        }else clearInterval(self2.inviteResendTimer);
      },3000);
    }
    if(!sent){
      this.state="idle"; this.cleanup(); this.hideSearch();
      toast("👥 Não consegui enviar o convite — use Buscar aleatório.");
      PhaseModal.openCoop(this.floor);
      return;
    }
    var self=this, inviteId=this.friendInviteId;
    clearTimeout(this.friendInviteTimer);
    this.friendInviteTimer=setTimeout(function(){
      if(self.state==="inviting"&&self.friendInviteId===inviteId){
        self.state="idle"; self.cleanup(); self.hideSearch();
        toast("⏳ "+friend.display_name+" não respondeu ao convite.");
        PhaseModal.openCoop(self.floor);
      }
    },35000);
  },
  acceptFriendInvite:function(payload){
    if(!payload||!payload.host)return;
    if(META.deck.length<5){
      toast("🎴 Deck incompleto: monte 5 na Coleção");
      if(window.Friends)Friends.declineCoopInvite(payload,"deck");
      showTab("collection"); return;
    }
    ensureCoop();
    this.floor=payload.floor;
    this.matchFloor=payload.floor;
    this.cleanup(); this.resetOnlineState();
    this.isBot=false; this.isHost=false;
    this.sessionDeck=META.deck.slice();
    this.partner=payload.host;
    this.matchId=payload.matchId;
    this.seed=payload.seed>>>0;
    this.resultApplied=false; this.oppState=null; this.tookOver=false;
    this.state="matched";
    this.showSearch("🤝 "+payload.host.name+" · "+
      coopFloorLabel(this.matchFloor)+" — conectando…");
    this.joinMatchChannel();
    var self=this, matchId=this.matchId;
    setTimeout(function(){
      if(self.state==="matched"&&self.matchId===matchId){
        self.state="idle"; self.cleanup(); self.hideSearch();
        toast("⏳ A partida do convite não respondeu — tente de novo.");
        PhaseModal.openCoop(self.floor);
      }
    },20000);
  },
  onFriendInviteDeclined:function(payload){
    if(this.state!=="inviting"||!payload||
       payload.inviteId!==this.friendInviteId)return;
    clearTimeout(this.friendInviteTimer); this.friendInviteTimer=null;
    this.state="idle"; this.cleanup(); this.hideSearch();
    toast(payload.reason==="expired"
      ?"⏳ O convite expirou sem resposta."
      :"👥 Seu amigo não pôde jogar agora.");
    PhaseModal.openCoop(this.floor);
  },

  /* ----- partida ----- */
  startMatch:function(){
    this.hideSearch();
    this.state="playing";
    this.resultApplied=false;
    this.onlineGuest=!this.isBot&&!this.isHost;
    this.partnerSim=null; this.lastSnapshot=null;
    this.oppState={hearts:COOP_SHARED_HEARTS,kills:0,damage:0,
      leaked:0,heals:0,cardLevels:[],units:[],hero:null};
    this.lastPartnerSeen=Date.now();
    this.wave=0; this.waveActive=false; this.nextWaveTimer=3;
    this.wavesSurvived=0; this.myHeals=0;
    this.partnerHeals=0; this.partnerLeaked=0;
    this.manaSeq=0; this.seenMana={}; this.actionSeq=0;
    this.sharedManaFromPartner=0; this.sharedManaToPartner=0;
    this.lastDisplayHearts=COOP_SHARED_HEARTS;
    this.lastMyLeaked=0; this.lastPartnerLeakedSync=0;
    var def=coopFloorDef(this.matchFloor);
    startBattle((this.matchFloor-1)%PHASES.length,"coop");
    if(!G||G.mode!=="coop"){this.state="idle";return;}
    /* 3 corações JUNTOS da dupla, no portão do meio. */
    G.lives=COOP_SHARED_HEARTS; G.maxLives=COOP_SHARED_HEARTS;
    var modifier=coopMonthlyModifier();
    if(modifier.startMana)G.mana+=modifier.startMana;
    G.coopModifier=modifier;
    G.wavesTotal=def.waves;
    G.coop={floor:this.matchFloor,partner:this.partner,isBot:this.isBot};
    this.showPanel();
    layoutBattleArena();
    G.hero.x=HERO_X; G.hero.y=HERO_Y;
    /* Bot aliado ou parceiro online (anfitrião simula): lote de
       cima do mapa único. Convidado recebe o estado do anfitrião. */
    if(this.isBot||this.isHost)
      this.makePartnerSim(this.partner,this.isBot,modifier);
    this.updatePanel(); updateHUD();
    toast("🤝 "+(def.infinite?"♾️ Andar Infinito"
        :"Estágio "+def.stage+" · Andar "+this.matchFloor)+
      " · mapa único: parceiro em cima, você embaixo · ❤️❤️❤️ da dupla");
    if(!this.isBot)this.saveSession();
    var self=this, tickN=0;
    clearInterval(this.heartbeatTimer);
    this.heartbeatTimer=setInterval(function(){
      if(self.state!=="playing")return;
      tickN++;
      /* Anfitrião manda snapshot; convidado manda ping. Ficar sem
         agir nunca conta como queda — só silêncio de verdade. */
      if(self.isHost&&!self.isBot)self.broadcastState();
      else if(self.onlineGuest&&tickN%(COOP_PING_MS/COOP_SNAPSHOT_MS)===0)
        self.sendMatch("ping",{wave:self.wave});
      if(self.isBot)return;
      var silence=Date.now()-self.lastPartnerSeen;
      if(silence>COOP_WARN_MS&&!self.partnerWarned){
        self.partnerWarned=true;
        toast("⏳ Conexão com "+((self.partner&&self.partner.name)||"o parceiro")+
          " instável — aguardando reconexão…");
      }
      if(coopShouldTakeover(Date.now(),self.lastPartnerSeen,
           self.partnerPresent))
        self.botTakeover();
    },COOP_SNAPSHOT_MS);
    this.broadcastState();
  },
  makePartnerSim:function(profile,ai,modifier){
    var self=this;
    this.partnerSim=new BotSim(profile,this.seed,{
      onKillReward:function(reward){
        /* Parceiro matou (inclusive monstro do seu fluxo): metade
           arredondada p/ baixo vem para você, ele fica com o
           resto — total sem duplicar. */
        var split=coopSplitMana(reward);
        if(self.state==="playing"&&G&&!G.over&&split.partner>0){
          gainMana(split.partner);
          self.sharedManaFromPartner+=split.partner;
          addFloat(360,COOP_MID_Y-58,"🤝 +✨"+split.partner+" do parceiro",
            "#7bf0a8",14);
          updateHUD();
        }
        return split.killer;
      },
      onDefeat:function(){
        if(self.state==="playing"&&G&&!G.over&&self.sharedHearts()<=0)
          self.finish(false,"hearts");
      }
    });
    var sim=this.partnerSim;
    sim.arena=profile.arena||10;
    sim.guardianMode="coop";
    sim.coopUnified=true;      /* lote de cima do mapa único */
    sim.manual=!ai;            /* online: humano comanda o lote */
    sim.enemies=G.enemies;     /* monstros compartilhados */
    sim.spawnQueue=[];
    sim.hearts=COOP_SHARED_HEARTS;
    sim.time=G.time; sim.timeline=G.time;
    /* Começa com 2 unidades, como o jogador. */
    if(Object.keys(sim.board).length<2){
      var empties=sim.emptyCells();
      if(empties.length){
        var cell=pick(empties);
        sim.place(cell[0],cell[1],pick(profile.deck),0);
      }
    }
    if(!ai){
      /* Parceiro humano: mesma mana inicial de um jogador. */
      sim.mana=MANA_START+((profile.equip&&profile.equip.startMana)||0);
    }
    if(modifier&&modifier.startMana)sim.mana+=modifier.startMana;
    this.lastPartnerLeakedSync=0;
    this.lastDisplayHearts=COOP_SHARED_HEARTS;
    return sim;
  },
  /* Anfitrião recarregou: reconstrói a simulação a partir do
     último snapshot que o convidado guardou e volta a comandar —
     mesma partida, mesma onda, sem bot no lugar de ninguém. */
  resumeAsHost:function(snap){
    if(!snap||snap.v!==2)return;
    this.isBot=false; this.isHost=true; this.onlineGuest=false;
    this.startMatch();
    if(this.state!=="playing"||!G||!this.partnerSim)return;
    this.snapshotSeq=snap.seq||0;
    this.lastSnapshot=snap;
    this.wave=snap.wave||0; this.waveActive=!!snap.waveActive;
    this.nextWaveTimer=snap.nextWaveTimer||0;
    this.wavesSurvived=snap.wavesSurvived||0;
    G.time=snap.time||0; G.wave=this.wave;
    G.waveActive=this.waveActive; G.nextWaveTimer=this.nextWaveTimer;
    G.wavesSurvived=this.wavesSurvived; G.waveTotal=snap.waveTotal||0;
    if(snap.themePhase!=null)G.themePhase=snap.themePhase;
    G.lives=snap.hearts; G.maxLives=COOP_SHARED_HEARTS;
    this.lastDisplayHearts=snap.hearts;
    var host=snap.host||{}, guest=snap.partner||{}, sim=this.partnerSim;
    var fillBoard=function(units,profile){
      var board={};
      (units||[]).forEach(function(u){
        var nu={c:u.c,r:u.r,species:u.species,stage:u.stage,cool:0.3,
          pop:u.pop||0,iceSign:!!u.iceSign,iceKing:!!u.iceKing,lord:!!u.lord,empoweredUntil:u.empowered?G.time+5:0,empowerKind:u.empowered?"base":null,infectedUntil:u.infected?G.time+5:0,powerOrbs:u.powerOrbs||0,equilibriumSphereUntil:u.equilibriumSphere?G.time+5:0,
          blessFxUntil:u.blessFx?G.time+1:0,mimeCopy:u.mimeCopy?{level:7,cardLevel:1,reduction:0.27}:null,engineerShield:u.engineerShield||0,engineerAreaUntil:u.engineerArea?G.time+1:0,engineerRateUntil:u.engineerRate?G.time+1:0,zapdosCharges:u.zapdosCharges||0,zapdosExtra:!!u.zapdosExtra,celebiFairy:!!u.celebiFairy,celebiGolden:!!u.celebiGolden,
          heroBubbleUntil:u.heroBubble?G.time+2:0,
        heroBubbleKind:u.heroBubble||null,
        frozenUntil:u.frozen?G.time+1:0,
        iceFrozen:!!(u.iceFrozen||u.petrified),
        cursedUntil:u.cursed?G.time+2:0,
        slimeUntil:u.slime?G.time+2:0,
          swapCdUntil:G.time+(u.swapCdIn||0),xatuUntil:u.xatuIn?G.time+u.xatuIn:0,xatuDemote:u.xatuDemote||1,stunUntil:u.debuffStun?G.time+1:0,curseUntil:u.debuffCurse?G.time+2:0,charmUntil:u.debuffCharm?G.time+2:0};
        initArticunoUnit(nu,profile
          ?botTalentBonuses(profile,u.species)
          :talentBonuses(u.species),G.time);
        nu.iceSign=!!u.iceSign; nu.iceKing=!!u.iceKing;
        initZapdosUnit(nu);
        initZubatUnit(nu,G.time,1);
        nu.lord=!!u.lord;
        initMewtwoUnit(nu,profile?botTalentBonuses(profile,u.species)
          :talentBonuses(u.species));
        nu.powerOrbs=u.powerOrbs||0;
        nu.oracle=!!u.oracle;nu.xerneasInvokedId=u.invokedId||0;
        nu._xerneasAppeared=true;
        board[nu.c+","+nu.r]=nu;
      });
      return board;
    };
    G.board=fillBoard(host.units,null);
    sim.board=fillBoard(guest.units,this.partner);
    G.mana=host.mana||0; G.summons=host.summons||0;
    G.kills=host.kills||0; G.totalDamage=host.damage||0;
    G.leaked=host.leaked||0; this.myHeals=host.heals||0;
    (this.sessionDeck||META.deck).forEach(function(idx,i){
      G.cardLevels[idx]=(host.cardLevels||[])[i]||1;
    });
    sim.mana=guest.mana||0; sim.summons=guest.summons||0;
    sim.kills=guest.kills||0; sim.totalDamage=guest.damage||0;
    this.partnerLeaked=guest.leaked||0;
    this.partnerHeals=guest.heals||0;
    ((this.partner&&this.partner.deck)||[]).forEach(function(idx,i){
      sim.cardLevels[idx]=(guest.cardLevels||[])[i]||1;
    });
    sim.hearts=snap.hearts; sim.leaked=this.partnerLeaked;
    sim.time=G.time; sim.timeline=G.time; sim.enemies=G.enemies;
    if(host.hero){G.hero.abilityCd=host.hero.abilityCd||0;
      G.hero.pop=host.hero.pop||0;}
    if(guest.hero){sim.hero.abilityCd=guest.hero.abilityCd||0;
      sim.hero.pop=guest.hero.pop||0;}
    if(host.moltres&&G.moltres){
      G.moltres.souls=host.moltres.souls||0;
      G.moltres.cdUntil=G.time+(host.moltres.cdIn||0);
      G.moltres.buffUntil=G.time+(host.moltres.buffIn||0);
    }
    if(guest.moltres&&sim.moltres){
      sim.moltres.souls=guest.moltres.souls||0;
      sim.moltres.cdUntil=G.time+(guest.moltres.cdIn||0);
      sim.moltres.buffUntil=G.time+(guest.moltres.buffIn||0);
    }
    G.zapdos=restoreZapdosState(host.zapdos,META.deck,G.time);
    G.mewtwo=restoreMewtwoState(host.mewtwo,META.deck,G.time);
    sim.mewtwo=restoreMewtwoState(guest.mewtwo,
      (this.partner&&this.partner.deck)||[],G.time);
    sim.zapdos=restoreZapdosState(guest.zapdos,
      (this.partner&&this.partner.deck)||[],G.time);
    if(!G.xerneas)G.xerneas=createXerneasState(META.deck);
    xerneasRestoreSnapshot(G.xerneas,host.xerneas,G.time);
    if(!sim.xerneas)sim.xerneas=createXerneasState(sim.profile.deck);
    xerneasRestoreSnapshot(sim.xerneas,guest.xerneas,G.time);
    sim._xerneasInitialPending=false;
    var fillGuardians=function(list){
      return (list||[]).map(function(g){
        return {until:G.time+(g.left||0),cool:0.2,swift:!!g.swift,
          dmg:800,rate:g.swift?1.6:1.1,pop:g.pop||0,seed:g.seed||1,
          atkAt:g.atkAgo!=null?G.time-g.atkAgo:undefined,
          atkDx:g.atkDx||0,atkDy:g.atkDy||0,atkKind:"fury"};
      });
    };
    G.guardians=fillGuardians(host.guardians);
    sim.guardians=fillGuardians(guest.guardians);
    G.enemies=(snap.enemies||[]).map(function(e){
      var ne={side:e.side||"player",type:e.type,name:e.name,dex:e.dex,
        kind:e.kind,hp:e.hp,maxHp:e.maxHp,speed:e.speed,
        reward:e.reward,leak:e.leak,size:e.size,dist:e.dist,x:0,y:0,
        slowUntil:0,slowFactor:1,stunUntil:0,vulnUntil:0,
        vulnStacks:0,vulnRate:0.08,dots:[],wob:e.wob||0,
        flash:e.flash||0,dead:false,icons:e.icons||"",
        miniKind:e.miniKind||null,
        abilityIcon:e.abilityIcon||null,
        abilityShort:e.abilityShort||null,
        spawnedAt:G.time-(e.spawnedAgo||0)};
      initFrostEnemy(ne);
      ne.frostStacks=e.frostStacks||0;
      ne.frostUntil=ne.frostStacks?G.time+2:0;
      ne.iceShieldUntil=e.iceShield?G.time+2:0;
      ne.iceArmorBreakUntil=e.iceArmorBreak?G.time+2:0;
      var pos=enemyPos(ne); ne.x=pos.x; ne.y=pos.y;
      return ne;
    });
    sim.enemies=G.enemies;
    if(this.waveActive&&snap.spawnQueueCount>0){
      var specs=coopWaveSpecs(this.matchFloor,this.wave,this.seed);
      var queue=[];
      specs.forEach(function(sp){
        queue.push(Object.assign({},sp,{side:"player"}));
        queue.push(Object.assign({},sp,{side:"partner"}));
      });
      G.spawnQueue=queue.slice(-snap.spawnQueueCount);
    }else G.spawnQueue=[];
    this.lastMyLeaked=G.leaked;
    this.lastPartnerLeakedSync=this.partnerLeaked;
    this.sharedManaToPartner=snap.sharedToPartner||0;
    this.sharedManaFromPartner=snap.sharedFromPartner||0;
    this.touchPartner();
    this.saveSession();
    this.broadcastState();
    this.updatePanel(); updateHUD();
    toast("✅ Você voltou para a partida — sincronizado!");
  },
  botTakeover:function(){
    if(this.isBot||this.state!=="playing"||!G||G.over)return;
    this.tookOver=true;
    this.clearSession();
    if(this.onlineGuest){
      /* Anfitrião caiu: o lote de cima vira bot aliado a partir do
         último estado recebido e você assume a simulação. */
      var snap=this.lastSnapshot;
      var profile=this.partner||coopBotProfile(this.matchFloor);
      if(!profile.talents)profile.talents={};
      if(!profile.equip)profile.equip=normalizeEquipmentBonuses(null);
      profile.arena=coopIsInfinite(this.matchFloor)?10
        :coopStageOfFloor(this.matchFloor).stage*2;
      profile.name=profile.name+" (Bot aliado)";
      this.partner=profile;
      this.isBot=true; this.isHost=true; this.onlineGuest=false;
      var sim=this.makePartnerSim(profile,true,null);
      if(snap&&snap.host){
        var host=snap.host;
        sim.board={};
        (host.units||[]).forEach(function(u){
          var nu={c:u.c,r:2-u.r,species:u.species,stage:u.stage,
            cool:rand(0,0.3),pop:u.pop||0,
            iceSign:!!u.iceSign,iceKing:!!u.iceKing,lord:!!u.lord,
            empoweredUntil:u.empowered?G.time+5:0,
            empowerKind:u.empowered?"base":null,
            infectedUntil:u.infected?G.time+5:0,
            powerOrbs:u.powerOrbs||0,
            equilibriumSphereUntil:u.equilibriumSphere?G.time+5:0,
            blessFxUntil:u.blessFx?G.time+1:0,mimeCopy:u.mimeCopy?{level:7,cardLevel:1,reduction:0.27}:null,engineerShield:u.engineerShield||0,engineerAreaUntil:u.engineerArea?G.time+1:0,engineerRateUntil:u.engineerRate?G.time+1:0,zapdosCharges:u.zapdosCharges||0,zapdosExtra:!!u.zapdosExtra,celebiFairy:!!u.celebiFairy,celebiGolden:!!u.celebiGolden,
            frozenUntil:u.frozen?G.time+1:0,
            iceFrozen:!!(u.iceFrozen||u.petrified),
            cursedUntil:u.cursed?G.time+2:0,
            slimeUntil:u.slime?G.time+2:0,
            swapCdUntil:G.time+(u.swapCdIn||0),xatuUntil:u.xatuIn?G.time+u.xatuIn:0,xatuDemote:u.xatuDemote||1,stunUntil:u.debuffStun?G.time+1:0,curseUntil:u.debuffCurse?G.time+2:0,charmUntil:u.debuffCharm?G.time+2:0};
          initArticunoUnit(nu,botTalentBonuses(profile,u.species),G.time);
          nu.iceSign=!!u.iceSign; nu.iceKing=!!u.iceKing;
          initZapdosUnit(nu);
          initZubatUnit(nu,G.time,1);
          nu.lord=!!u.lord;
          initMewtwoUnit(nu,botTalentBonuses(profile,u.species));
          nu.powerOrbs=u.powerOrbs||0;
          nu.oracle=!!u.oracle;nu.xerneasInvokedId=u.invokedId||0;
          nu._xerneasAppeared=true;
          sim.board[nu.c+","+nu.r]=nu;
        });
        sim.mana=(host.mana||0)+300;
        sim.summons=host.summons||0;
        sim.totalDamage=host.damage||0;
        sim.kills=host.kills||0;
        sim.leaked=host.leaked||0;
        (profile.deck||[]).forEach(function(idx,i){
          sim.cardLevels[idx]=(host.cardLevels||[])[i]||1;
        });
        if(host.hero)sim.hero.abilityCd=host.hero.abilityCd||0;
        if(host.moltres&&sim.moltres){
          sim.moltres.souls=host.moltres.souls||0;
          sim.moltres.cdUntil=G.time+(host.moltres.cdIn||0);
          sim.moltres.buffUntil=G.time+(host.moltres.buffIn||0);
        }
        sim.zapdos=restoreZapdosState(host.zapdos,profile.deck,G.time);
        sim.mewtwo=restoreMewtwoState(host.mewtwo,profile.deck,G.time);
        if(!sim.xerneas)sim.xerneas=createXerneasState(profile.deck);
        xerneasRestoreSnapshot(sim.xerneas,host.xerneas,G.time);
        sim._xerneasInitialPending=false;
        sim.guardians=(host.guardians||[]).map(function(g){
          return {until:G.time+(g.left||0),cool:0.2,swift:!!g.swift,
            dmg:800,rate:g.swift?1.6:1.1,pop:0,seed:rand(0,6.28)};
        });
        /* Fila restante reconstruída pela seed (mesmas specs). */
        if(this.waveActive&&snap.spawnQueueCount>0){
          var specs=coopWaveSpecs(this.matchFloor,this.wave,this.seed);
          var queue=[];
          specs.forEach(function(sp){
            queue.push(Object.assign({},sp,{side:"partner"}));
            queue.push(Object.assign({},sp,{side:"player"}));
          });
          G.spawnQueue=queue.slice(-snap.spawnQueueCount);
        }
      }else sim.mana+=300;
      sim.enemies=G.enemies;
      this.leaveMatchChannel();
      toast("🤝 Parceiro saiu — bot aliado assumiu o lote dele");
      this.oppDeckSig=""; this.updatePanel(); updateHUD();
      return;
    }
    /* Anfitrião: o lote do parceiro já é simulado aqui; o bot só
       passa a comandar as decisões dele. */
    this.isBot=true;
    if(this.partnerSim){
      this.partnerSim.manual=false;
      this.partnerSim.mana+=300;
    }
    if(this.partner&&this.partner.name.indexOf("(Bot aliado)")<0)
      this.partner.name=this.partner.name+" (Bot aliado)";
    this.leaveMatchChannel();
    toast("🤝 Parceiro saiu — bot aliado assumiu o lote dele");
    this.oppDeckSig=""; this.updatePanel();
  },
  /* 3 corações JUNTOS: 3 − vazamentos dos dois fluxos + curas dos
     dois, com teto de 3. G.lives é só a exibição desse número. */
  sharedHearts:function(){
    var leaked=(G?G.leaked:0)+this.partnerLeaked;
    var heals=this.myHeals+this.partnerHeals;
    return Math.max(0,Math.min(COOP_SHARED_HEARTS,
      COOP_SHARED_HEARTS-leaked+heals));
  },
  syncSharedHearts:function(){
    if(!G||this.onlineGuest)return;
    var last=this.lastDisplayHearts==null?COOP_SHARED_HEARTS
      :this.lastDisplayHearts;
    /* Vazamento de qualquer fluxo baixa G.lives; cura do jogador
       sobe G.lives e cura do parceiro sobe partnerSim.hearts.
       Separar assim evita contar vazamento do parceiro como cura. */
    var leakDelta=(G.leaked-(this.lastMyLeaked||0))+
      (this.partnerLeaked-(this.lastPartnerLeakedSync||0));
    var myDelta=(G.lives-last)+leakDelta;
    if(myDelta>0)this.myHeals+=myDelta;
    this.lastMyLeaked=G.leaked;
    if(this.partnerSim){
      var partnerDelta=this.partnerSim.hearts-last;
      if(partnerDelta>0)this.partnerHeals+=partnerDelta;
      this.lastPartnerLeakedSync=this.partnerLeaked;
      this.partnerSim.leaked=this.partnerLeaked;
    }
    var shared=this.sharedHearts();
    G.lives=shared;
    if(this.partnerSim)this.partnerSim.hearts=shared;
    this.lastDisplayHearts=shared;
  },
  /* Você matou (inclusive monstro do parceiro): metade p/ você,
     metade p/ parceiro — sem duplicar. */
  onLocalKill:function(reward){
    var split=coopSplitMana(reward);
    gainMana(split.killer);
    if(split.partner>0){
      this.sharedManaToPartner+=split.partner;
      if(this.partnerSim)this.partnerSim.gainMana(split.partner);
    }
    return split;
  },
  /* Dano contínuo do parceiro finalizou: ele é o matador na
     divisão de mana e no dano da dupla. */
  onPartnerDotKill:function(e){
    if(!e||e.dead)return;
    e.dead=true;
    this.coopBossDeath(e);
    if(this.partnerSim){
      this.partnerSim.kills++;
      this.partnerSim.gainMana(this.partnerSim.cb&&
        this.partnerSim.cb.onKillReward
        ?this.partnerSim.cb.onKillReward(e.reward):e.reward);
      if(this.partnerSim.hero.equip&&this.partnerSim.hero.equip.killMana>0)
        this.partnerSim.gainMana(Math.round(e.reward*
          this.partnerSim.hero.equip.killMana));
      if(e.guardian&&e.guardianDemote)
        demoteRandomUnit(this.partnerSim.board);
    }
    burstFx(G.particles,e.x,e.y,attackStyleFor(null,e.type,e.type),
      (e.kind==="boss"||e.kind==="miniboss")?34:12,{speed:220,size:6});
    if(e.kind==="boss"||e.kind==="miniboss"){
      ringFx(G.particles,e.x,e.y,attackStyleFor(null,e.type,e.type),58);
      addFloat(e.x,e.y-34,(e.kind==="boss"?"👑 ":"⭐ ")+e.name+
        " derrotado!","#ffc93c",17);
      G.shake=e.kind==="boss"?8:5;
    }
    updateHUD();
  },
  onPartnerMana:function(payload){
    /* Compatibilidade: a mana online agora vai no estado completo. */
    if(!payload||this.state!=="playing"||!G||G.over||this.partnerSim)return;
    if(payload.id&&this.seenMana[payload.id])return;
    if(payload.id)this.seenMana[payload.id]=true;
    var amount=Math.max(0,Math.min(200,payload.amount|0));
    if(!amount)return;
    gainMana(amount);
    this.sharedManaFromPartner+=amount;
    this.lastPartnerSeen=Date.now();
    addFloat(360,COOP_MID_Y-58,"🤝 +✨"+amount+" do parceiro","#7bf0a8",14);
    updateHUD();
  },
  onLocalLeak:function(e){
    /* Chefe alcançou o portal: as pedras de gelo dele derretem. */
    if(e&&e.coopAbilityIds&&typeof coopReleaseIceFrozen==="function")
      coopReleaseIceFrozen(this.coopBossSide(e.side||"player"),e);
    this.syncSharedHearts();
    this.broadcastState();
    this.updatePanel();
  },
  mapCleared:function(){
    return this.waveActive&&G&&!G.spawnQueue.length&&
      !G.enemies.some(function(e){return !e.dead;});
  },
  myCleared:function(){return this.mapCleared();},
  partnerCleared:function(){return this.mapCleared();},
  startWave:function(n){
    if(this.state!=="playing"||!G||G.over||this.waveActive||
       this.onlineGuest)return;
    var def=coopFloorDef(this.matchFloor);
    if(n<1||(!def.infinite&&n>def.waves)||n<=this.wave)return;
    this.wave=n; this.waveActive=true;
    G.wave=n; G.waveActive=true; G.spawnTimer=0;
    G.themePhase=(this.matchFloor-1+Math.floor((n-1)/4))%PHASES.length;
    var specs=coopWaveSpecs(this.matchFloor,n,this.seed);
    /* Um monstro de cada fluxo por vez: o seu sobe de baixo e o
       do parceiro desce de cima, com a mesma composição. */
    G.spawnQueue=[];
    specs.forEach(function(sp){
      G.spawnQueue.push(Object.assign({},sp,{side:"player"}));
      G.spawnQueue.push(Object.assign({},sp,{side:"partner"}));
    });
    G.waveTotal=G.spawnQueue.length;
    G.waveStartedAt=G.time;
    if(!this.isBot&&this.isHost&&this.matchChannel){
      this.sendMatch("wave",{n:n});
      this.saveSession();
    }
    sfx("wave"); updateHUD(); this.updatePanel();
    this.broadcastState();
  },
  /* Adaptador de lado para o motor de habilidades dos chefes
     (js/coop-enemies.js): o chefe de cada fluxo ataca o lote
     daquele fluxo — jogador e parceiro/bot sofrem igual. */
  coopBossSide:function(name){
    var self=this;
    if(name==="partner"&&this.partnerSim){
      var sim=this.partnerSim;
      return {name:"partner",enemies:G.enemies,
        deck:(this.partner&&this.partner.deck)||[],
        cardLevels:sim.cardLevels,
        getBoard:function(){return sim.board;},
        setBoard:function(b){sim.board=b;},
        placeUnit:function(c,r,sp,stage){return sim.place(c,r,sp,stage);},
        onForcedFusion:function(consumed,result,plan,fromC,fromR){
          if(!sim.giratina)sim.giratina=createGiratinaState(sim.profile.deck);
          if(!sim.phoenix)sim.phoenix=createPhoenixState(sim.profile.deck);
          giratinaOnFusion(sim.giratina,sim.board,
            botTalentBonuses(sim.profile,giratinaSpeciesIdx()),consumed,result);
          var pm=phoenixOnFusion(sim.phoenix,
            botTalentBonuses(sim.profile,phoenixSpeciesIdx()),consumed,result,plan);
          if(pm.mana)sim.gainMana(pm.mana);
          refOnFusion(consumed,result);
          triggerAegislashFusion({mode:"coop",board:sim.board,
            enemies:G.enemies,ownerSide:"partner",
            tb:botTalentBonuses(sim.profile,debuffSpeciesIdx("aegislash")),
            rng:Math.random,float:addFloat,
            centerFn:function(c,r){
              return cellCenterGeo(coopPartnerGeometry(),c,r);},
            projectiles:sim.fxProjectiles,time:G.time,
            origin:cellCenterGeo(coopPartnerGeometry(),result.c,result.r)},
            consumed,result);
          if(plan&&plan.eggStage!==null)
            phoenixPlaceEgg(sim.board,sim.phoenix,fromC,fromR,plan.eggStage,
              function(c,r,species,stage){return sim.place(c,r,species,stage);});
        },
        spawnMinion:function(spec){spawnEnemy(spec);},
        unitPos:function(u){
          return cellCenterGeo(coopPartnerGeometry(),u.c,u.r);},
        float:function(x,y,text,color,size){
          addFloat(x,y,text,color,size);},
        burst:function(x,y,color,n){burst(x,y,color,n);},
        clearSelection:function(){},
        onCardLevelsChanged:function(){updateHUD();}};
    }
    return {name:"player",enemies:G.enemies,deck:META.deck,
      cardLevels:G.cardLevels,
      getBoard:function(){return G.board;},
      setBoard:function(b){G.board=b;},
      placeUnit:function(c,r,sp,stage){
        placeUnit(c,r,sp,stage);return G.board[key(c,r)];},
      onForcedFusion:function(consumed,result,plan,fromC,fromR){
        if(!G.giratina)G.giratina=createGiratinaState(META.deck);
        if(!G.phoenix)G.phoenix=createPhoenixState(META.deck);
        giratinaOnFusion(G.giratina,G.board,
          talentBonuses(giratinaSpeciesIdx()),consumed,result);
        var pm=phoenixOnFusion(G.phoenix,
          talentBonuses(phoenixSpeciesIdx()),consumed,result,plan);
        if(pm.mana)gainMana(pm.mana);
        refOnFusion(consumed,result);
        triggerAegislashFusion({mode:"coop",board:G.board,
          enemies:G.enemies,ownerSide:"player",
          tb:talentBonuses(debuffSpeciesIdx("aegislash")),
          rng:Math.random,float:addFloat,centerFn:cellCenter,
          projectiles:G.projectiles,time:G.time,
          origin:cellCenter(result.c,result.r)},consumed,result);
        if(plan&&plan.eggStage!==null)
          phoenixPlaceEgg(G.board,G.phoenix,fromC,fromR,plan.eggStage,
            function(c,r,species,stage){
              placeUnit(c,r,species,stage);return G.board[key(c,r)];
            });
      },
      spawnMinion:function(spec){spawnEnemy(spec);},
      unitPos:function(u){return cellCenter(u.c,u.r);},
      float:function(x,y,text,color,size){
        addFloat(x,y,text,color,size);},
      burst:function(x,y,color,n){burst(x,y,color,n);},
      clearSelection:function(u){
        if(!u||(G.selected&&G.selected.c===u.c&&
           G.selected.r===u.r))G.selected=null;},
      onCardLevelsChanged:function(){updateHUD();}};
  },
  /* Abate de chefe do cooperativo (qualquer caminho): divisão
     do Rei Pudim e selo duplo do Sacerdote. */
  coopBossDeath:function(e){
    if(!e||!e.coopAbilityIds||this.onlineGuest||!G)return;
    coopBossOnDeath(this.coopBossSide(e.side||"player"),e,G.time);
  },
  tick:function(dt){
    if(this.state!=="playing"||!G||G.over||this.onlineGuest)return;
    if(this.partnerSim){
      this.partnerSim.timeline=G.time;
      this.partnerSim.step(dt);
      if(this.state!=="playing"||!G||G.over)return;
    }
    /* Habilidades dos chefes (1.81): cada fluxo ataca o lote dele. */
    applyCoopBossAbilities(this.coopBossSide("player"),
      G.enemies,G.time);
    stepMinibossAbilities(this.coopBossSide("player"),
      G.enemies,G.time);
    if(this.partnerSim){
      applyCoopBossAbilities(this.coopBossSide("partner"),
        G.enemies,G.time);
      stepMinibossAbilities(this.coopBossSide("partner"),
        G.enemies,G.time);
    }
    this.syncSharedHearts();
    if(this.sharedHearts()<=0){this.finish(false,"hearts");return;}
    var def=coopFloorDef(this.matchFloor);
    if(this.mapCleared()){
      this.waveActive=false;
      G.waveActive=false;
      this.wavesSurvived=this.wave;
      G.wavesSurvived=this.wave;
      var duration=Math.max(4,G.time-G.waveStartedAt);
      G.avgWaveDuration=(G.avgWaveDuration*G.completedWaveDurations+
        duration)/(G.completedWaveDurations+1);
      G.completedWaveDurations++;
      if(!def.infinite&&this.wave>=def.waves){
        this.finish(true,"cleared");return;
      }
      var bonus=80+this.wave*20; /* total da dupla, metade p/ cada */
      /* Bônus de onda também é da dupla: metade para cada um. */
      gainMana(Math.ceil(bonus/2));
      if(this.partnerSim)this.partnerSim.gainMana(Math.floor(bonus/2));
      this.nextWaveTimer=2.5;
      addFloat(360,COOP_MID_Y-58,"✅ Onda "+this.wave+
        " vencida! +✨"+Math.ceil(bonus/2)+" p/ cada um","#7bf0a8",17);
      sfx("coin");
      updateHUD(); this.updatePanel(); this.broadcastState();
    }
    if(!this.waveActive&&(def.infinite||this.wave<def.waves)){
      this.nextWaveTimer-=dt;
      G.nextWaveTimer=Math.max(0,this.nextWaveTimer);
      if(this.nextWaveTimer<=0)this.startWave(this.wave+1);
    }
    this.updatePanel();
  },
  /* Convidado online: só anima o estado recebido entre snapshots
     (monstros andando, projéteis, partículas); quem simula é o
     anfitrião. */
  tickGuest:function(dt){
    if(this.state!=="playing"||!G||G.over)return;
    if(G.flash>0)G.flash-=dt;
    if(G.shake>0)G.shake=Math.max(0,G.shake-dt*22);
    if(G.hero.abilityCd>0)G.hero.abilityCd=Math.max(0,G.hero.abilityCd-dt);
    if(G.hero.pop>0)G.hero.pop=Math.max(0,G.hero.pop-dt*2.2);
    if(!this.waveActive&&G.nextWaveTimer>0)
      G.nextWaveTimer=Math.max(0,G.nextWaveTimer-dt);
    Object.keys(G.board).forEach(function(k){
      var u=G.board[k];
      if(u.pop>0)u.pop=Math.max(0,u.pop-dt*3);
    });
    (G.guardians||[]).forEach(function(g){
      if(g.pop>0)g.pop=Math.max(0,g.pop-dt*2.5);
    });
    G.enemies.forEach(function(e){
      if(e.dead)return;
      if(e.flash>0)e.flash-=dt;
      var slow=G.time<e.slowUntil?e.slowFactor:1;
      if(G.time<e.stunUntil)slow=0;
      /* 2.33: animação do convidado também para no toque do cristal */
      e.dist=Math.min(crystalTouchDist(e,true)-1,
        e.dist+e.speed*slow*enemyPathSpeedFactor(e,true)*dt);
      var pos=enemyPos(e); e.x=pos.x; e.y=pos.y;
    });
    stepVisualProjectiles(G.projectiles,G.particles,dt);
    stepParticlesFx(G.particles,dt);
    for(var f=G.floats.length-1;f>=0;f--){
      var fl=G.floats[f]; fl.life-=dt*0.8; fl.y-=34*dt;
      if(fl.life<=0)G.floats.splice(f,1);
    }
    },
  sendAction:function(action){
    if(!this.onlineGuest||this.state!=="playing"||!G||G.over)return false;
    if(!this.matchChannel)return false;
    return this.sendMatch("action",
      Object.assign({},action,{seq:++this.actionSeq}));
  },
  applyPartnerAction:function(action){
    if(this.state!=="playing"||!G||G.over||!this.partnerSim||
       this.partnerSim.manual!==true||!action)return false;
    if(typeof action.seq==="number"){
      if(action.seq<=this.lastActionSeq)return false;
      this.lastActionSeq=action.seq;
    }
    var now=Date.now();
    if(now-this.lastActionAt<40)return false;
    this.lastActionAt=now;
    var sim=this.partnerSim, profile=this.partner||{};
    var deck=profile.deck||[];
    var ok=false;
    if(action.kind==="summon"){
      var empties=sim.emptyCells(), cost=sim.summonCost();
      if(empties.length&&sim.mana>=cost){
        sim.mana-=cost; sim.summons++;
        xerneasConsumeSummonCost(sim.xerneas);
        var cell=pick(empties), sp=pick(deck);
        var placedPartnerUnit=sim.place(cell[0],cell[1],sp,0);
        var partnerBlessMana=blessingSummonMana(sp);
        if(partnerBlessMana)sim.gainMana(partnerBlessMana);
        xerneasOnUnitAppeared(sim.xerneasSide(),placedPartnerUnit,{});
        if(sim.heroFx){
          heroFxManaSpent(sim.heroSide(),cost);
          heroFxOnSummon(sim.heroSide(),cost);
        }
        var ctr=cellCenterGeo(sim.geo(),cell[0],cell[1]);
        burstFx(sim.fxParticles,ctr.x,ctr.y,
          attackStyleFor(sp,SPECIES[sp].type,SPECIES[sp].type),12,
          {speed:170,size:5});
        ok=true;
      }
    }else if(action.kind==="upgrade"){
      var idx=action.idx|0;
      if(deck.indexOf(idx)>=0&&!isFurySpecies(idx)&&!isMonkSpecies(idx)&&
         !isSummonerSpecies(idx)&&!isGenesectSpecies(idx)){
        var level=sim.cardLevels[idx]||1;
        var upCost=battleCardCost(level);
        if(level<BATTLE_CARD_MAX&&sim.mana>=upCost){
          sim.mana-=upCost; sim.cardLevels[idx]=level+1; ok=true;
          if(sim.heroFx)heroFxManaSpent(sim.heroSide(),upCost);
          if(isPhoenixSpecies(idx)){
            if(!sim.phoenix)sim.phoenix=createPhoenixState(deck);
            phoenixOnManaUpgrade(sim.phoenix,sim.board,
              botTalentBonuses(profile,idx),function(c,r,species,stage){
                return sim.place(c,r,species,stage);
              });
          }
        }
      }
    }else if(action.kind==="merge"||action.kind==="bless"||
             action.kind==="swap"){
      var fromC=action.fromC|0, fromR=2-(action.fromR|0);
      var toC=action.toC|0, toR=2-(action.toR|0);
      var from=sim.board[fromC+","+fromR], to=sim.board[toC+","+toR];
      if(from&&to&&from!==to){
        if(action.kind==="merge"&&canMimicMerge(from,to,deck)){
          var signFusion=(isBlizzardSpecies(from.species)&&from.iceSign)||
            (isBlizzardSpecies(to.species)&&to.iceSign);
          if((from.mimeCopy||to.mimeCopy)&&botTalentBonuses(profile,harlequinSpeciesIdx()).mimeTrap&&sim.mime)
            addMimeTrap(sim.mime,sim.time,COOP_LEAK_DIST);
          if((isFurySpecies(from.species)||isFurySpecies(to.species))&&sim.moltres)
            gainMoltresSouls(sim.moltres,moltresMergeSouls(from.stage,
              botTalentBonuses(profile,furySpeciesIdx())));
          var phoenixPlan=phoenixFusionPlan([from,to]);
          var newSpecies=phoenixPlan.forceSpecies!==null
            ?phoenixPlan.forceSpecies:pick(deck), newStage=from.stage+1;
          var pairBubble=sim.time<(from.heroBubbleUntil||0)||
            sim.time<(to.heroBubbleUntil||0);
          delete sim.board[fromC+","+fromR];
          delete sim.board[toC+","+toR];
          sim.place(toC,toR,newSpecies,newStage);
          if(!sim.giratina)sim.giratina=createGiratinaState(deck);
          if(!sim.phoenix)sim.phoenix=createPhoenixState(deck);
          giratinaOnFusion(sim.giratina,sim.board,
            botTalentBonuses(profile,giratinaSpeciesIdx()),[from,to],
            sim.board[toC+","+toR]);
          var pMerge=phoenixOnFusion(sim.phoenix,
            botTalentBonuses(profile,phoenixSpeciesIdx()),[from,to],
            sim.board[toC+","+toR],phoenixPlan);
          if(pMerge.mana)sim.gainMana(pMerge.mana);
          if(phoenixPlan.eggStage!==null)
            phoenixPlaceEgg(sim.board,sim.phoenix,fromC,fromR,
              phoenixPlan.eggStage,function(c,r,species,stage){
                return sim.place(c,r,species,stage);
              });
          if(sim.mewtwo)mewtwoOnFusion(sim.mewtwoSide(),[from,to],
            sim.board[toC+","+toR]);
          if(sim.heroFx)heroFxOnFusion(sim.heroSide(),
            {c:toC,r:toR},sim.board[toC+","+toR],pairBubble);
          sim.gainMana(mergeManaReward(sim.baseSummonCost(),Math.max(
            botTalentBonuses(profile,from.species).mergeMana||0,
            botTalentBonuses(profile,to.species).mergeMana||0),
            (sim.hero.equip&&sim.hero.equip.mergeMana)||0));
          var partnerCash=Math.max(blessingMergeMana(from.species,newStage),
            blessingMergeMana(to.species,newStage));
          if(partnerCash)sim.gainMana(partnerCash);
          if(signFusion)sim.triggerArticunoFusion(newStage);
          sim.notifyZapdosFusion({c:toC,r:toR},sim.board[toC+","+toR],
            isZapdosSpecies(from.species)||isZapdosSpecies(to.species)||
            isZapdosSpecies(newSpecies));
          if(sim.engineer)engineerFusionPart(sim.engineer,sim.board,
            botTalentBonuses(profile,engineerSpeciesIdx()),sim.time,Math.random,
            {zapdos:sim.zapdosContext()});
          xerneasOnFusion(sim.xerneasSide(),[from,to],
            sim.board[toC+","+toR],{});
          genesectOnFusion(sim.genesectSide(),
            isGenesectSpecies(from.species)||isGenesectSpecies(to.species)||
            isGenesectSpecies(newSpecies));
          refOnFusion([from,to],sim.board[toC+","+toR]);
          if(sim.triggerDebuffFusion)sim.triggerDebuffFusion(
            [from.species,to.species,newSpecies],sim.board[toC+","+toR],
            [from,to]);
          ok=true;
        }else if(action.kind==="bless"&&isBlessSpecies(from.species)){
          var signBless=isBlizzardSpecies(to.species)&&to.iceSign;
          if(!sim.celebi)sim.celebi=createCelebiState(deck);
          var bev=applyBlessMerge(sim.board,fromC+","+fromR,toC+","+toR,
            botTalentBonuses(profile,from.species),sim.time,Math.random,sim.celebi);
          if(bev){
            sim.gainMana(bev.mana);
            if(!sim.giratina)sim.giratina=createGiratinaState(deck);
            giratinaOnBless(sim.giratina,sim.board,
              botTalentBonuses(profile,giratinaSpeciesIdx()),bev.to);
            if(sim.mewtwo){
              mewtwoOnStageUp(sim.mewtwoSide(),bev.to);
              if(!bev.survived&&isMonkSpecies(from.species))
                mewtwoTransferOrbs(sim.mewtwoSide(),
                  from.powerOrbs||0,bev.to);
            }
            if(sim.heroFx)heroFxOnFusion(sim.heroSide(),
              {c:toC,r:toR},bev.to,sim.time<(to.heroBubbleUntil||0));
            if((from.mimeCopy||to.mimeCopy)&&botTalentBonuses(profile,harlequinSpeciesIdx()).mimeTrap&&sim.mime)
              addMimeTrap(sim.mime,sim.time,COOP_LEAK_DIST);
            if(signBless)sim.triggerArticunoFusion(bev.toStage);
            sim.notifyZapdosFusion({c:toC,r:toR},bev.to,
              isZapdosSpecies(to.species));
            if(sim.engineer)engineerFusionPart(sim.engineer,sim.board,
              botTalentBonuses(profile,engineerSpeciesIdx()),sim.time,Math.random,
              {zapdos:sim.zapdosContext()});
            xerneasOnFusion(sim.xerneasSide(),[from],bev.to,{bless:true});
            genesectOnFusion(sim.genesectSide(),
              isGenesectSpecies(from.species)||isGenesectSpecies(bev.to.species));
            for(var ci3=0;ci3<(bev.invokeCelebi||0);ci3++){
              var free3=sim.emptyCells(); if(!free3.length)break;
              sim.place(free3[0][0],free3[0][1],blessSpeciesIdx(),0);
            }
            if(bev.fruit)applyCelebiFruit(G.enemies,"partner",sim.time);
            ok=true;
          }
        }else if(action.kind==="swap"&&isSwapSpecies(from.species)&&
                 !from.iceFrozen&&!to.iceFrozen&&
                 to.species!==from.species&&to.stage===from.stage){
          var swapTb=botTalentBonuses(profile,from.species);
          var swapCost=Math.round(SWAP_MANA_COST*(swapTb.swapCostMul||1));
          if(sim.time>=(from.swapCdUntil||0)&&sim.mana>=swapCost){
            sim.mana-=swapCost;
            delete sim.board[fromC+","+fromR];
            delete sim.board[toC+","+toR];
            from.c=toC; from.r=toR; from.pop=0.7;
            from.swapCdUntil=sim.time+SWAP_COOLDOWN*(swapTb.swapCdMul||1);from.sleepUntil=sim.time+SWAP_SLEEP;from.frozenUntil=0;
            to.c=fromC; to.r=fromR; to.pop=0.7; to.frozenUntil=0;
            sim.board[toC+","+toR]=from;
            sim.board[fromC+","+fromR]=to;
            revertMimeCopy(from);revertMimeCopy(to);
            ok=true;
          }
        }
      }
    }else if(action.kind==="copy"){
      var cFromC=action.fromC|0, cFromR=2-(action.fromR|0);
      var cToC=action.toC|0, cToR=2-(action.toR|0);
      var cFrom=sim.board[cFromC+","+cFromR], cTo=sim.board[cToC+","+cToR];
      if(cFrom&&cTo&&cFrom!==cTo){
        var cTb=botTalentBonuses(profile,cFrom.species);
        var cEv=applyMimeCopy(sim.board,cFromC+","+cFromR,cToC+","+cToR,{
          tb:cTb,time:sim.time,
          level:(profile.levels&&profile.levels[cFrom.species])||7,
          targetLevel:(profile.levels&&profile.levels[cTo.species])||7,
          targetCardLevel:sim.cardLevels[cTo.species]||1,
          articunoTb:botTalentBonuses(profile,blizzardSpeciesIdx()),
          mewtwoTb:botTalentBonuses(profile,monkSpeciesIdx()),
          xerneasTb:botTalentBonuses(profile,summonerSpeciesIdx())});
        if(cEv){
          if(!sim.mime)sim.mime=createMimeState(deck);
          var cardEv2=gainMimeCard(sim.mime,cTb,sim.baseSummonCost());
          if(cardEv2.mana>0)sim.gainMana(cardEv2.mana);
          xerneasOnUnitAppeared(sim.xerneasSide(),cEv.unit,{force:true});
          if(cTb.mimeHammer)applyMimeHammer(G.enemies,function(e,amt,type){
            damageEnemy(e,amt,type);},sim.time,Math.random,"partner");
          ok=true;
        }
      }
    }else if(action.kind==="sacrifice"){
      if(sim.moltres&&sim.moltres.inDeck){
        var molIdx=furySpeciesIdx();
        var molTb=botTalentBonuses(profile,molIdx);
        var sev=applyMoltresSacrifice(sim.board,sim.moltres,molTb,
          sim.time,sim.baseSummonCost());
        if(sev.ok){
          sim.gainMana(sev.mana);
          if(molTb.sacrificeCleanse)
            moltresSacrificeCleanse(sim.board);
          for(var gi=0;gi<sev.guardians;gi++)
            sim.summonGuardian(!!molTb.guardianSwift);
          ok=true;
        }
      }
    }else if(action.kind==="increment"){
      ok=!!(sim.mewtwo&&activateMewtwoIncrement(sim.mewtwoSide()).ok);
    }else if(action.kind==="substitution"){
      ok=!!(sim.xerneas&&sim.xerneas.inDeck&&
        xerneasUseSubstitution(sim.xerneasSide()).ok);
    }else if(action.kind==="genesectKey"){
      if(sim.genesect&&sim.genesect.inDeck){
        var genEv2=genesectDock(sim.genesectSide(),{enemies:G.enemies,
          damage:function(e,amt){damageEnemy(e,amt,"steel");},
          unitDmg:function(u){return sim.unitDps(u).dmg;},unitCritDmgMul:function(u){return sim.unitDps(u).critDmgMul||2;}});
        ok=!!(genEv2&&genEv2.ok);
      }
    }else if(action.kind==="genesectSpend"){
      var gC=action.c|0, gR=2-(action.r|0);
      var gUnit=sim.board[gC+","+gR];
      ok=!!(gUnit&&genesectSpendKey(sim.genesectSide(),gUnit));
    }else if(action.kind==="hero"){
      ok=sim.useHeroAbility(true);
    }else if(action.kind==="ashRetire"||action.kind==="ashSwap"){
      var ashC=action.fromC|0, ashR=2-(action.fromR|0);
      var ashUnit=sim.board[ashC+","+ashR];
      if(ashUnit&&sim.heroFx){
        if(action.kind==="ashRetire"){
          heroFxAshRetire(sim.heroSide(),ashUnit,100);
          delete sim.board[ashC+","+ashR]; ok=true;
        }else if(heroFxAshSwap(sim.heroSide(),ashUnit)){
          delete sim.board[ashC+","+ashR]; ok=true;
        }
      }
    }else if(action.kind==="lacaio"){
      var lacC=action.fromC|0, lacR=2-(action.fromR|0);
      var lacUnit=sim.board[lacC+","+lacR];
      var lacEggStage=lacUnit&&isRealPhoenixUnit(lacUnit)&&
        !lacUnit.phoenixEgg?lacUnit.stage:null;
      if(lacUnit&&sim.heroFx&&
         heroFxTransformLacaio(sim.heroSide(),lacUnit)){
        delete sim.board[lacC+","+lacR];
        if(lacEggStage!==null){
          if(!sim.phoenix)sim.phoenix=createPhoenixState(deck);
          phoenixPlaceEgg(sim.board,sim.phoenix,lacC,lacR,lacEggStage,
            function(c,r,species,stage){return sim.place(c,r,species,stage);});
        }
        ok=true;
      }
    }
    if(ok){
      this.syncSharedHearts();
      this.broadcastState();
      this.updatePanel(); updateHUD();
    }
    return ok;
  },
  surrender:function(){
    if(this.state!=="playing"||!G||G.over)return;
    this.finish(false,"surrender");
  },

  /* ----- estado do mapa único / lote do parceiro ----- */
  unitSnapshot:function(board,heroDef,profile,time){
    var bonuses=computeBoardBonuses(board,heroDef,{});
    var viewTb=Object.assign({},
      profile?botTalentBonuses(profile,giratinaSpeciesIdx()):
        talentBonuses(giratinaSpeciesIdx()),
      profile?botTalentBonuses(profile,phoenixSpeciesIdx()):
        talentBonuses(phoenixSpeciesIdx()),talentBonuses(furySpeciesIdx()));
    var viewShared={};
    var viewPhoenix=profile?(window.COOP&&COOP.partnerSim?COOP.partnerSim.phoenix:null):G.phoenix;
    return Object.keys(board).map(function(k){
      var u=board[k], b=bonuses[k]||{};
      var disp=profile?botSpeciesDisplay(profile,u.species)
        :speciesDisplay(u.species);
      var tbSnap=profile?botTalentBonuses(profile,u.species)
        :talentBonuses(u.species);
      var extra=battleUnitViewFields(u,board,viewTb,null,viewPhoenix,viewShared);
      var pExtra={};
      return Object.assign({c:u.c,r:u.r,species:u.species,stage:u.stage,
        dex:disp.form?disp.dex:fusionDex(u.species,u.stage),
        aura:disp.form?disp.form.fx.aura:null,
        formId:disp.form?disp.form.id:null,pop:u.pop||0,
        alignH:b.alignH||0,alignV:!!b.alignV,harmony:!!b.harmony,
        fury:!!b.fury,superior:!!b.superior,
        furyNeighbors:b.furyNeighbors||0,buffed:!!b.buffed,
        isSupport:!!b.isSupport,alignSize:b.alignSize||0,
        talentRows:speciesHasTalents(u.species)
          ?talentUnlockedCount(profile
            ?{talents:botTalentStateFor(profile,u.species)}
            :META.cards[u.species]):null,
        blessFx:(u.blessFxUntil||0)>time,mimeCopy:!!u.mimeCopy,chibiKey:battleUnitChibiKey(u,disp,tbSnap),engineerShield:u.engineerShield||0,engineerArea:time<(u.engineerAreaUntil||0),engineerRate:time<(u.engineerRateUntil||0),
        iceSign:!!u.iceSign,iceKing:!!u.iceKing,
        lord:!!u.lord,empowered:time<(u.empoweredUntil||0),
        infected:time<(u.infectedUntil||0),
        powerOrbs:u.powerOrbs||0,
        equilibriumSphere:time<(u.equilibriumSphereUntil||0),
        zapdosCharges:u.zapdosCharges||0,zapdosMaxCharges:fusionLevel(u.stage),
        zapdosCharged:zapdosIsCharged(u),zapdosExtra:!!u.zapdosExtra,
        oracle:!!u.oracle,invoked:!!u.xerneasInvokedId,
        invokedId:u.xerneasInvokedId||0,
        atkAgo:(u.atkAt!==undefined&&time-u.atkAt<FX_ATK_DUR)
          ?Math.round((time-u.atkAt)*100)/100:null,
        atkDx:u.atkDx||0,atkDy:u.atkDy||0,atkKind:u.atkKind||"shot",
        heroBubble:time<(u.heroBubbleUntil||0)
          ?(u.heroBubbleKind||"charizard"):null,
        frozen:(u.frozenUntil||0)>time,
        iceFrozen:!!u.iceFrozen,
        cursed:(u.cursedUntil||0)>time,debuffCurse:(u.curseUntil||0)>time,debuffCharm:(u.charmUntil||0)>time,debuffStun:(u.stunUntil||0)>time,xatuIn:u.xatuUntil?Math.max(0,u.xatuUntil-time):0,xatuDemote:u.xatuDemote||1,
        slime:(u.slimeUntil||0)>time,
        meteorMark:(u.meteorMarkUntil||0)>time,
        fusionMark:(u.fusionMarkUntil||0)>time,
        assassinMark:(u.assassinMarkUntil||0)>time,
        swapCdIn:Math.max(0,(u.swapCdUntil||0)-time)},extra,pExtra);
    });
  },
  sideSnapshot:function(isPartner){
    var sim=isPartner?this.partnerSim:null;
    var board=isPartner?sim.board:G.board;
    var heroDef=isPartner?sim.hero.def:G.hero.def;
    var profile=isPartner?this.partner:null;
    var time=G.time;
    var heroDisp=isPartner
      ?{dex:(this.partner&&this.partner.heroDex)||heroDef.dex,aura:null}
      :heroDisplay(heroDef);
    var moltres=isPartner?sim.moltres:G.moltres;
    var genesect=isPartner?sim.genesect:G.genesect;
    var articuno=isPartner?sim.articuno:G.articuno;
    var zapdos=isPartner?sim.zapdos:G.zapdos;
    var mewtwo=isPartner?sim.mewtwo:G.mewtwo;
    var xerneas=isPartner?sim.xerneas:G.xerneas;
    var giratina=isPartner?sim.giratina:G.giratina;
    var phoenix=isPartner?sim.phoenix:G.phoenix;
    var deck=isPartner?(this.partner.deck||[]):META.deck;
    var cardLevels=isPartner?sim.cardLevels:G.cardLevels;
    return {
      mana:Math.floor(isPartner?sim.mana:G.mana),
      summons:isPartner?sim.summons:G.summons,
      kills:isPartner?sim.kills:G.kills,
      damage:Math.round(isPartner?sim.totalDamage:G.totalDamage),
      leaked:isPartner?this.partnerLeaked:G.leaked,
      heals:isPartner?this.partnerHeals:this.myHeals,
      units:this.unitSnapshot(board,heroDef,profile,time),
      cardLevels:deck.map(function(idx){return cardLevels[idx]||1;}),
      articuno:articunoSnapshot(articuno,time),
      zapdos:zapdosSnapshot(zapdos,time),
      mewtwo:mewtwoSnapshot(mewtwo,time),
      xerneas:xerneasSnapshot(xerneas,time),
      giratina:giratinaSnapshot(giratina,time,board),
      phoenix:phoenixSnapshot(phoenix,time),
      heroFx:heroFxSnapshot(isPartner?sim.heroFx:G.heroFx,time),
      moltres:moltres?{inDeck:moltres.inDeck,souls:moltres.souls||0,
        threshold:moltresSoulsThreshold(isPartner
          ?botTalentBonuses(this.partner,furySpeciesIdx())
          :talentBonuses(furySpeciesIdx())),
        cdIn:Math.max(0,(moltres.cdUntil||0)-time),
        buffIn:Math.max(0,(moltres.buffUntil||0)-time)}:null,
      genesect:genesect?{inDeck:genesect.inDeck,keys:genesect.keys||0,
        cdIn:Math.max(0,(genesect.cdUntil||0)-time)}:null,
      guardians:(isPartner?sim.guardians:G.guardians||[]).map(function(g){
        return {swift:!!g.swift,left:Math.max(0,g.until-time),
          pop:g.pop||0,seed:g.seed||1,
          atkAgo:(g.atkAt!==undefined&&time-g.atkAt<FX_ATK_DUR)
            ?Math.round((time-g.atkAt)*100)/100:null,
          atkDx:g.atkDx||0,atkDy:g.atkDy||0};
      }),
      hero:{id:heroDef.id,dex:heroDisp.dex,aura:heroDisp.aura||null,
        atkAgo:((isPartner?sim.hero.atkAt:G.hero.atkAt)!==undefined&&
          time-(isPartner?sim.hero.atkAt:G.hero.atkAt)<FX_ATK_DUR)
          ?Math.round((time-(isPartner?sim.hero.atkAt:G.hero.atkAt))*100)/100
          :null,
        abilityCd:Math.ceil(isPartner?sim.hero.abilityCd:G.hero.abilityCd),
        pop:isPartner?sim.hero.pop:G.hero.pop}
    };
  },
  snapshotState:function(){
    if(!G||!this.partnerSim)return null;
    return {
      v:2,matchId:this.matchId,from:this.meId(),
      seq:++this.snapshotSeq,sentAt:Date.now(),
      time:G.time,wave:this.wave,waveActive:this.waveActive,
      nextWaveTimer:this.nextWaveTimer,wavesSurvived:this.wavesSurvived,
      hearts:this.sharedHearts(),spawnQueueCount:G.spawnQueue.length,
      waveTotal:G.waveTotal,themePhase:G.themePhase,
      sharedToPartner:this.sharedManaToPartner,
      sharedFromPartner:this.sharedManaFromPartner,
      host:this.sideSnapshot(false),
      partner:this.sideSnapshot(true),
      enemies:G.enemies.filter(function(e){return !e.dead;}).map(function(e){
        return {side:e.side||"player",dex:e.dex,type:e.type,kind:e.kind,
          name:e.name,size:e.size,dist:Math.round(e.dist),
          hp:Math.ceil(e.hp),maxHp:Math.ceil(e.maxHp),
          speed:e.speed,reward:e.reward,leak:e.leak,
          icons:enemyStatusIcons(e,G.time),wob:e.wob,
          abilityIcon:e.abilityIcon||null,
          abilityShort:e.abilityShort||null,
          miniKind:e.miniKind||null,spawnedAgo:e.spawnedAt!==undefined
            ?Math.round((G.time-e.spawnedAt)*10)/10:null,
          flash:e.flash||0,
          frostStacks:frostActive(e,G.time)?(e.frostStacks||0):0,
          iceShield:G.time<(e.iceShieldUntil||0),
          iceArmorBreak:G.time<(e.iceArmorBreakUntil||0)};
      }),
      projectiles:G.projectiles.slice(-28).map(function(pr){
        return {owner:"host",x:Math.round(pr.x),y:Math.round(pr.y),
          tx:pr.target?Math.round(pr.target.x):Math.round(pr.tx!=null?pr.tx:pr.x),
          ty:pr.target?Math.round(pr.target.y-6):Math.round(pr.ty!=null?pr.ty:pr.y),
          type:pr.type,ability:pr.ability,species:pr.species,
          stage:pr.stage||0,style:pr.style,fury:!!pr.fury,
          aegislashBall:pr.aegislashBall||null,
          harmony:!!pr.harmony};
      }).concat((this.partnerSim.fxProjectiles||[]).slice(-28)
        .map(function(pr){
          return {owner:"partner",x:Math.round(pr.x),y:Math.round(pr.y),
            tx:Math.round(pr.tx),ty:Math.round(pr.ty),
            type:pr.type,ability:pr.ability,species:pr.species,
            stage:pr.stage||0,style:pr.style,fury:!!pr.fury,
            aegislashBall:pr.aegislashBall||null,
            harmony:!!pr.harmony};
        }))
    };
  },
  broadcastState:function(){
    if(this.isBot||this.onlineGuest||!this.isHost||!this.matchChannel||
       !G||G.mode!=="coop")return;
    var snap=this.snapshotState();
    if(!snap)return;
    try{
      this.matchChannel.send({type:"broadcast",event:"state",payload:snap});
    }catch(e){}
  },
  sendResult:function(result){
    if(!result)return;
    this.sendMatch(result.won?"victory":"defeat",result.payload);
  },
  applySnapshot:function(st){
    if(!this.onlineGuest||!st||st.v!==2||!G||G.mode!=="coop")return;
    if(st.matchId&&st.matchId!==this.matchId)return;
    if(this.state!=="playing"&&this.state!=="finished")return;
    /* Snapshot atrasado/fora de ordem nunca volta a onda. */
    if(typeof st.seq==="number"){
      if(st.seq<=this.lastSnapshotSeq)return;
      this.lastSnapshotSeq=st.seq;
    }
    this.lastSnapshot=st;
    this.wave=st.wave||0;
    this.waveActive=!!st.waveActive;
    this.nextWaveTimer=st.nextWaveTimer||0;
    this.wavesSurvived=st.wavesSurvived||0;
    this.partnerLeaked=(st.host&&st.host.leaked)||0;
    this.partnerHeals=(st.host&&st.host.heals)||0;
    this.myHeals=(st.partner&&st.partner.heals)||0;
    this.sharedManaFromPartner=st.sharedToPartner||0;
    this.sharedManaToPartner=st.sharedFromPartner||0;
    G.time=st.time||0;
    G.wave=this.wave; G.waveActive=this.waveActive;
    G.nextWaveTimer=this.nextWaveTimer;
    G.wavesSurvived=this.wavesSurvived;
    G.waveTotal=st.waveTotal||0;
    if(st.themePhase!=null)G.themePhase=st.themePhase;
    G.lives=st.hearts; G.maxLives=COOP_SHARED_HEARTS;
    this.lastDisplayHearts=st.hearts;
    var mine=st.partner||{}, host=st.host||{};
    G.mana=mine.mana||0;
    G.summons=mine.summons||0;
    G.kills=mine.kills||0;
    G.totalDamage=mine.damage||0;
    G.leaked=mine.leaked||0;
    (this.sessionDeck||META.deck).forEach(function(idx,i){
      G.cardLevels[idx]=(mine.cardLevels||[])[i]||1;
    });
    G.board={};
    (mine.units||[]).forEach(function(u){
      var nu={c:u.c,r:2-u.r,species:u.species,stage:u.stage,cool:0.3,
        pop:u.pop||0,iceSign:!!u.iceSign,iceKing:!!u.iceKing,lord:!!u.lord,empoweredUntil:u.empowered?G.time+5:0,empowerKind:u.empowered?"base":null,infectedUntil:u.infected?G.time+5:0,powerOrbs:u.powerOrbs||0,equilibriumSphereUntil:u.equilibriumSphere?G.time+5:0,
        blessFxUntil:u.blessFx?G.time+1:0,mimeCopy:u.mimeCopy?{level:7,cardLevel:1,reduction:0.27}:null,engineerShield:u.engineerShield||0,engineerAreaUntil:u.engineerArea?G.time+1:0,engineerRateUntil:u.engineerRate?G.time+1:0,zapdosCharges:u.zapdosCharges||0,zapdosExtra:!!u.zapdosExtra,celebiFairy:!!u.celebiFairy,celebiGolden:!!u.celebiGolden,
        frozenUntil:u.frozen?G.time+1:0,
        iceFrozen:!!(u.iceFrozen||u.petrified),
        cursedUntil:u.cursed?G.time+1:0,
        slimeUntil:u.slime?G.time+1:0,
        meteorMarkUntil:u.meteorMark?G.time+1:0,
        fusionMarkUntil:u.fusionMark?G.time+1:0,
        assassinMarkUntil:u.assassinMark?G.time+1:0,
        swapCdUntil:G.time+(u.swapCdIn||0),xatuUntil:u.xatuIn?G.time+u.xatuIn:0,xatuDemote:u.xatuDemote||1,stunUntil:u.debuffStun?G.time+1:0,curseUntil:u.debuffCurse?G.time+2:0,charmUntil:u.debuffCharm?G.time+2:0,
        atkAt:u.atkAgo!=null?G.time-u.atkAgo:undefined,
        atkDx:u.atkDx||0,atkDy:u.atkDy||0,atkKind:u.atkKind||"shot",
        giratinaMarks:u.giratinaMarks||0,giratinaMarked:!!u.giratinaMarked,
        giratinaOrigin:!!u.giratinaOrigin,giratinaTwilight:!!u.giratinaTwilight,
        giratinaTotal:u.giratinaTotal||0,phoenixEgg:!!u.phoenixEgg,
        phoenixMega:u.phoenixMega||null,phoenixParticles:u.phoenixParticles||0,
        aegislashColor:u.aegislashColor||null,
        aegislashBlueStacks:u.debuffBlueStacks||0,
        aegislashBluePct:u.debuffBluePct||0,
        aegislashBlueRatePct:u.debuffBlueRatePct||0,
        aegislashWeakStacks:u.debuffRedWeak||0,
        aegislashWeakPct:u.debuffRedPct||0,
        chibiKey:u.chibiKey||null};
      initArticunoUnit(nu,talentBonuses(u.species),G.time);
      nu.iceSign=!!u.iceSign; nu.iceKing=!!u.iceKing;
      initZapdosUnit(nu);
      initZubatUnit(nu,G.time,1);
      nu.lord=!!u.lord;
      initMewtwoUnit(nu,talentBonuses(u.species));
      nu.powerOrbs=u.powerOrbs||0;
      nu.oracle=!!u.oracle;nu.xerneasInvokedId=u.invokedId||0;
      nu._xerneasAppeared=true;
      G.board[nu.c+","+nu.r]=nu;
    });
    if(G.selected&&!G.board[key(G.selected.c,G.selected.r)])
      G.selected=null;
    if(mine.hero){
      G.hero.abilityCd=mine.hero.abilityCd||0;
      G.hero.pop=mine.hero.pop||0;
      if(mine.hero.atkAgo!=null)G.hero.atkAt=G.time-mine.hero.atkAgo;
    }
    if(mine.moltres){
      if(!G.moltres)G.moltres=createMoltresState(META.deck);
      G.moltres.inDeck=!!mine.moltres.inDeck;
      G.moltres.souls=mine.moltres.souls||0;
      G.moltres.cdUntil=G.time+(mine.moltres.cdIn||0);
      G.moltres.buffUntil=G.time+(mine.moltres.buffIn||0);
    }
    if(mine.genesect){
      if(!G.genesect)G.genesect=createGenesectState(META.deck);
      G.genesect.inDeck=!!mine.genesect.inDeck;
      G.genesect.keys=mine.genesect.keys||0;
      G.genesect.cdUntil=G.time+(mine.genesect.cdIn||0);
    }
    if(mine.articuno){
      if(!G.articuno)G.articuno=createArticunoState(META.deck);
      G.articuno.inDeck=!!mine.articuno.inDeck;
      G.articuno.blizzardFxUntil=G.time+(mine.articuno.blizzardIn||0);
      G.articuno.blizzardStage=mine.articuno.blizzardStage||0;
      G.articuno.kingFxUntil=G.time+(mine.articuno.kingIn||0);
      G.articuno.pathIceUntil=G.time+(mine.articuno.pathIceIn||0);
      G.articuno.pathIceKind=mine.articuno.pathIceKind||null;
      G.articuno.manaGainUntil=G.time+(mine.articuno.manaGainIn||0);
      G.articuno.manaGainMul=mine.articuno.manaGainMul||1;
    }
    G.zapdos=restoreZapdosState(mine.zapdos,META.deck,G.time);
    G.mewtwo=restoreMewtwoState(mine.mewtwo,META.deck,G.time);
    if(!G.xerneas)G.xerneas=createXerneasState(META.deck);
    xerneasRestoreSnapshot(G.xerneas,mine.xerneas,G.time);
    if(!G.giratina)G.giratina=createGiratinaState(META.deck);
    G.giratina.inDeck=!!(mine.giratina&&mine.giratina.inDeck);
    G.giratina.total=(mine.giratina&&mine.giratina.total)||0;
    G.giratina.shadows=((mine.giratina&&mine.giratina.shadows)||[])
      .map(function(sh){
        return {x:sh.x,y:coopMirrorY(sh.y),stage:sh.stage||0,
          until:G.time+(sh.left||0),cool:0.3,pop:sh.pop||0,
          dmg:0,bonusDmg:0,critChance:0,rate:1/0.45};
      });
    if(!G.phoenix)G.phoenix=createPhoenixState(META.deck);
    G.phoenix.inDeck=!!(mine.phoenix&&mine.phoenix.inDeck);
    G.phoenix.particles=(mine.phoenix&&mine.phoenix.particles)||0;
    if(mine.heroFx&&G.heroFx){
      G.heroFx.souls=mine.heroFx.souls||0;
      G.heroFx.barrel=mine.heroFx.barrel?{
        dist:mine.heroFx.barrel.dist,
        hp:(mine.heroFx.barrel.hpFrac||0)*1000,maxHp:1000,
        until:G.time+(mine.heroFx.barrel.left||0),
        explosion:0,bornAt:G.time}:null;
      G.heroFx.traps=(mine.heroFx.traps||[]).map(function(t){
        return {dist:t.dist,until:G.time+(t.left||0),
          slowPct:0.2,kind:t.kind};
      });
      G.heroFx.lich=mine.heroFx.lich?{
        dist:mine.heroFx.lich.dist,
        until:G.time+(mine.heroFx.lich.left||0),cool:0.3,pop:1}:null;
      G.heroFx.ashCharges=mine.heroFx.ashCharges||0;
      G.heroFx.ashCell=mine.heroFx.ashCell||null;
      G.heroFx.ashCompanion=mine.heroFx.ashCompanion?{
        species:mine.heroFx.ashCompanion.species,
        stage:mine.heroFx.ashCompanion.stage,cool:0.3,pop:1}:null;
      G.heroFx.lacaio=mine.heroFx.lacaio?{
        species:mine.heroFx.lacaio.species,
        stage:mine.heroFx.lacaio.stage,cool:0.3,pop:1}:null;
      G.heroFx.holdUntil=G.time+(mine.heroFx.holdIn||0);
    }
    G.guardians=(mine.guardians||[]).map(function(g){
      return {until:G.time+(g.left||0),cool:0.2,swift:!!g.swift,
        dmg:0,rate:1.1,pop:g.pop||0,seed:g.seed||1};
    });
    G.enemies=(st.enemies||[]).slice(0,220).map(function(e){
      var side=e.side==="partner"?"player":"partner";
      var ne={side:side,type:e.type,name:e.name,dex:e.dex,kind:e.kind,
        hp:e.hp,maxHp:e.maxHp,speed:e.speed,reward:e.reward,leak:e.leak,
        size:e.size,dist:e.dist,x:0,y:0,slowUntil:0,slowFactor:1,
        stunUntil:0,vulnUntil:0,vulnStacks:0,vulnRate:0.08,dots:[],
        wob:e.wob||0,flash:e.flash||0,dead:false,icons:e.icons||"",
        abilityIcon:e.abilityIcon||null,
        abilityShort:e.abilityShort||null,
        miniKind:e.miniKind||null,
        spawnedAt:G.time-(e.spawnedAgo||0)};
      initFrostEnemy(ne);
      ne.frostStacks=e.frostStacks||0;
      ne.frostUntil=ne.frostStacks?G.time+2:0;
      ne.iceShieldUntil=e.iceShield?G.time+2:0;
      ne.iceArmorBreakUntil=e.iceArmorBreak?G.time+2:0;
      var pos=enemyPos(ne); ne.x=pos.x; ne.y=pos.y;
      return ne;
    });
    /* 2.31: contagem corrompida não aloca fila gigante. */
    G.spawnQueue=new Array(Math.max(0,Math.min(400,st.spawnQueueCount|0)));
    G.projectiles=(st.projectiles||[]).slice(-56).map(function(pr){
      var y=coopMirrorY(pr.y), ty=coopMirrorY(pr.ty);
      return {x:pr.x,y:y,tx:pr.tx,ty:ty,type:pr.type,
        ability:pr.ability,species:pr.species,stage:pr.stage||0,
        style:pr.style,fury:!!pr.fury,harmony:!!pr.harmony,
        aegislashBall:pr.aegislashBall||null,sx:pr.x,sy:y,speed:680,
        ang:Math.atan2(ty-y,pr.tx-pr.x),seed:rand(0,6.28),visual:true};
    });
    this.oppState={hearts:st.hearts,kills:host.kills||0,
      damage:host.damage||0,leaked:host.leaked||0,heals:host.heals||0,
      cardLevels:host.cardLevels||[],units:host.units||[],
      hero:host.hero||null,moltres:host.moltres||null,
      articuno:host.articuno||null,zapdos:host.zapdos||null,
      mewtwo:host.mewtwo||null,xerneas:host.xerneas||null,
      giratina:host.giratina||null,phoenix:host.phoenix||null,
      heroFx:host.heroFx||null,
      guardians:host.guardians||[]};
    this.oppDeckSig="";
    updateHUD(); updateAbilityBtn();
    this.updatePanel();
  },
  notifyLocalChange:function(){
    if(this.state!=="playing"||!G||G.mode!=="coop")return;
    if(!this.onlineGuest)this.broadcastState();
    this.updatePanel();
  },
  showPanel:function(){
    var screen=$("battleScreen");
    if(screen){screen.classList.add("pvp-split");
      screen.classList.add("coop-map");}
    var panel=$("oppPanel"), mid=$("pvpMidBar");
    if(panel)panel.classList.remove("hidden");
    /* Sem faixa central no cooperativo: parceiro/corações ficam
       na faixa do parceiro e onda no banner; o HP do chefe vai
       embaixo do sprite dele (2.23), sem faixa grande. */
    if(mid)mid.classList.add("hidden");
    this.oppDeckSig=""; this.oppPanelSig="";
    this.updatePanel();
  },
  hidePanel:function(){
    var screen=$("battleScreen");
    if(screen){screen.classList.remove("pvp-split");
      screen.classList.remove("coop-map");}
    var panel=$("oppPanel"), mid=$("pvpMidBar");
    if(panel)panel.classList.add("hidden");
    if(mid)mid.classList.add("hidden");
    this.oppDeckSig=""; this.oppPanelSig="";
  },
  partnerCardLevels:function(){
    if(this.partnerSim)
      return this.partner.deck.map(function(idx){
        return this.partnerSim.cardLevels[idx]||1;},this);
    if(this.oppState&&Array.isArray(this.oppState.cardLevels))
      return this.oppState.cardLevels;
    return (this.partner&&this.partner.deck||[]).map(function(){return 1;});
  },
  bossCountdownText:function(){
    var def=coopFloorDef(this.matchFloor);
    var bossInField=G&&G.enemies.some(function(e){
      return !e.dead&&e.kind==="boss";});
    var miniInField=G&&G.enemies.some(function(e){
      return !e.dead&&e.kind==="miniboss";});
    if(bossInField)return "👑 chefe em campo!";
    if(miniInField)return "⭐ mini-chefe em campo!";
    var nextBoss=def.infinite
      ?{wave:(Math.floor(this.wave/5)+1)*5,
        kind:"boss"}
      :def.bosses.filter(function(x){return x.wave>this.wave;},this)[0];
    if(!nextBoss)return "👑 "+def.bossCount+" chefes neste andar";
    var left=Math.max(1,nextBoss.wave-Math.max(1,this.wave));
    return "👑 "+left+
      (left===1?" onda":" ondas")+" até o chefe";
  },
  updatePanel:function(){
    /* 2.31: painel no máximo ~5x/s (era a cada passo). */
    var nowMs=Date.now();
    if(nowMs-(this._panelAt||0)<200)return;
    this._panelAt=nowMs;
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
          '<img src="'+imgSrc(d.dex,SPECIES[d.idx]&&SPECIES[d.idx].masterOnly&&d.dex===6?"6-legendary":null)+'" alt="">'+
          '<b>'+(isMoltres?"🔥":"L."+(levels[i]||1))+"</b></span>";
      }).join("");
      $("oppAvatar").src=imgSrc(partner.heroDex||
        (heroById(partner.heroId||"pikachu").dex));
      $("oppAvatar").alt="Herói de "+partner.name;
      $("oppName").textContent=partner.name;
      var partnerHero=heroById(partner.heroId||"pikachu");
      $("oppAvatar").className="opp-avatar r-"+partnerHero.rarity;
      var partnerRarity=heroRarity(partnerHero);
      $("oppMeta").textContent="🤝 "+partnerRarity.icon+" "+
        partnerRarity.label+" "+partnerHero.name+
        (this.isBot?" · bot aliado":" · online");
    }
    var shared=this.onlineGuest&&G?G.lives:this.sharedHearts();
    var heartsTxt="❤️".repeat(shared)+
      "🖤".repeat(Math.max(0,COOP_SHARED_HEARTS-shared));
    var def=coopFloorDef(this.matchFloor);
    var sig=heartsTxt+"|"+this.wave+"|"+this.waveActive;
    if(sig===this.oppPanelSig)return;
    this.oppPanelSig=sig;
    $("oppHearts").textContent="🚪 "+heartsTxt;
    $("oppHearts").title="3 corações juntos da dupla";
    $("pvpMidOpp").textContent="🤝 "+partner.name.split(" ")[0];
    $("pvpMidInfo").textContent="🚪 Portão do meio · "+
      (def.infinite?"♾️ Infinito":"🏰 Andar "+this.matchFloor)+
      " · 🌊 "+Math.max(1,this.wave)+(def.infinite?"":"/"+def.waves);
    $("pvpMidMe").textContent="🚪 "+heartsTxt;
  },
  /* Lote do parceiro para o mapa único (bot/anfitrião: simulação
     local; convidado: estado recebido do anfitrião). */
  partnerView:function(){
    if(!this.partner||(this.state!=="playing"&&this.state!=="finished"))
      return null;
    var geo=coopPartnerGeometry();
    if(this.partnerSim){
      var sim=this.partnerSim;
      var alignIdx=alignmentSpeciesIdx();
      var supportMulBySpecies={};
      sim.profile.deck.forEach(function(di){
        var sm=botTalentBonuses(sim.profile,di).supportMul;
        if(sm&&sm!==1)supportMulBySpecies[di]=sm;
      });
      var bonusOpts={silenced:false,
         alignMul:alignIdx>=0?botTalentBonuses(sim.profile,alignIdx).alignMul:1,
         supportMulBySpecies:supportMulBySpecies};
      var moltresIdx=furySpeciesIdx();
      if(sim.moltres&&moltresIdx>=0)
        Object.assign(bonusOpts,moltresBoardOpts(sim.moltres,
          botTalentBonuses(sim.profile,moltresIdx),sim.time));
      var bonuses=computeBoardBonuses(sim.board,sim.hero.def,bonusOpts);
      var viewTb=Object.assign({},
        botTalentBonuses(sim.profile,giratinaSpeciesIdx()),
        botTalentBonuses(sim.profile,phoenixSpeciesIdx()),
        botTalentBonuses(sim.profile,furySpeciesIdx()));
      var viewShared={};
      return {
        units:Object.keys(sim.board).map(function(k){
          var u=sim.board[k], b=bonuses[k]||{};
          var disp=botSpeciesDisplay(sim.profile,u.species);
          var tbView=botTalentBonuses(sim.profile,u.species);
          return Object.assign({owner:"partner",c:u.c,r:u.r,species:u.species,
            stage:u.stage,pop:u.pop||0,
            dex:disp.form?disp.dex:fusionDex(u.species,u.stage),
            aura:disp.form?disp.form.fx.aura:null,
            formId:disp.form?disp.form.id:null,
            frozen:(u.frozenUntil||0)>sim.time,
            iceFrozen:!!u.iceFrozen,
            cursed:(u.cursedUntil||0)>sim.time,debuffCurse:(u.curseUntil||0)>sim.time,debuffCharm:(u.curseUntil||0)>sim.time,debuffStun:(u.stunUntil||0)>sim.time,xatuIn:u.xatuUntil?Math.max(0,u.xatuUntil-sim.time):0,xatuDemote:u.xatuDemote||1,
            slime:(u.slimeUntil||0)>sim.time,
            meteorMark:(u.meteorMarkUntil||0)>sim.time,
            fusionMark:(u.fusionMarkUntil||0)>sim.time,
            assassinMark:(u.assassinMarkUntil||0)>sim.time,
            buffed:!!b.buffed,isSupport:!!b.isSupport,
            alignSize:b.alignSize||0,alignH:b.alignH||0,
            alignV:!!b.alignV,harmony:!!b.harmony,
            fury:!!b.fury,superior:!!b.superior,
            furyNeighbors:b.furyNeighbors||0,
            talentRows:speciesHasTalents(u.species)
              ?talentUnlockedCount({talents:botTalentStateFor(sim.profile,u.species)}):null,
            blessFx:(u.blessFxUntil||0)>sim.time,mimeCopy:!!u.mimeCopy,chibiKey:battleUnitChibiKey(u,disp,tbView),engineerShield:u.engineerShield||0,engineerArea:sim.time<(u.engineerAreaUntil||0),engineerRate:sim.time<(u.engineerRateUntil||0),
            iceSign:!!u.iceSign,iceKing:!!u.iceKing,
            lord:!!u.lord,empowered:sim.time<(u.empoweredUntil||0),
            infected:sim.time<(u.infectedUntil||0),
            powerOrbs:u.powerOrbs||0,
            equilibriumSphere:sim.time<(u.equilibriumSphereUntil||0),
            increment:mewtwoIncrementActive(sim.mewtwo,sim.time),
            zapdosCharges:u.zapdosCharges||0,zapdosMaxCharges:fusionLevel(u.stage),
            zapdosCharged:zapdosIsCharged(u),zapdosExtra:!!u.zapdosExtra,
            oracle:!!u.oracle,invoked:!!u.xerneasInvokedId,
            heroBubble:sim.time<(u.heroBubbleUntil||0)
              ?(u.heroBubbleKind||"charizard"):null,
            atk:attackAnimState(u,sim.time),
            fallback:TYPES[SPECIES[u.species].type].icon},
            battleUnitViewFields(u,sim.board,viewTb,
              sim.giratina,sim.phoenix,viewShared));
        }),
        lines:bonuses._lines,
        moltres:sim.moltres?{inDeck:sim.moltres.inDeck,
          souls:sim.moltres.souls||0,
          threshold:moltresSoulsThreshold(
            botTalentBonuses(sim.profile,furySpeciesIdx()))}:null,
        guardians:sim.guardians||[],
        articuno:articunoView(sim.articuno,sim.time),
        zapdos:zapdosView(sim.zapdos,sim.time),
        mewtwo:mewtwoView(sim.mewtwo,sim.time),
        xerneas:xerneasView(sim.xerneas,sim.time),
        giratina:giratinaSnapshot(sim.giratina,sim.time,sim.board),
        phoenix:phoenixSnapshot(sim.phoenix,sim.time),
        heroFx:heroFxView(sim.heroFx,sim.time,function(dist){
          return coopPosAt("partner",dist);
        },geo.heroX,geo.heroY),
        hero:{x:geo.heroX,y:geo.heroY,
          dex:this.partner.heroDex||sim.hero.def.dex,aura:null,
          atk:attackAnimState(sim.hero,sim.time),
          pop:sim.hero.pop||0,abilityReady:sim.hero.abilityCd<=0},
        projectiles:sim.fxProjectiles,time:G.time,particles:sim.fxParticles
      };
    }
    var st=this.oppState||{};
    var nowT=G?G.time:0;
    var units=(st.units||[]).map(function(u){
      return {owner:"partner",c:u.c,r:2-u.r,species:u.species,
        stage:u.stage,pop:u.pop||0,dex:u.dex,aura:u.aura||null,
        formId:u.formId||null,frozen:!!u.frozen,
        iceFrozen:!!(u.iceFrozen||u.petrified),cursed:!!u.cursed,slime:!!u.slime,
        meteorMark:!!u.meteorMark,fusionMark:!!u.fusionMark,
        assassinMark:!!u.assassinMark,
        buffed:!!u.buffed,isSupport:!!u.isSupport,
        alignSize:u.alignSize||0,alignH:u.alignH||0,alignV:!!u.alignV,
        harmony:!!u.harmony,fury:!!u.fury,superior:!!u.superior,
        furyNeighbors:u.furyNeighbors||0,talentRows:u.talentRows,
        blessFx:!!u.blessFx,celebiFairy:!!u.celebiFairy,celebiGolden:!!u.celebiGolden,mimeCopy:!!u.mimeCopy,chibiKey:u.chibiKey||null,engineerShield:u.engineerShield||0,engineerArea:!!u.engineerArea,engineerRate:!!u.engineerRate,iceSign:!!u.iceSign,iceKing:!!u.iceKing,lord:!!u.lord,empowered:!!u.empowered,infected:!!u.infected,powerOrbs:u.powerOrbs||0,equilibriumSphere:!!u.equilibriumSphere,increment:!!(st.mewtwo&&st.mewtwo.buffIn>0),zapdosCharges:u.zapdosCharges||0,zapdosMaxCharges:u.zapdosMaxCharges||fusionLevel(u.stage),zapdosCharged:!!u.zapdosCharged,zapdosExtra:!!u.zapdosExtra,oracle:!!u.oracle,invoked:!!u.invoked,heroBubble:u.heroBubble||null,xatuIn:u.xatuIn||0,xatuDemote:u.xatuDemote||1,debuffStun:!!u.debuffStun,debuffCurse:!!u.debuffCurse,debuffCharm:!!u.debuffCharm,giratinaMarks:u.giratinaMarks||0,giratinaMarked:!!u.giratinaMarked,giratinaOrigin:!!u.giratinaOrigin,giratinaTwilight:!!u.giratinaTwilight,giratinaTotal:u.giratinaTotal||0,phoenixEgg:!!u.phoenixEgg,phoenixMega:u.phoenixMega||null,phoenixParticles:u.phoenixParticles||0,aegislashColor:u.aegislashColor||null,debuffBlue:!!u.debuffBlue,debuffBlueStacks:u.debuffBlueStacks||0,debuffRedWeak:u.debuffRedWeak||0,debuffRedPct:u.debuffRedPct||0,aegislashAwakened:!!u.aegislashAwakened,ravenStacks:u.ravenStacks||0,genesectParts:u.genesectParts||0,genesectBuff:!!u.genesectBuff,moltresSupreme:!!u.moltresSupreme,
        atk:u.atkAgo!=null?attackAnimState({atkAt:nowT-u.atkAgo,
          atkDx:u.atkDx||0,atkDy:-(u.atkDy||0),atkKind:u.atkKind},nowT):null,
        fallback:SPECIES[u.species]?TYPES[SPECIES[u.species].type].icon:"❓"};
    });
    var board={};
    units.forEach(function(u){board[key(u.c,u.r)]=u;});
    var partnerHeroDef=heroById(this.partner.heroId||"pikachu");
    var bonuses2=computeBoardBonuses(board,partnerHeroDef,{});
    return {
      units:units,lines:bonuses2._lines,
      moltres:st.moltres||null,
      articuno:articunoSnapshotView(st.articuno),
      zapdos:zapdosSnapshotView(st.zapdos),
      mewtwo:mewtwoSnapshotView(st.mewtwo),
      xerneas:xerneasSnapshotView(st.xerneas),
      giratina:st.giratina?{inDeck:!!st.giratina.inDeck,total:st.giratina.total||0,
        shadows:(st.giratina.shadows||[]).map(function(sh){
          return {x:sh.x,y:coopMirrorY(sh.y),stage:sh.stage||0,
            left:sh.left||0,pop:sh.pop||0};
        })}:null,
      phoenix:phoenixSnapshotView(st.phoenix),
      heroFx:heroFxSnapshotView(st.heroFx,function(dist){
        return coopPosAt("partner",dist);
      },geo.heroX,geo.heroY),
      guardians:(st.guardians||[]).map(function(g){
        return {swift:!!g.swift,pop:g.pop||0,seed:g.seed||1,
          atkAt:g.atkAgo!=null?nowT-g.atkAgo:undefined,
          atkDx:g.atkDx||0,atkDy:g.atkDy||0,atkKind:"fury"};
      }),
      hero:{x:geo.heroX,y:geo.heroY,
        dex:(st.hero&&st.hero.dex)||this.partner.heroDex||partnerHeroDef.dex,
        aura:(st.hero&&st.hero.aura)||null,
        atk:(st.hero&&st.hero.atkAgo!=null)
          ?attackAnimState({atkAt:nowT-st.hero.atkAgo,atkDx:-0.6,
            atkDy:0.8,atkKind:"hero"},nowT):null,
        pop:(st.hero&&st.hero.pop)||0,
        abilityReady:!st.hero||(st.hero.abilityCd||0)<=0},
      projectiles:[],particles:[]
    };
  },

  /* ----- fim da partida ----- */
  finish:function(won,reason,fromRemote,payload){
    if(this.resultApplied||this.state==="finished")return;
    if(!G)return;
    if(fromRemote&&payload){
      if(typeof payload.wavesSurvived==="number"){
        this.wavesSurvived=payload.wavesSurvived;
        G.wavesSurvived=payload.wavesSurvived;
      }
      if(typeof payload.wave==="number")this.wave=payload.wave;
      if(typeof payload.hearts==="number")G.lives=payload.hearts;
      if(this.onlineGuest){
        if(typeof payload.partnerDamage==="number")
          G.totalDamage=payload.partnerDamage;
        if(typeof payload.hostDamage==="number"){
          if(!this.oppState)this.oppState={};
          this.oppState.damage=payload.hostDamage;
        }
        if(typeof payload.sharedToPartner==="number")
          this.sharedManaFromPartner=payload.sharedToPartner;
        if(typeof payload.sharedFromPartner==="number")
          this.sharedManaToPartner=payload.sharedFromPartner;
      }
    }
    this.resultApplied=true;
    this.state="finished";
    G.over=true; G.active=false;
    clearInterval(this.heartbeatTimer); this.heartbeatTimer=null;
    if(!fromRemote&&!this.isBot&&this.matchChannel){
      /* Fim de partida reenviado até o parceiro confirmar: os dois
         terminam juntos, na mesma onda e com o mesmo resultado. */
      this.lastResult={won:won,payload:{
        reason:reason==="surrender"?"partner-surrender"
          :(reason||(won?"cleared":"hearts")),
        wavesSurvived:this.wavesSurvived,wave:this.wave,
        hearts:this.onlineGuest?G.lives:this.sharedHearts(),
        hostDamage:Math.round(G.totalDamage),
        partnerDamage:this.partnerSim
          ?Math.round(this.partnerSim.totalDamage):null,
        sharedToPartner:this.sharedManaToPartner,
        sharedFromPartner:this.sharedManaFromPartner}};
      this.sendResult(this.lastResult);
      var selfR=this, tries=0;
      clearInterval(this.resultResendTimer);
      this.resultResendTimer=setInterval(function(){
        if(++tries>8||selfR.state!=="finished"){
          clearInterval(selfR.resultResendTimer);
          selfR.resultResendTimer=null; return;
        }
        selfR.sendResult(selfR.lastResult);
      },1000);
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
    var copiesTxt="", copiesLine=null;
    if(won||(infinite&&this.wavesSurvived>=10)){
      var rarity=Math.random()<0.35?"raro":"comum";
      var pool=poolForRarity(rarity);
      if(pool.length){
        var rewards=[];
        var qtyBase=infinite?COOP_TOTAL_FLOORS:this.matchFloor;
        var qty=rarity==="raro"?Math.min(24,8+Math.round(qtyBase/2)):Math.min(60,20+qtyBase);
        grantCard(pick(pool),qty,rewards);
        if(rewards[0]){
          copiesTxt=" · 🎴 "+SPECIES[rewards[0].idx].names[0]+
            " ×"+formatNumber(rewards[0].qty)+
            (rewards[0].isNew?" (NOVO!)":"");
          copiesLine={icon:"🎴",
            label:SPECIES[rewards[0].idx].names[0]+
              (rewards[0].isNew?" (NOVO!)":""),
            value:"×"+formatNumber(rewards[0].qty)};
        }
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
    var partnerDamage=this.partnerSim?Math.round(this.partnerSim.totalDamage)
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
    /* 2.25: cooperativo no mesmo pergaminho azul/dourado do PvP —
       título, cartões dos dois com dano, linhas e total, sem a
       parede de texto do modal antigo. */
    $("resultTitle").textContent=infinite
      ?"♾️ Andar Infinito: "+this.wavesSurvived+" ondas!"
      :won?"🤝 Andar "+this.matchFloor+" vencido!"
      :"💔 O portão caiu no Andar "+this.matchFloor;
    $("resultStars").textContent=won?"🏰":infinite?"♾️":"";
    var heartsLeft=Math.max(0,this.onlineGuest?G.lives:this.sharedHearts());
    var stageEnd=won&&firstClear&&this.matchFloor===def.stageDef.lastFloor;
    $("resultText").innerHTML='<span class="result-subtitle">'+
      (infinite
        ?"🚪 Portão defendido por "+this.wavesSurvived+" ondas"+
          (newRecord?" · 🏆 novo recorde!":" · recorde "+coop.infiniteBest)
        :won
        ?def.name+" · 🌊 "+def.waves+" ondas · "+"❤️".repeat(heartsLeft)+
          (firstClear?" · 🎉 primeira conclusão":"")+
          (stageEnd&&def.stage<5
            ?" · "+def.stageDef.icon+" Estágio "+(def.stage+1)+" liberado":"")+
          (stageEnd&&def.stage===5?" · ♾️ Andar Infinito liberado":"")+
          (firstClear&&this.matchFloor<COOP_TOTAL_FLOORS
            ?" · 🔓 Andar "+(this.matchFloor+1)+" liberado":"")
        :(reason==="surrender"?"Você encerrou a defesa"
          :reason==="partner-surrender"?"O parceiro encerrou a defesa"
          :"🚪 O portão caiu")+
          " na onda "+Math.max(1,this.wave)+" de "+def.waves)+
      " · ⏱ "+formatCountdown(G.time)+"</span>";
    $("resultStats").innerHTML='<div class="versus-grid">'+
      card({dex:myHero.dex,name:myName,
        heroTxt:heroRarityText(myHero)+" "+myHero.name,
        damageTxt:formatBigNumber(G.totalDamage)+" de dano"})+
      card({dex:partner.heroDex||partnerHero.dex,name:partner.name,
        heroTxt:heroRarityText(partnerHero)+" "+partnerHero.name+
          (this.isBot?" · bot aliado":" · parceiro"),
        damageTxt:partnerDamage==null?"dano não reportado"
          :formatBigNumber(partnerDamage)+" de dano"})+
      "</div>"+
      '<div class="versus-record">🚪 Portão compartilhado · 🌊 Ondas: '+
      this.wavesSurvived+(infinite?" · 🏆 recorde "+coop.infiniteBest
        :"/"+def.waves+" · "+def.stageDef.icon+" Estágio "+def.stage+
         " · 👑 "+def.bossCount+" chefes")+
      " · ✨ mana dividida: recebeu "+this.sharedManaFromPartner+
      " · mandou "+this.sharedManaToPartner+"</div>";
    $("resultStats").classList.remove("hidden");
    var lines=[{icon:"🪙",
      label:infinite?"Ouro pelas ondas":won?"Ouro do andar":"Ouro parcial",
      value:"+"+formatNumber(gold)}];
    if(copiesLine)lines.push(copiesLine);
    if(chapterChestTxt)lines.push({icon:def.milestoneChest.icon,
      label:def.milestoneChest.name+" do Andar "+this.matchFloor,
      value:"1ª vitória"});
    else if(won&&def.isMilestone&&coop.chapterChests[this.matchFloor/3])
      lines.push({icon:def.milestoneChest.icon,
        label:def.milestoneChest.name,value:"já ganho ✓"});
    lines.push({icon:"🎟️",label:"XP do Passe",value:"+"+(won?18:7)});
    $("resultRewards").innerHTML=resultRewardLinesHTML(lines,
      ["🪙 "+formatNumber(gold)],won?"Recompensas":"Recompensa parcial")+
      (chapterChestTxt
        ?'<p class="result-chest-detail">'+def.milestoneChest.icon+" "+
          esc(chapterChestTxt)+"</p>":"");
    var overlay=$("resultOverlay");
    overlay.classList.remove("pvp-parchment");
    overlay.classList.add("result-parchment");
    overlay.classList.toggle("lose",!won&&!infinite);
    $("chestsBtn").style.display="";
    $("nextBtn").style.display=won&&this.matchFloor<COOP_TOTAL_FLOORS?"":"none";
    $("nextBtn").textContent="🏰 Andar "+(this.matchFloor+1)+" ▶";
    $("retryBtn").textContent="🤝 Jogar cooperativo de novo";
    $("menuBtn").textContent="Voltar ao início";
    sfx(won?"win":"lose");
    setTimeout(function(){$("resultOverlay").classList.add("show");},650);
    updateHUD(); renderMeta(); SaveManager.persistLocal();
    var self=this;
    setTimeout(function(){self.cleanup();},
      (!this.isBot&&this.matchChannel)?9000:1500);
  },

  /* ----- limpeza / overlay de busca ----- */
  leaveLobby:function(){
    if(this.lobbyChannel){
      var ch=this.lobbyChannel;
      this.lobbyChannel=null;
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
      this.matchChannel=null; this.matchChannelTopic=null;
    }
  },
  cleanup:function(){
    clearInterval(this.searchTimer); this.searchTimer=null;
    clearInterval(this.heartbeatTimer); this.heartbeatTimer=null;
    clearInterval(this.handshakeTimer); this.handshakeTimer=null;
    clearInterval(this.countdownTimer); this.countdownTimer=null;
    clearInterval(this.inviteResendTimer); this.inviteResendTimer=null;
    clearInterval(this.resultResendTimer); this.resultResendTimer=null;
    clearTimeout(this.friendInviteTimer); this.friendInviteTimer=null;
    clearTimeout(this.rejoinTimer); this.rejoinTimer=null;
    clearTimeout(this.matchedTimer); this.matchedTimer=null;
    if(this.state==="finished")this.clearSession();
    this.leaveLobby(); this.leaveMatchChannel();
    this.partnerSim=null;
    this.onlineGuest=false; this.lastSnapshot=null;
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
    if(this.state==="searching"&&this.searchDeadline){
      var leftS=Math.max(0,Math.ceil((this.searchDeadline-Date.now())/1000));
      text=text+" ("+leftS+"s p/ o bot aliado)";
    }
    $("pvpSearchText").textContent=text;
    var def=coopFloorDef(this.floor);
    $("pvpSearchMeta").textContent=def.infinite
      ?"♾️ Andar Infinito · mapa único · ❤️❤️❤️ da dupla · ✨ mana dividida · recorde "+
        ensureCoop().infiniteBest+" ondas"
      :"Estágio "+def.stage+" · Andar "+this.floor+" · "+def.name+
       " · "+def.waves+" ondas · 👑 "+def.bossCount+" chefes · ❤️❤️❤️ da dupla · 🪙 "+
       formatNumber(def.goldRepeat)+
       (coopFloorCleared(this.floor)?" ao repetir":" na 1ª conclusão: "+
         formatNumber(def.goldFirst));
  },
  hideSearch:function(){
    var ov=$("pvpSearchOverlay");
    if(ov)ov.classList.remove("show");
  }
};
