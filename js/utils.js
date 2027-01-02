/* Utilidades: caminho, DOM, aleatoriedade, imagens. */
/* Posição no caminho de uma geometria qualquer (jogador ou oponente:
   no PvP o desenho do oponente é espelhado na vertical). */
function posAtGeo(geo,d){
  d=Math.max(0,Math.min(geo.pathLen,d));
  for(var i=0;i<geo.segs.length;i++){var s=geo.segs[i];
    if(d<=s.start+s.len||i===geo.segs.length-1){
      var t=s.len? (d-s.start)/s.len : 0;
      return {x:s.x1+(s.x2-s.x1)*t, y:s.y1+(s.y2-s.y1)*t};
    }}
  return {x:0,y:0};
}
function posAt(d){
  return posAtGeo({segs:pathSegs,pathLen:pathLen},d);
}
/* Posição atual de um monstro: no Cooperativo cada fluxo segue o
   seu caminho do mapa único (parceiro descendo, jogador subindo). */
function enemyPos(e){
  if(typeof G!=="undefined"&&G&&G.mode==="coop"&&e&&e.side)
    return coopPosAt(e.side,e.dist||0);
  return posAt(e?e.dist||0:0);
}
function cellCenterGeo(geo,c,r){return {x:geo.BX+c*geo.CW+geo.CW/2, y:geo.BY+r*geo.CH+geo.CH/2};}
function cellCenter(c,r){return cellCenterGeo({BX:BX,BY:BY,CW:CW,CH:CH},c,r);}
function $(id){return document.getElementById(id);}
function rand(a,b){return a+Math.random()*(b-a);}
function pick(arr){return arr[Math.floor(Math.random()*arr.length)];}
/* Números grandes de dano/HP (2.24, pedido de Jefferson):
   abaixo de 1 milhão mostra o inteiro com separador de milhar
   (ex.: 850.000, 999.999); a partir de 1 milhão abrevia no
   estilo dele (6,8MI, 50MI, 2B, 1,5T...), com uma casa decimal
   só quando ela ajuda (valor escalado < 100) e sem zero à toa.
   Vale para dano total do fim da batalha, HP do chefe embaixo
   do sprite, dano flutuante, DPS recomendado e missões de dano. */
function formatBigNumber(n){
  n=Math.round(Math.abs(n||0));
  if(n<1e6)return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g,".");
  var units=[["MI",1e6],["B",1e9],["T",1e12],["QA",1e15],["QI",1e18]];
  var i=0;
  while(i<units.length-1&&n>=units[i+1][1])i++;
  var scaled=n/units[i][1];
  var rounded=scaled<100?Math.round(scaled*10)/10:Math.round(scaled);
  if(rounded>=1000&&i<units.length-1){i++;rounded=Math.round(n/units[i][1]*10)/10;}
  return rounded.toString().replace(".",",").replace(",0","")+units[i][0];
}
function effectiveness(atk,def){
  if(BEATS[atk] && BEATS[atk].indexOf(def)>=0) return 1.5;
  if(BEATS[def] && BEATS[def].indexOf(atk)>=0) return 0.7;
  return 1;
}
/* Moltres: a arte oficial é muito horizontal e apagada (o corpo ocupa
   só ~43% da altura do quadrado), então ele usa a arte viva do HOME
   recortada nas bordas do desenho (assets/moltres.png) e escala maior
   no tabuleiro — maior, voando e legível na casa, sem vazar. As formas
   de talento (mesmo dex) seguem distinguíveis pela aura/nome. */
/* Forma visual do Moltres (2.43): talento máximo NÃO some ao
   cercar — Fúria e 20 almas (15 com talento) têm formas
   próprias branco-douradas. Sem talento máximo, formas atuais. */
function moltresFormChibiKey(supreme,fury,superior){
  if(superior)return supreme?"146-supreme-demon":"146-demon";
  if(fury)return supreme?"146-supreme-fury":"146-fury";
  return supreme?"146-supreme":null;
}
var ASSET_V=(typeof window!=="undefined"&&window.GAME_CONTENT_VERSION)?("?v="+window.GAME_CONTENT_VERSION):"";
var ART_OVERRIDES={146:"assets/moltres.png"+ASSET_V,10001:"assets/ash.png"+ASSET_V,10002:"assets/ash-attack.png"+ASSET_V,644:"assets/zekrom.png"+ASSET_V,10003:"assets/zekrom-attack.png"+ASSET_V};
var ART_SCALE={146:1.12};
function imgSrc(dex,chibiKey){
  var src=ART_OVERRIDES[dex]||
    "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/"+dex+".png";
  /* Chave chibi quando o dex sozinho é ambíguo (Charizard
     Lendário): vai no fragmento, a arte oficial continua sendo
     o fallback e o trocador abaixo lê a chave daí. */
  return chibiKey?src+"#chibi="+chibiKey:src;
}
/* ---- sprites chibi nas telas (coleção, deck, detalhe, loja,
   dock, preparação, resultado...) ----
   O mapa fica aqui porque utils.js carrega antes de todos os
   renderizadores; o canvas de batalha (js/anim-sprites.js) lê
   o mesmo global. Cada chave (dex, forma de talento,
   "6-legendary", "146-fury") aponta para [folha,x,y,largura,
   altura] nas folhas assets/sprites-chibi/sheet-*.webp. */
var CHIBI_MAP={
"1":[0,14,0,228,256],"2":[0,268,0,231,256],"3":[0,512,24,256,207],"4":[0,780,0,231,256],"5":[0,1040,0,223,256],"6":[0,1280,25,256,206],
"6-legendary":[0,1536,33,256,189],"7":[0,1797,0,245,256],"8":[0,0,282,256,203],"9":[0,256,271,256,225],"10":[0,544,256,192,256],"11":[0,809,256,173,256],
"12":[0,1024,281,256,206],"13":[0,1323,256,169,256],"14":[0,1555,256,218,256],"15":[0,1792,271,256,226],"16":[0,22,512,211,256],"17":[0,279,512,210,256],
"18":[0,537,512,205,256],"19":[0,768,541,256,198],"21":[0,1045,512,213,256],"23":[0,1289,512,237,256],"25":[0,1536,524,256,231],"26":[0,1792,530,256,219],
"27":[0,0,794,256,204],"32":[0,256,771,256,249],"33":[0,512,769,256,253],"34":[0,768,772,256,247],"35":[0,1024,790,256,211],"37":[0,1280,789,256,213],
"39":[0,1536,778,256,235],"41":[0,1792,772,256,247],"42":[0,12,1024,231,256],"43":[0,278,1024,211,256],"44":[0,518,1024,244,256],"45":[0,768,1034,256,236],
"46":[0,1056,1024,191,256],"48":[0,1280,1024,255,256],"50":[0,1551,1024,226,256],"52":[0,1792,1034,256,236],"54":[0,30,1280,196,256],"56":[0,256,1283,256,249],
"58":[0,512,1297,256,221],"59":[0,768,1283,256,250],"60":[0,1024,1292,256,232],"61":[0,1280,1327,256,161],"62":[0,1536,1318,256,180],"63":[0,1816,1280,208,256],
"64":[0,10,1536,236,256],"65":[0,256,1551,256,225],"66":[0,512,1552,256,224],"67":[0,768,1545,256,237],"68":[0,1024,1579,256,170],"69":[0,1295,1536,226,256],
"70":[0,1536,1542,256,244],"71":[0,1792,1556,256,216],"72":[0,19,1792,218,256],"73":[0,256,1815,256,209],"74":[0,513,1792,253,256],"75":[0,768,1814,256,212],
"76":[0,1024,1797,256,246],"77":[0,1303,1792,210,256],"78":[0,1547,1792,233,256],"81":[0,1792,1826,256,187],"82":[1,0,58,256,139],"83":[1,256,8,256,240],
"86":[1,512,1,256,253],"88":[1,768,10,256,235],"89":[1,1028,0,248,256],"90":[1,1285,0,245,256],"92":[1,1536,11,256,233],"93":[1,1792,4,256,248],
"94":[1,0,258,256,251],"95":[1,274,256,219,256],"100":[1,512,256,255,256],"101":[1,768,256,256,255],"104":[1,1024,270,256,228],"106":[1,1307,256,201,256],
"107":[1,1536,271,256,226],"109":[1,1792,284,256,200],"111":[1,0,515,256,250],"112":[1,256,525,256,230],"113":[1,512,535,256,210],"114":[1,768,517,256,246],
"115":[1,1048,512,208,256],"122":[1,1282,537,252,206],"123":[1,1536,540,256,200],"124":[1,1792,525,256,230],"125":[1,0,788,256,215],"126":[1,280,768,207,256],
"128":[1,520,768,239,256],"129":[1,790,768,212,256],"130":[1,1032,768,240,256],"131":[1,1280,783,256,226],"133":[1,1546,768,235,256],"134":[1,1792,772,256,248],
"135":[1,0,1024,256,255],"138":[1,270,1024,228,256],"140":[1,512,1040,256,224],"142":[1,769,1024,253,256],"143":[1,1038,1024,227,256],"144":[1,1291,1024,233,256],
"145":[1,1536,1051,256,202],"146":[1,1807,1034,226,236],"146-fury":[3,1026,258,252,252],"146-demon":[3,1282,258,252,252],"147":[1,9,1280,237,256],"148":[1,269,1280,230,256],"149":[1,512,1281,256,253],"150":[1,768,1295,256,226],
"151":[1,1024,1295,256,225],"169":[1,1280,1329,256,158],"172":[1,1536,1298,256,220],"220":[1,1792,1284,256,247],"221":[1,5,1536,245,256],"251":[1,256,1537,256,253],
"462":[1,512,1573,256,181],"473":[1,768,1556,256,216],"10033":[1,1024,1551,256,225],"10034":[1,1280,1549,256,229],"10035":[1,1536,1558,256,212],"10036":[1,1792,1560,256,208],
"10037":[1,15,1792,225,256],"10038":[1,256,1795,256,250],"10041":[1,526,1792,228,256],"10042":[1,768,1797,256,245],"10043":[1,1024,1797,256,245],"10044":[1,1325,1792,166,256],
"10073":[1,1536,1796,256,248],"10090":[1,1792,1806,256,228],"10100":[2,27,0,201,256],"10111":[2,256,0,256,255],"10195":[2,512,15,256,225],"10196":[2,768,19,256,218],
"10197":[2,1024,3,256,249],"10198":[2,1280,17,256,221],"10199":[2,1562,0,204,256],"10201":[2,1792,11,256,234],"10202":[2,0,262,256,243],"10204":[2,256,265,256,237],
"10205":[2,512,267,256,234],"10206":[2,768,265,256,237],"439":[2,1319,258,178,252],"122-form":[2,1538,281,252,205],"81-engineer":[2,1793,274,254,220],"82-engineer":[2,1,542,254,196],"462-engineer":[2,257,530,254,219],"145-megawatt":[2,512,512,256,201],"145-charged":[2,768,545,256,189],"145-megawatt-charged":[2,1024,543,256,194],"169-lord":[2,1280,550,256,180],"150-nirvana":[2,1556,512,216,256],"716":[2,1793,523,254,233],"716-oracle":[2,12,770,231,252],"716-union":[2,257,771,254,249],"151-transform":[3,2,258,252,252],"487":[2,518,864,244,154],"487-origin":[2,774,822,244,196],"487-twilight":[2,1030,864,244,154],"487-shadow":[2,1286,819,244,199],"6-egg":[2,1536,768,256,256],"6-phoenix":[2,1792,768,256,256],"178":[3,0,0,256,256],"429":[3,256,0,256,256],"681-shield":[3,514,2,252,252],"681-blue":[3,514,2,252,252],"681-blade":[3,770,2,252,252],"681-red":[3,770,2,252,252],"442":[3,1024,0,256,256],"478":[3,1280,0,256,256],"168":[3,1536,0,256,256],"178-supreme":[3,1792,0,256,256],"681":[3,514,2,252,252],"150-increment":[3,268,258,231,252],"150-harmony":[3,514,270,252,228],"150-harmony-gold":[3,770,270,252,228],"649":[3,1536,256,256,256],"649-reinforced":[3,1792,256,256,256],"649-supreme":[3,256,512,256,256],"146-supreme":[3,0,512,256,256],"146-supreme-fury":[3,514,514,252,252],"146-supreme-demon":[3,770,514,252,252]
};
/* Pose de ataque de cada sprite (folhas attack-*.webp):
   alterna com a pose normal no golpe e no passo. */
var CHIBI_ATTACK_MAP={"1": [0, 16, 0, 224, 256], "2": [0, 256, 4, 256, 248], "3": [0, 512, 20, 256, 215], "4": [0, 777, 0, 238, 256], "5": [0, 1027, 0, 250, 256], "6": [0, 1280, 25, 256, 205], "6-legendary": [0, 1536, 35, 256, 186], "7": [0, 1792, 0, 256, 255], "8": [0, 0, 289, 256, 190], "9": [0, 256, 271, 256, 226], "10": [0, 542, 256, 195, 256], "11": [0, 799, 256, 193, 256], "12": [0, 1024, 276, 256, 215], "13": [0, 1307, 256, 202, 256], "14": [0, 1560, 256, 207, 256], "15": [0, 1792, 263, 256, 241], "16": [0, 0, 516, 255, 248], "17": [0, 256, 526, 256, 228], "18": [0, 512, 528, 256, 224], "19": [0, 768, 534, 256, 212], "21": [0, 1024, 520, 256, 239], "23": [0, 1283, 512, 250, 256], "25": [0, 1536, 523, 256, 234], "26": [0, 1792, 533, 256, 213], "27": [0, 0, 788, 256, 215], "32": [0, 256, 775, 256, 241], "33": [0, 512, 789, 256, 213], "34": [0, 770, 768, 251, 255], "35": [0, 1024, 786, 256, 220], "37": [0, 1280, 798, 256, 195], "39": [0, 1536, 778, 256, 236], "41": [0, 1792, 785, 255, 222], "42": [0, 0, 1042, 256, 220], "43": [0, 265, 1024, 238, 256], "44": [0, 512, 1038, 255, 228], "45": [0, 768, 1035, 256, 234], "46": [0, 1048, 1024, 208, 256], "48": [0, 1284, 1024, 247, 256], "50": [0, 1545, 1024, 238, 256], "52": [0, 1792, 1042, 256, 220], "54": [0, 0, 1282, 255, 251], "56": [0, 256, 1283, 256, 249], "58": [0, 512, 1309, 256, 197], "59": [0, 768, 1291, 256, 234], "60": [0, 1024, 1293, 256, 229], "61": [0, 1280, 1324, 256, 168], "62": [0, 1536, 1318, 256, 180], "63": [0, 1792, 1282, 256, 251], "64": [0, 0, 1549, 256, 230], "65": [0, 256, 1554, 256, 220], "66": [0, 512, 1549, 256, 229], "67": [0, 768, 1546, 256, 236], "68": [0, 1024, 1579, 256, 170], "69": [0, 1281, 1536, 254, 256], "70": [0, 1536, 1553, 256, 222], "71": [0, 1792, 1565, 256, 197], "72": [0, 12, 1792, 232, 256], "73": [0, 256, 1821, 256, 198], "74": [0, 512, 1792, 255, 255], "75": [0, 768, 1819, 256, 201], "76": [0, 1024, 1816, 256, 208], "77": [0, 1294, 1792, 228, 256], "78": [0, 1536, 1796, 255, 247], "81": [0, 1792, 1831, 256, 178], "82": [1, 0, 59, 256, 138], "83": [1, 256, 8, 256, 239], "86": [1, 512, 12, 256, 232], "88": [1, 768, 18, 256, 220], "89": [1, 1024, 7, 256, 241], "90": [1, 1286, 0, 243, 256], "92": [1, 1536, 23, 256, 209], "93": [1, 1792, 1, 256, 253], "94": [1, 0, 263, 256, 241], "95": [1, 262, 256, 243, 256], "100": [1, 512, 256, 255, 255], "101": [1, 768, 256, 256, 255], "104": [1, 1024, 261, 256, 245], "106": [1, 1298, 256, 220, 256], "107": [1, 1536, 268, 256, 232], "109": [1, 1792, 288, 256, 192], "111": [1, 0, 515, 256, 249], "112": [1, 256, 541, 255, 198], "113": [1, 512, 531, 256, 217], "114": [1, 768, 533, 256, 213], "115": [1, 1024, 525, 256, 230], "122": [1, 1282, 530, 252, 219], "123": [1, 1536, 531, 256, 217], "124": [1, 1792, 531, 256, 218], "125": [1, 0, 783, 256, 226], "126": [1, 264, 768, 240, 256], "128": [1, 512, 768, 256, 255], "129": [1, 768, 769, 256, 254], "130": [1, 1028, 768, 248, 256], "131": [1, 1280, 792, 256, 207], "133": [1, 1543, 768, 241, 256], "134": [1, 1792, 775, 256, 242], "135": [1, 0, 1025, 256, 253], "138": [1, 260, 1024, 248, 256], "140": [1, 512, 1046, 256, 212], "142": [1, 768, 1036, 256, 231], "143": [1, 1024, 1031, 256, 241], "144": [1, 1280, 1049, 256, 206], "145": [1, 1536, 1048, 256, 207], "146": [1, 1793, 1024, 254, 256], "146-fury": [3, 1026, 258, 252, 252], "146-demon": [3, 1282, 258, 252, 252], "147": [1, 256, 1283, 256, 249], "148": [1, 519, 1280, 241, 255], "149": [1, 768, 1296, 256, 223], "150": [1, 1024, 1296, 256, 224], "151": [1, 1280, 1295, 256, 226], "169": [1, 1536, 1303, 256, 209], "172": [1, 1792, 1296, 256, 224], "220": [1, 0, 1541, 256, 245], "221": [1, 256, 1541, 256, 245], "251": [1, 512, 1543, 256, 241], "462": [1, 768, 1573, 256, 181], "473": [1, 1024, 1558, 256, 212], "10033": [1, 1280, 1552, 256, 223], "10034": [1, 1536, 1560, 256, 208], "10035": [1, 1792, 1561, 256, 206], "10036": [1, 0, 1812, 256, 216], "10037": [1, 263, 1792, 242, 256], "10038": [1, 512, 1792, 256, 256], "10041": [1, 768, 1808, 255, 224], "10042": [1, 1024, 1798, 256, 243], "10043": [1, 1280, 1803, 256, 234], "10044": [1, 1550, 1792, 227, 256], "10073": [1, 1792, 1802, 256, 235], "10090": [2, 0, 13, 256, 230], "10100": [2, 266, 0, 236, 256], "10111": [2, 512, 3, 256, 249], "10195": [2, 768, 16, 256, 223], "10196": [2, 1024, 20, 256, 215], "10197": [2, 1280, 6, 256, 243], "10198": [2, 1536, 22, 256, 211], "10199": [2, 1814, 0, 211, 256], "10201": [2, 0, 265, 256, 238], "10202": [2, 256, 268, 256, 232], "10204": [2, 512, 268, 256, 232], "10205": [2, 768, 269, 256, 229], "10206": [2, 1024, 278, 256, 211], "81-engineer": [2, 1281, 276, 254, 216], "82-engineer": [2, 1537, 283, 254, 201], "462-engineer": [2, 1793, 293, 254, 181], "145-megawatt": [2, 0, 512, 256, 206], "145-charged": [2, 256, 543, 256, 194], "145-megawatt-charged": [2, 512, 543, 256, 193], "169-lord": [2, 768, 544, 256, 191], "150-nirvana": [2, 1024, 528, 256, 224], "716": [2, 1281, 521, 254, 238], "716-oracle": [2, 1537, 521, 254, 237], "716-union": [2, 1793, 523, 254, 234], "439": [2, 530, 770, 219, 252], "122-form": [2, 770, 797, 252, 197], "151-transform": [3, 2, 258, 252, 252], "487": [2, 6, 841, 244, 177], "487-origin": [2, 262, 823, 244, 195], "487-twilight": [2, 1030, 841, 244, 177], "487-shadow": [2, 1286, 818, 244, 200], "6-egg": [2, 1536, 768, 256, 256], "6-phoenix": [2, 1792, 768, 256, 256], "178": [3,0,0,256,256],"429": [3,256,0,256,256],"681-shield": [3,514,2,252,252],"681-blue": [3,514,2,252,252],"681-blade": [3,770,2,252,252],"681-red": [3,770,2,252,252],"442": [3,1024,0,256,256],"478": [3,1280,0,256,256],"168": [3,1536,0,256,256],"178-supreme": [3,1792,0,256,256],"681": [3,514,2,252,252],"150-increment": [3,258,274,252,219],"150-harmony": [3,514,271,252,225],"150-harmony-gold": [3,770,271,252,225],"649":[3,1536,256,256,256],"649-reinforced":[3,1792,256,256,256],"649-supreme":[3,256,512,256,256],"146-supreme":[3,0,512,256,256],"146-supreme-fury":[3,514,514,252,252],"146-supreme-demon":[3,770,514,252,252]};
var CHIBI_SHEET_DIM=[[2048,2048],[2048,2048],[2048,1024],[2048,768]];
/* Cor dominante de cada Pokémon: o símbolo de fusão é
   preenchido com a cor que combina com ele (Celebi verde,
   Articuno azul claro, Charizard laranja...). */
var CHIBI_COLORS={"1": "#3fae8a", "2": "#3fae8a", "3": "#3f9e6f", "4": "#f28024", "5": "#c24120", "6": "#ff8a3c", "6-legendary": "#ffb03c", "7": "#68c8e9", "8": "#5463c7", "9": "#5782c2", "10": "#8dd04c", "11": "#98c940", "12": "#bf56aa", "13": "#f0af43", "14": "#f2af24", "15": "#f0a530", "16": "#bf6721", "17": "#bf7336", "18": "#c27c32", "19": "#b956bf", "21": "#bf693e", "23": "#bf49bb", "25": "#ffd93c", "26": "#ee8e23", "27": "#e6b267", "32": "#ad56bf", "33": "#9856bf", "34": "#5d59c7", "35": "#d1615e", "37": "#ea783b", "39": "#e6678a", "41": "#5a50bf", "42": "#9537bf", "43": "#4a9e4f", "44": "#5a7fd6", "45": "#d94352", "46": "#ed6e23", "48": "#9e44bf", "50": "#ca7c55", "52": "#d5905f", "54": "#f2b72b", "56": "#c17b56", "58": "#ec842f", "59": "#e4853e", "60": "#3487d5", "61": "#2e73c3", "62": "#3a84d5", "63": "#f2b558", "64": "#e7ac37", "65": "#f2c14e", "66": "#8aa8c8", "67": "#8aa8c8", "68": "#8aa8c8", "69": "#f2ee29", "70": "#dbe12b", "71": "#f2ea47", "72": "#4c9ceb", "73": "#1c66bf", "74": "#b08968", "75": "#a98a6d", "76": "#8a7a68", "77": "#f2872b", "78": "#f28824", "81": "#9fb4c7", "81-engineer": "#f5c518", "82": "#9fb4c7", "82-engineer": "#f5c518", "462-engineer": "#f5c518", "83": "#bfb932", "86": "#5687bf", "88": "#9a56bf", "89": "#8b41bf", "90": "#795edc", "92": "#8156bf", "93": "#a551bf", "94": "#7c5cbf", "95": "#9a9aa8", "100": "#f22a33", "101": "#ce211e", "104": "#bf8d56", "106": "#bf6944", "107": "#bf5244", "109": "#9956bf", "111": "#b08968", "112": "#a98a6d", "113": "#f26d8c", "114": "#3e76bf", "115": "#cf965d", "122": "#e85d9e", "122-form": "#9b4dca", "439": "#f272b8", "123": "#66da61", "124": "#e08852", "125": "#f2c924", "126": "#e36522", "128": "#bf724a", "129": "#f27239", "130": "#3a7bd5", "131": "#5aa7e8", "133": "#cf7d3d", "134": "#378cbf", "135": "#f2ba24", "138": "#c88e59", "140": "#c28653", "142": "#8d53bf", "143": "#3a7ca5", "144": "#8fd8f2", "145": "#ffd93c", "145-megawatt": "#38bdf8", "145-charged": "#22d3ee", "145-megawatt-charged": "#facc15", "146": "#ff7b3c", "146-fury": "#ff5a2a", "146-demon": "#a855f7", "147": "#4b9aea", "148": "#3775c2", "149": "#f2a65a", "150": "#c9a8e8", "151": "#f4a8c8", "151-transform": "#c084fc", "169": "#7c5cbf", "169-lord": "#7c3aed", "150-nirvana": "#f0b429", "150-increment": "#f6c945", "150-harmony": "#f0abfc", "150-harmony-gold": "#facc15", "172": "#f2d35b", "220": "#bf6b4c", "221": "#bf643d", "251": "#4cc96f", "462": "#9fb4c7", "473": "#bf6d33", "10033": "#bfa241", "10034": "#3574bf", "10035": "#f27d24", "10036": "#3e66bf", "10037": "#f2c231", "10038": "#7848bf", "10041": "#812ebf", "10042": "#ba56bf", "10043": "#6e56bf", "10044": "#8756bf", "10073": "#c8583b", "10090": "#edc233", "10100": "#f29124", "10111": "#bf922f", "10195": "#db993a", "10196": "#ca8b1e", "10197": "#4063bf", "10198": "#bf56a2", "10199": "#f2b624", "10201": "#bf4039", "10202": "#8a55bf", "10204": "#55b7e3", "10205": "#c37e41", "10206": "#34bf93", "716": "#3b6fd4", "716-oracle": "#22d3ee", "716-union": "#4cc96f", "487": "#8b5cf6", "487-origin": "#a855f7", "487-twilight": "#7c3aed", "487-shadow": "#6d28d9", "6-egg": "#f59e0b", "6-phoenix": "#ff7b3c", "178": "#22a06b", "178-supreme": "#14b8a6", "429": "#7c3aed", "681": "#8b5cf6", "681-shield": "#38bdf8", "681-blue": "#2563eb", "681-blade": "#ef4444", "681-red": "#dc2626", "442": "#22c55e", "478": "#7dd3fc", "168": "#a855f7", "649": "#7c3aed", "649-reinforced": "#22d3ee", "649-supreme": "#f59e0b", "146-supreme": "#f59e0b", "146-supreme-fury": "#fbbf24", "146-supreme-demon": "#a855f7"};
function chibiColorFor(key){return CHIBI_COLORS[key]||null;}
function shadeColor(hex,f){
  var n=parseInt(hex.slice(1),16);
  var r=Math.min(255,Math.max(0,Math.round(((n>>16)&255)*f)));
  var g=Math.min(255,Math.max(0,Math.round(((n>>8)&255)*f)));
  var b=Math.min(255,Math.max(0,Math.round((n&255)*f)));
  return "#"+((1<<24)+(r<<16)+(g<<8)+b).toString(16).slice(1);
}
/* Troca a arte oficial de qualquer <img> de Pokémon pelo recorte
   chibi da folha, preservando caixa/classes/filtros do layout.
   Enquanto a folha baixa (ou se ela falhar), fica a arte
   oficial — fallback sem quebrar a tela. */
var CHIBI_DOM_CACHE={},CHIBI_DOM_SHEETS={},CHIBI_DOM_WAIT={};
function chibiDomKeyFromSrc(src){
  if(!src||src.indexOf("data:")===0)return null;
  var frag=/#chibi=([\w-]+)/.exec(src);
  if(frag)return frag[1];
  var m=/official-artwork\/(\d+)\.png/.exec(src);
  if(m)return m[1];
  if(src.indexOf("assets/moltres.png")>=0)return "146";
  return null;
}
function chibiDomApply(img,key){
  var url=CHIBI_DOM_CACHE[key];
  if(!url||!img.isConnected&&img.dataset.chibiKey!==key)return;
  if(img.dataset.chibiApplied===key)return;
  img.dataset.chibiApplied=key;
  img.src=url;
}
function chibiDomSheet(n){
  var s=CHIBI_DOM_SHEETS[n];
  if(s)return s;
  s={state:"loading",img:new Image()};
  CHIBI_DOM_SHEETS[n]=s;
  s.img.onload=function(){
    s.state="ready";
    Object.keys(CHIBI_DOM_WAIT).forEach(function(key){
      var map=CHIBI_MAP[key];
      if(!map||map[0]!==n)return;
      var cv=document.createElement("canvas");
      cv.width=map[3];cv.height=map[4];
      cv.getContext("2d").drawImage(s.img,map[1],map[2],map[3],map[4],
        0,0,map[3],map[4]);
      try{CHIBI_DOM_CACHE[key]=cv.toDataURL("image/webp",0.9);}
      catch(e){CHIBI_DOM_CACHE[key]=cv.toDataURL("image/png");}
      (CHIBI_DOM_WAIT[key]||[]).forEach(function(img){
        chibiDomApply(img,key);
      });
      delete CHIBI_DOM_WAIT[key];
    });
  };
  s.img.onerror=function(){
    s.state="error";
    /* Folha falhou: volta a arte oficial guardada (fallback). */
    Object.keys(CHIBI_DOM_WAIT).forEach(function(key){
      var map=CHIBI_MAP[key];
      if(!map||map[0]!==n)return;
      (CHIBI_DOM_WAIT[key]||[]).forEach(function(img){
        if(img.dataset.chibiFallback)img.src=img.dataset.chibiFallback;
      });
      delete CHIBI_DOM_WAIT[key];
    });
  };
  s.img.src="assets/sprites-chibi/sheet-"+n+".webp"+ASSET_V;
  return s;
}
function chibiDomProcess(img){
  if(!img||img.tagName!=="IMG")return;
  var key=img.dataset.chibiKey||chibiDomKeyFromSrc(img.getAttribute("src")||"");
  if(!key||!CHIBI_MAP[key])return;
  if(img.dataset.chibiApplied===key)return;
  img.dataset.chibiKey=key;
  if(CHIBI_DOM_CACHE[key]){chibiDomApply(img,key);return;}
  var sheet=chibiDomSheet(CHIBI_MAP[key][0]);
  if(sheet.state==="error")return; /* fica a arte oficial */
  /* 2.59: enquanto a folha local não chega, não baixar a arte
     oficial remota de cada carta (dezenas de PNG grandes a cada
     troca de aba); guarda o endereço p/ fallback e mostra
     transparente na caixa já dimensionada pelo layout. */
  var cur=img.getAttribute("src")||"";
  if(cur.indexOf("data:")!==0){
    img.dataset.chibiFallback=cur;
    img.src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  }
  var wait=CHIBI_DOM_WAIT[key]||(CHIBI_DOM_WAIT[key]=[]);
  if(wait.indexOf(img)<0)wait.push(img);
  if(sheet.state==="ready"&&sheet.img.onload)sheet.img.onload();
}
function chibiDomScan(root){
  if(!root)return;
  if(root.tagName==="IMG")chibiDomProcess(root);
  if(root.querySelectorAll)
    root.querySelectorAll("img").forEach(chibiDomProcess);
}
if(typeof document!=="undefined"&&typeof MutationObserver!=="undefined"){
  var chibiDomObserver=new MutationObserver(function(muts){
    muts.forEach(function(mut){
      if(mut.type==="attributes"){
        /* src trocado por código (ex.: avatar, orbe): se não é o
           nosso recorte, reprocessa para a nova espécie. */
        var img=mut.target;
        if(img.dataset.chibiApplied&&
           (img.getAttribute("src")||"").indexOf("data:")!==0)
          delete img.dataset.chibiApplied;
        if((img.getAttribute("src")||"").indexOf("data:")!==0)
          delete img.dataset.chibiKey;
        chibiDomProcess(img);
      }else mut.addedNodes.forEach(function(node){
        if(node.nodeType===1)chibiDomScan(node);
      });
    });
  });
  chibiDomObserver.observe(document.documentElement,
    {childList:true,subtree:true,attributes:true,
     attributeFilter:["src"]});
  chibiDomScan(document);
}
function artScale(dex){return ART_SCALE[dex]||1;}
var IMG_CACHE={};
function imgFor(dex){
  if(!IMG_CACHE[dex]){var im=new Image();im.src=imgSrc(dex);IMG_CACHE[dex]=im;}
  return IMG_CACHE[dex];
}
SPECIES.forEach(function(sp){sp.dex.forEach(imgFor);});
HEROES.forEach(function(h){imgFor(h.dex);});
Object.keys(ENEMIES).forEach(function(t){ENEMIES[t].forEach(function(e){imgFor(e.dex);});});
PHASES.forEach(function(p){imgFor(p.bossDex);});
