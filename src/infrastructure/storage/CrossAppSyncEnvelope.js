import { VaultCipher } from './IndexedDbVaultStore.js';

/**
 * Protocolo de Sincronização Cross-App Independente de Origem (Fit Força <-> Fit Smart)
 * Permite trocar peso corporal e sessões de treino entre os dois apps mesmo quando
 * executam em origens isoladas (Capacitor / Play Store / domínios diferentes),
 * garantindo integridade via SHA-256 e confidencialidade opcional via AES-256-GCM.
 * Fonte canônica: stk-fit-core
 */
export const CROSS_APP_SCHEMA = 'stk-fitness-sync-v1';

async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(String(text));
  if (globalThis.crypto && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(buf))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback determinístico caso WebCrypto esteja indisponível
  let h = 2166136261;
  for (const b of bytes) {
    h ^= b;
    h = Math.imul(h, 16777619);
  }
  return 'fnv1a-' + (h >>> 0).toString(16).padStart(8, '0');
}

export class CrossAppSyncEnvelope {
  /**
   * Constrói um envelope portátil pronto para exportação/compartilhamento.
   * @param {{source:'fit-force'|'fit-smart', weightKg?:number|null, workouts?:Array<object>, passphrase?:string|null}} opts
   */
  static async create({ source, weightKg = null, workouts = [], passphrase = null }) {
    if (source !== 'fit-force' && source !== 'fit-smart') {
      throw new Error('Origem inválida para envelope cross-app.');
    }

    const cleanWorkouts = (Array.isArray(workouts) ? workouts : [])
      .filter(w => w && w.id && w.d)
      .map(w => ({
        id: String(w.id),
        d: String(w.d),
        ts: Number(w.ts) || Date.now(),
        tipo: String(w.tipo || 'Musculação · Fit Força'),
        ic: String(w.ic || 'dumb'),
        min: Math.max(0, Number(w.min) || 0),
        kcal: Math.max(0, Number(w.kcal) || 0),
        src: String(w.src || source)
      }));

    const payload = {
      weightKg: Number.isFinite(Number(weightKg)) && Number(weightKg) > 0 ? Number(weightKg) : null,
      workouts: cleanWorkouts
    };

    const canonical = JSON.stringify(payload);
    const checksum = await sha256Hex(canonical);
    const exportedAt = new Date().toISOString();

    if (passphrase) {
      const vault = await VaultCipher.encryptJson({ payload, checksum }, passphrase);
      return {
        schema: CROSS_APP_SCHEMA,
        source,
        exportedAt,
        encrypted: true,
        vault
      };
    }

    return {
      schema: CROSS_APP_SCHEMA,
      source,
      exportedAt,
      encrypted: false,
      checksum,
      payload
    };
  }

  /**
   * Valida, decifra (se necessário) e confere a integridade SHA-256 de um envelope recebido.
   */
  static async parse(input, passphrase = null) {
    const envelope = typeof input === 'string' ? JSON.parse(input) : input;
    if (!envelope || typeof envelope !== 'object' || envelope.schema !== CROSS_APP_SCHEMA) {
      throw new Error('Arquivo não é um pacote de sincronização Fit Systekna válido.');
    }

    let payload;
    let checksum;
    if (envelope.encrypted) {
      if (!passphrase) {
        throw new Error('Este pacote de sincronização está cifrado. Informe a senha para importar.');
      }
      const opened = await VaultCipher.decryptJson(envelope.vault, passphrase);
      payload = opened.payload;
      checksum = opened.checksum;
    } else {
      payload = envelope.payload;
      checksum = envelope.checksum;
    }

    if (!payload || typeof payload !== 'object') {
      throw new Error('Conteúdo do pacote de sincronização está ausente ou inválido.');
    }

    const expected = await sha256Hex(JSON.stringify(payload));
    if (checksum && checksum !== expected) {
      throw new Error('Falha na verificação de integridade (checksum divergente).');
    }

    return {
      schema: envelope.schema,
      source: envelope.source,
      exportedAt: envelope.exportedAt,
      encrypted: !!envelope.encrypted,
      weightKg: payload.weightKg ?? null,
      workouts: Array.isArray(payload.workouts) ? payload.workouts : []
    };
  }

  /**
   * Mescla treinos sincronizados sem duplicar IDs (idempotente).
   */
  static mergeWorkouts(existingWorkouts = [], incomingWorkouts = []) {
    const result = Array.isArray(existingWorkouts) ? existingWorkouts.slice() : [];
    let added = 0;
    let updated = 0;

    for (const item of incomingWorkouts) {
      if (!item || !item.id) continue;
      const syncId = item.id.startsWith('ff-') ? item.id : 'ff-' + item.id;
      const normalized = { ...item, id: syncId };
      const idx = result.findIndex(x => x.id === syncId);
      if (idx >= 0) {
        result[idx] = normalized;
        updated++;
      } else {
        result.push(normalized);
        added++;
      }
    }

    return { workouts: result, added, updated };
  }
}
