# Changelog — Fit Smart

## [1.10.2] - 2026-12-08
### Corrigido (`fix`)
- **Blindagem contra deadlock de atualização do Service Worker (`Program.js` + `sw.js`):** `registerServiceWorker()` agora executa no topo de `Program.start()` (antes do boot da UI) e ativos `.js/.css/.html` usam estratégia *network-first* com fallback offline para o cache `VERSAO`, eliminando mismatch entre HTML novo e módulos antigos em cache.

## [1.10.1] - 2026-12-08
### Corrigido (`fix`)
- **Erro de runtime em `renderInicio()` (`FoodEntryModel.defaultRef` + `DashboardViewController`):** adicionados valores padrão seguros em `FoodEntryModel.defaultRef(hour, refs)` e passagem explícita de `(new Date().getHours(), DiaryShortcutsModel.REFEICOES)` em `DashboardViewController`, corrigindo `TypeError: Cannot read properties of undefined (reading '3')` que interrompia a renderização da tela Início na `v1.10.0`.

## [1.10.0] - 2026-12-08
### Adicionado (`feat`)
- **Média Móvel de 7 Dias no Gráfico de Peso (`WeightModel.movingAverage7d` + `smoothPath` + `WeightViewController`):** curva suavizada (Catmull-Rom → Bézier cúbica) sobreposta aos registros diários para filtrar variações de retenção hídrica, acompanhada de legenda interativa com tendência do período.
- **Atalhos Rápidos no Início (`DashboardViewController` + `DiaryShortcutsModel.pickYesterdayMeal`):** barra de chips táteis `+250 ml` e `+500 ml` para registro instantâneo de água e botão de 1 toque **"Repetir [Refeição] de ontem"** selecionado automaticamente pelo horário atual, todos com opção **Desfazer** no Toast.

## [1.9.2] - 2026-12-08
### Corrigido (`fix`)
- **Redesign Mobile-Native de botões, controles e silhueta de smartphone (`stk-fit-core` v1.1.1):**
  - Moldura de smartphone (`490px` centralizada com bordas `34px` em telas `>= 560px` e borda a borda no celular), eliminando o estiramento de botões para `1200px` em telas largas.
  - Botões squircle nativos iOS/OneUI (`.btn` `border-radius: 16px`, `min-height: 50px`, feedback tátil `scale(0.97)`, `.btn.sm` e `.it .btn` calibrados) e conversão dos botões secundários de `Configurações` em células agrupadas alinhadas à esquerda com chevron SVG nativo.
  - Correção do seletor `.qa.pri span` (preservando wrapper `.qa` transparente e estilizando apenas o tile squircle `58×58px`), remoção do azul hardcoded em modo escuro (`.segc`, `.seg`, `.tabs`, `.mini`, `.pp-k`) e indicador pílula na bottom navigation bar (`nav a.on span`).
  - Substituição da grade web de temas por carrossel horizontal swipeable (`scroll-snap-type: x mandatory`) de mini-smartphones em `Configurações › Aparência`.

## [1.9.1] - 2026-12-08
### Corrigido (`fix`)
- **Invalidação de cache `homfit-*` no Service Worker (`sw.js`):** limpeza explícita de caches `homfit-*` além de `fit-*` no `activate` e busca escopada `caches.open(VERSAO)` no `fetch`, impedindo que `caches.match` global servisse módulos JS/CSS da versão anterior em `/hom/`.

## [1.9.0] - 2026-12-08
### Adicionado (`feat`)
- **10 Temas de Design System + Seletor em Configurações (`stk-fit-core` v1.1.0):** aplicação completa dos 10 Design Systems inspirados nos líderes globais de Fitness/Nutrição/Esportes e Adobe Spectrum 2 (`01 Kinetic Endurance`, `02 Biometric Stealth`, `03 Iron Hypertrophy`, `04 Circadian Aura`, `05 Volt Studio HIIT`, `06 Macro Precision`, `07 Watts HUD Virtual`, `08 Alpine Expedition`, `09 Atelier Luxe`, `10 Spectrum Emerald`) além do `00 Aero Blue (Padrão)`.
- **Galeria interativa em `Configurações › Aparência` (`#dsThemeGalleryHost` + `ThemePickerRenderer` + `SettingsModel`):** permite alternar em tempo real o Design System do app em modo Claro, Escuro ou Automático, atualizando tokens CSS, geometria de cartões/botões, `<meta name="theme-color">` e gradientes SVG (`#gRing`), com persistência Local-First em `state.dsTheme`.

## [1.8.3] - 2026-12-04
### Corrigido (`fix`)
- **Persistência de tela, sub-abas, dia ativo, filtros e rolagem no reload (`F5`):** URLs com sub-rota (`#peso/*`, `#diario/*`, `#treino/*`, `#cadastros/*`) + `sessionStorage` (`fit_smart_ui_v1`) preservam todas as sub-abas internas (IMC, Cardápio, Fichas, Evolução, Mapa Muscular, Histórico, Cadastros), data selecionada no Diário, período do gráfico, posição de rolagem (`scrollY`) e sessão desbloqueada na mesma aba dentro de `_autoLockMs`.

## [1.8.2] - 2026-12-04
### Corrigido (`fix`)
- **Responsividade multi-tela & Tokens (`styles.css` + `stk-fit-core` `tokens-base.css` v1.0.2):** breakpoints unificados (`<= 360px`, `>= 600px`, `>= 1024px`, `>= 1200px`) consumindo `--stk-container-*`, `--stk-nav-*`, `--stk-sheet-*` e `--stk-touch-min: 44px`; `.sheet` flutuante arredondada em monitores grandes (`>= 1200px`) e alvos mínimos de `44px` em `.del`, `.mi .del` e `.btn.sm`.

## [1.8.1] - 2026-12-04
### Segurança & Hardening
- **Bypass de recuperação de PIN corrigido (`SecurityRecoveryService`):** validação BIP39 agora exige checksum + correspondência criptográfica com `seedHash` quando `seedWords` está ausente; geração de semente em `#bWords` movida para após confirmação do PIN.
- **Content-Security-Policy (CSP):** adicionada diretiva restritiva em `index.html` bloqueando `object-src` e scripts inline arbitrários.
- **XSS & Prototype Pollution:** escape rigoroso em campos numéricos/importados, remoção de `data:image/svg+xml` e URLs protocol-relative em `HtmlSanitizer.safeUrl`, escape em `FinancIcons.svg` e `FormatUtils.escapeHtml`, e filtro contra `__proto__`/`constructor`/`prototype` na importação JSON e `VaultCipher`.
- **Sanitização PII (`stk-pkt-pii-sanitizer.js`):** corrigida regex invertida que vazava o valor do segredo em logs.
- **Auto-bloqueio de 2 minutos (`AppController`):** implementado bloqueio automático ao retornar de segundo plano após 120s.
- **Núcleo `stk-fit-core` v1.0.1:** `bytesToBase64` em chunks (sem stack overflow > 64KB), checksum obrigatório em `CrossAppSyncEnvelope`, limites PBKDF2 em `VaultCipher`, serialização contra TOCTOU e lockout em `PinGuardService`, correção de race condition em `WakeLockManager` e `ResilientTimerCore`.

### Corrigido
- **Apagar todos os dados (LGPD):** `wipeAllData()` limpa simultaneamente `localStorage` e `IndexedDbVaultStore` mediante confirmação de PIN.
- **`BottomSheet` & Cofre:** suporte a callback `onClose` (liberando timer/WakeLock ao fechar ficha) e `dismissible: false` no desbloqueio do cofre.
- **Persistência & Sync Cross-App:** fila serializada no IndexedDB (`flushVault`), `loadState()` imutável por clone, bloqueio de sobrescrita com cofre travado, exportação completa de treinos e persistência de peso recebido.
- **Regras de Negócio & Datas:** atualização de `_today` na virada da meia-noite, correção de `kcalDe(met, 0)` (retorna `0` em vez de 45 min), validação de calendário real (`2026-02-31` rejeitado) e idade local em `BmrTdeeCalculatorModel`, migração de `hcarga` ao renomear exercício e limpeza de `semana` ao excluir ficha.
- **Service Worker (`sw.js`):** impede sobrescrita de `./index.html` por páginas auxiliares e evita cachear respostas HTTP de erro.

## [1.7.2] - 2026-12-03
### Corrigido
- **Campos de edição nos tokens do Design System Fit (`styles.css` + `sheetEditFicha`):** estilização canônica (`.form input`, `.form select` com seta SVG e ellipsis, `.ex-row input`, `.ex-row .rm-ex` e `.sheet-actions`) eliminando inputs nativos sem estilo, texto cortado no select de intensidade e desalinhamento de altura entre Salvar e Excluir.

## [1.7.1] - 2026-12-03
### Corrigido
- **Desmarcar exercício feito por engano (`sheetFicha`):** clicar novamente no check desmarca visualmente a linha (`.ex.done`), cancela o cronômetro de descanso disparado acidentalmente (`stopRestTimer`) e ignora a carga do exercício desmarcado ao concluir o treino.

## [1.7.0] - 2026-12-03
### Adicionado
- **Usar ficha de exercício diretamente na tela `Início` (`#hojePlano`):** barra rápida `Usar ficha:` com acesso em 1 toque a todas as fichas cadastradas e atalho `+ Nova ficha`.
- **Ações diretas em `Treino › Fichas`:** botão `+ Nova ficha` no cabeçalho e botão `Editar` em cada card de ficha.

## [1.6.0] - 2026-12-03
### Adicionado
- **Segurança PBKDF2-SHA256 (600.000 iterações) + `PinGuardService` + `PinLockPolicy`**: portados do núcleo compartilhado `stk-fit-core` com migração transparente de hashes legados (`SHA-256` simples e `btoa`) no primeiro login e bloqueio progressivo contra força bruta.
- **Núcleo compartilhado (`stk-fit-core`)**: integração determinística sem drift para segurança, sanitização XSS, IndexedDB/E2EE, sync cross-app, Wake Lock, timer resiliente e tokens base.
- **Persistência IndexedDB + Cofre AES-256-GCM opcional em repouso** e **Sincronização Cross-App portátil (`stk-fitness-sync-v1`)** independente de origem.
- **UX de treino Mobile/PWA**: `WakeLockManager` ativo durante execução de ficha, `ResilientTimerCore` baseado em timestamp com recalibração por `visibilitychange` e `AudioContext` desbloqueado no gesto do usuário.
- **Automação de Service Worker (`tools/sync-sw.mjs`)**: pré-cache de 100% dos módulos JS/CSS/JSON de `src/` vinculado ao SemVer (`package.json`).

### Alterado
- **Refatoração de `AppController` (1.881 -> ~400 linhas)**: extraído em `DashboardViewController`, `WeightViewController`, `WorkoutViewController` e `SettingsViewController`, com blindagem XSS (`HtmlSanitizer`) e sanitização de campos de segurança em backups JSON.
