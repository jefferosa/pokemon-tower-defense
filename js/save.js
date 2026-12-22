/* Salvar/carregar por código + autosave local. */
/* ================= SALVAR / CARREGAR (código) ================= */
function exportSave(){
  var state={v:1,coins:META.coins,gems:META.gems,cards:META.cards,heroes:META.heroes,
    deck:META.deck,heroId:META.heroId,unlockedUpTo:unlockedUpTo,stars:starsByPhase,cleared:clearedPhases,
    endlessBest:META.endlessBest};
  return btoa(unescape(encodeURIComponent(JSON.stringify(state))));
}
function importSave(code){
  var state=JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
  if(!state||state.v!==1||!Array.isArray(state.cards)||state.cards.length!==SPECIES.length)throw new Error("invalid");
  META.coins=Math.max(0,state.coins|0); META.gems=Math.max(0,state.gems|0);
  META.cards=state.cards.map(function(c){return {unlocked:!!c.unlocked,level:Math.min(10,Math.max(1,c.level|0||1)),copies:Math.max(0,c.copies|0)};});
  HEROES.forEach(function(h){
    var s=state.heroes&&state.heroes[h.id];
    if(s)META.heroes[h.id]={unlocked:!!s.unlocked,level:Math.min(10,Math.max(1,s.level|0||1)),copies:Math.max(0,s.copies|0)};
  });
  META.deck=(Array.isArray(state.deck)?state.deck:[]).filter(function(idx){
    return idx>=0&&idx<SPECIES.length&&META.cards[idx].unlocked;
  }).slice(0,5);
  if(META.deck.length<5){
    SPECIES.forEach(function(sp,idx){
      if(META.deck.length<5&&META.cards[idx].unlocked&&META.deck.indexOf(idx)<0)META.deck.push(idx);
    });
  }
  META.heroId=META.heroes[state.heroId]&&META.heroes[state.heroId].unlocked?state.heroId:"pikachu";
  unlockedUpTo=Math.min(PHASES.length-1,Math.max(0,state.unlockedUpTo|0));
  starsByPhase=state.stars||{}; clearedPhases=state.cleared||{};
  var eb=state.endlessBest||{};
  META.endlessBest={wave:Math.max(0,eb.wave|0),damage:Math.max(0,eb.damage|0),kills:Math.max(0,eb.kills|0)};
  selectedPhase=unlockedUpTo;
  genShop();
}
$("saveBtn").addEventListener("click",function(){
  $("saveCode").value=exportSave();
  $("saveOverlay").classList.add("show");
});
$("loadBtn").addEventListener("click",function(){
  $("saveCode").value="";
  $("saveOverlay").classList.add("show");
  $("saveCode").focus();
});
$("closeSaveBtn").addEventListener("click",function(){$("saveOverlay").classList.remove("show");});
$("copySaveBtn").addEventListener("click",function(){
  if(!$("saveCode").value)$("saveCode").value=exportSave();
  $("saveCode").select();
  var done=function(){toast("📋 Código copiado! Guarde num lugar seguro.");};
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText($("saveCode").value).then(done,function(){toast("Selecione o código e copie manualmente.");});
  }else{
    try{document.execCommand("copy");done();}catch(e){toast("Selecione o código e copie manualmente.");}
  }
});
$("importSaveBtn").addEventListener("click",function(){
  try{
    importSave($("saveCode").value);
    $("saveOverlay").classList.remove("show");
    renderMeta(); showTab("home");
    toast("📂 Progresso carregado! Bem-vindo de volta, treinador!");
    sfx("chest");
  }catch(e){
    toast("Esse código não é válido — confira se copiou ele inteiro.");
  }
});

/* ================= AUTOSAVE LOCAL + PONTUAÇÃO DE PROGRESSO ================= */
/* Decodifica um código de progresso sem aplicar (para comparar saves). */
function decodeSave(code){
  try{
    var state=JSON.parse(decodeURIComponent(escape(atob(String(code).trim()))));
    if(!state||state.v!==1||!Array.isArray(state.cards))return null;
    return state;
  }catch(e){return null;}
}
/* Pontuação simples de "quão avançado" está um save: fases liberadas e
   estrelas pesam mais, depois coleção/níveis/heróis, depois moedas/gemas.
   Usada para decidir entre o save local e o da conta sem perder progresso. */
function progressScore(state){
  if(!state)return -1;
  var score=(state.unlockedUpTo||0)*100000;
  var stars=state.stars||{};
  Object.keys(stars).forEach(function(k){score+=(stars[k]||0)*10000;});
  (state.cards||[]).forEach(function(c){
    if(c.unlocked)score+=1000+(c.level||1)*50+Math.min(c.copies||0,50);
  });
  var heroes=state.heroes||{};
  Object.keys(heroes).forEach(function(k){
    var h=heroes[k];
    if(h&&h.unlocked)score+=2000+(h.level||1)*80+Math.min(h.copies||0,50);
  });
  score+=Math.min(state.coins||0,5000)/10+Math.min(state.gems||0,500);
  var eb=state.endlessBest||{};
  score+=(eb.wave||0)*20+Math.min(eb.damage||0,100000)/1000;
  return score;
}

var SaveManager={
  lastCode:null,
  lastSavedAt:0,
  restoreLocal:function(){
    try{
      var saved=localStorage.getItem(GAME_CONFIG.localSaveKey);
      if(saved){importSave(saved);this.lastCode=saved;return saved;}
    }catch(e){}
    return null;
  },
  localMeta:function(){
    try{return JSON.parse(localStorage.getItem(GAME_CONFIG.localSaveMetaKey)||"{}");}
    catch(e){return {};}
  },
  persistLocal:function(){
    /* Sem conta conectada não salva: o jogo só abre após o login e o
       progresso pertence à conta (o autosave local é só a reserva dela). */
    if(!window.Account||!Account.user)return;
    try{
      var code=exportSave();
      if(code!==this.lastCode){
        this.lastCode=code;
        this.lastSavedAt=Date.now();
        localStorage.setItem(GAME_CONFIG.localSaveKey,code);
        localStorage.setItem(GAME_CONFIG.localSaveMetaKey,
          JSON.stringify({updatedAt:this.lastSavedAt,score:progressScore(decodeSave(code))}));
        if(window.Account&&Account.onProgressChanged)Account.onProgressChanged(code);
      }
    }catch(e){}
  },
  startAutosave:function(){
    var self=this;
    setInterval(function(){self.persistLocal();},3000);
    document.addEventListener("visibilitychange",function(){if(document.hidden)self.persistLocal();});
    window.addEventListener("beforeunload",function(){self.persistLocal();});
    window.addEventListener("pagehide",function(){self.persistLocal();});
  }
};
