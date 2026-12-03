# Changelog — Fit Smart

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
