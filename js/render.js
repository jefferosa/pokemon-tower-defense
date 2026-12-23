/* Desenho da arena no canvas. */
/* ================= DESENHO ================= */
var canvas=$("arena"), ctx=canvas.getContext("2d");
/* Ajusta a altura lógica da arena ao espaço real da tela (celular em pé
   ganha cenário acima/abaixo do tabuleiro), sem distorcer o desenho. */
function layoutBattleArena(){
  var wrap=$("arenaWrap");
  if(!wrap||!wrap.clientWidth||!wrap.clientHeight)return;
  var h=Math.round(ARENA_W*wrap.clientHeight/wrap.clientWidth);
  h=Math.max(720,Math.min(1450,h));
  if(h===ARENA_H&&canvas.height===h)return;
  var oldLen=pathLen;
  canvas.height=h;
  layoutArena(h);
  if(G){
    G.hero.y=HERO_Y;
    if(oldLen>0)G.enemies.forEach(function(e){e.dist*=pathLen/oldLen;});
  }
}
var DECOR=[];
(function(){
  var spots=[[170,45],[300,40],[450,48],[580,42],[700,220],[705,420],[700,560],[180,678],[330,682],[480,676],[610,680],[28,180],[26,520],[700,110],[30,660]];
  spots.forEach(function(s,i){DECOR.push({x:s[0],y:s[1],s:0.8+((i*37)%10)/22,kind:i%3});});
})();
function roundRect(x,y,w,h,r){
  ctx.beginPath();
  ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();
}
function drawPokemon(x,y,w,dex,opts){
  opts=opts||{};
  var im=imgFor(dex);
  var bob=Math.sin(opts.wob||0)*3;
  ctx.save();ctx.translate(x,y+bob);
  if(opts.tilt)ctx.rotate(Math.sin(opts.wob||0)*0.05);
  ctx.fillStyle="rgba(0,0,0,.22)";
  ctx.beginPath();ctx.ellipse(0,w*0.44,w*0.36,w*0.1,0,0,6.29);ctx.fill();
  if(im.complete&&im.naturalWidth>0){
    var h=w*im.naturalHeight/im.naturalWidth;
    ctx.drawImage(im,-w/2,-h/2,w,h);
    if(opts.flash>0){
      ctx.globalAlpha=Math.min(0.75,opts.flash*5);
      ctx.fillStyle="#fff";
      ctx.beginPath();ctx.arc(0,0,w*0.42,0,6.29);ctx.fill();
      ctx.globalAlpha=1;
    }
  }else{
    ctx.font=Math.round(w*0.7)+"px Nunito,sans-serif";ctx.textAlign="center";
    ctx.fillText(opts.fallback||"❓",0,w*0.25);
  }
  ctx.restore();
}
function draw(){
  if(!G)return;
  var phase=PHASES[G.themePhase!=null?G.themePhase:G.phase];
  ctx.save();
  if(G.shake>0)ctx.translate(rand(-G.shake,G.shake),rand(-G.shake,G.shake));
  var bg=ctx.createLinearGradient(0,0,0,ARENA_H);
  bg.addColorStop(0,phase.bg[0]);bg.addColorStop(1,phase.bg[1]);
  ctx.fillStyle=bg;ctx.fillRect(-14,-14,748,ARENA_H+28);
  ctx.fillStyle="rgba(255,255,255,.09)";
  for(var gx=0;gx<12;gx++)for(var gy=0;gy*60<ARENA_H;gy++){
    if((gx+gy)%2===0)ctx.fillRect(gx*60,gy*60,60,60);
  }
  DECOR.forEach(function(d){
    ctx.save();ctx.translate(d.x,d.y*ARENA_H/720);ctx.scale(d.s,d.s);
    if(d.kind===0){
      ctx.fillStyle="rgba(0,0,0,.18)";ctx.beginPath();ctx.ellipse(0,14,17,5,0,0,6.29);ctx.fill();
      ctx.fillStyle="#6f4e2e";ctx.fillRect(-3,-2,6,16);
      ctx.fillStyle="rgba(20,90,40,.75)";
      ctx.beginPath();ctx.arc(0,-16,17,0,6.29);ctx.fill();
      ctx.beginPath();ctx.arc(-12,-6,12,0,6.29);ctx.fill();
      ctx.beginPath();ctx.arc(12,-6,12,0,6.29);ctx.fill();
    }else if(d.kind===1){
      ctx.fillStyle="rgba(90,90,110,.65)";
      ctx.beginPath();ctx.ellipse(0,4,18,12,0,3.14,6.29);ctx.fill();
      ctx.fillStyle="rgba(255,255,255,.25)";
      ctx.beginPath();ctx.ellipse(-5,-3,8,5,-.4,0,6.29);ctx.fill();
    }else{
      ["#ff8fab","#ffd93c","#ffffff"].forEach(function(col,i){
        ctx.fillStyle=col;
        ctx.beginPath();ctx.arc(-12+i*12,(i%2)*8-4,4.5,0,6.29);ctx.fill();
      });
    }
    ctx.restore();
  });
  ctx.lineCap="round";ctx.lineJoin="round";
  ctx.strokeStyle="rgba(0,0,0,.22)";ctx.lineWidth=58;
  ctx.beginPath();PATH.forEach(function(pt,i){i?ctx.lineTo(pt[0],pt[1]):ctx.moveTo(pt[0],pt[1]);});ctx.stroke();
  ctx.strokeStyle=phase.path;ctx.lineWidth=50;
  ctx.beginPath();PATH.forEach(function(pt,i){i?ctx.lineTo(pt[0],pt[1]):ctx.moveTo(pt[0],pt[1]);});ctx.stroke();
  ctx.strokeStyle="rgba(0,0,0,.16)";ctx.lineWidth=4;ctx.setLineDash([16,20]);
  ctx.beginPath();PATH.forEach(function(pt,i){i?ctx.lineTo(pt[0],pt[1]):ctx.moveTo(pt[0],pt[1]);});ctx.stroke();
  ctx.setLineDash([]);
  var pulse=1+Math.sin(G.time*4)*0.08;
  ctx.save();ctx.translate(38,PORTAL_Y);ctx.scale(pulse,pulse);
  ctx.fillStyle="#3b2f7a";ctx.beginPath();ctx.ellipse(0,0,24,32,0,0,6.29);ctx.fill();
  ctx.fillStyle="#7b61c9";ctx.beginPath();ctx.ellipse(0,0,15,23,0,0,6.29);ctx.fill();
  ctx.fillStyle="#c9b8ff";ctx.beginPath();ctx.ellipse(0,0,7,14,0,0,6.29);ctx.fill();
  ctx.restore();
  /* cristal */
  ctx.save();ctx.translate(40,CRYSTAL_Y);
  ctx.fillStyle="rgba(0,0,0,.22)";ctx.beginPath();ctx.ellipse(0,34,24,7,0,0,6.29);ctx.fill();
  var cg=ctx.createLinearGradient(0,-42,0,36);
  cg.addColorStop(0,"#aef3ff");cg.addColorStop(1,"#1d9ed1");
  ctx.fillStyle=cg;ctx.strokeStyle="#0b6e96";ctx.lineWidth=3;
  ctx.beginPath();
  ctx.moveTo(0,-46);ctx.lineTo(22,-12);ctx.lineTo(13,34);ctx.lineTo(-13,34);ctx.lineTo(-22,-12);
  ctx.closePath();ctx.fill();ctx.stroke();
  ctx.fillStyle="rgba(255,255,255,.8)";
  ctx.beginPath();ctx.moveTo(0,-46);ctx.lineTo(9,-14);ctx.lineTo(0,30);ctx.lineTo(-9,-14);ctx.closePath();ctx.fill();
  ctx.restore();
  /* tabuleiro em destaque, com moldura e casas alternadas */
  ctx.fillStyle="rgba(43,32,24,.72)";
  roundRect(BX-12,BY-12,COLS*CW+24,ROWS*CH+24,24);ctx.fill();
  ctx.strokeStyle="rgba(255,255,255,.72)";ctx.lineWidth=5;
  roundRect(BX-9,BY-9,COLS*CW+18,ROWS*CH+18,21);ctx.stroke();
  for(var c=0;c<COLS;c++)for(var r=0;r<ROWS;r++){
    var x=BX+c*CW,y=BY+r*CH;
    ctx.fillStyle=(c+r)%2?"rgba(132,204,22,.52)":"rgba(190,242,100,.58)";
    roundRect(x+3,y+3,CW-6,CH-6,14);ctx.fill();
    ctx.strokeStyle="rgba(54,83,20,.28)";ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle="rgba(255,255,255,.72)";
    ctx.save();ctx.translate(x+CW/2,y+CH/2);ctx.rotate(Math.PI/4);ctx.fillRect(-3,-3,6,6);ctx.restore();
  }
  if(G.selected&&G.board[key(G.selected.c,G.selected.r)]){
    var su=G.board[key(G.selected.c,G.selected.r)], sctr=cellCenter(su.c,su.r), sst=unitStats(su);
    ctx.fillStyle="rgba(255,255,255,.14)";
    ctx.beginPath();ctx.arc(sctr.x,sctr.y,sst.range,0,6.29);ctx.fill();
    ctx.strokeStyle="rgba(255,255,255,.75)";ctx.lineWidth=2.5;ctx.setLineDash([8,7]);
    ctx.beginPath();ctx.arc(sctr.x,sctr.y,sst.range,0,6.29);ctx.stroke();ctx.setLineDash([]);
    Object.keys(G.board).forEach(function(k){
      var o=G.board[k];
      if(o!==su&&o.stage===su.stage&&o.stage<2){
        var oc=cellCenter(o.c,o.r);
        ctx.strokeStyle="#ffc93c";ctx.lineWidth=4;
        roundRect(BX+o.c*CW+5,BY+o.r*CH+5,CW-10,CH-10,15);ctx.stroke();
        ctx.fillStyle="#ffc93c";ctx.font="900 15px Nunito,sans-serif";ctx.textAlign="center";
        ctx.fillText("FUNDIR",oc.x,BY+o.r*CH+22);
      }
    });
  }
  /* herói */
  var hero=G.hero;
  ctx.fillStyle="rgba(0,0,0,.25)";
  ctx.beginPath();ctx.ellipse(hero.x,hero.y+44,42,11,0,0,6.29);ctx.fill();
  ctx.fillStyle="#8a6a1f";
  ctx.beginPath();ctx.ellipse(hero.x,hero.y+38,40,13,0,0,6.29);ctx.fill();
  ctx.fillStyle="#ffc93c";
  ctx.beginPath();ctx.ellipse(hero.x,hero.y+34,40,13,0,0,6.29);ctx.fill();
  if(hero.abilityCd<=0){
    ctx.strokeStyle="rgba(255,201,60,"+(0.6+Math.sin(G.time*6)*0.35)+")";ctx.lineWidth=4;
    ctx.beginPath();ctx.arc(hero.x,hero.y-4,54+Math.sin(G.time*6)*3,0,6.29);ctx.stroke();
  }
  var heroDisp=heroDisplay(hero.def);
  if(heroDisp.form){
    ctx.strokeStyle=heroDisp.form.fx.aura;ctx.lineWidth=4;
    ctx.beginPath();ctx.ellipse(hero.x,hero.y+36,48,14,0,0,6.29);ctx.stroke();
  }
  var heroW=(heroDisp.form?118:104)*(1+hero.pop*0.25);
  drawPokemon(hero.x,hero.y-6,heroW,heroDisp.dex,{wob:G.time*3,tilt:true,fallback:"⭐"});
  /* Pokémon do jogador */
  Object.keys(G.board).forEach(function(k){
    var u=G.board[k], ctr=cellCenter(u.c,u.r), sp=SPECIES[u.species];
    ctx.fillStyle="rgba(0,0,0,.18)";
    ctx.beginPath();ctx.ellipse(ctr.x,ctr.y+44,40,11,0,0,6.29);ctx.fill();
    if(G.selected&&G.selected.c===u.c&&G.selected.r===u.r){
      ctx.strokeStyle="#ffffff";ctx.lineWidth=4;
      roundRect(BX+u.c*CW+4,BY+u.r*CH+4,CW-8,CH-8,16);ctx.stroke();
    }
    var disp=speciesDisplay(u.species);
    if(disp.form){
      ctx.strokeStyle=disp.form.fx.aura;ctx.lineWidth=4;
      ctx.beginPath();ctx.ellipse(ctr.x,ctr.y+46,44,12,0,0,6.29);ctx.stroke();
    }
    var w=((disp.form?96:84)+u.stage*16)*(1+u.pop*0.4);
    drawPokemon(ctr.x,ctr.y-4,w,disp.form?disp.dex:sp.dex[u.stage],
      {wob:G.time*3+u.c+u.r*2,tilt:true,fallback:TYPES[disp.type].icon});
    ctx.fillStyle="#ffc93c";ctx.font="15px Nunito,sans-serif";ctx.textAlign="center";
    ctx.fillText("★".repeat(u.stage+1),ctr.x,ctr.y+66);
  });
  /* inimigos */
  G.enemies.forEach(function(e){
    var w=e.size*2.5;
    drawPokemon(e.x,e.y-4,w,e.dex,{wob:G.time*7+e.wob,tilt:true,flash:e.flash,fallback:TYPES[e.type].icon});
    if(e.kind==="boss"||e.kind==="miniboss"){
      ctx.font="800 17px 'Baloo 2',sans-serif";ctx.textAlign="center";
      ctx.lineWidth=4;ctx.strokeStyle="rgba(0,0,0,.6)";
      var bl=(e.kind==="boss"?"👑 ":"⭐ ")+e.name;
      ctx.strokeText(bl,e.x,e.y-e.size-40);ctx.fillStyle="#ffc93c";ctx.fillText(bl,e.x,e.y-e.size-40);
    }
    var bw=e.size*1.8, pct=Math.max(0,e.hp/e.maxHp);
    ctx.fillStyle="rgba(0,0,0,.45)";roundRect(e.x-bw/2,e.y-e.size-24,bw,8,4);ctx.fill();
    ctx.fillStyle=pct>.5?"#43d17c":pct>.25?"#ffc93c":"#ff5d73";
    if(pct>0){roundRect(e.x-bw/2+1,e.y-e.size-23,(bw-2)*pct,6,3);ctx.fill();}
    var icons="";
    if(G.time<e.stunUntil)icons+="💫";
    else if(G.time<e.slowUntil)icons+="❄";
    e.dots.forEach(function(d){icons+=d.kind==="fire"?"🔥":d.kind==="ghost"?"👻":"☠";});
    if(icons){ctx.font="14px Nunito,sans-serif";ctx.textAlign="center";ctx.fillText(icons,e.x,e.y-e.size-30);}
  });
  G.projectiles.forEach(function(pr){
    var col=TYPES[pr.type].color;
    ctx.fillStyle=col;
    ctx.beginPath();ctx.arc(pr.x,pr.y,(pr.hero?9:6)+pr.stage*2.2,0,6.29);ctx.fill();
    ctx.fillStyle="rgba(255,255,255,.9)";
    ctx.beginPath();ctx.arc(pr.x-2,pr.y-2,2.6,0,6.29);ctx.fill();
  });
  G.particles.forEach(function(pa){
    ctx.globalAlpha=Math.max(0,pa.life/pa.max);
    if(pa.bolt){
      ctx.strokeStyle=pa.color;ctx.lineWidth=3.5;ctx.lineCap="round";
      ctx.beginPath();ctx.moveTo(pa.x1,pa.y1);
      var mx=(pa.x1+pa.x2)/2+rand(-14,14),my=(pa.y1+pa.y2)/2+rand(-14,14);
      ctx.lineTo(mx,my);ctx.lineTo(pa.x2,pa.y2);ctx.stroke();
    }else{
      ctx.fillStyle=pa.color;
      ctx.beginPath();ctx.arc(pa.x,pa.y,pa.size,0,6.29);ctx.fill();
    }
  });
  ctx.globalAlpha=1;
  G.floats.forEach(function(fl){
    ctx.globalAlpha=Math.max(0,fl.life);
    ctx.font="900 "+fl.size+"px Nunito,sans-serif";ctx.textAlign="center";
    ctx.lineWidth=4;ctx.strokeStyle="rgba(0,0,0,.55)";
    ctx.strokeText(fl.text,fl.x,fl.y);ctx.fillStyle=fl.color;ctx.fillText(fl.text,fl.x,fl.y);
  });
  ctx.globalAlpha=1;
  if(G.paused&&!G.over){
    ctx.fillStyle="rgba(10,10,35,.55)";ctx.fillRect(0,0,720,ARENA_H);
    ctx.fillStyle="#fff";ctx.font="800 54px 'Baloo 2',sans-serif";ctx.textAlign="center";
    ctx.fillText("⏸ Pausado",360,ARENA_H/2);
  }
  ctx.restore();
  if(G.flash>0){
    ctx.fillStyle="rgba(255,45,80,"+(G.flash*0.5)+")";
    ctx.fillRect(0,0,720,ARENA_H);
  }
}
