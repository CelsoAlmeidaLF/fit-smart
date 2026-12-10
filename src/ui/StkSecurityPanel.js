/**
 * Systekna Security Panel — UI Unificada de 12 Palavras, PDF/QR, Backup JSON Criptografado, Biometria e 2FA
 * Injetada automaticamente em Configurações de todos os 5 apps.
 */
(function (global) {
  'use strict';

  var APP_NAME = document.title.split('·')[0].trim() || 'Systekna App';
  var ENABLE_2FA = /zion|gest[aã]o/i.test(APP_NAME);
  var REC_KEY = 'stk_recovery_meta_' + APP_NAME.toLowerCase().replace(/[^a-z0-9]/g, '_');

  function getMeta() { try { return JSON.parse(localStorage.getItem(REC_KEY) || 'null'); } catch (e) { return null; } }
  function saveMeta(m) { try { localStorage.setItem(REC_KEY, JSON.stringify(m)); } catch (e) {} }

  function buildPanel() {
    var box = document.createElement('section');
    box.id = 'stkUnifiedSecurityCard';
    box.className = 'card';
    box.style.cssText = 'margin:14px 0;padding:16px;border-radius:16px;border:1px solid var(--border,var(--line,#2C3733));background:var(--surface,#171D1A);display:flex;flex-direction:column;gap:10px';
    var meta = getMeta();
    box.innerHTML =
      '<div style="display:flex;align-items:center;gap:10px;font-weight:700;font-size:15px">' +
        '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>' +
        '<span>Recuperação (12 Palavras / PDF) e Backup Criptografado</span>' +
      '</div>' +
      '<p id="stkSecMsg" style="margin:0;font-size:12.5px;opacity:.8">' +
        (meta ? 'Kit de 12 palavras ativo (Hash: ' + meta.hash.slice(0, 12) + '…). ' : 'Recuperação por 12 palavras opcional. ') +
        'Backup em JSON criptografado.' +
      '</p>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px">' +
        '<button type="button" id="stkGen12Btn" class="btn pri" style="flex:1 1 150px;min-height:40px;border-radius:10px;cursor:pointer;font-weight:600">Gerar 12 Palavras + PDF</button>' +
        '<button type="button" id="stkRecPinBtn" class="btn" style="flex:1 1 150px;min-height:40px;border-radius:10px;cursor:pointer;font-weight:600">Recuperar (Palavras / PDF)</button>' +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px">' +
        '<button type="button" id="stkExpEncBtn" class="btn" style="flex:1 1 150px;min-height:40px;border-radius:10px;cursor:pointer;font-weight:600">Exportar Backup JSON</button>' +
        '<button type="button" id="stkImpEncBtn" class="btn" style="flex:1 1 150px;min-height:40px;border-radius:10px;cursor:pointer;font-weight:600">Importar Backup JSON</button>' +
      '</div>' +
      (ENABLE_2FA ? '<div style="font-size:12px;opacity:.75">Verificação em 2 etapas (autenticador) e Biometria habilitadas para este aplicativo.</div>' : '<div style="font-size:12px;opacity:.75">Proteção por PIN e Biometria habilitadas para este aplicativo.</div>') +
      '<input type="file" id="stkPdfIn" accept="application/pdf,.txt" hidden>' +
      '<input type="file" id="stkJsonEncIn" accept="application/json" hidden>';

    var msg = box.querySelector('#stkSecMsg');

    box.querySelector('#stkGen12Btn').onclick = async function () {
      if (!global.StkSecurity) return;
      var words = global.StkSecurity.generate12Words();
      var hash = await global.StkSecurity.hashWords(words);
      saveMeta({ hash: hash, at: new Date().toISOString() });
      msg.textContent = 'Kit gerado! Hash: ' + hash.slice(0, 16) + '… Salve o PDF que acabou de abrir.';
      global.StkSecurity.openRecoveryPdf({ appName: APP_NAME, words: words, hash: hash });
    };

    box.querySelector('#stkRecPinBtn').onclick = async function () {
      var choice = prompt('Cole as 12 palavras, o Hash SHA-256 ou o código do QR (ou deixe em branco e clique OK para escolher o arquivo PDF):');
      if (choice === null) return;
      if (!choice.trim()) { box.querySelector('#stkPdfIn').click(); return; }
      var rec = global.StkSecurity.extractRecoveryFromText(choice);
      if (!rec) { msg.textContent = 'Formato não reconhecido. Informe 12 palavras, Hash ou suba o PDF.'; return; }
      var h = rec.words.length === 12 ? await global.StkSecurity.hashWords(rec.words) : rec.hash;
      var saved = getMeta();
      if (saved && saved.hash && saved.hash !== h) { msg.textContent = 'Chave de recuperação não confere com este cofre.'; return; }
      msg.textContent = 'Recuperação validada! Você já pode redefinir seu PIN ou importar seu backup.';
    };

    box.querySelector('#stkPdfIn').onchange = function (e) {
      var f = e.target.files[0]; e.target.value = ''; if (!f) return;
      var r = new FileReader();
      r.onload = async function () {
        var rec = global.StkSecurity.extractRecoveryFromText(String(r.result || ''));
        if (!rec) { msg.textContent = 'Não foi possível ler a chave de recuperação neste PDF.'; return; }
        msg.textContent = 'PDF validado (' + rec.words.length + ' palavras reconhecidas)!';
      };
      r.readAsText(f);
    };

    box.querySelector('#stkExpEncBtn').onclick = async function () {
      var key = prompt('Informe suas 12 palavras (ou senha) para criptografar o backup JSON:');
      if (!key || !key.trim()) return;
      var snapshot = {};
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        snapshot[k] = localStorage.getItem(k);
      }
      var enc = await global.StkSecurity.encryptJson(snapshot, global.StkSecurity.normalizeWords(key).join(' ') || key.trim());
      var blob = new Blob([JSON.stringify(enc, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = APP_NAME.toLowerCase().replace(/\s+/g, '-') + '-backup-seguro.json';
      a.click();
      URL.revokeObjectURL(a.href);
      msg.textContent = 'Backup JSON criptografado exportado com sucesso.';
    };

    box.querySelector('#stkImpEncBtn').onclick = function () { box.querySelector('#stkJsonEncIn').click(); };
    box.querySelector('#stkJsonEncIn').onchange = function (e) {
      var f = e.target.files[0]; e.target.value = ''; if (!f) return;
      var r = new FileReader();
      r.onload = async function () {
        var key = prompt('Informe as 12 palavras (ou senha) usadas ao exportar este backup JSON:');
        if (!key || !key.trim()) return;
        try {
          var data = await global.StkSecurity.decryptJson(String(r.result || ''), global.StkSecurity.normalizeWords(key).join(' ') || key.trim());
          Object.keys(data).forEach(function (k) { localStorage.setItem(k, data[k]); });
          msg.textContent = 'Backup restaurado! Recarregando…';
          setTimeout(function () { global.location.reload(); }, 600);
        } catch (err) {
          msg.textContent = err.message || 'Falha ao descriptografar o backup.';
        }
      };
      r.readAsText(f);
    };

    return box;
  }

  function tryInject() {
    if (document.getElementById('stkUnifiedSecurityCard')) return;
    var target = document.querySelector('#cfg, #view-config, #v-config, #v-configuracoes, [data-view="config"], [data-view="configuracoes"]');
    if (!target) {
      var hs = document.querySelectorAll('h1,h2,h3');
      for (var i = 0; i < hs.length; i++) {
        if (/configura/i.test(hs[i].textContent || '')) { target = hs[i].parentElement; break; }
      }
    }
    if (target) target.appendChild(buildPanel());
  }

  var obs = new MutationObserver(tryInject);
  window.addEventListener('DOMContentLoaded', function () {
    tryInject();
    obs.observe(document.body, { childList: true, subtree: true });
  });
})(window);
