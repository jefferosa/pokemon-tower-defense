/* Desenho das arenas no canvas (jogador e, no PvP, oponente).
   Um único desenhista de tabuleiro (drawBoard) serve aos dois lados.
   No PvP o tabuleiro do OPONENTE (canvas de cima) é ESPELHADO na
   vertical na visão do jogador: os monstros dele nascem em cima e
   descem pelo caminho dele (portal e cristal em cima); os do jogador
   continuam nascendo embaixo e subindo. É só apresentação — a
   simulação dos dois lados não muda.
   No Cooperativo é UM mapa só: lote do parceiro em cima, lote do
   jogador embaixo, fluxos se encontrando no meio e portão único. */
var canvas=$("arena"), ctx=canvas.getContext("2d");
var oppCanvas=$("oppArena"), oppCtx=oppCanvas?oppCanvas.getContext("2d"):null;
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
function mirrorOppView(view){
  if(!view)return view;
  var out={};
  for(var k in view)out[k]=view[k];
  var flipAtk=function(atk){
    if(!atk)return atk;
    var a={}; for(var kk in atk)a[kk]=atk[kk];
    a.dy=-(atk.dy||0);
    return a;
  };
  out.units=(view.units||[]).map(function(u){
    var m={}; for(var kk in u)m[kk]=u[kk];
    m.r=ROWS-1-u.r;
    m.atk=flipAtk(u.atk);
    return m;
  });
  out.lines=(view.lines||[]).map(function(line){
    var m={}; for(var kk in line)m[kk]=line[kk];
    m.cells=(line.cells||[]).map(function(cell){
      return {c:cell.c,r:ROWS-1-cell.r};
    });
    return m;
  });
  out.enemies=(view.enemies||[]).map(function(e){
    var m={}; for(var kk in e)m[kk]=e[kk];
    if(e.y!==undefined)m.y=mirrorY(e.y);
    /* sem x/y (snapshot online), o dist cai no caminho espelhado */
    return m;
  });
  if(view.hero){
    var hero={}; for(var hk in view.hero)hero[hk]=view.hero[hk];
    hero.y=mirrorY(view.hero.y);
    hero.atk=flipAtk(view.hero.atk);
    out.hero=hero;
  }
  out.projectiles=(view.projectiles||[]).map(function(pr){
    var m={}; for(var kk in pr)m[kk]=pr[kk];
    m.y=mirrorY(pr.y);
    if(pr.ty!==undefined)m.ty=mirrorY(pr.ty);
    if(pr.target)m.target={x:pr.target.x,y:mirrorY(pr.target.y)};
    if(m.tx!==undefined&&m.ty!==undefined)
      m.ang=Math.atan2(m.ty-m.y,m.tx-m.x);
    else if(pr.ang!==undefined)m.ang=-pr.ang;
    return m;
  });
  out.particles=(view.particles||[]).map(function(pa){
    var m={}; for(var kk in pa)m[kk]=pa[kk];
    if(pa.y!==undefined)m.y=mirrorY(pa.y);
    if(pa.vy!==undefined)m.vy=-pa.vy;
    if(pa.grav!==undefined)m.grav=-pa.grav;
    if(pa.y1!==undefined)m.y1=mirrorY(pa.y1);
    if(pa.y2!==undefined)m.y2=mirrorY(pa.y2);
    if(pa.rot!==undefined)m.rot=-pa.rot;
    if(pa.vr!==undefined&&pa.shape!=="ring")m.vr=-pa.vr;
    return m;
  });
  out.floats=(view.floats||[]).map(function(fl){
    var m={}; for(var kk in fl)m[kk]=fl[kk];
    m.y=mirrorY(fl.y);
    return m;
  });
  return out;
}

/* Canvas na resolução real do aparelho (devicePixelRatio, teto 3):
   o desenho lógico continua 720×H, mas a escala é UNIFORME nos dois
   eixos — se o espaço da tela não tiver exatamente a proporção
   lógica, a cena é centrada com respiro nas bordas em vez de
   achatar casas, Pokémon e formas de fusão. Vale para o tabuleiro
   do jogador e para o espelho do oponente. */
var canvasViews={};
var canvasRectCache={};
if(window.addEventListener)window.addEventListener("resize",function(){
  canvasRectCache={}; BOARD_BG_CACHE={};
});
function fitCanvas(cnv,c,logicalH,bg){
  if(!cnv||!c)return null;
  /* Medir o canvas força layout: cache de 500ms (resize limpa).
     DPR com teto inteligente: 2 no normal (antes 3 — 2,25x mais
     pixels que 2), 1,5 com efeitos reduzidos/qualidade média e
     1,25 se o aparelho estiver sofrendo. A proporção das casas
     não muda; só a resolução interna. */
  var now=Date.now(), cached=canvasRectCache[cnv.id];
  var rect;
  if(cached&&now-cached.at<500&&cached.w>0)rect=cached;
  else{
    var r=cnv.getBoundingClientRect();
    rect={width:r.width,height:r.height,at:now};
    canvasRectCache[cnv.id]=rect;
  }
  if(!rect.width||!rect.height)return null;
  var q=(typeof fxQualityLevel==="function")?fxQualityLevel():0;
  var reduced=(typeof fxReduced==="function")&&fxReduced();
  var dprCap=q>=2?1.25:(q===1||reduced)?1.5:2;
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
  c.fillStyle=bg||"#8fce4e";
  c.fillRect(0,0,bw,bh);
  c.setTransform(scale,0,0,scale,view.offsetX,view.offsetY);
  c.imageSmoothingEnabled=true;
  return view;
}

/* Ajusta a altura lógica da arena do jogador ao espaço real da tela
   (celular em pé ganha cenário acima/abaixo do tabuleiro), sem
   distorcer. No PvP dividido a arena do jogador é mais baixa. */
function layoutBattleArena(){
  var wrap=$("arenaWrap");
  if(!wrap||!wrap.clientWidth||!wrap.clientHeight)return;
  if(G&&G.mode==="coop"){
    /* Mapa único do Cooperativo: altura lógica fixa e simétrica,
       para os dois lotes caberem sem achatar as casas. */
    if(ARENA_H!==COOP_MAP_H||BY!==548)layoutCoopArena();
    G.hero.x=HERO_X;G.hero.y=HERO_Y;
    return;
  }
  var h=Math.round(ARENA_W*wrap.clientHeight/wrap.clientWidth);
  h=Math.max(410,Math.min(1450,h));
  if(h===ARENA_H&&CH===96)return;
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
  var key=dex+"|"+bucket+"|"+(filter?"f":"");
  var hit=SPRITE_CACHE[key];
  if(hit)return hit;
  var im=imgFor(dex);
  if(!im.complete||!im.naturalWidth)return null;
  var scale=1.6; /* folga p/ DPR sem borrar */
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
    var q=(typeof fxQualityLevel==="function")?fxQualityLevel():0;
    if(opts.glow&&q===0&&!(typeof fxReduced==="function"&&fxReduced())){
      c.shadowColor=opts.glow;c.shadowBlur=16;
    }
    if(sprite)c.drawImage(sprite,-dw/2,-h/2,dw,h);
    else{
      if(opts.filter&&"filter" in c)c.filter=opts.filter;
      c.drawImage(im,-dw/2,-h/2,dw,h);
      if("filter" in c)c.filter="none";
    }
    c.shadowColor="transparent";c.shadowBlur=0;c.shadowOffsetY=0;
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

/* Moldura do nível de fusão ao redor da unidade: círculo (1) →
   triângulo (2) → quadrado (3) → pentágono (4) → hexágono (5) →
   estrela (6) → diamante com coroa dourada (7). O número do nível
   vai num selo no canto inferior, legível no tamanho da casa. */
function fusionFramePath(c,x,y,stage,rx,ry){
  var f=fusionShape(stage), i, a;
  c.beginPath();
  if(f.level===1){c.ellipse(x,y,rx,ry,0,0,6.29);return;}
  if(f.crown){ /* diamante */
    c.moveTo(x,y-ry);c.lineTo(x+rx,y);c.lineTo(x,y+ry);c.lineTo(x-rx,y);
    c.closePath();return;
  }
  if(f.star){
    for(i=0;i<10;i++){
      a=-Math.PI/2+i*Math.PI/5;
      var rr=i%2?0.58:1;
      var px=x+Math.cos(a)*rx*rr, py=y+Math.sin(a)*ry*rr;
      if(i===0)c.moveTo(px,py);else c.lineTo(px,py);
    }
    c.closePath();return;
  }
  for(i=0;i<f.sides;i++){
    a=-Math.PI/2+i*2*Math.PI/f.sides;
    var qx=x+Math.cos(a)*rx, qy=y+Math.sin(a)*ry;
    if(i===0)c.moveTo(qx,qy);else c.lineTo(qx,qy);
  }
  c.closePath();
}
function drawFusionFrame(c,x,y,stage,scale,time){
  var f=fusionShape(stage);
  var rx=47*(scale||1), ry=43*(scale||1);
  c.save();
  if(f.level>=6&&(typeof fxQualityLevel!=="function"||fxQualityLevel()===0)&&
     !(typeof fxReduced==="function"&&fxReduced())){
    c.shadowColor=f.color;c.shadowBlur=12+Math.sin((time||0)*5)*3;
  }
  fusionFramePath(c,x,y,stage,rx,ry);
  c.fillStyle=f.color+"22";c.fill();
  c.lineWidth=f.level>=6?4:3;c.strokeStyle=f.dark;c.stroke();
  fusionFramePath(c,x,y,stage,rx-3,ry-3);
  c.lineWidth=2.5;c.strokeStyle=f.color;c.stroke();
  c.shadowBlur=0;
  if(f.crown){
    c.font="24px Nunito,sans-serif";c.textAlign="center";
    c.fillText("👑",x,y-ry+16);
  }
  /* selo com o número do nível de fusão */
  var bx=x+rx-12, by=y+ry-12;
  c.beginPath();c.arc(bx,by,13,0,6.29);
  c.fillStyle=f.dark;c.fill();
  c.lineWidth=2.5;c.strokeStyle="#fff";c.stroke();
  c.fillStyle="#fff";c.font="900 15px Nunito,sans-serif";c.textAlign="center";
  c.fillText(String(f.level),bx,by+5.5);
  c.restore();
}


/* ===== FORMA DE FÚRIA DO MOLTRES (cercado pelos quatro lados) =====
   O centro da cruz MUDA DE FORMA de verdade: asas de chama abertas
   e erguidas atrás do corpo, crista/coroa de chamas, cauda em
   pluma de fogo, corpo maior, erguido e dourado. Não é só brilho
   nem selo. A transição é animada pelo relógio da batalha: cercou,
   explosão curta de chamas e a forma cresce com overshoot; desfez
   a cruz, asas/crista encolhem e ele volta ao Moltres normal.
   Estado por tabuleiro+casa (jogador, bot e espelho separados). */
var FURY_FORM_ANIM={};
var FURY_FORM_BOARD_TIME={};
function furyFormAnim(boardId,u,time){
  boardId=boardId||"board";
  /* Batalha nova (relógio voltou): limpa o estado daquele tabuleiro. */
  if(FURY_FORM_BOARD_TIME[boardId]!==undefined&&
     time<FURY_FORM_BOARD_TIME[boardId]-0.5){
    Object.keys(FURY_FORM_ANIM).forEach(function(k){
      if(k.indexOf(boardId+"|")===0)delete FURY_FORM_ANIM[k];
    });
  }
  FURY_FORM_BOARD_TIME[boardId]=time;
  var key2=boardId+"|"+u.c+","+u.r;
  var isMoltres=u.species!==undefined&&isFurySpecies(u.species);
  var fury=isMoltres&&!!u.fury;
  var st=FURY_FORM_ANIM[key2];
  function amountOf(s,t){
    if(!s)return 0;
    var dur=s.fury?0.45:0.30;
    var p=Math.max(0,Math.min(1,(t-s.since)/dur));
    var e=1-Math.pow(1-p,3); /* easeOutCubic */
    return s.fury?s.from+(1-s.from)*e:s.from*(1-e);
  }
  if(!st){
    st={fury:fury,since:time,from:0,species:u.species};
    FURY_FORM_ANIM[key2]=st;
  }else if(st.fury!==fury||st.species!==u.species){
    st={fury:fury,since:time,from:amountOf(st,time),species:u.species};
    FURY_FORM_ANIM[key2]=st;
  }
  var amount=isMoltres?amountOf(st,time):0;
  var burst=0;
  if(fury&&st.from<0.9){
    var bp=(time-st.since)/0.5;
    if(bp>=0&&bp<1)burst=bp;
  }
  return {amount:amount,burst:burst,fury:fury};
}
function pruneFuryFormAnim(boardId,units){
  boardId=boardId||"board";
  var alive={};
  (units||[]).forEach(function(u){alive[boardId+"|"+u.c+","+u.r]=true;});
  Object.keys(FURY_FORM_ANIM).forEach(function(k){
    if(k.indexOf(boardId+"|")===0&&!alive[k])delete FURY_FORM_ANIM[k];
  });
}
/* Uma pena de chama: lágrima alongada apontando para fora/cima. */
function furyFeather(c,len,wid,wob){
  c.beginPath();
  c.moveTo(0,0);
  c.quadraticCurveTo(len*0.35,-wid,len,0+wob);
  c.quadraticCurveTo(len*0.55,wid*0.55,0,wid*0.35);
  c.quadraticCurveTo(-len*0.08,wid*0.1,0,0);
  c.closePath();
}
/* Asas + crista + cauda da forma de Fúria, atrás do sprite.
   amount 0..1 = quanto da forma já apareceu (transição). */
function drawFuryForm(c,ctr,u,time,amount){
  if(amount<=0.01)return;
  var reduced=fxReduced();
  var flap=Math.sin(time*7+(u.c+u.r)*1.7)*0.06*(reduced?0.4:1);
  var grow=0.55+0.45*amount;
  c.save();
  c.translate(ctr.x,ctr.y-6);
  c.globalAlpha=Math.min(1,amount*1.6);
  /* asas de chama: camadas de penas dos dois lados, erguidas */
  var fq=(typeof fxQualityLevel==="function")?fxQualityLevel():0;
  var layers=(reduced||fq>=2)?
    [["rgba(194,65,12,.92)",50,18],["rgba(255,176,60,.95)",38,12]]:
    fq===1?
    [["rgba(154,38,4,.92)",52,20],["rgba(234,88,12,.94)",45,15],
     ["rgba(255,217,60,.97)",29,8]]:
    [["rgba(154,38,4,.92)",52,20],["rgba(234,88,12,.94)",45,15],
     ["rgba(255,150,40,.96)",38,12],["rgba(255,217,60,.97)",29,8]];
  [-1,1].forEach(function(side){
    layers.forEach(function(L,li){
      for(var fi=0;fi<3;fi++){
        c.save();
        c.scale(side*grow,grow);
        c.translate(4,-2-fi*3);
        c.rotate(-0.95+fi*0.42+flap*(fi+1)*0.7+li*0.05);
        var fg=c.createLinearGradient(0,0,L[1],0);
        fg.addColorStop(0,L[0]);
        fg.addColorStop(1,li>=2?"rgba(255,243,176,.95)":"rgba(255,176,60,.9)");
        c.fillStyle=fg;
        furyFeather(c,L[1]-fi*5,L[2]-fi*2.5,Math.sin(time*9+fi*2+side)*2.5);
        c.fill();
        c.restore();
      }
    });
  });
  /* cauda em pluma de fogo, para baixo dos dois lados */
  [-1,0,1].forEach(function(off){
    c.save();
    c.translate(off*13*grow,16*grow);
    c.rotate(Math.PI/2+off*0.5+Math.sin(time*8+off*2)*0.08);
    c.scale(grow,grow);
    var tg=c.createLinearGradient(0,0,34,0);
    tg.addColorStop(0,"rgba(234,88,12,.9)");
    tg.addColorStop(1,"rgba(255,217,60,.85)");
    c.fillStyle=tg;
    furyFeather(c,off===0?34:27,9,Math.sin(time*10+off)*2);
    c.fill();
    c.restore();
  });
  /* crista/coroa de chamas sobre a cabeça */
  for(var ci=-2;ci<=2;ci++){
    var ch=(ci===0?24:ci%2?17:20)*grow*(1+Math.sin(time*11+ci*1.9)*0.10);
    var cx=ci*11*grow, cy=-26*grow;
    var cg2=c.createLinearGradient(cx,cy,cx,cy-ch);
    cg2.addColorStop(0,"rgba(234,88,12,.95)");
    cg2.addColorStop(0.55,"rgba(255,150,40,.97)");
    cg2.addColorStop(1,"rgba(255,243,176,.98)");
    c.fillStyle=cg2;
    c.beginPath();
    c.moveTo(cx-6*grow,cy);
    c.quadraticCurveTo(cx-7*grow,cy-ch*0.5,cx+ci*2.5,cy-ch);
    c.quadraticCurveTo(cx+7*grow,cy-ch*0.5,cx+6*grow,cy);
    c.quadraticCurveTo(cx,cy+4*grow,cx-6*grow,cy);
    c.fill();
  }
  c.restore();
}
/* Explosão curta ao cercar: anel + raios de chama expandindo. */
function drawFuryBurst(c,ctr,time,burst){
  if(burst<=0||burst>=1)return;
  var reduced=fxReduced();
  c.save();
  c.globalAlpha=(1-burst)*0.95;
  c.strokeStyle="#ffd93c";c.lineWidth=5*(1-burst)+1.5;
  c.beginPath();c.ellipse(ctr.x,ctr.y-6,14+burst*46,12+burst*40,0,0,6.29);c.stroke();
  c.strokeStyle="rgba(255,123,60,.9)";c.lineWidth=3*(1-burst)+1;
  c.beginPath();c.ellipse(ctr.x,ctr.y-6,8+burst*34,7+burst*29,0,0,6.29);c.stroke();
  if(!reduced){
    for(var i=0;i<12;i++){
      var a=i/12*6.283+0.26;
      var r0=16+burst*30, r1=r0+16*(1-burst)+6;
      c.strokeStyle=i%2?"#ffb03c":"#ffe066";
      c.lineWidth=3.5*(1-burst)+1;
      c.beginPath();
      c.moveTo(ctr.x+Math.cos(a)*r0,ctr.y-6+Math.sin(a)*r0*0.88);
      c.lineTo(ctr.x+Math.cos(a)*r1,ctr.y-6+Math.sin(a)*r1*0.88);
      c.stroke();
    }
  }
  /* clarão branco-dourado no instante da transformação */
  c.globalAlpha=(1-burst)*(1-burst)*0.55;
  c.fillStyle="#fff3b0";
  c.beginPath();c.ellipse(ctr.x,ctr.y-6,40,34,0,0,6.29);c.fill();
  c.restore();
}

/* Desenha um tabuleiro completo numa geometria qualquer.
   view: {phase,time,units,enemies,hero,selected,selectedInfo,
          projectiles,particles,floats,shake,flash,paused,over}
   units: [{c,r,stage,dex,aura,pop,fallback}]
   enemies: [{dex,type,kind,name,size,dist,x,y,hp,maxHp,hpFrac,icons,flash,wob}]
   hero: {x,y,dex,aura,pop,abilityReady} */
/* Fundo estático do tabuleiro (gradiente, xadrez, decoração,
   caminho, cristal e casas) desenhado UMA vez por fase/altura e
   copiado a cada quadro — antes eram centenas de chamadas de
   desenho por tabuleiro por quadro, nos dois lados do PvP. */
var BOARD_BG_CACHE={};
function drawCoopLot(c,geo,by,partner){
  c.fillStyle=partner?"rgba(46,36,92,.82)":"rgba(58,74,26,.82)";
  roundRectOn(c,geo.BX-12,by-12,COLS*geo.CW+24,ROWS*geo.CH+24,24);c.fill();
  c.strokeStyle=partner?"rgba(167,139,250,.95)":"rgba(255,217,60,.95)";
  c.lineWidth=5;
  roundRectOn(c,geo.BX-9,by-9,COLS*geo.CW+18,ROWS*geo.CH+18,21);c.stroke();
  for(var cc=0;cc<COLS;cc++)for(var rr=0;rr<ROWS;rr++){
    var x=geo.BX+cc*geo.CW,y=by+rr*geo.CH;
    c.fillStyle=partner
      ?((cc+rr)%2?"rgba(150,130,220,.62)":"rgba(178,162,238,.66)")
      :((cc+rr)%2?"rgba(163,217,92,.78)":"rgba(183,226,107,.82)");
    roundRectOn(c,x+3,y+3,geo.CW-6,geo.CH-6,14);c.fill();
    c.strokeStyle=partner?"rgba(76,29,149,.45)":"rgba(54,83,20,.28)";
    c.lineWidth=2;c.stroke();
    c.fillStyle="rgba(255,255,255,.72)";
    c.save();c.translate(x+geo.CW/2,y+geo.CH/2);c.rotate(Math.PI/4);
    c.fillRect(-3,-3,6,6);c.restore();
  }
}
function boardBackground(geo,phase){
  var key=phase.bg[0]+"|"+phase.bg[1]+"|"+phase.path+"|"+geo.H+"|"+geo.BY+
    (geo.coop?"|coop-meio":"");
  var hit=BOARD_BG_CACHE[key];
  if(hit)return hit;
  var S=1.25;
  var cv=document.createElement("canvas");
  cv.width=Math.round(748*S); cv.height=Math.round((geo.H+28)*S);
  var c=cv.getContext("2d");
  c.scale(S,S); c.translate(14,14);
  /* Grama verde-amarelada de base (contraste com o caminho de
     areia claro e quente); o tema da fase entra como véu por cima,
     sem apagar a leitura do campo. */
  var bg=c.createLinearGradient(0,0,0,geo.H);
  bg.addColorStop(0,"#b5dd5e");bg.addColorStop(0.55,"#93cc4c");
  bg.addColorStop(1,"#74b23e");
  c.fillStyle=bg;c.fillRect(-14,-14,748,geo.H+28);
  var tint=c.createLinearGradient(0,0,0,geo.H);
  tint.addColorStop(0,phase.bg[0]);tint.addColorStop(1,phase.bg[1]);
  c.globalAlpha=0.30;c.fillStyle=tint;
  c.fillRect(-14,-14,748,geo.H+28);c.globalAlpha=1;
  c.fillStyle="rgba(255,255,210,.10)";
  for(var gx=0;gx<12;gx++)for(var gy=0;gy*60<geo.H;gy++){
    if((gx+gy)%2===0)c.fillRect(gx*60,gy*60,60,60);
  }
  DECOR.forEach(function(d){
    c.save();c.translate(d.x,d.y*geo.H/720);c.scale(d.s,d.s);
    if(d.kind===0){
      c.fillStyle="rgba(0,0,0,.18)";c.beginPath();c.ellipse(0,14,17,5,0,0,6.29);c.fill();
      c.fillStyle="#6f4e2e";c.fillRect(-3,-2,6,16);
      c.fillStyle="rgba(20,90,40,.75)";
      c.beginPath();c.arc(0,-16,17,0,6.29);c.fill();
      c.beginPath();c.arc(-12,-6,12,0,6.29);c.fill();
      c.beginPath();c.arc(12,-6,12,0,6.29);c.fill();
    }else if(d.kind===1){
      c.fillStyle="rgba(90,90,110,.65)";
      c.beginPath();c.ellipse(0,4,18,12,0,3.14,6.29);c.fill();
      c.fillStyle="rgba(255,255,255,.25)";
      c.beginPath();c.ellipse(-5,-3,8,5,-.4,0,6.29);c.fill();
    }else{
      ["#ff8fab","#ffd93c","#ffffff"].forEach(function(col,i){
        c.fillStyle=col;
        c.beginPath();c.arc(-12+i*12,(i%2)*8-4,4.5,0,6.29);c.fill();
      });
    }
    c.restore();
  });
  if(geo.coop){
    /* Mapa único: caminho do parceiro descendo (roxo), caminho do
       jogador subindo (dourado) e faixa do meio compartilhada até
       o portão. Setas mostram o sentido de cada fluxo. */
    c.lineCap="round";c.lineJoin="round";
    var strokePath=function(path,color,width){
      c.strokeStyle=color;c.lineWidth=width;
      c.beginPath();path.forEach(function(pt,i){
        i?c.lineTo(pt[0],pt[1]):c.moveTo(pt[0],pt[1]);});c.stroke();
    };
    strokePath(geo.partnerPath,"#b98a52",58);
    strokePath(geo.path,"#b98a52",58);
    strokePath(geo.partnerPath,"#e9d8b8",50);
    strokePath(geo.path,"#f2c98a",50);
    strokePath(geo.partnerPath,"#f4ead2",38);
    strokePath(geo.path,"#f7d9a0",38);
    /* faixa do meio: os dois fluxos juntos */
    c.strokeStyle="#f7d9a0";c.lineWidth=52;
    c.beginPath();c.moveTo(48,geo.midY);c.lineTo(790,geo.midY);c.stroke();
    c.strokeStyle="rgba(124,58,237,.55)";c.lineWidth=5;
    c.beginPath();c.moveTo(48,geo.midY-13);c.lineTo(664,geo.midY-13);c.stroke();
    c.strokeStyle="rgba(217,119,6,.65)";c.lineWidth=5;
    c.beginPath();c.moveTo(48,geo.midY+13);c.lineTo(664,geo.midY+13);c.stroke();
    c.strokeStyle="rgba(0,0,0,.18)";c.lineWidth=4;c.setLineDash([16,20]);
    c.beginPath();c.moveTo(48,geo.midY);c.lineTo(790,geo.midY);c.stroke();
    c.setLineDash([]);
    /* Bordas da faixa do meio: é aqui que a ajuda mútua acontece
       (monstro do outro fluxo só vira alvo ao entrar nesta faixa). */
    c.strokeStyle="rgba(255,201,60,.95)";c.lineWidth=4;
    c.beginPath();c.moveTo(48,geo.midY-26);c.lineTo(664,geo.midY-26);c.stroke();
    c.beginPath();c.moveTo(48,geo.midY+26);c.lineTo(664,geo.midY+26);c.stroke();
    c.strokeStyle="rgba(255,255,255,.85)";c.lineWidth=2;
    c.beginPath();c.moveTo(48,geo.midY-30);c.lineTo(664,geo.midY-30);c.stroke();
    c.beginPath();c.moveTo(48,geo.midY+30);c.lineTo(664,geo.midY+30);c.stroke();
    var arrow=function(x,y,dx,dy,color){
      c.save();c.translate(x,y);c.rotate(Math.atan2(dy,dx));
      c.fillStyle=color;
      c.beginPath();c.moveTo(15,0);c.lineTo(-9,-10);c.lineTo(-4,0);
      c.lineTo(-9,10);c.closePath();c.fill();c.restore();
    };
    arrow(48,210,0,1,"rgba(109,40,217,.85)");
    arrow(48,330,0,1,"rgba(109,40,217,.85)");
    arrow(48,670,0,-1,"rgba(180,83,9,.9)");
    arrow(48,550,0,-1,"rgba(180,83,9,.9)");
    arrow(230,geo.midY,1,0,"rgba(146,64,14,.75)");
    arrow(420,geo.midY,1,0,"rgba(146,64,14,.75)");
    /* encontro no meio */
    c.fillStyle="rgba(255,255,255,.9)";
    c.beginPath();c.arc(48,geo.midY,17,0,6.29);c.fill();
    c.strokeStyle="#d97706";c.lineWidth=4;
    c.beginPath();c.arc(48,geo.midY,17,0,6.29);c.stroke();
    c.font="17px Nunito,sans-serif";c.textAlign="center";
    c.fillText("🤝",48,geo.midY+6);
    /* portão compartilhado no meio-direita */
    c.save();c.translate(geo.gateX,geo.gateY);
    c.fillStyle="rgba(0,0,0,.25)";
    c.beginPath();c.ellipse(0,42,34,9,0,0,6.29);c.fill();
    c.fillStyle="#7c2d12";
    roundRectOn(c,-34,-58,16,104,7);c.fill();
    roundRectOn(c,18,-58,16,104,7);c.fill();
    c.fillStyle="#9a3412";
    roundRectOn(c,-42,-70,84,20,9);c.fill();
    var gg=c.createLinearGradient(0,-52,0,44);
    gg.addColorStop(0,"#aef3ff");gg.addColorStop(1,"#1d9ed1");
    c.fillStyle=gg;c.strokeStyle="#0b6e96";c.lineWidth=3;
    c.beginPath();
    c.moveTo(0,-54);c.lineTo(24,-14);c.lineTo(14,42);c.lineTo(-14,42);
    c.lineTo(-24,-14);c.closePath();c.fill();c.stroke();
    c.fillStyle="rgba(255,255,255,.85)";
    c.beginPath();c.moveTo(0,-54);c.lineTo(10,-16);c.lineTo(0,36);
    c.lineTo(-10,-16);c.closePath();c.fill();
    c.restore();
    c.font="900 14px Nunito,sans-serif";c.textAlign="center";
    var gateLabel="🚪 PORTÃO · ❤️❤️❤️ da dupla";
    var gw=c.measureText(gateLabel).width+24;
    c.fillStyle="rgba(69,26,3,.92)";
    roundRectOn(c,Math.min(720-gw-6,geo.gateX-gw/2),geo.midY+58,gw,23,11);
    c.fill();
    c.strokeStyle="#ffd93c";c.lineWidth=2;
    roundRectOn(c,Math.min(720-gw-6,geo.gateX-gw/2),geo.midY+58,gw,23,11);
    c.stroke();
    c.fillStyle="#fff";
    c.fillText(gateLabel,Math.min(720-gw-6,geo.gateX-gw/2)+gw/2,geo.midY+74);
    drawCoopLot(c,geo,geo.partnerBY,true);
    drawCoopLot(c,geo,geo.BY,false);
    BOARD_BG_CACHE[key]=cv;
    return cv;
  }
  /* caminho: nasce embaixo-esquerda, sobe, atravessa o topo, desce e
     termina embaixo-direita (cristal/limite do coração) */
  c.lineCap="round";c.lineJoin="round";
  var strokeGeoPath=function(color,width){
    c.strokeStyle=color;c.lineWidth=width;
    c.beginPath();geo.path.forEach(function(pt,i){
      i?c.lineTo(pt[0],pt[1]):c.moveTo(pt[0],pt[1]);});c.stroke();
  };
  /* pista larga de areia/terra bege-alaranjada emoldurando a grade:
     borda escura, areia quente e miolo claro */
  strokeGeoPath("#b98a52",58);
  strokeGeoPath("#eebd7d",50);
  strokeGeoPath("#f7d9a0",38);
  /* grãozinhos de areia ao longo da pista (determinístico) */
  c.fillStyle="rgba(160,110,55,.5)";
  for(var sp2=0;sp2<90;sp2++){
    var spt=posAtGeo(geo,(sp2+0.5)/90*geo.pathLen);
    var off=((sp2*37)%29)-14;
    c.beginPath();
    c.arc(spt.x+off,spt.y+((sp2*53)%25)-12,2.2+(sp2%3),0,6.29);c.fill();
  }
  c.strokeStyle="rgba(146,96,40,.35)";c.lineWidth=4;c.setLineDash([16,20]);
  c.beginPath();geo.path.forEach(function(pt,i){i?c.lineTo(pt[0],pt[1]):c.moveTo(pt[0],pt[1]);});c.stroke();
  c.setLineDash([]);
  /* cristal embaixo-direita (limite: monstro que chega tira coração) */
  c.save();c.translate(geo.crystalX,geo.crystalY);
  c.fillStyle="rgba(0,0,0,.22)";c.beginPath();c.ellipse(0,34,24,7,0,0,6.29);c.fill();
  var cg=c.createLinearGradient(0,-42,0,36);
  cg.addColorStop(0,"#aef3ff");cg.addColorStop(1,"#1d9ed1");
  c.fillStyle=cg;c.strokeStyle="#0b6e96";c.lineWidth=3;
  c.beginPath();
  c.moveTo(0,-46);c.lineTo(22,-12);c.lineTo(13,34);c.lineTo(-13,34);c.lineTo(-22,-12);
  c.closePath();c.fill();c.stroke();
  c.fillStyle="rgba(255,255,255,.8)";
  c.beginPath();c.moveTo(0,-46);c.lineTo(9,-14);c.lineTo(0,30);c.lineTo(-9,-14);c.closePath();c.fill();
  c.restore();
  /* tabuleiro em destaque, com moldura e casas alternadas */
  c.fillStyle="rgba(58,74,26,.82)";
  roundRectOn(c,geo.BX-12,geo.BY-12,COLS*geo.CW+24,ROWS*geo.CH+24,24);c.fill();
  c.strokeStyle="rgba(255,255,230,.85)";c.lineWidth=5;
  roundRectOn(c,geo.BX-9,geo.BY-9,COLS*geo.CW+18,ROWS*geo.CH+18,21);c.stroke();
  for(var cc=0;cc<COLS;cc++)for(var rr=0;rr<ROWS;rr++){
    var x=geo.BX+cc*geo.CW,y=geo.BY+rr*geo.CH;
    c.fillStyle=(cc+rr)%2?"rgba(163,217,92,.85)":"rgba(190,232,116,.88)";
    roundRectOn(c,x+3,y+3,geo.CW-6,geo.CH-6,14);c.fill();
    c.strokeStyle="rgba(74,110,32,.45)";c.lineWidth=2;c.stroke();
    c.strokeStyle="rgba(255,255,255,.35)";c.lineWidth=1.6;
    roundRectOn(c,x+5,y+5,geo.CW-10,geo.CH-14,12);c.stroke();
    c.fillStyle="rgba(255,255,255,.72)";
    c.save();c.translate(x+geo.CW/2,y+geo.CH/2);c.rotate(Math.PI/4);c.fillRect(-3,-3,6,6);c.restore();
  }
  BOARD_BG_CACHE[key]=cv;
  return cv;
}

function drawPortalOn(c,x,y,time,partner){
  var pulse=1+Math.sin(time*4+(partner?2:0))*0.08;
  c.save();c.translate(x,y);
  /* halo brilhante do portal de entrada */
  var halo=c.createRadialGradient(0,0,4,0,0,52);
  halo.addColorStop(0,partner?"rgba(196,181,253,.85)":"rgba(165,243,252,.9)");
  halo.addColorStop(0.55,partner?"rgba(139,92,246,.38)":"rgba(56,189,248,.36)");
  halo.addColorStop(1,"rgba(56,189,248,0)");
  c.fillStyle=halo;
  c.beginPath();c.arc(0,0,52,0,6.29);c.fill();
  /* anel girando */
  c.strokeStyle=partner?"rgba(221,214,254,.95)":"rgba(207,250,254,.95)";
  c.lineWidth=3.5;c.setLineDash([12,9]);
  c.lineDashOffset=-time*36;
  c.beginPath();c.ellipse(0,0,30,38,0,0,6.29);c.stroke();
  c.setLineDash([]);
  c.scale(pulse,pulse);
  c.fillStyle=partner?"#2e1065":"#3b2f7a";
  c.beginPath();c.ellipse(0,0,24,32,0,0,6.29);c.fill();
  c.fillStyle=partner?"#8b5cf6":"#7b61c9";
  c.beginPath();c.ellipse(0,0,15,23,0,0,6.29);c.fill();
  c.fillStyle=partner?"#ddd6fe":"#c9b8ff";
  c.beginPath();c.ellipse(0,0,7,14,0,0,6.29);c.fill();
  c.restore();
}
function drawMoltresCornersOn(c,geo,by,moltres,units){
  if(!moltres||!moltres.inDeck)return;
  MOLTRES_CORNERS.forEach(function(cell){
    var cx=geo.BX+cell[0]*geo.CW, cy=by+cell[1]*geo.CH;
    var occupied=(units||[]).some(function(u){
      return u.c===cell[0]&&u.r===cell[1]&&isFurySpecies(u.species);
    });
    c.save();
    c.fillStyle=occupied?"rgba(255,123,60,.34)":"rgba(255,123,60,.14)";
    roundRectOn(c,cx+4,cy+4,geo.CW-8,geo.CH-8,14);c.fill();
    c.strokeStyle=occupied?"rgba(255,176,60,.98)":"rgba(255,123,60,.75)";
    c.lineWidth=occupied?4:3;c.setLineDash([9,6]);
    roundRectOn(c,cx+6,cy+6,geo.CW-12,geo.CH-12,13);c.stroke();
    c.setLineDash([]);
    c.font="17px Nunito,sans-serif";c.textAlign="center";
    c.fillText("🔥",cx+(cell[0]===0?15:geo.CW-15),
      cy+(cell[1]===0?20:geo.CH-8));
    c.restore();
  });
  var souls=moltres.souls||0, threshold=moltres.threshold||20;
  var pill="👻 "+souls+"/"+threshold+(souls>=threshold?" ✦":"");
  c.save();
  c.font="900 14px Nunito,sans-serif";
  var pw=c.measureText(pill).width+22;
  c.fillStyle="rgba(60,18,0,.85)";
  roundRectOn(c,geo.BX+6,by-25,pw,21,10);c.fill();
  c.strokeStyle="rgba(255,176,60,.95)";c.lineWidth=1.8;
  roundRectOn(c,geo.BX+6,by-25,pw,21,10);c.stroke();
  c.fillStyle="#ffd93c";c.textAlign="center";
  c.fillText(pill,geo.BX+6+pw/2,by-10.5);
  c.restore();
}
function drawArticunoOverlayOn(c,geo,by,path,segs,pathLen,art,time){
  if(!art||!(art.pathIceActive||art.blizzardActive||art.kingActive))return;
  c.save();
  if(art.pathIceActive){
    c.lineCap="round";c.lineJoin="round";
    c.strokeStyle=art.pathIceKind==="hostile"
      ?"rgba(125,211,252,.55)":"rgba(186,230,253,.62)";
    c.lineWidth=38;
    c.beginPath();path.forEach(function(pt,i){
      i?c.lineTo(pt[0],pt[1]):c.moveTo(pt[0],pt[1]);});c.stroke();
    c.strokeStyle="rgba(255,255,255,.85)";c.lineWidth=3;c.setLineDash([10,14]);
    c.beginPath();path.forEach(function(pt,i){
      i?c.lineTo(pt[0],pt[1]):c.moveTo(pt[0],pt[1]);});c.stroke();
    c.setLineDash([]);
    c.font="17px Nunito,sans-serif";c.textAlign="center";
    for(var pi=0;pi<14;pi++){
      var pp=posAtGeo({segs:segs,pathLen:pathLen},(pi+0.5)/14*pathLen);
      c.fillText(pi%2?"❄️":"🧊",pp.x,pp.y+6);
    }
  }
  if(art.blizzardActive||art.kingActive){
    c.fillStyle=art.kingActive
      ?"rgba(56,189,248,.16)":"rgba(186,230,253,.20)";
    roundRectOn(c,geo.BX-10,by-10,COLS*geo.CW+20,ROWS*geo.CH+20,22);
    c.fill();
    c.font="18px Nunito,sans-serif";c.textAlign="center";
    var flakes=fxReduced()?14:30;
    for(var fi=0;fi<flakes;fi++){
      var fx3=geo.BX+((fi*97+time*(55+(fi%5)*9))%(COLS*geo.CW));
      var fy3=by-8+((fi*61+time*(95+(fi%4)*17))%(ROWS*geo.CH+24));
      c.globalAlpha=0.55+((fi*37)%40)/100;
      c.fillText(fi%4?"❄":"✦",fx3,fy3);
    }
    c.globalAlpha=1;
    var icePill=art.kingActive?"👑 REI DO GELO":"❄️ TEMPESTADE DE NEVE";
    c.font="900 14px Nunito,sans-serif";
    var ipw=c.measureText(icePill).width+24;
    var ipx=Math.max(8,Math.min(720-ipw-8,360-ipw/2));
    var ipy=Math.max(8,by-28);
    c.fillStyle="rgba(8,47,73,.88)";
    roundRectOn(c,ipx,ipy,ipw,22,11);c.fill();
    c.strokeStyle="rgba(125,211,252,.95)";c.lineWidth=1.8;
    roundRectOn(c,ipx,ipy,ipw,22,11);c.stroke();
    c.fillStyle="#e0f2fe";c.fillText(icePill,ipx+ipw/2,ipy+15.5);
  }
  c.restore();
}
function drawGuardiansOn(c,guardians,heroX,heroY,time){
  (guardians||[]).forEach(function(g,gi){
    var gx=heroX-52-gi*26, gy=heroY-24;
    c.save();
    c.strokeStyle="rgba(255,176,60,"+(0.65+Math.sin(time*6+gi)*0.3)+")";
    c.lineWidth=3.5;
    c.beginPath();c.ellipse(gx,gy+34,34,10,0,0,6.29);c.stroke();
    /* Guardião parado = imóvel; anima só no disparo (g.atk). */
    var gAtk=(typeof attackAnimState==="function")
      ?attackAnimState(g,time):null;
    drawPokemonOn(c,gx,gy,78*(1+(g.pop||0)*0.25),146,
      {front:true,state:"idle",time:time,seed:g.seed||0,fallback:"🔥",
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
function drawHeroOn(c,hero,time){
  if(!hero)return;
  c.fillStyle="rgba(0,0,0,.25)";
  c.beginPath();c.ellipse(hero.x,hero.y+44,42,11,0,0,6.29);c.fill();
  c.fillStyle="#8a6a1f";
  c.beginPath();c.ellipse(hero.x,hero.y+38,40,13,0,0,6.29);c.fill();
  c.fillStyle="#ffc93c";
  c.beginPath();c.ellipse(hero.x,hero.y+34,40,13,0,0,6.29);c.fill();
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
  drawPokemonOn(c,hero.x+hAnim.x,hero.y-10+hAnim.y,heroW*hAnim.scale,hero.dex,
    {front:true,state:"idle",time:time,seed:3,flash:hAnim.flash,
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
function drawBoard(c,geo,view){
  var phase=view.phase, time=view.time||0;
  c.save();
  if(view.shake>0)c.translate(rand(-view.shake,view.shake),rand(-view.shake,view.shake));
  c.drawImage(boardBackground(geo,phase),-14,-14,748,geo.H+28);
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
      var isSwap=!isBless&&view.selectedInfo.swap&&
        o.species!==view.selectedInfo.species&&o.stage===view.selectedInfo.stage;
      var isMerge=!isBless&&!isSwap&&o.species===view.selectedInfo.species&&
        o.stage===view.selectedInfo.stage&&o.stage<FUSION_MAX-1;
      if(!isBless&&!isSwap&&!isMerge)return;
      c.strokeStyle=isBless?"#4cc96f":isSwap?"#a78bfa":"#ffc93c";c.lineWidth=4;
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
             view.drag.hoverKind==="bless"?"#4cc96f":"#fb7185";
    c.save();
    c.fillStyle=view.drag.hoverKind==="merge"?"rgba(255,201,60,.30)":
                view.drag.hoverKind==="swap"?"rgba(167,139,250,.32)":
                view.drag.hoverKind==="bless"?"rgba(76,201,111,.34)":"rgba(251,113,133,.22)";
    roundRectOn(c,geo.BX+hc.c*geo.CW+3,geo.BY+hc.r*geo.CH+3,geo.CW-6,geo.CH-6,15);c.fill();
    c.strokeStyle=hcol;c.lineWidth=5;
    roundRectOn(c,geo.BX+hc.c*geo.CW+4,geo.BY+hc.r*geo.CH+4,geo.CW-8,geo.CH-8,15);c.stroke();
    var hlabel=view.drag.hoverLabel||
      (view.drag.hoverKind==="merge"?"SOLTE P/ FUNDIR ✨":
       view.drag.hoverKind==="swap"?"SOLTE P/ TROCAR 🔮":
       view.drag.hoverKind==="bless"?"SOLTE P/ SUBIR +1 ⏰":"NÃO FUNDE");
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
      var glow=c.createRadialGradient(ctr.x,ctr.y-2,8,ctr.x,ctr.y-2,58);
      var pulse=(0.22+Math.sin(time*6)*0.05)*furyAnim.amount;
      glow.addColorStop(0,"rgba(255,150,40,"+pulse+")");
      glow.addColorStop(0.65,"rgba(255,90,20,"+(pulse*0.45)+")");
      glow.addColorStop(1,"rgba(255,90,20,0)");
      c.fillStyle=glow;
      c.beginPath();c.ellipse(ctr.x,ctr.y-2,58,50,0,0,6.29);c.fill();
      /* brasas: sobem pelas laterais e apagam no topo */
      for(var ei=0;ei<(fxReduced()?3:fxQualityLevel()>=2?4:fxQualityLevel()===1?7:10);ei++){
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
        var fg=c.createLinearGradient(bx,by,bx,by-fh);
        fg.addColorStop(0,"rgba(194,65,12,.9)");
        fg.addColorStop(0.6,"rgba(255,123,60,.9)");
        fg.addColorStop(1,"rgba(255,217,60,.9)");
        c.fillStyle=fg;
        c.beginPath();
        c.moveTo(bx-6,by);
        c.quadraticCurveTo(bx-7,by-fh*0.45,bx,by-fh);
        c.quadraticCurveTo(bx+7,by-fh*0.45,bx+6,by);
        c.quadraticCurveTo(bx,by+4,bx-6,by);
        c.fill();
      });
      c.restore();
    }
    /* plataforma colorida por raridade + pontinhos de rank */
    drawUnitPlatform(c,ctr.x,ctr.y,geo.CW,geo.CH,
      (u.species!==undefined&&SPECIES[u.species])
        ?SPECIES[u.species].rarity:"comum",u.stage,time);
    drawFusionFrame(c,ctr.x,ctr.y-6,u.stage,geo.coop?0.82:0.94,time);
    /* Forma transformada atrás do corpo (asas/crista/cauda), com a
       explosão da transformação por cima do brilho da casa. */
    drawFuryForm(c,ctr,u,time,furyAnim.amount);
    drawFuryBurst(c,ctr,time,furyAnim.burst);
    var w=((u.aura?104:96)+u.stage*3.5)*(geo.coop?0.80:1)*(1+0.16*furyAnim.amount)*(u.superior?1.18:1)*(u.iceKing?1.14:1)*(1+(u.pop||0)*0.35);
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
       chibiKey:(u.species!==undefined&&SPECIES[u.species]&&
         SPECIES[u.species].masterOnly)?"6-legendary":null,
       atk:u.frozen?null:(u.atk?u.atk.p:null),fallback:u.fallback||"❓",
       rim:rarityPlatform((u.species!==undefined&&SPECIES[u.species])
         ?SPECIES[u.species].rarity:"comum").rim,
       /* de frente, plantado na plataforma; vira para o alvo ao
          atacar, parceiro do coop olha para baixo */
       facing:u.atk?Math.atan2(u.atk.dy||0,u.atk.dx||0)
         :(u.owner==="partner"?Math.PI/2:-Math.PI/2),
       filter:furyAnim.amount>0.35?
         "saturate(1.75) brightness(1.14) contrast(1.08) hue-rotate(-8deg)":null,
       glow:furyAnim.amount>0.1?"rgba(255,170,40,.95)":null});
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
      c.font="16px Nunito,sans-serif";c.textAlign="center";
      c.fillText("✨",ctr.x+geo.CW/2-16,ctr.y-geo.CH/2+20);
    }
    if(u.blessFx){
      /* Bênção do Tempo: anel verde/rosa + folhas/relógio girando. */
      c.save();
      c.strokeStyle="rgba(76,201,111,"+(0.8+Math.sin(time*8)*0.2)+")";
      c.lineWidth=4.5;
      c.beginPath();c.ellipse(ctr.x,ctr.y-2,52,47,0,0,6.29);c.stroke();
      c.strokeStyle="rgba(242,114,184,.9)";c.lineWidth=2.5;
      c.beginPath();c.ellipse(ctr.x,ctr.y-2,57,52,0,0,6.29);c.stroke();
      c.font="17px Nunito,sans-serif";c.textAlign="center";
      for(var bi=0;bi<6;bi++){
        var ba=time*2.6+bi/6*6.283;
        c.fillText(bi%2?"🍃":"⏰",ctr.x+Math.cos(ba)*50,ctr.y-2+Math.sin(ba)*44);
      }
      c.font="900 13px Nunito,sans-serif";
      c.lineWidth=3.5;c.strokeStyle="rgba(0,0,0,.65)";
      c.strokeText("⏰ BÊNÇÃO +1",ctr.x,ctr.y-geo.CH/2+16);
      c.fillStyle="#7bf0a8";c.fillText("⏰ BÊNÇÃO +1",ctr.x,ctr.y-geo.CH/2+16);
      c.restore();
    }else if(u.species!==undefined&&isBlessSpecies(u.species)){
      c.font="900 13px Nunito,sans-serif";c.textAlign="center";
      c.lineWidth=3.5;c.strokeStyle="rgba(0,0,0,.6)";
      c.strokeText("⏰+1",ctr.x-geo.CW/2+22,ctr.y-geo.CH/2+20);
      c.fillStyle="#7bf0a8";c.fillText("⏰+1",ctr.x-geo.CW/2+22,ctr.y-geo.CH/2+20);
    }
    if(u.frozen){
      /* Gengar (chefe do PvP): dormindo, não ataca. */
      c.font="19px Nunito,sans-serif";c.textAlign="center";
      c.fillText("💤",ctr.x,ctr.y-geo.CH/2+24);
    }
    if(u.iceKing){
      /* Marca de Gelo: coroa + anel de cristal + selo do Rei. */
      c.save();
      c.strokeStyle="rgba(56,189,248,"+(0.8+Math.sin(time*7)*0.2)+")";
      c.lineWidth=5;
      c.beginPath();c.ellipse(ctr.x,ctr.y-2,54,49,0,0,6.29);c.stroke();
      c.strokeStyle="rgba(255,255,255,.9)";c.lineWidth=2.5;
      c.beginPath();c.ellipse(ctr.x,ctr.y-2,59,54,0,0,6.29);c.stroke();
      c.font="24px Nunito,sans-serif";c.textAlign="center";
      c.fillText("👑",ctr.x,ctr.y-geo.CH/2+25);
      c.font="900 12px Nunito,sans-serif";
      var kingTxt="❄️ REI DO GELO";
      var kw=c.measureText(kingTxt).width+18;
      c.fillStyle="rgba(8,47,73,.88)";
      roundRectOn(c,ctr.x-kw/2,ctr.y+geo.CH/2-24,kw,19,9);c.fill();
      c.strokeStyle="rgba(125,211,252,.95)";c.lineWidth=1.6;
      roundRectOn(c,ctr.x-kw/2,ctr.y+geo.CH/2-24,kw,19,9);c.stroke();
      c.fillStyle="#e0f2fe";c.fillText(kingTxt,ctr.x,ctr.y+geo.CH/2-10.5);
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
      c.font="17px Nunito,sans-serif";c.textAlign="center";
      c.fillText("❄️",signX,signY+6);
      c.restore();
    }
    if(u.swapCd>0){
      c.font="900 14px Nunito,sans-serif";c.textAlign="center";
      c.lineWidth=3.5;c.strokeStyle="rgba(0,0,0,.6)";
      var swapTxt="🔮"+Math.ceil(u.swapCd)+"s";
      c.strokeText(swapTxt,ctr.x+geo.CW/2-24,ctr.y-geo.CH/2+20);
      c.fillStyle="#c4b5fd";c.fillText(swapTxt,ctr.x+geo.CW/2-24,ctr.y-geo.CH/2+20);
    }
    if(u.fury){
      /* selo pequeno em pílula no topo da casa, sem tampar o Moltres */
      c.save();
      var bw2=u.superior?92:58,bh2=17,bx2=ctr.x-bw2/2,by2=ctr.y-geo.CH/2+3;
      c.fillStyle="rgba(60,18,0,.82)";
      roundRectOn(c,bx2,by2,bw2,bh2,8);c.fill();
      c.strokeStyle="rgba(255,150,40,.95)";c.lineWidth=1.6;
      roundRectOn(c,bx2,by2,bw2,bh2,8);c.stroke();
      c.font="900 11px Nunito,sans-serif";c.textAlign="center";
      c.fillStyle="#ffd93c";
      c.fillText(u.superior?"✦ FÚRIA SUPERIOR":"🔥 FÚRIA",ctr.x,by2+12.5);
      c.restore();
    }else if(u.furyNeighbors>0){
      c.font="900 13px Nunito,sans-serif";c.textAlign="center";
      c.lineWidth=3.5;c.strokeStyle="rgba(0,0,0,.6)";
      var furyTxt="🔥+"+u.furyNeighbors;
      c.strokeText(furyTxt,ctr.x-geo.CW/2+22,ctr.y-geo.CH/2+20);
      c.fillStyle="#ffb03c";c.fillText(furyTxt,ctr.x-geo.CW/2+22,ctr.y-geo.CH/2+20);
    }
    if(u.harmony){
      /* Harmonia: anel duplo pulsante + selo próprio. */
      c.save();
      c.strokeStyle="rgba(240,171,252,"+(0.75+Math.sin(time*7)*0.25)+")";
      c.lineWidth=4;
      c.beginPath();c.ellipse(ctr.x,ctr.y-2,50,45,0,0,6.29);c.stroke();
      c.strokeStyle="rgba(255,217,60,.9)";c.lineWidth=2.5;
      c.beginPath();c.ellipse(ctr.x,ctr.y-2,55,50,0,0,6.29);c.stroke();
      c.font="900 13px Nunito,sans-serif";c.textAlign="center";
      c.lineWidth=3.5;c.strokeStyle="rgba(0,0,0,.65)";
      c.strokeText("✦ HARMONIA",ctr.x,ctr.y-geo.CH/2+16);
      c.fillStyle="#f0abfc";c.fillText("✦ HARMONIA",ctr.x,ctr.y-geo.CH/2+16);
      c.restore();
    }else if(u.alignH||u.alignV||u.alignSize){
      c.font="900 14px Nunito,sans-serif";c.textAlign="center";
      c.lineWidth=3.5;c.strokeStyle="rgba(0,0,0,.6)";
      var alignTxt=u.alignH?("↔×"+u.alignH):"↕×3";
      c.strokeText(alignTxt,ctr.x-geo.CW/2+24,ctr.y-geo.CH/2+20);
      c.fillStyle=u.alignH?"#f9a8d4":"#c4b5fd";
      c.fillText(alignTxt,ctr.x-geo.CW/2+24,ctr.y-geo.CH/2+20);
    }
    if(isDragSource)c.globalAlpha=1;
  });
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
    drawFusionFrame(c,du.x,du.y-4,du.stage,1.08,time);
    drawPokemonOn(c,du.x,du.y-8,(du.aura?108:100)+du.stage*3.5,du.dex,
      {front:true,state:"idle",time:time,seed:5,fallback:du.fallback||"❓",
       facing:-Math.PI/2});
    if(du.iceKing||du.iceSign){
      c.font="22px Nunito,sans-serif";c.textAlign="center";
      c.fillText(du.iceKing?"👑":"❄️",du.x+38,du.y-34);
    }
    c.restore();
  }
  /* inimigos: primeiro os que acabaram de morrer caindo (só
     visual), depois os vivos andando na direção do caminho */
  if(typeof animTrackDeaths==="function"){
    animTrackDeaths(view.boardId,view.enemies||[],time,geo);
    drawAnimDeathGhosts(c,view.boardId,time);
  }
  (view.enemies||[]).forEach(function(e){
    var pos=(e.x!==undefined&&e.y!==undefined)?{x:e.x,y:e.y}:posAtGeo(geo,e.dist||0);
    var w=e.size*((e.kind==="boss"||e.kind==="miniboss")?2.7:2.35);
    var frostStacks=e.frostStacks!==undefined?e.frostStacks:
      (typeof frostActive==="function"&&frostActive(e,time)?(e.frostStacks||0):0);
    if(frostStacks>0||e.iceShield||(e.iceShieldUntil||0)>time){
      c.save();
      c.strokeStyle=e.iceShield||(e.iceShieldUntil||0)>time
        ?"rgba(125,211,252,.95)":"rgba(56,189,248,.8)";
      c.lineWidth=e.iceShield||(e.iceShieldUntil||0)>time?4.5:3.5;
      c.beginPath();c.ellipse(pos.x,pos.y-2,e.size*1.05,e.size*0.92,0,0,6.29);
      c.stroke();
      c.font="16px Nunito,sans-serif";c.textAlign="center";
      c.fillText("❄️",pos.x-e.size*0.72,pos.y-e.size*0.55);
      c.restore();
    }
    if(geo.coop&&e.side==="partner"){
      /* Monstro do parceiro: anel roxo + 🤝, para saber onde ajudar. */
      c.save();
      c.strokeStyle="rgba(167,139,250,.95)";c.lineWidth=3.5;
      c.setLineDash([7,5]);
      c.beginPath();c.ellipse(pos.x,pos.y-2,e.size*1.08,e.size*0.94,0,0,6.29);
      c.stroke();c.setLineDash([]);
      c.font="15px Nunito,sans-serif";c.textAlign="center";
      c.fillText("🤝",pos.x+e.size*0.82,pos.y-e.size*0.72);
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
      /* Barra de HP do chefe SOBRE o próprio chefe (larga, com
         números) — nada de barra na frente do mapa tampando a vista. */
      /* Nome curto (habilidade vai no selo do HUD) e tudo preso
         dentro do canvas: nas bordas a placa desliza para dentro,
         nunca corta na esquerda/topo. */
      var bw=Math.min(230,e.size*2.9);
      /* Chefe perto do topo (spawn espelhado do oponente): a placa
         desce para baixo dele em vez de tampar/cortar no topo. */
      var barY=pos.y<120?Math.min(geo.H-30,pos.y+e.size+40)
        :Math.max(42,Math.min(geo.H-30,pos.y-e.size-30));
      var barX=Math.max(bw/2+8,Math.min(720-bw/2-8,pos.x));
      c.font="800 19px 'Baloo 2',sans-serif";c.textAlign="center";
      c.lineWidth=4;c.strokeStyle="rgba(0,0,0,.6)";
      var bl=(e.kind==="boss"?"👑 ":"⭐ ")+e.name+(e.abilityIcon?" "+e.abilityIcon:"");
      var blHalf=Math.min(350,c.measureText(bl).width/2);
      var blX=Math.max(blHalf+8,Math.min(720-blHalf-8,pos.x));
      c.strokeText(bl,blX,barY-16);c.fillStyle="#ffc93c";c.fillText(bl,blX,barY-16);
      c.fillStyle="rgba(0,0,0,.55)";roundRectOn(c,barX-bw/2,barY-10,bw,13,6);c.fill();
      c.fillStyle=pct>.5?"#43d17c":pct>.25?"#ffc93c":"#ff5d73";
      if(pct>0){roundRectOn(c,barX-bw/2+1.5,barY-8.5,(bw-3)*pct,10,5);c.fill();}
      if(e.hp!==undefined&&e.maxHp){
        c.font="900 14px Nunito,sans-serif";
        var hpTxt=Math.ceil(e.hp)+" / "+Math.ceil(e.maxHp);
        var hpHalf=c.measureText(hpTxt).width/2;
        var hpX=Math.max(hpHalf+8,Math.min(720-hpHalf-8,pos.x));
        c.lineWidth=3.5;c.strokeStyle="rgba(0,0,0,.65)";
        c.strokeText(hpTxt,hpX,barY+17);c.fillStyle="#fff";c.fillText(hpTxt,hpX,barY+17);
      }
    }else{
      var bw2=e.size*1.8, barY2=Math.max(12,pos.y-e.size-24);
      c.fillStyle="rgba(0,0,0,.45)";roundRectOn(c,pos.x-bw2/2,barY2,bw2,8,4);c.fill();
      c.fillStyle=pct>.5?"#43d17c":pct>.25?"#ffc93c":"#ff5d73";
      if(pct>0){roundRectOn(c,pos.x-bw2/2+1,barY2+1,(bw2-2)*pct,6,3);c.fill();}
    }
    var icons=e.icons!==undefined?e.icons:enemyStatusIcons(e,time);
    if(icons){
      c.font="14px Nunito,sans-serif";c.textAlign="center";
      c.fillText(icons,Math.max(24,Math.min(696,pos.x)),Math.max(16,pos.y-e.size-34));
    }
  });
  /* Projéteis e impactos com forma própria por tipo/lendária. */
  (view.projectiles||[]).forEach(function(pr){drawProjectileFx(c,pr,time);});
  (view.particles||[]).forEach(function(pa){drawParticleFx(c,pa,time);});
  c.globalAlpha=1;
  (view.floats||[]).forEach(function(fl){
    c.globalAlpha=Math.max(0,fl.life);
    c.font="900 "+Math.round(fl.size*1.18)+"px Nunito,sans-serif";
    c.textAlign="center";
    c.lineWidth=5;c.strokeStyle="rgba(43,32,24,.72)";
    var flHalf=Math.min(340,c.measureText(fl.text).width/2);
    var flX=Math.max(flHalf+8,Math.min(720-flHalf-8,fl.x));
    var flY=Math.max(22,Math.min(geo.H-12,fl.y));
    c.strokeText(fl.text,flX,flY);c.fillStyle=fl.color;c.fillText(fl.text,flX,flY);
  });
  c.globalAlpha=1;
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
  var units=Object.keys(G.board).map(function(k){
    var u=G.board[k], disp=speciesDisplay(u.species), b=bonuses[k]||{};
    return {c:u.c,r:u.r,species:u.species,stage:u.stage,pop:u.pop,
      dex:disp.form?disp.dex:fusionDex(u.species,u.stage),
      aura:disp.form?disp.form.fx.aura:null,
      formId:disp.form?disp.form.id:null,
      buffed:!!b.buffed,isSupport:!!b.isSupport,alignSize:b.alignSize||0,
      alignH:b.alignH||0,alignV:!!b.alignV,harmony:!!b.harmony,
      fury:!!b.fury,superior:!!b.superior,furyNeighbors:b.furyNeighbors||0,
      talentRows:speciesHasTalents(u.species)?talentUnlockedCount(META.cards[u.species]):null,
      blessFx:(u.blessFxUntil||0)>G.time,
      iceSign:!!u.iceSign,iceKing:!!u.iceKing,atk:attackAnimState(u,G.time),
      frozen:(u.frozenUntil||0)>G.time,swapCd:Math.max(0,(u.swapCdUntil||0)-G.time),
      fallback:TYPES[disp.type].icon};
  });
  var selectedInfo=null;
  if(G.selected&&G.board[key(G.selected.c,G.selected.r)]){
    var su=G.board[key(G.selected.c,G.selected.r)], sst=unitStats(su);
    /* Sem texto de seleção: só o necessário para desenhar o
       destaque, o círculo de curto alcance e os contornos de
       fusão/troca/bênção. */
    selectedInfo={stage:su.stage,species:su.species,swap:isSwapSpecies(su.species),
      bless:isBlessSpecies(su.species),shortRange:sst.shortRange};
  }
  var heroDisp=heroDisplay(G.hero.def);
  var dragView=null;
  if(window.BoardDrag&&BoardDrag&&BoardDrag.active){
    var du2=G.board[key(BoardDrag.fromC,BoardDrag.fromR)];
    if(du2){
      var ddisp=speciesDisplay(du2.species);
      var hover=dragHoverState(BoardDrag);
      dragView={active:true,fromC:BoardDrag.fromC,fromR:BoardDrag.fromR,
        x:BoardDrag.x,y:BoardDrag.y,stage:du2.stage,
        dex:ddisp.form?ddisp.dex:fusionDex(du2.species,du2.stage),
        aura:ddisp.form?ddisp.form.fx.aura:null,
        iceSign:!!du2.iceSign,iceKing:!!du2.iceKing,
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
    fitCanvas(canvas,ctx,coopGeo.H,phase.bg[1]);
    drawBoard(ctx,coopGeo,{
      boardId:"coop",
      drag:dragView,
      phase:phase,
      time:G.time,units:allUnits,enemies:G.enemies,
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
      guardians:G.guardians||[],
      partnerGuardians:pv?pv.guardians:[],
      articuno:articunoView(G.articuno,G.time),
      partnerArticuno:pv?pv.articuno:null,
      projectiles:G.projectiles.concat(pv?pv.projectiles:[]),
      particles:G.particles.concat(pv?pv.particles:[]),
      floats:G.floats,
      shake:G.shake,flash:G.flash,paused:G.paused,over:G.over
    });
    return;
  }
  fitCanvas(canvas,ctx,ARENA_H,phase.bg[1]);
  drawBoard(ctx,arenaGeometry(ARENA_H),{
    boardId:"player",
    drag:dragView,
    phase:phase,
    time:G.time,units:units,enemies:G.enemies,
    hero:{x:G.hero.x,y:G.hero.y,dex:heroDisp.dex,
      aura:heroDisp.form?heroDisp.form.fx.aura:null,atk:attackAnimState(G.hero,G.time),
      pop:G.hero.pop,abilityReady:G.hero.abilityCd<=0},
    selected:G.selected,selectedInfo:selectedInfo,lines:bonuses._lines,
    moltres:G.moltres?{inDeck:G.moltres.inDeck,souls:G.moltres.souls||0,
      threshold:moltresIdx>=0?moltresSoulsThreshold(talentBonuses(moltresIdx)):20}:null,
    guardians:G.guardians||[],
    articuno:articunoView(G.articuno,G.time),
    projectiles:G.projectiles,particles:G.particles,floats:G.floats,
    shake:G.shake,flash:G.flash,paused:G.paused,over:G.over
  });
}
/* Tabuleiro do oponente no PvP (bot simulado ou snapshot do
   Realtime), ESPELHADO na vertical: monstros dele nascem em cima
   e descem; os do jogador, embaixo, sobem. */
function drawOpponentBoard(){
  if(!oppCtx||!G||G.mode==="coop")return; /* coop é mapa único */
  var view=window.PVP?PVP.oppView():null;
  if(!view)return;
  fitCanvas(oppCanvas,oppCtx,OPP_GEO_MIRRORED.H,view.phase?view.phase.bg[1]:null);
  drawBoard(oppCtx,OPP_GEO_MIRRORED,mirrorOppView(view));
}
