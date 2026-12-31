/* Progresso automático: serialização interna do save + autosave local.
   Não há salvar/carregar manual na interface; exportSave/importSave são
   usados pela sincronização com a conta e pela reserva neste aparelho. */
/* 2.18: item de herói no save vai enxuto (uid/tipo/raridade/
   nível) — nome, ícone, slot e bônus são recalculados na carga
   (ensureEquipment/syncEquipmentItem). Antes cada item levava
   o objeto de bônus inteiro, inchando o autosave de 3 em 3s e
   o envio para a conta. Item legado sem tipo válido mantém
   nome/slot para a migração continuar funcionando. */
function slimEquipmentForSave(){
  var eq=META.equipment||{items:[],equipped:{},nextUid:1,forge:0};
  return {items:(eq.items||[]).map(function(it){
      var out={uid:it.uid,type:it.type,rarity:it.rarity,level:it.level};
      if(!window.EQUIP_TYPES||!EQUIP_TYPES[it.type]){
        out.name=it.name; out.slot=it.slot;
      }
      return out;
    }),
    equipped:eq.equipped||{},nextUid:eq.nextUid||1,forge:eq.forge||0,
    deckMigrated:!!eq.deckMigrated};
}
function exportSave(){
  ensureCores();
  var state={v:1,saveRev:Math.max(0,META.saveRev|0),savedAt:Math.max(0,META.savedAt|0),coins:META.coins,gems:META.gems,cores:META.cores,coreChoiceChests:META.coreChoiceChests||0,cards:META.cards,heroes:META.heroes,
    deck:(window.PVP&&PVP.event&&PVP.event.restoreDeck)?PVP.event.restoreDeck:META.deck,decks:META.decks,activeDeck:META.activeDeck,
    heroId:(window.PVP&&PVP.event&&PVP.event.restoreHero)?PVP.event.restoreHero:META.heroId,deckHeroes:META.deckHeroes,
    deckEquipment:META.deckEquipment,unlockedUpTo:unlockedUpTo,stars:starsByPhase,cleared:clearedPhases,
    campaignCrystal:campaignCrystalClaimed,
    endlessBest:META.endlessBest,pvp:META.pvp,
    equipment:slimEquipmentForSave(),missions:META.missions,
    battlePass:META.battlePass,arenaRewardsClaimed:META.arenaRewardsClaimed,
    shop:window.slimShopForSave?slimShopForSave():(META.shop||[]),
    shopDay:META.shopDay||"",shopRefreshes:Math.max(0,META.shopRefreshes|0),
    shopSoldKeys:Array.isArray(META.shopSoldKeys)?META.shopSoldKeys.slice():[],
    trophyRoad:META.trophyRoad,career:META.career,coop:META.coop,events:META.events};
  return btoa(unescape(encodeURIComponent(JSON.stringify(state))));
}
function importSave(code){
  var state=JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
  if(!state||state.v!==1||!Array.isArray(state.cards)||state.cards.length<5)throw new Error("invalid");
  META.saveRev=Math.max(0,state.saveRev|0);
  META.savedAt=Math.max(0,state.savedAt|0);
  META.coins=Math.max(0,state.coins|0); META.gems=Math.max(0,state.gems|0);
  /* Núcleos de elemento: save antigo tinha Fragmentos — cada um
     vira 1 baú de escolha de núcleo (o jogador escolhe o elemento),
     sem perder nada. Save sem nenhum dos campos ganha 3 baús. */
  META.cores={};
  if(state.cores&&typeof state.cores==="object")
    CORE_ELEMENTS.forEach(function(el){
      META.cores[el]=Math.max(0,state.cores[el]|0);
    });
  var legacyShards=state.talentShards===undefined?0:
    Math.max(0,state.talentShards|0);
  META.coreChoiceChests=Math.max(0,state.coreChoiceChests|0)+legacyShards;
  if(state.cores===undefined&&state.talentShards===undefined&&
     state.coreChoiceChests===undefined)
    META.coreChoiceChests=3;
  ensureCores();
  /* Talentos (2 caminhos × 4 fileiras, Nv. 9/11/13/15): o formato
     antigo é convertido em fileiras equivalentes quando o nível
     permite; o restante volta como baús de escolha de núcleo.
     Carta/herói que ficou sem talentos recebe tudo de volta. */
  /* Elenco cresceu (cartas de Kanto por arena): save antigo tem menos
     cartas — as novas entram bloqueadas; nada do progresso se perde. */
  var talentRefundTotal=0;
  META.cards=SPECIES.map(function(sp,idx){
    var c=state.cards[idx];
    if(!c)return {unlocked:false,level:1,copies:0,talents:{}};
    var lvl=Math.min(COLLECTION_MAX,Math.max(1,c.level|0||1));
    /* Lendária já adquirida nunca fica abaixo do Nv. 7 (cópias e
       talentos preservados); bloqueada continua Nv. 1 até obter. */
    if(c.unlocked&&isLegendaryCard(idx))lvl=Math.max(lvl,LEGENDARY_START_LEVEL);
    var conv=convertTalents(c.talents,
      idx===31?talentDefsFor(SPECIES[36],36):talentDefsFor(sp,idx),
      lvl,idx===31?36:idx,c.talentPaid);
    META.coreChoiceChests+=conv.refund;
    if(conv.refund>0)talentRefundTotal+=conv.refund;
    /* talentPaid: quanto foi pago por fileira (reset devolve só
       isso; fileira antiga sem registro vale o custo antigo). */
    return {unlocked:!!c.unlocked,level:lvl,copies:Math.max(0,c.copies|0),talents:conv.talents,talentPaid:conv.paid};
  });
  /* Migração Mew antigo (31, removido) + Mr. Mime (36) -> Mew
     Arlequim (36): maior nível, cópias somadas até o teto do
     máximo (excedente vira baú de escolha de núcleo, 1 por cópia),
     talentos por fileira sem cobrar de novo (lado do índice 36
     tem prioridade; pagamento duplicado da mesma fileira volta
     como baús de escolha). Índice 31 fica vazio/bloqueado. */
  (function migrateMewHarlequin(){
    var oldMew=META.cards[31], mew=META.cards[36];
    if(!oldMew||!mew)return;
    var hadOld=!!(oldMew.unlocked||oldMew.copies>0||
      Object.keys(oldMew.talents||{}).length);
    if(hadOld){
      mew.unlocked=!!(mew.unlocked||oldMew.unlocked||oldMew.copies>0);
      mew.level=Math.max(mew.unlocked?LEGENDARY_START_LEVEL:1,
        mew.unlocked?mew.level:1,oldMew.unlocked?oldMew.level:1);
      var totalCopies=(mew.copies||0)+(oldMew.copies||0);
      var need=0;
      for(var lv=mew.level;lv<COLLECTION_MAX;lv++)
        need+=CARD_COPIES_TO_NEXT.lendario[lv]||0;
      mew.copies=Math.min(totalCopies,need);
      if(totalCopies>need)META.coreChoiceChests+=totalCopies-need;
      mew.talents=mew.talents||{};mew.talentPaid=mew.talentPaid||{};
      for(var row=1;row<=4;row++){
        var sideNew=mew.talents[row],sideOld=(oldMew.talents||{})[row];
        if(!sideNew&&sideOld)mew.talents[row]=row===4?"center":sideOld;
        if(row===4&&mew.talents[row])mew.talents[row]="center";
        var paidNew=mew.talentPaid[row]||0;
        var paidOld=(oldMew.talentPaid||{})[row]||0;
        if(paidNew&&paidOld)META.coreChoiceChests+=Math.min(paidNew,paidOld);
        if(paidNew||paidOld)mew.talentPaid[row]=Math.max(paidNew,paidOld);
      }
    }
    META.cards[31]={unlocked:false,level:1,copies:0,talents:{},talentPaid:{}};
  })();
  HEROES.forEach(function(h){
    var s=state.heroes&&state.heroes[h.id];
    if(s){
      var hlvl=Math.min(COLLECTION_MAX,Math.max(1,s.level|0||1));
      var conv=convertTalents(s.talents,heroTalentDefs(h),hlvl,undefined,s.talentPaid);
      META.coreChoiceChests+=conv.refund;
      if(conv.refund>0)talentRefundTotal+=conv.refund;
      /* Habilidades do herói: save antigo (sem o campo) entra sem
         pontos investidos, com os pontos do nível livres. */
      META.heroes[h.id]={unlocked:!!s.unlocked,level:hlvl,copies:Math.max(0,s.copies|0),talents:conv.talents,talentPaid:conv.paid,
        /* 2.25: peças do quebra-cabeça do herói lendário. Save antigo
           sem o campo: desbloqueado entra 100/100 (mantém o herói);
           bloqueado com cópias converte cada cópia em 10 peças. */
        pieces:s.pieces===undefined?undefined:Math.max(0,Math.min(100,s.pieces|0)),
        pieceBank:Math.max(0,Math.min(19,s.pieceBank|0)),
        skills:window.sanitizeHeroSkills?sanitizeHeroSkills(h,hlvl,s.skills):{}};
    }
  });
  if(talentRefundTotal>0)
    META.talentNotice="✦ Talentos atualizados: fileiras nos níveis 9/11/13/15, "+
      "com alternância grátis de lado. Você recebeu de volta "+
      talentRefundTotal+" baú(s) de escolha de núcleo.";
  /* 5 decks: save novo traz decks/activeDeck; save antigo (só deck)
     vira o Deck 1 e os demais começam como cópia dele, prontos para
     editar na Coleção sem travar a batalha. */
  var sanitizeDeck=function(list){
    var seen={},out=[],migrationDup=false;
    (Array.isArray(list)?list:[]).forEach(function(idx){
      if(typeof idx!=="number")return;
      idx=idx|0;
      if(idx===31)idx=36; /* Mew antigo -> Mew Arlequim */
      if(idx>=0&&idx<SPECIES.length&&!SPECIES[idx].removed&&
         META.cards[idx].unlocked&&out.length<5){
        if(seen[idx]){migrationDup=true;return;}
        seen[idx]=true;out.push(idx);
      }
    });
    if(migrationDup&&out.length<5){
      /* Os dois estavam no deck: a vaga do segundo é preenchida
         pela carta desbloqueada de maior nível fora do deck. */
      var cand=SPECIES.map(function(sp,idx){return idx;})
        .filter(function(idx){
          return !SPECIES[idx].removed&&META.cards[idx].unlocked&&!seen[idx];
        }).sort(function(a,b){
          return (META.cards[b].level-META.cards[a].level)||a-b;
        });
      while(out.length<5&&cand.length){
        var fill=cand.shift();seen[fill]=true;out.push(fill);
      }
    }
    return out;
  };
  var legacyDeck=sanitizeDeck(state.deck);
  if(legacyDeck.length<5){
    SPECIES.forEach(function(sp,idx){
      if(legacyDeck.length<5&&!sp.removed&&META.cards[idx].unlocked&&legacyDeck.indexOf(idx)<0)legacyDeck.push(idx);
    });
  }
  if(Array.isArray(state.decks)&&state.decks.length){
    META.decks=[];
    for(var di=0;di<5;di++){
      var d=sanitizeDeck(state.decks[di]);
      /* Deck salvo vazio/inválido volta a ser cópia do deck legado. */
      META.decks.push(d.length?d:legacyDeck.slice());
    }
  }else{
    META.decks=[legacyDeck,legacyDeck.slice(),legacyDeck.slice(),legacyDeck.slice(),legacyDeck.slice()];
  }
  /* 2.19: herói por deck. Save antigo (só heroId global) replica
     o herói atual nos 5 decks; depois cada deck muda sozinho. */
  var legacyHero=META.heroes[state.heroId]&&META.heroes[state.heroId].unlocked
    ?state.heroId:"pikachu";
  META.deckHeroes=[];
  for(var hi=0;hi<5;hi++){
    var hid=Array.isArray(state.deckHeroes)?state.deckHeroes[hi]:null;
    META.deckHeroes.push(META.heroes[hid]&&META.heroes[hid].unlocked?hid:legacyHero);
  }
  META.deckEquipment=Array.isArray(state.deckEquipment)
    ?state.deckEquipment:[{},{},{},{},{}];
  META.heroId=legacyHero;
  setActiveDeck(state.activeDeck===undefined?0:state.activeDeck);
  unlockedUpTo=Math.min(PHASES.length-1,Math.max(0,state.unlockedUpTo|0));
  starsByPhase=state.stars||{}; clearedPhases=state.cleared||{};
  /* 2.28: estrelas saneadas (0–3; fase vencida tem ao menos 1) e
     cristais das 3 estrelas. Save antigo sem o campo: fase que já
     estava com ★★★ entra como resgatada (já ganhou gemas na regra
     antiga, sem pagar de novo); quem tinha ★/★★ ainda pode fechar
     com ★★★ e ganhar os cristais. */
  campaignCrystalClaimed={};
  var hasCrystalField=state.campaignCrystal&&
    typeof state.campaignCrystal==="object";
  for(var cpi=0;cpi<PHASES.length;cpi++){
    var cps=Math.max(0,Math.min(3,starsByPhase[cpi]|0));
    if(clearedPhases[cpi]&&cps<1)cps=1;
    if(cps)starsByPhase[cpi]=cps; else delete starsByPhase[cpi];
    if(hasCrystalField?state.campaignCrystal[cpi]:cps>=3)
      campaignCrystalClaimed[cpi]=true;
  }
  /* 2.25: campanha expandida (8 → 24 fases). Quem já venceu uma
     fase tem a seguinte liberada, mesmo que o save antigo estivesse
     travado no teto antigo (Fase 8 vencida libera a Fase 9 nova). */
  Object.keys(clearedPhases).forEach(function(k){
    var idx=k|0;
    if(clearedPhases[k]&&idx+1<PHASES.length)
      unlockedUpTo=Math.max(unlockedUpTo,idx+1);
  });
  var eb=state.endlessBest||{};
  META.endlessBest={wave:Math.max(0,eb.wave|0),damage:Math.max(0,eb.damage|0),kills:Math.max(0,eb.kills|0)};
  /* PvP: save antigo (sem o campo) começa na Arena 1 com 0 troféus,
     como todo jogador — campanha, recorde e recursos são preservados. */
  var pv=state.pvp||{};
  META.pvp={trophies:Math.max(0,pv.trophies|0),wins:Math.max(0,pv.wins|0),
    losses:Math.max(0,pv.losses|0),best:Math.max(0,pv.best|0),
    lastFirstWinDay:typeof pv.lastFirstWinDay==="string"
      ?pv.lastFirstWinDay:""};
  /* Progressão nova: save antigo entra com inventário vazio,
     missões/passe do zero e arenas já alcançadas como premiadas —
     recursos, cartas, talentos, troféus e recorde preservados. */
  META.equipment=state.equipment||{items:[],equipped:{},nextUid:1,forge:0};
  META.missions=state.missions||null;
  META.battlePass=state.battlePass||null;
  META.arenaRewardsClaimed=Array.isArray(state.arenaRewardsClaimed)
    ?state.arenaRewardsClaimed:null;
  /* Trilha de Troféus: save antigo entra sem marcos resgatados e
     com recorde = best/troféus atuais (ensureTrophyRoad). */
  META.trophyRoad=state.trophyRoad&&Array.isArray(state.trophyRoad.claimed)
    ?{claimed:state.trophyRoad.claimed.slice()}:{claimed:[]};
  /* Carreira: save antigo entra no capítulo 1, sem perder nada. */
  META.career=state.career&&typeof state.career==="object"
    ?{chapter:state.career.chapter,mission:state.career.mission,
      progress:state.career.progress}
    :{chapter:1,mission:0,progress:0};
  /* Cooperativo: save antigo entra no Andar 1, sem perder nada. */
  META.coop=state.coop&&typeof state.coop==="object"
    ?{unlocked:state.coop.unlocked,cleared:state.coop.cleared,
      wins:state.coop.wins,plays:state.coop.plays,
      chapterChests:state.coop.chapterChests||{},
      infiniteBest:state.coop.infiniteBest||0,
      infinitePlays:state.coop.infinitePlays||0,
      infiniteUnlocked:!!state.coop.infiniteUnlocked}
    :{unlocked:1,cleared:{},wins:0,plays:0};
  META.events=state.events&&typeof state.events==="object"?state.events:null;
  if(window.ensureEvents)ensureEvents();
  if(window.ensureCoop)ensureCoop();
  if(legacyShards>0&&!META.talentNotice)
    META.talentNotice="🔮 Os Fragmentos viraram Núcleos de Elemento: "+
      "você recebeu "+legacyShards+" baú(s) de escolha de núcleo. "+
      "Abra na setinha verde dos recursos e escolha o elemento.";
  ensureProgression();
  selectedPhase=unlockedUpTo;
  /* 2.41: ofertas do dia vêm do save (fixas até a meia-noite
     de São Paulo); save antigo sem o campo gera a vitrine de
     hoje uma vez e ela passa a ficar salva. */
  META.shop=window.restoreShopOffers?restoreShopOffers(state.shop):[];
  META.shopDay=typeof state.shopDay==="string"?state.shopDay:"";
  META.shopRefreshes=Math.max(0,state.shopRefreshes|0);
  META.shopSoldKeys=Array.isArray(state.shopSoldKeys)
    ?state.shopSoldKeys.filter(function(k){return typeof k==="string";}):[];
  /* Save antigo sem o registro: o sold da lista vira registro. */
  if(!META.shopSoldKeys.length&&window.shopOfferKey)
    META.shop.forEach(function(off){
      if(off.sold)META.shopSoldKeys.push(shopOfferKey(off));});
  if(window.ensureDailyShop)ensureDailyShop(); else genShop();
  if(window.applyShopSoldKeys)applyShopSoldKeys();
  /* 2.55: importar troca META.cards/heroes por objetos novos.
     Detalhe de carta aberto redesenha na hora, para nenhum botão
     continuar ligado ao objeto antigo descartado (cobrar recurso
     sem gravar o efeito — Celebi 54 → 0 sem liberar). */
  if(window.CardDetail&&CardDetail.refreshIfOpen)
    CardDetail.refreshIfOpen();
}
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
  var crystals=state.campaignCrystal||{};
  Object.keys(crystals).forEach(function(k){if(crystals[k])score+=5000;});
  (state.cards||[]).forEach(function(c){
    if(c.unlocked)score+=1000+(c.level||1)*50+Math.min(c.copies||0,50)+(Array.isArray(c.talents)?c.talents.length:Object.keys(c.talents||{}).length)*300;
  });
  var heroes=state.heroes||{};
  Object.keys(heroes).forEach(function(k){
    var h=heroes[k];
    if(h&&h.unlocked){
      var skillPts=0;
      Object.keys(h.skills||{}).forEach(function(sid){
        Object.keys(h.skills[sid]||{}).forEach(function(pid){
          skillPts+=h.skills[sid][pid]|0;
        });
      });
      score+=2000+(h.level||1)*80+Math.min(h.copies||0,50)+skillPts*5;
    }else if(h){
      /* Peças do herói lendário contam como progresso. */
      score+=Math.min(h.pieces||0,100)*15+Math.min(h.pieceBank||0,19)*5;
    }
  });
  score+=Math.min(state.coins||0,5000)/10+Math.min(state.gems||0,500)+
    Math.min(state.talentShards||0,100)*20;
  if(state.cores)Object.keys(state.cores).forEach(function(el){
    score+=Math.min(state.cores[el]||0,100)*20;
  });
  score+=Math.min(state.coreChoiceChests||0,100)*20;
  if(state.equipment&&Array.isArray(state.equipment.items))
    score+=state.equipment.items.length*150+Math.min(state.equipment.forge||0,5000);
  if(state.battlePass)score+=Math.min(state.battlePass.xp||0,6000)/10;
  if(Array.isArray(state.decks))score+=state.decks.filter(function(d){return Array.isArray(d)&&d.length>=5;}).length*10;
  var eb=state.endlessBest||{};
  score+=(eb.wave||0)*20+Math.min(eb.damage||0,100000)/1000;
  var pv=state.pvp||{};
  score+=Math.min(pv.trophies||0,10000)*2+(pv.wins||0)*30;
  if(state.trophyRoad&&Array.isArray(state.trophyRoad.claimed))
    score+=state.trophyRoad.claimed.length*10;
  if(state.career)score+=((state.career.chapter||1)-1)*1000+
    (state.career.mission||0)*100;
  if(state.coop)if(state.events)score+=Math.min(state.events.tokens||0,1000)*2+Math.min(state.events.points||0,2000)/10;
  score+=Math.min(state.coop.unlocked||1,100)*120+
    Math.min(state.coop.infiniteBest||0,200)*10+
    Math.min(state.coop.wins||0,200)*5;
  return score;
}

/* ================= MESCLAGEM DE SAVES (2.40) =================
   Correção do Genesect liberado no servidor e sobrescrito pelo
   cliente antigo: nunca mais "vence um save inteiro". Local,
   memória e conta são MESCLADOS: desbloqueio/nível/cópias/talentos
   e marcos já resgatados nunca rebaixam (OR/máximo), recompensa
   resgatada num lado continua resgatada no outro (sem duplicar),
   e campos voláteis (deck, troféus) vêm do save mais novo
   (savedAt/saveRev; save antigo usa o updated_at da conta ou o
   meta local). Com ancestral conhecido (último código da conta),
   recursos usam delta dos dois lados: gastar num aparelho e
   ganhar no outro não ressuscita nem apaga moeda. */
function encodeSaveState(state){
  return btoa(unescape(encodeURIComponent(JSON.stringify(state))));
}
function cloneSaveState(state){
  return state?JSON.parse(JSON.stringify(state)):null;
}
function saveStateTime(state,fallback){
  var t=state?Math.max(0,state.savedAt|0):0;
  return t||Math.max(0,fallback|0);
}
function mergeResource(a,b,ancestor,aNewer){
  a=Math.max(0,a|0); b=Math.max(0,b|0);
  /* 2.55: saldos iguais dos dois lados = o mesmo gasto/ganho já
     propagado, não dois gastos. Sem isso, mesclar o mesmo save
     consigo mesmo (ou dois descendentes com o mesmo gasto)
     descontava o delta de novo a cada mescla e drenava o saldo
     (54 → 36 → 18 → 0). Mescla tem que ser idempotente. */
  if(a===b)return a;
  /* Sem ancestral: recurso é do save mais novo (moeda já gasta
     num aparelho não ressuscita pelo saldo antigo do outro). */
  if(ancestor===undefined||ancestor===null)return aNewer?a:b;
  ancestor=Math.max(0,ancestor|0);
  return Math.max(0,ancestor+(a-ancestor)+(b-ancestor));
}
function mergeTalentRows(base,other){
  var out={},paid={};
  [other,base].forEach(function(src){
    if(!src)return;
    Object.keys(src.talents||{}).forEach(function(row){
      if(src.talents[row])out[row]=src.talents[row];
    });
    Object.keys(src.talentPaid||{}).forEach(function(row){
      paid[row]=Math.max(paid[row]||0,src.talentPaid[row]|0);
    });
  });
  /* 2.51: pagamento registrado sem lado ativo (sincronização
     antiga perdeu a fileira mas manteve o gasto) restaura a
     fileira na mescla — pago nunca fica bloqueado, e o núcleo
     gasto uma vez não é cobrado de novo. */
  Object.keys(paid).forEach(function(row){
    if(paid[row]>0&&!out[row])
      out[row]=(row|0)===4?"center":"left";
  });
  return {talents:out,talentPaid:paid};
}
function mergeCollectionEntry(base,other,ancestor){
  base=base||{}; other=other||{};
  var unlocked=!!(base.unlocked||other.unlocked);
  var t=mergeTalentRows(base,other);
  var baseLevel=base.level|0||1, otherLevel=other.level|0||1;
  /* 2.50: cópias NÃO são "máximo dos dois" — isso ressuscitava
     as cópias gastas ao subir de nível (Nv. 12 com 12 cópias
     mesclado com Nv. 13 com 6 voltava a ter 12, e o custo do
     próximo nível parecia diminuir). Com ancestral conhecido,
     cópias usam delta dos dois lados, igual às moedas: gastar
     num lado e ganhar no outro soma certo. Sem ancestral, vale
     a cópia do nível mais alto (o save que já gastou); mesmo
     nível, o maior saldo. */
  var copies;
  if((base.copies|0)===(other.copies|0)){
    copies=Math.max(0,base.copies|0);
  }else if(ancestor&&typeof ancestor==="object"){
    copies=Math.max(0,(ancestor.copies|0)+
      ((base.copies|0)-(ancestor.copies|0))+
      ((other.copies|0)-(ancestor.copies|0)));
  }else if(baseLevel!==otherLevel){
    copies=Math.max(0,(baseLevel>otherLevel?base:other).copies|0);
  }else{
    copies=Math.max(base.copies|0,other.copies|0);
  }
  var out={unlocked:unlocked,
    level:unlocked?Math.max(baseLevel,otherLevel):1,
    copies:copies,
    talents:t.talents,talentPaid:t.talentPaid};
  var mergeCount=function(key){
    if((base[key]|0)===(other[key]|0))return Math.max(0,base[key]|0);
    if(ancestor&&ancestor[key]!==undefined)
      return Math.max(0,(ancestor[key]|0)+
        ((base[key]|0)-(ancestor[key]|0))+
        ((other[key]|0)-(ancestor[key]|0)));
    return Math.max(base[key]|0,other[key]|0);
  };
  if(base.pieces!==undefined||other.pieces!==undefined)
    out.pieces=unlocked?100:Math.min(100,mergeCount("pieces"));
  if(base.pieceBank!==undefined||other.pieceBank!==undefined)
    out.pieceBank=Math.min(19,mergeCount("pieceBank"));
  if(base.skills||other.skills){
    out.skills={};
    var skillSrcs=[other.skills||{},base.skills||{}];
    var ancSkills=ancestor&&ancestor.skills?ancestor.skills:null;
    var sids={};
    skillSrcs.concat(ancSkills?[ancSkills]:[]).forEach(function(src){
      Object.keys(src).forEach(function(sid){sids[sid]=true;});
    });
    Object.keys(sids).forEach(function(sid){
      out.skills[sid]={};
      var pids={};
      skillSrcs.concat(ancSkills?[ancSkills]:[]).forEach(function(src){
        Object.keys(src[sid]||{}).forEach(function(pid){pids[pid]=true;});
      });
      Object.keys(pids).forEach(function(pid){
        var bv=(base.skills&&base.skills[sid]&&base.skills[sid][pid])|0;
        var ov=(other.skills&&other.skills[sid]&&other.skills[sid][pid])|0;
        if(bv===ov){
          out.skills[sid][pid]=Math.max(0,bv);
        }else if(ancSkills){
          var av=(ancSkills[sid]&&ancSkills[sid][pid])|0;
          out.skills[sid][pid]=Math.max(0,av+(bv-av)+(ov-av));
        }else{
          out.skills[sid][pid]=Math.max(bv,ov);
        }
      });
    });
  }
  return out;
}
function mergeClaimMap(base,other){
  var out={};
  [other||{},base||{}].forEach(function(src){
    Object.keys(src).forEach(function(k){if(src[k])out[k]=src[k];});
  });
  return out;
}
function mergeMaxMap(base,other){
  var out={};
  [other||{},base||{}].forEach(function(src){
    Object.keys(src).forEach(function(k){
      out[k]=Math.max(out[k]|0,src[k]|0);
    });
  });
  return out;
}
function mergeSaveStates(a,b,opts){
  opts=opts||{};
  if(!a)return cloneSaveState(b);
  if(!b)return cloneSaveState(a);
  var aTime=saveStateTime(a,opts.aTime), bTime=saveStateTime(b,opts.bTime);
  var aNewer=aTime!==bTime?aTime>bTime:
    ((a.saveRev|0)!==(b.saveRev|0)?(a.saveRev|0)>(b.saveRev|0)
      :progressScore(a)>=progressScore(b));
  var base=cloneSaveState(aNewer?a:b), other=aNewer?b:a;
  var anc=opts.ancestor||null;
  /* 2.55: atalhos idempotentes. Mesmo conteúdo dos dois lados
     (só revisão/hora diferem) devolve ele mesmo; um lado igual
     ao ancestral devolve o outro lado inteiro. Sem isso, o
     delta de recurso era aplicado de novo sobre o mesmo gasto
     a cada mescla/sincronização, drenando moedas/núcleos. */
  var samePayload=function(x,y){
    if(!x||!y)return false;
    var cx=cloneSaveState(x),cy=cloneSaveState(y);
    cx.saveRev=0;cx.savedAt=0;cy.saveRev=0;cy.savedAt=0;
    return JSON.stringify(cx)===JSON.stringify(cy);
  };
  var shortcut=null;
  if(samePayload(a,b))shortcut=cloneSaveState(aNewer?a:b);
  else if(anc&&samePayload(anc,a))shortcut=cloneSaveState(b);
  else if(anc&&samePayload(anc,b))shortcut=cloneSaveState(a);
  if(shortcut){
    shortcut.saveRev=Math.max(a.saveRev|0,b.saveRev|0);
    shortcut.savedAt=Math.max(aTime,bTime);
    return shortcut;
  }
  /* Recursos: delta dos dois lados com ancestral; sem ancestral,
     saldo do save mais novo (sem ressuscitar moeda gasta). */
  ["coins","gems","coreChoiceChests"].forEach(function(k){
    base[k]=mergeResource(a[k],b[k],anc?anc[k]:undefined,aNewer);
  });
  base.cores={};
  var coreKeys={};
  [a.cores||{},b.cores||{},anc&&anc.cores||{}].forEach(function(src){
    Object.keys(src).forEach(function(k){coreKeys[k]=true;});
  });
  Object.keys(coreKeys).forEach(function(k){
    base.cores[k]=mergeResource((a.cores||{})[k],(b.cores||{})[k],
      anc?(anc.cores||{})[k]:undefined,aNewer);
  });
  /* Coleção: desbloqueio nunca volta atrás. */
  var cardLen=Math.max((a.cards||[]).length,(b.cards||[]).length);
  base.cards=[];
  for(var i=0;i<cardLen;i++){
    var bc=(aNewer?a:b).cards&& (aNewer?a:b).cards[i];
    var oc=(aNewer?b:a).cards&& (aNewer?b:a).cards[i];
    base.cards.push(mergeCollectionEntry(bc,oc,
      anc&&anc.cards?anc.cards[i]:null));
  }
  base.heroes={};
  var heroKeys={};
  [a.heroes||{},b.heroes||{}].forEach(function(src){
    Object.keys(src).forEach(function(k){heroKeys[k]=true;});
  });
  Object.keys(heroKeys).forEach(function(k){
    base.heroes[k]=mergeCollectionEntry((aNewer?a:b).heroes&&(aNewer?a:b).heroes[k],
      (aNewer?b:a).heroes&&(aNewer?b:a).heroes[k],
      anc&&anc.heroes?anc.heroes[k]:null);
  });
  /* Campanha/cooperativo: marco vencido/resgatado não desfaz. */
  base.unlockedUpTo=Math.max(a.unlockedUpTo|0,b.unlockedUpTo|0);
  base.stars=mergeMaxMap(a.stars,b.stars);
  base.cleared=mergeClaimMap(a.cleared,b.cleared);
  base.campaignCrystal=mergeClaimMap(a.campaignCrystal,b.campaignCrystal);
  var ebA=a.endlessBest||{},ebB=b.endlessBest||{};
  base.endlessBest={wave:Math.max(ebA.wave|0,ebB.wave|0),
    damage:Math.max(ebA.damage|0,ebB.damage|0),
    kills:Math.max(ebA.kills|0,ebB.kills|0)};
  var pvA=a.pvp||{},pvB=b.pvp||{};
  base.pvp=base.pvp||{};
  base.pvp.wins=Math.max(pvA.wins|0,pvB.wins|0);
  base.pvp.losses=Math.max(pvA.losses|0,pvB.losses|0);
  base.pvp.best=Math.max(pvA.best|0,pvB.best|0,pvA.trophies|0,pvB.trophies|0);
  base.pvp.lastFirstWinDay=[pvA.lastFirstWinDay||"",pvB.lastFirstWinDay||""].sort()[1];
  /* Equipamentos: união por uid (item ganho num lado não some). */
  var eqA=a.equipment||{},eqB=b.equipment||{},itemsByUid={};
  [eqA,eqB].forEach(function(eq){
    (eq.items||[]).forEach(function(it){
      if(!it||it.uid===undefined)return;
      var cur=itemsByUid[it.uid];
      var rank=function(x){return (["comum","raro","epico","lendario"].indexOf(x.rarity)+1)*100+(x.level|0);};
      if(!cur||rank(it)>rank(cur))itemsByUid[it.uid]=cloneSaveState(it);
    });
  });
  base.equipment=base.equipment||{};
  base.equipment.items=Object.keys(itemsByUid).map(function(k){return itemsByUid[k];});
  base.equipment.nextUid=Math.max(eqA.nextUid|0,eqB.nextUid|0,
    base.equipment.items.reduce(function(m,it){return Math.max(m,(it.uid|0)+1);},1));
  base.equipment.forge=mergeResource(eqA.forge,eqB.forge,
    anc?(anc.equipment||{}).forge:undefined,aNewer);
  base.equipment.deckMigrated=!!(eqA.deckMigrated||eqB.deckMigrated);
  /* Missões/passe/evento: mesmo período mescla progresso e
     resgates; período diferente fica o mais recente. */
  function mergePeriod(pa,pb,keyOf){
    if(!pa)return cloneSaveState(pb);
    if(!pb)return cloneSaveState(pa);
    if(keyOf(pa)!==keyOf(pb))
      return cloneSaveState(keyOf(pa)>keyOf(pb)?pa:pb);
    var out=cloneSaveState(aNewer?pa:pb),oth=aNewer?pb:pa;
    out.progress=mergeMaxMap(pa.progress,pb.progress);
    out.claimed=mergeClaimMap(pa.claimed,pb.claimed);
    return out;
  }
  if(a.missions||b.missions){
    base.missions={};
    ["daily","weekly"].forEach(function(period){
      var pa=a.missions&&a.missions[period],pb=b.missions&&b.missions[period];
      var merged=mergePeriod(pa,pb,function(x){return x.key||"";});
      if(merged)base.missions[period]=merged;
    });
  }
  if(a.battlePass||b.battlePass){
    var pa2=a.battlePass,pb2=b.battlePass;
    if(pa2&&pb2&&pa2.month===pb2.month){
      base.battlePass=cloneSaveState(aNewer?pa2:pb2);
      base.battlePass.xp=Math.max(pa2.xp|0,pb2.xp|0);
      var claimed={};
      (pa2.claimed||[]).concat(pb2.claimed||[]).forEach(function(l){claimed[l]=true;});
      base.battlePass.claimed=Object.keys(claimed).map(Number).sort(function(x,y){return x-y;});
    }else{
      base.battlePass=cloneSaveState(!pa2?pb2:!pb2?pa2:
        ((pa2.month||"")>(pb2.month||"")?pa2:pb2));
    }
  }
  var arenaClaimed={};
  (a.arenaRewardsClaimed||[]).concat(b.arenaRewardsClaimed||[])
    .forEach(function(n){arenaClaimed[n]=true;});
  if(a.arenaRewardsClaimed||b.arenaRewardsClaimed)
    base.arenaRewardsClaimed=Object.keys(arenaClaimed).map(Number)
      .sort(function(x,y){return x-y;});
  var roadClaimed={};
  ((a.trophyRoad||{}).claimed||[]).concat((b.trophyRoad||{}).claimed||[])
    .forEach(function(n){roadClaimed[n]=true;});
  base.trophyRoad={claimed:Object.keys(roadClaimed).map(Number)
    .sort(function(x,y){return x-y;})};
  if(a.career||b.career){
    var ca=a.career||{},cb=b.career||{};
    var aAhead=(ca.chapter|0)!==(cb.chapter|0)?(ca.chapter|0)>(cb.chapter|0)
      :(ca.mission|0)>=(cb.mission|0);
    var ahead=aAhead?ca:cb;
    base.career={chapter:ahead.chapter,mission:ahead.mission,
      progress:Math.max(ca.progress|0,cb.progress|0)};
    if((ca.chapter|0)!==(cb.chapter|0)||(ca.mission|0)!==(cb.mission|0))
      base.career.progress=ahead.progress|0;
  }
  if(a.coop||b.coop){
    var coA=a.coop||{},coB=b.coop||{};
    base.coop={unlocked:Math.max(coA.unlocked|0,coB.unlocked|0,1),
      cleared:mergeClaimMap(coA.cleared,coB.cleared),
      wins:Math.max(coA.wins|0,coB.wins|0),
      plays:Math.max(coA.plays|0,coB.plays|0),
      chapterChests:mergeClaimMap(coA.chapterChests,coB.chapterChests),
      infiniteBest:Math.max(coA.infiniteBest|0,coB.infiniteBest|0),
      infinitePlays:Math.max(coA.infinitePlays|0,coB.infinitePlays|0),
      infiniteUnlocked:!!(coA.infiniteUnlocked||coB.infiniteUnlocked)};
  }
  if(a.events||b.events){
    var evA=a.events||{},evB=b.events||{};
    var tokens=mergeResource(evA.tokens,evB.tokens,
      anc?(anc.events||{}).tokens:undefined,aNewer);
    if(evA.weekKey&&evA.weekKey===evB.weekKey){
      base.events=cloneSaveState(aNewer?evA:evB);
      base.events.points=Math.max(evA.points|0,evB.points|0);
      base.events.wins=Math.max(evA.wins|0,evB.wins|0);
      base.events.plays=Math.max(evA.plays|0,evB.plays|0);
      base.events.claimed=mergeClaimMap(evA.claimed,evB.claimed);
      base.events.missionsClaimed=mergeClaimMap(evA.missionsClaimed,evB.missionsClaimed);
      base.events.deckCooldown=mergeMaxMap(evA.deckCooldown,evB.deckCooldown);
    }else{
      base.events=cloneSaveState(!evA.weekKey?evB:!evB.weekKey?evA:
        (evA.weekKey>evB.weekKey?evA:evB));
    }
    base.events.tokens=tokens;
  }
  /* 2.41: vitrine do dia. Dia mais novo vence; mesmo dia e
     mesmas ofertas = compra feita num aparelho vale nos dois
     (sold por OR, sem ressuscitar oferta comprada); mesmo dia
     com ofertas diferentes (refresh pago num aparelho) fica a
     do save mais novo. */
  (function mergeShop(){
    var dayA=a.shopDay||"",dayB=b.shopDay||"";
    if(dayA!==dayB){
      var src=dayA>dayB?a:b;
      base.shop=cloneSaveState(src.shop||[]);
      base.shopDay=src.shopDay||"";
      base.shopRefreshes=Math.max(0,src.shopRefreshes|0);
      base.shopSoldKeys=Array.isArray(src.shopSoldKeys)
        ?src.shopSoldKeys.slice():[];
      return;
    }
    base.shopDay=dayA;
    base.shopRefreshes=Math.max(a.shopRefreshes|0,b.shopRefreshes|0);
    var listA=a.shop||[],listB=b.shop||[];
    var sig=function(list){
      return list.map(function(o){
        return [o.kind,o.idx,o.heroId,o.qty,o.currency,o.price].join(":");
      }).join("|");
    };
    if(listA.length&&listB.length&&sig(listA)===sig(listB)){
      base.shop=cloneSaveState(listA);
      base.shop.forEach(function(o,i){o.sold=!!(o.sold||listB[i].sold);});
    }else{
      base.shop=cloneSaveState((aNewer?a:b).shop||[]);
    }
    /* 2.42: registro de comprados — mesmo dia e mesmo nº de
       refresh, a união vale nos dois aparelhos e é aplicada na
       lista escolhida, mesmo se as listas divergirem. Refresh
       diferente: vale o registro da vitrine mais atualizada. */
    var keyOf=function(o){
      return [o.kind,o.idx===undefined?"":o.idx,o.heroId||"",
        o.qty||1,o.currency||"",o.price||0].join(":");
    };
    var soldOf=function(src){
      var out=Array.isArray(src.shopSoldKeys)?src.shopSoldKeys.slice():[];
      (src.shop||[]).forEach(function(o){
        if(o.sold&&out.indexOf(keyOf(o))<0)out.push(keyOf(o));});
      return out;
    };
    if((a.shopRefreshes|0)===(b.shopRefreshes|0)){
      base.shopSoldKeys=soldOf(a);
      soldOf(b).forEach(function(k){
        if(base.shopSoldKeys.indexOf(k)<0)base.shopSoldKeys.push(k);});
    }else{
      base.shopSoldKeys=soldOf(
        (a.shopRefreshes|0)>(b.shopRefreshes|0)?a:b);
    }
    base.shop.forEach(function(o){
      if(base.shopSoldKeys.indexOf(keyOf(o))>=0)o.sold=true;});
  })();
  base.saveRev=Math.max(a.saveRev|0,b.saveRev|0)+1;
  base.savedAt=Math.max(Date.now(),aTime,bTime);
  return base;
}
function sameSavePayload(codeA,codeB){
  var a=decodeSave(codeA),b=decodeSave(codeB);
  if(!a||!b)return codeA===codeB;
  a.saveRev=0;a.savedAt=0;b.saveRev=0;b.savedAt=0;
  return JSON.stringify(a)===JSON.stringify(b);
}
function mergeSaveCodes(codeA,codeB,opts){
  var a=decodeSave(codeA),b=decodeSave(codeB);
  if(!a)return codeB||null;
  if(!b)return codeA||null;
  return encodeSaveState(mergeSaveStates(a,b,opts));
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
    /* Modo ADM: estado de teste nunca grava por cima do save real. */
    if(window.ADMIN&&ADMIN.enabled)return;
    try{
      var code=exportSave();
      /* 2.40: se outra aba/aparelho (ou a conta) gravou um save
         diferente neste aparelho, mescla antes de gravar — o estado
         antigo em memória nunca apaga desbloqueio mais novo. */
      var existing=null;
      try{existing=localStorage.getItem(GAME_CONFIG.localSaveKey);}catch(e){}
      if(existing&&existing!==code&&existing!==this.lastCode){
        var meta=this.localMeta();
        var sameAccount=!meta.userId||!Account.user||meta.userId===Account.user.id;
        if(sameAccount){
          var merged=mergeSaveCodes(code,existing,
            {aTime:META.savedAt,bTime:meta.updatedAt,
             ancestor:this.lastCode?decodeSave(this.lastCode):null});
          if(merged&&merged!==code){
            code=merged;
            /* Fora de batalha, a memória adota a mescla na hora;
               em batalha, o código mesclado fica guardado e a
               próxima gravação mescla de novo até adotar. */
            if(!(window.G&&G.active&&!G.over)){
              try{importSave(code);}catch(e){}
              if(window.renderMeta)renderMeta();
            }
          }
        }
      }
      if(code!==this.lastCode){
        /* Revisão/timestamp novos só quando o progresso muda de
           verdade (exportar de novo não gera save novo). */
        var decoded=decodeSave(code);
        if(decoded&&!sameSavePayload(code,this.lastCode)){
          META.saveRev=Math.max(META.saveRev|0,decoded.saveRev|0)+1;
          META.savedAt=Date.now();
          decoded.saveRev=META.saveRev;decoded.savedAt=META.savedAt;
          code=encodeSaveState(decoded);
        }else if(decoded){
          META.saveRev=decoded.saveRev|0;META.savedAt=decoded.savedAt|0;
        }
        this.lastCode=code;
        this.lastSavedAt=META.savedAt||Date.now();
        localStorage.setItem(GAME_CONFIG.localSaveKey,code);
        localStorage.setItem(GAME_CONFIG.localSaveMetaKey,
          JSON.stringify({updatedAt:this.lastSavedAt,
            userId:Account.user?Account.user.id:null,
            score:progressScore(decodeSave(code))}));
        if(window.Account&&Account.onProgressChanged)Account.onProgressChanged(code);
      }
    }catch(e){}
  },
  startAutosave:function(){
    var self=this;
    setInterval(function(){
      /* Em batalha ativa o progresso não muda (recompensa é no
         fim): não serializar o save inteiro a cada 3s no meio
         da luta. Esconder/fechar a aba continua salvando. */
      if(window.G&&G.active&&!G.over)return;
      self.persistLocal();
    },3000);
    document.addEventListener("visibilitychange",function(){if(document.hidden)self.persistLocal();});
    window.addEventListener("beforeunload",function(){self.persistLocal();});
    window.addEventListener("pagehide",function(){self.persistLocal();});
  }
};
