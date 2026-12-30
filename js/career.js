/* Missões de Carreira: capítulos sequenciais de 10 missões em
   ordem. Só a missão atual conta; concluir e resgatar libera a
   próxima. A décima missão de cada capítulo tem prêmio melhor e
   o capítulo 10 termina com um baú de carta lendária. Tudo fica
   no save existente — nenhum SQL novo. */
var CAREER_TEMPLATES=[
  {event:"battlePlayed",icon:"⚔️",base:3,label:function(n){return "Jogue "+n+" batalhas em qualquer modo";}},
  {event:"summon",icon:"🎴",base:35,label:function(n){return "Invoque "+n+" Pokémon em batalha";}},
  {event:"merge",icon:"🔀",base:10,label:function(n){return "Funda cartas "+n+" vezes arrastando";}},
  {event:"battleWon",icon:"🏆",base:2,label:function(n){return "Vença "+n+" batalhas";}},
  {event:"heroAbility",icon:"⭐",base:4,label:function(n){return "Ative a habilidade do herói "+n+" vezes";}},
  {event:"bossKill",icon:"👹",base:3,label:function(n){return "Derrote "+n+" mini-chefes ou chefões";}},
  {event:"chestOpened",icon:"🧰",base:2,label:function(n){return "Abra "+n+" baús";}},
  {event:"pvpPlayed",icon:"🥊",base:2,label:function(n){return "Jogue "+n+" partidas de PvP ranqueado";}},
  {event:"campaignWon",icon:"🗺️",base:2,label:function(n){return "Vença "+n+" fases da campanha";}},
  {event:"coopWaves",icon:"🤝",base:20,label:function(n){return "Sobreviva a "+n+" ondas no Cooperativo (vença andares em dupla)";}},
  {event:"kills",icon:"☠️",base:90,label:function(n){return "Derrote "+formatNumber(n)+" monstros";}},
  {event:"damage",icon:"💥",base:25000,label:function(n){return "Cause "+formatBigNumber(n)+" de dano em batalhas";}},
  {event:"cardsObtained",icon:"🃏",base:1000,label:function(n){return "Obtenha "+n+" cópias de cartas";}},
  {event:"cardUpgrade",icon:"⬆️",base:2,label:function(n){return "Atualize cartas ou heróis "+n+" vezes";}},
  {event:"coinsSpent",icon:"🪙",base:10000,label:function(n){return "Gaste "+formatNumber(n)+" moedas";}},
  {event:"missionClaimed",icon:"📋",base:3,label:function(n){return "Resgate "+n+" missões diárias ou semanais";}},
  {event:"pvpWon",icon:"👑",base:2,label:function(n){return "Vença "+n+" partidas de PvP ranqueado";}},
  {event:"trophiesGained",icon:"🏆",base:60,label:function(n){return "Ganhe "+n+" troféus no PvP";}}
];
var CAREER_FINALE_TEMPLATES=[
  {event:"pvpWon",icon:"👑",base:3,label:function(n){return "Desafio final: vença "+n+" partidas de PvP ranqueado";}},
  {event:"bossKill",icon:"👹",base:6,label:function(n){return "Desafio final: derrote "+n+" mini-chefes ou chefões";}},
  {event:"damage",icon:"💥",base:60000,label:function(n){return "Desafio final: cause "+formatBigNumber(n)+" de dano em batalhas";}},
  {event:"battleWon",icon:"🏆",base:5,label:function(n){return "Desafio final: vença "+n+" batalhas";}},
  {event:"trophiesGained",icon:"🏆",base:120,label:function(n){return "Desafio final: ganhe "+n+" troféus no PvP";}}
];
function careerScale(chapter){
  /* Cresce bem nos primeiros capítulos e depois desacelera para
     continuar alcançável nos capítulos gerados além do 10. */
  return 1+Math.min(9,chapter-1)*0.38+Math.max(0,chapter-10)*0.16;
}
function careerTarget(tpl,chapter,finale){
  var raw=tpl.base*careerScale(chapter)*(finale?1.35:1);
  if(tpl.event==="damage")return Math.round(raw/1000)*1000;
  if(tpl.event==="coinsSpent")return Math.round(raw/500)*500;
  return Math.max(1,Math.round(raw));
}
function careerMissionReward(chapter,index){
  var c=chapter, i=index;
  switch((i+c)%6){
    case 0:return [{kind:"coins",qty:1500+c*500+i*250}];
    case 1:return [{kind:"card",rarity:c>=5?"epico":"raro",qty:c>=5?30:120+Math.floor(c/2)*20}];
    case 2:return [{kind:"gems",qty:4+Math.floor(c/2)}];
    case 3:return [{kind:"coins",qty:2000+c*500},{kind:"card",rarity:"comum",qty:250+c*50}];
    case 4:return [{kind:"forge",qty:35+c*10+i*3}];
    default:return c>=4&&i>=6
      ?[{kind:"core",qty:1},{kind:"coins",qty:2000+c*500}]
      :[{kind:"chest",chestId:c>=6?"grande":"poke",name:c>=6?"Grande Baú":"Poké Baú"}];
  }
}
function careerFinalReward(chapter){
  if(chapter===10||(chapter>10&&chapter%5===0)){
    /* Baú lendário da carreira: sorteia entre as lendárias já
       liberadas na arena do jogador. Na Arena 1 usa o elenco da
       Arena 2 (Articuno) para a carreira nunca travar. */
    return [{kind:"legendaryChest",arenaN:Math.max(2,currentArena().n),qty:1}];
  }
  switch(chapter%5){
    case 1:return [{kind:"chest",chestId:"grande",name:"Grande Baú"},{kind:"gems",qty:8+chapter}];
    case 2:return [{kind:"forge",qty:80+chapter*15},
      {kind:"gems",qty:10+chapter}];
    case 3:return [{kind:"coreChoice",qty:2+Math.floor(chapter/4)},{kind:"coins",qty:10000+chapter*1000}];
    case 4:return [{kind:"chest",chestId:"mestre",name:"Baú Mestre"}];
    default:return [{kind:"forge",qty:120+chapter*20},
      {kind:"core",qty:2},{kind:"gems",qty:15+chapter}];
  }
}
function careerChapterMissions(chapter){
  var out=[], used={};
  var start=((chapter-1)*5)%CAREER_TEMPLATES.length;
  for(var i=0;i<9;i++){
    var tpl=CAREER_TEMPLATES[(start+i*2)%CAREER_TEMPLATES.length];
    var guard=0;
    while(used[tpl.event]&&guard<CAREER_TEMPLATES.length){
      tpl=CAREER_TEMPLATES[(start+i*2+(++guard))%CAREER_TEMPLATES.length];
    }
    used[tpl.event]=true;
    var target=careerTarget(tpl,chapter,false);
    out.push({chapter:chapter,index:i,event:tpl.event,icon:tpl.icon,
      target:target,label:tpl.label(target),
      rewards:careerMissionReward(chapter,i),finale:false});
  }
  var ftpl=CAREER_FINALE_TEMPLATES[(chapter-1)%CAREER_FINALE_TEMPLATES.length];
  var ftarget=careerTarget(ftpl,chapter,true);
  out.push({chapter:chapter,index:9,event:ftpl.event,icon:ftpl.icon,
    target:ftarget,label:ftpl.label(ftarget),
    rewards:careerFinalReward(chapter),finale:true});
  return out;
}
function ensureCareer(){
  if(!META.career||typeof META.career!=="object")
    META.career={chapter:1,mission:0,progress:0};
  var c=META.career;
  c.chapter=Math.max(1,Math.floor(c.chapter)||1);
  c.mission=Math.min(9,Math.max(0,Math.floor(c.mission)||0));
  c.progress=Math.max(0,Math.floor(c.progress)||0);
  var cur=careerChapterMissions(c.chapter)[c.mission];
  c.progress=Math.min(cur.target,c.progress);
  return c;
}
function careerCurrentMission(){
  var c=ensureCareer();
  return careerChapterMissions(c.chapter)[c.mission];
}
function careerClaimable(){
  var c=ensureCareer();
  return c.progress>=careerCurrentMission().target?1:0;
}
function trackCareer(event,amount){
  if(window.ADMIN&&ADMIN.enabled)return;
  amount=amount===undefined?1:Math.floor(amount);
  if(!amount||amount<0)return;
  var c=ensureCareer(), cur=careerCurrentMission();
  if(cur.event!==event)return;
  c.progress=Math.min(cur.target,c.progress+amount);
}
function claimCareerMission(){
  if(window.ADMIN&&ADMIN.enabled)return null;
  var c=ensureCareer(), cur=careerCurrentMission();
  if(c.progress<cur.target)return null;
  var texts=grantRewards(cur.rewards);
  var finishedChapter=cur.finale;
  if(finishedChapter){c.chapter++;c.mission=0;}
  else c.mission++;
  c.progress=0;
  return {mission:cur,texts:texts,finishedChapter:finishedChapter,
    nextChapter:c.chapter};
}
function careerRewardModal(mission,state){
  var c=ensureCareer();
  var isCurrent=mission.chapter===c.chapter&&mission.index===c.mission;
  var done=mission.chapter<c.chapter||
    (mission.chapter===c.chapter&&mission.index<c.mission);
  var ready=isCurrent&&c.progress>=mission.target;
  openRewardModal({
    title:(mission.finale?"👑 Prêmio final do capítulo ":"🎁 Prêmio da missão ")+
      mission.chapter+"-"+(mission.index+1),
    rewards:mission.rewards,
    requirement:"Capítulo "+mission.chapter+" · missão "+(mission.index+1)+"/10 — "+mission.label,
    state:done?"✓ Já resgatado":ready?"Missão concluída — pronto para resgatar":
      isCurrent?"Em andamento: "+(mission.event==="damage"?formatBigNumber(c.progress)+"/"+formatBigNumber(mission.target):formatNumber(c.progress)+"/"+formatNumber(mission.target)):
      "🔒 Conclua a missão anterior para desbloquear esta",
    claimLabel:ready?"Resgatar prêmio":null,
    onClaim:ready?function(){
      var res=claimCareerMission();
      if(!res)return null;
      return res.texts.join(" · ")+
        (res.finishedChapter?" · 🎉 Capítulo "+(res.nextChapter-1)+" concluído!":"");
    }:null
  });
}
function renderCareer(){
  var el=$("careerBody"); if(!el)return;
  var c=ensureCareer();
  var missions=careerChapterMissions(c.chapter);
  var cur=missions[c.mission];
  var adm=window.ADMIN&&ADMIN.enabled;
  var finalReward=missions[9].rewards;
  var chapterTop=Math.max(10,c.chapter+2);
  var chips="";
  for(var n=1;n<=chapterTop;n++){
    chips+='<span class="career-chapter-chip'+(n<c.chapter?" done":n===c.chapter?" current":" locked")+'">'+
      (n<c.chapter?"✓ ":n===c.chapter?"👑 ":"🔒 ")+"Cap. "+n+"</span>";
  }
  var html='<div class="career-hero">'+
    '<div class="career-hero-icon">👑</div><div class="career-hero-main">'+
    '<h2>Capítulo '+c.chapter+'</h2>'+
    '<p>Conclua as <b>10 missões em ordem</b> para fechar o capítulo. '+
    'A décima missão traz o prêmio melhor'+
    (c.chapter===10?" — neste capítulo, um <b>baú de carta lendária</b>!":".")+'</p>'+
    '<span class="mission-track"><span class="mission-fill" style="width:'+(c.mission*10)+'%"></span></span>'+
    '<b>'+c.mission+'/10 missões resgatadas</b></div>'+
    '<button type="button" class="career-final-preview" id="careerFinalPreview" aria-label="Ver o prêmio final do capítulo">'+
    '<span class="career-final-icon">'+rewardIcon(finalReward[0])+'</span>'+
    '<span>Prêmio final</span><b>'+finalReward.map(rewardText).join(" + ")+'</b></button></div>'+
    '<div class="career-chapters" aria-label="Capítulos da carreira">'+chips+'</div>'+
    '<p class="prog-note">Só a <b>missão atual</b> conta progresso. Toque num prêmio para ver as informações'+
    (adm?" — no teste, sem resgate.":".")+'</p>';
  missions.forEach(function(m,i){
    var done=i<c.mission, current=i===c.mission;
    var prog=done?m.target:current?c.progress:0;
    var pct=Math.round(prog/m.target*100);
    var ready=current&&prog>=m.target;
    html+='<div class="career-mission'+(done?" claimed":ready?" done":current?" current":" locked")+
      (m.finale?" finale":"")+'">'+
      '<span class="career-mission-icon">'+m.icon+'</span>'+
      '<div class="career-mission-main"><b>'+(i+1)+". "+m.label+'</b>'+
      (current||done
        ?'<span class="mission-track"><span class="mission-fill" style="width:'+pct+'%"></span></span>'+
         '<span class="career-mission-prog">'+(m.event==="damage"?formatBigNumber(prog)+"/"+formatBigNumber(m.target):formatNumber(prog)+"/"+formatNumber(m.target))+'</span>'
        :'<span class="career-mission-prog">Conclua a tarefa anterior para desbloquear esta.</span>')+
      '</div>'+
      '<button type="button" class="career-reward-btn r-'+rewardRarityClass(m.rewards[0])+'" '+
      'data-career-reward="'+i+'" aria-label="Informações do prêmio da missão '+(i+1)+'">'+
      '<span class="career-reward-icon">'+rewardIcon(m.rewards[0])+'</span>'+
      '<span>'+m.rewards.map(rewardText).join(" + ")+'</span>'+
      (done?'<b>✓</b>':ready?'<b>Resgatar</b>':current?"":'<b>🔒</b>')+
      '</button></div>';
  });
  el.innerHTML=html;
  el.querySelectorAll("[data-career-reward]").forEach(function(b){
    b.addEventListener("click",function(){
      careerRewardModal(missions[+b.getAttribute("data-career-reward")]);
    });
  });
  var preview=$("careerFinalPreview");
  if(preview)preview.addEventListener("click",function(){
    careerRewardModal(missions[9]);
  });
}
