// @ts-nocheck
/**
 * Gerenciador de Screen Wake Lock API (Infraestrutura Mobile/PWA)
 * Mantém a tela acesa durante treinos ativos e descansos, readquirindo o lock
 * automaticamente quando a aba retorna ao primeiro plano (`visibilitychange`).
 * Fonte canônica: stk-fit-core
 */
export class WakeLockManager {
    constructor({ nav = null, doc = null } = {}) {
        this._nav = nav;
        this._doc = doc;
        this._sentinel = null;
        this._requesting = null;
        this._activeReasons = new Set();
        this._visibilityBound = false;
        this._onVisibilityChange = () => {
            const d = this._getDoc();
            if (d && d.visibilityState === 'visible' && this._activeReasons.size > 0) {
                this._requestSentinel();
            }
        };
    }
    _getNav() {
        if (this._nav)
            return this._nav;
        return typeof navigator !== 'undefined' ? navigator : null;
    }
    _getDoc() {
        if (this._doc)
            return this._doc;
        return typeof document !== 'undefined' ? document : null;
    }
    isSupported() {
        const n = this._getNav();
        return !!(n && n.wakeLock && typeof n.wakeLock.request === 'function');
    }
    get isLocked() {
        return !!(this._sentinel && !this._sentinel.released);
    }
    get activeReasons() {
        return Array.from(this._activeReasons);
    }
    async acquire(reason = 'workout') {
        this._activeReasons.add(String(reason));
        this._bindVisibility();
        return this._requestSentinel();
    }
    async release(reason = 'workout') {
        this._activeReasons.delete(String(reason));
        if (this._activeReasons.size > 0)
            return false;
        this._unbindVisibility();
        return this._releaseSentinel();
    }
    async releaseAll() {
        this._activeReasons.clear();
        this._unbindVisibility();
        return this._releaseSentinel();
    }
    _bindVisibility() {
        if (this._visibilityBound)
            return;
        const d = this._getDoc();
        if (d && typeof d.addEventListener === 'function') {
            d.addEventListener('visibilitychange', this._onVisibilityChange);
            this._visibilityBound = true;
        }
    }
    _unbindVisibility() {
        if (!this._visibilityBound)
            return;
        const d = this._getDoc();
        if (d && typeof d.removeEventListener === 'function') {
            d.removeEventListener('visibilitychange', this._onVisibilityChange);
        }
        this._visibilityBound = false;
    }
    async _requestSentinel() {
        if (!this.isSupported())
            return false;
        if (this.isLocked)
            return true;
        if (this._requesting)
            return this._requesting;
        this._requesting = (async () => {
            try {
                const n = this._getNav();
                const sentinel = await n.wakeLock.request('screen');
                if (this._activeReasons.size === 0) {
                    try {
                        await sentinel.release();
                    }
                    catch (_) { }
                    return false;
                }
                this._sentinel = sentinel;
                if (sentinel && typeof sentinel.addEventListener === 'function') {
                    sentinel.addEventListener('release', () => {
                        if (this._sentinel === sentinel)
                            this._sentinel = null;
                    });
                }
                return true;
            }
            catch (e) {
                // Ex.: bateria fraca, aba em background ou permissão negada pelo SO
                return false;
            }
            finally {
                this._requesting = null;
            }
        })();
        return this._requesting;
    }
    async _releaseSentinel() {
        const sentinel = this._sentinel;
        this._sentinel = null;
        if (!sentinel)
            return false;
        try {
            await sentinel.release();
            return true;
        }
        catch (_) {
            return false;
        }
    }
}
export const sharedWakeLock = new WakeLockManager();
