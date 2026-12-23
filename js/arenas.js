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

/* Escada de arenas: Arena 2 aos 200 troféus e Arena 10 aos 2.600.
   Depois da Arena 10 a escada continua sem fim nas arenas de
   prestígio da Liga Pokémon (11, 12, 13...), uma a cada +300
   troféus: 11 aos 2.900, 12 aos 3.200, 13 aos 3.500 e por aí vai.
   Nenhuma carta nova trava além da Arena 10. */
var ARENAS=[
  {n:1,  name:"Pallet",        trophies:0,    icon:"🌱"},
  {n:2,  name:"Viridian",      trophies:200,  icon:"🌲"},
  {n:3,  name:"Pewter",        trophies:400,  icon:"🪨"},
  {n:4,  name:"Cerulean",      trophies:700,  icon:"💧"},
  {n:5,  name:"Vermilion",     trophies:1000, icon:"⚡"},
  {n:6,  name:"Celadon",       trophies:1300, icon:"🌿"},
  {n:7,  name:"Fuchsia",       trophies:1600, icon:"☠️"},
  {n:8,  name:"Saffron",       trophies:2000, icon:"🔮"},
  {n:9,  name:"Cinnabar",      trophies:2300, icon:"🌋"},
  {n:10, name:"Liga Pokémon",  trophies:2600, icon:"👑"}
];
var ARENA_BASE_MAX=10;
var ARENA_PRESTIGE_STEP=300;
function romanNumeral(n){
  var table=[[1000,"M"],[900,"CM"],[500,"D"],[400,"CD"],[100,"C"],
    [90,"XC"],[50,"L"],[40,"XL"],[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]];
  var out="";
  table.forEach(function(pair){
    while(n>=pair[0]){out+=pair[1];n-=pair[0];}
  });
  return out||"I";
}
/* Arena pelo número, inclusive prestígio acima da 10:
   Arena 11 = Liga Pokémon II (2.900), 12 = III (3.200)... */
function arenaByNumber(n){
  n=Math.max(1,Math.floor(n)||1);
  if(n<=ARENA_BASE_MAX)return ARENAS[n-1];
  return {n:n,name:"Liga Pokémon "+romanNumeral(n-ARENA_BASE_MAX+1),
    trophies:ARENAS[ARENA_BASE_MAX-1].trophies+
      (n-ARENA_BASE_MAX)*ARENA_PRESTIGE_STEP,
    icon:"👑",prestige:true};
}
/* Força de batalha/bot/recompensa por arena tem teto na Arena 10:
   prestígio é título e prêmio, não monstros infinitamente fortes. */
function arenaPowerLevel(n){
  return Math.max(1,Math.min(ARENA_BASE_MAX,Math.floor(n)||1));
}

function pvpState(){
  if(!META.pvp)META.pvp={trophies:0,wins:0,losses:0,best:0};
  return META.pvp;
}
function pvpTrophies(){return Math.max(0,pvpState().trophies|0);}
function arenaForTrophies(trophies){
  var t=Math.max(0,Math.floor(trophies)||0);
  var top=ARENAS[ARENA_BASE_MAX-1];
  if(t>=top.trophies)
    return arenaByNumber(ARENA_BASE_MAX+
      Math.floor((t-top.trophies)/ARENA_PRESTIGE_STEP));
  var cur=ARENAS[0];
  ARENAS.forEach(function(a){if(t>=a.trophies)cur=a;});
  return cur;
}
function currentArena(){
  /* ADM testa tudo: Arena 13 (prestígio) para desbloqueio de cartas
     e exibições acima da Liga. O snapshot restaura o save real. */
  if(window.ADMIN&&ADMIN.enabled)return arenaByNumber(13);
  return arenaForTrophies(pvpTrophies());
}
/* Sempre existe próxima arena: depois da 10 vêm as de prestígio. */
function nextArena(){
  return arenaByNumber(arenaForTrophies(pvpTrophies()).n+1);
}
/* Progresso (0–1) dentro da arena atual até a próxima. */
function arenaProgress(){
  var t=pvpTrophies(), cur=arenaForTrophies(t), next=arenaByNumber(cur.n+1);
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
