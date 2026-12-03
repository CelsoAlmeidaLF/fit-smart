/**
 * Política de Tentativas de PIN (Domain, pura e sem I/O)
 * Limita força bruta local: 5 erros livres, depois atraso crescente persistido no estado.
 * Fonte canônica: stk-fit-core
 */
export const PIN_FREE_ATTEMPTS = 5;
const DELAYS_MS = [30000, 60000, 300000, 900000];
const MAX_DELAY_MS = DELAYS_MS[DELAYS_MS.length - 1];

export class PinLockPolicy {
  static delayMsFor(fails) {
    if (!(fails >= PIN_FREE_ATTEMPTS)) return 0;
    return DELAYS_MS[Math.min(fails - PIN_FREE_ATTEMPTS, DELAYS_MS.length - 1)];
  }

  static remainingMs(state, now = Date.now()) {
    const until = Number(state && state.pinLockUntil) || 0;
    // Teto defensivo: valor adulterado no storage nunca trava além do maior atraso.
    return Math.min(MAX_DELAY_MS, Math.max(0, until - now));
  }

  static attemptsLeft(state) {
    return Math.max(0, PIN_FREE_ATTEMPTS - (Number(state && state.pinFails) || 0));
  }

  static registerFailure(state, now = Date.now()) {
    state.pinFails = (Number(state.pinFails) || 0) + 1;
    const delay = this.delayMsFor(state.pinFails);
    if (delay) state.pinLockUntil = now + delay;
    return { fails: state.pinFails, delayMs: delay };
  }

  static registerSuccess(state) {
    state.pinFails = 0;
    delete state.pinLockUntil;
  }
}
