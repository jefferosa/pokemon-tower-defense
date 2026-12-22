/* Conta do jogador (Supabase Auth) + progresso salvo na conta.
   - Criar conta / entrar com e-mail e senha, ou com Google (OAuth).
   - O progresso fica na tabela public.game_saves (uma linha por usuário,
     RLS: cada um só lê/escreve a própria linha — ver supabase/setup.sql).
   - Sem conta, o jogo continua funcionando com o autosave local.
   Regra ao entrar (local x conta): vence o progresso MAIS AVANÇADO
   (progressScore). Se o local estiver mais avançado, ele é enviado para a
   conta; se o da conta estiver mais avançado, ele é carregado no jogo.
   Nada é apagado silenciosamente: o save perdedor continua guardado
   (localmente ou na conta) até o próximo salvamento do vencedor. */
var Account = {
  client: null,
  user: null,
  syncTimer: null,
  lastCloudCode: null,
  cloudReady: false, /* vira true depois da primeira leitura da conta */

  init: function(){
    this.bindUi();
    if(!window.supabase || !window.supabase.createClient){
      this.setStatus("Conta indisponível agora (sem conexão com o servidor). O progresso continua salvo neste aparelho.");
      return;
    }
    this.client = window.supabase.createClient(
      GAME_CONFIG.supabaseUrl, GAME_CONFIG.supabasePublishableKey);
    var self = this;
    this.client.auth.getSession().then(function(res){
      self.onSession(res && res.data ? res.data.session : null);
    });
    this.client.auth.onAuthStateChange(function(_event, session){
      self.onSession(session);
    });
  },

  /* ---------- sessão ---------- */
  onSession: function(session){
    var user = session ? session.user : null;
    var changed = (user && user.id) !== (this.user && this.user.id);
    this.user = user;
    this.renderAccountBar();
    if(user && changed){
      this.cloudReady = false;
      this.loadCloudSave();
    }
    if(!user){ this.cloudReady = false; this.lastCloudCode = null; }
  },

  /* ---------- progresso na conta ---------- */
  loadCloudSave: function(){
    var self = this;
    this.setStatus("Carregando o progresso da sua conta…");
    this.client.from("game_saves").select("save_code,score,updated_at")
      .eq("user_id", this.user.id).maybeSingle()
      .then(function(res){
        if(res.error){
          self.setStatus("Não consegui ler o progresso da conta (" + res.error.message +
            "). Seu progresso local continua valendo.");
          return;
        }
        var localCode = null;
        try{ localCode = localStorage.getItem(GAME_CONFIG.localSaveKey); }catch(e){}
        var localScore = progressScore(decodeSave(localCode));
        var cloud = res.data;
        self.cloudReady = true;
        if(cloud && cloud.save_code){
          self.lastCloudCode = cloud.save_code;
          var cloudScore = (typeof cloud.score === "number")
            ? cloud.score : progressScore(decodeSave(cloud.save_code));
          if(cloudScore > localScore){
            try{
              importSave(cloud.save_code);
              SaveManager.lastCode = cloud.save_code;
              try{ localStorage.setItem(GAME_CONFIG.localSaveKey, cloud.save_code); }catch(e){}
              renderMeta();
              toast("☁️ Progresso da conta carregado! Bem-vindo de volta, treinador!");
            }catch(e){}
            self.setStatus("Progresso da conta carregado e sincronizado.");
            return;
          }
          if(localScore > cloudScore){
            self.pushCloudSave(exportSave(), true);
            self.setStatus("Seu progresso deste aparelho era o mais avançado e foi enviado para a conta.");
            return;
          }
          self.setStatus("Progresso sincronizado com a conta.");
        }else{
          /* Conta nova, sem save: sobe o progresso atual do aparelho. */
          self.pushCloudSave(exportSave(), true);
          self.setStatus("Conta conectada! Seu progresso agora fica salvo nela.");
        }
      });
  },

  onProgressChanged: function(code){
    if(!this.user || !this.cloudReady || code === this.lastCloudCode) return;
    var self = this;
    clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(function(){ self.pushCloudSave(code); }, 2500);
  },

  pushCloudSave: function(code, immediate){
    if(!this.user || !this.client) return;
    var self = this;
    var row = {
      user_id: this.user.id,
      save_code: code,
      score: progressScore(decodeSave(code)),
      updated_at: new Date().toISOString()
    };
    this.client.from("game_saves").upsert(row, {onConflict: "user_id"})
      .then(function(res){
        if(res.error){
          self.setStatus("Não consegui salvar na conta (" + res.error.message +
            "). O autosave deste aparelho continua ativo.");
        }else{
          self.lastCloudCode = code;
          if(!immediate) self.setStatus("Progresso salvo na conta ✓");
        }
      });
  },

  /* ---------- ações de conta ---------- */
  signUp: function(email, password){
    var self = this;
    this.setStatus("Criando sua conta…");
    this.client.auth.signUp({email: email, password: password}).then(function(res){
      if(res.error){ self.setStatus(self.friendlyError(res.error)); return; }
      if(res.data && res.data.session){
        toast("🎉 Conta criada! Seu progresso agora fica salvo nela.");
        self.closeModal();
      }else{
        /* Se a confirmação por e-mail estiver ligada no Supabase. */
        self.setStatus("Conta criada! Confira seu e-mail para confirmar e depois entre aqui.");
      }
    });
  },

  signIn: function(email, password){
    var self = this;
    this.setStatus("Entrando…");
    this.client.auth.signInWithPassword({email: email, password: password})
      .then(function(res){
        if(res.error){ self.setStatus(self.friendlyError(res.error)); return; }
        toast("👋 Bem-vindo de volta, treinador!");
        self.closeModal();
      });
  },

  signInWithGoogle: function(){
    var self = this;
    this.setStatus("Abrindo o login do Google…");
    this.client.auth.signInWithOAuth({
      provider: "google",
      options: {redirectTo: window.location.origin + window.location.pathname}
    }).then(function(res){
      if(res.error) self.setStatus(self.friendlyError(res.error));
    });
  },

  signOut: function(){
    var self = this;
    /* Garante o último progresso na conta antes de sair. */
    SaveManager.persistLocal();
    this.pushCloudSave(exportSave(), true);
    this.client.auth.signOut().then(function(){
      toast("Você saiu da conta. O progresso continua neste aparelho.");
      self.closeModal();
    });
  },

  friendlyError: function(error){
    var msg = (error && error.message) || "Algo deu errado. Tente de novo.";
    if(/invalid login credentials/i.test(msg)) return "E-mail ou senha incorretos.";
    if(/user already registered/i.test(msg)) return "Esse e-mail já tem conta — toque em Entrar.";
    if(/password should be at least/i.test(msg)) return "A senha precisa ter pelo menos 6 caracteres.";
    if(/provider is not enabled|unsupported provider/i.test(msg))
      return "O login com Google ainda não foi ativado no servidor. Use e-mail e senha por enquanto.";
    if(/email not confirmed/i.test(msg)) return "Confirme seu e-mail primeiro (veja a caixa de entrada).";
    return msg;
  },

  /* ---------- interface ---------- */
  setStatus: function(text){
    var el = $("accountStatus");
    if(el) el.textContent = text;
    var bar = $("accountBarStatus");
    if(bar && this.user) bar.textContent = text;
  },

  renderAccountBar: function(){
    var btn = $("accountBtn");
    if(!btn) return;
    if(this.user){
      var label = (this.user.user_metadata &&
        (this.user.user_metadata.full_name || this.user.user_metadata.name)) ||
        this.user.email || "Minha conta";
      btn.textContent = "☁️ " + label;
    }else{
      btn.textContent = "👤 Entrar / Criar conta";
    }
    var signedIn = $("accountSignedIn"), signedOut = $("accountSignedOut");
    if(signedIn) signedIn.classList.toggle("hidden", !this.user);
    if(signedOut) signedOut.classList.toggle("hidden", !!this.user);
    var emailEl = $("accountEmail");
    if(emailEl && this.user) emailEl.textContent = this.user.email || "";
  },

  openModal: function(){
    this.renderAccountBar();
    if(!this.user) this.setStatus("");
    $("accountOverlay").classList.add("show");
  },
  closeModal: function(){ $("accountOverlay").classList.remove("show"); },

  bindUi: function(){
    var self = this;
    $("accountBtn").addEventListener("click", function(){ self.openModal(); });
    $("closeAccountBtn").addEventListener("click", function(){ self.closeModal(); });
    var googleBtn = $("googleBtn");
    if(googleBtn) googleBtn.addEventListener("click", function(){ self.signInWithGoogle(); });
    $("signOutBtn").addEventListener("click", function(){ self.signOut(); });
    $("signInBtn").addEventListener("click", function(){
      var email = $("accountEmailInput").value.trim();
      var password = $("accountPasswordInput").value;
      if(!email || !password){ self.setStatus("Preencha e-mail e senha."); return; }
      self.signIn(email, password);
    });
    $("signUpBtn").addEventListener("click", function(){
      var email = $("accountEmailInput").value.trim();
      var password = $("accountPasswordInput").value;
      if(!email || password.length < 6){
        self.setStatus("Preencha o e-mail e uma senha com pelo menos 6 caracteres.");
        return;
      }
      self.signUp(email, password);
    });
  }
};
