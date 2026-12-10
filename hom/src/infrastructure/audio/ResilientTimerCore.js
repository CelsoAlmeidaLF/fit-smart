// @ts-nocheck
/**
 * Motor Resiliente de Cronômetro + Áudio + Feedback Háptico para PWA Mobile
 * - Calcula tempo restante exclusivamente por timestamp (`targetEnd - now()`),
 *   evitando deriva quando o SO suspende timers em segundo plano.
 * - Recalibra imediatamente no evento `visibilitychange` (retorno do bloqueio de tela).
 * - Reutiliza e desbloqueia um único `AudioContext` no gesto do usuário (compatível com iOS/Android).
 * Fonte canônica: stk-fit-core
 */
export class ResilientAudioHaptics {
    static _ctx = null;
    static _getAudioContextClass() {
        if (typeof window === 'undefined')
            return null;
        return window.AudioContext || window.webkitAudioContext || null;
    }
    /** Deve ser chamado dentro de um clique/toque do usuário para liberar reprodução no iOS/Android. */
    static unlock() {
        try {
            const AudioCtx = this._getAudioContextClass();
            if (!AudioCtx)
                return false;
            if (!this._ctx || this._ctx.state === 'closed') {
                this._ctx = new AudioCtx();
            }
            if (this._ctx.state === 'suspended' && typeof this._ctx.resume === 'function') {
                this._ctx.resume().catch(() => { });
            }
            return true;
        }
        catch (_) {
            return false;
        }
    }
    static playAlert({ pattern = [200, 100, 200, 100, 300], frequencies = [880, 880, 1174.66] } = {}) {
        try {
            const AudioCtx = this._getAudioContextClass();
            if (AudioCtx) {
                if (!this._ctx || this._ctx.state === 'closed') {
                    this._ctx = new AudioCtx();
                }
                const ctx = this._ctx;
                const scheduleTones = () => {
                    const baseTime = ctx.currentTime;
                    frequencies.forEach((freq, idx) => {
                        const offset = idx * 0.24;
                        const osc = ctx.createOscillator();
                        const gain = ctx.createGain();
                        osc.type = 'sine';
                        osc.frequency.value = freq;
                        osc.connect(gain);
                        gain.connect(ctx.destination);
                        gain.gain.setValueAtTime(0.2, baseTime + offset);
                        gain.gain.exponentialRampToValueAtTime(0.001, baseTime + offset + 0.2);
                        osc.start(baseTime + offset);
                        osc.stop(baseTime + offset + 0.21);
                    });
                };
                if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
                    ctx.resume().then(scheduleTones).catch(() => { });
                }
                else {
                    scheduleTones();
                }
            }
        }
        catch (_) {
            /* fallback silencioso */
        }
        try {
            if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                navigator.vibrate(pattern);
            }
        }
        catch (_) {
            /* dispositivo sem motor háptico */
        }
    }
}
export class ResilientTimerCore {
    constructor({ now = () => Date.now(), onTick = null, onComplete = null, doc = null, wakeLock = null, reason = 'rest-timer' } = {}) {
        this._now = now;
        this._onTick = onTick;
        this._onComplete = onComplete;
        this._doc = doc;
        this._wakeLock = wakeLock;
        this._reason = reason;
        this._targetEnd = 0;
        this._secondsLeft = 0;
        this._intervalId = null;
        this._visibilityBound = false;
        this._onVisibilityChange = () => {
            if (this._intervalId)
                this.reconcile();
        };
    }
    get isRunning() {
        return this._secondsLeft > 0 && this._intervalId !== null;
    }
    get secondsLeft() {
        return this._secondsLeft;
    }
    get targetEnd() {
        return this._targetEnd;
    }
    get formattedTime() {
        const mins = Math.floor(this._secondsLeft / 60);
        const secs = String(this._secondsLeft % 60).padStart(2, '0');
        return `${mins}:${secs}`;
    }
    start(seconds) {
        this.stop({ silent: true });
        ResilientAudioHaptics.unlock();
        const raw = Number(seconds);
        if (Number.isFinite(raw) && raw <= 0) {
            this._emitTick();
            return;
        }
        const duration = Math.max(1, Math.round(Number.isFinite(raw) ? raw : 60));
        this._secondsLeft = duration;
        this._targetEnd = this._now() + duration * 1000;
        this._bindVisibility();
        if (this._wakeLock)
            this._wakeLock.acquire(this._reason);
        this._intervalId = setInterval(() => this.reconcile(), 250);
        this._emitTick();
    }
    addTime(seconds = 30) {
        const delta = Number(seconds);
        if (!Number.isFinite(delta))
            return;
        if (!this.isRunning) {
            if (delta > 0)
                this.start(delta);
            return;
        }
        this._targetEnd += delta * 1000;
        this.reconcile();
    }
    /** Recalcula o tempo restante a partir do relógio do sistema (resiliente a background). */
    reconcile() {
        if (!Number.isFinite(this._targetEnd) || !this._targetEnd)
            return 0;
        const left = Math.max(0, Math.ceil((this._targetEnd - this._now()) / 1000));
        const changed = left !== this._secondsLeft;
        this._secondsLeft = left;
        if (left <= 0) {
            this.stop({ silent: true });
            this._emitTick();
            if (typeof this._onComplete === 'function')
                this._onComplete();
            return 0;
        }
        if (changed)
            this._emitTick();
        return left;
    }
    stop({ silent = false } = {}) {
        if (this._intervalId !== null) {
            clearInterval(this._intervalId);
            this._intervalId = null;
        }
        this._targetEnd = 0;
        this._secondsLeft = 0;
        this._unbindVisibility();
        if (this._wakeLock)
            this._wakeLock.release(this._reason);
        if (!silent)
            this._emitTick();
    }
    _emitTick() {
        if (typeof this._onTick === 'function') {
            this._onTick({
                isRunning: this.isRunning,
                secondsLeft: this._secondsLeft,
                formatted: this.formattedTime,
                targetEnd: this._targetEnd
            });
        }
    }
    _getDoc() {
        if (this._doc)
            return this._doc;
        return typeof document !== 'undefined' ? document : null;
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
}
