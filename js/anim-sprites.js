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


/* ---- sprites chibi top-down (assets do próprio jogo) ----
   Os 140 sprites vivem em 3 folhas (assets/sprites-chibi/
   sheet-0.webp, sheet-1.webp, sheet-2.webp; grade de células
   256x256) para a publicação ser viável. CHIBI_MAP diz onde
   cada chave (dex, forma de talento ou "6-legendary") está:
   [folha, x, y, largura, altura]. A folha baixa sob demanda
   (só quando uma espécie dela entra em cena) e cada espécie é
   recortada uma vez para um canvas em cache. */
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
"145":[1,1536,1051,256,202],"146":[1,1804,1024,232,256],"147":[1,9,1280,237,256],"148":[1,269,1280,230,256],"149":[1,512,1281,256,253],"150":[1,768,1295,256,226],
"151":[1,1024,1295,256,225],"169":[1,1280,1329,256,158],"172":[1,1536,1298,256,220],"220":[1,1792,1284,256,247],"221":[1,5,1536,245,256],"251":[1,256,1537,256,253],
"462":[1,512,1573,256,181],"473":[1,768,1556,256,216],"10033":[1,1024,1551,256,225],"10034":[1,1280,1549,256,229],"10035":[1,1536,1558,256,212],"10036":[1,1792,1560,256,208],
"10037":[1,15,1792,225,256],"10038":[1,256,1795,256,250],"10041":[1,526,1792,228,256],"10042":[1,768,1797,256,245],"10043":[1,1024,1797,256,245],"10044":[1,1325,1792,166,256],
"10073":[1,1536,1796,256,248],"10090":[1,1792,1806,256,228],"10100":[2,27,0,201,256],"10111":[2,256,0,256,255],"10195":[2,512,15,256,225],"10196":[2,768,19,256,218],
"10197":[2,1024,3,256,249],"10198":[2,1280,17,256,221],"10199":[2,1562,0,204,256],"10201":[2,1792,11,256,234],"10202":[2,0,262,256,243],"10204":[2,256,265,256,237],
"10205":[2,512,267,256,234],"10206":[2,768,265,256,237]
};
var CHIBI_CACHE={}, CHIBI_SHEETS={};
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
function chibiSheet(n){
  var s=CHIBI_SHEETS[n];
  if(s){
    if(s.state==="error"&&Date.now()-s.at>60000){
      delete CHIBI_SHEETS[n];s=null;
    }else return s;
  }
  s={state:"loading",img:new Image(),waiters:[],at:Date.now()};
  CHIBI_SHEETS[n]=s;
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
  s.img.src="assets/sprites-chibi/sheet-"+n+".webp";
  return s;
}
function chibiEntry(dex,opts){
  if(typeof document==="undefined"||typeof Image==="undefined")
    return null;
  var key=chibiKeyFor(dex,opts);
  var map=CHIBI_MAP[key];
  if(!map)return null; /* sem chibi: fallback GIF/arte oficial */
  var e=CHIBI_CACHE[key];
  if(e){
    if(e.state==="error"&&Date.now()-e.at>60000){
      delete CHIBI_CACHE[key];e=null;
    }else return e;
  }
  e={state:"loading",canvas:null,w:map[3],h:map[4],map:map,
     at:Date.now()};
  CHIBI_CACHE[key]=e;
  var sheet=chibiSheet(map[0]);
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
  var cv=document.createElement("canvas");
  cv.width=canvas.width;cv.height=canvas.height;
  var cc=cv.getContext("2d");
  cc.drawImage(canvas,0,0);
  cc.globalCompositeOperation="source-in";
  cc.fillStyle=color;cc.fillRect(0,0,cv.width,cv.height);
  if(SILHOUETTE_N>220){SILHOUETTE_CACHE={};SILHOUETTE_N=0;}
  SILHOUETTE_CACHE[ck]=cv;SILHOUETTE_N++;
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
     tabuleiro é o sprite chibi imóvel — e nem dispara o
     download/decodificação do GIF. */
  var chibi=chibiEntry(dex,opts);
  var hasChibi=!!(chibi&&chibi.state==="ready"&&chibi.canvas);
  var wantAnim=opts.state==="walk"||opts.atk!=null||opts.dead!=null;
  var entry=(!hasChibi&&wantAnim&&typeof document!=="undefined")
    ?animGifEntry(dex):null;
  var animated=!!(entry&&entry.state==="ready");
  var im=(typeof imgFor==="function")?imgFor(dex):null;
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
    var ap=Math.sin(Math.max(0,Math.min(1,opts.atk))*Math.PI);
    sy*=1+ap*(hasChibi?0.13:0.05)*amp;
    sx*=1-ap*(hasChibi?0.08:0.03)*amp;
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
  if(hasChibi){
    var ckey=chibiKeyFor(dex,opts);
    if(opts.glow&&q===0&&!reduced){
      c.shadowColor=opts.glow;c.shadowBlur=16;
    }
    if(opts.filter&&"filter" in c)c.filter=opts.filter;
    c.drawImage(chibi.canvas,-dw/2,-dh/2,dw,dh);
    if("filter" in c)c.filter="none";
    c.shadowColor="transparent";c.shadowBlur=0;c.shadowOffsetY=0;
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
