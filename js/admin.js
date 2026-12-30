/* Conta ADM (testes do dono): NÃO há botão nem opção de ADM na
   interface. O ADM vale só numa conta SEPARADA do dono: se o nome de
   usuário logado estiver em GAME_CONFIG.adminUsernames (ou o e-mail
   em adminEmails), a conta já entra automaticamente com recursos
   infinitos, tudo desbloqueado e todas as fases liberadas. A conta
   pessoal do dono não é ADM e joga/grava normalmente.
   Qualquer outra conta joga normal, sem acesso nem sinal de ADM.
   Não há senha/segredo no código: a identificação é o e-mail da
   sessão autenticada. (Limite honesto: o jogo é 100% cliente e o
   código é público — a proteção prática é que só a sessão da conta
   dele ativa o ADM e o save de cada conta é separado por RLS.)
   Proteção do progresso real: ao ativar, guarda um retrato do save
   real e bloqueia autosave local + nuvem; sair da conta ou recarregar
   restaura o progresso real exatamente como estava. Ou seja, na conta
   ADM ele testa tudo sem gravar por cima — e o progresso real fica
   preservado, mas congelado enquanto essa conta for a ADM. */

var ADMIN={enabled:false,snapshot:null};
var ADMIN_INFINITE=999999;

function isAdminAccount(){
  if(!window.Account||!Account.user)return false;
  var username=Account.username?Account.username():null;
  if(username&&(GAME_CONFIG.adminUsernames||[]).some(function(u){
    return String(u).toLowerCase()===String(username).toLowerCase();
  }))return true;
  var email=Account.user.email;
  if(!email)return false;
  return (GAME_CONFIG.adminEmails||[]).some(function(e){
    return String(e).toLowerCase()===String(email).toLowerCase();
  });
}
function adminApply(){
  META.coins=ADMIN_INFINITE;
  META.gems=ADMIN_INFINITE;
  ensureCores();CORE_ELEMENTS.forEach(function(el){META.cores[el]=ADMIN_INFINITE;});META.coreChoiceChests=ADMIN_INFINITE;
  META.cards.forEach(function(c,idx){
    c.unlocked=true;c.level=COLLECTION_MAX;c.copies=Math.max(c.copies,999);
    /* Carta com talentos: 4 fileiras liberadas p/ testar alternar lados. */
    if(speciesHasTalents(idx))c.talents={1:"left",2:"left",3:"left",4:"left"};
  });
  HEROES.forEach(function(h){
    var st=META.heroes[h.id];
    st.unlocked=true;st.level=COLLECTION_MAX;st.copies=Math.max(st.copies,999);
    if(h.rarity==="lendario")st.pieces=100;
    st.skills=botHeroSkills(h,COLLECTION_MAX);
  });
  unlockedUpTo=PHASES.length-1;
  /* ADM testa todas as arenas/cartas, inclusive prestígio acima da
     Liga (Arena 13; snapshot restaura o real). */
  META.pvp={trophies:arenaByNumber(13).trophies,wins:0,losses:0,
    best:arenaByNumber(13).trophies};
  /* ADM testa equipamentos/passe: conjunto lendário equipado e
     passe cheio (snapshot restaura o save real ao sair). */
  ensureProgression();
  ["weapon","armor","accessory"].forEach(function(slot){
    var it=grantEquipment(makeEquipment(slot,"lendario",99));
    equipItem(META.heroId,it.uid);
  });
  META.battlePass.xp=99999;
  /* ADM testa andares altos do cooperativo (snapshot restaura). */
  if(window.ensureCoop){ensureCoop();META.coop.unlocked=Math.max(META.coop.unlocked,30);}
}
/* Chamado após carregar o save da conta (auth.js): só a conta ADM
   ativa, automaticamente e sem botão. */
function maybeEnableAdmin(){
  if(ADMIN.enabled||!isAdminAccount())return false;
  ADMIN.snapshot=exportSave();
  ADMIN.enabled=true;
  adminApply();
  renderMeta();
  toast("🛠️ ADM de testes · progresso real guardado");
  return true;
}
/* Restaura o progresso real (sair da conta / portão de login). */
function adminRestoreIfNeeded(){
  if(!ADMIN.enabled)return;
  var snapshot=ADMIN.snapshot;
  ADMIN.enabled=false;
  ADMIN.snapshot=null;
  if(snapshot){try{importSave(snapshot);}catch(e){}}
}
