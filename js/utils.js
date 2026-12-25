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
function imgSrc(dex){
  return ART_OVERRIDES[dex]||
    "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/"+dex+".png";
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
