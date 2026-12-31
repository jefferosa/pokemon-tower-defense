/* ===== VISUAL DE BATALHA (sprites chibi de cima) =====
   Personagens no estilo chibi top-down: cabeça enorme vista de
   cima-frente, corpinho curto embaixo, contorno escuro grosso e
   sombreamento cartoon brilhante (3 folhas em
   assets/sprites-chibi/sheet-*.webp, com transparência, mapa
   CHIBI_MAP abaixo; formas de talento pelo dex da forma e o
   Charizard Lendário na chave "6-legendary"). Regras do movimento:
   - parado no tabuleiro (unidade, herói, guardião, arrastando):
     IMÓVEL sobre a plataforma — sem idle, sem balanço, sem virada;
   - atacar (unidade) ou usar a habilidade (herói): aí sim anima,
     com avanço/recuo mirando o alvo (attackAnimTransform),
     squash-and-stretch do golpe e flash, voltando à pose parada;
   - dano: flash branco (silhueta), recuo e amassada;
   - morrer: cai de lado, afunda e some (fantasma só visual);
   - monstros do caminho menores que a casa, balanço de caminhada
     preso à distância percorrida (parou/congelou, fica imóvel);
     chefões bem maiores. Sem espelhar a imagem de um lado para
     o outro: o personagem fica de frente, só inclina de leve.
   Se o sprite chibi de uma espécie faltar ou falhar, cai para o
   ciclo animado oficial (GIF decodificado aqui mesmo) e depois
   para a arte oficial parada — o jogo nunca quebra pelo visual.
   A placa geométrica do nível de fusão, colorida por raridade,
   fica em drawUnitPlatform. É só visual: nenhuma regra muda. */

/* Paleta da plataforma/brilho por raridade da carta. */
var RARITY_PLATFORM={
  comum:   {top:"#b7f0c0",face:"#2fbf71",edge:"#166534",rim:"rgba(74,222,128,.9)", dot:"#14532d"},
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
/* Quadro animado com filtro de cor, assado uma vez por
   quadro+filtro (2.57): aplicar ctx.filter a cada desenho era
   uma passada de filtro por unidade/quadro no caminho reserva. */
function animGifFilteredFrame(entry,idx,filter){
  if(!filter)return entry.frames[idx];
  entry.filt=entry.filt||{};entry.filtN=entry.filtN||0;
  var key=idx+"|"+filter,hit=entry.filt[key];
  if(hit)return hit;
  var src=entry.frames[idx];if(!src)return null;
  var cv=document.createElement("canvas");
  cv.width=src.width;cv.height=src.height;
  var cc=cv.getContext("2d");
  if("filter" in cc)cc.filter=filter;
  cc.drawImage(src,0,0);
  if(entry.filtN>28){entry.filt={};entry.filtN=0;}
  entry.filt[key]=cv;entry.filtN++;
  return cv;
}

/* Símbolo da casa ocupada: forma do nível de fusão (círculo →
   folha → triângulo → losango → escudo → hexágono → heptágono
   com coroa) atrás do personagem, preenchido com a cor saturada
   do próprio Pokémon e contorno bem grosso. SEM número: o nível
   se identifica só pela forma, que ocupa quase toda a casa.
   cx,cy = centro da casa; cw,ch = tamanho da casa. */
function saturateColor(hex,boost){
  var n=parseInt(String(hex).slice(1),16);
  var r=((n>>16)&255)/255,g=((n>>8)&255)/255,b=(n&255)/255;
  var mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn;
  var h=0,sat=d===0?0:d/(1-Math.abs(2*l-1)||1);
  if(d!==0){
    if(mx===r)h=((g-b)/d)%6;else if(mx===g)h=(b-r)/d+2;else h=(r-g)/d+4;
    h*=60;if(h<0)h+=360;
  }
  sat=Math.min(1,sat*(boost||1.4)+0.12);
  l=Math.max(0.40,Math.min(0.58,l));
  var c=(1-Math.abs(2*l-1))*sat,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;
  var rgb=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:
    h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];
  return "#"+rgb.map(function(v){
    return ("0"+Math.round((v+m)*255).toString(16)).slice(-2);
  }).join("");
}
/* Plataforma pré-renderizada: gradiente + forma + contornos eram
   redesenhados para cada unidade a cada quadro (o item mais caro
   do desenho). A forma é estática por cor/nível/tamanho: vira um
   canvas em cache e o quadro só copia. */
var PLATFORM_CACHE={},PLATFORM_CACHE_N=0;
function drawUnitPlatform(c,cx,cy,cw,ch,rarity,stage,time,opts){
  opts=opts||{};
  if(typeof document==="undefined"){
    drawUnitPlatformFresh(c,cx,cy,cw,ch,rarity,stage,time,opts);return;
  }
  var ss=(typeof spriteBakeScale==="function")?spriteBakeScale():2;
  var key=(opts.colorKey||"")+"|"+rarity+"|"+stage+"|"+Math.round(cw)+"x"+
    Math.round(ch)+"|"+Math.round((opts.scale||1)*100)+"|"+
    (opts.noSeal?1:0)+"|"+ss;
  var hit=PLATFORM_CACHE[key];
  if(!hit){
    var padX=26,padY=34;
    var cv=document.createElement("canvas");
    cv.width=Math.ceil((cw+padX*2)*ss);
    cv.height=Math.ceil((ch+padY*2)*ss);
    var cc=cv.getContext("2d");
    cc.scale(ss,ss);
    drawUnitPlatformFresh(cc,cw/2+padX,ch/2+padY,cw,ch,rarity,stage,
      time,opts);
    if(PLATFORM_CACHE_N>120){PLATFORM_CACHE={};PLATFORM_CACHE_N=0;}
    hit=PLATFORM_CACHE[key]={cv:cv,padX:padX,padY:padY};
    PLATFORM_CACHE_N++;
  }
  c.drawImage(hit.cv,cx-cw/2-hit.padX,cy-ch/2-hit.padY,
    cw+hit.padX*2,ch+hit.padY*2);
}
function drawUnitPlatformFresh(c,cx,cy,cw,ch,rarity,stage,time,opts){
  opts=opts||{};
  var pal=rarityPlatform(rarity);
  /* Cor do Pokémon manda no preenchimento, bem saturada para a
     forma se destacar da grama e do personagem. */
  var pokeColor=(opts.colorKey&&typeof chibiColorFor==="function")
    ?chibiColorFor(opts.colorKey):null;
  if(pokeColor&&typeof shadeColor==="function"){
    var face=saturateColor(pokeColor,1.45);
    pal={top:shadeColor(face,1.38),face:face,
      edge:shadeColor(face,0.48),rim:pal.rim};
  }else{
    var rface=saturateColor(pal.face,1.3);
    pal={top:shadeColor(rface,1.35),face:rface,
      edge:shadeColor(rface,0.5),rim:pal.rim};
  }
  var f=(typeof fusionShape==="function")?fusionShape(stage):{level:1};
  var px=cx, py=cy-ch*0.02;
  /* Forma grande, ocupando quase toda a casa: é ela que diz o
     nível, sem selo numérico embaixo. */
  var ry=ch*0.42*(opts.scale||1), rx=Math.min(cw*0.44,ry*1.22)*(opts.scale||1);
  if(f.level===2){rx*=1.02;ry*=1.03;}
  if(f.level===3){rx*=1.02;}
  if(f.level===6){rx*=1.01;}
  if(f.level===7){ry*=1.02;}
  function path(dx,dy,shrink){
    if(typeof fusionFramePath==="function")
      fusionFramePath(c,px+dx,py+dy,stage,rx-shrink,ry-shrink);
    else{c.beginPath();c.ellipse(px+dx,py+dy,rx-shrink,ry-shrink,0,0,6.29);}
  }
  c.save();
  c.lineJoin="round";
  c.fillStyle="rgba(38,64,18,.38)";
  c.beginPath();c.ellipse(cx,py+ry+3,rx*0.94,7,0,0,6.29);c.fill();
  if(f.level>=7&&!opts.noSeal){ /* sombra assada no cache, 1x */
    c.shadowColor="rgba(255,201,60,.95)";
    c.shadowBlur=7*((typeof spriteBakeScale==="function")?spriteBakeScale():2);
  }
  /* espessura 3D embaixo */
  path(0,6,0);c.fillStyle=pal.edge;c.fill();
  c.shadowBlur=0;
  /* preenchimento saturado na cor do Pokémon (gradiente em cache:
     criar um por unidade/quadro era pintura escondida) */
  var gKey=Math.round(py)+"|"+Math.round(ry)+"|"+pal.top+"|"+pal.face;
  var grad=PLATFORM_GRAD_CACHE[gKey];
  if(!grad){
    grad=c.createLinearGradient(0,py-ry,0,py+ry);
    grad.addColorStop(0,pal.top);grad.addColorStop(0.42,pal.face);
    grad.addColorStop(1,pal.face);
    if(PLATFORM_GRAD_N>160){PLATFORM_GRAD_CACHE={};PLATFORM_GRAD_N=0;}
    PLATFORM_GRAD_CACHE[gKey]=grad;PLATFORM_GRAD_N++;
  }
  path(0,0,0);c.fillStyle=grad;c.fill();
  /* luz interna discreta, sem apagar a cor */
  path(0,0,7);c.fillStyle="rgba(255,255,255,.13)";c.fill();
  /* contorno bem grosso: fio escuro por fora + branco largo,
     para a forma ler de longe no tamanho real da casa */
  path(0,0,0);c.lineWidth=9;c.strokeStyle=pal.edge;c.stroke();
  path(0,0,0);c.lineWidth=6;c.strokeStyle="#ffffff";c.stroke();
  path(0,0,5);c.lineWidth=2.5;c.strokeStyle=pal.edge;
  c.globalAlpha=0.75;c.stroke();c.globalAlpha=1;
  if(f.level>=7&&!opts.noSeal){
    /* Coroa do nível máximo no topo da forma, sem número. */
    c.font="23px Nunito,sans-serif";c.textAlign="center";
    c.shadowColor="rgba(0,0,0,.55)";
    c.shadowBlur=2*((typeof spriteBakeScale==="function")?spriteBakeScale():2);
    c.shadowOffsetY=2;
    c.fillText("👑",px,py-ry+13);
    c.shadowBlur=0;c.shadowOffsetY=0;
  }
  c.restore();
}

/* Silhueta colorida do sprite (contorno/flash), em cache por
   dex+tamanho+cor. Usa o sprite pré-escalado de render.js. */
var SILHOUETTE_CACHE={}, SILHOUETTE_N=0;
var PLATFORM_GRAD_CACHE={}, PLATFORM_GRAD_N=0;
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


/* ---- sprites chibi top-down (assets do próprio jogo) ----
   Os 140 sprites vivem em 3 folhas (assets/sprites-chibi/
   sheet-0.webp, sheet-1.webp, sheet-2.webp; grade de células
   256x256) para a publicação ser viável. CHIBI_MAP diz onde
   cada chave (dex, forma de talento ou "6-legendary") está:
   [folha, x, y, largura, altura]. A folha baixa sob demanda
   (só quando uma espécie dela entra em cena) e cada espécie é
   recortada uma vez para um canvas em cache. */
/* CHIBI_MAP vive em js/utils.js (carrega antes de todos os
   renderizadores; o canvas e as telas leem o mesmo mapa). */
var CHIBI_CACHE={}, CHIBI_SHEETS={}, CHIBI_ATTACK_CACHE={}, CHIBI_ATTACK_SHEETS={};
function chibiKeyFor(dex,opts){
  return (opts&&opts.chibiKey)||String(dex);
}
function chibiCrop(e,sheetImg){
  var m=e.map;
  var cv=document.createElement("canvas");
  cv.width=m[3];cv.height=m[4];
  cv.getContext("2d").drawImage(sheetImg,m[1],m[2],m[3],m[4],
    0,0,m[3],m[4]);
  e.canvas=cv;e.w=m[3];e.h=m[4];e.state="ready";
}
function chibiSheet(n,attack){
  var store=attack?CHIBI_ATTACK_SHEETS:CHIBI_SHEETS;
  var s=store[n];
  if(s){
    if(s.state==="error"&&Date.now()-s.at>60000){
      delete store[n];s=null;
    }else return s;
  }
  s={state:"loading",img:new Image(),waiters:[],at:Date.now()};
  store[n]=s;
  s.img.onload=function(){
    s.state="ready";
    s.waiters.forEach(function(e){chibiCrop(e,s.img);});
    s.waiters=[];
  };
  s.img.onerror=function(){
    s.state="error";s.at=Date.now();
    s.waiters.forEach(function(e){e.state="error";e.at=s.at;});
    s.waiters=[];
  };
  s.img.src="assets/sprites-chibi/"+(attack?"attack-":"sheet-")+n+".webp"+((typeof ASSET_V!=="undefined")?ASSET_V:"");
  return s;
}
function chibiEntry(dex,opts,attack){
  if(typeof document==="undefined"||typeof Image==="undefined")
    return null;
  var key=chibiKeyFor(dex,opts);
  var map=attack?(typeof CHIBI_ATTACK_MAP!=="undefined"
    ?CHIBI_ATTACK_MAP[key]:null):CHIBI_MAP[key];
  if(!map)return null; /* sem chibi: fallback GIF/arte oficial */
  var cache=attack?CHIBI_ATTACK_CACHE:CHIBI_CACHE;
  var e=cache[key];
  if(e){
    if(e.state==="error"&&Date.now()-e.at>60000){
      delete cache[key];e=null;
    }else return e;
  }
  e={state:"loading",canvas:null,w:map[3],h:map[4],map:map,
     at:Date.now()};
  cache[key]=e;
  var sheet=chibiSheet(map[0],attack);
  if(sheet.state==="ready")chibiCrop(e,sheet.img);
  else if(sheet.state==="error"){e.state="error";e.at=sheet.at;}
  else sheet.waiters.push(e);
  return e;
}
function chibiSilhouette(key,canvas,color){
  var ck=key+"|"+color;
  var hit=SILHOUETTE_CACHE[ck];
  if(hit)return hit;
  if(typeof document==="undefined")return null;
  /* silhueta é só contorno/flash: teto de 192px (o destino no
     aparelho é ~110px) em vez do recorte inteiro de 256px */
  var cap=Math.min(1,192/Math.max(canvas.width,canvas.height));
  var cv=document.createElement("canvas");
  cv.width=Math.max(2,Math.round(canvas.width*cap));
  cv.height=Math.max(2,Math.round(canvas.height*cap));
  var cc=cv.getContext("2d");
  cc.drawImage(canvas,0,0,cv.width,cv.height);
  cc.globalCompositeOperation="source-in";
  cc.fillStyle=color;cc.fillRect(0,0,cv.width,cv.height);
  if(SILHOUETTE_N>220){SILHOUETTE_CACHE={};SILHOUETTE_N=0;}
  SILHOUETTE_CACHE[ck]=cv;SILHOUETTE_N++;
  return cv;
}

/* Sprite chibi assado (2.37): recorte da folha pré-escalado
   para o tamanho de exibição (bucket de 8px, fonte 2x) com
   sombra no chão, filtro e brilho já aplicados uma única vez.
   Antes: escalar o recorte de 256px + shadowBlur + filter CSS
   a cada unidade/monstro/quadro — o maior custo do desenho. */
var CHIBI_BAKED={},CHIBI_BAKED_N=0;
function chibiBakedSprite(key,chibi,dw,dh,opts){
  var bucket=Math.max(24,Math.round(dw/16)*16);
  var bs=(typeof spriteBakeScale==="function")?spriteBakeScale():2;
  var ck=key+"|"+bucket+"|"+(opts.filter||"")+"|"+(opts.glow||"")+"|"+bs;
  var hit=CHIBI_BAKED[ck];
  if(hit)return hit;
  if(typeof document==="undefined")return null;
  var pad=opts.glow?22:6;
  var bw=bucket, bh=Math.max(8,Math.round(bucket*dh/dw));
  var cv=document.createElement("canvas");
  cv.width=Math.ceil((bw+pad*2)*bs); cv.height=Math.ceil((bh+pad*2)*bs);
  var c=cv.getContext("2d");
  c.scale(bs,bs);c.translate(pad,pad);
  c.fillStyle="rgba(30,50,16,.30)";
  c.beginPath();c.ellipse(bw/2,bh*0.94,bw*0.34,bh*0.085,0,0,6.29);c.fill();
  if(opts.glow){c.shadowColor=opts.glow;c.shadowBlur=8*bs;}
  if(opts.filter&&"filter" in c)c.filter=opts.filter;
  c.imageSmoothingEnabled=true;
  if("imageSmoothingQuality" in c)c.imageSmoothingQuality="high";
  c.drawImage(chibi.canvas,0,0,bw,bh);
  hit={cv:cv,pad:pad,bw:bw,bh:bh};
  if(CHIBI_BAKED_N>640){CHIBI_BAKED={};CHIBI_BAKED_N=0;}
  CHIBI_BAKED[ck]=hit;CHIBI_BAKED_N++;
  return hit;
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
     tabuleiro é o sprite chibi imóvel — e nem dispara o
     download/decodificação do GIF. */
  var chibi=chibiEntry(dex,opts);
  /* Pose de ataque: segunda sprite da espécie, alternando com a
     normal no ritmo do golpe (e do passo, andando). Parado é só
     a pose normal, imóvel. Sem pose de ataque pronta, fica a
     normal com o giro leve — fallback sem quebrar. */
  var inStrike=(opts.atk!=null&&opts.atk>=0.12&&opts.atk<=0.88)||
    (opts.state==="walk"&&(((opts.phase||0)%1)+1)%1>=0.5);
  /* Pose de ataque só é buscada no golpe/passo (era por sprite/quadro). */
  var attackPose=inStrike?chibiEntry(dex,opts,true):null;
  if(inStrike&&attackPose&&attackPose.state==="ready"&&attackPose.canvas)
    chibi=attackPose;
  var hasChibi=!!(chibi&&chibi.state==="ready"&&chibi.canvas);
  var wantAnim=opts.state==="walk"||opts.atk!=null||opts.dead!=null;
  var entry=(!hasChibi&&wantAnim&&typeof document!=="undefined")
    ?animGifEntry(dex):null;
  var animated=!!(entry&&entry.state==="ready");
  var im=(!hasChibi&&!animated&&typeof imgFor==="function")?imgFor(dex):null;
  if(!hasChibi&&!animated&&(!im||!im.complete||!im.naturalWidth))
    return false;
  var dw,dh;
  if(hasChibi){
    var cfit=Math.min(w*1.14/chibi.w,(w*1.08)/chibi.h);
    dw=chibi.w*cfit;
    dh=chibi.h*cfit;
  }else if(animated){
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
    hop=-Math.abs(Math.sin(ph))*w*(hasChibi?0.045:0.02)*amp;
    tilt=Math.sin(ph)*(hasChibi?0.07:0.03)*amp;
    if(hasChibi){sy*=1+Math.sin(ph*2)*0.03*amp;
      sx*=1-Math.sin(ph*2)*0.02*amp;}
  }
  if(opts.atk!=null){
    /* Giro/balanço do golpe vem de attackAnimTransform (render
       repassa tilt/squash): plantado, girando em torno da base.
       Sem essas opções, gesto leve de reserva. */
    if(opts.tilt!=null||opts.squashX!=null||opts.squashY!=null){
      tilt+=opts.tilt||0;
      sx*=opts.squashX||1;
      sy*=opts.squashY||1;
    }else{
      var ap=Math.sin(Math.max(0,Math.min(1,opts.atk))*Math.PI);
      sy*=1+ap*0.09*amp;
      sx*=1-ap*0.05*amp;
      tilt+=Math.sin(Math.max(0,Math.min(1,opts.atk))*Math.PI*2)*0.18*amp;
    }
  }
  var hurt=Math.max(0,Math.min(1,opts.hurt||0));
  if(hurt>0){sy*=1-hurt*0.10; sx*=1+hurt*0.08;}
  var dead=opts.dead!=null?Math.max(0,Math.min(1,opts.dead)):null;
  c.save();
  c.translate(x,y);
  if(opts.alpha!=null)c.globalAlpha*=opts.alpha;
  if(!hasChibi){ /* chibi já traz a sombra assada no sprite */
    c.fillStyle="rgba(30,50,16,.30)";
    c.beginPath();c.ellipse(0,dh*0.44,dw*0.34,dh*0.085,0,0,6.29);c.fill();
  }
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
  /* Pivô na base: o corpo gira plantado na plataforma/caminho,
     a cabeça varre de um lado para o outro, sombra fixa. */
  c.translate(0,dh*0.38);
  c.rotate(tilt);
  c.scale(sx,sy);
  c.translate(0,-dh*0.38);
  var flash=Math.max(opts.flash||0,hurt*0.85);
  if(hasChibi){
    var ckey=chibiKeyFor(dex,opts)+(chibi===attackPose?"-atk":"");
    var baked=chibiBakedSprite(ckey,chibi,dw,dh,opts);
    if(baked){
      var sx2=dw/baked.bw, sy2=dh/baked.bh;
      c.drawImage(baked.cv,-dw/2-baked.pad*sx2,-dh/2-baked.pad*sy2,
        dw+baked.pad*2*sx2,dh+baked.pad*2*sy2);
    }else{
      c.fillStyle="rgba(30,50,16,.30)";
      c.beginPath();c.ellipse(0,dh*0.44,dw*0.34,dh*0.085,0,0,6.29);c.fill();
      c.drawImage(chibi.canvas,-dw/2,-dh/2,dw,dh);
    }
    if(flash>0.03){
      var cwhite=chibiSilhouette(ckey,chibi.canvas,"#ffffff");
      if(cwhite){
        c.globalAlpha*=Math.min(0.8,flash);
        c.drawImage(cwhite,-dw/2,-dh/2,dw,dh);
      }
    }
    c.restore();
    return true;
  }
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
    {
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
    /* Brilho sem shadowBlur por quadro (2.57): halo da silhueta
       na cor do brilho, um pouco maior, atrás do corpo. */
    if(opts.glow&&!reduced){
      var haloA=animGifSilhouette(entry,idx,opts.glow);
      if(haloA){
        var baseH=c.globalAlpha;
        c.globalAlpha=baseH*0.55;
        c.imageSmoothingEnabled=false;
        c.drawImage(haloA,-dw*1.14/2,dy-(dh*1.14-dh)/2,dw*1.14,dh*1.14);
        c.globalAlpha=baseH;
      }
    }
    c.imageSmoothingEnabled=false; /* pixel art nítida */
    c.drawImage(animGifFilteredFrame(entry,idx,opts.filter)||frame,
      -dw/2,dy,dw,dh);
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
  {
    var rim=silhouetteFor(dex,dw,opts.rim||"rgba(43,32,24,.55)");
    if(rim){
      var baseAlpha=c.globalAlpha;
      c.globalAlpha=baseAlpha*(opts.rim?0.5:0.85);
      var grow2=1.055;
      c.drawImage(rim,-dw*grow2/2,-dh*grow2/2,dw*grow2,dh*grow2);
      c.globalAlpha=baseAlpha;
    }
  }
  /* Brilho sem shadowBlur por quadro (2.57): halo da silhueta. */
  if(opts.glow&&!reduced){
    var halo=silhouetteFor(dex,dw,opts.glow);
    if(halo){
      var baseH2=c.globalAlpha;
      c.globalAlpha=baseH2*0.55;
      c.drawImage(halo,-dw*1.14/2,-dh*1.14/2,dw*1.14,dh*1.14);
      c.globalAlpha=baseH2;
    }
  }
  if(sprite)c.drawImage(sprite,-dw/2,-dh/2,dw,dh);
  else c.drawImage(im,-dw/2,-dh/2,dw,dh);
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
var ANIM_TRACK_STAMP=0;
function animTrackDeaths(boardId,enemies,time,geo){
  boardId=boardId||"board";
  var seen=ANIM_SEEN_ENEMIES[boardId]||(ANIM_SEEN_ENEMIES[boardId]=new Map());
  var ghosts=ANIM_DEATH_GHOSTS[boardId]||(ANIM_DEATH_GHOSTS[boardId]=[]);
  /* Carimbo em vez de Set novo + objeto novo por monstro/quadro:
     o registro de cada monstro é reusado e marcado. */
  var stamp=++ANIM_TRACK_STAMP;
  var list=enemies||[];
  for(var i=0;i<list.length;i++){
    var e=list[i];
    if(!e||typeof e!=="object")continue;
    var info=seen.get(e);
    if(!info){info={frames:0};seen.set(e,info);}
    info.stamp=stamp;info.frames++;
    if(e.x!==undefined&&e.y!==undefined){info.x=e.x;info.y=e.y;}
    else{var pos=posAtGeo(geo,e.dist||0);info.x=pos.x;info.y=pos.y;}
    info.dex=e.dex;info.size=e.size||21;info.kind=e.kind||null;
    info.dist=e.dist||0;info.side=e.side||null;
    info.hpFrac=e.hpFrac!==undefined?e.hpFrac
      :(e.maxHp?Math.max(0,e.hp/e.maxHp):1);
    info.flash=e.flash||0;info.time=time;
  }
  var vanished=null;
  seen.forEach(function(info,e){
    if(info.stamp!==stamp){
      (vanished||(vanished=[])).push(info);seen.delete(e);
    }
  });
  if(ghosts.length&&time<ghosts[0].start-0.5)ghosts.length=0;
  if(vanished&&vanished.length<=3){
    vanished.forEach(function(info){
      if(info.frames<3)return;
      if(typeof crystalTouchDist==="function"&&
         info.dist>crystalTouchDist(info,!!(geo&&geo.coop))-6)return;
      if(info.hpFrac>0.62&&!(info.flash>0))return;
      if(ghosts.length>=18)ghosts.shift();
      ghosts.push({x:info.x,y:info.y,dex:info.dex,size:info.size,
        facing:animEnemyFacing(geo,info),start:time});
    });
  }
  for(var gi=ghosts.length-1;gi>=0;gi--)
    if(time-ghosts[gi].start>0.55)ghosts.splice(gi,1);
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

/* ---- fundo do tabuleiro, portal, cantos e nevasca ----
   (restaurado: drawBoard depende destas funções; sem elas o
   frame morria no fundo verde do fitCanvas)
   2.48 (pedido de Jefferson, prints de referência): mapa mais
   bonito — caminho de terra com borda de pedras ao redor do
   tabuleiro claro, moldura de pedra, muros laterais, decoração
   (plantas, presentes, barris, laranjas, neve/tema da fase),
   portal com pedras e cristal em pedestal. Tudo continua na
   camada estática em cache 2x: por quadro é um drawImage só,
   sem custo novo no celular fraco. */
var BOARD_BG_CACHE={};
function mapThemeOf(phase){
  var types=(phase&&phase.types)||[], name=(phase&&phase.name)||"";
  if(types.indexOf("ice")>=0||/Congelad|Gelo|Pico/.test(name))return "snow";
  if(types.indexOf("fire")>=0||/Vulc|Magma|Fogo/.test(name))return "ember";
  if(types.indexOf("water")>=0||/Lago|Costa|Mar/.test(name))return "lake";
  if(types.indexOf("ghost")>=0||types.indexOf("psychic")>=0||
     /Sombrio|Assombrada|Psíquica|Covil|Cemitério|Trono|Coração da Montanha/.test(name))
    return "arcane";
  if(types.indexOf("electric")>=0||/Usina|Tempestade|Elétrica/.test(name))
    return "storm";
  return "festive";
}
function mapSeed(n){var x=Math.sin(n*127.1+311.7)*43758.5453;
  return x-Math.floor(x);}
function drawMapStone(c,x,y,w,h,tone){
  c.fillStyle=tone||"#b8b2a6";
  roundRectOn(c,x,y,w,h,Math.min(9,h/2.4));c.fill();
  c.strokeStyle="rgba(70,62,52,.45)";c.lineWidth=2;
  roundRectOn(c,x,y,w,h,Math.min(9,h/2.4));c.stroke();
  c.fillStyle="rgba(255,255,255,.38)";
  roundRectOn(c,x+3,y+3,Math.max(4,w-10),Math.max(3,h*0.34),6);c.fill();
}
function drawMapGift(c,x,y,s,color){
  c.save();c.translate(x,y);c.scale(s,s);
  c.fillStyle="rgba(0,0,0,.18)";
  c.beginPath();c.ellipse(0,20,24,6,0,0,6.29);c.fill();
  c.fillStyle=color;roundRectOn(c,-20,-8,40,28,5);c.fill();
  c.fillStyle="rgba(255,255,255,.22)";c.fillRect(-20,-8,40,7);
  c.fillStyle="#ffd93c";c.fillRect(-4,-8,8,28);c.fillRect(-20,3,40,6);
  c.strokeStyle="#ffd93c";c.lineWidth=5;
  c.beginPath();c.ellipse(-9,-15,9,6,-0.5,0,6.29);c.stroke();
  c.beginPath();c.ellipse(9,-15,9,6,0.5,0,6.29);c.stroke();
  c.restore();
}
function drawMapBarrel(c,x,y,s,theme){
  c.save();c.translate(x,y);c.scale(s,s);
  c.fillStyle="rgba(0,0,0,.18)";
  c.beginPath();c.ellipse(0,24,25,6,0,0,6.29);c.fill();
  c.fillStyle="#9a5a33";
  c.beginPath();c.ellipse(0,0,22,25,0,0,6.29);c.fill();
  c.fillStyle="#b5713f";
  c.beginPath();c.ellipse(0,-3,19,21,0,0,6.29);c.fill();
  c.strokeStyle="rgba(80,45,20,.65)";c.lineWidth=3;
  [-14,2,16].forEach(function(yy){
    c.beginPath();c.ellipse(0,yy,21-Math.abs(yy)*0.14,7,0,0.15,2.99);c.stroke();});
  if(theme==="snow"||theme==="festive"){
    c.strokeStyle="#e63946";c.lineWidth=7;c.lineCap="round";
    c.beginPath();c.moveTo(-8,-18);c.quadraticCurveTo(-16,-38,-4,-42);c.stroke();
    c.strokeStyle="#fff";c.lineWidth=3;
    c.beginPath();c.moveTo(-11,-27);c.lineTo(-5,-24);
    c.moveTo(-13,-35);c.lineTo(-6,-33);c.stroke();
  }
  c.restore();
}
function drawMapPlant(c,x,y,s,theme){
  c.save();c.translate(x,y);c.scale(s,s);
  c.fillStyle="rgba(0,0,0,.16)";
  c.beginPath();c.ellipse(0,16,26,6,0,0,6.29);c.fill();
  var leaf=theme==="arcane"?"#4c3a7a":theme==="ember"?"#7a4a2e":
    theme==="snow"?"#2e6b5e":"#2e7d32";
  var leaf2=theme==="arcane"?"#6d54a8":theme==="ember"?"#a86a35":
    theme==="snow"?"#3f9682":"#43a047";
  c.fillStyle=leaf;
  [[0,-8,24],[-17,3,17],[17,3,17]].forEach(function(b){
    c.beginPath();c.arc(b[0],b[1],b[2],0,6.29);c.fill();});
  c.fillStyle=leaf2;
  [[-8,-16,15],[10,-12,13],[0,0,16]].forEach(function(b){
    c.beginPath();c.arc(b[0],b[1],b[2],0,6.29);c.fill();});
  if(theme==="snow"||theme==="festive"){
    c.fillStyle="rgba(255,255,255,.92)";
    c.beginPath();c.ellipse(-4,-24,17,7,-0.2,0,6.29);c.fill();
    c.beginPath();c.ellipse(13,-14,11,5,0.3,0,6.29);c.fill();
    ["#ffd93c","#ff5d73","#38b6e3"].forEach(function(col,i){
      c.fillStyle=col;c.beginPath();
      c.arc(-14+i*14,-4+(i%2)*9,3.4,0,6.29);c.fill();});
  }else if(theme==="ember"){
    c.fillStyle="#ffb03c";
    [[-10,-8],[8,-16],[2,4]].forEach(function(b){
      c.beginPath();c.arc(b[0],b[1],3.6,0,6.29);c.fill();});
  }else if(theme==="arcane"){
    c.fillStyle="#c4b5fd";
    [[-10,-10],[9,-18],[3,2]].forEach(function(b){
      c.beginPath();c.arc(b[0],b[1],3.2,0,6.29);c.fill();});
  }
  c.restore();
}
function drawMapOranges(c,x,y,s){
  c.save();c.translate(x,y);c.scale(s,s);
  c.fillStyle="rgba(0,0,0,.16)";
  c.beginPath();c.ellipse(0,13,24,5,0,0,6.29);c.fill();
  c.fillStyle="#3f8f3a";
  c.beginPath();c.ellipse(-12,-8,13,6,-0.5,0,6.29);c.fill();
  c.beginPath();c.ellipse(13,-7,13,6,0.5,0,6.29);c.fill();
  [[-11,2],[11,2],[0,-7]].forEach(function(b){
    var g=c.createRadialGradient(b[0]-4,b[1]-5,2,b[0],b[1],13);
    g.addColorStop(0,"#ffd93c");g.addColorStop(1,"#f08a1d");
    c.fillStyle=g;c.beginPath();c.arc(b[0],b[1],12,0,6.29);c.fill();
    c.fillStyle="rgba(255,255,255,.55)";
    c.beginPath();c.arc(b[0]-4,b[1]-5,3,0,6.29);c.fill();});
  c.restore();
}
function boardBackground(geo,phase,renderScale){
  var bg=(phase&&phase.bg)||["#9ede6b","#6fbf45"];
  var pathColor=(phase&&phase.path)||"#ecd29a";
  var theme=mapThemeOf(phase);
  /* Fundo assado na resolução real do aparelho (2.57): era 2x
     lógico (1496px de largura) reduzido a ~856px do aparelho a
     cada quadro com suavização cara — o maior custo isolado do
     desenho. Na escala exata da tela a cópia é 1:1, mesma
     nitidez, ~1/3 dos pixels de origem. */
  var rs=(typeof boardRasterScale==="function")
    ?boardRasterScale(renderScale):2;
  var key=[geo.H,geo.BX,geo.BY,geo.CW,geo.CH,geo.partnerBY||0,geo.coop?1:0,geo.mirrored?1:0,
    bg[0],bg[1],pathColor,theme,rs].join("|");
  var hit=BOARD_BG_CACHE[key];
  if(hit)return hit;
  var cv=document.createElement("canvas");
  cv.width=Math.ceil(748*rs);cv.height=Math.ceil((geo.H+28)*rs);
  var c=cv.getContext("2d");
  c.scale(rs,rs);
  c.translate(14,14);
  /* chão do cenário: cor da fase com vinheta suave */
  var grad=c.createLinearGradient(0,0,0,geo.H);
  grad.addColorStop(0,bg[0]);grad.addColorStop(1,bg[1]);
  c.fillStyle=grad;c.fillRect(-14,-14,748,geo.H+28);
  var vg=c.createRadialGradient(360,geo.H/2,180,360,geo.H/2,620);
  vg.addColorStop(0,"rgba(255,255,255,.10)");
  vg.addColorStop(1,"rgba(30,20,60,.20)");
  c.fillStyle=vg;c.fillRect(-14,-14,748,geo.H+28);
  /* textura do chão: manchas determinísticas + tema */
  for(var mi=0;mi<70;mi++){
    var mx=mapSeed(mi*3+geo.H)*720, my=mapSeed(mi*7+13)*geo.H;
    c.fillStyle=mi%3?"rgba(255,255,255,.055)":"rgba(0,0,0,.055)";
    c.beginPath();
    c.ellipse(mx,my,18+mapSeed(mi)*42,8+mapSeed(mi+40)*16,
      mapSeed(mi+80)*3,0,6.29);c.fill();
  }
  if(theme==="snow"||theme==="festive"){
    c.fillStyle="rgba(255,255,255,.30)";
    for(var si=0;si<26;si++){
      c.beginPath();
      c.ellipse(mapSeed(si*11+5)*720,mapSeed(si*17+2)*geo.H,
        26+mapSeed(si)*54,9+mapSeed(si+9)*14,mapSeed(si+3)*3,0,6.29);
      c.fill();
    }
  }
  function strokePath(path,width,color){
    c.save();c.lineJoin="round";c.lineCap="round";
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();
    path.forEach(function(pt,i){
      if(i===0)c.moveTo(pt[0],pt[1]);else c.lineTo(pt[0],pt[1]);
    });
    c.stroke();c.restore();
  }
  var paths=geo.coop?[geo.partnerPath,geo.path]:[geo.path];
  /* caminho de terra: sombra, borda escura, terra e luz no meio */
  paths.forEach(function(p){strokePath(p,70,"rgba(60,38,20,.42)");});
  paths.forEach(function(p){strokePath(p,63,"#8a5a34");});
  paths.forEach(function(p){strokePath(p,56,pathColor);});
  paths.forEach(function(p){strokePath(p,42,"rgba(255,255,255,.20)");});
  paths.forEach(function(p){strokePath(p,20,"rgba(160,110,64,.16)");});
  /* pedrinhas e marcas de roda no caminho */
  paths.forEach(function(p){
    for(var i=0;i<p.length-1;i++){
      var x1=p[i][0],y1=p[i][1],x2=p[i+1][0],y2=p[i+1][1];
      var len=Math.hypot(x2-x1,y2-y1),steps=Math.floor(len/34);
      var nx=len?-(y2-y1)/len:0,ny=len?(x2-x1)/len:0;
      for(var s=0;s<=steps;s++){
        var t=steps?s/steps:0, seed=mapSeed(i*91+s*17+geo.H);
        var off=(seed-0.5)*34;
        c.fillStyle=seed>0.72?"rgba(120,84,40,.42)":"rgba(255,255,255,.20)";
        c.beginPath();
        c.ellipse(x1+(x2-x1)*t+nx*off,y1+(y2-y1)*t+ny*off,
          2.6+seed*2.6,1.8+seed*1.6,seed*3,0,6.29);c.fill();
        /* pedra da borda, alternando os lados */
        if(s%2===0){
          var side=(s/2)%2?1:-1;
          drawMapStone(c,x1+(x2-x1)*t+nx*side*29-7,
            y1+(y2-y1)*t+ny*side*29-5,14,10,
            seed>0.5?"#c2bba9":"#a89f8d");
        }
      }
    }
  });
  /* tabuleiro claro com moldura de pedra (prints de referência) */
  function drawCells(by){
    var bw=COLS*geo.CW,bh=ROWS*geo.CH;
    c.fillStyle="rgba(60,38,20,.30)";
    roundRectOn(c,geo.BX-13,by-9,bw+26,bh+26,22);c.fill();
    c.fillStyle="#cfc8ba";
    roundRectOn(c,geo.BX-14,by-14,bw+28,bh+28,22);c.fill();
    c.strokeStyle="rgba(90,80,66,.65)";c.lineWidth=3;
    roundRectOn(c,geo.BX-14,by-14,bw+28,bh+28,22);c.stroke();
    /* pedras da moldura */
    var fx;
    for(fx=geo.BX-8;fx<geo.BX+bw-16;fx+=42){
      drawMapStone(c,fx,by-13,36,11,"#ddd6c8");
      drawMapStone(c,fx,by+bh+2,36,11,"#c9c1b0");
    }
    for(var fy=by-4;fy<by+bh-20;fy+=38){
      drawMapStone(c,geo.BX-13,fy,11,32,"#d5cdbd");
      drawMapStone(c,geo.BX+bw+2,fy,11,32,"#c2b9a6");
    }
    for(var r=0;r<ROWS;r++)for(var col=0;col<COLS;col++){
      var x=geo.BX+col*geo.CW,y=by+r*geo.CH;
      var cellGrad=c.createLinearGradient(x,y,x,y+geo.CH);
      if((col+r)%2){cellGrad.addColorStop(0,"#f3e9f4");
        cellGrad.addColorStop(1,"#e2d2e8");}
      else{cellGrad.addColorStop(0,"#fdf6ec");
        cellGrad.addColorStop(1,"#f0e2d2");}
      c.fillStyle=cellGrad;
      roundRectOn(c,x+2.5,y+2.5,geo.CW-5,geo.CH-5,13);c.fill();
      c.strokeStyle="rgba(150,128,160,.42)";c.lineWidth=2;
      roundRectOn(c,x+2.5,y+2.5,geo.CW-5,geo.CH-5,13);c.stroke();
      c.fillStyle="rgba(255,255,255,.65)";
      roundRectOn(c,x+8,y+6,geo.CW-16,7,4);c.fill();
      c.fillStyle="rgba(160,140,170,.35)";
      [[x+11,y+11],[x+geo.CW-11,y+11],[x+11,y+geo.CH-11],
       [x+geo.CW-11,y+geo.CH-11]].forEach(function(pt){
        c.save();c.translate(pt[0],pt[1]);c.rotate(0.785);
        c.fillRect(-3,-3,6,6);c.restore();});
    }
    /* laranjas nos cantos da moldura, como no print */
    drawMapOranges(c,geo.BX-16,by-16,0.72);
    drawMapOranges(c,geo.BX+bw+16,by-16,0.72);
    drawMapOranges(c,geo.BX-16,by+bh+16,0.66);
    drawMapOranges(c,geo.BX+bw+16,by+bh+16,0.66);
  }
  if(geo.coop){
    drawCells(geo.partnerBY);
    /* faixa do meio: tapete com bordas douradas e pedras */
    c.fillStyle="rgba(255,201,60,.13)";
    c.fillRect(68,geo.midY-42,584,84);
    c.strokeStyle="rgba(255,201,60,.85)";c.lineWidth=3;
    c.beginPath();c.moveTo(68,geo.midY-42);c.lineTo(652,geo.midY-42);
    c.moveTo(68,geo.midY+42);c.lineTo(652,geo.midY+42);c.stroke();
  }
  drawCells(geo.BY);
  /* decoração do cenário fora do caminho/tabuleiro: faixas de
     cima/baixo quando há espaço e cantos do meio no coop */
  var topBand=geo.coop?geo.partnerBY-52:geo.BY-34;
  var botBand=geo.coop?geo.BY+ROWS*geo.CH+52:geo.BY+ROWS*geo.CH+34;
  var decorKinds=["plant","gift","barrel","plant","oranges","gift"];
  function decorRow(y,seedBase){
    if(y<26||y>geo.H-18)return;
    [118,252,468,602].forEach(function(x,i){
      var kind=decorKinds[(i+seedBase)%decorKinds.length];
      var s=0.82+mapSeed(seedBase*7+i)*0.3;
      if(kind==="gift")drawMapGift(c,x,y,s,
        ["#e63946","#7c3aed","#1d8a99","#e07b24"][(i+seedBase)%4]);
      else if(kind==="barrel")drawMapBarrel(c,x,y,s,theme);
      else if(kind==="oranges")drawMapOranges(c,x,y,s);
      else drawMapPlant(c,x,y,s,theme);
    });
  }
  if(topBand>86)decorRow(Math.max(44,topBand-58),1);
  if(geo.H-botBand>86)decorRow(Math.min(geo.H-42,botBand+58),3);
  if(geo.coop){
    drawMapPlant(c,104,geo.midY-72,0.8,theme);
    drawMapGift(c,616,geo.midY-70,0.78,"#e63946");
    drawMapBarrel(c,104,geo.midY+74,0.78,theme);
    drawMapPlant(c,616,geo.midY+72,0.8,theme);
  }
  /* árvores/pedras antigas só no cenário livre */
  if(typeof DECOR!=="undefined")DECOR.forEach(function(d){
    var y=d.y*geo.H/720;
    if(y>geo.BY-70&&y<geo.BY+ROWS*geo.CH+70)return;
    if(geo.coop&&y>geo.partnerBY-70&&y<geo.partnerBY+ROWS*geo.CH+70)return;
    if(d.kind===1)drawMapStone(c,d.x-15*d.s,y-9*d.s,30*d.s,18*d.s,"#aeb6ba");
    else drawMapPlant(c,d.x,y,d.s,theme);
  });
  /* muros de pedra nas laterais, com neve no tema frio/festivo */
  [-14,706].forEach(function(wx,side){
    for(var wy=-14;wy<geo.H+14;wy+=46){
      var off=(Math.floor((wy+14)/46)%2)?7:0;
      drawMapStone(c,wx+off-7,wy,34,42,
        mapSeed(wy+side*31)>0.5?"#c9c2b4":"#b3ab9c");
      if((theme==="snow"||theme==="festive")&&mapSeed(wy*3+side)>0.55){
        c.fillStyle="rgba(255,255,255,.92)";
        c.beginPath();
        c.ellipse(wx+10+off,wy+3,17,6,0,0,6.29);c.fill();
      }
    }
  });
  /* cristal em pedestal de pedra, com estilhaços e brilho */
  var cx=geo.crystalX,cy=geo.crystalY;
  c.save();
  var halo=c.createRadialGradient(cx,cy-6,6,cx,cy-6,74);
  halo.addColorStop(0,"rgba(125,211,252,.42)");
  halo.addColorStop(1,"rgba(125,211,252,0)");
  c.fillStyle=halo;c.beginPath();c.arc(cx,cy-6,74,0,6.29);c.fill();
  c.fillStyle="rgba(0,0,0,.22)";
  c.beginPath();c.ellipse(cx,cy+40,42,10,0,0,6.29);c.fill();
  drawMapStone(c,cx-38,cy+26,76,18,"#b8b0a0");
  drawMapStone(c,cx-28,cy+14,56,16,"#cdc5b4");
  [[-34,18,22],[34,20,18]].forEach(function(sh){
    var sg=c.createLinearGradient(cx+sh[0],cy+sh[1]-sh[2],cx+sh[0],cy+sh[1]+14);
    sg.addColorStop(0,"#bae6fd");sg.addColorStop(1,"#0284c7");
    c.fillStyle=sg;c.strokeStyle="rgba(255,255,255,.8)";c.lineWidth=2;
    c.beginPath();
    c.moveTo(cx+sh[0],cy+sh[1]-sh[2]);
    c.lineTo(cx+sh[0]+10,cy+sh[1]+12);
    c.lineTo(cx+sh[0]-10,cy+sh[1]+12);
    c.closePath();c.fill();c.stroke();
  });
  var cg=c.createLinearGradient(cx,cy-58,cx,cy+38);
  cg.addColorStop(0,"#e0f2fe");cg.addColorStop(0.45,"#38b6e3");
  cg.addColorStop(1,"#0369a1");
  c.fillStyle=cg;c.strokeStyle="rgba(255,255,255,.9)";c.lineWidth=2.5;
  c.beginPath();
  c.moveTo(cx,cy-58);c.lineTo(cx+25,cy-9);c.lineTo(cx+15,cy+38);
  c.lineTo(cx-15,cy+38);c.lineTo(cx-25,cy-9);c.closePath();
  c.fill();c.stroke();
  c.strokeStyle="rgba(255,255,255,.6)";c.lineWidth=2;
  c.beginPath();c.moveTo(cx,cy-58);c.lineTo(cx,cy+38);
  c.moveTo(cx-25,cy-9);c.lineTo(cx+25,cy-9);
  c.moveTo(cx,cy-58);c.lineTo(cx-12,cy+38);
  c.moveTo(cx,cy-58);c.lineTo(cx+12,cy+38);c.stroke();
  c.fillStyle="rgba(255,255,255,.9)";
  [[-30,-38],[28,-30],[20,6]].forEach(function(sp){
    c.save();c.translate(cx+sp[0],cy+sp[1]);c.rotate(0.785);
    c.fillRect(-3.4,-3.4,6.8,6.8);c.restore();});
  c.restore();
  BOARD_BG_CACHE[key]=cv;
  return cv;
}
/* Portal pré-renderizado (2.37): gradiente + anel tracejado
   girando + estrelas orbitando eram redesenhados por quadro;
   agora são 2 sprites (anel e estrelas giram via transform). */
var PORTAL_SPRITES=null;
function portalSprites(){
  var bs=(typeof spriteBakeScale==="function")?spriteBakeScale():2;
  if(PORTAL_SPRITES&&PORTAL_SPRITES.bs===bs)return PORTAL_SPRITES;
  if(typeof document==="undefined")return null;
  function make(draw){
    var cv=document.createElement("canvas");
    cv.width=Math.ceil(88*bs);cv.height=Math.ceil(104*bs);
    var c=cv.getContext("2d");
    c.translate(cv.width/2,cv.height/2);c.scale(bs,bs);draw(c);
    return cv;
  }
  var base=make(function(c){
    var g=c.createRadialGradient(0,0,4,0,0,42);
    g.addColorStop(0,"rgba(216,180,254,.95)");
    g.addColorStop(0.45,"rgba(139,92,246,.85)");
    g.addColorStop(0.8,"rgba(76,29,149,.55)");
    g.addColorStop(1,"rgba(76,29,149,0)");
    c.fillStyle=g;
    c.beginPath();c.ellipse(0,0,34,44,0,0,6.29);c.fill();
    c.fillStyle="rgba(30,10,60,.85)";
    c.beginPath();c.ellipse(0,0,15,24,0,0,6.29);c.fill();
    /* pedras do arco e runas (2.48) */
    for(var pi=0;pi<9;pi++){
      var pa=Math.PI*(0.08+pi*0.105);
      var px=Math.cos(pa)*31, py=-Math.sin(pa)*41;
      c.fillStyle=pi%2?"#b8b0a0":"#cdc5b4";
      c.strokeStyle="rgba(70,62,52,.55)";c.lineWidth=1.6;
      c.beginPath();c.ellipse(px,py,8.5,6.5,pa,0,6.29);c.fill();c.stroke();
    }
    c.fillStyle="rgba(0,0,0,.22)";
    c.beginPath();c.ellipse(0,46,34,7,0,0,6.29);c.fill();
    c.fillStyle="#a89f8d";
    c.beginPath();c.ellipse(-27,40,13,8,0.3,0,6.29);c.fill();
    c.beginPath();c.ellipse(27,40,13,8,-0.3,0,6.29);c.fill();
    c.fillStyle="rgba(216,180,254,.95)";
    [[-31,-8],[31,-8],[0,-47]].forEach(function(rp){
      c.save();c.translate(rp[0],rp[1]);c.rotate(0.785);
      c.fillRect(-3,-3,6,6);c.restore();});
  });
  var ring=make(function(c){
    c.strokeStyle="rgba(216,180,254,.9)";c.lineWidth=3;
    c.setLineDash([10,8]);
    c.beginPath();c.ellipse(0,0,24,34,0,0,6.29);c.stroke();
  });
  var stars=make(function(c){
    c.fillStyle="rgba(255,255,255,.9)";
    for(var i=0;i<5;i++){
      var a=i/5*6.283;
      c.beginPath();
      c.arc(Math.cos(a)*26,Math.sin(a)*36,2.2,0,6.29);c.fill();
    }
  });
  PORTAL_SPRITES={base:base,ring:ring,stars:stars,bs:bs};
  return PORTAL_SPRITES;
}
function drawPortalOn(c,x,y,time,flip){
  var spr=portalSprites();
  if(!spr)return;
  var pulse=1+Math.sin(time*4)*0.05;
  var w=96*pulse,h=114*pulse;
  c.drawImage(spr.base,x-w/2,y-h/2,w,h);
  /* anel girando: rotação pequena alternada simula o tracejado
     andando, sem redesenhar o caminho */
  c.save();c.translate(x,y);
  c.rotate(Math.sin(time*2.2)*(flip?-1:1)*0.06);
  c.drawImage(spr.ring,-w/2,-h/2,w,h);
  c.rotate((flip?-1:1)*time*0.9);
  c.drawImage(spr.stars,-w/2,-h/2,w,h);
  c.restore();
}
/* Emoji pré-renderizado (2.37): fillText de emoji é dos itens
   mais caros no Android (fonte colorida a cada quadro). Cada
   emoji+tamanho vira sprite em cache 2x e o quadro só copia. */
var EMOJI_SPRITES={},EMOJI_SPRITES_N=0;
function drawEmojiOn(c,txt,x,y,size){
  if(typeof document==="undefined"){
    c.font=size+"px Nunito,sans-serif";c.textAlign="center";
    c.fillText(txt,x,y+size*0.36);return;
  }
  var bs=(typeof spriteBakeScale==="function")?spriteBakeScale():2;
  var key=txt+"|"+size+"|"+bs,hit=EMOJI_SPRITES[key];
  if(!hit){
    var pad=Math.ceil(size*0.35);
    var cv=document.createElement("canvas");
    /* largura estimada por grafema: emoji composto conta 1 */
    var units=Math.max(1,txt.replace(/[\uFE0F\u200D]/g,"").length);
    var lw=size*units+pad*2, lh=size+pad*2;
    cv.width=Math.ceil(lw*bs);
    cv.height=Math.ceil(lh*bs);
    var cc=cv.getContext("2d");
    cc.scale(bs,bs);
    cc.font=size+"px Nunito,sans-serif";cc.textAlign="center";
    cc.fillText(txt,lw/2,pad+size*0.82);
    if(EMOJI_SPRITES_N>220){EMOJI_SPRITES={};EMOJI_SPRITES_N=0;}
    hit=EMOJI_SPRITES[key]={cv:cv,w:lw,h:lh};
    EMOJI_SPRITES_N++;
  }
  c.drawImage(hit.cv,x-hit.w/2,y-hit.h/2,hit.w,hit.h);
}
function drawMoltresCornersOn(c,geo,by,moltres,units){
  if(!moltres||!moltres.inDeck)return;
  var corners=[[0,0],[COLS-1,0],[0,ROWS-1],[COLS-1,ROWS-1]];
  corners.forEach(function(cell){
    var x=geo.BX+cell[0]*geo.CW,y=by+cell[1]*geo.CH;
    var occupied=(units||[]).some(function(u){
      return u.c===cell[0]&&u.r===cell[1]&&
        u.species!==undefined&&isFurySpecies(u.species);
    });
    c.save();
    c.fillStyle=occupied?"rgba(255,123,60,.34)":"rgba(255,123,60,.14)";
    roundRectOn(c,x+4,y+4,geo.CW-8,geo.CH-8,14);c.fill();
    c.strokeStyle=occupied?"rgba(255,150,40,.95)":"rgba(255,150,40,.55)";
    c.lineWidth=occupied?4:2.5;c.setLineDash([9,6]);
    roundRectOn(c,x+5,y+5,geo.CW-10,geo.CH-10,14);c.stroke();
    c.setLineDash([]);
    c.globalAlpha=occupied?1:0.65;
    /* emoji em sprite em cache, não fillText por quadro (2.57) */
    drawEmojiOn(c,"🔥",x+geo.CW/2,y+17,17);
    c.restore();
  });
}
function drawArticunoOverlayOn(c,geo,by,path,segs,pathLen,articuno,time){
  if(!articuno)return;
  if(articuno.pathIceActive&&path){
    c.save();c.lineJoin="round";c.lineCap="round";
    c.strokeStyle="rgba(125,211,252,.40)";c.lineWidth=54;
    c.beginPath();
    path.forEach(function(pt,i){
      if(i===0)c.moveTo(pt[0],pt[1]);else c.lineTo(pt[0],pt[1]);
    });
    c.stroke();c.restore();
  }
  if(articuno.blizzardActive){
    c.save();
    c.fillStyle="rgba(186,230,253,.16)";
    c.fillRect(0,0,720,geo.H);
    var n=(typeof fxReduced==="function"&&fxReduced())?14:34;
    for(var i=0;i<n;i++){
      var fx=((i*173)%720)+Math.sin(time*2+i)*14;
      var fy=((i*97+time*90)%geo.H+geo.H)%geo.H;
      c.globalAlpha=0.45+((i*13)%10)/22;
      drawEmojiOn(c,"❄",fx,fy,15);
    }
    c.restore();
  }
  if(articuno.kingActive){
    c.save();
    c.strokeStyle="rgba(125,211,252,"+(0.5+Math.sin(time*6)*0.25)+")";
    c.lineWidth=5;
    roundRectOn(c,geo.BX-6,by-6,COLS*geo.CW+12,ROWS*geo.CH+12,18);
    c.stroke();c.restore();
  }
}
/* Transição da forma de Fúria por casa/tabuleiro: amount 0→1
   ao cercar, burst curto na transformação. */
var FURY_FORM_ANIM={};
function furyFormAnim(boardKey,u,time){
  if(!u||u.species===undefined||!isFurySpecies(u.species))
    return {amount:0,burst:0};
  var key=(boardKey||"board")+"|"+u.c+"|"+u.r;
  var st=FURY_FORM_ANIM[key];
  if(!st)st=FURY_FORM_ANIM[key]={amount:u.fury?1:0,last:time,burstAt:-9};
  var dt=Math.max(0,Math.min(0.1,time-st.last));
  st.last=time;
  var target=u.fury?1:0;
  if(target>st.amount&&st.amount<0.05&&dt>0)st.burstAt=time;
  var step=dt/0.45;
  st.amount+=Math.max(-step,Math.min(step,target-st.amount));
  st.amount=Math.max(0,Math.min(1,st.amount));
  var burst=Math.max(0,1-(time-st.burstAt)/0.55);
  return {amount:st.amount,burst:burst};
}
function pruneFuryFormAnim(boardKey,units){
  var prefix=(boardKey||"board")+"|",keep={};
  (units||[]).forEach(function(u){
    if(u&&u.species!==undefined&&isFurySpecies(u.species))
      keep[prefix+u.c+"|"+u.r]=true;
  });
  Object.keys(FURY_FORM_ANIM).forEach(function(k){
    if(k.indexOf(prefix)===0&&!keep[k])delete FURY_FORM_ANIM[k];
  });
}
/* Asa de chama da Fúria assada uma vez (2.57): gradiente +
   caminho vetorial eram refeitos 2x por quadro; agora é um
   sprite espelhado/esticado na altura da chama. Caixa lógica
   x[-6,38] y[-82,0] com a base na origem. */
var FURY_WING_SPRITES={};
function furyWingSprite(superior){
  var bs=(typeof spriteBakeScale==="function")?spriteBakeScale():2;
  var key=(superior?"sup":"fury")+"|"+bs;
  var hit=FURY_WING_SPRITES[key];
  if(hit)return hit;
  if(typeof document==="undefined")return null;
  var cv=document.createElement("canvas");
  cv.width=Math.ceil(44*bs);cv.height=Math.ceil(82*bs);
  var c=cv.getContext("2d");
  c.scale(bs,bs);c.translate(6,80);
  var g=c.createLinearGradient(0,0,26,-80);
  if(superior){
    g.addColorStop(0,"rgba(76,29,149,.9)");
    g.addColorStop(0.6,"rgba(168,85,247,.9)");
    g.addColorStop(1,"rgba(232,121,249,.95)");
  }else{
    g.addColorStop(0,"rgba(194,65,12,.85)");
    g.addColorStop(0.6,"rgba(255,123,60,.85)");
    g.addColorStop(1,"rgba(255,217,60,.9)");
  }
  c.fillStyle=g;c.beginPath();
  c.moveTo(0,0);
  c.quadraticCurveTo(34,-28,22,-80);
  c.quadraticCurveTo(8,-44,-4,-58);
  c.quadraticCurveTo(-2,-24,0,0);
  c.fill();
  FURY_WING_SPRITES[key]=cv;
  return cv;
}
function drawFuryForm(c,ctr,u,time,amount){
  if(!amount||amount<=0.01)return;
  if(!u||u.species===undefined||!isFurySpecies(u.species))return;
  var spr=furyWingSprite(!!u.superior);
  if(!spr)return;
  c.save();c.globalAlpha=Math.min(1,amount)*0.9;
  [-1,1].forEach(function(side){
    var bx=ctr.x+side*30,by=ctr.y+26;
    var fh=(64+Math.sin(time*9+side*2)*7)*amount;
    c.save();
    c.translate(bx,by);
    c.scale(side,fh/80);
    c.drawImage(spr,-6,-80,44,82);
    c.restore();
  });
  c.restore();
}
function drawFuryBurst(c,ctr,time,burst){
  if(!burst||burst<=0.01)return;
  var p=1-burst;
  c.save();
  c.globalAlpha=burst;
  c.strokeStyle="#ffb03c";c.lineWidth=5*burst+1;
  c.beginPath();c.ellipse(ctr.x,ctr.y-6,18+p*52,14+p*42,0,0,6.29);
  c.stroke();
  c.fillStyle="#ffd93c";
  for(var i=0;i<10;i++){
    var a=i/10*6.283+time;
    c.beginPath();
    c.arc(ctr.x+Math.cos(a)*(16+p*54),ctr.y-6+Math.sin(a)*(13+p*44),
      3.4*burst+0.6,0,6.29);c.fill();
  }
  c.restore();
}
