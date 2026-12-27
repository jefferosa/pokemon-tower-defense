/* Verificação de atualização ao abrir (navegador).
   No aplicativo Android quem verifica é a tela nativa, por isso aqui
   a checagem é pulada quando o agente do app é detectado. */
(function () {
  "use strict";
  if (/PokemonTowerDefenseApp\//.test(navigator.userAgent || "")) return;
  if (!window.fetch) return;

  var KEY = "pokemon-tower-defense-content-version";

  function knownVersion() {
    try {
      var v = parseInt(localStorage.getItem(KEY), 10);
      return isNaN(v) ? 0 : v;
    } catch (e) { return 0; }
  }
  function saveVersion(v) {
    try { localStorage.setItem(KEY, String(v)); } catch (e) {}
  }

  function showUpdate(info) {
    if (document.getElementById("updateOverlay")) return;
    var overlay = document.createElement("div");
    overlay.id = "updateOverlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.style.cssText = "position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(6,18,44,.92);font-family:inherit";
    var card = document.createElement("div");
    card.style.cssText = "max-width:420px;width:100%;background:#123a7a;color:#fff;border-radius:20px;padding:24px;text-align:center;box-shadow:0 18px 50px rgba(0,0,0,.45)";
    var title = document.createElement("h2");
    title.textContent = "Nova atualização disponível";
    title.style.cssText = "margin:0 0 8px;font-size:24px";
    var version = document.createElement("p");
    version.textContent = "Versão " + (info.contentVersionName || info.contentVersion);
    version.style.cssText = "margin:0 0 12px;opacity:.85;font-weight:700";
    var changes = document.createElement("p");
    changes.textContent = info.changelog || "Melhorias e correções no jogo.";
    changes.style.cssText = "margin:0 0 20px;line-height:1.45;white-space:pre-line";
    var updateBtn = document.createElement("button");
    updateBtn.type = "button";
    updateBtn.textContent = "Atualizar agora";
    updateBtn.style.cssText = "display:block;width:100%;border:0;border-radius:14px;padding:14px;background:#35c759;color:#fff;font-size:17px;font-weight:900;cursor:pointer";
    updateBtn.addEventListener("click", function () {
      updateBtn.disabled = true;
      updateBtn.textContent = "Atualizando…";
      saveVersion(info.contentVersion);
      var url = new URL(window.location.href);
      url.searchParams.set("v", String(info.contentVersion));
      url.searchParams.set("t", String(Date.now()));
      window.location.replace(url.toString());
    });
    card.appendChild(title);
    card.appendChild(version);
    card.appendChild(changes);
    card.appendChild(updateBtn);
    if (!info.mandatory) {
      var laterBtn = document.createElement("button");
      laterBtn.type = "button";
      laterBtn.textContent = "Depois";
      laterBtn.style.cssText = "display:block;width:100%;margin-top:10px;border:2px solid rgba(255,255,255,.55);border-radius:14px;padding:12px;background:transparent;color:#fff;font-size:16px;font-weight:800;cursor:pointer";
      laterBtn.addEventListener("click", function () { overlay.remove(); });
      card.appendChild(laterBtn);
    }
    overlay.appendChild(card);
    document.body.appendChild(overlay);
  }

  function check() {
    var url = new URL("version.json", window.location.href);
    url.searchParams.set("t", String(Date.now()));
    fetch(url.toString(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("version"); return r.json(); })
      .then(function (info) {
        var published = parseInt(info && info.contentVersion, 10);
        if (isNaN(published)) return;
        var known = knownVersion();
        var embedded = parseInt(window.GAME_CONTENT_VERSION, 10) || 0;
        if (published > embedded || published > known) { showUpdate(info); return; }
        saveVersion(published);
      })
      .catch(function () { /* sem rede: o jogo mostra o próprio aviso */ });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", check);
  } else {
    check();
  }
})();
