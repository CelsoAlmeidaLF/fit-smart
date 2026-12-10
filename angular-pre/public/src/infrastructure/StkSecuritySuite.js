/**
 * Systekna Security Suite v1.0.0 (Zero-Dependency Web Crypto + WebAuthn + TOTP + 12 Palavras + PDF/QR + Backup JSON)
 * Padrão unificado para: ZION Agenda, Fit Força, Fit Smart, ArenaPro Aluno e ArenaPro Gestão.
 */
(function (global) {
  'use strict';

  var WORDS_PT = [
    'abacate','abismo','abraco','acero','acorde','adaga','afeto','agosto','agua','aguia','alegria','alerta','alface','alianca','alivio','alma',
    'alpinista','altar','altura','amarelo','amizade','amora','ancora','andar','anjo','antena','apito','apoio','arame','aranha','arara','arvore',
    'asa','asfalto','astro','atleta','atomo','aurora','aviao','azeite','azul','bacia','baile','balao','balsa','bambu','banana','banco',
    'bandeira','banho','barco','barra','barro','base','bateria','beijo','beleza','berco','bicho','bicicleta','bigode','bloco','blusa','boca',
    'bola','bolha','bolo','bolsa','bomba','boneco','borda','bosque','botao','braco','brasa','bravo','brilho','brisa','broto','bussola',
    'cabana','cabo','cacau','cadeado','caderno','cafe','caixa','calma','calor','cama','camelo','caminho','camisa','campo','canal','caneta',
    'canto','capa','capim','caracol','carinho','carro','carta','casa','casaco','casca','castelo','cavalo','cebola','cedo','cedro','celula',
    'cena','centro','cerca','cereja','certeza','cesta','ceu','chave','chefe','cheiro','chuva','ciclo','cidade','cifra','cinto','circo',
    'cisne','claro','clima','clube','cobra','cobre','coco','codigo','coelho','cofre','colar','colina','colmeia','coluna','cometa','comida',
    'compas','concha','cone','conta','conto','copo','coral','coragem','corda','coroa','corpo','corrida','corte','costa','couro','cravo',
    'creme','cristal','crivo','cruz','cubo','cume','cura','curso','curva','dado','dama','danca','data','dedo','defesa','degrau',
    'dente','desejo','desenho','deserto','destino','detalhe','dever','dia','diamante','diario','dica','dieta','digno','dinheiro','disco','divisa',
    'doce','dolar','domingo','dono','dor','dose','dourado','dragao','dreno','drible','duelo','duna','dupla','duque','duracao','eco',
    'editor','efeito','eixo','elenco','elevado','elite','elo','emblema','emocao','empate','energia','enfase','enigma','enlace','ensaio','entrada',
    'envio','epoca','equipe','era','erguer','ermida','erro','ervas','escala','escudo','escola','escolha','escova','escrita','escuro','esfera',
    'esforco','esmalte','espaco','espada','espelho','espera','espiga','espinho','espiral','esporte','espuma','esquina','estacao','estado','estadio','estrela',
    'estudo','etapa','etica','evento','exame','exemplo','exito','extra','fabrica','faca','face','facho','facil','fada','faixa','fala'
  ];

  var ITER = 120000;
  var B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

  function toB64(buf) {
    var b = new Uint8Array(buf), s = '';
    for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s);
  }
  function fromB64(str) {
    var bin = atob(str), b = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
    return b;
  }
  function toHex(buf) {
    return Array.from(new Uint8Array(buf)).map(function (x) { return x.toString(16).padStart(2, '0'); }).join('');
  }

  function normalizeWords(input) {
    var list = Array.isArray(input) ? input : String(input || '').trim().split(/[\s,;]+/);
    return list.map(function (w) {
      return String(w || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '');
    }).filter(Boolean);
  }

  function generate12Words() {
    var rnd = crypto.getRandomValues(new Uint8Array(12));
    var out = [];
    for (var i = 0; i < 12; i++) out.push(WORDS_PT[rnd[i] % WORDS_PT.length]);
    return out;
  }

  async function hashWords(words) {
    var norm = normalizeWords(words).join(' ');
    var digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(norm));
    return toHex(digest);
  }

  async function deriveAesKey(secretStr, saltBytes) {
    var base = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(secretStr)), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: saltBytes, iterations: ITER, hash: 'SHA-256' },
      base,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function encryptJson(dataObj, secretStr) {
    var salt = crypto.getRandomValues(new Uint8Array(16));
    var iv = crypto.getRandomValues(new Uint8Array(12));
    var key = await deriveAesKey(secretStr, salt);
    var plain = new TextEncoder().encode(JSON.stringify(dataObj));
    var ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, plain);
    var h = await hashWords(secretStr);
    return {
      stkBackup: 1,
      alg: 'AES-256-GCM',
      iter: ITER,
      hashPrefix: h.slice(0, 16),
      salt: toB64(salt),
      iv: toB64(iv),
      ct: toB64(ct),
      exportedAt: new Date().toISOString()
    };
  }

  async function decryptJson(record, secretStr) {
    var rec = typeof record === 'string' ? JSON.parse(record) : record;
    if (!rec || !rec.salt || !rec.iv || !rec.ct) throw new Error('Arquivo de backup inválido.');
    var key = await deriveAesKey(secretStr, fromB64(rec.salt));
    try {
      var plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(rec.iv) }, key, fromB64(rec.ct));
      return JSON.parse(new TextDecoder().decode(plain));
    } catch (e) {
      throw new Error('Chave de recuperação ou senha incorreta.');
    }
  }

  function extractRecoveryFromText(raw) {
    var text = String(raw || '');
    var m = text.match(/STK-RECOVERY:([A-Za-z0-9+/=]+)/);
    if (m) {
      try {
        var parsed = JSON.parse(atob(m[1]));
        if (parsed && parsed.words) return { words: normalizeWords(parsed.words), hash: parsed.hash || '' };
      } catch (e) {}
    }
    var trimmed = text.trim();
    if (/^[a-f0-9]{64}$/i.test(trimmed)) return { words: [], hash: trimmed.toLowerCase() };
    var words = normalizeWords(trimmed);
    if (words.length === 12) return { words: words, hash: '' };
    return null;
  }

  function openRecoveryPdf(opts) {
    var appName = (opts && opts.appName) || 'Systekna App';
    var words = normalizeWords(opts && opts.words);
    var hash = (opts && opts.hash) || '';
    var payloadB64 = btoa(JSON.stringify({ v: 1, app: appName, words: words, hash: hash }));
    var marker = 'STK-RECOVERY:' + payloadB64;
    var qrSvg = '';
    try {
      if (typeof global.qrcode === 'function') {
        var q = global.qrcode(0, 'M');
        q.addData(marker);
        q.make();
        qrSvg = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
      }
    } catch (e) {}

    var win = global.open('', '_blank');
    if (!win) return false;
    win.document.write('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Kit de Recuperacao - ' + appName + '</title>' +
      '<style>body{font-family:system-ui,sans-serif;max-width:720px;margin:24px auto;padding:24px;color:#111}h1{font-size:22px;margin:0 0 6px}p.sub{color:#555;margin:0 0 20px}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:16px 0}.w{border:1px solid #ccc;border-radius:8px;padding:10px 12px;font:600 15px monospace}.w span{color:#666;margin-right:6px}.qr{width:180px;height:180px;margin:16px auto}.hash{font:12px/1.5 monospace;word-break:break-all;background:#f4f4f5;padding:12px;border-radius:8px;border:1px solid #ddd}.meta{font:10px monospace;color:#999;word-break:break-all;margin-top:16px}@media print{button{display:none}}</style></head><body>' +
      '<h1>Kit de Recuperação — ' + appName + '</h1>' +
      '<p class="sub">Guarde este PDF em local seguro. Com ele você recupera seu PIN e descriptografa seu backup JSON.</p>' +
      '<div class="grid">' + words.map(function (w, i) { return '<div class="w"><span>' + (i + 1) + '.</span>' + w + '</div>'; }).join('') + '</div>' +
      (qrSvg ? '<div class="qr">' + qrSvg + '</div>' : '') +
      '<h3>Hash SHA-256 das 12 Palavras</h3><div class="hash">' + hash + '</div>' +
      '<div class="meta">' + marker + '</div>' +
      '<p style="margin-top:20px"><button onclick="window.print()" style="padding:10px 18px;font-weight:700;cursor:pointer">Salvar como PDF / Imprimir</button></p>' +
      '</body></html>');
    win.document.close();
    return true;
  }

  /* ---------- TOTP RFC 6238 (ZION Agenda + ArenaPro Gestão) ---------- */
  function b32Encode(bytes) {
    var bits = 0, val = 0, out = '';
    for (var i = 0; i < bytes.length; i++) {
      val = (val << 8) | bytes[i]; bits += 8;
      while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; }
    }
    if (bits > 0) out += B32[(val << (5 - bits)) & 31];
    return out;
  }
  function b32Decode(str) {
    var clean = String(str || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
    var bits = 0, val = 0, out = [];
    for (var i = 0; i < clean.length; i++) {
      var idx = B32.indexOf(clean[i]); if (idx < 0) continue;
      val = (val << 5) | idx; bits += 5;
      if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; }
    }
    return new Uint8Array(out);
  }
  function generateTotpSecret() { return b32Encode(crypto.getRandomValues(new Uint8Array(20))); }
  async function verifyTotp(secret, code, winSteps) {
    var c = String(code || '').replace(/\D/g, '');
    if (c.length !== 6) return false;
    var key = await crypto.subtle.importKey('raw', b32Decode(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
    var now = Math.floor(Date.now() / 1000 / 30), w = winSteps == null ? 2 : winSteps;
    for (var d = -w; d <= w; d++) {
      var buf = new ArrayBuffer(8), view = new DataView(buf), cnt = now + d;
      view.setUint32(0, Math.floor(cnt / 4294967296), false); view.setUint32(4, cnt >>> 0, false);
      var sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, buf));
      var off = sig[sig.length - 1] & 0x0f;
      var bin = ((sig[off] & 0x7f) << 24) | ((sig[off + 1] & 0xff) << 16) | ((sig[off + 2] & 0xff) << 8) | (sig[off + 3] & 0xff);
      if (String(bin % 1000000).padStart(6, '0') === c) return true;
    }
    return false;
  }

  /* ---------- WebAuthn Biometria (Todos os 5 apps) ---------- */
  async function registerBiometric(appName, userLabel, storageKey) {
    if (!global.PublicKeyCredential || !navigator.credentials) throw new Error('Biometria indisponível neste aparelho.');
    var avail = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    if (!avail) throw new Error('Biometria não configurada neste aparelho.');
    var cred = await navigator.credentials.create({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: { name: appName || 'Systekna App' },
        user: { id: crypto.getRandomValues(new Uint8Array(16)), name: userLabel || 'usuario', displayName: userLabel || 'Usuário' },
        pubKeyCredParams: [{ alg: -7, type: 'public-key' }, { alg: -257, type: 'public-key' }],
        authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'preferred', userVerification: 'required' },
        attestation: 'none',
        timeout: 60000
      }
    });
    if (!cred || !cred.rawId) throw new Error('Registro biométrico cancelado.');
    localStorage.setItem(storageKey || 'stk_bio_v1', JSON.stringify({ credId: toB64(cred.rawId), at: new Date().toISOString() }));
    return true;
  }

  async function verifyBiometric(storageKey) {
    var raw = localStorage.getItem(storageKey || 'stk_bio_v1');
    if (!raw) throw new Error('Biometria não ativada.');
    var b = JSON.parse(raw);
    var res = await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        allowCredentials: [{ id: fromB64(b.credId), type: 'public-key' }],
        userVerification: 'required',
        timeout: 60000
      }
    });
    if (!res) throw new Error('Biometria cancelada.');
    return true;
  }

  global.StkSecurity = {
    WORDS_PT: WORDS_PT,
    normalizeWords: normalizeWords,
    generate12Words: generate12Words,
    hashWords: hashWords,
    encryptJson: encryptJson,
    decryptJson: decryptJson,
    extractRecoveryFromText: extractRecoveryFromText,
    openRecoveryPdf: openRecoveryPdf,
    generateTotpSecret: generateTotpSecret,
    verifyTotp: verifyTotp,
    registerBiometric: registerBiometric,
    verifyBiometric: verifyBiometric
  };
})(typeof window !== 'undefined' ? window : globalThis);
