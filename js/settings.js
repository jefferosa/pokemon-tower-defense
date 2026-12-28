/* Configurações do aparelho (menu ☰ no topo do hub): som, vibração e
   efeitos visuais. Ficam salvas neste aparelho (localStorage), não na
   conta. Não há nenhuma opção de ADM aqui — ADM é só da conta separada
   do dono, sem botão (ver js/admin.js). */
var Settings = {
  key: "pokemon-tower-defense-settings-v1",
  values: {sound: true, vibration: true, effects: true},

  load: function(){
    try{
      var saved = JSON.parse(localStorage.getItem(this.key) || "{}");
      if(typeof saved.sound === "boolean") this.values.sound = saved.sound;
      if(typeof saved.vibration === "boolean") this.values.vibration = saved.vibration;
      if(typeof saved.effects === "boolean") this.values.effects = saved.effects;
    }catch(e){}
    this.apply();
  },
  save: function(){
    try{ localStorage.setItem(this.key, JSON.stringify(this.values)); }catch(e){}
  },
  set: function(name, value){
    this.values[name] = !!value;
    this.save();
    this.apply();
  },
  apply: function(){
    soundOn = this.values.sound;
    window.FX_REDUCED_CACHE = !this.values.effects;
    document.body.classList.toggle("reduced-effects", !this.values.effects);
    var soundBtn = $("soundBtn");
    if(soundBtn) soundBtn.textContent = soundOn ? "🔊" : "🔇";
    var map = {settingSound: "sound", settingVibration: "vibration",
               settingEffects: "effects"};
    Object.keys(map).forEach(function(id){
      var el = $(id);
      if(el){
        el.classList.toggle("on", !!Settings.values[map[id]]);
        el.setAttribute("aria-checked", Settings.values[map[id]] ? "true" : "false");
      }
    });
  },
  vibrate: function(pattern){
    if(!this.values.vibration) return;
    try{ if(navigator.vibrate) navigator.vibrate(pattern); }catch(e){}
  },
  bindUi: function(){
    var self = this;
    [["settingSound", "sound"], ["settingVibration", "vibration"],
     ["settingEffects", "effects"]].forEach(function(pair){
      var el = $(pair[0]);
      if(!el) return;
      el.addEventListener("click", function(){
        self.set(pair[1], !self.values[pair[1]]);
        if(pair[1] === "sound" && self.values.sound) sfx("coin");
        if(pair[1] === "vibration" && self.values.vibration) self.vibrate(40);
      });
    });
  }
};
Settings.load();
