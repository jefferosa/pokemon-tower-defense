/* ===== VISUAL DE BATALHA (personagens de frente, estilo cartoon) =====
   Câmera de cima com leve inclinação, mas os Pokémon são vistos DE
   FRENTE, grandes na casa (70–100%), como torres plantadas:
   - arte oficial de cada espécie como base (frente, cores certas),
     com contorno suave, brilho da raridade e sombra discreta;
   - parado: respiração com squash-and-stretch leve e balanço;
   - atacar: avanço/recuo mirando o alvo (attackAnimTransform) +
     esticada e flash no disparo;
   - dano: flash branco (silhueta), recuo e amassada;
   - morrer: cai de lado, afunda e some (fantasma só visual);
   - monstros do caminho menores que a casa, balanço de caminhada
     preso à distância percorrida e virados para o sentido do fluxo
     (espelho horizontal); chefões bem maiores.
   Vale para TODAS as espécies de uma vez (sem lote parcial): quem
   desenha é drawFrontPokemon, usando o sprite oficial pré-escalado
   (spriteFor, em render.js) e silhuetas em cache para contorno e
   flash — no quadro da batalha é só copiar imagens. Sem asset novo.
   A plataforma colorida por raridade + pontinhos de rank ficam em
   drawUnitPlatform. É só visual: nenhuma regra de batalha muda. */

/* Paleta da plataforma/brilho por raridade da carta. */
var RARITY_PLATFORM={
  comum:   {top:"#d7f0a8",face:"#8fce4e",edge:"#4e7d26",rim:"rgba(163,217,92,.85)", dot:"#3f6212"},
  raro:    {top:"#bfe3ff",face:"#4aa3e8",edge:"#1d5f9e",rim:"rgba(96,180,255,.9)",  dot:"#eaf6ff"},
  epico:   {top:"#e9d5ff",face:"#9b5de5",edge:"#5b2a9e",rim:"rgba(183,124,255,.92)",dot:"#f6ecff"},
  lendario:{top:"#fff3b0",face:"#f5b921",edge:"#9a6a06",rim:"rgba(255,201,60,.95)", dot:"#7a5200"},
  heroi:   {top:"#ffe9a8",face:"#f0a832",edge:"#8a5a10",rim:"rgba(255,201,60,.95)", dot:"#6b4400"}
};
function rarityPlatform(rarity){
  return RARITY_PLATFORM[rarity]||RARITY_PLATFORM.comum;
}

/* Plataforma da casa ocupada: laje arredondada com face superior
   clara e borda frontal escura (volume), brilho da raridade e
   pontinhos de rank (nível de fusão) na base. cx,cy = centro da
   casa; cw,ch = tamanho da casa. */
function drawUnitPlatform(c,cx,cy,cw,ch,rarity,stage,time){
  var pal=rarityPlatform(rarity);
  var pw=cw*0.94, ph=Math.max(20,ch*0.30);
  var px=cx-pw/2, py=cy+ch/2-ph-3;
  c.save();
  c.fillStyle="rgba(38,64,18,.35)";
  c.beginPath();c.ellipse(cx,py+ph+3,pw*0.48,7,0,0,6.29);c.fill();
  var reduced=(typeof fxReduced==="function")&&fxReduced();
  if(!reduced){
    var pulse=0.55+Math.sin((time||0)*4+cx*0.02)*0.18;
    c.globalAlpha=pulse;
    c.strokeStyle=pal.rim;c.lineWidth=5;
    roundRectOn(c,px-3,py-3,pw+6,ph+6,15);c.stroke();
    c.globalAlpha=1;
  }
  c.fillStyle=pal.edge;
  roundRectOn(c,px,py+5,pw,ph,13);c.fill();
  var grad=c.createLinearGradient(0,py,0,py+ph);
  grad.addColorStop(0,pal.top);grad.addColorStop(0.45,pal.face);
  grad.addColorStop(1,pal.face);
  c.fillStyle=grad;
  roundRectOn(c,px,py,pw,ph-4,13);c.fill();
  c.strokeStyle="rgba(255,255,255,.75)";c.lineWidth=2;
  roundRectOn(c,px+1.5,py+1.5,pw-3,ph-7,12);c.stroke();
  var dots=Math.max(1,Math.min(7,(stage||0)+1));
  var gap=11, total=(dots-1)*gap;
  for(var i=0;i<dots;i++){
    var dx=cx-total/2+i*gap, dy=py+ph-9;
    c.beginPath();c.arc(dx,dy,3.4,0,6.29);
    c.fillStyle=pal.dot;c.fill();
    c.lineWidth=1.4;c.strokeStyle="rgba(255,255,255,.9)";c.stroke();
  }
  c.restore();
}

/* Silhueta colorida do sprite (contorno/flash), em cache por
   dex+tamanho+cor. Usa o sprite pré-escalado de render.js. */
var SILHOUETTE_CACHE={}, SILHOUETTE_N=0;
function silhouetteFor(dex,dw,color){
  var bucket=Math.max(16,Math.round(dw/8)*8);
  var key=dex+"|"+bucket+"|"+color;
  var hit=SILHOUETTE_CACHE[key];
  if(hit)return hit;
  var sprite=(typeof spriteFor==="function")?spriteFor(dex,dw,null):null;
  if(!sprite)return null;
  var cv=document.createElement("canvas");
  cv.width=sprite.width; cv.height=sprite.height;
  var cc=cv.getContext("2d");
  cc.drawImage(sprite,0,0);
  cc.globalCompositeOperation="source-in";
  cc.fillStyle=color;cc.fillRect(0,0,cv.width,cv.height);
  if(SILHOUETTE_N>160){SILHOUETTE_CACHE={};SILHOUETTE_N=0;}
  SILHOUETTE_CACHE[key]=cv; SILHOUETTE_N++;
  return cv;
}

/* Desenha o Pokémon DE FRENTE, centrado em (x,y), largura w.
   opts: {time, seed, state:"idle"|"walk", phase (ciclo do passo),
          atk:0..1|null, hurt:0..1, dead:0..1|null, facing (rad),
          rim (cor do brilho), glow, filter, flash, fallback, alpha}
   Devolve false se a arte ainda não carregou (fallback no render). */
function drawFrontPokemon(c,x,y,w,dex,opts){
  opts=opts||{};
  var im=(typeof imgFor==="function")?imgFor(dex):null;
  if(!im||!im.complete||!im.naturalWidth)return false;
  var reduced=(typeof fxReduced==="function")&&fxReduced();
  var amp=reduced?0.45:1;
  var t=opts.time||0, seed=opts.seed||0;
  var dw=w*((typeof artScale==="function")?artScale(dex):1);
  var dh=dw*im.naturalHeight/im.naturalWidth;
  var sx=1, sy=1, hop=0, tilt=0;
  if(opts.state==="walk"){
    var ph=(opts.phase||0)*Math.PI*2;
    hop=-Math.abs(Math.sin(ph))*w*0.055*amp;
    tilt=Math.sin(ph)*0.07*amp;
    sy=1+Math.sin(ph*2)*0.035*amp; sx=1-Math.sin(ph*2)*0.03*amp;
  }else{
    var br=Math.sin(t*3.1+seed*1.7);
    sy=1+br*0.028*amp; sx=1-br*0.022*amp;
    hop=-Math.max(0,br)*w*0.012*amp;
    tilt=Math.sin(t*1.9+seed)*0.02*amp;
  }
  if(opts.atk!=null){
    var ap=Math.sin(Math.max(0,Math.min(1,opts.atk))*Math.PI);
    sy*=1+ap*0.07*amp; sx*=1-ap*0.045*amp;
  }
  var hurt=Math.max(0,Math.min(1,opts.hurt||0));
  if(hurt>0){sy*=1-hurt*0.10; sx*=1+hurt*0.08;}
  var dead=opts.dead!=null?Math.max(0,Math.min(1,opts.dead)):null;
  var flip=false;
  if(opts.facing!=null&&Math.cos(opts.facing)<-0.25)flip=true;
  c.save();
  c.translate(x,y);
  if(opts.alpha!=null)c.globalAlpha*=opts.alpha;
  c.fillStyle="rgba(30,50,16,.30)";
  c.beginPath();c.ellipse(0,dh*0.44,dw*0.34,dh*0.085,0,0,6.29);c.fill();
  if(dead!=null){
    c.globalAlpha*=1-dead*0.92;
    c.translate(0,dead*w*0.14);
    c.rotate(dead*1.25);
    c.scale(1,1-dead*0.35);
  }
  c.translate(0,hop);
  if(hurt>0&&opts.facing!=null)
    c.translate(-Math.cos(opts.facing)*hurt*w*0.06,
                -Math.sin(opts.facing)*hurt*w*0.03);
  c.rotate(tilt);
  c.scale((flip?-1:1)*sx,sy);
  var sprite=(typeof spriteFor==="function")
    ?spriteFor(dex,dw,opts.filter||null):null;
  var q=(typeof fxQualityLevel==="function")?fxQualityLevel():0;
  if(q<2){
    var rim=silhouetteFor(dex,dw,opts.rim||"rgba(43,32,24,.55)");
    if(rim){
      var baseAlpha=c.globalAlpha;
      c.globalAlpha=baseAlpha*(opts.rim?0.5:0.85);
      var grow=1.055;
      c.drawImage(rim,-dw*grow/2,-dh*grow/2,dw*grow,dh*grow);
      c.globalAlpha=baseAlpha;
    }
  }
  if(opts.glow&&q===0&&!reduced){
    c.shadowColor=opts.glow;c.shadowBlur=16;
  }
  if(sprite)c.drawImage(sprite,-dw/2,-dh/2,dw,dh);
  else{
    if(opts.filter&&"filter" in c)c.filter=opts.filter;
    c.drawImage(im,-dw/2,-dh/2,dw,dh);
    if("filter" in c)c.filter="none";
  }
  c.shadowColor="transparent";c.shadowBlur=0;c.shadowOffsetY=0;
  var flash=Math.max(opts.flash||0,hurt*0.85);
  if(flash>0.03){
    var white=silhouetteFor(dex,dw,"#ffffff");
    if(white){
      c.globalAlpha*=Math.min(0.8,flash);
      c.drawImage(white,-dw/2,-dh/2,dw,dh);
    }
  }
  c.restore();
  return true;
}

/* ---- fantasmas de morte (só visual, por tabuleiro) ---- */
var ANIM_DEATH_GHOSTS={};
var ANIM_SEEN_ENEMIES={};
function animTrackDeaths(boardId,enemies,time,geo){
  boardId=boardId||"board";
  var seen=ANIM_SEEN_ENEMIES[boardId]||(ANIM_SEEN_ENEMIES[boardId]=new Map());
  var ghosts=ANIM_DEATH_GHOSTS[boardId]||(ANIM_DEATH_GHOSTS[boardId]=[]);
  var alive=new Set();
  (enemies||[]).forEach(function(e){
    if(!e||typeof e!=="object")return;
    alive.add(e);
    var pos=(e.x!==undefined&&e.y!==undefined)?{x:e.x,y:e.y}
      :posAtGeo(geo,e.dist||0);
    var hpFrac=e.hpFrac!==undefined?e.hpFrac
      :(e.maxHp?Math.max(0,e.hp/e.maxHp):1);
    var prev=seen.get(e);
    seen.set(e,{frames:(prev?prev.frames:0)+1,x:pos.x,y:pos.y,
      dex:e.dex,size:e.size||21,dist:e.dist||0,side:e.side||null,
      hpFrac:hpFrac,flash:e.flash||0,time:time});
  });
  var vanished=[];
  seen.forEach(function(info,e){
    if(!alive.has(e)){vanished.push(info);seen.delete(e);}
  });
  if(ghosts.length&&time<ghosts[0].start-0.5)ghosts.length=0;
  if(vanished.length>0&&vanished.length<=3){
    vanished.forEach(function(info){
      if(info.frames<3)return;
      var pathLen=geo&&geo.pathLen?geo.pathLen:0;
      if(pathLen&&info.dist>pathLen-36)return;
      if(info.hpFrac>0.62&&!(info.flash>0))return;
      if(ghosts.length>=18)ghosts.shift();
      ghosts.push({x:info.x,y:info.y,dex:info.dex,size:info.size,
        facing:animEnemyFacing(geo,info),start:time});
    });
  }
  for(var i=ghosts.length-1;i>=0;i--)
    if(time-ghosts[i].start>0.55)ghosts.splice(i,1);
  return ghosts;
}
function animEnemyFacing(geo,e){
  if(!geo||!geo.segs)return Math.PI/2;
  var g=geo;
  if(geo.coop&&e&&e.side==="partner"&&geo.partnerSegs)
    g={segs:geo.partnerSegs,pathLen:geo.partnerPathLen};
  var d=e?e.dist||0:0;
  var a=posAtGeo(g,Math.max(0,d-2)), b=posAtGeo(g,d+14);
  var dx=b.x-a.x, dy=b.y-a.y;
  if(!dx&&!dy)return Math.PI/2;
  return Math.atan2(dy,dx);
}
function drawAnimDeathGhosts(c,boardId,time){
  var ghosts=ANIM_DEATH_GHOSTS[boardId||"board"]||[];
  ghosts.forEach(function(g){
    var p=(time-g.start)/0.55;
    if(p<0||p>1)return;
    drawFrontPokemon(c,g.x,g.y-4,g.size*2.5,g.dex,
      {state:"idle",time:time,facing:g.facing,dead:p});
  });
}
