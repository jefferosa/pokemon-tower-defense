/* Arenas e troféus do PvP ranqueado.
   - Todo jogador começa na Arena 1 com 0 troféus.
   - Só o PvP (online ou contra bot) dá/tira troféus e sobe de arena.
     Campanha e Onda Infinita são só recompensas (moedas, gemas,
     Fragmentos e cópias) — não mexem em troféus.
   - Cartas são liberadas conforme a arena alcançada (ver campo
     "arena" de cada espécie em data.js); baús, loja, campanha e
     Onda Infinita só entregam cartas da arena atual para baixo.
     Carta já desbloqueada antes desta versão continua sua para
     sempre (nada do deck salvo quebra). */

/* Escada de arenas: Arena 2 aos 500 troféus, subindo  (intervalos cada vez maiores). */
var ARENAS=[
  {n:1,  name:"Pallet",        trophies:0,    icon:"🌱"},
  {n:2,  name:"Viridian",      trophies:500,  icon:"🌲"},
  {n:3,  name:"Pewter",        trophies:1000, icon:"🪨"},
  {n:4,  name:"Cerulean",      trophies:1600, icon:"💧"},
  {n:5,  name:"Vermilion",     trophies:2300, icon:"⚡"},
  {n:6,  name:"Celadon",       trophies:3100, icon:"🌿"},
  {n:7,  name:"Fuchsia",       trophies:4000, icon:"☠️"},
  {n:8,  name:"Saffron",       trophies:5000, icon:"🔮"},
  {n:9,  name:"Cinnabar",      trophies:6200, icon:"🌋"},
  {n:10, name:"Liga Pokémon",  trophies:7600, icon:"👑"}
];

function pvpState(){
  if(!META.pvp)META.pvp={trophies:0,wins:0,losses:0,best:0};
  return META.pvp;
}
function pvpTrophies(){return Math.max(0,pvpState().trophies|0);}
function arenaForTrophies(trophies){
  var cur=ARENAS[0];
  ARENAS.forEach(function(a){if(trophies>=a.trophies)cur=a;});
  return cur;
}
function currentArena(){
  /* ADM testa tudo: arena máxima para desbloqueio de cartas. */
  if(window.ADMIN&&ADMIN.enabled)return ARENAS[ARENAS.length-1];
  return arenaForTrophies(pvpTrophies());
}
function nextArena(){
  var cur=arenaForTrophies(pvpTrophies());
  return ARENAS[cur.n]||null; /* ARENAS é 0-based: cur.n é o próximo índice */
}
/* Progresso (0–1) dentro da arena atual até a próxima. */
function arenaProgress(){
  var t=pvpTrophies(), cur=arenaForTrophies(t), next=ARENAS[cur.n];
  if(!next)return 1;
  return Math.max(0,Math.min(1,(t-cur.trophies)/(next.trophies-cur.trophies)));
}

/* Troféus ganhos/perdidos conforme a diferença para o oponente:
   vencer alguém mais forte rende mais; perder para alguém mais
   forte tira menos (e vice-versa), . */
function trophyDelta(myTrophies,oppTrophies,won){
  var diff=(oppTrophies||0)-(myTrophies||0);
  var clamp=function(v){return Math.max(15,Math.min(45,Math.round(v)));};
  if(won)return clamp(28+diff/20);
  return -clamp(28-diff/20);
}

/* Aplica o resultado de uma partida PvP: troféus, vitórias/derrotas
   e recorde. Retorna {delta,before,after,arenaBefore,arenaAfter}. */
function applyPvpTrophies(won,oppTrophies){
  var st=pvpState();
  var before=st.trophies|0;
  var delta=trophyDelta(before,oppTrophies,won);
  st.trophies=Math.max(0,before+delta);
  if(won)st.wins=(st.wins|0)+1;else st.losses=(st.losses|0)+1;
  st.best=Math.max(st.best|0,st.trophies);
  return {
    delta:st.trophies-before, /* pode ser menor em módulo no piso 0 */
    before:before, after:st.trophies,
    arenaBefore:arenaForTrophies(before),
    arenaAfter:arenaForTrophies(st.trophies)
  };
}

/* ===== Desbloqueio de cartas por arena ===== */
function speciesArena(idx){
  var sp=SPECIES[idx];
  return sp&&sp.arena?sp.arena:1;
}
/* A carta pode ser obtida/usada na arena atual?
   Carta já desbloqueada continua válida mesmo se a arena dela for
   maior que a atual (transição justa para quem já jogava). */
function cardArenaUnlocked(idx){
  if(window.ADMIN&&ADMIN.enabled)return true;
  if(META.cards[idx]&&META.cards[idx].unlocked)return true;
  return currentArena().n>=speciesArena(idx);
}
/* Pool de cartas que baús/loja/recompensas podem entregar agora:
   só cartas da arena atual para baixo (ADM: todas). Carta
   masterOnly (Charizard Lendário) só entra com source="mestre"
   (Baú Mestre) — nunca em loja nem recompensa comum. */
function obtainablePool(rarity,source){
  return SPECIES.map(function(sp,idx){return idx;}).filter(function(idx){
    if(rarity&&SPECIES[idx].rarity!==rarity)return false;
    if(SPECIES[idx].masterOnly&&source!=="mestre"&&
       !(window.ADMIN&&ADMIN.enabled))return false;
    if(window.ADMIN&&ADMIN.enabled)return true;
    return speciesArena(idx)<=currentArena().n;
  });
}
/* Pool para uma raridade sorteada, com queda justa: se a raridade
   ainda não tem carta liberada na arena atual (ex.: lendário antes
   da Arena 9), entrega épico em vez de uma carta qualquer. */
function poolForRarity(rarity,source){
  var pool=obtainablePool(rarity,source);
  if(!pool.length&&rarity==="lendario")pool=obtainablePool("epico",source);
  if(!pool.length&&(rarity==="lendario"||rarity==="epico"))pool=obtainablePool("raro",source);
  if(!pool.length)pool=obtainablePool(null,source);
  return pool;
}
/* Cartas que estreiam numa arena (para mostrar no hub/modal). */
function speciesUnlockedAtArena(arenaN){
  return SPECIES.map(function(sp,idx){return idx;})
    .filter(function(idx){return speciesArena(idx)===arenaN;});
}
