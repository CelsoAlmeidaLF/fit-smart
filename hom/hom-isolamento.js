/* HOMOLOGACAO: isola os dados desta copia da versao principal (mesma origem celsoalmeidalf.github.io).
   localStorage, sessionStorage e IndexedDB ganham o prefixo "hom." para nao ler nem apagar dados de producao. */
(function () {
  'use strict';
  var P = 'hom.';
  function isolar(nome) {
    var real;
    try { real = window[nome]; } catch (e) { return; }
    if (!real) return;
    var api = {
      getItem: function (k) { return real.getItem(P + k); },
      setItem: function (k, v) { real.setItem(P + k, v); },
      removeItem: function (k) { real.removeItem(P + k); },
      clear: function () { proprias().forEach(function (k) { real.removeItem(k); }); },
      key: function (i) { var k = proprias()[i]; return k == null ? null : k.slice(P.length); }
    };
    function proprias() { var r = []; for (var i = 0; i < real.length; i++) { var k = real.key(i); if (k && k.indexOf(P) === 0) r.push(k); } return r; }
    Object.defineProperty(api, 'length', { get: function () { return proprias().length; }, configurable: true });
    var proxy = new Proxy(api, {
      get: function (t, k) { if (k in t) return t[k]; if (typeof k === 'string') { var v = real.getItem(P + k); return v === null ? undefined : v; } return undefined; },
      set: function (t, k, v) { real.setItem(P + k, String(v)); return true; },
      deleteProperty: function (t, k) { real.removeItem(P + k); return true; },
      ownKeys: function () { return proprias().map(function (k) { return k.slice(P.length); }); },
      getOwnPropertyDescriptor: function (t, k) { var v = real.getItem(P + k); return v === null ? undefined : { value: v, enumerable: true, configurable: true, writable: true }; }
    });
    Object.defineProperty(window, nome, { value: proxy, configurable: true });
  }
  isolar('localStorage');
  isolar('sessionStorage');
  if (window.IDBFactory) {
    var abrir = IDBFactory.prototype.open, apagar = IDBFactory.prototype.deleteDatabase, listar = IDBFactory.prototype.databases;
    IDBFactory.prototype.open = function (n, v) { return v === undefined ? abrir.call(this, P + n) : abrir.call(this, P + n, v); };
    IDBFactory.prototype.deleteDatabase = function (n) { return apagar.call(this, P + n); };
    if (listar) IDBFactory.prototype.databases = function () {
      return listar.call(this).then(function (l) { return l.filter(function (d) { return d.name.indexOf(P) === 0; }).map(function (d) { return { name: d.name.slice(P.length), version: d.version }; }); });
    };
  }
})();
