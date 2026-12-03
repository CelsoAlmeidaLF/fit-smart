/**
 * Núcleo Criptográfico de PIN (Infraestrutura, compartilhado entre Fit Força e Fit Smart)
 * PBKDF2-SHA256 com 600.000 iterações + salt aleatório de 16 bytes + comparação constant-time.
 * Fonte canônica: stk-fit-core
 */
export const PIN_ITERATIONS = 600000;
export const PIN_PREFIX = 'pbkdf2-sha256';

export const bytesToBase64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
export const base64ToBytes = txt => Uint8Array.from(atob(txt), c => c.charCodeAt(0));

export function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function derivePinBits(pin, salt, iterations) {
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(String(pin)),
    'PBKDF2',
    false,
    ['deriveBits']
  );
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
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const bits = await derivePinBits(pin, salt, iterations);
    return `${PIN_PREFIX}$${iterations}$${bytesToBase64(salt)}$${bytesToBase64(bits)}`;
  }

  static isLegacyPinRecord(stored) {
    return typeof stored === 'string' && stored.length > 0 && !stored.startsWith(PIN_PREFIX + '$');
  }

  /**
   * Verifica PIN contra registro PBKDF2 ou contra hashes legados fornecidos pelo caller.
   * @param {string} pin
   * @param {string} stored
   * @param {Array<(pin:string)=>Promise<string>|string>} legacyHashers
   */
  static async verifyPin(pin, stored, legacyHashers = []) {
    if (typeof stored !== 'string' || !stored) return false;
    if (stored.startsWith(PIN_PREFIX + '$')) {
      try {
        const [, it, saltB64, hashB64] = stored.split('$');
        const iterations = Number(it);
        if (!(iterations >= 1000 && iterations <= 5000000) || !saltB64 || !hashB64) return false;
        const bits = await derivePinBits(pin, base64ToBytes(saltB64), iterations);
        return safeEqual(bytesToBase64(bits), hashB64);
      } catch (e) {
        return false;
      }
    }

    for (const hasher of legacyHashers) {
      try {
        const candidate = await hasher(pin);
        if (typeof candidate === 'string' && safeEqual(candidate, stored)) {
          return true;
        }
      } catch (_) {
        /* continua para o próximo hasher legado */
      }
    }
    return false;
  }
}
