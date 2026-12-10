// @ts-nocheck
/**
 * Armazenamento efêmero da sessão visual (sessionStorage) do Fit Smart:
 * preserva rota ativa, sub-abas internas, dia do diário, filtros, posição de rolagem
 * e janela de sessão desbloqueada ao atualizar a página (F5).
 */
export const UI_STATE_KEY = 'fit_smart_ui_v1';
export const UNLOCK_TS_KEY = 'fit_smart_unlock_ts';
export class UiSessionStore {
    static read() {
        try {
            if (typeof sessionStorage === 'undefined')
                return {};
            const raw = sessionStorage.getItem(UI_STATE_KEY);
            return raw ? JSON.parse(raw) || {} : {};
        }
        catch (_) {
            return {};
        }
    }
    static patch(patch) {
        try {
            if (typeof sessionStorage === 'undefined')
                return;
            sessionStorage.setItem(UI_STATE_KEY, JSON.stringify({ ...UiSessionStore.read(), ...patch }));
        }
        catch (_) { }
    }
    static hasActiveUnlock(maxAgeMs) {
        try {
            if (typeof sessionStorage === 'undefined')
                return false;
            const ts = Number(sessionStorage.getItem(UNLOCK_TS_KEY) || 0);
            return ts > 0 && Date.now() - ts < maxAgeMs;
        }
        catch (_) {
            return false;
        }
    }
    static touchUnlock() {
        try {
            if (typeof sessionStorage !== 'undefined') {
                sessionStorage.setItem(UNLOCK_TS_KEY, String(Date.now()));
            }
        }
        catch (_) { }
    }
    static clearUnlock() {
        try {
            if (typeof sessionStorage !== 'undefined') {
                sessionStorage.removeItem(UNLOCK_TS_KEY);
            }
        }
        catch (_) { }
    }
    static hydrateControllers(app) {
        const ui = UiSessionStore.read();
        if (ui.activeDia && /^\d{4}-\d{2}-\d{2}$/.test(ui.activeDia) && ui.activeDia <= app._today) {
            app._activeDia = ui.activeDia;
        }
        if (ui.cSeg && ['ali', 'ex', 'fic', 'atv', 'fav'].includes(ui.cSeg))
            app._cad._kind = ui.cSeg;
        if (typeof ui.cQ === 'string')
            app._cad._q = ui.cQ;
        if (typeof ui.cGrp === 'string')
            app._cad._g = ui.cGrp;
        if (typeof ui.evoEx === 'string')
            app._workoutView._evoEx = ui.evoEx;
        if (ui.mapV && ['front', 'back'].includes(ui.mapV))
            app._workoutView._mapV = ui.mapV;
        if (typeof ui.mapSel === 'string')
            app._workoutView._mapSel = ui.mapSel;
        if (typeof ui.mapF === 'string')
            app._workoutView._mapF = ui.mapF;
        if (ui.range != null && document.querySelector('#range')) {
            document.querySelector('#range').value = String(ui.range);
        }
        return ui;
    }
    static applySubtab(app, view, sub) {
        if (!sub)
            return;
        if (view === 'peso' && ['peso', 'imc'].includes(sub)) {
            const inp = document.querySelector('#hSeg');
            if (inp)
                inp.value = sub;
            UiSessionStore.patch({ hSeg: sub });
            app.showSaude(sub);
        }
        else if (view === 'diario' && ['dia', 'card'].includes(sub)) {
            const inp = document.querySelector('#dSeg');
            if (inp)
                inp.value = sub;
            UiSessionStore.patch({ dSeg: sub });
            const dDia = document.querySelector('#dDia');
            const dCard = document.querySelector('#dCard');
            if (dDia)
                dDia.hidden = sub !== 'dia';
            if (dCard)
                dCard.hidden = sub !== 'card';
        }
        else if (view === 'treino' && ['plano', 'fichas', 'evo', 'mapa', 'hist'].includes(sub)) {
            const inp = document.querySelector('#tSeg');
            if (inp)
                inp.value = sub;
            UiSessionStore.patch({ tSeg: sub });
            ['plano', 'fichas', 'evo', 'mapa', 'hist'].forEach(k => {
                const div = document.querySelector('#t' + k.charAt(0).toUpperCase() + k.slice(1));
                if (div)
                    div.hidden = k !== sub;
            });
        }
        else if (view === 'cadastros' && ['ali', 'ex', 'fic', 'atv', 'fav'].includes(sub)) {
            const inp = document.querySelector('#cSeg');
            if (inp)
                inp.value = sub;
            UiSessionStore.patch({ cSeg: sub });
            if (app._cad && app._cad.kind !== sub)
                app._cad.setKind(sub);
        }
        app.syncSegments();
    }
    static restoreAllSubtabs(app, ui) {
        if (ui.hSeg)
            UiSessionStore.applySubtab(app, 'peso', ui.hSeg);
        if (ui.dSeg)
            UiSessionStore.applySubtab(app, 'diario', ui.dSeg);
        if (ui.tSeg)
            UiSessionStore.applySubtab(app, 'treino', ui.tSeg);
        if (ui.cSeg)
            UiSessionStore.applySubtab(app, 'cadastros', ui.cSeg);
        app.syncSegments();
    }
    static buildCanonicalHash(view, cadKind) {
        const ui = UiSessionStore.read();
        if (view === 'peso')
            return `peso/${ui.hSeg || (document.querySelector('#hSeg') || {}).value || 'peso'}`;
        if (view === 'diario')
            return `diario/${ui.dSeg || (document.querySelector('#dSeg') || {}).value || 'dia'}`;
        if (view === 'treino')
            return `treino/${ui.tSeg || (document.querySelector('#tSeg') || {}).value || 'plano'}`;
        if (view === 'cadastros')
            return `cadastros/${cadKind || ui.cSeg || 'ali'}`;
        return view;
    }
    static syncUrlSubtab(currentView, view, sub) {
        try {
            if (currentView === view && typeof history !== 'undefined' && history.replaceState) {
                const nextHash = `#${view}/${sub}`;
                if (window.location.hash !== nextHash)
                    history.replaceState(null, '', nextHash);
            }
        }
        catch (_) { }
    }
}
