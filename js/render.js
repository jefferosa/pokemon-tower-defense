/* Desenho das arenas no canvas (jogador e, no PvP, oponente).
   Um único desenhista de tabuleiro (drawBoard) serve aos dois lados,
   com a MESMA orientação: monstros nascem embaixo-esquerda e terminam
   embaixo-direita, onde fica o cristal que tira coração. */
var canvas=$("arena"), ctx=canvas.getContext("2d");
var oppCanvas=$("oppArena"), oppCtx=oppCanvas?oppCanvas.getContext("2d"):null;
var OPP_GEO=arenaGeometry(440);

/* Canvas na resolução real do aparelho (devicePixelRatio, teto 3):
   o desenho lógico continua 720×H, mas a escala é UNIFORME nos dois
   eixos — se o espaço da tela não tiver exatamente a proporção
   lógica, a cena é centrada com respiro nas bordas em vez de
   achatar casas, Pokémon e formas de fusão. Vale para o tabuleiro
   do jogador e para o espelho do oponente. */
var canvasViews={};
function fitCanvas(cnv,c,logicalH,bg){
  if(!cnv||!c)return null;
  var rect=cnv.getBoundingClientRect();
  if(!rect.width||!rect.height)return null;
  var dpr=Math.max(1,Math.min(3,window.devicePixelRatio||1));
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
  c.fillStyle=bg||"#79b657";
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
  var h=Math.round(ARENA_W*wrap.clientHeight/wrap.clientWidth);
  h=Math.max(410,Math.min(1450,h));
  if(h===ARENA_H)return;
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
function drawPokemonOn(c,x,y,w,dex,opts){
  opts=opts||{};
  var im=imgFor(dex);
  var bob=Math.sin(opts.wob||0)*3;
  c.save();c.translate(x,y+bob);
  if(opts.tilt)c.rotate(Math.sin(opts.wob||0)*0.05);
  c.fillStyle="rgba(0,0,0,.22)";
  c.beginPath();c.ellipse(0,w*0.44,w*0.36,w*0.1,0,0,6.29);c.fill();
  if(im.complete&&im.naturalWidth>0){
    var h=w*im.naturalHeight/im.naturalWidth;
    c.drawImage(im,-w/2,-h/2,w,h);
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
  if(f.level>=6){c.shadowColor=f.color;c.shadowBlur=14+Math.sin((time||0)*5)*4;}
  fusionFramePath(c,x,y,stage,rx,ry);
  c.fillStyle=f.color+"33";c.fill();
  c.lineWidth=f.level>=6?5:4;c.strokeStyle=f.dark;c.stroke();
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

/* Desenha um tabuleiro completo numa geometria qualquer.
   view: {phase,time,units,enemies,hero,selected,selectedInfo,
          projectiles,particles,floats,shake,flash,paused,over}
   units: [{c,r,stage,dex,aura,pop,fallback}]
   enemies: [{dex,type,kind,name,size,dist,x,y,hp,maxHp,hpFrac,icons,flash,wob}]
   hero: {x,y,dex,aura,pop,abilityReady} */
function drawBoard(c,geo,view){
  var phase=view.phase, time=view.time||0;
  c.save();
  if(view.shake>0)c.translate(rand(-view.shake,view.shake),rand(-view.shake,view.shake));
  var bg=c.createLinearGradient(0,0,0,geo.H);
  bg.addColorStop(0,phase.bg[0]);bg.addColorStop(1,phase.bg[1]);
  c.fillStyle=bg;c.fillRect(-14,-14,748,geo.H+28);
  c.fillStyle="rgba(255,255,255,.09)";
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
  /* caminho: nasce embaixo-esquerda, sobe, atravessa o topo, desce e
     termina embaixo-direita (cristal/limite do coração) */
  c.lineCap="round";c.lineJoin="round";
  c.strokeStyle="rgba(0,0,0,.22)";c.lineWidth=54;
  c.beginPath();geo.path.forEach(function(pt,i){i?c.lineTo(pt[0],pt[1]):c.moveTo(pt[0],pt[1]);});c.stroke();
  c.strokeStyle=phase.path;c.lineWidth=46;
  c.beginPath();geo.path.forEach(function(pt,i){i?c.lineTo(pt[0],pt[1]):c.moveTo(pt[0],pt[1]);});c.stroke();
  c.strokeStyle="rgba(0,0,0,.16)";c.lineWidth=4;c.setLineDash([16,20]);
  c.beginPath();geo.path.forEach(function(pt,i){i?c.lineTo(pt[0],pt[1]):c.moveTo(pt[0],pt[1]);});c.stroke();
  c.setLineDash([]);
  /* portal embaixo-esquerda (nascimento) */
  var pulse=1+Math.sin(time*4)*0.08;
  c.save();c.translate(geo.portalX,geo.portalY);c.scale(pulse,pulse);
  c.fillStyle="#3b2f7a";c.beginPath();c.ellipse(0,0,24,32,0,0,6.29);c.fill();
  c.fillStyle="#7b61c9";c.beginPath();c.ellipse(0,0,15,23,0,0,6.29);c.fill();
  c.fillStyle="#c9b8ff";c.beginPath();c.ellipse(0,0,7,14,0,0,6.29);c.fill();
  c.restore();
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
  c.fillStyle="rgba(43,32,24,.72)";
  roundRectOn(c,geo.BX-12,geo.BY-12,COLS*geo.CW+24,ROWS*geo.CH+24,24);c.fill();
  c.strokeStyle="rgba(255,255,255,.72)";c.lineWidth=5;
  roundRectOn(c,geo.BX-9,geo.BY-9,COLS*geo.CW+18,ROWS*geo.CH+18,21);c.stroke();
  for(var cc=0;cc<COLS;cc++)for(var rr=0;rr<ROWS;rr++){
    var x=geo.BX+cc*geo.CW,y=geo.BY+rr*geo.CH;
    c.fillStyle=(cc+rr)%2?"rgba(132,204,22,.52)":"rgba(190,242,100,.58)";
    roundRectOn(c,x+3,y+3,geo.CW-6,geo.CH-6,14);c.fill();
    c.strokeStyle="rgba(54,83,20,.28)";c.lineWidth=2;c.stroke();
    c.fillStyle="rgba(255,255,255,.72)";
    c.save();c.translate(x+geo.CW/2,y+geo.CH/2);c.rotate(Math.PI/4);c.fillRect(-3,-3,6,6);c.restore();
  }
  /* seleção: círculo SÓ para carta de curto alcance (as demais têm
     alcance livre — mostra a prioridade de alvo num selo) */
  if(view.selected&&view.selectedInfo){
    var sctr=cellCenterGeo(geo,view.selected.c,view.selected.r);
    if(view.selectedInfo.shortRange>0){
      c.fillStyle="rgba(255,255,255,.14)";
      c.beginPath();c.arc(sctr.x,sctr.y,view.selectedInfo.shortRange,0,6.29);c.fill();
      c.strokeStyle="rgba(255,255,255,.75)";c.lineWidth=2.5;c.setLineDash([8,7]);
      c.beginPath();c.arc(sctr.x,sctr.y,view.selectedInfo.shortRange,0,6.29);c.stroke();c.setLineDash([]);
    }
    (view.units||[]).forEach(function(o){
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
      var oc=cellCenterGeo(geo,o.c,o.r);
      c.strokeStyle=isBless?"#4cc96f":isSwap?"#a78bfa":"#ffc93c";c.lineWidth=4;
      roundRectOn(c,geo.BX+o.c*geo.CW+5,geo.BY+o.r*geo.CH+5,geo.CW-10,geo.CH-10,15);c.stroke();
      c.fillStyle=isBless?"#7bf0a8":isSwap?"#c4b5fd":"#ffc93c";
      c.font="900 15px Nunito,sans-serif";c.textAlign="center";
      c.fillText(isBless?"+1 NÍVEL ⏰":isSwap?"TROCAR":"FUNDIR",oc.x,geo.BY+o.r*geo.CH+22);
    });
    var label=view.selectedInfo.label;
    if(label){
      c.font="900 17px Nunito,sans-serif";c.textAlign="center";
      var tw=c.measureText(label).width+22;
      var lx=Math.max(tw/2+4,Math.min(716-tw/2,sctr.x));
      var ly=Math.max(24,sctr.y-geo.CH/2-16);
      c.fillStyle="rgba(3,14,43,.78)";
      roundRectOn(c,lx-tw/2,ly-19,tw,27,13);c.fill();
      c.strokeStyle="rgba(255,255,255,.5)";c.lineWidth=1.5;c.stroke();
      c.fillStyle="#fff";c.fillText(label,lx,ly);
    }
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
  /* herói guardando o cristal */
  var hero=view.hero;
  if(hero){
    c.fillStyle="rgba(0,0,0,.25)";
    c.beginPath();c.ellipse(hero.x,hero.y+44,42,11,0,0,6.29);c.fill();
    c.fillStyle="#8a6a1f";
    c.beginPath();c.ellipse(hero.x,hero.y+38,40,13,0,0,6.29);c.fill();
    c.fillStyle="#ffc93c";
    c.beginPath();c.ellipse(hero.x,hero.y+34,40,13,0,0,6.29);c.fill();
    if(hero.abilityReady){
      c.strokeStyle="rgba(255,201,60,"+(0.6+Math.sin(time*6)*0.35)+")";c.lineWidth=4;
      c.beginPath();c.arc(hero.x,hero.y-4,54+Math.sin(time*6)*3,0,6.29);c.stroke();
    }
    if(hero.aura){
      c.strokeStyle=hero.aura;c.lineWidth=4;
      c.beginPath();c.ellipse(hero.x,hero.y+36,48,14,0,0,6.29);c.stroke();
    }
    var heroW=(hero.aura?118:104)*(1+(hero.pop||0)*0.25);
    drawPokemonOn(c,hero.x,hero.y-6,heroW,hero.dex,{wob:time*3,tilt:true,fallback:"⭐"});
  }
  /* Sincronia Mental do Mewtwo: linha horizontal rosa (dano),
     vertical violeta (velocidade); cruzamento ganha selo Harmonia. */
  (view.lines||[]).forEach(function(line){
    var first=cellCenterGeo(geo,line.cells[0].c,line.cells[0].r);
    var last=cellCenterGeo(geo,line.cells[line.cells.length-1].c,
      line.cells[line.cells.length-1].r);
    var off=line.dir==="h"?30:0;
    c.save();
    c.strokeStyle=line.dir==="h"
      ?"rgba(242,114,184,"+(0.55+Math.sin(time*6)*0.25)+")"
      :"rgba(139,92,246,"+(0.55+Math.sin(time*6)*0.25)+")";
    c.lineWidth=line.size>=5?16:12;c.lineCap="round";
    c.beginPath();c.moveTo(first.x,first.y+off);c.lineTo(last.x,last.y+off);c.stroke();
    c.strokeStyle="rgba(255,255,255,.85)";c.lineWidth=3;
    c.beginPath();c.moveTo(first.x,first.y+off);c.lineTo(last.x,last.y+off);c.stroke();
    c.restore();
  });
  /* Pokémon no tabuleiro */
  (view.units||[]).forEach(function(u){
    var ctr=cellCenterGeo(geo,u.c,u.r);
    var isDragSource=view.drag&&view.drag.active&&
      view.drag.fromC===u.c&&view.drag.fromR===u.r;
    if(isDragSource)c.globalAlpha=0.35;
    c.fillStyle="rgba(0,0,0,.18)";
    c.beginPath();c.ellipse(ctr.x,ctr.y+38,38,10,0,0,6.29);c.fill();
    if(view.selected&&view.selected.c===u.c&&view.selected.r===u.r){
      c.strokeStyle="#ffffff";c.lineWidth=4;
      roundRectOn(c,geo.BX+u.c*geo.CW+4,geo.BY+u.r*geo.CH+4,geo.CW-8,geo.CH-8,16);c.stroke();
    }
    if(u.aura){
      c.strokeStyle=u.aura;c.lineWidth=4;
      c.beginPath();c.ellipse(ctr.x,ctr.y+40,42,11,0,0,6.29);c.stroke();
    }
    if(u.fury){
      /* Fúria Ígnea: chamas animadas ao redor + anel de fogo.
         Efeito sobre a forma atual (talento/fusão continuam
         visíveis: moldura, número e arte não são escondidos). */
      c.save();
      for(var fi=0;fi<8;fi++){
        var fa=fi/8*6.283+Math.sin(time*5+fi)*0.12;
        var fx=ctr.x+Math.cos(fa)*44, fy=ctr.y-2+Math.sin(fa)*40;
        var fh=20+Math.sin(time*9+fi*1.7)*6;
        var fg=c.createLinearGradient(fx,fy+8,fx,fy-fh);
        fg.addColorStop(0,"rgba(194,65,12,.95)");
        fg.addColorStop(0.55,"rgba(255,123,60,.95)");
        fg.addColorStop(1,"rgba(255,217,60,.95)");
        c.fillStyle=fg;
        c.beginPath();
        c.moveTo(fx-8,fy+8);
        c.quadraticCurveTo(fx-9,fy-fh*0.4,fx,fy-fh);
        c.quadraticCurveTo(fx+9,fy-fh*0.4,fx+8,fy+8);
        c.quadraticCurveTo(fx,fy+13,fx-8,fy+8);
        c.fill();
      }
      c.strokeStyle="rgba(255,123,60,"+(0.8+Math.sin(time*7)*0.2)+")";
      c.lineWidth=4.5;
      c.beginPath();c.ellipse(ctr.x,ctr.y-2,52,47,0,0,6.29);c.stroke();
      c.strokeStyle="rgba(255,217,60,.9)";c.lineWidth=2.5;
      c.beginPath();c.ellipse(ctr.x,ctr.y-2,57,52,0,0,6.29);c.stroke();
      c.restore();
    }
    drawFusionFrame(c,ctr.x,ctr.y-2,u.stage,1,time);
    var w=((u.aura?86:76)+u.stage*3.5)*(u.fury?1.1:1)*(1+(u.pop||0)*0.35);
    drawPokemonOn(c,ctr.x,ctr.y-4,w,u.dex,
      {wob:time*3+u.c+u.r*2,tilt:true,fallback:u.fallback||"❓"});
    /* suporte em campo: anel dourado na base; buffado: ✨ discreto;
       alinhado: 🔗 com o tamanho da linha */
    if(u.isSupport){
      c.strokeStyle="rgba(255,217,60,"+(0.65+Math.sin(time*5)*0.3)+")";c.lineWidth=3.5;
      c.beginPath();c.ellipse(ctr.x,ctr.y+40,46,12,0,0,6.29);c.stroke();
    }
    if(u.buffed){
      c.font="16px Nunito,sans-serif";c.textAlign="center";
      c.fillText("✨",ctr.x+geo.CW/2-14,ctr.y-geo.CH/2+20);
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
    if(u.swapCd>0){
      c.font="900 14px Nunito,sans-serif";c.textAlign="center";
      c.lineWidth=3.5;c.strokeStyle="rgba(0,0,0,.6)";
      var swapTxt="🔮"+Math.ceil(u.swapCd)+"s";
      c.strokeText(swapTxt,ctr.x+geo.CW/2-24,ctr.y-geo.CH/2+20);
      c.fillStyle="#c4b5fd";c.fillText(swapTxt,ctr.x+geo.CW/2-24,ctr.y-geo.CH/2+20);
    }
    if(u.fury){
      c.font="900 13px Nunito,sans-serif";c.textAlign="center";
      c.lineWidth=3.5;c.strokeStyle="rgba(0,0,0,.65)";
      c.strokeText("🔥 FÚRIA",ctr.x,ctr.y-geo.CH/2+16);
      c.fillStyle="#ffb03c";c.fillText("🔥 FÚRIA",ctr.x,ctr.y-geo.CH/2+16);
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
    drawPokemonOn(c,du.x,du.y-6,(du.aura?96:86)+du.stage*3.5,du.dex,
      {wob:time*3,tilt:true,fallback:du.fallback||"❓"});
    c.restore();
  }
  /* inimigos */
  (view.enemies||[]).forEach(function(e){
    var pos=(e.x!==undefined&&e.y!==undefined)?{x:e.x,y:e.y}:posAtGeo(geo,e.dist||0);
    var w=e.size*2.5;
    drawPokemonOn(c,pos.x,pos.y-4,w,e.dex,{wob:time*7+(e.wob||0),tilt:true,flash:e.flash||0,fallback:TYPES[e.type]?TYPES[e.type].icon:"❓"});
    var pct=e.hpFrac!==undefined?Math.max(0,Math.min(1,e.hpFrac))
      :Math.max(0,e.hp/e.maxHp);
    if(e.kind==="boss"||e.kind==="miniboss"){
      /* Barra de HP do chefe SOBRE o próprio chefe (larga, com
         números) — nada de barra na frente do mapa tampando a vista. */
      var bw=e.size*2.9, barY=Math.max(30,pos.y-e.size-30);
      c.font="800 19px 'Baloo 2',sans-serif";c.textAlign="center";
      c.lineWidth=4;c.strokeStyle="rgba(0,0,0,.6)";
      var bl=(e.kind==="boss"?"👑 ":"⭐ ")+e.name+
        (e.abilityIcon?" "+e.abilityIcon+" "+(e.abilityShort||""):"");
      c.strokeText(bl,pos.x,barY-16);c.fillStyle="#ffc93c";c.fillText(bl,pos.x,barY-16);
      c.fillStyle="rgba(0,0,0,.55)";roundRectOn(c,pos.x-bw/2,barY-10,bw,13,6);c.fill();
      c.fillStyle=pct>.5?"#43d17c":pct>.25?"#ffc93c":"#ff5d73";
      if(pct>0){roundRectOn(c,pos.x-bw/2+1.5,barY-8.5,(bw-3)*pct,10,5);c.fill();}
      if(e.hp!==undefined&&e.maxHp){
        c.font="900 14px Nunito,sans-serif";
        var hpTxt=Math.ceil(e.hp)+" / "+Math.ceil(e.maxHp);
        c.lineWidth=3.5;c.strokeStyle="rgba(0,0,0,.65)";
        c.strokeText(hpTxt,pos.x,barY+17);c.fillStyle="#fff";c.fillText(hpTxt,pos.x,barY+17);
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
      c.fillText(icons,pos.x,Math.max(16,pos.y-e.size-34));
    }
  });
  (view.projectiles||[]).forEach(function(pr){
    var col=TYPES[pr.type].color;
    c.fillStyle=col;
    c.beginPath();c.arc(pr.x,pr.y,(pr.hero?9:6)+Math.min(pr.stage||0,6)*1.1,0,6.29);c.fill();
    c.fillStyle="rgba(255,255,255,.9)";
    c.beginPath();c.arc(pr.x-2,pr.y-2,2.6,0,6.29);c.fill();
  });
  (view.particles||[]).forEach(function(pa){
    c.globalAlpha=Math.max(0,pa.life/pa.max);
    if(pa.bolt){
      c.strokeStyle=pa.color;c.lineWidth=3.5;c.lineCap="round";
      c.beginPath();c.moveTo(pa.x1,pa.y1);
      var mx=(pa.x1+pa.x2)/2+rand(-14,14),my=(pa.y1+pa.y2)/2+rand(-14,14);
      c.lineTo(mx,my);c.lineTo(pa.x2,pa.y2);c.stroke();
    }else{
      c.fillStyle=pa.color;
      c.beginPath();c.arc(pa.x,pa.y,pa.size,0,6.29);c.fill();
    }
  });
  c.globalAlpha=1;
  (view.floats||[]).forEach(function(fl){
    c.globalAlpha=Math.max(0,fl.life);
    c.font="900 "+fl.size+"px Nunito,sans-serif";c.textAlign="center";
    c.lineWidth=4;c.strokeStyle="rgba(0,0,0,.55)";
    c.strokeText(fl.text,fl.x,fl.y);c.fillStyle=fl.color;c.fillText(fl.text,fl.x,fl.y);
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
  var bonuses=computeBoardBonuses(G.board,G.hero.def,
    {silenced:G.mode==="pvp"&&window.pvpBossAura?pvpBossAura(G.enemies).silenced:false,
     alignMul:alignIdx>=0?talentBonuses(alignIdx).alignMul:1,
     supportMulBySpecies:supportMulBySpecies});
  var units=Object.keys(G.board).map(function(k){
    var u=G.board[k], disp=speciesDisplay(u.species), b=bonuses[k]||{};
    return {c:u.c,r:u.r,species:u.species,stage:u.stage,pop:u.pop,
      dex:disp.form?disp.dex:fusionDex(u.species,u.stage),
      aura:disp.form?disp.form.fx.aura:null,
      buffed:!!b.buffed,isSupport:!!b.isSupport,alignSize:b.alignSize||0,
      alignH:b.alignH||0,alignV:!!b.alignV,harmony:!!b.harmony,
      fury:!!b.fury,furyNeighbors:b.furyNeighbors||0,
      blessFx:(u.blessFxUntil||0)>G.time,
      frozen:(u.frozenUntil||0)>G.time,swapCd:Math.max(0,(u.swapCdUntil||0)-G.time),
      fallback:TYPES[disp.type].icon};
  });
  var selectedInfo=null;
  if(G.selected&&G.board[key(G.selected.c,G.selected.r)]){
    var su=G.board[key(G.selected.c,G.selected.r)], sst=unitStats(su);
    var sb=bonuses[key(su.c,su.r)]||{};
    var synergy=(isBlessSpecies(su.species)?" · ⏰ arraste p/ cima de outra carta: ela sobe +1 nível de fusão e o Celebi é consumido":"")+
      (sb.fury?" · 🔥 FÚRIA ÍGNEA: "+(1+(sb.extraTargets||0))+
        " alvos, +"+Math.round(FURY_DMG_BONUS*100)+"% dano e área":
        sb.furyNeighbors?" · 🔥 "+sb.furyNeighbors+" Moltres ao lado = "+
        (1+sb.furyNeighbors)+" alvos"+
        (sb.furyCritChance?" · +"+Math.round(sb.furyCritChance*100)+"% crítico":""):"")+
      (sb.harmony?" · ✦ HARMONIA +"+Math.round(sb.alignDmg*100)+
        "% dano, +"+Math.round(sb.alignRate*100)+"% vel. e área":
        sb.alignH?" · 🧠 linha ↔×"+sb.alignH+" +"+Math.round(sb.alignDmg*100)+"% dano":
        sb.alignV?" · 🧠 coluna ↕ +"+Math.round(sb.alignRate*100)+"% velocidade":"")+
      (sb.buffed?" · ✨ suporte +"+Math.round(sb.supportDmg*100)+"% dano"+
        (sb.supportRate?" +"+Math.round(sb.supportRate*100)+"% vel.":""):"");
    selectedInfo={stage:su.stage,species:su.species,swap:isSwapSpecies(su.species),
      bless:isBlessSpecies(su.species),shortRange:sst.shortRange,
      label:fusionLabel(su.stage)+" · "+targetingText(SPECIES[su.species])+synergy};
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
        fallback:TYPES[ddisp.type].icon,
        hoverCell:hover?hover.cell:null,
        hoverKind:hover?hover.kind:null,hoverLabel:hover?hover.label:null};
    }
  }
  var phase=PHASES[G.themePhase!=null?G.themePhase:G.phase];
  fitCanvas(canvas,ctx,ARENA_H,phase.bg[1]);
  drawBoard(ctx,arenaGeometry(ARENA_H),{
    drag:dragView,
    phase:phase,
    time:G.time,units:units,enemies:G.enemies,
    hero:{x:G.hero.x,y:G.hero.y,dex:heroDisp.dex,
      aura:heroDisp.form?heroDisp.form.fx.aura:null,
      pop:G.hero.pop,abilityReady:G.hero.abilityCd<=0},
    selected:G.selected,selectedInfo:selectedInfo,lines:bonuses._lines,
    projectiles:G.projectiles,particles:G.particles,floats:G.floats,
    shake:G.shake,flash:G.flash,paused:G.paused,over:G.over
  });
}
/* Tabuleiro do oponente no PvP (espelho vivo: bot simulado ou
   snapshot recebido pelo Realtime), mesmo sentido do caminho. */
function drawOpponentBoard(){
  if(!oppCtx||!window.PVP)return;
  var view=PVP.oppView();
  if(!view)return;
  fitCanvas(oppCanvas,oppCtx,OPP_GEO.H,view.phase?view.phase.bg[1]:null);
  drawBoard(oppCtx,OPP_GEO,view);
}
