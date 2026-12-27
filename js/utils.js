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
var ART_OVERRIDES={146:"assets/moltres.png"};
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
"115":[1,1048,512,208,256],"122":[1,1280,522,256,235],"123":[1,1536,540,256,200],"124":[1,1792,525,256,230],"125":[1,0,788,256,215],"126":[1,280,768,207,256],
"128":[1,520,768,239,256],"129":[1,790,768,212,256],"130":[1,1032,768,240,256],"131":[1,1280,783,256,226],"133":[1,1546,768,235,256],"134":[1,1792,772,256,248],
"135":[1,0,1024,256,255],"138":[1,270,1024,228,256],"140":[1,512,1040,256,224],"142":[1,769,1024,253,256],"143":[1,1038,1024,227,256],"144":[1,1291,1024,233,256],
"145":[1,1536,1051,256,202],"146":[1,1807,1034,226,236],"146-fury":[2,1026,262,252,243],"147":[1,9,1280,237,256],"148":[1,269,1280,230,256],"149":[1,512,1281,256,253],"150":[1,768,1295,256,226],
"151":[1,1024,1295,256,225],"169":[1,1280,1329,256,158],"172":[1,1536,1298,256,220],"220":[1,1792,1284,256,247],"221":[1,5,1536,245,256],"251":[1,256,1537,256,253],
"462":[1,512,1573,256,181],"473":[1,768,1556,256,216],"10033":[1,1024,1551,256,225],"10034":[1,1280,1549,256,229],"10035":[1,1536,1558,256,212],"10036":[1,1792,1560,256,208],
"10037":[1,15,1792,225,256],"10038":[1,256,1795,256,250],"10041":[1,526,1792,228,256],"10042":[1,768,1797,256,245],"10043":[1,1024,1797,256,245],"10044":[1,1325,1792,166,256],
"10073":[1,1536,1796,256,248],"10090":[1,1792,1806,256,228],"10100":[2,27,0,201,256],"10111":[2,256,0,256,255],"10195":[2,512,15,256,225],"10196":[2,768,19,256,218],
"10197":[2,1024,3,256,249],"10198":[2,1280,17,256,221],"10199":[2,1562,0,204,256],"10201":[2,1792,11,256,234],"10202":[2,0,262,256,243],"10204":[2,256,265,256,237],
"10205":[2,512,267,256,234],"10206":[2,768,265,256,237]
};
var CHIBI_SHEET_DIM=[[2048,2048],[2048,2048],[2048,512]];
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
  s.img.onerror=function(){s.state="error";};
  s.img.src="assets/sprites-chibi/sheet-"+n+".webp";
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
