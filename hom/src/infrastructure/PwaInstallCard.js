/**
 * Systekna PwaInstallCard — Injeta "Instalar no celular" e "Atualizar aplicativo" em Configurações
 */
(function (global) {
  'use strict';
  var deferredPrompt = null;
  global.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredPrompt = e; });

  function isStandalone() {
    return (global.matchMedia && global.matchMedia('(display-mode: standalone)').matches) || global.navigator.standalone === true;
  }
  function isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent || ''); }

  async function doInstall(statusEl) {
    if (isStandalone()) { statusEl.textContent = 'Aplicativo já instalado neste aparelho.'; return; }
    if (deferredPrompt) {
      deferredPrompt.prompt();
      var c = await deferredPrompt.userChoice;
      deferredPrompt = null;
      statusEl.textContent = (c && c.outcome === 'accepted') ? 'Instalação iniciada!' : 'Instalação cancelada.';
      return;
    }
    statusEl.textContent = isIOS()
      ? 'No iPhone/iPad: toque em Compartilhar e escolha "Adicionar à Tela de Início".'
      : 'Abra o menu do navegador (⋮) e toque em "Instalar app".';
  }

  async function doUpdate(statusEl) {
    statusEl.textContent = 'Atualizando aplicativo…';
    try {
      if ('caches' in global) {
        var ks = await caches.keys();
        await Promise.all(ks.map(function (k) { return caches.delete(k); }));
      }
      if ('serviceWorker' in navigator) {
        var rs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(rs.map(function (r) { return r.update().catch(function () {}); }));
      }
    } catch (e) {}
    setTimeout(function () { global.location.reload(); }, 300);
  }

  function buildCard() {
    var box = document.createElement('section');
    box.id = 'stkPwaSettingsCard';
    box.className = 'card';
    box.style.cssText = 'margin:14px 0;padding:16px;border-radius:16px;border:1px solid var(--border,var(--line,#2C3733));background:var(--surface,#171D1A);display:flex;flex-direction:column;gap:10px';
    box.innerHTML =
      '<div style="display:flex;align-items:center;gap:10px;font-weight:700;font-size:15px">' +
        '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>' +
        '<span>Aplicativo no Celular</span>' +
      '</div>' +
      '<p id="stkPwaStatus" style="margin:0;font-size:12.5px;opacity:.8">' + (isStandalone() ? 'Aplicativo instalado em modo tela cheia.' : 'Instale na tela inicial ou force a atualização para a última versão.') + '</p>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px">' +
        '<button type="button" id="stkPwaInstallBtn" class="btn pri" style="flex:1 1 140px;min-height:42px;border-radius:10px;cursor:pointer;font-weight:600">' + (isStandalone() ? 'Instalado' : 'Instalar no celular') + '</button>' +
        '<button type="button" id="stkPwaUpdateBtn" class="btn" style="flex:1 1 140px;min-height:42px;border-radius:10px;cursor:pointer;font-weight:600">Atualizar aplicativo</button>' +
      '</div>';
    var st = box.querySelector('#stkPwaStatus');
    box.querySelector('#stkPwaInstallBtn').onclick = function () { doInstall(st); };
    box.querySelector('#stkPwaUpdateBtn').onclick = function () { doUpdate(st); };
    return box;
  }

  function tryInject() {
    if (document.getElementById('stkPwaSettingsCard')) return;
    var target = document.querySelector('#view-config, #v-config, #v-configuracoes, [data-view="config"], [data-view="configuracoes"], .settings-view, .config-view');
    if (!target) {
      var headings = document.querySelectorAll('h1,h2,h3');
      for (var i = 0; i < headings.length; i++) {
        if (/configura/i.test(headings[i].textContent || '')) { target = headings[i].parentElement; break; }
      }
    }
    if (target) target.appendChild(buildCard());
  }

  var obs = new MutationObserver(tryInject);
  window.addEventListener('DOMContentLoaded', function () {
    tryInject();
    obs.observe(document.body, { childList: true, subtree: true });
  });
})(window);
