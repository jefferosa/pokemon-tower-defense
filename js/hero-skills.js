/* ===== HABILIDADES DOS HERÓIS =====
   Cada herói tem 4 habilidades investíveis + Segundo Vento.
   Pontos: 10 ao obter o herói (Nv. 1) + 7 por nível de coleção
   acima do 1, até 108 no Nv. 15. A 3ª habilidade abre com 30
   pontos investidos, a 4ª com 60 e o Segundo Vento (e o efeito
   adicional de cada habilidade) com 80. O máximo investível de
   cada kit passa de 108, então sempre há escolha — não dá para
   maxar tudo. Investir e resetar é grátis fora de batalha.
   A 1ª habilidade é a ativável do botão do herói; as outras são
   passivas/condicionais. O motor abaixo é compartilhado pelo
   jogador, pelo bot do PvP e pelo parceiro do cooperativo. */
var HERO_SKILL_UNLOCKS=[0,0,30,60,80];
function heroSkillPoints(level){
  level=Math.max(1,Math.min(COLLECTION_MAX,level||1));
  return 10+7*(level-1);
}
function heroSecondWind(hero){
  var r=hero?hero.rarity:"comum";
  if(r==="comum")return {restore:0.30,chance:0.15,interval:30};
  if(r==="raro")return {restore:0.40,chance:0.20,interval:30};
  return {restore:0.60,chance:0.25,interval:30};
}
function HP(id,icon,label,base,per,max,fmt){
  return {id:id,icon:icon,label:label,base:base,per:per,max:max,fmt:fmt||"int"};
}
function HS(id,icon,name,desc,extra80,params){
  return {id:id,icon:icon,name:name,desc:desc,extra80:extra80,params:params};
}
var HERO_SKILL_KITS={
pikachu:[
 HS("barrel","🛢️","Barril Elétrico",
   "Ao ativar, coloca um barril elétrico no caminho: ele bloqueia os monstros por 6s (até 8,5s com pontos; tem HP próprio; chefão destrói rápido e não fica travado) e, enquanto está de pé, suas unidades ganham dano e velocidade de ataque. Ao ser destruído ou expirar, explode causando dano em área ao redor.",
   "A explosão também atordoa monstros pequenos por 0,8s (mini-chefe 0,3s, chefão 0,15s).",
   [HP("hp","🛡️","HP do barril",2600,300,15),
    HP("dmgBuff","⚔️","Dano do time com barril",8,1,15,"pct"),
    HP("rateBuff","💨","Velocidade do time com barril",4,0.7,10,"pct"),
    HP("explosion","💥","Dano da explosão",1400,220,15),
    HP("duration","⏱️","Duração do barril",6,0.25,10,"sec")]),
 HS("anchor","⚓","Âncora de Choque",
   "Passiva: seu time causa mais dano e tem mais chance e dano de crítico, o tempo todo.",
   "Com o barril de pé, o time ganha +3% de velocidade de ataque extra.",
   [HP("teamDmg","⚔️","Dano do time",3,0.6,15,"pct"),
    HP("crit","🎯","Chance de crítico do time",1,0.4,10,"pct"),
    HP("critDmg","💥","Dano crítico do time",5,1,10,"pct")]),
 HS("secret","🤫","Técnica Secreta",
   "A cada 750 de mana gasta, o próximo barril fica mais forte (HP e explosão maiores) e, ao explodir, devolve mana e parte da recarga do herói.",
   "O gatilho cai para 540 de mana gasta.",
   [HP("power","🛢️","Força do barril reforçado",10,2,10,"pct"),
    HP("manaRefund","🧪","Mana devolvida na explosão",30,6,10),
    HP("cdRefund","⭐","Recarga devolvida na explosão",6,1,10,"pct")]),
 HS("fury","🔥","Fúria do Capitão",
   "Quando um mini-chefe ou chefão entra em campo, seu time ganha dano e velocidade de ataque por alguns segundos. Ao derrotar um chefe, você recebe mana extra (15% da recompensa dele).",
   "O bônus contra chefes também vale por 5s depois que o chefe cai.",
   [HP("bossDmg","⚔️","Dano do time contra chefes",6,1,15,"pct"),
    HP("bossRate","💨","Velocidade do time contra chefes",4,0.7,10,"pct"),
    HP("duration","⏱️","Duração do bônus",5,0.5,10,"sec")])
],
venusaur:[
 HS("steal","🌿","Roubo de Seiva",
   "Ao ativar, raízes prendem e envenenam todos os monstros, o cristal recupera 1 coração (se faltar algum; no máximo 1 coração a cada 60s) e, por alguns segundos, você rouba parte da mana recebida pelo outro jogador de todas as fontes no PvP. No cooperativo, copia parte da mana que o parceiro recebe; na campanha, copia parte da sua própria mana de abates. Durante o efeito, sua mana recebida aumenta.",
   "O aumento de mana recebida durante o efeito sobe para +25%.",
   [HP("stealPct","🧪","Mana roubada/copiada",12,1.2,15,"pct"),
    HP("bonusDur","⏱️","Duração do bônus",6,0.5,10,"sec"),
    HP("rootDur","🌿","Tempo preso nas raízes",0.6,0.06,10,"sec")]),
 HS("flask","🧪","Frasco de Esporos",
   "A cada 900 de mana gasta, ou quando um mini-chefe surge, um frasco cai no caminho: causa dano em área, respinga nos monstros e gera uma poça que desacelera por 5s. Monstros atingidos concedem mais mana ao morrer.",
   "O frasco também prende monstros pequenos por 0,5s (chefes resistem).",
   [HP("dmg","💥","Dano do frasco",600,100,10),
    HP("slow","🐌","Desaceleração da poça",12,1.5,5,"pct"),
    HP("mana","🧪","Mana gerada pelo frasco",36,6,10),
    HP("manaInc","✨","Mana extra dos atingidos",10,2,5,"pct")]),
 HS("mutual","🤝","Benefício Mútuo",
   "Quando uma unidade é invocada, ela tem chance de devolver parte da mana gasta para invocá-la.",
   "Quando ativa, devolve toda a mana da invocação.",
   [HP("chance","🎲","Chance de ativação",4,0.6,15,"pct"),
    HP("refundPct","🧪","Mana devolvida",50,3,10,"pct")]),
 HS("secret","🤫","Técnica Secreta",
   "Ao ativar o Roubo de Seiva, seu time ganha dano por alguns segundos e você recebe mana na hora.",
   "O bônus também dá metade do valor em velocidade de ataque.",
   [HP("dmgBuff","⚔️","Dano do time ao ativar",8,1,15,"pct"),
    HP("duration","⏱️","Duração do bônus",6,0.5,10,"sec"),
    HP("manaGain","🧪","Mana ao ativar",60,12,10)])
],
blastoise:[
 HS("steal","💧","Roubo de Corrente",
   "Ao ativar, um jato empurra e desacelera todos os monstros e, por alguns segundos, você rouba parte da mana recebida pelo outro jogador de todas as fontes no PvP. No cooperativo, copia parte da mana que o parceiro recebe; na campanha, copia parte da sua própria mana de abates. Durante o efeito, sua mana recebida aumenta.",
   "O aumento de mana recebida durante o efeito sobe para +25%.",
   [HP("stealPct","🧪","Mana roubada/copiada",10,1,15,"pct"),
    HP("bonusDur","⏱️","Duração do bônus",5,0.5,10,"sec"),
    HP("push","💦","Empurrão do jato",60,8,10)]),
 HS("flask","🫧","Frasco de Maré",
   "A cada 900 de mana gasta, ou quando um mini-chefe surge, um frasco cai no caminho: causa dano em área, respinga nos monstros e gera uma poça que desacelera por 5s. Monstros atingidos concedem mais mana ao morrer.",
   "O frasco também empurra os monstros atingidos para trás.",
   [HP("dmg","💥","Dano do frasco",750,110,10),
    HP("slow","🐌","Desaceleração da poça",16,2,5,"pct"),
    HP("mana","🧪","Mana gerada pelo frasco",30,6,10),
    HP("manaInc","✨","Mana extra dos atingidos",8,2,5,"pct")]),
 HS("mutual","🤝","Benefício Mútuo",
   "Quando uma unidade é invocada, ela tem chance de devolver parte da mana gasta para invocá-la.",
   "Quando ativa, devolve toda a mana da invocação.",
   [HP("chance","🎲","Chance de ativação",5,0.7,15,"pct"),
    HP("refundPct","🧪","Mana devolvida",45,3,10,"pct")]),
 HS("secret","🤫","Técnica Secreta",
   "Ao ativar o Roubo de Corrente, seu time ganha dano por alguns segundos e você recebe mana na hora.",
   "O empurrão do jato dobra.",
   [HP("dmgBuff","⚔️","Dano do time ao ativar",6,0.8,15,"pct"),
    HP("duration","⏱️","Duração do bônus",5,0.5,10,"sec"),
    HP("manaGain","🧪","Mana ao ativar",48,9,10)])
],
charizard:[
 HS("bubble","🔥","Bolha de Brasas",
   "Ao ativar, uma explosão de fogo atinge todos os monstros e unidades suas recebem uma bolha mágica temporária: ela protege contra um efeito negativo, aumenta o dano da unidade, passa para unidades vizinhas quando ela se funde e gera mana ao estourar.",
   "Ao estourar, a bolha explode causando dano nos monstros ao redor da unidade.",
   [HP("units","🫧","Unidades com bolha",2,0.2,15),
    HP("mana","🧪","Mana ao estourar",60,9,10),
    HP("duration","⏱️","Duração da bolha",18,1.5,10,"sec"),
    HP("dmgBuff","⚔️","Dano da unidade na bolha",10,1.2,15,"pct")]),
 HS("defense","🛡️","Defesa Oculta",
   "Quando uma unidade recebe uma bolha, ela tem chance de remover seus efeitos negativos. Unidades que recebem um efeito negativo têm chance de removê-lo e ganhar uma bolha. O efeito de remoção ativa-se periodicamente.",
   "Ao remover um efeito negativo, a mana recebida de todas as fontes aumenta +15% por 10s (no máximo a cada 40s).",
   [HP("chance","🎲","Chance de ativação",25,3,15,"pct"),
    HP("manaInc","🧪","Aumento de mana ao limpar",10,1,10,"pct")]),
 HS("surge","⚡","Surto de Brasas",
   "Unidades dentro de bolhas ganham velocidade de ataque e têm chance de surgir já com uma bolha (de duração menor).",
   "A chance de surgir com bolha dobra.",
   [HP("rateBuff","💨","Velocidade na bolha",4,0.8,15,"pct"),
    HP("spawnChance","🎲","Chance de surgir com bolha",3,0.8,10,"pct")]),
 HS("blessing","✨","Bênção da Chama",
   "Unidades dentro da bolha ganham chance de ataque crítico e dano crítico.",
   "O dano crítico na bolha ganha +15% extra.",
   [HP("crit","🎯","Chance de crítico na bolha",2,0.5,15,"pct"),
    HP("critDmg","💥","Dano crítico na bolha",8,2,15,"pct")])
],
gengar:[
 HS("bubble","👻","Bolha Sombria",
   "Ao ativar, um pesadelo atinge todos os monstros e unidades suas recebem uma bolha mágica temporária: ela protege contra um efeito negativo, aumenta o dano da unidade, passa para unidades vizinhas quando ela se funde e gera mana ao estourar.",
   "Ao estourar, a bolha assombra os monstros ao redor: lentidão forte por 2s (chefes resistem).",
   [HP("units","🫧","Unidades com bolha",2,0.2,15),
    HP("mana","🧪","Mana ao estourar",72,9,10),
    HP("duration","⏱️","Duração da bolha",22,1.5,10,"sec"),
    HP("dmgBuff","⚔️","Dano da unidade na bolha",8,1.2,15,"pct")]),
 HS("defense","🛡️","Defesa Oculta",
   "Quando uma unidade recebe uma bolha, ela tem chance de remover seus efeitos negativos. Unidades que recebem um efeito negativo têm chance de removê-lo e ganhar uma bolha. O efeito de remoção ativa-se periodicamente.",
   "Ao remover um efeito negativo, a mana recebida de todas as fontes aumenta +15% por 10s (no máximo a cada 40s).",
   [HP("chance","🎲","Chance de ativação",30,3,15,"pct"),
    HP("manaInc","🧪","Aumento de mana ao limpar",10,1,10,"pct")]),
 HS("surge","⚡","Surto Sombrio",
   "Unidades dentro de bolhas ganham velocidade de ataque e têm chance de surgir já com uma bolha (de duração menor).",
   "A chance de surgir com bolha dobra.",
   [HP("rateBuff","💨","Velocidade na bolha",5,0.8,15,"pct"),
    HP("spawnChance","🎲","Chance de surgir com bolha",3,0.8,10,"pct")]),
 HS("blessing","✨","Bênção da Sombra",
   "Unidades dentro da bolha ganham chance de ataque crítico e dano crítico.",
   "O dano crítico na bolha ganha +15% extra.",
   [HP("crit","🎯","Chance de crítico na bolha",3,0.5,15,"pct"),
    HP("critDmg","💥","Dano crítico na bolha",8,2,15,"pct")])
],
dragonite:[
 HS("lacaio","🐉","Lacaio",
   "Ao ativar, cria um Guardião Espectral no caminho: ele acompanha o primeiro monstro e causa dano em área. Arraste uma unidade até o retrato do herói para transformá-la em lacaio (1 a cada 8s): o lacaio ataca ao lado do herói, causa dano aumentado contra monstros perto do Guardião e a velocidade de ataque do Guardião é igual à do lacaio. Os ataques do Guardião têm chance de abater um monstro pequeno instantaneamente (nunca mini-chefe ou chefão). Ao ativar, paralisa unidades inimigas aleatórias no PvP ou segura a onda de monstros na campanha/cooperativo por tempo limitado (chefes resistem).",
   "O Guardião Espectral também desacelera os monstros ao redor dele.",
   [HP("dmgBuff","⚔️","Dano aumentado do lacaio",75,5,20,"pct"),
    HP("paralyzeUnits","⛓️","Unidades inimigas paralisadas",2,1,3),
    HP("lethal","💀","Chance de dano letal",2,0.6,3,"pct"),
    HP("lichDmg","👻","Dano do Guardião Espectral",1900,240,15)]),
 HS("death","💀","Toque da Morte",
   "O lacaio tem chance de abater monstros pequenos instantaneamente ao atacá-los. Quando unidades fazem fusão, o Dragonite recebe uma Alma, que aumenta o dano causado pelo lacaio.",
   "As Almas também aumentam o dano do Guardião Espectral.",
   [HP("lethal","💀","Chance de dano letal do lacaio",4,0.8,10,"pct"),
    HP("soulDmg","👻","Dano do lacaio por Alma",0.7,0.2,5,"pct"),
    HP("soulCap","💀","Limite de Almas",20,2,15)]),
 HS("curse","🌫️","Maldição da Fraqueza",
   "Aumenta a velocidade de ataque do lacaio. Ativar a habilidade também reduz temporariamente a velocidade de ataque das unidades inimigas (sem acumular). No cooperativo, aumenta a velocidade de ataque das unidades aliadas.",
   "No cooperativo, o bônus de velocidade das aliadas dobra.",
   [HP("rateBuff","💨","Velocidade do lacaio",20,2,7,"pct"),
    HP("enemyRate","🐌","Redução de velocidade inimiga",20,2,7,"pct"),
    HP("duration","⏱️","Duração da maldição",6,0.6,5,"sec")]),
 HS("enchant","🔮","Encantamento Necrótico",
   "Quando unidades fazem fusão, há chance de invocar um espírito maligno contra uma unidade inimiga aleatória: ele reduz o nível de fusão dela e retorna aumentando o nível de fusão do lacaio no PvP. No cooperativo, aumenta o nível de fusão de uma unidade aliada. A chance de crítico do lacaio também aumenta.",
   "O dano crítico do lacaio aumenta e, após um abate instantâneo, o Guardião atordoa monstros pequenos ao redor por 1s.",
   [HP("crit","🎯","Crítico do lacaio",0.5,0.4,10,"pct"),
    HP("spiritChance","👻","Chance de invocar espírito",6,1.2,10,"pct"),
    HP("critDmg","💥","Dano crítico do lacaio",10,2,5,"pct")])
],
ash:[
 HS("pressure","📣","Pressão Total",
   "Ao ativar, o Ash dá a ordem de pressão: dano em todos os monstros, empurrão e lentidão, e a equipe ganha dano e chance de crítico por alguns segundos. Cada carga de Moral guardada aumenta o bônus.",
   "A Pressão Total também atordoa monstros pequenos por 0,7s (chefes resistem).",
   [HP("dmgBuff","⚔️","Dano do time na pressão",18,1.8,15,"pct"),
    HP("critBuff","🎯","Crítico do time na pressão",7,0.8,10,"pct"),
    HP("duration","⏱️","Duração da pressão",7,0.5,10,"sec"),
    HP("chargeBonus","🔥","Bônus por carga de Moral",0.9,0.2,10,"pct")]),
 HS("command","🧢","Comando em Campo",
   "Passiva: o Ash em campo fortalece a equipe inteira com dano, chance de crítico e dano crítico. A unidade que trocou de lugar com ele e luta ao lado dele causa dano aumentado. Vizinhos da casa marcada pelo Ash ganham dano extra.",
   "O bônus dos vizinhos da casa marcada dobra.",
   [HP("teamDmg","⚔️","Dano do time",8,0.9,15,"pct"),
    HP("crit","🎯","Chance de crítico do time",3,0.5,10,"pct"),
    HP("critDmg","💥","Dano crítico do time",12,2,10,"pct"),
    HP("companionDmg","🤝","Dano da unidade ao lado",85,8,10,"pct"),
    HP("neighborDmg","🏠","Dano dos vizinhos da casa",12,1.5,10,"pct")]),
 HS("substitute","🔄","Substituição",
   "Arraste uma unidade até o Ash para retirá-la de campo: você recupera parte da mana dela (mais quanto maior o nível de fusão) e ganha 1 carga de Moral. Cada carga aumenta o dano da equipe.",
   "Retirar uma unidade também devolve 8% da recarga do herói.",
   [HP("refundPct","🧪","Mana devolvida ao retirar",45,3,15,"pct"),
    HP("chargeCap","🔥","Limite de cargas de Moral",6,1,9),
    HP("dmgPerCharge","⚔️","Dano do time por carga",1.8,0.3,10,"pct")]),
 HS("bond","❤️","Vínculo com a Equipe",
   "Invocar e fundir unidades tem chance de gerar 1 carga de Moral. A unidade ao lado do Ash ataca mais rápido.",
   "Trocar de lugar tem chance de subir o nível de fusão da unidade que vai para o lado do Ash.",
   [HP("summonChance","🎲","Chance de Moral ao invocar/fundir",24,2,15,"pct"),
    HP("companionRate","💨","Velocidade da unidade ao lado",22,2.5,10,"pct"),
    HP("swapPromote","✨","Chance de subir ao trocar",16,2,10,"pct")])
],
zekrom:[
 HS("storm","⛈️","Tempestade Voltaica",
   "Ao ativar, relâmpagos atingem todos os monstros com empurrão e lentidão. Uma unidade numa casa sobrecarregada ⚡ tem chance de subir +1 nível de fusão; se não subir, parte da recarga volta.",
   "A tempestade também atordoa monstros pequenos por 0,8s (chefes resistem).",
   [HP("stormDmg","⚡","Força da tempestade",100,8,15,"pct"),
    HP("slowDur","🐌","Duração da lentidão",2.8,0.25,10,"sec"),
    HP("push","💨","Empurrão dos relâmpagos",60,8,10)]),
 HS("overcharge","🔋","Casas Sobrecarregadas",
   "Casas marcadas com ⚡ no seu campo: a unidade nelas ganha dano e velocidade de ataque o tempo todo.",
   "Surge uma casa sobrecarregada extra.",
   [HP("dmg","⚔️","Dano na casa sobrecarregada",20,2,15,"pct"),
    HP("rate","💨","Velocidade na casa sobrecarregada",12,1.2,10,"pct"),
    HP("cells","⚡","Casas sobrecarregadas",2,0.2,5)]),
 HS("voltage","🎯","Voltagem Crítica",
   "Unidades nas casas sobrecarregadas ganham chance de crítico e dano crítico; o time todo ganha dano crítico.",
   "O dano crítico nas casas sobrecarregadas ganha +20% extra.",
   [HP("crit","🎯","Crítico na casa sobrecarregada",6,0.8,10,"pct"),
    HP("critDmg","💥","Dano crítico na casa sobrecarregada",25,3,15,"pct"),
    HP("teamCritDmg","⚡","Dano crítico do time",5,1,10,"pct")]),
 HS("divine","✨","Poder Divino",
   "Ao ativar a tempestade, a chance de subir o nível de fusão de uma unidade numa casa sobrecarregada aumenta. Fundir unidades também tem chance de o resultado subir +1 nível de fusão.",
   "Se nenhuma unidade subir na tempestade, metade da recarga volta.",
   [HP("chance","🎲","Chance de subir na tempestade",13,1,14,"pct"),
    HP("fusionChance","✨","Chance de subir ao fundir",6,0.8,10,"pct"),
    HP("cdRefund","⭐","Recarga devolvida sem subir",20,2,10,"pct")])
]
};
function heroSkillDefs(hero){
  var kit=HERO_SKILL_KITS[hero&&hero.id]||[];
  var sw=heroSecondWind(hero);
  return kit.map(function(s,i){
    return {id:s.id,icon:s.icon,name:s.name,desc:s.desc,
      extra80:s.extra80,params:s.params,unlockAt:HERO_SKILL_UNLOCKS[i],
      index:i,activable:i===0};
  }).concat([{id:"secondWind",icon:"🪽",name:"Segundo Vento",
    desc:"Depois de ativar a habilidade, há chance de restaurar parte da barra de habilidade do herói. Só pode ativar de novo depois de "+sw.interval+"s.",
    extra80:null,unlockAt:80,index:4,secondWind:true,
    params:[
      {id:"restore",icon:"🪽",label:"Recarga restaurada",base:sw.restore*100,per:0,max:0,fmt:"pct",fixed:true},
      {id:"chance",icon:"🎲",label:"Chance de carregar",base:sw.chance*100,per:0,max:0,fmt:"pct",fixed:true},
      {id:"interval",icon:"⏱️",label:"Intervalo de ativação",base:sw.interval,per:0,max:0,fmt:"sec",fixed:true}]}]);
}
function heroSkillMaxPoints(hero){
  return heroSkillDefs(hero).reduce(function(sum,s){
    return sum+s.params.reduce(function(a,p){return a+(p.max||0);},0);
  },0);
}
/* Estado investido: {skillId:{paramId:pontos}}. Sanitiza contra
   save antigo/adulterado: respeita máximos, desbloqueios e o
   total de pontos do nível (corta o excedente do fim). */
function sanitizeHeroSkills(hero,level,saved){
  var out={}, total=0, budget=heroSkillPoints(level);
  if(!hero||!saved||typeof saved!=="object"||Array.isArray(saved))
    return out;
  var defs=heroSkillDefs(hero);
  defs.forEach(function(skill){
    if(skill.secondWind)return;
    var src=saved[skill.id];
    if(!src||typeof src!=="object")return;
    skill.params.forEach(function(p){
      var pts=Math.max(0,Math.min(p.max,src[p.id]|0));
      if(pts>0){
        if(!out[skill.id])out[skill.id]={};
        out[skill.id][p.id]=pts; total+=pts;
      }
    });
  });
  /* Desbloqueio: pontos numa habilidade travada só valem se o
     total investido alcança o requisito dela. */
  defs.forEach(function(skill){
    if(skill.unlockAt>0&&total<skill.unlockAt&&out[skill.id]){
      Object.keys(out[skill.id]).forEach(function(k){
        total-=out[skill.id][k];
      });
      delete out[skill.id];
    }
  });
  while(total>budget){
    var cut=false;
    for(var i=defs.length-1;i>=0&&total>budget;i--){
      var sk=defs[i];
      if(!out[sk.id])continue;
      for(var j=sk.params.length-1;j>=0&&total>budget;j--){
        var pid=sk.params[j].id;
        if(out[sk.id][pid]>0){
          out[sk.id][pid]--; total--; cut=true;
          if(!out[sk.id][pid])delete out[sk.id][pid];
        }
      }
      if(!Object.keys(out[sk.id]).length)delete out[sk.id];
    }
    if(!cut)break;
  }
  return out;
}
function heroSkillsInvested(state){
  var total=0;
  Object.keys(state||{}).forEach(function(sid){
    Object.keys(state[sid]||{}).forEach(function(pid){
      total+=state[sid][pid]|0;
    });
  });
  return total;
}
function heroSkillParamPoints(state,skillId,paramId){
  return (state&&state[skillId]&&state[skillId][paramId])|0;
}
function heroSkillParamValue(param,points){
  return param.base+param.per*(points||0);
}
function heroSkillValues(hero,state){
  var values={};
  heroSkillDefs(hero).forEach(function(skill){
    values[skill.id]={};
    skill.params.forEach(function(p){
      values[skill.id][p.id]=heroSkillParamValue(p,
        heroSkillParamPoints(state,skill.id,p.id));
    });
  });
  return values;
}
function heroSkillUnlocked(skill,invested){
  return invested>=(skill.unlockAt||0);
}
/* Investir n pontos num parâmetro (grátis, fora de batalha). */
function investHeroSkill(hero,heroState,skillId,paramId,n){
  if(!hero||!heroState||!heroState.unlocked)
    return {ok:false,reason:"Capture o herói primeiro"};
  var defs=heroSkillDefs(hero);
  var skill=defs.filter(function(s){return s.id===skillId;})[0];
  if(!skill||skill.secondWind)return {ok:false,reason:"Habilidade fixa"};
  var param=skill.params.filter(function(p){return p.id===paramId;})[0];
  if(!param)return {ok:false,reason:"Parâmetro inválido"};
  if(!heroState.skills||typeof heroState.skills!=="object")
    heroState.skills={};
  var invested=heroSkillsInvested(heroState.skills);
  if(!heroSkillUnlocked(skill,invested))
    return {ok:false,reason:"Requer "+skill.unlockAt+" pontos investidos"};
  var cur=heroSkillParamPoints(heroState.skills,skillId,paramId);
  var room=Math.min(param.max-cur,
    heroSkillPoints(heroState.level)-invested);
  var add=Math.min(Math.max(1,n|0),room);
  if(add<=0)return {ok:false,reason:cur>=param.max?"Máximo":"Sem pontos"};
  if(!heroState.skills[skillId])heroState.skills[skillId]={};
  heroState.skills[skillId][paramId]=cur+add;
  return {ok:true,added:add,
    invested:heroSkillsInvested(heroState.skills)};
}
function resetHeroSkills(heroState){
  var had=heroSkillsInvested(heroState&&heroState.skills);
  if(heroState)heroState.skills={};
  return had;
}
function heroSkillProgressText(hero,heroState){
  var invested=heroSkillsInvested(heroState&&heroState.skills);
  var total=heroSkillPoints(heroState?heroState.level:1);
  return "✦ "+invested+"/"+total+" pontos de habilidade"+
    (total-invested>0?" · "+(total-invested)+" livres":"");
}
/* Alocação sensata do bot/parceiro conforme o nível: distribui
   entre as habilidades abertas, priorizando a ativável. */
function botHeroSkills(hero,level){
  var budget=heroSkillPoints(level), state={}, invested=0;
  var defs=heroSkillDefs(hero).filter(function(s){return !s.secondWind;});
  var guard=0;
  while(invested<budget&&guard++<500){
    var progressed=false;
    for(var i=0;i<defs.length&&invested<budget;i++){
      var skill=defs[i];
      if(!heroSkillUnlocked(skill,invested))continue;
      /* Ativável recebe o dobro de atenção. */
      var rounds=i===0?2:1;
      for(var r=0;r<rounds&&invested<budget;r++){
        var param=skill.params.filter(function(p){
          return heroSkillParamPoints(state,skill.id,p.id)<p.max;
        })[0];
        if(!param)break;
        if(!state[skill.id])state[skill.id]={};
        state[skill.id][param.id]=
          heroSkillParamPoints(state,skill.id,param.id)+1;
        invested++; progressed=true;
      }
    }
    if(!progressed)break;
  }
  return sanitizeHeroSkills(hero,level,state);
}

/* ===== ESTADO EM BATALHA ===== */
function createHeroFx(hero,level,skillsState){
  var clean=sanitizeHeroSkills(hero,level,skillsState||{});
  var invested=heroSkillsInvested(clean);
  return {heroId:hero.id,level:level,skills:clean,invested:invested,
    extra80:invested>=80,values:heroSkillValues(hero,clean),
    barrel:null,traps:[],lich:null,lacaio:null,souls:0,ashCharges:0,ashCell:null,ashCompanion:null,ashBuffUntil:0,ashBuffDmg:0,ashBuffCrit:0,zekromCells:null,
    manaSpent:0,secretReady:false,flaskAt:900,
    stealUntil:0,stealPct:0,copyUntil:0,copyPct:0,
    stolenUntil:0,stolenPct:0,
    manaBonusUntil:0,manaBonusPct:0,
    secretBuffUntil:0,secretBuffDmg:0,secretBuffRate:0,
    bossBuffUntil:0,bossSeen:{},bossManaPaid:{},
    secondWindNext:0,holdUntil:0,allyRateUntil:0,allyRatePct:0,
    enemyRateUntil:0,enemyRatePct:0,
    defenseAt:0,defenseBonusNext:0,lacaioNext:0,spiritNext:0,
    activations:0};
}
function heroFxVal(fx,skill,param,fallback){
  var v=fx&&fx.values&&fx.values[skill]&&fx.values[skill][param];
  return typeof v==="number"?v:(fallback||0);
}
function heroFxZekromCells(fx){
  var all=[{c:1,r:0},{c:3,r:1},{c:1,r:2},{c:3,r:2},{c:2,r:1},{c:0,r:1},{c:4,r:1}];
  var n=Math.max(2,Math.min(7,Math.floor(heroFxVal(fx,"overcharge","cells",2))+(fx&&fx.extra80?1:0)));
  return all.slice(0,n);
}
/* Bônus de time vindos das habilidades (fração: 0,10 = +10%). */
function heroFxTeamBonuses(fx,time){
  var out={dmg:0,rate:0,crit:0,critDmg:0};
  if(!fx)return out;
  if(fx.heroId==="pikachu"){
    out.dmg+=heroFxVal(fx,"anchor","teamDmg")/100;
    out.crit+=heroFxVal(fx,"anchor","crit")/100;
    out.critDmg+=heroFxVal(fx,"anchor","critDmg")/100;
    if(fx.barrel&&time<fx.barrel.until){
      out.dmg+=heroFxVal(fx,"barrel","dmgBuff")/100;
      out.rate+=heroFxVal(fx,"barrel","rateBuff")/100;
      if(fx.extra80)out.rate+=0.03;
    }
    if(time<fx.bossBuffUntil){
      out.dmg+=heroFxVal(fx,"fury","bossDmg")/100;
      out.rate+=heroFxVal(fx,"fury","bossRate")/100;
    }
  }
  if(fx.heroId==="ash"){
    out.dmg+=heroFxVal(fx,"command","teamDmg")/100;
    out.crit+=heroFxVal(fx,"command","crit")/100;
    out.critDmg+=heroFxVal(fx,"command","critDmg")/100;
    if(fx.invested>=30)out.dmg+=(fx.ashCharges||0)*heroFxVal(fx,"substitute","dmgPerCharge")/100;
    if(time<fx.ashBuffUntil){out.dmg+=fx.ashBuffDmg||0;out.crit+=fx.ashBuffCrit||0;}
  }
  if(fx.heroId==="zekrom"&&fx.invested>=30)
    out.critDmg+=heroFxVal(fx,"voltage","teamCritDmg")/100;
  if(time<fx.secretBuffUntil){
    out.dmg+=fx.secretBuffDmg||0;
    out.rate+=fx.secretBuffRate||0;
  }
  if(time<fx.allyRateUntil)out.rate+=fx.allyRatePct||0;
  if(time<fx.enemyRateUntil)out.rate-=fx.enemyRatePct||0;
  return out;
}
function heroFxUnitMul(fx,u,time){
  var out={dmgMul:1,rateMul:1,crit:0,critDmg:0,bubble:false};
  if(fx&&fx.heroId==="ash"&&u&&fx.ashCell&&
     Math.abs(u.c-fx.ashCell.c)+Math.abs(u.r-fx.ashCell.r)===1){
    out.dmgMul=1+heroFxVal(fx,"command","neighborDmg")/100*(fx.extra80?2:1);
    return out;
  }
  if(fx&&fx.heroId==="zekrom"&&u&&heroFxZekromCells(fx).some(function(cell){
       return cell.c===u.c&&cell.r===u.r;})){
    out.dmgMul=1+heroFxVal(fx,"overcharge","dmg",20)/100;
    out.rateMul=1+heroFxVal(fx,"overcharge","rate",12)/100;
    if(fx.invested>=30){
      out.crit=heroFxVal(fx,"voltage","crit")/100;
      out.critDmg=(heroFxVal(fx,"voltage","critDmg")+(fx.extra80?20:0))/100;
    }
    return out;
  }
  if(!fx||!u||!(time<(u.heroBubbleUntil||0)))return out;
  out.bubble=true;
  out.dmgMul=1+heroFxVal(fx,"bubble","dmgBuff")/100;
  out.rateMul=1+heroFxVal(fx,"surge","rateBuff")/100;
  out.crit=heroFxVal(fx,"blessing","crit")/100;
  out.critDmg=(heroFxVal(fx,"blessing","critDmg")+
    (fx.extra80?15:0))/100;
  return out;
}
function heroFxGiveBubble(side,u,durMul){
  var fx=side.fx;
  if(!fx||!u)return false;
  var wasNegative=(u.frozenUntil||0)>side.time()||
    (u.sleepUntil||0)>side.time();
  u.heroBubbleUntil=side.time()+
    heroFxVal(fx,"bubble","duration",18)*(durMul||1);
  u.heroBubbleKind=fx.heroId;
  if(wasNegative&&
     (side.rng||Math.random)()<heroFxVal(fx,"defense","chance")/100){
    u.frozenUntil=0;u.sleepUntil=0;
    heroFxDefenseCleanse(side,u);
  }
  return true;
}
function heroFxDefenseCleanse(side,u){
  var fx=side.fx;
  if(fx.extra80&&side.time()>=fx.defenseBonusNext){
    fx.manaBonusUntil=side.time()+10;
    fx.manaBonusPct=Math.max(fx.manaBonusPct||0,0.15);
    fx.defenseBonusNext=side.time()+40;
  }
  var ctr=side.cellCenter?side.cellCenter(u.c,u.r):null;
  if(ctr)side.floatAt(ctr.x,ctr.y-64,"🫧 Purificou!","#bdeaff",14);
}
function heroFxPopBubble(side,u,reason){
  var fx=side.fx;
  if(!fx||!u||!(u.heroBubbleUntil>0))return false;
  u.heroBubbleUntil=0;
  var mana=heroFxVal(fx,"bubble","mana");
  if(mana>0)side.gainManaRaw(mana);
  var ctr=side.cellCenter?side.cellCenter(u.c,u.r):null;
  if(ctr){
    side.floatAt(ctr.x,ctr.y-64,"🫧 +"+Math.round(mana)+" 🧪","#bdeaff",14);
    if(side.burstAt)side.burstAt(ctr.x,ctr.y-10,"#7dd8f7",12);
  }
  if(fx.extra80&&ctr){
    side.enemies().slice().forEach(function(e){
      if(e.dead||!side.canTarget(e))return;
      if(Math.hypot(e.x-ctr.x,e.y-ctr.y)>130)return;
      if(fx.heroId==="charizard")
        side.damage(e,heroFxVal(fx,"bubble","mana")*22*side.scale(),"fire");
      else if(typeof applySlow==="function")
        applySlow(e,e.kind==="boss"?0.75:e.kind==="miniboss"?0.6:0.4,
          2,side.time());
    });
  }
  return true;
}
/* Mana recebida: bônus, roubo (PvP) e cópia (coop/campanha). */
function heroFxManaGain(side,amount,source){
  var fx=side.fx;
  if(!fx||!(amount>0))return amount;
  var time=side.time();
  if(time<fx.manaBonusUntil)amount*=1+(fx.manaBonusPct||0);
  if(source!=="stolen"&&time<fx.stolenUntil&&fx.stolenPct>0){
    var stolen=amount*fx.stolenPct;
    amount-=stolen;
    if(stolen>0.01&&side.cross)
      side.cross({kind:"heroStolenMana",amount:stolen});
  }
  var ally=side.allyFx;
  if(source!=="copy"&&ally&&time<ally.copyUntil&&ally.copyPct>0&&
     side.gainAllyManaRaw)
    side.gainAllyManaRaw(amount*ally.copyPct);
  if(source!=="copy"&&time<fx.copyUntil&&fx.copyPct>0&&
     side.mode==="campaign")
    amount*=1+fx.copyPct;
  return amount;
}
function heroFxManaSpent(side,cost){
  var fx=side.fx;
  if(!fx||!(cost>0))return;
  fx.manaSpent=(fx.manaSpent||0)+cost;
  if(fx.heroId==="pikachu"){
    var goal=fx.extra80?540:750;
    if(fx.manaSpent>=goal){fx.manaSpent-=goal;fx.secretReady=true;}
  }
  if(fx.heroId==="venusaur"||fx.heroId==="blastoise"){
    while(fx.manaSpent>=fx.flaskAt){
      fx.manaSpent-=fx.flaskAt;
      heroFxLaunchFlask(side);
    }
  }
}
function heroFxLaunchFlask(side){
  var fx=side.fx, time=side.time();
  var alive=side.enemies().filter(function(e){
    return !e.dead&&side.canTarget(e);
  });
  var dist=alive.length
    ?Math.max.apply(null,alive.map(function(e){return e.dist;}))
    :side.pathLen()*0.55;
  var dmg=heroFxVal(fx,"flask","dmg")*side.scale();
  var hit=0;
  alive.forEach(function(e){
    if(Math.abs(e.dist-dist)>110)return;
    hit++;
    side.damage(e,dmg,side.hero.type);
    if(!e.dead){
      e.heroFlaskMarkUntil=time+8;
      e.heroFlaskManaInc=heroFxVal(fx,"flask","manaInc")/100;
      if(fx.extra80){
        if(fx.heroId==="venusaur"&&typeof applyHardControl==="function")
          applyHardControl(e,0.5,time);
        if(fx.heroId==="blastoise"&&typeof applyPushback==="function"){
          applyPushback(e,45,time,{guaranteed:true});
          var pos=side.enemyPos(e);e.x=pos.x;e.y=pos.y;
        }
      }
    }
  });
  fx.traps.push({dist:dist,until:time+5,
    slowPct:heroFxVal(fx,"flask","slow")/100,kind:fx.heroId});
  var mana=heroFxVal(fx,"flask","mana");
  if(mana>0)side.gainManaRaw(mana);
  var pos=side.posAt(dist);
  side.floatAt(pos.x,pos.y-56,"🧪 Frasco! +"+Math.round(mana)+" 🧪",
    "#7bf0a8",15);
  if(side.burstAt)side.burstAt(pos.x,pos.y,"#7bf0a8",16);
  return hit;
}
function heroFxOnSummon(side,cost){
  var fx=side.fx;
  if(!fx||(fx.heroId!=="venusaur"&&fx.heroId!=="blastoise"))return 0;
  var chance=heroFxVal(fx,"mutual","chance")/100;
  if((side.rng||Math.random)()>=chance)return 0;
  var pct=fx.extra80?1:heroFxVal(fx,"mutual","refundPct")/100;
  var refund=Math.round(cost*Math.min(1,pct));
  if(refund>0){
    side.gainManaRaw(refund);
    side.floatAt(360,side.geo().BY+110,
      "🤝 Devolveu "+refund+" 🧪","#7bf0a8",15);
  }
  return refund;
}
function heroFxOnSummonUnit(side,u){
  var fx=side.fx;
  if(fx&&fx.heroId==="ash"&&fx.invested>=60){
    if((side.rng||Math.random)()<heroFxVal(fx,"bond","summonChance")/100)
      heroFxAshCharge(side,1);
    return false;
  }
  if(!fx||!u||(fx.heroId!=="charizard"&&fx.heroId!=="gengar"))return false;
  if(fx.invested<30)return false;
  var chance=heroFxVal(fx,"surge","spawnChance")/100*(fx.extra80?2:1);
  if((side.rng||Math.random)()>=chance)return false;
  return heroFxGiveBubble(side,u,0.5);
}
/* Fusão: bolha passa aos vizinhos, Almas e espírito do Dragonite. */
function heroFxOnFusion(side,cell,resultUnit,hadBubble){
  var fx=side.fx;
  if(!fx||!cell)return;
  var time=side.time();
  if(fx.heroId==="ash"&&fx.invested>=60&&
     (side.rng||Math.random)()<heroFxVal(fx,"bond","summonChance")/100)
    heroFxAshCharge(side,1);
  if(hadBubble&&(fx.heroId==="charizard"||fx.heroId==="gengar")){
    var board=side.board(), gave=0;
    [[1,0],[-1,0],[0,1],[0,-1]].forEach(function(d){
      var n=board[(cell.c+d[0])+","+(cell.r+d[1])];
      if(n&&!(time<(n.heroBubbleUntil||0))){
        heroFxGiveBubble(side,n,0.7); gave++;
      }
    });
    if(!gave&&resultUnit)heroFxGiveBubble(side,resultUnit,0.7);
  }
  if(fx.heroId==="zekrom"&&fx.invested>=60&&resultUnit&&
     resultUnit.stage<FUSION_MAX-1&&
     (side.rng||Math.random)()<heroFxVal(fx,"divine","fusionChance")/100){
    resultUnit.stage++; resultUnit.pop=Math.max(resultUnit.pop||0,0.9);
    var zctr=side.cellCenter?side.cellCenter(cell.c,cell.r):null;
    if(zctr)side.floatAt(zctr.x,zctr.y-84,"✨ Poder Divino: fusão +1!","#7dd8f7",15);
  }
  if(fx.heroId==="dragonite"){
    var cap=Math.round(heroFxVal(fx,"death","soulCap",20));
    if(fx.souls<cap){
      fx.souls++;
      var ctr=side.cellCenter?side.cellCenter(cell.c,cell.r):null;
      if(ctr)side.floatAt(ctr.x,ctr.y-84,
        "👻 Alma "+fx.souls+"/"+cap,"#c9b8ff",14);
    }
    if(fx.invested>=60&&time>=fx.spiritNext&&
       (side.rng||Math.random)()<
         heroFxVal(fx,"enchant","spiritChance")/100){
      fx.spiritNext=time+6;
      if(side.mode==="coop"){
        if(side.cross)side.cross({kind:"heroPromote"});
      }else if(side.mode==="pvp"){
        if(side.cross)side.cross({kind:"heroDemote",count:1});
      }else if(fx.lacaio&&fx.lacaio.stage<FUSION_MAX-1){
        fx.lacaio.stage++;
        side.floatAt(side.geo().heroX,side.geo().heroY-96,
          "🔮 Espírito: lacaio subiu!","#c9b8ff",15);
      }
    }
  }
}
function heroFxTransformLacaio(side,unit){
  var fx=side.fx;
  if(!fx||fx.heroId!=="dragonite"||!unit||unit.iceFrozen)return false;
  if(side.time()<fx.lacaioNext)return false;
  fx.lacaio={species:unit.species,stage:unit.stage,cool:0.2,pop:1};
  fx.lacaioNext=side.time()+8;
  side.floatAt(side.geo().heroX,side.geo().heroY-96,
    "🐉 Lacaio!","#c9b8ff",17);
  return true;
}
function heroFxAshCharge(side,n){
  var fx=side.fx; if(!fx||fx.heroId!=="ash")return 0;
  var cap=fx.invested>=30?Math.round(heroFxVal(fx,"substitute","chargeCap",6)):6;
  fx.ashCharges=Math.min(cap,(fx.ashCharges||0)+(n||1));
  side.floatAt(side.geo().heroX,side.geo().heroY-96,
    "🔥 Moral "+fx.ashCharges+"/"+cap,"#ffd93c",14);
  return fx.ashCharges;
}
/* Ash: troca de lugar com a unidade (ela luta ao lado dele,
   ele marca a casa dela). Se já havia unidade ao lado, ela
   volta para a casa marcada anterior se estiver livre, senão
   para a casa da nova unidade é ocupada pela marca e a antiga
   companheira é aposentada com Moral. */
function heroFxAshSwap(side,unit){
  var fx=side.fx;
  if(!fx||fx.heroId!=="ash"||!unit||unit.iceFrozen)return false;
  var board=side.board(), prev=fx.ashCompanion, prevCell=fx.ashCell;
  var stage=unit.stage;
  if(fx.extra80&&fx.invested>=60&&stage<FUSION_MAX-1&&
     (side.rng||Math.random)()<heroFxVal(fx,"bond","swapPromote")/100)
    stage++;
  fx.ashCompanion={species:unit.species,stage:stage,cool:0.2,pop:1};
  fx.ashCell={c:unit.c,r:unit.r};
  if(prev&&prevCell&&side.placeUnit&&
     !board[prevCell.c+","+prevCell.r]&&
     !(prevCell.c===unit.c&&prevCell.r===unit.r)){
    side.placeUnit(prevCell.c,prevCell.r,prev.species,prev.stage);
  }else if(prev)heroFxAshCharge(side,1);
  side.floatAt(side.geo().heroX,side.geo().heroY-96,
    "🧢 Troca de lugar!","#ffd93c",16);
  return true;
}
/* Ash: retira unidade de campo devolvendo parte da mana. */
function heroFxAshRetire(side,unit,summonCost){
  var fx=side.fx;
  if(!fx||fx.heroId!=="ash"||!unit||unit.iceFrozen)return 0;
  var pct=fx.invested>=30?heroFxVal(fx,"substitute","refundPct",35)/100:0.25;
  var base=summonCost||100;
  var refund=Math.round(base*pct*(1+unit.stage*0.9));
  if(refund>0)side.gainManaRaw(refund);
  heroFxAshCharge(side,1);
  if(fx.extra80&&side.refundHeroCd)side.refundHeroCd(0.08);
  side.floatAt(side.geo().heroX,side.geo().heroY-96,
    "🔄 Retirou! +"+refund+" 🧪","#7bf0a8",15);
  return refund;
}
/* Efeitos cruzados recebidos (PvP online/bot e coop). */
function heroFxReceive(side,ev){
  var fx=side.fx;
  if(!fx||!ev)return false;
  var time=side.time();
  if(ev.kind==="heroSteal"){
    fx.stolenPct=Math.max(0,Math.min(0.35,ev.pct||0));
    fx.stolenUntil=time+Math.max(0,Math.min(20,ev.dur||0));
    side.floatAt(360,side.geo().BY+110,
      "🧪 Mana sendo roubada!","#fda4af",16);
    return true;
  }
  if(ev.kind==="heroStolenMana"){
    var amt=Math.max(0,Math.min(200,ev.amount||0));
    if(amt>0)side.gainManaRaw(amt);
    return true;
  }
  if(ev.kind==="heroParalyze"){
    var dur=Math.max(0,Math.min(3,ev.dur||0));
    var units=Object.keys(side.board()).map(function(k){
      return side.board()[k];
    }).filter(function(u){
      return !((u.frozenUntil||0)>time)&&!((u.sleepUntil||0)>time);
    });
    units.sort(function(){return Math.random()-0.5;});
    units.slice(0,Math.max(1,Math.min(5,ev.count|0||1)))
      .forEach(function(u){
        if(time<(u.heroBubbleUntil||0)){
          heroFxPopBubble(side,u,"paralyze");
        }else u.frozenUntil=time+dur;
      });
    side.floatAt(360,side.geo().BY+110,
      "⛓️ Unidades paralisadas!","#c9b8ff",16);
    return true;
  }
  if(ev.kind==="heroDemote"){
    var demoted=typeof demoteRandomUnit==="function"
      ?demoteRandomUnit(side.board()):null;
    if(demoted){
      var ctr=side.cellCenter?side.cellCenter(demoted.c,demoted.r):null;
      if(ctr)side.floatAt(ctr.x,ctr.y-62,
        "🔮 Espírito: fusão −1","#c9b8ff",15);
    }
    return !!demoted;
  }
  if(ev.kind==="heroPromote"){
    var cands=Object.keys(side.board()).map(function(k){
      return side.board()[k];
    }).filter(function(u){return u.stage<FUSION_MAX-1;});
    if(!cands.length)return false;
    var u=cands[Math.floor(Math.random()*cands.length)];
    u.stage++; u.pop=Math.max(u.pop||0,0.9);
    var c2=side.cellCenter?side.cellCenter(u.c,u.r):null;
    if(c2)side.floatAt(c2.x,c2.y-62,
      "🔮 Espírito: fusão +1!","#c9b8ff",15);
    return true;
  }
  if(ev.kind==="heroRateCurse"){
    fx.enemyRatePct=Math.max(0,Math.min(0.4,ev.pct||0));
    fx.enemyRateUntil=time+Math.max(0,Math.min(15,ev.dur||0));
    side.floatAt(360,side.geo().BY+110,
      "🌫️ Maldição da Fraqueza!","#c9b8ff",16);
    return true;
  }
  if(ev.kind==="heroAllyRate"){
    fx.allyRatePct=Math.max(0,Math.min(0.6,ev.pct||0));
    fx.allyRateUntil=time+Math.max(0,Math.min(15,ev.dur||0));
    return true;
  }
  return false;
}
/* Campo vazio não bloqueia o herói (2.46): todos têm efeito
   útil sem monstro (barril, mana/coração, bolhas, lich/onda).
   Só não vale gastar a recarga quando não há monstro NEM
   unidade elegível para as bolhas do Charizard/Gengar. */
function heroFxCanActivate(side){
  if(!side||!side.hero)return false;
  var alive=side.enemies().some(function(e){
    return !e.dead&&side.canTarget(e);
  });
  if(alive)return true;
  if(side.hero.id==="charizard"||side.hero.id==="gengar"){
    var time=side.time(), board=side.board()||{};
    return Object.keys(board).some(function(k){
      return board[k]&&time>=(board[k].heroBubbleUntil||0);
    });
  }
  return ["pikachu","venusaur","blastoise","dragonite","ash","zekrom"]
    .indexOf(side.hero.id)>=0;
}
/* Ativável principal de cada herói. */
function heroFxActivate(side){
  var fx=side.fx, hero=side.hero, time=side.time(), s=side.scale();
  var alive=side.enemies().filter(function(e){
    return !e.dead&&side.canTarget(e);
  });
  fx.activations++;
  var dmgAll=function(mul){
    alive.slice().forEach(function(e){
      if(side.impactFx)side.impactFx(e);
      side.damage(e,hero.abilityBase*mul*s,hero.type);
    });
  };
  if(hero.id==="pikachu"){
    var dist=alive.length
      ?Math.max.apply(null,alive.map(function(e){return e.dist;}))+30
      :side.pathLen()*0.55;
    /* 2.33: barril sempre antes do toque no cristal (chefe incl.) */
    dist=Math.max(60,Math.min(side.pathLen()-(side.mode==="coop"?100:130),dist));
    var power=fx.secretReady&&fx.invested>=30
      ?1+heroFxVal(fx,"secret","power")/100:1;
    fx.secretReady=false;
    var hp=heroFxVal(fx,"barrel","hp")*s*power;
    fx.barrel={dist:dist,hp:hp,maxHp:hp,
      until:time+heroFxVal(fx,"barrel","duration",6),
      explosion:heroFxVal(fx,"barrel","explosion")*s*power,
      bornAt:time};
    var pos=side.posAt(dist);
    side.floatAt(pos.x,pos.y-64,"🛢️ Barril Elétrico!","#ffe94d",17);
    if(side.burstAt)side.burstAt(pos.x,pos.y,"#ffe94d",18);
    return {ok:true,barrel:fx.barrel};
  }
  if(hero.id==="venusaur"||hero.id==="blastoise"){
    var pct=Math.min(0.30,heroFxVal(fx,"steal","stealPct")/100);
    var dur=heroFxVal(fx,"steal","bonusDur",6);
    fx.manaBonusUntil=time+dur;
    fx.manaBonusPct=fx.extra80?0.25:0.10;
    if(side.mode==="pvp"&&side.cross)
      side.cross({kind:"heroSteal",pct:pct,dur:dur});
    else{
      fx.copyPct=pct; fx.copyUntil=time+dur;
    }
    dmgAll(0.55);
    alive.forEach(function(e){
      if(e.dead)return;
      if(hero.id==="venusaur"){
        if(typeof applyHardControl==="function")
          applyHardControl(e,heroFxVal(fx,"steal","rootDur",0.6),time,
            {hero:true});
        if(side.addDot)side.addDot(e,"plant",(hero.dotBase||988)*s,4);
      }else{
        var push=heroFxVal(fx,"steal","push",60)*(fx.extra80?2:1);
        if(typeof applyPushback==="function"){
          applyPushback(e,push,time,{guaranteed:true});
          var p=side.enemyPos(e);e.x=p.x;e.y=p.y;
        }
        if(typeof applySlow==="function")
          applySlow(e,0.35,3.8,time);
      }
    });
    /* Coração do Venusaur (1.91): fonte legítima e única de cura,
       com trava de 60s por lado — sem isso o bot (que ativa sozinho
       na hora certa) recuperava 1 coração a cada ~27s para sempre,
       sem nenhum sinal visual no tabuleiro dele. Só consome a trava
       se o coração realmente voltou. */
    if(hero.id==="venusaur"&&side.healHeart&&
       time>=(fx.heartHealReadyAt||0)){
      if(side.healHeart())fx.heartHealReadyAt=time+60;
    }
    if(fx.invested>=60){
      fx.secretBuffUntil=time+heroFxVal(fx,"secret","duration",6);
      fx.secretBuffDmg=heroFxVal(fx,"secret","dmgBuff")/100;
      fx.secretBuffRate=fx.extra80?fx.secretBuffDmg/2:0;
      var gain=heroFxVal(fx,"secret","manaGain");
      if(gain>0)side.gainManaRaw(gain);
    }
    side.floatAt(360,side.geo().BY+110,
      side.mode==="pvp"?"🧪 Roubando mana!":"🧪 Copiando mana!",
      "#7bf0a8",16);
    return {ok:true};
  }
  if(hero.id==="charizard"||hero.id==="gengar"){
    dmgAll(0.5);
    alive.forEach(function(e){
      if(e.dead)return;
      if(hero.id==="charizard"&&side.addDot)
        side.addDot(e,"fire",(hero.dotBase||1352)*s,4.5);
      if(hero.id==="gengar"){
        if(typeof applyHardControl==="function")
          applyHardControl(e,1.6,time,{hero:true});
        if(side.addDot)side.addDot(e,"ghost",(hero.dotBase||936)*s,4);
      }
    });
    var units=Object.keys(side.board()).map(function(k){
      return side.board()[k];
    }).sort(function(a,b){return b.stage-a.stage;});
    var count=Math.max(1,Math.round(heroFxVal(fx,"bubble","units",2)));
    var bubbled=0;
    units.forEach(function(u){
      if(bubbled>=count)return;
      if(time<(u.heroBubbleUntil||0))return;
      heroFxGiveBubble(side,u,1); bubbled++;
    });
    side.floatAt(360,side.geo().BY+110,
      "🫧 Bolhas em "+bubbled+" unidade"+(bubbled===1?"":"s")+"!",
      "#bdeaff",16);
    return {ok:true,bubbled:bubbled};
  }
  if(hero.id==="dragonite"){
    dmgAll(0.6);
    alive.forEach(function(e){
      if(e.dead)return;
      if(typeof applyPushback==="function"){
        applyPushback(e,90,time,{guaranteed:true});
        var p=side.enemyPos(e);e.x=p.x;e.y=p.y;
      }
      if(typeof applySlow==="function")applySlow(e,0.45,3.2,time);
    });
    var first=alive.slice().sort(function(a,b){return b.dist-a.dist;})[0];
    fx.lich={dist:first?first.dist:side.pathLen()*0.5,
      until:time+28,cool:0.3,pop:1};
    if(side.mode==="pvp"&&side.cross){
      side.cross({kind:"heroParalyze",dur:2.8,
        count:Math.round(heroFxVal(fx,"lacaio","paralyzeUnits",2))});
      if(fx.invested>=30)
        side.cross({kind:"heroRateCurse",
          pct:heroFxVal(fx,"curse","enemyRate")/100,
          dur:heroFxVal(fx,"curse","duration",6)});
    }else{
      fx.holdUntil=time+7;
      if(side.mode==="coop"&&fx.invested>=30&&side.cross)
        side.cross({kind:"heroAllyRate",
          pct:heroFxVal(fx,"curse","enemyRate")/100*(fx.extra80?2:1),
          dur:heroFxVal(fx,"curse","duration",6)});
      side.floatAt(360,side.geo().BY+110,
        "🐉 Onda segurada!","#c9b8ff",16);
    }
    return {ok:true,lich:fx.lich};
  }
  if(hero.id==="ash"){
    dmgAll(0.7);
    alive.forEach(function(e){
      if(e.dead)return;
      if(typeof applyPushback==="function"){
        applyPushback(e,85,time,{guaranteed:true});
        var p=side.enemyPos(e);e.x=p.x;e.y=p.y;
      }
      if(typeof applySlow==="function")applySlow(e,0.45,3,time);
      if(fx.extra80&&typeof applyHardControl==="function")
        applyHardControl(e,e.kind==="boss"?0.1:e.kind==="miniboss"?0.25:0.7,time,{hero:true});
    });
    var chargeBonus=(fx.ashCharges||0)*heroFxVal(fx,"pressure","chargeBonus")/100;
    fx.ashBuffUntil=time+heroFxVal(fx,"pressure","duration",6);
    fx.ashBuffDmg=heroFxVal(fx,"pressure","dmgBuff")/100+chargeBonus;
    fx.ashBuffCrit=heroFxVal(fx,"pressure","critBuff")/100+chargeBonus/2;
    side.floatAt(360,side.geo().BY+110,"📣 Pressão Total!","#ffd93c",17);
    return {ok:true};
  }
  if(hero.id==="zekrom"){
    dmgAll(0.85*heroFxVal(fx,"storm","stormDmg",100)/100);
    alive.forEach(function(e){
      if(e.dead)return;
      if(typeof applyPushback==="function"){
        applyPushback(e,heroFxVal(fx,"storm","push",60),time,{guaranteed:true});
        var p=side.enemyPos(e);e.x=p.x;e.y=p.y;
      }
      if(typeof applySlow==="function")
        applySlow(e,0.55,heroFxVal(fx,"storm","slowDur",2.8),time);
      if(fx.extra80&&typeof applyHardControl==="function")
        applyHardControl(e,e.kind==="boss"?0.1:e.kind==="miniboss"?0.3:0.8,time,{hero:true});
    });
    var board=side.board(), promoted=false;
    var cands=heroFxZekromCells(fx).map(function(cell){
      return board[cell.c+","+cell.r];
    }).filter(function(u){return u&&u.stage<FUSION_MAX-1&&!u.iceFrozen;});
    var chance=fx.invested>=60?heroFxVal(fx,"divine","chance",13)/100:0.08;
    if(cands.length&&(side.rng||Math.random)()<chance){
      var u=cands[Math.floor((side.rng||Math.random)()*cands.length)];
      u.stage++; u.pop=Math.max(u.pop||0,0.9); promoted=true;
      var ctr=side.cellCenter?side.cellCenter(u.c,u.r):null;
      if(ctr)side.floatAt(ctr.x,ctr.y-84,"✨ Fusão +1!","#7dd8f7",16);
    }
    if(!promoted&&side.refundHeroCd)
      side.refundHeroCd((fx.extra80?0.5:
        fx.invested>=60?heroFxVal(fx,"divine","cdRefund",20)/100:0.15));
    side.floatAt(360,side.geo().BY+110,"⛈️ Tempestade Voltaica!","#7dd8f7",17);
    return {ok:true,promoted:promoted};
  }
  return {ok:false};
}
/* Segundo Vento: chamado logo após ativar; devolve a fração da
   recarga restaurada (0 se não ativou). */
function heroFxSecondWind(side){
  var fx=side.fx;
  if(!fx||fx.invested<80)return 0;
  var sw=heroSecondWind(side.hero), time=side.time();
  if(time<fx.secondWindNext)return 0;
  if((side.rng||Math.random)()>=sw.chance)return 0;
  fx.secondWindNext=time+sw.interval;
  side.floatAt(side.geo().heroX,side.geo().heroY-96,
    "🪽 Segundo Vento!","#bdeaff",16);
  return sw.restore;
}
/* Movimento do monstro contra barril/poça/onda segurada.
   Devolve a distância permitida neste passo. */
function heroFxEnemyAdvance(side,e,dt,desiredDist){
  var fx=side.fx;
  if(!fx||e.dead)return desiredDist;
  var time=side.time();
  if(time<fx.holdUntil&&side.canTarget(e)){
    var holdMul=e.kind==="boss"?0.6:e.kind==="miniboss"?0.35:0;
    desiredDist=e.dist+(desiredDist-e.dist)*holdMul;
  }
  (fx.traps||[]).forEach(function(trap){
    if(time>=trap.until)return;
    if(e.dist<trap.dist&&desiredDist>=trap.dist&&side.canTarget(e)){
      if(typeof applySlow==="function")
        applySlow(e,Math.max(0.3,1-trap.slowPct),2.5,time);
      e.heroFlaskMarkUntil=time+8;
      e.heroFlaskManaInc=heroFxVal(fx,"flask","manaInc")/100;
    }
  });
  var barrel=fx.barrel;
  if(barrel&&time<barrel.until&&side.canTarget(e)&&
     e.dist<barrel.dist&&desiredDist>=barrel.dist-6){
    var dps=e.kind==="boss"?2600:e.kind==="miniboss"?900:
      e.kind==="tank"?420:e.kind==="fast"?140:180;
    barrel.hp-=dps*dt*Math.max(1,side.scale());
    if(barrel.hp<=0)heroFxExplodeBarrel(side);
    return Math.min(desiredDist,barrel.dist-6);
  }
  return desiredDist;
}
function heroFxExplodeBarrel(side){
  var fx=side.fx, barrel=fx&&fx.barrel;
  if(!barrel)return false;
  fx.barrel=null;
  var pos=side.posAt(barrel.dist), time=side.time();
  side.floatAt(pos.x,pos.y-64,"💥 Barril explodiu!","#ffe94d",17);
  if(side.burstAt)side.burstAt(pos.x,pos.y,"#ffe94d",26);
  side.enemies().slice().forEach(function(e){
    if(e.dead||!side.canTarget(e))return;
    if(Math.abs(e.dist-barrel.dist)>130)return;
    side.damage(e,barrel.explosion,"electric");
    if(!e.dead&&fx.extra80&&typeof applyHardControl==="function")
      applyHardControl(e,e.kind==="boss"?0.15:
        e.kind==="miniboss"?0.3:0.8,time,{hero:true});
  });
  if(fx.invested>=30){
    var mana=heroFxVal(fx,"secret","manaRefund");
    if(mana>0)side.gainManaRaw(mana);
    if(side.refundHeroCd)
      side.refundHeroCd(heroFxVal(fx,"secret","cdRefund")/100);
  }
  return true;
}
/* Passo contínuo: barril expirando, defesa oculta, bolhas
   vencendo, frasco em mini-chefe, bônus de chefe, Lich e lacaio. */
function heroFxStep(side,dt){
  var fx=side.fx;
  if(!fx)return;
  if(fx.heroId==="ash")heroFxAshStep(side,dt);
  var time=side.time();
  fx.traps=(fx.traps||[]).filter(function(t){return time<t.until;});
  if(fx.barrel&&time>=fx.barrel.until)heroFxExplodeBarrel(side);
  /* Bônus ao chefe entrar / mana ao chefe cair (Pikachu). */
  side.enemies().forEach(function(e){
    if(e.kind!=="boss"&&e.kind!=="miniboss")return;
    var id=(e.bossId||e.name)+"-"+(e.bossN||"")+"-"+Math.round(e.maxHp);
    if(fx.heroId==="pikachu"&&fx.invested>=60&&!fx.bossSeen[id]){
      fx.bossSeen[id]=true;
      fx.bossBuffUntil=time+heroFxVal(fx,"fury","duration",5);
    }
    if((fx.heroId==="venusaur"||fx.heroId==="blastoise")&&
       e.kind==="miniboss"&&!fx.bossSeen["flask-"+id]){
      fx.bossSeen["flask-"+id]=true;
      heroFxLaunchFlask(side);
    }
    if(e.dead&&fx.heroId==="pikachu"&&fx.invested>=60&&
       !fx.bossManaPaid[id]){
      fx.bossManaPaid[id]=true;
      side.gainManaRaw(Math.max(25,Math.round((e.reward||0)*0.15)));
      if(fx.extra80)
        fx.bossBuffUntil=Math.max(fx.bossBuffUntil,
          time+heroFxVal(fx,"fury","duration",5));
    }
  });
  /* Bolhas vencendo geram mana; defesa oculta limpa negativos. */
  var board=side.board();
  Object.keys(board).forEach(function(k){
    var u=board[k];
    if(u.heroBubbleUntil&&time>=u.heroBubbleUntil)
      heroFxPopBubble(side,u,"expire");
  });
  if((fx.heroId==="charizard"||fx.heroId==="gengar")&&
     fx.invested>=0&&time>=fx.defenseAt){
    fx.defenseAt=time+2;
    Object.keys(board).forEach(function(k){
      var u=board[k];
      var negative=(u.frozenUntil||0)>time||(u.sleepUntil||0)>time;
      if(!negative)return;
      if((side.rng||Math.random)()>=
         heroFxVal(fx,"defense","chance")/100)return;
      if(time<(u.heroBubbleUntil||0)){
        heroFxPopBubble(side,u,"defense");
        u.frozenUntil=0;u.sleepUntil=0;
        heroFxDefenseCleanse(side,u);
      }else{
        u.frozenUntil=0;u.sleepUntil=0;
        heroFxGiveBubble(side,u,0.7);
        heroFxDefenseCleanse(side,u);
      }
    });
  }
  /* Guardião Espectral + lacaio (Dragonite). */
  if(fx.heroId==="dragonite"){
    if(fx.lich&&time>=fx.lich.until)fx.lich=null;
    var alive=side.enemies().filter(function(e){
      return !e.dead&&side.canTarget(e);
    });
    if(fx.lich&&alive.length){
      var first=alive.slice().sort(function(a,b){
        return b.dist-a.dist;
      })[0];
      var dir=Math.sign(first.dist-fx.lich.dist);
      fx.lich.dist+=dir*Math.min(Math.abs(first.dist-fx.lich.dist),
        58*dt);
      if(fx.extra80)alive.forEach(function(e){
        if(Math.abs(e.dist-fx.lich.dist)<110&&
           typeof applySlow==="function")
          applySlow(e,e.kind==="boss"?0.85:0.7,0.6,time);
      });
      fx.lich.cool-=dt;
      if(fx.lich.cool<=0){
        var lacaioRate=fx.lacaio
          ?speciesRate(fx.lacaio.species,fx.level):1;
        fx.lich.cool=1/Math.max(0.4,lacaioRate);
        var soulMul=1+(fx.extra80
          ?fx.souls*heroFxVal(fx,"death","soulDmg")/100:0);
        var dmg=heroFxVal(fx,"lacaio","lichDmg")*side.scale()*soulMul;
        var lethal=heroFxVal(fx,"lacaio","lethal")/100;
        var killed=false;
        alive.slice().forEach(function(e){
          if(Math.abs(e.dist-fx.lich.dist)>105)return;
          if(e.kind!=="boss"&&e.kind!=="miniboss"&&
             (side.rng||Math.random)()<lethal){
            side.damage(e,e.hp*4,"dragon"); killed=true;
          }else side.damage(e,dmg,"dragon");
        });
        var pos=side.posAt(fx.lich.dist);
        if(side.burstAt)side.burstAt(pos.x,pos.y,"#c9b8ff",12);
        if(killed&&fx.extra80)alive.forEach(function(e){
          if(!e.dead&&e.kind!=="boss"&&e.kind!=="miniboss"&&
             Math.abs(e.dist-fx.lich.dist)<110&&
             typeof applyHardControl==="function")
            applyHardControl(e,1,time);
        });
      }
    }
    if(fx.lacaio&&alive.length){
      fx.lacaio.cool-=dt;
      if(fx.lacaio.cool<=0){
        var sp=SPECIES[fx.lacaio.species];
        var rate=speciesRate(fx.lacaio.species,fx.level)*
          FUSION_RATE_MUL[fx.lacaio.stage];
        if(fx.invested>=30)
          rate*=1+heroFxVal(fx,"curse","rateBuff")/100;
        fx.lacaio.cool=1/Math.max(0.3,rate);
        var nearLich=fx.lich?alive.filter(function(e){
          return Math.abs(e.dist-fx.lich.dist)<190;
        }):[];
        var target=(nearLich.length?nearLich:alive).slice()
          .sort(function(a,b){return b.dist-a.dist;})[0];
        if(target){
          var dmg2=speciesCollectionDamage(fx.lacaio.species,fx.level)*
            FUSION_DMG_MUL[fx.lacaio.stage]*
            (1+heroFxVal(fx,"lacaio","dmgBuff")/100)*
            (1+fx.souls*heroFxVal(fx,"death","soulDmg")/100)*
            (nearLich.length?1.5:1);
          var crit=fx.invested>=60
            ?heroFxVal(fx,"enchant","crit")/100:0;
          if((side.rng||Math.random)()<crit)
            dmg2*=2+heroFxVal(fx,"enchant","critDmg")/100;
          var lethal2=fx.invested>=0
            ?heroFxVal(fx,"death","lethal")/100:0;
          if(target.kind!=="boss"&&target.kind!=="miniboss"&&
             (side.rng||Math.random)()<lethal2)
            side.damage(target,target.hp*4,sp.type);
          else side.damage(target,dmg2,sp.type);
          if(side.projectileFx)side.projectileFx(target,fx.lacaio);
        }
      }
    }
  }
}
/* Companheira do Ash atacando ao lado dele. */
function heroFxAshStep(side,dt){
  var fx=side.fx;
  if(!fx||fx.heroId!=="ash"||!fx.ashCompanion)return;
  var alive=side.enemies().filter(function(e){
    return !e.dead&&side.canTarget(e);});
  if(!alive.length)return;
  var comp=fx.ashCompanion;
  comp.cool-=dt;
  if(comp.cool>0)return;
  var sp=SPECIES[comp.species];
  var rate=speciesRate(comp.species,fx.level)*FUSION_RATE_MUL[comp.stage];
  if(fx.invested>=60)rate*=1+heroFxVal(fx,"bond","companionRate")/100;
  comp.cool=1/Math.max(0.3,rate);
  var target=alive.slice().sort(function(a,b){return b.dist-a.dist;})[0];
  if(!target)return;
  var dmg=speciesCollectionDamage(comp.species,fx.level)*
    FUSION_DMG_MUL[comp.stage]*
    (1+heroFxVal(fx,"command","companionDmg")/100);
  var crit=heroFxVal(fx,"command","crit")/100;
  if((side.rng||Math.random)()<crit)
    dmg*=2+heroFxVal(fx,"command","critDmg")/100;
  side.damage(target,dmg,sp.type);
  if(side.projectileFx)side.projectileFx(target,comp);
}
function heroFxStepAshHook(side,dt){heroFxAshStep(side,dt);}
/* Resumo para espelho/snapshot (sem estado interno). */
function heroFxSnapshot(fx,time){
  if(!fx)return null;
  return {heroId:fx.heroId,invested:fx.invested,souls:fx.souls||0,
    barrel:fx.barrel?{dist:Math.round(fx.barrel.dist),
      hpFrac:fx.barrel.maxHp?Math.max(0,fx.barrel.hp/fx.barrel.maxHp):0,
      left:Math.max(0,fx.barrel.until-time)}:null,
    traps:(fx.traps||[]).map(function(t){
      return {dist:Math.round(t.dist),left:Math.max(0,t.until-time),
        kind:t.kind};
    }),
    lich:fx.lich?{dist:Math.round(fx.lich.dist),
      left:Math.max(0,fx.lich.until-time)}:null,
    lacaio:fx.lacaio?{species:fx.lacaio.species,
      stage:fx.lacaio.stage}:null,
    ashCharges:fx.ashCharges||0,
    ashCell:fx.ashCell?{c:fx.ashCell.c,r:fx.ashCell.r}:null,
    ashCompanion:fx.ashCompanion?{species:fx.ashCompanion.species,
      stage:fx.ashCompanion.stage}:null,
    zekromCells:fx.heroId==="zekrom"?heroFxZekromCells(fx):null,
    holdIn:Math.max(0,(fx.holdUntil||0)-time)};
}
function heroFxView(fx,time,posAt,heroX,heroY){
  var snap=heroFxSnapshot(fx,time);
  if(!snap)return null;
  return heroFxSnapshotView(snap,posAt,heroX,heroY);
}
function heroFxSnapshotView(snap,posAt,heroX,heroY){
  if(!snap)return null;
  var ent=function(o,icon){
    if(!o)return null;
    var p=posAt(o.dist);
    return {x:p.x,y:p.y,dist:o.dist,icon:icon,
      hpFrac:o.hpFrac,left:o.left,kind:o.kind};
  };
  return {heroId:snap.heroId,souls:snap.souls||0,
    barrel:ent(snap.barrel,"🛢️"),
    traps:(snap.traps||[]).map(function(t){return ent(t,"🧪");}),
    lich:ent(snap.lich,"👻"),
    lacaio:snap.lacaio?{x:heroX-58,y:heroY-6,
      species:snap.lacaio.species,stage:snap.lacaio.stage,
      dex:fusionDex(snap.lacaio.species,snap.lacaio.stage)}:null,
    ashCharges:snap.ashCharges||0,ashCell:snap.ashCell||null,
    ashCompanion:snap.ashCompanion?{x:heroX-58,y:heroY-6,
      species:snap.ashCompanion.species,stage:snap.ashCompanion.stage,
      dex:fusionDex(snap.ashCompanion.species,snap.ashCompanion.stage)}:null,
    zekromCells:snap.zekromCells||null,
    holdIn:snap.holdIn||0};
}
function heroSkillsText(hero){
  var defs=heroSkillDefs(hero);
  return defs.map(function(s){
    return s.icon+" "+s.name+(s.unlockAt?" (abre com "+s.unlockAt+
      " pontos investidos)":"")+": "+s.desc+
      (s.extra80?" Com 80 pontos investidos: "+s.extra80:"");
  }).join(" ");
}
