/* Detalhe da carta/herói:
   imagem grande com nome e raridade (lendário destacado), nível de
   coleção e barra de cópias, botão Atualizar com custo e abas
   Carta · Atributos · Talentos · Info.
   - Atributos em caixas, com valor atual + ganho do próximo nível.
   - Info (sobre a unidade): como ataca, prioridade de alvo,
     habilidade completa, suporte, alinhamento e prévia no tabuleiro.
   - Talentos: árvore com nós ligados (tronco + caminhos exclusivos);
     tocar num nó mostra a descrição COMPLETA e o botão de liberar.
     Só lendários e quem tem forma exclusiva têm árvore; os demais
     mostram isso de forma limpa.
   - Nenhuma descrição corta: o corpo da aba rola por dentro e os
     textos longos ficam em caixas expansíveis (details). */

function fmt1(n){return (Math.round(n*10)/10).toString().replace(".",",");}
function speciesDisplayStats(idx,level){
  var sp=SPECIES[idx], tb=talentBonuses(idx);
  return {
    dmg: sp.dmg*levelMul(level)*tb.dmgMul*(sp.shortRange?1:FREE_RANGE_DMG_MUL),
    rate: sp.rate*tb.rateMul,
    targeting: targetingText(sp),
    abilityMul: tb.abilityMul, mastery: tb.mastery, critChance: tb.critChance
  };
}
function heroDisplayStats(hero,level){
  var tb=heroTalentBonuses(hero.id);
  var equip=heroEquipmentBonuses(hero.id);
  return {
    /* Herói não tem ataque constante: o "dano" é o da habilidade,
       já multiplicado pela raridade do herói. */
    dmg: hero.abilityBase*heroPowerMul(hero)*levelMul(level)*tb.abilityMul*
      (1+(equip.abilityDmg||0)),
    power: heroPowerScore(hero),
    rate: 0,
    targeting: "⭐ Só habilidade",
    cd: hero.cd*tb.cdMul*(1-(equip.cd||0)),
    abilityMul: tb.abilityMul,
    critChance: (tb.critChance||0)+(equip.crit||0),
    equip: equip
  };
}
function abilityDetailText(idx){
  var sp=SPECIES[idx], st=speciesDisplayStats(idx,META.cards[idx].level);
  var form=speciesForm(idx);
  if(form)return form.desc+" (habilidade da forma "+form.name+")";
  var m=st.abilityMul, base=st.dmg;
  switch(sp.type){
    case "fire": return "Queimadura de "+fmt1(base*0.22*m*(st.mastery?1.6:1))+" de dano/s por "+(st.mastery?"3,5":"2,5")+"s.";
    case "water": return "Desacelera o alvo em "+(st.mastery?"50":"35")+"% por "+(st.mastery?"2,4":"1,6")+"s.";
    case "plant": return "Veneno de "+fmt1(base*0.18*m)+" de dano/s por 3,5s e "+(st.mastery?"25":"12")+"% de chance de prender com cipós.";
    case "electric": return "O raio salta para até "+(st.mastery?"4":"3")+" alvos vizinhos (forma final) com "+(st.mastery?"70":"55")+"% do dano"+(m>1?", reforçado pelos talentos":"")+".";
    case "ice": return "Desacelera 55% por 1,8s e "+(st.mastery?"25":"14")+"% de chance de congelar de vez.";
    case "rock": return "Dano em área: vizinhos do alvo recebem "+(st.mastery?"80":"60")+"% do dano"+(st.mastery?" numa área maior":"")+".";
    case "fighting": return (st.mastery?"40":"25")+"% de chance de crítico com 2,5× de dano.";
    case "poison": return "Veneno acumulável de "+fmt1(base*0.16*m)+" de dano/s e "+(st.mastery?"25":"10")+"% de chance de roubar +1 de mana.";
    case "steel": return "Cada acerto enfraquece a defesa: alvo recebe +"+(st.mastery?"12":"8")+"% de dano por acúmulo (até "+(st.mastery?"8":"5")+").";
    case "ghost": return "Maldição: dano contínuo de até "+(st.mastery?"1,6":"1,0")+"% da vida máxima do alvo por segundo, e desacelera.";
    case "psychic": return (st.mastery?"30":"18")+"% de chance de atordoar por 1s e empurrar o inimigo para trás.";
    case "dragon": return "Dano em área (60% nos vizinhos) e "+(st.mastery?"30":"15")+"% de chance de crítico com 2× de dano.";
    case "normal": return (st.mastery?"35":"20")+"% de chance de crítico com dano quase dobrado.";
    case "flying": return "Cada acerto empurra o inimigo "+(st.mastery?"bem ":"")+"para trás.";
    case "ground": return "Tremor em área: vizinhos do alvo recebem "+(st.mastery?"80":"60")+"% do dano.";
    case "bug": return "Veneno acumulável de "+fmt1(base*0.15*m)+" de dano/s e "+(st.mastery?"22":"12")+"% de chance de fazer dormir.";
    case "fairy": return (st.mastery?"32":"20")+"% de chance de encantar e atordoar o alvo.";
    default: return sp.desc;
  }
}
function expandBoxHTML(title,body,open){
  return '<details class="expand-box"'+(open?" open":"")+'>'+
    '<summary>'+title+'</summary><div class="expand-body">'+body+'</div></details>';
}

var CardDetail={
  kind:"species", idx:0, heroId:"pikachu", tab:"card",
  resetArmed:false, selectedTalentId:null,
  openSpecies:function(idx){this.kind="species";this.idx=idx;this.tab="card";this.resetArmed=false;this.selectedTalentId=null;this.show();},
  openHero:function(id){this.kind="hero";this.heroId=id;this.tab="card";this.resetArmed=false;this.selectedTalentId=null;this.show();},
  show:function(){$("cardDetailOverlay").classList.add("show");this.render();},
  close:function(){$("cardDetailOverlay").classList.remove("show");},
  step:function(dir){
    if(this.kind==="species"){
      this.idx=(this.idx+dir+SPECIES.length)%SPECIES.length;
    }else{
      var i=HEROES.findIndex(function(h){return h.id===CardDetail.heroId;});
      this.heroId=HEROES[(i+dir+HEROES.length)%HEROES.length].id;
    }
    this.resetArmed=false;
    this.selectedTalentId=null;
    this.render();
  },
  data:function(){
    if(this.kind==="species"){
      var sp=SPECIES[this.idx], st=META.cards[this.idx];
      var stats=speciesDisplayStats(this.idx,st.level);
      var next=st.level<10?speciesDisplayStats(this.idx,st.level+1):null;
      var disp=speciesDisplay(this.idx);
      var defs=talentDefsFor(sp,this.idx);
      return {
        raw:sp, name:disp.name, baseName:sp.names[0], rarity:sp.rarity,
        rarityLabel:RARITY_LABEL[sp.rarity],
        type:disp.type, types:disp.types, img:imgSrc(disp.dex), form:disp.form,
        paths:formPathsForSpecies(this.idx),
        state:st, stats:stats, next:next, ability:disp.ability,
        abilityDesc:disp.abilityDesc, abilityNumbers:abilityDetailText(this.idx),
        evo:sp.names.join(" → ")+(disp.form?" → 🌟 "+disp.form.name:""),
        category:categoryText(sp), categoryDesc:categoryOf(sp).desc,
        support:supportText(sp),
        targetingDesc:targetingOf(sp).desc,
        shortRange:sp.shortRange||0,
        defs:defs, hasTalents:defs.length>0,
        need:copiesToNext(st.level), cost:cardUpgradeCost(this.idx,st.level),
        inDeck:META.deck.indexOf(this.idx)>=0, inDecks:decksContaining(this.idx)
      };
    }
    var hero=heroById(this.heroId), hst=META.heroes[hero.id];
    var hstats=heroDisplayStats(hero,hst.level);
    var hnext=hst.level<10?heroDisplayStats(hero,hst.level+1):null;
    var hdisp=heroDisplay(hero);
    var hdefs=heroTalentDefs(hero);
    return {
      raw:hero, name:hdisp.name, baseName:hero.name, rarity:hero.rarity, rarityLabel:"Herói "+heroRarity(hero).label.toLowerCase(),
      type:hdisp.type, types:hdisp.types, img:imgSrc(hdisp.dex), form:hdisp.form,
      paths:formPathsForHero(hero),
      state:hst, stats:hstats, next:hnext,
      ability:hdisp.ability, abilityDesc:hdisp.abilityDesc,
      abilityNumbers:"Dano base da habilidade ≈ "+fmt1(hstats.dmg)+" (raridade "+heroRarity(hero).label.toLowerCase()+" ×"+fmt1(heroPowerMul(hero)).replace(".",",")+", escala com nível, fase/onda, talentos e equipamentos) · poder "+hstats.power+" · recarga de "+fmt1(hstats.cd)+"s"+(hstats.critChance>0?" · crítico da habilidade "+Math.round(hstats.critChance*100)+"% (dano ×1,8)":"")+". O herói não ataca entre ativações.",
      evo:heroRarityText(hero)+" · guarda o cristal (baixo-direita), sem ataque constante"+(hdisp.form?" · 🌟 "+hdisp.form.name:""),
      category:categoryText(hero), categoryDesc:categoryOf(hero).desc,
      support:supportText(hero),
      targetingDesc:targetingOf(hero).desc,
      shortRange:hero.shortRange||0,
      defs:hdefs, hasTalents:hdefs.length>0,
      need:heroCopiesToNext(hst.level,hero), cost:heroUpgradeCost(hero,hst.level),
      inDeck:META.heroId===hero.id, hero:hero
    };
  },
  canUpgrade:function(d){
    return d.state.unlocked&&d.state.level<10&&d.state.copies>=d.need&&META.coins>=d.cost;
  },
  rangeText:function(d){
    if(this.kind==="hero")
      return heroRarityText(d.hero)+": não ataca constantemente. Só age ao ativar a habilidade única no botão circular da batalha, com recarga — guarde para a horda ou o chefão. Quanto maior a raridade, mais forte a habilidade.";
    return d.shortRange
      ?"👻 Curto alcance ("+d.shortRange+"): só ataca monstros próximos a ela no tabuleiro — em troca, bate muito mais forte."
      :"🌐 Alcance livre: ataca monstros em qualquer ponto do caminho, seguindo a prioridade de alvo dela.";
  },
  statTilesHTML:function(d){
    if(this.kind==="hero"){
      var gainH=function(cur,nxt){
        return nxt&&nxt>cur?' <span class="stat-gain">+'+fmt1(nxt-cur)+'</span>':"";
      };
      return '<div class="detail-stats">'+
        '<div class="detail-stat"><span class="ds-icon">⭐</span><span class="ds-label">Dano da habilidade</span>'+
          '<b>'+fmt1(d.stats.dmg)+gainH(d.stats.dmg,d.next&&d.next.dmg)+'</b></div>'+
        '<div class="detail-stat"><span class="ds-icon">⏱️</span><span class="ds-label">Recarga</span>'+
          '<b>'+fmt1(d.stats.cd)+'s</b></div>'+
        '<div class="detail-stat"><span class="ds-icon">🎯</span><span class="ds-label">Crítico (equip.)</span>'+
          '<b>'+Math.round((d.stats.critChance||0)*100)+'%</b></div>'+
        '<div class="detail-stat"><span class="ds-icon">🎒</span><span class="ds-label">Equipamentos</span>'+
          '<b class="ds-ability">'+(d.stats.equip.items.length?d.stats.equip.items.map(function(it){return it.icon;}).join(" "):"nenhum")+'</b></div>'+
      '</div>';
    }
    var gain=function(cur,nxt,fmt){
      if(!nxt)return "";
      var diff=nxt-cur;
      if(Math.abs(diff)<0.05)return "";
      return ' <span class="stat-gain">+'+fmt(diff)+'</span>';
    };
    var interval=1/d.stats.rate, nextInterval=d.next?1/d.next.rate:null;
    return '<div class="detail-stats">'+
      '<div class="detail-stat"><span class="ds-icon">⚔️</span><span class="ds-label">Dano</span>'+
        '<b>'+fmt1(d.stats.dmg)+gain(d.stats.dmg,d.next&&d.next.dmg,fmt1)+'</b></div>'+
      '<div class="detail-stat"><span class="ds-icon">⏱️</span><span class="ds-label">Intervalo</span>'+
        '<b>'+fmt1(interval)+'s'+(nextInterval&&nextInterval<interval?' <span class="stat-gain">−'+fmt1(interval-nextInterval)+'s</span>':"")+'</b></div>'+
      '<div class="detail-stat"><span class="ds-icon">💨</span><span class="ds-label">Ataques/s</span>'+
        '<b>'+fmt1(d.stats.rate)+gain(d.stats.rate,d.next&&d.next.rate,fmt1)+'</b></div>'+
      '<div class="detail-stat"><span class="ds-icon">🎯</span><span class="ds-label">Mira</span>'+
        '<b class="ds-ability">'+d.stats.targeting+'</b></div>'+
    '</div>';
  },
  actionsHTML:function(d){
    var mainBtn, upBtn;
    if(!d.state.unlocked){
      mainBtn=this.kind==="hero"
        ?(d.hero.rarity==="raro"
          ?'<button class="btn green detail-action" id="detailMainBtn" '+(META.gems<d.hero.price?"disabled":"")+'>Desbloquear · 💎 '+d.hero.price+'</button>'
          :'<button class="btn green detail-action" id="detailMainBtn">🧰 Ver onde conseguir</button>')
        :!cardArenaUnlocked(this.idx)
          ?'<button class="btn green detail-action" id="detailMainBtn" disabled>🔒 Libera na Arena '+
             speciesArena(this.idx)+' — vença no PvP</button>'
          :'<button class="btn green detail-action" id="detailMainBtn">🧰 Capturar em baús/loja</button>';
      upBtn='<button class="btn detail-action" disabled>Atualizar<br><span>🔒 bloqueado</span></button>';
    }else{
      mainBtn=this.kind==="species"
        ?'<button class="btn '+(d.inDeck?"secondary":"green")+' detail-action" id="detailMainBtn">'+
           (d.inDeck?"✓ No Deck "+(META.activeDeck+1)+" — remover"
                    :"➕ Usar no Deck "+(META.activeDeck+1))+
           (d.inDecks&&d.inDecks.length?'<br><span>nos decks '+d.inDecks.join(", ")+'</span>':"")+'</button>'
        :'<button class="btn '+(d.inDeck?"secondary":"green")+' detail-action" id="detailMainBtn" '+(d.inDeck?"disabled":"")+'>'+
           (d.inDeck?"✓ Herói ativo":"⭐ Usar este herói")+'</button>';
      var missing=[];
      if(d.state.level<10){
        if(d.state.copies<d.need)missing.push("faltam "+(d.need-d.state.copies)+" cópias");
        if(META.coins<d.cost)missing.push("faltam 🪙 "+(d.cost-META.coins));
      }
      upBtn='<button class="btn detail-action" id="detailUpgradeBtn" '+(this.canUpgrade(d)?"":"disabled")+'>'+
        (d.state.level>=10?"⭐ Nível máximo":
          "⬆ Atualizar p/ Nv. "+(d.state.level+1)+"<br><span>🪙 "+d.cost+" · "+d.need+" cópias"+
          (missing.length?" · "+missing.join(" · "):"")+"</span>")+'</button>';
    }
    return '<div class="detail-actions">'+mainBtn+upBtn+'</div>';
  },
  abilityBoxHTML:function(d){
    var body='<p><b>'+d.ability+'</b> — '+d.abilityDesc+'</p>'+
      '<p>'+d.abilityNumbers+'</p>'+
      '<p>'+this.rangeText(d)+'</p>';
    if(d.support)body+='<p>'+d.support+'</p>';
    if(this.kind==="species"&&isSwapSpecies(this.idx))body+='<p>'+swapAbilityText()+'</p>';
    return expandBoxHTML("✨ Habilidade completa · "+d.ability,body,true);
  },
  cardTabHTML:function(d){
    var st=d.state;
    var pct=st.level>=10?100:Math.min(100,st.copies/d.need*100);
    return '<div class="detail-hero r-'+d.rarity+(st.unlocked?"":" locked")+'">'+
        '<button class="detail-arrow left" id="detailPrev" aria-label="Carta anterior">‹</button>'+
        '<button class="detail-arrow right" id="detailNext" aria-label="Próxima carta">›</button>'+
        '<h2>'+d.name+'</h2>'+
        '<p class="detail-rarity">'+(d.rarity==="lendario"?"👑 ":"")+
          (this.kind==="hero"?d.rarityLabel:"Carta "+d.rarityLabel.toLowerCase())+
          " · "+d.category+" · "+typesLabel(d.types)+
          (this.kind==="species"?' · ⚔️ Arena '+speciesArena(this.idx):'')+
          (d.form?' · 🌟 forma de talento':'')+'</p>'+
        '<img class="detail-img" src="'+d.img+'" alt="'+d.name+'">'+
        '<div class="detail-level-row">'+
          '<span class="detail-level-badge">Coleção<br><b>Nv. '+st.level+'</b></span>'+
          '<div class="detail-copies"><div class="level-track"><div class="level-fill" style="width:'+pct+'%"></div></div>'+
          '<span>'+(st.level>=10?"Nível máximo ⭐":st.copies+"/"+d.need+" cópias para o Nv. "+(st.level+1))+'</span></div>'+
        '</div>'+
      '</div>'+
      this.statTilesHTML(d)+
      this.abilityBoxHTML(d)+
      (this.kind==="hero"
        ?expandBoxHTML("🔒 Onde conseguir",
          '<p>'+heroObtainText(d.hero)+'</p>',false):"")+
      (d.next?'<p class="detail-up-note">Recompensa por atualização: <b>⚔️ +12% de dano</b> permanente</p>'
             :'<p class="detail-up-note">⭐ Coleção no nível máximo</p>')+
      this.actionsHTML(d);
  },
  attrsTabHTML:function(d){
    var st=d.state;
    var tile=function(icon,label,value,cls){
      return '<div class="attr-tile '+(cls||"")+'"><span class="attr-label">'+icon+" "+label+'</span><b>'+value+'</b></div>';
    };
    var gain=function(cur,nxt){
      return nxt?' <span class="stat-gain">+'+fmt1(nxt-cur)+'</span>':"";
    };
    var talentTxt=d.hasTalents
      ?(st.talents||[]).length+"/4 · "+(d.form?"🌟 "+d.form.name:"sem forma ainda")
      :"sem talentos exclusivos";
    if(this.kind==="hero"){
      var eq=d.stats.equip;
      return '<div class="detail-info-head"><img src="'+d.img+'" alt=""><div>'+
          '<h2>📊 Atributos do herói</h2><p>'+d.name+' · Coleção Nv. '+st.level+
          (d.next?' · ganho do Nv. '+(st.level+1)+' em verde':" · nível máximo")+'</p></div></div>'+
        '<div class="attr-grid">'+
          tile(TYPES[d.type].icon,"Tipo",typesLabel(d.types))+
          tile("🧩","Categoria",d.category)+
          tile(heroRarity(d.hero).icon,"Raridade",heroRarityText(d.hero)+" · poder "+d.stats.power,"hot")+
          tile("⭐","Dano da habilidade","≈ "+fmt1(d.stats.dmg)+gain(d.stats.dmg,d.next&&d.next.dmg),"hot")+
          tile("⏱️","Recarga da habilidade",fmt1(d.stats.cd)+"s","hot")+
          tile("🎯","Crítico da habilidade",Math.round((d.stats.critChance||0)*100)+"% (dano ×1,8)","hot")+
          tile("🚫","Ataque constante","Não tem — só a habilidade, ao ativar","hot")+
          tile("🗡️","Arma do herói",d.hero.weapon||"—","wide")+
          tile("✨","Habilidade exclusiva",d.ability,"wide")+
          tile("📖","Efeito completo",d.abilityDesc+" "+d.abilityNumbers,"wide")+
          tile("🎒","Equipamentos",eq.items.length
            ?eq.items.map(function(it){return equipmentLabel(it)+" — "+equipmentBonusText(it);}).join("<br>")
            :"Nenhum equipado. Ganhe em baús, missões e passe; equipe na aba 🎒 Equip.","wide")+
          tile("🧩","Talentos",talentTxt,"wide")+
          tile("🔒","Onde conseguir",heroObtainText(d.hero),"wide")+
        '</div>'+this.actionsHTML(d);
    }
    return '<div class="detail-info-head"><img src="'+d.img+'" alt=""><div>'+
        '<h2>📊 Atributos</h2><p>'+d.name+' · Coleção Nv. '+st.level+
        (d.next?' · ganho do Nv. '+(st.level+1)+' em verde':" · nível máximo")+'</p></div></div>'+
      '<div class="attr-grid">'+
        tile(TYPES[d.type].icon,"Tipo",typesLabel(d.types))+
        tile("🧩","Categoria",d.category)+
        tile("⚔️","Dano",fmt1(d.stats.dmg)+gain(d.stats.dmg,d.next&&d.next.dmg),"hot")+
        tile("⏱️","Intervalo de ataque",fmt1(1/d.stats.rate)+"s","hot")+
        tile("💨","Ataques por segundo",fmt1(d.stats.rate)+gain(d.stats.rate,d.next&&d.next.rate),"hot")+
        tile("📏","Alcance",d.shortRange?"Curto ("+d.shortRange+")":"Livre (qualquer distância)","hot")+
        tile("🎯","Mira / prioridade",d.stats.targeting,"wide")+
        tile("✨","Habilidade exclusiva",d.ability,"wide")+
        tile("📖","Efeito completo",d.abilityDesc+" "+d.abilityNumbers,"wide")+
        (d.support?tile("💚","Suporte ao time",d.support,"wide"):"")+
        tile("🧩","Talentos",talentTxt,"wide")+
        tile("🎴","Na partida","Carta sobe até o nível 5 pagando mana (+38% de dano e +12% de velocidade por nível). "+fusionText()+" Fundir só arrastando uma unidade para cima de outra com a mesma forma; clique/toque não funde e carta em campo não se move livremente."+(isSwapSpecies(this.idx)?" Esta carta troca de lugar: arraste para cima de outra diferente com a mesma forma (10 de mana, recarga 8s).":"")+"","wide")+
      '</div>'+
      this.actionsHTML(d);
  },
  previewHTML:function(d){
    var cells="";
    for(var r=0;r<3;r++)for(var c=0;c<5;c++){
      var mid=(r===1&&c===2);
      cells+='<span class="preview-cell'+(mid?" mid":"")+'">'+
        (mid?'<img src="'+d.img+'" alt="">':"")+'</span>';
    }
    return '<div class="unit-preview" aria-label="Prévia da unidade no tabuleiro">'+
      '<div class="preview-path"><span>🌀 nascem</span><span>o caminho dá a volta no tabuleiro</span><span>💎 cristal</span></div>'+
      '<div class="preview-grid'+(d.shortRange?" short":" free")+'">'+cells+'</div>'+
      '<p>'+this.rangeText(d)+'</p></div>';
  },
  infoTabHTML:function(d){
    var talentInfo=d.hasTalents
      ?"Tem <b>talentos exclusivos</b>: tronco comum e um caminho à escolha — "+
        d.paths.map(function(p){return "<b>"+p.name+"</b>";}).join(", ")+
        ". Veja e libere na aba 🧩 Talentos (tocar num nó mostra a descrição completa)."
      :"Não tem talentos exclusivos — só lendários e Pokémon com forma exclusiva (Mega, Gigantamax etc.) têm árvore. A força dele está na habilidade, na categoria e nas sinergias do deck.";
    return '<div class="detail-info-head"><img src="'+d.img+'" alt=""><div>'+
        '<h2>ℹ️ Sobre a unidade</h2><p>'+d.name+" · "+d.rarityLabel+" · "+d.category+'</p></div></div>'+
      this.previewHTML(d)+
      expandBoxHTML(this.kind==="hero"?"⭐ Como o herói age":"🎯 Como ataca · "+d.stats.targeting,
        (this.kind==="hero"?"":'<p>'+d.targetingDesc+'</p>')+'<p>'+this.rangeText(d)+'</p>'+
        '<p>Categoria <b>'+d.category+'</b>: '+d.categoryDesc+'</p>',true)+
      expandBoxHTML("✨ Habilidade · "+d.ability,
        '<p>'+d.abilityDesc+'</p><p>'+d.abilityNumbers+'</p>',true)+
      (d.support?expandBoxHTML("💚 Suporte ao time",'<p>'+d.support+'</p>',true):"")+
      expandBoxHTML("🔗 Alinhamento",
        '<p>3 unidades da mesma família em linha (vertical ou horizontal) ganham <b>+25% de dano e +12% de velocidade</b>; fileira horizontal de 5 ganha <b>+70% de dano e +30% de velocidade</b>. Vale para qualquer carta. Carta em campo não se move livremente: a linha se monta invocando e fundindo — só Abra/Kadabra/Alakazam troca de lugar com outra carta do mesmo nível de fusão/forma (10 de mana, recarga de 8s), arrastando ele para cima dela.</p>',false)+
      (this.kind==="hero"
        ?expandBoxHTML(heroRarity(d.hero).icon+" Raridade e onde conseguir",
          '<p><b>'+heroRarityText(d.hero)+'</b> · poder da habilidade <b>'+d.stats.power+'</b>. '+
          'A força sobe com a raridade: comum &lt; raro &lt; épico &lt; lendário.</p>'+
          '<p>'+heroObtainText(d.hero)+'</p>',true)+
         expandBoxHTML("🎒 Equipamentos do herói",
          '<p>Arma, armadura/capa e acessório/amuleto fortalecem a habilidade (dano, crítico, recarga) e o time. Veja, compare e equipe na aba <b>🎒 Equip.</b> — itens vêm de baús, missões e passe.</p>',true)
        :expandBoxHTML("🔀 Evolução / papel e fusão",
          '<p>'+d.evo+'</p>'+
          '<p>'+fusionText()+'</p>'+
          '<p>Na batalha, fusão é <b>só arrastando uma unidade para cima de outra com a mesma forma ao redor</b> (círculo com círculo, triângulo com triângulo, até coroa com coroa) e soltando. <b>Clique/toque não funde</b> e <b>carta em campo não se move livremente</b>: casa vazia, forma diferente, coroa (nível 7, máximo) ou soltar fora cancela e ela volta. Fundir devolve +5 de mana.</p>'+
          (isSwapSpecies(this.idx)?'<p>'+swapAbilityText()+'</p>':'<p>Única exceção de reposicionamento: <b>Abra/Kadabra/Alakazam</b> troca de lugar com outra carta do mesmo nível de fusão/forma ao ser arrastado para cima dela (10 de mana, recarga de 8s).</p>')+
          '<p>A carta do deck sobe até o <b>nível 5 de mana na partida</b> pagando mana (50/80/120/175; +38% de dano e +12% de velocidade por nível), separado do nível de coleção e do nível de fusão da unidade.</p>',false))+
      expandBoxHTML("🧩 Talentos",'<p>'+talentInfo+'</p>',false)+
      this.actionsHTML(d);
  },
  talentNodeHTML:function(d,def){
    var status=talentStatus(d.state,def,d.defs);
    var selected=this.selectedTalentId===def.id;
    var stateTxt=status.state==="unlocked"?"✓ Liberado":
      status.state==="available"?"Liberar · 🧩 "+def.cost:
      "🔒 "+status.reason;
    var path=def.pathId?(d.paths||[]).filter(function(x){return x.id===def.pathId;})[0]:null;
    var desc=def.desc+(def.kind==="form"&&path?" Nova habilidade: "+path.ability+".":"");
    return '<button type="button" class="talent-node '+def.kind+' '+status.state+
      (selected?" selected":"")+'" data-talent="'+def.id+'" '+
      'aria-label="Talento '+def.name+'. '+desc+' '+stateTxt+'">'+
      '<span class="talent-node-icon">'+def.icon+'</span>'+
      '<b>'+def.name+'</b>'+
      '<span class="talent-desc">'+desc+'</span>'+
      '<span class="talent-req">Coleção Nv. '+def.reqLevel+'+ · 🧩 '+def.cost+'</span>'+
      '<span class="talent-state">'+stateTxt+'</span>'+
    '</button>';
  },
  talentDetailHTML:function(d,def){
    if(!def)return "";
    var status=talentStatus(d.state,def,d.defs);
    var path=def.pathId?(d.paths||[]).filter(function(x){return x.id===def.pathId;})[0]:null;
    var desc=def.desc;
    if(def.kind==="form"&&path)
      desc=path.desc+" Nova habilidade: <b>"+path.ability+"</b> · tipo "+typesLabel(path.types)+
        ". A imagem, o nome e o tipo mudam no detalhe, no deck, no hub e na batalha.";
    if(def.kind==="spec"&&path)
      desc=def.desc+" É o primeiro passo do caminho <b>"+path.name+"</b> — escolher este caminho fecha os outros até resetar os talentos.";
    var action=status.state==="available"
      ?'<button type="button" class="btn green talent-unlock-btn" id="talentUnlockBtn">🧩 Liberar por '+def.cost+' Fragmento'+(def.cost>1?"s":"")+'</button>'
      :status.state==="unlocked"
        ?'<p class="talent-detail-status ok">✓ Talento já liberado e valendo na batalha.</p>'
        :'<p class="talent-detail-status">🔒 '+status.reason+'</p>';
    return '<div class="talent-detail" aria-live="polite">'+
      '<div class="talent-detail-head"><span class="talent-node-icon big">'+def.icon+'</span>'+
        '<div><b>'+def.name+'</b><span>'+
        (def.kind==="trunk"?"Tronco comum":def.kind==="spec"?"Especialização exclusiva":"🌟 Forma exclusiva")+
        ' · Coleção Nv. '+def.reqLevel+'+ · custo 🧩 '+def.cost+'</span></div></div>'+
      '<p>'+desc+'</p>'+action+'</div>';
  },
  talentsTabHTML:function(d){
    var st=d.state;
    if(!d.hasTalents){
      return '<div class="detail-info-head"><img src="'+d.img+'" alt=""><div>'+
          '<h2>🧩 Talentos</h2><p>'+d.baseName+'</p></div></div>'+
        '<div class="talent-empty">'+
          '<span class="talent-empty-icon">🌿</span>'+
          '<h3>Sem talentos exclusivos</h3>'+
          '<p>Nem todo Pokémon tem árvore de talentos: só os <b>lendários</b> '+
          '(Articuno, Zapdos, Moltres, Mewtwo e Mew) e quem tem <b>forma exclusiva</b> '+
          '(Mega, Gigantamax, forma de Alola etc.) têm talento próprio.</p>'+
          '<p>O '+d.baseName+' continua forte do jeito dele: <b>'+d.ability+'</b> — '+
          d.abilityDesc+'</p>'+
          (d.support?'<p>'+d.support+'</p>':"")+
          '<p>Suba o nível de coleção com cópias e monte sinergias no deck para ele render ainda mais.</p>'+
        '</div>'+
        this.actionsHTML(d);
    }
    var chosen=chosenPathId(st);
    var self=this;
    var defs=d.defs;
    if(!defs.some(function(x){return x.id===self.selectedTalentId;})){
      var pick=defs.filter(function(x){
        return talentStatus(st,x,defs).state==="available";
      })[0]||defs.filter(function(x){
        return talentStatus(st,x,defs).state==="unlocked";
      })[0]||defs[0];
      this.selectedTalentId=pick?pick.id:null;
    }
    var selectedDef=defs.filter(function(x){return x.id===self.selectedTalentId;})[0];
    var trunk=defs.filter(function(def){return def.kind==="trunk";})
      .map(function(def){return self.talentNodeHTML(d,def);}).join("");
    var cols=(d.paths||[]).map(function(path){
      var spec=defs.filter(function(def){return def.id==="path:"+path.id+":spec";})[0];
      var form=defs.filter(function(def){return def.id==="path:"+path.id+":form";})[0];
      var closed=chosen&&chosen!==path.id;
      var active=chosen===path.id;
      return '<div class="path-col'+(closed?" closed":"")+(active?" active":"")+'">'+
        '<div class="path-head"><img src="'+imgSrc(path.dex)+'" alt="">'+
          '<b>'+path.name+'</b><span>'+typesLabel(path.types)+'</span>'+
          (closed?'<span class="path-closed">🔒 caminho fechado</span>':
           active?'<span class="path-chosen">✓ caminho escolhido</span>':
           '<span class="path-open">escolha exclusiva</span>')+
        '</div>'+
        '<span class="tree-link" aria-hidden="true"></span>'+
        self.talentNodeHTML(d,spec)+
        '<span class="tree-link" aria-hidden="true"></span>'+
        self.talentNodeHTML(d,form)+
      '</div>';
    }).join("");
    var spent=talentSpent(st,d.defs);
    return '<div class="detail-info-head"><img src="'+d.img+'" alt=""><div>'+
        '<h2>🧩 Talentos exclusivos</h2><p>'+d.baseName+
        ' · saldo: <b>🧩 '+(META.talentShards||0)+' Fragmentos</b> · '+
        (st.talents||[]).length+'/4 liberados</p></div></div>'+
      '<p class="path-note">Cada nó mostra <b>o que o talento faz</b>; toque para o painel completo e liberar. '+
      'Comece pelo tronco, depois escolha <b>UM caminho</b>: a especialização '+
      '(Coleção Nv. 3+) e a <b>🌟 forma</b> (Nv. 5+) mudam imagem, tipo e habilidade. '+
      'Os outros caminhos fecham — resete para trocar, com os Fragmentos de volta.</p>'+
      '<div class="talent-tree">'+
        '<div class="talent-root"><img src="'+d.img+'" alt=""><b>'+d.baseName+'</b></div>'+
        '<span class="tree-link" aria-hidden="true"></span>'+
        '<span class="talent-tier-label">Tronco comum · Coleção Nv. 1+</span>'+
        '<div class="talent-row">'+trunk+'</div>'+
        '<span class="tree-link" aria-hidden="true"></span>'+
        '<span class="talent-tier-label">Caminhos exclusivos · escolha um</span>'+
        '<div class="path-grid paths-'+(d.paths||[]).length+'">'+cols+'</div>'+
      '</div>'+
      this.talentDetailHTML(d,selectedDef)+
      (spent>0
        ?'<button class="btn secondary talent-reset" id="talentResetBtn">'+
           (this.resetArmed?"⚠️ Confirmar reset? Devolve 🧩 "+spent+" e fecha a forma":
             "↩ Resetar talentos (devolve 🧩 "+spent+")")+'</button>'
        :'<p class="detail-up-note">🧩 Fragmentos são <b>raros</b>: prêmio de <b>subir de arena</b>, <b>missões difíceis</b> e <b>passe</b> (níveis altos). Baú comum quase nunca traz; loja vende 1, caro.</p>');
  },
  equipmentTabHTML:function(d){
    ensureProgression();
    var hero=d.hero, eq=heroEquipmentBonuses(hero.id);
    var slots=Object.keys(EQUIP_SLOTS).map(function(slot){
      var it=equippedItem(hero.id,slot);
      return '<div class="equip-slot r-'+(it?it.rarity:"comum")+'">'+
        '<span class="equip-slot-icon">'+(it?it.icon:EQUIP_SLOTS[slot].icon)+'</span>'+
        '<div class="equip-slot-main"><b>'+EQUIP_SLOTS[slot].label+'</b>'+
        '<span>'+(it?equipmentLabel(it):"Slot vazio")+'</span>'+
        '<span class="equip-bonus">'+equipmentBonusText(it)+'</span></div>'+
        (it?'<button type="button" class="btn small secondary equip-btn" data-unequip="'+slot+'">Tirar</button>':"")+
        '</div>';
    }).join("");
    var items=META.equipment.items.slice().sort(function(a,b){
      var order={lendario:0,epico:1,raro:2,comum:3};
      return order[a.rarity]-order[b.rarity]||a.slot.localeCompare(b.slot);
    });
    var inventory=items.length?items.map(function(it){
      var current=equippedItem(hero.id,it.slot);
      var isOn=current&&current.uid===it.uid;
      var owner=HEROES.filter(function(h){
        var e=equippedItem(h.id,it.slot);return e&&e.uid===it.uid;
      })[0];
      var compare=current&&!isOn
        ?"Trocar por: "+equipmentLabel(current)+" ("+equipmentBonusText(current)+")"
        :owner&&owner.id!==hero.id?"Equipado em "+owner.name+" — equipar aqui move o item":"";
      return '<div class="equip-item r-'+it.rarity+(isOn?" on":"")+'">'+
        '<span class="equip-slot-icon">'+it.icon+'</span>'+
        '<div class="equip-slot-main"><b>'+it.name+'</b>'+
        '<span>'+EQUIP_RARITIES[it.rarity].label+' · '+EQUIP_SLOTS[it.slot].label+'</span>'+
        '<span class="equip-bonus">'+equipmentBonusText(it)+'</span>'+
        (compare?'<span class="equip-compare">'+compare+'</span>':"")+'</div>'+
        (isOn?'<span class="mission-state">✓ Equipado</span>'
          :'<button type="button" class="btn small green equip-btn" data-equip="'+it.uid+'">Equipar</button>')+
        '</div>';
    }).join("")
      :'<p class="detail-up-note">Inventário vazio. Equipamentos vêm de <b>baús</b>, <b>missões</b> e do <b>Passe de Batalha</b> — não de compra infinita.</p>';
    return '<div class="detail-info-head"><img src="'+d.img+'" alt=""><div>'+
        '<h2>🎒 Equipamentos</h2><p>'+d.name+' · arma, capa e amuleto</p></div></div>'+
      '<p class="path-note">Bônus atuais: <b>'+
      (eq.items.length?equipmentBonusText({bonuses:eq}):"nenhum")+
      '</b>. Equipamentos fortalecem a habilidade e o time na batalha.</p>'+
      slots+
      '<h3 class="prog-head">Inventário ('+items.length+')</h3>'+inventory+
      this.actionsHTML(d);
  },
  render:function(){
    var d=this.data();
    if(this.kind!=="hero"&&this.tab==="equip")this.tab="card";
    var body=this.tab==="attrs"?this.attrsTabHTML(d):
             this.tab==="talents"?this.talentsTabHTML(d):
             this.tab==="equip"?this.equipmentTabHTML(d):
             this.tab==="info"?this.infoTabHTML(d):this.cardTabHTML(d);
    var el=$("cardDetailBody");
    var scrollTop=el.scrollTop||0;
    el.innerHTML=body;
    el.scrollTop=scrollTop;
    $("cardDetailTabs").innerHTML=
      '<button class="detail-tab'+(this.tab==="card"?" on":"")+'" data-detail-tab="card">🎴<span>Carta</span></button>'+
      '<button class="detail-tab'+(this.tab==="attrs"?" on":"")+'" data-detail-tab="attrs">📊<span>Atributos</span></button>'+
      '<button class="detail-tab'+(this.tab==="talents"?" on":"")+'" data-detail-tab="talents">🧩<span>Talentos'+
        (d.hasTalents?" "+(d.state.talents||[]).length+"/4":"")+'</span></button>'+
      (this.kind==="hero"
        ?'<button class="detail-tab'+(this.tab==="equip"?" on":"")+'" data-detail-tab="equip">🎒<span>Equip.</span></button>':"")+
      '<button class="detail-tab'+(this.tab==="info"?" on":"")+'" data-detail-tab="info">ℹ️<span>Info</span></button>';
    $("cardDetailTabs").classList.toggle("tabs-5",this.kind==="hero");
    this.bind(d);
  },
  bind:function(d){
    var self=this;
    var prev=$("detailPrev"), next=$("detailNext");
    if(prev)prev.addEventListener("click",function(){self.step(-1);});
    if(next)next.addEventListener("click",function(){self.step(1);});
    $("cardDetailTabs").querySelectorAll("[data-detail-tab]").forEach(function(b){
      b.addEventListener("click",function(){
        self.tab=b.getAttribute("data-detail-tab");
        self.resetArmed=false;
        $("cardDetailBody").scrollTop=0;
        self.render();
      });
    });
    var main=$("detailMainBtn");
    if(main)main.addEventListener("click",function(){
      if(self.kind==="species"){
        if(!d.state.unlocked){self.close();showTab("chests");return;}
        toggleDeck(self.idx);
      }else{
        if(!d.state.unlocked){
          if(d.hero.rarity!=="raro"){self.close();showTab("chests");return;}
          if(META.gems<d.hero.price)return;
          META.gems-=d.hero.price; d.state.unlocked=true; META.heroId=d.hero.id;
          toast("🎉 "+heroRarityText(d.hero)+" "+d.hero.name+" desbloqueado e ativado!"); sfx("chest");
          renderMeta();
        }else if(META.heroId!==d.hero.id){
          META.heroId=d.hero.id;
          toast("⭐ "+d.hero.name+" é seu herói agora!"); sfx("coin");
          renderMeta();
        }
      }
      self.render();
    });
    var up=$("detailUpgradeBtn");
    if(up)up.addEventListener("click",function(){
      if(self.kind==="species")upgradeCard(self.idx);
      else upgradeHero(d.hero.id);
      self.render();
    });
    var resetBtn=$("talentResetBtn");
    if(resetBtn)resetBtn.addEventListener("click",function(){
      if(!self.resetArmed){self.resetArmed=true;self.render();return;}
      self.resetArmed=false;
      if(resetTalents(d.state,d.defs,d.baseName)){
        renderMeta(); self.render();
        SaveManager.persistLocal();
      }
    });
    $("cardDetailBody").querySelectorAll("[data-talent]").forEach(function(b){
      b.addEventListener("click",function(){
        self.selectedTalentId=b.getAttribute("data-talent");
        self.resetArmed=false;
        self.render();
        var panel=$("cardDetailBody").querySelector(".talent-detail");
        if(panel&&panel.scrollIntoView)panel.scrollIntoView({block:"nearest",behavior:"smooth"});
      });
    });
    $("cardDetailBody").querySelectorAll("[data-equip]").forEach(function(b){
      b.addEventListener("click",function(){
        if(equipItem(d.hero.id,+b.getAttribute("data-equip"))){
          var it=equipmentByUid(+b.getAttribute("data-equip"));
          toast("🎒 "+equipmentLabel(it)+" equipado em "+d.name+"!");
          sfx("coin");renderMeta();self.render();SaveManager.persistLocal();
        }
      });
    });
    $("cardDetailBody").querySelectorAll("[data-unequip]").forEach(function(b){
      b.addEventListener("click",function(){
        unequipItem(d.hero.id,b.getAttribute("data-unequip"));
        renderMeta();self.render();SaveManager.persistLocal();
      });
    });
    var unlockBtn=$("talentUnlockBtn");
    if(unlockBtn)unlockBtn.addEventListener("click",function(){
      var def=d.defs.filter(function(x){return x.id===self.selectedTalentId;})[0];
      if(def&&unlockTalent(d.state,def,d.defs,d.baseName)){
        self.resetArmed=false;
        renderMeta(); self.render();
        SaveManager.persistLocal();
      }
    });
  }
};
$("closeCardDetailBtn").addEventListener("click",function(){CardDetail.close();});
$("cardDetailOverlay").addEventListener("click",function(ev){
  if(ev.target===this)CardDetail.close();
});
