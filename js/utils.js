/* Utilidades: caminho, DOM, aleatoriedade, imagens. */
function posAt(d){
  d=Math.max(0,Math.min(pathLen,d));
  for(var i=0;i<pathSegs.length;i++){var s=pathSegs[i];
    if(d<=s.start+s.len||i===pathSegs.length-1){
      var t=s.len? (d-s.start)/s.len : 0;
      return {x:s.x1+(s.x2-s.x1)*t, y:s.y1+(s.y2-s.y1)*t};
    }}
  return {x:0,y:0};
}
function cellCenter(c,r){return {x:BX+c*CW+CW/2, y:BY+r*CH+CH/2};}
function $(id){return document.getElementById(id);}
function rand(a,b){return a+Math.random()*(b-a);}
function pick(arr){return arr[Math.floor(Math.random()*arr.length)];}
function effectiveness(atk,def){
  if(BEATS[atk] && BEATS[atk].indexOf(def)>=0) return 1.5;
  if(BEATS[def] && BEATS[def].indexOf(atk)>=0) return 0.7;
  return 1;
}
function imgSrc(dex){return "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/"+dex+".png";}
var IMG_CACHE={};
function imgFor(dex){
  if(!IMG_CACHE[dex]){var im=new Image();im.src=imgSrc(dex);IMG_CACHE[dex]=im;}
  return IMG_CACHE[dex];
}
SPECIES.forEach(function(sp){sp.dex.forEach(imgFor);});
HEROES.forEach(function(h){imgFor(h.dex);});
Object.keys(ENEMIES).forEach(function(t){ENEMIES[t].forEach(function(e){imgFor(e.dex);});});
PHASES.forEach(function(p){imgFor(p.bossDex);});
