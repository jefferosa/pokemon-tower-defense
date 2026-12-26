/* ===== PERSONAGENS ANIMADOS (visão de cima, traço cartoon) =====
   Parte 1 da nova arte de batalha: os personagens do primeiro lote
   são DESENHADOS EM CÓDIGO (canvas), de cima, com corpo, cabeça,
   patas/braços, cauda/asas e ciclos de verdade:
   - ANDAR: patas alternando, corpo balançando, asas batendo;
   - PARADO: respiração e piscada;
   - ATACAR: avanço da cabeça e golpe com braço/asa/cauda;
   - DANO: flash branco, recuo e amassada;
   - MORRER: cai de lado, afunda e some (fantasma visual no render).
   A direção acompanha o movimento/mira: o desenho local aponta
   para +x (cabeça na frente) e o render gira para a direção certa
   (caminho subindo/descendo, espelho do PvP, dois fluxos do coop).
   Quem ainda não entrou no lote continua com a arte oficial atual
   (fallback em drawPokemonOn) — nada quebra.
   Desempenho: cada quadro de animação é pré-renderizado UMA vez
   num canvas pequeno e guardado em cache; no quadro da batalha é
   só copiar a imagem girada, igual ao sprite oficial pré-escalado.
   Sem baixar asset novo. Para animar uma espécie nova nos próximos
   lotes: escrever o pintor dela (ou reusar um plano corporal com
   paleta/detalhes próprios) e registrar o dex em ANIMATED_SPRITES. */
var ANIMATED_SPRITES={
  /* linha do Bulbasaur */ 1:"bulbasaur",2:"ivysaur",3:"venusaur",
  /* linha do Charmander */ 4:"charmander",5:"charmeleon",6:"charizard",
  /* linha do Squirtle */ 7:"squirtle",8:"wartortle",9:"blastoise",
  /* linha do Caterpie */ 10:"caterpie",11:"metapod",12:"butterfree",
  /* linha do Pidgey */ 16:"pidgey",17:"pidgeotto",18:"pidgeot",
  /* Rattata */ 19:"rattata",20:"raticate",
  /* linha do Pikachu */ 172:"pichu",25:"pikachu",26:"raichu",
  /* linha do Zubat */ 41:"zubat",42:"golbat",169:"crobat",
  /* linha do Oddish */ 43:"oddish",44:"gloom",45:"vileplume",
  /* linha do Geodude */ 74:"geodude",75:"graveler",76:"golem",
  /* linha do Gastly */ 92:"gastly",93:"haunter",94:"gengar",
  /* Magikarp e Gyarados */ 129:"magikarp",130:"gyarados"
};
/* Fila dos próximos lotes (só documentação; ver README). */
var ANIMATED_SPRITES_QUEUE=[
  "Swinub/Piloswine/Mamoswine","Machop/Machoke/Machamp",
  "Magnemite/Magneton/Magnezone","Abra/Kadabra/Alakazam",
  "Dratini/Dragonair/Dragonite (herói Dragonite)",
  "Weedle/Kakuna/Beedrill","Nidoran/Nidorino/Nidoking",
  "Poliwag/Poliwhirl/Poliwrath","Bellsprout/Weepinbell/Victreebel",
  "Tentacool/Tentacruel","Ponyta/Rapidash","Rhyhorn/Rhydon",
  "Scyther","Eevee/Vaporeon/Jolteon","Lapras","Snorlax",
  "Aerodactyl","lendários (Articuno, Zapdos, Moltres, Celebi, Mew, Mewtwo, Charizard Lendário)",
  "monstros só do caminho (Ekans, Sandshrew, Diglett, Meowth, Psyduck, Mankey, Vulpix, Growlithe, Onix e demais chefes)"
];
function isAnimatedDex(dex){return !!ANIMATED_SPRITES[dex];}

/* ---- primitivas cartoon (caixa local -50..50, cabeça em +x) ---- */
var ANIM_OUTLINE="rgba(38,28,48,.88)";
function aEll(c,x,y,rx,ry,color,rot){
  c.beginPath();c.ellipse(x,y,rx,ry,rot||0,0,6.29);
  c.fillStyle=color;c.fill();
  c.lineWidth=3.4;c.strokeStyle=ANIM_OUTLINE;c.stroke();
}
function aCirc(c,x,y,r,color){aEll(c,x,y,r,r,color,0);}
function aBlob(c,x,y,rx,ry,color){ /* sem contorno (detalhe interno) */
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,6.29);
  c.fillStyle=color;c.fill();
}
function aLimb(c,x1,y1,x2,y2,width,color){
  c.lineCap="round";
  c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);
  c.lineWidth=width+3.4;c.strokeStyle=ANIM_OUTLINE;c.stroke();
  c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);
  c.lineWidth=width;c.strokeStyle=color;c.stroke();
}
function aEye(c,x,y,r,blink,white){
  if(white&&!blink){
    c.beginPath();c.arc(x,y,r*1.25,0,6.29);c.fillStyle="#fff";c.fill();
  }
  if(blink){
    c.beginPath();c.moveTo(x-r,y);c.quadraticCurveTo(x,y+r*0.9,x+r,y);
    c.lineWidth=2.6;c.strokeStyle="#26202e";c.stroke();return;
  }
  c.beginPath();c.arc(x,y,r,0,6.29);c.fillStyle="#26202e";c.fill();
  c.beginPath();c.arc(x+r*0.35,y-r*0.35,r*0.38,0,6.29);
  c.fillStyle="#fff";c.fill();
}
function aMouth(c,x,y,open,wide){
  if(open>0.25){
    aEll(c,x,y,4.5+open*3,(wide||5)*open,"#7c2d3e",0);
    aBlob(c,x-1,y+1.5,3,2.2*open,"#f28ba8");
  }else{
    c.beginPath();c.arc(x-3,y-3,5,-0.5,1.1);
    c.lineWidth=2.4;c.strokeStyle="#26202e";c.stroke();
  }
}
/* Quatro patas andando: diagonais alternam (frente-esq + trás-dir). */
function aQuadLegs(c,f,color,paw){
  var s=f.walk, lift=Math.abs(f.walk);
  var legs=[[20,-19,s],[20,19,-s],[-20,-19,-s],[-20,19,s]];
  legs.forEach(function(L){
    var step=L[2]*9, out=6+Math.max(0,L[2])*3;
    aLimb(c,L[0],L[1]*0.72,L[0]+step,L[1]+(L[1]>0?out:-out),10,color);
    aEll(c,L[0]+step+3,L[1]+(L[1]>0?out:-out),7,5.5,paw||color,0);
  });
  return lift;
}
/* Braços balançando / golpeando no ataque. */
function aArms(c,f,x,y,color,hand,len){
  var swing=f.atk!=null?Math.sin(Math.min(1,f.atk)*Math.PI):0;
  [-1,1].forEach(function(side){
    var base=f.walk*side*7;
    var hx=x+12+base+swing*17, hy=y+side*(30-swing*8);
    aLimb(c,x,y+side*13,hx,hy,len||9,color);
    aCirc(c,hx,hy,6.5,hand||color);
  });
  return swing;
}
function aWing(c,x,y,side,flap,len,color,inner){
  var lift=flap*14;
  c.save();c.translate(x,y);c.scale(1,-side); /* asa de cima sobe, a de baixo desce */
  c.beginPath();
  c.moveTo(6,0);
  c.quadraticCurveTo(-len*0.1,-(26+lift),-len*0.62,-(34+lift));
  c.quadraticCurveTo(-len*0.78,-14,-len*0.6,-4);
  c.quadraticCurveTo(-len*0.3,5,6,7);
  c.closePath();
  c.fillStyle=color;c.fill();
  c.lineWidth=3.4;c.strokeStyle=ANIM_OUTLINE;c.stroke();
  if(inner){
    c.beginPath();
    c.moveTo(0,-2);
    c.quadraticCurveTo(-len*0.16,-(20+lift*0.8),-len*0.5,-(27+lift*0.8));
    c.quadraticCurveTo(-len*0.42,-6,-len*0.2,1);
    c.closePath();c.fillStyle=inner;c.fill();
  }
  c.restore();
}
function aFlame(c,x,y,s,f){
  var flick=1+Math.sin(f.phase*22)*0.16;
  c.save();c.translate(x,y);c.scale(s*flick,s);
  var g=c.createLinearGradient(6,0,-16,0);
  g.addColorStop(0,"#ffd93c");g.addColorStop(0.55,"#ff8a3c");
  g.addColorStop(1,"rgba(220,60,20,.92)");
  c.beginPath();
  c.moveTo(7,0);
  c.quadraticCurveTo(-2,-11,-15,-3);
  c.quadraticCurveTo(-8,1,-15,7);
  c.quadraticCurveTo(-3,11,7,0);
  c.closePath();c.fillStyle=g;c.fill();
  c.lineWidth=2.6;c.strokeStyle="rgba(124,45,18,.85)";c.stroke();
  aBlob(c,-1,0,6,4.5,"#fff3b0");
  c.restore();
}
function aLeaf(c,x,y,ang,len,color){
  c.save();c.translate(x,y);c.rotate(ang);
  c.beginPath();
  c.moveTo(0,0);
  c.quadraticCurveTo(len*0.5,-len*0.32,len,0);
  c.quadraticCurveTo(len*0.5,len*0.32,0,0);
  c.closePath();c.fillStyle=color;c.fill();
  c.lineWidth=2.8;c.strokeStyle=ANIM_OUTLINE;c.stroke();
  c.beginPath();c.moveTo(2,0);c.lineTo(len-3,0);
  c.lineWidth=2;c.strokeStyle="rgba(20,70,35,.55)";c.stroke();
  c.restore();
}

/* ---- pintores por linha (f: walk/bob/flap/atk/hurt/blink/phase) ---- */
function paintBulbasaur(c,key,f){
  var stage=key==="venusaur"?2:key==="ivysaur"?1:0;
  var body=stage===2?"#4aa3a2":"#5fb8a6", dark="#2f7d6b";
  aQuadLegs(c,f,body,body);
  aEll(c,-4,0,30,24,body,0);
  aBlob(c,-16,-11,7,5,dark);aBlob(c,-2,14,6,4.5,dark);
  aBlob(c,8,-15,5,4,dark);
  /* bulbo → botão → flor nas costas */
  if(stage===0){
    aEll(c,-12,0,13,11,"#3e9e4f",0);
    aLeaf(c,-12,-4,-0.7,15,"#57b96a");aLeaf(c,-12,4,0.7,15,"#57b96a");
  }else if(stage===1){
    aEll(c,-13,0,12,10,"#e56b9a",0);
    aLeaf(c,-13,-6,-1.1,19,"#3e9e4f");aLeaf(c,-13,6,1.1,19,"#3e9e4f");
    aLeaf(c,-20,0,3.14,17,"#57b96a");
  }else{
    for(var i=0;i<6;i++){
      var a=i/6*6.283+f.phase*0.6;
      aEll(c,-13+Math.cos(a)*13,Math.sin(a)*13,10,7,"#f28bb4",a);
    }
    aCirc(c,-13,0,9,"#ffd93c");
    aLeaf(c,-24,-14,2.6,20,"#3e9e4f");aLeaf(c,-24,14,-2.6,20,"#3e9e4f");
  }
  var hx=24+(f.atk!=null?Math.sin(f.atk*Math.PI)*7:0);
  aEll(c,hx,0,17,16,body,0);
  aEll(c,hx-8,-13,6,5,body,-0.6);aEll(c,hx-8,13,6,5,body,0.6);
  aEye(c,hx+9,-7,3.4,f.blink);aEye(c,hx+9,7,3.4,f.blink);
  aMouth(c,hx+13,0,f.atk!=null?0.8:0.1,6);
  aBlob(c,hx+2,-12,4,3,dark);
}
function paintCharmander(c,key,f){
  var stage=key==="charizard"?2:key==="charmeleon"?1:0;
  var body=stage===2?"#f08a3c":"#f59b4a", belly="#fde8c8";
  if(stage===2){
    aWing(c,-4,-14,-1,f.flap,44,"#3e9e8f","#7fd1c0");
    aWing(c,-4,14,1,f.flap,44,"#3e9e8f","#7fd1c0");
  }
  /* cauda com chama balançando atrás */
  var wag=Math.sin(f.phase*9)*7;
  aLimb(c,-18,0,-38,wag,11,body);
  aFlame(c,-44,wag,stage===2?1.25:1,f);
  aQuadLegs(c,{walk:f.walk*0.8,phase:f.phase},body,body);
  aEll(c,-2,0,26,21,body,0);
  aEll(c,2,0,17,13,belly,0);
  aArms(c,f,14,0,body,body,9);
  var hx=24+(f.atk!=null?Math.sin(f.atk*Math.PI)*8:0);
  aEll(c,hx,0,16,15,body,0);
  if(stage===1)aEll(c,hx-9,0,9,6,"#e56b3c",0); /* crista do Charmeleon */
  if(stage===2){
    aLimb(c,hx-8,-8,hx-20,-15,6,body);aLimb(c,hx-8,8,hx-20,15,6,body);
  }
  aEll(c,hx+11,0,9,8,body,0); /* focinho */
  aEye(c,hx+7,-8,3.6,f.blink);aEye(c,hx+7,8,3.6,f.blink);
  aMouth(c,hx+16,0,f.atk!=null?1:0.15,7);
  if(f.atk!=null&&f.atk>0.2&&f.atk<0.75)
    aFlame(c,hx+30,0,0.9,f); /* baforada no golpe */
}
function paintSquirtle(c,key,f){
  var stage=key==="blastoise"?2:key==="wartortle"?1:0;
  var skin="#6fc3e7", shell="#a9744f", rim="#f4ead2";
  /* cauda enrolada */
  var wag=Math.sin(f.phase*8)*5;
  aEll(c,-30,wag,11,9,skin,0.5);
  aEll(c,-36,wag,7,6,"#a8dcf5",0.5);
  aQuadLegs(c,f,skin,skin);
  aEll(c,-4,0,29,25,rim,0);
  aEll(c,-4,0,24,20,shell,0);
  aBlob(c,-12,-8,7,6,"#8a5a38");aBlob(c,2,9,7,6,"#8a5a38");
  aBlob(c,-14,9,6,5,"#8a5a38");aBlob(c,4,-10,6,5,"#8a5a38");
  if(stage===2){ /* canhões do Blastoise */
    [-1,1].forEach(function(side){
      aLimb(c,6,side*15,26,side*21,11,"#c9d4dd");
      aCirc(c,28,side*22,6,"#5b6b7a");
    });
  }
  aArms(c,f,16,0,skin,skin,9);
  var hx=26+(f.atk!=null?Math.sin(f.atk*Math.PI)*8:0);
  aCirc(c,hx,0,15,skin);
  if(stage===1){ /* orelhas felpudas do Wartortle */
    aEll(c,hx-9,-14,9,6,"#a8dcf5",-0.7);
    aEll(c,hx-9,14,9,6,"#a8dcf5",0.7);
  }
  aEye(c,hx+8,-6.5,3.5,f.blink);aEye(c,hx+8,6.5,3.5,f.blink);
  aMouth(c,hx+12,0,f.atk!=null?0.9:0.1,6);
  if(f.atk!=null&&f.atk>0.2&&f.atk<0.75){
    aBlob(c,hx+24,-4,7,4,"rgba(125,216,247,.9)");
    aBlob(c,hx+30,3,5,3.4,"rgba(190,235,255,.95)");
  }
}
function paintCaterpie(c,key,f){
  if(key==="metapod"){
    var rock=Math.sin(f.phase*7)*0.14+(f.hurt?0.2:0);
    c.save();c.rotate(rock);
    aEll(c,0,0,32,19,"#57b96a",0);
    aBlob(c,-14,0,10,15,"#3e9e4f");aBlob(c,4,0,9,16,"#48aa5c");
    aEll(c,24,0,13,12,"#57b96a",0);
    aEye(c,29,-5,3,f.blink);aEye(c,29,5,3,f.blink);
    c.restore();return;
  }
  if(key==="butterfree"){
    /* asas grandes batendo */
    [-1,1].forEach(function(side){
      var lift=f.flap*16;
      c.save();c.translate(-2,side*6);c.scale(1,side);
      aEll(c,-8,-24-lift*0.4,24,15,"#f4f6ff",-0.5-lift*0.012);
      aEll(c,-16,-10-lift*0.25,16,10,"#dfe6ff",-0.3);
      aBlob(c,-14,-26-lift*0.4,5,4,"#3b3f66");
      aBlob(c,-2,-18-lift*0.3,4,3.4,"#3b3f66");
      c.restore();
    });
    aEll(c,0,0,24,13,"#7a7fd6",0);
    aArms(c,f,12,0,"#7a7fd6","#5b5fb8",7);
    aCirc(c,24,0,13,"#8b90e0");
    aLimb(c,30,-6,40,-16,4,"#3b3f66");aCirc(c,41,-17,4,"#3b3f66");
    aLimb(c,30,6,40,16,4,"#3b3f66");aCirc(c,41,17,4,"#3b3f66");
    aEye(c,30,-6,4.4,f.blink);aEye(c,30,6,4.4,f.blink);
    aMouth(c,34,0,f.atk!=null?0.7:0.1,5);
    return;
  }
  /* Caterpie: segmentos ondulando (peristaltismo) */
  for(var i=4;i>=0;i--){
    var sx=-30+i*13, sy=Math.sin(f.phase*11-i*1.15)*4.5;
    aEll(c,sx,sy,13-i*0.6,12-i*0.5,i%2?"#57b96a":"#6cc47c",0);
    aBlob(c,sx,sy-7,4,3,"#ffd93c");
  }
  var hx=30+(f.atk!=null?Math.sin(f.atk*Math.PI)*7:0);
  var hy=Math.sin(f.phase*11-5*1.15)*4.5;
  aCirc(c,hx,hy,15,"#6cc47c");
  aLimb(c,hx+4,hy-4,hx+12,hy-15,5,"#e56b3c");
  aCirc(c,hx+13,hy-16,4.5,"#f59b4a");
  aEye(c,hx+8,hy-6,3.6,f.blink);aEye(c,hx+8,hy+6,3.6,f.blink);
  aMouth(c,hx+12,hy,f.atk!=null?0.8:0.1,5);
}
function paintPidgey(c,key,f){
  var stage=key==="pidgeot"?2:key==="pidgeotto"?1:0;
  var body=stage===0?"#c9a06c":"#b98a52", belly="#f4ead2";
  var flapAmp=f.atk!=null?1.5:1;
  aWing(c,-2,-12,-1,f.flap*flapAmp,stage===2?46:38,"#a97c50","#c9a06c");
  aWing(c,-2,12,1,f.flap*flapAmp,stage===2?46:38,"#a97c50","#c9a06c");
  /* cauda em leque */
  for(var i=-1;i<=1;i++)
    aEll(c,-32,i*9,15,6,stage===2?"#e56b3c":"#a97c50",i*0.35);
  aEll(c,0,0,27,20,body,0);
  aEll(c,6,0,18,13,belly,0);
  var hx=25+(f.atk!=null?Math.sin(f.atk*Math.PI)*9:0);
  aCirc(c,hx,0,15,body);
  /* crista */
  var crest=stage===2?["#e56b3c","#ffd93c"]:stage===1?["#e56b3c"]:["#8a6a42"];
  crest.forEach(function(col,i){
    aEll(c,hx-8-i*5,-4+i*8,11,5,col,-0.5+i*0.5);
  });
  aEye(c,hx+7,-7,3.6,f.blink);aEye(c,hx+7,7,3.6,f.blink);
  /* bico abrindo no ataque */
  var open=f.atk!=null?Math.sin(f.atk*Math.PI)*5:0;
  c.beginPath();
  c.moveTo(hx+11,-5-open*0.4);c.lineTo(hx+24,0);c.lineTo(hx+11,5+open*0.4);
  c.closePath();c.fillStyle="#f5a623";c.fill();
  c.lineWidth=2.8;c.strokeStyle=ANIM_OUTLINE;c.stroke();
}
function paintRattata(c,key,f){
  var big=key==="raticate";
  var body=big?"#b08968":"#9b7ede", belly="#f4ead2";
  var wag=Math.sin(f.phase*12)*9;
  c.beginPath();c.moveTo(-24,0);
  c.quadraticCurveTo(-42,wag,-48,wag*1.5);
  c.lineWidth=6;c.strokeStyle="#e8a8b8";c.stroke();
  aQuadLegs(c,f,body,body);
  aEll(c,-3,0,big?30:27,big?23:20,body,0);
  aEll(c,4,0,17,12,belly,0);
  var hx=24+(f.atk!=null?Math.sin(f.atk*Math.PI)*9:0);
  aEll(c,hx,0,16,14,body,0);
  aCirc(c,hx-7,-13,8,body);aCirc(c,hx-7,13,8,body);
  aCirc(c,hx-7,-13,4.5,"#f4b8d9");aCirc(c,hx-7,13,4.5,"#f4b8d9");
  aEye(c,hx+8,-6.5,3.4,f.blink);aEye(c,hx+8,6.5,3.4,f.blink);
  aCirc(c,hx+15,0,3.6,"#e56b9a");
  /* dentões */
  var open=f.atk!=null?Math.sin(f.atk*Math.PI)*4:0;
  aEll(c,hx+14,-3.4-open*0.3,5,big?4:3,"#fff",0);
  aEll(c,hx+14,3.4+open*0.3,5,big?4:3,"#fff",0);
}
function paintPikachu(c,key,f){
  var stage=key==="raichu"?2:key==="pikachu"?1:0;
  var body="#ffd93c", stripe="#8a5a2b";
  /* cauda de raio balançando */
  var wag=Math.sin(f.phase*10)*0.22;
  c.save();c.translate(-20,0);c.rotate(wag);
  c.beginPath();
  c.moveTo(0,-4);c.lineTo(-14,-4);c.lineTo(-9,3);c.lineTo(-24,3);
  c.lineTo(-19,12);c.lineTo(-34,12);c.lineTo(-34,20);c.lineTo(-6,20);
  c.lineTo(-11,11);c.lineTo(2,11);c.lineTo(-3,3);c.lineTo(6,3);
  c.closePath();c.fillStyle=body;c.fill();
  c.lineWidth=3.2;c.strokeStyle=ANIM_OUTLINE;c.stroke();
  c.beginPath();c.moveTo(0,-4);c.lineTo(-8,-4);c.lineTo(-5,3);c.lineTo(6,3);
  c.closePath();c.fillStyle=stripe;c.fill();
  c.restore();
  aQuadLegs(c,{walk:f.walk*0.85,phase:f.phase},body,body);
  aEll(c,-2,0,26,21,body,0);
  aBlob(c,-14,-9,7,4,stripe);aBlob(c,-14,9,7,4,stripe);
  aArms(c,f,14,0,body,body,8);
  var hx=24+(f.atk!=null?Math.sin(f.atk*Math.PI)*8:0);
  aCirc(c,hx,0,16,body);
  /* orelhas longas de ponta preta (enroladas no Raichu) */
  [-1,1].forEach(function(side){
    var ex=hx-6, ey=side*11;
    var tipX=ex-19, tipY=side*(stage===2?27:22)+Math.sin(f.phase*10+side)*3;
    aLimb(c,ex,ey,tipX,tipY,stage===0?7:8.5,body);
    aLimb(c,ex-11,ey+(tipY-ey)*0.55,tipX,tipY,stage===0?6:7.5,"#26202e");
    if(stage===2)aCirc(c,tipX,tipY,6,body);
  });
  aCirc(c,hx+6,-13,6,"#e5484d");aCirc(c,hx+6,13,6,"#e5484d");
  aEye(c,hx+9,-6,3.6,f.blink);aEye(c,hx+9,6,3.6,f.blink);
  aMouth(c,hx+13,0,f.atk!=null?0.9:0.1,6);
  if(f.atk!=null&&f.atk>0.15&&f.atk<0.8){
    c.strokeStyle="#ffe94d";c.lineWidth=3.4;c.lineCap="round";
    c.beginPath();
    c.moveTo(hx+20,-8);c.lineTo(hx+28,-2);c.lineTo(hx+22,1);
    c.lineTo(hx+32,8);c.stroke();
  }
}
function paintZubat(c,key,f){
  var stage=key==="crobat"?2:key==="golbat"?1:0;
  var body="#6d7fd6", wing="#5b6bc4", inner="#a8b4ec";
  var flapAmp=f.atk!=null?1.6:1.25;
  aWing(c,-2,-10,-1,f.flap*flapAmp,stage===2?48:42,wing,inner);
  aWing(c,-2,10,1,f.flap*flapAmp,stage===2?48:42,wing,inner);
  if(stage===2){ /* segundo par de asas do Crobat */
    aWing(c,-14,-8,-1,-f.flap*flapAmp,34,wing,inner);
    aWing(c,-14,8,1,-f.flap*flapAmp,34,wing,inner);
  }
  aEll(c,0,0,24,18,body,0);
  aEll(c,8,0,14,11,"#8b9ae0",0);
  var hx=22+(f.atk!=null?Math.sin(f.atk*Math.PI)*8:0);
  aCirc(c,hx,0,stage===0?13:15,body);
  aEll(c,hx-7,-12,9,5,body,-0.7);aEll(c,hx-7,12,9,5,body,0.7);
  aEll(c,hx-7,-12,5,3,"#f4b8d9",-0.7);aEll(c,hx-7,12,5,3,"#f4b8d9",0.7);
  if(stage===0){
    /* Zubat não tem olhos: boca grande com presas */
    aEll(c,hx+9,0,8,7,"#7c2d3e",0);
    aEll(c,hx+13,-4,3.4,2.4,"#fff",0);aEll(c,hx+13,4,3.4,2.4,"#fff",0);
  }else{
    aEye(c,hx+8,-6.5,3.4,f.blink);aEye(c,hx+8,6.5,3.4,f.blink);
    var open=f.atk!=null?Math.sin(f.atk*Math.PI)*4:1;
    aEll(c,hx+12,0,6,3+open,"#7c2d3e",0);
    aEll(c,hx+15,-3.6,3,2.2,"#fff",0);aEll(c,hx+15,3.6,3,2.2,"#fff",0);
  }
}
function paintOddish(c,key,f){
  var stage=key==="vileplume"?2:key==="gloom"?1:0;
  var body=stage===1?"#7a7fd6":"#5b6bc4";
  aQuadLegs(c,{walk:f.walk*0.7,phase:f.phase},body,body);
  aEll(c,0,0,26,23,body,0);
  if(stage===2){
    for(var i=0;i<5;i++){
      var a=i/5*6.283+0.4;
      aEll(c,-6+Math.cos(a)*17,Math.sin(a)*17,13,9,"#e5484d",a);
      aBlob(c,-6+Math.cos(a)*19,Math.sin(a)*19,3.4,3.4,"#fff");
    }
    aCirc(c,-6,0,10,"#c93a3e");
  }else{
    var sway=Math.sin(f.phase*8)*0.14;
    aLeaf(c,-8,-4,-2.5+sway,26,"#3e9e4f");
    aLeaf(c,-10,0,3.14+sway,28,"#57b96a");
    aLeaf(c,-8,4,2.5+sway,26,"#3e9e4f");
    aLeaf(c,-4,-8,-1.9+sway,22,"#57b96a");
    aLeaf(c,-4,8,1.9+sway,22,"#57b96a");
  }
  var hx=20+(f.atk!=null?Math.sin(f.atk*Math.PI)*7:0);
  aEye(c,hx,-7,3.6,f.blink);aEye(c,hx,7,3.6,f.blink);
  if(stage===1){ /* baba do Gloom */
    aEll(c,hx+6,0,5,4,"#7c2d3e",0);
    aBlob(c,hx+10,3,3,4.5,"#a8dcf5");
  }else aMouth(c,hx+6,0,f.atk!=null?0.8:0.1,6);
  aCirc(c,hx-2,-14,4.5,"#f4b8d9");aCirc(c,hx-2,14,4.5,"#f4b8d9");
}
function paintGeodude(c,key,f){
  var stage=key==="golem"?2:key==="graveler"?1:0;
  var rock="#a89a8c", dark="#7d6f60";
  if(stage===2)aQuadLegs(c,{walk:f.walk*0.6,phase:f.phase},rock,rock);
  var roll=stage===0?Math.sin(f.phase*9)*0.1:0;
  c.save();c.rotate(roll);
  aEll(c,0,0,stage===2?30:27,stage===2?25:23,rock,0);
  if(stage===1) /* segundo par de braços do Graveler */
    aArms(c,{walk:-f.walk,atk:f.atk,phase:f.phase},-10,0,rock,dark,8);
  aArms(c,f,6,0,rock,dark,stage===0?11:10);
  aBlob(c,-14,-10,8,6,dark);aBlob(c,8,13,7,5,dark);
  aBlob(c,-16,11,6,5,dark);aBlob(c,14,-14,6,5,dark);
  if(stage===2){ /* casco do Golem */
    aEll(c,-8,0,19,16,"#8a7a68",0);
    aBlob(c,-14,-6,6,5,dark);aBlob(c,-4,8,6,5,dark);
  }
  var hx=stage===2?24:12+(f.atk!=null?Math.sin(f.atk*Math.PI)*5:0);
  aEye(c,hx,-7,3.8,f.blink);aEye(c,hx,7,3.8,f.blink);
  /* sobrancelha brava */
  c.lineWidth=3.4;c.strokeStyle="#4a3f33";c.lineCap="round";
  c.beginPath();c.moveTo(hx-4,-13);c.lineTo(hx+5,-9);c.stroke();
  c.beginPath();c.moveTo(hx-4,13);c.lineTo(hx+5,9);c.stroke();
  aMouth(c,hx+7,0,f.atk!=null?0.9:0.2,7);
  c.restore();
}
function paintGastly(c,key,f){
  var stage=key==="gengar"?2:key==="haunter"?1:0;
  var body=stage===2?"#6d5aa8":"#4a3f66";
  var hover=Math.sin(f.phase*6)*3;
  c.save();c.translate(0,hover*0.4);
  if(stage===0){
    /* nuvem de gás girando ao redor da esfera */
    for(var i=0;i<7;i++){
      var a=f.phase*2.4+i/7*6.283;
      aBlob(c,Math.cos(a)*27,Math.sin(a)*22,11,8,"rgba(120,100,170,.55)");
    }
    aCirc(c,0,0,24,body);
    aEye(c,12,-8,4.6,f.blink,true);aEye(c,12,8,4.6,f.blink,true);
    var open=f.atk!=null?Math.sin(f.atk*Math.PI)*5:2;
    aEll(c,16,0,7,4+open,"#2b2140",0);
    aEll(c,20,-4.5,3.4,2.4,"#fff",0);aEll(c,20,4.5,3.4,2.4,"#fff",0);
  }else if(stage===1){
    aEll(c,0,0,25,21,body,0);
    aArms(c,f,4,0,body,body,8);
    aEll(c,-16,-13,10,6,body,-0.7);aEll(c,-16,13,10,6,body,0.7);
    aEye(c,13,-8,4.2,f.blink,true);aEye(c,13,8,4.2,f.blink,true);
    var open2=f.atk!=null?Math.sin(f.atk*Math.PI)*5:2;
    aEll(c,17,0,7,4+open2,"#7c2d3e",0);
    aEll(c,21,-4.5,3.2,2.2,"#fff",0);aEll(c,21,4.5,3.2,2.2,"#fff",0);
  }else{
    aQuadLegs(c,{walk:f.walk*0.75,phase:f.phase},body,body);
    aEll(c,-2,0,28,24,body,0);
    aArms(c,f,14,0,body,body,9);
    var hx=22+(f.atk!=null?Math.sin(f.atk*Math.PI)*7:0);
    aCirc(c,hx,0,17,body);
    aEll(c,hx-9,-14,11,6,body,-0.8);aEll(c,hx-9,14,11,6,body,0.8);
    aEye(c,hx+8,-7.5,4,f.blink);aEye(c,hx+8,7.5,4,f.blink);
    /* sorriso enorme do Gengar */
    var grin=f.atk!=null?1:0.55;
    c.beginPath();
    c.moveTo(hx+3,-12);c.quadraticCurveTo(hx+20,0,hx+3,12);
    c.quadraticCurveTo(hx+10,0,hx+3,-12);
    c.closePath();c.fillStyle="#fff";c.fill();
    c.lineWidth=2.6;c.strokeStyle=ANIM_OUTLINE;c.stroke();
    c.beginPath();c.moveTo(hx+9,-8*grin);c.lineTo(hx+13,0);
    c.lineTo(hx+9,8*grin);
    c.lineWidth=2;c.strokeStyle="rgba(38,28,48,.6)";c.stroke();
  }
  c.restore();
}
function paintMagikarp(c,key,f){
  if(key==="gyarados"){
    /* serpente marinha: segmentos ondulando, crista e barbilhões */
    for(var i=5;i>=1;i--){
      var sx=-44+i*13, sy=Math.sin(f.phase*9-i*1.2)*7;
      aEll(c,sx,sy,14,12-i*0.7,"#4a7fd6",0);
      aBlob(c,sx,sy-8,7,4,"#f4ead2");
    }
    aEll(c,-46,Math.sin(f.phase*9-6*1.2)*7,13,8,"#7fb8e8",0.6);
    var hx=26+(f.atk!=null?Math.sin(f.atk*Math.PI)*8:0);
    var hy=Math.sin(f.phase*9-0.6)*5;
    aEll(c,hx,hy,19,16,"#4a7fd6",0);
    aEll(c,hx-10,hy-13,11,6,"#7fb8e8",-0.7);
    aEll(c,hx-10,hy+13,11,6,"#7fb8e8",0.7);
    aLimb(c,hx+8,hy-8,hx+22,hy-20,4.5,"#f4ead2");
    aLimb(c,hx+8,hy+8,hx+22,hy+20,4.5,"#f4ead2");
    aEye(c,hx+9,hy-7,3.8,f.blink);aEye(c,hx+9,hy+7,3.8,f.blink);
    var open=f.atk!=null?Math.sin(f.atk*Math.PI)*6:2;
    aEll(c,hx+15,hy,8,4+open,"#7c2d3e",0);
    aEll(c,hx+19,hy-5,3.4,2.4,"#fff",0);
    aEll(c,hx+19,hy+5,3.4,2.4,"#fff",0);
    return;
  }
  /* Magikarp pulando/flopando */
  var flop=Math.abs(Math.sin(f.phase*10));
  c.save();c.rotate(Math.sin(f.phase*10)*0.35);
  aEll(c,-34,0,15,10,"#f59b4a",0.5);
  aEll(c,-34,0,15,10,"#f59b4a",-0.5);
  aEll(c,0,-flop*4,30,19,"#e5484d",0);
  aBlob(c,-6,-8,9,6,"#f28b8b");aBlob(c,8,9,8,5,"#f28b8b");
  aEll(c,2,-19-flop*3,13,7,"#f5c518",0);
  aEll(c,4,-19,11,6,"#f5c518",-0.5);aEll(c,4,19,11,6,"#f5c518",0.5);
  var hx=24+(f.atk!=null?Math.sin(f.atk*Math.PI)*6:0);
  aEye(c,hx,-8,4.4,f.blink);aEye(c,hx,8,4.4,f.blink);
  aEll(c,hx+10,0,7,6,"#f4b8a8",0);
  aLimb(c,hx+6,-7,hx+13,-13,3.6,"#f4ead2");
  aLimb(c,hx+6,7,hx+13,13,3.6,"#f4ead2");
  c.restore();
}
var ANIM_PAINTERS={
  bulbasaur:paintBulbasaur,ivysaur:paintBulbasaur,venusaur:paintBulbasaur,
  charmander:paintCharmander,charmeleon:paintCharmander,charizard:paintCharmander,
  squirtle:paintSquirtle,wartortle:paintSquirtle,blastoise:paintSquirtle,
  caterpie:paintCaterpie,metapod:paintCaterpie,butterfree:paintCaterpie,
  pidgey:paintPidgey,pidgeotto:paintPidgey,pidgeot:paintPidgey,
  rattata:paintRattata,raticate:paintRattata,
  pichu:paintPikachu,pikachu:paintPikachu,raichu:paintPikachu,
  zubat:paintZubat,golbat:paintZubat,crobat:paintZubat,
  oddish:paintOddish,gloom:paintOddish,vileplume:paintOddish,
  geodude:paintGeodude,graveler:paintGeodude,golem:paintGeodude,
  gastly:paintGastly,haunter:paintGastly,gengar:paintGastly,
  magikarp:paintMagikarp,gyarados:paintMagikarp
};

/* ---- cache de quadros pré-renderizados ---- */
var ANIM_FRAME_CACHE={}, ANIM_FRAME_N=0;
var ANIM_FRAME_SIZE=144; /* caixa 120 desenhada com folga p/ asas/cauda */
function animFrameParams(kind,idx){
  /* kind: idle|walk|atk|hurt ; idx = quadro dentro do ciclo */
  var f={walk:0,bob:0,flap:0,atk:null,hurt:0,blink:false,phase:0};
  if(kind==="walk"){
    var p=idx/4; /* 4 quadros por passo */
    f.phase=p; f.walk=Math.sin(p*6.283);
    f.bob=-Math.abs(Math.cos(p*6.283))*2.6;
    f.flap=Math.sin(p*6.283*2);
  }else if(kind==="atk"){
    var ap=[0.16,0.42,0.72][idx]||0.42;
    f.phase=ap; f.atk=ap; f.walk=0.35;
    f.flap=Math.sin(ap*6.283);
    f.bob=-Math.sin(ap*Math.PI)*2.4;
  }else if(kind==="hurt"){
    f.phase=0.3; f.hurt=1; f.walk=-0.4; f.flap=-0.6;
  }else{ /* idle: respiração + piscada */
    f.phase=idx*0.5;
    f.bob=-Math.sin(idx*Math.PI)*1.6;
    f.flap=Math.sin(idx*Math.PI)*0.55;
    f.blink=idx===2;
  }
  return f;
}
function animFrame(dex,kind,idx,white){
  var key=dex+"|"+kind+"|"+idx+(white?"|w":"");
  var hit=ANIM_FRAME_CACHE[key];
  if(hit)return hit;
  var name=ANIMATED_SPRITES[dex], painter=ANIM_PAINTERS[name];
  if(!painter)return null;
  var cv=document.createElement("canvas");
  cv.width=ANIM_FRAME_SIZE; cv.height=ANIM_FRAME_SIZE;
  var c=cv.getContext("2d");
  c.translate(ANIM_FRAME_SIZE/2,ANIM_FRAME_SIZE/2);
  var s=ANIM_FRAME_SIZE/124;
  c.scale(s,s);
  var f=animFrameParams(kind,idx);
  c.translate(0,f.bob);
  if(kind==="hurt")c.scale(1.07,0.9); /* amassada do dano */
  if(kind==="idle")c.scale(1,1+ (idx===1?0.025:0));
  painter(c,name,f);
  if(white){
    c.setTransform(1,0,0,1,0,0);
    c.globalCompositeOperation="source-in";
    c.fillStyle="#fff";c.fillRect(0,0,cv.width,cv.height);
  }
  if(ANIM_FRAME_N>300){ANIM_FRAME_CACHE={};ANIM_FRAME_N=0;}
  ANIM_FRAME_CACHE[key]=cv; ANIM_FRAME_N++;
  return cv;
}
/* Desenha o personagem animado centrado em (x,y), largura w,
   olhando para facing (radianos). anim:
   {state:"idle"|"walk", phase:0..1 do ciclo, time, atk:0..1|null,
    hurt:0..1, dead:0..1|null, alpha}
   Devolve false se o dex não está no lote (fallback oficial). */
function drawAnimatedPokemon(c,x,y,w,dex,facing,anim){
  if(!isAnimatedDex(dex))return false;
  anim=anim||{};
  var reduced=(typeof fxReduced==="function")&&fxReduced();
  var kind, idx;
  if(anim.hurt>0.35){kind="hurt";idx=0;}
  else if(anim.atk!=null){
    kind="atk"; idx=anim.atk<0.3?0:anim.atk<0.58?1:2;
  }else if(anim.state==="walk"){
    kind="walk";
    idx=Math.floor(((anim.phase||0)%1+1)%1*4)%4;
  }else{
    kind="idle";
    var t=anim.time||0;
    idx=(t%3.6)<0.14?2:(Math.floor(t*1.6)%2);
  }
  var frame=animFrame(dex,kind,idx,false);
  if(!frame)return false;
  var dw=w*1.04;
  c.save();
  c.translate(x,y);
  /* sombra no chão (não gira com o corpo) */
  c.fillStyle="rgba(0,0,0,.22)";
  c.beginPath();c.ellipse(0,w*0.4,w*0.36,w*0.1,0,0,6.29);c.fill();
  var dead=anim.dead!=null?Math.max(0,Math.min(1,anim.dead)):null;
  if(dead!=null){
    c.globalAlpha*=1-dead*0.92;
    c.translate(0,dead*w*0.16);
  }
  c.rotate(facing||0);
  if(dead!=null){
    /* cai de lado e afunda */
    c.rotate(dead*1.35);
    c.scale(1,1-dead*0.38);
  }
  if(anim.hurt>0)c.translate(-anim.hurt*w*0.07,0); /* recuo */
  if(reduced)c.scale(1,1);
  c.drawImage(frame,-dw/2,-dw/2,dw,dw);
  if(anim.hurt>0.05){
    var white=animFrame(dex,kind,idx,true);
    if(white){
      c.globalAlpha*=Math.min(0.8,anim.hurt*0.85);
      c.drawImage(white,-dw/2,-dw/2,dw,dw);
    }
  }
  c.restore();
  return true;
}

/* ---- fantasmas de morte (só visual, por tabuleiro) ----
   O motor remove o monstro morto na hora; aqui o render guarda os
   últimos monstros vistos e, quando um some já machucado e longe
   do cristal/portão, desenha ele caindo por ~0,5s. Sumiu muita
   gente de uma vez (snapshot novo, absorção do chefe) = sem
   fantasma, para não inventar morte onde não houve. */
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
  /* relógio voltou (batalha nova): limpa fantasmas antigos */
  if(ghosts.length&&time<ghosts[0].start-0.5)ghosts.length=0;
  if(vanished.length>0&&vanished.length<=3){
    vanished.forEach(function(info){
      if(info.frames<3)return; /* objeto de snapshot passageiro */
      if(!isAnimatedDex(info.dex))return;
      var pathLen=geo&&geo.pathLen?geo.pathLen:0;
      if(pathLen&&info.dist>pathLen-36)return; /* vazou no cristal */
      if(info.hpFrac>0.62&&!(info.flash>0))return; /* sumiu saudável */
      if(ghosts.length>=18)ghosts.shift();
      ghosts.push({x:info.x,y:info.y,dex:info.dex,size:info.size,
        facing:animEnemyFacing(geo,info),start:time});
    });
  }
  /* poda fantasmas vencidos */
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
    drawAnimatedPokemon(c,g.x,g.y-4,g.size*2.5,g.dex,g.facing,
      {state:"idle",time:time,dead:p});
  });
}
