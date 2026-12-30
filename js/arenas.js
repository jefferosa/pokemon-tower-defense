/* Arenas e troféus do PvP ranqueado.
   - Todo jogador começa na Arena 1 com 0 troféus.
   - Só o PvP (online ou contra bot) dá/tira troféus e sobe de arena.
     Campanha e Cooperativo são só recompensas (moedas, gemas,
     Fragmentos e cópias) — não mexem em troféus.
   - Cartas são liberadas conforme a arena alcançada (ver campo
     "arena" de cada espécie em data.js); baús comuns, loja e
     campanha só entregam cartas da arena atual para baixo.
     Exceção: o Baú Lendário do Cooperativo (Andar 6 e múltiplos
     de 6) sorteia qualquer lendária, sem filtro de arena.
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
   forte tira menos (e vice-versa).
   Proteção da arena menor: em partida online entre arenas
   diferentes, quem está na arena menor NÃO perde troféus ao
   perder para a arena maior (delta 0 — sem ganho, só sem perda).
   Se o menor vencer, ganha normalmente (com o bônus pela
   diferença); o maior segue a regra comum nos dois sentidos:
   perdendo para o menor perde normalmente e vencendo ganha o
   valor reduzido pela diferença. Contra bot (sempre da arena do
   jogador) nada muda. Sem farm: o menor não ganha nada perdendo
   e o maior continua perdendo quando perde. */
function trophyDelta(myTrophies,oppTrophies,won,opts){
  opts=opts||{};
  var myArena=arenaForTrophies(myTrophies||0).n;
  var oppArena=(opts.oppArena!=null&&isFinite(opts.oppArena))
    ?Math.max(1,Math.floor(opts.oppArena))
    :arenaForTrophies(oppTrophies||0).n;
  if(!won&&!opts.isBot&&myArena<oppArena)return 0;
  var diff=(oppTrophies||0)-(myTrophies||0);
  var clamp=function(v){return Math.max(15,Math.min(45,Math.round(v)));};
  if(won)return clamp(28+diff/20);
  return -clamp(28-diff/20);
}

/* ===== Recompensas do PvP (2.21, enxutas como na referência) =====
   Vitória paga troféus na casa das dezenas, ouro nas centenas e um
   pouco de material de forja; bônus de troféus pela arena e pela
   primeira vitória do dia somam linha a linha no resultado.
   Derrota paga bem menos. PvP continua NÃO dando carta/cópia
   (regra de 29/12/2026): o item pontual é núcleo de elemento
   ocasional (35% na vitória), nunca carta. Ouro grande continua
   vindo do cooperativo/campanha — PvP é troféu e progressão.
   Tabela (arena = arenaPowerLevel, teto 10):
     vitória: ouro 120+10·arena (130–220), forja 7+arena (8–17),
       bônus de arena +2+arena troféus (3–12; Arena 6 = +8),
       1ª vitória do dia +18 troféus, núcleo 35% ×1
     derrota: ouro 25+5·arena (30–75), forja 2+⌊arena/3⌋ (2–5) */
var PVP_FIRST_WIN_TROPHIES=18;
var PVP_WIN_CORE_CHANCE=0.35;
function pvpRewardTable(won,arenaN,opts){
  opts=opts||{};
  var a=arenaPowerLevel(arenaN||1);
  if(won)return {
    coins:120+10*a, forge:7+a,
    arenaBonusTrophies:2+a,
    firstWinTrophies:opts.firstWin?PVP_FIRST_WIN_TROPHIES:0,
    coreChance:PVP_WIN_CORE_CHANCE
  };
  return {coins:25+5*a,forge:2+Math.floor(a/3),
    arenaBonusTrophies:0,firstWinTrophies:0,coreChance:0};
}

/* Aplica o resultado de uma partida PvP: troféus, vitórias/derrotas
   e recorde. opts: {oppArena, isBot, bonusTrophies} — bônus de
   arena/primeira vitória do dia (só na vitória, 2.21) somam ao
   delta base. Retorna {delta,baseDelta,bonusTrophies,before,after,
   arenaBefore,arenaAfter,oppArena,protectedLoss}. */
function applyPvpTrophies(won,oppTrophies,opts){
  opts=opts||{};
  var st=pvpState();
  var before=st.trophies|0;
  var arenaBefore=arenaForTrophies(before);
  var oppArena=(opts.oppArena!=null&&isFinite(opts.oppArena))
    ?Math.max(1,Math.floor(opts.oppArena))
    :arenaForTrophies(oppTrophies||0).n;
  var protectedLoss=!won&&!opts.isBot&&arenaBefore.n<oppArena;
  var baseDelta=trophyDelta(before,oppTrophies,won,
    {oppArena:oppArena,isBot:!!opts.isBot});
  var bonus=won?Math.max(0,opts.bonusTrophies|0):0;
  var delta=baseDelta+bonus;
  st.trophies=Math.max(0,before+delta);
  if(won)st.wins=(st.wins|0)+1;else st.losses=(st.losses|0)+1;
  st.best=Math.max(st.best|0,st.trophies);
  return {
    delta:st.trophies-before, /* pode ser menor em módulo no piso 0 */
    baseDelta:baseDelta,bonusTrophies:bonus,
    before:before, after:st.trophies,
    arenaBefore:arenaBefore,
    arenaAfter:arenaForTrophies(st.trophies),
    oppArena:oppArena,
    protectedLoss:protectedLoss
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
   masterOnly (Charizard Lendário) só entra com source="lendario"
   (Baú Lendário da loja, Arena 10+) — nunca em baú comum, oferta
   comum nem recompensa. Carta lendária não é prêmio de arena. */
function obtainablePool(rarity,source){
  return SPECIES.map(function(sp,idx){return idx;}).filter(function(idx){
    if(SPECIES[idx].removed)return false;
    if(rarity&&SPECIES[idx].rarity!==rarity)return false;
    if(SPECIES[idx].eventOnly&&source!=="event"&&
       !(window.ADMIN&&ADMIN.enabled))return false;
    if(SPECIES[idx].masterOnly&&source!=="lendario"&&
       !(window.ADMIN&&ADMIN.enabled))return false;
    if(window.ADMIN&&ADMIN.enabled)return true;
    if(speciesArena(idx)>currentArena().n)return false;
    /* Carta que já tem cópias suficientes para o Nv. 15 (ou já
       está nele) sai do sorteio: nada de cópia inútil (1.79).
       Vale baús, loja, recompensas, PvP e Cooperativo, pois
       todos sorteiam por aqui. */
    return cardNeedsCopies(idx);
  });
}
/* Pool para uma raridade sorteada, com queda justa: se a raridade
   ainda não tem carta liberada na arena atual (ex.: épico/lendário
   na Arena 1), entrega a raridade abaixo em vez de uma carta
   qualquer. A partir da Arena 2 já há 1 épico e 1 lendário no
   sorteio, e o elenco cresce arena a arena. */
function poolForRarity(rarity,source){
  /* Desce um degrau de cada vez (lendário→épico→raro→comum)
     quando a raridade sorteada não tem carta liberada na arena
     ou todas as dela já estão maximizáveis. Se nem comum tiver
     carta útil, devolve [] e quem chamou converte o prêmio
     (ouro/baú de escolha de núcleo), sem travar. */
  var chain={lendario:["lendario","epico","raro","comum"],
    epico:["epico","raro","comum"],raro:["raro","comum"],
    comum:["comum"]}[rarity]||[rarity];
  for(var i=0;i<chain.length;i++){
    var pool=obtainablePool(chain[i],source);
    if(pool.length)return pool;
  }
  return [];
}
/* Cartas que estreiam numa arena (para mostrar no hub/modal). */
function speciesUnlockedAtArena(arenaN){
  return SPECIES.map(function(sp,idx){return idx;})
    .filter(function(idx){return !SPECIES[idx].removed&&!SPECIES[idx].eventOnly&&speciesArena(idx)===arenaN;});
}

/* ===== Épicos/lendários liberados por arena =====
   A partir da Arena 2 já começa a ter chance de vir épico e
   lendário: épicos liberando aos poucos (Abra 2, Gastly e
   Magnemite Engenheiro 3, Scyther 4, Dratini e Mime Jr. 5,
   Lapras 6, Snorlax 7, Aerodactyl 8, Magikarp 9) e lendários
   liberando aos poucos (Articuno 2, Xerneas 3, Zapdos 4, Mew Arlequim 5,
   Moltres 6, Celebi 7, Mewtwo 9 e Charizard Lendário
   10 — este só em fontes difíceis, fora de sorteio comum). */
function rarityUnlockCounts(arenaN){
  var n=arenaPowerLevel(arenaN==null?currentArena().n:arenaN);
  var counts={epico:0,lendario:0,lendarioSorteio:0};
  SPECIES.forEach(function(sp){
    if(sp.removed||(sp.arena||1)>n)return;
    if(sp.rarity==="epico")counts.epico++;
    if(sp.rarity==="lendario"){
      counts.lendario++;
      if(!sp.masterOnly&&!sp.eventOnly)counts.lendarioSorteio++;
    }
  });
  return counts;
}
function epicLegendaryUnlockText(arenaN){
  var n=arenaPowerLevel(arenaN==null?currentArena().n:arenaN);
  var c=rarityUnlockCounts(n);
  if(n<2)return "🔮👑 Épicos e lendários começam a poder vir na Arena 2";
  var txt="🔮 "+c.epico+" épico"+(c.epico===1?"":"s")+" e 👑 "+
    c.lendarioSorteio+" lendário"+(c.lendarioSorteio===1?"":"s")+
    " já podem vir na Arena "+n;
  if(n>=10)txt+=" (+ Charizard Lendário no Baú Lendário da loja, oferta raríssima da loja, Passe Nv. 30 e Baú Lendário do Cooperativo)";
  return txt;
}
/* Chance de épico/lendário sobe com a arena: os pesos-base de cada
   fonte valem na Arena 10; na Arena 2 valem uma fração deles e na
   Arena 1 são zero (nada de épico/lendário antes da hora). */
function arenaRarityWeights(weights,arenaN){
  var n=arenaPowerLevel(arenaN==null?currentArena().n:arenaN);
  var out={lendarioW:0,epicoW:0,raroW:(weights&&weights.raroW)||0};
  if(n<2)return out;
  var epicScale=Math.min(1,0.35+0.09*(n-2));
  var lendScale=Math.min(1,0.20+0.11*(n-2));
  out.epicoW=((weights&&weights.epicoW)||0)*epicScale;
  out.lendarioW=((weights&&weights.lendarioW)||0)*lendScale;
  return out;
}
