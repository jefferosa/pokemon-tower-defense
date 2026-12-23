/* Dados do jogo: tipos, espécies, heróis, inimigos e fases. */
/* ================= DADOS ================= */
var TYPES = {
  fire:    {label:"Fogo",    icon:"🔥", color:"#ff7b3c", dark:"#c2410c"},
  water:   {label:"Água",    icon:"💧", color:"#38b6e3", dark:"#0369a1"},
  plant:   {label:"Planta",  icon:"🌿", color:"#4cc96f", dark:"#15803d"},
  electric:{label:"Elétrico",icon:"⚡", color:"#f5c518", dark:"#b45309"},
  ice:     {label:"Gelo",    icon:"🧊", color:"#8fd8f2", dark:"#0284c7"},
  rock:    {label:"Pedra",   icon:"🪨", color:"#b08968", dark:"#6f4e2e"},
  ghost:   {label:"Fantasma",icon:"👻", color:"#9b7ede", dark:"#5b3a9e"},
  psychic: {label:"Psíquico",icon:"🔮", color:"#f272b8", dark:"#a4136e"},
  dragon:  {label:"Dragão",  icon:"🐉", color:"#7c6ff0", dark:"#4330b8"},
  fighting:{label:"Lutador", icon:"🥊", color:"#e0563c", dark:"#8f2d18"},
  steel:   {label:"Aço",     icon:"⚙️", color:"#9fb4c7", dark:"#54687c"},
  poison:  {label:"Veneno",  icon:"☠️", color:"#b45fd6", dark:"#6d2187"},
  normal:  {label:"Normal",  icon:"⭐", color:"#c9b8a3", dark:"#8a7355"},
  flying:  {label:"Voador",  icon:"🕊️", color:"#a8c8ec", dark:"#5b7fb8"},
  ground:  {label:"Terra",   icon:"🏜️", color:"#d9b06c", dark:"#9c742f"},
  bug:     {label:"Inseto",  icon:"🐛", color:"#a8c256", dark:"#6d8a2a"},
  fairy:   {label:"Fada",    icon:"🧚", color:"#f4b8d9", dark:"#c2669c"}
};
var BEATS = { fire:["plant","ice","steel"], water:["fire","rock"], plant:["water","rock"],
              electric:["water"], ice:["plant","dragon"], rock:["fire","ice"],
              ghost:["psychic","ghost"], psychic:["fighting","poison"], dragon:["dragon"],
              fighting:["rock","ice","steel"], steel:["ice","rock"], poison:["plant"],
              normal:[], flying:["plant","fighting","bug"], ground:["fire","electric","poison","rock","steel"],
              bug:["plant","psychic"], fairy:["fighting","dragon"] };
/* Coleção: os 5 primeiros são os iniciais liberados; os demais vêm de baús/loja */
var SPECIES = [
  {arena:1, type:"fire",     rarity:"comum", dex:[4,5,6],       names:["Charmander","Charmeleon","Charizard"], dmg:14, rate:0.95, range:195, ability:"Chama Viva",       desc:"Queima os inimigos ao longo do tempo."},
  {arena:1, type:"water",    rarity:"comum", dex:[7,8,9],       names:["Squirtle","Wartortle","Blastoise"],    dmg:12, rate:1.05, range:195, ability:"Jato d'Água",      desc:"Desacelera quem atinge."},
  {arena:1, type:"plant",    rarity:"comum", dex:[1,2,3],       names:["Bulbasaur","Ivysaur","Venusaur"],      dmg:11, rate:1.1,  range:190, ability:"Semente Drenante", desc:"Envenena e pode prender o inimigo com cipós."},
  {arena:1, type:"electric", rarity:"comum", dex:[172,25,26],   names:["Pichu","Pikachu","Raichu"],            dmg:10, rate:1.45, range:185, ability:"Choque em Cadeia", desc:"O raio salta para alvos vizinhos."},
  {arena:1, type:"rock",     rarity:"comum", dex:[74,75,76],    names:["Geodude","Graveler","Golem"],          dmg:20, rate:0.6,  range:175, ability:"Desmoronamento",   desc:"Dano em área ao redor do alvo."},
  {arena:2, type:"ice",      rarity:"raro",  dex:[220,221,473], names:["Swinub","Piloswine","Mamoswine"],      dmg:15, rate:0.85, range:190, ability:"Congelamento",     desc:"Desacelera muito e pode congelar de vez."},
  {arena:3, type:"fighting", rarity:"raro",  dex:[66,67,68],    names:["Machop","Machoke","Machamp"],          dmg:16, rate:0.9,  range:180, ability:"Soco Crítico",     desc:"25% de chance de crítico com 2,5× de dano."},
  {arena:2, type:"poison",   rarity:"raro",  dex:[41,42,169],   names:["Zubat","Golbat","Crobat"],             dmg:8,  rate:1.7,  range:185, ability:"Presa Venenosa",   desc:"Veneno que acumula e rouba mana dos inimigos."},
  {arena:4, type:"steel",    rarity:"raro",  dex:[81,82,462],   names:["Magnemite","Magneton","Magnezone"],    dmg:12, rate:1.2,  range:190, ability:"Campo Magnético",  desc:"Enfraquece a defesa: o alvo recebe cada vez mais dano."},
  {arena:6, type:"ghost",    rarity:"epico", dex:[92,93,94],    names:["Gastly","Haunter","Gengar"],           dmg:15, rate:1.05, range:195, ability:"Maldição",         desc:"Amaldiçoa: dano contínuo baseado na vida do alvo."},
  {arena:5, type:"psychic",  rarity:"epico", dex:[63,64,65],    names:["Abra","Kadabra","Alakazam"],           dmg:17, rate:0.8,  range:205, ability:"Confusão",         desc:"Pode atordoar e empurrar o inimigo para trás."},
  {arena:7, type:"dragon",   rarity:"epico", dex:[147,148,149], names:["Dratini","Dragonair","Dragonite"],     dmg:18, rate:0.85, range:200, ability:"Fúria do Dragão",  desc:"Dano em área e chance de crítico."}  ,
  /* ===== Novas cartas de Kanto, liberadas por arena (PvP) =====
     Só os 151 de Kanto nesta fase. Linhas de 1–2 estágios repetem a
     arte no estágio de fusão seguinte (nome "Alfa/Supremo"). */
  {arena:1, type:"flying",   rarity:"comum", dex:[16,17,18],    names:["Pidgey","Pidgeotto","Pidgeot"],        dmg:11, rate:1.25, range:190, ability:"Vendaval",         desc:"Rajadas empurram o inimigo para trás."},
  {arena:1, type:"bug",      rarity:"comum", dex:[10,11,12],    names:["Caterpie","Metapod","Butterfree"],     dmg:10, rate:1.15, range:185, ability:"Pó do Sono",       desc:"Pode fazer o inimigo dormir por um instante."},
  {arena:2, type:"plant",    rarity:"comum", dex:[43,44,45],    names:["Oddish","Gloom","Vileplume"],          dmg:12, rate:1.0,  range:190, ability:"Dança das Pétalas",desc:"Envenena e pode prender com cipós."},
  {arena:2, type:"bug",      rarity:"comum", dex:[13,14,15],    names:["Weedle","Kakuna","Beedrill"],          dmg:11, rate:1.35, range:180, ability:"Ferrão Venenoso",  desc:"Veneno que acumula a cada picada."},
  {arena:3, type:"poison",   rarity:"comum", dex:[32,33,34],    names:["Nidoran♂","Nidorino","Nidoking"],      dmg:14, rate:0.95, range:185, ability:"Chifre Venenoso",  desc:"Veneno acumulável e chance de roubar mana."},
  {arena:3, type:"water",    rarity:"raro",  dex:[60,61,62],    names:["Poliwag","Poliwhirl","Poliwrath"],     dmg:14, rate:1.0,  range:190, ability:"Hipnose Aquática", desc:"Desacelera quem atinge."},
  {arena:4, type:"plant",    rarity:"raro",  dex:[69,70,71],    names:["Bellsprout","Weepinbell","Victreebel"],dmg:15, rate:0.95, range:195, ability:"Chicote de Cipó",  desc:"Envenena e pode prender com cipós."},
  {arena:4, type:"water",    rarity:"raro",  dex:[72,73,73],    names:["Tentacool","Tentacruel","Tentacruel Alfa"],dmg:13, rate:1.15, range:195, ability:"Tentáculos Tóxicos",desc:"Desacelera quem atinge."},
  {arena:5, type:"fire",     rarity:"raro",  dex:[77,78,78],    names:["Ponyta","Rapidash","Rapidash Alfa"],   dmg:16, rate:1.1,  range:190, ability:"Crina em Chamas",  desc:"Queima os inimigos ao longo do tempo."},
  {arena:5, type:"ground",   rarity:"raro",  dex:[111,112,112], names:["Rhyhorn","Rhydon","Rhydon Alfa"],       dmg:19, rate:0.65, range:180, ability:"Tremor de Terra",  desc:"Dano em área ao redor do alvo."},
  {arena:6, type:"bug",      rarity:"epico", dex:[123,123,123], names:["Scyther","Scyther Alfa","Scyther Supremo"],dmg:18, rate:1.3, range:185, ability:"Lâminas Gêmeas", desc:"Cortes críticos em sequência."},
  {arena:6, type:"normal",   rarity:"raro",  dex:[133,134,135], names:["Eevee","Vaporeon","Jolteon"],          dmg:14, rate:1.2,  range:190, ability:"Adaptabilidade",   desc:"Críticos frequentes, evolui para tudo."},
  {arena:7, type:"ice",      rarity:"epico", dex:[131,131,131], names:["Lapras","Lapras Alfa","Lapras Supremo"],dmg:17, rate:0.9, range:200, ability:"Canção de Gelo",   desc:"Desacelera muito e pode congelar de vez."},
  {arena:7, type:"normal",   rarity:"epico", dex:[143,143,143], names:["Snorlax","Snorlax Alfa","Snorlax Supremo"],dmg:22, rate:0.55,range:185, ability:"Impacto Corporal", desc:"Dano em área ao redor do alvo."},
  {arena:8, type:"flying",   rarity:"epico", dex:[142,142,142], names:["Aerodactyl","Aerodactyl Alfa","Aerodactyl Supremo"],dmg:19, rate:1.05, range:195, ability:"Presas Antigas", desc:"Rajadas empurram o inimigo para trás."},
  {arena:8, type:"water",    rarity:"epico", dex:[129,130,130], names:["Magikarp","Gyarados","Gyarados Alfa"], dmg:18, rate:0.9,  range:200, ability:"Fúria do Lago",    desc:"Desacelera quem atinge."},
  {arena:9, type:"electric", rarity:"epico", dex:[145,145,145], names:["Zapdos","Zapdos Alfa","Zapdos Supremo"],dmg:20, rate:1.1,  range:205, ability:"Tempestade Lendária",desc:"O raio salta para alvos vizinhos."},
  {arena:9, type:"fire",     rarity:"epico", dex:[146,146,146], names:["Moltres","Moltres Alfa","Moltres Supremo"],dmg:20, rate:0.95, range:205, ability:"Chama Lendária", desc:"Queima os inimigos ao longo do tempo."},
  {arena:10,type:"psychic",  rarity:"epico", dex:[150,150,150], names:["Mewtwo","Mewtwo Alfa","Mewtwo Supremo"],dmg:23, rate:0.9,  range:210, ability:"Psíquico Supremo", desc:"Pode atordoar e empurrar o inimigo para trás."},
  {arena:10,type:"fairy",    rarity:"epico", dex:[151,151,151], names:["Mew","Mew Alfa","Mew Supremo"],         dmg:19, rate:1.25, range:205, ability:"Metronome",        desc:"Magia imprevisível: pode atordoar o alvo."}
];
var RARITY_LABEL = {comum:"Comum", raro:"Raro", epico:"Épico", heroi:"Herói"};
var HEROES = [
  {id:"pikachu",   name:"Pikachu",   dex:25,  type:"electric", price:0,   dmg:24, rate:1.15, range:330, cd:20, ability:"Choque do Trovão", desc:"Eletrocuta TODOS os inimigos e atordoa por 2s."},
  {id:"venusaur",  name:"Venusaur",  dex:3,   type:"plant",    price:100, dmg:26, rate:0.9,  range:320, cd:26, ability:"Raio Solar",       desc:"Dano massivo nos 8 inimigos mais fortes, envenena e restaura 2 do cristal."},
  {id:"blastoise", name:"Blastoise", dex:9,   type:"water",    price:100, dmg:28, rate:0.85, range:330, cd:24, ability:"Hidro Bomba",      desc:"Empurra todos os inimigos para trás e desacelera."},
  {id:"charizard", name:"Charizard", dex:6,   type:"fire",     price:120, dmg:32, rate:0.9,  range:320, cd:25, ability:"Lança-Chamas",     desc:"Incendeia todos os inimigos com dano e queimadura forte."},
  {id:"gengar",    name:"Gengar",    dex:94,  type:"ghost",    price:150, dmg:30, rate:1.0,  range:320, cd:28, ability:"Pesadelo",         desc:"Todos dormem por 3s e sofrem uma maldição."},
  {id:"dragonite", name:"Dragonite", dex:149, type:"dragon",   price:180, dmg:36, rate:0.8,  range:340, cd:30, ability:"Chuva de Meteoros",desc:"Meteoros caem em todos os inimigos com dano brutal."}
];
var ENEMIES = {
  plant:   [{name:"Caterpie",dex:10},{name:"Oddish",dex:43},{name:"Bellsprout",dex:69},{name:"Tangela",dex:114}],
  water:   [{name:"Magikarp",dex:129},{name:"Psyduck",dex:54},{name:"Poliwag",dex:60},{name:"Tentacool",dex:72}],
  rock:    [{name:"Sandshrew",dex:27},{name:"Rhyhorn",dex:111},{name:"Omanyte",dex:138},{name:"Kabuto",dex:140}],
  fire:    [{name:"Vulpix",dex:37},{name:"Growlithe",dex:58},{name:"Ponyta",dex:77},{name:"Magmar",dex:126}],
  electric:[{name:"Magnemite",dex:81},{name:"Voltorb",dex:100},{name:"Electabuzz",dex:125},{name:"Jolteon",dex:135}],
  ice:     [{name:"Seel",dex:86},{name:"Shellder",dex:90},{name:"Jynx",dex:124},{name:"Lapras",dex:131}],
  ghost:   [{name:"Gastly",dex:92},{name:"Haunter",dex:93}],
  poison:  [{name:"Ekans",dex:23},{name:"Grimer",dex:88},{name:"Koffing",dex:109}],
  psychic: [{name:"Abra",dex:63},{name:"Kadabra",dex:64}],
  dragon:  [{name:"Dratini",dex:147},{name:"Dragonair",dex:148}],
  normal:  [{name:"Rattata",dex:19},{name:"Meowth",dex:52},{name:"Tauros",dex:128}],
  flying:  [{name:"Pidgey",dex:16},{name:"Spearow",dex:21},{name:"Farfetch'd",dex:83}],
  ground:  [{name:"Diglett",dex:50},{name:"Cubone",dex:104},{name:"Rhyhorn",dex:111}],
  bug:     [{name:"Caterpie",dex:10},{name:"Weedle",dex:13},{name:"Paras",dex:46},{name:"Venonat",dex:48}],
  fairy:   [{name:"Clefairy",dex:35},{name:"Jigglypuff",dex:39},{name:"Mr. Mime",dex:122}],
  fighting:[{name:"Mankey",dex:56},{name:"Machop",dex:66},{name:"Hitmonlee",dex:106},{name:"Hitmonchan",dex:107}],
  steel:   [{name:"Magnemite",dex:81},{name:"Magneton",dex:82}]
};
var STAGE_MUL = [1, 2.7, 7.2];
var STAGE_LABEL = ["Nv. 1","Nv. 2","Nv. 3 · Forma final"];
var PHASES = [
  {name:"Clareira Verde", emoji:"🌿", waves:8,  hpMul:1,    types:["plant"],                 boss:"Pidgeot Selvagem",   bossDex:18,  bossType:"plant",    bg:["#8fd07a","#5da24e"], path:"#e8d8a8", desc:"Os Pokémon da mata acordaram famintos. Aprenda a invocar, fundir e evoluir seu deck!"},
  {name:"Margem do Lago", emoji:"💧", waves:9,  hpMul:1.45, types:["water","plant"],         boss:"Gyarados Furioso",   bossDex:130, bossType:"water",    bg:["#7ec8e3","#4a9e7f"], path:"#f2e3b3", desc:"Pokémon aquáticos saem do lago em bando. Elétricos e plantas levam vantagem aqui."},
  {name:"Colinas Rochosas",emoji:"🪨",waves:9,  hpMul:2.0,  types:["rock","plant"],          boss:"Onix Gigante",       bossDex:95,  bossType:"rock",     bg:["#d9b380","#a97c50"], path:"#efe0c0", desc:"Pokémon de pedra descem as colinas — são lentos, mas aguentam muito dano. Água e planta neles!"},
  {name:"Vulcão Adormecido",emoji:"🌋",waves:10,hpMul:2.7,  types:["fire","rock"],           boss:"Charizard Selvagem", bossDex:6,   bossType:"fire",     bg:["#8a5a52","#5c3a3a"], path:"#d8b48f", desc:"O vulcão despertou! Pokémon de fogo e pedra avançam pelo caminho de cinzas."},
  {name:"Tempestade Elétrica",emoji:"⛈️",waves:10,hpMul:3.6,types:["electric","water"],      boss:"Zapdos",             bossDex:145, bossType:"electric", bg:["#6b7fb8","#46548c"], path:"#cfd6f2", desc:"Raios caem sem parar e os Pokémon elétricos correm como o vento. Segure a onda!"},
  {name:"Pico Congelado", emoji:"🧊", waves:11, hpMul:4.7,  types:["ice","water"],           boss:"Articuno",           bossDex:144, bossType:"ice",      bg:["#bfe6f5","#7fb8d9"], path:"#ffffff", desc:"No topo gelado, tudo é lento e resistente. Fogo derrete essa turma!"},
  {name:"Pântano Sombrio",emoji:"🌑", waves:11, hpMul:6.0,  types:["plant","poison","ghost"],boss:"Muk Tóxico",         bossDex:89,  bossType:"poison",   bg:["#5f7a5a","#3c5240"], path:"#cbb98a", desc:"O pântano mistura veneno e fantasmas. Um Alakazam ou Gengar no deck ajuda muito."},
  {name:"Coração da Montanha",emoji:"👑",waves:12,hpMul:7.8, types:["fire","water","electric","psychic","dragon","ghost"],boss:"Mewtwo",bossDex:150,bossType:"psychic",bg:["#7a5fa8","#4a3670"],path:"#e6d7ff",desc:"A batalha final: os Pokémon mais fortes juntos, liderados pelo Mewtwo. Boa sorte, treinador!"}
];
/* Geometria da arena: largura lógica fixa (720) e altura variável para
   a arena encher a tela do celular sem distorcer. O tabuleiro e o caminho
   ficam centrados; o espaço extra vira cenário acima/abaixo. */
var COLS=5, ROWS=3, BX=118, BY=108, CW=106, CH=168;
var ARENA_W=720, ARENA_H=720;
var PATH=[], pathSegs=[], pathLen=0;
var PORTAL_Y=95, CRYSTAL_Y=392, HERO_Y=248;
function layoutArena(height){
  ARENA_H=Math.max(720,Math.min(1450,Math.round(height)||720));
  BY=108+(ARENA_H-720)/2;
  PORTAL_Y=BY-72;
  CRYSTAL_Y=BY+300;
  HERO_Y=BY+130;
  PATH=[[-60,PORTAL_Y],[682,PORTAL_Y],[682,BY+576],[65,BY+576],[65,BY+270],[-60,BY+270]];
  pathSegs=[]; pathLen=0;
  for(var i=0;i<PATH.length-1;i++){
    var dx=PATH[i+1][0]-PATH[i][0], dy=PATH[i+1][1]-PATH[i][1];
    var len=Math.hypot(dx,dy);
    pathSegs.push({x1:PATH[i][0],y1:PATH[i][1],x2:PATH[i+1][0],y2:PATH[i+1][1],len:len,start:pathLen});
    pathLen+=len;
  }
}
layoutArena(720);
