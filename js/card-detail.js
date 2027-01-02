/* Detalhe da carta/herói:
   imagem grande com nome e raridade (lendário destacado), nível de
   coleção e barra de cópias, botão Atualizar com custo e abas
   Carta · Atributos · Talentos · Info.
   - Atributos em caixas, com valor atual + ganho do próximo nível.
   - Info (sobre a unidade): como ataca, prioridade de alvo,
     habilidade completa (só as seções da própria carta), suporte
     e prévia no tabuleiro.
   - Atributos: SÓ cartões azuis de números (dano, intervalo, alvo
     etc.). Habilidade, efeito completo, talentos e "na partida"
     ficam na aba Info, sem repetir aqui.
   - Talentos: tela "Info / Talentos" igual à referência —
     descrição INTEIRA do talento selecionado no topo (números em
     destaque, sem cortar), setas para navegar, fileiras 9/11/13
     com escolha esquerda/direita ligadas aos marcos do meio
     (nível só no marco) e UM talento único no Nv. 15, no centro.
     Tocar num nó mostra a descrição dele e, numa fileira já
     liberada, tocar no talento do outro lado alterna na hora, sem
     confirmar. Liberar fileira nova continua pelo botão (custa
     núcleos do elemento da carta, com a bola do elemento).
   - Detalhe em tela cheia: o corpo rola por dentro, nenhuma
     descrição corta e ações/abas ficam sempre acessíveis. */

function fmt1(n){return (Math.round(n*10)/10).toString().replace(".",",");}
function speciesDisplayStats(idx,level){
  var sp=SPECIES[idx], tb=talentBonuses(idx);
  var a=isBlizzardSpecies(idx)?articunoStats(level):null;
  var z=isZapdosSpecies(idx)?zapdosStats(level):null;
  var zb=isVampireSpecies(idx)?zubatStats(level):null;
  var mw=isMonkSpecies(idx)?mewtwoStats(level):null;
  var xn=isSummonerSpecies(idx)?xerneasStats(level):null;
  return {
    dmg: speciesCollectionDamage(idx,level)*tb.dmgMul,
    rate: speciesRate(idx,level)*tb.rateMul,
    targeting: targetingText(sp),
    abilityMul: tb.abilityMul, mastery: tb.mastery,
    critChance: Math.min(0.75,BASE_CRIT_CHANCE+(tb.critChance||0)+
      blessingCritChance(idx,META.deck)),
    bonusDmg: speciesCollectionBonusDamage(idx,level)*tb.dmgMul,
    heroCd: speciesHeroCd(idx,level),
    activation:a?a.activation:null,
    slowPct:a?a.slowPct:null,
    frostDmg:a?a.frostDmg:null,
    chargeDmg:z?z.chargeDmg*tb.dmgMul:null,
    maxCharges:z?z.maxCharges:null,
    biteInterval:zb?zb.biteInterval:null,
    incrementPct:mw?mw.incrementPct:null,
    substitutionCd:xn?xn.substitutionCd:null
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
    cd: Math.max(hero.cd*0.75,hero.cd*tb.cdMul*(1-(equip.cd||0))),
    abilityMul: tb.abilityMul,
    critChance: (tb.critChance||0)+(equip.teamCrit||0),
    equip: equip
  };
}
function abilityDetailText(idx){
  var sp=SPECIES[idx], st=speciesDisplayStats(idx,META.cards[idx].level);
  var form=speciesForm(idx);
  if(isBlizzardSpecies(idx)){
    var a=articunoStats(META.cards[idx].level);
    return "Tempestade de Neve a cada "+fmt1(a.activation)+"s em todos os monstros do caminho. "+
      "Desaceleração do alvo "+fmt1(a.slowPct).replace(",0","")+"% · dano de geladura "+
      fmt1(a.frostDmg)+" por tique de 0,4s, por acúmulo de Congelamento · "+
      "recarga do herói −"+fmt1(a.heroCd).replace(",0","")+"%. "+
      "Cada acúmulo adicional aumenta o dano de Congelamento em 100% e destrói a armadura; "+
      "a lentidão da nevasca acumula até 50% conforme a fusão, com resistência de chefes."+
      (form?" Forma ativa: "+form.name+" — "+form.desc:"");
  }
  if(isMonkSpecies(idx)){
    var mw=mewtwoStats(META.cards[idx].level);
    return "Primeiro da fila a cada 0,7s. Horizontal +200% de dano, "+
      "vertical +100% de velocidade; Harmonia só com 5 na linha + 3 na coluna: +150% de dano "+
      "e área de 25%. Incremento de Mana sem custo: +"+
      fmt1(mw.incrementPct*100)+"% de dano dos Mewtwo por 9s (só Incremento: forma dourada de meditação; só Harmonia 5+3: cruz de luz rosa-violeta; os dois juntos: a mesma cruz amarela/dourada), "+
      "recarga de 16s depois. Recarga do herói −"+
      fmt1(mw.heroCd).replace(",0","")+"%."+
      (form?" Forma ativa: "+form.name+" — "+form.desc:"");
  }
  if(isSummonerSpecies(idx)){
    var xn=xerneasStats(META.cards[idx].level);
    return "Primeiro da fila a cada 1,5s, dano baixo de suporte. "+
      "Fusão envolvendo o Xerneas invoca unidade aleatória do deck "+
      "em casa vazia (fusão 1, 10% fusão 2, 2% fusão 3). "+
      "Substituição sem nível de mana: transforma qualquer carta "+
      "aleatória do tabuleiro em outra aleatória do deck, mesma "+
      "classe (com Invocação Aprimorada, somente um Xerneas "+
      "aleatório da classe de fusão mais alta), "+
      "recarga de "+xn.substitutionCd+"s. Recarga do herói −"+
      fmt1(xn.heroCd).replace(",0","")+"%. Talentos usam núcleo de Planta."+
      (form?" Forma ativa: "+form.name+" — "+form.desc:"");
  }
  if(isZapdosSpecies(idx)){
    var z=zapdosStats(META.cards[idx].level);
    return "Primeiro da fila + 4 alvos adicionais com metade do dano; "+
      "carregado (cargas iguais ao nível de fusão) acerta os adicionais "+
      "com dano total e ganha +25% de dano. Dano por carga "+
      fmt1(z.chargeDmg)+" · máximo de cargas 1 na fusão 1, subindo até 7 "+
      "na coroa · intervalo 0,6s · recarga do herói −"+
      fmt1(z.heroCd).replace(",0","")+"%."+
      (form?" Forma ativa: "+form.name+" — "+form.desc:"");
  }
  if(isGiratinaSpecies(idx))return giratinaText()+
    (form?" Forma ativa: "+form.name+" — "+form.desc:"");
  if(isPhoenixSpecies(idx))return phoenixText()+
    (form?" Forma ativa: "+form.name+" — "+form.desc:"");
  if(isHarlequinSpecies(idx))return harlequinText()+
    (form?" Forma ativa: "+form.name+" — "+form.desc:"");
  if(isMimicSpecies(idx))return mimicText();
  if(form)return form.desc+" (habilidade da forma "+form.name+")";
  var m=st.abilityMul, base=st.dmg;
  switch(sp.type){
    case "fire": return "Queimadura de "+fmt1(base*0.22*m*(st.mastery?1.6:1))+" de dano/s por "+(st.mastery?"3,5":"2,5")+"s."+" Controle tem chance e retorno decrescente; mini-chefe/chefão resistem na chance e na duração.";
    case "water": return "Desacelera o alvo em até 35% por ~"+(st.mastery?"1,3":"1,0")+"s."+" Controle tem chance e retorno decrescente; mini-chefe/chefão resistem na chance e na duração.";
    case "plant": return "Veneno de "+fmt1(base*0.18*m)+" de dano/s por 3,5s e "+(st.mastery?"20":"9")+"% de chance de prender com cipós por um instante."+" Controle tem chance e retorno decrescente; mini-chefe/chefão resistem na chance e na duração.";
    case "electric": return "O raio salta para até "+(st.mastery?"4":"3")+" alvos vizinhos (forma final) com "+(st.mastery?"70":"55")+"% do dano"+(m>1?", reforçado pelos talentos":"")+".";
    case "ice": return "Desacelera até 35% por ~1s e "+(st.mastery?"20":"11")+"% de chance de congelar por um instante."+" Controle tem chance e retorno decrescente; mini-chefe/chefão resistem na chance e na duração.";
    case "rock": return "Dano em área: vizinhos do alvo recebem "+(st.mastery?"80":"60")+"% do dano"+(st.mastery?" numa área maior":"")+".";
    case "fighting": return (st.mastery?"40":"25")+"% de chance de crítico com 2,5× de dano.";
    case "poison": return "Veneno acumulável de "+fmt1(base*0.16*m)+" de dano/s e "+(st.mastery?"25":"10")+"% de chance de roubar mana ao acertar."+" Controle tem chance e retorno decrescente; mini-chefe/chefão resistem na chance e na duração.";
    case "steel": return "Cada acerto enfraquece a defesa: alvo recebe +"+(st.mastery?"12":"8")+"% de dano por acúmulo (até "+(st.mastery?"8":"5")+")."+" Controle tem chance e retorno decrescente; mini-chefe/chefão resistem na chance e na duração.";
    case "ghost": return "Maldição: dano contínuo de até "+(st.mastery?"1,6":"1,0")+"% da vida máxima do alvo por segundo, desacelera e espalha para os monstros ao redor dele (área "+ghostCurseRadius(0,st.mastery)+", maior com fusão)."+" Controle tem chance e retorno decrescente; mini-chefe/chefão resistem na chance e na duração.";
    case "psychic": return (st.mastery?"24":"15")+"% de chance de atordoar por até 0,45s e empurrar o inimigo para trás."+" Controle tem chance e retorno decrescente; mini-chefe/chefão resistem na chance e na duração.";
    case "dragon": return "Dano em área (60% nos vizinhos) e "+(st.mastery?"30":"15")+"% de chance de crítico com 2× de dano.";
    case "normal": return (st.mastery?"35":"20")+"% de chance de crítico com dano quase dobrado.";
    case "flying": return (st.mastery?"45":"35")+"% de chance por acerto de empurrar o inimigo para trás (mini-chefe ~"+(st.mastery?"25":"19")+"%, chefão ~"+(st.mastery?"16":"12")+"%), com recuo menor e retorno decrescente.";
    case "ground": return "Tremor em área: vizinhos do alvo recebem "+(st.mastery?"80":"60")+"% do dano.";
    case "bug": return "Veneno acumulável de "+fmt1(base*0.15*m)+" de dano/s e "+(st.mastery?"18":"9")+"% de chance de fazer dormir por um instante."+" Controle tem chance e retorno decrescente; mini-chefe/chefão resistem na chance e na duração.";
    case "fairy": return (st.mastery?"26":"16")+"% de chance de encantar e atordoar o alvo por até 0,45s."+" Controle tem chance e retorno decrescente; mini-chefe/chefão resistem na chance e na duração.";
    default: return sp.desc;
  }
}
function expandBoxHTML(title,body,open){
  return '<details class="expand-box"'+(open?" open":"")+'>'+
    '<summary>'+title+'</summary><div class="expand-body">'+body+'</div></details>';
}

var CardDetail={
  kind:"species", idx:0, heroId:"pikachu", tab:"card",
  resetArmed:false, selectedTalentId:null, selectedHeroSkill:0,
  openSpecies:function(idx){this.kind="species";this.idx=idx;this.tab="card";this.resetArmed=false;this.selectedTalentId=null;this.show();},
  openHero:function(id){this.kind="hero";this.heroId=id;this.tab="card";this.resetArmed=false;this.selectedTalentId=null;this.selectedHeroSkill=0;this.show();},
  show:function(){$("cardDetailOverlay").classList.add("show");this.render();},
  /* 2.55: sincronização/mescla importa o save e SUBSTITUI
     META.cards/heroes por objetos novos. Se o detalhe estiver
     aberto, redesenha na hora — senão os botões continuam ligados
     ao objeto antigo descartado: liberar talento cobrava os
     núcleos (globais) e liberava a fileira no objeto velho, a
     tela voltava bloqueada e cada novo clique cobrava de novo
     (Celebi do Jefferson: 54 → 0, 3× 18). */
  refreshIfOpen:function(){
    var ov=$("cardDetailOverlay");
    if(ov&&ov.classList.contains("show"))this.render();
  },
  close:function(){
    /* 2.50: fechar o detalhe grava o progresso na hora, sem
       depender do autosave de 3s. */
    if(window.SaveManager)SaveManager.persistLocal();
    $("cardDetailOverlay").classList.remove("show");
  },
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
      var next=st.level<COLLECTION_MAX?speciesDisplayStats(this.idx,st.level+1):null;
      var disp=speciesDisplay(this.idx);
      var defs=talentDefsFor(sp,this.idx);
      /* Talento único do Nv. 15: quem já tinha um lado antigo mantém
         a forma/sprite dele no nó da árvore. */
      if(disp.form)defs=defs.map(function(def){
        if(def.row!==4)return def;
        var copy={};for(var k in def)copy[k]=def[k];
        copy.form=disp.form;copy.name=disp.form.name;
        copy.desc=disp.form.desc+" Nova habilidade: "+disp.form.ability+
          " · tipo "+typesLabel(disp.form.types)+
          ". A aparência muda no detalhe, na coleção, no deck, no hub e na batalha.";
        return copy;
      });
      return {
        raw:sp, name:disp.name, baseName:sp.names[0], rarity:sp.rarity,
        rarityLabel:RARITY_LABEL[sp.rarity],
        type:disp.type, types:disp.types, img:imgSrc(disp.dex,disp.chibiKey), form:disp.form,
        paths:formPathsForSpecies(this.idx),
        state:st, stats:stats, next:next, ability:disp.ability,
        abilityDesc:disp.abilityDesc, abilityNumbers:abilityDetailText(this.idx),
        evo:sp.names.join(" → ")+(disp.form?" → 🌟 "+disp.form.name:""),
        category:categoryText(sp), categoryDesc:categoryOf(sp).desc,
        support:supportText(sp),
        targetingDesc:targetingOf(sp).desc,
        shortRange:sp.shortRange||0,
        defs:defs, hasTalents:defs.length>0,
        need:copiesToNext(st.level,this.idx), cost:cardUpgradeCost(this.idx,st.level),
        inDeck:META.deck.indexOf(this.idx)>=0, inDecks:decksContaining(this.idx)
      };
    }
    var hero=heroById(this.heroId), hst=META.heroes[hero.id];
    var hstats=heroDisplayStats(hero,hst.level);
    var hnext=hst.level<COLLECTION_MAX?heroDisplayStats(hero,hst.level+1):null;
    var hdisp=heroDisplay(hero);
    var hdefs=heroTalentDefs(hero);
    return {
      raw:hero, name:hdisp.name, baseName:hero.name, rarity:hero.rarity, rarityLabel:"Herói "+heroRarity(hero).label.toLowerCase(),
      type:hdisp.type, types:hdisp.types, img:imgSrc(hdisp.dex), form:hdisp.form,
      paths:formPathsForHero(hero),
      state:hst, stats:hstats, next:hnext,
      ability:hdisp.ability, abilityDesc:hdisp.abilityDesc,
      abilityNumbers:"Dano base da habilidade ≈ "+fmt1(hstats.dmg)+" (raridade "+heroRarity(hero).label.toLowerCase()+" ×"+fmt1(heroPowerMul(hero)).replace(".",",")+", escala com nível, fase/onda e equipamentos) · poder "+hstats.power+" · recarga de "+fmt1(hstats.cd)+"s"+(hstats.critChance>0?" · crítico da habilidade "+Math.round(hstats.critChance*100)+"% (dano ×1,8)":"")+". O herói não ataca entre ativações.",
      evo:heroRarityText(hero)+" · guarda o cristal (baixo-direita), sem ataque constante"+(hdisp.form?" · 🌟 "+hdisp.form.name:""),
      category:categoryText(hero), categoryDesc:categoryOf(hero).desc,
      support:supportText(hero),
      targetingDesc:targetingOf(hero).desc,
      shortRange:hero.shortRange||0,
      defs:hdefs, hasTalents:hdefs.length>0,
      need:heroCopiesToNext(hst.level,hero), cost:heroUpgradeCost(hero,hst.level),
      inDeck:deckHeroId()===hero.id, hero:hero,
      heroDecks:META.deckHeroes.map(function(id,di){return id===hero.id?di+1:null;})
        .filter(function(x){return x;})
    };
  },
  canUpgrade:function(d){
    return d.state.unlocked&&d.state.level<COLLECTION_MAX&&d.state.copies>=d.need&&META.coins>=d.cost;
  },
  rangeText:function(d){
    if(this.kind==="hero")
      return heroRarityText(d.hero)+": não ataca constantemente. A habilidade principal ativa no botão circular da batalha, com recarga — guarde para a horda ou o chefão. As outras habilidades são passivas/condicionais: invista pontos nelas na aba Habilidades. Quanto maior a raridade, mais forte o kit.";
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
        '<div class="detail-stat"><span class="ds-icon">🎯</span><span class="ds-label">Crítico do time (amuleto)</span>'+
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
    var fmtInterval=function(v){return v.toFixed(2).replace(".",",").replace(/0$/,"");};
    var pct=function(v){return fmt1(v*100).replace(",0","")+"%";};
    return '<div class="detail-stats species-stats">'+
      '<div class="detail-stat"><span class="ds-icon">⚔️</span><span class="ds-label">Dano</span>'+
        '<b>'+fmt1(d.stats.dmg)+gain(d.stats.dmg,d.next&&d.next.dmg,fmt1)+'</b></div>'+
      '<div class="detail-stat"><span class="ds-icon">⏱️</span><span class="ds-label">Intervalo</span>'+
        '<b>'+fmtInterval(interval)+'s'+(nextInterval&&interval-nextInterval>0.001?' <span class="stat-gain">−'+fmtInterval(interval-nextInterval)+'s</span>':"")+'</b></div>'+
      '<div class="detail-stat"><span class="ds-icon">🎯</span><span class="ds-label">Alvo</span>'+
        '<b class="ds-ability">'+d.stats.targeting+'</b></div>'+
      '<div class="detail-stat"><span class="ds-icon">💥</span><span class="ds-label">Crítico</span>'+
        '<b>'+pct(d.stats.critChance||0)+'</b></div>'+
      '<div class="detail-stat"><span class="ds-icon">👑</span><span class="ds-label">Dano bônus</span>'+
        '<b>'+fmt1(d.stats.bonusDmg||0)+gain(d.stats.bonusDmg,d.next&&d.next.bonusDmg,fmt1)+'</b></div>'+
      '<div class="detail-stat"><span class="ds-icon">⭐</span><span class="ds-label">Recarga do herói</span>'+
        '<b>−'+fmt1(d.stats.heroCd||0).replace(",0","")+'%'+gain(d.stats.heroCd,d.next&&d.next.heroCd,fmt1)+'</b></div>'+
      (d.stats.activation?
        '<div class="detail-stat"><span class="ds-icon">❄️</span><span class="ds-label">Ativação da nevasca</span>'+
          '<b>'+fmt1(d.stats.activation)+'s</b></div>'+
        '<div class="detail-stat"><span class="ds-icon">🐌</span><span class="ds-label">Desaceleração</span>'+
          '<b>'+fmt1(d.stats.slowPct).replace(",0","")+'%'+gain(d.stats.slowPct,d.next&&d.next.slowPct,fmt1)+'</b></div>'+
        '<div class="detail-stat"><span class="ds-icon">🧊</span><span class="ds-label">Geladura / tique</span>'+
          '<b>'+fmt1(d.stats.frostDmg)+gain(d.stats.frostDmg,d.next&&d.next.frostDmg,fmt1)+'</b></div>'
        :"")+
    '</div>';
  },
  actionsHTML:function(d){
    var mainBtn, upBtn;
    if(!d.state.unlocked){
      mainBtn=this.kind==="hero"
        ?(d.hero.rarity==="raro"
          ?'<button class="btn green detail-action" id="detailMainBtn" '+(META.gems<d.hero.price?"disabled":"")+'>Desbloquear · 💎 '+d.hero.price+'</button>'
          :d.hero.rarity==="lendario"
          ?'<button class="btn green detail-action" id="detailMainBtn">🧩 Juntar peças no Passe</button>'
          :'<button class="btn green detail-action" id="detailMainBtn">🧰 Ver onde conseguir</button>')
        :SPECIES[this.idx]&&SPECIES[this.idx].eventOnly
          ?'<button class="btn green detail-action" id="detailMainBtn">🎪 Ganhar no Evento</button>'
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
           (d.inDeck?"✓ Herói do Deck "+(META.activeDeck+1)
                    :"⭐ Usar no Deck "+(META.activeDeck+1))+
           (d.heroDecks&&d.heroDecks.length
             ?'<br><span>nos decks '+d.heroDecks.join(", ")+'</span>':"")+'</button>';
      var missing=[];
      if(d.state.level<COLLECTION_MAX){
        if(d.state.copies<d.need)missing.push("faltam "+formatNumber(d.need-d.state.copies)+" cópias");
        if(META.coins<d.cost)missing.push("faltam 🪙 "+formatNumber(d.cost-META.coins));
      }
      upBtn='<button class="btn detail-action" id="detailUpgradeBtn" '+(this.canUpgrade(d)?"":"disabled")+'>'+
        (d.state.level>=COLLECTION_MAX?"⭐ Nível máximo (15)":
          "⬆ Atualizar p/ Nv. "+(d.state.level+1)+"<br><span>🪙 "+formatNumber(d.cost)+" · "+formatNumber(d.need)+" cópias"+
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
    if(this.kind==="species"&&isAlignmentSpecies(this.idx))body+='<p>'+mewtwoText()+'</p>';
    if(this.kind==="species"&&isFurySpecies(this.idx))body+='<p>'+furyText()+'</p>';
    if(this.kind==="species"&&isBlessSpecies(this.idx))body+='<p>'+blessText()+'</p>';
    if(this.kind==="species"&&isBlizzardSpecies(this.idx))body+='<p>'+articunoText()+'</p>';
    if(this.kind==="species"&&isMimicSpecies(this.idx))body+='<p>'+mimicText()+'</p>';
    if(this.kind==="species"&&isHarlequinSpecies(this.idx))body+='<p>'+harlequinText()+'</p>';
    if(this.kind==="species"&&isEngineerSpecies(this.idx))body+='<p>'+engineerText()+'</p>';
    if(this.kind==="species"&&isZapdosSpecies(this.idx))body+='<p>'+zapdosText()+'</p>';
    if(this.kind==="species"&&isSummonerSpecies(this.idx))body+='<p>'+xerneasText()+'</p>';
    if(this.kind==="species"&&isGiratinaSpecies(this.idx))body+='<p>'+giratinaText()+'</p>';
    if(this.kind==="species"&&isPhoenixSpecies(this.idx))body+='<p>'+phoenixText()+'</p>';
    if(this.kind==="species"&&isGenesectSpecies(this.idx))body+='<p>'+genesectText()+'</p>';
    return expandBoxHTML("✨ Habilidade completa · "+d.ability,body,true);
  },
  heroPuzzleHTML:function(d){
    if(this.kind!=="hero"||d.hero.rarity!=="lendario")return "";
    var prog=heroPiecesProgress(d.hero);
    var src=imgSrc(d.hero.dex);
    var complete=prog.pieces>=100;
    var cells="";
    for(var i=0;i<100;i++){
      var col=i%10,row=Math.floor(i/10);
      var filled=i<prog.pieces;
      /* Completo (100/100): a imagem inteira vai no fundo da
         grade e as células ficam só com a borda — antes, as
         partes transparentes da sprite pareciam peças faltando. */
      cells+=complete
        ?'<span class="hero-puzzle-cell filled"></span>'
        :'<span class="hero-puzzle-cell'+(filled?" filled":"")+
          '" style="background-image:url('+src+');'+
          'background-position:'+(col*100/9)+'% '+(row*100/9)+'%"></span>';
    }
    return '<section class="hero-puzzle" aria-label="Quebra-cabeça de '+
      d.hero.name+': '+prog.pieces+' de 100 peças">'+
      '<div class="hero-puzzle-head"><b>🧩 Quebra-cabeça do '+d.hero.name+'</b>'+
      '<span>'+prog.pieces+'/100 peças</span></div>'+
      '<div class="hero-puzzle-grid'+(complete?" complete":"")+'"'+
      (complete?' style="background-image:url('+src+')"':"")+'>'+cells+'</div>'+
      '<div class="level-track hero-puzzle-track"><div class="level-fill" style="width:'+
      prog.pieces+'%"></div></div>'+
      '<p>'+(prog.unlocked
        ?"✓ Herói desbloqueado! Peças novas vão para o banco ("+prog.bank+
         "/20) e a cada 20 viram 1 cópia para subir o nível."
        :"Junte <b>100 peças</b> para desbloquear. Passe de Batalha: <b>+15/mês</b> "+
         "(3 nos níveis 5, 10, 15, 20 e 25) · Arena 10: <b>+20</b> · "+
         "Baú Mestre: <b>+5</b> quando sai herói lendário.")+
      '</p></section>';
  },
  cardTabHTML:function(d){
    var st=d.state;
    var pct=st.level>=COLLECTION_MAX?100:Math.min(100,st.copies/d.need*100);
    return '<div class="detail-hero r-'+d.rarity+(st.unlocked?"":" locked")+(d.form?" form-active":"")+'"'+
        (d.form?' style="box-shadow:inset 0 0 0 3px '+d.form.fx.aura+',0 0 24px '+d.form.fx.aura+'"':'')+'>'+
        '<button class="detail-arrow left" id="detailPrev" aria-label="Carta anterior">‹</button>'+
        '<button class="detail-arrow right" id="detailNext" aria-label="Próxima carta">›</button>'+
        '<h2>'+d.name+'</h2>'+
        '<p class="detail-rarity">'+(d.rarity==="lendario"?"👑 ":"")+
          (this.kind==="hero"?d.rarityLabel:"Carta "+d.rarityLabel.toLowerCase())+
          " · "+d.category+" · "+typesLabel(d.types)+
          (this.kind==="species"?' · ⚔️ Arena '+speciesArena(this.idx):'')+
          (d.form?' · forma de talento':'')+'</p>'+
        '<img class="detail-img" src="'+d.img+'" alt="'+d.name+'">'+
        (this.kind==="species"?talentStonesHTML(st,this.idx,"detail-stones"):"")+
        '<div class="detail-level-row">'+
          '<span class="detail-level-badge">Coleção<br><b>Nv. '+st.level+'</b></span>'+
          '<div class="detail-copies"><div class="level-track"><div class="level-fill" style="width:'+pct+'%"></div></div>'+
          '<span>'+(st.level>=COLLECTION_MAX?"Nível máximo ⭐ (15)":formatNumber(st.copies)+"/"+formatNumber(d.need)+" cópias para o Nv. "+(st.level+1))+'</span></div>'+
        '</div>'+
      '</div>'+
      this.heroPuzzleHTML(d)+
      this.statTilesHTML(d)+
      this.abilityBoxHTML(d)+
      (this.kind==="hero"
        ?expandBoxHTML("🔒 Onde conseguir",
          '<p>'+heroObtainText(d.hero)+'</p>',false)
        :expandBoxHTML("🔒 Onde conseguir",
          '<p>'+speciesObtainText(this.idx)+'</p>',false))+
      (d.next?(this.kind==="species"&&isZapdosSpecies(this.idx)
        ?'<p class="detail-up-note">Recompensa por atualização: <b>⚔️ +32 de dano</b>, <b>⚡ +42 de dano por carga</b> e <b>⭐ +0,5% de recarga do herói</b></p>'
        :this.kind==="species"&&isSummonerSpecies(this.idx)
        ?'<p class="detail-up-note">Recompensa por atualização: <b>⚔️ +22 de dano</b>, <b>🦌 −1s de recarga da Substituição</b> e <b>⭐ +0,5% de recarga do herói</b></p>'
        :this.kind==="species"&&isGiratinaSpecies(this.idx)
        ?'<p class="detail-up-note">Recompensa por atualização: <b>⚔️ +18 de dano</b>, <b>👑 +6 de bônus</b> e <b>⭐ +0,5% de recarga do herói</b></p>'
        :this.kind==="species"&&isPhoenixSpecies(this.idx)
        ?'<p class="detail-up-note">Recompensa por atualização: <b>⚔️ +45 de dano</b>, <b>👑 +16 de bônus</b> e <b>⭐ +0,5% de recarga do herói</b></p>'
        :this.kind==="species"&&isBlizzardSpecies(this.idx)
        ?'<p class="detail-up-note">Recompensa por atualização: <b>⚔️ +20% de dano</b>, <b>🐌 +0,5% de desaceleração</b>, <b>🧊 +3 de geladura</b> e <b>⭐ +0,5% de recarga do herói</b></p>'
        :'<p class="detail-up-note">Recompensa por atualização: <b>⚔️ +12% de dano</b> permanente</p>')
             :'<p class="detail-up-note">⭐ Coleção no nível máximo</p>')+
      '<p class="detail-up-note">⚔️ Crítico da conta: <b>'+
      formatNumber(accountCrit())+'%</b> · esta '+(this.kind==="hero"?"herói":"carta")+
      ' contribui <b>+'+(this.kind==="hero"
        ?accountCritForHero(d.hero,st.level,st.unlocked)
        :accountCritForCard(d.rarity,st.level,st.unlocked))+'%</b></p>'+
      this.actionsHTML(d);
  },
  attrsTabHTML:function(d){
    var st=d.state;
    var tile=function(icon,label,value,cls){
      return '<div class="attr-tile '+(cls||"")+'"><span class="attr-icon">'+icon+'</span><span class="attr-body"><span class="attr-label">'+label+':</span><b>'+value+'</b></span></div>';
    };
    var gain=function(cur,nxt){
      return nxt?' <span class="stat-gain">+'+fmt1(nxt-cur)+'</span>':"";
    };
    if(this.kind==="hero"){
      return '<div class="detail-info-head"><img src="'+d.img+'" alt=""><div>'+
          '<h2>📊 Atributos do herói</h2><p>'+d.name+' · Coleção Nv. '+st.level+
          (d.next?' · ganho do Nv. '+(st.level+1)+' em verde':" · nível máximo")+'</p></div></div>'+
        '<div class="attr-grid">'+
          tile(TYPES[d.type].icon,"Tipo",typesLabel(d.types),"hot")+
          tile("🏷️","Categoria",d.category,"hot")+
          tile(heroRarity(d.hero).icon,"Raridade",heroRarityText(d.hero)+" · poder "+d.stats.power,"hot")+
          tile("⭐","Dano da habilidade","≈ "+fmt1(d.stats.dmg)+gain(d.stats.dmg,d.next&&d.next.dmg),"hot")+
          tile("⏱️","Recarga da habilidade",fmt1(d.stats.cd)+"s","hot")+
          tile("🎯","Crítico da habilidade",Math.round((d.stats.critChance||0)*100)+"% (dano ×1,8)","hot")+
          tile("🚫","Ataque constante","Não tem","hot")+
        '</div>'+this.actionsHTML(d);
    }
    return '<div class="detail-info-head"><img src="'+d.img+'" alt=""><div>'+
        '<h2>📊 Atributos</h2><p>'+d.name+' · Coleção Nv. '+st.level+
        (d.next?' · ganho do Nv. '+(st.level+1)+' em verde':" · nível máximo")+'</p></div></div>'+
      '<div class="attr-grid">'+
        tile(TYPES[d.type].icon,"Tipo",typesLabel(d.types),"hot")+
        tile("🏷️","Categoria",d.category,"hot")+
        tile("🎯","Alvo",d.stats.targeting,"hot")+
        tile("⚔️","Dano",fmt1(d.stats.dmg)+gain(d.stats.dmg,d.next&&d.next.dmg),"hot")+
        tile("⏱️","Intervalo de ataque",fmt1(1/d.stats.rate)+"s","hot")+
        (isSwapSpecies(this.idx)?tile("🔮","Recarga da troca",SWAP_COOLDOWN+"s · 0 de mana","hot"):"")+
        (isFurySpecies(this.idx)?tile("🔥","Recarga do Sacrifício","24s","hot"):"")+
        (isHarlequinSpecies(this.idx)?tile("🃏","Redução da cópia","−"+Math.round(mrMimeStats(st.level).copyReduction*100)+"% de dano","hot"):"")+
        (isGiratinaSpecies(this.idx)?tile("👻","Projéteis","1 a 4 pela fusão · ricochete 4× a 40%","hot"):"")+
        (isGiratinaSpecies(this.idx)?tile("🌌","Total de classes","20: +60% · 35: Origem +100% extra","hot"):"")+
        (isPhoenixSpecies(this.idx)?tile("🔥","Cone de fogo","Vizinhos 55% · queimadura contínua","hot"):"")+
        (isPhoenixSpecies(this.idx)?tile("🥚","Ovo e partículas","Fusão gera Ovo · Mana Power-up: 2 Ovos","hot"):"")+
        (isEngineerSpecies(this.idx)?tile("🧲","Vínculo","+"+fmt1(magnemiteStats(st.level).linkPct*100).replace(",0","")+"% de dano por vínculo","hot"):"")+
        (isZapdosSpecies(this.idx)?tile("⚡","Dano por carga",fmt1(d.stats.chargeDmg)+gain(d.stats.chargeDmg,d.next&&d.next.chargeDmg),"hot"):"")+
        (isZapdosSpecies(this.idx)?tile("🔋","Máximo de cargas","1 a 7 (pela fusão)","hot"):"")+
        (isVampireSpecies(this.idx)?tile("🦇","Intervalo de ativação (mordida)",fmt1(d.stats.biteInterval)+"s"+(d.next&&d.next.biteInterval<d.stats.biteInterval?' <span class="stat-gain">−0,1s</span>':""),"hot"):"")+
        (isVampireSpecies(this.idx)?tile("✨","Gera mana","5% / 2 por mordida","hot"):"")+
        (isMonkSpecies(this.idx)?tile("🧘","Aum. dano c/ Incremento",fmt1(d.stats.incrementPct*100)+"%"+(d.next?' <span class="stat-gain">+2,5%</span>':""),"hot"):"")+
        (isMonkSpecies(this.idx)?tile("⏱️","Duração do bônus","9s","hot"):"")+
        (isMonkSpecies(this.idx)?tile("↔️","Aum. dano horizontal","200%","hot"):"")+
        (isMonkSpecies(this.idx)?tile("↕️","Aum. vel. ataque vertical","100%","hot"):"")+
        (isMonkSpecies(this.idx)?tile("✦","Aum. dano por interseção","150%","hot"):"")+
        (isMonkSpecies(this.idx)?tile("🔥","Dano de área","25%","hot"):"")+
        (isMonkSpecies(this.idx)?tile("🧘","Recarga do Incremento","7s · sem custo","hot"):"")+
        (isSummonerSpecies(this.idx)?tile("🦌","Recarga da Substituição",d.stats.substitutionCd+"s"+(d.next&&d.next.substitutionCd<d.stats.substitutionCd?' <span class="stat-gain">−1s</span>':""),"hot"):"")+
        (isSummonerSpecies(this.idx)?tile("🌿","Invocação ao fundir","1 unidade · casa vazia","hot"):"")+
        (isGenesectSpecies(this.idx)?tile("🔑","Chave no botão","1 · recarga 20s","hot"):"")+
        (isGenesectSpecies(this.idx)?tile("🔩","Peças por chave","1 · +8,5% dano/peça","hot"):"")+
        tile("💨","Ataques por segundo",fmt1(d.stats.rate)+gain(d.stats.rate,d.next&&d.next.rate),"hot")+
        tile("📏","Alcance",d.shortRange?"Curto ("+d.shortRange+")":"Livre","hot")+
        tile("💥","Crítico",fmt1((d.stats.critChance||0)*100).replace(",0","")+"%","hot")+
        tile("👑","Dano bônus",fmt1(d.stats.bonusDmg||0)+gain(d.stats.bonusDmg,d.next&&d.next.bonusDmg),"hot")+
        tile("⭐","Recarga do herói","−"+fmt1(d.stats.heroCd||0).replace(",0","")+"%"+gain(d.stats.heroCd,d.next&&d.next.heroCd),"hot")+
        (d.stats.activation?tile("❄️","Intervalo de ativação",fmt1(d.stats.activation)+"s","hot"):"")+
        (d.stats.activation?tile("🐌","Desaceleração do alvo",fmt1(d.stats.slowPct).replace(",0","")+"%"+gain(d.stats.slowPct,d.next&&d.next.slowPct),"hot"):"")+
        (d.stats.activation?tile("🧊","Dano de geladura",fmt1(d.stats.frostDmg)+gain(d.stats.frostDmg,d.next&&d.next.frostDmg),"hot"):"")+
        tile("💨","Dano por segundo","≈ "+fmt1(d.stats.dmg*d.stats.rate),"hot")+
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
      ?"Tem <b>talentos</b> em quatro fileiras (coleção Nv. 9/11/13/15): nas três primeiras você escolhe entre dois talentos e pode <b>alternar tocando direto no outro lado</b>, sem confirmar; no <b>Nv. 15 é um talento só</b>, no centro da árvore. "+
        "O <b>símbolo no canto da carta</b> muda a cada fileira liberada: triângulo (Nv. 9), quadrado (Nv. 11), hexágono (Nv. 13) e emblema com asas e coroa (Nv. 15) — na coleção, no deck e no detalhe; em campo ele não aparece. "+
        "O talento do Nv. 15 muda a aparência para <b>"+(d.form?d.form.name:d.paths[0].name)+
        "</b>. Veja na aba Talentos."
      :(this.kind==="hero"
        ?"O herói tem <b>4 habilidades investíveis + Segundo Vento</b>: pontos vêm do nível de coleção (10 no Nv. 1, +7 por nível, até 108 no Nv. 15), a 3ª habilidade abre com 30 pontos investidos, a 4ª com 60 e o Segundo Vento (e o efeito adicional de cada habilidade) com 80. Investir e resetar é grátis fora de batalha — veja na aba Habilidades."
        :"Sem talentos por enquanto — nesta fase só cartas lendárias e alguns épicos têm árvore. A força dele está na habilidade, na categoria e nas sinergias do deck.");
    return '<div class="detail-info-head"><img src="'+d.img+'" alt=""><div>'+
        '<h2>ℹ️ Sobre a unidade</h2><p>'+d.name+" · "+d.rarityLabel+" · "+d.category+'</p></div></div>'+
      this.previewHTML(d)+
      expandBoxHTML(this.kind==="hero"?"⭐ Como o herói age":"🎯 Como ataca · "+d.stats.targeting,
        (this.kind==="hero"?"":'<p>'+d.targetingDesc+'</p>')+'<p>'+this.rangeText(d)+'</p>'+
        '<p>Categoria <b>'+d.category+'</b>: '+d.categoryDesc+'</p>',true)+
      expandBoxHTML("✨ Habilidade · "+d.ability,
        '<p>'+d.abilityDesc+'</p><p>'+d.abilityNumbers+'</p>',true)+
      (d.support?expandBoxHTML("💚 Suporte ao time",'<p>'+d.support+'</p>',true):"")+
      (this.kind==="species"&&isAlignmentSpecies(this.idx)
        ?expandBoxHTML("🧘 Harmonia e Incremento de Mana (Mewtwo)",
          '<p>'+mewtwoText()+'</p>',true):"")+
      (this.kind==="species"&&isFurySpecies(this.idx)
        ?expandBoxHTML("🔥 Fúria Ígnea (cruz do Moltres)",
          '<p>'+furyText()+'</p>',true):"")+
      (this.kind==="species"&&isBlessSpecies(this.idx)
        ?expandBoxHTML("⏰ Bênção do Tempo (fusão do Celebi)",
          '<p>'+blessText()+'</p>',true):"")+
      (this.kind==="species"&&isSwapSpecies(this.idx)
        ?expandBoxHTML("🔮 Teletransporte (troca de lugar do Abra)",
          '<p>'+swapAbilityText()+'</p>',true):"")+
      (this.kind==="species"&&isMimicSpecies(this.idx)
        ?expandBoxHTML("🎭 Mímica (fusão do Mime Jr.)",
          '<p>'+mimicText()+'</p>',true):"")+
      (this.kind==="species"&&isHarlequinSpecies(this.idx)
        ?expandBoxHTML("🃏 Transformar e cartas de baralho (Mew)",
          '<p>'+harlequinText()+'</p>',true):"")+
      (this.kind==="species"&&isEngineerSpecies(this.idx)
        ?expandBoxHTML("🧲 Vínculo Magnético e peças (Magnemite)",
          '<p>'+engineerText()+'</p>',true):"")+
      (this.kind==="species"&&isZapdosSpecies(this.idx)
        ?expandBoxHTML("⚡ Cadeia de Cargas e Professor (Zapdos)",
          '<p>'+zapdosText()+'</p>',true):"")+
      (this.kind==="species"&&isSummonerSpecies(this.idx)
        ?expandBoxHTML("🦌 Invocação, Substituição e Oráculo (Xerneas)",
          '<p>'+xerneasText()+'</p>',true):"")+
      (this.kind==="species"&&isGiratinaSpecies(this.idx)
        ?expandBoxHTML("👻 Projéteis, marcas e forma Origem (Giratina)",
          '<p>'+giratinaText()+'</p>',true):"")+
      (this.kind==="species"&&isGenesectSpecies(this.idx)
        ?expandBoxHTML("🔩 Chaves e peças (Genesect)",
          '<p>'+genesectText()+'</p>',true):"")+
      (this.kind==="species"&&isPhoenixSpecies(this.idx)
        ?expandBoxHTML("🔥 Cone, Ovo e Partículas de Chama (Charizard)",
          '<p>'+phoenixText()+'</p>',true):"")+
      (this.kind==="species"&&isVampireSpecies(this.idx)
        ?expandBoxHTML("🦇 Mordida Vampírica e Lorde (Zubat)",
          '<p>'+zubatText()+'</p>',true):"")+
      (this.kind==="species"&&isBlizzardSpecies(this.idx)
        ?expandBoxHTML("❄️ Tempestade de Neve, Sinal e Rei do Gelo (Articuno)",
          '<p>'+articunoText()+'</p>'+
          '<p>Com a primeira fileira de talentos, o Articuno tem <b>50% de chance de surgir com o Sinal de Gelo ❄️</b>. '+
          'Fundir um Articuno com Sinal com outro Articuno igual dispara os efeitos dos caminhos ativos; '+
          'o Celebi sobre um Articuno com Sinal também dispara. No PvP os efeitos de penalidade mexem no oponente; '+
          'em campanha/cooperativo eles beneficiam você. Na fileira final, um Articuno vira o <b>Rei do Gelo 👑</b> '+
          'após 10s e pulsa a cada 10s.</p>',true):"")+
      (this.kind==="hero"
        ?expandBoxHTML(heroRarity(d.hero).icon+" Raridade e onde conseguir",
          '<p><b>'+heroRarityText(d.hero)+'</b> · poder da habilidade <b>'+d.stats.power+'</b>. '+
          'A força sobe com a raridade: comum &lt; raro &lt; épico &lt; lendário.</p>'+
          '<p>'+heroObtainText(d.hero)+'</p>'+
          (d.hero.weapon?'<p>Arma do herói: <b>'+d.hero.weapon+'</b>.</p>':""),true)+
         expandBoxHTML("🎒 Itens do herói",
          '<p>Equipe e melhore em <b>Menu → Itens do herói</b>. Nível usa cópias iguais + 🔨; raridade exige nível máximo + outra cópia igual.</p>',true)
        :expandBoxHTML("🔀 Evolução / papel e fusão",
          '<p>'+d.evo+'</p>'+
          '<p>'+fusionText()+'</p>'+
          '<p>Na batalha, fusão normal é <b>só entre cartas iguais</b>: arraste uma carta para cima de <b>outra igual, com a mesma forma ao redor</b> (círculo com círculo, triângulo com triângulo, até heptágono com heptágono) e solte — o resultado é uma <b>carta aleatória do seu deck</b> no nível de fusão seguinte, na casa do alvo. <b>Carta diferente ou nível diferente não funde.</b> <b>Clique/toque não funde</b> e <b>carta em campo não se move livremente</b>: casa vazia, carta/forma diferente, heptágono (nível 7, máximo) ou soltar fora cancela e ela volta. Fundir devolve mana (5 + 5% do custo atual de Invocar). Exceções só por habilidade própria de fusão ou reposicionamento, descritas na seção da carta que a tem.</p>'+
          '<p>A carta do deck sobe até o <b>nível 5 de mana na partida</b> pagando mana (100/200/400/800; +38% de dano e +12% de velocidade por nível), separado do nível de coleção e do nível de fusão da unidade.'+
          (isFurySpecies(this.idx)?' <b>Exceção: o Moltres não tem nível de mana</b> — ele usa o Sacrifício Ígneo, as almas e a Fúria.':"")+
          (isMonkSpecies(this.idx)?' <b>Exceção: o Mewtwo não tem nível de mana</b> — tocar na foto dele ativa o Incremento de Mana.':"")+
          (isSummonerSpecies(this.idx)?' <b>Exceção: o Xerneas não tem nível de mana</b> — tocar na foto dele ativa a Substituição.':"")+
          (isGenesectSpecies(this.idx)?' <b>Exceção: o Genesect não tem nível de mana</b> — tocar na foto concede chave e tocar nele em campo gasta a chave em peças.':"")+'</p>',false))+
      (this.kind==="hero"
        ?expandBoxHTML("✦ Habilidades do herói",'<p>'+talentInfo+'</p><p>'+heroSkillsText(d.hero)+'</p>',false)
        :expandBoxHTML("✦ Talentos",'<p>'+talentInfo+'</p>',false))+
      this.actionsHTML(d);
  },
  talentDescHTML:function(desc){
    /* Números em destaque na caixa de descrição, como na referência. */
    return String(desc||"").replace(
      /([+−-]?\d+(?:[.,]\d+)?(?:\s?%|s|×)?)/g,
      '<strong class="talent-num">$1</strong>');
  },
  talentInfoHeadHTML:function(d){
    return '<div class="talent-info-head">'+
      '<span class="talent-info-thumb r-'+d.rarity+'">'+
        '<img src="'+d.img+'" alt=""></span>'+
      '<div class="talent-info-title"><h2>Info</h2><p>Talentos</p></div>'+
      '<span class="talent-info-spacer" aria-hidden="true"></span></div>';
  },
  talentNodeHTML:function(d,def){
    var status=talentStatus(d.state,def,d.defs);
    var selected=this.selectedTalentId===def.id;
    var stateTxt=status.state==="active"?"ativo":
      status.state==="available"?"pronto para liberar":
      status.state==="locked"?"bloqueado":"";
    var iconInner=def.kind==="form"&&def.form
      ?'<img class="talent-form-img" src="'+imgSrc(def.form.dex,def.form.chibiKey)+'" alt="">'
      :'<span class="talent-node-glyph">'+def.icon+'</span>';
    var lock=status.state==="locked"
      ?'<span class="talent-lock" aria-hidden="true">🔒</span>':"";
    return '<button type="button" class="talent-node v3 '+def.kind+' '+def.side+' '+status.state+
      (selected?" selected":"")+'" data-talent="'+def.id+'" '+
      'aria-label="Talento '+def.name+'. '+def.desc+' '+stateTxt+'"'+
      (selected?' aria-current="true"':"")+'>'+
      '<span class="talent-node-icon">'+iconInner+lock+
        (def.row===4?'<span class="talent-final-level" aria-hidden="true">'+
          talentSymbolSVG(4,15)+'</span>':"")+'</span>'+
      '<b>'+def.name+'</b>'+
    '</button>';
  },
  talentDetailHTML:function(d,def){
    if(!def)return "";
    var status=talentStatus(d.state,def,d.defs);
    var action="";
    if(status.state==="available")
      action='<button type="button" class="btn green talent-unlock-btn" id="talentUnlockBtn">'+
        'Liberar · '+def.cost+' '+coreName(def.element)+'</button>';
    else
      action='<span class="talent-status-pill '+status.state+'">'+
        (status.state==="active"?"✓ Ativo":
         status.state==="switchable"?"Toque para ativar":
         "🔒 "+status.reason)+'</span>';
    return '<section class="talent-desc-box" aria-live="polite">'+
      '<div class="talent-desc-head"><b>'+def.name+'</b></div>'+
      '<div class="talent-desc-sub"><span class="talent-desc-meta">'+
        coreIconHTML(def.element,"core-sm")+' '+def.cost+' '+
        coreName(def.element)+' · você tem '+coreCount(def.element)+
        '</span>'+action+'</div>'+
      '<p>'+this.talentDescHTML(def.desc)+'</p>'+
      (def.row===4&&typeof isFurySpecies==="function"&&isFurySpecies(this.idx)
        ?'<div class="moltres-forms">'+
          [["146-supreme","Talento máximo"],["146-supreme-fury","Fúria (cercado)"],
           ["146-supreme-demon","20 almas · 15 c/ talento"]].map(function(f){
            return '<span><img src="'+imgSrc(146,f[0])+'" alt=""><small>'+f[1]+'</small></span>';
          }).join("")+'</div>':"")+
      '</section>';
  },

  heroSkillFmt:function(param,value){
    if(param.fmt==="pct")return fmt1(value).replace(",0","")+"%";
    if(param.fmt==="sec")return fmt1(value).replace(",0","")+"s";
    return fmt1(value).replace(",0","");
  },
  heroSkillsTabHTML:function(d){
    var st=d.state, self=this;
    var defs=heroSkillDefs(d.hero);
    var invested=heroSkillsInvested(st.skills);
    var total=heroSkillPoints(st.level);
    var free=total-invested;
    if(this.selectedHeroSkill<0||this.selectedHeroSkill>=defs.length)
      this.selectedHeroSkill=0;
    var skill=defs[this.selectedHeroSkill];
    var unlocked=heroSkillUnlocked(skill,invested);
    var params=skill.params.map(function(param){
      var pts=heroSkillParamPoints(st.skills,skill.id,param.id);
      var cur=heroSkillParamValue(param,pts);
      var nxt=pts<param.max?heroSkillParamValue(param,pts+1):null;
      var can=unlocked&&st.unlocked&&free>0&&pts<param.max&&!param.fixed;
      var pips="";
      if(!param.fixed){
        pips='<span class="hero-skill-pips" aria-hidden="true">';
        for(var i=0;i<param.max;i++)
          pips+='<i class="'+(i<pts?"on":"")+'"></i>';
        pips+='</span>';
      }
      return '<div class="hero-skill-param'+(pts>=param.max&&!param.fixed?" maxed":"")+'">'+
        '<span class="hsp-icon">'+param.icon+'</span>'+
        '<span class="hsp-body"><b>'+param.label+'</b>'+pips+'</span>'+
        '<span class="hsp-values"><b>'+self.heroSkillFmt(param,cur)+'</b>'+
          (nxt!==null?' <span class="hsp-next">→ '+self.heroSkillFmt(param,nxt)+'</span>':"")+
          (param.fixed?"":'<small>'+pts+'/'+param.max+'</small>')+'</span>'+
        (param.fixed?"":'<span class="hsp-btns">'+
          '<button type="button" class="btn small green" data-hero-invest="'+
            skill.id+':'+param.id+':1"'+(can?"":" disabled")+'>Atualizar</button>'+
          '<button type="button" class="btn small" data-hero-invest="'+
            skill.id+':'+param.id+':10"'+(can?"":" disabled")+'>+10</button></span>')+
      '</div>';
    }).join("");
    var icons=defs.map(function(s,i){
      var open=heroSkillUnlocked(s,invested);
      var pts=s.params.reduce(function(a,param){
        return a+heroSkillParamPoints(st.skills,s.id,param.id);
      },0);
      return '<button type="button" class="hero-skill-icon'+
        (i===self.selectedHeroSkill?" on":"")+(open?"":" locked")+
        '" data-hero-skill="'+i+'" aria-label="'+s.name+
        (open?"":", bloqueada, requer "+s.unlockAt+" pontos investidos")+'">'+
        '<span class="hsi-glyph">'+s.icon+'</span>'+
        (open?"":'<span class="hsi-lock">🔒</span>')+
        '<small>'+(s.secondWind?(open?"ativo":s.unlockAt+" pts"):
          pts+" pts")+'</small></button>';
    }).join("");
    var req=!unlocked
      ?'<p class="hero-skill-req">🔒 Requer <b>'+skill.unlockAt+
        ' pontos</b> investidos no total (você tem '+invested+').</p>'
      :skill.unlockAt
        ?'<p class="hero-skill-req open">✓ Desbloqueada ('+skill.unlockAt+
          ' pontos investidos).</p>':"";
    var extra=skill.extra80
      ?'<p class="hero-skill-extra'+(invested>=80?" on":"")+'">'+
        (invested>=80?"✦ Efeito adicional ativo: ":"✦ Com 80 pontos investidos: ")+
        skill.extra80+'</p>':"";
    return '<div class="hero-skills-screen">'+
      '<div class="detail-info-head"><img src="'+d.img+'" alt=""><div>'+
        '<h2>✦ Habilidades do herói</h2><p>'+d.name+' · Coleção Nv. '+
        st.level+' · '+invested+'/'+total+' pontos investidos'+
        (free>0?' · <b>'+free+' livres</b>':"")+'</p></div></div>'+
      '<p class="path-note">Pontos vêm do nível de coleção: <b>10 no Nv. 1, +7 por nível</b> (até 108 no Nv. 15). '+
        'A 3ª habilidade abre com <b>30</b> pontos investidos, a 4ª com <b>60</b> e o Segundo Vento com <b>80</b>. '+
        'Investir e resetar é grátis fora de batalha.'+
        (st.unlocked?"":" <b>Capture o herói para investir.</b>")+'</p>'+
      '<section class="hero-skill-box'+(unlocked?"":" locked")+'">'+
        '<div class="hero-skill-head"><span class="hero-skill-glyph">'+
          skill.icon+'</span><div><h3>'+skill.name+'</h3>'+
          '<small>'+(skill.activable?"Habilidade principal · botão do herói em batalha":
            skill.secondWind?"Passiva especial":"Passiva / condicional")+
          '</small></div></div>'+
        '<p class="hero-skill-desc">'+this.talentDescHTML(skill.desc)+'</p>'+
        req+extra+params+
      '</section>'+
      '<div class="hero-skill-icons" role="tablist">'+icons+'</div>'+
      '<div class="hero-skill-actions">'+
        '<button type="button" class="btn" id="heroSkillResetBtn"'+
          (invested>0?"":" disabled")+'>'+
          (this.resetArmed?"Confirmar reset de pontos?":"↺ Resetar pontos")+
        '</button></div>'+
    '</div>'+this.actionsHTML(d);
  },
  talentsTabHTML:function(d){
    var st=d.state;
    var notice=META.talentNotice
      ?'<p class="path-note talent-notice">'+META.talentNotice+'</p>':"";
    if(!d.hasTalents){
      var who=this.kind==="hero"
        ?"As habilidades do herói ficam na aba Habilidades: 4 investíveis "+
          "com pontos do nível de coleção + Segundo Vento."
        :"Nesta fase, só as cartas <b>lendárias</b> e alguns <b>épicos</b> têm talentos.";
      return '<div class="talent-screen talent-screen-empty">'+
        this.talentInfoHeadHTML(d)+
        '<div class="talent-stage">'+notice+
          '<div class="talent-empty">'+
            '<span class="talent-empty-icon">🌿</span>'+
            '<h3>Sem talentos por enquanto</h3>'+
            '<p>'+who+'</p>'+
            '<p>O '+d.baseName+' continua forte do jeito dele: <b>'+d.ability+'</b> — '+
            d.abilityDesc+'</p>'+
            (d.support?'<p>'+d.support+'</p>':"")+
            '<p>Suba o nível de coleção com cópias (até o Nv. 15) e monte sinergias no deck para ele render ainda mais.</p>'+
          '</div></div>'+
        '<div class="talent-footbar"><p class="talent-board-foot">'+
          d.baseName+' · sem árvore de talentos</p></div></div>'+
        this.actionsHTML(d);
    }
    var self=this;
    var defs=d.defs;
    if(!defs.some(function(x){return x.id===self.selectedTalentId;})){
      var pick=defs.filter(function(x){
        return talentStatus(st,x,defs).state==="available";
      })[0]||defs.filter(function(x){
        return talentStatus(st,x,defs).state==="active";
      })[0]||defs[0];
      this.selectedTalentId=pick?pick.id:null;
    }
    var selectedDef=defs.filter(function(x){return x.id===self.selectedTalentId;})[0];
    var unlocked=talentUnlockedCount(st);
    var branches=TALENT_ROWS.map(function(r){
      var active=talentActiveSide(st,r.row);
      if(r.row===4){
        /* Nv. 15: UM talento só, no centro, com as asinhas dos lados
           e o 15 no meio do nó — igual à referência. */
        var finalDef=defs.filter(function(def){return def.row===4;})[0];
        return '<div class="talent-branch row-4 talent-final-row'+
          (active?" lit-center":"")+'">'+
          '<span class="talent-final-wing left" aria-hidden="true"></span>'+
          self.talentNodeHTML(d,finalDef)+
          '<span class="talent-final-wing right" aria-hidden="true"></span>'+
        '</div>';
      }
      var left=defs.filter(function(def){return def.row===r.row&&def.side==="left";})[0];
      var right=defs.filter(function(def){return def.row===r.row&&def.side==="right";})[0];
      var milestone='<span class="talent-milestone m'+r.row+(active?" lit":"")+
        '" aria-label="Fileira '+r.row+', nível de coleção '+r.reqLevel+
        ', custo '+r.cost+' núcleos do elemento'+(active?", liberada":"")+'">'+
        '<i class="talent-axis" aria-hidden="true"></i>'+
        talentSymbolSVG(r.row,r.reqLevel)+'</span>';
      return '<div class="talent-branch row-'+r.row+
        (active?" lit-"+active:"")+'">'+
        self.talentNodeHTML(d,left)+milestone+self.talentNodeHTML(d,right)+
      '</div>';
    }).join("");
    var spent=talentSpent(st,d.defs);
    var nextRow=TALENT_ROWS[unlocked]||null;
    var coreEl=(defs[0]&&defs[0].element)||"normal";
    var footer=META.talentNotice?META.talentNotice:(unlocked>=4
      ?"🏆 Todas as fileiras liberadas · saldo: "+coreCount(coreEl)+" "+coreName(coreEl)
      :"Os Talentos estarão disponíveis a partir do nível <b>"+
       nextRow.reqLevel+"</b> · custa "+nextRow.cost+" "+coreName(coreEl)+
       " · saldo: "+coreCount(coreEl));
    return '<div class="talent-screen">'+
      this.talentInfoHeadHTML(d)+
      '<div class="talent-stage">'+
        this.talentDetailHTML(d,selectedDef)+
        '<button type="button" class="talent-nav prev" data-talent-step="-1" '+
          'aria-label="Talento anterior">‹</button>'+
        '<button type="button" class="talent-nav next" data-talent-step="1" '+
          'aria-label="Próximo talento">›</button>'+
        '<div class="talent-board lit-rows-'+unlocked+'" role="group" aria-label="Árvore de talentos de '+d.baseName+'">'+
          branches+
        '</div>'+
      '</div>'+
      '<div class="talent-footbar"><p class="talent-board-foot">'+footer+'</p>'+
      (spent>0
        ?'<button class="btn secondary talent-reset" id="talentResetBtn" '+
           'aria-label="Resetar talentos e devolver '+spent+' núcleos do elemento">'+
           (this.resetArmed?"⚠️ Confirmar?":"↩ "+spent+" núcleos")+'</button>'
        :'')+
      '</div></div>';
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
    return '<div class="detail-info-head"><img src="'+d.img+'" alt=""><div>'+
        '<h2>🎒 Itens do Deck '+(META.activeDeck+1)+'</h2><p>'+d.name+
        ' · o mesmo item pode estar em vários decks</p></div></div>'+
      '<p class="path-note">Bônus atuais: <b>'+
      (eq.items.length?equipmentBonusText({bonuses:eq}):"nenhum")+
      '</b></p>'+slots+
      '<button type="button" class="btn green" data-open-hero-items="1">🎒 Abrir itens do herói</button>'+
      this.actionsHTML(d);
  },
  render:function(){
    var d=this.data();
    if(this.kind!=="hero"&&this.tab==="equip")this.tab="card";
    var body=this.tab==="attrs"?this.attrsTabHTML(d):
             this.tab==="talents"?(this.kind==="hero"?this.heroSkillsTabHTML(d):this.talentsTabHTML(d)):
             this.tab==="equip"?this.equipmentTabHTML(d):
             this.tab==="info"?this.infoTabHTML(d):this.cardTabHTML(d);
    var el=$("cardDetailBody");
    var scrollTop=el.scrollTop||0;
    el.innerHTML=body;
    el.scrollTop=scrollTop;
    $("cardDetailTabs").innerHTML=
      '<button class="detail-tab'+(this.tab==="card"?" on":"")+'" data-detail-tab="card">🎴<span>Carta</span></button>'+
      '<button class="detail-tab'+(this.tab==="attrs"?" on":"")+'" data-detail-tab="attrs">📊<span>Atributos</span></button>'+
      '<button class="detail-tab detail-tab-talents'+(this.tab==="talents"?" on":"")+'" data-detail-tab="talents">'+
        (this.kind==="hero"
          ?"<span>Habilidades "+heroSkillsInvested(d.state.skills)+"/"+
            heroSkillPoints(d.state.level)+"</span>"
          :"<span>Talentos"+(d.hasTalents?" "+talentUnlockedCount(d.state)+"/4":"")+"</span>")+
        '</button>'+
      (this.kind==="hero"
        ?'<button class="detail-tab'+(this.tab==="equip"?" on":"")+'" data-detail-tab="equip">🎒<span>Equip.</span></button>':"")+
      '<button class="detail-tab'+(this.tab==="info"?" on":"")+'" data-detail-tab="info">ℹ️<span>Info</span></button>';
    $("cardDetailTabs").classList.toggle("tabs-5",this.kind==="hero");
    this.bind(d);
  },
  bind:function(d){
    var self=this;
    /* 2.55: NUNCA agir sobre o `d` capturado no render. Entre o
       render e o clique, uma sincronização pode importar o save
       e trocar META.cards/heroes por objetos novos; agir no
       objeto velho cobra recurso global sem gravar o efeito
       (foi o Celebi: 54 núcleos → 0 sem liberar). Todo clique
       relê o estado vivo na hora. */
    var fresh=function(){return self.data();};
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
      var d=fresh();
      if(self.kind==="species"){
        if(!d.state.unlocked){self.close();showTab(SPECIES[self.idx]&&SPECIES[self.idx].eventOnly?"event":"chests");return;}
        toggleDeck(self.idx);
      }else{
        if(!d.state.unlocked){
          if(d.hero.rarity==="lendario"){self.close();showTab("pass");return;}
          if(d.hero.rarity!=="raro"){self.close();showTab("chests");return;}
          if(META.gems<d.hero.price)return;
          META.gems-=d.hero.price; d.state.unlocked=true;
          setDeckHero(d.hero.id);
          toast("🎉 "+d.hero.name+" desbloqueado no Deck "+(META.activeDeck+1)+"!"); sfx("chest");
          renderMeta(); SaveManager.persistLocal();
        }else if(deckHeroId()!==d.hero.id){
          setDeckHero(d.hero.id);
          toast("⭐ "+d.hero.name+" é o herói do Deck "+(META.activeDeck+1)+"!");
          sfx("coin");
          renderMeta(); SaveManager.persistLocal();
        }
      }
      self.render();
    });
    var up=$("detailUpgradeBtn");
    if(up)up.addEventListener("click",function(){
      if(self.kind==="species")upgradeCard(self.idx);
      else upgradeHero(fresh().hero.id);
      self.render();
    });
    var resetBtn=$("talentResetBtn");
    if(resetBtn)resetBtn.addEventListener("click",function(){
      if(!self.resetArmed){self.resetArmed=true;self.render();return;}
      self.resetArmed=false;
      var d=fresh();
      if(resetTalents(d.state,d.defs,d.baseName)){
        renderMeta(); self.render();
        SaveManager.persistLocal();
      }
    });
    $("cardDetailBody").querySelectorAll("[data-talent]").forEach(function(b){
      b.addEventListener("click",function(){
        $("cardDetailBody").scrollTop=0;
        self.selectedTalentId=b.getAttribute("data-talent");
        self.resetArmed=false;
        /* Fileira já liberada: tocar no outro lado alterna na hora,
           sem confirmar. Ativo/bloqueado só mostra a descrição;
           liberar fileira nova continua pelo botão do topo. */
        var d=fresh();
        var def=d.defs.filter(function(x){return x.id===self.selectedTalentId;})[0];
        if(def&&talentStatus(d.state,def,d.defs).state==="switchable"&&
           unlockTalent(d.state,def,d.defs,d.baseName)){
          renderMeta();
          SaveManager.persistLocal();
        }
        self.render();
      });
    });
    $("cardDetailBody").querySelectorAll("[data-talent-step]").forEach(function(b){
      b.addEventListener("click",function(){
        var d=fresh();
        if(!d.defs.length)return;
        var i=d.defs.findIndex(function(x){return x.id===self.selectedTalentId;});
        var dir=+b.getAttribute("data-talent-step")||1;
        i=((i<0?0:i)+dir+d.defs.length)%d.defs.length;
        self.selectedTalentId=d.defs[i].id;
        self.resetArmed=false;
        $("cardDetailBody").scrollTop=0;
        self.render();
      });
    });
    $("cardDetailBody").querySelectorAll("[data-equip]").forEach(function(b){
      b.addEventListener("click",function(){
        var d=fresh();
        if(equipItem(d.hero.id,+b.getAttribute("data-equip"))){
          var it=equipmentByUid(+b.getAttribute("data-equip"));
          toast("🎒 Equipado em "+d.name+"!");
          sfx("coin");renderMeta();self.render();SaveManager.persistLocal();
        }
      });
    });
    $("cardDetailBody").querySelectorAll("[data-unequip]").forEach(function(b){
      b.addEventListener("click",function(){
        unequipItem(fresh().hero.id,b.getAttribute("data-unequip"));
        renderMeta();self.render();SaveManager.persistLocal();
      });
    });

    $("cardDetailBody").querySelectorAll("[data-open-hero-items]").forEach(function(b){
      b.addEventListener("click",function(){self.close();showTab("items");});
    });
    $("cardDetailBody").querySelectorAll("[data-hero-skill]").forEach(function(b){
      b.addEventListener("click",function(){
        self.selectedHeroSkill=+b.getAttribute("data-hero-skill")||0;
        self.resetArmed=false;
        self.render();
      });
    });
    $("cardDetailBody").querySelectorAll("[data-hero-invest]").forEach(function(b){
      b.addEventListener("click",function(){
        var parts=b.getAttribute("data-hero-invest").split(":");
        var d=fresh();
        var res=investHeroSkill(d.hero,d.state,parts[0],parts[1],+parts[2]||1);
        if(res.ok){
          sfx("coin"); renderMeta(); SaveManager.persistLocal();
        }else if(res.reason)toast("✦ "+res.reason);
        self.render();
      });
    });
    var heroResetBtn=$("heroSkillResetBtn");
    if(heroResetBtn)heroResetBtn.addEventListener("click",function(){
      if(!self.resetArmed){self.resetArmed=true;self.render();return;}
      self.resetArmed=false;
      var had=resetHeroSkills(fresh().state);
      if(had>0)toast("↺ "+had+" pontos devolvidos");
      renderMeta(); SaveManager.persistLocal(); self.render();
    });
    var unlockBtn=$("talentUnlockBtn");
    if(unlockBtn)unlockBtn.addEventListener("click",function(){
      /* Trava o botão no primeiro clique: clique repetido/resgate
         no mesmo nó não pode cobrar de novo. */
      if(unlockBtn.disabled)return;
      unlockBtn.disabled=true;
      var d=fresh();
      var def=d.defs.filter(function(x){return x.id===self.selectedTalentId;})[0];
      if(def&&unlockTalent(d.state,def,d.defs,d.baseName)){
        self.resetArmed=false;
        renderMeta(); self.render();
        SaveManager.persistLocal();
      }else{
        /* Não liberou (ex.: saldo mudou na sincronização):
           redesenha com o estado vivo em vez de deixar o botão
           travado ou cobrando de novo no clique seguinte. */
        self.render();
      }
    });
  }
};
$("closeCardDetailBtn").addEventListener("click",function(){CardDetail.close();});
$("cardDetailOverlay").addEventListener("click",function(ev){
  if(ev.target===this)CardDetail.close();
});
