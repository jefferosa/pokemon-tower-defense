/* Camada visual de ataques: animação da unidade ao disparar,
   projéteis/impactos com forma própria por tipo e assinatura das
   lendárias. É SÓ visual — dano, mira, velocidade, área, efeitos e
   resistências de chefe não mudam. Tetos de partículas por
   tabuleiro e respeito à configuração de efeitos visuais mantêm o
   PvP com os dois tabuleiros cheios fluido no celular. */
var FX_MAX_PARTICLES=84;
var FX_MAX_VISUAL_PROJECTILES=24;
/* Qualidade (2.37, pedido de Jefferson: otimizar SEM perder
   qualidade, como um jogo leve deve rodar): a Automática NUNCA
   reduz nitidez, partículas, sombras ou formas — nem em celular
   fraco, que antes já nascia no nível leve (DPR 1,5). O nível
   adaptativo (FX_QUALITY_LEVEL) só espaça o que não se vê no
   tabuleiro do jogador: cadência do espelho do oponente e do
   HUD. Redução visual só se o próprio jogador escolher Leve/
   Mínima nas configurações (FX_MANUAL_LEVEL) ou desligar os
   efeitos. A performance vem da arquitetura: sprites pré-
   renderizados em cache (personagem, plataforma, fundo, emoji,
   partículas, portal), camada estática do tabuleiro, barras de
   HP agrupadas e nada de shadowBlur/filtro/gradiente por quadro. */
var FX_WEAK_DEVICE=(typeof navigator!=="undefined"&&
  ((navigator.hardwareConcurrency||8)<=4||
   (navigator.deviceMemory||8)<=2)&&
  typeof window!=="undefined"&&window.matchMedia&&
  window.matchMedia("(pointer:coarse)").matches);
var FX_MANUAL_LEVEL=0; /* só a escolha do jogador reduz visual */
var FX_QUALITY_FLOOR=0; /* piso do nível adaptativo (cadência) */
var FX_AUTO_FLOOR=0;
var FX_QUALITY_LEVEL=0;
/* Escala dos sprites assados (2.57): antes tudo era assado em 2x
   lógico, mas no celular o tabuleiro desenha a ~1,14 px do
   aparelho por unidade lógica — cada cópia reamostrava quase o
   dobro de pixels de origem, quadro a quadro (no WebView, sem a
   rasterização de GPU do navegador, isso travava). fitCanvas
   (render.js) informa a escala real do aparelho + folga; o sprite
   nasce nesse tamanho (nunca abaixo do que a tela mostra, então
   a nitidez é a mesma) e a cópia vira quase 1:1. */
var BOARD_BAKE_SCALE=2;
function spriteBakeScale(){return BOARD_BAKE_SCALE;}
function fxQualityLevel(){return FX_QUALITY_LEVEL;}
function fxVisualLevel(){return FX_MANUAL_LEVEL;}
function fxSetQualityLevel(n){
  FX_QUALITY_LEVEL=Math.max(0,Math.min(2,n|0));
  return FX_QUALITY_LEVEL;
}
function fxReduced(){
  if(typeof window!=="undefined"&&window.FX_REDUCED_CACHE!==undefined)
    return window.FX_REDUCED_CACHE;
  return !!(window.Settings&&Settings.values&&!Settings.values.effects);
}
function fxScale(){
  var base=fxReduced()?0.22:1;
  return base*(FX_MANUAL_LEVEL===2?0.35:FX_MANUAL_LEVEL===1?0.6:1);
}
function fxPushParticle(list,p){
  if(!list)return p;
  /* Teto atingido: descarta a partícula nova (splice no meio da
     lista a cada explosão era custo escondido). */
  var cap=FX_MANUAL_LEVEL>=2?24:FX_MANUAL_LEVEL===1?48:FX_MAX_PARTICLES;
  if(list.length>=cap)return p;
  list.push(p);return p;
}
/* Estilo do ataque: assinatura lendária primeiro, depois o tipo.
   Toda carta cai em um estilo reconhecível. */
function attackStyleFor(species,type,ability){
  var sp=(species!==undefined&&species!==null&&window.SPECIES)?SPECIES[species]:null;
  if(sp){
    if(sp.masterOnly)return "charizardL";
    if(sp.fury)return "moltres";
    if(sp.bless)return "celebi";
    if(sp.alignment)return "mewtwo";
    if(sp.genesect)return "genesect";
    if(sp.rarity==="lendario"){
      if(sp.type==="ice")return "articuno";
      if(sp.type==="electric")return "zapdos";
      if(sp.type==="fairy")return "mew";
    }
    /* Curto alcance corpo a corpo: golpe de impacto, sem projétil longo. */
    if(sp.shortRange&&(sp.type==="fighting"||sp.type==="normal"||
       (sp.type==="bug"&&sp.rarity==="epico")))return "melee";
  }
  var t=ability||type||"normal";
  var known={fire:1,water:1,plant:1,electric:1,ice:1,rock:1,ghost:1,
    psychic:1,dragon:1,fighting:1,steel:1,poison:1,normal:1,flying:1,
    ground:1,bug:1,fairy:1};
  if(t==="fighting")return "melee";
  return known[t]?t:"normal";
}
var FX_STYLE_COLORS={
  fire:["#ff7b3c","#ffb03c","#ffd93c"],moltres:["#ff5a1f","#ff8a3c","#ffe066"],
  charizardL:["#ffb03c","#ffd93c","#fff3b0"],water:["#38b6e3","#7dd8f7","#dff6ff"],
  plant:["#4cc96f","#7bf0a8","#d9f99d"],celebi:["#4cc96f","#f272b8","#fef08a"],
  electric:["#ffe94d","#fff7ae","#f5c518"],zapdos:["#ffe94d","#ffffff","#ffb03c"],
  ice:["#8fd8f2","#dff6ff","#38b6e3"],articuno:["#aee9ff","#ffffff","#38b6e3"],
  rock:["#b08968","#d9b48f","#8a6a4a"],ground:["#d9b06c","#b08968","#f2e3b3"],
  ghost:["#9b7ede","#c4b5fd","#5b3a9e"],psychic:["#f272b8","#fbcfe8","#a4136e"],
  mewtwo:["#e879f9","#f0abfc","#7c3aed"],mew:["#f9a8d4","#fbcfe8","#ffffff"],
  dragon:["#7c6ff0","#38b6e3","#c9b8ff"],steel:["#c7d5e0","#9fb4c7","#ffe94d"],
  poison:["#b45fd6","#e3b3ff","#7bf0a8"],normal:["#e8dcc8","#ffffff","#c9b8a3"],
  flying:["#a8c8ec","#ffffff","#7dd8f7"],bug:["#a8c256","#d9f99d","#6d8a2a"],
  fairy:["#f4b8d9","#fbcfe8","#ffffff"],melee:["#ffd9a8","#ffffff","#ff8fa3"],
  aegislashBlue:["#2563eb","#38bdf8","#dbeafe"],
  aegislashRed:["#dc2626","#fb7185","#ffe4e6"],
  genesect:["#22d3ee","#a5f3fc","#7c3aed"],
  genesectLaser:["#67e8f9","#ffffff","#22d3ee"]
};
function fxColors(style){return FX_STYLE_COLORS[style]||FX_STYLE_COLORS.normal;}
var FX_PARTICLE_SHAPE={
  fire:"ember",moltres:"ember",charizardL:"ember",water:"drop",plant:"leaf",
  celebi:"leaf",electric:"spark",zapdos:"spark",ice:"shard",articuno:"shard",
  rock:"rock",ground:"rock",ghost:"wisp",psychic:"ringbit",mewtwo:"ringbit",
  mew:"star",dragon:"ember",steel:"spark",poison:"bubble",normal:"arc",
  flying:"arc",bug:"spore",fairy:"star",melee:"arc",genesect:"spark",genesectLaser:"spark"
};
/* Explosão de partículas com a forma do estilo (não só a cor). */
function burstFx(list,x,y,style,n,opts){
  opts=opts||{};
  var cols=fxColors(style), shape=FX_PARTICLE_SHAPE[style]||"dot";
  var count=Math.max(1,Math.round((n||8)*fxScale()*(opts.mul||1)));
  for(var i=0;i<count;i++){
    var a=rand(0,6.28), s=rand(35,opts.speed||175);
    fxPushParticle(list,{x:x,y:y,vx:Math.cos(a)*s,
      vy:Math.sin(a)*s-(opts.rise!==undefined?opts.rise:45),
      life:rand(.3,.65),max:.65,color:cols[i%cols.length],
      size:rand(2.6,opts.size||5.6),shape:shape,rot:rand(0,6.28),
      vr:rand(-9,9),grav:opts.grav!==undefined?opts.grav:230});
  }
}
/* Anel de impacto que expande e apaga (área/crítico/lendária). */
function ringFx(list,x,y,style,radius){
  fxPushParticle(list,{x:x,y:y,vx:0,vy:0,life:.32,max:.32,shape:"ring",
    color:fxColors(style)[0],size:8,vr:(radius||34)*2.6,grav:0,rot:0});
}
/* Impacto no alvo: forma do tipo + leitura do efeito aplicado. */
function impactFx(list,x,y,proj,opts){
  opts=opts||{};
  var style=proj.style||attackStyleFor(proj.species,proj.type,proj.ability);
  var big=opts.crit||opts.splash||proj.fury||proj.harmony;
  var legendary=["moltres","celebi","mewtwo","articuno","zapdos","mew","charizardL"]
    .indexOf(style)>=0;
  var n=(legendary?6:4)+(opts.crit?3:0)+(opts.splash?3:0)+
    Math.min(2,proj.stage||0);
  burstFx(list,x,y,style,n,{speed:big?230:175,size:legendary?6.4:5.4});
  if(big||legendary)ringFx(list,x,y,style,opts.splash?52:34);
  /* Efeito aplicado aparece no impacto, sem poluir. */
  var ab=proj.ability;
  if(ab==="fire")burstFx(list,x,y-4,"fire",2,{rise:90,grav:-60,speed:60});
  else if(ab==="poison"||ab==="bug"||ab==="plant")
    burstFx(list,x,y-4,ab==="plant"?"plant":"poison",2,{rise:70,grav:-40,speed:55});
  else if(ab==="ice"||ab==="water")
    burstFx(list,x,y,"ice",2,{speed:90,grav:60});
  else if(ab==="psychic"||ab==="fairy")
    ringFx(list,x,y,"psychic",24);
  else if(ab==="flying")
    burstFx(list,x,y,"flying",2,{speed:150,grav:0,rise:0});
}
/* Brilho na boca do disparo, na direção do alvo. */
function muzzleFx(list,x,y,style,ang){
  if(fxReduced())return;
  var cols=fxColors(style);
  for(var i=0;i<2;i++){
    var a=ang+rand(-0.45,0.45), s=rand(70,150);
    fxPushParticle(list,{x:x,y:y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,
      life:rand(.14,.26),max:.26,color:cols[i%cols.length],
      size:rand(2.2,4),shape:FX_PARTICLE_SHAPE[style]||"dot",
      rot:rand(0,6.28),vr:rand(-8,8),grav:0});
  }
}
/* Marca o gesto de ataque da unidade (avanço/recuo na direção do
   alvo; suporte e Celebi têm gesto próprio). Só visual. */
function markAttackAnim(u,fromX,fromY,toX,toY,kind,now){
  if(!u)return;
  var dx=toX-fromX, dy=toY-fromY, d=Math.hypot(dx,dy)||1;
  u.atkAt=now; u.atkDx=dx/d; u.atkDy=dy/d; u.atkKind=kind||"shot";
}
var FX_ATK_DUR=0.30;
function attackAnimState(u,now){
  if(!u||u.atkAt===undefined||u.atkAt===null)return null;
  var p=(now-u.atkAt)/FX_ATK_DUR;
  if(p<0||p>=1)return null;
  return {p:p,dx:u.atkDx||0,dy:u.atkDy||0,kind:u.atkKind||"shot"};
}
/* Gesto de ataque a partir do progresso 0..1: unidade PLANTADA
   na casa girando/balançando rápido de um lado para o outro ao
   golpear (preparo para um lado, golpe para o outro, volta e
   assenta), com avanço curto, squash-and-stretch e flash no
   golpe. As curvas zeram em p=0 e p=1: fora do ataque, imóvel
   de verdade, sem salto ao terminar. */
var FX_ATK_KEYS=[
  /* p, giro, avanço, squashY, squashX, bob */
  [0,0,0,1,1,0],
  [0.16,-0.55,-0.25,0.93,1.05,2],
  [0.38,1,1,1.09,0.95,-3],
  [0.58,-0.38,-0.15,0.97,1.02,1],
  [0.78,0.15,0,1.01,0.995,0],
  [1,0,0,1,1,0]
];
function attackAnimTransform(anim){
  if(!anim)return {x:0,y:0,scale:1,flash:0,tilt:0,squashX:1,squashY:1};
  var p=Math.max(0,Math.min(1,anim.p)), amp=fxReduced()?0.45:1;
  var a=FX_ATK_KEYS[0],b=FX_ATK_KEYS[FX_ATK_KEYS.length-1];
  for(var i=0;i<FX_ATK_KEYS.length-1;i++){
    if(p>=FX_ATK_KEYS[i][0]&&p<=FX_ATK_KEYS[i+1][0]){
      a=FX_ATK_KEYS[i];b=FX_ATK_KEYS[i+1];break;
    }
  }
  var t=b[0]>a[0]?(p-a[0])/(b[0]-a[0]):0;
  t=t*t*(3-2*t); /* smoothstep entre chaves */
  function mix(j){return a[j]+(b[j]-a[j])*t;}
  var kind=anim.kind||"shot";
  var swing=(kind==="melee"?0.38:kind==="fury"?0.34:
    kind==="support"?0.18:0.30)*amp;
  var dir=(anim.dx||0)<0?-1:1;
  swing*=dir*(0.7+0.3*Math.abs(anim.dx||0));
  var dist=(kind==="melee"?8:kind==="fury"?7:kind==="support"?0:
    kind==="celebi"?4:kind==="hero"?6:5)*amp;
  var bob=mix(5)*amp;
  if(kind==="support"||kind==="celebi")
    bob-=Math.sin(p*Math.PI)*5*amp;
  if(kind==="fury")bob-=Math.sin(p*Math.PI)*5*amp;
  var flashAmp=kind==="fury"?0.55:0.35;
  var flash=flashAmp*Math.exp(-Math.pow((p-0.38)/0.12,2))*amp;
  return {
    x:(anim.dx||0)*mix(2)*dist,
    y:(anim.dy||0)*mix(2)*dist+bob,
    scale:1+Math.sin(p*Math.PI)*
      (kind==="fury"?0.07:kind==="support"||kind==="celebi"?0.02:0.03)*amp,
    flash:flash,
    tilt:mix(1)*swing,
    squashX:1+(mix(4)-1)*amp,
    squashY:1+(mix(3)-1)*amp
  };
}
/* Atualiza partículas visuais (jogador, bot e espelho). */
function stepParticlesFx(list,dt){
  if(!list)return;
  var write=0;
  for(var i=0;i<list.length;i++){
    var pa=list[i]; pa.life-=dt;
    if(!(pa.life>0))continue; /* NaN também sai (2.31) */
    if(!pa.bolt){
      if(pa.shape==="ring")pa.size+=(pa.vr||60)*dt;
      else{
        pa.x+=pa.vx*dt; pa.y+=pa.vy*dt;
        pa.vy+=(pa.grav!==undefined?pa.grav:260)*dt;
        if(pa.vr)pa.rot=(pa.rot||0)+pa.vr*dt;
      }
    }
    list[write++]=pa;
  }
  list.length=write;
}
/* Projétil visual solto (bot/espelho): voa até o ponto e gera o
   impacto ao chegar. Não causa dano — o dano do bot já foi
   resolvido na simulação dele. */
function spawnVisualProjectile(list,fromX,fromY,toX,toY,proj){
  if(!list)return null;
  if(list.length>=FX_MAX_VISUAL_PROJECTILES)return null;
  var p={x:fromX,y:fromY,tx:toX,ty:toY,type:proj.type,ability:proj.ability,
    species:proj.species,stage:proj.stage||0,style:proj.style,
    fury:!!proj.fury,harmony:!!proj.harmony,speed:proj.speed||1050,
    ang:Math.atan2(toY-fromY,toX-fromX),seed:rand(0,6.28),visual:true};
  list.push(p);return p;
}
function stepVisualProjectiles(list,particles,dt){
  if(!list)return;
  var write=0;
  for(var i=0;i<list.length;i++){
    var pr=list[i], dx=pr.tx-pr.x, dy=pr.ty-pr.y, dist=Math.hypot(dx,dy);
    if(!isFinite(dist))continue; /* projétil quebrado sai (2.31) */
    var step=pr.speed*dt;
    if(dist<=step+6){
      impactFx(particles,pr.tx,pr.ty,pr,{});
    }else{
      list[write++]=pr;
      pr.ang=Math.atan2(dy,dx);
      pr.x+=dx/dist*step; pr.y+=dy/dist*step;
      if(particles&&(pr.fury||pr.style==="moltres"||pr.style==="charizardL")&&
         !fxReduced()&&FX_MANUAL_LEVEL===0&&Math.random()<0.4)
        fxPushParticle(particles,{x:pr.x,y:pr.y,vx:rand(-25,25),vy:rand(-55,-15),
          life:rand(.2,.4),max:.4,color:fxColors(pr.style)[1],size:rand(2.4,4.4),
          shape:"ember",rot:pr.ang,vr:0,grav:-30});
    }
  }
  list.length=write;
}
/* ===== Desenho ===== */
function fxFlamePath(c,r,wob){
  c.beginPath();
  c.moveTo(r,0);
  c.quadraticCurveTo(r*0.2,-r*0.95,-r*0.55,-r*0.5+wob);
  c.quadraticCurveTo(-r*1.25,-r*0.15,-r*1.7,0);
  c.quadraticCurveTo(-r*1.25,r*0.15,-r*0.55,r*0.5-wob);
  c.quadraticCurveTo(r*0.2,r*0.95,r,0);
  c.closePath();
}
function fxLeafPath(c,r){
  c.beginPath();
  c.moveTo(r,0);
  c.quadraticCurveTo(0,-r*0.75,-r,0);
  c.quadraticCurveTo(0,r*0.75,r,0);
  c.closePath();
}
function fxShardPath(c,r){
  c.beginPath();
  c.moveTo(r*1.5,0);c.lineTo(0,-r*0.55);c.lineTo(-r*1.1,0);c.lineTo(0,r*0.55);
  c.closePath();
}
function fxStarPath(c,r){
  c.beginPath();
  for(var i=0;i<8;i++){
    var a=i*Math.PI/4, rr=i%2?r*0.42:r;
    var px=Math.cos(a)*rr, py=Math.sin(a)*rr;
    if(i===0)c.moveTo(px,py);else c.lineTo(px,py);
  }
  c.closePath();
}
function fxBoltPath(c,x1,y1,x2,y2,seed){
  var mx=(x1+x2)/2,my=(y1+y2)/2;
  var dx=x2-x1,dy=y2-y1,d=Math.hypot(dx,dy)||1;
  var nx=-dy/d,ny=dx/d, off=Math.min(26,d*0.18);
  var s1=Math.sin(seed)*off, s2=Math.cos(seed*1.7)*off*0.7;
  c.beginPath();c.moveTo(x1,y1);
  c.lineTo(x1+dx*0.33+nx*s1,y1+dy*0.33+ny*s1);
  c.lineTo(x1+dx*0.62+nx*s2,y1+dy*0.62+ny*s2);
  c.lineTo(x2,y2);
}
/* Projétil pré-renderizado (2.37): corpo de cada estilo/fusão
   em 4 fases de giro/ondulação, assado em cache 2x; o quadro
   só copia girando na direção do voo. Antes: ~15 caminhos
   vetoriais por projétil/quadro nos dois tabuleiros. */
var FX_PROJ_SPRITES={},FX_PROJ_SPRITES_N=0;
function fxProjectileSprite(style,stage,phase,fury,harmony){
  var bs=spriteBakeScale();
  var key=style+"|"+stage+"|"+phase+"|"+(fury?1:0)+"|"+(harmony?1:0)+"|"+bs;
  var hit=FX_PROJ_SPRITES[key];
  if(hit)return hit;
  if(typeof document==="undefined")return null;
  /* caixa justa por estilo: sprite transparente grande também
     custa rasterização a cada cópia */
  var wide=(style==="electric"||style==="zapdos");
  var W=wide?160:style==="melee"?112:88, H=wide?84:style==="melee"?112:88;
  var CX=wide?104:W/2, CY=H/2;
  var cv=document.createElement("canvas");
  cv.width=Math.ceil(W*bs);cv.height=Math.ceil(H*bs);
  var c=cv.getContext("2d");
  c.scale(bs,bs);c.translate(CX,CY);
  drawProjectileBodyFx(c,{x:0,y:0,ang:0,style:style,stage:stage,
    fury:fury,harmony:harmony,seed:phase*1.7,tx:60,ty:0},phase/3);
  hit={cv:cv,cx:CX,cy:CY,w:W,h:H};
  if(FX_PROJ_SPRITES_N>240){FX_PROJ_SPRITES={};FX_PROJ_SPRITES_N=0;}
  FX_PROJ_SPRITES[key]=hit;FX_PROJ_SPRITES_N++;
  return hit;
}
function drawProjectileFx(c,pr,time){
  var style0=pr.style||attackStyleFor(pr.species,pr.type,pr.ability);
  if(!pr.aegislashBall&&style0!=="aegislashBlue"&&style0!=="aegislashRed"){
    var tx0=pr.target?pr.target.x:pr.tx, ty0=pr.target?(pr.target.y-6):pr.ty;
    if(style0==="melee"&&tx0!==undefined&&
       Math.hypot(tx0-pr.x,ty0-pr.y)>78)return;
    var phase=Math.floor(time*12)%4;
    var spr=fxProjectileSprite(style0,Math.min(6,pr.stage||0),phase,
      !!pr.fury,!!pr.harmony);
    if(spr){
      c.save();c.translate(pr.x,pr.y);c.rotate(pr.ang||0);
      /* rastro já está na forma alongada do sprite; uma cópia
         translúcida atrás custava outra passada cheia */      c.drawImage(spr.cv,-spr.cx,-spr.cy,spr.w,spr.h);
      c.restore();return;
    }
  }
  drawProjectileBodyFx(c,pr,time);
}
/* Um projétil com forma, rastro e identidade do estilo. */
function drawProjectileBodyFx(c,pr,time){
  var style=pr.style||attackStyleFor(pr.species,pr.type,pr.ability);
  if(pr.aegislashBall||style==="aegislashBlue"||style==="aegislashRed"){
    /* Bola da espada jogada na carta: esfera azul/vermelha com
       brilho, rastro curto e arco leve até o alvo. */
    var colsB=fxColors(style);
    var total=Math.hypot((pr.tx||pr.x)-(pr.sx!=null?pr.sx:pr.x),
      (pr.ty||pr.y)-(pr.sy!=null?pr.sy:pr.y))||1;
    var left=Math.hypot((pr.tx||pr.x)-pr.x,(pr.ty||pr.y)-pr.y);
    var prog=Math.max(0,Math.min(1,1-left/total));
    var arc=Math.sin(prog*Math.PI)*Math.min(54,total*0.18);
    var bx=pr.x, by=pr.y-arc;
    c.save();
    c.strokeStyle=colsB[1];c.globalAlpha=0.55;c.lineWidth=5;
    c.lineCap="round";c.beginPath();
    c.moveTo(bx-Math.cos(pr.ang||0)*30,by-Math.sin(pr.ang||0)*30+8);
    c.lineTo(bx,by);c.stroke();
    c.globalAlpha=1;
    c.fillStyle=colsB[0];
    c.beginPath();c.arc(bx,by,13,0,6.29);c.fill();
    c.strokeStyle="#ffffff";c.lineWidth=2.4;
    c.beginPath();c.arc(bx,by,13,0,6.29);c.stroke();
    c.fillStyle=colsB[1];
    c.beginPath();c.arc(bx-3,by-3,8,0,6.29);c.fill();
    c.fillStyle="#ffffff";
    c.beginPath();c.arc(bx-5,by-6,3.4,0,6.29);c.fill();
    c.restore();
    return;
  }
  var cols=fxColors(style);
  var stage=Math.min(6,pr.stage||0);
  var legendary=["moltres","celebi","mewtwo","articuno","zapdos","mew","charizardL"]
    .indexOf(style)>=0;
  var r=(legendary?10.5:8)+stage*0.9+(pr.fury?3:0)+(pr.harmony?2.5:0);
  var ang=pr.ang||0;
  var tx=pr.target?pr.target.x:pr.tx, ty=pr.target?(pr.target.y-6):pr.ty;
  /* Corpo a corpo: nada voando longe — o corte aparece perto do alvo. */
  if(style==="melee"&&tx!==undefined&&Math.hypot(tx-pr.x,ty-pr.y)>78)return;
  c.save();c.translate(pr.x,pr.y);
  /* rastro: fantasmas atrás, na forma do estilo */
  if(!fxReduced()&&FX_MANUAL_LEVEL<2){
    for(var g=1;g<=1;g++){
      var back=g*(r*1.15);
      c.save();
      c.translate(-Math.cos(ang)*back,-Math.sin(ang)*back);
      c.rotate(ang+(style==="plant"||style==="celebi"||style==="steel"
        ?time*14+g:0));
      c.globalAlpha=0.28-g*0.07;
      c.fillStyle=cols[1];
      if(style==="fire"||style==="moltres"||style==="charizardL"||style==="dragon")
        fxFlamePath(c,r*(1-g*0.18),Math.sin(time*22+g)*2);
      else if(style==="plant"||style==="celebi")fxLeafPath(c,r*(1-g*0.15));
      else if(style==="ice"||style==="articuno")fxShardPath(c,r*(1-g*0.15));
      else{c.beginPath();c.arc(0,0,r*(0.72-g*0.13),0,6.29);}
      c.fill();c.restore();
    }
  }
  c.globalAlpha=1;
  c.rotate(ang);
  var wob=Math.sin(time*24+(pr.seed||0))*r*0.14;
  /* Brilho lendário sem shadowBlur (caro por quadro): halo
     translúcido atrás do corpo, mesmo visual. */
  if(legendary&&FX_MANUAL_LEVEL===0&&!fxReduced()){
    c.fillStyle=cols[0];c.globalAlpha=0.28;
    c.beginPath();c.arc(0,0,r*1.9,0,6.29);c.fill();c.globalAlpha=1;
  }
  if(style==="fire"||style==="moltres"||style==="charizardL"||style==="dragon"){
    /* bola de chama com línguas de fogo */
    c.fillStyle=cols[0];fxFlamePath(c,r*1.25,wob);c.fill();
    c.fillStyle=cols[1];fxFlamePath(c,r*0.85,-wob);c.fill();
    c.fillStyle=cols[2];
    c.beginPath();c.arc(r*0.25,0,r*0.42,0,6.29);c.fill();
    if(style==="dragon"){
      c.strokeStyle="#38b6e3";c.lineWidth=2.4;
      c.beginPath();c.arc(0,0,r*1.05,time*9,time*9+4.2);c.stroke();
    }
  }else if(style==="electric"||style==="zapdos"){
    /* raio em ziguezague atrás da ponta, com faíscas */
    c.rotate(-ang);
    c.strokeStyle=cols[0];c.lineWidth=legendary?5:3.6;c.lineCap="round";
    fxBoltPath(c,-Math.cos(ang)*r*4.6,-Math.sin(ang)*r*4.6,0,0,
      time*31+(pr.seed||0));
    c.stroke();
    c.strokeStyle="#ffffff";c.lineWidth=1.7;
    fxBoltPath(c,-Math.cos(ang)*r*4.6,-Math.sin(ang)*r*4.6,0,0,
      time*31+(pr.seed||0));
    c.stroke();
    c.fillStyle=cols[1];
    c.beginPath();c.arc(0,0,r*0.5,0,6.29);c.fill();
  }else if(style==="water"){
    /* gota/jato alongado com respingo */
    c.fillStyle=cols[0];
    c.beginPath();
    c.moveTo(r*1.35,0);
    c.quadraticCurveTo(r*0.2,-r*0.85,-r*0.8,-r*0.35);
    c.quadraticCurveTo(-r*1.35,0,-r*0.8,r*0.35);
    c.quadraticCurveTo(r*0.2,r*0.85,r*1.35,0);
    c.fill();
    c.fillStyle="rgba(255,255,255,.9)";
    c.beginPath();c.arc(r*0.35,-r*0.25,r*0.3,0,6.29);c.fill();
    c.fillStyle=cols[1];
    c.beginPath();c.arc(-r*1.5,-r*0.5,r*0.26,0,6.29);c.fill();
    c.beginPath();c.arc(-r*1.7,r*0.45,r*0.2,0,6.29);c.fill();
  }else if(style==="plant"||style==="celebi"){
    /* folha cortante girando; Celebi ganha anel relógio verde-rosa */
    c.rotate(time*16);
    c.fillStyle=cols[0];fxLeafPath(c,r*1.3);c.fill();
    c.strokeStyle=cols[2];c.lineWidth=2;
    c.beginPath();c.moveTo(-r*1.2,0);c.lineTo(r*1.2,0);c.stroke();
    if(style==="celebi"){
      c.rotate(-time*16);
      c.strokeStyle="#f272b8";c.lineWidth=2.6;
      c.beginPath();c.arc(0,0,r*1.45,0,6.29);c.stroke();
      c.strokeStyle="#fef08a";c.lineWidth=2.2;c.lineCap="round";
      c.beginPath();c.moveTo(0,0);
      c.lineTo(Math.cos(time*7)*r*1.1,Math.sin(time*7)*r*1.1);c.stroke();
      c.beginPath();c.moveTo(0,0);
      c.lineTo(Math.cos(time*7+2.1)*r*0.75,Math.sin(time*7+2.1)*r*0.75);c.stroke();
    }
  }else if(style==="psychic"||style==="mewtwo"||style==="mew"||style==="fairy"){
    /* esfera com anéis concêntricos girando */
    c.fillStyle=cols[0];
    c.beginPath();c.arc(0,0,r*0.72,0,6.29);c.fill();
    c.fillStyle="rgba(255,255,255,.9)";
    c.beginPath();c.arc(-r*0.2,-r*0.2,r*0.3,0,6.29);c.fill();
    c.strokeStyle=cols[1];c.lineWidth=2.6;
    c.beginPath();c.ellipse(0,0,r*1.35,r*0.55,time*8,0,6.29);c.stroke();
    c.strokeStyle=cols[2];c.lineWidth=2;
    c.beginPath();c.ellipse(0,0,r*1.5,r*0.6,-time*6.4,0,6.29);c.stroke();
    if(style==="mew"||style==="fairy"){
      c.fillStyle=cols[2];fxStarPath(c,r*0.55);c.fill();
    }
  }else if(style==="ice"||style==="articuno"){
    /* estilhaço cristalino */
    c.fillStyle=cols[0];fxShardPath(c,r*1.25);c.fill();
    c.fillStyle="rgba(255,255,255,.85)";fxShardPath(c,r*0.7);c.fill();
    c.strokeStyle=cols[2];c.lineWidth=1.8;
    c.beginPath();c.moveTo(-r*1.2,0);c.lineTo(r*1.6,0);c.stroke();
  }else if(style==="rock"||style==="ground"){
    /* pedra irregular girando */
    c.rotate(time*11);
    c.fillStyle=cols[0];
    c.beginPath();
    var pts=[[1.15,0.1],[0.55,0.85],[-0.35,1],[-1.1,0.35],[-0.9,-0.6],[0,-1],[0.8,-0.7]];
    pts.forEach(function(pt,i){
      if(i===0)c.moveTo(pt[0]*r,pt[1]*r);else c.lineTo(pt[0]*r,pt[1]*r);
    });
    c.closePath();c.fill();
    c.fillStyle=cols[1];
    c.beginPath();c.arc(-r*0.25,-r*0.3,r*0.34,0,6.29);c.fill();
  }else if(style==="poison"){
    /* bolha roxa irregular pingando */
    var squish=1+Math.sin(time*18)*0.12;
    c.fillStyle=cols[0];
    c.beginPath();c.ellipse(0,0,r*0.95*squish,r*0.85/squish,0,0,6.29);c.fill();
    c.fillStyle=cols[1];
    c.beginPath();c.arc(-r*0.3,-r*0.3,r*0.3,0,6.29);c.fill();
    c.fillStyle=cols[0];
    c.beginPath();c.arc(-r*0.7,r*0.85,r*0.3,0,6.29);c.fill();
    c.beginPath();c.arc(r*0.25,r*1.05,r*0.22,0,6.29);c.fill();
  }else if(style==="ghost"){
    /* chama espectral ondulante */
    c.globalAlpha=0.92;
    c.fillStyle=cols[0];
    c.beginPath();
    c.moveTo(r*1.2,0);
    c.quadraticCurveTo(r*0.4,-r*1.05,-r*0.5,-r*0.6+wob);
    c.quadraticCurveTo(-r*1.5,-r*0.9,-r*1.9,-r*0.2);
    c.quadraticCurveTo(-r*1.2,0,-r*1.9,r*0.35);
    c.quadraticCurveTo(-r*0.9,r*0.8,-r*0.3,r*0.65-wob);
    c.quadraticCurveTo(r*0.5,r*0.9,r*1.2,0);
    c.fill();
    c.fillStyle="#2a1a4a";
    c.beginPath();c.arc(r*0.45,-r*0.22,r*0.16,0,6.29);c.fill();
    c.beginPath();c.arc(r*0.45,r*0.28,r*0.16,0,6.29);c.fill();
  }else if(style==="steel"){
    /* lâmina/engrenagem metálica girando com faísca */
    c.rotate(time*18);
    c.fillStyle=cols[0];
    for(var t2=0;t2<6;t2++){
      c.save();c.rotate(t2*Math.PI/3);
      c.beginPath();
      c.moveTo(r*0.35,-r*0.28);c.lineTo(r*1.35,0);c.lineTo(r*0.35,r*0.28);
      c.closePath();c.fill();c.restore();
    }
    c.fillStyle=cols[1];
    c.beginPath();c.arc(0,0,r*0.5,0,6.29);c.fill();
    c.fillStyle="#54687c";
    c.beginPath();c.arc(0,0,r*0.22,0,6.29);c.fill();
  }else if(style==="bug"){
    /* ferrão/esporo verde */
    c.fillStyle=cols[0];
    c.beginPath();
    c.moveTo(r*1.6,0);c.lineTo(-r*0.7,-r*0.42);c.lineTo(-r*0.35,0);
    c.lineTo(-r*0.7,r*0.42);c.closePath();c.fill();
    c.fillStyle=cols[1];
    c.beginPath();c.arc(-r*1.15,-r*0.45,r*0.3,0,6.29);c.fill();
    c.beginPath();c.arc(-r*1.35,r*0.4,r*0.24,0,6.29);c.fill();
  }else if(style==="melee"){
    /* corte em arco perto do alvo */
    c.strokeStyle=cols[0];c.lineWidth=6;c.lineCap="round";
    c.beginPath();c.arc(0,0,r*2.1,-1.15,1.15);c.stroke();
    c.strokeStyle="#ffffff";c.lineWidth=2.6;
    c.beginPath();c.arc(0,0,r*2.1,-0.95,0.95);c.stroke();
    c.strokeStyle=cols[2];c.lineWidth=3.4;
    c.beginPath();c.arc(-r*0.7,0,r*1.7,-1,1);c.stroke();
  }else{ /* flying / normal: rajada de vento em arco */
    c.strokeStyle=cols[0];c.lineWidth=4.4;c.lineCap="round";
    [-0.62,0,0.62].forEach(function(off,i){
      c.beginPath();
      c.arc(-r*0.4,off*r*1.15,r*(1.5-i*0.22),-0.85,0.85);
      c.stroke();
    });
    c.strokeStyle="#ffffff";c.lineWidth=2;
    c.beginPath();c.arc(-r*0.4,0,r*1.5,-0.7,0.7);c.stroke();
  }
  c.shadowBlur=0;
  c.restore();
}
/* Partícula pré-renderizada: cada forma+cor vira um sprite em
   cache (2x, nítido) e o quadro só copia girando — antes eram
   até 168 caminhos vetoriais por quadro nos dois tabuleiros. */
var FX_PARTICLE_SPRITES={},FX_PARTICLE_SPRITES_N=0;
function fxParticleSprite(shape,color){
  var bs=spriteBakeScale();
  var key=shape+"|"+color+"|"+bs,hit=FX_PARTICLE_SPRITES[key];
  if(hit)return hit;
  if(typeof document==="undefined")return null;
  /* caixa de 48 lógicos assada na escala do aparelho (2.57) */
  var S=Math.max(16,Math.round(48*bs/2)),cv=document.createElement("canvas");
  cv.width=S;cv.height=S;
  var c=cv.getContext("2d");
  c.translate(S/2,S/2);
  var r=10*S/48; /* unidade: sprite desenhado com raio 10, escala no uso */
  c.fillStyle=color;
  if(shape==="ember"){fxFlamePath(c,r*1.25,0);c.fill();}
  else if(shape==="leaf"){fxLeafPath(c,r*1.5);c.fill();}
  else if(shape==="shard"){fxShardPath(c,r*1.3);c.fill();}
  else if(shape==="star"){fxStarPath(c,r*1.35);c.fill();}
  else if(shape==="drop"){
    c.beginPath();c.ellipse(0,0,r*1.25,r*0.75,0,0,6.29);c.fill();
  }else if(shape==="spark"){
    c.strokeStyle=color;c.lineWidth=2.2*S/48;c.lineCap="round";
    fxBoltPath(c,-r*1.7,0,r*1.7,0,1.3);c.stroke();
  }else if(shape==="rock"){
    c.beginPath();
    c.moveTo(r,0);c.lineTo(r*0.3,r*0.9);c.lineTo(-r*0.8,r*0.6);
    c.lineTo(-r,-r*0.4);c.lineTo(-r*0.1,-r);c.closePath();c.fill();
  }else if(shape==="bubble"||shape==="spore"){
    c.beginPath();c.arc(0,0,r,0,6.29);c.fill();
    c.fillStyle="rgba(255,255,255,.75)";
    c.beginPath();c.arc(-r*0.32,-r*0.32,r*0.32,0,6.29);c.fill();
  }else if(shape==="wisp"){
    c.globalAlpha=0.85;
    c.beginPath();
    c.moveTo(r*1.3,0);
    c.quadraticCurveTo(0,-r*1.1,-r*1.5,-r*0.3);
    c.quadraticCurveTo(-r*0.7,0,-r*1.5,r*0.45);
    c.quadraticCurveTo(0,r*0.95,r*1.3,0);
    c.fill();
  }else if(shape==="ringbit"){
    c.strokeStyle=color;c.lineWidth=2.2*S/48;
    c.beginPath();c.arc(0,0,r*1.15,0,6.29);c.stroke();
    c.beginPath();c.arc(0,0,r*0.45,0,6.29);c.fill();
  }else if(shape==="arc"){
    c.strokeStyle=color;c.lineWidth=2.6*S/48;c.lineCap="round";
    c.beginPath();c.arc(0,0,r*1.5,-0.9,0.9);c.stroke();
  }else if(shape==="gear"){
    /* engrenagem (atualização do Genesect, 2.48) */
    c.beginPath();
    for(var gi=0;gi<8;gi++){
      var ga=gi/8*6.283, gb=ga+0.32, gc=ga+0.47;
      c.lineTo(Math.cos(ga)*r*1.35,Math.sin(ga)*r*1.35);
      c.lineTo(Math.cos(gb)*r*1.35,Math.sin(gb)*r*1.35);
      c.lineTo(Math.cos(gc)*r*0.92,Math.sin(gc)*r*0.92);
    }
    c.closePath();c.fill();
    c.globalCompositeOperation="destination-out";
    c.beginPath();c.arc(0,0,r*0.42,0,6.29);c.fill();
    c.globalCompositeOperation="source-over";
  }else if(shape==="wrench"){
    /* chave inglesa girando sobre o Genesect (2.48) */
    c.strokeStyle=color;c.lineWidth=r*0.52;c.lineCap="round";
    c.beginPath();c.moveTo(-r*0.9,r*1.15);c.lineTo(r*0.55,-r*0.55);c.stroke();
    c.lineWidth=r*0.62;
    c.beginPath();c.arc(r*0.78,-r*0.78,r*0.72,0.65,5.15);c.stroke();
    c.strokeStyle="rgba(255,255,255,.85)";c.lineWidth=r*0.18;
    c.beginPath();c.moveTo(-r*0.75,r*0.95);c.lineTo(r*0.45,-r*0.42);c.stroke();
  }else{
    c.beginPath();c.arc(0,0,r,0,6.29);c.fill();
  }
  if(FX_PARTICLE_SPRITES_N>160){FX_PARTICLE_SPRITES={};FX_PARTICLE_SPRITES_N=0;}
  FX_PARTICLE_SPRITES[key]=cv;FX_PARTICLE_SPRITES_N++;
  return cv;
}
/* Uma partícula com a forma do estilo dela. */
function drawParticleFx(c,pa,time){
  c.save();
  c.globalAlpha=Math.max(0,Math.min(1,pa.life/pa.max));
  if(pa.bolt){
    c.strokeStyle=pa.color;c.lineWidth=3.6;c.lineCap="round";
    fxBoltPath(c,pa.x1,pa.y1,pa.x2,pa.y2,(pa.seed||0)+time*40);
    c.stroke();
    c.strokeStyle="rgba(255,255,255,.9)";c.lineWidth=1.6;
    fxBoltPath(c,pa.x1,pa.y1,pa.x2,pa.y2,(pa.seed||0)+time*40);
    c.stroke();
    c.restore();return;
  }
  if(pa.shape==="ring"){
    c.strokeStyle=pa.color;c.lineWidth=3.4;
    c.beginPath();c.arc(pa.x,pa.y,pa.size,0,6.29);c.stroke();
    c.strokeStyle="rgba(255,255,255,.75)";c.lineWidth=1.6;
    c.beginPath();c.arc(pa.x,pa.y,pa.size*0.82,0,6.29);c.stroke();
    c.restore();return;
  }
  var spr=fxParticleSprite(pa.shape,pa.color);
  if(spr){
    var d=pa.size*4.8; /* sprite de 48px com raio 10 -> escala */
    c.translate(pa.x,pa.y);
    if(pa.rot)c.rotate(pa.rot);
    c.drawImage(spr,-d/2,-d/2,d,d);
    c.restore();return;
  }
  c.translate(pa.x,pa.y);c.rotate(pa.rot||0);
  c.fillStyle=pa.color;
  c.beginPath();c.arc(0,0,pa.size,0,6.29);c.fill();
  c.restore();
}
/* Atualização do Genesect (2.48, pedido de Jefferson com print
   da chave girando): chave inglesa girando sobre ele, peças/
   engrenagens voando para dentro, faíscas e anel. Forma nova ou
   classe de fusão sobe o tamanho do efeito. Só partículas em
   cache — nada de caminho vetorial novo por quadro. */
function genesectUpgradeFx(list,x,y,opts){
  opts=opts||{};
  var big=!!(opts.crossed&&opts.crossed.length)||!!opts.fineUp;
  var scale=fxScale();
  fxPushParticle(list,{x:x,y:y-34,vx:0,vy:-26,life:.85,max:.85,
    color:"#e8eef4",size:big?13:10.5,shape:"wrench",
    rot:-0.5,vr:11,grav:0});
  ringFx(list,x,y-8,"genesect",big?74:52);
  if(big)ringFx(list,x,y-8,"genesectLaser",96);
  var gears=Math.max(2,Math.round((big?7:5)*scale));
  for(var i=0;i<gears;i++){
    var a=i/gears*6.283+rand(-0.25,0.25), d=rand(52,78);
    fxPushParticle(list,{x:x+Math.cos(a)*d,y:y-10+Math.sin(a)*d*0.72,
      vx:-Math.cos(a)*rand(105,150),vy:-Math.sin(a)*rand(75,110)-18,
      life:.55,max:.55,color:i%2?"#a5f3fc":"#ffd93c",
      size:rand(4.5,6.5),shape:"gear",rot:rand(0,6.28),
      vr:rand(-14,14),grav:0});
  }
  burstFx(list,x,y-16,"genesect",big?18:12,{speed:210,size:5.6,rise:70});
  burstFx(list,x,y-30,"steel",big?8:5,{speed:150,size:4.6,rise:95,grav:60});
}
/* Efeito da habilidade de cada herói no alvo (identidade própria). */
function heroImpactFx(list,x,y,heroId){
  var style={pikachu:"zapdos",charizard:"charizardL",blastoise:"water",
    venusaur:"plant",gengar:"ghost",dragonite:"dragon"}[heroId]||"normal";
  burstFx(list,x,y,style,heroId==="dragonite"?11:8,{speed:215,size:6.2});
  ringFx(list,x,y,style,44);
  if(heroId==="venusaur")burstFx(list,x,y+8,"plant",5,{rise:120,grav:-30,speed:70});
  if(heroId==="blastoise")ringFx(list,x,y,"water",62);
  if(heroId==="gengar")burstFx(list,x,y-8,"ghost",5,{rise:100,grav:-50,speed:60});
}
