/* ===== VISUAL DE BATALHA (personagens animados de verdade) =====
   Câmera de cima com leve inclinação, Pokémon DE FRENTE, grandes
   na casa (70–100%), como torres plantadas — e ANIMADOS quadro a
   quadro: o ciclo oficial animado de frente de cada espécie
   (sprites animados da geração V, GIF por dex) é decodificado
   aqui mesmo, sem biblioteca externa, e tocado no canvas SÓ
   quando há ação:
   - parado no tabuleiro (unidade, herói, guardião, arrastando):
     IMÓVEL na pose de frente da arte oficial grande sobre a
     plataforma — sem ciclo idle, sem balanço, sem virada, e sem
     nem baixar/decodificar o GIF;
   - atacar (unidade) ou usar a habilidade (herói): aí sim toca
     o ciclo animado durante o golpe, com avanço/recuo mirando o
     alvo (attackAnimTransform) + flash no disparo, e volta à
     pose parada ao terminar;
   - dano: flash branco (silhueta), recuo e amassada;
   - morrer: cai de lado, afunda e some (fantasma só visual);
   - monstros do caminho menores que a casa, ciclo preso à
     distância percorrida (parou/congelou, o ciclo para junto);
     chefões bem maiores. Sem espelhar a imagem de um lado para
     o outro: o personagem fica de frente, só inclina de leve.
   Todos os dex do jogo (115) têm GIF animado nessa fonte. O GIF
   baixa sob demanda (só de quem está atacando ou andando pelo
   caminho), os quadros decodificados ficam em cache com teto de
   espécies e, enquanto carrega ou se a rede falhar, o golpe sai
   com a arte oficial parada + avanço/flash como reserva — o jogo
   nunca quebra por causa do visual. Pixel art ampliada
   sem borrar (imageSmoothing desligado no desenho do quadro).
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

/* ---- sprites animados oficiais (GIF quadro a quadro) ---- */
function animGifUrl(dex){
  return "https://raw.githubusercontent.com/PokeAPI/sprites/master/"+
    "sprites/pokemon/versions/generation-v/black-white/animated/"+
    dex+".gif";
}
/* Decodificador GIF mínimo (LZW, transparência, descarte 1/2/3,
   entrelaçado). Puro: bytes -> quadros RGBA compostos, para dar
   para testar fora do navegador. Lança erro se não for GIF. */
function decodeGifFrames(bytes){
  var b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
  var p=0;
  function u8(){return b[p++];}
  function u16(){var v=b[p]|(b[p+1]<<8);p+=2;return v;}
  function subBlocks(){
    var out=[],n;
    while((n=u8())>0){for(var i=0;i<n;i++)out.push(b[p++]);}
    return out;
  }
  if(b.length<13||b[0]!==0x47||b[1]!==0x49||b[2]!==0x46)
    throw new Error("não é GIF");
  p=6;
  var W=u16(),H=u16(),packed=u8();p+=2;
  var gct=null;
  if(packed&0x80){
    var gn=3*(1<<((packed&7)+1));gct=b.subarray(p,p+gn);p+=gn;
  }
  var frames=[],delay=100,trans=-1,disposal=0;
  var canvas=new Uint8ClampedArray(W*H*4),prevRect=null,prevDisp=0,
      restore=null;
  while(p<b.length){
    var marker=u8();
    if(marker===0x3B)break;
    if(marker===0x21){
      var label=u8();
      if(label===0xF9){
        var sz=u8(),gp=u8();
        disposal=(gp>>2)&7;
        delay=u16()*10;if(delay<20)delay=100;
        var ti=u8();trans=(gp&1)?ti:-1;
        p+=sz-4;u8();
      }else subBlocks();
      continue;
    }
    if(marker!==0x2C)throw new Error("GIF inválido");
    var left=u16(),top=u16(),w=u16(),h=u16(),ip=u8();
    var pal=gct;
    if(ip&0x80){
      var ln=3*(1<<((ip&7)+1));pal=b.subarray(p,p+ln);p+=ln;
    }
    if(!pal)throw new Error("GIF sem paleta");
    var minCode=u8(),data=subBlocks();
    /* LZW */
    var clear=1<<minCode,eoi=clear+1;
    var dict,codeSize,bitPos=0;
    function resetDict(){
      dict=[];for(var i=0;i<clear;i++)dict.push([i]);
      dict.push(null);dict.push(null);codeSize=minCode+1;
    }
    function readCode(){
      var byteI=bitPos>>3;
      if(byteI>=data.length)return -1;
      var v=0,shift=0,need=codeSize,off=bitPos&7;
      while(need>0){
        var take=Math.min(need,8-off);
        v|=((data[byteI]>>off)&((1<<take)-1))<<shift;
        shift+=take;need-=take;off=0;byteI++;
      }
      bitPos+=codeSize;return v;
    }
    resetDict();
    var indices=[],prev=null,code;
    while((code=readCode())>=0){
      if(code===clear){resetDict();prev=null;continue;}
      if(code===eoi)break;
      var entry;
      if(dict[code])entry=dict[code];
      else if(prev)entry=prev.concat(prev[0]);
      else throw new Error("LZW inválido");
      for(var ei=0;ei<entry.length;ei++)indices.push(entry[ei]);
      if(prev){
        dict.push(prev.concat(entry[0]));
        if(dict.length===(1<<codeSize)&&codeSize<12)codeSize++;
      }
      prev=entry;
      if(indices.length>=w*h)break;
    }
    /* descarte do quadro anterior */
    if(prevRect&&prevDisp===2){
      for(var cy=prevRect.y;cy<prevRect.y+prevRect.h;cy++)
        for(var cx=prevRect.x;cx<prevRect.x+prevRect.w;cx++){
          var co=(cy*W+cx)*4;
          canvas[co]=canvas[co+1]=canvas[co+2]=canvas[co+3]=0;
        }
    }else if(prevDisp===3&&restore){
      canvas.set(restore);
    }
    restore=disposal===3?canvas.slice():null;
    var rows=[];
    if(ip&0x40){
      var starts=[0,4,2,1],steps=[8,8,4,2];
      for(var s=0;s<4;s++)
        for(var r=starts[s];r<h;r+=steps[s])rows.push(r);
    }else for(var r2=0;r2<h;r2++)rows.push(r2);
    for(var y=0;y<h;y++){
      var ry=top+rows[y];if(ry>=H)continue;
      for(var x=0;x<w;x++){
        var idx=indices[y*w+x];
        if(idx===undefined||idx===trans)continue;
        var rx=left+x;if(rx>=W)continue;
        var o=(ry*W+rx)*4,po=idx*3;
        canvas[o]=pal[po];canvas[o+1]=pal[po+1];
        canvas[o+2]=pal[po+2];canvas[o+3]=255;
      }
    }
    frames.push({width:W,height:H,delay:delay,
      data:canvas.slice()});
    prevRect={x:left,y:top,w:w,h:h};prevDisp=disposal;
    delay=100;trans=-1;disposal=0;
  }
  if(!frames.length)throw new Error("GIF sem quadros");
  return {width:W,height:H,frames:frames};
}
/* Cache por dex: só espécies em cena, teto com despejo do mais
   antigo. Estado: loading -> ready | failed (tenta de novo
   depois de 60s). Enquanto não está ready, vale a arte oficial. */
var ANIM_GIF_CACHE={},ANIM_GIF_ORDER=[],ANIM_GIF_MAX=36;
function animGifEntry(dex){
  var e=ANIM_GIF_CACHE[dex];
  if(e){
    if(e.state==="failed"&&Date.now()-e.at>60000){
      delete ANIM_GIF_CACHE[dex];e=null;
    }else return e;
  }
  e={state:"loading",frames:null,delays:null,total:0,w:0,h:0,
     sil:{},silN:0,at:Date.now()};
  ANIM_GIF_CACHE[dex]=e;
  ANIM_GIF_ORDER.push(dex);
  while(ANIM_GIF_ORDER.length>ANIM_GIF_MAX){
    var old=ANIM_GIF_ORDER.shift();
    if(old!==dex)delete ANIM_GIF_CACHE[old];
  }
  if(typeof fetch!=="function"||typeof document==="undefined"){
    e.state="failed";return e;
  }
  fetch(animGifUrl(dex),{cache:"force-cache"}).then(function(r){
    if(!r.ok)throw new Error("HTTP "+r.status);
    return r.arrayBuffer();
  }).then(function(buf){
    var gif=decodeGifFrames(new Uint8Array(buf));
    e.w=gif.width;e.h=gif.height;e.frames=[];e.delays=[];
    gif.frames.forEach(function(f){
      var cv=document.createElement("canvas");
      cv.width=f.width;cv.height=f.height;
      var cc=cv.getContext("2d");
      var img=cc.createImageData(f.width,f.height);
      img.data.set(f.data);cc.putImageData(img,0,0);
      e.frames.push(cv);e.delays.push(f.delay);
      e.total+=f.delay;
    });
    e.state=e.frames.length>1?"ready":"failed";
    e.at=Date.now();
  }).catch(function(){e.state="failed";e.at=Date.now();});
  return e;
}
/* Índice do quadro no instante t (segundos), respeitando o
   atraso de cada quadro do GIF. */
function animGifFrameAt(entry,t){
  if(!entry||entry.state!=="ready"||!entry.total)return -1;
  var ms=((t*1000)%entry.total+entry.total)%entry.total;
  for(var i=0;i<entry.delays.length;i++){
    ms-=entry.delays[i];
    if(ms<0)return i;
  }
  return entry.delays.length-1;
}
/* Silhueta colorida de um quadro animado (contorno/flash), em
   cache preguiçoso por quadro+cor dentro da entrada. */
function animGifSilhouette(entry,idx,color){
  var key=idx+"|"+color,hit=entry.sil[key];
  if(hit)return hit;
  var src=entry.frames[idx];if(!src)return null;
  var cv=document.createElement("canvas");
  cv.width=src.width;cv.height=src.height;
  var cc=cv.getContext("2d");
  cc.drawImage(src,0,0);
  cc.globalCompositeOperation="source-in";
  cc.fillStyle=color;cc.fillRect(0,0,cv.width,cv.height);
  if(entry.silN>28){entry.sil={};entry.silN=0;}
  entry.sil[key]=cv;entry.silN++;
  return cv;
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
  var reduced=(typeof fxReduced==="function")&&fxReduced();
  var amp=reduced?0.45:1;
  var t=opts.time||0, seed=opts.seed||0;
  /* Animação SÓ na ação: atacando (unidade/herói/guardião),
     andando pelo caminho (monstro/chefão) ou morrendo. Parado no
     tabuleiro é pose imóvel da arte oficial — e nem dispara o
     download/decodificação do GIF. */
  var wantAnim=opts.state==="walk"||opts.atk!=null||opts.dead!=null;
  var entry=(wantAnim&&typeof document!=="undefined")
    ?animGifEntry(dex):null;
  var animated=!!(entry&&entry.state==="ready");
  var im=(typeof imgFor==="function")?imgFor(dex):null;
  if(!animated&&(!im||!im.complete||!im.naturalWidth))return false;
  var dw,dh;
  if(animated){
    /* Cabe na caixa da casa mantendo a proporção do sprite,
       ancorado embaixo (pés na plataforma/caminho). */
    var fit=Math.min(w*1.12/entry.w,(w*1.04)/entry.h);
    dw=entry.w*fit;dh=entry.h*fit;
  }else{
    dw=w*((typeof artScale==="function")?artScale(dex):1);
    dh=dw*im.naturalHeight/im.naturalWidth;
  }
  var sx=1, sy=1, hop=0, tilt=0;
  if(opts.state==="walk"){
    /* O ciclo animado já anda; só um pulinho leve por cima. */
    var ph=(opts.phase||0)*Math.PI*2;
    hop=-Math.abs(Math.sin(ph))*w*0.02*amp;
    tilt=Math.sin(ph)*0.03*amp;
  }
  if(opts.atk!=null){
    var ap=Math.sin(Math.max(0,Math.min(1,opts.atk))*Math.PI);
    sy*=1+ap*0.05*amp; sx*=1-ap*0.03*amp;
    if(opts.facing!=null)tilt+=Math.cos(opts.facing)*ap*0.05*amp;
  }
  var hurt=Math.max(0,Math.min(1,opts.hurt||0));
  if(hurt>0){sy*=1-hurt*0.10; sx*=1+hurt*0.08;}
  var dead=opts.dead!=null?Math.max(0,Math.min(1,opts.dead)):null;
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
  c.scale(sx,sy);
  var q=(typeof fxQualityLevel==="function")?fxQualityLevel():0;
  var flash=Math.max(opts.flash||0,hurt*0.85);
  if(animated){
    /* Tempo do ciclo: andando usa a distância percorrida, então
       monstro parado/congelado congela o ciclo junto. No golpe o
       ciclo nasce do progresso do ataque (quadro inicial no
       começo do gesto, avançando até o fim dele) — entre um
       ataque e outro não há ciclo nenhum, é a pose parada. */
    var cycleT;
    if(opts.state==="walk")cycleT=(opts.phase||0)*0.85+seed*0.37;
    else if(opts.atk!=null)
      cycleT=Math.max(0,Math.min(1,opts.atk))*
        Math.min(0.9,entry.total/1000);
    else cycleT=t*(reduced?0.6:1)+seed*0.61; /* morte caindo */
    var idx=animGifFrameAt(entry,cycleT);
    var frame=entry.frames[idx];
    var dy=-dh*0.52; /* pés ancorados embaixo */
    if(q<2){
      var rimA=animGifSilhouette(entry,idx,
        opts.rim||"rgba(43,32,24,.55)");
      if(rimA){
        var baseA=c.globalAlpha;
        c.globalAlpha=baseA*(opts.rim?0.5:0.85);
        var grow=1.07;
        c.imageSmoothingEnabled=false;
        c.drawImage(rimA,-dw*grow/2,dy-(dh*grow-dh)/2,
          dw*grow,dh*grow);
        c.globalAlpha=baseA;
      }
    }
    if(opts.glow&&q===0&&!reduced){
      c.shadowColor=opts.glow;c.shadowBlur=16;
    }
    c.imageSmoothingEnabled=false; /* pixel art nítida */
    if(opts.filter&&"filter" in c)c.filter=opts.filter;
    c.drawImage(frame,-dw/2,dy,dw,dh);
    if("filter" in c)c.filter="none";
    c.shadowColor="transparent";c.shadowBlur=0;c.shadowOffsetY=0;
    if(flash>0.03){
      var whiteA=animGifSilhouette(entry,idx,"#ffffff");
      if(whiteA){
        c.globalAlpha*=Math.min(0.8,flash);
        c.drawImage(whiteA,-dw/2,dy,dw,dh);
      }
    }
    c.restore();
    return true;
  }
  /* Pose parada: arte oficial grande de frente, imóvel (unidade/
     herói sem atacar) — e também reserva do golpe enquanto o GIF
     carrega ou se a rede falhar. Sem espelhar, sem balanço. */
  var sprite=(typeof spriteFor==="function")
    ?spriteFor(dex,dw,opts.filter||null):null;
  if(q<2){
    var rim=silhouetteFor(dex,dw,opts.rim||"rgba(43,32,24,.55)");
    if(rim){
      var baseAlpha=c.globalAlpha;
      c.globalAlpha=baseAlpha*(opts.rim?0.5:0.85);
      var grow2=1.055;
      c.drawImage(rim,-dw*grow2/2,-dh*grow2/2,dw*grow2,dh*grow2);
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
