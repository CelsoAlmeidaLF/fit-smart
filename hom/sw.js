const VERSAO = 'homfit-v1.10.2-20261208';
const ARQUIVOS = [
  './',
  './index.html',
  './hom-isolamento.js',
  './manifest.webmanifest',
  './privacidade.html',
  './catalogo_icones.html',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './src/Program.js',
  './src/apoio/apoio.css',
  './src/apoio/stk-pkt-doacao.js',
  './src/apoio/stk-pkt-erros.js',
  './src/apoio/stk-pkt-feedback.js',
  './src/apoio/stk-pkt-financ-icons.js',
  './src/apoio/stk-pkt-ponte.js',
  './src/apoio/stk-pkt-qrcode.js',
  './src/application/services/HealthProfileService.js',
  './src/application/services/PinGuardService.js',
  './src/application/services/StateTransactionService.js',
  './src/application/services/WorkoutDietService.js',
  './src/domain/catalogs/ActivityCatalog.js',
  './src/domain/catalogs/FoodCatalog.js',
  './src/domain/catalogs/MuscleCatalog.js',
  './src/domain/catalogs/WorkoutCatalog.js',
  './src/domain/catalogs/musculos_completo.json',
  './src/domain/models/BmrTdeeCalculatorModel.js',
  './src/domain/models/CadastroListModel.js',
  './src/domain/models/DesignSystemThemeCatalog.js',
  './src/domain/models/DiaryShortcutsModel.js',
  './src/domain/models/FoodEntryModel.js',
  './src/domain/models/HydrationModel.js',
  './src/domain/models/MilestoneModel.js',
  './src/domain/models/MuscleRecoveryModel.js',
  './src/domain/models/OnboardingModel.js',
  './src/domain/models/PinLockPolicy.js',
  './src/domain/models/SettingsModel.js',
  './src/domain/models/WeightModel.js',
  './src/domain/models/WorkoutSessionModel.js',
  './src/domain/ports/IFitSmartStoragePort.js',
  './src/domain/utils/FormatUtils.js',
  './src/domain/utils/HtmlSanitizer.js',
  './src/infrastructure/audio/ResilientTimerCore.js',
  './src/infrastructure/audio/WebAudioAdapter.js',
  './src/infrastructure/device/WakeLockManager.js',
  './src/infrastructure/security/BiometricsAdapter.js',
  './src/infrastructure/security/PinCryptoCore.js',
  './src/infrastructure/security/SecurityRecoveryService.js',
  './src/infrastructure/security/stk-pkt-audit-trail.js',
  './src/infrastructure/security/stk-pkt-bip39-pt.js',
  './src/infrastructure/security/stk-pkt-pii-sanitizer.js',
  './src/infrastructure/security/stk-pkt-secure-vault.js',
  './src/infrastructure/security/stk-pkt-security-certificate.js',
  './src/infrastructure/storage/CrossAppSyncEnvelope.js',
  './src/infrastructure/storage/FirebaseFitnessAdapter.js',
  './src/infrastructure/storage/IndexedDbVaultStore.js',
  './src/infrastructure/storage/LocalStorageFitSmartAdapter.js',
  './src/ui/assets/AppIcon.js',
  './src/ui/assets/BodyMap.js',
  './src/ui/assets/IconNames.js',
  './src/ui/components/BottomSheet.js',
  './src/ui/components/MuscleFigureRenderer.js',
  './src/ui/components/PinPad.js',
  './src/ui/components/ThemePickerRenderer.js',
  './src/ui/components/Toast.js',
  './src/ui/controllers/AppController.js',
  './src/ui/controllers/CadastrosController.js',
  './src/ui/controllers/DashboardViewController.js',
  './src/ui/controllers/OnboardingController.js',
  './src/ui/controllers/RegistroSheets.js',
  './src/ui/controllers/SettingsViewController.js',
  './src/ui/controllers/UiSessionStore.js',
  './src/ui/controllers/WeightViewController.js',
  './src/ui/controllers/WorkoutViewController.js',
  './src/ui/styles/design-system-themes.css',
  './src/ui/styles/styles.css',
  './src/ui/styles/tokens-base.css'
];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS)));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(
        ks.filter(k => (k.startsWith('fit-') || k.startsWith('homfit-')) && k !== VERSAO)
          .map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });

/* Página: rede primeiro (pega a versão nova), cache se estiver offline. Demais arquivos: cache da VERSAO atual primeiro. */
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    const reqUrl = new URL(req.url);
    const isRootNav = reqUrl.pathname === '/' || reqUrl.pathname.endsWith('/') || reqUrl.pathname.endsWith('/index.html');
    e.respondWith(fetch(req, { cache: 'no-store' }).then(r => {
      if (r && r.ok && r.status === 200) {
        const c = r.clone();
        caches.open(VERSAO).then(x => x.put(isRootNav ? './index.html' : req, c));
      }
      return r;
    }).catch(() => caches.open(VERSAO).then(c => c.match(isRootNav ? './index.html' : req).then(m => m || c.match('./index.html')))));
    return;
  }
  const isCodeAsset = /\.(?:js|mjs|css|html)$/i.test(new URL(req.url).pathname);
  if (isCodeAsset) {
    e.respondWith(
      fetch(req, { cache: 'no-store' })
        .then(res => {
          if (res && res.ok && res.status === 200 && res.type === 'basic') {
            const c = res.clone();
            caches.open(VERSAO).then(cache => cache.put(req, c));
          }
          return res;
        })
        .catch(() => caches.open(VERSAO).then(cache => cache.match(req)))
    );
    return;
  }
  e.respondWith(caches.open(VERSAO).then(cache => cache.match(req).then(r => r || fetch(req).then(res => {
    if (res && res.ok && res.status === 200 && res.type === 'basic') {
      cache.put(req, res.clone());
    }
    return res;
  }))));
});
