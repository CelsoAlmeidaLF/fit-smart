import { LocalStorageFitSmartAdapter } from './infrastructure/storage/LocalStorageFitSmartAdapter.js';
import { HealthProfileService } from './application/services/HealthProfileService.js';
import { WorkoutDietService } from './application/services/WorkoutDietService.js';
import { StateTransactionService } from './application/services/StateTransactionService.js';
import { BottomSheet } from './ui/components/BottomSheet.js';
import { Toast } from './ui/components/Toast.js';
import { AppController } from './ui/controllers/AppController.js';

/**
 * Entrypoint Canônico da Aplicação Fit Smart
 * Arquitetura Hexagonal com Injeção de Dependência via Construtor (SOLID)
 */
export class Program {
  constructor() {
    // 1. Camada de Infraestrutura (Storage Adapter)
    this.storageAdapter = new LocalStorageFitSmartAdapter();

    // 2. Camada de Aplicação (Services)
    this.healthService = new HealthProfileService(this.storageAdapter);
    this.workoutDietService = new WorkoutDietService(this.storageAdapter);
    this.stateTransaction = new StateTransactionService(this.storageAdapter);

    // 3. Componentes de UI Reutilizáveis
    this.bottomSheet = new BottomSheet(
      typeof document !== 'undefined' ? document.querySelector('#scrim') : null,
      typeof document !== 'undefined' ? document.querySelector('#sheet') : null
    );
    this.toast = new Toast(
      typeof document !== 'undefined' ? document.querySelector('#toast') : null
    );

    // 4. Controller Central de Interface (Injeção de Dependências)
    this.appController = new AppController({
      storageAdapter: this.storageAdapter,
      healthService: this.healthService,
      workoutDietService: this.workoutDietService,
      bottomSheet: this.bottomSheet,
      toast: this.toast,
      stateTransaction: this.stateTransaction
    });
  }

  async start() {
    console.info('[Fit Smart] Aplicação inicializada com arquitetura hexagonal canônica.');
    if (typeof window !== 'undefined') {
      // Registra o Service Worker antes do boot da UI para que hotfixes sempre destravem versões antigas em cache
      this.registerServiceWorker();
      try {
        const hydration = await this.storageAdapter.hydrateFromIndexedDb();
        if (hydration && hydration.locked) {
          this._promptVaultUnlock();
          return;
        }
      } catch (err) {
        console.warn('[Fit Smart] Hidratação IndexedDB ignorada:', err);
      }
      this.appController.init();
    }
  }

  _promptVaultUnlock() {
    const icEye = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
    const icEyeOff = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>';
    this.bottomSheet.open(`
      <h3 style="margin-top:0">Desbloquear Cofre Local</h3>
      <p style="font-size:13px;color:var(--soft)">Seus dados estão cifrados em repouso (AES-256-GCM). Digite a senha do cofre para continuar.</p>
      <div class="f" style="position:relative;margin:12px 0">
        <input type="password" id="inpVaultUnlockSmart" placeholder="Senha do cofre" autocomplete="current-password" style="padding-right:42px">
        <button type="button" id="btnToggleVaultUnlockSmart" aria-label="Mostrar senha" style="position:absolute;right:8px;top:50%;transform:translateY(-50%);background:none;border:0;color:var(--soft);cursor:pointer;display:flex;align-items:center">${icEye}</button>
      </div>
      <div id="vaultUnlockErrSmart" style="color:var(--bad);font-size:12px;min-height:18px;margin-bottom:8px"></div>
      <button type="button" class="btn pri block" id="btnDoVaultUnlockSmart">Desbloquear</button>
    `, { dismissible: false });
    const inp = document.querySelector('#inpVaultUnlockSmart');
    const tog = document.querySelector('#btnToggleVaultUnlockSmart');
    const err = document.querySelector('#vaultUnlockErrSmart');
    const btn = document.querySelector('#btnDoVaultUnlockSmart');
    if (tog && inp) {
      tog.onclick = () => {
        const show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        tog.innerHTML = show ? icEyeOff : icEye;
        tog.setAttribute('aria-label', show ? 'Ocultar senha' : 'Mostrar senha');
      };
    }
    if (btn && inp) {
      btn.onclick = async () => {
        try {
          await this.storageAdapter.unlockVault(inp.value);
          this.bottomSheet.close();
          this.appController.init();
        } catch (e) {
          if (err) err.textContent = 'Senha incorreta. Tente novamente.';
        }
      };
    }
  }

  registerServiceWorker() {
    if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
      const hadController = !!navigator.serviceWorker.controller;
      let reloading = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController || reloading) return;
        reloading = true;
        window.location.reload();
      });
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
        .then(reg => {
          reg.update().catch(() => {});
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') reg.update().catch(() => {});
          });
        })
        .catch(err => {
          console.warn('[Fit Smart] Falha ao registrar Service Worker:', err);
        });
    }
  }
}

// Alias Canônico de Retrocompatibilidade
export const App = Program;

// Inicialização segura no carregamento do DOM
if (typeof window !== 'undefined') {
  const boot = () => {
    window.program = new Program();
    window.program.start();
  };
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
}


/* StkSystemBars: sincroniza topo (status bar) e rodape (nav bar) do celular com --bg do app */
(function(){
  function toHex(c){
    if(!c)return null;
    if(c[0]==="#")return c;
    var m=c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    if(!m)return null;
    return "#"+[m[1],m[2],m[3]].map(function(x){return ("0"+(+x).toString(16)).slice(-2)}).join("");
  }
  function syncBars(){
    try{
      var cs=getComputedStyle(document.documentElement);
      var raw=(cs.getPropertyValue("--bg")||"").trim()||getComputedStyle(document.body).backgroundColor;
      var hex=toHex(raw);
      if(!hex)return;
      var metas=document.querySelectorAll("meta[name=theme-color]");
      if(!metas.length){
        var m=document.createElement("meta");m.name="theme-color";document.head.appendChild(m);metas=[m];
      }
      metas.forEach(function(m,i){if(i>0)m.remove();else{m.removeAttribute("media");m.setAttribute("content",hex);}});
      document.documentElement.style.backgroundColor=hex;
      var r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16);
      var scheme=(0.299*r+0.587*g+0.114*b)<128?"dark":"light";
      document.documentElement.style.colorScheme=scheme;
      var cm=document.querySelector("meta[name=color-scheme]");
      if(!cm){cm=document.createElement("meta");cm.name="color-scheme";document.head.appendChild(cm);}
      cm.setAttribute("content",scheme);
    }catch(e){}
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",syncBars);else syncBars();
  window.addEventListener("arenapro:themechange",syncBars);
  window.addEventListener("storage",syncBars);
  try{
    new MutationObserver(syncBars).observe(document.documentElement,{attributes:true,attributeFilter:["data-mode","data-theme","data-club","class","style"]});
  }catch(e){}
})();
