/* Modo Onda Infinita (só recompensas; ranqueado é o PvP): ondas sem fim,
   cada vez mais fortes, mini-chefe a cada 5 ondas, chefão a cada 10,
   3 corações de vida e tela de resultado com dano e recompensas.
   Reutiliza o motor de batalha (invocação, fusão, herói, habilidade). */

var ENDLESS_BOSSES=[
  {name:"Pidgeot Selvagem",dex:18,type:"plant"},
  {name:"Gyarados Furioso",dex:130,type:"water"},
  {name:"Onix Gigante",dex:95,type:"rock"},
  {name:"Charizard Selvagem",dex:6,type:"fire"},
  {name:"Zapdos",dex:145,type:"electric"},
  {name:"Articuno",dex:144,type:"ice"},
  {name:"Muk Tóxico",dex:89,type:"poison"},
  {name:"Mewtwo",dex:150,type:"psychic"}
];

/* Início direto (botão do modal e "jogar de novo" do resultado).
   A escolha do deck acontece no modal da Onda Infinita. */
function startEndless(){
  if(META.deck.length<5){
    toast("Deck "+(META.activeDeck+1)+" incompleto — monte 5 Pokémon na aba Coleção!");
    showTab("collection"); return;
  }
  startBattle(0,"endless");
}

/* Tipos que aparecem conforme a onda avança. */
function endlessTypes(wave){
  var types=["plant","water","rock"];
  if(wave>=4)types.push("fire","electric");
  if(wave>=7)types.push("ice","poison");
  if(wave>=11)types.push("ghost","psychic","dragon");
  return types;
}
/* Vida base da onda: cresce ~18% por onda, sem teto. */
function endlessBaseHp(wave){
  return 26*Math.pow(1.18,wave-1)*(1+wave*0.04);
}

function startEndlessWave(){
  G.wave++; G.waveActive=true; G.spawnTimer=0;
  /* Cenário muda de região a cada 5 ondas. */
  G.themePhase=Math.floor((G.wave-1)/5)%PHASES.length;
  var types=endlessTypes(G.wave);
  var baseHp=endlessBaseHp(G.wave);
  var count=8+Math.min(24,Math.round(G.wave*1.2));
  var isBossWave=G.wave%10===0;
  var isMinibossWave=!isBossWave&&G.wave%5===0;
  G.spawnQueue=[];
  for(var i=0;i<count;i++){
    var roll=Math.random(), kind="normal";
    var fastChance=G.wave>=3?Math.min(0.34,0.16+G.wave*0.008):0;
    var tankChance=G.wave>=4?Math.min(0.30,0.10+G.wave*0.007):0;
    if(roll<fastChance)kind="fast";
    else if(roll>1-tankChance)kind="tank";
    var type=pick(types);
    var spec=makeEnemySpec(type,pick(ENEMIES[type]),kind,baseHp);
    spec.leak=1; /* na Onda Infinita, monstro comum tira 1 coração */
    if(kind==="tank")spec.reward=8;
    G.spawnQueue.push(spec);
  }
  if(isBossWave||isMinibossWave){
    var tier=Math.floor(G.wave/5)-1;
    var boss=ENDLESS_BOSSES[tier%ENDLESS_BOSSES.length];
    var cycle=Math.floor(tier/ENDLESS_BOSSES.length);
    var name=boss.name+(cycle>0?" +"+cycle:"");
    var spec2;
    if(isBossWave){
      spec2=makeEnemySpec(boss.type,{name:name,dex:boss.dex},"boss",
        baseHp*16*(1+G.wave/60));
      spec2.leak=2; /* chefão tira 2 corações */
      spec2.reward=100;
      toast("👑 Onda "+G.wave+": o chefão "+name+" está vindo! Se passar, tira 2 corações!");
    }else{
      spec2=makeEnemySpec(boss.type,{name:name,dex:boss.dex},"miniboss",
        baseHp*8*(1+G.wave/50));
      spec2.leak=1;
      toast("⭐ Onda "+G.wave+": mini-chefe "+name+" a caminho!");
    }
    /* O chefe vem no meio da onda, com a horda ao redor. */
    G.spawnQueue.splice(Math.floor(G.spawnQueue.length/2),0,spec2);
  }
  G.waveTotal=G.spawnQueue.length;
  G.waveStartedAt=G.time;
  sfx("wave"); updateHUD();
}

/* Recompensas da corrida: moedas e cópias. Gemas/Fragmentos são
   raros (prêmio de arena, missões e passe) — aqui só marcos altos
   de sobrevivência pagam um pouco, sem farm fácil. */
function endlessRewards(){
  var survived=G.wavesSurvived;
  var coins=30+survived*14+Math.min(250,Math.floor(G.totalDamage/250));
  var gems=survived>=30?3:survived>=20?2:0;
  var shards=survived>=40?2:survived>=25?1:0;
  var copies=[];
  if(survived>=10)copies.push(grantEndlessCopies(5));
  if(survived>=20)copies.push(grantEndlessCopies(8));
  if(survived>=30)copies.push(grantEndlessCopies(12));
  return {coins:coins,gems:gems,shards:shards,copies:copies};
}
function grantEndlessCopies(qty){
  var rarity=rollRarity({lendarioW:0,epicoW:0.18,raroW:0.38}); /* lendário só por baú/loja */
  var pool=poolForRarity(rarity);
  var idx=pick(pool);
  var rewards=[];
  /* Lendário vem em poucas cópias, mesmo em corrida longa. */
  grantCard(idx,rarity==="lendario"?Math.max(1,Math.round(qty/5)):qty,rewards);
  return rewards[0];
}

function endEndless(){
  if(G.over)return;
  G.over=true; G.active=false;
  var survived=G.wavesSurvived, reached=G.wave;
  var damage=Math.round(G.totalDamage);
  var best=META.endlessBest||{wave:0,damage:0,kills:0};
  var newRecord=reached>best.wave||damage>best.damage;
  META.endlessBest={
    wave:Math.max(best.wave,reached),
    damage:Math.max(best.damage,damage),
    kills:Math.max(best.kills,G.kills)
  };
  var rw={coins:0,gems:0,shards:0,copies:[]};
  if(!G.rewarded){
    G.rewarded=true;
    rw=endlessRewards();
    META.coins+=rw.coins; META.gems+=rw.gems; grantTalentShards(rw.shards||0);
    trackMission("battlePlayed",1);
    trackMission("endlessWaves",survived);
    if(window.trackCareer){trackCareer("damage",damage);trackCareer("kills",G.kills);}
    addPassXp(Math.min(25,5+survived));
  }
  $("resultTitle").textContent="💔 Fim da corrida!";
  $("resultStars").textContent="♾️";
  $("resultText").innerHTML="Você sobreviveu a <b>"+survived+" onda"+(survived===1?"":"s")+
    "</b> e caiu na onda <b>"+reached+"</b>."+
    (newRecord?' <span class="result-record">🏆 Novo recorde pessoal!</span>':"");
  var stats=[
    [survived,"🌊 Ondas sobrevividas"],
    [formatNumber(damage),"💥 Dano total causado"],
    [G.kills,"☠️ Monstros derrotados"],
    [G.minibossesKilled+G.bossesKilled,"👑 Mini-chefes e chefões"],
    ["Onda "+META.endlessBest.wave,"🏆 Seu recorde"]
  ];
  $("resultStats").innerHTML=stats.map(function(s){
    return '<div class="result-stat"><div class="rvalue">'+s[0]+'</div><div class="rlabel">'+s[1]+"</div></div>";
  }).join("");
  $("resultStats").classList.remove("hidden");
  var copiesTxt=rw.copies.map(function(c){
    return "🎴 "+SPECIES[c.idx].names[0]+" ×"+c.qty+(c.isNew?(c.rarity==="lendario"?" (NOVO! Já vem no Nv. "+LEGENDARY_START_LEVEL+"!)":" (NOVO!)"):"");
  }).join(" · ");
  $("resultRewards").innerHTML="Recompensas: <b>🪙 +"+rw.coins+" Gold</b>"+
    (rw.gems?" · <b>💎 +"+rw.gems+"</b>":"")+
    (rw.shards?" · <b>🧩 +"+rw.shards+" Fragmentos</b>":"")+
    (copiesTxt?"<br>"+copiesTxt:"");
  $("nextBtn").style.display="none";
  $("retryBtn").textContent="♾️ Jogar Onda Infinita de novo";
  $("menuBtn").textContent="Voltar ao início";
  sfx("lose");
  setTimeout(function(){$("resultOverlay").classList.add("show");},650);
  updateHUD(); renderWallet(); renderHome();
  SaveManager.persistLocal();
}
