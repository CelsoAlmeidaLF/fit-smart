// @ts-nocheck
import { FormatUtils } from '../../domain/utils/FormatUtils.js';
import { StateTransactionService } from '../../application/services/StateTransactionService.js';
import { WeightModel } from '../../domain/models/WeightModel.js';
import { SettingsModel } from '../../domain/models/SettingsModel.js';
import { OnboardingModel } from '../../domain/models/OnboardingModel.js';
import { OnboardingController } from './OnboardingController.js';
import { CadastrosController } from './CadastrosController.js';
import { RegistroSheets } from './RegistroSheets.js';
import { DashboardViewController } from './DashboardViewController.js';
import { WeightViewController } from './WeightViewController.js';
import { WorkoutViewController } from './WorkoutViewController.js';
import { SettingsViewController } from './SettingsViewController.js';
import { UiSessionStore } from './UiSessionStore.js';
import { APPIC } from '../assets/AppIcon.js';
import { iconBadge, ico } from '../assets/IconNames.js';
/**
 * Controller Orquestrador Central da Interface de Fit Smart
 * Delega renderização e regras de tela para controllers especializados:
 * - DashboardViewController (Início, Marcos, Diário, Cardápio)
 * - WeightViewController (Peso, Gráfico SVG, IMC)
 * - WorkoutViewController (Plano, Fichas, Evolução, Mapa, Timer Resiliente + Wake Lock)
 * - SettingsViewController (Perfil, PBKDF2/PinGuard, Biometria, Cofre AES-GCM, Backup & Sync)
 */
export class AppController {
    constructor({ storageAdapter, healthService, workoutDietService, bottomSheet, toast, stateTransaction }) {
        this._storage = storageAdapter;
        this._tx = stateTransaction || new StateTransactionService(storageAdapter);
        this._health = healthService;
        this._workout = workoutDietService;
        this._sheet = bottomSheet;
        this._toast = toast;
        this._state = this._storage.loadState();
        this._today = FormatUtils.getTodayIso();
        this._views = ['inicio', 'peso', 'diario', 'treino', 'config', 'cadastros'];
        this._activeDia = this._today;
        this._currentView = null;
        this._hasRenderedOnce = false;
        this._hiddenAt = null;
        this._autoLockMs = 2 * 60 * 1000;
        if (UiSessionStore.hasActiveUnlock(this._autoLockMs))
            this._unlocked = true;
        this._dash = new DashboardViewController(this);
        this._weight = new WeightViewController(this);
        this._workoutView = new WorkoutViewController(this);
        this._settings = new SettingsViewController(this);
    }
    init() {
        const appIconEl = document.querySelector('#appIc');
        if (appIconEl)
            appIconEl.src = APPIC;
        this._cad = new CadastrosController(this);
        this._reg = new RegistroSheets(this);
        const savedUi = UiSessionStore.hydrateControllers(this);
        this._bindGlobalEvents();
        this.applyTheme(this._state.mode);
        this.renderAll();
        UiSessionStore.restoreAllSubtabs(this, savedUi);
        this.handleRoute();
        if (OnboardingModel.shouldRun(this._state)) {
            this.startOnboarding();
        }
        else {
            this._state.onb = true;
            this.checkAppLock();
        }
    }
    getState() {
        return this._state;
    }
    save() {
        this._storage.saveState(this._state);
    }
    commit(mutator, falha = 'Não foi possível salvar. Verifique o espaço livre do aparelho.') {
        const r = this._tx.commit(this._state, mutator);
        if (r.ok) {
            this._state = r.state;
        }
        else if (r.reason !== 'cancelled') {
            console.error('[Fit Smart] Falha ao salvar:', r.reason, r.error || '');
            this._toast.show(falha);
        }
        return r;
    }
    renderAll() {
        this.renderInicio();
        this.renderMarcos();
        this.renderBars();
        this.renderPeso();
        this.renderDiario();
        this.renderTreino();
        this.renderPlano();
        this.renderFichas();
        this.renderTreinoEvo();
        this.renderPerfil();
        this.renderCard();
        this.renderCad();
        this.renderMapa();
    }
    _bindGlobalEvents() {
        window.addEventListener('hashchange', () => this.handleRoute());
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') {
                this._hiddenAt = Date.now();
                return;
            }
            const nowIso = FormatUtils.getTodayIso();
            if (nowIso !== this._today) {
                const wasOnToday = this._activeDia === this._today;
                this._today = nowIso;
                if (wasOnToday)
                    this._activeDia = nowIso;
                this.renderAll();
            }
            if (this._hiddenAt && Date.now() - this._hiddenAt >= this._autoLockMs) {
                const st = this.getState();
                if (st && st.pin && st.lock !== false && this._unlocked) {
                    this._unlocked = false;
                    UiSessionStore.clearUnlock();
                    this.checkAppLock();
                }
            }
            this._hiddenAt = null;
        });
        ['pointerdown', 'keydown', 'touchstart'].forEach(ev => {
            window.addEventListener(ev, () => { if (this._unlocked)
                UiSessionStore.touchUnlock(); }, { passive: true });
        });
        window.addEventListener('scroll', () => {
            if (this._hasRenderedOnce)
                UiSessionStore.patch({ scrollY: window.scrollY || 0 });
        }, { passive: true });
        document.querySelectorAll('nav a[data-v]').forEach(a => {
            a.addEventListener('click', e => {
                const v = a.dataset.v;
                if (v) {
                    e.preventDefault();
                    window.location.hash = UiSessionStore.buildCanonicalHash(v, this._cad?.kind);
                }
            });
        });
        document.addEventListener('click', e => {
            const sb = e.target.closest('.segc button[data-v], .tabs button[data-v]');
            if (sb && !sb.dataset.cfgSmart) {
                const group = sb.parentElement;
                const forId = group.dataset.for;
                if (group.classList.contains('tabs') && sb.scrollIntoView) {
                    sb.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
                }
                const hiddenInput = forId ? document.getElementById(forId) : null;
                if (hiddenInput && hiddenInput.value !== sb.dataset.v) {
                    hiddenInput.value = sb.dataset.v;
                    group.querySelectorAll('button[data-v]').forEach(b => {
                        const isMatch = b === sb;
                        b.setAttribute('aria-pressed', isMatch);
                        b.classList.toggle('on', isMatch);
                    });
                    hiddenInput.dispatchEvent(new Event('change', { bubbles: true }));
                }
                if (forId === 'hSeg') {
                    UiSessionStore.patch({ hSeg: sb.dataset.v });
                    this._syncUrlSubtab('peso', sb.dataset.v);
                    this.showSaude(sb.dataset.v);
                }
                else if (forId === 'dSeg') {
                    const sub = sb.dataset.v;
                    UiSessionStore.patch({ dSeg: sub });
                    this._syncUrlSubtab('diario', sub);
                    const dDia = document.querySelector('#dDia');
                    const dCard = document.querySelector('#dCard');
                    if (dDia)
                        dDia.hidden = sub !== 'dia';
                    if (dCard)
                        dCard.hidden = sub !== 'card';
                }
                else if (forId === 'tSeg') {
                    const sub = sb.dataset.v;
                    UiSessionStore.patch({ tSeg: sub });
                    this._syncUrlSubtab('treino', sub);
                    ['plano', 'fichas', 'evo', 'mapa', 'hist'].forEach(k => {
                        const div = document.querySelector('#t' + k.charAt(0).toUpperCase() + k.slice(1));
                        if (div)
                            div.hidden = k !== sub;
                    });
                    if (sub === 'plano')
                        this.renderPlano();
                    else if (sub === 'fichas')
                        this.renderFichas();
                    else if (sub === 'evo')
                        this.renderTreinoEvo();
                    else if (sub === 'mapa')
                        this.renderMapa();
                    else if (sub === 'hist')
                        this.renderTreino();
                }
                else if (forId === 'cSeg') {
                    UiSessionStore.patch({ cSeg: sb.dataset.v });
                    this._syncUrlSubtab('cadastros', sb.dataset.v);
                    this.renderCadastrosSubtab(sb.dataset.v);
                }
                else if (forId === 'range') {
                    UiSessionStore.patch({ range: sb.dataset.v });
                    this.drawWeightChart();
                }
                return;
            }
            if (e.target.closest('#qWater')) {
                this.addWaterCup();
                return;
            }
            const cupBtn = e.target.closest('#cups .cup');
            if (cupBtn && cupBtn.dataset.c != null) {
                const idx = Number(cupBtn.dataset.c);
                const cur = (this._state.agua && this._state.agua[this._today]) || 0;
                if (!this._state.agua)
                    this._state.agua = {};
                this._state.agua[this._today] = cur === idx + 1 ? idx : idx + 1;
                this.save();
                this.renderInicio();
                return;
            }
            const addBtn = e.target.closest('[data-add]');
            if (addBtn) {
                const type = addBtn.dataset.add;
                if (type === 'peso')
                    this.showAddWeightSheet();
                else if (type === 'treino')
                    this.showAddWorkoutSheet();
                else if (type === 'comida')
                    this.showAddFoodSheet(addBtn.dataset.ref);
                return;
            }
            const delBtn = e.target.closest('[data-del]');
            if (delBtn) {
                const [k, id] = delBtn.dataset.del.split(':');
                this.deleteRecord(k, id);
                return;
            }
            const actBtn = e.target.closest('[data-act]');
            if (actBtn) {
                const act = actBtn.dataset.act;
                if (act === 'semana')
                    this.sheetSemana();
                else if (act === 'novaficha')
                    this.sheetEditFicha();
                else if (act === 'novoex')
                    this._cad.sheetExerc(null);
                else if (act === 'novaativ')
                    this._cad.sheetAtiv(null);
                return;
            }
            const goBtn = e.target.closest('[data-go]');
            if (goBtn) {
                this.handleStartWorkout(goBtn.dataset.go);
                return;
            }
            const edfBtn = e.target.closest('[data-edf]');
            if (edfBtn) {
                this.sheetEditFicha(edfBtn.dataset.edf);
                return;
            }
            const favBtn = e.target.closest('[data-fav]');
            if (favBtn) {
                this.sheetFavNew(favBtn.dataset.fav);
                return;
            }
            const bmBtn = e.target.closest('[data-bm]');
            if (bmBtn) {
                this._workoutView.toggleMapRegion(bmBtn.dataset.bm);
                return;
            }
            const mpBtn = e.target.closest('[data-mp]');
            if (mpBtn) {
                this._workoutView.toggleMapPhoto(mpBtn.dataset.mp);
            }
        });
        const dPrev = document.querySelector('#dPrev');
        if (dPrev) {
            dPrev.onclick = () => {
                const d = new Date(this._activeDia + 'T12:00');
                d.setDate(d.getDate() - 1);
                this._activeDia = d.toISOString().slice(0, 10);
                UiSessionStore.patch({ activeDia: this._activeDia });
                this.renderDiario();
            };
        }
        const dNext = document.querySelector('#dNext');
        if (dNext) {
            dNext.onclick = () => {
                if (this._activeDia < this._today) {
                    const d = new Date(this._activeDia + 'T12:00');
                    d.setDate(d.getDate() + 1);
                    this._activeDia = d.toISOString().slice(0, 10);
                    UiSessionStore.patch({ activeDia: this._activeDia });
                    this.renderDiario();
                }
            };
        }
        this._settings.bindSettingsEvents();
        document.addEventListener('change', e => {
            const t = e.target;
            if (!t || !t.id)
                return;
            if (t.id === 'fTema')
                this.setThemeMode(t.value);
            else if (t.id === 'fHome')
                this.setHomeView(t.value);
            else if (t.id === 'fBio')
                this.toggleBiometrics(t);
        });
        if (window.matchMedia) {
            const mq = window.matchMedia('(prefers-color-scheme: dark)');
            const onSys = () => {
                if ((this._state.mode || 'auto') === 'auto')
                    this.applyTheme('auto');
            };
            if (mq.addEventListener)
                mq.addEventListener('change', onSys);
        }
    }
    _syncUrlSubtab(view, sub) {
        UiSessionStore.syncUrlSubtab(this._currentView, view, sub);
    }
    handleRoute() {
        const savedUi = UiSessionStore.read();
        const hasHash = Boolean(location.hash && location.hash !== '#');
        const raw = hasHash ? location.hash.replace(/^#\/?/, '').trim() : (savedUi.fullHash || savedUi.view || '');
        let [h, sub] = raw.split('/');
        if (h === 'perfil')
            h = 'config';
        const v = this._views.includes(h) ? h : SettingsModel.normalizeHome(this._state.home);
        if (sub)
            UiSessionStore.applySubtab(this, v, sub);
        const prevView = this._currentView;
        const switchedView = prevView !== null && prevView !== v;
        this._currentView = v;
        const canonical = UiSessionStore.buildCanonicalHash(v, this._cad?.kind);
        UiSessionStore.patch({ view: v, fullHash: canonical });
        try {
            if (typeof history !== 'undefined' && history.replaceState && location.hash !== '#' + canonical) {
                history.replaceState(null, '', '#' + canonical);
            }
        }
        catch (_) { }
        document.querySelectorAll('.view').forEach(el => {
            const isMatch = el.id === 'v-' + v;
            el.classList.toggle('on', isMatch);
            el.style.display = isMatch ? 'block' : 'none';
        });
        document.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.dataset.v === v));
        const gear = document.querySelector('#gear');
        if (gear)
            gear.classList.toggle('on', v === 'config');
        if (v === 'peso')
            setTimeout(() => this.drawWeightChart(), 60);
        else if (v === 'treino' && (document.querySelector('#tSeg') || {}).value === 'evo')
            setTimeout(() => this.drawEvo(), 60);
        if (!this._hasRenderedOnce) {
            this._hasRenderedOnce = true;
            const savedScroll = Number(savedUi.scrollY) || 0;
            if (savedScroll > 0)
                requestAnimationFrame(() => window.scrollTo({ top: savedScroll, behavior: 'instant' }));
        }
        else if (switchedView) {
            UiSessionStore.patch({ scrollY: 0 });
            window.scrollTo({ top: 0, behavior: 'instant' });
        }
    }
    deleteRecord(kind, id) {
        if (!['pesos', 'comidas', 'treinos'].includes(kind))
            return;
        const probe = WeightModel.removeById(this._state[kind], id);
        if (!probe.removed)
            return;
        const r = this.commit(d => {
            d[kind] = WeightModel.removeById(d[kind], id).list;
        });
        if (!r.ok)
            return;
        this.renderAll();
        this._toast.show('Registro excluído.', () => {
            const back = this.commit(d => {
                d[kind] = WeightModel.restoreAt(d[kind], probe.removed, probe.index);
            });
            if (back.ok) {
                this.renderAll();
                this._toast.show('Registro restaurado.');
            }
        });
    }
    ico(k, tone = 't-fire') {
        return iconBadge(k, tone);
    }
    getIcoSvg(ic) {
        return ico(ic, 22);
    }
    applyTheme(mode, dsTheme = this._state.dsTheme) {
        const prefersDark = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
        const resolved = SettingsModel.resolveTheme(mode, prefersDark);
        const root = document.documentElement;
        root.dataset.mode = resolved;
        root.dataset.theme = resolved;
        root.classList.toggle('dark', resolved === 'dark');
        SettingsModel.applyDsTheme(dsTheme, resolved, document);
    }
    setThemeMode(mode) {
        const m = SettingsModel.normalizeMode(mode);
        if (this.commit(d => { d.mode = m; }).ok) {
            this.applyTheme(m);
            this._settings.renderThemeGallery();
        }
    }
    setDesignTheme(themeId) {
        const t = SettingsModel.normalizeDsTheme(themeId);
        if (this.commit(d => { d.dsTheme = t; }).ok)
            this.applyTheme(this._state.mode, t);
        return SettingsModel.getDsThemeById(t);
    }
    setHomeView(view) {
        const h = SettingsModel.normalizeHome(view);
        this.commit(d => { d.home = h; });
    }
    // --- DELEGAÇÕES CANÔNICAS AOS SUB-CONTROLLERS ---
    addWaterCup() { return this._dash.addWaterCup(); }
    renderMarcos() { return this._dash.renderMarcos(); }
    celebrateMilestones() { return this._dash.celebrateMilestones(); }
    renderInicio() { return this._dash.renderInicio(); }
    renderBars() { return this._dash.renderBars(); }
    renderDiario() { return this._dash.renderDiario(); }
    sheetFavNew(ref) { return this._dash.sheetFavNew(ref); }
    renderCard() { return this._dash.renderCard(); }
    renderPeso() { return this._weight.renderPeso(); }
    drawWeightChart() { return this._weight.drawWeightChart(); }
    showSaude(sub) { return this._weight.showSaude(sub); }
    showAddWeightSheet() { return this._weight.showAddWeightSheet(); }
    renderTreino() { return this._workoutView.renderTreino(); }
    planoDia(d) { return this._workoutView.planoDia(d); }
    kcalDe(met, min) { return this._workoutView.kcalDe(met, min); }
    treinoFeito(d) { return this._workoutView.treinoFeito(d); }
    goKey(p) { return this._workoutView.goKey(p); }
    renderPlano() { return this._workoutView.renderPlano(); }
    renderFichas() { return this._workoutView.renderFichas(); }
    renderTreinoEvo() { return this._workoutView.renderTreinoEvo(); }
    drawEvo() { return this._workoutView.drawEvo(); }
    renderMapa() { return this._workoutView.renderMapa(); }
    handleStartWorkout(goKey) { return this._workoutView.handleStartWorkout(goKey); }
    sheetSemana() { return this._workoutView.sheetSemana(); }
    sheetFicha(k, minP) { return this._workoutView.sheetFicha(k, minP); }
    startRestTimer() { return this._workoutView.startRestTimer(); }
    stopRestTimer() { return this._workoutView.stopRestTimer(); }
    sheetEditFicha(k) { return this._workoutView.sheetEditFicha(k); }
    renderPerfil() { return this._settings.renderPerfil(); }
    syncSegments() { return this._settings.syncSegments(); }
    renderBiometrics() { return this._settings.renderBiometrics(); }
    toggleBiometrics(sw) { return this._settings.toggleBiometrics(sw); }
    checkAppLock() { return this._settings.checkAppLock(); }
    promptRecoverPin() { return this._settings.promptRecoverPin(); }
    showChangePinSheet() { return this._settings.showChangePinSheet(); }
    ensureSeed() { return this._settings.ensureSeed(); }
    displayWordsModal() { return this._settings.displayWordsModal(); }
    showPrivacySheet() { return this._settings.showPrivacySheet(); }
    exportJsonBackup() { return this._settings.exportJsonBackup(); }
    promptImportJson() { return this._settings.promptImportJson(); }
    confirmWipeAllData() { return this._settings.confirmWipeAllData(); }
    renderCad() { this._cad.render(); }
    renderCadastrosSubtab(tab) { this._cad.setKind(tab); }
    showAddFoodSheet(categoriaPadrao) { this._reg.comida(categoriaPadrao); }
    showAddWorkoutSheet(id, minP) { this._reg.treino(id, minP); }
    startOnboarding() {
        const onb = new OnboardingController({
            getState: () => this._state,
            commit: fn => this.commit(fn),
            today: this._today,
            toast: this._toast,
            onShowPolicy: () => this.showPrivacySheet(),
            onDone: () => {
                this._unlocked = true;
                this.renderAll();
                this.handleRoute();
            }
        });
        onb.start();
    }
}
