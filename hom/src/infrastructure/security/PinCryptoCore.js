// @ts-nocheck
/**
 * Núcleo Criptográfico de PIN (Infraestrutura, compartilhado entre Fit Força e Fit Smart)
 * PBKDF2-SHA256 com 600.000 iterações + salt aleatório de 16 bytes + comparação constant-time.
 * Fonte canônica: stk-fit-core
 */
export const PIN_ITERATIONS = 600000;
export const PIN_PREFIX = 'pbkdf2-sha256';
export const PIN_MIN_ITERATIONS = 1000;
export const PIN_MAX_ITERATIONS = 1500000;
export const bytesToBase64 = buf => {
    const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
};
export const base64ToBytes = txt => Uint8Array.from(atob(txt), c => c.charCodeAt(0));
export function safeEqual(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string')
        return false;
    const maxLen = Math.max(a.length, b.length);
    let diff = a.length ^ b.length;
    for (let i = 0; i < maxLen; i++) {
        const ca = i < a.length ? a.charCodeAt(i) : 0;
        const cb = i < b.length ? b.charCodeAt(i) : 0;
        diff |= ca ^ cb;
    }
    return diff === 0;
}
export async function derivePinBits(pin, salt, iterations) {
    const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(pin)), 'PBKDF2', false, ['deriveBits']);
    return crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, material, 256);
}
export class PinCryptoCore {
    static isValidPinFormat(pin) {
        return /^\d{4,6}$/.test(String(pin || ''));
    }
    /**
     * Registro forte de PIN: PBKDF2-SHA256 com sal aleatório (nunca o PIN em claro).
     * Formato: pbkdf2-sha256$<iterações>$<sal b64>$<hash b64>
     */
    static async createPinRecord(pin, iterations = PIN_ITERATIONS) {
        if (!globalThis.crypto || !crypto.subtle) {
            throw new Error('WebCrypto indisponível (abra o app por HTTPS ou localhost).');
        }
        if (!this.isValidPinFormat(pin)) {
            throw new Error('Formato de PIN inválido (use de 4 a 6 dígitos).');
        }
        const iters = Math.trunc(Number(iterations));
        if (!Number.isFinite(iters) || iters < 1000 || iters > PIN_MAX_ITERATIONS) {
            throw new Error('Número de iterações PBKDF2 fora dos limites permitidos.');
        }
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const bits = await derivePinBits(pin, salt, iters);
        return `${PIN_PREFIX}$${iters}$${bytesToBase64(salt)}$${bytesToBase64(bits)}`;
    }
    static isLegacyPinRecord(stored) {
        if (typeof stored !== 'string' || !stored)
            return false;
        if (!stored.startsWith(PIN_PREFIX + '$'))
            return true;
        const parts = stored.split('$');
        if (parts.length !== 4)
            return true;
        const iters = Number(parts[1]);
        return !Number.isFinite(iters) || iters < PIN_MIN_ITERATIONS;
    }
    /**
     * Verifica PIN contra registro PBKDF2 ou contra hashes legados fornecidos pelo caller.
     * @param {string} pin
     * @param {string} stored
     * @param {Array<(pin:string)=>Promise<string>|string>} legacyHashers
     */
    static async verifyPin(pin, stored, legacyHashers = []) {
        if (typeof stored !== 'string' || !stored)
            return false;
        if (stored.startsWith(PIN_PREFIX + '$')) {
            try {
                const parts = stored.split('$');
                if (parts.length !== 4)
                    return false;
                const [, it, saltB64, hashB64] = parts;
                const iterations = Number(it);
                if (!Number.isInteger(iterations) || iterations < 1000 || iterations > PIN_MAX_ITERATIONS || !saltB64 || !hashB64) {
                    return false;
                }
                const salt = base64ToBytes(saltB64);
                if (salt.length < 8)
                    return false;
                const bits = await derivePinBits(pin, salt, iterations);
                return safeEqual(bytesToBase64(bits), hashB64);
            }
            catch (e) {
                return false;
            }
        }
        for (const hasher of legacyHashers) {
            try {
                const candidate = await hasher(pin);
                if (typeof candidate === 'string' && safeEqual(candidate, stored)) {
                    return true;
                }
            }
            catch (_) {
                /* continua para o próximo hasher legado */
            }
        }
        return false;
    }
}
