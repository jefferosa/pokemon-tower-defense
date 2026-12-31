/* Conta do jogador (Supabase Auth) + progresso salvo na conta.
   LOGIN OBRIGATÓRIO: sem sessão, só aparece a tela de login/criar conta
   (formulários separados) e o jogo não abre nem salva progresso novo.
   Com sessão, entra direto na tela inicial.
   - Criar conta pede nome de usuário (nome da conta no jogo, ex.:
     "Dark"), e-mail e senha. Entrar aceita usuário OU e-mail.
   - Por trás, contas novas usam um e-mail interno derivado do usuário
     (usuario@contas.example.com); o e-mail de verdade fica só no
     perfil privado (public.profiles, RLS) e nunca é exposto no login
     por usuário. Contas antigas (e-mail de verdade no Auth) continuam
     entrando pelo e-mail e ganham usuário/nome na primeira entrada.
   - O progresso fica na tabela public.game_saves (uma linha por usuário,
     RLS: cada um só lê/escreve a própria linha — ver supabase/setup.sql).
   - O autosave local continua como reserva da conta conectada.
   Regra ao entrar/enviar (2.40): local, memória e conta são
   MESCLADOS (mergeSaveStates) — desbloqueio/nível/cópias nunca
   rebaixam e recompensa resgatada não duplica. Antes de gravar, o
   cliente relê a linha da conta e grava condicional ao
   updated_at lido; se outro aparelho gravou no meio, mescla de
   novo em vez de sobrescrever.
   Obs.: o botão "Continuar com Google" está desativado;
   signInWithGoogle fica guardado para reativar depois. */
var Account = {
  client: null,
  user: null,
  syncTimer: null,
  lastCloudCode: null,
  lastCloudUpdatedAt: null,
  pushInFlight: false,
  pendingPushCode: null,
  cloudReady: false, /* vira true depois da primeira leitura da conta */
  sessionChecked: false,
  profile: null, /* linha de public.profiles (username, display_name) */
  profileChecked: false,
  profilesUnavailable: false, /* tabela ainda não criada no Supabase */
  recoveryMode: false, /* chegou pelo link de recuperação do e-mail */

  /* Parâmetros do retorno do e-mail (capturados no <head> antes
     de o cliente consumir o hash; tokens só em memória). */
  authReturnParams: function(){
    var params = {};
    var sources = [];
    try{
      if(window.__authReturn){
        sources.push(window.__authReturn.hash, window.__authReturn.search);
      }
      sources.push(window.location.hash, window.location.search);
    }catch(e){}
    sources.forEach(function(src){
      String(src || "").replace(/^[#?]/, "").split("&").forEach(function(pair){
        if(!pair) return;
        var i = pair.indexOf("=");
        var k = i >= 0 ? pair.slice(0, i) : pair;
        var v = i >= 0 ? pair.slice(i + 1) : "";
        try{ v = decodeURIComponent(v.replace(/\+/g, " ")); }catch(e){}
        if(k && params[k] === undefined) params[k] = v;
      });
    });
    return params;
  },

  clearRecoveryPending: function(){
    try{ sessionStorage.removeItem("ptd-recovery-pending"); }catch(e){}
  },

  init: function(){
    /* Link de recuperação (2.61): detecta pelo retorno capturado
       no <head>, pela marca da aba (sobrevive à recarga da
       atualização obrigatória) ou pelo evento PASSWORD_RECOVERY,
       e abre "Criar nova senha" antes de qualquer tela de login.
       A sessão é montada manualmente (setSession/exchange) para
       não depender de o cliente consumir o hash a tempo. */
    var params = this.authReturnParams();
    var pending = false;
    try{ pending = sessionStorage.getItem("ptd-recovery-pending") === "1"; }catch(e){}
    this.recoveryMode = params.type === "recovery" || pending ||
      !!(params.access_token && params.refresh_token);
    this.recoveryError = params.error_description || params.error || "";
    if(this.recoveryError) this.recoveryMode = false;
    this.bindUi();
    this.showAuthGate(this.recoveryMode ? "reset" : "checking");
    if(this.recoveryMode) this.setStatus("Confirmando o link de recuperação…");
    if(!window.supabase || !window.supabase.createClient){
      this.showAuthGate(this.recoveryMode ? "reset" : "signin");
      this.setStatus("Não consegui conectar ao servidor de contas. Confira sua internet e recarregue a página para entrar.");
      return;
    }
    this.client = window.supabase.createClient(
      GAME_CONFIG.supabaseUrl, GAME_CONFIG.supabasePublishableKey,
      {auth: {detectSessionInUrl: false}});
    var self = this;
    /* Listener antes de qualquer leitura de sessão. */
    this.client.auth.onAuthStateChange(function(event, session){
      self.sessionChecked = true;
      if(event === "PASSWORD_RECOVERY") self.recoveryMode = true;
      self.onSession(session);
    });
    var failRecovery = function(){
      if(!self.recoveryMode || self.user) return;
      self.recoveryMode = false;
      self.clearRecoveryPending();
      self.sessionChecked = true;
      self.showAuthGate("forgot");
      self.setStatus("Esse link de recuperação expirou ou já foi usado. Peça um link novo abaixo e clique nele assim que chegar.");
    };
    if(this.recoveryError){
      this.clearRecoveryPending();
      this.sessionChecked = true;
      this.showAuthGate("forgot");
      this.setStatus("Esse link de recuperação expirou ou já foi usado. Peça um link novo abaixo e clique nele assim que chegar.");
      try{ window.history.replaceState(null, "", window.location.pathname); }catch(e){}
      return;
    }
    if(params.access_token && params.refresh_token){
      this.client.auth.setSession({
        access_token: params.access_token,
        refresh_token: params.refresh_token
      }).then(function(res){
        var session = res && res.data ? res.data.session : null;
        if(session){
          try{ window.history.replaceState(null, "", window.location.pathname + window.location.search); }catch(e){}
          self.sessionChecked = true;
          self.onSession(session);
        }else failRecovery();
      }, failRecovery);
    }else if(params.code){
      this.client.auth.exchangeCodeForSession(params.code).then(function(res){
        var session = res && res.data ? res.data.session : null;
        if(session){
          self.recoveryMode = true;
          try{ window.history.replaceState(null, "", window.location.pathname); }catch(e){}
          self.sessionChecked = true;
          self.onSession(session);
        }else failRecovery();
      }, failRecovery);
    }else{
      this.client.auth.getSession().then(function(res){
        self.sessionChecked = true;
        var session = res && res.data ? res.data.session : null;
        if(session) self.onSession(session);
        else if(self.recoveryMode) failRecovery();
        else self.onSession(null);
      }, function(){
        self.sessionChecked = true;
        if(self.recoveryMode) failRecovery();
        else{
          self.onSession(null);
          self.setStatus("Não consegui verificar sua sessão. Tente entrar de novo.");
        }
      });
    }
    /* Rede de segurança: recuperação sem sessão não cai no login
       em silêncio — volta para pedir um link novo, com aviso. */
    if(this.recoveryMode) setTimeout(failRecovery, 10000);
  },

  /* ---------- portão de login ---------- */
  /* state: "checking" | "signin" | "signup" | "forgot" | "reset" | "game" */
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
    if(window.COOP&&COOP.state!=="rejoining"){COOP.cleanup();COOP.state="idle";}
    ["resultOverlay","chestOverlay","helpOverlay","accountOverlay","cardDetailOverlay","phaseOverlay","pvpSearchOverlay","nameChoiceOverlay","friendInviteOverlay"]
      .forEach(function(id){ var el = $(id); if(el) el.classList.remove("show"); });
    game.classList.add("hidden");
    auth.classList.remove("hidden");
    $("authChecking").classList.toggle("hidden", state !== "checking");
    $("signInForm").classList.toggle("hidden", state !== "signin");
    $("signUpForm").classList.toggle("hidden", state !== "signup");
    $("forgotForm").classList.toggle("hidden", state !== "forgot");
    $("resetForm").classList.toggle("hidden", state !== "reset");
  },

  /* ---------- sessão ---------- */
  onSession: function(session){
    var user = session ? session.user : null;
    var changed = (user && user.id) !== (this.user && this.user.id);
    this.user = user;
    this.renderAccountBar();
    if(user && this.recoveryMode){
      /* Sessão do link de recuperação: só libera o jogo depois
         de salvar a nova senha (resetPassword chama onSession
         de novo com recoveryMode desligado). */
      this.showAuthGate("reset");
      return;
    }
    if(user){
      this.showAuthGate("game");
      if(changed&&window.Friends)Friends.onSession();
      if(changed&&window.COOP)COOP.onSession();
      if(changed){
        this.cloudReady = false;
        this.profile = null;
        this.profileChecked = false;
        renderMeta();
        showTab("home");
        this.loadProfile();
        this.loadCloudSave();
      }else{
        this.renderAccountBar();
      }
    }else if(this.recoveryMode){
      /* Ainda confirmando o link: nunca mostrar o login no meio. */
      this.showAuthGate("reset");
    }else{
      if(changed&&window.Friends)Friends.onSession();
      this.cloudReady = false;
      this.profile = null;
      this.profileChecked = false;
      this.lastCloudCode = null;
      this.lastCloudUpdatedAt = null;
      this.pendingPushCode = null;
      this.showAuthGate(this.sessionChecked ? "signin" : "checking");
    }
  },

  /* ---------- progresso na conta ---------- */
  loadCloudSave: function(){
    var self = this;
    var userId = this.user && this.user.id;
    this.setStatus("Carregando o progresso da sua conta…");
    this.client.from("game_saves").select("save_code,score,updated_at")
      .eq("user_id", userId).maybeSingle()
      .then(function(res){
        if(!self.user || self.user.id !== userId) return;
        if(res.error){
          /* Sem ler a conta, NÃO grava por cima dela: cloudReady
             continua false e o envio fica bloqueado até reler. */
          self.setStatus("Não consegui ler o progresso da conta (" + res.error.message +
            "). Seu progresso local continua valendo.");
          if(window.maybeEnableAdmin) maybeEnableAdmin();
          return;
        }
        var localCode = null, localMeta = {};
        try{
          localCode = localStorage.getItem(GAME_CONFIG.localSaveKey);
          localMeta = JSON.parse(localStorage.getItem(
            GAME_CONFIG.localSaveMetaKey) || "{}");
        }catch(e){}
        /* Save local de outra conta neste aparelho não entra na mescla. */
        if(localMeta.userId && localMeta.userId !== userId) localCode = null;
        var cloud = res.data;
        self.cloudReady = true;
        if(cloud && cloud.save_code){
          self.lastCloudCode = cloud.save_code;
          self.lastCloudUpdatedAt = cloud.updated_at || null;
          var cloudTime = cloud.updated_at
            ? Date.parse(cloud.updated_at) : 0;
          /* Mescla em vez de escolher um vencedor: Genesect
             liberado no servidor sobrevive ao cliente antigo, e o
             progresso local ainda não enviado também. */
          var mergedCode = localCode
            ? mergeSaveCodes(localCode, cloud.save_code,
                {aTime: localMeta.updatedAt, bTime: cloudTime})
            : cloud.save_code;
          try{
            importSave(mergedCode);
            SaveManager.lastCode = mergedCode;
            var mergedState = decodeSave(mergedCode);
            SaveManager.lastSavedAt = mergedState
              ? (mergedState.savedAt|0) : Date.now();
            try{
              localStorage.setItem(GAME_CONFIG.localSaveKey, mergedCode);
              localStorage.setItem(GAME_CONFIG.localSaveMetaKey,
                JSON.stringify({updatedAt: SaveManager.lastSavedAt,
                  userId: userId, score: progressScore(mergedState)}));
            }catch(e){}
            renderMeta();
          }catch(e){}
          if(mergedCode !== cloud.save_code){
            self.pushCloudSave(mergedCode, true);
            self.setStatus("Progresso deste aparelho e da conta mesclados e sincronizados.");
          }else{
            self.setStatus("Progresso da conta carregado e sincronizado.");
          }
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

  /* Envio seguro (2.40): relê a linha da conta, mescla o que vai
     subir com o que está no servidor (ancestral = último código
     conhecido da conta) e grava condicional ao updated_at lido.
     Se outro aparelho gravou entre a leitura e a gravação, a
     gravação condicional não pega nenhuma linha e o ciclo repete
     mesclando de novo — nunca sobrescreve save mais novo. */
  pushCloudSave: function(code, immediate){
    if(!this.user || !this.client) return Promise.resolve(false);
    if(window.ADMIN && ADMIN.enabled) return Promise.resolve(false);
    if(this.pushInFlight){
      this.pendingPushCode = code;
      return this.pushPromise || Promise.resolve(false);
    }
    var self = this;
    var userId = this.user.id;
    this.pushInFlight = true;
    var attempt = function(outgoing, triesLeft){
      return self.client.from("game_saves")
        .select("save_code,score,updated_at")
        .eq("user_id", userId).maybeSingle()
        .then(function(res){
          if(res.error) throw res.error;
          var row = res.data;
          var finalCode = outgoing;
          if(row && row.save_code && row.save_code !== outgoing){
            var ancestor = self.lastCloudCode
              ? decodeSave(self.lastCloudCode) : null;
            finalCode = mergeSaveCodes(outgoing, row.save_code, {
              ancestor: ancestor,
              aTime: (decodeSave(outgoing)||{}).savedAt,
              bTime: row.updated_at ? Date.parse(row.updated_at) : 0
            }) || outgoing;
          }
          if(row && finalCode === row.save_code){
            self.lastCloudCode = row.save_code;
            self.lastCloudUpdatedAt = row.updated_at || null;
            return true;
          }
          var payload = {
            user_id: userId,
            save_code: finalCode,
            score: progressScore(decodeSave(finalCode)),
            updated_at: new Date().toISOString()
          };
          var write = row
            ? self.client.from("game_saves").update(payload)
                .eq("user_id", userId)
                .eq("updated_at", row.updated_at)
                .select("updated_at")
            : self.client.from("game_saves").insert(payload)
                .select("updated_at");
          return write.then(function(wres){
            if(wres.error){
              /* Corrida na criação da linha: relê e mescla. */
              if(triesLeft > 0) return attempt(finalCode, triesLeft - 1);
              throw wres.error;
            }
            if(row && (!wres.data || !wres.data.length)){
              /* Outro aparelho gravou no meio: mescla de novo. */
              if(triesLeft > 0) return attempt(finalCode, triesLeft - 1);
              return false;
            }
            self.lastCloudCode = finalCode;
            self.lastCloudUpdatedAt = (wres.data && wres.data[0] &&
              wres.data[0].updated_at) || payload.updated_at;
            /* A mescla trouxe progresso do servidor: adota na
               memória (fora de batalha) e na reserva local.
               2.50: se o jogador mexeu no progresso DURANTE o
               envio (ex.: subiu o nível de uma carta), a memória
               atual é mesclada com o resultado antes de adotar —
               importar o código antigo por cima revertia nível,
               cópias e ouro. O que sobrar de novo sobe no
               próximo envio. */
            if(finalCode !== outgoing && self.user &&
               self.user.id === userId &&
               !(window.ADMIN && ADMIN.enabled)){
              var adoptCode = finalCode;
              try{
                var currentCode = exportSave();
                if(currentCode && currentCode !== outgoing &&
                   currentCode !== finalCode){
                  adoptCode = mergeSaveCodes(currentCode, finalCode, {
                    ancestor: decodeSave(outgoing)
                  }) || finalCode;
                }
              }catch(e){}
              try{
                localStorage.setItem(GAME_CONFIG.localSaveKey, adoptCode);
                localStorage.setItem(GAME_CONFIG.localSaveMetaKey,
                  JSON.stringify({updatedAt: Date.now(), userId: userId,
                    score: progressScore(decodeSave(adoptCode))}));
              }catch(e){}
              if(!(window.G && G.active && !G.over)){
                try{
                  importSave(adoptCode);
                  SaveManager.lastCode = adoptCode;
                  renderMeta();
                }catch(e){}
              }
              if(adoptCode !== finalCode)
                self.pendingPushCode = adoptCode;
            }
            if(!immediate && self.user && self.user.id === userId)
              self.setStatus("Progresso salvo na conta ✓");
            return true;
          });
        });
    };
    this.pushPromise = attempt(code, 3).then(function(ok){
      self.pushInFlight = false;
      var pending = self.pendingPushCode;
      self.pendingPushCode = null;
      if(pending && pending !== self.lastCloudCode)
        return self.pushCloudSave(pending, immediate);
      return ok;
    }, function(err){
      self.pushInFlight = false;
      self.pendingPushCode = null;
      if(self.user && self.user.id === userId)
        self.setStatus("Não consegui salvar na conta (" +
          ((err && err.message) || err) +
          "). O autosave deste aparelho continua ativo.");
      return false;
    });
    return this.pushPromise;
  },

  /* ---------- nome de usuário / nome da conta ---------- */
  usernameKey: function(raw){ return String(raw||"").trim().toLowerCase(); },
  validUsername: function(raw){
    return /^[a-z0-9._-]{3,20}$/.test(this.usernameKey(raw));
  },
  loginEmailFor: function(usernameKey){
    return usernameKey + "@" + (GAME_CONFIG.loginEmailDomain || "contas.example.com");
  },
  isLoginEmail: function(email){
    return !!email && String(email).toLowerCase()
      .endsWith("@" + (GAME_CONFIG.loginEmailDomain || "contas.example.com"));
  },
  metadata: function(){
    return (this.user && this.user.user_metadata) || {};
  },
  username: function(){
    if(this.profile && this.profile.username) return this.profile.username;
    var meta = this.metadata();
    if(meta.username) return String(meta.username).toLowerCase();
    return null;
  },
  displayName: function(){
    if(this.profile && this.profile.display_name) return this.profile.display_name;
    var meta = this.metadata();
    if(meta.display_name) return meta.display_name;
    if(meta.username) return meta.username;
    var email = this.user && this.user.email;
    if(email) return email.split("@")[0];
    return "Treinador";
  },
  contactEmail: function(){
    if(this.profile && this.profile.email) return this.profile.email;
    var meta = this.metadata();
    if(meta.contact_email) return meta.contact_email;
    var email = this.user && this.user.email;
    return (email && !this.isLoginEmail(email)) ? email : null;
  },

  /* Perfil (username único + nome de exibição) na tabela profiles.
     Se a tabela ainda não existir no Supabase, o jogo continua com o
     nome guardado nos metadados da conta — nada trava. */
  loadProfile: function(){
    var self = this;
    if(!this.client || !this.user) return;
    this.client.from("profiles").select("username,display_name,email")
      .eq("user_id", this.user.id).maybeSingle()
      .then(function(res){
        self.profileChecked = true;
        if(res.error){
          self.profilesUnavailable = true;
          self.renderAccountBar(); renderMeta();
          if(window.maybeEnableAdmin) maybeEnableAdmin();
          return;
        }
        if(res.data){
          self.profile = res.data;
          self.syncPublicStats();
          self.renderAccountBar(); renderMeta();
          if(window.maybeEnableAdmin) maybeEnableAdmin();
          return;
        }
        /* Sem perfil: conta nova já traz usuário/nome nos metadados. */
        var meta = self.metadata();
        if(meta.username){
          self.createProfile(self.usernameKey(meta.username),
            meta.display_name || meta.username,
            meta.contact_email || self.contactEmail(),
            function(ok){
              if(!ok) self.openNameChoice();
            });
          return;
        }
        /* Conta antiga (só e-mail): pede o nome uma vez, sem travar. */
        self.openNameChoice();
      }, function(){
        self.profileChecked = true;
        self.profilesUnavailable = true;
      });
  },

  /* Troféus/arena públicos no perfil (busca e lista de amigos).
     Só o próprio jogador atualiza os seus (RLS); se as colunas
     ainda não existirem no Supabase, ignora sem travar nada. */
  syncPublicStats: function(){
    if(!this.client||!this.user||!this.profile)return;
    if(window.ADMIN&&ADMIN.enabled)return;
    try{
      this.client.from("profiles").update({
        pvp_trophies:(typeof pvpTrophies==="function")?pvpTrophies():0,
        arena:(typeof currentArena==="function")?currentArena().n:1
      }).eq("user_id",this.user.id).then(function(){},function(){});
    }catch(e){}
  },

  createProfile: function(usernameKey, displayName, contactEmail, done){
    var self = this;
    if(!this.client || !this.user){ if(done) done(false); return; }
    this.client.from("profiles").insert({
      user_id: this.user.id,
      username: usernameKey,
      display_name: displayName,
      email: contactEmail || null
    }).then(function(res){
      if(res.error){
        if(/duplicate|unique/i.test(res.error.message || "")){
          if(done) done(false, "taken");
          return;
        }
        self.profilesUnavailable = true;
        if(done) done(false, "unavailable");
        return;
      }
      self.profile = {username: usernameKey, display_name: displayName,
                      email: contactEmail || null};
      self.renderAccountBar(); renderMeta();
      if(window.maybeEnableAdmin) maybeEnableAdmin();
      if(done) done(true);
    }, function(){ if(done) done(false, "unavailable"); });
  },

  openNameChoice: function(){
    var email = (this.user && this.user.email) || "";
    var suggestion = this.usernameKey(email.split("@")[0])
      .replace(/[^a-z0-9._-]/g, "").slice(0, 20);
    var input = $("nameChoiceUsername");
    if(input && !input.value) input.value = suggestion;
    $("nameChoiceStatus").textContent = "";
    $("nameChoiceOverlay").classList.add("show");
  },
  closeNameChoice: function(){
    $("nameChoiceOverlay").classList.remove("show");
  },
  saveNameChoice: function(){
    var self = this;
    var typed = $("nameChoiceUsername").value.trim();
    var key = this.usernameKey(typed);
    var status = $("nameChoiceStatus");
    if(!this.validUsername(typed)){
      status.textContent = "Use de 3 a 20 caracteres: letras, números, ponto, hífen ou _ (sem espaços).";
      return;
    }
    status.textContent = "Salvando seu nome…";
    this.createProfile(key, typed, this.contactEmail(), function(ok, why){
      if(ok){
        self.closeNameChoice();
        toast("🏷️ Usuário salvo: " + typed);
        return;
      }
      if(why === "taken"){
        status.textContent = "Esse nome de usuário já está em uso — escolha outro.";
        return;
      }
      /* Tabela profiles ainda não criada: guarda nos metadados. */
      self.client.auth.updateUser({data: {username: key, display_name: typed}})
        .then(function(){
          self.closeNameChoice();
          renderMeta(); self.renderAccountBar();
          toast("🏷️ Nome da conta salvo: " + typed + "!");
        });
    });
  },

  saveDisplayName: function(){
    var self = this;
    var typed = $("settingsDisplayName").value.trim().slice(0, 20);
    if(typed.length < 2){
      this.setStatus("O nome no jogo precisa ter pelo menos 2 caracteres.");
      return;
    }
    var finish = function(){
      if(self.profile) self.profile.display_name = typed;
      self.renderAccountBar(); renderMeta();
      self.setStatus("Nome no jogo atualizado para " + typed + " ✓");
      toast("🏷️ Agora você aparece como " + typed + ".");
    };
    if(this.profile && this.client){
      this.client.from("profiles").update({display_name: typed})
        .eq("user_id", this.user.id)
        .then(function(res){
          if(res.error){ self.setStatus("Não consegui salvar o nome (" + res.error.message + ")."); return; }
          self.client.auth.updateUser({data: {display_name: typed}});
          finish();
        });
    }else if(this.client){
      this.client.auth.updateUser({data: {display_name: typed}})
        .then(function(){ finish(); });
    }
  },

  /* Conta antiga: troca o e-mail de login pelo interno do usuário,
     para entrar também pelo nome de usuário. O e-mail de verdade
     continua no perfil e o login por e-mail continua funcionando. */
  activateUsernameLogin: function(){
    var self = this;
    var username = this.username();
    if(!username || !this.client) return;
    if(!window.confirm("Ativar o login pelo usuário \"" + username + "\"?\n\n" +
      "Você vai poder entrar com o usuário ou com seu e-mail. " +
      "Se o servidor pedir confirmação, ela chega no seu e-mail atual."))
      return;
    this.setStatus("Ativando login por usuário…");
    this.client.auth.updateUser({email: this.loginEmailFor(username)})
      .then(function(res){
        if(res.error){
          self.setStatus("Não consegui ativar agora (" + res.error.message +
            "). Você continua entrando pelo e-mail normalmente.");
          return;
        }
        self.setStatus("Login por usuário ativado! Da próxima vez, entre com \"" +
          username + "\" ou com seu e-mail.");
        self.renderAccountBar();
      });
  },

  /* ---------- ações de conta ---------- */
  signUp: function(usernameTyped, email, password){
    var self = this;
    if(!this.client){ this.setStatus("Sem conexão com o servidor de contas. Recarregue a página."); return; }
    var key = this.usernameKey(usernameTyped);
    var doSignUp = function(){
      self.setStatus("Criando sua conta…");
      self.client.auth.signUp({
        email: self.loginEmailFor(key),
        password: password,
        options: {data: {username: key, display_name: usernameTyped,
                         contact_email: email}}
      }).then(function(res){
        if(res.error){
          if(/already registered|already exists/i.test(res.error.message || ""))
            self.setStatus("Esse nome de usuário já está em uso — escolha outro ou toque em Entrar.");
          else self.setStatus(self.friendlyError(res.error));
          return;
        }
        if(res.data && res.data.session){
          toast("🎉 Conta criada, " + usernameTyped + "! Seu progresso fica salvo nela.");
          /* onAuthStateChange abre o jogo e cria o perfil. */
        }else{
          self.showAuthGate("signin");
          $("signInEmail").value = usernameTyped;
          self.setStatus("Conta criada! Entre com seu usuário e senha.");
        }
      });
    };
    /* Confere se o usuário está livre antes de criar (a tabela também
       garante unicidade; isto é só para avisar com clareza). */
    this.setStatus("Conferindo o nome de usuário…");
    this.client.rpc("username_available", {p_username: key}).then(function(res){
      if(!res.error && res.data === false){
        self.setStatus("Esse nome de usuário já está em uso — escolha outro.");
        return;
      }
      doSignUp();
    }, doSignUp);
  },

  signIn: function(identifier, password){
    var self = this;
    if(!this.client){ this.setStatus("Sem conexão com o servidor de contas. Recarregue a página."); return; }
    var id = String(identifier || "").trim();
    var attempt = function(email){
      self.setStatus("Entrando…");
      self.client.auth.signInWithPassword({email: email, password: password})
        .then(function(res){
          if(res.error){ self.setStatus(self.friendlyError(res.error)); return; }
          toast("👋 Bem-vindo de volta, treinador!");
          /* onAuthStateChange abre o jogo. */
        });
    };
    if(id.indexOf("@") < 0){
      /* Login pelo nome de usuário: e-mail interno derivado, sem
         consultar nem expor o e-mail de verdade de ninguém. */
      if(!this.validUsername(id)){
        this.setStatus("Digite seu nome de usuário (sem espaços) ou seu e-mail.");
        return;
      }
      attempt(this.loginEmailFor(this.usernameKey(id)));
      return;
    }
    if(this.isLoginEmail(id)){ attempt(id.toLowerCase()); return; }
    /* Login pelo e-mail de verdade: descobre o usuário dono dele
       (a função devolve só o usuário, nunca e-mails) e entra pela
       conta dele. Conta antiga sem perfil entra direto pelo e-mail. */
    this.setStatus("Entrando…");
    this.client.rpc("username_for_email", {p_email: id.toLowerCase()})
      .then(function(res){
        if(!res.error && res.data) attempt(self.loginEmailFor(String(res.data).toLowerCase()));
        else attempt(id);
      }, function(){ attempt(id); });
  },

  /* ---------- recuperação de senha ---------- */
  requestPasswordReset: function(email){
    var self = this;
    if(!this.client){ this.setStatus("Sem conexão com o servidor de contas. Recarregue a página."); return; }
    var clean = String(email || "").trim().toLowerCase();
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)){
      this.setStatus("Digite o e-mail da sua conta para receber o link.");
      return;
    }
    this.setStatus("Enviando o link de recuperação…");
    this.client.auth.resetPasswordForEmail(clean, {
      redirectTo: window.location.origin + window.location.pathname
    }).then(function(res){
      if(res.error && /rate limit|too many/i.test(res.error.message || "")){
        self.setStatus("Muitos pedidos seguidos — espere um pouco e tente de novo.");
        return;
      }
      /* Resposta igual exista a conta ou não, para não revelar
         quais e-mails têm conta. */
      self.setStatus("Se houver uma conta com esse e-mail, enviamos um link para criar uma nova senha. Confira também a caixa de spam.");
    }, function(){
      self.setStatus("Não consegui enviar agora. Confira sua internet e tente de novo.");
    });
  },

  resetPassword: function(password){
    var self = this;
    if(!this.client){ this.setStatus("Sem conexão com o servidor de contas. Recarregue a página."); return; }
    this.setStatus("Salvando sua nova senha…");
    this.client.auth.updateUser({password: password}).then(function(res){
      if(res.error){ self.setStatus(self.friendlyError(res.error)); return; }
      self.recoveryMode = false;
      self.clearRecoveryPending();
      try{
        window.history.replaceState(null, "",
          window.location.pathname + window.location.search);
      }catch(e){}
      toast("🔐 Senha atualizada! Bem-vindo de volta, treinador!");
      /* Força a entrada completa (perfil + progresso da conta). */
      self.user = null;
      self.client.auth.getSession().then(function(sres){
        self.onSession(sres && sres.data ? sres.data.session : null);
      });
    }, function(){
      self.setStatus("Não consegui salvar agora. Confira sua internet e tente de novo.");
    });
  },

  /* Guardado para reativar depois. */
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
    var doSignOut = function(){ return self.client.auth.signOut(); };
    /* Espera o envio mesclado terminar antes de sair, para o
       último progresso não ficar só neste aparelho. */
    Promise.race([this.pushCloudSave(exportSave(), true),
      new Promise(function(resolve){ setTimeout(resolve, 5000); })])
      .then(doSignOut, doSignOut).then(function(){
      toast("Você saiu da conta.");
      /* onAuthStateChange volta para a tela de login. */
    });
  },

  friendlyError: function(error){
    var msg = (error && error.message) || "Algo deu errado. Tente de novo.";
    if(/invalid login credentials/i.test(msg))
      return "Usuário/e-mail ou senha incorretos. Conta antiga? Entre com seu e-mail.";
    if(/user already registered/i.test(msg)) return "Esse nome de usuário já está em uso — escolha outro ou toque em Entrar.";
    if(/password should be at least/i.test(msg)) return "A senha precisa ter pelo menos 6 caracteres.";
    if(/provider is not enabled|unsupported provider/i.test(msg))
      return "Use seu usuário ou e-mail e senha para entrar.";
    if(/email not confirmed/i.test(msg)) return "Sua conta ainda não foi confirmada. Tente entrar de novo em alguns minutos.";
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
    /* O topo mostra só os três riscos ☰ do menu (Configurações
       fica dentro dele); nada de engrenagem para atualizar aqui. */
    var info = $("settingsAccountInfo");
    if(info && this.user){
      var username = this.username();
      var email = this.contactEmail();
      info.innerHTML = "Conta <b>" + this.displayName() + "</b>" +
        (username ? " (@" + username + ")" : "") +
        (email ? " · " + email : "") +
        "<br>Progresso salvo automaticamente na conta.";
    }
    var nameInput = $("settingsDisplayName");
    if(nameInput && this.user && document.activeElement !== nameInput)
      nameInput.value = this.displayName();
    var activateRow = $("activateUsernameRow");
    if(activateRow){
      var legacy = !!(this.user && this.username() &&
        !this.isLoginEmail(this.user.email));
      activateRow.classList.toggle("hidden", !legacy);
    }
  },

  openModal: function(){
    this.renderAccountBar();
    if(window.Settings) Settings.apply();
    $("accountOverlay").classList.add("show");
  },
  closeModal: function(){ $("accountOverlay").classList.remove("show"); },

  bindUi: function(){
    var self = this;
    $("closeAccountBtn").addEventListener("click", function(){ self.closeModal(); });
    $("signOutBtn").addEventListener("click", function(){ self.signOut(); });
    if(window.Settings) Settings.bindUi();
    $("settingsHelpBtn").addEventListener("click", function(){
      self.closeModal();
      $("helpOverlay").classList.add("show");
    });
    $("saveDisplayNameBtn").addEventListener("click", function(){
      self.saveDisplayName();
    });
    $("activateUsernameBtn").addEventListener("click", function(){
      self.activateUsernameLogin();
    });
    $("nameChoiceSaveBtn").addEventListener("click", function(){
      self.saveNameChoice();
    });
    $("nameChoiceSkipBtn").addEventListener("click", function(){
      self.closeNameChoice();
      toast("Escolha seu nome depois no menu ☰");
    });
    $("accountOverlay").addEventListener("click", function(ev){
      if(ev.target === this) self.closeModal();
    });

    /* Alternar entre entrar e criar conta */
    $("showSignUpBtn").addEventListener("click", function(){
      self.setStatus("");
      var id = $("signInEmail").value.trim();
      if(id.indexOf("@") >= 0) $("signUpEmail").value = id;
      else if(id) $("signUpUsername").value = id;
      self.showAuthGate("signup");
      $("signUpUsername").focus();
    });
    $("showSignInBtn").addEventListener("click", function(){
      self.setStatus("");
      var username = $("signUpUsername").value.trim();
      if(username) $("signInEmail").value = username;
      self.showAuthGate("signin");
      $("signInEmail").focus();
    });

    $("showForgotBtn").addEventListener("click", function(){
      self.setStatus("");
      var id = $("signInEmail").value.trim();
      if(id.indexOf("@") >= 0) $("forgotEmail").value = id;
      self.showAuthGate("forgot");
      $("forgotEmail").focus();
    });
    $("forgotBackBtn").addEventListener("click", function(){
      self.setStatus("");
      self.showAuthGate("signin");
      $("signInEmail").focus();
    });
    $("forgotForm").addEventListener("submit", function(ev){
      ev.preventDefault();
      self.requestPasswordReset($("forgotEmail").value);
    });
    $("resetBackBtn").addEventListener("click", function(){
      self.recoveryMode = false;
      self.clearRecoveryPending();
      self.setStatus("");
      self.showAuthGate("forgot");
      $("forgotEmail").focus();
    });
    $("resetForm").addEventListener("submit", function(ev){
      ev.preventDefault();
      var password = $("resetPassword").value;
      if(password.length < 6){
        self.setStatus("A senha precisa ter pelo menos 6 caracteres.");
        return;
      }
      if(password !== $("resetPassword2").value){
        self.setStatus("As senhas não conferem — digite a mesma senha nos dois campos.");
        return;
      }
      self.resetPassword(password);
    });

    $("signInForm").addEventListener("submit", function(ev){
      ev.preventDefault();
      var identifier = $("signInEmail").value.trim();
      var password = $("signInPassword").value;
      if(!identifier || !password){
        self.setStatus("Preencha usuário ou e-mail e a senha.");
        return;
      }
      self.signIn(identifier, password);
    });

    $("signUpForm").addEventListener("submit", function(ev){
      ev.preventDefault();
      var username = $("signUpUsername").value.trim();
      var email = $("signUpEmail").value.trim();
      var password = $("signUpPassword").value;
      var password2 = $("signUpPassword2").value;
      if(!self.validUsername(username)){
        self.setStatus("Escolha um nome de usuário de 3 a 20 caracteres: letras, números, ponto, hífen ou _ (sem espaços). Ex.: Dark");
        return;
      }
      if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){
        self.setStatus("Esse e-mail não parece válido — confira e tente de novo.");
        return;
      }
      if(password.length < 6){
        self.setStatus("A senha precisa ter pelo menos 6 caracteres.");
        return;
      }
      if(password !== password2){
        self.setStatus("As senhas não conferem — digite a mesma senha nos dois campos.");
        return;
      }
      self.signUp(username, email, password);
    });
  }
};
