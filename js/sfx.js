/* Efeitos sonoros gerados no próprio jogo (WebAudio, sem arquivo
   de áudio nem download): ataques com assinatura por tipo/efeito
   (projétil, fogo, gelo, elétrico, físico, suporte, lendário),
   impacto/morte/crítico, invocar/fundir/subir mana/arrastar/erro,
   chefe entrando, coração perdido, onda, vitória/derrota,
   baú/recompensa e clique de menu — no espírito dos tower
   defense de celular: sons curtos, brilhantes e legíveis no meio
   da batalha, sem copiar gravação de nenhum outro jogo.
   Mixagem: compressor no master, teto de vozes simultâneas e
   respiro (throttle) por categoria para o campo cheio não virar
   ruído nem custar FPS. Controlado pela configuração de Som
   existente; o liga/desliga da música não silencia os efeitos
   (e o mudo geral de som silencia os dois). Em segundo plano
   nada dispara. */
var Sfx = {
  master: null,
  noiseBuffer: null,
  active: 0,            /* vozes tocando agora */
  activeByCat: {},
  lastAt: {},           /* último disparo por chave (throttle) */
  MAX_VOICES: 20,
  CAT_CAP: {attack: 7, hit: 5, death: 4},

  enabled: function(){
    if(typeof soundOn !== "undefined" && !soundOn) return false;
    if(window.Settings && Settings.values.sound === false) return false;
    if(typeof document !== "undefined" && document.hidden) return false;
    return true;
  },
  ctx: function(){
    if(typeof audioCtx === "undefined" || !audioCtx){
      var AC = window.AudioContext || window.webkitAudioContext;
      if(!AC) return null;
      audioCtx = new AC();
    }
    return audioCtx;
  },
  ensureGraph: function(){
    var ctx = this.ctx();
    if(!ctx) return null;
    if(!this.master){
      /* Compressor segura os picos quando muita coisa acerta junto. */
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18; comp.knee.value = 24;
      comp.ratio.value = 8; comp.attack.value = 0.003;
      comp.release.value = 0.18;
      comp.connect(ctx.destination);
      this.master = ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(comp);
    }
    if(!this.noiseBuffer){
      var len = Math.floor(ctx.sampleRate * 0.4);
      this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = this.noiseBuffer.getChannelData(0);
      for(var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    return ctx;
  },

  /* Portão de mixagem: respiro por chave + teto de vozes.
     priority 2 (chefe/vitória/coração) fura o teto comum. */
  gate: function(key, cat, minGapMs, priority){
    var now = (typeof performance !== "undefined" && performance.now)
      ? performance.now() : Date.now();
    if(minGapMs && now - (this.lastAt[key] || -1e9) < minGapMs)
      return false;
    var cap = this.CAT_CAP[cat];
    if(cap && (this.activeByCat[cat] || 0) >= cap && !priority)
      return false;
    if(this.active >= this.MAX_VOICES && (priority || 0) < 2)
      return false;
    this.lastAt[key] = now;
    return true;
  },
  track: function(src, cat){
    var self = this;
    this.active++;
    if(cat) this.activeByCat[cat] = (this.activeByCat[cat] || 0) + 1;
    src.onended = function(){
      self.active = Math.max(0, self.active - 1);
      if(cat) self.activeByCat[cat] =
        Math.max(0, (self.activeByCat[cat] || 1) - 1);
    };
  },

  /* Tom com deslize de altura (o "pew"/"pop" dos ataques). */
  tone: function(f0, f1, dur, type, vol, delay, cat){
    var ctx = this.ensureGraph();
    if(!ctx) return;
    var t = ctx.currentTime + (delay || 0);
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(Math.max(30, f0), t);
    if(f1 && f1 !== f0)
      o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(this.master);
    this.track(o, cat);
    o.start(t); o.stop(t + dur + 0.03);
  },
  /* Ruído filtrado: fogo, gelo quebrando, pancada, vento. */
  noise: function(dur, vol, filterType, f0, f1, delay, cat){
    var ctx = this.ensureGraph();
    if(!ctx) return;
    var t = ctx.currentTime + (delay || 0);
    var src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    var f = ctx.createBiquadFilter();
    f.type = filterType || "bandpass";
    f.frequency.setValueAtTime(f0 || 1200, t);
    if(f1 && f1 !== f0)
      f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    this.track(src, cat);
    src.start(t); src.stop(t + dur + 0.03);
  },
  thump: function(vol, delay, cat){
    this.tone(150, 46, 0.16, "sine", vol, delay, cat);
  },
  arp: function(notes, step, type, vol, cat){
    for(var i = 0; i < notes.length; i++)
      this.tone(notes[i], notes[i], step * 2.2, type, vol, i * step, cat);
  },

  /* ===== Ataque por tipo/efeito =====
     style vem de attackStyleFor (js/attack-fx.js); legendary e
     support ganham brilho próprio por cima da assinatura. */
  attack: function(style, opts){
    opts = opts || {};
    if(!this.enabled()) return false;
    var group =
      (style === "fire" || style === "moltres" ||
       style === "charizardL" || style === "dragon") ? "fire" :
      (style === "ice" || style === "articuno") ? "ice" :
      (style === "electric" || style === "zapdos" ||
       style === "steel") ? "electric" :
      (style === "melee" || style === "fighting" ||
       style === "rock" || style === "ground") ? "physical" :
      (style === "celebi" || style === "fairy" || opts.support)
        ? "support" :
      (style === "psychic" || style === "mewtwo" || style === "mew" ||
       style === "ghost" || style === "poison") ? "magic" :
      "projectile";
    if(!this.gate("attack:" + group, "attack", 55, 0)) return false;
    var p = 0.94 + Math.random() * 0.12; /* variação p/ não cansar */
    var v = opts.legendary ? 1.25 : 1;
    if(group === "fire"){
      this.noise(0.22, 0.055 * v, "bandpass", 900 * p, 2400, 0, "attack");
      this.tone(320 * p, 90, 0.18, "sawtooth", 0.028 * v, 0, "attack");
    }else if(group === "ice"){
      this.tone(1900 * p, 2600, 0.12, "sine", 0.045 * v, 0, "attack");
      this.noise(0.1, 0.03 * v, "highpass", 5200, 7600, 0.02, "attack");
      this.tone(1450 * p, 2100, 0.1, "triangle", 0.03 * v, 0.05, "attack");
    }else if(group === "electric"){
      this.tone(1500 * p, 420, 0.09, "square", 0.032 * v, 0, "attack");
      this.noise(0.07, 0.045 * v, "highpass", 3800, 6200, 0, "attack");
      this.tone(2300 * p, 700, 0.06, "sawtooth", 0.02 * v, 0.03, "attack");
    }else if(group === "physical"){
      this.noise(0.09, 0.06 * v, "bandpass", 700 * p, 260, 0, "attack");
      this.thump(0.07 * v, 0, "attack");
    }else if(group === "support"){
      this.tone(880 * p, 1320, 0.16, "sine", 0.04 * v, 0, "attack");
      this.tone(1318 * p, 1760, 0.18, "triangle", 0.03 * v, 0.06, "attack");
    }else if(group === "magic"){
      this.tone(620 * p, 1240, 0.16, "sine", 0.042 * v, 0, "attack");
      this.tone(930 * p, 1860, 0.14, "triangle", 0.024 * v, 0.04, "attack");
    }else{ /* projétil comum: "pew" curto e brilhante */
      this.tone(980 * p, 520, 0.1, "triangle", 0.05 * v, 0, "attack");
      this.noise(0.06, 0.018 * v, "bandpass", 2400 * p, 1200, 0, "attack");
    }
    if(opts.legendary)
      this.tone(2093, 2637, 0.2, "sine", 0.026, 0.03, "attack");
    return true;
  },

  play: function(name, opts){
    opts = opts || {};
    if(!this.enabled()) return false;
    var stage = Math.max(0, Math.min(6, opts.stage || 0));
    switch(name){
      case "click":
        if(!this.gate("click", "ui", 70, 0)) return false;
        this.tone(1150, 880, 0.055, "triangle", 0.045, 0, "ui");
        this.noise(0.03, 0.014, "highpass", 5000, 7000, 0, "ui");
        return true;
      case "error": /* sem mana / ação inválida: zumbido curto */
        if(!this.gate("error", "ui", 160, 1)) return false;
        this.tone(220, 185, 0.14, "square", 0.05, 0, "ui");
        this.tone(185, 155, 0.16, "square", 0.045, 0.1, "ui");
        return true;
      case "drag": /* pegou a carta */
        if(!this.gate("drag", "ui", 120, 0)) return false;
        this.noise(0.12, 0.03, "bandpass", 900, 2100, 0, "ui");
        this.tone(540, 760, 0.1, "sine", 0.03, 0, "ui");
        return true;
      case "drop": /* soltou sem fundir: pouso macio */
        if(!this.gate("drop", "ui", 120, 0)) return false;
        this.tone(620, 420, 0.09, "sine", 0.04, 0, "ui");
        this.thump(0.035, 0, "ui");
        return true;
      case "summon": /* invocação: pop + brilho subindo */
        if(!this.gate("summon", "ui", 90, 1)) return false;
        this.tone(520, 1040, 0.14, "sine", 0.07, 0, "ui");
        this.tone(1046, 1568, 0.16, "triangle", 0.055, 0.06, "ui");
        this.noise(0.12, 0.02, "highpass", 4200, 6800, 0.02, "ui");
        return true;
      case "merge": /* fusão: arpejo que sobe com o nível */
        if(!this.gate("merge", "ui", 90, 1)) return false;
        var base = 523 * Math.pow(2, stage / 12);
        this.arp([base, base * 1.26, base * 1.5, base * 2],
          0.07, "triangle", 0.075, "ui");
        this.noise(0.22, 0.028, "bandpass", 1600, 3600, 0, "ui");
        if(stage >= 4)
          this.tone(base * 3, base * 4, 0.3, "sine", 0.04, 0.2, "ui");
        return true;
      case "manaUp": /* subir nível de mana da carta */
        if(!this.gate("manaUp", "ui", 90, 1)) return false;
        this.arp([659, 880, 1175, 1568], 0.06, "triangle", 0.07, "ui");
        this.tone(2093, 2637, 0.24, "sine", 0.035, 0.2, "ui");
        return true;
      case "hit": /* impacto comum, bem baixinho */
        if(!this.gate("hit", "hit", 70, 0)) return false;
        var hp = 0.92 + Math.random() * 0.16;
        this.noise(0.055, 0.032, "bandpass", 1500 * hp, 700, 0, "hit");
        this.tone(340 * hp, 190, 0.06, "triangle", 0.026, 0, "hit");
        return true;
      case "crit": /* crítico: estalo + sino */
        if(!this.gate("crit", "hit", 110, 1)) return false;
        this.noise(0.09, 0.07, "highpass", 3200, 5800, 0, "hit");
        this.tone(1568, 2093, 0.16, "triangle", 0.06, 0, "hit");
        this.tone(2349, 3136, 0.2, "sine", 0.04, 0.05, "hit");
        return true;
      case "death": /* monstro caiu: pop descendente */
        if(!this.gate("death", "death", 80, 0)) return false;
        var dp = 0.9 + Math.random() * 0.2;
        this.tone(620 * dp, 180, 0.14, "triangle", 0.05, 0, "death");
        this.noise(0.1, 0.03, "bandpass", 1100 * dp, 420, 0, "death");
        return true;
      case "bossDeath":
        if(!this.gate("bossDeath", "death", 300, 2)) return false;
        this.thump(0.16, 0, "death");
        this.noise(0.45, 0.09, "lowpass", 900, 220, 0, "death");
        this.arp([523, 659, 784, 1046, 1319], 0.09, "triangle", 0.07, "death");
        return true;
      case "boss": /* chefe entrando: fanfarra grave de alerta */
        if(!this.gate("boss", "event", 600, 2)) return false;
        this.tone(196, 196, 0.32, "sawtooth", 0.075, 0, "event");
        this.tone(196, 196, 0.32, "sawtooth", 0.075, 0.36, "event");
        this.tone(262, 294, 0.5, "sawtooth", 0.08, 0.72, "event");
        this.thump(0.14, 0, "event");
        this.thump(0.14, 0.36, "event");
        return true;
      case "miniboss":
        if(!this.gate("miniboss", "event", 600, 1)) return false;
        this.tone(330, 330, 0.18, "square", 0.05, 0, "event");
        this.tone(415, 494, 0.3, "square", 0.05, 0.2, "event");
        this.thump(0.09, 0, "event");
        return true;
      case "wave": /* onda nova: duas buzinas curtas */
        if(!this.gate("wave", "event", 400, 1)) return false;
        this.tone(392, 392, 0.14, "square", 0.045, 0, "event");
        this.tone(523, 523, 0.2, "square", 0.05, 0.17, "event");
        return true;
      case "leak": /* coração perdido */
        if(!this.gate("leak", "event", 250, 2)) return false;
        this.tone(330, 147, 0.38, "sawtooth", 0.09, 0, "event");
        this.thump(0.15, 0, "event");
        this.noise(0.25, 0.05, "lowpass", 1400, 400, 0, "event");
        return true;
      case "ability": /* habilidade de herói/lendária */
        if(!this.gate("ability", "event", 150, 1)) return false;
        this.tone(440, 1320, 0.28, "sawtooth", 0.05, 0, "event");
        this.noise(0.3, 0.045, "bandpass", 800, 3200, 0, "event");
        this.tone(1760, 2349, 0.3, "triangle", 0.045, 0.14, "event");
        return true;
      case "coin": /* recompensa pequena / moedas */
        if(!this.gate("coin", "ui", 90, 0)) return false;
        this.tone(1568, 1568, 0.07, "sine", 0.045, 0, "ui");
        this.tone(2093, 2093, 0.14, "sine", 0.04, 0.055, "ui");
        return true;
      case "chest": /* baú abrindo: trinco + cascata de brilho */
        if(!this.gate("chest", "event", 250, 1)) return false;
        this.noise(0.08, 0.05, "bandpass", 600, 300, 0, "event");
        this.arp([659, 784, 988, 1319, 1568, 2093],
          0.08, "triangle", 0.065, "event");
        this.noise(0.5, 0.022, "highpass", 5200, 8200, 0.1, "event");
        return true;
      case "win": /* fanfarra de vitória */
        if(!this.gate("win", "event", 500, 2)) return false;
        this.arp([523, 659, 784, 1046], 0.13, "triangle", 0.09, "event");
        this.tone(1046, 1046, 0.55, "triangle", 0.08, 0.52, "event");
        this.tone(1319, 1319, 0.55, "sine", 0.05, 0.52, "event");
        this.noise(0.6, 0.02, "highpass", 6000, 9000, 0.4, "event");
        return true;
      case "lose":
        if(!this.gate("lose", "event", 500, 2)) return false;
        this.arp([392, 330, 262, 196], 0.17, "triangle", 0.085, "event");
        this.tone(131, 98, 0.7, "sine", 0.07, 0.62, "event");
        return true;
      default:
        return false;
    }
  },

  init: function(){
    if(typeof document === "undefined") return;
    /* Clique de menu/botões: um clique macio em qualquer botão,
       sem dobrar com os beep() antigos (mesmo respiro). */
    document.addEventListener("click", function(ev){
      var el = ev.target;
      while(el && el.tagName !== "BUTTON") el = el.parentElement;
      if(!el || el.disabled) return;
      if(el.id === "soundBtn" || el.id === "settingSound") return;
      Sfx.play("click");
    }, true);
  }
};

/* Compatibilidade: beep() antigo vira clique (com respiro, para
   não dobrar com o clique global) e sfx(name) segue a API usada
   no jogo inteiro, agora com opts opcionais. */
function beep(freq, dur, type, vol, delay){
  if(!Sfx.enabled()) return;
  if(!Sfx.gate("click", "ui", 70, 0)) return;
  Sfx.tone(freq || 880, freq || 880, dur || 0.1, type || "sine",
    Math.min(0.09, vol || 0.05), delay || 0, "ui");
}
function sfx(name, opts){
  if(name === "leak" && typeof vibrate === "function") vibrate(60);
  else if(name === "win" && typeof vibrate === "function")
    vibrate([40, 60, 40]);
  else if(name === "lose" && typeof vibrate === "function") vibrate(140);
  else if(name === "boss" && typeof vibrate === "function")
    vibrate([50, 70, 50]);
  return Sfx.play(name, opts);
}
function sfxAttack(style, opts){ return Sfx.attack(style, opts); }
if(typeof document !== "undefined" && typeof window !== "undefined")
  Sfx.init();
