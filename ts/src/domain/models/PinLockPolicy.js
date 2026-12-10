// @ts-nocheck
/**
 * Política de Tentativas de PIN (Domain, pura e sem I/O)
 * Limita força bruta local: 5 erros livres, depois atraso crescente persistido no estado.
 * Fonte canônica: stk-fit-core
 */
export const PIN_FREE_ATTEMPTS = 5;
const DELAYS_MS = [30000, 60000, 300000, 900000];
const MAX_DELAY_MS = DELAYS_MS[DELAYS_MS.length - 1];
export class PinLockPolicy {
    static _safeFails(state) {
        const raw = Number(state && state.pinFails);
        return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
    }
    static delayMsFor(fails) {
        const count = Number.isFinite(Number(fails)) ? Math.floor(Number(fails)) : 0;
        if (!(count >= PIN_FREE_ATTEMPTS))
            return 0;
        return DELAYS_MS[Math.min(count - PIN_FREE_ATTEMPTS, DELAYS_MS.length - 1)];
    }
    static remainingMs(state, now = Date.now()) {
        const until = Number(state && state.pinLockUntil) || 0;
        // Teto defensivo: valor adulterado no storage nunca trava além do maior atraso.
        return Math.min(MAX_DELAY_MS, Math.max(0, until - now));
    }
    static attemptsLeft(state) {
        return Math.max(0, PIN_FREE_ATTEMPTS - this._safeFails(state));
    }
    static registerFailure(state, now = Date.now()) {
        if (!state || typeof state !== 'object')
            return { fails: 0, delayMs: 0 };
        state.pinFails = this._safeFails(state) + 1;
        const delay = this.delayMsFor(state.pinFails);
        if (delay)
            state.pinLockUntil = now + delay;
        return { fails: state.pinFails, delayMs: delay };
    }
    static registerSuccess(state) {
        if (!state || typeof state !== 'object')
            return;
        state.pinFails = 0;
        delete state.pinLockUntil;
    }
}
