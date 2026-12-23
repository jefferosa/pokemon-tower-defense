/* Talentos com CAMINHOS DE FORMA (estilo Rush Royale).
   Cada Pokémon/herói tem um tronco comum (dano + velocidade) e depois
   escolhe UM caminho exclusivo: cada caminho tem uma especialização e,
   no último nó, uma FORMA que muda imagem, tipo e habilidade na batalha
   (ex.: Charizard → Mega Charizard X, Mega Charizard Y ou Gigantamax).
   Escolher um caminho fecha os outros; dá para resetar os talentos da
   carta devolvendo todos os Fragmentos gastos nela e escolher de novo.
   Liberar custa Fragmentos de Talento + nível de coleção mínimo. */

var TALENT_ITEM = {name:"Fragmento de Talento", plural:"Fragmentos de Talento", icon:"🧩"};

/* Maestria exclusiva de cada tipo (efeito reforçado da habilidade). */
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
  poison:  {name:"Veneno Mortal",     desc:"Veneno acumula mais forte e rouba mana com 25% de chance."},
  normal:  {name:"Instinto Supremo",  desc:"Críticos bem mais frequentes e fortes."},
  flying:  {name:"Ventos Dominantes", desc:"Rajadas empurram muito mais longe."},
  ground:  {name:"Falha Sísmica",     desc:"Tremor em área maior, com dano em área de 80%."},
  bug:     {name:"Enxame Implacável", desc:"Veneno/sonolência reforçados e ataques rapidíssimos."},
  fairy:   {name:"Encanto Supremo",   desc:"Chance de atordoar bem maior."}
};

/* Caminhos de forma. dex = arte oficial da forma (PokeAPI/sprites);
   quando a espécie não tem forma oficial, dex é a forma final e a forma
   é uma especialização nomeada com aura própria (aura) e habilidade nova.
   fx: efeitos reais na batalha (ver talentBonuses/applyHit/useAbility). */
var FORM_PATHS = {
  charizard: [
    {id:"megax", name:"Mega Charizard X", dex:10034, types:["fire","dragon"], type:"dragon",
     ability:"Garra de Dragão", abilityKind:"fire",
     desc:"Vira Fogo/Dragão: dano de dragão, queimadura brutal e críticos de garra.",
     specName:"Chama Azul", specDesc:"Queimadura reforçada (maestria) e +10% de crítico.",
     specFx:{critChance:0.10},
     fx:{dmgMul:1.35, critChance:0.15, mastery:true, aura:"#38bdf8"}},
    {id:"megay", name:"Mega Charizard Y", dex:10035, types:["fire"], type:"fire",
     ability:"Sol Ardente", abilityKind:"fire",
     desc:"O sol queima o campo: cada acerto incendeia também os vizinhos do alvo.",
     specName:"Asas do Sol", specDesc:"+7% de dano e queimadura reforçada (maestria).",
     specFx:{dmgMul:1.07},
     fx:{dmgMul:1.32, mastery:true, splash:{radius:86,factor:0.45}, aura:"#fbbf24"}},
    {id:"gmax", name:"Gigantamax Charizard", dex:10196, types:["fire"], type:"fire",
     ability:"G-Max Wildfire", abilityKind:"fire",
     desc:"Forma gigante: dano massivo e um incêndio que se espalha em área enorme.",
     specName:"Corpo Gigante", specDesc:"+20% de dano já na especialização.",
     specFx:{dmgMul:1.2},
     fx:{dmgMul:1.5, rateMul:0.92, mastery:true, splash:{radius:120,factor:0.6}, aura:"#fb7185"}}
  ],
  blastoise: [
    {id:"mega", name:"Mega Blastoise", dex:10036, types:["water"], type:"water",
     ability:"Mega Lançador", abilityKind:"water",
     desc:"Canhão gigante: dano enorme em qualquer distância, desacelera como uma correnteza.",
     specName:"Canhão Reforçado", specDesc:"+7% de dano e desaceleração reforçada (maestria).",
     specFx:{dmgMul:1.07},
     fx:{dmgMul:1.42, mastery:true, aura:"#38bdf8"}},
    {id:"gmax", name:"Gigantamax Blastoise", dex:10197, types:["water"], type:"water",
     ability:"G-Max Cannonade", abilityKind:"water",
     desc:"Fortaleza viva: bombardeia a área e empurra os inimigos para trás.",
     specName:"Casco Fortaleza", specDesc:"+20% de dano já na especialização.",
     specFx:{dmgMul:1.2},
     fx:{dmgMul:1.45, rateMul:0.94, mastery:true, splash:{radius:100,factor:0.5}, push:26, aura:"#60a5fa"}}
  ],
  venusaur: [
    {id:"mega", name:"Mega Venusaur", dex:10033, types:["plant","poison"], type:"plant",
     ability:"Flor Suprema", abilityKind:"plant",
     desc:"A flor gigante envenena e prende os inimigos com cipós o tempo todo.",
     specName:"Raízes Profundas", specDesc:"Chance de prender com cipós sobe para 25% (maestria).",
     specFx:{},
     fx:{dmgMul:1.3, mastery:true, aura:"#4ade80"}},
    {id:"gmax", name:"Gigantamax Venusaur", dex:10195, types:["plant","poison"], type:"plant",
     ability:"G-Max Vine Lash", abilityKind:"plant",
     desc:"Chicotes de cipó gigantes atingem a área toda e prendem o bando.",
     specName:"Flor Gigante", specDesc:"+20% de dano já na especialização.",
     specFx:{dmgMul:1.2},
     fx:{dmgMul:1.45, rateMul:0.94, mastery:true, splash:{radius:104,factor:0.55}, aura:"#22c55e"}}
  ],
  pikachu: [
    {id:"gmax", name:"Gigantamax Pikachu", dex:10199, types:["electric"], type:"electric",
     ability:"G-Max Volt Crash", abilityKind:"electric",
     desc:"Pikachu gigante: o raio salta para mais alvos e pode paralisar o bando.",
     specName:"Bochechas Gigantes", specDesc:"Raio salta para +1 alvo (maestria).",
     specFx:{},
     fx:{dmgMul:1.4, mastery:true, stunChance:0.18, aura:"#facc15"}},
    {id:"alola", name:"Raichu de Alola", dex:10100, types:["electric","psychic"], type:"psychic",
     ability:"Surfe Psíquico", abilityKind:"psychic",
     desc:"Vira Elétrico/Psíquico: confunde, atordoa e empurra os inimigos.",
     specName:"Cauda Prancha", specDesc:"+12% de velocidade de ataque já na especialização.",
     specFx:{rateMul:1.12},
     fx:{dmgMul:1.25, rateMul:1.12, mastery:true, aura:"#f472b6"}}
  ],
  golem: [
    {id:"alola", name:"Golem de Alola", dex:10111, types:["rock","electric"], type:"electric",
     ability:"Canhão Elétrico", abilityKind:"electric",
     desc:"Vira Pedra/Elétrico: dispara pedras carregadas que saltam entre alvos.",
     specName:"Cristais Carregados", specDesc:"Raio salta para +1 alvo (maestria).",
     specFx:{},
     fx:{dmgMul:1.3, mastery:true, aura:"#facc15"}},
    {id:"quake", name:"Golem Sísmico", dex:76, types:["rock"], type:"rock",
     ability:"Terremoto", abilityKind:"rock",
     desc:"Especialização sísmica: desmoronamento em área enorme, dano brutal.",
     specName:"Placas Tectônicas", specDesc:"+20% de dano já na especialização.",
     specFx:{dmgMul:1.2},
     fx:{dmgMul:1.5, rateMul:0.9, mastery:true, aura:"#d97706"}}
  ],
  mamoswine: [
    {id:"glacial", name:"Mamoswine Glacial", dex:473, types:["ice"], type:"ice",
     ability:"Zero Absoluto", abilityKind:"ice",
     desc:"Especialização glacial: congela os inimigos com muita frequência.",
     specName:"Gelo Eterno", specDesc:"Chance de congelar sobe para 25% (maestria).",
     specFx:{},
     fx:{dmgMul:1.25, mastery:true, splash:{radius:80,factor:0.4}, aura:"#7dd3fc"}},
    {id:"ancestral", name:"Mamoswine Ancestral", dex:473, types:["ice"], type:"ice",
     ability:"Presas Ancestrais", abilityKind:"ice",
     desc:"Força pré-histórica: dano enorme e críticos devastadores.",
     specName:"Presas de Marfim", specDesc:"+10% de crítico já na especialização.",
     specFx:{critChance:0.10},
     fx:{dmgMul:1.45, critChance:0.2, mastery:true, aura:"#e2e8f0"}}
  ],
  machamp: [
    {id:"gmax", name:"Gigantamax Machamp", dex:10201, types:["fighting"], type:"fighting",
     ability:"G-Max Chi Strike", abilityKind:"fighting",
     desc:"Quatro braços gigantes: críticos constantes que abalam a área.",
     specName:"Músculos Gigantes", specDesc:"+20% de dano já na especialização.",
     specFx:{dmgMul:1.2},
     fx:{dmgMul:1.45, mastery:true, splash:{radius:84,factor:0.45}, aura:"#fb923c"}},
    {id:"mestre", name:"Machamp Mestre", dex:68, types:["fighting"], type:"fighting",
     ability:"Punho Perfeito", abilityKind:"fighting",
     desc:"Mestre marcial: 40% de crítico com 2,5× de dano e golpes rapidíssimos.",
     specName:"Faixa Preta", specDesc:"+12% de velocidade de ataque já na especialização.",
     specFx:{rateMul:1.12},
     fx:{dmgMul:1.25, rateMul:1.15, mastery:true, aura:"#f87171"}}
  ],
  crobat: [
    {id:"vampiro", name:"Crobat Vampírico", dex:169, types:["poison"], type:"poison",
     ability:"Presa Vampírica", abilityKind:"poison",
     desc:"Veneno que acumula sem parar e rouba mana dos inimigos sem piedade.",
     specName:"Veneno Mortal", specDesc:"Veneno mais forte e rouba mana com 25% de chance (maestria).",
     specFx:{},
     fx:{dmgMul:1.3, mastery:true, manaChance:0.15, aura:"#c084fc"}},
    {id:"sonico", name:"Crobat Sônico", dex:169, types:["poison"], type:"poison",
     ability:"Asas Sônicas", abilityKind:"poison",
     desc:"Velocidade absurda: ataca sem parar e desacelera quem ouve o zumbido.",
     specName:"Voo Supersônico", specDesc:"+15% de velocidade de ataque já na especialização.",
     specFx:{rateMul:1.15},
     fx:{dmgMul:1.15, rateMul:1.25, mastery:true, slowOnHit:{factor:0.75,dur:1.2}, aura:"#a78bfa"}}
  ],
  magnezone: [
    {id:"campo", name:"Magnezone Campo Total", dex:462, types:["steel"], type:"steel",
     ability:"Campo Total", abilityKind:"steel",
     desc:"O campo magnético quebra a defesa: o alvo recebe cada vez mais dano.",
     specName:"Ímãs Potentes", specDesc:"Cada acúmulo faz o alvo receber +12% (maestria).",
     specFx:{},
     fx:{dmgMul:1.3, mastery:true, aura:"#94a3b8"}},
    {id:"canhao", name:"Magnezone Eletromagnético", dex:462, types:["steel","electric"], type:"electric",
     ability:"Canhão Eletromagnético", abilityKind:"electric",
     desc:"Vira Aço/Elétrico: descargas que saltam entre os inimigos do bando.",
     specName:"Bobinas Carregadas", specDesc:"Raio salta para +1 alvo (maestria).",
     specFx:{},
     fx:{dmgMul:1.35, mastery:true, aura:"#facc15"}}
  ],
  gengar: [
    {id:"mega", name:"Mega Gengar", dex:10038, types:["ghost","poison"], type:"ghost",
     ability:"Sombra Viva", abilityKind:"ghost",
     desc:"A sombra ganha vida: maldição que drena a vida dos chefões sem parar.",
     specName:"Maldição Suprema", specDesc:"Maldição drena até 1,6% da vida máxima/s (maestria).",
     specFx:{},
     fx:{dmgMul:1.35, mastery:true, aura:"#a855f7"}},
    {id:"gmax", name:"Gigantamax Gengar", dex:10202, types:["ghost","poison"], type:"ghost",
     ability:"G-Max Terror", abilityKind:"ghost",
     desc:"Boca gigante para o além: terror em área que amaldiçoa o bando todo.",
     specName:"Boca do Além", specDesc:"+20% de dano já na especialização.",
     specFx:{dmgMul:1.2},
     fx:{dmgMul:1.45, rateMul:0.94, mastery:true, splash:{radius:104,factor:0.55}, aura:"#7c3aed"}}
  ],
  alakazam: [
    {id:"mega", name:"Mega Alakazam", dex:10037, types:["psychic"], type:"psychic",
     ability:"Mente Infinita", abilityKind:"psychic",
     desc:"Cinco colheres, poder infinito: confunde e empurra o bando inteiro.",
     specName:"Mente Dominante", specDesc:"Confusão: 30% de chance, atordoa e empurra longe (maestria).",
     specFx:{},
     fx:{dmgMul:1.4, mastery:true, aura:"#f472b6"}},
    {id:"oraculo", name:"Alakazam Oráculo", dex:65, types:["psychic"], type:"psychic",
     ability:"Visão do Futuro", abilityKind:"psychic",
     desc:"Enxerga cada movimento: críticos precisos e dano reforçado.",
     specName:"Terceiro Olho", specDesc:"+10% de dano já na especialização.",
     specFx:{dmgMul:1.1},
     fx:{dmgMul:1.33, critChance:0.15, mastery:true, aura:"#fda4af"}}
  ],
  dragonite: [
    {id:"furia", name:"Dragonite Fúria Ancestral", dex:149, types:["dragon"], type:"dragon",
     ability:"Fúria Ancestral", abilityKind:"dragon",
     desc:"A fúria dos dragões antigos: explosões em área e críticos constantes.",
     specName:"Sangue de Dragão", specDesc:"+10% de crítico já na especialização.",
     specFx:{critChance:0.10},
     fx:{dmgMul:1.4, critChance:0.15, mastery:true, aura:"#818cf8"}},
    {id:"guardiao", name:"Dragonite Guardião", dex:149, types:["dragon"], type:"dragon",
     ability:"Guardião dos Mares", abilityKind:"dragon",
     desc:"O guardião empurra as hordas de volta e protege o cristal.",
     specName:"Asas Protetoras", specDesc:"+8% de dano já na especialização.",
     specFx:{dmgMul:1.08},
     fx:{dmgMul:1.33, mastery:true, push:26, slowOnHit:{factor:0.7,dur:1.4}, aura:"#38bdf8"}}
  ]
};
/* Formas reais de algumas cartas novas de Kanto. */
FORM_PATHS.pidgeot=[
  {id:"mega", name:"Mega Pidgeot", dex:10073, types:["flying"], type:"flying",
   ability:"Furacão", abilityKind:"flying",
   desc:"Ventos de furacão: empurra o bando inteiro para trás.",
   specName:"Asas do Vendaval", specDesc:"Rajadas empurram mais longe (maestria).",
   specFx:{},
   fx:{dmgMul:1.35, mastery:true, push:30, aura:"#a8c8ec"}},
  {id:"tempestade", name:"Pidgeot Tempestade", dex:18, types:["flying"], type:"flying",
   ability:"Mergulho Sônico", abilityKind:"flying",
   desc:"Mergulhos em velocidade absurda, com críticos constantes.",
   specName:"Voo Rasante", specDesc:"+15% de velocidade de ataque já na especialização.",
   specFx:{rateMul:1.15},
   fx:{dmgMul:1.2, rateMul:1.25, critChance:0.15, mastery:true, aura:"#7dd3fc"}}
];
FORM_PATHS.gyarados=[
  {id:"mega", name:"Mega Gyarados", dex:10041, types:["water","dragon"], type:"dragon",
   ability:"Fúria Mega", abilityKind:"water",
   desc:"Vira Água/Dragão: dano brutal que desacelera o bando todo.",
   specName:"Escamas Negras", specDesc:"+20% de dano já na especialização.",
   specFx:{dmgMul:1.2},
   fx:{dmgMul:1.5, mastery:true, splash:{radius:96,factor:0.5}, aura:"#4330b8"}},
  {id:"abissal", name:"Gyarados Abissal", dex:130, types:["water"], type:"water",
   ability:"Correnteza Abissal", abilityKind:"water",
   desc:"O terror do lago: correnteza que segura e empurra as hordas.",
   specName:"Olhar Aterrorizante", specDesc:"Desaceleração reforçada (maestria).",
   specFx:{},
   fx:{dmgMul:1.3, mastery:true, push:30, slowOnHit:{factor:0.6,dur:1.6}, aura:"#0369a1"}}
];
FORM_PATHS.aerodactyl=[
  {id:"mega", name:"Mega Aerodactyl", dex:10042, types:["flying"], type:"flying",
   ability:"Predador Ancestral", abilityKind:"flying",
   desc:"O predador pré-histórico volta: dano e empurrão devastadores.",
   specName:"Garras de Pedra", specDesc:"+20% de dano já na especialização.",
   specFx:{dmgMul:1.2},
   fx:{dmgMul:1.45, mastery:true, push:26, aura:"#b08968"}},
  {id:"sombrio", name:"Aerodactyl Sombrio", dex:142, types:["flying"], type:"flying",
   ability:"Voo Sombrio", abilityKind:"flying",
   desc:"Caça no escuro: críticos precisos em velocidade absurda.",
   specName:"Olhos da Noite", specDesc:"+10% de crítico já na especialização.",
   specFx:{critChance:0.10},
   fx:{dmgMul:1.25, rateMul:1.15, critChance:0.2, mastery:true, aura:"#5b3a9e"}}
];
FORM_PATHS.mewtwo=[
  {id:"megax", name:"Mega Mewtwo X", dex:10043, types:["psychic","fighting"], type:"fighting",
   ability:"Punho Psíquico", abilityKind:"fighting",
   desc:"Vira Psíquico/Lutador: força física absurda e críticos constantes.",
   specName:"Corpo Perfeito", specDesc:"+20% de dano já na especialização.",
   specFx:{dmgMul:1.2},
   fx:{dmgMul:1.5, mastery:true, aura:"#e0563c"}},
  {id:"megay", name:"Mega Mewtwo Y", dex:10044, types:["psychic"], type:"psychic",
   ability:"Mente Absoluta", abilityKind:"psychic",
   desc:"Poder mental puro: confunde, atordoa e empurra o bando inteiro.",
   specName:"Terceiro Olho", specDesc:"Confusão reforçada (maestria) e +8% de dano.",
   specFx:{dmgMul:1.08},
   fx:{dmgMul:1.48, mastery:true, splash:{radius:92,factor:0.5}, aura:"#f272b8"}}
];

/* Caminhos genéricos para espécies sem forma oficial: duas
   especializações nomeadas a partir da forma final, com aura e
   efeito novo de verdade (não só número), no padrão atual. */
function genericFormPaths(sp){
  var finalName=sp.names[2].replace(/ (Alfa|Supremo)$/,"");
  var mastery=TALENT_MASTERY[sp.type]||{name:"Maestria",desc:"Habilidade reforçada."};
  return [
    {id:"supremo", name:finalName+" Supremo", dex:sp.dex[2], types:[sp.type], type:sp.type,
     ability:mastery.name, abilityKind:sp.type,
     desc:"Especialização suprema: "+mastery.desc,
     specName:mastery.name, specDesc:mastery.desc+" (maestria)",
     specFx:{},
     fx:{dmgMul:1.35, mastery:true, aura:TYPES[sp.type].color}},
    {id:"furioso", name:finalName+" Furioso", dex:sp.dex[2], types:[sp.type], type:sp.type,
     ability:"Fúria de "+finalName, abilityKind:sp.type,
     desc:"Força bruta: dano enorme, críticos e explosão em área.",
     specName:"Fúria Crescente", specDesc:"+20% de dano já na especialização.",
     specFx:{dmgMul:1.2},
     fx:{dmgMul:1.45, rateMul:0.94, critChance:0.12, mastery:true,
         splash:{radius:88,factor:0.45}, aura:TYPES[sp.type].dark}}
  ];
}

/* Qual conjunto de caminhos cada espécie/herói usa. */
/* Alinhado por índice com SPECIES (33 cartas; Articuno é a última e
   usa os caminhos genéricos Supremo/Furioso). */
var SPECIES_FORM_KEY = ["charizard","blastoise","venusaur","pikachu","golem","mamoswine",
  "machamp","crobat","magnezone","gengar","alakazam","dragonite",
  "pidgeot",null,null,null,null,null,null,null,null,null,null,null,null,null,
  "aerodactyl","gyarados",null,null,"mewtwo",null,null];
var HERO_FORM_KEY = {pikachu:"pikachu",venusaur:"venusaur",blastoise:"blastoise",
  charizard:"charizard",gengar:"gengar",dragonite:"dragonite"};

function formPathsForSpecies(idx){
  var key=SPECIES_FORM_KEY[idx];
  if(key&&FORM_PATHS[key])return FORM_PATHS[key];
  return genericFormPaths(SPECIES[idx]);
}
function formPathsForHero(hero){return FORM_PATHS[HERO_FORM_KEY[hero.id]]||[];}

/* Nós da árvore: tronco (dmg/rate) + especialização e forma de cada caminho. */
function talentDefsForPaths(paths){
  var defs=[
    {id:"dmg",  kind:"trunk", icon:"⚔️", name:"Força Crescente",  desc:"+8% de dano.",                    cost:1, reqLevel:1},
    {id:"rate", kind:"trunk", icon:"💨", name:"Reflexos Rápidos", desc:"+6% de velocidade de ataque.",    cost:1, reqLevel:1}
  ];
  (paths||[]).forEach(function(p){
    defs.push({id:"path:"+p.id+":spec", kind:"spec", pathId:p.id, icon:"✨",
      name:p.specName, desc:p.specDesc, cost:3, reqLevel:3});
    defs.push({id:"path:"+p.id+":form", kind:"form", pathId:p.id, icon:"🌟",
      name:p.name, desc:p.desc, cost:5, reqLevel:5});
  });
  return defs;
}
function talentDefsFor(sp,idx){
  if(idx===undefined) idx=SPECIES.indexOf(sp);
  return talentDefsForPaths(formPathsForSpecies(idx));
}
function heroTalentDefs(hero){return talentDefsForPaths(formPathsForHero(hero));}

/* Caminho escolhido (especialização ou forma liberada), se houver. */
function chosenPathId(state){
  var list=(state&&state.talents)||[];
  for(var i=0;i<list.length;i++){
    var m=/^path:([^:]+):/.exec(list[i]);
    if(m)return m[1];
  }
  return null;
}
function hasTalent(state,id){
  return !!(state && Array.isArray(state.talents) && state.talents.indexOf(id)>=0);
}
/* Forma ativa de um estado (só quando o nó de forma foi liberado). */
function activeForm(state,paths){
  var pid=chosenPathId(state);
  if(!pid||!hasTalent(state,"path:"+pid+":form"))return null;
  return (paths||[]).filter(function(p){return p.id===pid;})[0]||null;
}
function speciesForm(idx){return activeForm(META.cards[idx],formPathsForSpecies(idx));}
function heroForm(heroId){
  var hero=heroById(heroId);
  return activeForm(META.heroes[heroId],formPathsForHero(hero));
}
/* Nome/imagem/tipo efetivos (forma muda tudo isso). */
function speciesDisplay(idx){
  var sp=SPECIES[idx], st=META.cards[idx], form=speciesForm(idx);
  if(form)return {name:form.name, dex:form.dex, type:form.type, types:form.types,
    ability:form.ability, abilityDesc:form.desc, form:form};
  return {name:sp.names[0], dex:sp.dex[st&&st.unlocked?(st.level>=7?2:st.level>=4?1:0):0],
    type:sp.type, types:[sp.type], ability:sp.ability, abilityDesc:sp.desc, form:null};
}
function heroDisplay(hero){
  var form=heroForm(hero.id);
  if(form)return {name:form.name, dex:form.dex, type:form.type, types:form.types,
    ability:form.ability, abilityDesc:form.desc, form:form};
  return {name:hero.name, dex:hero.dex, type:hero.type, types:[hero.type],
    ability:hero.ability, abilityDesc:hero.desc, form:null};
}
function typesLabel(types){
  return (types||[]).map(function(t){return TYPES[t].icon+" "+TYPES[t].label;}).join(" / ");
}

/* Estado de um nó: "unlocked" | "available" | "locked" (+ motivo). */
function talentStatus(state, def, defs){
  if(hasTalent(state,def.id)) return {state:"unlocked", reason:"Liberado ✓"};
  if(!state || !state.unlocked) return {state:"locked", reason:"Capture primeiro"};
  if((state.level||1) < def.reqLevel)
    return {state:"locked", reason:"Coleção Nv. "+def.reqLevel};
  if(def.kind==="spec"||def.kind==="form"){
    var chosen=chosenPathId(state);
    if(chosen&&chosen!==def.pathId)
      return {state:"locked", reason:"Caminho fechado — resete p/ trocar"};
    if(!hasTalent(state,"dmg")&&!hasTalent(state,"rate"))
      return {state:"locked", reason:"Libere 1 talento do tronco"};
    if(def.kind==="form"&&!hasTalent(state,"path:"+def.pathId+":spec"))
      return {state:"locked", reason:"Libere a especialização antes"};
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
  toast(def.kind==="form"
    ? "🌟 FORMA LIBERADA: "+def.name+"! Imagem, tipo e habilidade mudaram."
    : "🧩 Talento liberado: "+def.name+" ("+displayName+")!");
  sfx(def.kind==="form"?"win":"merge");
  return true;
}
/* Resetar os talentos de uma carta: devolve TODOS os Fragmentos gastos. */
function talentSpent(state,defs){
  return (state.talents||[]).reduce(function(sum,id){
    var def=(defs||[]).filter(function(d){return d.id===id;})[0];
    return sum+(def?def.cost:0);
  },0);
}
function resetTalents(state,defs,displayName){
  var refund=talentSpent(state,defs);
  if(!refund&&!(state.talents||[]).length)return 0;
  state.talents=[];
  META.talentShards=(META.talentShards||0)+refund;
  toast("↩ Talentos de "+displayName+" resetados: +🧩 "+refund+" Fragmentos de volta.");
  sfx("coin");
  return refund;
}

/* Bônus somados (tronco + especialização + forma) de uma carta. */
function bonusesFromTalents(state,paths){
  var form=activeForm(state,paths);
  var pid=chosenPathId(state);
  var spec=pid?(paths||[]).filter(function(p){return p.id===pid;})[0]:null;
  var hasSpec=!!(spec&&hasTalent(state,"path:"+pid+":spec"));
  var fx=form?(form.fx||{}):(hasSpec?(spec.specFx||{}):{});
  return {
    dmgMul:(hasTalent(state,"dmg")?1.08:1)*(fx.dmgMul||1),
    rateMul:(hasTalent(state,"rate")?1.06:1)*(fx.rateMul||1),
    abilityMul:hasSpec||form?1.2:1,
    critChance:fx.critChance||0,
    mastery:!!(hasSpec||form),
    form:form, pathId:pid, hasSpec:hasSpec,
    splash:fx.splash||null, push:fx.push||0,
    stunChance:fx.stunChance||0, manaChance:fx.manaChance||0,
    slowOnHit:fx.slowOnHit||null
  };
}
function talentBonuses(idx){
  return bonusesFromTalents(META.cards[idx],formPathsForSpecies(idx));
}
function heroTalentBonuses(heroId){
  var hero=heroById(heroId);
  var b=bonusesFromTalents(META.heroes[heroId],formPathsForHero(hero));
  /* Herói: forma também acelera a recarga da habilidade. */
  b.cdMul=b.form?0.8:(b.hasSpec?0.9:1);
  return b;
}
function grantTalentShards(qty){
  qty = Math.max(0, qty|0);
  META.talentShards = (META.talentShards||0) + qty;
  return qty;
}

/* Conversão do save antigo (árvore de 6 nós em fileiras) para os caminhos:
   tronco (dmg/rate) é mantido; os demais nós antigos são devolvidos em
   Fragmentos, sem perda. Nós de caminho inválidos/duplicados idem. */
var OLD_TALENT_COSTS={range:2,ability:2,crit:3,mastery:3};
function convertTalents(list,defs){
  var out=[], refund=0, pathSeen=null;
  (Array.isArray(list)?list:[]).forEach(function(id){
    if(OLD_TALENT_COSTS[id]!==undefined){refund+=OLD_TALENT_COSTS[id];return;}
    var def=(defs||[]).filter(function(d){return d.id===id;})[0];
    if(!def||out.indexOf(id)>=0)return;
    if(def.pathId){
      if(pathSeen&&pathSeen!==def.pathId){refund+=def.cost;return;}
      pathSeen=def.pathId;
    }
    out.push(id);
  });
  /* Forma sem especialização (save inconsistente): devolve a forma. */
  out=out.filter(function(id){
    var def=(defs||[]).filter(function(d){return d.id===id;})[0];
    if(def&&def.kind==="form"&&out.indexOf("path:"+def.pathId+":spec")<0){
      refund+=def.cost; return false;
    }
    return true;
  });
  return {talents:out, refund:refund};
}
function sanitizeTalents(list,defs){
  return convertTalents(list,defs||[]).talents;
}
/* Pré-carrega as artes das formas para não piscar na batalha. */
Object.keys(FORM_PATHS).forEach(function(k){
  FORM_PATHS[k].forEach(function(p){imgFor(p.dex);});
});
