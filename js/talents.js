/* Talentos em QUATRO FILEIRAS: 9/11/13 com escolha esquerda/direita
   e o nível 15 com UM talento só, no centro (como a referência).
   Começo enxuto, como pedido: só os LENDÁRIOS (Articuno, Xerneas,
   Zapdos, Moltres, Mr. Mime, Celebi, Mewtwo, Mew e o Charizard
   Lendário) e alguns ÉPICOS
   (Gastly/Gengar, Dratini/Dragonite, Lapras,
   Snorlax e Aerodactyl) têm árvore. Todas as outras cartas e
   TODOS os heróis ficam sem talentos por enquanto.
   Fileiras: 1 no nível de coleção 9, 2 no 11, 3 no 13 e 4 no 15.
   Liberar uma fileira consome Núcleos do elemento da carta (5/10/18/30
   desde a 1.82 — antes 2/3/5/8; fileiras já liberadas continuam
   liberadas e o reset devolve só o que foi pago, registrado em
   state.talentPaid) e
   exige a fileira anterior liberada. Em cada fileira o jogador
   escolhe o talento da esquerda ou da direita e pode ALTERNAR de
   lado depois, sem pagar de novo — só o lado ativo vale. A fileira
   do Nv. 15 é um talento único no centro e muda a aparência
   (forma/aura/moldura) no detalhe, na coleção, no deck, no hub e
   na batalha. Quem já tinha liberado um dos dois lados antigos do
   Nv. 15 mantém a fileira paga e a forma/sprite que tinha; os
   efeitos dos dois lados antigos foram unificados nesse talento.
   Save antigo: talentos do formato anterior são convertidos em
   fileiras equivalentes quando o nível permite e o restante volta
   como baús de escolha de núcleo — sem perda. Fragmentos antigos
   viram baús de escolha de núcleo (1 para 1) na migração. */

/* ===== NÚCLEOS DE ELEMENTO =====
   Cada núcleo é uma bola colorida com o símbolo do elemento.
   Liberar talento custa núcleos DO ELEMENTO da carta (Zubat =
   venenoso, Zapdos = elétrico, Moltres = fogo...). Prêmio de
   núcleo é aleatório entre os elementos; baú de escolha deixa o
   jogador escolher o elemento ao abrir. */
var CORE_ELEMENTS=["fire","water","plant","electric","ice","rock",
  "ghost","psychic","dragon","fighting","steel","poison","normal",
  "flying","ground","bug","fairy","dark"];
var CORE_SYMBOLS={fire:"🔥",water:"💧",plant:"🌿",electric:"⚡",
  ice:"❄️",rock:"🪨",ghost:"👻",psychic:"🔮",dragon:"🐉",
  fighting:"🥊",steel:"⚙️",poison:"☠️",normal:"⭐",flying:"🪽",
  ground:"⛰️",bug:"🐛",fairy:"🧚",dark:"🌑"};
function coreElementLabel(el){
  return (TYPES[el]?TYPES[el].label:el);
}
function coreName(el){return "Núcleo "+coreElementLabel(el);}
function coreIconHTML(el,cls){
  var t=TYPES[el]||{color:"#999",dark:"#555"};
  return '<span class="core-ball '+(cls||"")+'" role="img" '+
    'aria-label="'+coreName(el)+'" title="'+coreName(el)+'" '+
    'style="--core-a:'+t.color+';--core-b:'+t.dark+'">'+
    '<span class="core-sym">'+(CORE_SYMBOLS[el]||"●")+'</span></span>';
}
function coreChoiceIconHTML(cls){
  return '<span class="core-ball core-choice '+(cls||"")+'" role="img" '+
    'aria-label="Baú de escolha de núcleo" '+
    'title="Baú de escolha de núcleo"><span class="core-sym">🎁</span></span>';
}
function ensureCores(){
  if(!META.cores||typeof META.cores!=="object"||Array.isArray(META.cores))
    META.cores={};
  CORE_ELEMENTS.forEach(function(el){
    META.cores[el]=Math.max(0,META.cores[el]|0);
  });
  META.coreChoiceChests=Math.max(0,META.coreChoiceChests|0);
  return META.cores;
}
function coreCount(el){ensureCores();return META.cores[el]||0;}
function coresTotal(){
  ensureCores();
  return CORE_ELEMENTS.reduce(function(a,el){return a+(META.cores[el]||0);},0);
}
function speciesCoreElement(idx){
  var sp=SPECIES[idx];
  /* Xerneas é Fada, mas os talentos dele usam núcleo de Planta. */
  return sp?(sp.coreElement||sp.type):"normal";
}
function grantCore(el,qty){
  ensureCores();
  if(CORE_ELEMENTS.indexOf(el)<0)el="normal";
  META.cores[el]+=Math.max(0,qty|0);
  return el;
}
function randomCoreElement(){
  /* Sorteio entre os elementos das cartas com talentos (os que o
     jogador realmente gasta), para o prêmio nunca ser inútil. */
  var pool=[];
  SPECIES.forEach(function(sp,idx){
    var el=speciesCoreElement(idx);
    if(speciesHasTalents(idx)&&pool.indexOf(el)<0)pool.push(el);
  });
  if(!pool.length)pool=CORE_ELEMENTS.slice();
  return pool[Math.floor(Math.random()*pool.length)];
}
function grantRandomCores(qty){
  var got={};
  for(var i=0;i<(qty|0);i++){
    var el=randomCoreElement();
    grantCore(el,1);
    got[el]=(got[el]||0)+1;
  }
  return got;
}
function coresGotText(got){
  return Object.keys(got||{}).map(function(el){
    return coreName(el)+" ×"+got[el];
  }).join(" · ");
}
function coresGotHTML(got){
  return Object.keys(got||{}).map(function(el){
    return coreIconHTML(el,"core-sm")+" "+coreName(el)+" ×"+got[el];
  }).join(" · ");
}
function grantCoreChoiceChests(qty){
  ensureCores();
  META.coreChoiceChests+=Math.max(0,qty|0);
  return META.coreChoiceChests;
}
var TALENT_ITEM = {name:"Núcleo de Elemento", plural:"Núcleos de Elemento", icon:"🔮"};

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
  {id:"nirvana", name:"Mewtwo Nirvana", dex:150, chibiKey:"150-nirvana",
   types:["psychic"], type:"psychic",
   ability:"Nirvana", abilityKind:"psychic",
   desc:"Em Harmonia (5 na linha + 3 na coluna), o Mewtwo ganha +5% de chance de crítico. Durante o Incremento de Mana, o dano de área da Harmonia aumenta em 50% (25% → 37,5% nos vizinhos).",
   specName:"Nirvana", specDesc:"+5% de crítico em Harmonia e área 50% maior durante o Incremento.",
   specFx:{mewtwoNirvana:true},
   fx:{dmgMul:1.15, mastery:true, mewtwoNirvana:true, aura:"#f6c945"}},
  /* Forma antiga do lado direito preservada para quem já tinha
     liberado antes do talento único; efeitos já são os do Nirvana. */
  {id:"megay", name:"Mega Mewtwo Y", dex:10044, types:["psychic"], type:"psychic",
   ability:"Nirvana", abilityKind:"psychic",
   desc:"Em Harmonia (5 na linha + 3 na coluna), o Mewtwo ganha +5% de chance de crítico. Durante o Incremento de Mana, o dano de área da Harmonia aumenta em 50% (25% → 37,5% nos vizinhos).",
   specName:"Nirvana", specDesc:"+5% de crítico e área da Harmonia 50% maior durante o Incremento.",
   specFx:{mewtwoNirvana:true},
   fx:{dmgMul:1.15, mastery:true, mewtwoNirvana:true, aura:"#f272b8"}}
];

/* Formas exclusivas de outras cartas de Kanto (Mega/Gigantamax reais)
   e talentos exclusivos dos lendários sem Mega/Gigantamax: cada um tem
   dois caminhos próprios, ligados à habilidade dele — nada genérico. */
FORM_PATHS.butterfree=[
  {id:"gmax", name:"Gigantamax Butterfree", dex:10198, types:["bug","flying"], type:"bug",
   ability:"G-Max Befuddle", abilityKind:"bug",
   desc:"Asas gigantes espalham pó do sono e veneno pelo bando inteiro, com dano em área.",
   specName:"Pó do Sono Reforçado", specDesc:"Veneno/sonolência reforçados (maestria): 22% de chance de fazer dormir.",
   specFx:{},
   fx:{dmgMul:1.4, mastery:true, splash:{radius:96,factor:0.5}, stunChance:0.14, aura:"#a8c256"}},
  {id:"sonhadora", name:"Butterfree Sonhadora", dex:12, types:["bug","flying"], type:"bug",
   ability:"Sonho Profundo", abilityKind:"bug",
   desc:"Especialização do sono: ataques rapidíssimos que apagam os inimigos no meio do caminho.",
   specName:"Asas Leves", specDesc:"+15% de velocidade de ataque já na especialização.",
   specFx:{rateMul:1.15},
   fx:{dmgMul:1.2, rateMul:1.25, mastery:true, stunChance:0.2, aura:"#c4b5fd"}}
];
FORM_PATHS.beedrill=[
  {id:"mega", name:"Mega Beedrill", dex:10090, types:["bug","poison"], type:"poison",
   ability:"Ferrão Mega", abilityKind:"poison",
   desc:"Ferrões gigantes: veneno que acumula sem parar e rouba mana dos inimigos.",
   specName:"Ferrão Afiado", specDesc:"Veneno mais forte e rouba mana com 25% de chance (maestria).",
   specFx:{},
   fx:{dmgMul:1.42, mastery:true, manaChance:0.15, aura:"#b45fd6"}},
  {id:"assassina", name:"Beedrill Assassina", dex:15, types:["bug","poison"], type:"bug",
   ability:"Picada Fatal", abilityKind:"bug",
   desc:"Caçadora silenciosa: críticos precisos em velocidade absurda.",
   specName:"Voo Silencioso", specDesc:"+10% de crítico já na especialização.",
   specFx:{critChance:0.10},
   fx:{dmgMul:1.25, rateMul:1.18, critChance:0.2, mastery:true, aura:"#6d8a2a"}}
];
FORM_PATHS.eevee=[
  {id:"gmax", name:"Gigantamax Eevee", dex:10205, types:["normal"], type:"normal",
   ability:"G-Max Cuddle", abilityKind:"normal",
   desc:"Eevee gigante e fofíssimo: críticos constantes e o suporte ao time continua valendo em campo.",
   specName:"Pelo Gigante", specDesc:"+20% de dano já na especialização.",
   specFx:{dmgMul:1.2},
   fx:{dmgMul:1.45, rateMul:0.95, mastery:true, splash:{radius:88,factor:0.45}, aura:"#d9b06c"}},
  {id:"adaptavel", name:"Eevee Adaptável", dex:133, types:["normal"], type:"normal",
   ability:"Adaptabilidade Suprema", abilityKind:"normal",
   desc:"Muda de estratégia a cada segundo: críticos bem mais frequentes e fortes.",
   specName:"Instinto Supremo", specDesc:"Críticos bem mais frequentes e fortes (maestria).",
   specFx:{},
   fx:{dmgMul:1.3, critChance:0.18, mastery:true, aura:"#f4b8d9"}}
];
FORM_PATHS.lapras=[
  {id:"gmax", name:"Gigantamax Lapras", dex:10204, types:["water","ice"], type:"ice",
   ability:"G-Max Resonance", abilityKind:"ice",
   desc:"Um palco de gelo vivo: a canção congela o bando inteiro em área enorme.",
   specName:"Casco de Palco", specDesc:"+20% de dano já na especialização.",
   specFx:{dmgMul:1.2},
   fx:{dmgMul:1.45, rateMul:0.94, mastery:true, splash:{radius:110,factor:0.55}, aura:"#38bdf8"}},
  {id:"guardia", name:"Lapras Guardiã", dex:131, types:["water","ice"], type:"water",
   ability:"Canção da Guardiã", abilityKind:"water",
   desc:"A guardiã dos mares segura as hordas: desacelera e empurra quem tenta passar.",
   specName:"Voz Serena", specDesc:"Desaceleração reforçada (maestria).",
   specFx:{},
   fx:{dmgMul:1.3, mastery:true, push:30, slowOnHit:{factor:0.6,dur:1.6}, aura:"#0369a1"}}
];
FORM_PATHS.snorlax=[
  {id:"gmax", name:"Gigantamax Snorlax", dex:10206, types:["normal"], type:"normal",
   ability:"G-Max Replenish", abilityKind:"ground",
   desc:"Uma montanha dormindo no meio do campo: cada impacto abala a área toda.",
   specName:"Barriga Gigante", specDesc:"+20% de dano já na especialização.",
   specFx:{dmgMul:1.2},
   fx:{dmgMul:1.5, rateMul:0.9, mastery:true, splash:{radius:120,factor:0.6}, aura:"#5da24e"}},
  {id:"muralha", name:"Snorlax Muralha", dex:143, types:["normal"], type:"normal",
   ability:"Muralha Viva", abilityKind:"normal",
   desc:"Ninguém passa: críticos pesados e empurrão que devolve a horda para trás.",
   specName:"Sono Pesado", specDesc:"+10% de crítico já na especialização.",
   specFx:{critChance:0.10},
   fx:{dmgMul:1.35, critChance:0.18, mastery:true, push:28, aura:"#3c5240"}}
];
/* Lendários: talento exclusivo próprio (sem Mega/Gigantamax, a forma
   é a manifestação lendária dele, com aura e habilidade novas). */
FORM_PATHS.articuno=[
  {id:"rei-nevasca", name:"Articuno Rei do Gelo", dex:144, types:["ice","flying"], type:"ice",
   ability:"Marca de Gelo", abilityKind:"ice",
   desc:"Rei do Gelo da nevasca: depois de 10s em batalha, um Articuno recebe a Marca de Gelo e vira o Rei do Gelo. A cada 10s ele pulsa: no PvP congela unidades inimigas por 5s (o número de alvos cresce com a fusão), destrói monstros comuns/invocados do seu caminho, causa 30% da vida máxima a um mini-chefe uma vez e congela chefe/mini-chefe uma vez por 1s (resistências reduzem). Em campanha/cooperativo, congela monstros do caminho, exceto o chefão. A Tempestade de Neve continua valendo.",
   specName:"Marca de Gelo", specDesc:"Um Articuno vira Rei do Gelo após 10s e pulsa a cada 10s.",
   specFx:{},
   fx:{dmgMul:1.10, abilityMul:1.25, articunoKing:true, aura:"#8fd8f2"}},
  {id:"rei-cristal", name:"Articuno Rei do Gelo", dex:144, types:["ice","flying"], type:"ice",
   ability:"Marca de Gelo", abilityKind:"ice",
   desc:"Rei do Gelo de cristal: depois de 10s em batalha, um Articuno recebe a Marca de Gelo e vira o Rei do Gelo. A cada 10s ele pulsa: no PvP congela unidades inimigas por 5s (o número de alvos cresce com a fusão), destrói monstros comuns/invocados do seu caminho, causa 30% da vida máxima a um mini-chefe uma vez e congela chefe/mini-chefe uma vez por 1s (resistências reduzem). Em campanha/cooperativo, congela monstros do caminho, exceto o chefão. A Tempestade de Neve continua valendo.",
   specName:"Marca de Gelo", specDesc:"Um Articuno vira Rei do Gelo após 10s e pulsa a cada 10s.",
   specFx:{},
   fx:{dmgMul:1.15, abilityMul:1.15, articunoKing:true, aura:"#38bdf8"}}
];
FORM_PATHS.zapdos=[
  {id:"megawatt", name:"Zapdos Megawatt", dex:145, chibiKey:"145-megawatt",
   types:["electric","flying"], type:"electric",
   ability:"Megawatt", abilityKind:"electric",
   desc:"Forma superior com bobinas de alta tensão: Zapdos carregado em fusão 7 tem 35% de chance de receber 1 carga extra ao ganhar carga acima do limite, aumentando o próprio dano em 20% enquanto estiver carregado na coroa. Zapdos carregados ganham +4% de chance de crítico. +15% de dano.",
   specName:"Bobinas Megawatt", specDesc:"Carga extra na coroa carregada e +4% de crítico dos carregados.",
   specFx:{},
   fx:{dmgMul:1.15, mastery:true, zapdosMegawatt:true, zapdosChargedCrit:0.04, aura:"#38bdf8"}},
  {id:"megawatt-direita", name:"Zapdos Megawatt", dex:145, chibiKey:"145-megawatt",
   types:["electric","flying"], type:"electric",
   ability:"Megawatt", abilityKind:"electric",
   desc:"Forma superior com bobinas de alta tensão: Zapdos carregado em fusão 7 tem 35% de chance de receber 1 carga extra ao ganhar carga acima do limite, aumentando o próprio dano em 20% enquanto estiver carregado na coroa. Zapdos carregados ganham +4% de chance de crítico. +15% de dano.",
   specName:"Bobinas Megawatt", specDesc:"Carga extra na coroa carregada e +4% de crítico dos carregados.",
   specFx:{},
   fx:{dmgMul:1.15, mastery:true, zapdosMegawatt:true, zapdosChargedCrit:0.04, aura:"#38bdf8"}}
];
FORM_PATHS.moltres=[
  {id:"chama", name:"Moltres Chama Eterna", dex:146, chibiKey:"146-supreme", types:["fire","flying"], type:"fire",
   ability:"Pulso da Chama Eterna", abilityKind:"fire",
   desc:"Talento único do Nv. 15: aparência nova de chamas branco-douradas com halo de fogo — cercado vira a Fúria branco-dourada de crista maior e, com 20 almas (15 com talento), a forma demoníaca dourada/roxa, sem voltar à forma sem talento máximo. O Moltres em Fúria solta um pulso de fogo em área a cada 4s (35% do dano dele nos monstros perto dele) e reduz a defesa de quem for atingido, fazendo o alvo receber mais dano. Queimadura suprema e área nos ataques valendo, +22% de dano e +12% de crítico. O Guardião Ígneo fica mais forte e veloz e, ao morrer no campo do oponente, reduz em 1 o nível de fusão de uma unidade aleatória dele.",
   specName:"Plumas Incandescentes", specDesc:"Queimadura +60% de dano e dura +1s (maestria).",
   specFx:{},
   fx:{dmgMul:1.18, mastery:true, splash:{radius:96,factor:0.5}, aura:"#ff7b3c",
       moltresPulse:true,moltresArmorBreak:true}},
  {id:"fenix", name:"Moltres Fênix Solar", dex:146, chibiKey:"146-supreme", types:["fire","flying"], type:"fire",
   ability:"Guardião da Fênix", abilityKind:"fire",
   desc:"Forma final do caminho das almas: o Guardião Ígneo fica mais forte e veloz e, ao morrer, reduz em 1 o nível de fusão de uma unidade aleatória do dono do campo onde ele estava (no PvP, do oponente). Críticos de fogo puro continuam valendo.",
   specName:"Cinzas Vivas", specDesc:"+20% de dano já na especialização.",
   specFx:{dmgMul:1.2},
   fx:{dmgMul:1.22, critChance:0.12, mastery:true, aura:"#e0563c",
       guardianDemote:true,guardianPower:1.5,guardianSwift:true}}
];

FORM_PATHS.celebi=[
  {id:"guardiao", name:"Celebi Guardião da Floresta", dex:251, types:["plant","psychic"], type:"plant",
   ability:"Bênção da Floresta", abilityKind:"plant",
   desc:"O guardião ancestral da floresta: a fada do Celebi tem 25% de chance de vir dourada — fundir com ela sobe o aliado +2 níveis, invoca Celebi, acumula Fúria da Floresta e purifica o aliado. Aura de suporte 50% mais forte.",
   fx:{dmgMul:1.3, mastery:true, supportMul:1.5, celebiGoldenFairy:true, splash:{radius:92,factor:0.45}, aura:"#4cc96f"}},
  {id:"viajante", name:"Celebi Viajante do Tempo", dex:251, types:["psychic","plant"], type:"psychic",
   ability:"Salto Temporal", abilityKind:"psychic",
   desc:"Viaja entre eras: a fada do Celebi tem 25% de chance de vir dourada — fundir com ela sobe o aliado +2 níveis, invoca Celebi, acumula Fúria da Floresta e purifica o aliado.",
   fx:{dmgMul:1.32, rateMul:1.12, mastery:true, celebiGoldenFairy:true, aura:"#f272b8"}}
];
/* Dratini/Dragonite (épico): formas finais próprias da árvore. */
FORM_PATHS.dragoniteCard=[
  {id:"tempestade", name:"Dragonite Tempestade Ancestral", dex:149, types:["dragon","flying"], type:"dragon",
   ability:"Fúria Ancestral", abilityKind:"dragon",
   desc:"O dragão ancestral desperta: dano de dragão em área, críticos e uma aura de tempestade ao redor.",
   fx:{dmgMul:1.45, critChance:0.15, mastery:true, splash:{radius:92,factor:0.5}, aura:"#fb923c"}},
  {id:"guardiao", name:"Dragonite Guardião do Céu", dex:149, types:["dragon","flying"], type:"flying",
   ability:"Vendaval Guardião", abilityKind:"flying",
   desc:"Guardião dos céus: rajadas que empurram a horda para trás e desaceleram quem tenta passar.",
   fx:{dmgMul:1.3, rateMul:1.15, mastery:true, push:34, slowOnHit:{factor:0.65,dur:1.6}, aura:"#7dd3fc"}}
];
/* Charizard Lendário Fênix: Mega Y/Mega X são a fileira 9;
   o Nv. 15 é um talento só, Charizard Fênix Supremo. Quem tinha
   o lado direito antigo (Gigantamax) cai nesta forma única, sem
   cobrança nova e sem perder fileira liberada. */
FORM_PATHS.charizardLegendary=[
  {id:"fenix-supremo", name:"Charizard Fênix Supremo", dex:6,
   chibiKey:"6-phoenix", types:["fire","flying"], type:"fire",
   ability:"Lança-chamas da Fênix", abilityKind:"fire",
   desc:"A Fênix suprema: cone de fogo maior, queimadura suprema, Partículas de Chama com teto maior e Ovos que geram mais partículas ao fundir. +12% de dano.",
   specName:"Renascimento Supremo", specDesc:"Cone, queimadura e partículas fortalecidos.",
   specFx:{},
   fx:{dmgMul:1.12, mastery:true, phoenixSupreme:true, aura:"#ff7b3c"}}
];
/* Giratina: forma única do Nv. 15 = Parasita Noturno. Em batalha,
   forma Origem e Crepúsculo têm prioridade visual sobre ela. */
FORM_PATHS.giratina=[
  {id:"parasita-noturno", name:"Giratina Parasita Noturno", dex:487,
   chibiKey:"487-shadow", types:["ghost","dragon"], type:"ghost",
   ability:"Parasita Noturno", abilityKind:"giratina",
   desc:"Demônios noturnos ajudam: quando um chefe ou mini-chefe surge, o Giratina de maior classe cria uma Sombra que ataca por 15s com 20% do dano dele (com Gêmeo das Sombras, vale a Sombra de cada um dos até 6 maiores). Todos os Giratina ganham +5 pontos percentuais de chance de crítico contra chefes e mini-chefes. +12% de dano.",
   specName:"Parasita Noturno", specDesc:"Sombra noturna ao surgir chefe/mini-chefe e +5% de crítico contra eles.",
   specFx:{},
   fx:{dmgMul:1.12, mastery:true, giratinaParasite:true, aura:"#7c3aed"}}
];


/* Mew Arlequim: forma única do Nv. 15. */
FORM_PATHS.mewHarlequin=[
  {id:"arlequim-supremo", name:"Mew Arlequim Supremo", dex:151,
   chibiKey:"151-transform", types:["psychic","fairy"], type:"psychic",
   ability:"Transformar Supremo", abilityKind:"psychic",
   desc:"Forma superior: pode usar Transformar em unidade do mesmo nível de fusão ou de nível inferior, assumindo o nível da copiada. +12% de dano.",
   fx:{dmgMul:1.12, mastery:true, mimeCopyLower:true, aura:"#c084fc"}}
];

/* Magnemite Engenheiro: forma superior Magnezone (Progresso). */
FORM_PATHS.magnemiteEngineer=[
  {id:"magneton-incendiario", name:"Magnezone Incendiário", dex:462, chibiKey:"462-engineer",
   types:["electric","steel"], type:"electric",
   ability:"Progresso", abilityKind:"electric",
   desc:"Forma superior Magnezone: cada fusão também gera uma peça, e a peça tem 10% de chance de subir o nível de fusão do Magnemite que a recebe. +12% de dano.",
   fx:{dmgMul:1.12, mastery:true, engineerFusionPart:true, engineerPartLevelChance:0.10, aura:"#f5c518"}},
  {id:"magneton-turbo", name:"Magnezone Turbo", dex:462, chibiKey:"462-engineer",
   types:["electric","steel"], type:"steel",
   ability:"Progresso", abilityKind:"steel",
   desc:"Forma superior Magnezone: cada fusão também gera uma peça, e a peça tem 10% de chance de subir o nível de fusão do Magnemite que a recebe. +12% de velocidade de ataque.",
   fx:{rateMul:1.12, mastery:true, engineerFusionPart:true, engineerPartLevelChance:0.10, aura:"#9fb4c7"}}
];
/* Zubat épico: forma única do Nv. 15 = Crobat Lorde. */
FORM_PATHS.zubat=[
  {id:"lorde", name:"Crobat Lorde", dex:169, chibiKey:"169-lord",
   types:["poison","flying"], type:"poison",
   ability:"Tornando-se um Lorde", abilityKind:"poison",
   desc:"A cada 20s, um Zubat aleatório em campo vira o Lorde (sprite próprio, com capa e coroa). Ao morder, o Lorde ergue uma Criatura grande na frente do primeiro monstro do adversário no PvP (monstros próximos andam 20% mais rápido) e perde o status de Lorde. Em campanha/cooperativo, a Criatura aparece no início do caminho e desacelera os monstros em 20%. +15% de dano.",
   fx:{dmgMul:1.15, mastery:true, zubatLord:true, aura:"#7c3aed"}}
];
/* Xerneas: forma única do Nv. 15 = União com a Natureza (sprite
   próprio de chifres luminosos com folhas/flores). */
FORM_PATHS.xerneas=[
  {id:"uniao", name:"Xerneas União com a Natureza", dex:716, chibiKey:"716-union",
   types:["fairy","plant"], type:"fairy",
   ability:"União com a Natureza", abilityKind:"fairy",
   desc:"Com mais de 10 espíritos acumulados pelo Oráculo, cada espírito ganho aumenta o dano crítico das suas unidades em 30% e reduz o do oponente em 15% por 8s no PvP (em campanha/cooperativo vale o bônus do seu time). +12% de dano.",
   fx:{dmgMul:1.12, mastery:true, xerneasUnion:true, aura:"#4cc96f"}},
  {id:"uniao-direita", name:"Xerneas União com a Natureza", dex:716, chibiKey:"716-union",
   types:["fairy","plant"], type:"fairy",
   ability:"União com a Natureza", abilityKind:"fairy",
   desc:"Com mais de 10 espíritos acumulados pelo Oráculo, cada espírito ganho aumenta o dano crítico das suas unidades em 30% e reduz o do oponente em 15% por 8s no PvP (em campanha/cooperativo vale o bônus do seu time). +12% de dano.",
   fx:{dmgMul:1.12, mastery:true, xerneasUnion:true, aura:"#4cc96f"}}
];
/* Debuffs: formas únicas do Nv. 15. */
FORM_PATHS.xatu=[{id:"xama-supremo",name:"Xatu Xamã Supremo",dex:178,chibiKey:"178-supreme",types:["psychic","flying"],type:"psychic",ability:"Ritual Supremo",abilityKind:"psychic",desc:"PvP: o ritual atinge também as cartas vizinhas do alvo. Campanha/cooperativo: sobe também uma carta vizinha da promovida (sem vizinha elegível, a promovida sobe mais um nível). +12% de dano.",fx:{dmgMul:1.12,mastery:true,xatuSupreme:true,aura:"#14b8a6"}}];
FORM_PATHS.mismagius=[{id:"bruxa-suprema",name:"Mismagius Bruxa Suprema",dex:429,chibiKey:"429",types:["ghost"],type:"ghost",ability:"Maldição Suprema",abilityKind:"ghost",desc:"Amaldiçoa e encanta ao mesmo tempo em qualquer modo, com efeitos mais fortes. +12% de dano.",fx:{dmgMul:1.12,mastery:true,mismagiusSupreme:true,aura:"#a855f7"}}];
FORM_PATHS.aegislash=[{id:"espadas-supremas",name:"Aegislash Espadas Supremas",dex:681,chibiKey:"681-red",types:["steel","ghost"],type:"steel",ability:"Duas Espadas",abilityKind:"steel",desc:"Ao fundir, joga uma bola a mais da cor em que nasceu (no cooperativo, a vermelha também dá o buff azul). +12% de dano.",fx:{dmgMul:1.12,mastery:true,aegislashSupreme:true,aura:"#f59e0b"}}];
FORM_PATHS.spiritomb=[{id:"hex-supremo",name:"Spiritomb Hex Supremo",dex:442,chibiKey:"442",types:["ghost","dark"],type:"ghost",ability:"Hex Supremo",abilityKind:"ghost",desc:"O Hex alcança também as diagonais e a chance de abate aumenta. +12% de dano.",fx:{dmgMul:1.12,mastery:true,spiritombSupreme:true,aura:"#22c55e"}}];
FORM_PATHS.froslass=[{id:"nevasca-suprema",name:"Froslass Nevasca Suprema",dex:478,chibiKey:"478",types:["ice","ghost"],type:"ice",ability:"Nevasca Suprema",abilityKind:"ice",desc:"Nevasca mais frequente, mais forte e com chance de congelar. +12% de dano.",fx:{dmgMul:1.12,mastery:true,froslassSupreme:true,aura:"#7dd3fc"}}];
FORM_PATHS.genesect=[{id:"canhao-supremo",name:"Genesect Canhão Supremo",dex:649,chibiKey:"649-supreme",types:["bug","steel"],type:"steel",ability:"Laser Supremo",abilityKind:"steel",desc:"Ganha acesso a uma nova atualização ao obter 20 peças. Os ataques têm 20% de chance de disparar um laser no primeiro alvo. O laser causa 325% de dano a monstros comuns e 475% a chefes e minichefes.",fx:{mastery:true,genesectLaser:true,aura:"#22d3ee"}}];
FORM_PATHS.ariados=[{id:"teia-suprema",name:"Ariados Teia Suprema",dex:168,chibiKey:"168",types:["bug","poison"],type:"bug",ability:"Teia Suprema",abilityKind:"bug",desc:"Teias extras, mais lentidão e mais dano recebido; monstros presos também são envenenados. +12% de dano.",fx:{dmgMul:1.12,mastery:true,ariadosSupreme:true,aura:"#a855f7"}}];

/* ===== ÁRVORES NOVAS: 2 caminhos × 4 fileiras (Nv. 9/11/13/15) ===== */
/* Custos (1.82): 5/10/18/30 núcleos do elemento por fileira
   (total 63 por árvore; antes 2/3/5/8 = 18). Calibrado pela renda:
   Passe completo rende ~7 núcleos/mês (2 aleatórios + 5 de escolha),
   missão semanal ~1 aleatório/semana, loja 💎50 aleatório / 💎80
   escolha — árvore inteira vira projeto de meses, sem travar a
   primeira fileira. */
var TALENT_ROWS=[
  {row:1, reqLevel:9,  cost:5},
  {row:2, reqLevel:11, cost:10},
  {row:3, reqLevel:13, cost:18},
  {row:4, reqLevel:15, cost:30}
];
/* Custo antigo (até a 1.81): fileira liberada antes da 1.82, sem
   registro de pagamento, foi paga por estes valores — o reset
   devolve exatamente isso, nunca o custo novo (sem núcleo grátis). */
var OLD_TALENT_ROW_COSTS={1:2,2:3,3:5,4:8};
function talentRowDef(row){return TALENT_ROWS[row-1]||null;}
/* Quanto foi pago por uma fileira já liberada: o valor registrado
   ao liberar (state.talentPaid), ou o custo antigo para fileiras
   liberadas antes desse registro existir. */
function talentRowPaid(state,row){
  var paid=state&&state.talentPaid?state.talentPaid[row]:undefined;
  if(typeof paid==="number"&&isFinite(paid))
    return Math.max(0,Math.min(talentRowDef(row).cost,paid|0));
  return OLD_TALENT_ROW_COSTS[row]||0;
}
function T(icon,name,desc,fx){return {icon:icon,name:name,desc:desc,fx:fx||{}};}
/* Fileiras 1–3 de cada carta (esquerda/direita). A fileira 4 é a
   forma final de FORM_PATHS[formKey] (esquerda = 1ª, direita = 2ª). */
var TALENT_TREES={
  gengar:{formKey:"gengar",rows:[
    [T("👻","Maldição Persistente","+5% de dano e maldição 15% mais forte.",{dmgMul:1.05,abilityMul:1.15}),
     T("💨","Passos da Sombra","+12% de velocidade de ataque.",{rateMul:1.12})],
    [T("🌀","Sono Profundo","8% de chance de fazer o alvo dormir por 0,9s e habilidade 10% mais forte.",{stunChance:0.08,abilityMul:1.10}),
     T("🗡️","Garra Espectral","+12% de chance de crítico (dano dobrado).",{critChance:0.12})],
    [T("🌑","Dreno Vital","Maldição suprema: drena até 1,6% da vida máxima do alvo por segundo. +10% de dano.",{mastery:true,dmgMul:1.10}),
     T("💥","Terror em Área","Ataques explodem: vizinhos do alvo recebem 40% do dano. +6% de velocidade.",{splash:{radius:84,factor:0.40},rateMul:1.06})]
  ]},
  alakazam:{formKey:"alakazam",rows:[
    [T("🔮","Mente Focada","+10% de dano e habilidade 10% mais forte.",{dmgMul:1.10,abilityMul:1.10}),
     T("🌀","Teletransporte Ágil","Trocar de lugar recarrega em 5,5s (metade). +6% de velocidade.",{swapCdMul:0.5,rateMul:1.06})],
    [T("👁️","Precisão Psíquica","+12% de chance de crítico (dano dobrado).",{critChance:0.12}),
     T("🧪","Economia Mental","8% de chance de roubar mana ao acertar (sobe com o tempo de partida).",{swapCostMul:0.5,manaChance:0.08})],
    [T("🧠","Mente Dominante","Confusão suprema: 30% de chance de atordoar e empurrar longe. +8% de dano.",{mastery:true,dmgMul:1.08}),
     T("✨","Campo de Confusão","Ataques explodem: vizinhos recebem 42% do dano e 6% de chance de atordoar.",{splash:{radius:88,factor:0.42},stunChance:0.06})]
  ]},
  dragonite:{formKey:"dragoniteCard",rows:[
    [T("🐉","Escamas Antigas","+12% de dano e furacão mais forte.",{dmgMul:1.12,refHurricane:true}),
     T("💨","Asas do Vendaval","+12% de velocidade e 30% de chance por acerto de empurrar o alvo um pouco para trás.",{rateMul:1.12,push:12})],
    [T("🔥","Fúria Crescente","+12% de crítico e habilidade 10% mais forte.",{critChance:0.12,abilityMul:1.10}),
     T("🌀","Corrente de Ar","30% de chance por acerto de empurrar o alvo para trás e desacelera 25% por 1,2s.",{push:24,slowOnHit:{factor:0.75,dur:1.2}})],
    [T("☄️","Impacto Ancestral","Fúria ancestral: 30% de crítico e explosão em área maior. +10% de dano.",{mastery:true,dmgMul:1.10,splash:{radius:80,factor:0.40}}),
     T("🌪️","Dança do Céu","+10% de velocidade, +8% de crítico e 30% de chance de empurrão ao acertar.",{rateMul:1.10,critChance:0.08,push:16})]
  ]},
  lapras:{formKey:"lapras",rows:[
    [T("🧊","Gelo Profundo","Habilidade 15% mais forte e cada acerto desacelera 35% por 1,6s.",{abilityMul:1.15,slowOnHit:{factor:0.65,dur:1.6}}),
     T("🎵","Canção Serena","+10% de velocidade, canto da banshee mais frequente e 6% de chance de atordoar.",{rateMul:1.10,stunChance:0.06,refBanshee:true})],
    [T("❄️","Congelamento Maior","Chance de congelar sobe para 25%.",{mastery:true}),
     T("💧","Maré Protetora","30% de chance por acerto de empurrar o alvo para trás e desacelera 30% por 1,4s.",{push:22,slowOnHit:{factor:0.70,dur:1.4}})],
    [T("🌊","Onda Glacial","Ataques explodem em área de gelo: vizinhos recebem 45% do dano. +8% de dano.",{splash:{radius:92,factor:0.45},dmgMul:1.08}),
     T("✨","Aurora do Mar","+12% de velocidade, habilidade 12% mais forte e 8% de chance de atordoar.",{rateMul:1.12,abilityMul:1.12,stunChance:0.08})]
  ]},
  snorlax:{formKey:"snorlax",rows:[
    [T("🛡️","Corpo Pesado","+15% de dano.",{dmgMul:1.15}),
     T("💤","Sono Restaurador","+10% de velocidade, dorme menos nas classes pares e fundir devolve +3 de mana.",{rateMul:1.10,mergeMana:3,refGargoyle:true})],
    [T("💥","Impacto Sísmico","Ataques abalam a área: vizinhos do alvo recebem 45% do dano.",{splash:{radius:88,factor:0.45}}),
     T("🥊","Punho Sonolento","+15% de chance de crítico (dano dobrado).",{critChance:0.15})],
    [T("🌋","Terremoto Vivo","Tremor supremo em área maior (80% nos vizinhos). +12% de dano.",{mastery:true,dmgMul:1.12,splash:{radius:100,factor:0.50}}),
     T("🧱","Muralha em Movimento","30% de chance por acerto de empurrar a horda bem para trás. +8% de dano.",{push:30,dmgMul:1.08})]
  ]},
  aerodactyl:{formKey:"aerodactyl",rows:[
    [T("🪨","Presas de Pedra","+12% de dano.",{dmgMul:1.12}),
     T("🕊️","Voo Rasante","+14% de velocidade de ataque.",{rateMul:1.14})],
    [T("🦖","Instinto Predador","+14% de crítico e execução mais forte contra pouca vida.",{critChance:0.14,refExecutioner:true}),
     T("🌪️","Rajada Ancestral","30% de chance por acerto de empurrar o alvo para trás. +6% de velocidade.",{push:26,rateMul:1.06})],
    [T("☄️","Mergulho Pré-histórico","Rajadas supremas empurram muito mais longe e explodem em área. +10% de dano.",{mastery:true,dmgMul:1.10,splash:{radius:80,factor:0.40}}),
     T("👁️","Olhos do Caçador","+10% de velocidade e +10% de crítico.",{rateMul:1.10,critChance:0.10})]
  ]},
  articuno:{formKey:"articuno",rows:[
    [T("❄️","Sopro Congelante","O Articuno tem 50% de chance de surgir com o Sinal de Gelo. Fundir um Articuno com Sinal com outro Articuno igual reduz o ganho de mana do oponente em 60% por 4s no PvP. Em campanha/cooperativo, aumenta o seu ganho de mana em 60% por 4s.",{articunoSign:true,articunoManaFusion:true}),
     T("⛓️","Correntes Congelantes","O Articuno tem 50% de chance de surgir com o Sinal de Gelo. Fundir um Articuno com Sinal com outro Articuno igual congela todos os monstros do seu caminho por 3s e aplica 8 acúmulos de Congelamento. Enquanto o Congelamento dura, chefes e mini-chefes não usam habilidades. Resistência/imunidade de controle reduz a parada, principalmente em chefes.",{articunoSign:true,articunoFreezeFusion:true})],
    [T("🌨️","Frio Extremo","Articuno com Sinal de Gelo em fusão 4 ou maior tem 15% de chance de disparar os efeitos de fusão do Sinal quando a Tempestade de Neve dele aparece no seu lado do campo.",{articunoBlizzardFusionChance:0.15}),
     T("🩸","Sangue Frio","Aumenta em 33% a duração dos efeitos de fusão do Sinal de Gelo do Articuno.",{articunoFusionDurationMul:1.33})],
    [T("🧊","Caminhada Congelante","Fundir um Articuno com Sinal cobre o caminho do oponente de gelo por 5s no PvP: os monstros nele andam 35% mais rápido (não há armadilhas para destruir neste jogo). Em campanha/cooperativo, o gelo cobre o seu caminho e os monstros andam até 35% mais devagar por 5s, com resistência de tanque/mini-chefe/chefão.",{articunoIcePath:true}),
     T("🛡️","Escudo de Gelo","Fundir um Articuno com Sinal protege os monstros do caminho do oponente de 40% do dano por 5s no PvP, e eles recebem 15% menos dano de Fantasma. Em campanha/cooperativo, em vez disso os monstros do seu caminho têm a armadura reduzida em 40% por 5s (teto menor em chefes).",{articunoShieldFusion:true})]
  ]},
  zapdos:{formKey:"zapdos",rows:[
    [T("⛓️","Cadeia Elétrica","O dano nos alvos adicionais da cadeia aumenta em 1,5% por nível de fusão, proporcional ao número de Zapdos ligados ao redor dele (máximo contando 8 Zapdos; bônus máximo de +60% nos alvos adicionais).",{zapdosChain:true}),
     T("🎓","Professor","Se não houver Professor em campo, ele surge ao lado do herói quando um Zapdos funde (não ocupa casa e não ataca) por 45s. Cada carga do Professor aumenta o dano de todos os Zapdos em 4% (após 80 cargas, cada uma vale 0,5%; bônus máximo de +120%). O Professor recebe 1 carga sempre que um Zapdos fica totalmente carregado. Ao expirar, as cargas dele persistem e voltam quando ele ressurgir.",{zapdosProfessor:true})],
    [T("🧪","Eletrólise","Quando uma unidade funde ou sobe de fusão perto de um Zapdos, há 15% de chance de remover um efeito negativo dela (sono/congelamento).",{zapdosElectrolysis:true}),
     T("🔋","Baterias de Reserva","O Zapdos tem 35% de chance de surgir já carregado (cargas iguais ao nível de fusão).",{zapdosSpareBatteries:true})],
    [T("🌩️","Alta Tensão","Cada Zapdos carregado em campo aumenta o dano de todos os Zapdos em 6% (máximo de +60%).",{zapdosHighVoltage:true}),
     T("⚡","Ataque do Raio","Os ataques do Zapdos têm 10% de chance de lançar um raio no alvo principal causando dano igual a 200% do ataque.",{zapdosLightningChance:0.10})]
  ]},
  moltres:{formKey:"moltres",rows:[
    [T("👻","Arauto das Almas","Fundir ou sacrificar Moltres gera almas iguais ao nível de fusão consumido. Cada alma dá +2,5% de dano a todos os Moltres; cercado com 20 almas, vira a forma demoníaca.",{soulsByFusion:true}),
     T("🔥","Almas Ancestrais","Cada alma vale +3,5% de dano (em vez de +2,5%) e a forma demoníaca cercada acende com 15 almas (em vez de 20).",{soulDmg:0.035,soulsToSuperior:15})],
    [T("⏱️","Grande Ritual","A recarga do Sacrifício Ígneo cai de 24s para 19s (−5s) e fundir/sacrificar Moltres tem 40% de chance de gerar +1 alma extra por Moltres consumido.",{sacrificeCdDelta:-5,moltresSoulChance:0.40}),
     T("🌋","Cinzas que Curam","Ao sacrificar, limpa sono/congelamento de 1 Moltres restante e o bônus do Sacrifício Ígneo sobe para +30% de dano por 10s (+10% a mais).",{sacrificeCleanse:true,sacrificeBuffBonus:0.10})],
    [T("☀️","Unidade do Culto","A Fúria acende com 3 Moltres ao redor em vez de 4 (casas de canto do sacrifício não contam como vizinho da Fúria). O Moltres em Fúria ganha +7% de dano para cada Moltres em campo e, com 5 ou mais, ataca 20% mais rápido.",{furyNeed:3,furyDmgPerMoltres:0.07,furySpeedWithFive:0.20}),
     T("🦅","Guardião Vingativo","Quando o Guardião Ígneo morre, reduz em 1 o nível de fusão de uma unidade aleatória do dono do campo onde ele estava. Ao abater um monstro, o Moltres tem 12% de chance de invocar um Guardião Ígneo veloz (no PvP, no campo do oponente; nos outros modos, ao seu lado).",{guardianDemote:true,guardianSwiftChance:0.12})]
  ]},
  mewtwo:{formKey:"mewtwo",rows:[
    [T("🔮","Bênção","Os Mewtwo surgem na batalha com um Orbe do Poder. Cada Orbe do Poder aumenta em 6% o dano do Mewtwo que o carrega. Quando um Mewtwo funde ou é absorvido, todos os Orbes dele se transferem para um Mewtwo aleatório em Harmonia (5 na linha + 3 na coluna); se não houver Mewtwo em Harmonia, os Orbes vão para qualquer outro Mewtwo.",{mewtwoBlessing:true}),
     T("⚖️","Equilíbrio","Um Mewtwo aleatório recebe periodicamente uma esfera do equilíbrio (a cada 12s; até 60 esferas acumuladas). Sempre que uma unidade com essa esfera funde ou sobe de classe de fusão, todos os Mewtwo têm o dano aumentado em 9% por esfera (bônus total máximo de +60%); depois de 60s, cada esfera passa a valer 2%. Se a unidade com a esfera não fundir em 10s, a esfera desaparece. Um Mewtwo em Harmonia (5 na linha + 3 na coluna) absorve a esfera automaticamente.",{mewtwoEquilibrium:true})],
    [T("🕊️","Serenidade","Ativar o Incremento de Mana remove os efeitos negativos de todos os Mewtwo: sono, congelamento e atordoamento.",{mewtwoSerenity:true}),
     T("💡","Iluminação","Ativar o Incremento de Mana tem 50% de chance de aumentar a classe de fusão de um Mewtwo aleatório em 1.",{mewtwoEnlightenment:true})],
    [T("♻️","Renascimento","Durante cada Incremento de Mana, a primeira fusão de um Mewtwo transforma uma unidade aleatória que não é Mewtwo em Mewtwo, na mesma classe de fusão. O Mewtwo ganha um bônus adicional de 10% de dano.",{mewtwoRebirth:true,dmgMul:1.10}),
     T("🌱","Noviço","Durante cada Incremento de Mana, a primeira fusão de um Mewtwo invoca outro Mewtwo para o campo, com classe de fusão entre 1 e 3, e produz uma esfera do equilíbrio extra. O Mewtwo ganha um bônus adicional de 10% de dano.",{mewtwoNovice:true,dmgMul:1.10})]
  ]},
  celebi:{formKey:"celebi",rows:[
    [T("🧚","Fada do Crescimento","Um Celebi em campo tem 25% de chance de surgir com uma fada da floresta (🧚). Ao fundir um Celebi com fada para subir um aliado, invoca um novo Celebi de fusão 1 numa casa livre.",{celebiFairyGrowth:true,celebiFairyCap:1}),
     T("🌿","Fada da Fúria","Um Celebi em campo tem 25% de chance de surgir com uma fada da floresta (🧚). Ao fundir um Celebi com fada, todo o time ganha +1,5% de dano permanente na partida (acumula até +30%).",{celebiFairyRage:true,celebiFairyCap:1})],
    [T("🌳","Bosque das Fadas","Até 3 Celebi em campo podem ter fada ao mesmo tempo. Suporte ao time 15% mais forte.",{celebiFairyCap:3,supportMul:1.15}),
     T("✨","Fadas Gêmeas","Até 2 Celebi em campo podem ter fada e o efeito da fada conta em dobro (invoca 2 Celebi ou +2 acúmulos de Fúria).",{celebiFairyCap:2,celebiFairyTwin:true})],
    [T("🍎","Fruta Mágica","Ao fundir o Celebi para subir um aliado, ele lança uma fruta mágica no monstro mais forte: dano de 8% da vida máxima (2% em mini-chefe/chefão) e 35% de lentidão por 3s.",{celebiFruit:true}),
     T("💧","Seiva Purificadora","Fundir um Celebi com fada purifica o aliado ajudado: remove sono, congelamento e enfraquecimentos e cancela a lentidão da Bênção. Suporte ao time 20% mais forte.",{celebiPurify:true,supportMul:1.20})]
  ]},
  charizardLegendary:{formKey:"charizardLegendary",rows:[
    [T("☀️","Marca de Fogo — Mega Charizard Y","Vira Mega Charizard Y permanente: o sol fortalece o cone de fogo (área maior e vizinhos recebem mais dano), a queimadura fica mais forte e fundir Ovos gera o dobro de Partículas de Chama.",{phoenixMegaY:true,abilityMul:1.12}),
     T("🌑","Mega Charizard X","Vira Mega Charizard X permanente, de chamas azuis: +12% de chance de crítico e cada acerto quebra a armadura do alvo, que passa a receber mais dano (acumula até 5 vezes).",{phoenixMegaX:true,critChance:0.12})],
    [T("🌋","Cinzas Vivas","Queimadura suprema: +60% de dano e dura +1s. Fundir Ovos gera +2 Partículas de Chama.",{mastery:true,phoenixAshes:true}),
     T("🔥","Fúria Ígnea","Cada Partícula de Chama vale mais dano, o teto das partículas sobe e os bônus de 10/25/40 partículas chegam mais cedo.",{phoenixFury:true})],
    [T("☀️","Sol da Fênix","Cone de fogo ainda maior, vizinhos recebem mais dano e o bônus de velocidade das partículas fica mais forte. +12% de dano.",{phoenixSun:true,dmgMul:1.12}),
     T("🥚","Renascimento Ígneo","Fundir Ovos gera +4 Partículas de Chama e devolve mana como uma fusão. Subir o nível de mana também gera partículas pelos Ovos invocados.",{phoenixRebirth:true})]
  ]},
  mewHarlequin:{formKey:"mewHarlequin",rows:[
    [T("🃏","Palco Psíquico","O objetivo de cartas fica mais fácil: bastam 2 cartas de baralho no período para o bônus de +20% de dano e +10% de ganho de mana no período seguinte.",{mimeCardGoal:2}),
     T("🎩","Transformar Fugaz","A cópia volta a ser Mew após 20s. Ao juntar 5 cartas de baralho, elas viram mana igual ao custo atual de Invocar (até 200).",{mimeCopyReturn:20,mimeCardsToMana:5})],
    [T("🎭","Arte do Transformar","Se houver 0 ou mais de 3 unidades enfraquecidas (cópias) em campo, todas as suas unidades ganham +25% de dano crítico.",{mimeCritArt:true}),
     T("✨","Apresentação do Arlequim","40% de chance de ganhar 1 carta de baralho extra sempre que receber uma carta.",{mimeExtraCardChance:0.40})],
    [T("🔨","Martelo Psíquico","Ao usar Transformar, um martelo cai num monstro aleatório: 10% da vida atual dele em área (teto menor contra mini-chefe/chefão).",{mimeHammer:true}),
     T("🎁","Armadilha do Arlequim","Quando uma unidade enfraquecida (cópia) é fundida, surge uma armadilha no caminho por 15s: monstro que passar recebe −15% de armadura e fica silenciado por 2s, uma vez por monstro.",{mimeTrap:true})]
  ]},
  magnemiteEngineer:{formKey:"magnemiteEngineer",rows:[
    [T("🔥","Rajada Incendiária","Ao surgir e a cada 30s, lança uma peça: um Magnemite aleatório e os Magnemites vizinhos ganham ataque em área (vizinhos do alvo recebem 40% do dano) por 10s.",{engineerPart:"area"}),
     T("⚡","Recarga Rápida","Ao surgir e a cada 30s, lança uma peça: um Magnemite aleatório e os Magnemites vizinhos ganham +70% de velocidade de ataque por 10s.",{engineerPart:"rate"})],
    [T("🛡️","Tela Protetora","A peça tem 35% de chance de criar um escudo no Magnemite que a recebe: o escudo bloqueia um efeito negativo (dormir/congelar) e some.",{engineerShieldChance:0.35}),
     T("↩️","Prorrogação","A peça tem 15% de chance de ricochetear em outro Magnemite. Quando um chefe ou mini-chefe aparece, 35% de chance de lançar uma peça.",{engineerRicochetChance:0.15,engineerBossPartChance:0.35})],
    [T("⚙️","Otimização","O bônus de conexões do Vínculo atinge o máximo já com 10 Magnemites vinculados.",{engineerMaxAt:10}),
     T("🧲","Falange","Com 13 ou mais Magnemites vinculados, o bônus de conexões aumenta 30% e o dano crítico aumenta 5%.",{engineerPhalanx:true})]
  ]},
  zubat:{formKey:"zubat",rows:[
    [T("🩸","Saturação Sanguínea","O Zubat pode morder qualquer unidade da mesma classe de fusão ou menor e fica empoderado por 15s. Monstros mordidos por ele sofrem +15% de dano por classe de fusão do Zubat que mordeu. Depois de 2 mordidas, ele não morde por 20s — esse tempo cai para 1s quando ele sobe de classe de fusão.",{zubatSaturation:true}),
     T("😤","Ira Sanguinária","A unidade mordida perde 1 classe de fusão e o Zubat fica empoderado por 20s: ao atacar o primeiro alvo, o dano e a velocidade dele sobem muito (+400%, com teto contra mini-chefe/chefão) e os ataques causam 100% de dano em área.",{zubatWrath:true})],
    [T("🦇","Enxame Faminto","Ao morder, uma revoada de morcegos ataca todos os monstros do caminho: cada um perde 1% da vida atual (teto menor em mini-chefe/chefão) e você drena mana equivalente a 10% dos monstros mordidos.",{zubatSwarm:true}),
     T("🧛","Sede Insaciável","Ao morder, um morcego infecta uma unidade do oponente com vampirismo por 6s: você rouba 30% da mana de cada monstro morto por ela. Ao expirar, 20% de chance de transmitir para outra unidade. Em campanha/cooperativo, infecta um aliado e copia essa mana para você.",{zubatThirst:true})],
    [T("☠️","Mordida Venenosa","O dano do Zubat vira veneno: os monstros mordidos por ele sofrem +35% de dano de veneno.",{zubatVenom:true}),
     T("🔗","Laço de Sangue","A armadura do monstro mordido cai 10%, e mais 10% por unidade empoderada em campo (máximo de −30%).",{zubatBloodBond:true})]
  ]},
  xerneas:{formKey:"xerneas",rows:[
    [T("🦌","Invocação Múltipla","O Xerneas tem 30% de chance de surgir como Oráculo (chifres brilhando, sprite próprio). A fusão de um Oráculo invoca 2 unidades em vez de 1. A Substituição pode ser usada até 3 vezes seguidas sem recarga; depois da terceira, entra a recarga normal.",{xerneasOracle:true,xerneasMultiple:true}),
     T("🔮","Invocação Aprimorada","O Xerneas tem 30% de chance de surgir como Oráculo (chifres brilhando, sprite próprio). A unidade invocada pela fusão dele já vem com classe de fusão maior que 1 (fusão 2, com chance de fusão 3 ou 4). A Substituição transforma um Xerneas aleatório da classe de fusão mais alta em outra unidade aleatória do deck, na mesma classe — somente o próprio Xerneas, nunca outra carta — e não invoca nem ativa os outros talentos dele. Sem este talento, a Substituição mira qualquer carta aleatória do tabuleiro.",{xerneasOracle:true,xerneasImproved:true})],
    [T("🌑","Maldição dos Espíritos","Ao surgir um Xerneas, 20% de chance de amaldiçoar o oponente no PvP: a próxima invocação paga dele custa +20% de mana (uma vez por surgimento; maldições pendentes acumulam até um teto). Se surgir um Oráculo, a chance é de 100%. Em campanha/cooperativo, os espíritos amaldiçoam o caminho e a sua próxima invocação paga custa −20%.",{xerneasCurse:true}),
     T("🌿","Bênção dos Espíritos","Ao surgir um Xerneas, 20% de chance de abençoar o seu time: a sua próxima invocação paga custa −30% de mana (uma vez por surgimento; bênçãos pendentes acumulam até um piso). Se surgir um Oráculo, a chance é de 100%.",{xerneasBlessing:true})],
    [T("✨","Dádiva Ancestral","O Oráculo acumula espíritos ao fundir (espíritos iguais à classe de fusão dele, máximo de 40). Ao invocar uma unidade pela fusão do Xerneas, todas as suas unidades ganham +2% de dano por espírito por 10s, e a duração aumenta 0,5s por espírito. Com 10 ou mais espíritos, há 20% de chance de a dádiva disparar também quando qualquer unidade surge no seu campo.",{xerneasGift:true}),
     T("🔥","Ira Ancestral","O Oráculo acumula espíritos ao fundir (espíritos iguais à classe de fusão dele, máximo de 40). Ao invocar uma unidade pela fusão do Xerneas, chamas pequenas voam até os monstros do oponente no PvP (nos outros modos, até os monstros do caminho), em quantidade proporcional à classe da unidade invocada. Quando um Oráculo é consumido numa fusão, a velocidade de ataque das unidades do oponente cai 35% por 5s no PvP (nos outros modos, os monstros andam 35% mais devagar, com resistência de chefes), e a duração aumenta 0,3s por espírito. Com 10 ou mais espíritos, a ira também dispara ao usar a Substituição.",{xerneasWrath:true})]
  ]},
  giratina:{formKey:"giratina",rows:[
    [T("👻","Absorção do Mal","Quando um chefe ou mini-chefe morre, um Giratina aleatório de menor classe fica marcado. Fundir ou absorver um Giratina marcado distribui 5 marcas entre os Giratina de maior classe. Cada marca dá +5,5% de dano; depois de 60 marcas, cada marca adicional dá +2%.",{giratinaAbsorption:true}),
     T("🌆","Caçada ao Crepúsculo","Sem o bônus da forma Origem. Com 6 Giratina em campo, os 6 de maior classe viram Giratina do Crepúsculo, com +30% de velocidade de ataque. A cada 10s, todos os Giratina normais perdem uma classe de fusão e marcam os do Crepúsculo. Cada marca dá +4% de dano; depois de 60 marcas, cada marca adicional dá +1%.",{giratinaTwilight:true})],
    [T("🌑","Manto das Sombras","40% de chance de limpar cada efeito negativo ao recebê-lo: congelamento, sono, Pedras de Gelo, baba, selo e marcas de chefes.",{giratinaShadowMantle:true}),
     T("🩸","Pacto Obscuro","Uma vez por onda — no PvP, uma vez por chefe do minuto — destruir um chefe reduz uma classe de fusão da sua unidade não-Giratina de maior classe e a próxima distribuição de marcas é triplicada.",{giratinaPact:true})],
    [T("🗡️","Ataque Furtivo","7% de chance por classe de fusão de disparar um ataque furtivo extra com 150% do dano ao primeiro alvo. O projétil furtivo também ricocheteia.",{giratinaStealth:true}),
     T("👥","Gêmeo das Sombras","Quando um chefe surge, cada um dos até 6 Giratina de maior classe cria uma Sombra no caminho que copia o ataque do original por 15s, com 20% do dano. Em mini-chefe, 15% de chance por Giratina de maior classe.",{giratinaTwin:true})]
  ]},
  xatu:{formKey:"xatu",rows:[
    [T("⏳","Ritual Apressado","PvP: a redução de fusão acontece bem mais cedo. Campanha/cooperativo: a carta promovida ganha +25% de velocidade de ataque por 8s.",{xatuFast:true}),
     T("💫","Transe Profundo","PvP: o atordoamento dura o dobro. Campanha/cooperativo: a carta promovida ganha +25% de dano por 8s.",{xatuLongStun:true})],
    [T("📉","Queda Dupla","35% de chance de o ritual valer 2 níveis de fusão em vez de 1 (reduz no PvP, sobe na campanha/cooperativo).",{xatuDoubleDemote:true}),
     T("🧪","Roubo de Mana","O ritual rouba mana do oponente no PvP e gera mana nos outros modos.",{xatuMana:true})],
    [T("🌀","Ritual em Área","PvP: também atordoa as vizinhas do alvo. Campanha/cooperativo: também sobe uma vizinha da carta promovida.",{xatuArea:true}),
     T("🛡️","Totem Protetor","Fundir o Xatu limpa efeitos negativos temporários das suas cartas (não remove as bolinhas do Aegislash, que só saem fundindo).",{xatuCleanse:true})]
  ]},
  mismagius:{formKey:"mismagius",rows:[
    [T("🃏","Piada Cruel","Ao fundir, lança 1 maldição ou encantamento adicional. O efeito adicional desaparece 4 segundos após entrar em efeito.",{mismagiusCruelJoke:true}),
     T("🐦‍⬛","Dádiva do Corvo","A Mismagius para de amaldiçoar oponentes e encantar aliados da forma normal. Em vez disso, cada fusão envolvendo Mismagius bonifica as unidades vizinhas dela com 10% de dano de encantamento, acumulando até 30 vezes; a potência não depende da classe de fusão dela.",{mismagiusRavenGift:true})],
    [T("🔀","Polimorfia","A partir da classe de fusão 3, a cada 25s a Mismagius se transforma em uma unidade aleatória do deck, na mesma classe de fusão, e ativa o efeito de fusão dessa unidade.",{mismagiusPolymorph:true}),
     T("✨","Magia Instável","A partir da classe de fusão 3, ataca 2 alvos adicionais e ganha 3% de chance de matar instantaneamente um monstro comum.",{mismagiusUnstable:true})],
    [T("⭕","Círculo Mágico","Cria uma casa de Círculo Mágico no próprio campo. Fundir unidades nessa casa gera 100 de mana + 40% do custo atual de invocação e move o círculo para outra casa.",{mismagiusMagicCircle:true}),
     T("🟣","Círculo de Maldições","Cria um círculo no campo do oponente ou do aliado. No PvP, a unidade sobre a casa fica amaldiçoada e o dano dela cura os monstros em 50% do dano. Na campanha e no cooperativo, a unidade sobre a casa fica encantada.",{mismagiusCurseCircle:true})]
  ]},
  aegislash:{formKey:"aegislash",rows:[
    [T("🗡️","Magia Ancestral","Cada orbe azul acumulado no próprio Aegislash aumenta o dano e a velocidade de ataque dele em 300%. Ao fundir com outro Aegislash, os orbes acumulados passam para o resultado.",{aegislashAncientMagic:true}),
     T("🌅","Despertar","20% de chance de surgir um Aegislash Desperto (✨). Fundir o Aegislash Desperto envia orbes para 3 unidades adicionais.",{aegislashAwakening:true})],
    [T("🔴","Exaustão Inevitável","Quando a penalidade aprimorada da espada vermelha termina, há 30% de chance de a unidade permanecer com uma penalidade normal.",{aegislashInevitableExhaustion:true}),
     T("👁️","Olhar de Aprovação","Quando um orbe azul atinge uma unidade, há 35% de chance de remover uma penalidade dela.",{aegislashApprovingGlance:true})],
    [T("👁️‍🗨️","Olhar Eterno","Uma vez por onda — no PvP, uma vez por chefe do minuto — quando um chefe aparece, um Aegislash azul aleatório e um Aegislash vermelho aleatório aplicam os efeitos das suas cores.",{aegislashEternalGaze:true}),
     T("⚖️","Equilíbrio","Ao fundir uma espada, joga também uma segunda bola da mesma cor, com metade da força.",{aegislashBalance:true})]
  ]},
  spiritomb:{formKey:"spiritomb",rows:[
    [T("👁️","Hex Certeiro","A chance de abate instantâneo dos vizinhos aumenta.",{spiritombHexChance:true}),
     T("👑","Hex de Chefes","Contra mini-chefes e chefes, o Hex causa mais dano percentual.",{spiritombBossHex:true})],
    [T("🪨","Pedra Angular","Vizinhos também ganham chance de crítico.",{spiritombCrit:true}),
     T("🌑","Almas Presas","Abates pelo Hex geram mana extra.",{spiritombMana:true})],
    [T("🌀","Hex em Área","O abate instantâneo também fere os monstros ao redor do alvo.",{spiritombSplash:true}),
     T("💚","Orbes Verdes","Os orbes desaceleram monstros atingidos pelos vizinhos.",{spiritombSlow:true})]
  ]},
  froslass:{formKey:"froslass",rows:[
    [T("🌨️","Nevasca Frequente","A nevasca acontece mais vezes.",{froslassFast:true}),
     T("🧊","Frio Cortante","A nevasca desacelera ainda mais.",{froslassStrongSlow:true})],
    [T("❄️","Granizo","A nevasca também causa dano a todos os monstros.",{froslassDamage:true}),
     T("💎","Cristais de Gelo","A nevasca tem chance de congelar monstros comuns.",{froslassFreeze:true})],
    [T("👻","Véu Gelado","Monstros desacelerados pela nevasca recebem mais dano.",{froslassVuln:true}),
     T("✨","Aurora Boreal","Aliados ganham velocidade enquanto a nevasca dura.",{froslassAllyRate:true})]
  ]},
  genesect:{formKey:"genesect",rows:[
    [T("🔧","Calibragem Precisa","O Genesect tem 10% de chance de aumentar a classe de fusão ao realizar a atualização. Ganha acesso a uma nova atualização ao obter 14 peças, recebendo um aumento de 5% à chance de ataque crítico e 50% ao dano.",{genesectFine:true}),
     T("🛰️","Programa Geral","Após 2 fusões, todos os Genesect fazem uma atualização e recebem uma chave. Ao usar o botão, gasta 1 chave e dispara uma salva de foguetes. Cada foguete causa 75% do dano crítico do Genesect na área de impacto. Ganha acesso a uma nova atualização após acumular 14 peças, o que aumenta a chance de ataque crítico em 5% e o dano em 15%.",{genesectProgram:true})],
    [T("🛡️","Sistema de Defesa","Usar uma chave dá 70% de chance de remover efeitos negativos de um Genesect aleatório.",{genesectDefense:true}),
     T("🎯","Ajuste Bem-Sucedido","Ao realizar uma atualização, há 60% de chance de realizar outra atualização.",{genesectPerfect:true})],
    [T("🚀","Apoio de Fogo","O dano crítico de um Genesect com classe de fusão 6+ aumenta em 3% por peça, até o máximo de 90%.",{genesectFireSupport:true}),
     T("⚙️","Módulo de Velocidade","Quando uma chave é usada, aumenta a velocidade de ataque e o dano do Genesect selecionado com o talento Calibragem Precisa, e de todos os Genesect com o Programa Geral. O aumento é de 35% e dura 20s.",{genesectSpeedModule:true})]
  ]},
  ariados:{formKey:"ariados",rows:[
    [T("🕸️","Teia Extra","Joga uma teia a mais de cada vez.",{ariadosExtraWeb:true}),
     T("🧵","Teia Grossa","A lentidão das teias fica mais forte.",{ariadosStrongSlow:true})],
    [T("☠️","Teia Venenosa","Monstros presos na teia são envenenados.",{ariadosPoison:true}),
     T("🎯","Armadilha Precisa","Monstros na teia recebem ainda mais dano.",{ariadosVuln:true})],
    [T("🕷️","Caçador Paciente","Teias duram mais tempo no caminho.",{ariadosLongWeb:true}),
     T("💥","Teia Explosiva","Ao prender um monstro, a teia fere os vizinhos dele.",{ariadosSplash:true})]
  ]}
};
/* Qual árvore cada espécie usa (alinhado por índice com SPECIES,
   39 cartas). null = SEM talentos nesta fase. */
/* Índices de SPECIES: 7 Zubat, 9 Gastly, 10 Abra (SEM talentos), 11 Dratini, 24 Lapras,
   25 Snorlax, 26 Aerodactyl, 28 Zapdos, 29 Moltres, 30 Mewtwo,
   31 removido/migração, 32 Articuno, 33 Charizard Lendário, 34 Celebi,
   35 Mime Jr. (SEM talentos), 36 Mew Arlequim, 37 Magnemite Engenheiro,
   38 Xerneas, 39 Giratina. */
var SPECIES_TALENT_KEY=[null,null,null,null,null,null,null,"zubat",null,
  "gengar",null,"dragonite",null,null,null,null,null,null,null,
  null,null,null,null,null,"lapras","snorlax","aerodactyl",null,
  "zapdos","moltres","mewtwo",null,"articuno","charizardLegendary","celebi",null,"mewHarlequin","magnemiteEngineer","xerneas","giratina","xatu","mismagius","aegislash","spiritomb","froslass","ariados","genesect"];
function talentTreeForSpecies(idx){
  var key=SPECIES_TALENT_KEY[idx];
  return (key&&TALENT_TREES[key])?TALENT_TREES[key]:null;
}
function speciesHasTalents(idx){return !!talentTreeForSpecies(idx);}
function heroHasTalents(hero){return false;} /* heróis sem talentos por enquanto */
function talentCardNames(){
  return SPECIES.map(function(sp,idx){return speciesHasTalents(idx)?sp.names[0]:null;})
    .filter(Boolean);
}
/* Formas finais legadas de uma espécie: [esquerda, direita]. A
   esquerda é a forma do talento único do Nv. 15 para quem liberar
   agora; a direita só continua existindo para preservar a
   forma/sprite de quem já tinha liberado esse lado antes da
   unificação (save antigo com talents[4]==="right"). */
function finalFormsForSpecies(idx){
  var tree=talentTreeForSpecies(idx);
  if(!tree)return [];
  return (FORM_PATHS[tree.formKey]||[]).slice(0,2);
}
/* Forma do talento único do Nv. 15 (uma só por carta). */
function formPathsForSpecies(idx){
  var forms=finalFormsForSpecies(idx);
  return forms.length?[forms[0]]:[];
}
/* Efeitos do talento único do Nv. 15: união dos dois lados antigos,
   sem somar multiplicadores (vale o maior de cada um) e sem perder
   nenhum efeito especial que um dos lados tinha. */
function mergeFinalFormFx(forms){
  var out={};
  var minKeys={furyNeed:1,sacrificeCdDelta:1,soulsToSuperior:1,
    mimeCardGoal:1,engineerMaxAt:1,swapCdMul:1,swapCostMul:1};
  (forms||[]).forEach(function(form){
    var fx=(form&&form.fx)||{};
    Object.keys(fx).forEach(function(k){
      var v=fx[k];
      if(k==="aura"){if(out.aura===undefined)out.aura=v;return;}
      if(k==="splash"){
        out.splash=out.splash
          ?{radius:Math.max(out.splash.radius,v.radius),
            factor:Math.max(out.splash.factor,v.factor)}
          :{radius:v.radius,factor:v.factor};
        return;
      }
      if(k==="slowOnHit"){
        out.slowOnHit=out.slowOnHit
          ?{factor:Math.min(out.slowOnHit.factor,v.factor),
            dur:Math.max(out.slowOnHit.dur,v.dur)}
          :{factor:v.factor,dur:v.dur};
        return;
      }
      if(typeof v==="boolean"){out[k]=out[k]||v;return;}
      if(typeof v==="number"){
        if(out[k]===undefined)out[k]=v;
        else if(minKeys[k])out[k]=Math.min(out[k],v);
        else out[k]=Math.max(out[k],v);
        return;
      }
      if(out[k]===undefined)out[k]=v;
    });
  });
  return out;
}
function formPathsForHero(hero){return [];}

/* Estado dos talentos de uma carta: {1:"left",2:"right",...}
   Chave presente = fileira liberada; valor = lado ATIVO. */
function talentStateOf(state){
  if(!state||typeof state.talents!=="object"||Array.isArray(state.talents))
    return {};
  return state.talents;
}
function talentRowUnlocked(state,row){
  var side=talentStateOf(state)[row];
  if(row===4)return side==="left"||side==="right"||side==="center";
  return side==="left"||side==="right";
}
/* Lado ativo: fileiras 9/11/13 = left/right; Nv. 15 = "center"
   (talento único), inclusive para save antigo left/right. */
function talentActiveSide(state,row){
  var side=talentStateOf(state)[row];
  if(row===4)
    return (side==="left"||side==="right"||side==="center")?"center":null;
  return (side==="left"||side==="right")?side:null;
}
/* Valor bruto guardado no Nv. 15: preserva qual forma antiga o
   jogador tinha ("right" mantém forma/sprite daquele lado). */
function talentFinalFormSide(state){
  var side=talentStateOf(state)[4];
  return (side==="left"||side==="right"||side==="center")?side:null;
}
function talentUnlockedCount(state){
  return TALENT_ROWS.filter(function(r){return talentRowUnlocked(state,r.row);}).length;
}
function talentProgressText(state,defs){
  if(!defs||!defs.length)return "sem talentos";
  return "✦ "+talentUnlockedCount(state)+"/4";
}
/* Símbolo de talento: UMA marca no canto superior da carta,
   substituída a cada fileira liberada, nos mesmos formatos dos
   marcos da árvore — Nv. 9 triângulo cinza-azulado · Nv. 11
   quadrado de cantos arredondados · Nv. 13 hexágono · Nv. 15
   emblema final com asas e coroa. Sem nenhuma fileira liberada
   não há marca (carta limpa); carta sem árvore nunca tem.
   A marca aparece só fora da batalha (coleção, deck, hub,
   detalhe e preparação); em campo não é desenhada.
   Aceita o estado da carta ou só a quantidade de fileiras. */
var TALENT_GEM_STAGES=[
  null,
  {level:9, name:"triângulo cinza-azulado"},
  {level:11,name:"quadrado cinza-azulado"},
  {level:13,name:"hexágono cinza-azulado"},
  {level:15,name:"emblema com asas e coroa"}
];
function talentGemStage(stateOrRows){
  var rows=typeof stateOrRows==="number"?stateOrRows:talentUnlockedCount(stateOrRows);
  return Math.max(0,Math.min(4,rows|0));
}
/* Desenho do símbolo em SVG próprio (formas/cores dos marcos).
   Com `label`, o número do nível entra no meio — é o uso nos
   marcos centrais da aba Talentos; na carta vai sem número,
   para continuar legível em tamanho pequeno. */
function talentSymbolSVG(stage,label){
  var stroke='stroke="#101827" stroke-width="6" stroke-linejoin="round"';
  var main='style="fill:var(--ts-main,#52657c)"';
  var inner='style="fill:var(--ts-inner,#93a7bd)"';
  var shine='fill="rgba(255,255,255,.38)"';
  var txt=label?'<text x="'+(stage===4?70:50)+'" y="'+
    (stage===1?76:stage===4?76:63)+'" text-anchor="middle" '+
    'font-family="Baloo 2,Nunito,sans-serif" font-weight="800" '+
    'font-size="'+(stage===4?30:34)+'" fill="#fff" stroke="#101827" '+
    'stroke-width="5" paint-order="stroke">'+label+'</text>':"";
  if(stage===1)
    return '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">'+
      '<path d="M50 7 L91 82 Q96 93 84 93 H16 Q4 93 9 82 Z" '+main+' '+stroke+'/>'+
      '<path d="M50 27 L76 80 H24 Z" '+inner+' opacity=".85"/>'+
      '<path d="M50 14 L66 44 L50 38 L34 44 Z" '+shine+'/>'+txt+'</svg>';
  if(stage===2)
    return '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">'+
      '<rect x="9" y="9" width="82" height="82" rx="17" '+main+' '+stroke+'/>'+
      '<rect x="24" y="24" width="52" height="52" rx="11" '+inner+' opacity=".85"/>'+
      '<path d="M18 26 Q50 12 82 26 L82 40 Q50 28 18 40 Z" '+shine+'/>'+txt+'</svg>';
  if(stage===3)
    return '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">'+
      '<path d="M28 7 H72 L94 50 L72 93 H28 L6 50 Z" '+main+' '+stroke+'/>'+
      '<path d="M35 24 H65 L79 50 L65 76 H35 L21 50 Z" '+inner+' opacity=".85"/>'+
      '<path d="M30 14 H70 L80 34 Q50 24 20 34 Z" '+shine+'/>'+txt+'</svg>';
  if(stage===4)
    return '<svg viewBox="0 0 140 100" aria-hidden="true" focusable="false">'+
      '<path d="M45 34 L10 18 L19 45 L5 52 L35 76 L48 60 Z" '+
        'style="fill:var(--ts-wing,#c3cedb)" '+stroke+'/>'+
      '<path d="M95 34 L130 18 L121 45 L135 52 L105 76 L92 60 Z" '+
        'style="fill:var(--ts-wing,#c3cedb)" '+stroke+'/>'+
      '<path d="M70 6 L99 20 V55 Q99 83 70 96 Q41 83 41 55 V20 Z" '+main+' '+stroke+'/>'+
      '<path d="M70 20 L87 29 V54 Q87 72 70 82 Q53 72 53 54 V29 Z" '+inner+' opacity=".8"/>'+
      '<path d="M53 36 L59 20 L70 32 L81 20 L87 36 L83 45 H57 Z" '+
        'fill="#f6c945" stroke="#101827" stroke-width="4" stroke-linejoin="round"/>'+
      txt+'</svg>';
  return "";
}
function talentStonesHTML(stateOrRows,idx,cls){
  if(idx!==undefined&&idx!==null&&!speciesHasTalents(idx))return "";
  var stage=talentGemStage(stateOrRows);
  if(!stage)return "";
  var info=TALENT_GEM_STAGES[stage];
  return '<span class="talent-gem stage-'+stage+' '+(cls||"")+'" role="img" '+
    'aria-label="Talentos: '+stage+' de 4 fileiras liberadas, até o nível '+info.level+'" '+
    'title="Talentos '+stage+'/4 · até o Nv. '+info.level+'">'+
    talentSymbolSVG(stage)+'</span>';
}
/* Definições dos 7 nós: fileiras 9/11/13 com esquerda/direita e
   UM talento único no Nv. 15, no centro. */
function talentDefsForSpecies(idx){
  var tree=talentTreeForSpecies(idx);
  if(!tree)return [];
  var forms=finalFormsForSpecies(idx);
  var defs=[];
  TALENT_ROWS.forEach(function(r){
    if(r.row<4){
      ["left","right"].forEach(function(side,si){
        var t=tree.rows[r.row-1][si];
        defs.push({id:"r"+r.row+":"+side,kind:"row",row:r.row,side:side,
          icon:t.icon,name:t.name,desc:t.desc,fx:t.fx,
          element:speciesCoreElement(idx),
          cost:r.cost,reqLevel:r.reqLevel});
      });
    }else{
      var form=forms[0];
      if(!form)return;
      defs.push({id:"r4:center",kind:"form",row:4,side:"center",
        icon:"🌟",name:form.name,
        desc:form.desc+" Nova habilidade: "+form.ability+" · tipo "+
          typesLabel(form.types)+". A aparência muda no detalhe, na coleção, no deck, no hub e na batalha.",
        fx:mergeFinalFormFx(forms),form:form,element:speciesCoreElement(idx),
        cost:r.cost,reqLevel:r.reqLevel});
    }
  });
  return defs;
}
function talentDefsFor(sp,idx){
  if(idx===undefined)idx=SPECIES.indexOf(sp);
  return talentDefsForSpecies(idx);
}
function heroTalentDefs(hero){return [];}

/* Forma ativa (talento do Nv. 15 liberado): muda
   nome/imagem/tipo/habilidade. Save antigo do lado direito
   mantém a forma/sprite que já tinha; liberação nova usa a forma
   única do talento. */
function activeFormForSpecies(state,idx){
  var side=talentFinalFormSide(state);
  if(!side)return null;
  var forms=finalFormsForSpecies(idx);
  return side==="right"?(forms[1]||forms[0]||null):(forms[0]||null);
}
function speciesForm(idx){return activeFormForSpecies(META.cards[idx],idx);}
function heroForm(heroId){return null;}
function chosenPathId(state){
  return talentFinalFormSide(state);
}
function hasTalent(state,id){
  var m=/^r([1-4]):(left|right|center)$/.exec(id||"");
  if(!m)return false;
  return talentActiveSide(state,+m[1])===m[2];
}
/* Nome/imagem/tipo efetivos (forma final muda tudo isso). */
/* Nome curto p/ exibição do deck: carta em 1 linha, forma vira selo
   ("Articuno" + "Rei do Gelo"), sem quebrar palavra no meio. */
function deckShortName(fullName,baseName){
  var name=String(fullName||""), base=String(baseName||"");
  if(base&&name.indexOf(base+" ")===0)
    return {short:base,label:name.slice(base.length+1)};
  var m=/^(Mega|Gigantamax) (.+)$/.exec(name);
  if(m)return {short:m[2],label:m[1]};
  var sp=name.indexOf(" ");
  if(sp>0)return {short:name.slice(0,sp),label:name.slice(sp+1)};
  return {short:name,label:""};
}
function deckFormLabel(label){
  label=String(label||"");
  if(label.length>13)label=label.split(" ")[0];
  return label;
}

/* Mega Charizard Y/X da fileira 9: aparece na coleção, deck,
   detalhe e batalha enquanto a forma final do Nv. 15 não existe.
   Com a Fênix Supremo liberada, ela tem prioridade fora da
   batalha; em batalha o Ovo tem prioridade sobre as duas. */
function phoenixMegaDisplay(state,idx){
  if(typeof isPhoenixSpecies!=="function"||!isPhoenixSpecies(idx))return null;
  var side=talentActiveSide(state,1);
  if(side!=="left"&&side!=="right")return null;
  if(side==="left")return {name:"Mega Charizard Y",shortName:"Charizard",
    formLabel:"Mega Y",dex:10035,chibiKey:"10035",type:"fire",
    types:["fire","flying"],ability:"Marca de Fogo — Mega Charizard Y",
    abilityDesc:"Mega Charizard Y permanente: cone de fogo maior, queimadura mais forte e fundir Ovos gera o dobro de Partículas de Chama.",
    form:{id:"mega-y",name:"Mega Charizard Y",dex:10035,chibiKey:"10035",
      fx:{aura:"#f59e0b"}}};
  return {name:"Mega Charizard X",shortName:"Charizard",
    formLabel:"Mega X",dex:10034,chibiKey:"10034",type:"fire",
    types:["fire","dragon"],ability:"Mega Charizard X",
    abilityDesc:"Mega Charizard X permanente, de chamas azuis: +12% de crítico e cada acerto quebra a armadura do alvo.",
    form:{id:"mega-x",name:"Mega Charizard X",dex:10034,chibiKey:"10034",
      fx:{aura:"#2563eb"}}};
}
/* 2.36: display em cache — draw/snapshot/unitStats pediam um
   objeto novo por unidade a cada quadro/ataque. A chave cobre
   nível de coleção e talentos (forma final). */
var SPECIES_DISPLAY_CACHE={};
function speciesDisplay(idx){
  var st0=META.cards[idx];
  var cacheKey=idx+"|"+(st0?st0.level:0)+"|"+(st0&&st0.unlocked?1:0)+
    "|"+talentSig(st0&&st0.talents);
  if(SPECIES_DISPLAY_CACHE[cacheKey])return SPECIES_DISPLAY_CACHE[cacheKey];
  var out=speciesDisplayFresh(idx);
  if(Object.keys(SPECIES_DISPLAY_CACHE).length>240)SPECIES_DISPLAY_CACHE={};
  return SPECIES_DISPLAY_CACHE[cacheKey]=out;
}
function speciesDisplayFresh(idx){
  var sp=SPECIES[idx], st=META.cards[idx], form=speciesForm(idx);
  if(form){var dn=deckShortName(form.name,sp.names[0]);
    return {name:form.name,shortName:dn.short,formLabel:deckFormLabel(dn.label),
    dex:form.dex,type:form.type,types:form.types,
    ability:form.ability,abilityDesc:form.desc,form:form,chibiKey:form.chibiKey||String(form.dex)};}
  var mega=phoenixMegaDisplay(st,idx);
  if(mega)return mega;
  var dex=sp.dex[st&&st.unlocked?(st.level>=7?2:st.level>=4?1:0):0];
  return {name:sp.names[0],shortName:sp.names[0],formLabel:"",dex:dex,
    type:sp.type,types:[sp.type],ability:sp.ability,
    abilityDesc:sp.desc,form:null,
    chibiKey:sp.engineer?dex+"-engineer":
      (sp.masterOnly&&dex===6?"6-legendary":String(dex))};
}
function heroDisplay(hero){
  return {name:hero.name,dex:hero.dex,type:hero.type,types:[hero.type],
    ability:hero.ability,abilityDesc:hero.desc,form:null};
}
function typesLabel(types){
  return (types||[]).map(function(t){
    return TYPES[t].icon+" "+TYPES[t].label;
  }).join(" / ");
}

/* Estado de um nó: "active" | "switchable" | "available" | "locked". */
function talentStatus(state,def,defs){
  var active=talentActiveSide(state,def.row);
  if(active===def.side)
    return {state:"active",reason:"✓ Ativo nesta fileira"};
  if(active)
    return {state:"switchable",reason:"Alternar para este lado — grátis"};
  if(!state||!state.unlocked)
    return {state:"locked",reason:"Capture a carta primeiro"};
  /* 2.51: fileira já paga NUNCA volta a pedir núcleo. Se uma
     sincronização antiga guardou o pagamento (talentPaid) mas
     perdeu o lado ativo, ela é restaurável de graça — foi o
     Genesect do Jefferson: 20 núcleos de Aço, gastou 18 no
     Apoio de Fogo (Nv. 13) e a fileira bloqueou de novo com
     saldo 2. Pagamento registrado = fileira liberada. */
  if(state.talentPaid&&(state.talentPaid[def.row]|0)>0)
    return {state:"available",
      reason:"Restaurar fileira "+def.row+" já paga (sem custo)"};
  if((state.level||1)<def.reqLevel)
    return {state:"locked",reason:"Coleção Nv. "+def.reqLevel};
  if(def.row>1&&!talentRowUnlocked(state,def.row-1))
    return {state:"locked",reason:"Libere a fileira "+(def.row-1)+" antes"};
  var el=def.element||"normal";
  if(coreCount(el)<def.cost)
    return {state:"locked",
      reason:"Faltam "+(def.cost-coreCount(el))+" "+coreName(el)+
        " (você tem "+coreCount(el)+")"};
  return {state:"available",
    reason:"Liberar fileira "+def.row+" por "+def.cost+" "+coreName(el)};
}
/* 2.55: o estado tem que ser o objeto VIVO em META. Se uma
   sincronização importou o save e trocou META.cards/heroes
   depois do render, o objeto capturado pela tela é descartado:
   cobrar nele tirava os núcleos (globais) sem liberar a fileira
   de verdade, e cada novo clique cobrava de novo (Celebi do
   Jefferson: 54 → 0, 3× 18, sem liberar). Estado fora de META
   nunca cobra. */
function talentStateIsLive(state){
  if(!state||typeof META==="undefined"||!META)return false;
  if(Array.isArray(META.cards)&&META.cards.indexOf(state)>=0)return true;
  if(META.heroes)for(var k in META.heroes)
    if(META.heroes[k]===state)return true;
  return false;
}
var TALENT_UNLOCK_GUARD={};
/* Liberar fileira (paga núcleos do elemento) ou alternar (grátis). */
function unlockTalent(state,def,defs,displayName){
  if(!talentStateIsLive(state)){
    toast("✦ Atualizei a tela — toque de novo para liberar.");
    if(window.CardDetail)CardDetail.refreshIfOpen();
    return false;
  }
  var st=talentStatus(state,def,defs);
  if(st.state==="active"){toast("Este talento já está ativo.");return false;}
  if(st.state==="locked"){toast(st.reason);return false;}
  if(!state.talents||typeof state.talents!=="object"||Array.isArray(state.talents))
    state.talents={};
  if(st.state==="switchable"){
    state.talents[def.row]=def.side;
    toast("🔀 "+def.name+" ativo");
    sfx("merge");
    if(window.SaveManager)SaveManager.persistLocal();
    return true;
  }
  ensureCores();
  /* Já pago (restauração): não cobra de novo. */
  var alreadyPaid=state.talentPaid&&(state.talentPaid[def.row]|0)>0;
  if(!alreadyPaid){
    /* Trava anti-clique-repetido/resgate: a mesma liberação não
       cobra duas vezes em sequência, mesmo se um clique atrasado
       cair num botão já redesenhado. */
    var guardKey=(displayName||"")+"|"+def.row+"|"+def.side;
    var nowMs=Date.now();
    if(nowMs-(TALENT_UNLOCK_GUARD[guardKey]||0)<1500)return false;
    /* Saldo conferido de novo no ato da cobrança: nunca cobra
       mais que o custo nem deixa o saldo negativo. */
    var el=def.element||"normal";
    if(coreCount(el)<def.cost){
      toast("Faltam "+(def.cost-coreCount(el))+" "+coreName(el)+
        " (você tem "+coreCount(el)+")");
      return false;
    }
    TALENT_UNLOCK_GUARD[guardKey]=nowMs;
    META.cores[el]=Math.max(0,coreCount(el)-def.cost);
  }
  state.talents[def.row]=def.side;
  /* Registra o pago: reset devolve exatamente este valor. */
  if(!state.talentPaid||typeof state.talentPaid!=="object"||
     Array.isArray(state.talentPaid))state.talentPaid={};
  if(!alreadyPaid)state.talentPaid[def.row]=def.cost;
  /* 2.51: grava NA HORA, dentro da própria liberação — não
     depende de quem chamou lembrar de salvar, nem do autosave
     de 3s. Gasto e fileira sobem juntos no mesmo save. */
  if(window.SaveManager)SaveManager.persistLocal();
  toast(def.kind==="form"
    ?"🌟 FORMA FINAL: "+def.name+"!"
    :"✦ Talento liberado: "+def.name+" ("+displayName+")!");
  sfx(def.kind==="form"?"win":"merge");
  return true;
}
function talentSpent(state,defs){
  return TALENT_ROWS.reduce(function(sum,r){
    return sum+(talentRowUnlocked(state,r.row)?talentRowPaid(state,r.row):0);
  },0);
}
function resetTalents(state,defs,displayName){
  /* Mesmo cuidado da liberação: resetar objeto descartado
     devolvia núcleos sem limpar a fileira de verdade. */
  if(!talentStateIsLive(state)){
    if(window.CardDetail)CardDetail.refreshIfOpen();
    return 0;
  }
  var refund=talentSpent(state,defs);
  if(!refund&&!talentUnlockedCount(state))return 0;
  state.talents={};
  state.talentPaid={};
  var el=(defs&&defs[0]&&defs[0].element)||"normal";
  grantCore(el,refund);
  if(window.SaveManager)SaveManager.persistLocal();
  toast("↩ Talentos resetados: +"+refund+" "+coreName(el));
  sfx("coin");
  return refund;
}

/* Bônus somados dos lados ATIVOS das fileiras liberadas. */
function emptyTalentBonuses(){
  return {dmgMul:1,rateMul:1,abilityMul:1,critChance:0,critDmgMul:2,
    mastery:false,form:null,pathId:null,hasSpec:false,splash:null,
    push:0,stunChance:0,manaChance:0,slowOnHit:null,supportMul:1,
    alignMul:1,mergeMana:0,swapCdMul:1,swapCostMul:1,rows:0,
    blessDoubleChance:0,blessSurviveChance:0,blessMana:0,celebiFairyGrowth:false,celebiFairyRage:false,celebiFairyCap:0,celebiFairyTwin:false,celebiFruit:false,celebiPurify:false,celebiGoldenFairy:false,moltresSoulChance:0,
    furyNeed:4,furySpeedWithFive:0,soulsByFusion:false,soulDmg:0,
    soulsToSuperior:0,sacrificeCdDelta:0,sacrificeCleanse:false,
    sacrificeBuffBonus:0,furyDmgPerMoltres:0,moltresPulse:false,
    moltresArmorBreak:false,guardianDemote:false,guardianSwiftChance:0,
    guardianPower:1,guardianSwift:false,
    articunoSign:false,articunoManaFusion:false,
    articunoFreezeFusion:false,articunoBlizzardFusionChance:0,
    articunoFusionDurationMul:1,articunoIcePath:false,
    articunoShieldFusion:false,articunoKing:false,
    mimeCardGoal:0,mimeCopyReturn:0,mimeCardsToMana:0,
    mimeCritArt:false,mimeExtraCardChance:0,mimeHammer:false,
    mimeTrap:false,mimeCopyLower:false,
    engineerPart:null,engineerShieldChance:0,engineerRicochetChance:0,
    engineerBossPartChance:0,engineerMaxAt:0,engineerPhalanx:false,
    engineerFusionPart:false,engineerPartLevelChance:0,
    zapdosChain:false,zapdosProfessor:false,zapdosElectrolysis:false,
    zapdosOverload:false,zapdosSpareBatteries:false,zapdosHighVoltage:false,
    zapdosLightningChance:0,zapdosMegawatt:false,zapdosChargedCrit:0,
    zubatSaturation:false,zubatWrath:false,zubatSwarm:false,
    zubatThirst:false,zubatVenom:false,zubatBloodBond:false,
    zubatLord:false,
    mewtwoBlessing:false,mewtwoEquilibrium:false,
    mewtwoSerenity:false,mewtwoEnlightenment:false,
    mewtwoRebirth:false,mewtwoNovice:false,mewtwoNirvana:false,
    xerneasOracle:false,xerneasMultiple:false,xerneasImproved:false,
    xerneasCurse:false,xerneasBlessing:false,xerneasGift:false,
    xerneasWrath:false,xerneasUnion:false,
    giratinaAbsorption:false,giratinaTwilight:false,
    giratinaShadowMantle:false,giratinaPact:false,
    giratinaStealth:false,giratinaTwin:false,giratinaParasite:false,
    phoenixMegaY:false,phoenixMegaX:false,phoenixAshes:false,
    phoenixFury:false,phoenixSun:false,phoenixRebirth:false,
    phoenixSupreme:false,xatuFast:false,xatuLongStun:false,xatuDoubleDemote:false,xatuMana:false,xatuArea:false,xatuCleanse:false,xatuSupreme:false,mismagiusCruelJoke:false,mismagiusRavenGift:false,mismagiusPolymorph:false,mismagiusUnstable:false,mismagiusMagicCircle:false,mismagiusCurseCircle:false,mismagiusSupreme:false,aegislashAncientMagic:false,aegislashAwakening:false,aegislashInevitableExhaustion:false,aegislashApprovingGlance:false,aegislashEternalGaze:false,aegislashBalance:false,aegislashSupreme:false,spiritombHexChance:false,spiritombBossHex:false,spiritombCrit:false,spiritombMana:false,spiritombSplash:false,spiritombSlow:false,spiritombSupreme:false,froslassFast:false,froslassStrongSlow:false,froslassDamage:false,froslassFreeze:false,froslassVuln:false,froslassAllyRate:false,froslassSupreme:false,ariadosExtraWeb:false,ariadosStrongSlow:false,ariadosPoison:false,ariadosVuln:false,ariadosLongWeb:false,ariadosSplash:false,ariadosSupreme:false,genesectFine:false,genesectProgram:false,genesectDefense:false,genesectPerfect:false,genesectFireSupport:false,genesectSpeedModule:false,genesectLaser:false,refCrystalRamp:false,refHurricane:false,refBanshee:false,refGargoyle:false,refExecutioner:false};
}
function applyTalentFx(b,fx){
  if(!fx)return b;
  if(fx.dmgMul)b.dmgMul*=fx.dmgMul;
  if(fx.rateMul)b.rateMul*=fx.rateMul;
  if(fx.abilityMul)b.abilityMul*=fx.abilityMul;
  if(fx.critChance)b.critChance=Math.min(0.55,b.critChance+fx.critChance);
  if(fx.critDmgMul)b.critDmgMul=Math.max(b.critDmgMul,fx.critDmgMul);
  if(fx.mastery)b.mastery=true;
  if(fx.splash){
    b.splash=b.splash
      ?{radius:Math.max(b.splash.radius,fx.splash.radius),
        factor:Math.max(b.splash.factor,fx.splash.factor)}
      :{radius:fx.splash.radius,factor:fx.splash.factor};
  }
  if(fx.push)b.push+=fx.push;
  if(fx.stunChance)b.stunChance=Math.min(0.35,b.stunChance+fx.stunChance);
  if(fx.manaChance)b.manaChance=Math.min(0.35,b.manaChance+fx.manaChance);
  if(fx.slowOnHit){
    b.slowOnHit=b.slowOnHit
      ?{factor:Math.min(b.slowOnHit.factor,fx.slowOnHit.factor),
        dur:Math.max(b.slowOnHit.dur,fx.slowOnHit.dur)}
      :{factor:fx.slowOnHit.factor,dur:fx.slowOnHit.dur};
  }
  if(fx.supportMul)b.supportMul*=fx.supportMul;
  if(fx.alignMul)b.alignMul*=fx.alignMul;
  if(fx.mergeMana)b.mergeMana+=fx.mergeMana;
  if(fx.swapCdMul)b.swapCdMul*=fx.swapCdMul;
  if(fx.swapCostMul)b.swapCostMul*=fx.swapCostMul;
  if(fx.blessDoubleChance)b.blessDoubleChance=Math.min(0.45,b.blessDoubleChance+fx.blessDoubleChance);
  if(fx.blessSurviveChance)b.blessSurviveChance=Math.min(0.35,b.blessSurviveChance+fx.blessSurviveChance);
  if(fx.blessMana)b.blessMana+=fx.blessMana;
  if(fx.celebiFairyGrowth)b.celebiFairyGrowth=true;
  if(fx.celebiFairyRage)b.celebiFairyRage=true;
  if(fx.celebiFairyCap)b.celebiFairyCap=Math.max(b.celebiFairyCap,fx.celebiFairyCap);
  if(fx.celebiFairyTwin)b.celebiFairyTwin=true;
  if(fx.celebiFruit)b.celebiFruit=true;
  if(fx.celebiPurify)b.celebiPurify=true;
  if(fx.celebiGoldenFairy)b.celebiGoldenFairy=true;
  if(fx.moltresSoulChance)b.moltresSoulChance=Math.max(b.moltresSoulChance,fx.moltresSoulChance);
  if(fx.furyNeed)b.furyNeed=Math.min(b.furyNeed,fx.furyNeed);
  if(fx.furySpeedWithFive)b.furySpeedWithFive=Math.max(b.furySpeedWithFive,fx.furySpeedWithFive);
  if(fx.soulsByFusion)b.soulsByFusion=true;
  if(fx.soulDmg)b.soulDmg=Math.max(b.soulDmg,fx.soulDmg);
  if(fx.soulsToSuperior)b.soulsToSuperior=b.soulsToSuperior?Math.min(b.soulsToSuperior,fx.soulsToSuperior):fx.soulsToSuperior;
  if(fx.sacrificeCdDelta)b.sacrificeCdDelta+=fx.sacrificeCdDelta;
  if(fx.sacrificeCleanse)b.sacrificeCleanse=true;
  if(fx.sacrificeBuffBonus)b.sacrificeBuffBonus+=fx.sacrificeBuffBonus;
  if(fx.furyDmgPerMoltres)b.furyDmgPerMoltres+=fx.furyDmgPerMoltres;
  if(fx.moltresPulse)b.moltresPulse=true;
  if(fx.moltresArmorBreak)b.moltresArmorBreak=true;
  if(fx.guardianDemote)b.guardianDemote=true;
  if(fx.guardianSwiftChance)b.guardianSwiftChance=Math.min(0.35,b.guardianSwiftChance+fx.guardianSwiftChance);
  if(fx.guardianPower)b.guardianPower*=fx.guardianPower;
  if(fx.guardianSwift)b.guardianSwift=true;
  if(fx.articunoSign)b.articunoSign=true;
  if(fx.articunoManaFusion)b.articunoManaFusion=true;
  if(fx.articunoFreezeFusion)b.articunoFreezeFusion=true;
  if(fx.articunoBlizzardFusionChance)
    b.articunoBlizzardFusionChance=Math.min(0.45,
      b.articunoBlizzardFusionChance+fx.articunoBlizzardFusionChance);
  if(fx.articunoFusionDurationMul)
    b.articunoFusionDurationMul*=fx.articunoFusionDurationMul;
  if(fx.articunoIcePath)b.articunoIcePath=true;
  if(fx.articunoShieldFusion)b.articunoShieldFusion=true;
  if(fx.articunoKing)b.articunoKing=true;
  if(fx.mimeCardGoal)b.mimeCardGoal=b.mimeCardGoal?Math.min(b.mimeCardGoal,fx.mimeCardGoal):fx.mimeCardGoal;
  if(fx.mimeCopyReturn)b.mimeCopyReturn=fx.mimeCopyReturn;
  if(fx.mimeCardsToMana)b.mimeCardsToMana=fx.mimeCardsToMana;
  if(fx.mimeCritArt)b.mimeCritArt=true;
  if(fx.mimeExtraCardChance)b.mimeExtraCardChance=Math.min(0.8,b.mimeExtraCardChance+fx.mimeExtraCardChance);
  if(fx.mimeHammer)b.mimeHammer=true;
  if(fx.mimeTrap)b.mimeTrap=true;
  if(fx.mimeCopyLower)b.mimeCopyLower=true;
  if(fx.engineerPart)b.engineerPart=fx.engineerPart;
  if(fx.engineerShieldChance)b.engineerShieldChance=Math.min(0.8,b.engineerShieldChance+fx.engineerShieldChance);
  if(fx.engineerRicochetChance)b.engineerRicochetChance=Math.min(0.8,b.engineerRicochetChance+fx.engineerRicochetChance);
  if(fx.engineerBossPartChance)b.engineerBossPartChance=Math.min(0.8,b.engineerBossPartChance+fx.engineerBossPartChance);
  if(fx.engineerMaxAt)b.engineerMaxAt=fx.engineerMaxAt;
  if(fx.engineerPhalanx)b.engineerPhalanx=true;
  if(fx.engineerFusionPart)b.engineerFusionPart=true;
  if(fx.engineerPartLevelChance)b.engineerPartLevelChance=Math.min(0.8,b.engineerPartLevelChance+fx.engineerPartLevelChance);
  if(fx.zapdosChain)b.zapdosChain=true;
  if(fx.zapdosProfessor)b.zapdosProfessor=true;
  if(fx.zapdosElectrolysis)b.zapdosElectrolysis=true;
  if(fx.zapdosOverload)b.zapdosOverload=true;
  if(fx.zapdosSpareBatteries)b.zapdosSpareBatteries=true;
  if(fx.zapdosHighVoltage)b.zapdosHighVoltage=true;
  if(fx.zapdosLightningChance)b.zapdosLightningChance=Math.min(0.35,b.zapdosLightningChance+fx.zapdosLightningChance);
  if(fx.zapdosMegawatt)b.zapdosMegawatt=true;
  if(fx.zapdosChargedCrit)b.zapdosChargedCrit=Math.min(0.20,b.zapdosChargedCrit+fx.zapdosChargedCrit);
  ["zubatSaturation","zubatWrath","zubatSwarm","zubatThirst",
   "zubatVenom","zubatBloodBond","zubatLord",
   "mewtwoBlessing","mewtwoEquilibrium","mewtwoSerenity",
   "mewtwoEnlightenment","mewtwoRebirth","mewtwoNovice",
   "mewtwoNirvana",
   "xerneasOracle","xerneasMultiple","xerneasImproved",
   "xerneasCurse","xerneasBlessing","xerneasGift",
   "xerneasWrath","xerneasUnion",
   "giratinaAbsorption","giratinaTwilight","giratinaShadowMantle",
   "giratinaPact","giratinaStealth","giratinaTwin","giratinaParasite",
   "phoenixMegaY","phoenixMegaX","phoenixAshes","phoenixFury",
   "phoenixSun","phoenixRebirth","phoenixSupreme","xatuFast","xatuLongStun","xatuDoubleDemote","xatuMana","xatuArea","xatuCleanse","xatuSupreme","mismagiusCruelJoke","mismagiusRavenGift","mismagiusPolymorph","mismagiusUnstable","mismagiusMagicCircle","mismagiusCurseCircle","mismagiusSupreme","aegislashAncientMagic","aegislashAwakening","aegislashInevitableExhaustion","aegislashApprovingGlance","aegislashEternalGaze","aegislashBalance","aegislashSupreme","spiritombHexChance","spiritombBossHex","spiritombCrit","spiritombMana","spiritombSplash","spiritombSlow","spiritombSupreme","froslassFast","froslassStrongSlow","froslassDamage","froslassFreeze","froslassVuln","froslassAllyRate","froslassSupreme","ariadosExtraWeb","ariadosStrongSlow","ariadosPoison","ariadosVuln","ariadosLongWeb","ariadosSplash","ariadosSupreme","genesectFine","genesectProgram","genesectDefense","genesectPerfect","genesectFireSupport","genesectSpeedModule","genesectLaser","refCrystalRamp","refHurricane","refBanshee","refGargoyle","refExecutioner"].forEach(function(k){
    if(fx[k])b[k]=true;
  });
  return b;
}
function bonusesFromTalentState(state,idx){
  var b=emptyTalentBonuses();
  var defs=talentDefsForSpecies(idx);
  if(!defs.length)return b;
  defs.forEach(function(def){
    if(talentActiveSide(state,def.row)===def.side){
      applyTalentFx(b,def.fx);
      b.rows++;
      if(def.kind==="form"){b.form=activeFormForSpecies(state,idx)||def.form;b.pathId=talentFinalFormSide(state);}
    }
  });
  b.hasSpec=b.rows>0;
  return b;
}
var TALENT_BONUS_CACHE={};
function talentSig(t){
  t=t||{};
  return (t[1]||"-")+(t[2]||"-")+(t[3]||"-")+(t[4]||"-");
}
function talentBonuses(idx){
  var card=META.cards[idx];
  var sig=idx+"|"+talentSig(card&&card.talents);
  if(TALENT_BONUS_CACHE[sig])return TALENT_BONUS_CACHE[sig];
  if(Object.keys(TALENT_BONUS_CACHE).length>300)TALENT_BONUS_CACHE={};
  return TALENT_BONUS_CACHE[sig]=bonusesFromTalentState(card,idx);
}
function heroTalentBonuses(heroId){
  var b=emptyTalentBonuses();
  b.cdMul=1;
  return b;
}
/* Talentos sintéticos do bot: fileiras conforme nível/arena dele,
   lado escolhido no perfil — mesmos efeitos do jogador. */
function botTalentStateFor(profile,idx){
  return (profile&&profile.talents&&profile.talents[idx])||{};
}
function botTalentBonuses(profile,idx){
  var st=botTalentStateFor(profile,idx);
  var sig="bot|"+idx+"|"+talentSig(st);
  if(TALENT_BONUS_CACHE[sig])return TALENT_BONUS_CACHE[sig];
  if(Object.keys(TALENT_BONUS_CACHE).length>300)TALENT_BONUS_CACHE={};
  return TALENT_BONUS_CACHE[sig]=bonusesFromTalentState({talents:st},idx);
}
var BOT_DISPLAY_CACHE={};
function botSpeciesDisplay(profile,idx){
  var bkey=idx+"|"+talentSig(botTalentStateFor(profile,idx));
  if(BOT_DISPLAY_CACHE[bkey])return BOT_DISPLAY_CACHE[bkey];
  var out=botSpeciesDisplayFresh(profile,idx);
  if(Object.keys(BOT_DISPLAY_CACHE).length>240)BOT_DISPLAY_CACHE={};
  return BOT_DISPLAY_CACHE[bkey]=out;
}
function botSpeciesDisplayFresh(profile,idx){
  var sp=SPECIES[idx];
  var form=activeFormForSpecies({talents:botTalentStateFor(profile,idx)},idx);
  if(form)return {name:form.name,dex:form.dex,type:form.type,types:form.types,
    ability:form.ability,abilityDesc:form.desc,form:form,chibiKey:form.chibiKey||String(form.dex)};
  var mega=phoenixMegaDisplay({talents:botTalentStateFor(profile,idx)},idx);
  if(mega)return mega;
  return {name:sp.names[0],dex:sp.dex[0],type:sp.type,types:[sp.type],
    ability:sp.ability,abilityDesc:sp.desc,form:null,
    chibiKey:sp.chibiKey||String(sp.dex[0])};
}
/* Compatibilidade: prêmio antigo de fragmentos vira baú de
   escolha de núcleo (o jogador escolhe o elemento). */
function grantTalentShards(qty){
  qty=Math.max(0,qty|0);
  grantCoreChoiceChests(qty);
  return qty;
}

/* ===== Migração do save antigo, sem perda =====
   Formato novo ({1:"left",...}): valida fileiras em sequência.
   Formato antigo (lista de nós tronco/especialização/forma):
   - carta que ficou SEM talentos (e heróis): tudo que foi gasto
     volta como baús de escolha de núcleo;
   - carta que mantém talentos: o total gasto vira fileiras
     equivalentes (2/5/10 = fileiras 1/1–2/1–3) quando o nível de
     coleção já alcança a fileira, no lado do caminho antigo quando
     dá para identificar; o restante volta como baús de escolha. */
var OLD_TALENT_COSTS={range:2,ability:2,crit:3,mastery:3};
function oldTalentCostOf(id){
  if(id==="dmg"||id==="rate")return 1;
  if(/:spec$/.test(id))return 3;
  if(/:form$/.test(id))return 5;
  return OLD_TALENT_COSTS[id]||0;
}
function convertTalents(saved,defs,level,idx,savedPaid){
  var out={}, paid={}, refund=0;
  var paidOf=function(row){
    return talentRowPaid({talentPaid:savedPaid},row);
  };
  if(saved&&typeof saved==="object"&&!Array.isArray(saved)){
    /* Já é o formato novo. 2.51: NÃO quebra na primeira fileira
       faltando/inválida — isso apagava fileira paga mais alta
       (ex.: Apoio de Fogo Nv. 13 pago com 18 núcleos sumia na
       carga, com o gasto mantido). Fileira válida é preservada
       e fileira com pagamento registrado é restaurada mesmo
       sem lado guardado (esquerda/centro). */
    for(var row=1;row<=4;row++){
      var side=saved[row];
      var valid=row===4
        ?(side==="left"||side==="right"||side==="center")
        :(side==="left"||side==="right");
      var explicitPaid=savedPaid&&(savedPaid[row]|0)>0;
      if(!valid&&!explicitPaid)continue;
      /* Sem árvore: devolve o que foi pago (registrado ou custo
         antigo), nunca o custo novo. */
      if(!defs||!defs.length){refund+=paidOf(row);continue;}
      out[row]=valid?side:(row===4?"center":"left");
      paid[row]=paidOf(row);
    }
    return {talents:out,paid:paid,refund:refund};
  }
  var list=Array.isArray(saved)?saved:[];
  var seen={}, spent=0, oldPathId=null;
  list.forEach(function(id){
    if(seen[id])return;
    seen[id]=true;
    spent+=oldTalentCostOf(id);
    var m=/^path:([^:]+):/.exec(id);
    if(m)oldPathId=m[1];
  });
  if(!spent)return {talents:out,paid:paid,refund:0};
  if(!defs||!defs.length)return {talents:out,paid:paid,refund:spent};
  /* Lado equivalente ao caminho antigo (pela forma final). */
  var side="left";
  if(oldPathId&&idx!==undefined){
    var forms=finalFormsForSpecies(idx);
    if(forms[1]&&forms[1].id===oldPathId)side="right";
  }
  /* Conversão do formato antigo usa os custos da época (2/3/5):
     quem já tinha gasto não perde fileira por causa da 1.82. */
  var remaining=spent;
  for(var r=1;r<=3;r++){
    var rd=talentRowDef(r), oldCost=OLD_TALENT_ROW_COSTS[r];
    if(remaining>=oldCost&&(level||1)>=rd.reqLevel){
      out[r]=side;
      paid[r]=oldCost;
      remaining-=oldCost;
    }else break;
  }
  return {talents:out,paid:paid,refund:remaining};
}
function sanitizeTalents(saved,defs){
  return convertTalents(saved,defs||[],1).talents;
}
/* Pré-carrega as artes das formas finais. */
Object.keys(FORM_PATHS).forEach(function(k){
  FORM_PATHS[k].forEach(function(p){imgFor(p.dex);});
});
