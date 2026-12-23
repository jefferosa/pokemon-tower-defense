/* Detalhe da carta (estilo Rush Royale): tocar numa carta da coleção ou
   num herói abre esta tela com imagem grande, nível/cópias, atributos
   com o ganho do próximo nível, botão de subir o nível (Atualizar),
   aba de atributos e aba de talentos liberados com Fragmentos. */

function fmt1(n){return (Math.round(n*10)/10).toString().replace(".",",");}
function speciesDisplayStats(idx,level){
  var sp=SPECIES[idx], tb=talentBonuses(idx);
  return {
    dmg: sp.dmg*levelMul(level)*tb.dmgMul,
    rate: sp.rate*tb.rateMul,
    range: Math.round(sp.range*1.08+tb.rangeAdd),
    abilityMul: tb.abilityMul, mastery: tb.mastery, critChance: tb.critChance
  };
}
function heroDisplayStats(hero,level){
  var tb=heroTalentBonuses(hero.id);
  return {
    dmg: hero.dmg*levelMul(level)*tb.dmgMul,
    rate: hero.rate*tb.rateMul,
    range: Math.round(hero.range*1.1+tb.rangeAdd),
    cd: hero.cd*tb.cdMul,
    abilityMul: tb.abilityMul, critChance: tb.critChance
  };
}
/* Números da habilidade exclusiva de cada tipo (já com talentos). */
function abilityDetailText(idx){
  var sp=SPECIES[idx], st=speciesDisplayStats(idx,META.cards[idx].level);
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
    default: return sp.desc;
  }
}

var CardDetail={
  kind:"species", idx:0, heroId:"pikachu", tab:"card",
  openSpecies:function(idx){this.kind="species";this.idx=idx;this.tab="card";this.show();},
  openHero:function(id){this.kind="hero";this.heroId=id;this.tab="card";this.show();},
  show:function(){$("cardDetailOverlay").classList.add("show");this.render();},
  close:function(){$("cardDetailOverlay").classList.remove("show");},
  step:function(dir){
    if(this.kind==="species"){
      this.idx=(this.idx+dir+SPECIES.length)%SPECIES.length;
    }else{
      var i=HEROES.findIndex(function(h){return h.id===CardDetail.heroId;});
      this.heroId=HEROES[(i+dir+HEROES.length)%HEROES.length].id;
    }
    this.render();
  },
  /* Dados normalizados da carta aberta (Pokémon ou herói). */
  data:function(){
    if(this.kind==="species"){
      var sp=SPECIES[this.idx], st=META.cards[this.idx];
      var stats=speciesDisplayStats(this.idx,st.level);
      var next=st.level<10?speciesDisplayStats(this.idx,st.level+1):null;
      return {
        name:sp.names[0], rarity:sp.rarity, rarityLabel:RARITY_LABEL[sp.rarity],
        type:sp.type, img:imgSrc(sp.dex[st.unlocked?(st.level>=7?2:st.level>=4?1:0):0]),
        state:st, stats:stats, next:next, ability:sp.ability,
        abilityDesc:sp.desc, abilityNumbers:abilityDetailText(this.idx),
        evo:sp.names.join(" → "), defs:talentDefsFor(sp),
        need:copiesToNext(st.level), cost:upgradeCoinCost(st.level),
        inDeck:META.deck.indexOf(this.idx)>=0
      };
    }
    var hero=heroById(this.heroId), hst=META.heroes[hero.id];
    var hstats=heroDisplayStats(hero,hst.level);
    var hnext=hst.level<10?heroDisplayStats(hero,hst.level+1):null;
    return {
      name:hero.name, rarity:"heroi", rarityLabel:"Herói", type:hero.type,
      img:imgSrc(hero.dex), state:hst, stats:hstats, next:hnext,
      ability:hero.ability, abilityDesc:hero.desc,
      abilityNumbers:"Recarga de "+fmt1(hstats.cd)+"s na batalha"+(hstats.abilityMul>1?" · dano da habilidade +"+Math.round((hstats.abilityMul-1)*100)+"% (talentos)":"")+".",
      evo:"Herói · fica ao lado do cristal", defs:heroTalentDefs(hero),
      need:heroCopiesToNext(hst.level), cost:upgradeCoinCost(hst.level)*2,
      inDeck:META.heroId===hero.id, hero:hero
    };
  },
  canUpgrade:function(d){
    return d.state.unlocked&&d.state.level<10&&d.state.copies>=d.need&&META.coins>=d.cost;
  },
  statTilesHTML:function(d){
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
      '<div class="detail-stat"><span class="ds-icon">🎯</span><span class="ds-label">Alcance</span>'+
        '<b>'+d.stats.range+'</b></div>'+
      '<div class="detail-stat"><span class="ds-icon">✨</span><span class="ds-label">'+d.ability+'</span>'+
        '<b class="ds-ability">'+d.abilityNumbers+'</b></div>'+
    '</div>';
  },
  actionsHTML:function(d){
    var mainBtn, upBtn;
    if(!d.state.unlocked){
      mainBtn=this.kind==="hero"
        ?'<button class="btn green detail-action" id="detailMainBtn" '+(META.gems<d.hero.price?"disabled":"")+'>Desbloquear · 💎 '+d.hero.price+'</button>'
        :'<button class="btn green detail-action" id="detailMainBtn">🧰 Capturar em baús/loja</button>';
      upBtn='<button class="btn detail-action" disabled>Atualizar<br><span>🔒 bloqueado</span></button>';
    }else{
      mainBtn=this.kind==="species"
        ?'<button class="btn '+(d.inDeck?"secondary":"green")+' detail-action" id="detailMainBtn">'+
           (d.inDeck?"✓ No deck — remover":"➕ Usar no deck")+'</button>'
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
  cardTabHTML:function(d){
    var st=d.state;
    var pct=st.level>=10?100:Math.min(100,st.copies/d.need*100);
    return '<div class="detail-hero r-'+d.rarity+(st.unlocked?"":" locked")+'">'+
        '<button class="detail-arrow left" id="detailPrev" aria-label="Carta anterior">‹</button>'+
        '<button class="detail-arrow right" id="detailNext" aria-label="Próxima carta">›</button>'+
        '<h2>'+d.name+'</h2>'+
        '<p class="detail-rarity">Carta '+d.rarityLabel.toLowerCase()+' · '+TYPES[d.type].icon+" "+TYPES[d.type].label+'</p>'+
        '<img class="detail-img" src="'+d.img+'" alt="'+d.name+'">'+
        '<div class="detail-level-row">'+
          '<span class="detail-level-badge">Coleção<br><b>Nv. '+st.level+'</b></span>'+
          '<div class="detail-copies"><div class="level-track"><div class="level-fill" style="width:'+pct+'%"></div></div>'+
          '<span>'+(st.level>=10?"Nível máximo ⭐":st.copies+"/"+d.need+" cópias para o Nv. "+(st.level+1))+'</span></div>'+
        '</div>'+
      '</div>'+
      this.statTilesHTML(d)+
      (d.next?'<p class="detail-up-note">Recompensa por atualização: <b>⚔️ +12% de dano</b> permanente</p>'
             :'<p class="detail-up-note">⭐ Coleção no nível máximo</p>')+
      this.actionsHTML(d);
  },
  attrsTabHTML:function(d){
    var st=d.state, unlockedTalents=(st.talents||[]).length;
    var tile=function(icon,label,value,cls){
      return '<div class="attr-tile '+(cls||"")+'"><span class="attr-label">'+icon+" "+label+'</span><b>'+value+'</b></div>';
    };
    return '<div class="detail-info-head"><h2>Info</h2><p>Atributos</p></div>'+
      '<div class="attr-grid">'+
        tile(TYPES[d.type].icon,"Tipo",TYPES[d.type].label)+
        tile("🎯","Alvo","Primeiro")+
        tile("⚔️","Dano",fmt1(d.stats.dmg)+(d.next?' <span class="stat-gain">+'+fmt1(d.next.dmg-d.stats.dmg)+'</span>':""),"hot")+
        tile("⏱️","Intervalo de ataque",fmt1(1/d.stats.rate)+"s","hot")+
        tile("📏","Alcance",d.stats.range,"hot")+
        tile("🧩","Talentos",unlockedTalents+"/6 liberados","hot")+
        tile("✨","Habilidade exclusiva",d.ability,"wide")+
        tile("📖","Efeito",d.abilityDesc+" "+d.abilityNumbers,"wide")+
        tile("🔀","Evolução / papel",d.evo,"wide")+
        tile("🎴","Na partida","Carta sobe até o nível 7 pagando mana (+25% dano/nível)","wide")+
      '</div>'+
      this.actionsHTML(d);
  },
  talentsTabHTML:function(d){
    var self=this, st=d.state;
    var rows=[1,2,3].map(function(tier){
      var nodes=d.defs.filter(function(def){return def.tier===tier;}).map(function(def){
        var status=talentStatus(st,def,d.defs);
        return '<button class="talent-node '+status.state+'" data-talent="'+def.id+'" '+
          (status.state==="available"?"":"disabled")+'>'+
          '<span class="talent-icon">'+def.icon+'</span>'+
          '<b>'+def.name+'</b><span class="talent-desc">'+def.desc+'</span>'+
          '<span class="talent-state">'+(status.state==="unlocked"?"✓ Liberado":
            status.state==="available"?"Liberar · 🧩 "+def.cost:"🔒 "+status.reason)+'</span>'+
        '</button>';
      }).join("");
      return '<div class="talent-tier"><span class="talent-tier-label">Fileira '+tier+
        ' · Coleção Nv. '+(tier===1?1:tier===2?3:5)+'+</span><div class="talent-row">'+nodes+'</div></div>';
    }).join("");
    return '<div class="detail-info-head"><h2>🧩 Talentos</h2>'+
        '<p>'+d.name+' · saldo: <b>🧩 '+(META.talentShards||0)+' Fragmentos</b></p></div>'+
      '<div class="talent-tree">'+rows+'</div>'+
      '<p class="detail-up-note">Ganhe Fragmentos em <b>baús</b>, vencendo a <b>campanha</b>, na <b>Onda Infinita</b> e na <b>loja</b>. Libere 1 talento de uma fileira para abrir a próxima.</p>';
  },
  render:function(){
    var d=this.data();
    var body=this.tab==="attrs"?this.attrsTabHTML(d):
             this.tab==="talents"?this.talentsTabHTML(d):this.cardTabHTML(d);
    var talentCount=(d.state.talents||[]).length;
    $("cardDetailBody").innerHTML=body;
    $("cardDetailTabs").innerHTML=
      '<button class="detail-tab'+(this.tab==="card"?" on":"")+'" data-detail-tab="card">🎴<span>Carta</span></button>'+
      '<button class="detail-tab'+(this.tab==="attrs"?" on":"")+'" data-detail-tab="attrs">📊<span>Atributos</span></button>'+
      '<button class="detail-tab'+(this.tab==="talents"?" on":"")+'" data-detail-tab="talents">🧩<span>Talentos '+talentCount+'/6</span></button>';
    this.bind(d);
  },
  bind:function(d){
    var self=this;
    var prev=$("detailPrev"), next=$("detailNext");
    if(prev)prev.addEventListener("click",function(){self.step(-1);});
    if(next)next.addEventListener("click",function(){self.step(1);});
    $("cardDetailTabs").querySelectorAll("[data-detail-tab]").forEach(function(b){
      b.addEventListener("click",function(){self.tab=b.getAttribute("data-detail-tab");self.render();});
    });
    var main=$("detailMainBtn");
    if(main)main.addEventListener("click",function(){
      if(self.kind==="species"){
        if(!d.state.unlocked){self.close();showTab("chests");return;}
        toggleDeck(self.idx);
      }else{
        if(!d.state.unlocked){
          if(META.gems<d.hero.price)return;
          META.gems-=d.hero.price; d.state.unlocked=true; META.heroId=d.hero.id;
          toast("🎉 Herói "+d.hero.name+" desbloqueado e ativado!"); sfx("chest");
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
    $("cardDetailBody").querySelectorAll("[data-talent]").forEach(function(b){
      b.addEventListener("click",function(){
        var def=d.defs.filter(function(x){return x.id===b.getAttribute("data-talent");})[0];
        if(def&&unlockTalent(d.state,def,d.defs,d.name)){
          renderMeta(); self.render();
          SaveManager.persistLocal();
        }
      });
    });
  }
};
$("closeCardDetailBtn").addEventListener("click",function(){CardDetail.close();});
$("cardDetailOverlay").addEventListener("click",function(ev){
  if(ev.target===this)CardDetail.close();
});
