/* Música de fundo gerada no próprio jogo (WebAudio, sem arquivo de
   áudio): um loop instrumental animado de aventura para o menu
   (tela inicial, coleção, heróis, baús, loja e afins) e um loop
   mais tenso/rápido para a batalha (campanha, PvP e cooperativo).
   Melodias originais em clima de tema de aventura/batalha de RPG,
   só playback, sem voz. Troca automática com fade ao entrar/sair
   da batalha, começa só após a primeira interação do jogador e
   pausa com a aba/app em segundo plano. Agendamento leve: um
   timer de 90ms agenda as notas com ~0,22s de antecedência. */
var Music = {
  mode: "menu",          /* "menu" | "battle" */
  unlocked: false,       /* já houve interação do jogador */
  playing: false,
  step: 0,
  nextStepTime: 0,
  timer: null,
  master: null,          /* ganho do volume (configurações) */
  trackGain: null,       /* ganho da faixa atual (fade de troca) */
  noiseBuffer: null,

  tracks: {
    menu: {
      bpm: 112,
      /* Acordes por compasso (raiz MIDI + tipo): C G Am F C G F G */
      chords: [[48,"maj"],[43,"maj"],[45,"min"],[41,"maj"],
               [48,"maj"],[43,"maj"],[41,"maj"],[43,"maj"]],
      leadType: "triangle", leadVol: 0.055, bassVol: 0.05,
      arpVol: 0.02, drumVol: 0.5,
      lead: [
        76,79,84,79,81,79,76,74, 74,79,83,79,81,83,86,83,
        84,83,81,76,81,84,83,81, 81,77,81,84,86,84,81,77,
        76,79,84,79,81,79,76,79, 74,79,83,86,84,83,81,83,
        81,84,89,88,86,84,81,77, 79,83,86,83,81,79,76,74]
    },
    battle: {
      bpm: 152,
      /* Acordes por compasso: Am Am F G Am Am E Am */
      chords: [[45,"min"],[45,"min"],[41,"maj"],[43,"maj"],
               [45,"min"],[45,"min"],[40,"maj"],[45,"min"]],
      leadType: "sawtooth", leadVol: 0.032, bassVol: 0.065,
      arpVol: 0.014, drumVol: 1,
      lead: [
        69,69,72,69,76,74,72,71, 69,69,72,76,79,76,74,71,
        77,76,74,72,74,77,81,79, 79,77,76,74,76,79,83,81,
        69,69,72,69,76,74,72,71, 81,79,76,74,72,74,76,71,
        76,80,83,80,81,83,86,83, 84,83,81,79,76,74,71,69]
    }
  },

  enabled: function(){
    /* Respeita o mudo geral de som e o liga/desliga da música. */
    if(typeof soundOn !== "undefined" && !soundOn) return false;
    if(window.Settings && Settings.values.music === false) return false;
    return true;
  },
  volume: function(){
    var v = window.Settings ? Settings.values.musicVolume : 0.5;
    if(typeof v !== "number" || isNaN(v)) v = 0.5;
    return Math.min(1, Math.max(0, v));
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
      this.master = ctx.createGain();
      this.master.connect(ctx.destination);
    }
    this.master.gain.value = this.volume() * 0.9;
    if(!this.noiseBuffer){
      var len = Math.floor(ctx.sampleRate * 0.3);
      this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = this.noiseBuffer.getChannelData(0);
      for(var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    return ctx;
  },

  /* Primeira interação do jogador libera o áudio (regra dos
     navegadores); antes disso nada toca. */
  unlock: function(){
    if(this.unlocked) return;
    this.unlocked = true;
    var ctx = this.ensureGraph();
    if(ctx && ctx.state === "suspended") ctx.resume();
    this.start();
  },
  setMode: function(mode){
    mode = mode === "battle" ? "battle" : "menu";
    if(mode === this.mode && this.playing) return;
    this.mode = mode;
    if(this.playing) this.start(); /* reinicia já na faixa nova, com fade */
    else this.start();
  },
  applySettings: function(){
    if(this.master) this.master.gain.value = this.volume() * 0.9;
    if(!this.enabled()) this.stop();
    else if(!this.playing) this.start();
  },

  start: function(){
    if(!this.unlocked || !this.enabled()) return;
    if(typeof document !== "undefined" && document.hidden) return;
    var ctx = this.ensureGraph();
    if(!ctx) return;
    if(ctx.state === "suspended") ctx.resume();
    /* Fade de saída da faixa anterior (notas já agendadas somem
       junto, sem sobrepor as duas músicas). */
    if(this.trackGain){
      var old = this.trackGain, now = ctx.currentTime;
      try{
        old.gain.cancelScheduledValues(now);
        old.gain.setValueAtTime(old.gain.value, now);
        old.gain.linearRampToValueAtTime(0, now + 0.6);
        setTimeout(function(){ try{ old.disconnect(); }catch(e){} }, 800);
      }catch(e){}
    }
    this.trackGain = ctx.createGain();
    this.trackGain.gain.setValueAtTime(0, ctx.currentTime);
    this.trackGain.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.6);
    this.trackGain.connect(this.master);
    this.step = 0;
    this.nextStepTime = ctx.currentTime + 0.06;
    this.playing = true;
    if(!this.timer){
      var self = this;
      this.timer = setInterval(function(){ self.schedule(); }, 90);
    }
    this.schedule();
  },
  stop: function(){
    this.playing = false;
    if(this.timer){ clearInterval(this.timer); this.timer = null; }
    if(this.trackGain && typeof audioCtx !== "undefined" && audioCtx){
      var old = this.trackGain, now = audioCtx.currentTime;
      this.trackGain = null;
      try{
        old.gain.cancelScheduledValues(now);
        old.gain.setValueAtTime(old.gain.value, now);
        old.gain.linearRampToValueAtTime(0, now + 0.25);
        setTimeout(function(){ try{ old.disconnect(); }catch(e){} }, 400);
      }catch(e){}
    } else this.trackGain = null;
  },

  freq: function(midi){ return 440 * Math.pow(2, (midi - 69) / 12); },
  note: function(midi, at, dur, type, vol){
    var ctx = audioCtx;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(this.freq(midi), at);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vol, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, at + dur);
    o.connect(g); g.connect(this.trackGain);
    o.start(at); o.stop(at + dur + 0.03);
  },
  kick: function(at, vol){
    var ctx = audioCtx;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(150, at);
    o.frequency.exponentialRampToValueAtTime(48, at + 0.11);
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.0008, at + 0.13);
    o.connect(g); g.connect(this.trackGain);
    o.start(at); o.stop(at + 0.16);
  },
  noise: function(at, dur, vol, filterType, filterFreq){
    var ctx = audioCtx;
    var src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    var f = ctx.createBiquadFilter();
    f.type = filterType; f.frequency.value = filterFreq;
    var g = ctx.createGain();
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.0008, at + dur);
    src.connect(f); f.connect(g); g.connect(this.trackGain);
    src.start(at); src.stop(at + dur + 0.02);
  },

  scheduleStep: function(step, at){
    var track = this.tracks[this.mode];
    var stepDur = 60 / track.bpm / 2; /* colcheias */
    var bar = Math.floor(step / 8) % 8, beat = step % 8;
    var chord = track.chords[bar], root = chord[0];
    var third = chord[1] === "min" ? 3 : 4;
    /* Melodia principal (+ oitava suave no menu, brilho na batalha) */
    var lead = track.lead[step % track.lead.length];
    if(lead){
      this.note(lead, at, stepDur * 1.7, track.leadType, track.leadVol);
      if(this.mode === "menu")
        this.note(lead + 12, at, stepDur * 1.2, "sine", track.leadVol * 0.35);
    }
    /* Baixo: raiz/oitava/quinta andando */
    var bassNotes = [0, 0, 12, 0, 7, 0, 12, 7];
    this.note(root + bassNotes[beat], at, stepDur * 1.5,
      "triangle", track.bassVol);
    /* Arpejo do acorde */
    var arpNotes = [12, 12 + third, 19, 12 + third];
    if(beat % 2 === 0)
      this.note(root + arpNotes[(beat / 2) % 4], at, stepDur * 1.4,
        "sine", track.arpVol);
    /* Bateria sintetizada */
    var dv = track.drumVol;
    if(this.mode === "battle"){
      if(beat === 0 || beat === 3 || beat === 4 || beat === 6)
        this.kick(at, 0.16 * dv);
      if(beat === 2 || beat === 6)
        this.noise(at, 0.09, 0.05 * dv, "bandpass", 1800);
      this.noise(at, beat % 2 ? 0.05 : 0.03,
        (beat % 2 ? 0.028 : 0.014) * dv, "highpass", 7000);
    }else{
      if(beat === 0 || beat === 4) this.kick(at, 0.1 * dv);
      if(beat === 2 || beat === 6)
        this.noise(at, 0.07, 0.035 * dv, "bandpass", 1800);
      if(beat % 2 === 1)
        this.noise(at, 0.04, 0.016 * dv, "highpass", 7000);
    }
  },
  schedule: function(){
    if(!this.playing || !this.trackGain) return;
    var ctx = audioCtx;
    if(!ctx) return;
    /* Se o timer atrasou muito (aba ocupada), realinha sem rajada. */
    if(this.nextStepTime < ctx.currentTime - 0.3)
      this.nextStepTime = ctx.currentTime + 0.05;
    var track = this.tracks[this.mode];
    var stepDur = 60 / track.bpm / 2;
    while(this.nextStepTime < ctx.currentTime + 0.22){
      this.scheduleStep(this.step, this.nextStepTime);
      this.step = (this.step + 1) % 64;
      this.nextStepTime += stepDur;
    }
  },

  init: function(){
    var self = this;
    ["pointerdown", "touchstart", "keydown"].forEach(function(type){
      document.addEventListener(type, function(){ self.unlock(); },
        {capture: true, passive: true});
    });
    document.addEventListener("visibilitychange", function(){
      if(document.hidden){
        self.stop();
        if(typeof audioCtx !== "undefined" && audioCtx &&
           audioCtx.state === "running") audioCtx.suspend();
      }else if(self.unlocked){
        if(typeof audioCtx !== "undefined" && audioCtx &&
           audioCtx.state === "suspended") audioCtx.resume();
        self.start();
      }
    });
    window.addEventListener("pagehide", function(){ self.stop(); });
    window.addEventListener("pageshow", function(){
      if(self.unlocked) self.start();
    });
  }
};
if(typeof document !== "undefined" && typeof window !== "undefined")
  Music.init();
