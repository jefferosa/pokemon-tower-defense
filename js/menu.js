/* Menu: abas, campanha, coleção/deck e heróis. */
/* ================= ABAS / CARTEIRA ================= */
/* Submenus de Cartas (2.22): barra fixa embaixo, acima da
   navegação principal (pedido de Jefferson, como na referência).
   Aparece em Cartas (Unidades/Herói) e em Itens, para voltar
   sem passar pela navegação; nas outras telas some e o espaço
   reservado é devolvido. */
function syncCollectionSubtabs(tab){
  var bar=$("collectionSubtabs"), menu=$("menuScreen");
  if(!bar)return;
  var show=(tab==="collection"||tab==="items");
  bar.classList.toggle("hidden",!show);
  if(menu)menu.classList.toggle("has-collection-subtabs",show);
  var active=(tab==="items")?"items":collectionSubTab;
  bar.querySelectorAll("[data-collection-subtab]").forEach(function(b){
    b.classList.toggle("on",b.getAttribute("data-collection-subtab")===active);
  });
}
function showTab(tab){
  /* Heróis moram dentro de Cartas (2.19): pedidos antigos da
     aba Heróis abrem Cartas já na sub-aba Herói. */
  if(tab==="heroes"){collectionSubTab="heroes";tab="collection";}
  if(tab==="chests"){tab="shop";if(window.setShopSubTab)setShopSubTab("chests");}
  ["home","campaign","collection","shop","event","missions","pass","trophies","career","items","friends"].forEach(function(t){
    $("tab-"+t).classList.toggle("hidden",t!==tab);
  });
  var btns=$("tabNav").querySelectorAll(".tab-btn");
  btns.forEach(function(b){b.classList.toggle("on",b.getAttribute("data-tab")===tab);});
  syncCollectionSubtabs(tab);
  /* 2.27: na Campanha quem rola é a tela inteira (.menu-scroll),
     não uma caixinha interna da lista — deslize e rodinha alcançam
     a Fase 24. Nas outras telas a rolagem interna de cada grade
     continua como estava. */
  var scroller=document.querySelector(".menu-scroll");
  if(scroller){
    scroller.classList.toggle("campaign-scroll",tab==="campaign");
    /* 2.59: em Cartas quem rola é a tela inteira, como na
       Campanha — o topo (deck/bônus/filtros) não espreme mais
       a grade numa faixa; deslize/rodinha/arrastar alcançam
       todas as cartas acima das sub-abas. */
    scroller.classList.toggle("collection-scroll",tab==="collection");
    if(tab==="collection")scroller.scrollTop=0;
  }
  /* 2.26: abrir a Campanha posiciona na fase atual; redesenhos
     seguintes preservam onde o jogador rolou. */
  if(tab==="campaign")campaignScrollToCurrent=true;
  renderMeta();
  if(tab==="trophies")scrollTrophyRoadToCurrent();
  if(tab==="pass"&&window.scrollPassToCurrent)scrollPassToCurrent();
  if(tab==="friends"&&window.Friends){Friends.refresh();Friends.render();}
}
$("tabNav").addEventListener("click",function(ev){
  var b=ev.target.closest(".tab-btn"); if(b)showTab(b.getAttribute("data-tab"));
});
/* Clique nos submenus fixos de Cartas (delegação única; a barra
   não é redesenhada a cada render, só o estado ativo muda). */
$("collectionSubtabs").addEventListener("click",function(ev){
  var b=ev.target.closest("[data-collection-subtab]");
  if(!b)return;
  var sub=b.getAttribute("data-collection-subtab");
  beep(880,.08,"sine",.05);
  if(sub==="items"){showTab("items");return;}
  collectionSubTab=sub;
  showTab("collection");
});
/* Troféus são só do PvP ranqueado (Arena 1 = 0). Campanha e Onda
   Infinita dão recompensas, não troféus. */
function trophyTotal(){return pvpTrophies();}
function renderWallet(){
  var adm=window.ADMIN&&ADMIN.enabled;
  $("walletCoins").textContent=adm?"∞":formatNumber(META.coins);
  $("walletGems").textContent=adm?"∞":formatNumber(META.gems);
  var trophies=trophyTotal();
  if($("walletTrophies"))$("walletTrophies").textContent=formatNumber(trophies);
  ensureCores();
  if($("walletCores"))$("walletCores").textContent=adm?"∞":
    formatNumber(coresTotal())+(META.coreChoiceChests>0?" · 🎁"+META.coreChoiceChests:"");
  var invBadge=$("inventoryBadge");
  if(invBadge){
    invBadge.textContent=META.coreChoiceChests||"";
    invBadge.classList.toggle("hidden",!(META.coreChoiceChests>0));
  }
  if($("homeTrophies"))$("homeTrophies").textContent=formatNumber(trophies);
}
document.querySelectorAll("[data-resource-goto]").forEach(function(btn){
  btn.addEventListener("click",function(){showTab(btn.getAttribute("data-resource-goto"));});
});
/* ===== SETINHA VERDE: TODOS OS RECURSOS / ITENS DE EVOLUÇÃO =====
   Lista completa como a referência: ouro, cristais, troféus,
   núcleos de cada elemento (bola + quantidade), baús de escolha
   guardados (com botão de abrir), equipamentos e cópias de herói.
   Fecha tocando fora ou no X. */
function inventoryOverlayEl(){
  var ov=$("inventoryOverlay");
  if(ov)return ov;
  ov=document.createElement("div");
  ov.id="inventoryOverlay";
  ov.className="overlay inventory-overlay";
  ov.innerHTML='<div class="inventory-panel" role="dialog" aria-modal="true" '+
    'aria-label="Todos os recursos e itens de evolução">'+
    '<div class="inventory-head"><h2>🎒 Seus itens</h2>'+
    '<button type="button" class="inventory-close" id="inventoryCloseBtn" '+
    'aria-label="Fechar lista de itens">✕</button></div>'+
    '<div class="inventory-scroll" id="inventoryBody"></div></div>';
  document.body.appendChild(ov);
  ov.addEventListener("click",function(ev){
    if(ev.target===ov)closeInventory();
  });
  ov.querySelector("#inventoryCloseBtn").addEventListener("click",closeInventory);
  return ov;
}
function closeInventory(){
  var ov=$("inventoryOverlay");
  if(ov)ov.classList.remove("show");
}
function inventoryItemHTML(iconHTML,name,qty,cls){
  return '<div class="inventory-item '+(cls||"")+'">'+
    '<span class="inventory-icon">'+iconHTML+'</span>'+
    '<span class="inventory-name">'+name+'</span>'+
    '<b class="inventory-qty">'+qty+'</b></div>';
}
function renderInventory(){
  ensureCores();
  var adm=window.ADMIN&&ADMIN.enabled;
  var fmt=function(n){return adm?"∞":formatNumber(n);};
  var equipItems=(META.equipment&&META.equipment.items)||[];
  var equipByRarity={};
  equipItems.forEach(function(it){
    equipByRarity[it.rarity]=(equipByRarity[it.rarity]||0)+1;
  });
  var heroCopies=0, heroesUnlocked=0;
  HEROES.forEach(function(h){
    var st=META.heroes[h.id]||{};
    heroCopies+=st.copies||0;
    if(st.unlocked)heroesUnlocked++;
  });
  var cardsUnlocked=META.cards.filter(function(c){return c.unlocked;}).length;
  var coreCards={};
  SPECIES.forEach(function(sp,idx){
    if(speciesHasTalents(idx)){
      var el=speciesCoreElement(idx);
      coreCards[el]=coreCards[el]||[];
      coreCards[el].push(sp.names[0]);
    }
  });
  var html='<h3 class="inventory-section">Recursos</h3><div class="inventory-grid">'+
    inventoryItemHTML("🪙","Ouro",fmt(META.coins))+
    inventoryItemHTML("💎","Cristais",fmt(META.gems))+
    inventoryItemHTML("🏆","Troféus",formatNumber(trophyTotal()))+
    inventoryItemHTML("🎴","Cartas desbloqueadas",cardsUnlocked+"/"+SPECIES.filter(function(sp){return !sp.removed;}).length)+
    inventoryItemHTML("⭐","Heróis desbloqueados",heroesUnlocked+"/"+HEROES.length)+
    inventoryItemHTML("⭐","Cópias de herói",fmt(heroCopies))+
    '</div>'+
    '<h3 class="inventory-section">🔮 Núcleos de elemento</h3>'+
    '<p class="inventory-note">Liberam os talentos das cartas — cada carta usa o núcleo do elemento dela (custo 5/10/18/30 por fileira).</p>'+
    '<div class="inventory-grid cores">'+
    CORE_ELEMENTS.map(function(el){
      var qty=META.cores[el]||0;
      var who=coreCards[el]?" · "+coreCards[el].join(", "):"";
      return inventoryItemHTML(coreIconHTML(el,"core-md"),
        coreName(el)+who,fmt(qty),qty>0?"has":"empty");
    }).join("")+'</div>'+
    '<h3 class="inventory-section">🎁 Baús de escolha de núcleo</h3>'+
    '<div class="inventory-chest-row">'+
    inventoryItemHTML(coreChoiceIconHTML("core-md"),
      "Baú de escolha de núcleo",fmt(META.coreChoiceChests),
      META.coreChoiceChests>0?"has":"empty")+
    (META.coreChoiceChests>0
      ?'<button type="button" class="btn green" id="openCoreChoiceBtn">Abrir e escolher o elemento</button>'
      :'<p class="inventory-note">Nenhum guardado. Eles vêm de subir de arena, Passe, Trilha, Carreira e da loja.</p>')+
    '</div>'+
    '<h3 class="inventory-section">🎒 Itens do herói ('+equipItems.length+'/300)</h3>'+
    '<div class="inventory-grid">'+inventoryItemHTML("🔨","Material de forja",fmt(forgeMaterial()),forgeMaterial()>0?"has":"empty")+'</div>'+
    '<button type="button" class="btn green inventory-items-btn" id="openHeroItemsBtn">🎒 Abrir itens do herói</button>'+
    (equipItems.length
      ?'<div class="inventory-grid">'+
        Object.keys(EQUIP_RARITIES).filter(function(r){
          return equipByRarity[r];
        }).map(function(r){
          return inventoryItemHTML("🎒","Itens",
            equipByRarity[r],"has");
        }).join("")+'</div>'+
        '<div class="inventory-equip-list">'+equipItems.map(function(it){
          return '<div class="inventory-equip r-'+it.rarity+'"><span>'+it.icon+
            '</span><span><b>'+it.name+'</b><small>'+
            "Nv. "+it.level+" · "+EQUIP_SLOTS[it.slot].label+
            " · "+equipmentBonusText(it)+'</small></span></div>';
        }).join("")+'</div>'
      :'<p class="inventory-note">Nenhum item ainda — fabrique com 🔨 ou ganhe em baús e recompensas.</p>');
  $("inventoryBody").innerHTML=html;
  var itemsBtn=$("openHeroItemsBtn");
  if(itemsBtn)itemsBtn.addEventListener("click",function(){closeInventory();showTab("items");});
  var openBtn=$("openCoreChoiceBtn");
  if(openBtn)openBtn.addEventListener("click",function(){
    openCoreChoiceModal();
  });
}
function openInventory(){
  var ov=inventoryOverlayEl();
  renderInventory();
  ov.classList.add("show");
  beep(880,.08,"sine",.05);
}
/* Baú de escolha: tela para escolher o elemento do núcleo. */
function openCoreChoiceModal(){
  ensureCores();
  if(!(META.coreChoiceChests>0)){toast("🎁 Nenhum baú de escolha guardado.");return;}
  var ov=$("coreChoiceOverlay");
  if(!ov){
    ov=document.createElement("div");
    ov.id="coreChoiceOverlay";
    ov.className="overlay inventory-overlay core-choice-overlay";
    ov.innerHTML='<div class="inventory-panel" role="dialog" aria-modal="true" '+
      'aria-label="Escolher o elemento do núcleo">'+
      '<div class="inventory-head"><h2>🎁 Escolha o núcleo</h2>'+
      '<button type="button" class="inventory-close" id="coreChoiceCloseBtn" '+
      'aria-label="Fechar escolha de núcleo">✕</button></div>'+
      '<div class="inventory-scroll" id="coreChoiceBody"></div></div>';
    document.body.appendChild(ov);
    ov.addEventListener("click",function(ev){
      if(ev.target===ov)ov.classList.remove("show");
    });
    ov.querySelector("#coreChoiceCloseBtn").addEventListener("click",
      function(){ov.classList.remove("show");});
  }
  var coreCards={};
  SPECIES.forEach(function(sp,idx){
    if(speciesHasTalents(idx)){
      var el=speciesCoreElement(idx);
      coreCards[el]=coreCards[el]||[];
      coreCards[el].push(sp.names[0]);
    }
  });
  $("coreChoiceBody").innerHTML=
    '<p class="inventory-note">Você tem <b>'+META.coreChoiceChests+
    '</b> baú(s) de escolha. Toque num elemento para receber <b>1 núcleo</b> dele.</p>'+
    '<div class="core-choice-grid">'+CORE_ELEMENTS.map(function(el){
      return '<button type="button" class="core-choice-item" data-core-choice="'+el+'" '+
        'aria-label="Receber 1 '+coreName(el)+'">'+coreIconHTML(el,"core-lg")+
        '<b>'+coreName(el)+'</b><small>você tem '+(META.cores[el]||0)+
        (coreCards[el]?" · "+coreCards[el].join(", "):"")+'</small></button>';
    }).join("")+'</div>';
  ov.querySelectorAll("[data-core-choice]").forEach(function(btn){
    btn.addEventListener("click",function(){
      var el=btn.getAttribute("data-core-choice");
      ensureCores();
      if(!(META.coreChoiceChests>0))return;
      META.coreChoiceChests--;
      grantCore(el,1);
      sfx("coin");
      toast("🔮 +1 "+coreName(el)+"! (você tem "+META.cores[el]+")");
      renderWallet();
      if($("inventoryOverlay")&&$("inventoryOverlay").classList.contains("show"))
        renderInventory();
      SaveManager.persistLocal();
      if(META.coreChoiceChests>0)openCoreChoiceModal();
      else ov.classList.remove("show");
    });
  });
  ov.classList.add("show");
}
(function(){
  var arrow=$("inventoryArrowBtn");
  if(arrow)arrow.addEventListener("click",openInventory);
  var coresBtn=$("walletCoresBtn");
  if(coresBtn)coresBtn.addEventListener("click",openInventory);
})();

/* 2.18: renderMeta desenhava TODAS as telas a cada troca de aba
   e a cada ação (coleção com 45 imagens, passe, trilha, grade
   de itens...) — era o travamento dos menus no PC. Agora só a
   aba visível é desenhada; as outras se desenham ao abrir
   (showTab chama renderMeta). Carteira e selos de resgate
   atualizam sempre, pois aparecem em qualquer tela do menu. */
function renderMeta(){
  ensureProgression(); renderWallet();
  if(window.updateHomeBadges)updateHomeBadges();
  var menu=$("menuScreen");
  if(menu&&menu.classList.contains("hidden"))return; /* batalha */
  function visible(tab){
    var el=$("tab-"+tab);
    return !!el&&!el.classList.contains("hidden");
  }
  if(visible("home"))renderHome();
  else if(visible("campaign"))renderMenu();
  else if(visible("collection"))renderCollection();
  else if(visible("shop")){renderShop();renderChests();}
  else if(visible("event")&&window.renderEvent)renderEvent();
  else if(visible("missions"))renderMissions();
  else if(visible("pass"))renderPass();
  else if(visible("trophies"))renderTrophyRoad();
  else if(visible("items")&&window.renderHeroItems)renderHeroItems();
  else if(visible("career")&&window.renderCareer)renderCareer();
  /* friends se desenha no showTab (Friends.refresh/render) */
}

/* ================= CAMPANHA ================= */
/* Tocar numa fase abre o modal da fase (chefão, recompensas, escolha
   entre os 5 decks e Iniciar batalha) — sem detalhe espremido embaixo. */
var campaignScrollToCurrent=false;
function renderMenu(){
  var route=$("phaseRoute");
  /* 2.27: o scroller da Campanha é a tela (.menu-scroll). */
  var scroller=route.closest?route.closest(".menu-scroll"):null;
  if(!scroller)scroller=route;
  var prevScroll=scroller.scrollTop||0;
  route.innerHTML="";
  /* 2.25: 24 fases em capítulos de 8. 2.27: cartões largos, um
     por linha, com arte do chefão e texto sem quebrar palavra;
     quem rola é a tela inteira da Campanha (CSS), fase atual
     visível ao abrir e redesenho sem roubar a rolagem. */
  var chapters=["🌿 Capítulo 1 · Kanto","🐉 Capítulo 2 · Além da Montanha",
    "👑 Capítulo 3 · Trono Lendário"];
  PHASES.forEach(function(p,idx){
    if(idx%8===0){
      var head=document.createElement("div");
      head.className="phase-chapter-head";
      head.textContent=chapters[idx/8]||("Capítulo "+(idx/8+1));
      route.appendChild(head);
    }
    var locked = idx>unlockedUpTo;
    var btn=document.createElement("button");
    btn.type="button";
    btn.className="phase-btn"+(idx===selectedPhase?" selected":"")+(locked?" locked":"")+
      (idx===unlockedUpTo&&!clearedPhases[idx]?" current":"");
    if(idx===unlockedUpTo)btn.id="phaseCurrentBtn";
    btn.setAttribute("aria-label","Fase "+(idx+1)+" "+p.name+(locked?" — bloqueada. Toque para ver o requisito.":
      ". Toque para ver detalhes, escolher o time e iniciar a batalha."));
    var stars=starsByPhase[idx]||0;
    var starTxt=locked?"🔒":("★★★".slice(0,stars)+"☆☆☆".slice(0,3-stars));
    if(p.bg&&p.bg[0]&&p.bg[1])
      btn.style.background="linear-gradient(135deg,"+p.bg[0]+"cc,"+p.bg[1]+"e6)";
    btn.innerHTML='<span class="phase-node">'+(idx+1)+'</span>'+
      '<span class="phase-main"><span class="pname">'+p.emoji+" "+p.name+'</span>'+
      '<span class="pmeta">'+p.waves+' ondas · 👑×'+campaignBossCount(idx)+
      " "+p.boss+
      (campaignCrystalClaimed[idx]?" · 💎20✓":" · 💎20★★★")+'</span></span>'+
      '<img class="phase-boss-art" src="'+imgSrc(p.bossDex)+'" alt="" loading="lazy">'+
      '<span class="stars">'+starTxt+'</span>';
    btn.addEventListener("click",function(){beep(880,.08,"sine",.05);PhaseModal.openPhase(idx);});
    route.appendChild(btn);
  });
  var toCurrent=campaignScrollToCurrent;
  campaignScrollToCurrent=false;
  var applyScroll=function(){
    if(toCurrent){
      var cur=$("phaseCurrentBtn");
      if(cur&&scroller.scrollHeight>scroller.clientHeight){
        var top=cur.getBoundingClientRect().top-
          scroller.getBoundingClientRect().top+scroller.scrollTop;
        scroller.scrollTop=Math.max(0,top-scroller.clientHeight/3);
      }
    }else if(prevScroll>0){
      scroller.scrollTop=prevScroll;
    }
  };
  if(window.requestAnimationFrame)requestAnimationFrame(applyScroll);
  else applyScroll();
}
/* ================= COLEÇÃO / DECK ================= */
/* Dicas simples de sinergia para montar os decks pensando em
   combinações: categorias, suporte+tipo e Sincronia do Mewtwo. */
function deckSynergyHints(deck){
  var hints=[];
  var catCount={};
  deck.forEach(function(idx){catCount[SPECIES[idx].cat]=(catCount[SPECIES[idx].cat]||0)+1;});
  deck.forEach(function(idx){
    var sp=SPECIES[idx];
    if(!sp.support)return;
    sp.support.forEach(function(b){
      if(b.kind==="mana"){hints.push("✨ "+sp.names[0]+" gera mana p/ invocar/subir cartas");return;}
      if(!b.types){
        hints.push("✨ "+sp.names[0]+" buffa o time todo");
        return;
      }
      var matching=deck.filter(function(other){
        return other!==idx&&b.types.indexOf(SPECIES[other].type)>=0;
      }).length;
      if(matching>0)
        hints.push("✨ "+sp.names[0]+" + "+matching+" carta"+(matching>1?"s":"")+
          " de "+b.types.map(function(t){return TYPES[t].label;}).join("/"));
    });
  });
  var legendary=deck.filter(function(idx){return SPECIES[idx].rarity==="lendario";}).length;
  if(legendary)hints.push("👑 "+legendary+" lendário"+(legendary>1?"s":"")+" no deck");
  if(deck.some(function(idx){return isAlignmentSpecies(idx);}))
    hints.push("🧘 Mewtwo no deck: horizontal +200% de dano, vertical +100% de velocidade, Harmonia só com 5 na linha + 3 na coluna; toque na foto p/ Incremento de Mana");
  if(deck.some(function(idx){return isFurySpecies(idx);}))
    hints.push("🔥 Moltres no deck: toque na foto dele na batalha p/ Sacrifício Ígneo (24s), almas ao fundir/sacrificar e Fúria cercado (+350% de dano, área e crítico p/ os vizinhos)");
  if(deck.some(function(idx){return isGenesectSpecies(idx);}))
    hints.push("🔩 Genesect no deck: sem nível de mana — fundir e tocar na foto dão chaves; toque num Genesect em campo p/ gastar a chave em 1 peça (+8,5% de dano cada; forma nova com 14 e 20 peças)");
  if(deck.some(function(idx){return isBlessSpecies(idx);}))
    hints.push("⏰ Celebi no deck: arraste o Celebi p/ cima de outra carta em campo e ela sobe +1 nível de fusão (mesmo com formas diferentes); o Celebi é consumido e devolve mana");
  if(deck.some(function(idx){return isMimicSpecies(idx);}))
    hints.push("🎭 Mime Jr. no deck: funde com qualquer carta do mesmo nível de fusão e é consumido");
  if(deck.some(function(idx){return isHarlequinSpecies(idx);}))
    hints.push("🃏 Mew no deck: arraste ele p/ cima de outra unidade do mesmo nível p/ usar Transformar, virar cópia dela e juntar cartas de baralho");
  if(deck.some(function(idx){return isMimicSpecies(idx);})&&
     deck.some(function(idx){return isHarlequinSpecies(idx);}))
    hints.push("🎭🃏 Mime Jr. + Mew no mesmo deck: os dois jogam juntos e, no mesmo nível de fusão, um sobre o outro funde pela Mímica");
  if(deck.some(function(idx){return isEngineerSpecies(idx);}))
    hints.push("🧲 Magnemite épico no deck: Magnemites vizinhos em cruz ficam vinculados e cada um a mais aumenta o dano de todos do vínculo");
  if(deck.some(function(idx){return isZapdosSpecies(idx);}))
    hints.push("⚡ Zapdos no deck: funde/sobe cartas ao redor dele para ganhar cargas; carregado acerta 4 alvos adicionais com dano total e +25% de dano");
  if(deck.some(function(idx){return isVampireSpecies(idx);}))
    hints.push("🦇 Zubat épico no deck: ele morde um aliado da mesma fusão ou menor, gera mana e empodera os dois — talentos viram enxame, infecção e Lorde");
  if(deck.some(function(idx){return isSwapSpecies(idx);}))
    hints.push("🔮 Abra no deck: arraste ele p/ cima de outra carta da mesma forma de fusão p/ trocar de lugar (sem custo de mana, recarga 11s) e fechar a Harmonia do Mewtwo");
  if(!hints.length)
    hints.push("✨ Monte suporte + tipos que ele buffa; só o Mewtwo ganha bônus por alinhar");
  var cats=Object.keys(CATEGORIES).filter(function(c){return catCount[c];})
    .map(function(c){return CATEGORIES[c].icon+" "+CATEGORIES[c].label+" ×"+catCount[c];}).join(" · ");
  return {cats:cats,hints:hints};
}
/* Sinergias do deck em caixa expansível: tocar abre a explicação
   COMPLETA (suporte, categorias e Sincronia), sem corte — vale na
   Coleção e no modal da fase/Cooperativo/PvP. */
function deckSynergyHTML(deck){
  var syn=deckSynergyHints(deck);
  var supports=deck.filter(function(idx){return SPECIES[idx].support;})
    .map(function(idx){
      return "<p><b>"+speciesDisplay(idx).name+"</b> — "+supportText(SPECIES[idx])+"</p>";
    }).join("");
  return '<details class="deck-synergy"><summary>✨ Sinergias do deck · '+syn.cats+
    ' <span class="synergy-open">toque p/ ler tudo</span></summary>'+
    '<div class="deck-synergy-body">'+
    syn.hints.map(function(h){return "<p>"+h+"</p>";}).join("")+
    supports+
    (deck.some(function(idx){return isBlessSpecies(idx);})?"<p>"+blessText()+"</p>":"")+
    (deck.some(function(idx){return isAlignmentSpecies(idx);})?"<p>"+alignmentText()+"</p>":"")+
    (deck.some(function(idx){return isFurySpecies(idx);})?"<p>"+furyText()+"</p>":"")+
    (deck.some(function(idx){return isSwapSpecies(idx);})?"<p>"+swapAbilityText()+"</p>":"")+
    (deck.some(function(idx){return isMimicSpecies(idx);})?"<p>"+mimicText()+"</p>":"")+
    (deck.some(function(idx){return isHarlequinSpecies(idx);})?"<p>"+harlequinText()+"</p>":"")+
    (deck.some(function(idx){return isEngineerSpecies(idx);})?"<p>"+engineerText()+"</p>":"")+
    (deck.some(function(idx){return isZapdosSpecies(idx);})?"<p>"+zapdosText()+"</p>":"")+
    (deck.some(function(idx){return isVampireSpecies(idx);})?"<p>"+zubatText()+"</p>":"")+
    "<p>✨ <b>Suporte</b> em campo buffa o time enquanto estiver no tabuleiro; "+
    "o buff cresce com o nível de fusão da unidade (até ×3,1 no nível 7, coroa).</p>"+
    "</div></details>";
}
function levelRowHTML(level,copies,need){
  var pct=level>=COLLECTION_MAX?100:Math.min(100,copies/need*100);
  return '<div class="level-row"><span>Coleção Nv. '+level+'</span><div class="level-track"><div class="level-fill" style="width:'+pct+'%"></div></div><span>'+
    (level>=COLLECTION_MAX?"MÁX":formatNumber(copies)+"/"+formatNumber(need)+" cópias")+'</span></div>';
}
var collectionFilter="all"; /* filtro da grade: all|dano|suporte|controle|tanque|lendario */
/* Ordenação permanente da coleção (pedido de Jefferson, 28/12/2026):
   liberadas todas pra cima, agrupadas por raridade (comum, rara,
   épica, lendária); bloqueadas no final, também agrupadas por
   raridade na mesma ordem. Dentro do grupo: arena, depois índice
   do elenco (ordem estável). Só exibição — save/decks intactos. */
var RARITY_ORDER={comum:0,raro:1,epico:2,lendario:3};
function rarityRank(r){return RARITY_ORDER[r]==null?99:RARITY_ORDER[r];}
function sortedCollectionIdxs(){
  return SPECIES.map(function(sp,idx){return idx;})
    .filter(function(idx){return !SPECIES[idx].removed;})
    .sort(function(a,b){
      var ua=META.cards[a].unlocked?0:1, ub=META.cards[b].unlocked?0:1;
      if(ua!==ub)return ua-ub;
      var ra=rarityRank(SPECIES[a].rarity), rb=rarityRank(SPECIES[b].rarity);
      if(ra!==rb)return ra-rb;
      var aa=speciesArena(a), ab=speciesArena(b);
      if(aa!==ab)return aa-ab;
      return a-b;
    });
}
var collectionSubTab="units"; /* units | heroes (dentro de Cartas) */
function renderCollection(){
  var bar=$("deckBar");
  var hero=heroById(deckHeroId()), heroSt=META.heroes[hero.id];
  var heroDisp=heroDisplay(hero);
  var equip=heroEquipmentBonuses(hero.id);
  var heroCd=hero.cd*(1-(equip.cd||0))*
    deckHeroCdMul(META.deck,META.cards.reduce(function(o,c,i){o[i]=c.level;return o;},{}));
  var slots="";
  for(var i=0;i<5;i++){
    if(i<META.deck.length){
      var idx=META.deck[i];
      var dd=speciesDisplay(idx), st=META.cards[idx];
      var need=copiesToNext(st.level,idx);
      var pct=st.level>=COLLECTION_MAX?100:Math.min(100,st.copies/need*100);
      var canUp=st.level<COLLECTION_MAX&&st.copies>=need&&
        META.coins>=cardUpgradeCost(idx,st.level);
      slots+='<button class="deck-slot r-'+SPECIES[idx].rarity+(dd.form?' form-active':'')+'"'+
        (dd.form?' style="border-color:'+dd.form.fx.aura+';box-shadow:0 0 14px '+dd.form.fx.aura+'"':'')+
        ' data-deck-open="'+idx+'" aria-label="Detalhes de '+dd.name+'">'+
        '<span class="slot-element" title="'+speciesElement(idx).name+'">'+speciesElement(idx).icon+'</span>'+
        (canUp?'<span class="slot-up">⬆</span>':"")+
        '<img src="'+imgSrc(dd.dex,dd.chibiKey)+'" alt="">'+talentStonesHTML(st,idx,"slot-stones")+
        '<span class="slot-level">Nv.'+st.level+'</span>'+
        '<span class="slot-copies"><i style="width:'+pct+'%"></i><b>'+
        (st.level>=COLLECTION_MAX?"MÁX":formatNumber(st.copies)+"/"+formatNumber(need))+
        '</b></span></button>';
    }else{
      slots+='<div class="deck-slot empty"><img src="'+imgSrc(25)+'" alt="">'+
        '<span class="slot-level">vazio</span><span class="slot-copies"><b>—</b></span></div>';
    }
  }
  var itemCircles=Object.keys(EQUIP_SLOTS).map(function(slot){
    var it=equippedItem(hero.id,slot);
    return '<button type="button" class="deck-item r-'+(it?it.rarity:"comum")+
      (it?"":" empty")+'" data-deck-items="1" aria-label="Itens do Deck '+
      (META.activeDeck+1)+' — '+EQUIP_SLOTS[slot].label+
      (it?": "+it.name+" Nv. "+it.level:": vazio")+'">'+
      '<span>'+(it?it.icon:"+")+'</span>'+
      (it?'<b>Nv.'+it.level+'</b>':"")+'</button>';
  }).join("");
  var tabs="";
  for(var t=0;t<5;t++){
    tabs+='<button type="button" class="deck-tab'+(t===META.activeDeck?" on":"")+
      (META.decks[t].length>=5?"":" incomplete")+'" data-deck-tab="'+t+
      '" aria-label="Usar o Deck '+(t+1)+' (herói '+heroById(deckHeroId(t)).name+')">'+(t+1)+
      (META.decks[t].length>=5?"":" ⚠️")+'</button>';
  }
  var bless=weeklyBlessing();
  var blessCount=blessingDeckCount(META.deck);
  var foundUnits=SPECIES.filter(function(sp,idx){
    return !sp.removed&&META.cards[idx].unlocked;}).length;
  var totalUnits=SPECIES.filter(function(sp){return !sp.removed;}).length;
  var foundHeroes=HEROES.filter(function(h){return META.heroes[h.id].unlocked;}).length;
  var foundText=collectionSubTab==="heroes"
    ?"Coleção de Heróis · Encontrou: "+foundHeroes+"/"+HEROES.length
    :"Encontrou: "+foundUnits+"/"+totalUnits;
  var filters=[["all","◇ Tudo"]].concat(ELEMENTS.map(function(f){
      return ["element:"+f.id,f.icon+" "+f.name.split(" ").pop()];}))
    .concat([["lendario","👑"]]);
  bar.innerHTML=
    '<div class="deck-hero-panel r-'+hero.rarity+'">'+
      '<button type="button" class="deck-hero-back" data-deck-hero="1" '+
        'aria-label="Herói do Deck '+(META.activeDeck+1)+': '+heroDisp.name+
        ' nível '+heroSt.level+'. Toque para abrir o herói.">'+
        '<img src="'+imgSrc(heroDisp.dex,heroDisp.chibiKey)+'" alt="">'+
        '<span class="deck-hero-level">Nv.'+heroSt.level+'</span>'+
        '<span class="deck-hero-name">⭐ '+heroDisp.name+'</span></button>'+
      '<div class="deck-items">'+itemCircles+'</div>'+
      '<div class="deck-bar-slots">'+slots+'</div>'+
      '<div class="deck-panel-foot"><span class="deck-hero-cd">🦅 Recarga: '+
        (Math.round(heroCd*10)/10).toString().replace(".",",")+'s</span>'+
        '<div class="deck-tabs" role="tablist" aria-label="Decks de 1 a 5">'+tabs+'</div></div>'+
    '</div>'+
    '<div class="blessing-row">'+
      '<div class="blessing-strip" aria-label="Bônus semanal de elemento">'+
        '<span class="blessing-elements">'+bless.elements.map(function(f){
          return '<i style="background:'+f.color+'" title="'+f.name+'">'+f.icon+'</i>';
        }).join("")+'</span>'+
        '<span class="blessing-text"><b>'+bless.elements.map(function(f){
            return f.name;}).join(" + ")+'</b><br>'+blessingText(META.deck)+
          ' <small>· '+blessCount+' no deck · ⏳ '+blessingTimeLeftText()+'</small></span>'+
      '</div>'+
      '<button type="button" class="account-crit-seal" data-account-crit="1" '+
        'aria-label="Crítico da conta: '+accountCrit()+' por cento. Toque para entender.">'+
        '<span>⚔️</span><b>'+formatNumber(accountCrit())+'%</b></button>'+
    '</div>'+
    '<div class="collection-found"><span>'+foundText+'</span>'+
      '<span class="collection-found-note">🔮 '+coresTotal()+' núcleos</span></div>'+
    (collectionSubTab==="units"
      /* Filtros de elemento em faixa com rolagem lateral (2.22):
         são 18 elementos + Tudo + 👑 — não cabem na largura.
         Setinhas nas pontas (PC sem gesto lateral) + deslize no
         celular + rodinha do mouse traduzida para horizontal. */
      ?'<div class="collection-filters-wrap">'+
        '<button type="button" class="collection-filters-arrow" data-filters-scroll="-1" '+
          'aria-label="Ver elementos anteriores">‹</button>'+
        '<div class="collection-filters" role="tablist" aria-label="Filtrar por elemento (deslize para o lado)">'+
        filters.map(function(f){
          return '<button type="button" class="collection-filter'+
            (collectionFilter===f[0]?" on":"")+'" data-collection-filter="'+f[0]+'">'+f[1]+'</button>';
        }).join("")+'</div>'+
        '<button type="button" class="collection-filters-arrow" data-filters-scroll="1" '+
          'aria-label="Ver mais elementos">›</button>'+
      '</div>'
      :"")+
    deckSynergyHTML(META.deck);
  bar.querySelectorAll("[data-deck-tab]").forEach(function(b){
    b.addEventListener("click",function(){
      setActiveDeck(+b.getAttribute("data-deck-tab"));
      beep(880,.08,"sine",.05);
      renderMeta(); SaveManager.persistLocal();
    });
  });
  bar.querySelectorAll("[data-collection-filter]").forEach(function(b){
    b.addEventListener("click",function(){
      collectionFilter=b.getAttribute("data-collection-filter");
      beep(880,.08,"sine",.05);
      renderCollection();
    });
  });
  /* Rolagem lateral dos filtros: setinhas, rodinha do mouse e
     filtro ativo sempre visível após redesenhar. */
  var filterStrip=bar.querySelector(".collection-filters");
  if(filterStrip){
    bar.querySelectorAll("[data-filters-scroll]").forEach(function(b){
      b.addEventListener("click",function(){
        filterStrip.scrollBy({left:+b.getAttribute("data-filters-scroll")*
          Math.max(160,filterStrip.clientWidth*0.7),behavior:"smooth"});
      });
    });
    filterStrip.addEventListener("wheel",function(ev){
      if(Math.abs(ev.deltaY)>Math.abs(ev.deltaX)){
        ev.preventDefault();
        filterStrip.scrollLeft+=ev.deltaY;
      }
    },{passive:false});
    var activeFilter=filterStrip.querySelector(".collection-filter.on");
    if(activeFilter){
      filterStrip.scrollLeft=Math.max(0,
        activeFilter.offsetLeft-(filterStrip.clientWidth-activeFilter.offsetWidth)/2);
    }
  }
  bar.querySelectorAll("[data-deck-open]").forEach(function(b){
    b.addEventListener("click",function(){CardDetail.openSpecies(+b.getAttribute("data-deck-open"));});
  });
  var heroBtn=bar.querySelector("[data-deck-hero]");
  if(heroBtn)heroBtn.addEventListener("click",function(){CardDetail.openHero(hero.id);});
  bar.querySelectorAll("[data-deck-items]").forEach(function(b){
    b.addEventListener("click",function(){showTab("items");});
  });
  var critBtn=bar.querySelector("[data-account-crit]");
  if(critBtn)critBtn.addEventListener("click",function(){
    toast("⚔️ Crítico da conta "+formatNumber(accountCrit())+
      "%: dano do acerto crítico. Sobe ao subir o nível das cartas e heróis da coleção.");
  });
  var grid=$("cardsGrid"), heroesGrid=$("heroesGrid");
  if(collectionSubTab==="heroes"){
    grid.classList.add("hidden"); heroesGrid.classList.remove("hidden");
    renderHeroes(); return;
  }
  heroesGrid.classList.add("hidden"); grid.classList.remove("hidden");
  grid.innerHTML="";
  var frag=document.createDocumentFragment();
  sortedCollectionIdxs().forEach(function(idx){
    var sp=SPECIES[idx];
    if(collectionFilter==="lendario"&&sp.rarity!=="lendario")return;
    if(collectionFilter.indexOf("element:")===0&&
       speciesElement(idx).id!==collectionFilter.slice(8))return;
    if(collectionFilter!=="all"&&collectionFilter!=="lendario"&&
       collectionFilter.indexOf("element:")!==0&&sp.cat!==collectionFilter)return;
    var st=META.cards[idx], inDeck=META.deck.indexOf(idx)>=0, disp=speciesDisplay(idx);
    var arenaLocked=!st.unlocked&&!cardArenaUnlocked(idx);
    var inDecks=decksContaining(idx);
    var need=copiesToNext(st.level,idx), cost=cardUpgradeCost(idx,st.level);
    var canUp=st.unlocked&&st.level<COLLECTION_MAX&&st.copies>=need&&META.coins>=cost;
    var pct=st.level>=COLLECTION_MAX?100:Math.min(100,st.copies/need*100);
    var card=document.createElement("button");
    card.type="button";
    card.className="card-tile r-"+sp.rarity+(st.unlocked?"":" locked")+(inDeck?" in-deck":"")+(disp.form?" form-active":"");
    if(disp.form)card.style.boxShadow="0 0 16px "+disp.form.fx.aura+", inset 0 0 0 2px "+disp.form.fx.aura;
    card.setAttribute("aria-label",disp.name+", "+speciesElement(idx).name+
      (st.unlocked?", coleção nível "+st.level:
      arenaLocked?" — libera na Arena "+speciesArena(idx):" — bloqueado")+". Toque para detalhes.");
    card.innerHTML=
      (inDecks.length?'<span class="tile-badge deck-badge">✓ DECK '+inDecks.join("·")+'</span>':"")+
      (canUp?'<span class="tile-badge up-badge">⬆</span>':"")+
      (!st.unlocked?'<span class="tile-badge lock-badge">🔒</span>':"")+
      '<span class="tile-rarity">'+speciesElement(idx).icon+" "+categoryText(sp)+'</span>'+
      '<span class="tile-art"><img loading="lazy" decoding="async" src="'+imgSrc(disp.dex,disp.chibiKey)+'" alt=""></span>'+
      talentStonesHTML(st,idx,"tile-stones")+
      '<span class="tile-name">'+disp.name+'</span>'+
      (st.unlocked
        ?'<span class="tile-level">Nv. '+st.level+'</span>'+
         '<span class="level-track"><span class="level-fill" style="width:'+pct+'%"></span></span>'+
         '<span class="tile-copies">'+(st.level>=COLLECTION_MAX?"MÁX ⭐":formatNumber(st.copies)+"/"+formatNumber(need))+'</span>'
        :sp.eventOnly?'<span class="tile-level">🎪 Só em evento</span>'
        :arenaLocked?'<span class="tile-level">🔒 Arena '+speciesArena(idx)+'</span>'
        :'<span class="tile-level">Baús/loja</span>');
    card.addEventListener("click",function(){CardDetail.openSpecies(idx);});
    frag.appendChild(card);
  });
  grid.appendChild(frag);
}
/* Adiciona/remove do deck ATIVO (1–5); os outros decks não mudam. */
function toggleDeck(idx){
  if(!META.cards[idx].unlocked){
    toast(SPECIES[idx].eventOnly
      ?"🎪 "+SPECIES[idx].names[0]+" é carta de evento — ganhe na aba Evento!"
      :cardArenaUnlocked(idx)
      ?"Capture "+SPECIES[idx].names[0]+" em baús/loja primeiro!"
      :"🔒 "+SPECIES[idx].names[0]+" · Arena "+speciesArena(idx));
    return;
  }
  var pos=META.deck.indexOf(idx), n=META.activeDeck+1;
  if(pos>=0){META.deck.splice(pos,1);toast(speciesDisplay(idx).name+" saiu do Deck "+n+".");}
  else{
    if(META.deck.length>=5){toast("Deck "+n+" cheio! Remova um antes.");return;}
    META.deck.push(idx);toast(speciesDisplay(idx).name+" entrou no Deck "+n+"! 🎴");sfx("coin");
  }
  renderMeta(); SaveManager.persistLocal();
}
function upgradeCard(idx){
  var st=META.cards[idx], need=copiesToNext(st.level,idx), cost=cardUpgradeCost(idx,st.level);
  if(!st.unlocked||st.level>=COLLECTION_MAX||st.copies<need||META.coins<cost)return false;
  st.copies-=need; META.coins-=cost; st.level++;
  if(window.trackCareer)trackCareer("coinsSpent",cost);
  toast("⬆ "+speciesDisplay(idx).name+" · coleção Nv. "+st.level);
  sfx("merge"); trackMission("cardUpgrade",1); renderMeta();
  /* 2.50: grava NA HORA (antes só o autosave de 3s salvava e
     fechar/sincronizar nesse meio-tempo revertia nível, cópias
     e ouro). */
  if(window.SaveManager)SaveManager.persistLocal();
  return true;
}
function upgradeHero(heroId){
  var hero=heroById(heroId), st=META.heroes[heroId];
  var need=heroCopiesToNext(st.level,hero), cost=heroUpgradeCost(hero,st.level);
  if(!st.unlocked||st.level>=COLLECTION_MAX||st.copies<need||META.coins<cost)return false;
  st.copies-=need; META.coins-=cost; st.level++;
  if(window.trackCareer)trackCareer("coinsSpent",cost);
  toast("⬆ Herói "+heroDisplay(hero).name+" agora é nível "+st.level+"!");
  sfx("merge"); trackMission("cardUpgrade",1); renderMeta();
  if(window.SaveManager)SaveManager.persistLocal();
  return true;
}

/* ================= HERÓIS ================= */
function renderHeroes(){
  var grid=$("heroesGrid"); grid.innerHTML="";
  var frag=document.createDocumentFragment();
  /* Mesma ordenação da coleção: liberados pra cima por raridade,
     bloqueados no final por raridade; dentro do grupo, ordem do elenco. */
  HEROES.map(function(h,i){return {h:h,i:i};})
    .sort(function(a,b){
      var ua=META.heroes[a.h.id].unlocked?0:1, ub=META.heroes[b.h.id].unlocked?0:1;
      if(ua!==ub)return ua-ub;
      var ra=rarityRank(a.h.rarity), rb=rarityRank(b.h.rarity);
      if(ra!==rb)return ra-rb;
      return a.i-b.i;
    })
    .forEach(function(entry){
    var h=entry.h;
    var st=META.heroes[h.id], active=deckHeroId()===h.id, disp=heroDisplay(h);
    var heroDecks=META.deckHeroes.map(function(id,di){return id===h.id?di+1:null;})
      .filter(function(x){return x;});
    var need=heroCopiesToNext(st.level,h), cost=heroUpgradeCost(h,st.level);
    var canUp=st.unlocked&&st.level<COLLECTION_MAX&&st.copies>=need&&META.coins>=cost;
    var pct=st.level>=COLLECTION_MAX?100:Math.min(100,st.copies/need*100);
    var card=document.createElement("button");
    card.type="button";
    card.className="card-tile hero-tile r-"+h.rarity+(st.unlocked?"":" locked")+(active?" in-deck":"");
    card.setAttribute("aria-label",heroRarityText(h)+" "+disp.name+(st.unlocked?", nível "+st.level:" — bloqueado. Onde conseguir: "+heroObtainText(h))+". Toque para detalhes.");
    card.innerHTML=
      (heroDecks.length?'<span class="tile-badge deck-badge">⭐ DECK '+heroDecks.join("·")+'</span>':"")+
      (canUp?'<span class="tile-badge up-badge">⬆</span>':"")+
      (!st.unlocked?'<span class="tile-badge lock-badge">🔒</span>':"")+
      '<span class="tile-rarity">'+heroElement(h).icon+" "+heroRarityText(h)+'</span>'+
      '<span class="tile-art"><img loading="lazy" decoding="async" src="'+imgSrc(disp.dex,disp.chibiKey)+'" alt=""></span>'+
      /* Herói não tem árvore de talentos: sem símbolo de talento no tile. */
      '<span class="tile-name">'+heroRarity(h).icon+" "+disp.name+'</span>'+
      '<span class="tile-ability">'+disp.ability+'</span>'+
      '<span class="tile-target">⭐ habilidade principal · recarga '+h.cd+'s</span>'+
      (st.unlocked
        ?'<span class="tile-level">Coleção Nv. '+st.level+" · "+heroSkillProgressText(h,st)+'</span>'+
         '<span class="level-track"><span class="level-fill" style="width:'+pct+'%"></span></span>'+
         '<span class="tile-copies">'+(st.level>=COLLECTION_MAX?"MÁX ⭐":formatNumber(st.copies)+"/"+formatNumber(need)+" cópias")+'</span>'
        :(h.rarity==="lendario"
          ?'<span class="tile-level">🧩 '+ensureHeroPieces(h)+'/100 peças</span>'+
           '<span class="level-track"><span class="level-fill" style="width:'+
           ensureHeroPieces(h)+'%"></span></span>'+
           '<span class="tile-copies">Passe +15/mês · Arena 10 +20 · Baú Mestre +5</span>'
          :'<span class="tile-level">🔒 '+heroObtainShort(h)+'</span>'));
    card.addEventListener("click",function(){CardDetail.openHero(h.id);});
    frag.appendChild(card);
  });
  grid.appendChild(frag);
}
