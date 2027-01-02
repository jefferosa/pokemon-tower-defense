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
  fairy:   {label:"Fada",    icon:"🧚", color:"#f4b8d9", dark:"#c2669c"},
  dark:    {label:"Sombrio", icon:"🌑", color:"#5b4a68", dark:"#241a30"}
};
var BEATS = { fire:["plant","ice","steel"], water:["fire","rock"], plant:["water","rock"],
              electric:["water"], ice:["plant","dragon"], rock:["fire","ice"],
              ghost:["psychic","ghost"], psychic:["fighting","poison"], dragon:["dragon"],
              fighting:["rock","ice","steel"], steel:["ice","rock"], poison:["plant"],
              normal:[], flying:["plant","fighting","bug"], ground:["fire","electric","poison","rock","steel"],
              bug:["plant","psychic"], fairy:["fighting","dragon"], dark:["psychic","ghost"] };

/* ===== MIRA / ALCANCE =====
   Regra geral: o alcance NÃO limita o ataque — a carta acerta monstros
   em qualquer ponto do caminho, conforme a prioridade de alvo dela.
   Só as cartas de "curto alcance" (shortRange) têm
   limite: só atacam monstros próximos a ela, em troca de dano bem
   maior. A prioridade de alvo é característica visível da carta. */
var TARGETING = {
  first: {icon:"🎯", label:"Primeiro da fila",
          desc:"Ataca o monstro mais avançado no caminho, em qualquer distância."},
  near:  {icon:"🧲", label:"Mais perto dela",
          desc:"Prioriza o monstro mais perto dela, em qualquer distância."},
  strong:{icon:"💪", label:"Mais forte",
          desc:"Prioriza o monstro com mais vida atual, em qualquer distância."},
  boss:  {icon:"👑", label:"Caçador de chefes",
          desc:"Prioriza chefões e mini-chefes; sem chefe em campo, ataca o primeiro da fila."},
  group: {icon:"💥", label:"Grupo maior",
          desc:"Mira onde há mais monstros agrupados, em qualquer distância (ideal para dano em área/cadeia)."},
  weak:  {icon:"🩸", label:"Finalizador",
          desc:"Prioriza o monstro com menos vida, para finalizar, em qualquer distância."},
  short: {icon:"👻", label:"Curto alcance",
          desc:"Só ataca monstros dentro do círculo ao redor dela (toque para ver o alcance real), mas bate muito mais forte."}
};
function targetingOf(card){return TARGETING[card&&card.target]||TARGETING.first;}
function targetingText(card){
  var t=targetingOf(card);
  return t.icon+" "+t.label+(card&&card.shortRange?" ("+card.shortRange+")":" · alcance livre");
}

/* ===== CATEGORIAS E SUPORTE =====
   Cada carta/herói tem uma categoria para montar o deck pensando em
   combinações. Cartas de SUPORTE têm aura real na batalha: enquanto
   estão em campo, buffam as outras unidades (dano do tipo, velocidade
   de todos, mana...). O buff cresce com o nível de fusão (1 a 7). */
var CATEGORIES = {
  dano:    {icon:"⚔️", label:"Dano",     desc:"Dano direto para derreter as hordas."},
  suporte: {icon:"✨", label:"Suporte",  desc:"Buffa o time enquanto está em campo."},
  controle:{icon:"🌀", label:"Controle", desc:"Desacelera, atordoa, congela e empurra."},
  tanque:  {icon:"🛡️", label:"Tanque",   desc:"Pesado, dano em área e presença no tabuleiro."}
};
function categoryOf(card){return CATEGORIES[card&&card.cat]||CATEGORIES.dano;}
function categoryText(card){
  var c=categoryOf(card); return c.icon+" "+c.label;
}
/* Texto claro do buff de suporte: quanto e para quem. */
function supportText(card){
  if(!card||!card.support)return "";
  return card.support.map(function(b){
    var stageNote=" (cresce com o nível de fusão, até ×3,1 no nível 7)";
    if(b.kind==="mana")
      return "✨ Economia: gera mana a cada 5s em campo (sobe com a fusão e com o tempo de partida).";
    var what=b.kind==="rate"?"velocidade de ataque":"dano";
    var who=b.types?b.types.map(function(t){return TYPES[t].icon+" "+TYPES[t].label;}).join("/")
      :"todas as cartas";
    return "✨ Suporte: +"+Math.round(b.value*100)+"% de "+what+" para "+who+
      " em campo"+stageNote+".";
  }).join(" ");
}

/* Coleção: os 5 primeiros são os iniciais liberados; os demais vêm de
   baús/loja. IMPORTANTE: o índice de cada espécie é chave do save —
   carta nova entra SEMPRE no fim da lista (foi assim com o Articuno,
   índice 32), para não deslocar índices e quebrar saves/decks. */
var SPECIES = [
  {arena:1, refKind:"fireMage", type:"fire",     rarity:"comum", cat:"dano", target:"first",  dex:[4,5,6],       names:["Charmander","Charmeleon","Charizard"], dmg:210, rate:1.15, crit:0.05, bonusDmg:84, heroCd:5, ability:"Chama Viva",       desc:"Queima os inimigos ao longo do tempo."},
  {arena:1, refKind:"coldMage", type:"water",    rarity:"comum", cat:"controle", target:"first",  dex:[7,8,9],       names:["Squirtle","Wartortle","Blastoise"],    dmg:150, rate:1.05, crit:0.04, bonusDmg:45, heroCd:4, ability:"Jato d'Água",      desc:"Desacelera quem atinge. Controle tem retorno decrescente; chefes resistem ainda mais."},
  {arena:1, refKind:"ivy", type:"plant",    rarity:"comum", cat:"controle", target:"strong", dex:[1,2,3],       names:["Bulbasaur","Ivysaur","Venusaur"],      dmg:145, rate:1.0, crit:0.04, bonusDmg:44, heroCd:4,  ability:"Sementes da Hera", desc:"Joga sementes no monstro com mais vida: elas causam dano ao longo do tempo, envenenam e podem prender com cipós. Controle tem retorno decrescente; chefes resistem ainda mais."},
  {arena:1, refKind:"lightningMage", type:"electric", rarity:"comum", cat:"suporte", support:[{kind:"rate",types:["electric"],value:0.12}], target:"group",  dex:[172,25,26],   names:["Pichu","Pikachu","Raichu"],            dmg:135, rate:1.55, crit:0.06, bonusDmg:41, heroCd:6, ability:"Choque em Cadeia", desc:"O raio salta para alvos vizinhos."},
  {arena:1, refKind:"thrower", type:"rock",     rarity:"comum", cat:"tanque", target:"random", dex:[74,75,76],    names:["Geodude","Graveler","Golem"],          dmg:330, rate:0.62, crit:0.05, bonusDmg:132, heroCd:4,  ability:"Arremesso de Pedra", desc:"Arremessa pedras em um monstro aleatório, com dano em área ao redor dele."},
  {arena:2, refKind:"coldElemental", type:"ice",      rarity:"raro",  cat:"controle", target:"boss",   dex:[220,221,473], names:["Swinub","Piloswine","Mamoswine"],      dmg:235, rate:0.95, crit:0.05, bonusDmg:71, heroCd:5, ability:"Elemental do Frio", desc:"Ataques em área de gelo: desacelera, pode congelar e causa dano extra contra monstros sob controle. Chefes resistem mais."},
  {arena:3, refKind:"rogue", type:"fighting", rarity:"raro",  cat:"dano", target:"short", shortRange:165, dex:[66,67,68], names:["Machop","Machoke","Machamp"], dmg:275, rate:0.95, crit:0.25, bonusDmg:110, heroCd:5, ability:"Golpe Furtivo", desc:"Cada golpe soma um bônus aleatório de dano crítico. Curto alcance: só acerta monstros próximos, mas bate muito forte."},
  /* Zubat ÉPICO estilo Vampiro (índice 7 preservado; quem já tinha
     mantém a carta e o deck). Libera na Arena 4 para quem ainda não
     tem. Suporte de mordida: morde aliado e empodera. */
  {arena:4, refKind:"vampire", type:"poison",   rarity:"epico", cat:"suporte", target:"first", vampire:true, dex:[41,42,169],   names:["Zubat","Golbat","Crobat"],             dmg:133, rate:1/1.4, crit:0.05, bonusDmg:40, heroCd:6.5,  ability:"Mordida Vampírica",   desc:"Suporte épico: ataca o primeiro da fila a cada 1,4s e, no intervalo de ativação, morde uma unidade aliada da mesma classe de fusão ou menor. A mordida gera mana (sobe com o tempo de partida), empodera o Zubat (+30% de dano por 10s) e a unidade mordida (+15% de dano por 10s); monstros mortos pelo Zubat empoderado geram +5% de mana. Os talentos mudam a mordida: Saturação, Ira, enxame de morcegos, infecção, veneno, laço de sangue e o Lorde."},
  {arena:4, refKind:"chemist", type:"steel",    rarity:"raro",  cat:"suporte", support:[{kind:"dmg",types:["steel","electric"],value:0.12}], target:"strong", dex:[81,82,462],   names:["Magnemite","Magneton","Magnezone"],    dmg:181, rate:1.25, crit:0.05, bonusDmg:54, heroCd:6,  ability:"Campo Magnético",  desc:"Enfraquece a defesa: o alvo recebe cada vez mais dano. Controle tem retorno decrescente; chefes resistem ainda mais."},
  {arena:3, refKind:"crystalmancer", type:"ghost",    rarity:"epico", cat:"dano", target:"short", shortRange:255, dex:[92,93,94], names:["Gastly","Haunter","Gengar"], dmg:300, rate:1.05, crit:0.08, bonusDmg:120, heroCd:5, ability:"Cristal Amaldiçoado", desc:"Cada acerto no mesmo alvo aumenta o dano de todos os Gengar contra ele; trocar de alvo reinicia o acúmulo. A maldição também drena vida e espalha para os vizinhos. Alcance médio-curto."},
  {arena:2, refKind:"portalKeeper", type:"psychic",  rarity:"epico", cat:"suporte", target:"first", swap:true, dex:[63,64,65], names:["Abra","Kadabra","Alakazam"], dmg:113, rate:1.7241, crit:0.05, bonusDmg:34, heroCd:6, ability:"Teletransporte Purificador", desc:"Suporte de reposicionamento, de dano baixo: ataca o primeiro da fila a cada 0,58s (no nível máximo de coleção chega a ~302 de dano). É a única carta que troca de lugar: arraste Abra/Kadabra/Alakazam para cima de outra carta com o mesmo nível de fusão e a mesma forma ao redor (círculo com círculo, folha com folha, até heptágono com heptágono) e as duas trocam de posição, sem custo de mana e com recarga de 11s, purificando a carta trocada de efeitos negativos temporários (as bolinhas azul/vermelha do Aegislash só saem fundindo). Depois da troca ele dorme por 2,5s: protegido de efeitos negativos, mas sem atacar, trocar ou fundir. Se arrastar para cima de outro Abra/Kadabra/Alakazam igual, funde normalmente (resultado aleatório do deck)."},
  {arena:5, refKind:"windArcher", type:"dragon",   rarity:"epico", cat:"dano", target:"group",  dex:[147,148,149], names:["Dratini","Dragonair","Dragonite"],     dmg:330, rate:0.95, crit:0.15, bonusDmg:132, heroCd:5, ability:"Furacão do Dragão", desc:"Dano em área e crítico. A cada poucos segundos entra em modo furacão e ataca muito mais rápido por um tempo."},
  /* ===== Cartas de Kanto liberadas por arena (PvP) =====
     Só os 151 de Kanto nesta fase. Linhas de 1–2 estágios repetem a
     arte no estágio de fusão seguinte (nome "Alfa/Supremo"). */
  {arena:1, refKind:"archer", type:"flying",   rarity:"comum", cat:"controle", target:"first",  dex:[16,17,18],    names:["Pidgey","Pidgeotto","Pidgeot"],        dmg:140, rate:1.45, crit:0.05, bonusDmg:42, heroCd:5, ability:"Tiro Veloz", desc:"Velocidade de ataque altíssima; cada acerto tem 35% de chance de empurrar o inimigo para trás (45% com maestria). Contra mini-chefe a chance cai para ~19% e contra chefão ~12%, e o recuo é bem menor."},
  {arena:1, refKind:"banner", type:"bug",      rarity:"comum", cat:"suporte", target:"weak",   dex:[10,11,12],    names:["Caterpie","Metapod","Butterfree"],     dmg:125, rate:1.35, crit:0.04, bonusDmg:38, heroCd:6, ability:"Estandarte do Sono", desc:"Aumenta a velocidade de ataque das unidades vizinhas e pode fazer o inimigo dormir por um instante. Controle tem retorno decrescente; chefes resistem ainda mais."},
  {arena:2, refKind:"magicCauldron", type:"plant",    rarity:"comum", cat:"suporte", support:[{kind:"mana",value:2}], target:"first",  dex:[43,44,45],    names:["Oddish","Gloom","Vileplume"],          dmg:165, rate:1.1, crit:0.04, bonusDmg:50, heroCd:5,  ability:"Caldeirão de Pétalas",desc:"Suporte: produz mana periodicamente enquanto está em campo. Envenena e pode prender com cipós. Controle tem retorno decrescente; chefes resistem ainda mais."},
  {arena:2, refKind:"poisoner", type:"bug",      rarity:"comum", cat:"dano", target:"near",   dex:[13,14,15],    names:["Weedle","Kakuna","Beedrill"],          dmg:150, rate:1.65, crit:0.07, bonusDmg:60, heroCd:5, ability:"Ferrão Venenoso",  desc:"Veneno que acumula a cada picada. Controle tem retorno decrescente; chefes resistem ainda mais."},
  {arena:3, refKind:"hunter", type:"poison",   rarity:"comum", cat:"dano", target:"strong", dex:[32,33,34],    names:["Nidoran♂","Nidorino","Nidoking"],      dmg:205, rate:1.15, crit:0.06, bonusDmg:82, heroCd:5, ability:"Caçada Venenosa", desc:"O primeiro golpe em cada monstro causa dano extra que cresce com a fusão; depois envenena e pode roubar mana."},
  {arena:3, refKind:"portalMage", type:"water",    rarity:"raro",  cat:"controle", target:"first",  dex:[60,61,62],    names:["Poliwag","Poliwhirl","Poliwrath"],     dmg:215, rate:1.05, crit:0.04, bonusDmg:65, heroCd:5,  ability:"Portal Hipnótico", desc:"Desacelera quem atinge e tem chance de teleportar o monstro de volta ao início do caminho. Chefe/mini-chefe só pode ser teleportado 1 vez e com chance bem menor."},
  {arena:4, refKind:"earthElemental", type:"plant",    rarity:"raro",  cat:"controle", target:"near",   dex:[69,70,71],    names:["Bellsprout","Weepinbell","Victreebel"],dmg:230, rate:1.0, crit:0.05, bonusDmg:69, heroCd:5, ability:"Veneno da Terra", desc:"Projéteis de veneno: quanto mais acertos, mais forte o veneno fica; também pode prender com cipós."},
  {arena:4, refKind:"alchemist", type:"water",    rarity:"raro",  cat:"suporte", support:[{kind:"dmg",types:["water"],value:0.12}], target:"weak",   dex:[72,73,73],    names:["Tentacool","Tentacruel","Tentacruel Alfa"],dmg:186, rate:1.25, crit:0.05, bonusDmg:56, heroCd:6, ability:"Poça Ácida", desc:"Periodicamente deixa uma poça ácida no caminho que causa dano aos monstros que passam; os tentáculos desaceleram."},
  {arena:5, refKind:"pyrotechnic", type:"fire",     rarity:"raro",  cat:"suporte", support:[{kind:"dmg",types:["fire"],value:0.12}], target:"random", dex:[77,78,78],    names:["Ponyta","Rapidash","Rapidash Alfa"],   dmg:217, rate:1.15, crit:0.06, bonusDmg:87, heroCd:5,  ability:"Pirotecnia", desc:"Em classe de fusão ímpar ataca mais devagar, em alvo aleatório e com dano em área; em classe par ataca rápido no primeiro da fila. Queima ao longo do tempo."},
  {arena:5, refKind:"catapult", type:"ground",   rarity:"raro",  cat:"tanque", target:"group",  dex:[111,112,112], names:["Rhyhorn","Rhydon","Rhydon Alfa"],       dmg:360, rate:0.68, crit:0.05, bonusDmg:144, heroCd:4, ability:"Catapulta de Pedra", desc:"Lança projéteis enormes que atordoam os monstros em área. Chefes resistem ao atordoamento."},
  {arena:4, refKind:"bladeDancer", type:"bug",      rarity:"epico", cat:"dano", target:"short", shortRange:170, dex:[123,123,123], names:["Scyther","Scyther Alfa","Scyther Supremo"], dmg:230, rate:1.45, crit:0.18, bonusDmg:92, heroCd:5, ability:"Dança das Lâminas", desc:"Sem outro Scyther por perto, entra em modo aprimorado com velocidade de ataque maior. Cortes críticos em curto alcance."},
  {arena:6, refKind:"robot", type:"normal",   rarity:"raro",  cat:"suporte", support:[{kind:"dmg",value:0.07}], target:"weak",   dex:[133,134,135], names:["Eevee","Vaporeon","Jolteon"],          dmg:190, rate:1.3, crit:0.15, bonusDmg:57, heroCd:7,  ability:"Adaptação Mecânica", desc:"Ganha habilidades novas conforme participa de fusões: dano, velocidade, crítico e área. Críticos frequentes."},
  {arena:6, refKind:"banshee", type:"ice",      rarity:"epico", cat:"controle", target:"boss",   dex:[131,131,131], names:["Lapras","Lapras Alfa","Lapras Supremo"],dmg:278, rate:0.95, crit:0.05, bonusDmg:83, heroCd:6,  ability:"Canto da Banshee", desc:"Periodicamente canta e atinge todos os monstros próximos com gelo: desacelera muito e pode congelar. Chefes resistem mais."},
  {arena:7, refKind:"gargoyle", type:"normal",   rarity:"epico", cat:"tanque", target:"short", shortRange:180, dex:[143,143,143], names:["Snorlax","Snorlax Alfa","Snorlax Supremo"], dmg:470, rate:0.58, crit:0.06, bonusDmg:188, heroCd:4, ability:"Sono da Gárgula", desc:"Ataca nas classes de fusão ímpares e dorme nas pares; acordado, o impacto em área é brutal. Curto alcance."},
  {arena:8, refKind:"executioner", type:"flying",   rarity:"epico", cat:"dano", target:"strong", dex:[142,142,142], names:["Aerodactyl","Aerodactyl Alfa","Aerodactyl Supremo"],dmg:285, rate:1.15, crit:0.1, bonusDmg:114, heroCd:5, ability:"Execução Antiga", desc:"Finaliza monstros com pouca vida e tem chance de empurrar os demais para trás. Chefes/mini-chefes nunca são executados de uma vez."},
  {arena:9, refKind:"ridingHood", type:"water",    rarity:"epico", cat:"tanque", target:"group",  dex:[129,130,130], names:["Magikarp","Gyarados","Gyarados Alfa"], dmg:280, rate:0.95, crit:0.06, bonusDmg:112, heroCd:5,  ability:"Fúria Absorvente", desc:"Absorve cargas ao participar de fusões e fica mais forte a cada carga; ao evoluir, o Gyarados libera a fúria em área e lentidão."},
  /* ===== LENDÁRIOS: raridade acima de épico, liberando aos poucos =====
     A partir da Arena 2 já pode vir lendário: Articuno (2),
     Xerneas (3), Zapdos (4), Mew Arlequim (5), Moltres (6), Celebi (7),
     Mewtwo e Giratina (9) e Charizard Lendário (10, só fontes
     difíceis). Épicos liberam aos poucos a partir da Arena 2. */
  {arena:4, refKind:"tesla", type:"electric", rarity:"lendario", cat:"dano", target:"first", zapdos:true, dex:[145,145,145], names:["Zapdos","Zapdos Alfa","Zapdos Supremo"],dmg:311, rate:1/0.6, crit:0.06, bonusDmg:109, heroCd:4,  ability:"Cadeia de Cargas",desc:"Ataca o primeiro da fila e 4 alvos adicionais com metade do dano. Fusões e subidas de fusão ao redor dele dão 1 carga a cada Zapdos próximo; cada carga aumenta o ataque. Com cargas iguais ao nível de fusão, fica carregado: dano total nos alvos adicionais e +25% de dano."},
  {arena:6, refKind:"cultist", type:"fire",     rarity:"lendario", cat:"dano", target:"first", fury:true, dex:[146,146,146], names:["Moltres","Moltres Alfa","Moltres Supremo"],dmg:304, rate:1.25, crit:0.05, bonusDmg:122, heroCd:5, ability:"Sacrifício Ígneo + Fúria Ígnea", desc:"Queima os inimigos ao longo do tempo e ataca o primeiro da fila, com +1 alvo adicional para cada outro Moltres ao lado. Não sobe de nível de mana na partida: em vez disso, os quatro cantos do tabuleiro ficam marcados para o Sacrifício Ígneo. Cercado pelos quatro lados, MUDA DE FORMA (ritual de chamas erguidas) e entra em Fúria com +350% de dano, área e crítico para os vizinhos; cercado com 20 almas, vira a forma demoníaca de chamas roxas."},
  {arena:9, refKind:"monk",type:"psychic",  rarity:"lendario", cat:"dano", target:"first", alignment:true, monk:true, dex:[150,150,150], names:["Mewtwo","Mewtwo Alfa","Mewtwo Supremo"],dmg:626, rate:1/0.7, crit:0.07, bonusDmg:219, heroCd:5.5,  ability:"Incremento de Mana + Harmonia", desc:"Lendário de dano que ataca o primeiro da fila a cada 0,7s. 3 ou mais Mewtwo consecutivos na horizontal aumentam o dano de cada um em 200%; coluna vertical de 3 aumenta a velocidade de ataque em 100%. A Harmonia só ativa no cruzamento da linha cheia (5 Mewtwo) com a coluna cheia (3 Mewtwo): esse Mewtwo recebe os dois bônus, +150% de dano adicional e ataques em área (25% nos vizinhos). Não tem nível de mana: tocar na foto dele ativa o Incremento de Mana, sem custo, aumentando o dano dos Mewtwo por 9s (recarga de 16s depois)."},
  /* Índice 31 preservado só para migração do save: a carta antiga
     foi removida do elenco/coleção/decks/baús/sorteios e o progresso
     dela migra para o Mew Arlequim (índice 36) ao carregar. */
  {arena:99,type:"psychic", rarity:"lendario", cat:"suporte", target:"near",
   removed:true, dex:[151,151,151], names:["Mew","Mew Alfa","Mew Supremo"],
   dmg:0, rate:1, crit:0, bonusDmg:0, heroCd:0, ability:"Transformar",
   desc:""},
  /* Articuno jogável (também é o chefão da Fase 6). Anexado no fim
     para não deslocar os índices do save. */
  {arena:2, refKind:"stasis", type:"ice",      rarity:"lendario", cat:"controle", target:"first", blizzard:true, dex:[144,144,144], names:["Articuno","Articuno Alfa","Articuno Supremo"],dmg:54, rate:0.833333, crit:0.05, bonusDmg:16, heroCd:4.5, ability:"Esferas do Tempo Congelado", desc:"Ataca o primeiro da fila a cada 1,2s e, a cada 7s, conjura esferas de tempo congelado em TODOS os monstros do caminho: aplica Congelamento acumulável, que causa dano a cada 0,4s, destrói a armadura, desacelera e pode parar o monstro no lugar. Chefes resistem."},
  /* Charizard LENDÁRIO: carta separada da linha comum do Charmander
     (índice 0, que continua comum e evoluindo em batalha). Entra no
     fim do elenco (índice 33) para não deslocar o save. Obtenção
     difícil: Arena 10, Baú Mestre com chance baixíssima e Passe
     nível 30 — não aparece em loja nem em recompensa comum. */
  {arena:10, refKind:"phoenix",type:"fire",     rarity:"lendario", cat:"dano", target:"group", masterOnly:true,
   phoenix:true, abilityKind:"fire",
   dex:[6,6,6], names:["Charizard Lendário","Charizard Lendário Alfa","Charizard Lendário Supremo"],
   dmg:500, rate:1.0, crit:0.08, bonusDmg:175, heroCd:5, ability:"Lança-chamas da Fênix",
   desc:"Carta lendária separada do Charmander comum. Mira onde há mais monstros agrupados e solta um cone de fogo que queima ao longo do tempo. Ao ser consumido numa fusão, volta como Ovo do mesmo nível de fusão; fundir dois Ovos invoca um Charizard de nível maior e gera Partículas de Chama. Subir o nível de mana dele invoca 2 Ovos em casas livres."},
  /* Celebi LENDÁRIO (suporte Planta/Psíquico): entra no fim do
     elenco (índice 34) para não deslocar o save. Habilidade
     Bênção do Tempo: arrastar o Celebi sobre outra carta aliada
     do MESMO nível de fusão faz ela subir +1 e consome o Celebi.
     Libera na
     Arena 7, entre Moltres (6) e Mewtwo (9). */
  {arena:7, refKind:"dryad", type:"plant", rarity:"lendario", cat:"suporte",
   support:[{kind:"dmg",value:0.06}], target:"near", bless:true,
   dex:[251,251,251], names:["Celebi","Celebi Alfa","Celebi Supremo"],
   dmg:160, rate:1, crit:0.05, bonusDmg:48, heroCd:7, ability:"Bênção do Tempo",
   desc:"Suporte da floresta de dano baixo: envenena, pode prender com cipós e a aura dele dá +6% de dano para todo o time em campo. Bênção do Tempo: arraste o Celebi para cima de outra carta aliada COM O MESMO nível de fusão dele e ela mantém o tipo e sobe +1 nível de fusão — o Celebi é consumido e libera a casa dele. A carta ajudada ataca 20% mais devagar por 4s. Nível acima ou abaixo não funciona, nem carta já na coroa (nível 7)."},
  /* Mime Jr. ÉPICO (índice 35): suporte especial de fusão. */
  {arena:5, refKind:"mime", type:"psychic", rarity:"epico", cat:"suporte", target:"first", mimic:true,
   dex:[439,439,439], names:["Mime Jr.","Mime Jr. Alfa","Mime Jr. Supremo"],
   dmg:81, rate:1, crit:0.05, bonusDmg:24, heroCd:6, ability:"Mímica",
   desc:"Suporte especial de dano baixo: ataca o primeiro da fila a cada 1s. Mímica: pode fundir com qualquer unidade do mesmo nível de fusão como se fosse cópia dela — arraste o Mime Jr. sobre outra carta, ou outra carta sobre ele. O resultado e os efeitos de fusão da outra unidade funcionam como de costume. Não funde com nível diferente nem na coroa. Diferente do Mew Arlequim, o Mime Jr. é consumido na fusão e não vira cópia em campo."},
  /* Mew LENDÁRIO Arlequim (índice 36): Transformar/cópia. Arena 5. */
  {arena:5, refKind:"harlequin", type:"psychic", rarity:"lendario", cat:"suporte", target:"first", harlequin:true,
   dex:[151,151,151], names:["Mew","Mew Alfa","Mew Supremo"],
   dmg:61, rate:1, crit:0.05, bonusDmg:18, heroCd:5, ability:"Transformar do Arlequim",
   desc:"Suporte especial de dano baixo: ataca o primeiro da fila a cada 1s. Arraste o Mew sobre outra unidade do mesmo nível de fusão e ele usa Transformar: vira cópia dela na casa dele, causando dano reduzido e com um 🃏 pequeno no canto; habilidades que não causam dano não são alteradas. A cópia dura até a unidade ser fundida com outra ou movida pela troca do Abra. Cada cópia rende 1 carta de baralho para o objetivo do período."},
  /* Magnemite Engenheiro ÉPICO (índice 37, carta separada do
     Magnemite raro de suporte): dano elétrico com Vínculo entre
     Magnemites adjacentes. Libera na Arena 3. */
  {arena:3, refKind:"engineer", type:"electric", rarity:"epico", cat:"dano", target:"first", engineer:true,
   chibiKey:"81-engineer",
   dex:[81,82,462], names:["Magnemite","Magneton","Magnezone"],
   dmg:145, rate:1/0.56, crit:0.05, bonusDmg:44, heroCd:6.5, ability:"Vínculo Magnético",
   desc:"Carta épica de dano elétrico: ataca o primeiro da fila a cada 0,56s (−0,02s por nível de coleção, até 0,40s). Em batalha evolui com a fusão: Magnemite (fusão 1–2), Magneton (3–5) e Magnezone (6–7), sempre de capacete de engenheiro. Magnemites em casas vizinhas (cima, baixo, esquerda ou direita) ficam vinculados: cada um vinculado a mais aumenta o dano de todos do vínculo em 8,5% (+0,5% por nível de coleção), com teto de conexões. Diagonal não vincula. É uma carta separada do Magnemite raro de suporte."},
  /* Xerneas LENDÁRIO (índice 38): Invocador de suporte da Arena 3
     (preenche a arena que faltava entre Articuno 2 e Zapdos 4).
     Tipo Fada, mas talentos usam núcleo de Planta. Sem nível de
     mana: tocar na foto ativa a Substituição. */
  {arena:3, refKind:"summoner", type:"fairy", rarity:"lendario", cat:"suporte", target:"first",
   summoner:true, coreElement:"plant",
   dex:[716,716,716], names:["Xerneas","Xerneas Alfa","Xerneas Supremo"],
   dmg:89, rate:1/1.5, crit:0.05, bonusDmg:27, heroCd:5,
   ability:"Invocação + Substituição",
   desc:"Lendário de suporte da Arena 3: ataca o primeiro da fila a cada 1,5s, com dano baixo. Ao fazer uma fusão envolvendo o Xerneas (ele consumido ou surgindo como resultado), invoca uma unidade aleatória do deck em casa vazia aleatória, normalmente na fusão 1 e com pequena chance de classe maior. Não tem nível de mana: tocar na foto dele ativa a Substituição, que transforma uma carta aleatória do tabuleiro em outra aleatória do deck, na mesma classe de fusão; com o talento Invocação Aprimorada, ela transforma somente um Xerneas aleatório da classe de fusão mais alta."},
  /* Giratina LENDÁRIO (índice 39): dano Fantasma da Arena 9,
     junto do Mewtwo. Anexado no fim para não deslocar o save. */
  {arena:9, refKind:"demonHunter",type:"ghost", rarity:"lendario", cat:"dano", target:"first",
   giratina:true, abilityKind:"giratina",
   dex:[487,487,487], names:["Giratina","Giratina Alfa","Giratina Supremo"],
   dmg:340, rate:1/0.45, crit:0.06, bonusDmg:119, heroCd:5.5,
   ability:"Projéteis do Mundo Distorcido",
   desc:"Lendário de dano da Arena 9: ataca o primeiro da fila a cada 0,45s com projéteis que ricocheteiam. O número pequeno na foto dele no dock mostra o total combinado das classes de fusão dos Giratina em campo; quanto maior o total, maior o dano. Com total 20 ganha +60% extra e com total 35 vira Giratina forma Origem, com +100% extra."}  ,
  /* Debuffs (índices 40–45): lendários Xatu/Mismagius/Aegislash e
     épicos Spiritomb/Froslass/Ariados, anexados no fim do save. */
  {arena:6, refKind:"shaman", type:"psychic", rarity:"lendario", cat:"controle", target:"first",
   debuffKind:"shaman", dex:[178,178,178], names:["Xatu","Xatu Alfa","Xatu Supremo"],
   dmg:150, rate:1, crit:0.05, bonusDmg:45, heroCd:6, ability:"Ritual do Xamã",
   desc:"Lendário de controle da Arena 6: ao fundir, no PvP atordoa uma carta do adversário e, após um atraso, reduz o nível de fusão dela. Na campanha, sobe o nível de fusão de uma carta aleatória do seu campo. No cooperativo, sobe o nível de fusão de uma carta aleatória do parceiro. Respeita o teto de fusão 7: se todas já estiverem no máximo, nada acontece."},
  {arena:8, refKind:"witch", type:"ghost", rarity:"lendario", cat:"controle", target:"first",
   debuffKind:"witch", dex:[429,429,429], names:["Mismagius","Mismagius Alfa","Mismagius Supremo"],
   dmg:145, rate:1, crit:0.05, bonusDmg:44, heroCd:6, ability:"Maldição da Bruxa",
   desc:"Lendária de controle da Arena 8: ao fundir, amaldiçoa uma carta do oponente no PvP, deixando-a fraca por um tempo; no cooperativo e na campanha, encanta um aliado e enfraquece os monstros. Talentos: Piada Cruel/Dádiva do Corvo, Polimorfia/Magia Instável e Círculo Mágico/Círculo de Maldições."},
  {arena:8, refKind:"enchantedSword", type:"steel", rarity:"lendario", cat:"suporte", target:"first",
   debuffKind:"aegislash", dex:[681,681,681], names:["Aegislash","Aegislash Alfa","Aegislash Supremo"],
   dmg:190, rate:0.9, crit:0.06, bonusDmg:57, heroCd:5, ability:"Espadas Encantadas",
   desc:"Lendário de suporte da Arena 8: cada Aegislash nasce azul OU vermelho e não troca de cor. Somente ao fundir uma espada, ele joga 3 orbes da própria cor: a azul cai numa carta aleatória do seu campo e dá buff de dano permanente até ela fundir; no PvP, a vermelha cai numa carta aleatória do adversário e enfraquece dano/velocidade de forma permanente até ela fundir. Fundir remove o efeito, mesmo se o resultado for a mesma carta em nível superior; o Celebi subir o nível mantém. A carta atingida fica com uma bolinha azul ou vermelha em cima. Na campanha, a vermelha enfraquece um monstro inimigo até ele morrer. No cooperativo, a vermelha não debuffa o parceiro nem aliado: dá o mesmo buff da azul numa carta aleatória do seu campo."},
  {arena:5, refKind:"hex", type:"ghost", rarity:"epico", cat:"suporte", target:"first",
   debuffKind:"hex", dex:[442,442,442], names:["Spiritomb","Spiritomb Alfa","Spiritomb Supremo"],
   dmg:205, rate:0.85, crit:0.05, bonusDmg:62, heroCd:6, ability:"Hex da Pedra Angular",
   desc:"Épico de suporte da Arena 5: as unidades vizinhas ganham chance de abate instantâneo contra monstros comuns; contra mini-chefes e chefes, o Hex vira dano percentual limitado."},
  {arena:4, refKind:"frost", type:"ice", rarity:"epico", cat:"controle", target:"first",
   debuffKind:"frost", dex:[478,478,478], names:["Froslass","Froslass Alfa","Froslass Supremo"],
   dmg:185, rate:0.95, crit:0.05, bonusDmg:56, heroCd:6, ability:"Nevasca da Froslass",
   desc:"Épica de controle da Arena 4: periodicamente conjura uma nevasca que desacelera todos os monstros do caminho. Chefes resistem à lentidão."},
  {arena:3, refKind:"trapper", type:"bug", rarity:"epico", cat:"controle", target:"first",
   debuffKind:"trapper", dex:[168,168,168], names:["Ariados","Ariados Alfa","Ariados Supremo"],
   dmg:175, rate:1.05, crit:0.05, bonusDmg:53, heroCd:6, ability:"Teias do Ariados",
   desc:"Épico de controle da Arena 3: periodicamente joga teias em pontos aleatórios do caminho; monstro que passa fica lento e recebe mais dano. Chefes resistem."},
  /* Genesect LENDÁRIO (índice 46, 2.38): dano Aço da Arena 9,
     sem nível de mana — chaves e peças (ver genesectText). */
  {arena:9, refKind:"genesectRobot", type:"steel", rarity:"lendario", cat:"dano", target:"first",
   genesect:true, eventOnly:true, abilityKind:"steel",
   dex:[649,649,649], names:["Genesect","Genesect Alfa","Genesect Supremo"],
   dmg:828, rate:1/0.6, crit:0.06, bonusDmg:290, heroCd:4,
   ability:"Chaves e Peças",
   desc:"Carta de EVENTO (só ganha em evento): lendário robótico de dano, a carta mais forte da atualidade quando investida em peças. Arena 9: 828 de dano no Nv. 7 (3.286 no Nv. 15) a cada 0,6s, no primeiro da fila. Não tem nível de mana: fundir concede chaves e tocar na foto dele concede 1 chave. Toque num Genesect em campo para gastar 1 chave e instalar 1 peça nele: cada peça aumenta o dano dele em 8,5%, até 50 peças. Com 14 peças ele muda para a forma Reforçada e com 20 peças para a forma Suprema."}
];
/* Troca de lugar: só a linha do Abra (épica, psíquica) tem.
   Exige o MESMO nível de fusão/forma ao redor da unidade. */
var SWAP_MANA_COST=0, SWAP_COOLDOWN=11, SWAP_SLEEP=2.5;
function isSwapSpecies(idx){return !!(SPECIES[idx]&&SPECIES[idx].swap);}
function swapAbilityText(){
  return "🔮 Teletransporte Purificador: ataca o primeiro da fila. Arraste esta carta para cima de outra com o mesmo nível de fusão e a mesma forma ao redor (círculo com círculo, folha com folha, até heptágono com heptágono) e as duas trocam de lugar sem custo de mana, com recarga de "+SWAP_COOLDOWN+"s nesta unidade, purificando a carta trocada de efeitos negativos temporários (as bolinhas azul/vermelha do Aegislash só saem fundindo). Depois da troca, Abra/Kadabra/Alakazam dorme por 2,5s: protegido de efeitos negativos, mas sem atacar, trocar ou fundir. Arrastar para cima de outro Abra/Kadabra/Alakazam igual funde normalmente, com resultado aleatório do deck. É a única forma de reposicionar uma carta já em campo.";
}
/* ===== SINCRONIA MENTAL (alinhamento de UMA lendária) =====
   Só o Mewtwo ganha bônus por alinhar — nenhuma outra carta ganha
   nada por ficar em linha. Regra exata:
   - 3/4/5 Mewtwo consecutivos na HORIZONTAL: cada um ganha
     +35%/+55%/+85% de dano;
   - coluna VERTICAL inteira (3 Mewtwo): cada um ganha +35% de
     velocidade de ataque;
   - Mewtwo no CRUZAMENTO da linha cheia (5) com a coluna cheia
     (3) entra em HARMONIA: recebe os dois bônus, +50% de dano adicional e os
     ataques explodem em área (vizinhos do alvo recebem 55% do dano
     numa área de raio 96).
   Vale qualquer nível de fusão; quebrou a linha, o bônus some. */
var ALIGNMENT_H_DMG={3:2.00,4:2.00,5:2.00};
var ALIGNMENT_V_RATE=1.00;
var HARMONY_EXTRA_DMG=1.50;
var HARMONY_SPLASH={radius:96,factor:0.25};
function isAlignmentSpecies(idx){return !!(SPECIES[idx]&&SPECIES[idx].alignment);}
var SPECIES_IDX_CACHE={};
function speciesIdxByFlag(flag){
  if(flag in SPECIES_IDX_CACHE)return SPECIES_IDX_CACHE[flag];
  var found=-1;
  for(var i=0;i<SPECIES.length;i++)if(SPECIES[i][flag]){found=i;break;}
  return SPECIES_IDX_CACHE[flag]=found;
}
function alignmentSpeciesIdx(){return speciesIdxByFlag("alignment");}
function alignmentText(){
  return "🧠 <b>Harmonia (só do Mewtwo):</b> nenhuma outra carta ganha bônus por alinhar. "+
    "<b>3/4/5 Mewtwo consecutivos na horizontal</b> ganham <b>+200% de dano</b> cada um; "+
    "a <b>coluna vertical inteira (3 Mewtwo)</b> ganha <b>+100% de velocidade de ataque</b> cada um. "+
    "A <b>✦ Harmonia</b> só ativa no <b>cruzamento da linha cheia (5 Mewtwo) com a coluna cheia (3 Mewtwo)</b> — com 3–4 na linha e a coluna cheia valem só os bônus horizontal/vertical, sem Harmonia. O Mewtwo desse cruzamento "+
    "recebe os dois bônus, <b>+150% de dano adicional</b> e os ataques dele causam <b>dano em área</b> "+
    "(vizinhos do alvo recebem 25% do dano). <b>Incremento de Mana:</b> o Mewtwo não tem nível de mana; "+
    "toque na foto dele no dock para ativar, sem custo, <b>+40% de dano dos Mewtwo por 9s</b> "+
    "(+5% por nível de coleção, até +80%), com <b>recarga de 16s</b> depois do bônus. "+
    "Vale qualquer nível de fusão; quebrou a linha, o bônus some. "+
    "Carta em campo não se move livremente: a linha se monta invocando e fundindo — só Abra/Kadabra/Alakazam "+
    "troca de lugar com outra carta do mesmo nível de fusão/forma (sem custo de mana, recarga de 11s), "+
    "arrastando ele para cima dela.";
}
/* ===== FÚRIA ÍGNEA (habilidade de UMA lendária: Moltres) =====
   Cada Moltres ganha +1 alvo adicional para cada outro Moltres em
   casa adjacente em cruz (cima/baixo/esquerda/direita, sem
   diagonais) — alvos distintos, seguindo a prioridade de mira.
   Cercado pelos QUATRO lados, o Moltres do meio entra em Fúria:
   +350% de dano, ataques explodem em área (raio 88, vizinhos do
   alvo recebem 45% do dano) e os Moltres adjacentes ganham +15
   pontos percentuais de chance de crítico (dano dobrado). Saiu um
   vizinho, a Fúria apaga na hora. Exige 5 Moltres em cruz. */
var FURY_DMG_BONUS=3.50; /* +350% de dano na forma cercada */
var FURY_SPLASH={radius:88,factor:0.45};
var FURY_CRIT_BONUS=0.15;
function isFurySpecies(idx){return !!(SPECIES[idx]&&SPECIES[idx].fury);}
function furySpeciesIdx(){return speciesIdxByFlag("fury");}
var MOLTRES_CORNERS=[[0,0],[4,0],[0,2],[4,2]];
var MOLTRES_SACRIFICE_CD=24;
var MOLTRES_SACRIFICE_BUFF=0.20;
var MOLTRES_SACRIFICE_BUFF_DUR=10;
var MOLTRES_SOUL_DMG=0.025;
var MOLTRES_SOULS_TO_SUPERIOR=20;
var MOLTRES_SOULS_CAP=40;
var MOLTRES_SUPERIOR_BONUS=0.30;
function isMoltresCorner(c,r){
  return MOLTRES_CORNERS.some(function(cell){return cell[0]===c&&cell[1]===r;});
}
function furyText(){
  return "🔥 <b>Sacrifício Ígneo + Fúria Ígnea (só do Moltres):</b> o Moltres <b>não tem nível de mana na partida</b> — "+
    "ele não aparece para subir com mana e não recebe esse bônus; as outras cartas do deck continuam até o nível 5. "+
    "Com Moltres no deck, os <b>quatro cantos do tabuleiro</b> ficam marcados com chamas. "+
    "<b>Tocar na foto do Moltres embaixo</b> (recarga de <b>24s</b>, mostrada sobre a foto) ativa o <b>🔥 Sacrifício Ígneo</b> e absorve todos os Moltres nesses cantos — sem Moltres nos cantos, ele entra em recarga e nada acontece: "+
    "devolve <b>100% do custo atual de Invocar por Moltres sacrificado (até 200 por Moltres)</b>, os Moltres restantes ganham "+
    "<b>+20% de dano por 10s</b> e cada <b>2 sacrificados</b> invocam um <b>Guardião Ígneo</b> — no PvP ele nasce "+
    "no campo do oponente; nos outros modos, luta ao seu lado por 12s. Sem Moltres nos cantos, o toque avisa e a recarga não é consumida. "+
    "Fundir ou sacrificar Moltres gera <b>almas</b> (o número pequeno na foto dele no dock mostra quantas você tem): cada alma dá <b>+2,5% de dano</b> para todos os Moltres da partida "+
    "(até 40 almas). Com <b>20 almas</b>, a forma cercada vira a <b>forma superior demoníaca</b> — chamas roxas/escuras, chifres e asas maiores — com "+
    "<b>+30% de dano e +30% de velocidade</b> além da Fúria. "+
    "Cada Moltres ataca o <b>primeiro da fila</b> e ganha <b>+1 alvo adicional</b> para cada outro Moltres ao lado "+
    "(cima, baixo, esquerda ou direita; diagonal não conta). Cercado pelos <b>quatro lados</b>, ele <b>MUDA DE FORMA</b> — "+
    "crista de chamas erguida, olhos acesos e asas de ritual abertas — e entra em <b>🔥 Fúria</b>: <b>+350% de dano</b>, "+
    "ataques <b>explodem em área</b> (vizinhos do alvo recebem 45% do dano) e os <b>Moltres ao lado ganham +15% de chance de crítico</b>. "+
    "Se um vizinho sair, fundir ou for sacrificado, a Fúria apaga e ele volta à forma normal na hora. "+
    "A forma de talento continua reconhecível pelo anel e pelo selo na base, mesmo transformado.";
}
/* ===== BÊNÇÃO DO TEMPO (habilidade de UMA lendária: Celebi) =====
   Fusão especial: ARRASTAR o Celebi para cima de outra carta
   aliada em campo faz ESSA carta subir +1 nível de fusão na hora
   (forma atualiza até a coroa), mesmo com níveis diferentes, e o
   Celebi é CONSUMIDO, liberando a casa dele. Devolve mana,
   como a fusão normal. Celebi sobre Celebi: o alvo sobe +1 e o
   arrastado é consumido. Carta arrastada SOBRE o Celebi segue a
   fusão normal (só com outro Celebi igual, resultado aleatório
   do deck). Alvo na
   coroa (nível 7) é inválido e nada é consumido. Talentos podem
   dar chance de +2 níveis, mana extra e de o Celebi não ser
   consumido. A aura de suporte (+6% de dano do time) vale enquanto
   ele está em campo; o silêncio do Snorlax apaga a aura, mas NÃO
   bloqueia a fusão da Bênção. */
function isBlessSpecies(idx){return !!(SPECIES[idx]&&SPECIES[idx].bless);}
function blessSpeciesIdx(){return speciesIdxByFlag("bless");}
function blessText(){
  return "⏰ <b>Bênção do Tempo (só do Celebi):</b> o <b>Celebi</b> (carta lendária de suporte, Arena 7) "+
    "sobe o nível das outras cartas <b>fundindo com elas</b>: <b>arraste o Celebi para cima de outra "+
    "carta aliada em campo</b> e solte — ela <b>sobe +1 nível de fusão na hora</b> "+
    "(círculo → triângulo → quadrado → pentágono → hexágono → estrela → <b>coroa</b>), "+
    "<b>somente se os dois estiverem no mesmo nível de fusão</b> (acima ou abaixo recusa, sem consumir), e o <b>Celebi é consumido</b> "+
    "na fusão, liberando a casa dele. Devolve <b>mana como a fusão normal</b>. "+
    "Os alvos que podem receber o Celebi acendem em <b>verde</b> ao arrastar, com <b>“+1 NÍVEL”</b>. "+
    "<b>Carta já na coroa (nível 7) não pode subir</b>: arrastar o Celebi para cima dela cancela "+
    "e nada é consumido. <b>Celebi sobre Celebi</b> funciona igual: o Celebi alvo sobe +1 e o "+
    "arrastado é consumido. Já <b>arrastar outra carta para cima do Celebi</b> segue a "+
    "<b>fusão normal</b> (só com outro Celebi igual, gerando uma carta aleatória do deck no nível seguinte) — "+
    "o efeito especial é ao usar <b>o Celebi</b> para fundir. Enquanto está em campo, a aura dele "+
    "dá <b>+6% de dano para todo o time</b> (cresce com a fusão); o silêncio do chefe Snorlax "+
    "apaga a aura, mas <b>não bloqueia</b> a fusão da Bênção. A carta ajudada fica <b>20% mais lenta para atacar por 4s</b>. "+
    "Com talento, Celebi tem <b>25% de chance</b> de surgir com uma <b>🧚 fada da floresta</b>: fundir um Celebi com fada invoca outro Celebi ou acumula dano do time, conforme o talento; no Nv. 15 a fada pode vir <b>dourada (25%)</b>, subir o aliado <b>+2 níveis</b> e aplicar os efeitos de fada.";
}

/* ===== MÍMICA (Mime Jr.) E TRANSFORMAR (Mew Arlequim) =====
   Mime Jr. funde com qualquer carta do mesmo nível como cópia e
   é consumido; Mew no deck NÃO bloqueia a Mímica.
   Mew arrastado sobre unidade do mesmo nível usa Transformar e
   vira cópia dela em campo (dano reduzido, 🃏 pequeno); com o
   talento de nível 15, também pode copiar nível inferior e
   assume o nível da copiada. */
function isMimicSpecies(idx){return !!(SPECIES[idx]&&SPECIES[idx].mimic);}
function isHarlequinSpecies(idx){return !!(SPECIES[idx]&&SPECIES[idx].harlequin);}
function mimicSpeciesIdx(){return speciesIdxByFlag("mimic");}
function harlequinSpeciesIdx(){return speciesIdxByFlag("harlequin");}
function mimeJrStats(level){
  level=Math.max(1,Math.min(15,level||1));
  var dmg=81+15*(level-1);
  return {dmg:dmg,bonusDmg:dmg*0.30,interval:1,rate:1,heroCd:6+0.5*(level-1)};
}
function mrMimeStats(level){
  level=Math.max(1,Math.min(15,level||7));
  var dmg=61+13*(level-1);
  return {dmg:dmg,bonusDmg:dmg*0.30,interval:1,rate:1,
    heroCd:5+0.5*Math.max(0,level-7),
    copyReduction:Math.max(0.05,0.27-0.04*Math.max(0,level-7))};
}
function canMimicMerge(a,b,deck){
  /* 2.52: o deck NÃO entra na decisão — Mime Jr. e Mew podem
     estar juntos no mesmo deck e a Mímica continua valendo,
     inclusive Mime Jr. + Mew do mesmo nível de fusão. */
  if(!a||!b||a===b||a.stage!==b.stage||a.stage>=FUSION_MAX-1)return false;
  /* Congelada nas pedras de gelo do chefe: não funde (1.86). */
  if(a.iceFrozen||b.iceFrozen)return false;
  if(a.species===b.species)return true;
  if(!isMimicSpecies(a.species)&&!isMimicSpecies(b.species))return false;
  return true;
}
function mimicText(){
  return "🎭 <b>Mímica (só do Mime Jr.):</b> carta <b>épica de suporte especial</b> da Arena 5, de dano baixo: "+
    "<b>81 de dano (+15 por nível de coleção)</b>, ataca o <b>primeiro da fila a cada 1s</b> e reduz a recarga do herói em "+
    "<b>6% (+0,5% por nível)</b>. Ele pode <b>fundir com qualquer unidade do mesmo nível de fusão</b> como se fosse cópia dela: "+
    "arraste o <b>Mime Jr. sobre outra carta</b>, ou <b>outra carta sobre o Mime Jr.</b> O resultado é uma carta aleatória do deck "+
    "no nível seguinte e os <b>efeitos de fusão da outra unidade funcionam como de costume</b> (Sinal de Gelo, almas do Moltres etc.). "+
    "Mime Jr. com Mime Jr. funde normalmente. <b>Não funde com nível diferente nem na coroa.</b> "+
    "O <b>Mew Arlequim pode estar no mesmo deck</b> e não bloqueia a Mímica: <b>Mime Jr. sobre o Mew ou Mew sobre o Mime Jr.</b>, no mesmo nível, <b>funde pela Mímica</b> (o Transformar não intercepta esse par). A diferença é simples: o Mime Jr. <b>é consumido na fusão</b>; nas outras cartas, o Mew <b>fica em campo como cópia</b> com Transformar.";
}
function harlequinText(){
  return "🃏 <b>Transformar do Arlequim (só do Mew):</b> carta <b>lendária de suporte especial</b> da Arena 5, de dano baixo: "+
    "<b>61 de dano (+13 por nível de coleção)</b>, ataca o <b>primeiro da fila a cada 1s</b> e reduz a recarga do herói em "+
    "<b>5% (+0,5% por nível acima do 7)</b>. <b>Arraste o Mew sobre outra unidade do mesmo nível de fusão</b> e ele "+
    "<b>se transforma em cópia dela</b> na casa dele, com <b>dano reduzido</b> (27% a menos no nível 7, melhorando 4 pontos por nível, até 5% a menos). "+
    "<b>Habilidades que não causam dano não são alteradas.</b> A cópia permanece até a unidade ser <b>fundida com outra</b> ou "+
    "<b>movida pela troca do Abra</b>. Cada cópia rende <b>1 carta de baralho</b>: juntando <b>3 cartas</b> até o fim do período de 1 minuto, "+
    "o time ganha <b>+20% de dano</b> e <b>+10% de ganho de mana</b> no período seguinte. "+
    "Com o talento de nível 15 <b>Mew Arlequim Supremo</b>, ele também copia unidade de <b>nível inferior</b> e assume o nível dela. "+
    "<b>Dois Mew do mesmo nível de fusão fundem normalmente</b>, como qualquer carta (Transformar é só em outra carta). "+
    "O Mew é uma carta separada do Mime Jr. épico e os dois podem ir no mesmo deck: Mime Jr. + Mew do mesmo nível fundem pela Mímica; nas outras unidades, o Mew permanece em campo copiando.";
}

/* ===== VÍNCULO MAGNÉTICO (Magnemite Engenheiro épico) =====
   Componente ortogonal de Magnemites: bônus por Magnemite a mais
   no vínculo, teto base de 12 conexões contadas; Otimização
   (talento) atinge o máximo já com 10 vinculados; Falange com
   13+ aumenta o bônus de conexões em 30% e o dano crítico em 5%. */
function isEngineerSpecies(idx){return !!(SPECIES[idx]&&SPECIES[idx].engineer);}
function engineerSpeciesIdx(){return speciesIdxByFlag("engineer");}
function magnemiteStats(level){
  level=Math.max(1,Math.min(15,level||1));
  var dmg=145+11*(level-1);
  var interval=Math.max(0.40,0.56-0.02*(level-1));
  return {dmg:dmg,bonusDmg:dmg*0.30,interval:interval,rate:1/interval,
    linkPct:0.085+0.005*(level-1),heroCd:6.5+0.5*(level-1)};
}
function engineerText(){
  return "🧲 <b>Vínculo Magnético (só do Magnemite épico):</b> carta <b>épica de dano elétrico</b> da Arena 3: "+
    "<b>145 de dano (+11 por nível de coleção)</b>, ataca o <b>primeiro da fila a cada 0,56s</b> "+
    "(−0,02s por nível, até 0,40s). Em batalha ele <b>evolui com a fusão</b>: Magnemite (1–2), Magneton (3–5) e Magnezone (6–7), e reduz a recarga do herói em <b>6,5% (+0,5% por nível)</b>. "+
    "Magnemites em <b>casas vizinhas</b> (cima, baixo, esquerda ou direita; diagonal não conta) ficam "+
    "<b>vinculados</b> — a faísca entre eles mostra o vínculo — e <b>cada Magnemite vinculado a mais</b> "+
    "aumenta o dano de <b>todos do vínculo em 8,5% (+0,5% por nível)</b>, com teto de conexões contadas. "+
    "Fundir, trocar de lugar ou perder um vizinho desfaz o vínculo na hora. "+
    "É uma carta separada do Magnemite raro de suporte. Com talentos, ele lança <b>peças</b> ao surgir "+
    "e a cada 30s, e na forma final de talento vira <b>Magnezone</b> supremo: cada fusão também gera uma peça, que pode "+
    "subir o nível de fusão de um Magnemite.";
}
function alignmentShortText(){
  return "🧘 Harmonia: só Mewtwo alinhado ganha bônus — horizontal +200% de dano, "+
    "vertical +100% de velocidade; Harmonia só no cruzamento de 5 na linha + 3 na coluna (+150% de dano e área de 25%). "+
    "Incremento de Mana na foto: +40% de dano por 9s (+5%/nível), sem custo.";
}

/* ===== TEMPESTADE DE NEVE (habilidade de UMA lendária: Articuno) =====
   Controle/penalidade de dano baixo: ataca o primeiro alvo e, a
   cada 7s, cada Articuno em campo conjura a nevasca em TODOS os
   monstros do tabuleiro do dono. Congelamento acumula (dano a cada
   0,4s; cada acúmulo adicional = +100% desse dano) e destrói a
   armadura (o monstro passa a receber mais dano). A lentidão da
   nevasca cresce com o nível de fusão e acumula entre aplicações,
   com teto de 50% — chefes/mini-chefes resistem a parte dela.
   Escala de coleção própria, na faixa dos atributos exibidos:
   nível 7 = 160 de dano, nível 8 = 192 (+38 para o 9), desaceleração
   e recarga do herói de 4,5% no nível 8 (+0,5% por nível) e dano de
   geladura 12 no nível 8 (+3 por nível). */
var ARTICUNO_ACTIVATION=7;
var FROST_TICK=0.4;
var FROST_DURATION=6;
var FROST_SLOW_DURATION=4;
var FROST_MAX_STACKS=12;
var FROST_ARMOR_PER_STACK=0.04;
function isBlizzardSpecies(idx){return !!(SPECIES[idx]&&SPECIES[idx].blizzard);}
function blizzardSpeciesIdx(){return speciesIdxByFlag("blizzard");}
function articunoStats(level){
  level=Math.max(1,Math.min(15,level||7));
  var dmg=160*Math.pow(1.2,level-7);
  return {dmg:dmg,bonusDmg:dmg*0.30,interval:1.2,rate:1/1.2,
    activation:ARTICUNO_ACTIVATION,
    slowPct:0.5+0.5*level,
    frostDmg:Math.max(2,3*level-12),
    heroCd:0.5+0.5*level};
}

/* ===== CADEIA DE CARGAS (Zapdos lendário) =====
   Escala própria ancorada no nível de coleção 7 (nasce nele):
   311 de dano, intervalo de 0,6s, 351 de dano por carga e
   recarga do herói de 4%. O crescimento por nível foi adaptado
   à economia lendária daqui (+32 de dano, +42 por carga e
   +0,5% de recarga) para o Zapdos sem carga não passar o
   Moltres em DPS de alvo único nem no Nv. 15. O dano por carga
   entra no ataque sem o multiplicador exponencial da fusão:
   assim ele é enorme na fusão 1 e continua relevante, sem
   explodir, na coroa — onde o prêmio principal é ficar
   carregado (+25% e cadeia com dano total). */
var ZAPDOS_CHAIN_TARGETS=4;
var ZAPDOS_CHARGED_DMG_BONUS=0.25;
var ZAPDOS_PROFESSOR_DURATION=45;
var ZAPDOS_PROFESSOR_BONUS_CAP=1.20;
var ZAPDOS_ALTA_TENSAO_CAP=0.60;
var ZAPDOS_CADEIA_BONUS_CAP=0.60;
var ZAPDOS_MEGAWATT_EXTRA_CHANCE=0.35;
function isZapdosSpecies(idx){return !!(SPECIES[idx]&&SPECIES[idx].zapdos);}
function zapdosSpeciesIdx(){return speciesIdxByFlag("zapdos");}
function zapdosStats(level){
  level=Math.max(1,Math.min(15,level||7));
  var dmg=311+32*(level-7);
  return {dmg:dmg,bonusDmg:dmg*0.35,interval:0.6,rate:1/0.6,
    chargeDmg:351+42*(level-7),maxCharges:1,
    heroCd:Math.max(0,4+0.5*(level-7))};
}
function zapdosText(){
  return "⚡ <b>Cadeia de Cargas (só do Zapdos):</b> lendário de "+
    "<b>dano</b> da Arena 4. No nível de coleção 7 tem <b>311 de dano</b> "+
    "(+32 por nível), ataca o <b>primeiro da fila a cada 0,6s</b> e o raio "+
    "acerta <b>4 alvos adicionais</b> com <b>metade do dano</b> em cada um. "+
    "Quando uma unidade <b>funde ou sobe de nível de fusão ao redor</b> "+
    "dele (até 2 casas de distância), o Zapdos recebe <b>1 carga</b>; cada carga "+
    "aumenta o ataque em <b>351 de dano por carga</b> no Nv. 7 (+42 por nível). "+
    "O máximo é <b>1 carga na fusão 1</b> e sobe junto com a fusão, até <b>7 na coroa</b>. "+
    "Se as cargas forem <b>iguais ao nível de fusão</b>, ele fica <b>⚡ CARREGADO</b>: "+
    "os 4 alvos adicionais recebem <b>dano total</b> e o Zapdos ganha <b>+25% de dano</b>. "+
    "Ao <b>perder 1 nível de fusão</b>, ele também perde <b>1 carga</b>. "+
    "A recarga do herói cai <b>4% (+0,5% por nível)</b>. "+
    "O contador <b>⚡ cargas/máximo</b> aparece na casa dele em campo.";
}
/* ===== XERNEAS LENDÁRIO (Invocador) =====
   Escala ancorada no nível de coleção 7 (nasce nele): 89 de dano
   (+22 por nível), ataque a cada 1,5s, Substituição com recarga
   de 34s (−1s por nível, até 26s no Nv. 15) e recarga do herói
   de 5% (+0,5% por nível). DPS de suporte lendário bem abaixo
   das lendárias de dano — a força dele é invocar unidades. */
function isSummonerSpecies(idx){return !!(SPECIES[idx]&&SPECIES[idx].summoner);}
function summonerSpeciesIdx(){return speciesIdxByFlag("summoner");}
function xerneasStats(level){
  level=Math.max(1,Math.min(15,level||7));
  var up=Math.max(0,level-7);
  var dmg=89+22*up;
  return {dmg:dmg,bonusDmg:27+7*up,interval:1.5,rate:1/1.5,
    heroCd:5+0.5*up,substitutionCd:Math.max(26,34-up)};
}
function xerneasText(){
  return "🦌 <b>Invocação + Substituição (só do Xerneas):</b> lendário de "+
    "<b>suporte</b> da Arena 3, alvo <b>primeiro da fila</b>, ataque a cada "+
    "<b>1,5s</b> com <b>89 de dano no Nv. 7 (+22 por nível)</b> — dano baixo, "+
    "a força dele é invocar. <b>Invocação:</b> ao fazer <b>uma fusão envolvendo "+
    "o Xerneas</b> — ele sendo <b>consumido</b> na fusão <b>ou surgindo como "+
    "resultado</b> dela (uma vez por fusão, sem duplicar quando os dois "+
    "acontecem) — ele <b>invoca uma unidade aleatória do seu deck</b> numa "+
    "<b>casa vazia aleatória</b> do campo, com classe de fusão "+
    "<b>de 1 até a do Xerneas envolvido</b> (quase sempre fusão 1). Se não houver casa "+
    "vazia, nada é invocado. A Bênção do Celebi sobre o Xerneas também conta "+
    "como fusão dele. <b>Substituição:</b> o Xerneas <b>não tem nível de mana</b>; "+
    "<b>tocar na foto dele embaixo</b> transforma <b>qualquer carta aleatória "+
    "do tabuleiro</b> em <b>outra aleatória do deck</b>, na <b>mesma classe de "+
    "fusão</b> (recarga de <b>34s, −1s por nível de coleção, até 26s</b>). Com o talento "+
    "<b>Invocação Aprimorada</b>, ela transforma <b>somente um Xerneas "+
    "aleatório da classe de fusão mais alta</b> — sem Xerneas em campo, o "+
    "toque avisa e a recarga não é consumida. A recarga do "+
    "herói cai <b>5% (+0,5% por nível)</b> e os talentos dele usam "+
    "<b>núcleo de Planta 🌿</b>.";
}
/* ===== GIRATINA LENDÁRIO (Projéteis do Mundo Distorcido) =====
   Escala ancorada no nível de coleção 7: 340 de dano (+36 por
   nível) a cada 0,45s (2.00: dobrado de 170, estava abaixo das
   épicas em DPS de alvo único). A referência tinha projéteis
   seguintes a 100% por classe; aqui, para não multiplicar duas
   vezes com o multiplicador exponencial da fusão, são
   1/2/2/3/3/4/4 projéteis nas classes 1–7, o primeiro a 100%
   e os seguintes a 50%, cada um ricocheteando em até 4
   inimigos a 60% do dano do projétil.
   Bônus por total: +3% por ponto, +60% com total 20 e +100%
   extra com total 35 (forma Origem). */
function isGiratinaSpecies(idx){return !!(SPECIES[idx]&&SPECIES[idx].giratina);}
function giratinaSpeciesIdx(){return speciesIdxByFlag("giratina");}
function giratinaStats(level){
  level=Math.max(1,Math.min(15,level||7));
  var up=Math.max(0,level-7);
  return {dmg:340+36*up,bonusDmg:119+13*up,interval:0.45,rate:1/0.45,
    heroCd:5.5+0.5*up,perTotal:0.03,bonus20:0.60,bonus35:1.00,
    ricochets:4,ricochetFactor:0.40};
}
function giratinaText(){
  return "👻 <b>Projéteis do Mundo Distorcido (só do Giratina):</b> "+
    "lendário de <b>dano</b> da Arena 9, alvo <b>primeiro da fila</b>, "+
    "ataque a cada <b>0,45s</b> com <b>340 de dano no Nv. 7 "+
    "(+36 por nível)</b>. A quantidade de projéteis cresce com a "+
    "classe de fusão: <b>1 projétil por nível de fusão</b> "+
    "(1 na fusão 1 até 7 na coroa); o primeiro causa <b>100% do "+
    "dano</b> e os seguintes <b>25%</b> cada. Cada projétil "+
    "<b>ricocheteia em até 4 inimigos</b> próximos, causando "+
    "<b>40% do dano daquele projétil</b> em cada ricochete. Some "+
    "as classes de fusão de todos os Giratina de verdade em "+
    "campo: cada ponto do total dá <b>+3% de dano</b> "+
    "para os Giratina; com <b>total 20</b>, mais <b>+60% extra</b>; "+
    "com <b>total 35</b>, eles viram <b>Giratina forma Origem</b> e "+
    "ganham <b>+100% extra</b>. Cópia do Mew não conta para o "+
    "total. A recarga do herói cai <b>5,5% (+0,5% por nível)</b> e "+
    "os talentos usam <b>núcleo de Fantasma 👻</b>.";
}
/* ===== CHARIZARD LENDÁRIO FÊNIX =====
   Escala ancorada no nível de coleção 7: 500 de dano (+45 por
   nível) a cada 1s, cone em área, queimadura, Ovo e Partículas.
   Continua masterOnly/Arena 10 e no mesmo índice do save. */
function isPhoenixSpecies(idx){return !!(SPECIES[idx]&&SPECIES[idx].phoenix);}
function phoenixSpeciesIdx(){return speciesIdxByFlag("phoenix");}
function phoenixStats(level){
  level=Math.max(1,Math.min(15,level||7));
  var up=Math.max(0,level-7);
  return {dmg:500+45*up,bonusDmg:175+16*up,interval:1,rate:1,
    heroCd:5+0.5*up,coneRadius:105,coneFactor:0.55};
}
function phoenixText(){
  return "🔥 <b>Lança-chamas da Fênix (só do Charizard Lendário):</b> "+
    "lendário de <b>dano</b> da Arena 10, alvo <b>grupo</b>, ataque "+
    "a cada <b>1s</b> com <b>500 de dano no Nv. 7 (+45 por nível)</b>. "+
    "O cone de fogo acerta os vizinhos do alvo com <b>55% do dano</b> "+
    "e aplica <b>queimadura contínua</b>. Ao ser <b>consumido numa "+
    "fusão</b>, um Charizard de verdade volta como <b>Ovo</b> do mesmo "+
    "nível de fusão na casa que liberou (um Ovo por fusão); o Ovo não "+
    "ataca. <b>Fundir dois Ovos</b> invoca um Charizard de nível maior "+
    "e gera <b>Partículas de Chama</b>: cada partícula aumenta o dano "+
    "dos Charizard e, com <b>10/25/40 partículas</b>, a queimadura, a "+
    "velocidade e o cone/crítico ficam mais fortes. <b>Subir o nível "+
    "de mana</b> dele invoca <b>2 Ovos</b> de fusão 1 em casas livres, "+
    "se houver. Cópia do Mew não gera Ovo nem partículas. A "+
    "recarga do herói cai <b>5% (+0,5% por nível)</b> e os talentos "+
    "usam <b>núcleo de Fogo 🔥</b>.";
}
/* Dano/recarga exibidos e usados na batalha: Articuno tem escala
   própria; as outras cartas seguem dano base × nível de coleção. */
function speciesCollectionDamage(idx,level){
  if(isGenesectSpecies(idx))return genesectStats(level).dmg;
  if(isGiratinaSpecies(idx))return giratinaStats(level).dmg;
  if(isPhoenixSpecies(idx))return phoenixStats(level).dmg;
  if(isSummonerSpecies(idx))return xerneasStats(level).dmg;
  if(isMonkSpecies(idx))return mewtwoStats(level).dmg;
  if(isVampireSpecies(idx))return zubatStats(level).dmg;
  if(isEngineerSpecies(idx))return magnemiteStats(level).dmg;
  if(isMimicSpecies(idx))return mimeJrStats(level).dmg;
  if(isHarlequinSpecies(idx))return mrMimeStats(level).dmg;
  if(isBlizzardSpecies(idx))return articunoStats(level).dmg;
  if(isZapdosSpecies(idx))return zapdosStats(level).dmg;
  return SPECIES[idx].dmg*(typeof levelMul==="function"?levelMul(level):1);
}
function speciesCollectionBonusDamage(idx,level){
  if(isGenesectSpecies(idx))return genesectStats(level).bonusDmg;
  if(isGiratinaSpecies(idx))return giratinaStats(level).bonusDmg;
  if(isPhoenixSpecies(idx))return phoenixStats(level).bonusDmg;
  if(isSummonerSpecies(idx))return xerneasStats(level).bonusDmg;
  if(isMonkSpecies(idx))return mewtwoStats(level).bonusDmg;
  if(isVampireSpecies(idx))return zubatStats(level).bonusDmg;
  if(isEngineerSpecies(idx))return magnemiteStats(level).bonusDmg;
  if(isMimicSpecies(idx))return mimeJrStats(level).bonusDmg;
  if(isHarlequinSpecies(idx))return mrMimeStats(level).bonusDmg;
  if(isBlizzardSpecies(idx))return articunoStats(level).bonusDmg;
  if(isZapdosSpecies(idx))return zapdosStats(level).bonusDmg;
  return (SPECIES[idx].bonusDmg||0)*(typeof levelMul==="function"?levelMul(level):1);
}
function speciesHeroCd(idx,level){
  if(isGenesectSpecies(idx))return genesectStats(level).heroCd;
  if(isGiratinaSpecies(idx))return giratinaStats(level).heroCd;
  if(isPhoenixSpecies(idx))return phoenixStats(level).heroCd;
  if(isSummonerSpecies(idx))return xerneasStats(level).heroCd;
  if(isMonkSpecies(idx))return mewtwoStats(level).heroCd;
  if(isVampireSpecies(idx))return zubatStats(level).heroCd;
  if(isEngineerSpecies(idx))return magnemiteStats(level).heroCd;
  if(isMimicSpecies(idx))return mimeJrStats(level).heroCd;
  if(isHarlequinSpecies(idx))return mrMimeStats(level).heroCd;
  if(isBlizzardSpecies(idx))return articunoStats(level).heroCd;
  if(isZapdosSpecies(idx))return zapdosStats(level).heroCd;
  return (SPECIES[idx]&&SPECIES[idx].heroCd)||0;
}
function speciesRate(idx,level){
  if(isGenesectSpecies(idx))return genesectStats(level).rate;
  if(isGiratinaSpecies(idx))return giratinaStats(level).rate;
  if(isPhoenixSpecies(idx))return phoenixStats(level).rate;
  if(isSummonerSpecies(idx))return xerneasStats(level).rate;
  if(isMonkSpecies(idx))return mewtwoStats(level).rate;
  if(isVampireSpecies(idx))return zubatStats(level).rate;
  if(isEngineerSpecies(idx))return magnemiteStats(level).rate;
  if(isMimicSpecies(idx))return mimeJrStats(level).rate;
  if(isHarlequinSpecies(idx))return mrMimeStats(level).rate;
  if(isBlizzardSpecies(idx))return articunoStats(level).rate;
  if(isZapdosSpecies(idx))return zapdosStats(level).rate;
  return SPECIES[idx].rate;
}
/* ===== GENESECT LENDÁRIO (chaves e peças, 2.38; fiel ao
   Robô na 2.42, pedido de Jefferson) =====
   Sem nível de mana. Fundir envolvendo Genesect concede 1 chave;
   o botão na foto concede 1 chave (recarga 20s). Tocar num
   Genesect em campo gasta 1 chave e instala 1 peça (de 1 em 1,
   como a referência): +8,5% de dano por peça, escalando até
   50 peças. Atributos da referência: 828 de dano no Nv. 7 e
   3.286 no Nv. 15 a cada 0,6s, primeiro da fila (crescimento
   geométrico entre os dois pontos públicos). Formas por peças
   (marcos públicos de talento/laser adaptados como limiares
   visuais, pois os limiares visuais exatos não são públicos):
   14 peças = Reforçada, 20 peças = Suprema. */
function isGenesectSpecies(idx){return !!(SPECIES[idx]&&SPECIES[idx].genesect);}
function genesectSpeciesIdx(){return speciesIdxByFlag("genesect");}
function genesectStats(level){
  level=Math.max(1,Math.min(15,level||7));
  var dmg=Math.round(828*Math.pow(3286/828,(level-7)/8));
  return {dmg:dmg,bonusDmg:Math.round(dmg*0.35),
    interval:0.6,rate:1/0.6,
    heroCd:4+0.5*Math.max(0,level-7),keyCd:20,partsPerKey:1};
}
function genesectPartsDmgMul(parts){
  parts=Math.max(0,parts||0);
  return 1+Math.min(parts,50)*0.085;
}
/* Forma visual pelas peças instaladas naquele Genesect. */
function genesectForm(parts){
  parts=Math.max(0,parts||0);
  if(parts>=20)return {id:"supreme",name:"Genesect Supremo",
    chibiKey:"649-supreme",min:20};
  if(parts>=14)return {id:"reinforced",name:"Genesect Reforçado",
    chibiKey:"649-reinforced",min:14};
  return {id:"base",name:"Genesect",chibiKey:"649",min:0};
}
function genesectText(){
  return "🔩 <b>Chaves e Peças (só do Genesect):</b> lendário robótico de <b>dano</b> da Arena 9, "+
    "alvo <b>primeiro da fila</b>, <b>828 de dano no Nv. 7 (3.286 no Nv. 15) a cada 0,6s</b> — <b>carta de evento</b>: só é ganha em evento (trilha/loja de fichas), nunca em baú, loja comum, passe ou sorteio. "+
    "Ele <b>não tem nível de mana</b> na partida. <b>Fundir</b> envolvendo um Genesect concede <b>1 chave</b> "+
    "(o número pequeno na foto dele no dock) e <b>tocar na foto</b> concede <b>1 chave</b> (recarga de 20s). "+
    "<b>Toque num Genesect em campo</b> para gastar 1 chave e instalar <b>1 peça</b> nele (de 1 em 1): cada peça dá "+
    "<b>+8,5% de dano, escalando até 50 peças</b>. Ele <b>muda de forma</b> ao atualizar: "+
    "com <b>14 peças</b> vira o <b>Genesect Reforçado</b> e com <b>20 peças</b> o <b>Genesect Supremo</b>. "+
    "As peças ficam naquele Genesect; se ele fundir, o resultado começa sem peças.";
}
/* ===== MEWTWO LENDÁRIO (Monge): Harmonia + Incremento =====
   Referência 626 de dano adotada integralmente na 2.00 (antes
   430, DPS de alvo único abaixo do Moltres e perto das épicas):
   Nv. 7 = 626 de dano a cada 0,7s (DPS ≈ 894; Moltres ≈ 654),
   +47 de dano por nível (Nv. 15 = 1.002, DPS ≈ 1.431; Moltres
   ≈ 1.018). Formação já valia nos números da referência:
   horizontal +200% de dano, vertical +100% de velocidade,
   Harmonia (só 5 na linha + 3 na coluna, desde a 2.04) +150%
   e área de 25%. Incremento 40% +5%/nível (até 80%),
   9s de duração e 16s de recarga; recarga do herói
   5,5% +0,5%/nível. */
function isMonkSpecies(idx){return !!(SPECIES[idx]&&SPECIES[idx].monk);}
function monkSpeciesIdx(){return speciesIdxByFlag("monk");}
function mewtwoStats(level){
  level=Math.max(1,Math.min(15,level||7));
  var up=level-7;
  return {dmg:626+47*up,bonusDmg:219+16*up,interval:0.7,rate:1/0.7,
    heroCd:Math.max(0,5.5+0.5*up),
    incrementPct:0.40+0.05*up,incrementDuration:9,incrementCd:16,
    horizontalDmgPct:2.00,verticalRatePct:1.00,
    intersectionDmgPct:1.50,areaPct:0.25};
}
function mewtwoText(){
  return "🧘 <b>Incremento de Mana + Harmonia (Mewtwo):</b> lendário de "+
    "<b>dano</b> da Arena 9, alvo <b>primeiro da fila</b>, ataque a cada "+
    "<b>0,7s</b> com <b>626 de dano no Nv. 7 (+47 por nível)</b>. <b>3+ Mewtwo na horizontal</b>: +200% de dano cada um. "+
    "<b>Coluna vertical de 3</b>: +100% de velocidade de ataque cada um. "+
    "A <b>Harmonia só ativa no cruzamento de 5 Mewtwo na linha com 3 na coluna</b>: os dois bônus, <b>+150% de dano "+
    "adicional</b> e <b>dano em área de 25%</b> nos vizinhos do alvo. "+
    "Sem nível de mana: toque na foto dele para ativar o <b>Incremento "+
    "de Mana</b> sem custo — <b>+40% de dano dos Mewtwo por 9s</b> "+
    "(+5% por nível de coleção, até +80% no Nv. 15), recarga de "+
    "<b>16s</b> depois do bônus."+
    "Só com o Incremento ativo ele assume a forma dourada de meditação; só na Harmonia (5 na linha + 3 na coluna), a forma com a cruz de luz rosa-violeta; com os dois juntos, a mesma forma da cruz fica amarela/dourada. Ao expirar o Incremento, volta à cruz normal se ainda estiver no cruzamento.";
}
/* ===== ZUBAT ÉPICO (Vampiro) =====
   Dano 133 +20/nível, ataque a cada 1,4s, mordida a cada
   7,3s −0,1s/nível, recarga do herói 6,5% +0,5%/nível. */
function isVampireSpecies(idx){return !!(SPECIES[idx]&&SPECIES[idx].vampire);}
function vampireSpeciesIdx(){return speciesIdxByFlag("vampire");}
function zubatStats(level){
  level=Math.max(1,Math.min(15,level||1));
  return {dmg:133+20*(level-1), bonusDmg:40+6*(level-1),
    rate:1/1.4, attackInterval:1.4,
    biteInterval:Math.max(5.9,7.3-0.1*(level-1)),
    heroCd:6.5+0.5*(level-1), manaOnBite:2, killManaPct:0.05};
}
function zubatText(){
  return "🦇 <b>Mordida Vampírica (Zubat épico):</b> suporte da Arena 4, "+
    "alvo <b>primeiro da fila</b>, ataque a cada <b>1,4s</b>. No "+
    "<b>intervalo de ativação</b> (7,3s −0,1s por nível de coleção) ele "+
    "<b>morde uma unidade aliada</b> da mesma classe de fusão ou menor: "+
    "gera <b>2 de mana</b>, fica <b>empoderado</b> (+30% de dano por 10s) "+
    "e a unidade mordida ganha +15% de dano por 10s. Monstros mortos "+
    "pelo Zubat empoderado geram <b>+5% de mana</b>. Os talentos "+
    "transformam a mordida (Saturação/Ira, enxame, infecção, veneno, "+
    "laço de sangue e o <b>Lorde</b> no Nv. 15).";
}
function articunoText(){
  return "❄️ <b>Tempestade de Neve (só do Articuno):</b> lendário de "+
    "<b>controle</b> da Arena 2, de dano baixo. Ataca o <b>primeiro da fila</b> "+
    "a cada <b>1,2s</b> e o acerto desacelera o alvo. A cada <b>7s</b>, cada "+
    "Articuno em campo conjura uma <b>Tempestade de Neve em todos os monstros</b> "+
    "do seu caminho, aplicando <b>Congelamento</b>. Aplicações de vários "+
    "Articuno <b>acumulam</b>: o Congelamento causa dano a cada <b>0,4s</b>, "+
    "cada acúmulo adicional aumenta esse dano em <b>100%</b> e a geladura "+
    "<b>destrói a armadura</b> (o monstro recebe mais dano, com teto menor em "+
    "mini-chefe/chefão). A <b>lentidão da nevasca cresce com o nível de fusão</b> "+
    "e acumula entre aplicações, até <b>50%</b>; tanque, mini-chefe e chefão "+
    "resistem a parte dela, então a nevasca atrasa sem travar o chefe. "+
    "No nível de coleção 8: <b>192 de dano</b> (+38 no próximo), "+
    "<b>4,5% de desaceleração</b> (+0,5%), <b>12 de dano de geladura</b> (+3) "+
    "e <b>4,5% de recarga do herói</b> (+0,5%).";
}
/* Onde conseguir uma carta (texto do detalhe). */
function legendaryCharizardIdx(){
  for(var i=0;i<SPECIES.length;i++)if(SPECIES[i].masterOnly)return i;
  return -1;
}
function speciesObtainText(idx){
  var sp=SPECIES[idx];
  if(sp.masterOnly)
    return "👑 Carta lendária raríssima: pode vir no Baú Lendário do Cooperativo "+
      "(Andar 6 e múltiplos de 6 — 1 carta lendária garantida, pode vir qualquer lendária), "+
      "com chance bem pequena no Baú Lendário da loja a partir da Arena 10 "+
      "(💎 1.000, 50% de vir um lendário — ele é a parte mais rara desse sorteio, 2,5% por baú), em oferta direta raríssima "+
      "e caríssima na loja (💎 1.500) e como recompensa do Passe de Batalha nível 30. "+
      "Não é recompensa por subir de arena e não sai em baú comum. "+
      "É uma carta separada do Charmander comum, que continua evoluindo em batalha. "+
      "Como toda carta lendária, já vem no nível de coleção 7 ao ser adquirida.";
  if(sp.rarity==="lendario")
    return "👑 Carta lendária: pode vir no Baú Lendário do Cooperativo "+
      "(Andar 6 e múltiplos de 6 — 1 carta lendária garantida, pode vir qualquer lendária, de qualquer arena). "+
      "Nos baús comuns, a partir da Arena "+sp.arena+" pode ser adquirida por sorte "+
      "(chance pequena, que sobe com a arena e com a qualidade do baú; o Baú Lendário da loja, 💎 1.000, "+
      "tem 50% de chance de trazer um lendário; o Baú Mestre, 💎 500, tem 30%) ou comprando na loja por preço alto (💎 600, oferta rara). "+
      "Não é recompensa por subir de arena. "+
      "Pela raridade de obtenção, já vem no nível de coleção 7 ao ser adquirida.";
  if(sp.rarity==="epico")
    return "🔮 Carta épica: a partir da Arena "+sp.arena+" aparece em baús e na loja "+
      "(chance sobe com a arena e com a qualidade do baú).";
  return "Libera na Arena "+sp.arena+": depois disso aparece em baús, loja e recompensas.";
}
var RARITY_LABEL = {comum:"Comum", raro:"Raro", epico:"Épico", lendario:"Lendário", heroi:"Herói"};
/* Raridade dos heróis: define força da habilidade, dificuldade de
   obtenção, cópias por nível e custo de atualização. Comum é o
   herói inicial; lendário é o topo e quase nunca aparece. */
var HERO_RARITIES={
  comum:   {label:"Comum",    icon:"⭐", powerMul:1,    upgradeMul:1,
            obtainShort:"Herói inicial",
            obtain:"Herói inicial: todo treinador começa com ele. Cópias aparecem em baús e em ofertas da loja."},
  raro:    {label:"Raro",     icon:"💠", powerMul:1.18, upgradeMul:1.5,
            obtainShort:"Baús · loja · Passe Nv. 7 · Arena 3",
            obtain:"Baús (chance maior no Grande e no Mestre), loja por gemas, Passe de Batalha nível 7 e prêmio ao subir para a Arena 3."},
  epico:   {label:"Épico",    icon:"🔮", powerMul:1.38, upgradeMul:2.5,
            obtainShort:"Baú Mestre · oferta rara · Passe Nv. 14 · Arena 6",
            obtain:"Difícil de conseguir: chance pequena no Grande Baú e maior no Baú Mestre, oferta rara e cara na loja, Passe de Batalha nível 14 e prêmio ao subir para a Arena 6."},
  lendario:{label:"Lendário", icon:"👑", powerMul:1.65, upgradeMul:4,
            obtainShort:"🧩 100 peças p/ desbloquear",
            obtain:"Herói lendário só desbloqueia juntando 100 peças do quebra-cabeça dele: o Passe de Batalha dá 15 peças por mês do herói em destaque (3 nos níveis 5, 10, 15, 20 e 25), subir para a Arena 10 dá 20 peças (uma vez) e o Baú Mestre, quando sai herói lendário, dá 5 peças. Nenhuma fonte entrega o herói direto e ele não é vendido na loja. Depois de desbloqueado, cópias sobem o nível como sempre e peças novas viram 1 cópia a cada 20."}
};
function heroRarity(hero){return HERO_RARITIES[hero&&hero.rarity]||HERO_RARITIES.comum;}
function heroPowerMul(hero){return heroRarity(hero).powerMul;}
function heroRarityText(hero){
  var r=heroRarity(hero); return r.icon+" Herói "+r.label.toLowerCase();
}
function heroObtainText(hero){return heroRarity(hero).obtain;}
function heroObtainShort(hero){return heroRarity(hero).obtainShort;}
/* Índice de poder da habilidade (dano efetivo por recarga + utilidade
   de controle/suporte). Sobe com a raridade: comum < raro < épico <
   lendário, sem apagar a identidade de cada herói. */
function heroPowerScore(hero){
  return Math.round((hero.abilityBase*heroPowerMul(hero))/hero.cd*10+(hero.utility||0));
}
var HEROES = [
  /* O herói NÃO ataca constantemente. Fica ao lado do cristal: a
     habilidade principal ativa no botão circular (com recarga) e
     as outras são passivas/condicionais investíveis com pontos
     (js/hero-skills.js). Equipamentos fortalecem a habilidade.
     abilityBase é o dano base;
     o dano efetivo multiplica
     pela raridade (heroPowerMul). */
  {id:"pikachu",   name:"Pikachu",   dex:25,  type:"electric", rarity:"comum",    cat:"dano",     weapon:"Cajado do Trovão", price:0,   dmg:624, rate:0, cd:30, abilityBase:4030, utility:18, control:1.3, ability:"Barril Elétrico", desc:"Não ataca sozinho. Ao ativar: coloca um barril elétrico no caminho que bloqueia os monstros e buffa o time; ao ser destruído ou expirar (6s, até 8,5s com pontos), explode em área. As outras habilidades dão crítico ao time, técnica secreta e fúria contra chefes. Recarga 30s."},
  {id:"venusaur",  name:"Venusaur",  dex:3,   type:"plant",    rarity:"raro",     cat:"suporte",  weapon:"Cajado da Floresta", price:140, dmg:676, rate:0, cd:38, abilityBase:3770, utility:34, control:2.3, dotBase:988, buff:0.25, buffDur:6, ability:"Roubo de Seiva", desc:"Não ataca sozinho. Ao ativar: raízes prendem e envenenam todos os monstros, o cristal recupera vida e você rouba parte da mana do outro jogador no PvP (copia no cooperativo/campanha). Frasco de esporos e benefício mútuo geram mana. Recarga 38s."},
  {id:"blastoise", name:"Blastoise", dex:9,   type:"water",    rarity:"raro",     cat:"controle", weapon:"Canhão de Água", price:140, dmg:728, rate:0, cd:33, abilityBase:3510, utility:32, push:125, slowFactor:0.35, slowDur:3.8, ability:"Roubo de Corrente", desc:"Não ataca sozinho. Ao ativar: jato empurra e desacelera todos os monstros e você rouba parte da mana do outro jogador no PvP (copia no cooperativo/campanha). Frasco de maré e benefício mútuo geram mana. Recarga 33s."},
  {id:"charizard", name:"Charizard", dex:6,   type:"fire",     rarity:"epico",    cat:"dano",     weapon:"Espada de Fogo", price:450, dmg:832, rate:0, cd:36, abilityBase:3900, utility:22, dotBase:1352, ability:"Bolha de Brasas", desc:"Não ataca sozinho. Ao ativar: explosão de fogo em todos os inimigos e unidades suas ganham bolha que protege contra um efeito negativo, aumenta o dano e gera mana ao estourar. Defesa oculta, surto e bênção completam o kit. Recarga 36s."},
  {id:"gengar",    name:"Gengar",    dex:94,  type:"ghost",    rarity:"epico",    cat:"controle", weapon:"Cajado Sombrio", price:450, dmg:780, rate:0, cd:42, abilityBase:3380, utility:42, control:3.8, push:55, dotBase:936, ability:"Bolha Sombria", desc:"Não ataca sozinho. Ao ativar: pesadelo em todos os inimigos e unidades suas ganham bolha que protege contra um efeito negativo, aumenta o dano e gera mana ao estourar. Defesa oculta, surto e bênção completam o kit. Recarga 42s."},
  {id:"dragonite", name:"Dragonite", dex:149, type:"dragon",   rarity:"lendario", cat:"dano",     weapon:"Lança do Vendaval", price:999, dmg:1120, rate:0, cd:39, abilityBase:5000, utility:38, push:90, slowFactor:0.45, slowDur:3.2, ability:"Lacaio", desc:"Não ataca sozinho. Ao ativar: meteoros em todos os inimigos, um Guardião Espectral acompanha o primeiro monstro causando dano em área e unidades inimigas são paralisadas no PvP (na campanha/cooperativo a onda é segurada). Arraste uma unidade até o retrato do herói para virar lacaio. Recarga 39s."},
  {id:"ash", name:"Ash Ketchum", dex:10001, type:"normal", rarity:"lendario", cat:"suporte", weapon:"Boné do Treinador", price:999, dmg:1150, rate:0, cd:34, abilityBase:5600, utility:52, push:85, slowFactor:0.45, slowDur:3, ability:"Pressão Total", desc:"Fica em campo comandando a equipe. Selecione uma unidade e toque no Ash para trocar de lugar com ela: ela luta ao lado dele e ele marca a casa dela, fortalecendo os vizinhos. Arraste uma unidade até o Ash para retirá-la de campo e recuperar parte da mana. Ao ativar Pressão Total: dano em todos os monstros e a equipe ganha dano e crítico por alguns segundos. Recarga 34s."},
  {id:"zekrom", name:"Zekrom", dex:644, type:"electric", rarity:"lendario", cat:"dano", weapon:"Gerador de Tempestade", price:999, dmg:1250, rate:0, cd:42, abilityBase:6200, utility:48, push:60, slowFactor:0.55, slowDur:2.8, ability:"Tempestade Voltaica", desc:"Não ataca sozinho. Casas sobrecarregadas ⚡ fortalecem dano, velocidade e crítico de quem está nelas. Ao ativar Tempestade Voltaica: relâmpagos em todos os monstros, empurrão e lentidão, com chance de subir o nível de fusão de uma unidade numa casa sobrecarregada. Recarga 42s."}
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
/* ===== 7 NÍVEIS DE FUSÃO (forma ao redor da unidade) =====
   A unidade invocada nasce no nível de fusão 1, com um CÍRCULO ao
   redor. Fundir duas unidades do mesmo nível gera uma do nível
   seguinte e muda a forma da moldura, até o nível 7 (coroa
   dourada), que não funde mais. Internamente o nível é guardado em
   u.stage (0 = fusão 1 ... 6 = fusão 7).
   Evolução de espécie nos marcos: fusão 1–2 forma base, 3–5 forma
   intermediária, 6–7 forma final (linhas de 1–2 estágios repetem a
   arte com nome Alfa/Supremo, como já era).
   Força por nível: dano ×[1 / 2,2 / 4,6 / 9,2 / 17,5 / 32 / 56],
   velocidade de ataque +7% por nível (até +42%) e habilidade/
   efeito +18% por nível (até ×2,08: duração, chance, empurrão,
   área, cadeia e suporte crescem juntos). Chegar ao 7 consome 64
   invocações fundidas — raro e forte, sem trivializar a partida. */
var FUSION_MAX=7;
var FUSION_SHAPES=[
  {level:1,name:"Círculo",  sides:0, color:"#7dd8f7", dark:"#0369a1"},
  {level:2,name:"Folha",    sides:0, leaf:true, color:"#4cc96f", dark:"#15803d"},
  {level:3,name:"Triângulo",sides:3, color:"#38b6e3", dark:"#075985"},
  {level:4,name:"Losango",  sides:4, diamond:true, color:"#9b7ede", dark:"#5b3a9e"},
  {level:5,name:"Escudo",   sides:5, shield:true, color:"#f272b8", dark:"#a4136e"},
  {level:6,name:"Hexágono", sides:6, color:"#ff8a3c", dark:"#c2410c"},
  {level:7,name:"Heptágono",sides:7, crown:true,color:"#ffc93c", dark:"#b45309"}
];
var FUSION_DMG_MUL=[1,2.2,4.6,9.2,17.5,32,56];
var FUSION_RATE_MUL=[1,1.07,1.14,1.21,1.28,1.35,1.42];
var FUSION_ABILITY_MUL=[1,1.18,1.36,1.54,1.72,1.90,2.08];
var FUSION_SUPPORT_MUL=[1,1.35,1.7,2.05,2.4,2.75,3.1];
/* ===== ESCALA DE HP DOS MONSTROS (2.20) =====
   Curva em DEGRAUS, no molde da referência: começo suave,
   aceleração no meio e fase final íngreme tipo Death Wave
   (HP efetivo +10–15% a cada 10s). `bands` é uma lista de
   [até onde, fator por unidade de progresso] — minuto no PvP,
   onda no cooperativo/campanha, andar na curva de andares.
   O progresso fracionário interpola dentro do degrau, então
   não há salto brusco na virada de minuto/onda. */
function hpCurveMul(progress,bands){
  var x=Math.max(0,progress||0), mul=1, prev=0;
  for(var i=0;i<bands.length;i++){
    var until=bands[i][0], factor=bands[i][1];
    var seg=Math.min(x,until)-prev;
    if(seg>0)mul*=Math.pow(factor,seg);
    if(x<=until)break;
    prev=until;
  }
  return mul;
}
/* Múltiplos de HP por tipo, relativos ao comum do mesmo
   instante/onda: rápido < comum < tanque < mini-chefe << chefe.
   (Chefe do PvP tem fórmula própria em js/pvp-bosses.js, com
   absorção por cima; chefe de coop/campanha usa fator próprio
   por andar/fase sobre estes múltiplos de referência.) */
var ENEMY_HP_MUL={fast:0.6,normal:1,tank:3.6,miniboss:9,boss:32};
function fusionLevel(stage){return Math.max(1,Math.min(FUSION_MAX,(stage||0)+1));}
function fusionShape(stage){return FUSION_SHAPES[fusionLevel(stage)-1];}
function fusionLabel(stage){
  var f=fusionShape(stage);
  return "Fusão "+f.level+" · "+f.name;
}
/* Marco de evolução da espécie pelo nível de fusão. */
function evoStageOf(stage){
  var lv=fusionLevel(stage);
  return lv>=6?2:lv>=3?1:0;
}
function fusionDex(idx,stage){
  var sp=SPECIES[idx];
  return sp.dex[Math.min(evoStageOf(stage),sp.dex.length-1)];
}
function fusionName(idx,stage){
  var sp=SPECIES[idx];
  return sp.names[Math.min(evoStageOf(stage),sp.names.length-1)];
}
/* Sprite chibi da unidade no nível de fusão: o Magnemite
   Engenheiro evolui de capacete (81/82/462-engineer), sem
   confundir com o Magnemite raro; Charizard Lendário idem. */
function fusionChibiKey(idx,stage){
  var sp=SPECIES[idx], dex=fusionDex(idx,stage);
  if(sp.engineer)return dex+"-engineer";
  if(sp.masterOnly)return "6-legendary";
  return String(dex);
}
function fusionText(){
  return "Unidades têm 7 níveis de fusão, identificados só pela forma grande ao redor do Pokémon (sem número): círculo (1) → folha (2) → triângulo (3) → losango (4) → escudo (5) → hexágono (6) → heptágono com coroa (7, máximo), na cor de cada Pokémon. "+
    "Cada nível aumenta dano (×1 / ×2,2 / ×4,6 / ×9,2 / ×17,5 / ×32 / ×56), velocidade de ataque (+7% por nível, até +42%) e a força da habilidade (+18% por nível: queimadura, lentidão, controle, área e suporte crescem). "+
    "A espécie evolui nos marcos: fusão 1–2 forma base, 3–5 forma intermediária, 6–7 forma final. "+
    "Fusão normal só entre cartas iguais (mesma carta e mesmo nível), arrastando uma sobre a outra: o resultado é uma carta aleatória do deck no nível seguinte. Exceções só por habilidade: Celebi sobe outra carta ao fundir com ela, Abra troca de lugar, Mime Jr. funde com qualquer carta do mesmo nível e Mew usa Transformar para virar cópia de outra unidade do mesmo nível.";
}
/* Compatibilidade de leitura: nomes antigos apontam para a fusão. */
var STAGE_MUL=FUSION_DMG_MUL;
var STAGE_LABEL=FUSION_SHAPES.map(function(f){return "Fusão "+f.level+" · "+f.name;});
var PHASES = [
  {name:"Clareira Verde", emoji:"🌿", waves:8,  hpMul:1,    types:["plant"],                 boss:"Pidgeot Selvagem",   bossDex:18,  bossType:"plant",    bg:["#8fd07a","#5da24e"], path:"#e8d8a8", desc:"Os Pokémon da mata acordaram famintos. Aprenda a invocar, fundir e evoluir seu deck!"},
  {name:"Margem do Lago", emoji:"💧", waves:9,  hpMul:1.45, types:["water","plant"],         boss:"Gyarados Furioso",   bossDex:130, bossType:"water",    bg:["#7ec8e3","#4a9e7f"], path:"#f2e3b3", desc:"Pokémon aquáticos saem do lago em bando. Elétricos e plantas levam vantagem aqui."},
  {name:"Colinas Rochosas",emoji:"🪨",waves:9,  hpMul:2.0,  types:["rock","plant"],          boss:"Onix Gigante",       bossDex:95,  bossType:"rock",     bg:["#d9b380","#a97c50"], path:"#efe0c0", desc:"Pokémon de pedra descem as colinas — são lentos, mas aguentam muito dano. Água e planta neles!"},
  {name:"Vulcão Adormecido",emoji:"🌋",waves:10,hpMul:2.7,  types:["fire","rock"],           boss:"Charizard Selvagem", bossDex:6,   bossType:"fire",     bg:["#8a5a52","#5c3a3a"], path:"#d8b48f", desc:"O vulcão despertou! Pokémon de fogo e pedra avançam pelo caminho de cinzas."},
  {name:"Tempestade Elétrica",emoji:"⛈️",waves:10,hpMul:3.6,types:["electric","water"],      boss:"Zapdos",             bossDex:145, bossType:"electric", bg:["#6b7fb8","#46548c"], path:"#cfd6f2", desc:"Raios caem sem parar e os Pokémon elétricos correm como o vento. Segure a onda!"},
  {name:"Pico Congelado", emoji:"🧊", waves:11, hpMul:4.7,  types:["ice","water"],           boss:"Articuno",           bossDex:144, bossType:"ice",      bg:["#bfe6f5","#7fb8d9"], path:"#ffffff", desc:"No topo gelado, tudo é lento e resistente. Fogo derrete essa turma!"},
  {name:"Pântano Sombrio",emoji:"🌑", waves:11, hpMul:6.0,  types:["plant","poison","ghost"],boss:"Muk Tóxico",         bossDex:89,  bossType:"poison",   bg:["#5f7a5a","#3c5240"], path:"#cbb98a", desc:"O pântano mistura veneno e fantasmas. Um Alakazam ou Gengar no deck ajuda muito."},
  {name:"Coração da Montanha",emoji:"👑",waves:12,hpMul:7.8, types:["fire","water","electric","psychic","dragon","ghost"],boss:"Mewtwo",bossDex:150,bossType:"psychic",bg:["#7a5fa8","#4a3670"],path:"#e6d7ff",desc:"Os Pokémon mais fortes juntos, liderados pelo Mewtwo. O caminho continua além da montanha..."},
  /* 2.25 (Jefferson): campanha expandida de 8 para 24 fases.
     Dificuldade sobe a cada nível: HP (hpMul), ondas, quantidade
     (countMul), velocidade (speedMul), mini-chefes por onda
     (miniCount a partir de miniFrom) e chefe final (bossMul).
     modifier é o aviso curto mostrado no modal da fase. */
  {name:"Deserto de Pewter",emoji:"🏜️",waves:12,hpMul:8.4,countMul:1.05,speedMul:1.03,miniCount:1,miniFrom:4,bossMul:0.72,modifier:"🪨 Hordas de pedra mais duras",types:["ground","rock"],boss:"Rhydon Alfa",bossDex:112,bossType:"ground",bg:["#e3c07f","#b98a4e"],path:"#f4e3ba",desc:"Areia quente e Pokémon de terra em bando. Água e planta quebram essa defesa."},
  {name:"Floresta Assombrada",emoji:"👻",waves:12,hpMul:8.7,countMul:1.08,speedMul:1.05,miniCount:1,miniFrom:4,bossMul:0.72,modifier:"👻 Fantasmas rápidos no escuro",types:["bug","ghost"],boss:"Gengar Sombrio",bossDex:94,bossType:"ghost",bg:["#4c5a78","#2c3550"],path:"#c9cfef",desc:"Olhos brilham entre as árvores. Insetos e fantasmas atacam sem parar."},
  {name:"Costa Tempestuosa",emoji:"🌊",waves:13,hpMul:9.1,countMul:1.10,speedMul:1.06,miniCount:1,miniFrom:3,bossMul:0.71,modifier:"🌊 Maré alta: mais monstros por onda",types:["water","electric"],boss:"Gyarados da Tempestade",bossDex:130,bossType:"water",bg:["#5aa7c9","#356b8f"],path:"#e8f0c9",desc:"O mar revolto joga Pokémon aquáticos e elétricos na praia, onda após onda."},
  {name:"Caverna de Cristal",emoji:"💎",waves:13,hpMul:9.4,countMul:1.12,speedMul:1.07,miniCount:1,miniFrom:3,bossMul:0.7,modifier:"🧊 Cristais gelados e mentes afiadas",types:["ice","psychic"],boss:"Lapras de Cristal",bossDex:131,bossType:"ice",bg:["#9fd4e8","#5f8fc9"],path:"#ffffff",desc:"Cristais de gelo guardam a caverna. Fogo e fantasma ajudam muito aqui."},
  {name:"Vale dos Dragões",emoji:"🐉",waves:13,hpMul:9.8,countMul:1.14,speedMul:1.08,miniCount:2,miniFrom:6,bossMul:0.69,modifier:"⭐ 2 mini-chefes nas ondas finais",types:["dragon","flying"],boss:"Dragonite Guardião",bossDex:149,bossType:"dragon",bg:["#7fb069","#4a7a52"],path:"#efe3b8",desc:"Dragões sobrevoam o vale. Gelo é o terror deles — traga um Articuno!"},
  {name:"Usina Abandonada",emoji:"🏭",waves:14,hpMul:10.2,countMul:1.16,speedMul:1.10,miniCount:2,miniFrom:6,bossMul:0.68,modifier:"⚡ Monstros mais rápidos",types:["electric","steel"],boss:"Electabuzz da Usina",bossDex:125,bossType:"electric",bg:["#8a8fa8","#565b78"],path:"#e8e4c9",desc:"A usina velha ainda cospe faíscas — e Pokémon elétricos e de aço sem parar."},
  {name:"Cemitério de Lavender",emoji:"🪦",waves:14,hpMul:10.6,countMul:1.18,speedMul:1.10,miniCount:2,miniFrom:5,bossMul:0.67,modifier:"👻 Névoa: fantasmas e veneno juntos",types:["ghost","poison","ground"],boss:"Marowak Vingativo",bossDex:105,bossType:"ground",bg:["#6a6a8a","#3f3f5c"],path:"#d8d2e8",desc:"A névoa de Lavender esconde fantasmas vingativos. Segure os corações!"},
  {name:"Ilha Vulcânica",emoji:"🌋",waves:14,hpMul:11.0,countMul:1.20,speedMul:1.12,miniCount:2,miniFrom:5,bossMul:0.66,modifier:"🔥 Fogo e água em ebulição",types:["fire","water","rock"],boss:"Magmar Vulcânico",bossDex:126,bossType:"fire",bg:["#a85a4a","#6e3636"],path:"#f0d0a8",desc:"Lava de um lado, mar do outro. A ilha inteira está fervendo de monstros."},
  {name:"Túnel Subterrâneo",emoji:"⛏️",waves:15,hpMul:11.4,countMul:1.22,speedMul:1.12,miniCount:2,miniFrom:5,bossMul:0.65,modifier:"🪨 Tanques de pedra em fila",types:["ground","rock","fighting"],boss:"Dugtrio do Túnel",bossDex:51,bossType:"ground",bg:["#9a7a5a","#66503a"],path:"#e8d8b8",desc:"No túnel escuro, Pokémon de terra e lutadores avançam como uma muralha."},
  {name:"Jardim Venenoso",emoji:"🌺",waves:15,hpMul:11.9,countMul:1.24,speedMul:1.14,miniCount:2,miniFrom:4,bossMul:0.64,modifier:"☠️ Veneno em todo canto",types:["plant","poison","bug"],boss:"Victreebel Rainha",bossDex:71,bossType:"plant",bg:["#6fae5f","#477a45"],path:"#f2e8c9",desc:"Flores lindas, veneno mortal. Fogo e psíquico limpam o jardim."},
  {name:"Mar Congelado",emoji:"🧊",waves:15,hpMul:12.3,countMul:1.26,speedMul:1.14,miniCount:2,miniFrom:4,bossMul:0.63,modifier:"❄️ Gelo grosso: HP bem alto",types:["ice","water"],boss:"Lapras Ancestral",bossDex:131,bossType:"ice",bg:["#b8e2f2","#74a8cc"],path:"#ffffff",desc:"O mar virou gelo e os Pokémon dele aguentam muito dano. Derreta com fogo!"},
  {name:"Torre Psíquica",emoji:"🔮",waves:16,hpMul:12.8,countMul:1.28,speedMul:1.16,miniCount:2,miniFrom:4,bossMul:0.62,modifier:"🔮 Mentes que preveem seus passos",types:["psychic","fairy","ghost"],boss:"Alakazam Supremo",bossDex:65,bossType:"psychic",bg:["#a87fc9","#6e4a96"],path:"#eadcff",desc:"Cada andar da torre testa sua mente. Fantasmas são a chave aqui."},
  {name:"Covil Sombrio",emoji:"🌑",waves:16,hpMul:13.3,countMul:1.30,speedMul:1.17,miniCount:3,miniFrom:8,bossMul:0.61,modifier:"⭐ 3 mini-chefes nas ondas finais",types:["ghost","dragon","poison"],boss:"Giratina do Covil",bossDex:487,bossType:"ghost",bg:["#4a3a6e","#2a2145"],path:"#cfc2ea",desc:"O covil mistura fantasma, dragão e veneno. Só deck forte passa daqui."},
  {name:"Céu de Tempestade",emoji:"⛈️",waves:16,hpMul:13.9,countMul:1.32,speedMul:1.19,miniCount:3,miniFrom:8,bossMul:0.6,modifier:"⚡ Velocidade máxima",types:["electric","flying"],boss:"Zapdos da Tempestade",bossDex:145,bossType:"electric",bg:["#5a6ab8","#39457e"],path:"#d6dcf7",desc:"Raios e asas cortam o céu. Os monstros vêm rápido demais — controle o caminho!"},
  {name:"Coração de Magma",emoji:"🔥",waves:17,hpMul:14.4,countMul:1.34,speedMul:1.20,miniCount:3,miniFrom:7,bossMul:0.59,modifier:"🔥 Magma vivo: HP e velocidade altos",types:["fire","ground","rock"],boss:"Charizard de Magma",bossDex:6,bossType:"fire",bg:["#b8543f","#74302a"],path:"#f7d9ae",desc:"O centro do vulcão pulsa. Água em força máxima, treinador!"},
  {name:"Trono Lendário",emoji:"👑",waves:18,hpMul:15.0,countMul:1.36,speedMul:1.22,miniCount:3,miniFrom:6,bossMul:0.58,modifier:"👑 A batalha final da campanha",types:["dragon","psychic","ghost","electric","fire"],boss:"Mewtwo Supremo",bossDex:150,bossType:"psychic",bg:["#8a5fc0","#4e2f78"],path:"#f0e2ff",desc:"O trono guarda o maior desafio da campanha: todos os tipos fortes, liderados pelo Mewtwo Supremo. Boa sorte!"}
];
/* 2.28 (Jefferson): o número de ondas por fase aumenta MAIS —
   +1 onda a cada fase, de 8 na Fase 1 até o teto de 30 ondas
   nas fases finais (nunca passa de 30). E pode
   ter mais de um chefe de verdade por fase: fase com menos de
   15 ondas tem só 1 chefe; a partir de 15 ondas tem mais de um
   (15–19 ondas: 2 chefes, 20–24: 3, 25–30: 4), espalhados pelas
   ondas finais (o último é o chefão da fase, na última onda;
   os anteriores vêm de COOP_BOSSES, determinísticos por fase).
   Mini-chefes das ondas normais não contam como chefe. */
function campaignWaves(idx){return Math.min(30,8+Math.max(0,idx|0));}
function campaignBossCount(idx){
  var waves=campaignWaves(idx);
  return waves<15?1:waves<20?2:waves<25?3:4;
}
function campaignBosses(idx){
  idx=Math.max(0,Math.min(PHASES.length-1,idx|0));
  var p=PHASES[idx], waves=campaignWaves(idx),
      count=campaignBossCount(idx), out=[], used={};
  used[p.bossDex]=true;
  var pool=(typeof COOP_BOSSES!=="undefined")?COOP_BOSSES:[];
  for(var i=0;i<count;i++){
    var final=i===count-1;
    var wave=final?waves:Math.max(2,Math.round(waves*(i+1)/(count+0.35)));
    if(out.length&&wave<=out[out.length-1].wave)wave=out[out.length-1].wave+1;
    if(final)wave=waves;
    if(final){
      out.push({wave:wave,name:p.boss,dex:p.bossDex,type:p.bossType,
        final:true,hpFactor:1});
    }else{
      var pick=null;
      for(var k=0;k<pool.length;k++){
        var cand=pool[(idx*3+i*4+k)%pool.length];
        if(cand&&!used[cand.dex]){pick=cand;break;}
      }
      if(!pick)pick={name:p.boss,dex:p.bossDex,type:p.bossType};
      used[pick.dex]=true;
      /* Chefe anterior: um pouco mais fraco que o chefão final
         (vem mais cedo, com o tabuleiro ainda montando). */
      out.push({wave:wave,name:pick.name,dex:pick.dex,type:pick.type,
        final:false,hpFactor:0.55+0.15*i});
    }
  }
  return out;
}
function campaignBossAtWave(idx,wave){
  var list=campaignBosses(idx);
  for(var i=0;i<list.length;i++)if(list[i].wave===wave)return list[i];
  return null;
}
PHASES.forEach(function(p,idx){p.waves=campaignWaves(idx);});
/* Geometria da arena: largura lógica fixa (720) e altura variável para
   a arena encher a tela do celular sem distorcer. O tabuleiro (5×3) e
   o caminho ficam centrados; o espaço extra vira cenário.
   SENTIDO DO CAMINHO (igual nos dois tabuleiros
   do PvP): os monstros NASCEM DENTRO do portal na parte de
   baixo-esquerda (2.33: sem trecho atrás do portal), sobem pela
   esquerda, atravessam o topo, descem pela direita e vazam ao
   ENCOSTAR no cristal embaixo à direita (sem continuar até o
   fim da tela). O herói guarda o cristal, embaixo à direita. */
var COLS=5, ROWS=3, BX=76, BY=210, CW=112, CH=100;
var ARENA_W=720, ARENA_H=720;
var PATH=[], pathSegs=[], pathLen=0;
var PORTAL_X=40, PORTAL_Y=544, CRYSTAL_X=680, CRYSTAL_Y=544;
var HERO_X=612, HERO_Y=544;
/* 2.36: geometria em cache por altura — draw() pedia uma nova
   (caminho+segmentos alocados) a cada quadro, e o coop idem. */
var ARENA_GEO_CACHE={};
function arenaGeometry(height){
  /* Altura mínima menor e caminho mais justo ao tabuleiro: no PvP
     dividido o tabuleiro do oponente cabe sem achatar as casas e o
     do jogador não precisa de cenário exagerado para compensar. */
  var H=Math.max(410,Math.min(1450,Math.round(height)||720));
  if(ARENA_GEO_CACHE[H])return ARENA_GEO_CACHE[H];
  var by=Math.round((H-368)/2)+34;
  var top=by-34, bottom=by+334;
  var path=[[40,bottom],[40,top],[680,top],[680,bottom]];
  var segs=[], len=0;
  for(var i=0;i<path.length-1;i++){
    var dx=path[i+1][0]-path[i][0], dy=path[i+1][1]-path[i][1];
    var segLen=Math.hypot(dx,dy);
    segs.push({x1:path[i][0],y1:path[i][1],x2:path[i+1][0],y2:path[i+1][1],len:segLen,start:len});
    len+=segLen;
  }
  return ARENA_GEO_CACHE[H]={W:720,H:H,BX:76,BY:by,CW:112,CH:100,topY:top,bottomY:bottom,
    path:path,segs:segs,pathLen:len,
    portalX:40,portalY:bottom,crystalX:680,crystalY:bottom,
    heroX:612,heroY:bottom};
}
function layoutArena(height){
  var g=arenaGeometry(height);
  ARENA_H=g.H; BX=g.BX; BY=g.BY; CW=g.CW; CH=g.CH;
  PATH=g.path; pathSegs=g.segs; pathLen=g.pathLen;
  PORTAL_X=g.portalX; PORTAL_Y=g.portalY;
  CRYSTAL_X=g.crystalX; CRYSTAL_Y=g.crystalY;
  HERO_X=g.heroX; HERO_Y=g.heroY;
  return g;
}
/* ===== COOPERATIVO: MAPA ÚNICO, DOIS LOTES =====
   Um só campo vertical (720×920): lote do parceiro em cima
   (5×3), lote do jogador embaixo (5×3) e a faixa do meio onde
   os dois caminhos se encontram antes do portão compartilhado.
   Monstros do parceiro nascem em cima e DESCEM pela esquerda;
   os do jogador nascem embaixo e SOBEM pela esquerda. Os dois
   fluxos se encontram no meio (40,440) e seguem juntos até o
   portão (680,440): quem atravessa tira dos 3 corações da dupla.
   A geometria é simétrica (espelho y' = 880 − y), então no
   online cada jogador vê o próprio lote embaixo e o do parceiro
   em cima, no mesmo mapa. */
var COOP_MAP_H=920, COOP_MID_Y=440, COOP_GATE_X=680;
var COOP_MERGE_DIST=388; /* distância do portal até o encontro no meio (2.33) */
/* Ajuda mútua SÓ na faixa do meio: unidade de um lado só pode
   mirar/atingir monstro do outro fluxo depois que ele entra no
   meio (dist >= COOP_MERGE_DIST, onde os caminhos se encontram e
   seguem juntos ao portão). Antes disso, cada um defende só o
   próprio fluxo — longo alcance, curto alcance, área, controle,
   herói e efeitos periódicos obedecem à mesma regra. */
function coopEnemyInMiddle(e){return !!e&&(e.dist||0)>=COOP_MERGE_DIST;}
function coopCanTarget(ownerSide,e){
  if(!ownerSide||!e||!e.side||e.side===ownerSide)return true;
  return coopEnemyInMiddle(e);
}
function coopTargetableEnemies(enemies,ownerSide){
  return (enemies||[]).filter(function(e){
    return e&&!e.dead&&coopCanTarget(ownerSide,e);
  });
}
var COOP_LEAK_DIST=1028; /* distância do portal até o centro do cristal/portão (2.33) */
function coopPathSegs(path){
  var segs=[], len=0;
  for(var i=0;i<path.length-1;i++){
    var dx=path[i+1][0]-path[i][0], dy=path[i+1][1]-path[i][1];
    var segLen=Math.hypot(dx,dy);
    segs.push({x1:path[i][0],y1:path[i][1],x2:path[i+1][0],y2:path[i+1][1],
      len:segLen,start:len});
    len+=segLen;
  }
  return {segs:segs,pathLen:len};
}
var COOP_GEO_CACHE=null,COOP_PARTNER_GEO_CACHE=null;
function coopGeometry(){
  if(COOP_GEO_CACHE)return COOP_GEO_CACHE;
  var playerPath=[[40,828],[40,COOP_MID_Y],
    [COOP_GATE_X,COOP_MID_Y]];
  var partnerPath=[[40,52],[40,COOP_MID_Y],
    [COOP_GATE_X,COOP_MID_Y]];
  var pp=coopPathSegs(playerPath), pa=coopPathSegs(partnerPath);
  return COOP_GEO_CACHE={coop:true,W:720,H:COOP_MAP_H,BX:76,BY:542,partnerBY:86,
    CW:112,CH:84,midY:COOP_MID_Y,gateX:COOP_GATE_X,gateY:COOP_MID_Y,
    topY:52,bottomY:828,path:playerPath,segs:pp.segs,pathLen:pp.pathLen,
    partnerPath:partnerPath,partnerSegs:pa.segs,
    partnerPathLen:pa.pathLen,mergeDist:COOP_MERGE_DIST,
    leakDist:COOP_LEAK_DIST,portalX:40,portalY:828,partnerPortalY:52,
    crystalX:COOP_GATE_X,crystalY:COOP_MID_Y,heroX:612,heroY:828,
    partnerHeroX:612,partnerHeroY:52};
}
function coopPartnerGeometry(){
  if(COOP_PARTNER_GEO_CACHE)return COOP_PARTNER_GEO_CACHE;
  var g=coopGeometry();
  return COOP_PARTNER_GEO_CACHE={coop:true,W:720,H:g.H,BX:g.BX,BY:g.partnerBY,CW:g.CW,CH:g.CH,
    midY:g.midY,gateX:g.gateX,gateY:g.gateY,topY:g.topY,bottomY:g.bottomY,
    path:g.partnerPath,segs:g.partnerSegs,pathLen:g.partnerPathLen,
    portalX:40,portalY:g.partnerPortalY,crystalX:g.gateX,crystalY:g.gateY,
    heroX:g.partnerHeroX,heroY:g.partnerHeroY};
}
function layoutCoopArena(){
  var g=coopGeometry();
  ARENA_H=g.H; BX=g.BX; BY=g.BY; CW=g.CW; CH=g.CH;
  PATH=g.path; pathSegs=g.segs; pathLen=g.pathLen;
  PORTAL_X=g.portalX; PORTAL_Y=g.portalY;
  CRYSTAL_X=g.crystalX; CRYSTAL_Y=g.crystalY;
  HERO_X=g.heroX; HERO_Y=g.heroY;
  return g;
}
function coopPosAt(side,dist){
  var g=coopGeometry();
  return posAtGeo(side==="partner"
    ?{segs:g.partnerSegs,pathLen:g.partnerPathLen}
    :{segs:g.segs,pathLen:g.pathLen},dist);
}
function coopMirrorY(y){return 880-y;}
/* ===== NASCIMENTO NO PORTAL E TOQUE NO CRISTAL (2.33) =====
   O caminho começa no CENTRO do portal e termina no CENTRO do
   cristal. O vazamento não espera o centro: acontece quando a
   borda do sprite encosta no cristal desenhado (na arena comum
   ele desce sobre a ponta do cristal, 54px acima do centro; no
   cooperativo ele chega de lado, na borda de 24px do cristal).
   Chefe/mini-chefe, maior, encosta antes — mesma regra e mesma
   distância para jogador, bot, oponente espelhado e parceiro.
   Como as pontas decorativas atrás do portal/depois do cristal
   saíram do caminho, a velocidade de travessia é compensada na
   mesma proporção: o tempo do nascimento ao vazamento fica o
   de antes, sem encurtar a janela de alcance das cartas. */
var ARENA_CRYSTAL_DIST=1376; /* 368+640+368, portal→cristal */
function enemySpriteHalf(e){
  var size=(e&&e.size)||21;
  return size*((e&&(e.kind==="boss"||e.kind==="miniboss"))?1.35:1.175);
}
function crystalTouchDist(e,coop){
  /* tamanho/tipo do monstro não mudam: distância de toque em
     cache no próprio monstro (era conta por monstro/passo). */
  if(e&&typeof e==="object"){
    var ck=coop?"_leakCoop":"_leakArena";
    if(e[ck]!==undefined)return e[ck];
    return e[ck]=crystalTouchDistFresh(e,coop);
  }
  return crystalTouchDistFresh(e,coop);
}
function crystalTouchDistFresh(e,coop){
  var total=coop?COOP_LEAK_DIST:ARENA_CRYSTAL_DIST;
  /* sprite é desenhado centrado em pos.y-4: na descida, a borda
     de baixo toca a ponta (centro-54) com o centro a
     50+meia-altura do fim; de lado, a borda toca a lateral
     (centro-24) com o centro a 24+meia-largura do fim. */
  var offset=(coop?24:50)+enemySpriteHalf(e);
  return total-offset;
}
function enemyPathSpeedFactor(e,coop){
  /* tempo de travessia preservado: distância nova ÷ distância
     que o monstro percorria até vazar antes da 2.33 */
  var before=coop?1128:1582;
  return crystalTouchDist(e,coop)/before;
}
layoutArena(720);
