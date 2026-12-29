/* Amigos 👥: lista de amigos, busca pelo nome escolhido no início
   do jogo (display_name) ou pelo usuário, pedidos com
   aceitar/recusar, quem está online (presence) e convite em tempo
   real para jogar o Cooperativo junto e desafio de PvP
   amistoso (sem troféus) entre amigos.
   Privacidade: a busca e a lista vêm das funções search_players /
   my_friends do Supabase (supabase/setup.sql), que devolvem só nome
   de exibição, usuário, troféus e arena — nunca o e-mail de outro
   jogador. Se o SQL ainda não foi rodado, a tela avisa e nada trava. */
var Friends={
  list:[],          /* my_friends(): friend|incoming|outgoing */
  results:[],       /* search_players() */
  online:{},        /* userId -> perfil de presença */
  channel:null,
  channelReady:false,
  loaded:false,
  unavailable:false,/* SQL de amigos ainda não rodado no Supabase */
  inviteFloor:null, /* andar aguardando escolha de amigo */
  pendingInvite:null,/* convite recebido aguardando resposta */
  inviteTimer:null,
  pendingChallenge:null,/* desafio amistoso aguardando resposta */
  challengeTimer:null,

  me:function(){
    return (window.Account&&Account.user)?Account.user.id:null;
  },
  esc:function(t){
    return String(t==null?"":t).replace(/[&<>"']/g,function(c){
      return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];
    });
  },
  relationOf:function(userId){
    var found=null;
    this.list.forEach(function(f){if(f.user_id===userId)found=f;});
    return found;
  },
  accepted:function(){
    return this.list.filter(function(f){return f.direction==="friend";});
  },
  isOnline:function(userId){return !!this.online[userId];},

  /* ----- sessão / presença / convites ----- */
  onSession:function(){
    this.stopChannel();
    this.list=[]; this.results=[]; this.loaded=false;
    this.pendingChallenge=null;
    clearInterval(this.challengeTimer); this.challengeTimer=null;
    this.unavailable=false; this.online={};
    if(this.me()){
      this.startChannel();
      this.refresh();
      if(window.Account&&Account.syncPublicStats)Account.syncPublicStats();
    }
    this.render();
  },
  startChannel:function(){
    var client=window.Account&&Account.client, me=this.me(), self=this;
    if(!client||!me||this.channel)return;
    try{
      var ch=client.channel("friends-v1",{config:{presence:{key:me}}});
      this.channel=ch;
      ch.on("presence",{event:"sync"},function(){self.onPresenceSync();});
      ch.on("broadcast",{event:"coop-invite"},function(msg){
        self.onCoopInvite(msg&&msg.payload);
      });
      ch.on("broadcast",{event:"coop-invite-decline"},function(msg){
        var p=msg&&msg.payload;
        if(p&&p.to===self.me()&&window.COOP)COOP.onFriendInviteDeclined(p);
      });
      ch.on("broadcast",{event:"pvp-challenge"},function(msg){
        self.onPvpChallenge(msg&&msg.payload);
      });
      ch.on("broadcast",{event:"pvp-challenge-decline"},function(msg){
        var p=msg&&msg.payload;
        if(p&&p.to===self.me()&&window.PVP)PVP.onChallengeDeclined(p);
      });
      ch.on("broadcast",{event:"pvp-challenge-cancel"},function(msg){
        self.onPvpChallengeCancel(msg&&msg.payload);
      });
      ch.subscribe(function(status){
        if(status==="SUBSCRIBED"){
          self.channelReady=true;
          ch.track({userId:me,
            name:Account.displayName(),
            username:Account.username()||"",
            trophies:(typeof pvpTrophies==="function")?pvpTrophies():0,
            arena:(typeof currentArena==="function")?currentArena().n:1});
          self.onPresenceSync();
        }
      });
    }catch(e){this.channel=null;}
  },
  stopChannel:function(){
    if(this.channel&&window.Account&&Account.client){
      try{Account.client.removeChannel(this.channel);}catch(e){}
    }
    this.channel=null; this.channelReady=false;
  },
  onPresenceSync:function(){
    if(!this.channel)return;
    var state=this.channel.presenceState()||{}, online={};
    Object.keys(state).forEach(function(key){
      (state[key]||[]).forEach(function(entry){
        if(entry&&entry.userId)online[entry.userId]=entry;
      });
    });
    this.online=online;
    this.render();
    if(window.PhaseModal&&PhaseModal.isOpen()&&PhaseModal.mode==="coop")
      PhaseModal.render();
  },

  /* ----- dados (Supabase) ----- */
  refresh:function(done){
    var client=window.Account&&Account.client, self=this;
    if(!client||!this.me()){if(done)done(false);return;}
    client.rpc("my_friends").then(function(res){
      if(res.error){
        self.unavailable=true; self.loaded=true;
        self.render();
        if(done)done(false);
        return;
      }
      self.unavailable=false; self.loaded=true;
      self.list=res.data||[];
      self.render();
      self.updateBadge();
      if(done)done(true);
    },function(){
      self.unavailable=true; self.loaded=true; self.render();
      if(done)done(false);
    });
  },
  search:function(query){
    var client=window.Account&&Account.client, self=this;
    query=String(query||"").trim();
    if(query.length<2){
      toast("🔎 Digite pelo menos 2 letras do nome do treinador.");
      return;
    }
    if(!client||!this.me())return;
    var box=$("friendsResults");
    if(box)box.innerHTML='<p class="friends-note">Procurando “'+
      this.esc(query)+'”…</p>';
    client.rpc("search_players",{p_query:query}).then(function(res){
      if(res.error){
        self.unavailable=true; self.results=[]; self.render();
        return;
      }
      self.unavailable=false;
      self.results=res.data||[];
      self.render();
    },function(){
      self.unavailable=true; self.results=[]; self.render();
    });
  },
  add:function(userId){
    var client=window.Account&&Account.client, me=this.me(), self=this;
    if(!client||!me||!userId||userId===me)return;
    var rel=this.relationOf(userId);
    if(rel){
      if(rel.direction==="incoming"){this.accept(userId);return;}
      toast(rel.direction==="friend"
        ?"👥 Vocês já são amigos!"
        :"⏳ Pedido já enviado — aguardando a resposta.");
      return;
    }
    client.from("friendships").insert({
      requester_id:me,addressee_id:userId,status:"pending"
    }).then(function(res){
      if(res.error){
        toast("Não consegui enviar o pedido ("+res.error.message+").");
        return;
      }
      toast("👥 Pedido de amizade enviado!");
      self.refresh();
    });
  },
  accept:function(userId){
    var client=window.Account&&Account.client, me=this.me(), self=this;
    if(!client||!me||!userId)return;
    client.from("friendships").update({status:"accepted"})
      .eq("requester_id",userId).eq("addressee_id",me)
      .then(function(res){
        if(res.error){
          toast("Não consegui aceitar ("+res.error.message+").");
          return;
        }
        /* Se os dois tinham pedido um ao outro, apaga o duplicado. */
        client.from("friendships").delete()
          .eq("requester_id",me).eq("addressee_id",userId)
          .then(function(){self.refresh();});
        toast("🎉 Agora vocês são amigos!");
        self.refresh();
      });
  },
  remove:function(userId){
    var client=window.Account&&Account.client, me=this.me(), self=this;
    if(!client||!me||!userId)return;
    /* Recusar, cancelar ou remover: apaga a relação dos dois lados. */
    client.from("friendships").delete()
      .or("and(requester_id.eq."+me+",addressee_id.eq."+userId+"),"+
          "and(requester_id.eq."+userId+",addressee_id.eq."+me+")")
      .then(function(res){
        if(res.error){
          toast("Não consegui remover ("+res.error.message+").");
          return;
        }
        self.refresh();
      });
  },
  updateBadge:function(){
    var incoming=this.list.filter(function(f){
      return f.direction==="incoming";
    }).length;
    var badge=$("friendsBadge");
    if(badge){
      badge.textContent=incoming;
      badge.classList.toggle("hidden",!incoming);
    }
    /* Selo do botão Menu do hub soma pedidos de amizade pendentes. */
    if(window.updateHomeBadges)updateHomeBadges();
  },

  /* ----- convite para o Cooperativo ----- */
  openInvitePicker:function(floor){
    this.inviteFloor=floor;
    var self=this;
    this.refresh(function(){self.renderInvitePicker();});
    this.renderInvitePicker();
    $("friendInviteOverlay").classList.add("show");
  },
  closeInvitePicker:function(){
    $("friendInviteOverlay").classList.remove("show");
    this.inviteFloor=null;
  },
  renderInvitePicker:function(){
    var box=$("friendInviteBody");
    if(!box)return;
    var floor=this.inviteFloor;
    var friends=this.accepted();
    var html='<h2>👥 Convidar amigo</h2>'+
      '<p class="friends-note">Quem aceitar entra com você no <b>'+
      this.esc(coopFloorLabel(floor))+'</b> do Cooperativo, no lote de '+
      'cima do mapa único. O convite vale por 30 segundos.</p>';
    if(this.unavailable){
      html+='<p class="friends-note">⚠️ Amigos ainda não estão ativos '+
        'neste servidor. Use <b>Buscar aleatório</b> por enquanto — '+
        'um bot aliado entra se ninguém aparecer.</p>';
    }else if(!friends.length){
      html+='<p class="friends-note">Você ainda não tem amigos na '+
        'lista. Adicione alguém na tela <b>Amigos</b> do início, '+
        'pesquisando pelo nome escolhido no jogo.</p>';
    }else{
      html+=friends.map(function(f){
        var online=Friends.isOnline(f.user_id);
        return '<div class="friend-row">'+
          '<span class="friend-dot'+(online?" on":"")+'" aria-hidden="true"></span>'+
          '<span class="friend-main"><b>'+Friends.esc(f.display_name)+'</b>'+
          '<small>@'+Friends.esc(f.username)+' · 🏆 '+
          formatNumber(f.pvp_trophies||0)+' · Arena '+(f.arena||1)+
          (online?" · 🟢 online":" · ⚪ offline")+'</small></span>'+
          '<button type="button" class="btn green small friend-action" '+
          'data-invite-friend="'+f.user_id+'"'+(online?"":" disabled")+'>'+
          (online?"🤝 Convidar":"Offline")+'</button></div>';
      }).join("");
    }
    html+='<button type="button" class="btn secondary" id="friendInviteRandomBtn">'+
      '🔎 Buscar aleatório neste andar</button>'+
      '<button type="button" class="btn secondary" id="friendInviteCloseBtn">'+
      'Voltar</button>';
    box.innerHTML=html;
    box.querySelectorAll("[data-invite-friend]").forEach(function(b){
      b.addEventListener("click",function(){
        var friend=Friends.relationOf(b.getAttribute("data-invite-friend"));
        Friends.closeInvitePicker();
        if(friend&&window.COOP)COOP.startFriendInvite(floor,friend);
      });
    });
    var randomBtn=$("friendInviteRandomBtn");
    if(randomBtn)randomBtn.addEventListener("click",function(){
      Friends.closeInvitePicker();
      if(window.PhaseModal)PhaseModal.close();
      COOP.startSearch(floor);
    });
    var closeBtn=$("friendInviteCloseBtn");
    if(closeBtn)closeBtn.addEventListener("click",function(){
      Friends.closeInvitePicker();
    });
  },
  sendCoopInvite:function(payload){
    if(!this.channel||!this.channelReady)return false;
    try{
      this.channel.send({type:"broadcast",event:"coop-invite",payload:payload});
      return true;
    }catch(e){return false;}
  },
  declineCoopInvite:function(payload,reason){
    if(!this.channel||!payload)return;
    try{
      this.channel.send({type:"broadcast",event:"coop-invite-decline",
        payload:{to:payload.from&&payload.from.userId,
          inviteId:payload.inviteId,reason:reason||"declined"}});
    }catch(e){}
  },
  onCoopInvite:function(payload){
    if(!payload||payload.to!==this.me())return;
    if(payload.expiresAt&&Date.now()>payload.expiresAt)return;
    /* Convite reenviado pelo anfitrião: não reabre nem duplica. */
    if(this.pendingInvite&&payload.inviteId&&
       this.pendingInvite.inviteId===payload.inviteId){
      this.pendingInvite.expiresAt=payload.expiresAt;
      return;
    }
    if(window.G&&G.active)return; /* já em batalha: não interrompe */
    if(window.COOP&&COOP.state!=="idle"&&COOP.state!=="finished")return;
    if(this.pendingChallenge)return; /* um convite por vez */
    this.pendingInvite=payload;
    var floor=payload.floor;
    var locked=coopIsInfinite(floor)?!coopInfiniteUnlocked()
      :floor>ensureCoop().unlocked;
    var box=$("friendInviteBody");
    if(!box)return;
    box.innerHTML='<h2>🤝 Convite cooperativo</h2>'+
      '<p class="friends-note"><b>'+this.esc(payload.from.name)+'</b> '+
      '(@'+this.esc(payload.from.username||"")+') chamou você para '+
      'defender o portão no <b>'+this.esc(coopFloorLabel(floor))+
      '</b> do Cooperativo.'+
      (locked?'<br>🔒 Esse andar ainda está bloqueado para você — '+
        'vença os andares anteriores para liberar.':
        '<br>Vocês jogam no mesmo mapa, com ❤️❤️❤️ juntos e mana dividida.')+
      '<br><span id="friendInviteCountdown"></span></p>'+
      '<button type="button" class="btn green" id="friendInviteAcceptBtn"'+
      (locked?" disabled":"")+'>✅ Aceitar e jogar</button>'+
      '<button type="button" class="btn secondary" id="friendInviteDeclineBtn">'+
      'Agora não</button>';
    $("friendInviteOverlay").classList.add("show");
    var self=this;
    var tick=function(){
      var left=Math.max(0,Math.ceil(((payload.expiresAt||0)-Date.now())/1000));
      var el=$("friendInviteCountdown");
      if(el)el.textContent="⏳ O convite expira em "+left+"s.";
      if(left<=0){
        clearInterval(self.inviteTimer); self.inviteTimer=null;
        if(self.pendingInvite===payload){
          self.pendingInvite=null;
          $("friendInviteOverlay").classList.remove("show");
          self.declineCoopInvite(payload,"expired");
        }
      }
    };
    clearInterval(this.inviteTimer);
    this.inviteTimer=setInterval(tick,250); tick();
    var acceptBtn=$("friendInviteAcceptBtn");
    if(acceptBtn)acceptBtn.addEventListener("click",function(){
      clearInterval(self.inviteTimer); self.inviteTimer=null;
      self.pendingInvite=null;
      $("friendInviteOverlay").classList.remove("show");
      if(window.PhaseModal)PhaseModal.close();
      if(window.COOP)COOP.acceptFriendInvite(payload);
    });
    var declineBtn=$("friendInviteDeclineBtn");
    if(declineBtn)declineBtn.addEventListener("click",function(){
      clearInterval(self.inviteTimer); self.inviteTimer=null;
      self.pendingInvite=null;
      $("friendInviteOverlay").classList.remove("show");
      self.declineCoopInvite(payload,"declined");
    });
  },

  /* ----- desafio de PvP amistoso ----- */
  sendPvpChallenge:function(payload){
    if(!this.channel||!this.channelReady)return false;
    try{
      this.channel.send({type:"broadcast",event:"pvp-challenge",
        payload:payload});
      return true;
    }catch(e){return false;}
  },
  declinePvpChallenge:function(payload,reason){
    if(!this.channel||!payload)return;
    try{
      this.channel.send({type:"broadcast",
        event:"pvp-challenge-decline",
        payload:{to:payload.from&&payload.from.userId,
          inviteId:payload.inviteId,reason:reason||"declined"}});
    }catch(e){}
  },
  sendPvpChallengeCancel:function(payload){
    if(!this.channel||!payload)return false;
    try{
      this.channel.send({type:"broadcast",
        event:"pvp-challenge-cancel",payload:payload});
      return true;
    }catch(e){return false;}
  },
  closeChallengeOverlay:function(){
    clearInterval(this.challengeTimer); this.challengeTimer=null;
    this.pendingChallenge=null;
    var ov=$("friendInviteOverlay");
    if(ov)ov.classList.remove("show");
  },
  onPvpChallengeCancel:function(payload){
    if(!payload||payload.to!==this.me())return;
    if(!this.pendingChallenge||
       this.pendingChallenge.inviteId!==payload.inviteId)return;
    var name=(payload.from&&payload.from.name)||"Seu amigo";
    this.closeChallengeOverlay();
    toast("👥 "+name+" cancelou o desafio amistoso.");
  },
  onPvpChallenge:function(payload){
    if(!payload||payload.to!==this.me()||!payload.host)return;
    if(payload.expiresAt&&Date.now()>payload.expiresAt)return;
    /* Desafio reenviado: não reabre nem duplica. */
    if(this.pendingChallenge&&payload.inviteId&&
       this.pendingChallenge.inviteId===payload.inviteId){
      this.pendingChallenge.expiresAt=payload.expiresAt;
      return;
    }
    /* Em partida/busca ou com outro convite na tela: recusa como
       ocupado na hora, sem interromper nem travar quem desafiou. */
    var busy=(window.G&&G.active)||this.pendingInvite||
      this.pendingChallenge||
      (window.PVP&&PVP.busyForChallenge&&PVP.busyForChallenge());
    if(busy){this.declinePvpChallenge(payload,"busy");return;}
    this.pendingChallenge=payload;
    var myArena=(typeof currentArena==="function")?currentArena().n:1;
    var matchArena=Math.min(myArena,payload.host.arena||1);
    var deckOk=window.META&&META.deck&&META.deck.length>=5;
    var box=$("friendInviteBody");
    if(!box){this.pendingChallenge=null;return;}
    box.innerHTML='<h2>⚔️ Desafio amistoso</h2>'+
      '<p class="friends-note"><b>'+this.esc(payload.from.name)+'</b> '+
      '(@'+this.esc(payload.from.username||"")+') '+
      (payload.rematch?"pediu <b>revanche</b>":"desafiou você")+
      ' para uma <b>batalha PvP amistosa</b>.'+
      '<br>🤝 <b>Sem troféus</b> — não conta para a ranqueada nem '+
      'para a Trilha, e não paga recompensa.'+
      '<br>Monstros e chefes na <b>Arena '+matchArena+'</b> '+
      '(a menor dos dois). Você entra com seu <b>Deck '+
      ((window.META?META.activeDeck:0)+1)+' ativo</b>.'+
      (deckOk?"":'<br>⚠️ Seu deck ativo está incompleto — '+
        'complete 5 cartas na Coleção para aceitar.')+
      '<br><span id="friendChallengeCountdown"></span></p>'+
      '<button type="button" class="btn green" '+
      'id="friendChallengeAcceptBtn"'+(deckOk?"":" disabled")+
      '>✅ Aceitar desafio</button>'+
      '<button type="button" class="btn secondary" '+
      'id="friendChallengeDeclineBtn">Agora não</button>';
    $("friendInviteOverlay").classList.add("show");
    var self=this;
    var tick=function(){
      var left=Math.max(0,Math.ceil(
        ((payload.expiresAt||0)-Date.now())/1000));
      var el=$("friendChallengeCountdown");
      if(el)el.textContent="⏳ O desafio expira em "+left+"s.";
      if(left<=0&&self.pendingChallenge===payload){
        self.closeChallengeOverlay();
        self.declinePvpChallenge(payload,"expired");
      }
    };
    clearInterval(this.challengeTimer);
    this.challengeTimer=setInterval(tick,250); tick();
    var acceptBtn=$("friendChallengeAcceptBtn");
    if(acceptBtn)acceptBtn.addEventListener("click",function(){
      self.closeChallengeOverlay();
      if(window.PhaseModal)PhaseModal.close();
      if(window.PVP)PVP.acceptFriendlyChallenge(payload);
    });
    var declineBtn=$("friendChallengeDeclineBtn");
    if(declineBtn)declineBtn.addEventListener("click",function(){
      self.closeChallengeOverlay();
      self.declinePvpChallenge(payload,"declined");
    });
  },

  /* ----- tela de Amigos ----- */
  rowHTML:function(f,actions){
    var online=this.isOnline(f.user_id);
    return '<div class="friend-row">'+
      '<span class="friend-dot'+(online?" on":"")+'" aria-hidden="true"></span>'+
      '<span class="friend-main"><b>'+this.esc(f.display_name)+'</b>'+
      '<small>@'+this.esc(f.username)+' · 🏆 '+
      formatNumber(f.pvp_trophies||0)+' · Arena '+(f.arena||1)+
      (online?" · 🟢 online":" · ⚪ offline")+'</small></span>'+
      actions+'</div>';
  },
  render:function(){
    var box=$("friendsBody");
    if(!box)return;
    var html="";
    if(!this.me()){
      html='<p class="friends-note">Entre na sua conta para ver amigos.</p>';
    }else if(this.unavailable){
      html='<p class="friends-note">⚠️ A lista de amigos ainda não '+
        'está ativa neste servidor. O resto do jogo funciona normal — '+
        'tente de novo mais tarde.</p>';
    }else if(!this.loaded){
      html='<p class="friends-note">Carregando seus amigos…</p>';
    }else{
      var incoming=this.list.filter(function(f){return f.direction==="incoming";});
      var outgoing=this.list.filter(function(f){return f.direction==="outgoing";});
      var friends=this.accepted();
      if(incoming.length){
        html+='<h3 class="friends-head">📩 Pedidos recebidos</h3>'+
          incoming.map(function(f){
            return Friends.rowHTML(f,
              '<button type="button" class="btn green small friend-action" '+
              'data-friend-accept="'+f.user_id+'">Aceitar</button>'+
              '<button type="button" class="btn secondary small friend-action" '+
              'data-friend-remove="'+f.user_id+'">Recusar</button>');
          }).join("");
      }
      html+='<h3 class="friends-head">👥 Meus amigos ('+friends.length+')</h3>';
      html+=friends.length?friends.map(function(f){
        var online=Friends.isOnline(f.user_id);
        return Friends.rowHTML(f,
          '<button type="button" class="btn green small friend-action" '+
          'data-friend-challenge="'+f.user_id+'"'+
          (online?"":" disabled")+'>'+
          (online?"⚔️ Desafiar":"⚪ Offline")+'</button>'+
          '<button type="button" class="btn secondary small friend-action" '+
          'data-friend-remove="'+f.user_id+'">Remover</button>');
      }).join("")
        :'<p class="friends-note">Nenhum amigo ainda. Pesquise pelo '+
         '<b>nome escolhido no início do jogo</b> (ou pelo usuário) '+
         'aqui em cima e envie um pedido.</p>';
      if(outgoing.length){
        html+='<h3 class="friends-head">⏳ Pedidos enviados</h3>'+
          outgoing.map(function(f){
            return Friends.rowHTML(f,
              '<button type="button" class="btn secondary small friend-action" '+
              'data-friend-remove="'+f.user_id+'">Cancelar</button>');
          }).join("");
      }
    }
    box.innerHTML=html;
    var results=$("friendsResults");
    if(results){
      if(this.unavailable){
        results.innerHTML="";
      }else if(this.results.length){
        results.innerHTML='<h3 class="friends-head">🔎 Resultados</h3>'+
          this.results.map(function(f){
            var rel=Friends.relationOf(f.user_id);
            var action;
            if(rel&&rel.direction==="friend")
              action='<span class="friend-tag">✓ amigo</span>';
            else if(rel&&rel.direction==="outgoing")
              action='<span class="friend-tag">⏳ pedido enviado</span>';
            else if(rel&&rel.direction==="incoming")
              action='<button type="button" class="btn green small friend-action" '+
                'data-friend-accept="'+f.user_id+'">Aceitar pedido</button>';
            else
              action='<button type="button" class="btn green small friend-action" '+
                'data-friend-add="'+f.user_id+'">＋ Adicionar</button>';
            return Friends.rowHTML(f,action);
          }).join("");
      }else if(results.dataset&&results.dataset.searched){
        results.innerHTML='<p class="friends-note">Nenhum treinador '+
          'com esse nome. Confira a escrita do nome escolhido no jogo.</p>';
      }
    }
    var bind=function(attr,fn){
      document.querySelectorAll("["+attr+"]").forEach(function(b){
        b.addEventListener("click",function(){
          fn(b.getAttribute(attr));
        });
      });
    };
    bind("data-friend-challenge",function(id){
      var friend=Friends.relationOf(id);
      if(!friend)return;
      if(!Friends.isOnline(id)){
        toast("⚪ "+friend.display_name+" está offline — o desafio "+
          "amistoso precisa do amigo online.");
        return;
      }
      /* Preparação: escolhe o deck antes de enviar o desafio. */
      if(window.PhaseModal)PhaseModal.openFriendly(friend);
      else if(window.PVP)PVP.startFriendlyChallenge(friend);
    });
    bind("data-friend-add",function(id){Friends.add(id);});
    bind("data-friend-accept",function(id){Friends.accept(id);});
    bind("data-friend-remove",function(id){Friends.remove(id);});
    this.updateBadge();
  },
  bindUi:function(){
    var searchBtn=$("friendsSearchBtn"), input=$("friendsSearchInput");
    var doSearch=function(){
      var results=$("friendsResults");
      if(results)results.dataset.searched="1";
      Friends.search(input?input.value:"");
    };
    if(searchBtn)searchBtn.addEventListener("click",doSearch);
    if(input)input.addEventListener("keydown",function(ev){
      if(ev.key==="Enter"){ev.preventDefault();doSearch();}
    });
    var overlay=$("friendInviteOverlay");
    if(overlay)overlay.addEventListener("click",function(ev){
      if(ev.target===overlay&&!Friends.pendingInvite&&
         !Friends.pendingChallenge)
        Friends.closeInvitePicker();
    });
  }
};
Friends.bindUi();
