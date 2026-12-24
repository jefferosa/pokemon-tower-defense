/* Trilha de Troféus: marcos a cada 30 troféus + faixa de cada
   arena, com prêmios resgatáveis uma única vez pelo recorde de
   troféus (best) — descer de arena não permite farmar de novo.
   A partir do marco da Arena 7, o prêmio da faixa é um baú de
   carta lendária: uma lendária aleatória entre as liberadas
   naquela arena. Subir de arena, por si só, não entrega lendário. */
var TROPHY_ROAD_STEP=30;

function ensureTrophyRoad(){
  if(!META.trophyRoad||typeof META.trophyRoad!=="object")
    META.trophyRoad={claimed:[]};
  if(!Array.isArray(META.trophyRoad.claimed))META.trophyRoad.claimed=[];
  var seen={};
  META.trophyRoad.claimed=META.trophyRoad.claimed.filter(function(t){
    t=Math.floor(t);
    if(t<TROPHY_ROAD_STEP||seen[t])return false;
    seen[t]=true;return true;
  }).map(function(t){return Math.floor(t);});
  /* Recorde: save antigo entra com o best do PvP ou os troféus
     atuais, o que for maior — marcos atrasados ficam resgatáveis. */
  var st=pvpState();
  st.best=Math.max(st.best|0,st.trophies|0);
  return META.trophyRoad;
}
function trophyBest(){
  ensureTrophyRoad();
  return Math.max(0,pvpState().best|0);
}
/* Arena cujo limiar é exatamente estes troféus (ou null). */
function arenaAtThreshold(trophies){
  var arena=arenaForTrophies(trophies);
  return arena.trophies===trophies?arena:null;
}
function trophyRoadReward(trophies){
  var arena=arenaAtThreshold(trophies);
  if(arena&&arena.n>=7)
    return {kind:"legendaryChest",arenaN:arena.n,qty:1};
  var tier=Math.floor(trophies/300);
  var cycle=Math.round(trophies/TROPHY_ROAD_STEP)%10;
  if(arena&&arena.n>=2)
    return {kind:"chest",chestId:arena.n>=6?"grande":"poke",
      name:arena.n>=6?"Grande Baú":"Poké Baú"};
  switch(cycle){
    case 1:return {kind:"coins",qty:100+tier*50};
    case 2:return {kind:"card",rarity:"comum",qty:8+tier*2};
    case 3:return {kind:"coins",qty:150+tier*50};
    case 4:return {kind:"card",rarity:"raro",qty:5+tier};
    case 5:return {kind:"gems",qty:2+Math.floor(tier/2)};
    case 6:return {kind:"coins",qty:200+tier*60};
    case 7:return {kind:"equipment",
      rarity:tier>=6?"epico":tier>=3?"raro":"comum",seedHint:trophies};
    case 8:return {kind:"card",rarity:"epico",qty:3};
    case 9:return {kind:"coins",qty:250+tier*60};
    default:
      if(trophies%600===0)return {kind:"shards",qty:1};
      return {kind:"chest",chestId:tier>=4?"grande":"poke",
        name:tier>=4?"Grande Baú":"Poké Baú"};
  }
}
function trophyRewardIcon(rw){return rewardIcon(rw);}
/* Marcos: a cada 30 troféus + limiar de cada arena (200, 400...),
   até um pouco além do recorde para mostrar o caminho. */
function trophyRoadMilestones(){
  var best=trophyBest();
  var top=Math.max(2900,Math.ceil((best+600)/TROPHY_ROAD_STEP)*TROPHY_ROAD_STEP);
  var seen={},out=[];
  for(var t=TROPHY_ROAD_STEP;t<=top;t+=TROPHY_ROAD_STEP){
    seen[t]=true;out.push(t);
  }
  for(var n=2;;n++){
    var arena=arenaByNumber(n);
    if(arena.trophies>top)break;
    if(!seen[arena.trophies]){seen[arena.trophies]=true;out.push(arena.trophies);}
  }
  return out.sort(function(a,b){return a-b;});
}
function trophyMilestoneClaimed(trophies){
  ensureTrophyRoad();
  return META.trophyRoad.claimed.indexOf(trophies)>=0;
}
function claimableTrophyMilestones(){
  var best=trophyBest();
  return trophyRoadMilestones().filter(function(t){
    return t<=best&&!trophyMilestoneClaimed(t);
  });
}
function claimTrophyMilestone(trophies){
  ensureTrophyRoad();
  if(window.ADMIN&&ADMIN.enabled)return null; /* ADM só vê, não resgata */
  if(trophies>trophyBest()||trophyMilestoneClaimed(trophies))return null;
  if(trophyRoadMilestones().indexOf(trophies)<0)return null;
  META.trophyRoad.claimed.push(trophies);
  return grantReward(trophyRoadReward(trophies));
}
function claimAllTrophyMilestones(){
  if(window.ADMIN&&ADMIN.enabled)return [];
  return claimableTrophyMilestones().map(function(t){
    return {trophies:t,text:claimTrophyMilestone(t)};
  }).filter(function(r){return r.text;});
}
function arenaRecommendedPower(arenaN){
  return 90+60*(Math.max(1,arenaN)-1);
}

function trophyRewardModal(trophies){
  ensureTrophyRoad();
  var rw=trophyRoadReward(trophies);
  var best=trophyBest(), current=pvpTrophies();
  var claimed=trophyMilestoneClaimed(trophies);
  var reached=trophies<=best;
  var adm=window.ADMIN&&ADMIN.enabled;
  openRewardModal({
    title:"🏆 Marco de "+formatNumber(trophies)+" troféus",
    rewards:[rw],
    requirement:"Alcance "+formatNumber(trophies)+" troféus no PvP (vale o seu recorde: "+
      formatNumber(best)+")",
    state:claimed?"✓ Já resgatado":reached?(adm?"Liberado — no teste, sem resgate":"Liberado pelo seu recorde — pronto para resgatar"):
      "🔒 Faltam "+formatNumber(Math.max(0,trophies-current))+" troféus",
    claimLabel:reached&&!claimed&&!adm?"Resgatar prêmio":null,
    onClaim:reached&&!claimed&&!adm?function(){
      return claimTrophyMilestone(trophies);
    }:null
  });
}
function renderTrophyRoad(){
  var el=$("trophyRoadBody"); if(!el)return;
  ensureTrophyRoad();
  var best=trophyBest(), current=pvpTrophies(), arena=currentArena();
  var claimable=claimableTrophyMilestones();
  var milestones=trophyRoadMilestones();
  var next=milestones.filter(function(t){return t>best;})[0];
  var adm=window.ADMIN&&ADMIN.enabled;
  var head='<div class="trophy-road-head">'+
    '<div><b>🏆 '+formatNumber(current)+' troféus</b>'+
    '<span>Recorde: '+formatNumber(best)+' · Arena '+arena.n+' · '+arena.icon+' '+arena.name+'</span>'+
    (next?'<span>Próximo marco: '+formatNumber(next)+' troféus'+
      (next>current?' (faltam '+formatNumber(next-current)+')':'')+'</span>':"")+
    '</div>'+
    (claimable.length&&!adm
      ?'<button type="button" class="btn small green trophy-claim-all" id="trophyClaimAllBtn">Resgatar todos ('+claimable.length+')</button>'
      :adm?'<span class="mission-state">Teste: sem resgate</span>':"")+
    '</div>'+
    '<p class="prog-note">A trilha sobe <b>de baixo pra cima</b> e abre na sua altura. '+
    'Prêmio a cada <b>30 troféus</b> e na faixa de cada arena, resgatável <b>uma vez só pelo seu recorde</b> — '+
    'descer de arena não libera de novo. Toque num prêmio para ver as informações. '+
    'A partir da <b>Arena 7</b>, o marco da arena traz um <b>👑 baú de carta lendária</b>.</p>';

  /* Monta de baixo (menor) para cima (maior) e inverte a exibição:
     rolando para cima, o jogador sobe a trilha. */
  var entries=[], lastArenaShown=0;
  milestones.forEach(function(t){
    var band=arenaForTrophies(t);
    if(band.n>lastArenaShown){
      for(var n=lastArenaShown+1;n<=band.n;n++)entries.push({type:"arena",n:n});
      lastArenaShown=band.n;
    }
    entries.push({type:"milestone",t:t});
  });
  var track=entries.slice().reverse().map(function(entry){
    if(entry.type==="arena"){
      var n=entry.n, a=arenaByNumber(n);
      var cards=speciesUnlockedAtArena(n);
      var hue=(n*47)%360;
      return '<div class="trophy-arena-band'+(n===arena.n?" current":"")+'" style="--arena-hue:'+hue+'"'+
        (n===arena.n&&!next?' id="trophyRoadCurrent"':"")+'>'+
        '<div class="trophy-arena-title"><span>'+a.icon+' Arena '+a.n+' · '+a.name+'</span>'+
        '<b>🏆 '+formatNumber(a.trophies)+'</b></div>'+
        '<div class="trophy-arena-meta">⚔️ Poder recomendado: '+arenaRecommendedPower(n)+
        ' · '+epicLegendaryUnlockText(n)+
        (n===arena.n?' · <b>você está aqui</b>':"")+'</div>'+
        (cards.length
          ?'<div class="trophy-arena-cards"><span>Desbloqueia:</span>'+
            cards.map(function(idx){
              var sp=SPECIES[idx];
              return '<button type="button" class="trophy-card r-'+sp.rarity+'" data-road-card="'+idx+'"'+
                ' aria-label="Detalhes de '+sp.names[0]+' ('+RARITY_LABEL[sp.rarity]+')">'+
                '<img src="'+imgSrc(sp.dex[0])+'" alt=""><span>'+sp.names[0]+'</span></button>';
            }).join("")+'</div>'
          :'<div class="trophy-arena-cards"><span>Prestígio da Liga — sem carta nova, prêmios maiores na trilha.</span></div>')+
        '</div>';
    }
    var t=entry.t, rw=trophyRoadReward(t);
    var claimed=trophyMilestoneClaimed(t);
    var reached=t<=best;
    var isNext=t===next;
    return '<button type="button" class="trophy-milestone'+
      (claimed?" claimed":reached?" done":isNext?" next":" locked")+
      (rw.kind==="legendaryChest"?" legendary":"")+
      (rewardIsBig(rw)?" big":"")+'" data-trophy-prize="'+t+'"'+
      (isNext?' id="trophyRoadCurrent"':"")+
      ' aria-label="Informações do prêmio de '+formatNumber(t)+' troféus">'+
      '<span class="trophy-milestone-t">🏆<b>'+formatNumber(t)+'</b></span>'+
      '<span class="trophy-milestone-icon r-'+rewardRarityClass(rw)+'">'+trophyRewardIcon(rw)+'</span>'+
      '<span class="trophy-milestone-main"><b>'+rewardText(rw)+'</b>'+
      '<span>'+(claimed?"✓ Resgatado":reached?"Liberado pelo seu recorde — toque para resgatar":
        isNext?"Próximo marco · faltam "+formatNumber(Math.max(0,t-current))+" troféus":
        "🔒 Faltam "+formatNumber(Math.max(0,t-current))+" troféus")+'</span></span>'+
      '<span class="trophy-milestone-state">'+(claimed?"✓":reached?"!":"🔒")+'</span>'+
      '</button>';
  }).join("");
  el.innerHTML=head+'<div class="trophy-track" aria-label="Trilha de troféus, subindo de baixo para cima">'+track+'</div>'+
    '<div class="trophy-road-start">🌱 Começo da trilha · Arena 1 · 0 troféus</div>';
  el.querySelectorAll("[data-trophy-prize]").forEach(function(b){
    b.addEventListener("click",function(){
      trophyRewardModal(+b.getAttribute("data-trophy-prize"));
    });
  });
  var allBtn=$("trophyClaimAllBtn");
  if(allBtn)allBtn.addEventListener("click",function(){
    var got=claimAllTrophyMilestones();
    if(got.length){
      var legendary=got.filter(function(r){return r.text.indexOf("👑")>=0;});
      toast("🎁 "+got.length+" prêmio"+(got.length>1?"s":"")+" da trilha resgatado"+(got.length>1?"s":"")+"!"+
        (legendary.length?" "+legendary.map(function(r){return r.text;}).join(" · "):""));
      sfx("chest");
    }
    renderMeta();SaveManager.persistLocal();
  });
  el.querySelectorAll("[data-road-card]").forEach(function(b){
    b.addEventListener("click",function(){
      CardDetail.openSpecies(+b.getAttribute("data-road-card"));
    });
  });
}
function scrollTrophyRoadToCurrent(){
  var el=$("trophyRoadBody"), cur=$("trophyRoadCurrent");
  if(!el||!cur)return;
  var delta=cur.getBoundingClientRect().top-el.getBoundingClientRect().top;
  el.scrollTop=Math.max(0,el.scrollTop+delta-Math.round(el.clientHeight*0.42));
}
