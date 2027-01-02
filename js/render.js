/* Desenho das arenas no canvas (jogador e, no PvP, oponente).
   Um único desenhista de tabuleiro (drawBoard) serve aos dois lados.
   No PvP o tabuleiro do OPONENTE (canvas de cima) é ESPELHADO na
   vertical na visão do jogador: os monstros dele nascem em cima e
   descem pelo caminho dele (portal e cristal em cima); os do jogador
   continuam nascendo embaixo e subindo. É só apresentação — a
   simulação dos dois lados não muda.
   No Cooperativo é UM mapa só: lote do parceiro em cima, lote do
   jogador embaixo, fluxos se encontrando no meio e portão único. */
/* Canvas opaco (2.57): o tabuleiro cobre a área inteira a cada
   quadro (fundo estático + margens), então o canal alfa só
   custava uma mistura tela-cheia a mais na composição — no
   WebView isso pesava. Sem alfa, o compositor copia direto. */
var canvas=$("arena"), ctx=canvas.getContext("2d",{alpha:false});
var oppCanvas=$("oppArena"),
  oppCtx=oppCanvas?oppCanvas.getContext("2d",{alpha:false}):null;
/* Escala de rasterização da camada estática/fundo: a escala
   real lógico->aparelho, arredondada para cima (nunca abaixo da
   tela = mesma nitidez), teto 2 como antes. */
function boardRasterScale(scale){
  if(!scale||!isFinite(scale))return 2;
  return Math.max(0.5,Math.min(2,Math.ceil(scale*20)/20));
}
var OPP_GEO=arenaGeometry(440);
/* Geometria do oponente espelhada na vertical (y' = H − y): caminho,
   portal, cristal, herói e casas viram de cabeça para baixo sem
   deformar nada — as casas mantêm a mesma proporção. */
function mirroredGeometry(geo){
  var H=geo.H;
  var path=geo.path.map(function(pt){return [pt[0],H-pt[1]];});
  var segs=[], len=0;
  for(var i=0;i<path.length-1;i++){
    var dx=path[i+1][0]-path[i][0], dy=path[i+1][1]-path[i][1];
    var segLen=Math.hypot(dx,dy);
    segs.push({x1:path[i][0],y1:path[i][1],x2:path[i+1][0],y2:path[i+1][1],
      len:segLen,start:len});
    len+=segLen;
  }
  return {W:geo.W,H:H,BX:geo.BX,BY:H-(geo.BY+ROWS*geo.CH),CW:geo.CW,CH:geo.CH,
    topY:H-geo.bottomY,bottomY:H-geo.topY,path:path,segs:segs,pathLen:len,
    portalX:geo.portalX,portalY:H-geo.portalY,
    crystalX:geo.crystalX,crystalY:H-geo.crystalY,
    heroX:geo.heroX,heroY:H-geo.heroY,mirrored:true};
}
var OPP_GEO_MIRRORED=mirroredGeometry(OPP_GEO);
function mirrorY(y){return OPP_GEO.H-y;}
/* Transforma a visão do oponente para o desenho espelhado: linhas
   das unidades viram (r → 2−r), monstros/herói/projéteis/partículas
   têm o y invertido e o gesto de ataque aponta para o lado certo.
   Devolve cópias — o estado da simulação não é tocado. */
var MIRROR_POOL={units:[],lines:[],enemies:[],projectiles:[],
  particles:[],floats:[],guardians:[]};
function mirrorCopy(pool,i,src){
  var m=pool[i]||(pool[i]={});
  for(var k in m)if(!(k in src))delete m[k];
  for(var kk in src)m[kk]=src[kk];
  return m;
}
function mirrorOppView(view){
  if(!view)return view;
  /* Pool de objetos reusados por índice: o espelho copiava cada
     unidade/monstro/projétil/partícula a cada quadro. */
  var out=MIRROR_POOL.out||(MIRROR_POOL.out={});
  for(var k in out)if(!(k in view))delete out[k];
  for(var k2 in view)out[k2]=view[k2];
  var flipAtk=function(pool,i,atk){
    if(!atk)return atk;
    var a=mirrorCopy(pool,i,atk);
    a.dy=-(atk.dy||0);
    return a;
  };
  out.units=MIRROR_POOL.unitsOut||(MIRROR_POOL.unitsOut=[]);
  out.units.length=(view.units||[]).length;
  (view.units||[]).forEach(function(u,i){
    var m=mirrorCopy(MIRROR_POOL.units,i,u);
    m.r=ROWS-1-u.r;
    m.atk=flipAtk(MIRROR_POOL.unitAtk||(MIRROR_POOL.unitAtk=[]),i,u.atk);
    out.units[i]=m;
  });
  out.lines=(view.lines||[]).map(function(line,i){
    var m=mirrorCopy(MIRROR_POOL.lines,i,line);
    m.cells=(line.cells||[]).map(function(cell,ci){
      var pool=MIRROR_POOL.lineCells||(MIRROR_POOL.lineCells={});
      var arr=pool[i]||(pool[i]=[]);
      var cm=arr[ci]||(arr[ci]={});
      cm.c=cell.c;cm.r=ROWS-1-cell.r;
      return cm;
    });
    return m;
  });
  out.enemies=MIRROR_POOL.enemiesOut||(MIRROR_POOL.enemiesOut=[]);
  out.enemies.length=(view.enemies||[]).length;
  (view.enemies||[]).forEach(function(e,i){
    var m=mirrorCopy(MIRROR_POOL.enemies,i,e);
    if(e.y!==undefined)m.y=mirrorY(e.y);
    out.enemies[i]=m;
  });
  if(view.hero){
    var hero=mirrorCopy(MIRROR_POOL.heroArr||(MIRROR_POOL.heroArr=[]),0,view.hero);
    hero.y=mirrorY(view.hero.y);
    hero.atk=flipAtk(MIRROR_POOL.heroAtk||(MIRROR_POOL.heroAtk=[]),0,view.hero.atk);
    out.hero=hero;
  }
  out.projectiles=MIRROR_POOL.projectilesOut||(MIRROR_POOL.projectilesOut=[]);
  out.projectiles.length=(view.projectiles||[]).length;
  (view.projectiles||[]).forEach(function(pr,i){
    var m=mirrorCopy(MIRROR_POOL.projectiles,i,pr);
    m.y=mirrorY(pr.y);
    if(pr.ty!==undefined)m.ty=mirrorY(pr.ty);
    if(pr.target){
      var tp=MIRROR_POOL.projTarget||(MIRROR_POOL.projTarget=[]);
      var t=tp[i]||(tp[i]={});
      t.x=pr.target.x;t.y=mirrorY(pr.target.y);
      m.target=t;
    }
    if(m.tx!==undefined&&m.ty!==undefined)
      m.ang=Math.atan2(m.ty-m.y,m.tx-m.x);
    else if(pr.ang!==undefined)m.ang=-pr.ang;
    out.projectiles[i]=m;
  });
  out.particles=MIRROR_POOL.particlesOut||(MIRROR_POOL.particlesOut=[]);
  out.particles.length=(view.particles||[]).length;
  (view.particles||[]).forEach(function(pa,i){
    var m=mirrorCopy(MIRROR_POOL.particles,i,pa);
    if(pa.y!==undefined)m.y=mirrorY(pa.y);
    if(pa.vy!==undefined)m.vy=-pa.vy;
    if(pa.grav!==undefined)m.grav=-pa.grav;
    if(pa.y1!==undefined)m.y1=mirrorY(pa.y1);
    if(pa.y2!==undefined)m.y2=mirrorY(pa.y2);
    out.particles[i]=m;
  });
  out.floats=MIRROR_POOL.floatsOut||(MIRROR_POOL.floatsOut=[]);
  out.floats.length=(view.floats||[]).length;
  (view.floats||[]).forEach(function(fl,i){
    var m=mirrorCopy(MIRROR_POOL.floats,i,fl);
    if(fl.y!==undefined)m.y=mirrorY(fl.y);
    out.floats[i]=m;
  });
  out.guardians=MIRROR_POOL.guardiansOut||(MIRROR_POOL.guardiansOut=[]);
  out.guardians.length=(view.guardians||[]).length;
  (view.guardians||[]).forEach(function(g,i){
    var m=mirrorCopy(MIRROR_POOL.guardians,i,g);
    if(g.y!==undefined)m.y=mirrorY(g.y);
    out.guardians[i]=m;
  });
  return out;
}
var canvasViews={};
var canvasRectCache={};
if(window.addEventListener)window.addEventListener("resize",function(){
  canvasRectCache={}; BOARD_BG_CACHE={};
});
var TEXT_WIDTH_CACHE={};
function textWidth(c,txt){
  var k=c.font+"|"+txt;
  var w=TEXT_WIDTH_CACHE[k];
  if(w===undefined){
    if(Object.keys(TEXT_WIDTH_CACHE).length>400)TEXT_WIDTH_CACHE={};
    w=TEXT_WIDTH_CACHE[k]=c.measureText(txt).width;
  }
  return w;
}
function fitCanvas(cnv,c,logicalH,bg){
  if(!cnv||!c)return null;
  /* Medir o canvas força layout: cache de 500ms (resize limpa).
     DPR com teto inteligente: 2 no normal (antes 3 — 2,25x mais
     pixels que 2), 1,5 com efeitos reduzidos/qualidade média e
     1,25 se o aparelho estiver sofrendo. A proporção das casas
     não muda; só a resolução interna. */
  /* Medir força layout: cache até resize/layout da arena limpar
     (antes expirava a cada 500ms e forçava layout no meio da luta). */
  var rect=canvasRectCache[cnv.id];
  if(!rect||!rect.width){
    var r=cnv.getBoundingClientRect();
    rect={width:r.width,height:r.height};
    canvasRectCache[cnv.id]=rect;
  }
  if(!rect.width||!rect.height)return null;
  /* 2.37: DPR cheio (teto 2) sempre na Automática — também em
     celular fraco. Só a escolha manual Leve/Mínima do jogador
     reduz (1,5/1,15); efeitos reduzidos não borram mais. */
  var q=(typeof fxVisualLevel==="function")?fxVisualLevel():0;
  var dprCap=q>=2?1.15:q===1?1.5:2;
  var dpr=Math.max(1,Math.min(dprCap,window.devicePixelRatio||1));
  var bw=Math.max(1,Math.round(rect.width*dpr));
  var bh=Math.max(1,Math.round(rect.height*dpr));
  if(cnv.width!==bw)cnv.width=bw;
  if(cnv.height!==bh)cnv.height=bh;
  var scale=Math.min(bw/ARENA_W,bh/logicalH);
  var view={
    scale:scale,
    offsetX:(bw-ARENA_W*scale)/2,
    offsetY:(bh-logicalH*scale)/2,
    cssScale:scale/dpr,
    cssOffsetX:(rect.width-ARENA_W*scale/dpr)/2,
    cssOffsetY:(rect.height-logicalH*scale/dpr)/2,
    logicalH:logicalH
  };
  canvasViews[cnv.id]=view;
  c.setTransform(1,0,0,1,0,0);
  /* Só as margens: o fundo do tabuleiro cobre a área lógica.
     Preencher o canvas inteiro a cada desenho era uma passada
     de rasterização cheia a mais, nos dois tabuleiros. */
  c.fillStyle=bg||"#8fce4e";
  var ox=Math.floor(view.offsetX),oy=Math.floor(view.offsetY);
  var lw=Math.ceil(ARENA_W*scale),lh=Math.ceil(logicalH*scale);
  if(oy>0)c.fillRect(0,0,bw,oy);
  if(oy+lh<bh)c.fillRect(0,oy+lh,bw,bh-oy-lh);
  if(ox>0)c.fillRect(0,oy,ox,lh);
  if(ox+lw<bw)c.fillRect(ox+lw,oy,bw-ox-lw,lh);
  c.setTransform(scale,0,0,scale,view.offsetX,view.offsetY);
  c.imageSmoothingEnabled=true;
  /* Suavização "medium" na cópia por quadro (2.57): "high"
     reamostrava cada sprite com núcleo largo a cada quadro —
     no WebView (sem a GPU do navegador) era custo puro, pois os
     sprites já nascem assados na escala do aparelho com
     qualidade alta uma única vez. DPR e resolução iguais. */
  if("imageSmoothingQuality" in c)c.imageSmoothingQuality="medium";
  /* Sprites assados no tamanho real da tela + folga p/ pop/
     escala de ataque (attack-fx.js: spriteBakeScale). */
  if(typeof BOARD_BAKE_SCALE!=="undefined")
    BOARD_BAKE_SCALE=Math.max(1,Math.min(2,
      Math.ceil(scale*10)/10+0.1));
  return view;
}

/* Ajusta a altura lógica da arena do jogador ao espaço real da tela
   (celular em pé ganha cenário acima/abaixo do tabuleiro), sem
   distorcer. No PvP dividido a arena do jogador é mais baixa. */
function layoutBattleArena(){
  canvasRectCache={};
  var wrap=$("arenaWrap");
  if(!wrap||!wrap.clientWidth||!wrap.clientHeight)return;
  if(G&&G.mode==="coop"){
    /* Mapa único do Cooperativo: altura lógica fixa e simétrica,
       para os dois lotes caberem sem achatar as casas. */
    if(ARENA_H!==COOP_MAP_H||BY!==542)layoutCoopArena();
    G.hero.x=HERO_X;G.hero.y=HERO_Y;
    return;
  }
  var h=Math.round(ARENA_W*wrap.clientHeight/wrap.clientWidth);
  h=Math.max(410,Math.min(1450,h));
  if(h===ARENA_H&&CH===100)return;
  layoutArena(h);
  if(G){G.hero.x=HERO_X;G.hero.y=HERO_Y;}
}
var DECOR=[];
(function(){
  var spots=[[170,45],[300,40],[450,48],[580,42],[700,220],[705,420],[700,560],[180,678],[330,682],[480,676],[610,680],[28,180],[26,520],[700,110],[30,660]];
  spots.forEach(function(s,i){DECOR.push({x:s[0],y:s[1],s:0.8+((i*37)%10)/22,kind:i%3});});
})();
function roundRectOn(c,x,y,w,h,r){
  c.beginPath();
  c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);
  c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();
}
function roundRect(x,y,w,h,r){roundRectOn(ctx,x,y,w,h,r);}
/* Sprites pré-escalados: a arte oficial é grande (475px+) e era
   reduzida a cada unidade/inimigo/quadro. Agora cada dex+tamanho
   vira um canvas pequeno uma vez e o quadro só copia. */
var SPRITE_CACHE={}, SPRITE_CACHE_N=0;
function spriteFor(dex,dw,filter){
  var bucket=Math.max(16,Math.round(dw/8)*8);
  var scale=(typeof spriteBakeScale==="function")?spriteBakeScale():2;
  var key=dex+"|"+bucket+"|"+(filter||"")+"|"+scale;
  var hit=SPRITE_CACHE[key];
  if(hit)return hit;
  var im=imgFor(dex);
  if(!im.complete||!im.naturalWidth)return null;
  var cv=document.createElement("canvas");
  cv.width=Math.max(2,Math.round(bucket*scale));
  cv.height=Math.max(2,Math.round(bucket*scale*im.naturalHeight/im.naturalWidth));
  var cc=cv.getContext("2d");
  cc.imageSmoothingEnabled=true;
  if(filter&&"filter" in cc)cc.filter=filter;
  cc.drawImage(im,0,0,cv.width,cv.height);
  if(SPRITE_CACHE_N>140){SPRITE_CACHE={};SPRITE_CACHE_N=0;}
  SPRITE_CACHE[key]=cv; SPRITE_CACHE_N++;
  return cv;
}
function drawPokemonOn(c,x,y,w,dex,opts){
  opts=opts||{};
  /* Batalha: Pokémon DE FRENTE, grande na casa, contorno/brilho
     e flash (js/anim-sprites.js) — imóvel parado, animado só no
     ataque/caminhada. Vale para todas as espécies. Sem opts.front
     (menus/coleção), segue a arte oficial simples abaixo. */
  if(opts.front&&typeof drawFrontPokemon==="function"&&
     drawFrontPokemon(c,x,y,w,dex,opts))
    return;
  var im=imgFor(dex);
  var bob=Math.sin(opts.wob||0)*3;
  c.save();c.translate(x,y+bob);
  if(opts.tilt)c.rotate(Math.sin(opts.wob||0)*0.05);
  c.fillStyle="rgba(0,0,0,.22)";
  c.beginPath();c.ellipse(0,w*0.44,w*0.36,w*0.1,0,0,6.29);c.fill();
  if(im.complete&&im.naturalWidth>0){
    /* Artes muito horizontais (Moltres) ganham escala própria para
       ocupar a casa; o resto desenha no tamanho pedido. */
    var dw=w*artScale(dex);
    var h=dw*im.naturalHeight/im.naturalWidth;
    var sprite=spriteFor(dex,dw,opts.filter||null);
    /* Sombra de canvas (shadowBlur) é cara: só no brilho especial
       e em qualidade cheia; a sombra elíptica no chão já dá o
       volume nos demais casos. */
    if(opts.glow&&!(typeof fxReduced==="function"&&fxReduced())){
      c.save();c.globalAlpha=0.30;c.fillStyle=opts.glow;
      c.beginPath();c.ellipse(0,0,dw*0.62,h*0.62,0,0,6.29);c.fill();
      c.restore();
    }
    if(sprite)c.drawImage(sprite,-dw/2,-h/2,dw,h);
    else{
      if(opts.filter&&"filter" in c)c.filter=opts.filter;
      c.drawImage(im,-dw/2,-h/2,dw,h);
      if("filter" in c)c.filter="none";
    }
    if(opts.flash>0){
      c.globalAlpha=Math.min(0.75,opts.flash*5);
      c.fillStyle="#fff";
      c.beginPath();c.arc(0,0,w*0.42,0,6.29);c.fill();
      c.globalAlpha=1;
    }
  }else{
    c.font=Math.round(w*0.7)+"px Nunito,sans-serif";c.textAlign="center";
    c.fillText(opts.fallback||"❓",0,w*0.25);
  }
  c.restore();
}
function drawPokemon(x,y,w,dex,opts){drawPokemonOn(ctx,x,y,w,dex,opts);}

/* Símbolo do nível de fusão ao redor da unidade, igual às
   referências: círculo (1) → folha (2) → triângulo (3) →
   losango (4) → escudo (5) → hexágono (6) → heptágono com
   coroa (7). Sem número: o nível se identifica só pela forma,
   grande e com contorno bem grosso (drawUnitPlatform). */
function fusionFramePath(c,x,y,stage,rx,ry){
  var f=fusionShape(stage), i, a;
  c.beginPath();
  if(f.level===1){c.ellipse(x,y,rx,ry,0,0,6.29);return;}
  if(f.leaf){ /* folha/gota: ponta no topo-direita, base redonda */
    c.moveTo(x+rx*0.72,y-ry*0.92);
    c.bezierCurveTo(x+rx*0.95,y-ry*0.10,x+rx*0.55,y+ry*0.95,x-rx*0.28,y+ry*0.92);
    c.bezierCurveTo(x-rx*1.02,y+ry*0.88,x-rx*1.0,y-ry*0.55,x-rx*0.18,y-ry*0.88);
    c.bezierCurveTo(x+rx*0.22,y-ry*1.02,x+rx*0.52,y-ry*1.0,x+rx*0.72,y-ry*0.92);
    c.closePath();return;
  }
  if(f.level===3){ /* triângulo arredondado apontando para baixo */
    var pts=[[x-rx*0.98,y-ry*0.78],[x+rx*0.98,y-ry*0.78],[x,y+ry*1.02]];
    roundedPolyPath(c,pts,Math.min(rx,ry)*0.34);return;
  }
  if(f.diamond){
    roundedPolyPath(c,[[x,y-ry*1.02],[x+rx,y],[x,y+ry*1.02],[x-rx,y]],
      Math.min(rx,ry)*0.22);return;
  }
  if(f.shield){ /* escudo: topo reto, lados descendo para a ponta */
    c.moveTo(x-rx*0.92,y-ry*0.86);
    c.lineTo(x+rx*0.92,y-ry*0.86);
    c.bezierCurveTo(x+rx*0.94,y-ry*0.05,x+rx*0.72,y+ry*0.62,x,y+ry*1.02);
    c.bezierCurveTo(x-rx*0.72,y+ry*0.62,x-rx*0.94,y-ry*0.05,x-rx*0.92,y-ry*0.86);
    c.closePath();return;
  }
  /* hexágono (6) e heptágono (7): polígono arredondado, vértice
     no topo, como nas referências. */
  var pts2=[];
  for(i=0;i<f.sides;i++){
    a=-Math.PI/2+i*2*Math.PI/f.sides;
    pts2.push([x+Math.cos(a)*rx,y+Math.sin(a)*ry]);
  }
  roundedPolyPath(c,pts2,Math.min(rx,ry)*0.20);
}
function roundedPolyPath(c,pts,r){
  var n=pts.length,i;
  for(i=0;i<n;i++){
    var prev=pts[(i+n-1)%n], cur=pts[i], next=pts[(i+1)%n];
    var v1=[cur[0]-prev[0],cur[1]-prev[1]], v2=[next[0]-cur[0],next[1]-cur[1]];
    var l1=Math.hypot(v1[0],v1[1])||1, l2=Math.hypot(v2[0],v2[1])||1;
    var rr=Math.min(r,l1/2,l2/2);
    var p1=[cur[0]-v1[0]/l1*rr,cur[1]-v1[1]/l1*rr];
    var p2=[cur[0]+v2[0]/l2*rr,cur[1]+v2[1]/l2*rr];
    if(i===0)c.moveTo(p1[0],p1[1]);else c.lineTo(p1[0],p1[1]);
    c.quadraticCurveTo(cur[0],cur[1],p2[0],p2[1]);
  }
  c.closePath();
}
function drawGuardiansOn(c,guardians,heroX,heroY,time){
  (guardians||[]).forEach(function(g,gi){
    var gx=heroX-52-gi*26, gy=heroY-24;
    c.save();
    drawUnitPlatform(c,gx,gy+6,80,68,"heroi",0,time,{noSeal:true,colorKey:g.supreme?"146-supreme-fury":"146-fury"});
    /* Guardião parado = imóvel; anima só no disparo (g.atk),
       com o sprite de Fúria do Moltres. */
    var gAtk=(typeof attackAnimState==="function")
      ?attackAnimState(g,time):null;
    var gAnim=attackAnimTransform(gAtk);
    drawPokemonOn(c,gx+gAnim.x,gy+gAnim.y,
      78*(1+(g.pop||0)*0.25)*gAnim.scale,146,
      {front:true,state:"idle",time:time,seed:g.seed||0,fallback:"🔥",
       chibiKey:g.supreme?"146-supreme-fury":"146-fury",tilt:gAnim.tilt,
       squashX:gAnim.squashX,squashY:gAnim.squashY,flash:gAnim.flash,
       atk:gAtk?gAtk.p:null,
       rim:"rgba(255,150,40,.9)",
       facing:gAtk?Math.atan2(gAtk.dy||0,gAtk.dx||0):-Math.PI/2,
       filter:"saturate(1.6) brightness(1.12)",
       glow:"rgba(255,150,40,.9)"});
    c.font="900 12px Nunito,sans-serif";c.textAlign="center";
    c.lineWidth=3.5;c.strokeStyle="rgba(0,0,0,.65)";
    var gtxt=g.swift?"🦅 veloz":"🦅 guardião";
    c.strokeText(gtxt,gx,gy-42);c.fillStyle="#ffd93c";
    c.fillText(gtxt,gx,gy-42);
    c.restore();
  });
}
/* Professor do Zapdos: aliado temporário ao lado do herói, sem
   ocupar casa e sem atacar. Sprite pequeno do Zapdos com 🎓 e o
   contador de cargas bancadas; some ao expirar (as cargas ficam
   guardadas e voltam quando ele ressurgir). */
function drawProfessorOn(c,zapdos,heroX,heroY,time){
  if(!zapdos||!zapdos.professorActive)return;
  var px=heroX+58, py=heroY-16;
  c.save();
  drawUnitPlatform(c,px,py+8,72,60,"heroi",0,time,
    {noSeal:true,colorKey:"145-megawatt"});
  drawPokemonOn(c,px,py,64,145,
    {front:true,state:"idle",time:time,seed:7,fallback:"⚡",
     chibiKey:"145-megawatt",rim:"rgba(56,189,248,.95)",
     facing:-Math.PI/2,glow:"rgba(56,189,248,.85)"});
  c.font="900 12px Nunito,sans-serif";c.textAlign="center";
  c.lineWidth=3.5;c.strokeStyle="rgba(0,0,0,.65)";
  var txt="🎓 ⚡"+(zapdos.professorCharges||0);
  c.strokeText(txt,px,py-38);c.fillStyle="#ffe94d";
  c.fillText(txt,px,py-38);
  c.restore();
}
function drawHeroOn(c,hero,time){
  if(!hero)return;
  /* plataforma do herói já está na camada estática (2.37) */
  if(hero.abilityReady){
    c.strokeStyle="rgba(255,201,60,"+(0.6+Math.sin(time*6)*0.35)+")";
    c.lineWidth=4;
    c.beginPath();c.arc(hero.x,hero.y-4,54+Math.sin(time*6)*3,0,6.29);
    c.stroke();
  }
  if(hero.aura){
    c.strokeStyle=hero.aura;c.lineWidth=4;
    c.beginPath();c.ellipse(hero.x,hero.y+36,48,14,0,0,6.29);c.stroke();
  }
  var heroW=(hero.aura?124:112)*(1+(hero.pop||0)*0.25);
  var hAnim=attackAnimTransform(hero.atk||null);
  drawPokemonOn(c,hero.x+hAnim.x,hero.y-10+hAnim.y,heroW*hAnim.scale,hero.atk&&hero.atk.p<0.6?(hero.dex===10001?10002:hero.dex===644?10003:hero.dex):hero.dex,
    {front:true,state:"idle",time:time,seed:3,flash:hAnim.flash,
     tilt:hAnim.tilt,squashX:hAnim.squashX,squashY:hAnim.squashY,
     atk:hero.atk?hero.atk.p:null,fallback:"⭐",
     rim:rarityPlatform("heroi").rim,
     facing:hero.atk?Math.atan2(hero.atk.dy||0,hero.atk.dx||0):-Math.PI/2});
}
function drawAlignmentLinesOn(c,geo,by,lines,time){
  (lines||[]).forEach(function(line){
    var g2={BX:geo.BX,BY:by,CW:geo.CW,CH:geo.CH};
    var first=cellCenterGeo(g2,line.cells[0].c,line.cells[0].r);
    var last=cellCenterGeo(g2,line.cells[line.cells.length-1].c,
      line.cells[line.cells.length-1].r);
    var off=line.dir==="h"?30:0;
    c.save();
    c.strokeStyle=line.dir==="h"
      ?"rgba(242,114,184,"+(0.55+Math.sin(time*6)*0.25)+")"
      :"rgba(139,92,246,"+(0.55+Math.sin(time*6)*0.25)+")";
    c.lineWidth=line.size>=5?16:12;c.lineCap="round";
    c.beginPath();c.moveTo(first.x,first.y+off);
    c.lineTo(last.x,last.y+off);c.stroke();
    c.strokeStyle="rgba(255,255,255,.85)";c.lineWidth=3;
    c.beginPath();c.moveTo(first.x,first.y+off);
    c.lineTo(last.x,last.y+off);c.stroke();
    c.restore();
  });
}
/* Vínculo Magnético bem visível: casa vinculada ganha contorno
   ciano brilhante e um raio elétrico (ciano por fora, amarelo no
   meio, branco no centro) liga cada par de Magnemites vizinhos,
   com nó luminoso no meio do feixe. Desenhado DEPOIS das unidades
   para não sumir atrás dos sprites, mas só nas bordas entre as
   casas, sem tampar os rostos. O raio treme de leve (8 quadros/s)
   e pulsa; a unidade em si continua imóvel parada. */
var ENGINEER_NODE_SPRITE=null,ENGINEER_NODE_BS=0;
function engineerNodeSprite(){
  var bs=(typeof spriteBakeScale==="function")?spriteBakeScale():2;
  if(ENGINEER_NODE_SPRITE&&ENGINEER_NODE_BS===bs)return ENGINEER_NODE_SPRITE;
  var cv=document.createElement("canvas");
  cv.width=Math.ceil(34*bs);cv.height=Math.ceil(34*bs);
  var c=cv.getContext("2d");
  c.scale(bs/2,bs/2);
  var g=c.createRadialGradient(34,34,0,34,34,34);
  g.addColorStop(0,"rgba(254,240,138,.95)");
  g.addColorStop(0.45,"rgba(250,204,21,.55)");
  g.addColorStop(1,"rgba(250,204,21,0)");
  c.fillStyle=g;c.beginPath();c.arc(34,34,34,0,6.29);c.fill();
  c.fillStyle="#fef08a";
  c.beginPath();c.arc(34,34,7,0,6.29);c.fill();
  ENGINEER_NODE_SPRITE=cv;ENGINEER_NODE_BS=bs;return cv;
}
function drawEngineerLinksOn(c,geo,view,time){
  var byCell={}, linked={};
  (view.units||[]).forEach(function(u){
    if(u.species!==undefined&&isEngineerSpecies(u.species))
      byCell[(u.owner||"player")+":"+u.c+","+u.r]=u;
  });
  var pairs=[];
  Object.keys(byCell).forEach(function(k){
    var u=byCell[k];
    [[1,0],[0,1]].forEach(function(dir){
      var nb=byCell[(u.owner||"player")+":"+(u.c+dir[0])+","+(u.r+dir[1])];
      if(nb){pairs.push([u,nb]);linked[k]=u;
        linked[(nb.owner||"player")+":"+nb.c+","+nb.r]=nb;}
    });
  });
  if(!pairs.length)return 0;
  function ctr(u){
    var by=u.owner==="partner"&&geo.coop?geo.partnerBY:geo.BY;
    return cellCenterGeo({BX:geo.BX,BY:by,CW:geo.CW,CH:geo.CH},u.c,u.r);
  }
  c.save();c.lineCap="round";c.lineJoin="round";
  /* contorno ciano da casa vinculada */
  Object.keys(linked).forEach(function(k){
    var u=linked[k];
    var by=u.owner==="partner"&&geo.coop?geo.partnerBY:geo.BY;
    c.strokeStyle="rgba(34,211,238,"+(0.75+Math.sin(time*6+u.c*2+u.r)*0.2)+")";
    c.lineWidth=5;
    roundRectOn(c,geo.BX+u.c*geo.CW+3,by+u.r*geo.CH+3,geo.CW-6,geo.CH-6,16);
    c.stroke();
    c.strokeStyle="rgba(165,243,252,.9)";c.lineWidth=1.8;
    roundRectOn(c,geo.BX+u.c*geo.CW+6,by+u.r*geo.CH+6,geo.CW-12,geo.CH-12,13);
    c.stroke();
  });
  var tick=Math.floor(time*8);
  pairs.forEach(function(pair,pi){
    var a=ctr(pair[0]), b=ctr(pair[1]);
    /* feixe entre as bordas das casas, na altura do corpo */
    var ax=a.x+(b.x-a.x)*0.30, ay=a.y-6+(b.y-a.y)*0.30;
    var bx=b.x-(b.x-a.x)*0.30, by2=b.y-6-(b.y-a.y)*0.30;
    var dx=bx-ax, dy=by2-ay, len=Math.sqrt(dx*dx+dy*dy)||1;
    var nx=-dy/len, ny=dx/len;
    var pts=[[ax,ay]];
    for(var i=1;i<5;i++){
      var t=i/5;
      var seed=Math.sin((tick+1)*(pi*7+i*13)+i*91)*43758.5453;
      var jitter=(seed-Math.floor(seed)-0.5)*16;
      pts.push([ax+dx*t+nx*jitter, ay+dy*t+ny*jitter]);
    }
    pts.push([bx,by2]);
    var pulse=0.8+Math.sin(time*9+pi*2.1)*0.2;
    [[11,"rgba(34,211,238,"+(0.38*pulse)+")"],
     [5.5,"rgba(250,204,21,"+(0.95*pulse)+")"],
     [2.2,"rgba(255,255,255,.98)"]].forEach(function(layer){
      c.strokeStyle=layer[1];c.lineWidth=layer[0];
      c.beginPath();c.moveTo(pts[0][0],pts[0][1]);
      for(var j=1;j<pts.length;j++)c.lineTo(pts[j][0],pts[j][1]);
      c.stroke();
    });
    /* nós luminosos nas pontas e no meio do feixe */
    [[ax,ay,5],[bx,by2,5],[(ax+bx)/2,(ay+by2)/2,6.5]].forEach(function(n){
      var nd=n[2]*5.2;
      c.drawImage(engineerNodeSprite(),n[0]-nd/2,n[1]-nd/2,nd,nd);
    });
  });
  c.restore();
  return pairs.length;
}
/* Entidades das habilidades do herói: barril elétrico bloqueando
   o caminho (com barra de HP), poça do frasco, Guardião Espectral
   acompanhando o primeiro monstro, lacaio ao lado do herói e
   contador de Almas. Vale jogador, oponente espelhado e os dois
   lotes do cooperativo. */
function drawHeroFxOn(c,heroFx,heroX,heroY,time,geo){
  if(!heroFx)return;
  c.save();
  (heroFx.traps||[]).forEach(function(trap){
    c.fillStyle=trap.kind==="blastoise"
      ?"rgba(56,150,248,.35)":"rgba(74,222,128,.35)";
    c.beginPath();c.ellipse(trap.x,trap.y+8,52,20,0,0,6.29);c.fill();
    c.strokeStyle=trap.kind==="blastoise"
      ?"rgba(125,211,252,.9)":"rgba(123,240,168,.9)";
    c.lineWidth=2.5;
    c.beginPath();c.ellipse(trap.x,trap.y+8,52,20,0,0,6.29);c.stroke();
    c.font="24px Nunito,sans-serif";c.textAlign="center";
    c.fillText("🧪",trap.x,trap.y-6);
  });
  if(heroFx.barrel){
    var b=heroFx.barrel;
    c.fillStyle="rgba(0,0,0,.25)";
    c.beginPath();c.ellipse(b.x,b.y+30,34,10,0,0,6.29);c.fill();
    c.strokeStyle="rgba(255,233,77,"+(0.65+Math.sin(time*7)*0.3)+")";
    c.lineWidth=3.5;
    c.beginPath();c.ellipse(b.x,b.y+4,42,38,0,0,6.29);c.stroke();
    c.font="52px Nunito,sans-serif";c.textAlign="center";
    c.fillText("🛢️",b.x,b.y+20);
    c.font="900 13px Nunito,sans-serif";
    c.lineWidth=3.5;c.strokeStyle="rgba(0,0,0,.65)";
    c.strokeText("⚡",b.x,b.y-26);c.fillStyle="#ffe94d";
    c.fillText("⚡",b.x,b.y-26);
    var bw=64,bx=b.x-bw/2,by=b.y-46;
    c.fillStyle="rgba(0,0,0,.55)";
    roundRectOn(c,bx,by,bw,9,4);c.fill();
    c.fillStyle="#ffe94d";
    roundRectOn(c,bx+1,by+1,Math.max(0,(bw-2)*(b.hpFrac||0)),7,3);c.fill();
  }
  if(heroFx.lich){
    var l=heroFx.lich;
    c.strokeStyle="rgba(201,184,255,"+(0.6+Math.sin(time*6)*0.3)+")";
    c.lineWidth=3.5;
    c.beginPath();c.ellipse(l.x,l.y,52,46,0,0,6.29);c.stroke();
    drawPokemonOn(c,l.x,l.y-6,86,94,
      {front:true,state:"idle",time:time,seed:11,fallback:"👻",
       rim:"rgba(201,184,255,.95)",facing:-Math.PI/2,
       filter:"saturate(1.3) brightness(1.08)",
       glow:"rgba(167,139,250,.9)"});
    c.font="900 12px Nunito,sans-serif";c.textAlign="center";
    c.lineWidth=3.5;c.strokeStyle="rgba(0,0,0,.65)";
    c.strokeText("👻 Guardião",l.x,l.y-52);
    c.fillStyle="#e9e2ff";c.fillText("👻 Guardião",l.x,l.y-52);
  }
  if(heroFx.lacaio){
    var lac=heroFx.lacaio;
    drawUnitPlatform(c,lac.x,lac.y+8,80,68,"heroi",lac.stage,time,
      {noSeal:true,colorKey:String(lac.dex)});
    drawPokemonOn(c,lac.x,lac.y-4,76,lac.dex,
      {front:true,state:"idle",time:time,seed:5,fallback:"🐉",
       rim:"rgba(201,184,255,.9)",facing:-Math.PI/2,
       glow:"rgba(167,139,250,.8)"});
    c.font="900 12px Nunito,sans-serif";c.textAlign="center";
    c.lineWidth=3.5;c.strokeStyle="rgba(0,0,0,.65)";
    c.strokeText("🐉 lacaio",lac.x,lac.y-46);
    c.fillStyle="#e9e2ff";c.fillText("🐉 lacaio",lac.x,lac.y-46);
  }
  if(heroFx.ashCompanion){
    var comp=heroFx.ashCompanion;
    drawUnitPlatform(c,comp.x,comp.y+8,80,68,"heroi",comp.stage,time,
      {noSeal:true,colorKey:String(comp.dex)});
    drawPokemonOn(c,comp.x,comp.y-4,76,comp.dex,
      {front:true,state:"idle",time:time,seed:7,fallback:"🤝",
       rim:"rgba(255,201,60,.95)",facing:-Math.PI/2,
       glow:"rgba(255,201,60,.8)"});
  }
  if(heroFx.heroId==="zekrom"&&geo){
    (heroFx.zekromCells||[]).forEach(function(cell){
      var zctr=cellCenterGeo(geo,cell.c,cell.r);
      c.strokeStyle="rgba(56,189,248,.95)";c.lineWidth=4;
      c.beginPath();c.ellipse(zctr.x,zctr.y+26,46,16,0,0,6.29);c.stroke();
      c.font="22px Nunito,sans-serif";c.textAlign="center";
      c.fillText("⚡",zctr.x+36,zctr.y-34);
    });
  }
  if(heroFx.heroId==="ash"){
    if(heroFx.ashCell&&geo){
      var actr=cellCenterGeo(geo,heroFx.ashCell.c,heroFx.ashCell.r);
      c.strokeStyle="rgba(255,201,60,.95)";c.lineWidth=4;
      c.beginPath();c.ellipse(actr.x,actr.y+26,44,15,0,0,6.29);c.stroke();
      c.font="22px Nunito,sans-serif";c.textAlign="center";
      c.fillText("🧢",actr.x+34,actr.y-34);
    }
    if((heroFx.ashCharges||0)>0){
      c.font="900 14px Nunito,sans-serif";c.textAlign="center";
      c.lineWidth=3.5;c.strokeStyle="rgba(0,0,0,.65)";
      var atxt="🔥 "+heroFx.ashCharges+" Moral";
      c.strokeText(atxt,heroX,heroY-72);
      c.fillStyle="#ffe9a8";c.fillText(atxt,heroX,heroY-72);
    }
  }
  if(heroFx.heroId==="dragonite"&&(heroFx.souls||0)>0){
    c.font="900 14px Nunito,sans-serif";c.textAlign="center";
    c.lineWidth=3.5;c.strokeStyle="rgba(0,0,0,.65)";
    var stxt="👻 "+heroFx.souls+" Almas";
    c.strokeText(stxt,heroX,heroY-72);
    c.fillStyle="#e9e2ff";c.fillText(stxt,heroX,heroY-72);
  }
  c.restore();
}
/* Sprite do Zapdos carregado: com cargas iguais ao nível de
   fusão ele troca para a sprite eletrificada (olhos ciano
   brilhando, arcos e orbes), como o Tesla carregado da
   referência; ao descarregar volta à normal. Se for a forma
   Megawatt do talento 15, usa a variante Megawatt carregada
   (bobinas visíveis), para a forma continuar distinguível. */
function zapdosViewCharged(u){
  if(!u||u.species===undefined||typeof isZapdosSpecies!=="function"||
     !isZapdosSpecies(u.species))return false;
  var max=u.zapdosMaxCharges||(typeof fusionLevel==="function"
    ?fusionLevel(u.stage):1);
  return !!u.zapdosCharged||(u.zapdosCharges||0)>=max;
}
function zapdosChargedChibiKey(u){
  if(!zapdosViewCharged(u))return null;
  return u.chibiKey==="145-megawatt"
    ?"145-megawatt-charged":"145-charged";
}
function xerneasChibiKey(u){
  if(!u||!u.oracle)return null;
  if(u.chibiKey==="716-union")return null; /* União tem prioridade */
  return "716-oracle";
}
/* Sprites de estado do Mewtwo: só Incremento = forma dourada
   de meditação (halo + orbes); só interseção/Harmonia = forma
   da cruz de luz rosa-violeta; os dois juntos = a mesma forma
   da cruz, mas amarela/dourada (2.06, pedido de Jefferson).
   Ao expirar o Incremento, volta a cruz normal se ainda
   estiver no cruzamento 5+3. O estado vence temporariamente a
   forma de talento (Nirvana/Mega Y), que volta ao expirar/sair
   da cruz. Os campos increment/harmony já vêm em todas as
   visões: jogador, bot, espelho online e parceiro do coop. */
function mewtwoStateChibiKey(u){
  if(!u||u.species===undefined||typeof isMonkSpecies!=="function"||
     !isMonkSpecies(u.species))return null;
  if(u.increment&&u.harmony)return "150-harmony-gold";
  if(u.increment)return "150-increment";
  if(u.harmony)return "150-harmony";
  return null;
}
/* Sprites de estado do Moltres (2.10, pedido de Jefferson):
   cercado pelos quatro lados (Fúria) = forma de ritual, crista
   erguida e chamas branco-quentes; cercado com 20 almas (15 com
   talento) = forma demoníaca de chamas roxas/escuras e chifres,
   que vence a forma cercada. Perdeu um vizinho, a Fúria apaga e
   ele volta à forma normal mesmo com as almas guardadas. Os
   campos fury/superior já vêm em todas as visões: jogador, bot,
   espelho online e parceiro do cooperativo. */
/* Forma do Genesect pelas peças (2.42): 14 = Reforçado,
   20 = Supremo. Vale em todas as visões (genesectParts já vem
   no snapshot do jogador, bot, espelho e parceiro). */
function genesectStateChibiKey(u){
  if(!u||u.species===undefined||typeof isGenesectSpecies!=="function"||
     !isGenesectSpecies(u.species)||u.mimeCopy)return null;
  return genesectForm(u.genesectParts||0).chibiKey;
}
function moltresStateChibiKey(u){
  if(!u||u.species===undefined||typeof isFurySpecies!=="function"||
     !isFurySpecies(u.species))return null;
  /* Talento máximo (2.38) branco-dourado mantido cercado (2.43):
     Fúria e 20 almas têm formas próprias com halo. */
  var supreme=!!(u.moltresSupreme||u.chibiKey==="146-supreme"||
    u.chibiKey==="146-supreme-fury"||u.chibiKey==="146-supreme-demon");
  return moltresFormChibiKey(supreme,!!u.fury,!!u.superior);
}
function drawXerneasSpiritsOn(c,state,x,y){
  if(!state||!state.inDeck)return;
  var parts=[];
  if(state.spirits>0)parts.push("✨ "+state.spirits+"/40");
  if(state.gift)parts.push("DÁDIVA");
  if(state.critBuff)parts.push("🌿 CRÍTICO+");
  if(state.critDebuff)parts.push("CRÍTICO−");
  if(state.rateDebuff)parts.push("🔥 LENTO");
  if(!parts.length)return;
  var txt=parts.join(" · ");
  c.save();
  c.font="900 12px Nunito,sans-serif";c.textAlign="center";
  var w=textWidth(c,txt)+18;
  c.fillStyle="rgba(6,60,35,.88)";
  roundRectOn(c,x-w/2,y-78,w,19,9);c.fill();
  c.strokeStyle="rgba(126,231,135,.95)";c.lineWidth=1.6;
  roundRectOn(c,x-w/2,y-78,w,19,9);c.stroke();
  c.fillStyle="#d9f99d";c.fillText(txt,x,y-64.5);
  c.restore();
}
function drawGiratinaShadowsOn(c,state,time){
  if(!state||!state.shadows)return;
  state.shadows.forEach(function(sh){
    c.save();c.globalAlpha=0.78;
    c.strokeStyle="rgba(168,85,247,.95)";c.lineWidth=3;
    c.beginPath();c.ellipse(sh.x,sh.y+34,42,11,0,0,6.29);c.stroke();
    drawPokemonOn(c,sh.x,sh.y,104,487,
      {front:true,state:"idle",time:time,seed:sh.sourceC||0,
       chibiKey:"487-shadow",atk:sh.atk?sh.atk.p:null,
       fallback:"👻",facing:-Math.PI/2});
    c.restore();
  });
}
function drawPhoenixParticlesOn(c,state,x,y){
  if(!state||!state.inDeck||!(state.particles>0))return;
  var txt="🔥 "+state.particles;
  c.save();c.font="900 12px Nunito,sans-serif";c.textAlign="center";
  var w=textWidth(c,txt)+18;
  c.fillStyle="rgba(69,26,3,.88)";
  roundRectOn(c,x-w/2,y-98,w,19,9);c.fill();
  c.strokeStyle="rgba(251,146,60,.95)";c.lineWidth=1.6;
  roundRectOn(c,x-w/2,y-98,w,19,9);c.stroke();
  c.fillStyle="#fed7aa";c.fillText(txt,x,y-84.5);c.restore();
}
function unitPlatformColorKey(u){
  return genesectStateChibiKey(u)||moltresStateChibiKey(u)||mewtwoStateChibiKey(u)||
    xerneasChibiKey(u)||zapdosChargedChibiKey(u)||
    (u.chibiKey&&u.chibiKey!=="122"&&u.chibiKey!=="81"?u.chibiKey:
    (u.species!==undefined&&SPECIES[u.species]&&
    SPECIES[u.species].masterOnly)?"6-legendary"
    :(u.species!==undefined&&isFurySpecies(u.species)&&u.fury)?
    "146-fury":String(u.dex));
}
/* Camada estática do tabuleiro (2.37): fundo + plataformas das
   unidades e do herói pré-renderizados num canvas só, refeito
   apenas quando a composição muda (invocar/fundir/selecionar/
   forma). Por quadro vira UM drawImage em vez de fundo + 16
   plataformas com overdraw — mesma imagem final. Desde a 2.57
   assada na escala real do aparelho (era 2x lógico reduzido a
   cada quadro: 3,4 Mpx de origem p/ 1,1 Mpx de tela). */
var BOARD_STATIC_CACHE={};
function boardStaticLayer(geo,phase,view,renderScale){
  var h=2166136261;
  function mix(n){h^=(n|0);h=Math.imul(h,16777619);}
  function mixStr(str){str=String(str||"");
    for(var i=0;i<str.length;i++)mix(str.charCodeAt(i));}
  mix(geo.H);mix(geo.BY);mix(geo.partnerBY||0);
  mix(geo.coop?1:0);mix(geo.mirrored?1:0);
  mixStr(phase&&phase.bg&&phase.bg[0]);mixStr(phase&&phase.path);
  (view.units||[]).forEach(function(u){
    mix(u.c*8+u.r);mix(u.species||0);mix(u.stage||0);
    mix(u.owner==="partner"?1:0);mixStr(unitPlatformColorKey(u));
    mix(view.selected&&u.owner!=="partner"&&
      view.selected.c===u.c&&view.selected.r===u.r?1:0);
  });
  if(view.hero){mix(view.hero.dex||0);mix(view.hero.x);mix(view.hero.y);}
  if(view.partnerHero){mix(view.partnerHero.dex||0);
    mix(view.partnerHero.x);mix(view.partnerHero.y);}
  var rs=boardRasterScale(renderScale);
  var key=(view.boardId||"board")+"|"+(h>>>0)+"|"+rs;
  var hit=BOARD_STATIC_CACHE[key];
  if(hit)return hit;
  if(typeof document==="undefined")return null;
  var cv=document.createElement("canvas");
  cv.width=Math.ceil(748*rs);cv.height=Math.ceil((geo.H+28)*rs);
  var c=cv.getContext("2d");
  c.scale(rs,rs);c.translate(14,14);
  c.drawImage(boardBackground(geo,phase,renderScale),-14,-14,748,geo.H+28);
  (view.units||[]).forEach(function(u){
    var unitBY=u.owner==="partner"&&geo.coop?geo.partnerBY:geo.BY;
    var ctr=cellCenterGeo({BX:geo.BX,BY:unitBY,CW:geo.CW,CH:geo.CH},u.c,u.r);
    drawUnitPlatform(c,ctr.x,ctr.y,geo.CW,geo.CH,
      (u.species!==undefined&&SPECIES[u.species])
        ?SPECIES[u.species].rarity:"comum",u.stage,0,
      {scale:(u.owner!=="partner"&&view.selected&&
          view.selected.c===u.c&&view.selected.r===u.r)?1.02:1,
       colorKey:unitPlatformColorKey(u)});
  });
  if(view.partnerHero&&geo.coop)
    drawUnitPlatform(c,view.partnerHero.x,view.partnerHero.y+2,112,100,
      "heroi",0,0,{noSeal:true,colorKey:String(view.partnerHero.dex)});
  if(view.hero)
    drawUnitPlatform(c,view.hero.x,view.hero.y+2,112,100,
      "heroi",0,0,{noSeal:true,colorKey:String(view.hero.dex)});
  /* teto: jogador + espelho + coop cabem; resto despeja */
  if(Object.keys(BOARD_STATIC_CACHE).length>6)BOARD_STATIC_CACHE={};
  BOARD_STATIC_CACHE[key]=cv;
  return cv;
}
var FURY_GLOW_SPRITE=null,FURY_GLOW_BS=0;
function furyGlowSprite(){
  var bs=(typeof spriteBakeScale==="function")?spriteBakeScale():2;
  if(FURY_GLOW_SPRITE&&FURY_GLOW_BS===bs)return FURY_GLOW_SPRITE;
  var cv=document.createElement("canvas");
  cv.width=Math.ceil(116*bs);cv.height=Math.ceil(100*bs);
  var c=cv.getContext("2d");
  c.scale(bs/2,bs/2);
  var g=c.createRadialGradient(116,100,16,116,100,116);
  g.addColorStop(0,"rgba(255,150,40,.34)");
  g.addColorStop(0.65,"rgba(255,90,20,.16)");
  g.addColorStop(1,"rgba(255,90,20,0)");
  c.fillStyle=g;c.fillRect(0,0,232,200);
  FURY_GLOW_SPRITE=cv;FURY_GLOW_BS=bs;return cv;
}
var HP_BAR_POOL=[];
function drawBoard(c,geo,view,renderScale){
  var phase=view.phase, time=view.time||0;
  c.save();
  if(view.shake>0)c.translate(rand(-view.shake,view.shake),rand(-view.shake,view.shake));
  var staticLayer=boardStaticLayer(geo,phase,view,renderScale);
  if(staticLayer)c.drawImage(staticLayer,-14,-14,748,geo.H+28);
  else c.drawImage(boardBackground(geo,phase,renderScale),-14,-14,748,geo.H+28);
  /* Portais de nascimento: no Cooperativo, um em cima (parceiro,
     descendo) e um embaixo (jogador, subindo). */
  drawPortalOn(c,geo.portalX,geo.portalY,time,false);
  if(geo.coop)drawPortalOn(c,geo.portalX,geo.partnerPortalY,time,true);
  /* Cantos do Sacrifício Ígneo nos dois lotes do Cooperativo. */
  drawMoltresCornersOn(c,geo,geo.BY,view.moltres,
    (view.units||[]).filter(function(u){return u.owner!=="partner";}));
  if(geo.coop)drawMoltresCornersOn(c,geo,geo.partnerBY,view.partnerMoltres,
    (view.units||[]).filter(function(u){return u.owner==="partner";}));
  /* Articuno: nevasca/gelo no lote e no caminho de cada um. */
  drawArticunoOverlayOn(c,geo,geo.BY,geo.path,geo.segs,geo.pathLen,
    view.articuno,time);
  if(geo.coop)drawArticunoOverlayOn(c,geo,geo.partnerBY,geo.partnerPath,
    geo.partnerSegs,geo.partnerPathLen,view.partnerArticuno,time);
  /* Guardiões aliados ao lado do herói de cada lote. */
  drawGuardiansOn(c,view.guardians,geo.heroX,geo.heroY,time);
  if(geo.coop)drawGuardiansOn(c,view.partnerGuardians,
    geo.partnerHeroX,geo.partnerHeroY,time);
  drawXerneasSpiritsOn(c,view.xerneas,geo.heroX,geo.heroY);
  if(geo.coop)drawXerneasSpiritsOn(c,view.partnerXerneas,
    geo.partnerHeroX,geo.partnerHeroY);
  drawGiratinaShadowsOn(c,view.giratina,time);
  if(geo.coop)drawGiratinaShadowsOn(c,view.partnerGiratina,time);
  drawPhoenixParticlesOn(c,view.phoenix,geo.heroX,geo.heroY);
  if(geo.coop)drawPhoenixParticlesOn(c,view.partnerPhoenix,
    geo.partnerHeroX,geo.partnerHeroY);
  drawProfessorOn(c,view.zapdos,geo.heroX,geo.heroY,time);
  if(geo.coop)drawProfessorOn(c,view.partnerZapdos,
    geo.partnerHeroX,geo.partnerHeroY,time);
  drawHeroFxOn(c,view.heroFx,geo.heroX,geo.heroY,time,geo);
  if(geo.coop)drawHeroFxOn(c,view.partnerHeroFx,
    geo.partnerHeroX,geo.partnerHeroY,time);
  /* Seleção (toque/clique): SEM faixa nem texto descritivo — só o
     destaque da casa, o círculo de curto alcance quando houver e
     o contorno colorido dos alvos válidos de fusão/troca/bênção.
     Texto de alvo só aparece ARRASTANDO (abaixo), que é quando o
     jogador precisa confirmar onde vai soltar. */
  if(view.selected&&view.selectedInfo){
    var sctr=cellCenterGeo(geo,view.selected.c,view.selected.r);
    if(view.selectedInfo.shortRange>0){
      c.fillStyle="rgba(255,255,255,.14)";
      c.beginPath();c.arc(sctr.x,sctr.y,view.selectedInfo.shortRange,0,6.29);c.fill();
      c.strokeStyle="rgba(255,255,255,.75)";c.lineWidth=2.5;c.setLineDash([8,7]);
      c.beginPath();c.arc(sctr.x,sctr.y,view.selectedInfo.shortRange,0,6.29);c.stroke();c.setLineDash([]);
    }
    (view.units||[]).forEach(function(o){
      if(o.owner==="partner")return;
      if(o.c===view.selected.c&&o.r===view.selected.r)return;
      /* Celebi selecionado: toda carta sem coroa pode receber +1.
         Abra: troca com diferente da mesma forma. Fusão normal:
         só a MESMA carta na mesma forma. */
      var isBless=view.selectedInfo.bless&&o.stage<FUSION_MAX-1;
      var isCopy=!isBless&&view.selectedInfo.harlequin&&
        o.species!==view.selectedInfo.species&&
        !(isMimicSpecies(o.species)&&o.stage===view.selectedInfo.stage)&&
        (o.stage===view.selectedInfo.stage||
         (view.selectedInfo.copyLower&&o.stage<view.selectedInfo.stage));
      var isMimic=!isBless&&!isCopy&&
        o.species!==view.selectedInfo.species&&
        (view.selectedInfo.mimic||isMimicSpecies(o.species))&&
        o.stage===view.selectedInfo.stage&&o.stage<FUSION_MAX-1;
      var isSwap=!isBless&&!isCopy&&!isMimic&&view.selectedInfo.swap&&
        o.species!==view.selectedInfo.species&&o.stage===view.selectedInfo.stage;
      var isMerge=!isBless&&!isCopy&&!isSwap&&(isMimic||
        (o.species===view.selectedInfo.species&&
        o.stage===view.selectedInfo.stage&&o.stage<FUSION_MAX-1));
      if(!isBless&&!isCopy&&!isSwap&&!isMerge)return;
      c.strokeStyle=isBless?"#4cc96f":isCopy?"#f272b8":isSwap?"#a78bfa":"#ffc93c";c.lineWidth=4;
      roundRectOn(c,geo.BX+o.c*geo.CW+5,geo.BY+o.r*geo.CH+5,geo.CW-10,geo.CH-10,15);c.stroke();
    });
  }
  /* Arrastar: fusão em dourado, troca do Abra em roxo, Bênção do
     Celebi em verde e qualquer outro destino (casa vazia inclusive)
     em vermelho — carta não se move livremente; soltar fora
     cancela e ela volta. */
  if(view.drag&&view.drag.active&&view.drag.hoverCell){
    var hc=view.drag.hoverCell;
    var hcol=view.drag.hoverKind==="merge"?"#ffc93c":
             view.drag.hoverKind==="swap"?"#a78bfa":
             view.drag.hoverKind==="bless"?"#4cc96f":view.drag.hoverKind==="copy"?"#f272b8":"#fb7185";
    c.save();
    c.fillStyle=view.drag.hoverKind==="merge"?"rgba(255,201,60,.30)":
                view.drag.hoverKind==="swap"?"rgba(167,139,250,.32)":
                view.drag.hoverKind==="bless"?"rgba(76,201,111,.34)":view.drag.hoverKind==="copy"?"rgba(242,114,184,.34)":"rgba(251,113,133,.22)";
    roundRectOn(c,geo.BX+hc.c*geo.CW+3,geo.BY+hc.r*geo.CH+3,geo.CW-6,geo.CH-6,15);c.fill();
    c.strokeStyle=hcol;c.lineWidth=5;
    roundRectOn(c,geo.BX+hc.c*geo.CW+4,geo.BY+hc.r*geo.CH+4,geo.CW-8,geo.CH-8,15);c.stroke();
    var hlabel=view.drag.hoverLabel||
      (view.drag.hoverKind==="merge"?"SOLTE P/ FUNDIR ✨":
       view.drag.hoverKind==="swap"?"SOLTE P/ TROCAR 🔮":
       view.drag.hoverKind==="bless"?"SOLTE P/ SUBIR +1 ⏰":view.drag.hoverKind==="copy"?"SOLTE P/ COPIAR 🃏":"NÃO FUNDE");
    c.font="900 15px Nunito,sans-serif";c.textAlign="center";
    c.lineWidth=4;c.strokeStyle="rgba(0,0,0,.65)";
    var hx=geo.BX+hc.c*geo.CW+geo.CW/2, hy=geo.BY+hc.r*geo.CH+22;
    c.strokeText(hlabel,hx,hy);c.fillStyle=hcol;c.fillText(hlabel,hx,hy);
    c.restore();
  }
  /* Heróis dos dois lotes (parceiro em cima, jogador embaixo). */
  var hero=view.hero;
  if(geo.coop)drawHeroOn(c,view.partnerHero,time);
  drawHeroOn(c,hero,time);
  /* Sincronia Mental do Mewtwo nos dois lotes. */
  if(geo.coop)drawAlignmentLinesOn(c,geo,geo.partnerBY,view.partnerLines,time);
  drawAlignmentLinesOn(c,geo,geo.BY,view.lines,time);

  (view.debuffCircles||[]).forEach(function(cell){
    var circleBY=cell.owner==="partner"&&geo.coop?geo.partnerBY:geo.BY;
    var cctr=cellCenterGeo({BX:geo.BX,BY:circleBY,CW:geo.CW,CH:geo.CH},
      cell.c,cell.r);
    c.save();
    c.strokeStyle=cell.kind==="curse"?"#c084fc":"#f0abfc";
    c.lineWidth=4;c.setLineDash([9,6]);
    c.beginPath();c.ellipse(cctr.x,cctr.y+28,48,20,0,0,6.29);c.stroke();
    c.setLineDash([]);
    drawEmojiOn(c,cell.kind==="curse"?"🟣":"⭕",cctr.x,cctr.y+28,18);
    c.restore();
  });
  /* Pokémon no tabuleiro */
  (view.units||[]).forEach(function(u){
    var unitBY=u.owner==="partner"&&geo.coop?geo.partnerBY:geo.BY;
    var ctr=cellCenterGeo({BX:geo.BX,BY:unitBY,CW:geo.CW,CH:geo.CH},u.c,u.r);
    var isDragSource=u.owner!=="partner"&&view.drag&&view.drag.active&&
      view.drag.fromC===u.c&&view.drag.fromR===u.r;
    if(isDragSource)c.globalAlpha=0.35;
    c.fillStyle="rgba(0,0,0,.18)";
    c.beginPath();c.ellipse(ctr.x,ctr.y+38,38,10,0,0,6.29);c.fill();
    if(u.owner!=="partner"&&view.selected&&
       view.selected.c===u.c&&view.selected.r===u.r){
      c.strokeStyle="#ffffff";c.lineWidth=4;
      roundRectOn(c,geo.BX+u.c*geo.CW+4,unitBY+u.r*geo.CH+4,geo.CW-8,geo.CH-8,16);c.stroke();
    }
    if(u.aura){
      c.strokeStyle=u.aura;c.lineWidth=4;
      c.beginPath();c.ellipse(ctr.x,ctr.y+40,42,11,0,0,6.29);c.stroke();
    }
    var furyAnim=furyFormAnim(view.boardId+"-"+(u.owner||"player"),u,time);
    if(furyAnim.amount>0.01){
      /* Forma de Fúria: brilho quente atrás da casa + brasas nas
         bordas; asas/crista/cauda são desenhadas junto do sprite,
         abaixo. A intensidade acompanha a transição da forma. */
      c.save();
      var pulse=(0.22+Math.sin(time*6)*0.05)*furyAnim.amount;
      c.globalAlpha=Math.min(1,pulse*3.2);
      c.drawImage(furyGlowSprite(),ctr.x-58,ctr.y-52,116,100);
      c.globalAlpha=1;
      /* brasas: sobem pelas laterais e apagam no topo */
      for(var ei=0;ei<(fxReduced()?3:10);ei++){
        var side=ei%2?1:-1;
        var rise=((time*0.55+ei*0.37)%1);
        var ex=ctr.x+side*(40+((ei*13)%9))+Math.sin(time*7+ei*2.1)*3;
        var ey=ctr.y+34-rise*72;
        var er=2.6-rise*1.5;
        c.globalAlpha=(1-rise)*0.9;
        c.fillStyle=ei%3?"#ffb03c":"#ffd93c";
        c.beginPath();c.arc(ex,ey,Math.max(0.8,er),0,6.29);c.fill();
      }
      c.globalAlpha=1;
      /* linguinhas de chama só nos cantos inferiores da casa */
      [-1,1].forEach(function(side){
        var bx=ctr.x+side*42, by=ctr.y+40;
        var fh=17+Math.sin(time*10+side)*4;
        c.fillStyle="rgba(255,123,60,.9)";
        c.beginPath();
        c.moveTo(bx-6,by);
        c.quadraticCurveTo(bx-7,by-fh*0.45,bx,by-fh);
        c.quadraticCurveTo(bx+7,by-fh*0.45,bx+6,by);
        c.quadraticCurveTo(bx,by+4,bx-6,by);
        c.fill();
      });
      c.restore();
    }
    /* Forma transformada atrás do corpo (asas/crista/cauda), com a
       explosão da transformação por cima do brilho da casa. */
    drawFuryForm(c,ctr,u,time,furyAnim.amount);
    drawFuryBurst(c,ctr,time,furyAnim.burst);
    var isGiratina=u.species!==undefined&&
      typeof isGiratinaSpecies==="function"&&isGiratinaSpecies(u.species);
    var w=((u.aura?90:82)+u.stage*2.5)*(geo.coop?0.86:1)*(1+0.16*furyAnim.amount)*(u.superior?1.18:1)*(u.iceKing?1.14:1)*(1+(u.pop||0)*0.18);
    if(isGiratina)w*=1.22;
    w=Math.min(w,geo.CW*(geo.coop?0.94:1.02));
    var uAnim=attackAnimTransform(u.atk||null);
    if(uAnim.flash>0.02){
      c.save();c.globalAlpha=uAnim.flash*0.55;
      c.fillStyle="#ffffff";
      c.beginPath();c.arc(ctr.x+uAnim.x,ctr.y-10+uAnim.y,w*0.46,0,6.29);c.fill();
      c.restore();
    }
    /* Corpo da forma: erguido, maior e dourado (cores quentes
       intensas + brilho dourado), bem diferente do Moltres normal. */
    drawPokemonOn(c,ctr.x+uAnim.x,ctr.y-10-7*furyAnim.amount+uAnim.y,
      w*uAnim.scale,u.dex,
      {front:true,state:"idle",time:time,seed:u.c+u.r*2,
       chibiKey:u.lord?"169-lord":genesectStateChibiKey(u)||moltresStateChibiKey(u)||mewtwoStateChibiKey(u)||xerneasChibiKey(u)||zapdosChargedChibiKey(u)||
         (u.chibiKey&&u.chibiKey!=="122"?u.chibiKey:
         (u.species!==undefined&&SPECIES[u.species]&&
         SPECIES[u.species].masterOnly)?"6-legendary"
         :(u.species!==undefined&&isFurySpecies(u.species)&&
           furyAnim.amount>=0.5)?moltresFormChibiKey(!!u.moltresSupreme,true,!!u.superior):null),
       tilt:uAnim.tilt,squashX:uAnim.squashX,squashY:uAnim.squashY,
       atk:u.frozen?null:(u.atk?u.atk.p:null),fallback:u.fallback||"❓",
       rim:rarityPlatform((u.species!==undefined&&SPECIES[u.species])
         ?SPECIES[u.species].rarity:"comum").rim,
       /* de frente, plantado na plataforma; vira para o alvo ao
          atacar, parceiro do coop olha para baixo */
       facing:u.atk?Math.atan2(u.atk.dy||0,u.atk.dx||0)
         :(u.owner==="partner"?Math.PI/2:-Math.PI/2),
       filter:u.superior?"saturate(1.25) brightness(1.05) contrast(1.08)":
         furyAnim.amount>0.35?
         "saturate(1.75) brightness(1.14) contrast(1.08) hue-rotate(-8deg)":null,
       glow:u.superior?"rgba(168,85,247,.95)":
         furyAnim.amount>0.1?"rgba(255,170,40,.95)":null});
    if(furyAnim.amount>0.5&&(u.formId==="chama"||u.formId==="fenix")){
      /* Forma de talento continua reconhecível DENTRO da Fúria:
         anel da cor da aura na base + selo próprio no canto —
         círculo laranja (Chama Eterna) ou losango vermelho-sol
         (Fênix Solar). */
      c.save();
      c.strokeStyle=u.aura||"#ff7b3c";c.lineWidth=4;
      c.beginPath();c.ellipse(ctr.x,ctr.y+40,46,12,0,0,6.29);c.stroke();
      var tx2=ctr.x-geo.CW/2+15,ty2=ctr.y+geo.CH/2-15;
      c.fillStyle=u.formId==="chama"?"#c2410c":"#9f1239";
      c.strokeStyle="#fff";c.lineWidth=2;
      c.beginPath();
      if(u.formId==="chama")c.arc(tx2,ty2,10,0,6.29);
      else{c.moveTo(tx2,ty2-11);c.lineTo(tx2+11,ty2);c.lineTo(tx2,ty2+11);
        c.lineTo(tx2-11,ty2);c.closePath();}
      c.fill();c.stroke();
      c.font="900 11px Nunito,sans-serif";c.textAlign="center";
      c.fillStyle="#fff";
      c.fillText(u.formId==="chama"?"∞":"☀",tx2,ty2+4);
      c.restore();
    }
    /* suporte em campo: anel dourado na base; buffado: ✨ discreto;
       alinhado: 🔗 com o tamanho da linha */
    if(u.isSupport){
      c.strokeStyle="rgba(255,217,60,"+(0.65+Math.sin(time*5)*0.3)+")";c.lineWidth=3.5;
      c.beginPath();c.ellipse(ctr.x,ctr.y+40,46,12,0,0,6.29);c.stroke();
    }
    if(u.buffed){
      drawEmojiOn(c,"✨",ctr.x+geo.CW/2-16,ctr.y-geo.CH/2+14,16);
    }
    if(u.blessFx){
      /* Bênção do Tempo: anel verde/rosa + folhas/relógio girando. */
      c.save();
      c.strokeStyle="rgba(76,201,111,"+(0.8+Math.sin(time*8)*0.2)+")";
      c.lineWidth=4.5;
      c.beginPath();c.ellipse(ctr.x,ctr.y-2,52,47,0,0,6.29);c.stroke();
      c.strokeStyle="rgba(242,114,184,.9)";c.lineWidth=2.5;
      c.beginPath();c.ellipse(ctr.x,ctr.y-2,57,52,0,0,6.29);c.stroke();
      for(var bi=0;bi<6;bi++){
        var ba=time*2.6+bi/6*6.283;
        drawEmojiOn(c,bi%2?"🍃":"⏰",ctr.x+Math.cos(ba)*50,ctr.y-8+Math.sin(ba)*44,17);
      }
      c.restore();
    }else if(u.species!==undefined&&isBlessSpecies(u.species)){
      c.font="900 13px Nunito,sans-serif";c.textAlign="center";
      c.lineWidth=3.5;c.strokeStyle="rgba(0,0,0,.6)";
      c.strokeText("⏰+1",ctr.x-geo.CW/2+22,ctr.y-geo.CH/2+20);
      c.fillStyle="#7bf0a8";c.fillText("⏰+1",ctr.x-geo.CW/2+22,ctr.y-geo.CH/2+20);
    }
    if(u.debuffCurse||u.debuffCharm||u.debuffStun){
      c.save();
      var dIcon=u.debuffStun?"💫":u.debuffCurse?"🔮":"✨";
      c.strokeStyle=u.debuffCurse?"rgba(168,85,247,.9)":u.debuffStun?"rgba(94,234,212,.9)":"rgba(240,171,252,.9)";
      c.lineWidth=3.5;c.beginPath();c.ellipse(ctr.x,ctr.y-2,54,49,0,0,6.29);c.stroke();
      drawEmojiOn(c,dIcon,ctr.x-geo.CW/2+16,ctr.y-geo.CH/2+14,17);
      c.restore();
    }
    if(u.xatuIn>0){
      /* Maldição do Xatu bem visível (pedido dele): aura roxa
         pulsante + contagem regressiva sobre a carta, sem
         partículas caras — duas elipses e uma plaquinha. */
      var pulse=0.5+0.5*Math.sin(time*7);
      var urgent=u.xatuIn<=1.05;
      c.save();
      c.strokeStyle="rgba(168,85,247,"+(0.55+pulse*0.45)+")";
      c.lineWidth=urgent?6:4.5;
      c.beginPath();c.ellipse(ctr.x,ctr.y-2,55+pulse*3,50+pulse*3,0,0,6.29);c.stroke();
      c.strokeStyle="rgba(216,180,254,"+(0.35+pulse*0.4)+")";
      c.lineWidth=2.5;
      c.beginPath();c.ellipse(ctr.x,ctr.y-2,62+pulse*4,57+pulse*4,0,0,6.29);c.stroke();
      c.fillStyle="rgba(88,28,135,.92)";
      var pillW=74,pillH=26,pillX=ctr.x-pillW/2,pillY=ctr.y-geo.CH/2-4;
      c.beginPath();
      if(c.roundRect)c.roundRect(pillX,pillY,pillW,pillH,13);
      else c.rect(pillX,pillY,pillW,pillH);
      c.fill();
      c.strokeStyle=urgent?"#f0abfc":"rgba(216,180,254,.95)";
      c.lineWidth=2;c.stroke();
      c.font="900 16px Nunito,sans-serif";c.textAlign="center";
      c.fillStyle="#ffffff";
      c.fillText("🦉 −"+(u.xatuDemote||1)+" · "+Math.ceil(u.xatuIn)+"s",
        ctr.x,pillY+18);
      c.restore();
    }
    if(u.debuffBlue||u.debuffRedWeak){
      /* Bolinha azul/vermelha pequena em cima da carta, permanente
         até fundir. Se tiver os dois efeitos, as duas aparecem. */
      c.save();
      var balls=[];
      if(u.debuffBlue)balls.push("#2563eb");
      if(u.debuffRedWeak)balls.push("#dc2626");
      balls.forEach(function(col,bi){
        var bx=ctr.x+(bi-(balls.length-1)/2)*22;
        var by=ctr.y-geo.CH/2+13;
        c.fillStyle=col;
        c.beginPath();c.arc(bx,by,8,0,6.29);c.fill();
        c.strokeStyle="#ffffff";c.lineWidth=2;
        c.beginPath();c.arc(bx,by,8,0,6.29);c.stroke();
        c.fillStyle="rgba(255,255,255,.9)";
        c.beginPath();c.arc(bx-2.5,by-3,2.4,0,6.29);c.fill();
      });
      c.restore();
    }
    if(u.aegislashAwakened){
      c.save();drawEmojiOn(c,"✨",ctr.x-geo.CW/2+16,ctr.y-geo.CH/2+16,16);
      c.restore();
    }
    if(u.ravenStacks>0){
      c.save();c.font="900 13px Nunito,sans-serif";c.textAlign="center";
      var rTxt="🐦‍⬛ "+u.ravenStacks;
      var rw=textWidth(c,rTxt)+12;
      c.fillStyle="rgba(46,16,101,.9)";
      roundRectOn(c,ctr.x-rw/2,ctr.y+geo.CH/2-24,rw,20,10);c.fill();
      c.fillStyle="#fff";c.fillText(rTxt,ctr.x,ctr.y+geo.CH/2-10);
      c.restore();
    }
    if(u.mimeCopy){
      /* Cópia do Mr. Mime: só um coringa bem pequeno no canto
         superior direito, sem texto (1.89). */
      var copyX=ctr.x+geo.CW/2-14, copyY=ctr.y-geo.CH/2+14;
      c.save();
      c.fillStyle="rgba(88,28,135,.88)";
      c.strokeStyle="rgba(249,168,212,.95)";c.lineWidth=1.6;
      c.beginPath();c.arc(copyX,copyY,10,0,6.29);c.fill();c.stroke();
      drawEmojiOn(c,"🃏",copyX,copyY,12);
      c.restore();
    }
    if(u.genesectParts>0){
      /* Peças instaladas: só o número pequeno no canto. */
      var pTxt="🔩 "+u.genesectParts;
      c.save();c.font="900 13px Nunito,sans-serif";c.textAlign="center";
      var pw=textWidth(c,pTxt)+14;
      c.fillStyle=u.genesectBuff?"rgba(8,145,178,.94)":"rgba(30,27,75,.9)";
      roundRectOn(c,ctr.x-pw/2,ctr.y-geo.CH/2+3,pw,19,9);c.fill();
      c.strokeStyle="rgba(103,232,249,.95)";c.lineWidth=1.6;
      roundRectOn(c,ctr.x-pw/2,ctr.y-geo.CH/2+3,pw,19,9);c.stroke();
      c.fillStyle="#cffafe";c.fillText(pTxt,ctr.x,ctr.y-geo.CH/2+17);
      c.restore();
    }
    if(u.moltresSupreme&&(u.fury||u.superior)){
      /* Dentro da Fúria/demoníaca, o talento máximo continua
         reconhecível: anel dourado pulsante na base. */
      c.save();
      c.strokeStyle="rgba(245,158,11,"+(0.75+Math.sin(time*6)*0.25)+")";
      c.lineWidth=4.5;
      c.beginPath();c.ellipse(ctr.x,ctr.y+42,50,13,0,0,6.29);c.stroke();
      c.restore();
    }
    if(u.giratinaMarked||u.giratinaMarks>0||u.giratinaOrigin||u.giratinaTwilight){
      c.save();
      if(u.giratinaMarked){
        c.strokeStyle="rgba(216,180,254,"+(0.8+Math.sin(time*8)*0.2)+")";
        c.lineWidth=4;c.beginPath();
        c.ellipse(ctr.x,ctr.y-2,54,49,0,0,6.29);c.stroke();
        drawEmojiOn(c,"👻",ctr.x-geo.CW/2+15,ctr.y-geo.CH/2+13,16);
      }
      if(u.giratinaMarks>0){
        var gTxt="👻 "+u.giratinaMarks;
        c.font="900 11px Nunito,sans-serif";c.textAlign="center";
        var gW=Math.max(48,textWidth(c,gTxt)+14);
        c.fillStyle="rgba(46,16,101,.88)";
        roundRectOn(c,ctr.x-gW/2,ctr.y-geo.CH/2+3,gW,17,8);c.fill();
        c.strokeStyle="rgba(216,180,254,.95)";c.lineWidth=1.6;
        roundRectOn(c,ctr.x-gW/2,ctr.y-geo.CH/2+3,gW,17,8);c.stroke();
        c.fillStyle="#ede9fe";c.fillText(gTxt,ctr.x,ctr.y-geo.CH/2+15.5);
      }
      c.restore();
    }
    if(u.phoenixEgg){
      c.save();
      c.strokeStyle="rgba(251,146,60,"+(0.75+Math.sin(time*6)*0.25)+")";
      c.lineWidth=3.5;c.beginPath();
      c.ellipse(ctr.x,ctr.y+38,42,11,0,0,6.29);c.stroke();
      drawEmojiOn(c,"🥚",ctr.x-geo.CW/2+15,ctr.y-geo.CH/2+13,15);
      c.restore();
    }
    if(u.species!==undefined&&isEngineerSpecies(u.species)){
      var engBadges=[];
      if(u.engineerShield>0)engBadges.push("🛡️");
      if(u.engineerArea)engBadges.push("🔥");
      if(u.engineerRate)engBadges.push("⚡");
      if(engBadges.length){
        c.font="15px Nunito,sans-serif";c.textAlign="center";
        c.fillText(engBadges.join(""),ctr.x-geo.CW/2+20,ctr.y-geo.CH/2+20);
      }
    }
    if(u.species!==undefined&&isZapdosSpecies(u.species)){
      /* Cargas do Zapdos: pílula discreta no topo da casa;
         carregado ganha anel dourado/ciano e selo próprio. */
      var zMax=u.zapdosMaxCharges||fusionLevel(u.stage);
      var zCharges=u.zapdosCharges||0;
      var zCharged=!!u.zapdosCharged||zCharges>=zMax;
      c.save();
      if(zCharged){
        c.strokeStyle="rgba(250,204,21,"+(0.8+Math.sin(time*7)*0.2)+")";
        c.lineWidth=4.5;
        c.beginPath();c.ellipse(ctr.x,ctr.y-2,54,49,0,0,6.29);c.stroke();
        c.strokeStyle="rgba(56,189,248,.9)";c.lineWidth=2.5;
        c.beginPath();c.ellipse(ctr.x,ctr.y-2,59,54,0,0,6.29);c.stroke();
      }
      /* Sem texto CARREGADO (1.89): a sprite eletrificada já
         mostra; fica só o contador discreto de cargas. */
      var zTxt="⚡ "+zCharges+"/"+zMax+(u.zapdosExtra?" +":"");
      c.font="900 11px Nunito,sans-serif";c.textAlign="center";
      var zW=Math.max(52,textWidth(c,zTxt)+16);
      var zX=ctr.x-zW/2, zY=ctr.y-geo.CH/2+3;
      c.fillStyle=zCharged?"rgba(69,26,3,.88)":"rgba(30,41,59,.82)";
      roundRectOn(c,zX,zY,zW,17,8);c.fill();
      c.strokeStyle=zCharged?"rgba(250,204,21,.98)":"rgba(125,211,252,.9)";
      c.lineWidth=1.6;roundRectOn(c,zX,zY,zW,17,8);c.stroke();
      c.fillStyle=zCharged?"#ffe94d":"#e0f2fe";
      c.fillText(zTxt,ctr.x,zY+12.5);
      c.restore();
    }
    if(u.celebiFairy){
      c.save();
      if(u.celebiGolden){
        c.strokeStyle="rgba(250,204,21,.95)";c.lineWidth=3.5;
        c.beginPath();c.ellipse(ctr.x,ctr.y-2,52,47,0,0,6.29);c.stroke();
      }
      drawEmojiOn(c,u.celebiGolden?"✨🧚":"🧚",
        ctr.x+geo.CW/2-20,ctr.y-geo.CH/2+16,17);
      c.restore();
    }
    if(u.lord||u.empowered||u.infected){
      c.save();
      if(u.empowered||u.lord){
        c.strokeStyle="rgba(216,180,254,"+(0.75+Math.sin(time*7)*0.25)+")";
        c.lineWidth=u.lord?5:3.5;
        c.beginPath();c.ellipse(ctr.x,ctr.y-2,54,49,0,0,6.29);c.stroke();
      }
      drawEmojiOn(c,u.lord?"👑":u.infected?"🧛":"🩸",
        ctr.x-geo.CW/2+15,ctr.y-geo.CH/2+13,15);
      c.restore();
    }
    if(u.heroBubble){
      /* Bolha do herói épico: círculo translúcido ao redor. */
      c.save();
      c.fillStyle=u.heroBubble==="gengar"
        ?"rgba(167,139,250,.16)":"rgba(125,216,247,.16)";
      c.beginPath();c.ellipse(ctr.x,ctr.y-4,52,48,0,0,6.29);c.fill();
      c.strokeStyle=u.heroBubble==="gengar"
        ?"rgba(201,184,255,.95)":"rgba(189,234,255,.95)";
      c.lineWidth=3;
      c.beginPath();c.ellipse(ctr.x,ctr.y-4,52,48,0,0,6.29);c.stroke();
      c.strokeStyle="rgba(255,255,255,.8)";c.lineWidth=2;
      c.beginPath();c.arc(ctr.x-24,ctr.y-30,13,Math.PI*0.9,Math.PI*1.5);
      c.stroke();
      drawEmojiOn(c,"🫧",ctr.x+geo.CW/2-18,ctr.y-geo.CH/2+16,16);
      c.restore();
    }
    if(u.bossHit){
      c.save();c.font="22px Nunito,sans-serif";c.textAlign="center";
      c.beginPath();c.arc(ctr.x+geo.CW/2-20,ctr.y-geo.CH/2+22,17,0,6.29);
      c.fillStyle="rgba(190,18,60,.88)";c.fill();
      c.strokeStyle="#fda4af";c.lineWidth=2.5;c.stroke();
      drawEmojiOn(c,u.bossHit,ctr.x+geo.CW/2-20,ctr.y-geo.CH/2+22,22);c.restore();
    }
    if((u.frozen||u.sleeping)&&!u.iceFrozen){
      /* Dormindo/congelado: não ataca (Abra após trocar idem). */
      drawEmojiOn(c,"💤",ctr.x,ctr.y-geo.CH/2+17,19);
    }
    /* Marcas dos chefes do Cooperativo: congelado nas pedras de
       gelo (1.86), selo amaldiçoado, baba, meteorito, lição e
       golpe furtivo. */
    if(u.iceFrozen||u.cursed||u.slime||u.meteorMark||u.fusionMark||
       u.assassinMark){
      c.save();
      if(u.iceFrozen){
        /* Bloco de gelo translúcido com cristais sobre a carta. */
        c.fillStyle="rgba(125,211,252,.38)";
        c.beginPath();c.ellipse(ctr.x,ctr.y-4,52,48,0,0,6.29);c.fill();
        c.strokeStyle="rgba(186,230,253,.98)";c.lineWidth=4;
        c.beginPath();c.ellipse(ctr.x,ctr.y-4,52,48,0,0,6.29);c.stroke();
        c.fillStyle="rgba(224,242,254,.95)";
        [[-34,18],[-14,-34],[16,-38],[36,10],[0,30]].forEach(function(pt){
          var px=ctr.x+pt[0],py=ctr.y+pt[1];
          c.beginPath();
          c.moveTo(px,py-13);c.lineTo(px+7,py+6);c.lineTo(px-7,py+6);
          c.closePath();c.fill();
        });
        drawEmojiOn(c,"🧊",ctr.x+geo.CW/2-16,ctr.y+geo.CH/2-18,18);
      }
      if(u.slime){
        c.fillStyle="rgba(249,168,212,.30)";
        c.beginPath();c.ellipse(ctr.x,ctr.y+16,50,26,0,0,6.29);c.fill();
        c.strokeStyle="rgba(249,168,212,.9)";c.lineWidth=3;
        c.beginPath();c.ellipse(ctr.x,ctr.y+16,50,26,0,0,6.29);c.stroke();
      }
      var markTxt=u.meteorMark?"☄️ METEORITO!":
        u.fusionMark?"🎓 FUNDA ESTA!":
        u.cursed?"🔮 SELADO":
        u.assassinMark?"🗡️ ALVO":
        u.iceFrozen?"❄️ CONGELADO":"🍮 BABA";
      var markColor=u.meteorMark?"rgba(124,45,18,.92)":
        u.fusionMark?"rgba(76,29,149,.92)":
        u.cursed?"rgba(59,7,100,.92)":
        u.assassinMark?"rgba(127,29,29,.92)":
        u.iceFrozen?"rgba(8,47,73,.94)":"rgba(131,24,67,.92)";
      c.font="900 12px Nunito,sans-serif";c.textAlign="center";
      var markW=textWidth(c,markTxt)+18;
      c.fillStyle=markColor;
      roundRectOn(c,ctr.x-markW/2,ctr.y-geo.CH/2+2,markW,19,9);c.fill();
      c.strokeStyle="rgba(255,255,255,.85)";c.lineWidth=1.6;
      roundRectOn(c,ctr.x-markW/2,ctr.y-geo.CH/2+2,markW,19,9);c.stroke();
      c.fillStyle="#fff";c.fillText(markTxt,ctr.x,ctr.y-geo.CH/2+15.5);
      c.restore();
    }
    if(u.iceKing){
      /* Marca de Gelo: coroa + anel de cristal + selo do Rei. */
      c.save();
      c.strokeStyle="rgba(56,189,248,"+(0.8+Math.sin(time*7)*0.2)+")";
      c.lineWidth=5;
      c.beginPath();c.ellipse(ctr.x,ctr.y-2,54,49,0,0,6.29);c.stroke();
      c.strokeStyle="rgba(255,255,255,.9)";c.lineWidth=2.5;
      c.beginPath();c.ellipse(ctr.x,ctr.y-2,59,54,0,0,6.29);c.stroke();
      drawEmojiOn(c,"👑",ctr.x,ctr.y-geo.CH/2+16,24);
      c.restore();
    }else if(u.iceSign){
      /* Sinal de Gelo: floco em círculo azul no canto superior
         direito + anel fino — dá para ver quem fundir. */
      c.save();
      c.strokeStyle="rgba(125,211,252,"+(0.65+Math.sin(time*6)*0.3)+")";
      c.lineWidth=3.5;
      c.beginPath();c.ellipse(ctr.x,ctr.y-2,50,45,0,0,6.29);c.stroke();
      var signX=ctr.x+geo.CW/2-17, signY=ctr.y-geo.CH/2+18;
      c.fillStyle="#0369a1";c.strokeStyle="#e0f2fe";c.lineWidth=2.5;
      c.beginPath();c.arc(signX,signY,14,0,6.29);c.fill();c.stroke();
      drawEmojiOn(c,"❄️",signX,signY,17);
      c.restore();
    }
    if(u.swapCd>0){
      c.font="900 14px Nunito,sans-serif";c.textAlign="center";
      c.lineWidth=3.5;c.strokeStyle="rgba(0,0,0,.6)";
      var swapTxt="🔮"+Math.ceil(u.swapCd)+"s";
      c.strokeText(swapTxt,ctr.x+geo.CW/2-24,ctr.y-geo.CH/2+20);
      c.fillStyle="#c4b5fd";c.fillText(swapTxt,ctr.x+geo.CW/2-24,ctr.y-geo.CH/2+20);
    }
    /* Fúria do Moltres: sem texto (1.89), a sprite de Fúria já mostra. */
    if(u.furyNeighbors>0){
      c.font="900 13px Nunito,sans-serif";c.textAlign="center";
      c.lineWidth=3.5;c.strokeStyle="rgba(0,0,0,.6)";
      var furyTxt="🔥+"+u.furyNeighbors;
      c.strokeText(furyTxt,ctr.x-geo.CW/2+22,ctr.y-geo.CH/2+20);
      c.fillStyle="#ffb03c";c.fillText(furyTxt,ctr.x-geo.CW/2+22,ctr.y-geo.CH/2+20);
    }
    if(u.harmony&&!mewtwoStateChibiKey(u)){
      /* Harmonia sem sprite de estado: anel duplo pulsante.
         Com a sprite da cruz (2.02) o anel é redundante. */
      c.save();
      c.strokeStyle="rgba(240,171,252,"+(0.75+Math.sin(time*7)*0.25)+")";
      c.lineWidth=4;
      c.beginPath();c.ellipse(ctr.x,ctr.y-2,50,45,0,0,6.29);c.stroke();
      c.strokeStyle="rgba(255,217,60,.9)";c.lineWidth=2.5;
      c.beginPath();c.ellipse(ctr.x,ctr.y-2,55,50,0,0,6.29);c.stroke();
      c.restore();
    }else if(u.alignH||u.alignV||u.alignSize){
      c.font="900 14px Nunito,sans-serif";c.textAlign="center";
      c.lineWidth=3.5;c.strokeStyle="rgba(0,0,0,.6)";
      var alignTxt=u.alignH?("↔×"+u.alignH):"↕×3";
      c.strokeText(alignTxt,ctr.x-geo.CW/2+24,ctr.y-geo.CH/2+20);
      c.fillStyle=u.alignH?"#f9a8d4":"#c4b5fd";
      c.fillText(alignTxt,ctr.x-geo.CW/2+24,ctr.y-geo.CH/2+20);
    }
    if(u.powerOrbs>0||u.equilibriumSphere||u.increment){
      c.save();
      c.font="900 12px Nunito,sans-serif";c.textAlign="center";
      var monkParts=[];
      if(u.powerOrbs>0)monkParts.push("🔮×"+u.powerOrbs);
      if(u.equilibriumSphere)monkParts.push("⚖️");
      if(!monkParts.length){c.restore();}
      else{
      var monkTxt=monkParts.join(" · ");
      var monkW=textWidth(c,monkTxt)+18;
      c.fillStyle="rgba(59,7,100,.88)";
      roundRectOn(c,ctr.x-monkW/2,ctr.y+geo.CH/2-24,monkW,19,9);c.fill();
      c.strokeStyle="rgba(240,171,252,.95)";c.lineWidth=1.6;
      roundRectOn(c,ctr.x-monkW/2,ctr.y+geo.CH/2-24,monkW,19,9);c.stroke();
      c.fillStyle="#fae8ff";
      c.fillText(monkTxt,ctr.x,ctr.y+geo.CH/2-10.5);
      c.restore();
      }
    }
    /* Oráculo/invocado do Xerneas: sem texto nem selo (1.89) —
       o Oráculo tem sprite própria (716-oracle) e a carta
       invocada não precisa de marca. */
    if(isDragSource)c.globalAlpha=1;
  });
  drawEngineerLinksOn(c,geo,view,time);
  pruneFuryFormAnim(view.boardId+"-player",
    (view.units||[]).filter(function(u){return u.owner!=="partner";}));
  pruneFuryFormAnim(view.boardId+"-partner",
    (view.units||[]).filter(function(u){return u.owner==="partner";}));
  /* unidade arrastada seguindo o dedo/mouse, acima de tudo no tabuleiro */
  if(view.drag&&view.drag.active){
    var du=view.drag;
    c.save();
    c.fillStyle="rgba(0,0,0,.30)";
    c.beginPath();c.ellipse(du.x,du.y+42,40,11,0,0,6.29);c.fill();
    if(du.aura){
      c.strokeStyle=du.aura;c.lineWidth=4;
      c.beginPath();c.ellipse(du.x,du.y+42,46,13,0,0,6.29);c.stroke();
    }
    drawUnitPlatform(c,du.x,du.y,112,100,
      (du.species!==undefined&&SPECIES[du.species])
        ?SPECIES[du.species].rarity:"comum",du.stage,time,
      {scale:1,colorKey:genesectStateChibiKey(du)||moltresStateChibiKey(du)||mewtwoStateChibiKey(du)||xerneasChibiKey(du)||zapdosChargedChibiKey(du)||du.chibiKey||String(du.dex)});
    drawPokemonOn(c,du.x,du.y-8,(du.aura?92:84)+du.stage*2.5,du.dex,
      {front:true,state:"idle",time:time,seed:5,fallback:du.fallback||"❓",
       chibiKey:genesectStateChibiKey(du)||moltresStateChibiKey(du)||mewtwoStateChibiKey(du)||xerneasChibiKey(du)||zapdosChargedChibiKey(du)||du.chibiKey||null,
       facing:-Math.PI/2});
    if(du.iceKing||du.iceSign){
      c.font="22px Nunito,sans-serif";c.textAlign="center";
      c.fillText(du.iceKing?"👑":"❄️",du.x+38,du.y-34);
    }
    c.restore();
  }
  (view.debuffWebs||[]).forEach(function(w){
    var wp=posAtGeo(geo,w.dist||0);
    c.save();c.globalAlpha=0.9;
    drawEmojiOn(c,"🕸️",wp.x,wp.y,26);c.restore();
  });
  (view.debuffPuddles||[]).forEach(function(w){
    var pp=posAtGeo(geo,w.dist||0);
    c.save();c.fillStyle="rgba(132,204,22,.45)";
    c.beginPath();c.ellipse(pp.x,pp.y+8,34,12,0,0,6.29);c.fill();c.restore();
  });
  (view.mimeTraps||[]).forEach(function(trap){
    var tp=posAtGeo(geo,trap.dist||0);
    drawEmojiOn(c,"🎁",tp.x,tp.y,24);
  });
  /* inimigos: primeiro os que acabaram de morrer caindo (só
     visual), depois os vivos andando na direção do caminho */
  if(typeof animTrackDeaths==="function"){
    animTrackDeaths(view.boardId,view.enemies||[],time,geo);
    drawAnimDeathGhosts(c,view.boardId,time);
  }
  var hpBars=HP_BAR_POOL;hpBars.length=0;
  (view.enemies||[]).forEach(function(e){
    var pos=(e.x!==undefined&&e.y!==undefined)?{x:e.x,y:e.y}:posAtGeo(geo,e.dist||0);
    var w=e.size*((e.kind==="boss"||e.kind==="miniboss")?2.7:2.35);
    /* 2.33: nasce DENTRO do portal e sai dele — nos primeiros
       72px do caminho o sprite cresce e ganha opacidade a partir
       do centro do portal (dist=0), em vez de deslizar por trás.
       Vale jogador, espelho do oponente e os dois fluxos do coop,
       pois todos desenham por aqui com a distância do monstro. */
    var emerge=Math.max(0,Math.min(1,(e.dist||0)/72));
    var emerging=emerge<1;
    if(emerging){
      var ease=1-Math.pow(1-emerge,2);
      w*=0.30+0.70*ease;
      c.save();c.globalAlpha=0.25+0.75*ease;
      c.strokeStyle="rgba(196,141,255,.9)";c.lineWidth=3;
      c.beginPath();
      c.ellipse(pos.x,pos.y-2,10+30*ease,14+40*ease,0,0,6.29);
      c.stroke();
    }
    var frostStacks=e.frostStacks!==undefined?e.frostStacks:
      (typeof frostActive==="function"&&frostActive(e,time)?(e.frostStacks||0):0);
    if(frostStacks>0||e.iceShield||(e.iceShieldUntil||0)>time){
      c.save();
      c.strokeStyle=e.iceShield||(e.iceShieldUntil||0)>time
        ?"rgba(125,211,252,.95)":"rgba(56,189,248,.8)";
      c.lineWidth=e.iceShield||(e.iceShieldUntil||0)>time?4.5:3.5;
      c.beginPath();c.ellipse(pos.x,pos.y-2,e.size*1.05,e.size*0.92,0,0,6.29);
      c.stroke();
      drawEmojiOn(c,"❄️",pos.x-e.size*0.72,pos.y-e.size*0.55-6,16);
      c.restore();
    }
    if(geo.coop&&e.side==="partner"){
      /* Monstro do parceiro: anel roxo + 🤝, para saber onde ajudar. */
      c.save();
      c.strokeStyle="rgba(167,139,250,.95)";c.lineWidth=3.5;
      c.setLineDash([7,5]);
      c.beginPath();c.ellipse(pos.x,pos.y-2,e.size*1.08,e.size*0.94,0,0,6.29);
      c.stroke();c.setLineDash([]);
      drawEmojiOn(c,"🤝",pos.x+e.size*0.82,pos.y-e.size*0.72-5,15);
      c.restore();
    }
    drawPokemonOn(c,pos.x,pos.y-4,w,e.dex,
      {front:true,state:"walk",time:time,seed:e.wob||0,
       flash:e.flash||0,fallback:TYPES[e.type]?TYPES[e.type].icon:"❓",
       /* de frente, balanço de caminhada preso à distância
          percorrida e virado para o sentido do fluxo (sobe, desce
          no espelho do PvP e nos dois fluxos do coop) */
       facing:(typeof animEnemyFacing==="function")
         ?animEnemyFacing(geo,e):Math.PI/2,
       phase:(e.dist||0)*0.012+(e.wob||0),
       hurt:Math.max(0,Math.min(1,(e.flash||0)/0.12))});
    var pct=e.hpFrac!==undefined?Math.max(0,Math.min(1,e.hpFrac))
      :Math.max(0,e.hp/e.maxHp);
    if(e.kind==="boss"||e.kind==="miniboss"){
      /* HP do chefe EMBAIXO do sprite dele (2.23, correção de
         Jefferson): só o número formatado (ex.: 6,8MI), acompanhando
         o chefe conforme anda — sem faixa central grande, sem
         nome/barra sobre ele. Vale nos três modos e dos dois
         lados (jogador, oponente espelhado e parceiro desenham
         pelo mesmo caminho). Texto/largura em cache no inimigo:
         só recalcula quando o número formatado muda. */
      if(e.hp!==undefined&&e.hp>0){
        var hpTxt=formatHpShort(e.hp);
        if(e._hpTxt!==hpTxt){
          e._hpTxt=hpTxt;
          c.font="900 21px 'Baloo 2',Nunito,sans-serif";
          e._hpTxtW=textWidth(c,hpTxt);
        }
        var hpHalf=e._hpTxtW/2;
        var hpX=Math.max(hpHalf+8,Math.min(720-hpHalf-8,pos.x));
        /* Embaixo do sprite (sprite ~2,7×size de largura, centrado
           em pos.y-4); perto da borda inferior, sobe só o bastante
           para não cortar, sem tampar o chefe inteiro. */
        var hpY=Math.min(geo.H-12,pos.y+e.size*1.25+18);
        c.font="900 21px 'Baloo 2',Nunito,sans-serif";c.textAlign="center";
        c.lineWidth=5;c.strokeStyle="rgba(0,0,0,.72)";
        c.strokeText(hpTxt,hpX,hpY);
        c.fillStyle=pct>.25?"#fff":"#ff8fa3";
        c.fillText(hpTxt,hpX,hpY);
      }
      /* Placa de habilidade ACIMA do chefe, para nunca sobrepor o
         número de HP embaixo dele. */
      if(e.bossId&&e.abilityShort){
        var flash=(e.abilityFlashUntil||0)>time;
        var abTxt=e.abilityIcon+" "+e.abilityShort+
          (typeof e.nextAbilityAt==="number"
            ?" · "+Math.max(0,Math.ceil(e.nextAbilityAt-time))+"s":" · ativa");
        c.font="900 15px Nunito,sans-serif";c.textAlign="center";
        var abHalf=Math.min(340,textWidth(c,abTxt)/2);
        var abX=Math.max(abHalf+10,Math.min(710-abHalf,pos.x));
        var abY=Math.max(24,pos.y-e.size*1.25-14);
        c.fillStyle=flash?"rgba(190,18,60,.92)":"rgba(30,10,50,.78)";
        roundRectOn(c,abX-abHalf-8,abY-17,(abHalf+8)*2,23,11);c.fill();
        c.strokeStyle=flash?"#fda4af":"rgba(253,164,175,.8)";c.lineWidth=1.8;
        roundRectOn(c,abX-abHalf-8,abY-17,(abHalf+8)*2,23,11);c.stroke();
        c.fillStyle="#fff";c.fillText(abTxt,abX,abY);c.textAlign="left";
      }
    }else{
      /* barras agrupadas (2.37): coletadas e pintadas em 4
         passadas depois dos monstros, em vez de 2 fillRect
         por monstro */
      hpBars.push(pos.x-e.size*0.9,Math.max(12,pos.y-e.size-24),
        e.size*1.8,pct);
    }
    var icons=e.icons!==undefined?e.icons:enemyStatusIcons(e,time);
    if(icons){
      /* Chefe/mini: ícones acima da placa de habilidade, sem
         sobrepor a placa nem o número de HP embaixo do sprite. */
      var iconY=(e.kind==="boss"||e.kind==="miniboss")
        ?Math.max(16,pos.y-e.size*1.25-42)
        :Math.max(16,pos.y-e.size-34);
      drawEmojiOn(c,icons,Math.max(24,Math.min(696,pos.x)),iconY-5,14);
    }
    if(emerging)c.restore();
  });
  if(hpBars.length){
    c.fillStyle="rgba(0,0,0,.45)";c.beginPath();
    for(var hb=0;hb<hpBars.length;hb+=4)
      c.rect(hpBars[hb],hpBars[hb+1],hpBars[hb+2],8);
    c.fill();
    var barColors=["#43d17c","#ffc93c","#ff5d73"];
    for(var bc=0;bc<3;bc++){
      c.fillStyle=barColors[bc];c.beginPath();
      var anyBar=false;
      for(var hb2=0;hb2<hpBars.length;hb2+=4){
        var bp=hpBars[hb2+3];
        if(bp<=0)continue;
        if((bc===0&&bp>.5)||(bc===1&&bp>.25&&bp<=.5)||(bc===2&&bp<=.25)){
          c.rect(hpBars[hb2]+1,hpBars[hb2+1]+1,(hpBars[hb2+2]-2)*bp,6);
          anyBar=true;
        }
      }
      if(anyBar)c.fill();
    }
  }
  /* Projéteis e impactos com forma própria por tipo/lendária. */
  (view.projectiles||[]).forEach(function(pr){drawProjectileFx(c,pr,time);});
  (view.particles||[]).forEach(function(pa){drawParticleFx(c,pa,time);});
  c.globalAlpha=1;
  (view.floats||[]).forEach(function(fl){
    c.globalAlpha=Math.max(0,fl.life);
    c.font="900 "+Math.round(fl.size*1.18)+"px Nunito,sans-serif";
    c.textAlign="center";
    c.lineWidth=5;c.strokeStyle="rgba(43,32,24,.72)";
    if(fl._w===undefined||fl._ws!==fl.size){
      fl._ws=fl.size;fl._w=c.measureText(fl.text).width;
    }
    var flHalf=Math.min(340,fl._w/2);
    var flX=Math.max(flHalf+8,Math.min(720-flHalf-8,fl.x));
    var flY=Math.max(22,Math.min(geo.H-12,fl.y));
    c.strokeText(fl.text,flX,flY);c.fillStyle=fl.color;c.fillText(fl.text,flX,flY);
  });
  c.globalAlpha=1;
  /* Contadores de almas/fusão vivem no dock (2.11): só o número
     sobre a foto da carta embaixo, sem placa no tabuleiro. */
  if(view.paused&&!view.over){
    c.fillStyle="rgba(10,10,35,.55)";c.fillRect(0,0,720,geo.H);
    c.fillStyle="#fff";c.font="800 54px 'Baloo 2',sans-serif";c.textAlign="center";
    c.fillText("⏸ Pausado",360,geo.H/2);
  }
  c.restore();
  if(view.flash>0){
    c.fillStyle="rgba(255,45,80,"+(view.flash*0.5)+")";
    c.fillRect(0,0,720,geo.H);
  }
}

/* Tabuleiro do jogador (estado G). */
function draw(){
  if(!G)return;
  var alignIdx=alignmentSpeciesIdx();
  var supportMulBySpecies={};
  META.deck.forEach(function(di){
    var sm=talentBonuses(di).supportMul;
    if(sm&&sm!==1)supportMulBySpecies[di]=sm;
  });
  var bonusOpts={silenced:G.mode==="pvp"&&window.pvpBossAura?pvpBossAura(G.enemies,G.time).silenced:false,
     alignMul:alignIdx>=0?talentBonuses(alignIdx).alignMul:1,
     supportMulBySpecies:supportMulBySpecies};
  var moltresIdx=furySpeciesIdx();
  if(G.moltres&&moltresIdx>=0)
    Object.assign(bonusOpts,moltresBoardOpts(G.moltres,talentBonuses(moltresIdx),G.time));
  var bonuses=computeBoardBonuses(G.board,G.hero.def,bonusOpts);
  var viewTb=Object.assign({},talentBonuses(giratinaSpeciesIdx()),
    talentBonuses(phoenixSpeciesIdx()),talentBonuses(furySpeciesIdx()));
  var viewShared={};
  var units=Object.keys(G.board).map(function(k){
    var u=G.board[k], disp=speciesDisplay(u.species), b=bonuses[k]||{};
    var tbView=talentBonuses(u.species);
    return Object.assign({c:u.c,r:u.r,species:u.species,stage:u.stage,pop:u.pop,
      dex:disp.form?disp.dex:fusionDex(u.species,u.stage),
      aura:disp.form?disp.form.fx.aura:null,
      formId:disp.form?disp.form.id:null,
      buffed:!!b.buffed,isSupport:!!b.isSupport,alignSize:b.alignSize||0,
      alignH:b.alignH||0,alignV:!!b.alignV,harmony:!!b.harmony,
      fury:!!b.fury,superior:!!b.superior,furyNeighbors:b.furyNeighbors||0,
      talentRows:speciesHasTalents(u.species)?talentUnlockedCount(META.cards[u.species]):null,
      blessFx:(u.blessFxUntil||0)>G.time,mimeCopy:!!u.mimeCopy,chibiKey:battleUnitChibiKey(u,disp,tbView),engineerShield:u.engineerShield||0,engineerArea:G.time<(u.engineerAreaUntil||0),engineerRate:G.time<(u.engineerRateUntil||0),
      iceSign:!!u.iceSign,iceKing:!!u.iceKing,
      lord:!!u.lord,empowered:G.time<(u.empoweredUntil||0),
      infected:G.time<(u.infectedUntil||0),
      powerOrbs:u.powerOrbs||0,
      equilibriumSphere:G.time<(u.equilibriumSphereUntil||0),
      increment:mewtwoIncrementActive(G.mewtwo,G.time),
      zapdosCharges:u.zapdosCharges||0,zapdosMaxCharges:fusionLevel(u.stage),
      zapdosCharged:zapdosIsCharged(u),zapdosExtra:!!u.zapdosExtra,
      oracle:!!u.oracle,invoked:!!u.xerneasInvokedId,
      atk:attackAnimState(u,G.time),
      heroBubble:G.time<(u.heroBubbleUntil||0)?(u.heroBubbleKind||"charizard"):null,
      frozen:(u.frozenUntil||0)>G.time,sleeping:((u.sleepUntil||0)>G.time),
      iceFrozen:!!u.iceFrozen,
      bossHit:(u.bossHitUntil||0)>G.time?(u.bossHitIcon||"👑"):null,
      cursed:(u.cursedUntil||0)>G.time,debuffCurse:(u.curseUntil||0)>G.time,debuffCharm:(u.charmUntil||0)>G.time,debuffStun:(u.stunUntil||0)>G.time,slime:(u.slimeUntil||0)>G.time,xatuIn:u.xatuUntil?Math.max(0,u.xatuUntil-G.time):0,xatuDemote:u.xatuDemote||1,
      meteorMark:(u.meteorMarkUntil||0)>G.time,
      fusionMark:(u.fusionMarkUntil||0)>G.time,
      assassinMark:(u.assassinMarkUntil||0)>G.time,
      swapCd:Math.max(0,(u.swapCdUntil||0)-G.time),
      fallback:TYPES[disp.type].icon},
      battleUnitViewFields(u,G.board,viewTb,G.giratina,G.phoenix,viewShared));
  });
  var selectedInfo=null;
  if(G.selected&&G.board[key(G.selected.c,G.selected.r)]){
    var su=G.board[key(G.selected.c,G.selected.r)], sst=unitStats(su);
    /* Sem texto de seleção: só o necessário para desenhar o
       destaque, o círculo de curto alcance e os contornos de
       fusão/troca/bênção. */
    selectedInfo={stage:su.stage,species:su.species,swap:isSwapSpecies(su.species),
      bless:isBlessSpecies(su.species),mimic:isMimicSpecies(su.species),
      harlequin:isHarlequinSpecies(su.species)&&!su.mimeCopy,
      copyLower:!!talentBonuses(su.species).mimeCopyLower,
      shortRange:sst.shortRange};
  }
  var heroDisp=heroDisplay(G.hero.def);
  var dragView=null;
  if(window.BoardDrag&&BoardDrag&&BoardDrag.active){
    var du2=G.board[key(BoardDrag.fromC,BoardDrag.fromR)];
    if(du2){
      var ddisp=speciesDisplay(du2.species);
      var hover=dragHoverState(BoardDrag);
      dragView={active:true,fromC:BoardDrag.fromC,fromR:BoardDrag.fromR,
        x:BoardDrag.x,y:BoardDrag.y,stage:du2.stage,species:du2.species,
        chibiKey:battleUnitChibiKey(du2,ddisp,talentBonuses(du2.species)),
        dex:ddisp.form?ddisp.dex:fusionDex(du2.species,du2.stage),
        aura:ddisp.form?ddisp.form.fx.aura:null,
        iceSign:!!du2.iceSign,iceKing:!!du2.iceKing,lord:!!du2.lord,
        empowered:G.time<(du2.empoweredUntil||0),
        infected:G.time<(du2.infectedUntil||0),
        powerOrbs:du2.powerOrbs||0,
        equilibriumSphere:G.time<(du2.equilibriumSphereUntil||0),
        increment:mewtwoIncrementActive(G.mewtwo,G.time),
        harmony:!!(bonuses[key(du2.c,du2.r)]||{}).harmony,
        fury:!!(bonuses[key(du2.c,du2.r)]||{}).fury,
        superior:!!(bonuses[key(du2.c,du2.r)]||{}).superior,
        zapdosCharges:du2.zapdosCharges||0,
        zapdosMaxCharges:fusionLevel(du2.stage),
        zapdosCharged:zapdosIsCharged(du2),
        oracle:!!du2.oracle,invoked:!!du2.xerneasInvokedId,
        genesectParts:du2.genesectParts||0,moltresSupreme:!!talentBonuses(du2.species).moltresPulse,
        giratinaMarks:du2.giratinaMarks||0,giratinaMarked:!!du2.giratinaMarked,
        giratinaOrigin:!!du2.giratinaOrigin,giratinaTwilight:!!du2.giratinaTwilight,
        phoenixEgg:!!du2.phoenixEgg,
        fallback:TYPES[ddisp.type].icon,
        hoverCell:hover?hover.cell:null,
        hoverKind:hover?hover.kind:null,hoverLabel:hover?hover.label:null};
    }
  }
  var phase=PHASES[G.themePhase!=null?G.themePhase:G.phase];
  if(G.mode==="coop"){
    /* Mapa único: lote do parceiro em cima + seu lote embaixo,
       monstros dos dois fluxos e projéteis dos dois lados. */
    var coopGeo=coopGeometry();
    var pv=(window.COOP&&COOP.partnerView)?COOP.partnerView():null;
    units.forEach(function(u){u.owner="player";});
    var allUnits=units.concat(pv?pv.units:[]);
    var coopFit=fitCanvas(canvas,ctx,coopGeo.H,phase.bg[1]);
    drawBoard(ctx,coopGeo,{
      boardId:"coop",
      drag:dragView,
      phase:phase,
      time:G.time,units:allUnits,enemies:G.enemies,mimeTraps:G.mime?G.mime.traps:[],debuffWebs:G.debuff?G.debuff.webs:[],debuffPuddles:G.debuff?G.debuff.puddles:[],debuffCircles:G.debuff?[{c:G.debuff.magicCircle&&G.debuff.magicCircle.c,r:G.debuff.magicCircle&&G.debuff.magicCircle.r,kind:"magic"},{c:G.debuff.curseCircle&&G.debuff.curseCircle.c,r:G.debuff.curseCircle&&G.debuff.curseCircle.r,kind:"curse"}].filter(function(x){return x.c!==null&&x.c!==undefined;}):[],
      hero:{x:coopGeo.heroX,y:coopGeo.heroY,dex:heroDisp.dex,
        aura:heroDisp.form?heroDisp.form.fx.aura:null,
        atk:attackAnimState(G.hero,G.time),
        pop:G.hero.pop,abilityReady:G.hero.abilityCd<=0},
      partnerHero:pv?pv.hero:null,
      selected:G.selected,selectedInfo:selectedInfo,lines:bonuses._lines,
      partnerLines:pv?pv.lines:[],
      moltres:G.moltres?{inDeck:G.moltres.inDeck,souls:G.moltres.souls||0,
        threshold:moltresIdx>=0?moltresSoulsThreshold(talentBonuses(moltresIdx)):20}:null,
      partnerMoltres:pv?pv.moltres:null,
      xerneas:xerneasView(G.xerneas,G.time),
      partnerXerneas:pv?pv.xerneas:null,
      giratina:giratinaSnapshot(G.giratina,G.time,G.board),
      partnerGiratina:pv?pv.giratina:null,
      phoenix:phoenixSnapshot(G.phoenix,G.time),
      partnerPhoenix:pv?pv.phoenix:null,
      guardians:G.guardians||[],
      partnerGuardians:pv?pv.guardians:[],
      articuno:articunoView(G.articuno,G.time),
      partnerArticuno:pv?pv.articuno:null,
      zapdos:zapdosView(G.zapdos,G.time),
      partnerZapdos:pv?pv.zapdos:null,
      heroFx:heroFxView(G.heroFx,G.time,function(dist){
        return coopPosAt("player",dist);
      },coopGeo.heroX,coopGeo.heroY),
      partnerHeroFx:pv?pv.heroFx:null,
      projectiles:G.projectiles.concat(pv?pv.projectiles:[]),
      particles:G.particles.concat(pv?pv.particles:[]),
      floats:G.floats,
      shake:G.shake,flash:G.flash,paused:G.paused,over:G.over
    },coopFit?coopFit.scale:0);
    return;
  }
  var fit=fitCanvas(canvas,ctx,ARENA_H,phase.bg[1]);
  drawBoard(ctx,arenaGeometry(ARENA_H),{
    boardId:"player",
    drag:dragView,
    phase:phase,
    time:G.time,units:units,enemies:G.enemies,mimeTraps:G.mime?G.mime.traps:[],debuffWebs:G.debuff?G.debuff.webs:[],debuffPuddles:G.debuff?G.debuff.puddles:[],debuffCircles:G.debuff?[{c:G.debuff.magicCircle&&G.debuff.magicCircle.c,r:G.debuff.magicCircle&&G.debuff.magicCircle.r,kind:"magic"},{c:G.debuff.curseCircle&&G.debuff.curseCircle.c,r:G.debuff.curseCircle&&G.debuff.curseCircle.r,kind:"curse"}].filter(function(x){return x.c!==null&&x.c!==undefined;}):[],
    hero:{x:G.hero.x,y:G.hero.y,dex:heroDisp.dex,
      aura:heroDisp.form?heroDisp.form.fx.aura:null,atk:attackAnimState(G.hero,G.time),
      pop:G.hero.pop,abilityReady:G.hero.abilityCd<=0},
    selected:G.selected,selectedInfo:selectedInfo,lines:bonuses._lines,
    moltres:G.moltres?{inDeck:G.moltres.inDeck,souls:G.moltres.souls||0,
      threshold:moltresIdx>=0?moltresSoulsThreshold(talentBonuses(moltresIdx)):20}:null,
    guardians:G.guardians||[],
    articuno:articunoView(G.articuno,G.time),
    zapdos:zapdosView(G.zapdos,G.time),
    xerneas:xerneasView(G.xerneas,G.time),
    giratina:giratinaSnapshot(G.giratina,G.time,G.board),
    phoenix:phoenixSnapshot(G.phoenix,G.time),
    heroFx:heroFxView(G.heroFx,G.time,function(dist){
      return posAt(dist);
    },G.hero.x,G.hero.y),
    projectiles:G.projectiles,particles:G.particles,floats:G.floats,
    shake:G.shake,flash:G.flash,paused:G.paused,over:G.over
  },fit?fit.scale:0);
}
/* Tabuleiro do oponente no PvP (bot simulado ou snapshot do
   Realtime), ESPELHADO na vertical: monstros dele nascem em cima
   e descem; os do jogador, embaixo, sobem. */
function drawOpponentBoard(){
  if(!oppCtx||!G||G.mode==="coop")return; /* coop é mapa único */
  var view=window.PVP?PVP.oppView():null;
  if(!view)return;
  /* 2.35 celular fraco: espelho sem partículas/textos e com
     projéteis enxutos — é o segundo tabuleiro inteiro e não
     pode roubar quadro do tabuleiro do jogador. */
  var safeOpp=(typeof frameSafeMode!=="undefined")?frameSafeMode:0;
  if(safeOpp>=1){
    view=Object.assign({},view,{particles:[],floats:[],
      projectiles:(view.projectiles||[]).slice(-12)});
  }
  var oppFit=fitCanvas(oppCanvas,oppCtx,OPP_GEO_MIRRORED.H,
    view.phase?view.phase.bg[1]:null);
  drawBoard(oppCtx,OPP_GEO_MIRRORED,mirrorOppView(view),
    oppFit?oppFit.scale:0);
}
