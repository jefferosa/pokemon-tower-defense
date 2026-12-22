/* Batalha: invocação, ondas, combate e habilidade do herói. */
/* ================= BATALHA: INÍCIO ================= */
function startBattle(phaseIdx,mode){
  if(META.deck.length<5){
    toast("Monte um deck de 5 Pokémon na aba Coleção antes de batalhar!");
    showTab("collection"); return;
  }
  mode=mode==="endless"?"endless":"campaign";
  var p=PHASES[phaseIdx], hero=heroById(META.heroId);
  G={
    mode:mode, phase:phaseIdx, themePhase:phaseIdx,
    active:true, over:false, paused:false, speed:1,
    auto:true, /* Campanha e Onda Infinita: toda onda começa sozinha */
    time:0, mana:80, lives:mode==="endless"?3:20, maxLives:mode==="endless"?3:20,
    wave:0, waveActive:false, nextWaveTimer:3, waveTotal:0, waveStartedAt:0,
    avgWaveDuration:18, completedWaveDurations:0,
    summons:0, board:{}, enemies:[], projectiles:[], particles:[], floats:[],
    spawnQueue:[], spawnTimer:0, selected:null, flash:0, shake:0,
    upgrades:{}, kills:0, leaked:0,
    totalDamage:0, minibossesKilled:0, bossesKilled:0, wavesSurvived:0, rewarded:false,
    hero:{def:hero, level:META.heroes[hero.id].level, x:58, y:248, cool:0.4, abilityCd:8, pop:0}
  };
  Object.keys(TYPES).forEach(function(t){G.upgrades[t]=0;});
  placeUnit(1,1,pick(META.deck),0);
  placeUnit(3,1,pick(META.deck),0);
  $("menuScreen").classList.add("hidden");
  $("battleScreen").classList.remove("hidden");
  $("resultOverlay").classList.remove("show");
  $("battleTitle").textContent=mode==="endless"?"♾️ Onda Infinita":"Fase "+(phaseIdx+1)+" · "+p.name;
  $("quitBtn").textContent=mode==="endless"?"🏳️ Encerrar corrida":"← Início";
  $("speedBtn").textContent="⏩ 1x";
  $("pauseBtn").textContent="⏸";
  $("heroImg").src=imgSrc(hero.dex); $("heroImg").alt=hero.name;
  $("heroOrbImg").src=imgSrc(hero.dex); $("heroOrbImg").alt=hero.name;
  $("heroName").textContent="⭐ "+hero.name+" · Nv. "+G.hero.level;
  $("heroAbilityName").textContent=hero.ability;
  $("heroAbilityDesc").textContent=hero.desc;
  var dm=$("deckMini"); dm.innerHTML="";
  META.deck.forEach(function(idx){
    var d=document.createElement("div"); d.className="dm r-"+SPECIES[idx].rarity;
    d.innerHTML='<img src="'+imgSrc(SPECIES[idx].dex[0])+'" alt="'+SPECIES[idx].names[0]+'"><span>'+
      SPECIES[idx].names[0]+'</span><span class="dm-cost">'+TYPES[SPECIES[idx].type].icon+" Nv."+META.cards[idx].level+'</span>';
    dm.appendChild(d);
  });
  buildUpgradeGrid();
  updateHUD(); updateSelectedInfo(); updateAbilityBtn();
  toast(mode==="endless"
    ?"♾️ Sobreviva! Você tem ❤️❤️❤️ — a onda 1 começa automaticamente!"
    :"Prepare seu deck: a onda 1 começa automaticamente!");
  window.scrollTo(0,0);
}
function key(c,r){return c+","+r;}
function placeUnit(c,r,speciesIdx,stage){
  G.board[key(c,r)]={c:c,r:r,species:speciesIdx,stage:stage,cool:rand(0,.3),pop:1};
}
function emptyCells(){
  var out=[];
  for(var c=0;c<COLS;c++)for(var r=0;r<ROWS;r++)if(!G.board[key(c,r)])out.push([c,r]);
  return out;
}
function summonCost(){return Math.min(60, 10 + G.summons*4);}
function summon(){
  if(!G||G.over)return;
  var empties=emptyCells(), cost=summonCost();
  if(!empties.length){toast("Tabuleiro cheio! Funda Pokémon para liberar espaço.");return;}
  if(G.mana<cost){toast("Mana insuficiente — derrote inimigos para ganhar mais.");return;}
  G.mana-=cost; G.summons++;
  var cell=pick(empties), sp=pick(META.deck);
  placeUnit(cell[0],cell[1],sp,0);
  var ctr=cellCenter(cell[0],cell[1]);
  burst(ctr.x,ctr.y,TYPES[SPECIES[sp].type].color,14);
  sfx("summon"); updateHUD();
}
function buildUpgradeGrid(){
  var grid=$("upgradeGrid"); grid.innerHTML="";
  META.deck.map(function(idx){return SPECIES[idx].type;})
    .filter(function(t,i,a){return a.indexOf(t)===i;})
    .concat(["fire","water","plant","electric"].filter(function(t){
      return META.deck.every(function(idx){return SPECIES[idx].type!==t;});
    })).slice(0,6)
    .forEach(function(t){
      var b=document.createElement("button");
      b.className="up-btn"; b.id="up-"+t;
      b.addEventListener("click",function(){buyUpgrade(t);});
      grid.appendChild(b);
    });
  refreshUpgrades();
}
function upgradeCost(t){return 25 + G.upgrades[t]*25;}
function refreshUpgrades(){
  if(!G)return;
  Object.keys(TYPES).forEach(function(t){
    var b=$("up-"+t); if(!b)return;
    var lvl=G.upgrades[t];
    b.innerHTML='<span class="dot" style="background:'+TYPES[t].color+'"></span>'+
      TYPES[t].icon+" "+TYPES[t].label+"<br>Nv. "+lvl+
      (lvl>=5?'<br><span class="cost">MÁX</span>':'<br><span class="cost">✨ '+upgradeCost(t)+'</span>');
    b.disabled = lvl>=5 || G.mana<upgradeCost(t);
  });
}
function buyUpgrade(t){
  if(!G||G.over)return;
  var cost=upgradeCost(t);
  if(G.upgrades[t]>=5||G.mana<cost)return;
  G.mana-=cost; G.upgrades[t]++;
  toast(TYPES[t].icon+" "+TYPES[t].label+" agora causa +"+(G.upgrades[t]*25)+"% de dano!");
  sfx("coin"); updateHUD();
}

/* ================= ONDAS ================= */
function startWave(){
  if(!G||G.over||G.waveActive)return;
  if(G.mode==="endless"){startEndlessWave();return;}
  var p=PHASES[G.phase];
  if(G.wave>=p.waves)return;
  G.wave++; G.waveActive=true; G.spawnTimer=0;
  var isBossWave = G.wave===p.waves;
  var count = isBossWave ? 6+G.wave : 7+G.wave*2;
  var baseHp = (20 + G.wave*15) * p.hpMul;
  G.spawnQueue=[];
  for(var i=0;i<count;i++){
    var roll=Math.random(), kind="normal";
    if(G.wave>=3 && roll<0.22) kind="fast";
    else if(G.wave>=4 && roll>0.82) kind="tank";
    var type=pick(p.types);
    G.spawnQueue.push(makeEnemySpec(type,pick(ENEMIES[type]),kind,baseHp));
  }
  if(isBossWave){
    G.spawnQueue.push(makeEnemySpec(p.bossType,{name:p.boss,dex:p.bossDex},"boss",baseHp*22));
    toast("⚠️ O chefão "+p.boss+" está vindo!");
  } else {
    toast("🌊 Onda "+G.wave+" de "+p.waves+"!");
  }
  G.waveTotal=G.spawnQueue.length;
  G.waveStartedAt=G.time;
  sfx("wave"); updateHUD();
}
function makeEnemySpec(type,mon,kind,baseHp){
  var hp=baseHp*rand(.9,1.1), speed=rand(60,70), reward=3, leak=1, size=21;
  if(kind==="fast"){hp*=.6;speed*=1.5;reward=3;size=18;}
  if(kind==="tank"){hp*=3.1;speed*=.62;reward=7;leak=2;size=28;}
  if(kind==="miniboss"){speed=50;reward=45;leak=1;size=38;}
  if(kind==="boss"){speed=42;reward=80;leak=6;size=46;}
  return {type:type,name:mon.name,dex:mon.dex,kind:kind,hp:hp,speed:speed,reward:reward,leak:leak,size:size};
}
function spawnEnemy(spec){
  G.enemies.push({
    type:spec.type,name:spec.name,dex:spec.dex,kind:spec.kind,hp:spec.hp,maxHp:spec.hp,speed:spec.speed,
    reward:spec.reward,leak:spec.leak,size:spec.size,dist:0,x:0,y:0,
    slowUntil:0,slowFactor:1,stunUntil:0,vulnUntil:0,vulnStacks:0,dots:[],wob:rand(0,6.28),flash:0,dead:false
  });
}

/* ================= COMBATE ================= */
function unitStats(u){
  var sp=SPECIES[u.species];
  return {
    dmg: sp.dmg*STAGE_MUL[u.stage]*(1+0.25*G.upgrades[sp.type])*levelMul(META.cards[u.species].level),
    rate: sp.rate*(1+u.stage*0.12),
    range: sp.range+u.stage*14
  };
}
function damageEnemy(e,amount,atkType){
  if(e.hp<=0||e.dead)return;
  var eff=effectiveness(atkType,e.type);
  var vuln=G.time<e.vulnUntil?1+0.08*e.vulnStacks:1;
  var dealt=amount*eff*vuln;
  G.totalDamage+=Math.min(e.hp,dealt); /* dano real, sem contar excesso */
  e.hp-=dealt; e.flash=0.12;
  if(eff>1 && Math.random()<0.3) addFloat(e.x,e.y-e.size-14,"Super eficaz!","#ffc93c",13);
  if(e.hp<=0) killEnemy(e);
}
function killEnemy(e){
  if(e.dead)return; e.dead=true;
  G.kills++; G.mana+=e.reward;
  if(e.kind==="miniboss")G.minibossesKilled++;
  if(e.kind==="boss")G.bossesKilled++;
  burst(e.x,e.y,TYPES[e.type].color,(e.kind==="boss"||e.kind==="miniboss")?60:16);
  addFloat(e.x,e.y-10,"+✨"+e.reward,"#ffe082",15);
  if(e.kind==="boss"){toast("🎉 Chefão "+e.name+" derrotado! +✨"+e.reward);G.shake=8;}
  else if(e.kind==="miniboss"){toast("⭐ Mini-chefe "+e.name+" derrotado! +✨"+e.reward);G.shake=5;}
  updateHUD();
}
function applyHit(e,proj){
  var type=proj.type, dmg=proj.dmg;
  /* críticos */
  if(proj.ability==="fighting"&&Math.random()<0.25){dmg*=2.5;addFloat(e.x,e.y-e.size-16,"CRÍTICO!","#ff8fa3",16);}
  if(proj.ability==="dragon"&&Math.random()<0.15){dmg*=2;addFloat(e.x,e.y-e.size-16,"CRÍTICO!","#c9b8ff",16);}
  damageEnemy(e,dmg,type);
  var ab=proj.ability;
  if(ab==="fire") addDot(e,"fire",dmg*0.22,2.5,false);
  else if(ab==="plant"){
    addDot(e,"plant",dmg*0.18,3.5,false);
    if(Math.random()<0.12&&!e.dead){e.stunUntil=Math.max(e.stunUntil,G.time+0.6);addFloat(e.x,e.y-e.size-16,"🌿 Preso!","#7bf0a8",13);}
  }
  else if(ab==="water") applySlow(e,0.65,1.6);
  else if(ab==="ice"){
    applySlow(e,0.45,1.8);
    if(Math.random()<0.14&&!e.dead){e.stunUntil=Math.max(e.stunUntil,G.time+0.8);addFloat(e.x,e.y-e.size-16,"❄ Congelado!","#bdeaff",13);}
  }
  else if(ab==="electric"){
    var hit=[e], from=e, chains=1+proj.stage;
    for(var c=0;c<chains;c++){
      var best=null,bd=140;
      G.enemies.forEach(function(o){
        if(hit.indexOf(o)<0&&!o.dead){var d=Math.hypot(o.x-from.x,o.y-from.y);if(d<bd){bd=d;best=o;}}
      });
      if(!best)break;
      lightning(from.x,from.y,best.x,best.y);
      damageEnemy(best,dmg*0.55,type);
      hit.push(best); from=best;
    }
  }
  else if(ab==="rock"||ab==="dragon"){
    burst(e.x,e.y,ab==="rock"?"#c9a37e":"#9b8cff",10);
    var radius=ab==="rock"?78:70;
    G.enemies.slice().forEach(function(o){
      if(o!==e&&!o.dead&&Math.hypot(o.x-e.x,o.y-e.y)<radius) damageEnemy(o,dmg*0.6,type);
    });
  }
  else if(ab==="ghost"){
    var dps=Math.max(dmg*0.25, Math.min(e.maxHp*0.01, dmg*0.9));
    addDot(e,"ghost",dps,3,false);
    applySlow(e,0.8,1.2);
  }
  else if(ab==="psychic"){
    if(Math.random()<0.18&&!e.dead){
      e.stunUntil=Math.max(e.stunUntil,G.time+1);
      e.dist=Math.max(0,e.dist-38);
      addFloat(e.x,e.y-e.size-16,"💫 Confuso!","#ffb3d9",13);
    }
  }
  else if(ab==="steel"){
    if(!e.dead){
      e.vulnStacks=G.time<e.vulnUntil?Math.min(5,e.vulnStacks+1):1;
      e.vulnUntil=G.time+3;
    }
  }
  else if(ab==="poison"){
    addDot(e,"poison",dmg*0.16,3.5,true);
    if(Math.random()<0.1){G.mana+=1;addFloat(e.x,e.y-e.size-16,"+✨1","#e3b3ff",12);updateHUD();}
  }
}
function addDot(e,kind,dps,dur,stacks){
  for(var i=0;i<e.dots.length;i++)if(e.dots[i].kind===kind){
    e.dots[i].dps=stacks?Math.min(e.dots[i].dps+dps,dps*5):Math.max(e.dots[i].dps,dps);
    e.dots[i].until=G.time+dur;return;
  }
  e.dots.push({kind:kind,dps:dps,until:G.time+dur});
}
function applySlow(e,factor,dur){
  if(e.dead)return;
  if(G.time<e.slowUntil) e.slowFactor=Math.min(e.slowFactor,factor);
  else e.slowFactor=factor;
  e.slowUntil=G.time+dur;
}
function burst(x,y,color,n){
  for(var i=0;i<n;i++){
    var a=rand(0,6.28),s=rand(40,190);
    G.particles.push({x:x,y:y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-40,life:rand(.35,.8),max:.8,color:color,size:rand(2.5,5.5)});
  }
}
function lightning(x1,y1,x2,y2){
  G.particles.push({bolt:true,x1:x1,y1:y1,x2:x2,y2:y2,life:.16,max:.16,color:"#ffe94d"});
}
function addFloat(x,y,text,color,size){
  if(G.floats.length>24)return;
  G.floats.push({x:x,y:y,text:text,color:color,size:size||14,life:1});
}

/* ================= HABILIDADE DO HERÓI ================= */
function heroScale(){
  return levelMul(G.hero.level)*(G.mode==="endless"?(1+0.05*G.wave):(1+0.06*G.phase));
}
function useAbility(){
  if(!G||G.over||G.paused||G.hero.abilityCd>0)return;
  var h=G.hero.def, s=heroScale(), alive=G.enemies.filter(function(e){return !e.dead;});
  if(!alive.length){toast("Nenhum inimigo em campo — guarde a habilidade!");return;}
  G.hero.abilityCd=h.cd; G.hero.pop=1; G.shake=Math.max(G.shake,5);
  sfx("ability");
  addFloat(G.hero.x+30,G.hero.y-70,h.ability+"!","#ffc93c",20);
  if(h.id==="pikachu"){
    alive.forEach(function(e){
      lightning(G.hero.x,G.hero.y-20,e.x,e.y);
      damageEnemy(e,110*s,"electric");
      if(!e.dead)e.stunUntil=Math.max(e.stunUntil,G.time+2);
    });
  }else if(h.id==="charizard"){
    alive.forEach(function(e){
      burst(e.x,e.y,"#ff7b3c",12);
      damageEnemy(e,130*s,"fire");
      if(!e.dead)addDot(e,"fire",34*s,3,false);
    });
  }else if(h.id==="blastoise"){
    alive.forEach(function(e){
      burst(e.x,e.y,"#38b6e3",12);
      damageEnemy(e,90*s,"water");
      if(!e.dead){e.dist=Math.max(0,e.dist-95);applySlow(e,0.55,2.2);}
    });
  }else if(h.id==="venusaur"){
    alive.slice().sort(function(a,b){return b.hp-a.hp;}).slice(0,8).forEach(function(e){
      burst(e.x,e.y,"#4cc96f",16);
      damageEnemy(e,260*s,"plant");
      if(!e.dead)addDot(e,"plant",40*s,4,false);
    });
    if(G.mode==="endless"){
      if(G.lives<G.maxLives){G.lives++;addFloat(58,330,"+1 ❤️","#7bf0a8",18);}
    }else{
      G.lives=Math.min(G.maxLives,G.lives+2);
      addFloat(58,330,"+2 💎","#7bf0a8",18);
    }
  }else if(h.id==="gengar"){
    alive.forEach(function(e){
      burst(e.x,e.y,"#9b7ede",10);
      damageEnemy(e,70*s,"ghost");
      if(!e.dead){
        e.stunUntil=Math.max(e.stunUntil,G.time+3);
        addDot(e,"ghost",Math.max(26*s,Math.min(e.maxHp*0.012,60*s)),4,false);
      }
    });
  }else if(h.id==="dragonite"){
    alive.forEach(function(e){
      burst(e.x,e.y,"#ffb03c",18);
      damageEnemy(e,190*s,"dragon");
    });
  }
  toast("⭐ "+h.name+" usou "+h.ability+"!");
  updateHUD(); updateAbilityBtn();
}
function updateAbilityBtn(){
  if(!G)return;
  var btn=$("abilityBtn"), cd=G.hero.abilityCd, total=G.hero.def.cd;
  if(cd<=0){
    $("abilityOrbText").textContent="⭐ PRONTA";
    btn.title=G.hero.def.ability+" — pronta para usar";
    btn.classList.add("ready"); btn.disabled=false;
    $("abilityFill").style.width="100%";
  }else{
    $("abilityOrbText").textContent="⏳ "+Math.ceil(cd)+"s";
    btn.title=G.hero.def.ability+" — recarregando";
    btn.classList.remove("ready"); btn.disabled=true;
    $("abilityFill").style.width=((1-cd/total)*100)+"%";
  }
}

function update(dt){
  G.time+=dt;
  if(G.flash>0)G.flash-=dt;
  if(G.shake>0)G.shake=Math.max(0,G.shake-dt*22);
  if(G.hero.abilityCd>0)G.hero.abilityCd=Math.max(0,G.hero.abilityCd-dt);
  if(G.hero.pop>0)G.hero.pop=Math.max(0,G.hero.pop-dt*2.2);

  if(G.spawnQueue.length){
    G.spawnTimer-=dt;
    if(G.spawnTimer<=0){spawnEnemy(G.spawnQueue.shift());G.spawnTimer=0.5;}
  }
  for(var i=G.enemies.length-1;i>=0;i--){
    var e=G.enemies[i];
    if(e.flash>0)e.flash-=dt;
    for(var d=e.dots.length-1;d>=0;d--){
      if(G.time>e.dots[d].until){e.dots.splice(d,1);continue;}
      var dotDmg=e.dots[d].dps*dt;
      G.totalDamage+=Math.min(Math.max(e.hp,0),dotDmg);
      e.hp-=dotDmg;
      if(e.hp<=0){killEnemy(e);break;}
    }
    if(e.dead){G.enemies.splice(i,1);continue;}
    var slow=G.time<e.slowUntil?e.slowFactor:1;
    if(G.time<e.stunUntil)slow=0;
    e.dist+=e.speed*slow*dt;
    var pos=posAt(e.dist); e.x=pos.x; e.y=pos.y;
    if(e.dist>=pathLen-4){
      G.enemies.splice(i,1);
      G.lives-=e.leak; G.leaked+=e.leak; G.flash=0.45; G.shake=6;
      addFloat(70,330,"-"+e.leak+(G.mode==="endless"?" ❤️":" 💎"),"#ff8fa3",20);
      if(G.mode==="endless"&&G.lives>0)toast("💔 "+e.name+" passou! Restam "+"❤️".repeat(G.lives));
      sfx("leak"); updateHUD();
      if(G.lives<=0){G.lives=0;endBattle(false);return;}
    }
  }
  /* herói atacando */
  var hero=G.hero;
  hero.cool-=dt;
  var hTarget=null,hBest=-1;
  G.enemies.forEach(function(e){
    if(!e.dead&&Math.hypot(e.x-hero.x,e.y-hero.y)<=hero.def.range&&e.dist>hBest){hBest=e.dist;hTarget=e;}
  });
  if(hTarget&&hero.cool<=0){
    hero.cool=1/hero.def.rate;
    G.projectiles.push({x:hero.x+18,y:hero.y-26,target:hTarget,type:hero.def.type,ability:hero.def.type,
      stage:2,dmg:hero.def.dmg*levelMul(hero.level),speed:520,hero:true});
  }
  /* Pokémon do tabuleiro */
  Object.keys(G.board).forEach(function(k){
    var u=G.board[k], ctr=cellCenter(u.c,u.r), st=unitStats(u);
    if(u.pop>0)u.pop=Math.max(0,u.pop-dt*3);
    u.cool-=dt;
    var target=null,bestDist=-1;
    G.enemies.forEach(function(e){
      if(e.dead)return;
      if(Math.hypot(e.x-ctr.x,e.y-ctr.y)<=st.range&&e.dist>bestDist){bestDist=e.dist;target=e;}
    });
    if(target&&u.cool<=0){
      u.cool=1/st.rate;
      G.projectiles.push({x:ctr.x,y:ctr.y-22,target:target,type:SPECIES[u.species].type,
        ability:SPECIES[u.species].type,stage:u.stage,dmg:st.dmg,speed:460});
    }
  });
  for(var p=G.projectiles.length-1;p>=0;p--){
    var pr=G.projectiles[p], t=pr.target;
    if(!t||t.dead){G.projectiles.splice(p,1);continue;}
    var dx=t.x-pr.x, dy=(t.y-6)-pr.y, dist=Math.hypot(dx,dy);
    var step=pr.speed*dt;
    if(dist<=step+6){applyHit(t,pr);G.projectiles.splice(p,1);}
    else{pr.x+=dx/dist*step;pr.y+=dy/dist*step;}
  }
  for(var q=G.particles.length-1;q>=0;q--){
    var pa=G.particles[q]; pa.life-=dt;
    if(pa.life<=0){G.particles.splice(q,1);continue;}
    if(!pa.bolt){pa.x+=pa.vx*dt;pa.y+=pa.vy*dt;pa.vy+=260*dt;}
  }
  for(var f=G.floats.length-1;f>=0;f--){
    var fl=G.floats[f]; fl.life-=dt*0.8; fl.y-=34*dt;
    if(fl.life<=0)G.floats.splice(f,1);
  }
  if(G.waveActive&&!G.spawnQueue.length&&!G.enemies.length&&!G.over){
    G.waveActive=false;
    G.wavesSurvived=G.wave;
    var duration=Math.max(4,G.time-G.waveStartedAt);
    G.avgWaveDuration=(G.avgWaveDuration*G.completedWaveDurations+duration)/
      (G.completedWaveDurations+1);
    G.completedWaveDurations++;
    if(G.mode!=="endless"&&G.wave>=PHASES[G.phase].waves){endBattle(true);return;}
    var bonus=14+G.wave*2;
    G.mana+=bonus;
    G.nextWaveTimer=2.2;
    toast("✅ Onda "+G.wave+" vencida! Bônus de ✨"+bonus+
      (G.mode==="endless"?" · 💥 "+formatNumber(G.totalDamage)+" de dano":""));
    sfx("coin");
    updateHUD();
  }
  /* Todas as ondas, inclusive a primeira, começam automaticamente. */
  if(!G.waveActive&&!G.over&&(G.mode==="endless"||G.wave<PHASES[G.phase].waves)){
    G.nextWaveTimer-=dt;
    if(G.nextWaveTimer<=0)startWave();
  }
  updateBossBar();
}
function endBattle(won){
  if(G.over)return;
  if(G.mode==="endless"){endEndless();return;}
  G.over=true; G.active=false;
  var phase=PHASES[G.phase], coins, gems;
  if(won){
    var firstClear=!clearedPhases[G.phase];
    coins=180+G.phase*70+(firstClear?150:0);
    gems=firstClear?8+G.phase*2:3;
    clearedPhases[G.phase]=true;
    var stars=G.lives>=16?3:G.lives>=8?2:1;
    if(!starsByPhase[G.phase]||stars>starsByPhase[G.phase])starsByPhase[G.phase]=stars;
    if(G.phase===unlockedUpTo&&unlockedUpTo<PHASES.length-1)unlockedUpTo++;
    if(G.phase+1<PHASES.length&&selectedPhase===G.phase)selectedPhase=G.phase+1;
    $("resultTitle").textContent="🏆 Vitória!";
    $("resultStars").textContent="★★★".slice(0,stars)+"☆☆☆".slice(0,3-stars);
    $("resultText").textContent="Você defendeu o cristal na fase "+phase.name+" com "+G.lives+" de vida restante e derrotou "+G.kills+" Pokémon selvagens!"+
      (firstClear?" Primeira vez vencendo esta fase — bônus incluído!":"");
    $("nextBtn").style.display=G.phase+1<PHASES.length?"":"none";
    sfx("win");
  }else{
    coins=G.wave*12; gems=0;
    $("resultTitle").textContent="💔 O cristal caiu...";
    $("resultStars").textContent="";
    $("resultText").textContent="As hordas venceram na onda "+G.wave+" de "+phase.waves+". Funda Pokémon mais cedo, use a habilidade do herói e tente de novo!";
    $("nextBtn").style.display="none";
    sfx("lose");
  }
  META.coins+=coins; META.gems+=gems;
  $("resultStats").classList.add("hidden");
  $("retryBtn").textContent="↻ Jogar de novo";
  $("menuBtn").textContent="Voltar ao início";
  $("resultRewards").innerHTML="Recompensas: <b>🪙 +"+coins+"</b>"+(gems?" · <b>💎 +"+gems+"</b>":"");
  setTimeout(function(){$("resultOverlay").classList.add("show");},650);
  updateHUD(); renderWallet();
}
