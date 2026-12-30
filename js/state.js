/* Estado global (META), regras de nível, som e toast. */
/* ================= META (coleção, moedas, deck) ================= */
var META = {
  coins: 3000, gems: 60, cores: {}, coreChoiceChests: 3,
  /* 2.40: revisão do save p/ mesclar sem sobrescrever progresso
     mais novo do servidor (ver mergeSaveStates em js/save.js). */
  saveRev: 0, savedAt: 0,
  cards: SPECIES.map(function(sp,idx){return {unlocked:idx<5, level:1, copies:0, talents:{}};}),
  heroes: {},
  /* 5 decks montáveis (slots 1–5). META.deck é sempre o deck
     ativo (mesma referência de decks[activeDeck]). Desde a 2.19
     cada deck tem o SEU herói e os SEUS itens equipados
     (deckHeroes/deckEquipment): trocar o herói/itens de um deck
     não mexe nos outros, e o mesmo item pode estar equipado em
     vários decks/heróis ao mesmo tempo. META.heroId é só o
     espelho do herói do deck ativo (compatibilidade). */
  decks: [[0,1,2,3,4],[0,1,2,3,4],[0,1,2,3,4],[0,1,2,3,4],[0,1,2,3,4]],
  activeDeck: 0,
  deck: null,
  heroId: "pikachu",
  deckHeroes: ["pikachu","pikachu","pikachu","pikachu","pikachu"],
  deckEquipment: [{},{},{},{},{}],
  shop: [], shopDay: "", shopRefreshes: 0, shopSoldKeys: [],
  endlessBest: {wave:0, damage:0, kills:0}, /* recorde antigo, só histórico no save */
  /* PvP ranqueado: todo jogador começa na Arena 1 com 0 troféus;
     só o PvP mexe aqui (campanha/cooperativo são só recompensas). */
  pvp: {trophies:0, wins:0, losses:0, best:0, lastFirstWinDay:""},
  /* Progressão: equipamentos do herói, missões, passe mensal e
     prêmios de arena já pagos (js/progression.js). */
  equipment: {items:[], equipped:{}, nextUid:1, forge:0},
  missions: null,
  battlePass: null,
  arenaRewardsClaimed: [1],
  trophyRoad: {claimed:[]},
  career: {chapter:1, mission:0, progress:0},
  /* Cooperativo: andares liberados/concluídos (farm de ouro). */
  events: {tokens:0,weekKey:null,points:0,wins:0,plays:0,claimed:{},missionsClaimed:{},deckCooldown:{}},
  coop: {unlocked:1, cleared:{}, wins:0, plays:0, chapterChests:{}, infiniteBest:0, infinitePlays:0, infiniteUnlocked:false}
};
HEROES.forEach(function(h){META.heroes[h.id]={unlocked:h.rarity==="comum", level:1, copies:0, talents:{}, skills:{},
  pieces:h.rarity==="lendario"?0:undefined, pieceBank:0};});
META.deck=META.decks[META.activeDeck];
/* Troca o deck ativo (1–5) mantendo META.deck apontando para ele. */
function setActiveDeck(i){
  META.activeDeck=Math.min(4,Math.max(0,i|0));
  META.deck=META.decks[META.activeDeck];
  if(Array.isArray(META.deckHeroes)&&META.deckHeroes[META.activeDeck])
    META.heroId=META.deckHeroes[META.activeDeck];
  return META.activeDeck;
}
/* Herói do deck (padrão: ativo). Cada deck guarda o seu. */
function deckHeroId(deckIdx){
  var i=deckIdx===undefined?META.activeDeck:Math.min(4,Math.max(0,deckIdx|0));
  return (Array.isArray(META.deckHeroes)&&META.deckHeroes[i])||META.heroId||"pikachu";
}
function setDeckHero(heroId,deckIdx){
  var i=deckIdx===undefined?META.activeDeck:Math.min(4,Math.max(0,deckIdx|0));
  if(!Array.isArray(META.deckHeroes))META.deckHeroes=["pikachu","pikachu","pikachu","pikachu","pikachu"];
  META.deckHeroes[i]=heroId;
  if(i===META.activeDeck)META.heroId=heroId;
  return heroId;
}
function decksContaining(idx){
  var out=[];
  META.decks.forEach(function(d,i){if(d.indexOf(idx)>=0)out.push(i+1);});
  return out;
}
var unlockedUpTo = 0, starsByPhase = {}, clearedPhases = {}, selectedPhase = 0;
/* 2.28: cristais da campanha já resgatados por fase (3 estrelas). */
var campaignCrystalClaimed = {};
var G = null, soundOn = true, audioCtx = null;

function heroById(id){for(var i=0;i<HEROES.length;i++)if(HEROES[i].id===id)return HEROES[i];return HEROES[0];}
/* Nível de coleção vai até 15 (cartas e heróis). Os talentos das
   cartas que têm árvore liberam nas fileiras dos níveis 9/11/13/15.
   Quem já estava no antigo máximo (10) mantém nível e cópias e pode
   continuar subindo. */
var COLLECTION_MAX=15;
/* Carta lendária é tão rara de conseguir que já entra forte:
   ao ser adquirida pela primeira vez, nasce no nível de coleção 7.
   Vale só para CARTAS lendárias — herói lendário não muda. Quem já
   tinha uma abaixo do 7 sobe para o 7 ao carregar o save, mantendo
   cópias e talentos; quem está acima mantém o nível. */
var LEGENDARY_START_LEVEL=7;
function isLegendaryCard(idx){return !!(SPECIES[idx]&&SPECIES[idx].rarity==="lendario");}
function applyLegendaryStartLevel(idx,st){
  if(st&&st.unlocked&&isLegendaryCard(idx)&&st.level<LEGENDARY_START_LEVEL)
    st.level=LEGENDARY_START_LEVEL;
  return st;
}
/* Tabelas de subida de nível de coleção (índice = nível atual,
   valor = custo para o próximo). Começo barato (até o Nv. 6,
   no máximo 1.000 de ouro); depois o ouro sobe forte: do Nv. 11
   para o 12 são 25.000 (comum), 30.000 (rara) e 40.000 (épica),
   e continua subindo até o 15. Cópias seguem a mesma ideia:
   comum pede muitas, rara menos e épica bem menos.
   Lendária já nasce no Nv. 7 e sobe com poucas cópias:
   Nv. 8 pede 1, Nv. 9 pede 2, e assim por diante até o Nv. 15
   pedir 8 (36 cópias do 7 ao 15), com ouro acima da épica.
   Cada lendária repetida entrega exatamente 1 cópia (grantCard). */
var CARD_COPIES_TO_NEXT={
  comum:   [0,5,10,20,40,80,150,300,500,800,1200,2000,2500,3000,4000],
  raro:    [0,2,5,10,20,40,75,150,250,400,500,600,800,1000,1300],
  epico:   [0,1,2,4,8,15,25,40,50,60,70,80,120,160,220],
  lendario:[0,1,1,1,1,1,1,1,2,3,4,5,6,7,8]
};
var UPGRADE_GOLD_COST={
  comum:   [0,50,100,200,400,700,1000,2500,5000,10000,16000,25000,35000,50000,70000],
  raro:    [0,60,120,240,480,850,1200,3000,6000,12000,19200,30000,42000,60000,85000],
  epico:   [0,80,160,320,640,1000,1600,4000,8000,16000,25600,40000,56000,80000,110000],
  lendario:[0,100,200,400,800,1200,2000,5000,10000,18000,30000,50000,70000,95000,130000]
};
function copiesToNext(level,idx){
  if(level>=COLLECTION_MAX)return 0;
  var rarity=(idx!==undefined&&SPECIES[idx])?SPECIES[idx].rarity:"comum";
  var table=CARD_COPIES_TO_NEXT[rarity]||CARD_COPIES_TO_NEXT.comum;
  return table[level]||999;
}
/* Cópias que ainda faltam para a carta chegar ao nível máximo
   (15), a partir do nível/cópias atuais: soma da tabela de
   CARD_COPIES_TO_NEXT do nível atual até o 14, menos as cópias
   já guardadas. Carta ainda bloqueada conta do nível em que ela
   nasce (lendária no 7 — 36 cópias do 7 ao 15; as demais no 1).
   Quem já tem cópias suficientes para o máximo (ou já está no
   15) não precisa de mais cópia: sai dos sorteios de baú/loja/
   recompensa para não ganhar cópia inútil (1.79). */
function copiesNeededToMax(idx){
  var sp=SPECIES[idx]; if(!sp)return 0;
  var st=META.cards[idx]||{unlocked:false,level:1,copies:0};
  var start=st.unlocked?Math.max(1,st.level||1)
    :(sp.rarity==="lendario"?LEGENDARY_START_LEVEL:1);
  if(start>=COLLECTION_MAX)return 0;
  var table=CARD_COPIES_TO_NEXT[sp.rarity]||CARD_COPIES_TO_NEXT.comum;
  var total=0;
  for(var lv=start;lv<COLLECTION_MAX;lv++)total+=table[lv]||0;
  return Math.max(0,total-(st.unlocked?(st.copies||0):0));
}
function cardNeedsCopies(idx){
  if(!SPECIES[idx]||SPECIES[idx].removed)return false;
  return copiesNeededToMax(idx)>0;
}
function cardUpgradeCost(idx,level){
  if(level>=COLLECTION_MAX)return 0;
  var rarity=SPECIES[idx]?SPECIES[idx].rarity:"comum";
  var table=UPGRADE_GOLD_COST[rarity]||UPGRADE_GOLD_COST.comum;
  return table[level]||9999;
}
/* Herói: cópias também caem com a raridade (cópia de herói lendário
   vem de 1 em 1) e o ouro segue a mesma tabela das cartas. */
var HERO_COPIES_TO_NEXT={
  comum:   [0,1,2,4,6,10,15,22,30,42,56,74,96,125,160],
  raro:    [0,1,1,2,4,6,9,13,18,25,34,45,58,76,98],
  epico:   [0,1,1,1,2,3,5,7,10,14,19,25,33,43,55],
  lendario:[0,1,1,1,1,2,2,3,4,5,7,9,12,15,20]
};
function heroCopiesToNext(level,hero){
  if(level>=COLLECTION_MAX)return 0;
  var rarity=hero?(typeof hero==="string"?heroById(hero).rarity:hero.rarity):"comum";
  var table=HERO_COPIES_TO_NEXT[rarity]||HERO_COPIES_TO_NEXT.comum;
  return table[level]||999;
}
function heroUpgradeCost(hero,level){
  if(level>=COLLECTION_MAX)return 0;
  var rarity=hero?(typeof hero==="string"?heroById(hero).rarity:hero.rarity):"comum";
  var table=UPGRADE_GOLD_COST[rarity]||UPGRADE_GOLD_COST.comum;
  return table[level]||9999;
}
function levelMul(level){return 1+0.12*(level-1);}

/* Som: motor de efeitos em js/sfx.js (beep/sfx/sfxAttack). */
function vibrate(pattern){
  if(window.Settings)Settings.vibrate(pattern);
}
var toastTimer=null;
function toast(msg){
  var t=$("toast"); t.textContent=msg; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer=setTimeout(function(){t.classList.remove("show");},2800);
}
/* Placa de chegada do chefe/mini-chefe: pequena, colorida, com a
   imagem dele, entrando e saindo suave sobre a arena — sem faixa
   preta, sem tampar o tabuleiro e sem travar a partida. */
var bossAnnounceTimer=null;
function hideBossAnnounce(){
  var box=$("bossAnnounce");
  clearTimeout(bossAnnounceTimer); bossAnnounceTimer=null;
  if(box){box.classList.remove("show");box.setAttribute("aria-hidden","true");}
}
function showBossAnnounce(opts){
  var box=$("bossAnnounce");
  if(!box||!opts)return;
  var isBoss=opts.kind==="boss";
  box.classList.toggle("is-boss",isBoss);
  box.classList.toggle("is-miniboss",!isBoss);
  $("bossAnnounceTier").textContent=isBoss?"👑 CHEFÃO":"⭐ MINI-CHEFE";
  $("bossAnnounceName").textContent=opts.name||"";
  $("bossAnnounceDetail").textContent=opts.detail||"";
  var img=$("bossAnnounceImg");
  if(opts.dex){img.src=imgSrc(opts.dex);img.alt=opts.name||"";img.classList.remove("hidden");}
  else{img.removeAttribute("src");img.alt="";img.classList.add("hidden");}
  box.setAttribute("aria-hidden","false");
  box.classList.remove("show");
  void box.offsetWidth; /* reinicia a entrada suave se já estava visível */
  box.classList.add("show");
  clearTimeout(bossAnnounceTimer);
  bossAnnounceTimer=setTimeout(hideBossAnnounce,2800);
}
