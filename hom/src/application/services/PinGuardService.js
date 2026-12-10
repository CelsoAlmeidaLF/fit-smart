// @ts-nocheck
import { PinLockPolicy } from '../../domain/models/PinLockPolicy.js';
import { PinCryptoCore } from '../../infrastructure/security/PinCryptoCore.js';
let _defaultCryptoAdapter = null;
let _resolvedAdapterPromise = null;
let _checkChain = Promise.resolve();
async function resolveCryptoAdapter(explicitAdapter = null) {
    if (explicitAdapter)
        return explicitAdapter;
    if (_defaultCryptoAdapter)
        return _defaultCryptoAdapter;
    if (!_resolvedAdapterPromise) {
        _resolvedAdapterPromise = import('../../infrastructure/security/BiometricsAdapter.js')
            .then(mod => mod.BiometricsAdapter || PinCryptoCore)
            .catch(() => PinCryptoCore);
    }
    return _resolvedAdapterPromise;
}
/**
 * Verificação de PIN com limite de tentativas, compartilhada pelo bloqueio de entrada
 * e pelas confirmações em Configurações (alterar PIN, desligar bloqueio, ver palavras).
 * Os contadores ficam no estado persistido: recarregar a página não os zera.
 * Também realiza migração transparente de hashes legados (SHA-256 / btoa) para PBKDF2-SHA256 600k.
 * Fonte canônica: stk-fit-core
 */
export class PinGuardService {
    static setCryptoAdapter(adapter) {
        _defaultCryptoAdapter = adapter || null;
    }
    static fmtWait(ms) {
        const sec = Math.ceil(ms / 1000);
        return sec >= 60 ? `${Math.ceil(sec / 60)} min` : `${sec} s`;
    }
    static waitMessage(storage) {
        const ms = PinLockPolicy.remainingMs(storage.loadState());
        return ms > 0 ? `Muitas tentativas. Aguarde ${this.fmtWait(ms)}.` : '';
    }
    static errorMessage(storage) {
        const st = storage.loadState();
        if (PinLockPolicy.remainingMs(st) > 0)
            return this.waitMessage(storage);
        const left = PinLockPolicy.attemptsLeft(st);
        return left > 0 ? `PIN incorreto. ${left} tentativa(s) antes do bloqueio temporário.` : 'PIN incorreto.';
    }
    /**
     * true se o PIN digitado confere.
     * Erro com o PIN completo conta como tentativa (serializado contra TOCTOU).
     * Se o registro armazenado for legado, migra automaticamente para PBKDF2-SHA256.
     */
    static async check(storage, v, { autoUpgrade = true, cryptoAdapter = null } = {}) {
        const run = async () => {
            if (typeof v !== 'string')
                return false;
            const st = storage.loadState();
            if (PinLockPolicy.remainingMs(st) > 0)
                return false;
            const len = st.pinLen || 6;
            if (st.pinLen && v.length !== len)
                return false;
            const adapter = await resolveCryptoAdapter(cryptoAdapter);
            if (await adapter.verifyPin(v, st.pin)) {
                let dirty = (Number(st.pinFails) || 0) > 0 || !!st.pinLockUntil;
                PinLockPolicy.registerSuccess(st);
                if (autoUpgrade && typeof adapter.isLegacyPinRecord === 'function' && adapter.isLegacyPinRecord(st.pin)) {
                    try {
                        st.pin = await adapter.createPinRecord(v);
                        if (!st.pinLen)
                            st.pinLen = String(v).length;
                        dirty = true;
                    }
                    catch (_) {
                        /* mantém acesso mesmo se WebCrypto estiver indisponível no contexto atual */
                    }
                }
                if (dirty)
                    storage.saveState(st);
                return true;
            }
            const isCompleteAttempt = st.pinLen ? v.length === len : (v.length >= 4 && v.length <= 6);
            if (isCompleteAttempt) {
                PinLockPolicy.registerFailure(st);
                storage.saveState(st);
            }
            return false;
        };
        const next = _checkChain.then(run, run);
        _checkChain = next.then(() => { }, () => { });
        return next;
    }
    static registerSuccess(storage) {
        const st = storage.loadState();
        PinLockPolicy.registerSuccess(st);
        storage.saveState(st);
    }
    /** Opções prontas para PinPad.render({ mode: 'verify', ... }). */
    static padOptions(storage, options = {}) {
        return {
            len: storage.loadState().pinLen,
            locked: () => this.waitMessage(storage),
            err: () => this.errorMessage(storage),
            check: v => this.check(storage, v, options)
        };
    }
}
