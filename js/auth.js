/* Conta do jogador (Supabase Auth) + progresso salvo na conta.
   LOGIN OBRIGATÓRIO: sem sessão, só aparece a tela de login/criar conta
   (formulários separados) e o jogo não abre nem salva progresso novo.
   Com sessão, entra direto na tela inicial.
   - O progresso fica na tabela public.game_saves (uma linha por usuário,
     RLS: cada um só lê/escreve a própria linha — ver supabase/setup.sql).
   - O autosave local continua como reserva da conta conectada.
   Regra ao entrar (local x conta): vence o progresso MAIS AVANÇADO
   (progressScore). Se o local estiver mais avançado, ele é enviado para a
   conta; se o da conta estiver mais avançado, ele é carregado no jogo.
   Nada é apagado silenciosamente: o save perdedor continua guardado
   (localmente ou na conta) até o próximo salvamento do vencedor.
   Obs.: o botão "Continuar com Google" foi removido a pedido do dono;
   signInWithGoogle fica guardado para reativar depois. */
var Account = {
  client: null,
  user: null,
  syncTimer: null,
  lastCloudCode: null,
  cloudReady: false, /* vira true depois da primeira leitura da conta */
  sessionChecked: false,

  init: function(){
    this.bindUi();
    this.showAuthGate("checking");
    if(!window.supabase || !window.supabase.createClient){
      this.showAuthGate("signin");
      this.setStatus("Não consegui conectar ao servidor de contas. Confira sua internet e recarregue a página para entrar.");
      return;
    }
    this.client = window.supabase.createClient(
      GAME_CONFIG.supabaseUrl, GAME_CONFIG.supabasePublishableKey);
    var self = this;
    this.client.auth.getSession().then(function(res){
      self.sessionChecked = true;
      self.onSession(res && res.data ? res.data.session : null);
    }, function(){
      self.sessionChecked = true;
      self.onSession(null);
      self.setStatus("Não consegui verificar sua sessão. Tente entrar de novo.");
    });
    this.client.auth.onAuthStateChange(function(_event, session){
      self.sessionChecked = true;
      self.onSession(session);
    });
  },

  /* ---------- portão de login ---------- */
  /* state: "checking" | "signin" | "signup" | "game" */
  showAuthGate: function(state){
    var auth = $("authScreen"), game = $("gameWrap");
    if(state === "game"){
      auth.classList.add("hidden");
      game.classList.remove("hidden");
      return;
    }
    /* Sem login: fecha qualquer tela do jogo e para a batalha. */
    if(window.G) G.active = false;
    if(window.adminRestoreIfNeeded) adminRestoreIfNeeded();
    if(window.PVP)PVP.cleanup();
    ["resultOverlay","chestOverlay","helpOverlay","accountOverlay","cardDetailOverlay","phaseOverlay","pvpSearchOverlay"]
      .forEach(function(id){ var el = $(id); if(el) el.classList.remove("show"); });
    game.classList.add("hidden");
    auth.classList.remove("hidden");
    $("authChecking").classList.toggle("hidden", state !== "checking");
    $("signInForm").classList.toggle("hidden", state !== "signin");
    $("signUpForm").classList.toggle("hidden", state !== "signup");
  },

  /* ---------- sessão ---------- */
  onSession: function(session){
    var user = session ? session.user : null;
    var changed = (user && user.id) !== (this.user && this.user.id);
    this.user = user;
    this.renderAccountBar();
    if(user){
      this.showAuthGate("game");
      if(changed){
        this.cloudReady = false;
        renderMeta();
        showTab("home");
        this.loadCloudSave();
      }
    }else{
      this.cloudReady = false;
      this.lastCloudCode = null;
      this.showAuthGate(this.sessionChecked ? "signin" : "checking");
    }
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
          if(window.maybeEnableAdmin) maybeEnableAdmin();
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
            if(window.maybeEnableAdmin) maybeEnableAdmin();
            return;
          }
          if(localScore > cloudScore){
            self.pushCloudSave(exportSave(), true);
            self.setStatus("Seu progresso deste aparelho era o mais avançado e foi enviado para a conta.");
            if(window.maybeEnableAdmin) maybeEnableAdmin();
            return;
          }
          self.setStatus("Progresso sincronizado com a conta.");
        }else{
          /* Conta nova, sem save: sobe o progresso atual do aparelho. */
          self.pushCloudSave(exportSave(), true);
          self.setStatus("Conta conectada! Seu progresso agora fica salvo nela.");
        }
        if(window.maybeEnableAdmin) maybeEnableAdmin();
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
    if(window.ADMIN && ADMIN.enabled) return; /* teste ADM não grava na conta */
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
    if(!this.client){ this.setStatus("Sem conexão com o servidor de contas. Recarregue a página."); return; }
    this.setStatus("Criando sua conta…");
    this.client.auth.signUp({email: email, password: password}).then(function(res){
      if(res.error){ self.setStatus(self.friendlyError(res.error)); return; }
      if(res.data && res.data.session){
        toast("🎉 Conta criada! Seu progresso agora fica salvo nela.");
        /* onAuthStateChange abre o jogo. */
      }else{
        /* Se a confirmação por e-mail estiver ligada no Supabase. */
        self.showAuthGate("signin");
        $("signInEmail").value = email;
        self.setStatus("Conta criada! Confira seu e-mail para confirmar e depois entre aqui.");
      }
    });
  },

  signIn: function(email, password){
    var self = this;
    if(!this.client){ this.setStatus("Sem conexão com o servidor de contas. Recarregue a página."); return; }
    this.setStatus("Entrando…");
    this.client.auth.signInWithPassword({email: email, password: password})
      .then(function(res){
        if(res.error){ self.setStatus(self.friendlyError(res.error)); return; }
        toast("👋 Bem-vindo de volta, treinador!");
        /* onAuthStateChange abre o jogo. */
      });
  },

  /* Guardado para reativar depois (botão removido a pedido do dono). */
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
    /* Se o Modo ADM estiver ligado, restaura o progresso real antes. */
    if(window.adminRestoreIfNeeded) adminRestoreIfNeeded();
    /* Garante o último progresso na conta antes de sair. */
    SaveManager.persistLocal();
    this.pushCloudSave(exportSave(), true);
    this.client.auth.signOut().then(function(){
      toast("Você saiu da conta. Entre de novo para continuar jogando.");
      /* onAuthStateChange volta para a tela de login. */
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
    if(/invalid email/i.test(msg)) return "Esse e-mail não parece válido — confira e tente de novo.";
    return msg;
  },

  /* ---------- interface ---------- */
  setStatus: function(text){
    ["accountStatus","authStatus"].forEach(function(id){
      var el = $(id);
      if(el) el.textContent = text;
    });
  },

  renderAccountBar: function(){
    var btn = $("accountBtn");
    if(btn && this.user){
      var label = (this.user.user_metadata &&
        (this.user.user_metadata.full_name || this.user.user_metadata.name)) ||
        this.user.email || "Minha conta";
      btn.textContent = "☁️";
      btn.title = "Conta conectada: " + label;
      btn.setAttribute("aria-label", "Abrir minha conta conectada como " + label);
    }
    var emailEl = $("accountEmail");
    if(emailEl && this.user) emailEl.textContent = this.user.email || "";
  },

  openModal: function(){
    this.renderAccountBar();
    $("accountOverlay").classList.add("show");
  },
  closeModal: function(){ $("accountOverlay").classList.remove("show"); },

  bindUi: function(){
    var self = this;
    $("accountBtn").addEventListener("click", function(){ self.openModal(); });
    $("closeAccountBtn").addEventListener("click", function(){ self.closeModal(); });
    $("signOutBtn").addEventListener("click", function(){ self.signOut(); });

    /* Alternar entre entrar e criar conta */
    $("showSignUpBtn").addEventListener("click", function(){
      self.setStatus("");
      var email = $("signInEmail").value.trim();
      if(email) $("signUpEmail").value = email;
      self.showAuthGate("signup");
      $("signUpEmail").focus();
    });
    $("showSignInBtn").addEventListener("click", function(){
      self.setStatus("");
      var email = $("signUpEmail").value.trim();
      if(email) $("signInEmail").value = email;
      self.showAuthGate("signin");
      $("signInEmail").focus();
    });

    $("signInForm").addEventListener("submit", function(ev){
      ev.preventDefault();
      var email = $("signInEmail").value.trim();
      var password = $("signInPassword").value;
      if(!email || !password){ self.setStatus("Preencha e-mail e senha."); return; }
      self.signIn(email, password);
    });

    $("signUpForm").addEventListener("submit", function(ev){
      ev.preventDefault();
      var email = $("signUpEmail").value.trim();
      var password = $("signUpPassword").value;
      var password2 = $("signUpPassword2").value;
      if(!email){ self.setStatus("Preencha seu e-mail."); return; }
      if(password.length < 6){
        self.setStatus("A senha precisa ter pelo menos 6 caracteres.");
        return;
      }
      if(password !== password2){
        self.setStatus("As senhas não conferem — digite a mesma senha nos dois campos.");
        return;
      }
      self.signUp(email, password);
    });
  }
};
