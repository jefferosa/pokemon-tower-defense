/* Configurações do aparelho (menu ☰ no topo do hub): som, música, vibração e
   efeitos visuais. Ficam salvas neste aparelho (localStorage), não na
   conta. Não há nenhuma opção de ADM aqui — ADM é só da conta separada
   do dono, sem botão (ver js/admin.js). */
var Settings = {
  key: "pokemon-tower-defense-settings-v1",
  values: {sound: true, music: true, musicVolume: 0.5, vibration: true, effects: true, quality: "auto"},

  load: function(){
    try{
      var saved = JSON.parse(localStorage.getItem(this.key) || "{}");
      if(typeof saved.sound === "boolean") this.values.sound = saved.sound;
      if(typeof saved.music === "boolean") this.values.music = saved.music;
      if(typeof saved.musicVolume === "number" && !isNaN(saved.musicVolume))
        this.values.musicVolume = Math.min(1, Math.max(0, saved.musicVolume));
      if(typeof saved.vibration === "boolean") this.values.vibration = saved.vibration;
      if(typeof saved.effects === "boolean") this.values.effects = saved.effects;
      if(["auto","light","min"].indexOf(saved.quality)>=0)
        this.values.quality = saved.quality;
    }catch(e){}
    this.apply();
  },
  save: function(){
    try{ localStorage.setItem(this.key, JSON.stringify(this.values)); }catch(e){}
  },
  set: function(name, value){
    this.values[name] = name==="quality" ? value :
      name==="musicVolume" ? Math.min(1, Math.max(0, +value || 0)) : !!value;
    this.save();
    this.apply();
  },
  apply: function(){
    soundOn = this.values.sound;
    window.FX_REDUCED_CACHE = !this.values.effects;
    if(typeof FX_QUALITY_FLOOR !== "undefined"){
      FX_QUALITY_FLOOR = this.values.quality==="min" ? 2 :
        this.values.quality==="light" ? 1 :
        (typeof FX_AUTO_FLOOR !== "undefined" ? FX_AUTO_FLOOR : 0);
      if(typeof fxQualityLevel === "function" &&
         fxQualityLevel() < FX_QUALITY_FLOOR)
        fxSetQualityLevel(FX_QUALITY_FLOOR);
      if(this.values.quality==="auto" &&
         typeof fxSetQualityLevel === "function")
        fxSetQualityLevel(FX_QUALITY_FLOOR);
    }
    var qualityBtn = $("settingQuality");
    if(qualityBtn) qualityBtn.textContent =
      this.values.quality==="min" ? "Mínima" :
      this.values.quality==="light" ? "Leve" : "Automática";
    document.body.classList.toggle("reduced-effects", !this.values.effects);
    var soundBtn = $("soundBtn");
    if(soundBtn) soundBtn.textContent = soundOn ? "🔊" : "🔇";
    var map = {settingSound: "sound", settingMusic: "music",
               settingVibration: "vibration", settingEffects: "effects"};
    Object.keys(map).forEach(function(id){
      var el = $(id);
      if(el){
        el.classList.toggle("on", !!Settings.values[map[id]]);
        el.setAttribute("aria-checked", Settings.values[map[id]] ? "true" : "false");
      }
    });
    var vol = $("settingMusicVolume");
    if(vol && document.activeElement !== vol)
      vol.value = Math.round(this.values.musicVolume * 100);
    var volLabel = $("settingMusicVolumeLabel");
    if(volLabel)
      volLabel.textContent = Math.round(this.values.musicVolume * 100) + "%";
    if(typeof Music !== "undefined") Music.applySettings();
  },
  vibrate: function(pattern){
    if(!this.values.vibration) return;
    try{ if(navigator.vibrate) navigator.vibrate(pattern); }catch(e){}
  },
  bindUi: function(){
    var self = this;
    [["settingSound", "sound"], ["settingMusic", "music"],
     ["settingVibration", "vibration"],
     ["settingEffects", "effects"]].forEach(function(pair){
      var el = $(pair[0]);
      if(!el) return;
      el.addEventListener("click", function(){
        self.set(pair[1], !self.values[pair[1]]);
        if(pair[1] === "sound" && self.values.sound) sfx("coin");
        if(pair[1] === "vibration" && self.values.vibration) self.vibrate(40);
      });
    });
    var vol = $("settingMusicVolume");
    if(vol) vol.addEventListener("input", function(){
      self.set("musicVolume", (+vol.value || 0) / 100);
    });
    var qualityBtn = $("settingQuality");
    if(qualityBtn) qualityBtn.addEventListener("click", function(){
      var next = self.values.quality==="auto" ? "light" :
        self.values.quality==="light" ? "min" : "auto";
      self.set("quality", next);
    });
  }
};
Settings.load();
