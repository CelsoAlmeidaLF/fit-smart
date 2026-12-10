// @ts-nocheck
/**
 * Domínio: marcos da jornada de peso (um a cada 5 kg, o último é a meta).
 * Portado do bkp (marcos / menorPeso / rMarcos / checkMarcos) sem DOM.
 */
export class MilestoneModel {
    static STEP_KG = 5;
    static WINDOW = 6;
    /** Lista decrescente de marcos entre o peso inicial e a meta (inclui a meta). */
    static list(ini, meta) {
        const i = Number(ini), m = Number(meta);
        const out = [];
        if (!(Number.isFinite(i) && Number.isFinite(m) && i > m))
            return out;
        let mk = Math.floor((i - 0.001) / this.STEP_KG) * this.STEP_KG;
        while (mk > m + 0.001) {
            out.push(mk);
            mk -= this.STEP_KG;
        }
        out.push(m);
        return out;
    }
    /** Menor peso já registrado (ou o inicial, se não há registros). */
    static lowestWeight(pesos, ini) {
        const kgs = (Array.isArray(pesos) ? pesos : []).map(p => Number(p && p.kg)).filter(Number.isFinite);
        return kgs.length ? Math.min(...kgs) : Number(ini);
    }
    /** Marcos já alcançados e ainda não celebrados (mkOk). */
    static pending(state) {
        const p = (state && state.perfil) || {};
        const low = this.lowestWeight(state && state.pesos, p.ini);
        const done = new Set((state && state.mkOk) || []);
        return this.list(p.ini, p.meta).filter(m => low <= m && !done.has(m));
    }
    /**
     * Dados da celebração para os marcos recém-alcançados.
     * Devolve null se não há nada novo.
     */
    static celebration(state) {
        const novos = this.pending(state);
        if (!novos.length)
            return null;
        const p = state.perfil;
        const low = this.lowestWeight(state.pesos, p.ini);
        const m = Math.min(...novos);
        return { novos, marco: m, fim: m === Number(p.meta), perdidos: Math.max(0, Number(p.ini) - low) };
    }
    /** Visão do cartão "Marcos da jornada" (estado dos degraus, próximo marco, progresso). */
    static journey(state, nowKg) {
        const p = state.perfil || {};
        const M = this.list(p.ini, p.meta);
        if (!M.length)
            return null;
        const low = this.lowestWeight(state.pesos, p.ini);
        const now = Number.isFinite(Number(nowKg)) ? Number(nowKg) : low;
        const ni = M.findIndex(m => low > m);
        const ok = ni < 0 ? M.length : ni;
        const nx = ni < 0 ? null : M[ni];
        const prev = ni > 0 ? M[ni - 1] : Number(p.ini);
        const W = this.WINDOW;
        const a = Math.max(0, Math.min((ni < 0 ? M.length - 1 : ni) - 2, M.length - W));
        const V = M.slice(a, a + W);
        const n = V.length;
        const doneInWin = V.filter(m => low <= m).length;
        const frac = nx !== null && prev !== nx ? Math.max(0, Math.min(1, (prev - now) / (prev - nx))) : 0;
        const pp = n > 1
            ? Math.max(0, Math.min(1, (doneInWin - 1 + (nx !== null && V.includes(nx) && doneInWin > 0 ? frac : 0)) / (n - 1)))
            : 0;
        const prog = nx === null ? 100 : Math.max(0, Math.min(100, frac * 100));
        return {
            all: M,
            reached: ok,
            total: M.length,
            next: nx,
            remainingKg: nx === null ? 0 : Math.max(0, now - nx),
            progressPct: prog,
            stepProgress: pp,
            window: V.map(m => ({
                kg: m,
                status: low <= m ? 'ok' : m === nx ? 'nx' : 'fu',
                isGoal: m === M[M.length - 1]
            })),
            hiddenBefore: a > 0,
            hiddenAfter: a + W < M.length
        };
    }
}
