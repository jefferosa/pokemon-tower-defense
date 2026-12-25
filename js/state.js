/* Estado global (META), regras de nível, som e toast. */
/* ================= META (coleção, moedas, deck) ================= */
var META = {
  coins: 1000, gems: 60, talentShards: 3,
  cards: SPECIES.map(function(sp,idx){return {unlocked:idx<5, level:1, copies:0, talents:{}};}),
  heroes: {},
  /* 5 decks montáveis (slots 1–5). META.deck é
     sempre o deck ativo (mesma referência de decks[activeDeck]);
     o herói é global, escolhido na aba Heróis. */
  decks: [[0,1,2,3,4],[0,1,2,3,4],[0,1,2,3,4],[0,1,2,3,4],[0,1,2,3,4]],
  activeDeck: 0,
  deck: null,
  heroId: "pikachu",
  shop: [],
  endlessBest: {wave:0, damage:0, kills:0}, /* recorde da Onda Infinita */
  /* PvP ranqueado: todo jogador começa na Arena 1 com 0 troféus;
     só o PvP mexe aqui (campanha/Onda Infinita são só recompensas). */
  pvp: {trophies:0, wins:0, losses:0, best:0},
  /* Progressão: equipamentos do herói, missões, passe mensal e
     prêmios de arena já pagos (js/progression.js). */
  equipment: {items:[], equipped:{}, nextUid:1},
  missions: null,
  battlePass: null,
  arenaRewardsClaimed: [1],
  trophyRoad: {claimed:[]},
  career: {chapter:1, mission:0, progress:0}
};
HEROES.forEach(function(h){META.heroes[h.id]={unlocked:h.rarity==="comum", level:1, copies:0, talents:{}};});
META.deck=META.decks[META.activeDeck];
/* Troca o deck ativo (1–5) mantendo META.deck apontando para ele. */
function setActiveDeck(i){
  META.activeDeck=Math.min(4,Math.max(0,i|0));
  META.deck=META.decks[META.activeDeck];
  return META.activeDeck;
}
function decksContaining(idx){
  var out=[];
  META.decks.forEach(function(d,i){if(d.indexOf(idx)>=0)out.push(i+1);});
  return out;
}
var unlockedUpTo = 0, starsByPhase = {}, clearedPhases = {}, selectedPhase = 0;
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
   valor = custo para o próximo). Cópias pedidas caem conforme a
   raridade, porque cópia rara custa a aparecer; o ouro sobe com
   raridade e nível, sem virar o gargalo.
   Lendária já nasce no Nv. 7 e sobe com poucas cópias:
   Nv. 8 pede 1, Nv. 9 pede 2, e assim por diante até o Nv. 15
   pedir 8 (36 cópias do 7 ao 15). Cada lendária repetida que o
   jogador ganha/comprar entrega exatamente 1 cópia (grantCard). */
var CARD_COPIES_TO_NEXT={
  comum:   [0,2,4,8,15,25,40,60,80,110,150,200,260,340,440],
  raro:    [0,1,2,4,8,13,20,30,40,55,75,100,130,170,220],
  epico:   [0,1,1,2,4,6,10,15,20,28,38,50,65,85,110],
  lendario:[0,1,1,1,1,1,1,1,2,3,4,5,6,7,8]
};
var UPGRADE_GOLD_COST={
  comum:   [0,20,40,70,110,160,220,300,400,520,680,880,1150,1500,2000],
  raro:    [0,30,60,100,160,240,330,450,600,780,1020,1320,1700,2250,3000],
  epico:   [0,45,90,160,250,360,500,675,900,1170,1530,1980,2600,3400,4500],
  lendario:[0,60,120,200,300,420,550,700,900,1200,1600,2100,2700,3500,4500]
};
function copiesToNext(level,idx){
  if(level>=COLLECTION_MAX)return 0;
  var rarity=(idx!==undefined&&SPECIES[idx])?SPECIES[idx].rarity:"comum";
  var table=CARD_COPIES_TO_NEXT[rarity]||CARD_COPIES_TO_NEXT.comum;
  return table[level]||999;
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

function beep(freq, dur, type, vol, delay){
  if(!soundOn) return;
  try{
    if(!audioCtx) audioCtx = new (window.AudioContext||window.webkitAudioContext)();
    if(audioCtx.state==="suspended") audioCtx.resume();
    var t = audioCtx.currentTime + (delay||0);
    var o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type||"sine"; o.frequency.setValueAtTime(freq,t);
    g.gain.setValueAtTime(vol||0.12,t);
    g.gain.exponentialRampToValueAtTime(0.001,t+(dur||0.15));
    o.connect(g); g.connect(audioCtx.destination);
    o.start(t); o.stop(t+(dur||0.15)+0.02);
  }catch(e){}
}
function vibrate(pattern){
  if(window.Settings)Settings.vibrate(pattern);
}
function sfx(name){
  if(name==="leak")vibrate(60);
  else if(name==="win")vibrate([40,60,40]);
  else if(name==="lose")vibrate(140);
  if(name==="summon"){beep(660,.12,"sine",.12);beep(990,.16,"sine",.1,.07);}
  else if(name==="merge"){beep(523,.12,"triangle",.14);beep(784,.12,"triangle",.14,.09);beep(1046,.22,"triangle",.14,.18);}
  else if(name==="wave"){beep(392,.15,"square",.06);beep(392,.15,"square",.06,.18);}
  else if(name==="leak"){beep(196,.3,"sawtooth",.12);beep(147,.35,"sawtooth",.12,.1);}
  else if(name==="win"){var n=[523,659,784,1046];for(var i=0;i<n.length;i++)beep(n[i],.25,"triangle",.14,i*.14);}
  else if(name==="lose"){var m=[392,330,262,196];for(var j=0;j<m.length;j++)beep(m[j],.3,"triangle",.13,j*.17);}
  else if(name==="coin"){beep(1320,.08,"sine",.06);beep(1760,.12,"sine",.05,.06);}
  else if(name==="chest"){var c=[659,784,988,1319];for(var k=0;k<c.length;k++)beep(c[k],.2,"triangle",.13,k*.1);}
  else if(name==="ability"){beep(440,.2,"sawtooth",.08);beep(880,.3,"sawtooth",.07,.08);beep(1320,.35,"triangle",.1,.16);}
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
