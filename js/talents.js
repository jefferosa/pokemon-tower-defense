/* Talentos: árvore por Pokémon/herói liberada com Fragmentos de Talento.
   Cada carta tem 6 talentos em 3 fileiras (2 por fileira). Para liberar
   uma fileira é preciso ter pelo menos 1 talento da fileira anterior e
   o nível de coleção mínimo da fileira. Os bônus valem de verdade na
   batalha (dano, velocidade, alcance, habilidade e maestria exclusiva). */

var TALENT_ITEM = {name:"Fragmento de Talento", plural:"Fragmentos de Talento", icon:"🧩"};

/* Maestria exclusiva de cada tipo (último talento, fileira 3). */
var TALENT_MASTERY = {
  fire:    {name:"Chamas Eternas",    desc:"Queimadura +60% de dano e dura +1s."},
  water:   {name:"Correnteza",        desc:"Desaceleração bem mais forte e longa."},
  plant:   {name:"Raízes Profundas",  desc:"Chance de prender com cipós sobe para 25%."},
  electric:{name:"Tempestade Viva",   desc:"Raio salta para +1 alvo e mantém 70% do dano."},
  ice:     {name:"Zero Absoluto",     desc:"Chance de congelar sobe para 25%."},
  rock:    {name:"Terremoto",         desc:"Área do desmoronamento maior e dano em área de 80%."},
  ghost:   {name:"Maldição Suprema",  desc:"Maldição drena até 1,6% da vida máxima por segundo."},
  psychic: {name:"Mente Dominante",   desc:"Confusão: 30% de chance, atordoa e empurra mais longe."},
  dragon:  {name:"Fúria Ancestral",   desc:"Crítico de 30% e explosão em área maior."},
  fighting:{name:"Punho Perfeito",    desc:"Chance de crítico sobe para 40% (2,5× de dano)."},
  steel:   {name:"Campo Total",       desc:"Defesa quebrada: cada acúmulo faz o alvo receber +12% (até 8)."},
  poison:  {name:"Veneno Mortal",     desc:"Veneno acumula mais forte e rouba mana com 25% de chance."}
};

function talentDefsFor(sp){
  var mastery = TALENT_MASTERY[sp.type] || {name:"Maestria", desc:"Habilidade exclusiva reforçada."};
  return [
    {id:"dmg",     tier:1, icon:"⚔️", name:"Força Crescente",   desc:"+8% de dano.",                                  cost:1, reqLevel:1},
    {id:"rate",    tier:1, icon:"💨", name:"Reflexos Rápidos",  desc:"+6% de velocidade de ataque.",                  cost:1, reqLevel:1},
    {id:"range",   tier:2, icon:"🎯", name:"Olho de Águia",     desc:"+14 de alcance.",                               cost:2, reqLevel:3},
    {id:"ability", tier:2, icon:"✨", name:"Habilidade Afiada", desc:"Efeito da habilidade exclusiva +20%.",          cost:2, reqLevel:3},
    {id:"crit",    tier:3, icon:"💥", name:"Golpe Certeiro",    desc:"10% de chance de crítico com 2× de dano.",      cost:3, reqLevel:5},
    {id:"mastery", tier:3, icon:"👑", name:mastery.name,        desc:mastery.desc,                                    cost:3, reqLevel:5}
  ];
}
function heroTalentDefs(hero){
  return [
    {id:"dmg",     tier:1, icon:"⚔️", name:"Força do Herói",    desc:"+10% de dano do herói.",                       cost:1, reqLevel:1},
    {id:"rate",    tier:1, icon:"💨", name:"Reflexos do Herói", desc:"+8% de velocidade de ataque do herói.",         cost:1, reqLevel:1},
    {id:"range",   tier:2, icon:"🎯", name:"Visão Ampla",       desc:"+25 de alcance do herói.",                      cost:2, reqLevel:3},
    {id:"ability", tier:2, icon:"✨", name:"Poder Supremo",     desc:"Habilidade do herói causa +25% de dano.",       cost:2, reqLevel:3},
    {id:"crit",    tier:3, icon:"💥", name:"Golpe Certeiro",    desc:"15% de chance de crítico com 2× de dano.",      cost:3, reqLevel:5},
    {id:"mastery", tier:3, icon:"👑", name:"Recarga Veloz",     desc:"Habilidade recarrega 25% mais rápido.",         cost:3, reqLevel:5}
  ];
}
var TALENT_IDS = ["dmg","rate","range","ability","crit","mastery"];
function sanitizeTalents(list){
  if(!Array.isArray(list)) return [];
  return TALENT_IDS.filter(function(id){return list.indexOf(id)>=0;});
}
function hasTalent(state,id){
  return !!(state && Array.isArray(state.talents) && state.talents.indexOf(id)>=0);
}
/* Estado de um talento: "unlocked" | "available" | "locked" (+ motivo). */
function talentStatus(state, def, defs){
  if(hasTalent(state,def.id)) return {state:"unlocked", reason:"Liberado ✓"};
  if(!state || !state.unlocked) return {state:"locked", reason:"Capture primeiro"};
  if((state.level||1) < def.reqLevel)
    return {state:"locked", reason:"Coleção Nv. "+def.reqLevel};
  if(def.tier>1){
    var prev = defs.filter(function(d){return d.tier===def.tier-1;});
    var anyPrev = prev.some(function(d){return hasTalent(state,d.id);});
    if(!anyPrev) return {state:"locked", reason:"Libere 1 da fileira "+(def.tier-1)};
  }
  if((META.talentShards||0) < def.cost)
    return {state:"locked", reason:"Faltam "+TALENT_ITEM.icon+" "+(def.cost-(META.talentShards||0))};
  return {state:"available", reason:"Liberar por "+TALENT_ITEM.icon+" "+def.cost};
}
function unlockTalent(state, def, defs, displayName){
  var st = talentStatus(state,def,defs);
  if(st.state!=="available"){ toast(st.reason); return false; }
  META.talentShards -= def.cost;
  if(!Array.isArray(state.talents)) state.talents = [];
  state.talents.push(def.id);
  toast("🧩 Talento liberado: "+def.name+" ("+displayName+")!");
  sfx("merge");
  return true;
}
/* Bônus somados dos talentos de uma carta (Pokémon). */
function talentBonuses(idx){
  var st = META.cards[idx];
  return {
    dmgMul:    hasTalent(st,"dmg") ? 1.08 : 1,
    rateMul:   hasTalent(st,"rate") ? 1.06 : 1,
    rangeAdd:  hasTalent(st,"range") ? 14 : 0,
    abilityMul:hasTalent(st,"ability") ? 1.2 : 1,
    critChance:hasTalent(st,"crit") ? 0.10 : 0,
    mastery:   hasTalent(st,"mastery")
  };
}
function heroTalentBonuses(heroId){
  var st = META.heroes[heroId];
  return {
    dmgMul:    hasTalent(st,"dmg") ? 1.10 : 1,
    rateMul:   hasTalent(st,"rate") ? 1.08 : 1,
    rangeAdd:  hasTalent(st,"range") ? 25 : 0,
    abilityMul:hasTalent(st,"ability") ? 1.25 : 1,
    critChance:hasTalent(st,"crit") ? 0.15 : 0,
    cdMul:     hasTalent(st,"mastery") ? 0.75 : 1
  };
}
function grantTalentShards(qty){
  qty = Math.max(0, qty|0);
  META.talentShards = (META.talentShards||0) + qty;
  return qty;
}
