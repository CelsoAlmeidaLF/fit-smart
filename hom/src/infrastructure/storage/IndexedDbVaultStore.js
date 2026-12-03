import { bytesToBase64, base64ToBytes } from '../security/PinCryptoCore.js';

/**
 * Armazenamento Local-First em IndexedDB com Cifragem AES-256-GCM Opcional em Repouso
 * - Degrada com segurança em ambientes sem IndexedDB (ex.: node:test ou modo privado restrito).
 * - Compatível com dados legados em texto claro e com migração transparente a partir do localStorage.
 * Fonte canônica: stk-fit-core
 */
const DEFAULT_DB_NAME = 'stk-fitness-vault-db';
const DEFAULT_STORE_NAME = 'states';
const VAULT_ENVELOPE_MAGIC = 'stk-aes-gcm-v1';
const VAULT_PBKDF2_ITERS = 310000;

async function deriveAesKey(passphrase, salt, iterations = VAULT_PBKDF2_ITERS) {
  if (!globalThis.crypto || !crypto.subtle) {
    throw new Error('WebCrypto indisponível para cifragem do cofre.');
  }
  const baseKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(String(passphrase)),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export class VaultCipher {
  static isEncryptedEnvelope(value) {
    return !!(
      value &&
      typeof value === 'object' &&
      value.__vault === VAULT_ENVELOPE_MAGIC &&
      typeof value.salt === 'string' &&
      typeof value.iv === 'string' &&
      typeof value.ct === 'string'
    );
  }

  static async encryptJson(payload, passphrase, iterations = VAULT_PBKDF2_ITERS) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveAesKey(passphrase, salt, iterations);
    const plaintext = new TextEncoder().encode(JSON.stringify(payload));
    const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
    return {
      __vault: VAULT_ENVELOPE_MAGIC,
      alg: 'AES-256-GCM',
      kdf: 'PBKDF2-SHA256',
      it: iterations,
      salt: bytesToBase64(salt),
      iv: bytesToBase64(iv),
      ct: bytesToBase64(cipherBuf),
      updatedAt: Date.now()
    };
  }

  static async decryptJson(envelope, passphrase) {
    if (!this.isEncryptedEnvelope(envelope)) {
      throw new Error('Envelope de cofre inválido.');
    }
    const iterations = Number(envelope.it) || VAULT_PBKDF2_ITERS;
    const key = await deriveAesKey(passphrase, base64ToBytes(envelope.salt), iterations);
    const plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToBytes(envelope.iv) },
      key,
      base64ToBytes(envelope.ct)
    );
    return JSON.parse(new TextDecoder().decode(plainBuf));
  }
}

export class IndexedDbVaultStore {
  constructor({ dbName = DEFAULT_DB_NAME, storeName = DEFAULT_STORE_NAME, idbFactory = null } = {}) {
    this._dbName = dbName;
    this._storeName = storeName;
    this._idbFactory = idbFactory;
    this._dbPromise = null;
    this._memoryFallback = new Map();
  }

  _getFactory() {
    if (this._idbFactory) return this._idbFactory;
    return typeof globalThis !== 'undefined' && globalThis.indexedDB ? globalThis.indexedDB : null;
  }

  isSupported() {
    return !!this._getFactory();
  }

  async _open() {
    const factory = this._getFactory();
    if (!factory) return null;
    if (!this._dbPromise) {
      this._dbPromise = new Promise((resolve, reject) => {
        try {
          const req = factory.open(this._dbName, 1);
          req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains(this._storeName)) {
              db.createObjectStore(this._storeName);
            }
          };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error || new Error('Falha ao abrir IndexedDB'));
        } catch (err) {
          reject(err);
        }
      }).catch(err => {
        this._dbPromise = null;
        console.warn('[IndexedDbVaultStore] Fallback em memória:', err);
        return null;
      });
    }
    return this._dbPromise;
  }

  async getRaw(key) {
    const db = await this._open();
    if (!db) return this._memoryFallback.has(key) ? structuredClone(this._memoryFallback.get(key)) : null;
    return new Promise((resolve, reject) => {
      const tx = db.transaction(this._storeName, 'readonly');
      const req = tx.objectStore(this._storeName).get(key);
      req.onsuccess = () => resolve(req.result === undefined ? null : req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async setRaw(key, value) {
    const db = await this._open();
    if (!db) {
      this._memoryFallback.set(key, structuredClone(value));
      return true;
    }
    return new Promise((resolve, reject) => {
      const tx = db.transaction(this._storeName, 'readwrite');
      tx.objectStore(this._storeName).put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Transação IndexedDB abortada'));
    });
  }

  async deleteKey(key) {
    const db = await this._open();
    if (!db) {
      this._memoryFallback.delete(key);
      return true;
    }
    return new Promise((resolve, reject) => {
      const tx = db.transaction(this._storeName, 'readwrite');
      tx.objectStore(this._storeName).delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async saveRecord(key, payload, passphrase = null) {
    const dataToStore = passphrase ? await VaultCipher.encryptJson(payload, passphrase) : payload;
    await this.setRaw(key, dataToStore);
    return { encrypted: !!passphrase };
  }

  async loadRecord(key, passphrase = null) {
    const raw = await this.getRaw(key);
    if (raw === null) return { found: false, encrypted: false, locked: false, data: null };
    if (VaultCipher.isEncryptedEnvelope(raw)) {
      if (!passphrase) return { found: true, encrypted: true, locked: true, data: null };
      const data = await VaultCipher.decryptJson(raw, passphrase);
      return { found: true, encrypted: true, locked: false, data };
    }
    return { found: true, encrypted: false, locked: false, data: raw };
  }
}
