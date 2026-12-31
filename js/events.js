/* Eventos semanais (2.39): rotação automática por semana,
   formatos jogáveis contra bot com decks pré-montados, trilha
   de recompensas, missões do festival e fichas que persistem
   entre eventos. Carta de evento (Genesect) só sai daqui:
   trilha do evento e loja de fichas — nunca de baú/loja comum/
   passe/sorteio (pool exclui eventOnly, js/arenas.js). */
var EVENT_FORMATS=[
 {id:"mirror",icon:"🪞",name:"Combinação de Espelho",
  desc:"Os dois lados jogam com o MESMO deck pré-montado da semana. Vence quem funde e posiciona melhor — coleção não pesa."},
 {id:"masters",icon:"🏆",name:"Torneio dos Mestres",
  desc:"Escolha 1 dos decks pré-montados dos mestres. Depois da batalha o deck usado descansa por 2 partidas: rotacione!"},
 {id:"festival",icon:"🎪",name:"Festival de Talentos",
  desc:"Estreia da carta de evento: jogue com o Genesect no deck do festival, cumpra as missões e avance na trilha para ganhar o seu."},
 {id:"star",icon:"⭐",name:"Estrela da Semana",
  desc:"Uma lendária é a estrela da semana e já entra no seu deck pré-montado. Vença com ela para pontuar em dobro."}
];
/* Decks pré-montados por nome (índices resolvidos na hora). */
var EVENT_PRESET_DECKS=[
 {name:"Robô Supremo",hero:"charizard",cards:["Genesect","Zapdos","Magnemite","Pichu","Geodude"]},
 {name:"Harmonia Psíquica",hero:"gengar",cards:["Mewtwo","Xatu","Abra","Gastly","Caterpie"]},
 {name:"Fúria Ígnea",hero:"charizard",cards:["Moltres","Charmander","Ponyta","Oddish","Weedle"]},
 {name:"Floresta Viva",hero:"venusaur",cards:["Celebi","Xerneas","Bulbasaur","Eevee","Pidgey"]},
 {name:"Gelo Eterno",hero:"blastoise",cards:["Articuno","Swinub","Squirtle","Lapras","Froslass"]},
 {name:"Sombras",hero:"gengar",cards:["Giratina","Mismagius","Spiritomb","Zubat","Nidoran♂"]}
];
function eventSpeciesIdx(name){
  for(var i=0;i<SPECIES.length;i++)
    if(!SPECIES[i].removed&&SPECIES[i].names[0]===name)return i;
  return 0;
}
function eventPresetDeck(i){
  var p=EVENT_PRESET_DECKS[((i%EVENT_PRESET_DECKS.length)+EVENT_PRESET_DECKS.length)%EVENT_PRESET_DECKS.length];
  return {name:p.name,hero:p.hero,cards:p.cards.map(eventSpeciesIdx)};
}
/* Semana do evento: segunda a domingo (horário local). A
   estreia (semana de 28/12/2026) é o Festival do Genesect;
   depois a rotação segue Espelho → Mestres → Festival → Estrela. */
function eventWeekInfo(now){
  var d=now?new Date(now):new Date();
  var day=(d.getDay()+6)%7; /* 0 = segunda */
  var monday=new Date(d.getFullYear(),d.getMonth(),d.getDate()-day);
  var epochMonday=new Date(1970,0,5); /* segunda-feira */
  var week=Math.round((monday-epochMonday)/604800000);
  var format=EVENT_FORMATS[((week+1)%4+4)%4];
  return {week:week,key:"w"+week,format:format,
    startsAt:monday.getTime(),endsAt:monday.getTime()+7*86400000};
}
function ensureEvents(now){
  if(!META.events||typeof META.events!=="object")META.events={};
  var ev=META.events;
  ev.tokens=Math.max(0,ev.tokens|0);
  var info=eventWeekInfo(now);
  if(ev.weekKey!==info.key){
    ev.weekKey=info.key;ev.points=0;ev.wins=0;ev.plays=0;
    ev.claimed={};ev.missionsClaimed={};ev.deckCooldown={};
    /* fichas NÃO expiram entre eventos */
  }
  ev.points=Math.max(0,ev.points|0);ev.wins=Math.max(0,ev.wins|0);
  ev.plays=Math.max(0,ev.plays|0);
  if(!ev.claimed)ev.claimed={};
  if(!ev.missionsClaimed)ev.missionsClaimed={};
  if(!ev.deckCooldown)ev.deckCooldown={};
  return ev;
}
function eventStarIdx(info){
  var pool=SPECIES.map(function(sp,idx){return idx;}).filter(function(idx){
    return !SPECIES[idx].removed&&SPECIES[idx].rarity==="lendario"&&
      !SPECIES[idx].eventOnly&&!SPECIES[idx].masterOnly;});
  return pool[Math.abs(info.week)%pool.length];
}
/* Trilha: 12 estágios, 100 pontos cada (vitória 100, derrota
   0 — derrota no evento não ganha nada, regra do Jefferson
   30/12/2026). Carta de evento no estágio 6 do Festival
   (estreia) e no 12 dos outros formatos.
   Fichas ganháveis por evento: no máximo 100, o suficiente
   para 1 lendário do evento na loja de fichas (o outro vem
   da trilha): 5 por vitória até a 12ª (60) + 25 da trilha
   (igual nos dois casos de carta) + 15 das missões = 100.
   Fichas guardadas acumulam para os próximos eventos. */
function eventTrackRewards(info){
  var gen=genesectSpeciesIdx();
  var cardStage=info.format.id==="festival"?6:12;
  var festival=info.format.id==="festival";
  var rewards=[
   {kind:"tokens",qty:5,label:"🎟️ 5 fichas"},
   {kind:"coins",qty:3000,label:"🪙 3.000"},
   {kind:"tokens",qty:5,label:"🎟️ 5 fichas"},
   {kind:"forge",qty:40,label:"🔨 40 de forja"},
   {kind:"gems",qty:15,label:"💎 15"},
   {kind:"tokens",qty:5,label:"🎟️ 5 fichas"},
   {kind:"coreChoice",qty:1,label:"🎁 Baú de escolha de núcleo"},
   {kind:"coins",qty:8000,label:"🪙 8.000"},
   /* estágio 9 compensa o estágio da carta: trilha paga
      25 fichas tanto no Festival (carta no 6) quanto nos
      outros formatos (carta no 12) */
   {kind:"tokens",qty:festival?5:10,
    label:"🎟️ "+(festival?5:10)+" fichas"},
   {kind:"gems",qty:30,label:"💎 30"},
   {kind:"forge",qty:100,label:"🔨 100 de forja"},
   {kind:"tokens",qty:10,label:"🎟️ 10 fichas"}];
  rewards[cardStage-1]={kind:"eventCard",idx:gen,qty:1,
    label:"🤖 Genesect (carta de evento)"};
  return rewards;
}
function eventStageUnlocked(stage,ev){
  return (ev||ensureEvents()).points>=stage*100;
}
function claimEventStage(stage){
  var ev=ensureEvents(),info=eventWeekInfo();
  if(stage<1||stage>12||ev.claimed[stage]||!eventStageUnlocked(stage,ev))
    return null;
  var rw=eventTrackRewards(info)[stage-1];
  ev.claimed[stage]=true;
  var label=grantEventReward(rw);
  if(window.SaveManager)SaveManager.persistLocal();
  return label;
}
function grantEventReward(rw){
  if(rw.kind==="tokens"){META.events.tokens+=rw.qty;return rw.label;}
  if(rw.kind==="coins"){META.coins+=rw.qty;return rw.label;}
  if(rw.kind==="gems"){META.gems+=rw.qty;return rw.label;}
  if(rw.kind==="forge"){grantForgeMaterial(rw.qty);return rw.label;}
  if(rw.kind==="coreChoice"){grantCoreChoiceChests(rw.qty);return rw.label;}
  if(rw.kind==="eventCard"){
    var rewards=[];grantCard(rw.idx,1,rewards);
    return rewards[0]&&rewards[0].isNew
      ?"🤖 Genesect desbloqueado (já no Nv. 7)!":"🤖 +1 cópia do Genesect!";
  }
  return rw.label;
}
/* Missões da semana: só vitórias contam (derrota não ganha
   nada); prêmio em fichas, uma vez por semana, 15 no total. */
var EVENT_MISSIONS=[
 {id:"win1",label:"Vencer 1 batalha do evento",need:1,stat:"wins",tokens:3},
 {id:"win3",label:"Vencer 3 batalhas do evento",need:3,stat:"wins",tokens:3},
 {id:"win6",label:"Vencer 6 batalhas do evento",need:6,stat:"wins",tokens:3},
 {id:"win9",label:"Vencer 9 batalhas do evento",need:9,stat:"wins",tokens:3},
 {id:"win12",label:"Vencer 12 batalhas do evento",need:12,stat:"wins",tokens:3}
];
function claimEventMission(id){
  var ev=ensureEvents();
  var m=EVENT_MISSIONS.filter(function(x){return x.id===id;})[0];
  if(!m||ev.missionsClaimed[id]||ev[m.stat]<m.need)return null;
  ev.missionsClaimed[id]=true;ev.tokens+=m.tokens;
  if(window.SaveManager)SaveManager.persistLocal();
  return m;
}
/* Loja de fichas: carta de evento garantida por 100 fichas
   (molde do baú de 100 tokens da referência), sem sorteio. */
var EVENT_SHOP=[
 {id:"genesect",label:"🤖 Genesect (carta de evento)",price:100,kind:"eventCard"},
 {id:"coreChoice",label:"🎁 Baú de escolha de núcleo",price:30,kind:"coreChoice",qty:1},
 {id:"gems",label:"💎 25 cristais",price:40,kind:"gems",qty:25},
 {id:"forge",label:"🔨 80 de forja",price:25,kind:"forge",qty:80},
 {id:"coins",label:"🪙 10.000 de ouro",price:20,kind:"coins",qty:10000}
];
function buyEventShop(id){
  var ev=ensureEvents();
  var item=EVENT_SHOP.filter(function(x){return x.id===id;})[0];
  if(!item||ev.tokens<item.price)return null;
  if(item.kind==="eventCard"&&!cardNeedsCopies(genesectSpeciesIdx()))
    return null;
  ev.tokens-=item.price;
  var label=grantEventReward(item.kind==="eventCard"
    ?{kind:"eventCard",idx:genesectSpeciesIdx(),label:item.label}:item);
  if(window.SaveManager)SaveManager.persistLocal();
  return label;
}
/* Monta a batalha do formato da semana. Deck pré-montado dos
   dois lados (nível de coleção do evento: 11 p/ os dois, via
   G.eventLevel e perfil do bot) — coleção não pesa. */
function eventBattleSetup(deckChoice){
  var info=eventWeekInfo(),ev=ensureEvents();
  var mine,botDeck,botName="Rival do Evento (Bot)";
  if(info.format.id==="mirror"){
    mine=eventPresetDeck(info.week);botDeck=mine;
  }else if(info.format.id==="masters"){
    var choice=Math.max(0,Math.min(3,deckChoice|0));
    if((ev.deckCooldown[choice]||0)>0)return null;
    mine=eventPresetDeck(choice);
    botDeck=eventPresetDeck(choice+1+(info.week%3));
    ev.deckCooldown[choice]=2;
  }else if(info.format.id==="festival"){
    mine=eventPresetDeck(0);botDeck=eventPresetDeck(5);
  }else{ /* star */
    var star=eventStarIdx(info);
    mine=eventPresetDeck(info.week);
    if(mine.cards.indexOf(star)<0)mine.cards[0]=star;
    botDeck=eventPresetDeck(info.week+2);
  }
  return {info:info,mine:mine,botDeck:botDeck,botName:botName,
    deckChoice:deckChoice|0};
}
function startEventBattle(deckChoice){
  var setup=eventBattleSetup(deckChoice);
  if(!setup){toast("⏳ Esse deck está descansando — escolha outro!");return false;}
  var ev=ensureEvents();ev.plays++;
  Object.keys(ev.deckCooldown).forEach(function(k){
    if(k|0!==setup.deckChoice&&ev.deckCooldown[k]>0)ev.deckCooldown[k]--;
  });
  var restoreDeck=META.deck.slice(),restoreHero=META.heroId;
  META.deck=setup.mine.cards.slice();
  if(META.heroes[setup.mine.hero]&&META.heroes[setup.mine.hero].unlocked)
    META.heroId=setup.mine.hero;
  PVP.startEventMatch({format:setup.info.format,weekKey:setup.info.key,
    restoreDeck:restoreDeck,restoreHero:restoreHero,
    botDeck:setup.botDeck.cards.slice(),botHero:setup.botDeck.hero,
    botName:setup.botName,eventLevel:11});
  return true;
}
function onEventBattleEnd(won){
  var ev=ensureEvents(),info=eventWeekInfo();
  /* Derrota no evento não ganha nada: sem pontos, fichas,
     missão ou XP do passe. Vitória: 100 pontos (200 na
     Estrela) e 5 fichas só até a 12ª vitória — depois da
     trilha completa, para de ganhar ficha. */
  var points=0,tokens=0;
  if(won){
    points=info.format.id==="star"?200:100;
    tokens=ev.wins<12?5:0;
    ev.wins++;
    trackMission("battlePlayed",1);
    trackMission("battleWon",1);
    addPassXp(15);
  }
  ev.points=Math.min(1200,ev.points+points);ev.tokens+=tokens;
  return {points:points,tokens:tokens,totalPoints:ev.points,
    totalTokens:ev.tokens,format:info.format};
}
function eventTimeLeftText(info){
  var ms=Math.max(0,info.endsAt-Date.now());
  var d=Math.floor(ms/86400000),h=Math.floor(ms%86400000/3600000);
  return d>0?d+"d "+h+"h":h+"h "+Math.floor(ms%3600000/60000)+"m";
}
function renderEvent(){
  var body=$("eventBody");if(!body)return;
  var ev=ensureEvents(),info=eventWeekInfo(),f=info.format;
  var gen=genesectSpeciesIdx(),genState=META.cards[gen];
  var next=EVENT_FORMATS[(EVENT_FORMATS.indexOf(f)+1)%EVENT_FORMATS.length];
  var html='<div class="event-hero">'+
    '<div class="event-hero-main"><span class="event-kicker">EVENTO DA SEMANA · termina em '+eventTimeLeftText(info)+'</span>'+
    '<h2>'+f.icon+" "+f.name+'</h2><p>'+f.desc+'</p>'+
    '<div class="event-wallet"><span>🎟️ <b>'+ev.tokens+'</b> fichas</span>'+
    '<span>⭐ <b>'+ev.points+'</b> pontos</span>'+
    '<span>🏆 <b>'+ev.wins+'</b> vitórias</span></div></div>'+
    '<div class="event-card-spot"><img src="'+imgSrc(649)+'" alt="Genesect">'+
    '<b>🤖 Genesect</b><small>'+(genState.unlocked
      ?"Na sua coleção · Nv. "+genState.level
      :"Carta de evento — só aqui")+'</small></div></div>';
  if(f.id==="masters"){
    html+='<h3 class="event-sec">Escolha seu deck de mestre</h3><div class="event-decks">';
    for(var i=0;i<4;i++){
      var p=eventPresetDeck(i),cd=ev.deckCooldown[i]||0;
      html+='<div class="event-deck"><b>'+p.name+'</b><div class="event-deck-cards">'+
        p.cards.map(function(idx){
          return '<img src="'+imgSrc(SPECIES[idx].dex[0])+'" alt="'+SPECIES[idx].names[0]+'" title="'+SPECIES[idx].names[0]+'">';
        }).join("")+'</div>'+
        '<button type="button" class="btn green" data-event-deck="'+i+'"'+
        (cd>0?" disabled":"")+'>'+(cd>0?"⏳ Descansa "+cd:"⚔️ Batalhar")+'</button></div>';
    }
    html+='</div>';
  }else{
    var setupDeck=f.id==="mirror"?eventPresetDeck(info.week)
      :f.id==="festival"?eventPresetDeck(0):null;
    html+='<div class="event-play"><div><b>'+(f.id==="star"
      ?"⭐ Estrela: "+SPECIES[eventStarIdx(info)].names[0]
      :"Deck pré-montado: "+setupDeck.name)+'</b>'+
      '<small>Vitória = 100 pontos e 🎟️ 5 (até a 12ª vitória) · derrota não ganha nada · fichas acumulam p/ os próximos eventos</small></div>'+
      '<button type="button" class="btn green big" data-event-play="1">⚔️ Batalhar no evento</button></div>';
  }
  /* Trilha de recompensas */
  html+='<h3 class="event-sec">Trilha do evento</h3><div class="event-track">';
  eventTrackRewards(info).forEach(function(rw,i){
    var stage=i+1,unlocked=eventStageUnlocked(stage,ev),claimed=!!ev.claimed[stage];
    html+='<div class="event-stage'+(claimed?" claimed":unlocked?" ready":"")+'">'+
      '<span class="event-stage-n">'+stage+'</span><span class="event-stage-label">'+rw.label+'</span>'+
      '<small>'+stage*100+' pts</small>'+
      (claimed?'<span class="event-stage-done">✓</span>'
        :'<button type="button" class="btn small" data-event-claim="'+stage+'"'+
          (unlocked?"":" disabled")+'>Resgatar</button>')+'</div>';
  });
  html+='</div><h3 class="event-sec">Missões da semana</h3><div class="event-missions">';
  EVENT_MISSIONS.forEach(function(m){
    var done=ev[m.stat]>=m.need,claimed=!!ev.missionsClaimed[m.id];
    html+='<div class="event-mission"><span>'+m.label+
      ' <small>('+Math.min(ev[m.stat],m.need)+"/"+m.need+')</small></span>'+
      (claimed?'<span class="event-stage-done">✓</span>'
        :'<button type="button" class="btn small" data-event-mission="'+m.id+'"'+
          (done?"":" disabled")+'>🎟️ '+m.tokens+'</button>')+'</div>';
  });
  html+='</div><h3 class="event-sec">Loja de fichas 🎟️ '+ev.tokens+'</h3><div class="event-shop">';
  EVENT_SHOP.forEach(function(item){
    var maxed=item.kind==="eventCard"&&!cardNeedsCopies(gen);
    html+='<div class="event-shop-item"><span>'+item.label+'</span>'+
      '<button type="button" class="btn small" data-event-buy="'+item.id+'"'+
      (ev.tokens>=item.price&&!maxed?"":" disabled")+'>🎟️ '+item.price+'</button></div>';
  });
  html+='</div><p class="event-next">Semana que vem: '+next.icon+" "+next.name+
    ' · fichas guardadas continuam valendo.</p>';
  body.innerHTML=html;
  body.querySelectorAll("[data-event-play]").forEach(function(b){
    b.addEventListener("click",function(){startEventBattle(0);});});
  body.querySelectorAll("[data-event-deck]").forEach(function(b){
    b.addEventListener("click",function(){
      startEventBattle(b.getAttribute("data-event-deck")|0);});});
  body.querySelectorAll("[data-event-claim]").forEach(function(b){
    b.addEventListener("click",function(){
      var label=claimEventStage(b.getAttribute("data-event-claim")|0);
      if(label){toast("🎉 "+label);sfx("coin");renderMeta();}});});
  body.querySelectorAll("[data-event-mission]").forEach(function(b){
    b.addEventListener("click",function(){
      var m=claimEventMission(b.getAttribute("data-event-mission"));
      if(m){toast("🎟️ +"+m.tokens+" fichas!");sfx("coin");renderMeta();}});});
  body.querySelectorAll("[data-event-buy]").forEach(function(b){
    b.addEventListener("click",function(){
      var label=buyEventShop(b.getAttribute("data-event-buy"));
      if(label){toast("🎉 "+label);sfx("coin");renderMeta();}});});
}
